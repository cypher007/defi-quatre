import { Router, type IRouter } from "express";
import { pool } from "@workspace/db";
import { CreateRoomBody, CreateRoomResponse, JoinRoomBody, JoinRoomResponse, GetRoomParams, GetRoomResponse, RoomActionParams, RoomActionBody, RoomActionResponse } from "@workspace/api-zod";
import { applyAction, hash, makeCode, makePlayer, makeRoom, makeToken, tick, view } from "../lib/game-engine";
import { MAX_PLAYERS } from "@workspace/game-rules";
import { limiter, playerAccount, saveResults } from "../lib/accounts";
import { generateQuiz } from "../lib/game-quiz";
import type { Room } from "../lib/game-types";
import { GameError } from "../lib/game-types";
import { logger } from "../lib/logger";

const router:IRouter=Router();
// Cap room creation and joining per address; a whole class may share one.
const entries=limiter(90,60000);
router.use("/game", (req,res,next)=>{
  res.setHeader("Cache-Control","no-store");
  if(req.method==="POST" && (req.path==="/rooms" || req.path==="/join")) entries.hit(req.ip??"unknown");
  next();
});

const expired=()=>new GameError("Salon introuvable ou expiré. Vérifiez le code.",404,"Room not found or expired. Check the code.");
async function transact(code:string,fn:(room:Room,now:number)=>string|void,after?:(room:Room)=>void) {
  const client=await pool.connect();
  try {
    await client.query("BEGIN");
    const result=await client.query("SELECT state, updated_at FROM game_rooms WHERE code=$1 FOR UPDATE",[code.toUpperCase()]);
    if(!result.rows[0] || Date.now()-new Date(result.rows[0].updated_at).getTime()>86400000)
      throw expired();
    const room=result.rows[0].state as Room,now=Date.now();
    tick(room,now); const viewerId=fn(room,now)||undefined; tick(room,now);
    await client.query("UPDATE game_rooms SET state=$1, updated_at=NOW() WHERE code=$2",[JSON.stringify(room),room.code]);
    await client.query("COMMIT");
    after?.(room);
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
  if(!row || Date.now()-new Date(row.updated_at).getTime()>86400000) throw expired();
  const room=row.state as Room,now=Date.now();
  const player=room.players.find(p=>p.tokenHash===hash(token));
  const before=`${room.phase}:${room.hostId}`;
  const stale=!player || now-player.lastSeen>HEARTBEAT_MS;
  tick(room,now);
  if(stale || before!==`${room.phase}:${room.hostId}`) return transact(code,(r,t)=>playerFor(r,token,t).id);
  return view(room,now,player.id);
}
const wantsAi=(r:Room)=>r.settings.games.includes("quiz") && r.settings.edition==="world";
const quizLevel=(r:Room)=>`${r.settings.lang}:${r.settings.difficulty}`;
/** The quiz can still change while nobody has seen it. */
const quizOpen=(r:Room)=>r.phase==="lobby" || (r.phase!=="finished" && r.stage<r.settings.games.indexOf("quiz"));
/**
 * Asks the AI for a new quiz in the background. The room already holds checked questions from the
 * reserve: they stay when the AI is slow, unavailable, or when the players have reached the quiz.
 */
async function prepareQuiz(room:Room) {
  if(!wantsAi(room)) return;
  const {lang,difficulty}=room.settings,level=quizLevel(room);
  try {
    let quiz=await generateQuiz(lang,difficulty);
    if(quiz.some(q=>q.id && room.recent.includes(q.id))) quiz=await generateQuiz(lang,difficulty,true);
    await transact(room.code,r=>{
      if(wantsAi(r) && quizLevel(r)===level && quizOpen(r)) {r.sets.quiz=quiz;r.quizSource="ai";}
    });
  } catch(err) {logger.warn({error:err instanceof Error?err.message:"unknown"},"AI quiz unavailable, the reserve is used");}
}
function playerFor(room:Room,token:string,now:number) {
  const player=room.players.find(p=>p.tokenHash===hash(token));
  if(!player) throw new GameError("Vous ne faites plus partie de ce salon.",403,"You are no longer in this room.");
  player.lastSeen=now;return player;
}
router.post("/game/rooms",async(req,res):Promise<void>=>{
  const parsed=CreateRoomBody.safeParse(req.body);
  if(!parsed.success || parsed.data.nickname.trim().length<2) throw new GameError("Choisissez un pseudonyme de 2 à 20 caractères.",400,"Choose a nickname of 2 to 20 characters.");
  const {nickname,solo,settings,recent}=parsed.data,token=makeToken();
  const room=makeRoom(nickname,solo,token,{settings,recent,userId:await playerAccount(req)});
  // Collision retries do not expose a predictable code.
  let inserted=false;
  for(let i=0;i<4;i++){
    const result=await pool.query("INSERT INTO game_rooms(code,state) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING code",[room.code,JSON.stringify(room)]);
    if(result.rowCount) {inserted=true;break;}
    room.code=makeCode();
  }
  if(!inserted) throw new GameError("Impossible de créer le salon. Réessayez.",503,"The room could not be created. Please try again.");
  void prepareQuiz(room);
  res.status(201).json(CreateRoomResponse.parse({token,playerId:room.players[0]!.id,room:view(room,Date.now())}));
});
router.post("/game/join",async(req,res):Promise<void>=>{
  const parsed=JoinRoomBody.safeParse(req.body);
  if(!parsed.success || parsed.data.nickname.trim().length<2 || !/^[A-Z2-9]{6}$/i.test(parsed.data.code)) {
    throw new GameError("Entrez un pseudonyme et un code de 6 caractères.",400,"Enter a nickname and a 6-character code.");
  }
  const token=makeToken(),userId=await playerAccount(req);let playerId="";
  const room=await transact(parsed.data.code,(r,now)=>{
    if(r.solo) throw new GameError("Ce salon est réservé au mode solo.",400,"This room is for solo play.");
    if(r.phase!=="lobby") throw new GameError("La partie a commencé. Attendez la revanche.",409,"The game has started. Wait for the rematch.");
    if(r.players.length>=MAX_PLAYERS) throw new GameError(`Le salon est complet (${MAX_PLAYERS} joueurs maximum).`,409,`The room is full (${MAX_PLAYERS} players at most).`);
    if(r.players.some(p=>p.nickname.toLocaleLowerCase()===parsed.data.nickname.trim().toLocaleLowerCase())) throw new GameError("Ce pseudonyme est déjà utilisé dans le salon.",400,"This nickname is already used in the room.");
    const p=makePlayer(parsed.data.nickname,token,now,userId);playerId=p.id;r.players.push(p);return p.id;
  });
  res.json(JoinRoomResponse.parse({token,playerId,room}));
});
router.get("/game/rooms/:code/:token",async(req,res):Promise<void>=>{
  const parsed=GetRoomParams.safeParse(req.params);
  if(!parsed.success) throw expired();
  const room=await read(parsed.data.code,parsed.data.token);
  res.json(GetRoomResponse.parse(room));
});
router.post("/game/rooms/:code/actions",async(req,res):Promise<void>=>{
  const params=RoomActionParams.safeParse(req.params),body=RoomActionBody.safeParse(req.body);
  if(!params.success || !body.success) throw new GameError("Action invalide.",400,"Invalid action.");
  const {action}=body.data;
  let changed:Room|undefined;
  const room=await transact(params.data.code,(r,now)=>{
    const p=playerFor(r,body.data.token,now);
    applyAction(r,p,body.data,now);
    return p.id;
  },r=>{changed=r;});
  if(changed && (action==="configure" || action==="replay")) void prepareQuiz(changed);
  // Saved before answering, so that the final screen shows up-to-date records.
  if(changed && action==="next" && changed.phase==="finished") await saveResults(changed);
  res.json(RoomActionResponse.parse(room));
});
export default router;
