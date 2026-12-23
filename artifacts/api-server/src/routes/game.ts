import { Router, type IRouter } from "express";
import { pool } from "@workspace/db";
import { CreateRoomBody, CreateRoomResponse, JoinRoomBody, JoinRoomResponse, GetRoomParams, GetRoomResponse, RoomActionParams, RoomActionBody, RoomActionResponse } from "@workspace/api-zod";
import { applyAction, hash, makePlayer, makeRoom, makeToken, tick, view } from "../lib/game-engine";
import { MAX_PLAYERS } from "@workspace/game-rules";
import { generateQuiz, isCurrentQuiz } from "../lib/game-quiz";
import type { Room } from "../lib/game-types";
import { GameError } from "../lib/game-types";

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

async function transact(code:string,fn:(room:Room,now:number)=>void) {
  const client=await pool.connect();
  try {
    await client.query("BEGIN");
    const result=await client.query("SELECT state, updated_at FROM game_rooms WHERE code=$1 FOR UPDATE",[code.toUpperCase()]);
    if(!result.rows[0] || Date.now()-new Date(result.rows[0].updated_at).getTime()>86400000)
      throw new GameError("Salon introuvable ou expiré. Vérifiez le code.",404);
    const room=result.rows[0].state as Room,now=Date.now();
    tick(room,now); fn(room,now); tick(room,now);
    await client.query("UPDATE game_rooms SET state=$1, updated_at=NOW() WHERE code=$2",[JSON.stringify(room),room.code]);
    await client.query("COMMIT");
    return view(room,now);
  } catch(err) {await client.query("ROLLBACK");throw err;}
  finally {client.release();}
}
function playerFor(room:Room,token:string,now:number) {
  const player=room.players.find(p=>p.tokenHash===hash(token));
  if(!player) throw new GameError("Vous ne faites plus partie de ce salon.",403);
  player.lastSeen=now;return player;
}
router.post("/game/rooms",async(req,res):Promise<void>=>{
  const parsed=CreateRoomBody.safeParse(req.body);
  if(!parsed.success || parsed.data.nickname.trim().length<2) {res.status(400).json({error:"Choisissez un pseudonyme de 2 à 20 caractères."});return;}
  const quiz=await generateQuiz(),token=makeToken(),room=makeRoom(parsed.data.nickname,parsed.data.solo,quiz,token);
  // Collision retries do not expose a predictable code.
  let inserted=false;
  for(let i=0;i<4;i++){
    const result=await pool.query("INSERT INTO game_rooms(code,state) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING code",[room.code,JSON.stringify(room)]);
    if(result.rowCount) {inserted=true;break;}
    room.code=makeRoom(parsed.data.nickname,parsed.data.solo,quiz,token).code;
  }
  if(!inserted) throw new GameError("Impossible de créer le salon. Réessayez.",503);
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
    const p=makePlayer(parsed.data.nickname,token,now);playerId=p.id;r.players.push(p);
  });
  res.json(JoinRoomResponse.parse({token,playerId,room}));
});
router.get("/game/rooms/:code/:token",async(req,res):Promise<void>=>{
  const parsed=GetRoomParams.safeParse(req.params);
  if(!parsed.success) {res.status(400).json({error:"Salon invalide."});return;}
  const room=await transact(parsed.data.code,(r,now)=>{playerFor(r,parsed.data.token,now);});
  res.json(GetRoomResponse.parse(room));
});
router.post("/game/rooms/:code/actions",async(req,res):Promise<void>=>{
  const params=RoomActionParams.safeParse(req.params),body=RoomActionBody.safeParse(req.body);
  if(!params.success || !body.success) {res.status(400).json({error:"Action invalide."});return;}
  let freshQuiz:Awaited<ReturnType<typeof generateQuiz>>|undefined;
  if(body.data.action==="replay") {
    // Authorize before incurring any AI generation.
    await transact(params.data.code,(r,now)=>{
      const p=playerFor(r,body.data.token,now);
      if(p.id!==r.hostId || r.phase!=="finished") throw new GameError("Seul l’hôte peut lancer une revanche après le tournoi.",403);
    });
    freshQuiz=await generateQuiz(true);
  } else if(body.data.action==="start" || body.data.action==="next") {
    let needsQuiz=false;
    await transact(params.data.code,(r,now)=>{
      const p=playerFor(r,body.data.token,now);
      if(p.id!==r.hostId) throw new GameError("Seul l’hôte peut lancer cette action.",403);
      const beforeQuiz=(body.data.action==="start" && r.phase==="lobby") ||
        (body.data.action==="next" && r.phase==="results" && r.stage===0);
      needsQuiz=beforeQuiz && !isCurrentQuiz(r.quiz);
    });
    // Upgrade quizzes in old rooms before the quiz starts, never mid-question.
    if(needsQuiz) freshQuiz=await generateQuiz();
  }
  const room=await transact(params.data.code,(r,now)=>{
    const p=playerFor(r,body.data.token,now);applyAction(r,p,body.data,now);
    if(freshQuiz) r.quiz=freshQuiz;
  });
  res.json(RoomActionResponse.parse(room));
});
export default router;
