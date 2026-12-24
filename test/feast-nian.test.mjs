import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.js';
import {createGame,step,snapshot} from '../dist/js/sim.js';
import {trimFloats} from '../dist/js/room.js';
import {TUNE,flat} from '../dist/js/feast/core.js';
import {facade} from '../dist/js/kit/town.js';
import nian,{NIAN,PARTS,pickBeast,beastPay} from '../dist/js/feast/acts/nian.js';
import {Arena} from '../dist/js/feast/views/nian/arena.js';
import NianView from '../dist/js/feast/views/nian.js';
import {clearSeat,giantSeat} from '../dist/js/feast/views/nian/sight.js';

const DT=1/30;
const people=(n,bot)=>Array.from({length:n},(_,i)=>({id:'p'+i,name:'亲戚'+i,skin:i,bot}));
// A match standing at the first moment of play, or after the transformation.
function start(n,{bot=false,seed=7,born=true}={}){
  const s=createGame(people(n,bot),{modes:['feast'],acts:['nian'],seed});
  while(s.phase!=='play')step(s,{},DT);
  if(born)while(s.act.morph<1)step(s,{},DT);
  const beast=s.players.find(p=>p.id===s.act.beast),folk=s.players.filter(p=>p!==beast);
  return {s,a:s.act,beast,folk};
}
function run(s,seconds,inputs={},seen){
  let last=s._.seq;
  for(let i=0;i<seconds*30&&s.phase==='play';i++){
    step(s,typeof inputs==='function'?inputs(i):inputs,DT);
    for(const e of s.events)if(e.id>last){last=e.id;seen?.push(e)}
  }
}
const put=(p,x,z,y=0)=>Object.assign(p,{x,y,z,vx:0,vy:0,vz:0,tumble:0,dash:0,inv:0,ground:y===0});
const clearArena=s=>{s._.level.solids=s._.level.solids.filter(o=>!o.brk);s.items=[]};
const types=list=>list.map(e=>e.type);

