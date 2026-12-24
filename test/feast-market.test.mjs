import test from 'node:test';
import assert from 'node:assert/strict';
import {createFeast,stepFeast,snapshotFeast,hintFor} from '../dist/js/feast/index.js';
import {trimFloats} from '../dist/js/room.js';
import {BED,EXTRA,GOODS,KINDS,RULE,aboard,worth} from '../dist/js/feast/acts/market.js';

const DT=1/30;
const people=(n,bot)=>Array.from({length:n},(_,i)=>({id:'p'+i,name:'亲戚'+i,skin:i,bot}));
const step=(s,inputs={},n=1)=>{for(let i=0;i<n;i++)stepFeast(s,inputs,DT)};
function market(n=2,{bot=false,seed=4}={}){
  const s=createFeast(people(n,bot),{seed,acts:['market']});
  for(let i=0;i<3000&&s.phase!=='play';i++)step(s);
  assert.equal(s.phase,'play');return s;
}
const homeOf=(s,p)=>s._.level.homes[p._.home.home];
const put=(p,x,z,y=0)=>Object.assign(p,{x,y,z,vx:0,vy:0,vz:0,tumble:0,inv:0,dash:0,ground:true});
// An empty stretch of street, so nothing but the rule under test happens.
function quiet(s){s.items=[];s._.act.next=Infinity;s.act.benches=[];s.act.order=null;s._.act.orders=s._.act.pigs=s._.act.golds=99}
// Jump the act clock to `left` seconds before the end.
const skip=(s,left)=>{s.t+=s.left-left;s.left=left};

