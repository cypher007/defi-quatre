import { createHash, randomBytes, randomInt, randomUUID } from "node:crypto";
import type { Room, Player, Question } from "./game-types";
import { GameError } from "./game-types";
import { pickPuzzle } from "./game-puzzles";
import { pickDishes, DISH_COUNT } from "./game-dishes";
import { fruitFor, FRUIT_COUNT, FRUIT_GRACE, FRUIT_LAUNCHES, FRUIT_LIFE, PUZZLE_DURATION_MS, puzzleScore } from "@workspace/game-rules";

export const QUIZ_QUESTION_MS = 10000;
export const DISH_MS = 5000;
/** 100 points pour la bonne réponse, plus jusqu'à 900 selon la rapidité. */
const speedScore = (elapsed: number, slot: number) => 100 + Math.max(0, Math.round(900 * (1 - (elapsed % slot) / slot)));
export const durations = [35000, 10 * QUIZ_QUESTION_MS, DISH_COUNT * DISH_MS, PUZZLE_DURATION_MS];
export const hash = (token: string) => createHash("sha256").update(token).digest("hex");
export const makeToken = () => randomBytes(32).toString("hex");
export const makeCode = () => Array.from({ length: 6 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[randomInt(32)]).join("");
export function makePlayer(nickname: string, token: string, now: number): Player {
  return { id: randomUUID(), nickname: nickname.trim(), tokenHash: hash(token), ready: false, lastSeen: now,
    scores: [0, 0, 0, 0], guesses: Array(10).fill(-1), answers: Array(10).fill(-1), slices: [], tiles: [], solved: false, lastAction: 0 };
}
export function makeRoom(nickname: string, solo: boolean, quiz: Question[], token: string): Room {
  const now=Date.now(), player=makePlayer(nickname,token,now);
  const puzzle=pickPuzzle();
  player.tiles=[...puzzle.start];
  return { code:makeCode(), solo, hostId:player.id, phase:"lobby", stage:0, players:[player], startsAt:0, endsAt:0,
    quiz, quizSource:"IA · OpenAI", dishes:pickDishes(), puzzle, seed:randomInt(100000), };
}
export function tick(room: Room, now: number) {
  // Rooms opened before the dish stage existed get the new fields.
  room.dishes ??= pickDishes();
  room.puzzle ??= pickPuzzle();
  for (const player of room.players) {
    player.guesses ??= Array(10).fill(-1);
    if (!player.tiles?.length) Object.assign(player,{tiles:[...room.puzzle.start],solved:false});
  }
  if (room.stage===2 && ["countdown","playing"].includes(room.phase)) room.endsAt=room.startsAt+durations[2]!;
  // Apply the shorter quiz clock to rooms already open when the rules change.
  if (room.stage===1 && ["countdown","playing"].includes(room.phase)) room.endsAt=room.startsAt+durations[1]!;
  if (room.stage===3 && ["countdown","playing"].includes(room.phase)) room.endsAt=room.startsAt+PUZZLE_DURATION_MS;
  if (room.phase==="countdown" && now>=room.startsAt) room.phase="playing";
  if (room.phase==="playing" && (now>=room.endsAt ||
    (room.stage===3 && room.players.every(p=>p.solved)))) {
    room.phase="results";
  }
  const host=room.players.find(p=>p.id===room.hostId);
  if (host && now-host.lastSeen>30000) {
    const active=room.players.find(p=>now-p.lastSeen<15000);
    if(active) room.hostId=active.id;
  }
}
/** `viewerId` hides what the others picked until the answer is revealed: only the fact that they answered shows. */
export function view(room: Room, now: number, viewerId?: string) {
  const elapsed=now-room.startsAt;
  const slot=room.stage===2 ? DISH_MS : QUIZ_QUESTION_MS;
  const questionIndex=room.stage===1 || room.stage===2 ? Math.max(0,Math.min(9,Math.floor(elapsed/slot))) : 0;
  const revealed=(stage:number,i:number,ms:number)=>room.stage>stage ||
    (room.stage===stage && (room.phase==="results" || room.phase==="finished" || (room.phase==="playing" && elapsed>=(i+1)*ms)));
  const mask=(picks:number[],stage:number,ms:number)=>picks.map((pick,i)=>pick<0 || revealed(stage,i,ms)?pick:0);
  const {puzzle,quizPendingSince:_pending,...rest}=room;
  return {
    ...rest,
    puzzle:{image:puzzle.image,name:puzzle.name,category:puzzle.category}, serverTime:now, questionIndex,
    players:room.players.map(({tokenHash,lastSeen,slices,lastAction,...p})=>({...p,
      ...(viewerId && p.id!==viewerId?{answers:mask(p.answers,1,QUIZ_QUESTION_MS),guesses:mask(p.guesses,2,DISH_MS)}:{}),
      connected:now-lastSeen<15000,
      total:p.scores.reduce((a,b)=>a+b,0)})),
    quiz:room.quiz.map((q,i)=>revealed(1,i,QUIZ_QUESTION_MS)?q:{text:q.text,options:q.options,category:q.category}),
    dishes:room.dishes.map((d,i)=>revealed(2,i,DISH_MS)?d:{image:d.image,options:d.options}),
  };
}
export function begin(room:Room,now:number) {
  room.phase="countdown"; room.startsAt=now+3000; room.endsAt=room.startsAt+durations[room.stage]!;
}
export interface Action {
  action:string; ready?:boolean; target?:number; answer?:number; question?:number; from?:number; to?:number;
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
      for(const player of room.players) Object.assign(player,{ready:false,scores:[0,0,0,0],guesses:Array(10).fill(-1),answers:Array(10).fill(-1),slices:[],tiles:[],solved:false,lastAction:0});
      room.stage=0; room.phase="lobby"; room.startsAt=0; room.endsAt=0;
      room.seed=randomInt(100000); room.puzzle=pickPuzzle();
      for(const player of room.players) player.tiles=[...room.puzzle.start]; room.dishes=pickDishes();
      room.quiz=[];
    }
    return;
  }
  if(room.phase!=="playing" || now<room.startsAt || now>=room.endsAt) throw new GameError("Cette épreuve n’est pas en cours.",409);
  const elapsed=now-room.startsAt;
  if(action==="slice" && room.stage===0) {
    const i=input.target;
    const age=i===undefined?NaN:elapsed-(FRUIT_LAUNCHES[i]??NaN);
    if(i===undefined || !Number.isInteger(i) || i<0 || i>=FRUIT_COUNT || !(age>=0 && age<=FRUIT_LIFE+FRUIT_GRACE)) throw new GameError("Ce fruit n’est plus à portée.",409);
    if(p.slices.includes(i)) return;
    p.slices.push(i); p.scores[0]!+=fruitFor(i,room.seed).points;
  } else if(action==="answer" && room.stage===1) {
    const q=Math.floor(elapsed/QUIZ_QUESTION_MS);
    if(input.question!==q || input.answer===undefined) throw new GameError("Cette question est terminée.",409);
    if(p.answers[q]!==-1) return;
    p.answers[q]=input.answer;
    if(input.answer===room.quiz[q]!.correct) p.scores[1]!+=speedScore(elapsed,QUIZ_QUESTION_MS);
  } else if(action==="guess" && room.stage===2) {
    const i=Math.floor(elapsed/DISH_MS);
    if(input.question!==i || input.answer===undefined || input.answer>2) throw new GameError("Le temps pour ce plat est écoulé.",409);
    if(p.guesses[i]!==-1) return;
    p.guesses[i]=input.answer;
    if(input.answer===room.dishes[i]!.correct) p.scores[2]!+=speedScore(elapsed,DISH_MS);
  } else if(action==="swap" && room.stage===3) {
    if(p.solved) return;
    const {from,to}=input, size=p.tiles.length;
    if([from,to].some(n=>n===undefined || !Number.isInteger(n) || n<0 || n>=size) || from===to) throw new GameError("Choisissez deux pièces différentes.");
    [p.tiles[from!],p.tiles[to!]]=[p.tiles[to!]!,p.tiles[from!]!];
    if(p.tiles.every((piece,slot)=>piece===slot)) {p.solved=true; p.scores[3]=puzzleScore(elapsed);}
  } else throw new GameError("Action indisponible dans cette épreuve.");
}
