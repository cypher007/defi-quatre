import test from "node:test";
import assert from "node:assert/strict";
import { makeRoom, makePlayer, applyAction, tick, view, durations } from "./game-engine";
import type { Question } from "./game-types";
import { FRUIT_COUNT, FRUIT_GRACE, FRUIT_LAUNCHES, FRUIT_LIFE, FRUIT_TYPES, fruitFor, PUZZLE_DURATION_MS, puzzleScore } from "@workspace/game-rules";
import { RoomActionResponse } from "@workspace/api-zod";

const quiz:Question[]=Array.from({length:10},(_,i)=>({text:`Question ${i}`,options:["a","b","c","d"],category:"Test",correct:i%4,explanation:"Explication"}));

test("Tous prêts, hôte seulement, compte à rebours commun",()=>{
  const room=makeRoom("Hôte",false,quiz,"a"),now=Date.now(),host=room.players[0]!;
  const guest=makePlayer("Invité","b",now);room.players.push(guest);
  assert.throws(()=>applyAction(room,host,{action:"start"},now));
  applyAction(room,host,{action:"ready",ready:true},now);
  applyAction(room,guest,{action:"ready",ready:true},now);
  assert.throws(()=>applyAction(room,guest,{action:"start"},now));
  applyAction(room,host,{action:"start"},now);
  assert.equal(room.phase,"countdown");assert.equal(room.startsAt,now+3000);
  tick(room,now+3000);assert.equal(room.phase,"playing");
  tick(room,room.endsAt);assert.equal(room.phase,"results");
});
test("Fruits: points et déduplication, cibles expirées rejetées",()=>{
  const room=makeRoom("Solo",true,quiz,"a"),p=room.players[0]!,now=Date.now();
  room.phase="playing";room.startsAt=now;room.endsAt=now+35000;
  room.seed=0;
  const first=FRUIT_LAUNCHES[0]!;
  applyAction(room,p,{action:"slice",target:0},now+first+100);
  applyAction(room,p,{action:"slice",target:0},now+first+200);
  assert.equal(p.scores[0],fruitFor(0,0).points);
  assert.throws(()=>applyAction(room,p,{action:"slice",target:1},now+FRUIT_LAUNCHES[1]!-1));
  applyAction(room,p,{action:"slice",target:1},now+FRUIT_LAUNCHES[1]!+FRUIT_LIFE+FRUIT_GRACE);
  assert.throws(()=>applyAction(room,p,{action:"slice",target:2},now+FRUIT_LAUNCHES[2]!+FRUIT_LIFE+FRUIT_GRACE+1));
  assert.throws(()=>applyAction(room,p,{action:"slice",target:FRUIT_COUNT},now+34000));
});
test("Fruits: 64 fruits en vagues, tous retombés avant la fin, chaque type une fois par série de sept",()=>{
  assert.equal(FRUIT_COUNT,64);
  assert.ok(FRUIT_LAUNCHES.every((t,i)=>i===0 || t>FRUIT_LAUNCHES[i-1]!));
  assert.ok(FRUIT_LAUNCHES.at(-1)!+FRUIT_LIFE<=durations[0]!);
  for(const seed of [0,7,99999]) for(let bag=0;bag<9;bag++)
    assert.equal(new Set(Array.from({length:7},(_,k)=>fruitFor(bag*7+k,seed).kind)).size,7);
});
test("Choix des autres joueurs masqués jusqu’à la révélation",()=>{
  const room=makeRoom("Hôte",false,quiz,"a"),now=Date.now(),host=room.players[0]!,guest=makePlayer("Invité","b",now);
  room.players.push(guest);room.phase="playing";room.stage=1;room.startsAt=now;room.endsAt=now+100000;
  applyAction(room,guest,{action:"answer",question:0,answer:3},now+100);
  assert.equal(view(room,now+200,host.id).players[1]!.answers[0],0);
  assert.equal(view(room,now+200,guest.id).players[1]!.answers[0],3);
  assert.equal(view(room,now+10000,host.id).players[1]!.answers[0],3);
  assert.equal(view(room,now+200,host.id).players[1]!.answers[1],-1);
});
test("Fruits: barème de chaque type, tailles distinctes, piment négatif dédupliqué et score public",()=>{
  assert.deepEqual(FRUIT_TYPES.map(f=>f.points),[100,50,150,20,80,120,-100]);
  assert.ok(new Set(FRUIT_TYPES.map(f=>f.radius)).size>=5);
  for(let seed=0;seed<FRUIT_TYPES.length;seed++){
    const room=makeRoom("Solo",true,quiz,"a"),p=room.players[0]!,now=Date.now();
    room.seed=seed;room.phase="playing";room.startsAt=now;room.endsAt=now+durations[0]!;
    applyAction(room,p,{action:"slice",target:0},now+500);
    applyAction(room,p,{action:"slice",target:0},now+600);
    assert.equal(p.scores[0],fruitFor(0,seed).points);
    const publicRoom=RoomActionResponse.parse(view(room,now+600));
    assert.equal(publicRoom.players[0]!.total,fruitFor(0,seed).points);
    assert.equal(p.slices.length,1);
  }
});
function almostSolved(){
  const room=makeRoom("Solo",true,quiz,"a"),p=room.players[0]!,now=Date.now();
  room.phase="playing";room.stage=3;room.startsAt=now;room.endsAt=now+PUZZLE_DURATION_MS;
  p.tiles=[1,0,2,3,4,5,6,7,8];
  return {room,p,now};
}
test("Puzzle: 45 secondes, récompense décroissante, limite stricte et score unique",()=>{
  const gains:number[]=[];
  for(const elapsed of [5000,15000,30000,44000]){
    const {room,p,now}=almostSolved();
    applyAction(room,p,{action:"swap",from:0,to:1},now+elapsed);
    assert.equal(p.solved,true);
    assert.equal(p.scores[3],puzzleScore(elapsed));
    applyAction(room,p,{action:"swap",from:0,to:1},now+elapsed+100);
    assert.equal(p.scores[3],puzzleScore(elapsed));
    gains.push(p.scores[3]!);
  }
  assert.deepEqual(gains,[1800,1400,800,240]);
  const {room,p,now}=almostSolved();
  tick(room,now+PUZZLE_DURATION_MS);
  assert.equal(room.phase,"results");assert.equal(p.scores[3],0);
  assert.throws(()=>applyAction(room,p,{action:"swap",from:0,to:1},now+PUZZLE_DURATION_MS));
});
test("Quiz: réponses privées avant échéance, bonne réponse + vitesse",()=>{
  const room=makeRoom("Solo",true,quiz,"a"),p=room.players[0]!,now=Date.now();
  room.phase="playing";room.stage=1;room.startsAt=now;room.endsAt=now+100000;
  assert.equal((view(room,now).quiz[0] as Partial<Question>)?.correct,undefined);
  applyAction(room,p,{action:"answer",question:0,answer:0},now);
  applyAction(room,p,{action:"answer",question:0,answer:1},now+1000);
  assert.equal(p.scores[1],1000);assert.equal(p.answers[0],0);
  assert.equal((view(room,now+10000).quiz[0] as Partial<Question>)?.correct,0);
  assert.equal((view(room,now+10000).quiz[1] as Partial<Question>)?.correct,undefined);
  assert.throws(()=>applyAction(room,p,{action:"answer",question:0,answer:0},now+10000));
  const slower=makePlayer("Plus lent","b",now),wrong=makePlayer("Erreur","c",now);
  room.players.push(slower,wrong);
  applyAction(room,slower,{action:"answer",question:0,answer:0},now+5000);
  applyAction(room,wrong,{action:"answer",question:0,answer:1},now+100);
  assert.equal(slower.scores[1],550);assert.equal(wrong.scores[1],0);
  assert.ok(p.scores[1]!>slower.scores[1]!);
  assert.equal(view(room,now+99999).questionIndex,9);
  tick(room,now+100000);assert.equal(room.phase,"results");
});
test("Plats: 10 plats distincts, 5 secondes, réponse privée, rapidité récompensée",()=>{
  const room=makeRoom("Solo",true,quiz,"a"),p=room.players[0]!,now=Date.now();
  assert.equal(room.dishes.length,10);
  assert.equal(new Set(room.dishes.map(d=>d.image)).size,10);
  for(const d of room.dishes){assert.equal(new Set(d.options).size,3);assert.ok(d.correct>=0&&d.correct<3);}
  const slower=makePlayer("Lent","b",now),wrong=makePlayer("Faux","c",now);room.players.push(slower,wrong);
  room.phase="playing";room.stage=2;room.startsAt=now;room.endsAt=now+durations[2]!;
  assert.equal(durations[2],50000);
  const correct=room.dishes[0]!.correct;
  const hidden=RoomActionResponse.parse(view(room,now+4999)).dishes[0]!;
  assert.equal(hidden.correct,undefined);assert.equal(hidden.name,undefined);
  applyAction(room,p,{action:"guess",question:0,answer:correct},now);
  applyAction(room,p,{action:"guess",question:0,answer:(correct+1)%3},now+100);
  applyAction(room,slower,{action:"guess",question:0,answer:correct},now+2500);
  applyAction(room,wrong,{action:"guess",question:0,answer:(correct+1)%3},now+100);
  assert.deepEqual([p.scores[2],slower.scores[2],wrong.scores[2]],[1000,550,0]);
  assert.equal((view(room,now+5000).dishes[0] as {name?:string}).name,room.dishes[0]!.name);
  assert.equal((view(room,now+5000).dishes[1] as {correct?:number}).correct,undefined);
  assert.throws(()=>applyAction(room,p,{action:"guess",question:0,answer:0},now+5000));
  assert.throws(()=>applyAction(room,p,{action:"guess",question:1,answer:3},now+5000));
  tick(room,now+50000);assert.equal(room.phase,"results");
});
test("Puzzle: même mélange pour tous, aucune pièce en place, coups invalides refusés",()=>{
  for(let i=0;i<30;i++){
    const room=makeRoom("Solo",true,quiz,"a");
    assert.deepEqual([...room.puzzle.start].sort(),[0,1,2,3,4,5,6,7,8]);
    assert.ok(room.puzzle.start.every((piece,slot)=>piece!==slot));
  }
  const {room,p,now}=almostSolved();
  const guest=makePlayer("Invité","b",now);room.players.push(guest);
  tick(room,now);
  assert.deepEqual(guest.tiles,room.puzzle.start);
  for(const move of [{from:0,to:0},{from:-1,to:2},{from:0,to:9},{from:0}]) assert.throws(()=>applyAction(room,p,{action:"swap",...move},now+100));
  applyAction(room,p,{action:"swap",from:0,to:1},now+1000);
  assert.equal(room.phase,"playing");
  assert.equal(RoomActionResponse.parse(view(room,now+1000)).players[0]!.solved,true);
});
test("Résultats après chaque étape, final et revanche remettent les scores à zéro",()=>{
  const room=makeRoom("Solo",true,quiz,"a"),p=room.players[0]!,now=Date.now();
  p.ready=true;applyAction(room,p,{action:"start"},now);
  for(let stage=0;stage<4;stage++) {
    assert.equal(room.stage,stage);
    assert.equal(room.endsAt-room.startsAt,durations[stage]);
    tick(room,room.endsAt);
    assert.equal(room.phase,"results");
    applyAction(room,p,{action:"next"},room.endsAt+1);
  }
  assert.equal(room.phase,"finished");
  p.scores=[20,100,300,500];applyAction(room,p,{action:"replay"},Date.now());
  assert.equal(room.phase,"lobby");assert.equal(room.stage,0);assert.deepEqual(p.scores,[0,0,0,0]);
  assert.equal(view(room,now).players[0]?.total,0);
});
