import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,step,snapshot,isPrivate} from '../dist/js/sim.js';
import {trimFloats,settings,receiveInput,consumeInputs,roomPath,editionError} from '../dist/js/room.js';
import {ACTS} from '../dist/js/feast/index.js';
import {CARDS,combine} from '../dist/js/feast/cards.js';

const people=(n,bot=true)=>Array.from({length:n},(_,i)=>({id:'p'+i,name:'亲戚'+i,skin:i,bot}));
function play(n,seed,options={}){
  const s=createGame(people(n),{modes:['feast'],seed,...options});
  let largest=0,seen=new Set();
  for(let i=0;i<30*900&&s.phase!=='result';i++){
    step(s,{},1/30);seen.add(s.phase);
    if(i%45===0)largest=Math.max(largest,JSON.stringify(snapshot(s,'p0'),trimFloats).length);
    for(const p of s.players)assert.ok([p.x,p.y,p.z,p.vx,p.vy,p.vz,p.score].every(Number.isFinite),s.actId+' keeps finite numbers');
  }
  return {s,largest,seen};
}
for(const n of [1,2,5,10])test(`a full feast finishes with ${n} players`,()=>{
  const {s,largest,seen}=play(n,41+n);
  assert.equal(s.phase,'result');
  assert.equal(s.round,ACTS.length);
  for(const phase of ['draft','intro','play','tally'])assert.ok(seen.has(phase));
  for(const p of s.players){assert.equal(p.cards.length,ACTS.length);assert.ok(p.title);assert.ok(p.points>0)}
  assert.ok(largest<24000,'snapshot stays small: '+largest);
});
test('the same seed gives the same match',()=>{
  const a=play(6,9).s,b=play(6,9).s;
  assert.deepEqual(JSON.parse(JSON.stringify(a.players)),JSON.parse(JSON.stringify(b.players)));
});
for(const act of ACTS)test(`act ${act.id} runs alone`,()=>{
  const {s}=play(8,5,{acts:[act.id]});
  assert.equal(s.phase,'result');assert.equal(s.total,1);
});
test('draft choices stay private and one tap locks a card',()=>{
  const s=createGame(people(3,false),{modes:['feast'],seed:3});
  assert.equal(isPrivate(s),true);
  assert.equal(snapshot(s,'p0').players[1].offers.length,0);
  assert.equal(snapshot(s,'p0').players[0].offers.length,3);
  const wanted=s.players[0].offers[2];
  step(s,{p0:{choice:2}},1/30);
  while(s.phase==='draft')step(s,{},1/30);
  assert.ok(s.players[0].cards.includes(wanted));
});
test('cards combine within safe limits',()=>{
  const all=combine(Object.keys(CARDS));
  assert.ok(Object.values(all).every(Number.isFinite));
  assert.ok(all.size>=.6&&all.size<=1.6);
});
test('rooms keep the feast exclusive and latch a quick jump tap',()=>{
  assert.deepEqual(settings({modes:['feast','loot']}).modes,['feast']);
  assert.equal(roomPath({modes:['feast']}),'/feast.html');
  assert.equal(roomPath({modes:['loot','race']}),'/party.html');
  assert.match(editionError({modes:['feast']},{modes:['fuse']}),/开席/);
  const room={game:{phase:'play'},inputs:{},tick:1};
  receiveInput(room,'a',{jump:true});receiveInput(room,'a',{jump:false});
  assert.equal(room.inputs.a.jump,true);
  consumeInputs(room);assert.equal(room.inputs.a.jump,false);
});
