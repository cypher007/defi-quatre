import { createHash, randomBytes, randomInt, randomUUID } from "node:crypto";
import type { Room, Player, Question } from "./game-types";
import { GameError } from "./game-types";
import { fruitFor, FRUIT_INTERVAL, FRUIT_LIFE, MAZE_DURATION_MS, mazeScore } from "@workspace/game-rules";

export const QUIZ_QUESTION_MS = 10000;
export const durations = [35000, 10 * QUIZ_QUESTION_MS, 45000, MAZE_DURATION_MS];
export const hash = (token: string) => createHash("sha256").update(token).digest("hex");
export const makeToken = () => randomBytes(32).toString("hex");
export const makeCode = () => Array.from({ length: 6 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[randomInt(32)]).join("");
export function makePlayer(nickname: string, token: string, now: number): Player {
  return { id: randomUUID(), nickname: nickname.trim(), tokenHash: hash(token), ready: false, lastSeen: now,
    scores: [0, 0, 0, 0], darts: [], answers: Array(10).fill(-1), slices: [], position: [1, 1], escaped: false, key: false, lastAction: 0 };
}
export function makeMaze(): string[] {
  const grid = Array.from({ length: 15 }, () => Array<string>(15).fill("1"));
  function carve(x: number, y: number) {
    grid[y]![x] = "0";
    const directions = [[2,0],[-2,0],[0,2],[0,-2]];
    for (let i = directions.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [directions[i], directions[j]] = [directions[j]!, directions[i]!];
    }
    for (const [dx,dy] of directions) {
      const nx=x+dx!, ny=y+dy!;
      if(nx>0 && ny>0 && nx<14 && ny<14 && grid[ny]![nx]==="1") {
        grid[y+dy!/2]![x+dx!/2]="0"; carve(nx,ny);
      }
    }
  }
  carve(1,1);
  return grid.map(row=>row.join(""));
}
export function makeRoom(nickname: string, solo: boolean, quiz: Question[], token: string): Room {
  const now=Date.now(), player=makePlayer(nickname,token,now);
  return { code:makeCode(), solo, hostId:player.id, phase:"lobby", stage:0, players:[player], startsAt:0, endsAt:0,
    quiz, quizSource:"IA · OpenAI", maze:makeMaze(), seed:randomInt(100000), };
}
export function tick(room: Room, now: number) {
  // Apply the shorter quiz clock to rooms already open when the rules change.
  if (room.stage===1 && ["countdown","playing"].includes(room.phase)) room.endsAt=room.startsAt+durations[1]!;
  if (room.stage===3 && ["countdown","playing"].includes(room.phase)) room.endsAt=room.startsAt+MAZE_DURATION_MS;
  if (room.phase==="countdown" && now>=room.startsAt) room.phase="playing";
  if (room.phase==="playing" && (now>=room.endsAt ||
    (room.stage===2 && room.players.every(p=>p.darts.length===10)) ||
    (room.stage===3 && room.players.every(p=>p.escaped)))) {
    room.phase="results";
  }
  const host=room.players.find(p=>p.id===room.hostId);
  if (host && now-host.lastSeen>30000) {
    const active=room.players.find(p=>now-p.lastSeen<15000);
    if(active) room.hostId=active.id;
  }
}
export function view(room: Room, now: number) {
  const elapsed=now-room.startsAt;
  const questionIndex=room.stage===1 ? Math.max(0,Math.min(9,Math.floor(elapsed/QUIZ_QUESTION_MS))) : 0;
  return {
    ...room, serverTime:now, questionIndex,
    players:room.players.map(({tokenHash,lastSeen,slices,key,lastAction,...p})=>({...p, hasKey:key, connected:now-lastSeen<15000,
      total:p.scores.reduce((a,b)=>a+b,0)})),
    quiz:room.quiz.map((q,i)=>{
      const reveal=room.stage>1 || (room.stage===1 && (room.phase==="results" || room.phase==="finished" || elapsed>=(i+1)*QUIZ_QUESTION_MS));
      return reveal?q:{text:q.text,options:q.options,category:q.category};
    }),
  };
}
export function begin(room:Room,now:number) {
  room.phase="countdown"; room.startsAt=now+3000; room.endsAt=room.startsAt+durations[room.stage]!;
}
export function dartScore(x:number,y:number) {
  const r=Math.hypot(x,y);
  if(r>1) return 0;
  if(r<=.04) return 50;
  if(r<=.09) return 25;
  const values=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
  const angle=(Math.atan2(x,-y)+Math.PI*2+Math.PI/20)%(Math.PI*2);
  const v=values[Math.floor(angle/(Math.PI/10))]!;
  return v*(r>=.88?2:r>=.5&&r<=.56?3:1);
}
export interface Action {
  action:string; ready?:boolean; target?:number; answer?:number; question?:number; x?:number; y?:number; direction?:string;
}
export function applyAction(room: Room, p:Player, input:Action, now:number) {
  const {action}=input, isHost=p.id===room.hostId;
  if(action==="leave") {
    room.players=room.players.filter(player=>player.id!==p.id);
    if(isHost) room.hostId=room.players[0]?.id??"";
    return;
  }
  if(action==="ready") {
    if(room.phase!=="lobby") throw new GameError("La partie a déjà commencé.");
    p.ready=input.ready??!p.ready; return;
  }
  if(["start","next","replay"].includes(action)) {
    if(!isHost) throw new GameError("Seul l’hôte peut lancer cette action.",403);
    if(action==="start") {
      if(room.phase!=="lobby") throw new GameError("La partie a déjà commencé.");
      if(room.players.some(player=>!player.ready || now-player.lastSeen>15000)) throw new GameError("Tous les joueurs doivent être connectés et prêts.");
      begin(room,now);
    } else if(action==="next") {
      if(room.phase!=="results") throw new GameError("Attendez la fin de l’épreuve.");
      if(room.stage===3) { room.phase="finished"; return; }
      room.stage++; begin(room,now);
    } else {
      if(room.phase!=="finished") throw new GameError("Terminez le tournoi avant de rejouer.");
      for(const player of room.players) Object.assign(player,{ready:false,scores:[0,0,0,0],darts:[],answers:Array(10).fill(-1),slices:[],position:[1,1],escaped:false,key:false,lastAction:0});
      room.stage=0; room.phase="lobby"; room.startsAt=0; room.endsAt=0;
      room.seed=randomInt(100000); room.maze=makeMaze();
    }
    return;
  }
  if(room.phase!=="playing" || now<room.startsAt || now>=room.endsAt) throw new GameError("Cette épreuve n’est pas en cours.",409);
  const elapsed=now-room.startsAt;
  if(action==="slice" && room.stage===0) {
    const i=input.target;
    if(i===undefined || !Number.isInteger(i) || i<0 || i>=Math.ceil(durations[0]!/FRUIT_INTERVAL) || elapsed-i*FRUIT_INTERVAL<0 || elapsed-i*FRUIT_INTERVAL>FRUIT_LIFE) throw new GameError("Ce fruit n’est plus à portée.",409);
    if(p.slices.includes(i)) return;
    p.slices.push(i); p.scores[0]!+=fruitFor(i,room.seed).points;
  } else if(action==="answer" && room.stage===1) {
    const q=Math.floor(elapsed/QUIZ_QUESTION_MS);
    if(input.question!==q || input.answer===undefined) throw new GameError("Cette question est terminée.",409);
    if(p.answers[q]!==-1) return;
    p.answers[q]=input.answer;
    if(input.answer===room.quiz[q]!.correct) p.scores[1]!+=100+Math.max(0,Math.round(900*(1-(elapsed%QUIZ_QUESTION_MS)/QUIZ_QUESTION_MS)));
  } else if(action==="dart" && room.stage===2) {
    if(p.darts.length>=10) return;
    if(now-p.lastAction<250) throw new GameError("Patientez entre deux tirs.",429);
    // Aiming is player controlled; only coordinates are supplied, never points.
    const {x,y}=input;
    if(x===undefined || y===undefined || !Number.isFinite(x) || !Number.isFinite(y) ||
      Math.abs(x)>1.25 || Math.abs(y)>1.25) throw new GameError("Visez la cible avant de relâcher la fléchette.");
    const score=dartScore(x,y);
    p.darts.push({x,y,score}); p.scores[2]!+=score*10; p.lastAction=now;
  } else if(action==="move" && room.stage===3) {
    if(p.escaped) return;
    if(now-p.lastAction<65) throw new GameError("Déplacement trop rapide.",429);
    const dirs:Record<string,number[]>={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
    const d=dirs[input.direction??""];
    if(!d) throw new GameError("Direction invalide.");
    const x=p.position[0]!+d[0]!,y=p.position[1]!+d[1]!;
    if(room.maze[y]?.[x]==="0") {
      p.position=[x,y];
      if(x===13 && y===1) p.key=true;
      if(x===13 && y===13 && p.key) {p.escaped=true; p.scores[3]=mazeScore(elapsed);}
    }
    p.lastAction=now;
  } else throw new GameError("Action indisponible dans cette épreuve.");
}
