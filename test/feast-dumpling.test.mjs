import test from 'node:test';
import assert from 'node:assert/strict';
import {createFeast,stepFeast,snapshotFeast} from '../dist/js/feast/index.js';
import {trimFloats} from '../dist/js/room.js';
import {ARRIVE,DIZZY,FLY,LAKES,MAX_UNITS,PLATES,POTS,STOVES,WALK,pack,unpack} from '../dist/js/feast/acts/dumpling.js';

const DT=1/30;
const people=(n,bot)=>Array.from({length:n},(_,i)=>({id:'p'+i,name:'亲戚'+i,skin:i,bot}));
// A war with idle people, so each rule can be tried on its own.
function war(n=2,{bot=false,seed=7}={}){
  const s=createFeast(people(n,bot),{acts:['dumpling'],seed});
  while(s.phase!=='play')stepFeast(s,{},DT);
  return {s,A:s._.act};
}
const run=(s,seconds,input={})=>{const seen=[];let last=s.events.at(-1)?.id||0;for(let i=0;i<seconds*30&&s.phase==='play';i++){stepFeast(s,input,DT);for(const e of s.events)if(e.id>last){last=e.id;seen.push(e)}}return seen};
const stand=(p,x,z)=>Object.assign(p,{x,y:.05,z,vx:0,vy:0,vz:0,tumble:0,inv:0});
const quiet=A=>{A.units.length=0;A.steam=[999,999];A.nextShow=9;A.flour=[0,0]};
const unit=(A,o,t,k,x,z,more={})=>{const u={id:A.next++,o,k,t,x,z,y:0,vx:0,vy:0,vz:0,a:0,hp:1000,st:WALK,cd:9,wait:0,tgt:null,look:1e9,by:-1,bomb:false,free:0,...more};A.units.push(u);return u};
const sides=s=>[0,1].map(t=>s.players.find(p=>p.team===t));

