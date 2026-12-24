import { Router, type IRouter } from "express";
import { pool } from "@workspace/db";
import { CreateRoomBody, CreateRoomResponse, JoinRoomBody, JoinRoomResponse, GetRoomParams, GetRoomResponse, RoomActionParams, RoomActionBody, RoomActionResponse } from "@workspace/api-zod";
import { applyAction, hash, makePlayer, makeRoom, makeToken, tick, view } from "../lib/game-engine";
import { MAX_PLAYERS } from "@workspace/game-rules";
import { generateQuiz, isCurrentQuiz } from "../lib/game-quiz";
import type { Room } from "../lib/game-types";
import { GameError } from "../lib/game-types";
import { logger } from "../lib/logger";

const router:IRouter=Router();
const attempts=new Map<string,{time:number;count:number}>();
// Cap expensive room generation and joining without placing a key in the browser.
router.use("/game", (req,res,next)=>{
  res.setHeader("Cache-Control","no-store");
  if(req.method==="POST" && (req.path==="/rooms" || req.path==="/join")) {
    const key=req.ip??"unknown",now=Date.now(),old=attempts.get(key);
    const value=old && now-old.time<60000?old:{time:now,count:0};
    value.count++;attempts.set(key,value);
    if(value.count>30) {res.status(429).json({error:"Trop de tentatives. Patientez une minute."});return;}
    if(attempts.size>10000) for(const [ip,item] of attempts) if(now-item.time>60000) attempts.delete(ip);
  }
  next();
});

const EXPIRED="Salon introuvable ou expiré. Vérifiez le code.";
async function transact(code:string,fn:(room:Room,now:number)=>string|void) {
  const client=await pool.connect();
  try {
    await client.query("BEGIN");
    const result=await client.query("SELECT state, updated_at FROM game_rooms WHERE code=$1 FOR UPDATE",[code.toUpperCase()]);
    if(!result.rows[0] || Date.now()-new Date(result.rows[0].updated_at).getTime()>86400000)
      throw new GameError(EXPIRED,404);
    const room=result.rows[0].state as Room,now=Date.now();
    tick(room,now); const viewerId=fn(room,now)||undefined; tick(room,now);
    await client.query("UPDATE game_rooms SET state=$1, updated_at=NOW() WHERE code=$2",[JSON.stringify(room),room.code]);
    await client.query("COMMIT");
    return view(room,now,viewerId);
  } catch(err) {await client.query("ROLLBACK");throw err;}
  finally {client.release();}
}
const HEARTBEAT_MS=4000;
/**
 * Polling is by far the most frequent request. It only takes the row lock and writes when
 * something changed (phase, host) or when the player's presence needs refreshing.
 */
