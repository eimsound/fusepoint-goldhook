import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,step,snapshot,isPrivate} from '../dist/js/sim.js';
import {trimFloats,settings,receiveInput,consumeInputs,roomPath,editionError} from '../dist/js/room.js';
import {ACTS,createFeast,stepFeast,tableActs} from '../dist/js/feast/index.js';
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
  assert.equal(settings({modes:['feast']}).length,'full');
  assert.equal(settings({modes:['feast'],length:'quick'}).length,'quick');
  assert.equal(settings({bots:2},{modes:['feast'],length:'quick',difficulty:'normal',bots:5}).length,'quick');
  receiveInput(room,'a',{choice:3});
  assert.equal(room.inputs.a.choice,3);
});
test('a full table shuffles the opening acts and keeps nian last',()=>{
  const a=tableActs({},()=>0),b=tableActs({},()=>0.99);
  assert.equal(a.at(-1).id,'nian');assert.equal(b.at(-1).id,'nian');
  assert.equal(a.length,5);assert.equal(new Set(a.map(x=>x.id)).size,5);
  const orders=new Set();
  for(let seed=1;seed<=24;seed++)orders.add(createFeast(people(4),{seed}).acts.join());
  assert.ok(orders.size>1,'replay changes the opening order');
  assert.ok([...orders].every(row=>row.endsWith('nian')));
});
test('a quick feast plays two opening acts then nian',()=>{
  const s=createFeast(people(4),{seed:11,length:'quick'});
  assert.equal(s.total,3);assert.equal(s.acts.at(-1),'nian');
  assert.equal(new Set(s.acts).size,3);
});
test('the last place draws four recipes after the first act',()=>{
  const s=createFeast(people(4,false),{seed:3,acts:['market','rush']});
  assert.equal(s.players[0].offers.length,3);
  while(s.phase!=='tally')stepFeast(s,{},1/30);
  while(s.phase==='tally')stepFeast(s,{},1/30);
  assert.equal(s.phase,'draft');
  const last=Math.min(...s.players.map(p=>p.points));
  for(const p of s.players)assert.equal(p.offers.length,p.points===last?4:3);
});
test('the last act pays double, a lone practice act does not',()=>{
  const pair=createFeast(people(3,false),{seed:8,acts:['market','rush']});
  while(pair.phase!=='tally')stepFeast(pair,{},1/30);
  const first=pair.lastModeResult.map(r=>r.gain);
  assert.ok(first.every(g=>g>=3&&g<=10));
  while(pair.phase!=='result')stepFeast(pair,{},1/30);
  const last=pair.lastModeResult.map(r=>r.gain);
  assert.ok(last.every(g=>g>=6&&g<=20));
  assert.ok(last.some(g=>g>10));
  const one=createFeast(people(3,false),{seed:8,acts:['market']});
  while(one.phase!=='result')stepFeast(one,{},1/30);
  assert.ok(one.lastModeResult.every(r=>r.gain>=3&&r.gain<=10));
});
test('nian scores the beast apart from the villagers',()=>{
  const s=createGame(people(4,false),{modes:['feast'],acts:['nian'],seed:4});
  while(s.phase!=='play')stepFeast(s,{},1/30);
  while(s.act.morph<1)stepFeast(s,{},1/30);
  s.act.hp=.5;
  const folk=s.players.find(p=>p.id!==s.act.beast),beast=s.players.find(p=>p.id===s.act.beast);
  Object.assign(beast,{x:10,z:0});Object.assign(folk,{x:10,z:6,fireCd:0});
  stepFeast(s,{[folk.id]:{ax:0,ay:-1,fire:true}},1);
  while(s.phase==='play')stepFeast(s,{},1/30);
  const row=s.lastModeResult.find(r=>r.id===s.act.beast);
  assert.ok(row.gain>=6&&row.gain<=10,'losing beast still gets a catch-up score');
  const top=s.lastModeResult.filter(r=>r.id!==s.act.beast).map(r=>r.gain);
  assert.ok(Math.max(...top)>=10);
});
