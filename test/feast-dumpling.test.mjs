import test from 'node:test';
import assert from 'node:assert/strict';
import {createFeast,stepFeast,snapshotFeast} from '../dist/js/feast/index.js';
import {trimFloats} from '../dist/js/room.js';
import {ARRIVE,DIZZY,FLY,LAKES,MAX_UNITS,PLATES,POTS,SEE_FROM,STOVES,WALK,level,pack,unpack} from '../dist/js/feast/acts/dumpling.js';
import {FeastView} from '../dist/js/feast/view.js';
import DumplingView from '../dist/js/feast/views/dumpling.js';
import * as THREE from '../dist/vendor/three.js';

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

test('teams are even and an odd table gets a cook who leaves before ranking',()=>{
  for(const n of [1,2,3,5,7,8,10]){
    const {s,A}=war(n,{seed:n}),count=[0,1].map(t=>A.leads.filter(l=>l.t===t).length);
    assert.equal(count[0],count[1],n+' players');
    assert.equal(s.players.length,n+n%2);
    assert.equal(A.units.filter(u=>u.k===3).length,0);
    assert.ok(s.players.every(p=>p.team===0||p.team===1));
    if(n%2)assert.ok(s.players.some(p=>p.id==='cook'&&p.bot));
  }
  const {s}=war(3,{seed:3});
  s.left=.05;run(s,4.2);
  assert.equal(s.phase,'tally');
  assert.equal(s.players.length,3);
  assert.ok(!s.lastModeResult.some(r=>r.id==='cook'));
});
test('team balancing never widens the score gap',()=>{
  const roster=[{id:'a',name:'甲',skin:0,bot:true},{id:'b',name:'乙',skin:1,bot:true},{id:'c',name:'丙',skin:2,bot:true}];
  for(const seed of [1,2,5,8,9,10]){
    const s=createFeast(roster,{acts:['dumpling'],seed});
    s.players[0].points=10;s.players[1].points=7;s.players[2].points=3;
    while(s.phase!=='play')stepFeast(s,{},DT);
    const sum=t=>s.players.filter(p=>p.team===t).reduce((n,p)=>n+(p.points||0),0);
    const gap=Math.abs(sum(0)-sum(1));
    assert.ok(gap<=6,'seed '+seed+' gap '+gap);
    assert.notEqual(s.players[0].team,s.players[1].team,'seed '+seed+' put the two strongest together');
  }
});
test('two friends can share a team',()=>{
  const roster=[{id:'a',name:'甲',skin:0,bot:false},{id:'b',name:'乙',skin:1,bot:false},{id:'c',name:'丙',skin:2,bot:true},{id:'d',name:'丁',skin:3,bot:true}];
  let together=0,apart=0;
  for(let seed=1;seed<=40;seed++){
    const s=createFeast(roster,{acts:['dumpling'],seed});
    while(s.phase!=='play')stepFeast(s,{},DT);
    if(s.players[0].team===s.players[1].team)together++;else apart++;
  }
  assert.ok(together>0&&apart>0,'friends should sometimes share and sometimes split: '+together+'/'+apart);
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
test('a ladle sweep throws your own dumplings without launching the cook',()=>{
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
  const end=hit(.004);assert.ok(end.some(e=>e.type==='ko'&&e.t===1));assert.equal(s.act.win,0);
  assert.ok(p.score>=15);assert.ok(s.left<=4);run(s,5);assert.equal(s.phase,'tally');
});
test('when time runs out the fuller pot wins',()=>{
  const {s,A}=war();quiet(A);A.pot[0]*=.5;s.left=.2;run(s,.5);assert.equal(s.act.win,1);
});
test('grandma spoils whoever is behind',()=>{
  const {s,A}=war();quiet(A);A.pot[0]*=.5;run(s,3);
  assert.equal(s.act.help,0);assert.ok(A.flour[0]>A.flour[1]*1.15);
});
test('something big happens at least every 25 seconds',()=>{
  const {s,A}=war(6,{bot:true,seed:3});A.max*=9;A.pot=[A.max,A.max];
  const at=[0];for(let i=0;i<30*100&&s.phase==='play';i++){const id=s.events.at(-1)?.id||0;stepFeast(s,{},DT);for(const e of s.events)if(e.id>id&&e.type==='show')at.push(s.t)}
  at.push(100);assert.equal(at.length,6);for(let i=1;i<at.length;i++)assert.ok(at[i]-at[i-1]<=25,at.join());
});
test('a tossed dumpling that drops in the enemy pot hurts it',()=>{
  const {s,A}=war();quiet(A);const [p,q]=sides(s),before=A.pot[1];
  unit(A,s.players.indexOf(p),0,0,POTS[1].x,POTS[1].z,{st:FLY,y:2.2,vy:-4,bomb:true,safe:true,by:s.players.indexOf(p)});
  stand(q,28,16);
  const seen=run(s,.6);
  assert.ok(seen.some(e=>e.type==='splash'&&e.cooked));
  assert.ok(A.pot[1]<before-10);
  assert.equal(A.units.length,0);
});
test('a lone ladle barely dents the pot, a squad hits harder',()=>{
  const hit=escort=>{
    const {s,A}=war();quiet(A);const [p,q]=sides(s);stand(q,28,16);stand(p,POTS[1].x-4.6,0);
    if(escort)for(let i=0;i<3;i++)unit(A,s.players.indexOf(p),0,0,POTS[1].x-3,i-1);
    const before=A.pot[1];p.dashCd=0;run(s,.1);run(s,.7,{[p.id]:{x:1,y:0,ax:1,ay:0,dash:true}});
    return before-A.pot[1];
  };
  assert.ok(hit(false)<10);assert.ok(hit(true)>hit(false)+6);
});
test('soldiers can stand on a chopstick bridge',()=>{
  const {s,A}=war();quiet(A);const [p]=sides(s);stand(p,0,LAKES[0].z);
  const u=unit(A,s.players.indexOf(p),p.team,0,.4,LAKES[0].z);
  run(s,.4);assert.ok(Math.abs(u.z-LAKES[0].z)<.9);assert.ok(Math.hypot(u.x-LAKES[0].x,u.z-LAKES[0].z)<5.6);
});
test('different seeds pick different shows and treat bridges',()=>{
  const snap=seed=>{const {A}=war(4,{seed});return A.shows.join()+A.treat+A.showAt.map(n=>n.toFixed(2)).join()};
  const seen=new Set([1,2,3,4,5,6,7,8].map(snap));
  assert.ok(seen.size>=4,'shows should vary: '+[...seen]);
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
      stepFeast(s,{},DT);assert.equal(s.shots.length,0);if(s.phase!=='play')break;
      for(const e of s.events)if(e.id>last){last=e.id;seen[e.type]=(seen[e.type]||0)+1}
      most=Math.max(most,s.act.u.length);
      for(const u of A.units)assert.ok([u.x,u.y,u.z,u.hp].every(Number.isFinite));
      if(i%5===0)largest=Math.max(largest,Buffer.byteLength(JSON.stringify(snapshotFeast(s,'p0'),trimFloats)));
    }
    for(const k of ['stove','recruit','general','clang','show'])assert.ok(seen[k]>0,k+' with '+n);
    assert.ok(most<=MAX_UNITS+2,'units '+most);assert.ok(largest<12000,'bytes '+largest);
    assert.ok(Math.min(...s.act.hp)<75,'a pot is in real danger: '+s.act.hp);
    assert.ok(s.players.every(p=>p.score>0),'everybody earns something');
  }
});
// Eye position of the real follow cameras: the shared one and this act's own.
const SCREENS=[[390,844],[844,390],[1280,720]],PITCH=.42;
function eyes(p,yaw,pitch=PITCH){
  return SCREENS.flatMap(([w,h])=>[false,true].map(own=>{
    const stage={w,h,camera:new THREE.PerspectiveCamera(),focus:new THREE.Vector3()},view={stage,first:false,snap:true,eye:new THREE.Vector3(),look:new THREE.Vector3(),act:null};
    if(own)view.act={stage,view,phase:'play',win:-1,camera:DumplingView.prototype.camera};
    FeastView.prototype.camera.call(view,p,0,{yaw,pitch});
    return {name:`${w}x${h} ${own?'own':'shared'} camera`,at:stage.camera.position};
  }));
}
// First solid on the way from a to b. Heights above `cap` count as see-through.
function blocker(solids,a,b,cap=Infinity){
  for(let i=0;i<=400;i++){
    const k=i/400,x=a.x+(b.x-a.x)*k,y=a.y+(b.y-a.y)*k,z=a.z+(b.z-a.z)*k;
    for(const o of solids)if(y>=o.y&&y<=Math.min(o.y+o.h,cap)&&(o.r?Math.hypot(x-o.x,z-o.z)<o.r:Math.abs(x-o.x)<o.w/2&&Math.abs(z-o.z)<o.d/2))return o.kind;
  }
  return null;
}
const body=p=>[.35,1,1.6].map(h=>({x:p.x,y:p.y+h,z:p.z}));
test('every spawn and respawn has a clear line from the camera, even without fading',()=>{
  const {solids,spawns}=level();assert.equal(spawns.length,10);
  for(const p of spawns)for(const eye of eyes(p,p.a))for(const at of body(p))
    assert.equal(blocker(solids,eye.at,at),null,`${eye.name} to ${p.x},${p.z} at ${at.y}`);
  for(let n=2;n<=10;n++){
    const {s}=war(n,{seed:n}),used=new Set();
    for(const p of s.players){
      const home=p._.home;used.add(home.x+','+home.z);assert.ok(home.x*(p.team?1:-1)>0);
      assert.ok(spawns.some(q=>q.x===home.x&&q.z===home.z&&q.a===home.a));
    }
    assert.equal(used.size,s.players.length);
  }
});
test('right in front of any tall prop, only its see-through part is in the way',()=>{
  const {solids}=level();let hidden=0;
  for(const o of solids){
    if(o.y+o.h<=SEE_FROM||o.kind==='table')continue;
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,r=(o.r||Math.hypot(o.w,o.d)/2)+.5,p={x:o.x+Math.cos(a)*r,y:0,z:o.z+Math.sin(a)*r};
      for(const eye of eyes(p,a))for(const at of body(p).slice(1)){
        assert.equal(blocker(solids,eye.at,at,SEE_FROM),null,`${eye.name} past ${o.kind} at ${i}`);
        if(blocker(solids,eye.at,at))hidden++;
      }
    }
  }
  assert.ok(hidden>0,'the check really looks through props');
});
test('the same seed fights the same war',()=>{
  const play=()=>{const {s}=war(6,{bot:true,seed:5});run(s,45);return JSON.stringify([s.act,s.players.map(p=>[p.x,p.z,p.score])])};
  assert.equal(play(),play());
});