test('the lowest total becomes the beast, and a tied human is preferred',()=>{
  const P=(points,bot=false)=>({points,bot}),zero=()=>0;
  const a=[P(20),P(9),P(14)];assert.equal(pickBeast(a,zero),a[1]);
  const tie=[P(9,true),P(9),P(20)];assert.equal(pickBeast(tie,zero),tie[1]);
  const close=[P(8,true),P(11),P(20)];assert.equal(pickBeast(close,zero),close[0]);
  const far=[P(8,true),P(12),P(20)];assert.equal(pickBeast(far,zero),far[0]);
  const bots=[P(8,true),P(5,true)];assert.equal(pickBeast(bots,zero),bots[1]);
});
test('one relative grows into the beast while everybody keeps their team',()=>{
  const {s,a,beast,folk}=start(5,{born:false});
  assert.equal(a.morph<1,true);assert.equal(beast.size<2,true);
  run(s,NIAN.morph+.2);
  assert.equal(a.morph,1);assert.equal(beast.size,NIAN.size);assert.equal(beast.team,1);
  for(const p of folk){assert.equal(p.team,0);assert.equal(p.hp,NIAN.hearts)}
});
test('every attack of the beast is announced before it can hurt',()=>{
  for(const [key,warning,attack,least] of [['fire','inhale','roar',.3],['dash','brace','charge',.4],['jump','crouch','pound',.5]]){
    const {s,beast,folk}=start(2);clearArena(s);put(beast,0,-12);beast.a=Math.PI/2;put(folk[0],0,-8);run(s,1);
    put(beast,0,-12);beast.a=Math.PI/2;beast.fireCd=0;put(folk[0],0,-8.6);const seen=[];let told=-1,struck=-1;
    for(let i=0;i<90&&struck<0;i++){put(folk[0],0,-8.6);folk[0].inv=1;run(s,DT,{[beast.id]:{x:0,y:.2,ax:0,ay:1,[key]:i<3}},seen);if(told<0&&s.act.move===warning)told=i;if(types(seen).includes(attack))struck=i}
    assert.ok(told>=0,warning+' is shown');assert.ok(struck-told>=least*30,`${attack} waits ${(struck-told)/30}s`);
  }
});
test('distant prey gets a fireball with a marked landing spot',()=>{
  const {s,a,beast,folk}=start(2);clearArena(s);put(beast,0,-14);beast.a=Math.PI/2;beast.fireCd=0;a.move='';put(folk[0],0,-3.2);
  run(s,.6,{[beast.id]:{ax:0,ay:1,fire:true}});
  assert.equal(a.lobs.length,1);assert.ok(flat(a.lobs[0],folk[0])<1);
  const hp=folk[0].hp;folk[0].inv=0;run(s,1);assert.equal(folk[0].hp<hp,true);
});
test('a shockwave can be hopped over',()=>{
  const hearts=hop=>{
    const {s,a,beast,folk}=start(2);clearArena(s);put(beast,-14,0);put(folk[0],-9,0);a.move='';a.waves=[{id:1,x:-14,z:0,r:1.2,R:NIAN.wave}];
    run(s,.7,i=>({[folk[0].id]:{jump:hop&&i>=4&&i<8}}));return folk[0].hp;
  };
  assert.equal(hearts(true),NIAN.hearts);assert.equal(hearts(false),NIAN.hearts-1);
});
test('carried parts load the battery, and a full battery hurts and lifts the beast',()=>{
  const {s,a,beast,folk}=start(5);clearArena(s);put(beast,0,-17);const seen=[],crew=folk[0],hp=a.hp;
  for(const p of folk)put(p,2.4+folk.indexOf(p)*.1,2.4);
  while(a.shots===0&&s.t<20){for(const p of folk)if(p.stack.length<2)p.stack.push(...PARTS.slice(0,2));put(beast,0,-17);run(s,DT,{},seen)}
  assert.equal(a.shots,1);assert.ok(types(seen).includes('fuse'));assert.ok(crew.score>=4);
  run(s,1.2,{},seen);assert.ok(types(seen).includes('strike'));assert.ok(a.hp<hp-a.max*.06);assert.ok(types(seen).includes('toss'));
});
test('stamping on the battery snuffs a burning fuse',()=>{
  const {s,a,beast}=start(4);clearArena(s);a.load=a.need;a.fuse=1.5;put(beast,3.6,0,3);beast.vy=-12;a.move='leap';a.mt=1;s._.act.vy=-12;
  run(s,.6);assert.equal(a.fuse,0);assert.ok(a.load<a.need);
});
test('three quick slams toss the beast, and a slam from above drives it down',()=>{
  const {s,a,beast,folk}=start(4),seen=[];clearArena(s);put(beast,12,0);s._.act.lock=0;
  for(let i=0;i<3;i++){const p=folk[i];put(p,12,2.3+i*.01);p.dashCd=0;p._.dash=false;run(s,.25,{[p.id]:{x:0,y:-1,dash:true}},seen);put(p,12,9+i)}
  assert.ok(types(seen).includes('toss'),'the third hit launches: '+types(seen));
  const p=folk[0],hp=a.hp;put(p,12,3,1.5);p.vy=4;p.dashCd=0;p._.dash=false;
  run(s,.2,{[p.id]:{x:0,y:-1,dash:true}},seen);assert.equal(a.move,'dunk');assert.equal(a.dunker,p.id);
  run(s,1.6,{},seen);assert.ok(types(seen).includes('crash'));assert.ok(hp-a.hp>a.max*.05,'a dunk is worth it');assert.ok(p.y>=0&&!p.down);
});
test('a fallen villager haunts, slows the beast and is revived beside the lantern',()=>{
  const {s,a,beast,folk}=start(4),[ghost,friend]=folk;clearArena(s);put(beast,-15,-3);put(ghost,8,8);
  ghost.hp=1;ghost.inv=0;a.lobs=[{id:1,x:8,z:8,fx:0,fz:0,t:.93,T:.95}];run(s,.2);
  assert.equal(ghost.down,true);assert.equal(a.lamps.length,1);
  const x=ghost.x;for(let i=0;i<30;i++){put(beast,-15,-3);run(s,DT,{[ghost.id]:{x:-1,y:0}})}
  assert.ok(ghost.x<x-3,'a ghost still moves');
  put(ghost,-12,-3,1);ghost.down=true;ghost.fireCd=0;run(s,.1,{[ghost.id]:{fire:true}});
  assert.ok(a.lit>=3,'the lantern lights and slows the beast');
  const lamp=a.lamps[0];a.burn=[];for(let i=0;i<NIAN.revive*30+6&&ghost.down;i++){put(beast,-15,-3);put(friend,lamp.x+1,lamp.z);run(s,DT)}
  assert.equal(ghost.down,false);assert.equal(a.lamps.length,0);assert.ok(friend.score>=8);
});
test('the cracker ring burns outsiders and throws them back in',()=>{
  const {s,a,beast,folk}=start(3);clearArena(s);a.ring=a.ringTo=12;put(beast,0,-9);put(folk[0],0,15);
  run(s,.5);assert.equal(folk[0].hp,NIAN.hearts-1);assert.ok(folk[0].z<15&&folk[0].vz<=0);
  const {s:t,a:b}=start(6,{bot:true,seed:3});const first=b.ring;run(t,75);assert.ok(b.over||b.ring<first-8,'the ring keeps closing');
});
test('the last twenty seconds bring rage and the super firework',()=>{
  const {s,a,beast,folk}=start(5),seen=[];clearArena(s);s.left=NIAN.rage+.01;run(s,.2,{},seen);
  assert.equal(a.rage,true);assert.equal(a.super,true);assert.ok(types(seen).includes('rage'));
  a.load=a.need-1;folk.forEach((p,i)=>put(p,i%2?2.4:-2.4,i<2?2.4:-2.4));folk[0].stack=['tube'];const hp=a.hp;
  for(let i=0;i<150&&!types(seen).includes('strike');i++){put(beast,0,-9);run(s,DT,{},seen)}
  assert.ok(types(seen).includes('finale'));assert.equal(a.spent,true);assert.ok(hp-a.hp>a.max*.2);
});
test('both sides can win, and the beast is scored on its own',()=>{
  const village=start(4);village.a.hp=.5;village.folk[0].fireCd=0;clearArena(village.s);put(village.beast,10,0);put(village.folk[0],10,6);
  run(village.s,1,{[village.folk[0].id]:{ax:0,ay:-1,fire:true}});assert.equal(village.a.over,'village');
  run(village.s,9);
  const lost=village.s.lastModeResult.find(r=>r.id===village.a.beast);
  assert.ok(lost.gain>=6&&lost.gain<=10,'a losing beast still gets a comeback score, got '+lost.gain);
  const wiped=start(4);wiped.a.lives=0;for(const p of wiped.folk){p.hp=1;p.inv=0;put(p,9,9)}wiped.a.lobs=[{id:1,x:9,z:9,fx:0,fz:0,t:.93,T:.95}];
  run(wiped.s,.2);assert.equal(wiped.a.over,'beast');run(wiped.s,9);
  const won=wiped.s.lastModeResult.find(r=>r.id===wiped.a.beast);
  assert.ok(won.gain>=16,'a winning beast is paid above the old table, got '+won.gain);
  const late=start(4);late.s.left=.2;run(late.s,.4);assert.equal(late.a.over,'beast','surviving is winning');
});
test('the beast can read its running score, and a roar always gives time to dodge',()=>{
  const {s,a,beast,folk}=start(2);clearArena(s);
  s.t=60;s._.act.lived=60;s._.act.downs=2;
  assert.equal(beastPay(s),6+Math.round(4*Math.min(1,60/110)));
  put(beast,0,-12);beast.a=Math.PI/2;beast.fireCd=0;a.move='';put(folk[0],0,-8);
  run(s,.2,{[beast.id]:{ax:0,ay:1,fire:true}});
  assert.equal(a.move,'inhale');assert.ok(a.ml>=.74);
  a.rage=true;a.move='';beast.fireCd=0;run(s,.2,{[beast.id]:{ax:0,ay:1,fire:true}});
  assert.equal(a.move,'inhale');assert.ok(a.ml>=.65);
});
test('the live beast pay matches the session award',()=>{
  const lost=start(4);lost.a.hp=.5;lost.folk[0].fireCd=0;clearArena(lost.s);
  put(lost.beast,10,0);put(lost.folk[0],10,6);lost.s._.act.downs=lost.folk.length;
  run(lost.s,1,{[lost.folk[0].id]:{ax:0,ay:-1,fire:true}});
  assert.equal(lost.a.over,'village');
  const before=lost.beast.points;
  let shown=lost.a.pay;
  while(lost.s.phase==='play'){shown=lost.s.act.pay;step(lost.s,{},DT)}
  const lostRow=lost.s.lastModeResult.find(r=>r.id===lost.a.beast);
  assert.equal(lostRow.gain,shown);
  assert.ok(lostRow.gain>=6&&lostRow.gain<=10);
  assert.equal(lost.beast.points,before+lostRow.gain);
  const won=start(4);won.a.lives=0;for(const p of won.folk){p.hp=1;p.inv=0;put(p,9,9)}
  won.a.lobs=[{id:1,x:9,z:9,fx:0,fz:0,t:.93,T:.95}];
  run(won.s,.2);assert.equal(won.a.over,'beast');
  const wonBefore=won.beast.points;
  let winShown=won.a.pay;
  while(won.s.phase==='play'){winShown=won.s.act.pay;step(won.s,{},DT)}
  const wonRow=won.s.lastModeResult.find(r=>r.id===won.a.beast);
  assert.equal(winShown,16);
  assert.equal(wonRow.gain,winShown);
  assert.equal(won.beast.points,wonBefore+16);
});
test('a drum between the beast and a villager stops the roar, then wears out',()=>{
  const {s,a,beast,folk}=start(3);clearArena(s);
  const drum=s._.level.solids.find(o=>o.kind==='drum');
  put(beast,drum.x,drum.z-3.2);beast.a=Math.PI/2;put(folk[0],drum.x,drum.z+2.2);
  const hp=folk[0].hp;a.move='inhale';a.mt=a.ml=0;a.dir=Math.PI/2;folk[0].inv=0;
  // Drive the roar by finishing a wind-up already in progress.
  a.move='inhale';a.ml=.01;run(s,.05);
  assert.equal(folk[0].hp,hp,'cover eats the first roar');
  folk[0].inv=0;a.move='inhale';a.ml=.01;run(s,.05);
  assert.ok((a.worn||[]).includes(drum.id),'two roars wear the cover');
  folk[0].inv=0;a.move='inhale';a.ml=.01;run(s,.05);
  assert.ok(folk[0].hp<hp,'a spent drum no longer stops the roar');
});
test('one roar wears a drum once, even when the whole village hides behind it',()=>{
  const {s,a,beast,folk}=start(5);clearArena(s);
  const drum=s._.level.solids.find(o=>o.kind==='drum');
  put(beast,drum.x,drum.z-2.8);beast.a=Math.PI/2;
  [[-0.48,1.7],[0.48,1.7],[-0.48,2.55],[0.48,2.55]].forEach(([dx,dz],i)=>{put(folk[i],drum.x+dx,drum.z+dz);folk[i].inv=0});
  const hp=folk.map(p=>p.hp);
  a.move='inhale';a.ml=.01;a.dir=Math.PI/2;run(s,.05);
  assert.deepEqual(folk.map(p=>p.hp),hp,'every villager behind the drum is still covered');
  assert.equal(s._.act.chips[drum.id],1);
  assert.equal((a.worn||[]).includes(drum.id),false);
  folk.forEach(p=>p.inv=0);a.move='inhale';a.ml=.01;run(s,.05);
  assert.ok((a.worn||[]).includes(drum.id));
  assert.deepEqual(folk.map(p=>p.hp),hp,'the second roar still covers everyone before the drum wears out');
});
test('one shockwave wears a drum once, and keeps covering villagers reached on later ticks',()=>{
  const {s,a,beast,folk}=start(4);clearArena(s);
  const drum=s._.level.solids.find(o=>o.kind==='drum');
  put(beast,12,12);put(folk[0],drum.x,drum.z+1.8);put(folk[1],drum.x+.4,drum.z+2.5);
  folk.forEach(p=>p.inv=0);
  const hp=folk.map(p=>p.hp);
  a.waves=[{id:1,x:drum.x,z:drum.z-3.4,r:.3,R:NIAN.wave}];
  run(s,.7);
  assert.deepEqual(folk.map(p=>p.hp),hp,'the wave does not leak through after the first covered tick');
  assert.equal(s._.act.chips[drum.id],1);
  assert.equal((a.worn||[]).includes(drum.id),false);
  folk.forEach(p=>{p.inv=0;put(p,p===folk[0]?drum.x:drum.x+.4,drum.z+(p===folk[0]?1.8:2.5))});
  a.waves=[{id:2,x:drum.x,z:drum.z-3.4,r:.3,R:NIAN.wave}];
  run(s,.7);
  assert.ok((a.worn||[]).includes(drum.id));
  assert.deepEqual(folk.map(p=>p.hp),hp,'the second wave still covers everyone before the drum wears out');
});
test('spent cover stays marked after a crack and after a snapshot restore',t=>{
  const {s}=start(3);const drum=s.level.solids.find(o=>o.kind==='drum');
  facade();
  const ink={fillRect(){},strokeRect(){},fillText(){},save(){},restore(){},translate(){},rotate(){}};
  globalThis.document={createElement:()=>({getContext:()=>ink})};
  t.after(()=>{delete globalThis.document});
  const arena=new Arena({scene:new THREE.Scene()},s.level,'high');
  const first=arena.wear(drum.id);
  assert.ok(first&&first.visible!==false&&first.children.length>0);
  assert.equal(arena.wear(drum.id),first);
  const worn=[];
  const view=Object.assign(Object.create(NianView.prototype),{arena:{props:new Map(),wear:id=>worn.push(id),break(){return null}},shatter(){}});
  view.catchUp({broken:[],worn:[drum.id]});
  assert.deepEqual(worn,[drum.id]);
  arena.dispose();
});
test('health gates change the fight, and rage can start from a low bar',()=>{
  const {s,a,beast}=start(4);clearArena(s);
  a.hp=a.max*NIAN.gate-.1;run(s,.2);
  assert.equal(a.phase,1);assert.ok(['howl','perch'].includes(a.move));
  a.hp=a.max*NIAN.steal-.1;a.move='';run(s,.2);
  assert.equal(a.phase,2);assert.ok(a.loot>0);
  const rage=start(5);rage.a.hp=rage.a.max*NIAN.fury-.1;run(rage.s,.2);
  assert.equal(rage.a.rage,true);
  assert.ok(Number.isFinite(beast.x));
});
test('the last ring is not always the same square, and inner cover stays inside it',()=>{
  const spots=new Set();
  for(const seed of [1,2,3,4,5,6,7,8]){
    const s=createGame(people(4,true),{modes:['feast'],acts:['nian'],seed});
    while(s.phase!=='play')step(s,{},DT);
    spots.add((s.level.cx||0)+','+(s.level.cz||0));
    const drums=s.level.solids.filter(o=>o.kind==='drum');
    assert.ok(drums.every(o=>Math.hypot(o.x-(s.level.cx||0),o.z-(s.level.cz||0))<NIAN.ringRage+.4));
  }
  assert.ok(spots.size>=2,'ring ends vary: '+[...spots]);
});
test('a villager fits the alley, the beast does not',()=>{
  const {s,beast,folk}=start(3);const posts=s._.level.solids.filter(o=>o.kind==='post').slice(0,2);
  const gap={x:(posts[0].x+posts[1].x)/2,z:(posts[0].z+posts[1].z)/2};
  put(folk[0],gap.x,gap.z-2.2);put(beast,12,12);
  run(s,.7,{[folk[0].id]:{x:0,y:1}});
  assert.ok(folk[0].z>gap.z+.2,'villager walks the alley');
  put(beast,gap.x,gap.z-3.2);beast.size=NIAN.size;
  run(s,.8,{[beast.id]:{x:0,y:1}});
  assert.ok(beast.z<gap.z+.4,'beast stays out of the alley');
});
test('a small village gets up again before the beast can win',()=>{
  const {s,a,folk}=start(2),lives=a.lives;assert.ok(lives>0);folk[0].hp=1;put(folk[0],9,9);a.lobs=[{id:1,x:9,z:9,fx:0,fz:0,t:.93,T:.95}];
  run(s,.2);assert.equal(a.over,'');assert.equal(a.lives,lives-1);assert.equal(folk[0].down,false);
});
test('a bot takes over the beast at any moment and hands it back',()=>{
  const {s,a,beast,folk}=start(6,{seed:11}),seen=[];for(const p of folk)p.bot=true;run(s,4);
  beast.bot=true;run(s,20,{},seen);assert.ok(types(seen).some(t=>['roar','charge','pound','blast'].includes(t)));
  beast.bot=false;const from={x:beast.x,z:beast.z};run(s,3,{[beast.id]:{x:-Math.sign(beast.x||1),y:0}});
  assert.ok(a.over||flat(beast,from)>.5,'the returning player is in control');
});
test('the beast never pins a relative against a wall',()=>{
  const {s,a,beast,folk}=start(3);const p=folk[0];s._.level.solids=s._.level.solids.filter(o=>!o.brk);
  const pillar=s._.level.solids.find(o=>o.kind==='drum'),x=pillar.x+Math.sign(pillar.x)*(pillar.w/2+.5);put(p,x,pillar.z);
  let stuck=0,longest=0;
  for(let i=0;i<150;i++){
    p.hp=NIAN.hearts;if(i===0)put(beast,x+Math.sign(x)*3,pillar.z);
    run(s,DT,{[beast.id]:{x:-Math.sign(x),y:0},[p.id]:{x:Math.sign(x),y:0}});
    stuck=flat(p,beast)<TUNE.radius*(p.size+beast.size)+.05&&Math.hypot(p.vx,p.vz)<.6?stuck+1:0;longest=Math.max(longest,stuck);
    assert.ok(!s._.level.solids.some(o=>p.y<o.y+o.h-TUNE.step&&Math.abs(p.x-o.x)<o.w/2&&Math.abs(p.z-o.z)<o.d/2),'never inside a prop');
  }
  assert.ok(longest<=20,'freed after '+longest+' ticks');assert.ok(a.beast);
});
for(const n of [1,2,5,10])test(`${n} players finish with small snapshots and real scores`,()=>{
  let wins=0,strikes=0,revives=0,largest=0;
  for(let seed=1;seed<=(n===1?1:8);seed++){
    const {s,a}=start(n,{bot:true,seed:seed*7919,born:false});let last=0;
    for(let i=0;i<30*130&&s.phase==='play';i++){
      step(s,{},DT);for(const e of s.events)if(e.id>last){last=e.id;strikes+=e.type==='strike';revives+=e.type==='revive'}
      if(i%20===0)largest=Math.max(largest,JSON.stringify(snapshot(s,'p0'),trimFloats).length);
      for(const p of s.players)assert.ok([p.x,p.y,p.z,p.vx,p.vy,p.vz,p.a,p.score].every(Number.isFinite));
    }
    assert.equal(s.phase,'tally');assert.ok(a.over);wins+=a.over==='village';
    if(n>1)assert.ok(s.players.filter(p=>p.score>0).length>=Math.min(n,2));
  }
  assert.ok(largest<12000,'snapshot '+largest);
  if(n>1){assert.ok(wins>0&&wins<8,'both sides win sometimes, village '+wins+' of 8');assert.ok(revives>0);if(n>2)assert.ok(strikes>0,'bots fire the battery')}
});
test('the same seed plays out the same way',()=>{
  const end=()=>{const {s}=start(7,{bot:true,seed:99});run(s,40);return JSON.stringify([s.act,s.players,s.items.length])};
  assert.equal(end(),end());
});
test('hints speak to every role',()=>{
  const {s,beast,folk}=start(3);for(const p of [beast,...folk])assert.ok(nian.hint(s,p).length>2);folk[0].down=true;assert.match(nian.hint(s,folk[0]),/灯笼鬼/);
});

test('a gun tower between the camera and the beast lifts the camera instead of pushing it into the fur',()=>{
  const tower={kind:'tower',x:0,z:10,w:5,h:7.4,d:5},look={x:0,y:2.2,z:0},eye={x:0,y:11,z:15};
  const far=([x,y,z])=>Math.hypot(x,y-look.y,z);
  assert.ok(far(clearSeat([tower],eye,look))<9);
  const seat=giantSeat([tower],eye,look);
  assert.ok(far(seat)>=11);assert.ok(seat[1]>eye.y);
  assert.deepEqual(giantSeat([],eye,look),[eye.x,eye.y,eye.z]);
});