test('the nth thing on a tower is worth n, up to a cap',()=>{
  assert.equal(worth([]),0);
  assert.equal(worth(['fish']),1);
  assert.equal(worth(Array(5).fill('bun')),15);
  assert.ok(worth(Array(6).fill('bun'))>2*worth(Array(3).fill('bun')),'one big trip beats two small ones');
  assert.equal(worth(Array(10).fill('bun')),36+2*RULE.cap);
  for(const [kind,extra] of Object.entries(EXTRA))assert.equal(worth([kind]),1+extra);
  for(const kind of KINDS)assert.ok(GOODS[kind]);
});
test('goods only pay at your own table',()=>{
  const s=market(2),[a,b]=s.players;quiet(s);
  a.stack=['fish','bun','duck'];put(a,homeOf(s,b).x,homeOf(s,b).z);const before=a.score;
  step(s,{},3);
  assert.equal(a.stack.length,3);assert.equal(a.score,before);
  put(a,homeOf(s,a).x,homeOf(s,a).z);step(s,{},2);
  assert.equal(a.stack.length,0);assert.equal(a.score-before,6);
  assert.equal(s.act.homes[a._.home.home][1],3);
});
test('grandma rewards each runner once per order and the first delivery earns double',()=>{
  const s=market(2),[a,b]=s.players;quiet(s);
  s.act.order={k:'fish',end:s.t+10,done:[]};
  for(const p of [a,b]){p.stack=['fish'];p.score=0}
  put(a,homeOf(s,a).x,homeOf(s,a).z);put(b,0,3);step(s);
  assert.equal(a.score,1+RULE.order);assert.deepEqual(s.act.order.done,[a.id]);
  a.stack=['fish'];step(s);assert.equal(a.score,2+RULE.order);
  put(b,homeOf(s,b).x,homeOf(s,b).z);step(s);
  assert.equal(b.score,1+RULE.repeatOrder);assert.equal(s.act.order,null);
});
test('cold people freeze, a fire thaws them',()=>{
  const s=market(2),[a]=s.players;quiet(s);
  put(a,0,0);a.cold=.999;step(s,{},3);
  assert.ok(a.ice>0,'frozen');assert.match(hintFor(s,a),/跳/);
  const [x,z]=s._.level.fires[0];put(a,x+2,z);a.vx=a.vz=0;
  let n=0;while(a.ice>0&&n++<200)step(s);
  assert.ok(n*DT<RULE.ice/2,'a fire is much faster than waiting: '+n*DT);
  a.cold=.9;put(a,x+2,z);step(s,{},30);
  assert.ok(a.cold<.3);
});
test('mashing jump breaks the ice sooner',()=>{
  const time=mash=>{const s=market(2),[a]=s.players;quiet(s);put(a,0,0);a.cold=1.01;step(s);let n=0;while(a.ice>0&&n<400)step(s,{p0:{jump:mash&&n++%6<3||!mash&&(n++,false)}});return n};
  assert.ok(time(true)<time(false)*.7);
});
test('a slammed ice block slides away and shatters free',()=>{
  const s=market(2),[a,b]=s.players;quiet(s);
  put(b,0,0);b.cold=1.01;step(s);assert.ok(b.ice>0);
  put(a,-1.8,0);a.a=0;const from=b.x;
  step(s,{p0:{x:1,y:0,ax:1,ay:0,dash:true}});
  let far=0;for(let i=0;i<90&&b.ice>0;i++){step(s,{p0:{x:0,y:0}});far=Math.max(far,Math.abs(b.x-from))}
  assert.ok(far>3,'slides far: '+far);assert.equal(b.ice,0);
});
test('a bench becomes a wall for a while',()=>{
  const s=market(2),[a]=s.players,b=s.act.benches[0];s.items=[];s._.act.next=Infinity;
  put(a,b.x,b.z);step(s);assert.equal(a.bench,0);step(s,{p0:{deploy:1}});assert.equal(a.bench,1);assert.equal(b.s,3);
  put(a,0,0);a.a=0;const solids=s._.level.solids.length;
  step(s,{p0:{ax:1,ay:0,fire:true}});
  assert.equal(a.bench,1);assert.ok(a.heave);assert.equal(b.s,3);
  step(s,{p0:{ax:1,ay:0,fire:false}},Math.ceil(RULE.windup/DT));
  assert.equal(a.bench,0);assert.equal(b.s,1);assert.equal(s._.level.solids.length,solids+1);
  put(a,0,8);for(let i=0;i<30*12&&b.s===1;i++){a.cold=0;step(s)}
  assert.notEqual(b.s,1);assert.equal(s._.level.solids.length,solids);
});
test('the pig runs away and can be carried home',()=>{
  const s=createFeast(people(5,true),{seed:3,acts:['market']});let seen=false,caught=0;
  for(let i=0;i<30*140&&s.phase!=='tally';i++){step(s);if(s.act?.pig)seen=true}
  caught=s.players.reduce((n,p)=>n+(p._.stats.pigs||0),0);
  assert.ok(seen);assert.ok(caught>0,'somebody catches it');
});
test('the tricycle doubles what is aboard and strands the rest',()=>{
  const s=market(3),[a,b,c]=s.players;quiet(s);skip(s,RULE.last+.1);
  while(s.left>3)step(s);
  assert.ok(Math.abs(s.act.tri.x)<1,'parked in the middle');
  for(const p of s.players){p.score=0;p.cold=0;p.ice=0}
  a.stack=['fish','bun','duck'];b.stack=['fish','bun','duck'];c.stack=[];
  put(b,0,-8);
  for(let i=0;i<200&&s.phase==='play';i++){put(a,s.act.tri.x-1,0,BED.h);put(c,s.act.tri.x+1.2,0,BED.h);b.cold=0;step(s)}
  assert.equal(s.phase,'tally');
  assert.equal(a.score,2*6+RULE.seat);assert.equal(b.score,0);assert.equal(c.score,RULE.seat);
  assert.ok(!aboard(b,s.act.tri));
});
for(const n of [2,5,10])test(`${n} relatives run the whole market`,()=>{
  const starts=[];
  for(const seed of [1,2,3]){
    const s=createFeast(people(n,true),{seed,acts:['market']}),first={};let largest=0,frame=0,known=0,lateTri=0;
    while(s.phase!=='tally'&&frame++<6000){
      step(s);if(s.phase!=='play')continue;
      if(frame%7===0)largest=Math.max(largest,JSON.stringify(snapshotFeast(s,'p0'),trimFloats).length);
      for(const p of s.players){
        assert.ok([p.x,p.y,p.z,p.vx,p.vy,p.vz,p.score,p.cold,p.ice].every(Number.isFinite));
        if(p.stack.length&&first[p.id]==null)first[p.id]=s.t;
      }
      known=Math.max(known,s.items.length);if(s.act.tri&&s.players.some(p=>aboard(p,s.act.tri)))lateTri++;
    }
    assert.equal(s.phase,'tally');
    starts.push(...s.players.map(p=>first[p.id]??99));
    for(const p of s.players)assert.ok(p.score>0,p.id+' scores with seed '+seed);
    assert.ok(s.act.homes.reduce((k,h)=>k+h[1],0)>=n*6,'goods reach the tables');
    assert.ok(lateTri>0,'someone rides');assert.ok(known<60);
    assert.ok(largest<=12000,'snapshot '+largest);
  }
  starts.sort((a,b)=>a-b);
  assert.ok(starts[starts.length>>1]<2,'half have something within two seconds');
  assert.ok(starts[Math.floor(starts.length*.85)]<5,'nearly everyone within five: '+starts.at(-1));
});
test('starting goods lie in front of every table',()=>{
  for(const n of [2,6,10]){
    const s=market(n);
    for(const p of s.players){
      const h=homeOf(s,p);
      assert.ok(s.items.filter(o=>o.y<.5&&Math.hypot(o.x-h.x,o.z-h.z)<3.6).length>=1||p.stack.length>0,`${p.id} of ${n}`);
      assert.ok(Math.hypot(h.x,h.z)<20,'home is a short run away');
    }
  }
});
test('the same seed gives the same market',()=>{
  const run=()=>{const s=createFeast(people(6,true),{seed:12,acts:['market']});step(s,{},30*60);return JSON.stringify([s.players,s.items,s.act])};
  assert.equal(run(),run());
});
test('pressing grab at a stall pulls the goods on that counter',()=>{
  const s=market(2),[a]=s.players;quiet(s);
  const stall=s._.level.stalls.find(([,z])=>z<0), [x,z,face]=stall;
  const goods={x,y:.9,z:z+face*.42};
  s._.api.item('fish',goods.x,goods.y,goods.z);
  put(a,x,z+face*2.3);a.stack=[];
  step(s,{p0:{fire:true}});
  assert.ok(a.stack.includes('fish')||s.items.some(o=>o.kind==='fish'&&Math.hypot(o.x-a.x,o.z-a.z)<1.3),'stall grab reaches the counter');
});
test('a tall stack braces instead of dashing when a bench is nearby',()=>{
  const s=market(2),[a]=s.players;s.items=[];s._.act.next=Infinity;
  const b=s.act.benches[0];
  put(a,b.x,b.z);step(s);assert.equal(a.bench,0);step(s,{p0:{deploy:1}});assert.equal(a.bench,1);
  put(a,0,0);a.a=0;step(s,{p0:{ax:1,ay:0,fire:true}});step(s,{},Math.ceil(RULE.windup/DT));
  a.stack=Array(7).fill('bun');a.sway=.8;put(a,b.x-1.9,b.z);a.a=0;
  const x=a.x;step(s,{p0:{dash:true}});
  assert.equal(a.dash,0);assert.ok(a.sway<.75);assert.equal(a.stack.length,7);assert.ok(Math.abs(a.x-x)<.2);
});
test('bracing on the last bus makes a rider harder to shove off',()=>{
  const shove=brace=>{
    const s=market(2),[a,b]=s.players;quiet(s);skip(s,RULE.last+.1);
    while(!s.act.tri||Math.abs(s.act.tri.x)>1)step(s);
    a.stack=Array(6).fill('bun');b.stack=[];
    put(a,s.act.tri.x,0,BED.h);put(b,s.act.tri.x,-.9,BED.h);
    for(let i=0;i<28;i++){a.cold=b.cold=0;step(s,{p0:{dash:brace},p1:{x:0,y:1}})}
    return aboard(a,s.act.tri)?Math.abs(a.z):9;
  };
  assert.ok(shove(true)+.2<shove(false),'brace holds the rider: '+shove(true)+' vs '+shove(false));
});
test('a tall tower loses two parcels to a steal, and a bench carrier can be robbed',()=>{
  const s=market(2),[p,q]=s.players;quiet(s);
  put(p,-1,0);put(q,1,0);p.stack=['bun'];q.stack=Array(5).fill('fish');
  step(s,{});step(s,{p0:{fire:true}});
  for(let i=0;i<=RULE.tug/DT&&q.snatcher;i++)step(s);
  assert.equal(q.stack.length,3);assert.equal(p.stack.length,3);
  step(s,{},61);
  q.bench=1;q.stack=['gift','duck'];p.stack=[];p.fireCd=0;put(p,-1,0);put(q,1,0);
  step(s,{});step(s,{p0:{fire:true}});
  for(let i=0;i<=RULE.tug/DT&&q.snatcher;i++)step(s);
  assert.equal(q.stack.length,1);assert.equal(p.stack.length,1);
});
test('a bench slam has a wind-up and no longer empties a braced tower',()=>{
  const s=market(2),[a,b]=s.players;s.items=[];s._.act.next=Infinity;
  put(a,s.act.benches[0].x,s.act.benches[0].z);step(s,{p0:{deploy:1}});
  b.stack=Array(6).fill('bun');put(b,1.2,0);put(a,0,0);a.a=0;
  step(s,{p0:{ax:1,ay:0,fire:true}});
  assert.equal(b.stack.length,6);assert.ok(a.heave);
  step(s,{p1:{dash:true}},Math.ceil(RULE.windup/DT));
  assert.ok(b.stack.length>=4,'braced rider keeps most of the tower: '+b.stack.length);
});
test('a bench slam turns a frozen player into a puck instead of spilling the tower',()=>{
  const s=market(2),[a,b]=s.players;s.items=[];s._.act.next=Infinity;
  put(a,s.act.benches[0].x,s.act.benches[0].z);step(s,{p0:{deploy:1}});
  put(b,0,0);b.cold=1.01;step(s);assert.ok(b.ice>0);
  b.stack=Array(6).fill('bun');put(b,1.2,0);put(a,0,0);a.a=0;b.inv=0;
  step(s,{p0:{ax:1,ay:0,fire:true}});
  assert.equal(b.stack.length,6);assert.ok(a.heave);
  step(s,{},Math.ceil(RULE.windup/DT));
  assert.ok(b.ice>0);assert.ok(b._.puck,'frozen victim becomes a puck');
  assert.equal(b.stack.length,6);
});
test('different seeds can open different village layouts',()=>{
  const plans=new Set(),stalls=new Set();
  for(const seed of [1,2,3,4,5,6,7,8,9,10,11,12]){
    const s=createFeast(people(6,true),{seed,acts:['market']});
    for(let i=0;i<3000&&s.phase!=='play';i++)step(s);
    plans.add(s._.level.plan);stalls.add(s._.level.stalls.map(o=>o[0]+','+o[1]).join('|'));
    const left=s._.level.stalls.filter(o=>o[0]<0).length,right=s._.level.stalls.filter(o=>o[0]>0).length;
    assert.equal(left,right);
  }
  assert.ok(plans.size>=2,'layouts vary: '+[...plans]);
  assert.ok(stalls.size>=2);
});
test('every hint is short and free of dashes',()=>{
  const s=market(2),[a]=s.players;quiet(s);
  const states=[()=>{},()=>a.stack=['fish'],()=>a.stack=Array(6).fill('bun'),()=>a.cold=.8,()=>{a.cold=0;a.ice=3},()=>{a.ice=0;a.stack=[];a.bench=1}];
  for(const set of states){set();const text=hintFor(s,a);assert.ok(text&&text.length<=20,text);assert.doesNotMatch(text,/[—–]/)}
});