test('teams are even and an odd table gets a flag bearer',()=>{
  for(const n of [1,2,3,5,7,8,10]){
    const {s,A}=war(n,{seed:n}),count=[0,1].map(t=>A.leads.filter(l=>l.t===t).length);
    assert.equal(count[0],count[1],n+' players');
    assert.equal(A.units.filter(u=>u.k===3).length,n%2);
    assert.ok(s.players.every(p=>p.team===0||p.team===1));
  }
});
test('standing by a stove lights it, scores and feeds the team',()=>{
  const {s,A}=war();quiet(A);const [p]=sides(s);stand(p,STOVES[0].x+2.2,STOVES[0].z);
  const seen=run(s,4);
  assert.ok(seen.some(e=>e.type==='stove'&&e.i===0&&e.t===0));
  assert.deepEqual(s.act.st[0],[0,-20]);assert.ok(p.score>=2);
  A.flour=[0,0];run(s,8);assert.ok(A.flour[0]>A.flour[1]+.5);
});
test('a stove needs a majority: equal crowds only stare at each other',()=>{
  const {s,A}=war();quiet(A);const [p,q]=sides(s);stand(p,-2.4,0);stand(q,2.4,0);
  run(s,.8);assert.equal(A.stoves[2].o,-1);assert.ok(Math.abs(A.stoves[2].p)<.05);
});
test('each plate serves its own kind and charges three flour',()=>{
  for(const c of PLATES.slice(0,3)){
    const {s,A}=war();quiet(A);const [p]=sides(s);A.flour=[4,0];stand(p,c.x,c.z);
    const seen=run(s,.3);assert.equal(seen.filter(e=>e.type==='recruit').length,1);
    assert.deepEqual(A.units.map(u=>[u.k,u.o]),[[c.k,s.players.indexOf(p)]]);assert.ok(A.flour[0]<1.5);
    run(s,1);assert.equal(A.units.length,1,'an empty purse buys nothing');
  }
});
test('three of a kind become one general that lands with a bang',()=>{
  const {s,A}=war();quiet(A);const [p,q]=sides(s),o=s.players.indexOf(p);stand(q,28,16);
  const c=PLATES[0];stand(p,c.x,c.z);A.flour=[9.5,0];
  const seen=run(s,3);
  assert.ok(seen.some(e=>e.type==='general'&&e.k===4&&e.pid===p.id));
  assert.ok(seen.some(e=>e.type==='thud'));
  assert.deepEqual(A.units.map(u=>[u.k,u.o]),[[4,o]]);assert.notEqual(A.units[0].st,ARRIVE);
});
test('a slam throws dumplings and shakes flour out of a relative',()=>{
  const {s,A}=war();quiet(A);const [p,q]=sides(s),o=s.players.indexOf(q);A.flour=[0,9];
  stand(p,-3,-6.5);const u=unit(A,o,1,0,-1.6,-6.5);stand(q,1.2,-6.5);
  const seen=run(s,.5,{[p.id]:{x:1,y:0,ax:1,ay:0,dash:true}});
  assert.ok(seen.some(e=>e.type==='smack'));assert.ok(u.st===FLY||u.st===DIZZY);
  assert.ok(seen.some(e=>e.type==='slam'&&e.pid===q.id));
  assert.ok(s.items.some(i=>i.kind==='flour'));assert.ok(A.flour[1]<9.5);
});
test('a charge fires your own dumplings ahead of you',()=>{
  const {s,A}=war();quiet(A);const [p]=sides(s),o=s.players.indexOf(p);stand(p,-6,-7);
  for(let i=0;i<3;i++)unit(A,o,0,i,-7,-8+i);
  run(s,.2,{[p.id]:{x:1,y:0,ax:1,ay:0,dash:true}});
  assert.equal(A.units.filter(u=>u.st===FLY&&u.bomb).length,3);
});
test('a dumpling dropped in soup is cooked for points',()=>{
  const {s,A}=war();quiet(A);const [p,q]=sides(s);const before=p.score;
  unit(A,s.players.indexOf(q),1,0,LAKES[0].x,LAKES[0].z+2,{st:FLY,y:3,by:s.players.indexOf(p)});
  const seen=run(s,1);assert.ok(seen.some(e=>e.type==='splash'&&e.cooked));assert.equal(A.units.length,0);assert.equal(p.score,before+2);
});
test('a beaten pot boils over twice, then tips and ends the war',()=>{
  const {s,A}=war();quiet(A);const [p,q]=sides(s);stand(q,28,16);
  const hit=ratio=>{A.pot[1]=A.max*ratio;stand(p,POTS[1].x-4.6,0);p.dashCd=0;run(s,.1);return run(s,.7,{[p.id]:{x:1,y:0,ax:1,ay:0,dash:true}})};
  assert.ok(hit(.625).some(e=>e.type==='erupt'&&e.t===1));run(s,2);
  assert.ok(hit(.285).some(e=>e.type==='erupt'&&e.t===1));run(s,2);
  const end=hit(.01);assert.ok(end.some(e=>e.type==='ko'&&e.t===1));assert.equal(s.act.win,0);
  assert.ok(p.score>=15);assert.ok(s.left<=4);run(s,5);assert.equal(s.phase,'tally');
});
test('when time runs out the fuller pot wins',()=>{
  const {s,A}=war();quiet(A);A.pot[0]*=.5;s.left=.2;run(s,.5);assert.equal(s.act.win,1);
});
test('grandma spoils whoever is behind',()=>{
  const {s,A}=war();quiet(A);A.pot[0]*=.5;run(s,3);
  assert.equal(s.act.help,0);assert.ok(A.flour[0]>A.flour[1]*1.4);
});
test('something big happens at least every 25 seconds',()=>{
  const {s,A}=war(6,{bot:true,seed:3});A.max*=9;A.pot=[A.max,A.max];
  const at=[0];for(let i=0;i<30*100&&s.phase==='play';i++){const id=s.events.at(-1)?.id||0;stepFeast(s,{},DT);for(const e of s.events)if(e.id>id&&e.type==='show')at.push(s.t)}
  at.push(100);assert.equal(at.length,6);for(let i=1;i<at.length;i++)assert.ok(at[i]-at[i-1]<=25,at.join());
});
test('packed soldiers survive the trip',()=>{
  const u=unpack(pack({id:77,st:2,k:5,t:1,o:10,x:-12.35,y:3.4,z:7.05,a:-1.2,hp:120}));
  assert.deepEqual([u.id,u.st,u.k,u.t,u.o],[77,2,5,1,10]);
  assert.ok(Math.abs(u.x+12.35)<.03&&Math.abs(u.z-7.05)<.03&&Math.abs(u.y-3.4)<.06&&Math.abs(u.a+1.2)<.06);
});
for(const n of [2,5,10])test(`${n} bots capture, recruit, merge and push within the size budget`,()=>{
  for(const seed of [11,29]){
    const {s,A}=war(n,{bot:true,seed}),seen={};let largest=0,most=0,last=0;
    for(let i=0;s.phase==='play';i++){
      stepFeast(s,{},DT);if(s.phase!=='play')break;
      for(const e of s.events)if(e.id>last){last=e.id;seen[e.type]=(seen[e.type]||0)+1}
      most=Math.max(most,s.act.u.length);
      for(const u of A.units)assert.ok([u.x,u.y,u.z,u.hp].every(Number.isFinite));
      if(i%5===0)largest=Math.max(largest,Buffer.byteLength(JSON.stringify(snapshotFeast(s,'p0'),trimFloats)));
    }
    for(const k of ['stove','recruit','general','clang','ping','show'])assert.ok(seen[k]>0,k+' with '+n);
    assert.ok(most<=MAX_UNITS+2,'units '+most);assert.ok(largest<12000,'bytes '+largest);
    assert.ok(Math.min(...s.act.hp)<75,'a pot is in real danger: '+s.act.hp);
    assert.ok(s.players.every(p=>p.score>0),'everybody earns something');
  }
});
test('the same seed fights the same war',()=>{
  const play=()=>{const {s}=war(6,{bot:true,seed:5});run(s,45);return JSON.stringify([s.act,s.players.map(p=>[p.x,p.z,p.score])])};
  assert.equal(play(),play());
});