async function read(code:string,token:string) {
  const result=await pool.query("SELECT state, updated_at FROM game_rooms WHERE code=$1",[code.toUpperCase()]);
  const row=result.rows[0];
  if(!row || Date.now()-new Date(row.updated_at).getTime()>86400000) throw new GameError(EXPIRED,404);
  const room=row.state as Room,now=Date.now();
  const player=room.players.find(p=>p.tokenHash===hash(token));
  const before=`${room.phase}:${room.hostId}`;
  const stale=!player || now-player.lastSeen>HEARTBEAT_MS;
  tick(room,now);
  if(stale || before!==`${room.phase}:${room.hostId}`) return transact(code,(r,t)=>playerFor(r,token,t).id);
  return view(room,now,player.id);
}
const QUIZ_LIMIT_MS=115000;
const wait=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
const quizStarted=(r:Room)=>r.stage===1 && (r.phase==="countdown" || r.phase==="playing");
/** Writes the quiz while the players are in the lobby or slicing fruit. Never replaces a quiz being played. */
async function prepareQuiz(code:string,force=false) {
  let quiz:Awaited<ReturnType<typeof generateQuiz>>|undefined;
  // A failure is already logged; it becomes visible to the host when the quiz is due.
  try {quiz=await generateQuiz(force);} catch {/* handled by readyQuiz */}
  await transact(code,r=>{
    delete r.quizPendingSince;
    if(quiz && !quizStarted(r)) r.quiz=quiz;
  }).catch(err=>logger.warn({error:err instanceof Error?err.message:"unknown"},"Quiz could not be saved"));
}
/** Waits for the background quiz, even when another instance is writing it. */
async function readyQuiz(code:string) {
  const started=Date.now();
  for(;;) {
    const result=await pool.query("SELECT state->'quiz' AS quiz, state->'quizPendingSince' AS since FROM game_rooms WHERE code=$1",[code.toUpperCase()]);
    const {quiz,since}=result.rows[0]??{};
    if(quiz && isCurrentQuiz(quiz)) return undefined;
    if(!since || Date.now()-Number(since)>QUIZ_LIMIT_MS) break;
    await wait(400);
  }
  // Do not chain a second long generation in one request: the proxy would cut it.
  if(Date.now()-started>10000) throw new GameError("Le quiz IA n’a pas pu être généré. Réessayez dans quelques instants.",503);
  return generateQuiz();
}
function playerFor(room:Room,token:string,now:number) {
  const player=room.players.find(p=>p.tokenHash===hash(token));
  if(!player) throw new GameError("Vous ne faites plus partie de ce salon.",403);
  player.lastSeen=now;return player;
}
router.post("/game/rooms",async(req,res):Promise<void>=>{
  const parsed=CreateRoomBody.safeParse(req.body);
  if(!parsed.success || parsed.data.nickname.trim().length<2) {res.status(400).json({error:"Choisissez un pseudonyme de 2 à 20 caractères."});return;}
  const quiz:Room["quiz"]=[],token=makeToken(),room=makeRoom(parsed.data.nickname,parsed.data.solo,quiz,token);
  room.quizPendingSince=Date.now();
  // Collision retries do not expose a predictable code.
  let inserted=false;
  for(let i=0;i<4;i++){
    const result=await pool.query("INSERT INTO game_rooms(code,state) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING code",[room.code,JSON.stringify(room)]);
    if(result.rowCount) {inserted=true;break;}
    room.code=makeRoom(parsed.data.nickname,parsed.data.solo,quiz,token).code;
  }
  if(!inserted) throw new GameError("Impossible de créer le salon. Réessayez.",503);
  void prepareQuiz(room.code);
  res.status(201).json(CreateRoomResponse.parse({token,playerId:room.players[0]!.id,room:view(room,Date.now())}));
});
router.post("/game/join",async(req,res):Promise<void>=>{
  const parsed=JoinRoomBody.safeParse(req.body);
  if(!parsed.success || parsed.data.nickname.trim().length<2 || !/^[A-Z2-9]{6}$/i.test(parsed.data.code)) {
    res.status(400).json({error:"Entrez un pseudonyme et un code de 6 caractères."});return;
  }
  const token=makeToken();let playerId="";
  const room=await transact(parsed.data.code,(r,now)=>{
    if(r.solo) throw new GameError("Ce salon est réservé au mode solo.");
    if(r.phase!=="lobby") throw new GameError("La partie a commencé. Attendez la revanche.",409);
    if(r.players.length>=MAX_PLAYERS) throw new GameError(`Le salon est complet (${MAX_PLAYERS} joueurs maximum).`,409);
    if(r.players.some(p=>p.nickname.toLocaleLowerCase()===parsed.data.nickname.trim().toLocaleLowerCase())) throw new GameError("Ce pseudonyme est déjà utilisé dans le salon.");
    const p=makePlayer(parsed.data.nickname,token,now);playerId=p.id;r.players.push(p);return p.id;
  });
  res.json(JoinRoomResponse.parse({token,playerId,room}));
});
router.get("/game/rooms/:code/:token",async(req,res):Promise<void>=>{
  const parsed=GetRoomParams.safeParse(req.params);
  if(!parsed.success) {res.status(400).json({error:"Salon invalide."});return;}
  const room=await read(parsed.data.code,parsed.data.token);
  res.json(GetRoomResponse.parse(room));
});
router.post("/game/rooms/:code/actions",async(req,res):Promise<void>=>{
  const params=RoomActionParams.safeParse(req.params),body=RoomActionBody.safeParse(req.body);
  if(!params.success || !body.success) {res.status(400).json({error:"Action invalide."});return;}
  const {action}=body.data;
  let freshQuiz:Awaited<ReturnType<typeof generateQuiz>>|undefined;
  if(action==="next") {
    let needsQuiz=false;
    await transact(params.data.code,(r,now)=>{
      const p=playerFor(r,body.data.token,now);
      if(p.id!==r.hostId) throw new GameError("Seul l’hôte peut lancer cette action.",403);
      needsQuiz=r.phase==="results" && r.stage===0 && !isCurrentQuiz(r.quiz);
    });
    if(needsQuiz) freshQuiz=await readyQuiz(params.data.code);
  }
  let prepare=false;
  const room=await transact(params.data.code,(r,now)=>{
    const p=playerFor(r,body.data.token,now);
    if(action==="next" && r.phase==="results" && r.stage===0) {
      if(freshQuiz) r.quiz=freshQuiz;
      if(!isCurrentQuiz(r.quiz)) throw new GameError("Le quiz n’est pas encore prêt. Réessayez.",503);
    }
    applyAction(r,p,body.data,now);
    // Start right away: the quiz is written during the fruit round.
    if((action==="start" || action==="replay") && !isCurrentQuiz(r.quiz) && !(r.quizPendingSince && now-r.quizPendingSince<QUIZ_LIMIT_MS)) {
      r.quizPendingSince=now;prepare=true;
    }
    return p.id;
  });
  if(prepare) void prepareQuiz(params.data.code,action==="replay");
  res.json(RoomActionResponse.parse(room));
});
export default router;
