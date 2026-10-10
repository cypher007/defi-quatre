import test from "node:test";
import assert from "node:assert/strict";
import { makeRoom, makePlayer, applyAction, tick, dartScore, view, durations } from "./game-engine";
import type { Question } from "./game-types";
import { FRUIT_TYPES, fruitFor, MAZE_DURATION_MS, mazeScore } from "@workspace/game-rules";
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
  applyAction(room,p,{action:"slice",target:0},now+100);
  applyAction(room,p,{action:"slice",target:0},now+200);
  assert.equal(p.scores[0],100);
  assert.throws(()=>applyAction(room,p,{action:"slice",target:1},now));
  assert.throws(()=>applyAction(room,p,{action:"slice",target:0},now+2000));
});
test("Fruits: barème de chaque type, tailles distinctes, piment négatif dédupliqué et score public",()=>{
  assert.deepEqual(FRUIT_TYPES.map(f=>f.points),[100,50,150,20,80,120,-100]);
  assert.ok(new Set(FRUIT_TYPES.map(f=>f.radius)).size>=5);
  for(let seed=0;seed<FRUIT_TYPES.length;seed++){
    const room=makeRoom("Solo",true,quiz,"a"),p=room.players[0]!,now=Date.now();
    room.seed=seed;room.phase="playing";room.startsAt=now;room.endsAt=now+durations[0]!;
    applyAction(room,p,{action:"slice",target:0},now+100);
    applyAction(room,p,{action:"slice",target:0},now+200);
    assert.equal(p.scores[0],fruitFor(0,seed).points);
    const publicRoom=RoomActionResponse.parse(view(room,now+200));
    assert.equal(publicRoom.players[0]!.total,fruitFor(0,seed).points);
    assert.equal(p.slices.length,1);
  }
});
test("Labyrinthe: 45 secondes, récompense décroissante, limite stricte et libération unique",()=>{
  const gains:number[]=[];
  for(const elapsed of [5000,15000,30000,44000]){
    const room=makeRoom("Solo",true,quiz,"a"),p=room.players[0]!,now=Date.now();
    room.phase="playing";room.stage=3;room.startsAt=now;room.endsAt=now+MAZE_DURATION_MS;
    p.key=true;p.position=[12,13];
    applyAction(room,p,{action:"move",direction:"right"},now+elapsed);
    assert.equal(p.escaped,true);
    assert.equal(p.scores[3],mazeScore(elapsed));
    const score=p.scores[3]!;
    applyAction(room,p,{action:"move",direction:"left"},now+elapsed+100);
    assert.equal(p.scores[3],score);
    gains.push(score);
  }
  assert.deepEqual(gains,[1800,1400,800,240]);
  const room=makeRoom("Solo",true,quiz,"a"),p=room.players[0]!,now=Date.now();
  room.phase="playing";room.stage=3;room.startsAt=now;room.endsAt=now+70000;
  tick(room,now+MAZE_DURATION_MS);
  assert.equal(room.endsAt,now+45000);
  assert.equal(room.phase,"results");
  assert.equal(p.scores[3],0);
  assert.throws(()=>applyAction(room,p,{action:"move",direction:"right"},now+45000));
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
test("Fléchettes: barème exact, 10 tirs maximum et score serveur",()=>{
  assert.equal(dartScore(0,0),50);assert.equal(dartScore(0,-.07),25);
  assert.equal(dartScore(0,-.53),60);assert.equal(dartScore(0,-.95),40);
  assert.equal(dartScore(0,-.3),20);assert.equal(dartScore(2,0),0);
  const room=makeRoom("Solo",true,quiz,"a"),p=room.players[0]!,now=Date.now();
  room.phase="playing";room.stage=2;room.startsAt=now;room.endsAt=now+45000;
  assert.throws(()=>applyAction(room,p,{action:"dart"},now));
  assert.throws(()=>applyAction(room,p,{action:"dart",x:2,y:0},now));
  applyAction(room,p,{action:"dart",x:0,y:-.53},now);
  assert.deepEqual(p.darts[0],{x:0,y:-.53,score:60});
  applyAction(room,p,{action:"dart",x:1.2,y:0},now+300);
  assert.equal(p.darts[1]!.score,0);
  for(let i=2;i<12;i++) applyAction(room,p,{action:"dart",x:0,y:0},now+i*300);
  assert.equal(p.darts.length,10);
  assert.equal(p.scores[2],p.darts.reduce((sum,d)=>sum+d.score*10,0));
  tick(room,now+3600);assert.equal(room.phase,"results");
});
test("Labyrinthes générés: clé et cage accessibles, sortie avec clé obligatoire",()=>{
  for(let i=0;i<15;i++) {
    const room=makeRoom("Solo",true,quiz,"a");
    const reachable=new Set<string>(["1,1"]),queue:number[][]=[[1,1]];
    for(let index=0;index<queue.length;index++){
      const [x,y]=queue[index]!;
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const nx=x!+dx!,ny=y!+dy!,key=`${nx},${ny}`;
        if(room.maze[ny]?.[nx]==="0" && !reachable.has(key)){reachable.add(key);queue.push([nx,ny]);}
      }
    }
    assert.ok(reachable.has("13,1"));assert.ok(reachable.has("13,13"));
    const p=room.players[0]!,now=Date.now();
    room.phase="playing";room.stage=3;room.startsAt=now;room.endsAt=now+MAZE_DURATION_MS;
    // Pick an open neighbor of the cage (perfect maze guarantees at least one).
    if(room.maze[13]![12]==="0"){p.position=[12,13];applyAction(room,p,{action:"move",direction:"right"},now+1000);}
    else {p.position=[13,12];applyAction(room,p,{action:"move",direction:"down"},now+1000);}
    assert.equal(p.escaped,false);
    p.key=true;p.lastAction=0;
    if(room.maze[13]![12]==="0"){p.position=[12,13];applyAction(room,p,{action:"move",direction:"right"},now+2000);}
    else {p.position=[13,12];applyAction(room,p,{action:"move",direction:"down"},now+2000);}
    assert.equal(p.escaped,true);assert.equal(p.scores[3],1920);
  }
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
