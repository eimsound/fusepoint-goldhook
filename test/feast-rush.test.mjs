import test from 'node:test'
import assert from 'node:assert/strict'
import {createFeast,stepFeast,snapshotFeast} from '../dist/js/feast/index.js'
import {groundAt} from '../dist/js/feast/core.js'
import {BAR,DOORS,FINISH,LAST,PIT,barAngle,buildCourse,bunAt,doorHalf,gateOpen,middle,paceCourse,pose,roadSpan,rolling,trainAt} from '../dist/js/feast/acts/rush.js'
import {nearSolids} from '../dist/js/feast/core.js'

const DT=1/30
const people=(n,bots=n)=>Array.from({length:n},(_,i)=>({id:'p'+i,name:'P'+i,skin:i,bot:i>=n-bots}))
const open=(n,seed=1,bots=0)=>{const s=createFeast(people(n,bots),{acts:['rush'],seed});while(s.phase!=='play')stepFeast(s,{},DT);return s}
const put=(s,i,u,o={})=>Object.assign(s.players[i],{x:0,y:0,z:-u,vx:0,vy:0,vz:0,tumble:0,dash:0,inv:0,...o})
const run=(s,seconds,inputs={},each)=>{for(let t=0;t<seconds&&s.phase==='play';t+=DT){stepFeast(s,typeof inputs==='function'?inputs():inputs,DT);each?.(s)}}

test('the client can rebuild and pose the exact course from its seed',()=>{
  const s=open(2,9);assert.deepEqual(Object.keys(snapshotFeast(s,'p0').level).sort(),['d','seed','w'])
  run(s,7)
  const copy=buildCourse(s.level.seed);pose(copy,s.t+DT,s.act.fall)
  assert.equal(copy.solids.length,s._.level.solids.length)
  for(const [i,q] of copy.solids.entries())for(const k of ['x','y','z','w','h','d'])assert.ok(Math.abs(q[k]-s._.level.solids[i][k])<1e-6,q.kind+' '+k)
  assert.deepEqual(rolling(copy,12.3),rolling(buildCourse(s.level.seed),12.3))
})

test('the course has ground under every checkpoint, and both directions exist',()=>{
  const sides=new Set()
  for(let seed=1;seed<30;seed++){
    const c=buildCourse(seed*7919);sides.add(c.m);pose(c,0)
    for(const q of c.cps)assert.ok(c.solids.some(o=>Math.abs(o.y+o.h-q.y)<.5&&Math.abs(q.x-o.x)<o.w/2&&Math.abs(-q.u-o.z)<o.d/2+.5),'checkpoint '+q.u)
    assert.ok(c.cps.every((q,i)=>!i||q.u>c.cps[i-1].u))
  }
  assert.deepEqual([...sides].sort(),[-1,1])
})

test('a fall puts the rider back at the last checkpoint within a second',()=>{
  const s=open(2),cp=s._.act.course.cps[2]
  put(s,0,cp.u,{x:cp.x});run(s,.2);assert.ok(s.players[0]._.cp>=2)
  put(s,0,105,{x:-7.6*s._.act.course.m,y:-.4});let took=0
  run(s,1,{},()=>{if(s.players[0].y<-.2)took+=DT})
  assert.ok(took<1);assert.ok(s.players[0].y>-.2&&-s.players[0].z<cp.u+8&&-s.players[0].z>cp.u-10)
  assert.equal(s.players[0]._.stats.falls,1)
})

test('a freight car never carries a rider away for long',()=>{
  const s=open(2),car=s._.act.course.lanes[0].cars.find(q=>Math.abs(q.x)<5);put(s,0,-car.z,{x:car.x,y:car.y+car.h});run(s,3)
  assert.ok(s.players[0]._.stats.falls>=1&&Math.abs(s.players[0].x)<8)
})

test('belts carry riders, the wrong lane carries them back',()=>{
  const s=open(2),c=s._.act.course,[slow,fast]=[c.belts.find(q=>q.vz>0&&q.z>-31),c.belts.find(q=>q.vz<0&&q.z>-31)]
  put(s,0,24,{x:slow.x,inv:9});put(s,1,18,{x:fast.x,inv:9})
  const [a,b]=s.players.map(p=>p.z);run(s,.8)
  assert.ok(s.players[0].z>a+1);assert.ok(s.players[1].z<b-2)
})

test('chopsticks knock over anyone who stays down and miss anyone who jumps',()=>{
  const s=open(2),c=s._.act.course,q=c.sweeps[0];let hit=false
  put(s,0,-q.z-1.6,{x:q.x});run(s,4,{},()=>{hit||=s.players[0].tumble>0});assert.ok(hit)
  // The arm passes under a rider who is above the bar.
  const angle=barAngle(q,s.t+DT);put(s,1,0,{x:q.x+Math.cos(angle)*3,z:q.z+Math.sin(angle)*3,y:BAR.y+BAR.r+.4});stepFeast(s,{},DT)
  assert.equal(s.players[1].tumble,0)
})

test('loose tiles drop after a warning and come back, the girder stays',()=>{
  const s=open(2),c=s._.act.course,tile=c.tiles[4],girder=c.solids.find(q=>q.kind==='girder')
  put(s,0,-tile.z,{x:tile.x});put(s,1,100,{x:girder.x});stepFeast(s,{},DT);stepFeast(s,{},DT)
  assert.equal(s.act.fall.length,1);run(s,.5);assert.ok(tile.y>-.6)
  run(s,1);assert.ok(tile.y<-3);assert.ok(s.players[1].y>-.1&&-s.players[1].z>95)
  run(s,2.5);assert.ok(Math.abs(tile.y+.55)<.01)
})

test('gates open and close, and a rising gate tosses the rider over it',()=>{
  const s=open(2),q=s._.act.course.gates[0].doors[2],seen=new Set()
  for(let t=0;t<6;t+=.05)seen.add(gateOpen(q,t));assert.equal(seen.size,2)
  while(gateOpen(q,s.t+DT*3))stepFeast(s,{},DT);while(!gateOpen(q,s.t+DT*3))stepFeast(s,{},DT)
  while(gateOpen(q,s.t+DT*3))stepFeast(s,{},DT)
  let up=0;put(s,0,-q.z,{x:q.x});run(s,1,{},()=>{up=Math.max(up,s.players[0].vy)})
  assert.ok(up>8);assert.ok(-s.players[0].z>-q.z)
})

test('slamming a tangyuan into a bowl pays the rider and boosts them',()=>{
  const s=open(2),g=s._.act.course.goals[0],b=s.act.balls[2]
  Object.assign(b,{x:g.x,y:0,z:g.z+5});b._.vx=b._.vz=b._.wait=0
  put(s,0,-g.z-7.4,{x:g.x,a:-Math.PI/2});run(s,1.6,{p0:{x:0,y:-1,dash:true}})
  assert.equal(s.players[0]._.stats.goals,1);assert.ok(s.players[0]._.extra>=30)
})

test('a rolling tangyuan flattens whoever it reaches',()=>{
  const s=open(2);let flat=false
  const ball=rolling(s._.act.course,s.t).find(q=>-q.z>250&&-q.z<270)||{x:s._.act.course.rollers[1].x}
  put(s,0,258,{x:ball.x,y:1.3});run(s,4,{},()=>{flat||=s.events.some(e=>e.type==='flat'&&e.pid==='p0')})
  assert.ok(flat)
})

test('arrival order decides the bonus and finishers fight from the roof',()=>{
  const s=open(3)
  put(s,0,368.9);stepFeast(s,{},DT);put(s,1,368.9);stepFeast(s,{},DT)
  assert.deepEqual(s.act.done,['p0','p1']);assert.ok(s.players[0].score>s.players[1].score)
  put(s,2,340,{inv:0});let hit=false
  run(s,6,()=>({p0:{x:0,y:0,fire:true}}),()=>{hit||=s.players[2].tumble>0})
  assert.ok(hit,'the battery reaches the runner');assert.ok(s.players[0].y>3)
})

test('the doors close, and one last leap still counts',()=>{
  assert.equal(doorHalf(DOORS-1),4);assert.ok(doorHalf(80)<1.5);assert.ok(trainAt(buildCourse(1),DOORS)===0)
  const s=open(3);s.t=79.9;s.left=.05
  put(s,0,363,{y:1.2,vz:-9,vy:3,ground:false});put(s,1,363)
  while(s.phase==='play')stepFeast(s,{},DT)
  assert.deepEqual(s.act.leap,['p0']);const rank=id=>s.lastModeResult.find(q=>q.id===id).rank
  assert.equal(rank('p0'),1);assert.ok(s.players[0].score>s.players[1].score+100)
})

test('the first arrival starts the departure clock and the client poses the same doors',()=>{
  const s=open(6);s.t=46;s.left=34;put(s,0,368.9);stepFeast(s,{},DT)
  const [from,shut]=s.act.doors;assert.ok(from>=46&&from<49&&shut<57);assert.ok(Math.abs(s.left-(shut+.6-s.t))<.1)
  const copy=buildCourse(s.level.seed);copy.doors=snapshotFeast(s,'p1').act.doors
  for(const t of [from+2,shut]){pose(copy,t);pose(s._.act.course,t);assert.deepEqual(copy.train.half,s._.act.course.train.half);assert.equal(copy.train.x,s._.act.course.train.x)}
  assert.ok(copy.train.half<1.4)
  // A very early winner cannot shut everybody else out.
  const q=open(6);q.t=20;q.left=60;put(q,0,368.9);stepFeast(q,{},DT);assert.ok(q.t+q.left>=LAST.soonest-.1)
})

test('a jump at the closing doors is hauled in by the nearest rider aboard',()=>{
  const s=open(3);s.t=46;s.left=34;put(s,0,368.9);stepFeast(s,{},DT)
  const leap={y:1.2,vz:-9,vy:3,ground:false},T=s._.act.course.train
  put(s,1,365,{...leap,x:T.x+T.half+1.5});stepFeast(s,{},DT);assert.equal(s.act.leap.length,0,'too early for a rescue')
  s.t=s.act.doors[1]-1;s.left=1.6;const before=s.players[0].score
  put(s,1,365,{...leap,x:T.x+T.half+1.5});stepFeast(s,{},DT)
  assert.deepEqual(s.act.leap,['p1']);assert.equal(s.players[0].score,before+LAST.help)
  assert.ok(s.events.some(e=>e.move==='pull'&&e.by==='p0'&&e.pid==='p1'))
  while(s.phase==='play')stepFeast(s,{},DT);assert.deepEqual(s.act.done,['p0','p1'])
})

test('bots on easy arrive later than bots on hard',()=>{
  const first=difficulty=>{let sum=0;for(let seed=1;seed<=4;seed++){const s=createFeast(people(5),{acts:['rush'],seed:seed*77,difficulty});while(s.phase!=='play')stepFeast(s,{},DT);while(!s.act.done.length)stepFeast(s,{},DT);sum+=s.t}return sum/4}
  assert.ok(first('easy')>first('hard')+3)
})

test('hazards never sit where a waiting player respawns',()=>{
  const c=buildCourse(5)
  for(const q of c.cps)for(let t=0;t<20;t+=.1){
    for(const s of c.sweeps)assert.ok(Math.hypot(q.x-s.x,-q.u-s.z)>s.len+.5||q.u===340.5||q.u===64||q.u===49.5)
    for(const r of rolling(c,t))assert.ok(Math.hypot(q.x-r.x,-q.u-r.z)>1.5||r.y>q.y+2||r.y<-2)
    const b=bunAt(c,t);assert.ok(Math.hypot(q.x-b.x,-q.u-b.z)>c.bun.r+1)
  }
})

for(const n of [2,5,10])test(n+' bots reach the train at mixed speed without getting stuck',()=>{
  const times=[];let total=0,home=0,big=0
  for(let seed=1;seed<=4;seed++){
    const s=open(n,seed*101,n),seen=new Set();total+=n
    run(s,80,{},()=>{for(const id of s.act.done)if(!seen.has(id)){seen.add(id);times.push(s.t)}
      if(Math.round(s.t*30)%30===0)big=Math.max(big,JSON.stringify(snapshotFeast(s,'p0')).length)})
    home+=seen.size
    for(const p of s.players)assert.ok(Number.isFinite(p.score)&&p.score>150)
  }
  times.sort((a,b)=>a-b);const median=times[times.length>>1]
  assert.ok(home>=total*.85,home+' of '+total);assert.ok(median>44&&median<65,'median '+median);assert.ok(times.at(-1)-times[0]>5)
  assert.ok(big<12288,'snapshot '+big)
})

test('the same seed and inputs always give the same race',()=>{
  const play=()=>{const s=open(6,77,6);run(s,40);return JSON.stringify(s.players.map(p=>[p.x,p.z,p.score]))}
  assert.equal(play(),play())
})

test('solid ground reaches from the hall to the finish except for the gaps',()=>{
  const s=open(2),c=s._.act.course;let gap=0,widest=0
  for(let u=0;u<FINISH-1;u+=.25){const x=u>122&&u<152?15*c.m:middle(c,u);if(groundAt(s,{x,y:4,z:-u}).top<PIT+.1)widest=Math.max(widest,gap+=.25);else gap=0}
  assert.ok(widest<6,'widest hole '+widest)
})

test('luggage still blocks and still holds a rider after it has moved',()=>{
  const s=open(1,3),c=s._.act.course
  let miss=0,n=0,topMiss=0
  for(let t=0;t<18;t+=DT){
    pose(c,s.t+DT)
    for(const q of c.boxes){
      n++
      let hit=false
      nearSolids(s._.level,q.z,.45,o=>{if(o===q)hit=true})
      if(!hit)miss++
      if(q.y>-.05&&groundAt(s,{x:q.x,y:q.y+q.h+.05,z:q.z}).base!==q)topMiss++
    }
    stepFeast(s,{},DT)
  }
  assert.equal(miss,0,'ghost boxes '+miss+'/'+n)
  assert.equal(topMiss,0,'boxes dropped riders '+topMiss+'/'+n)
  let box=null
  for(let i=0;i<240&&!box;i++){
    pose(c,s.t+DT)
    box=c.boxes.find(q=>q.y>-.05)
    if(!box)stepFeast(s,{},DT)
  }
  assert.ok(box)
  put(s,0,-box.z,{x:box.x,z:box.z,inv:9})
  stepFeast(s,{},DT)
  const p=s.players[0]
  assert.ok(Math.abs(p.x-box.x)>box.w/2-.05||Math.abs(p.z-box.z)>box.d/2-.05,'stood inside a suitcase')
})

test('seeds change the racing line, not only the mirror',()=>{
  const keys=new Set()
  for(let seed=1;seed<=80;seed++){
    const c=buildCourse(seed*97)
    keys.add([c.weave,c.mood,c.sweeps.map(q=>q.x.toFixed(2)+':'+(-q.z).toFixed(1)).join(','),c.tiles[0].x.toFixed(2),c.gates[0].doors[0].period.toFixed(2)].join('|'))
  }
  assert.ok(keys.size>=12,'only '+keys.size+' layouts')
})

test('boarding during an empty dash keeps the roof dash speed',()=>{
  const calm=open(1,5),dashed=open(1,5)
  put(calm,0,368.9);stepFeast(calm,{},DT)
  put(dashed,0,8);stepFeast(dashed,{p0:{x:0,y:-1,dash:true}},DT)
  const rider=dashed.players[0]
  assert.ok(rider.dash>0&&rider._.mods.dash<rider._.dashMod)
  put(dashed,0,368.9,{dash:rider.dash,dashCd:rider.dashCd});stepFeast(dashed,{},DT)
  assert.deepEqual(calm.act.done,['p0']);assert.deepEqual(dashed.act.done,['p0'])
  for(const s of [calm,dashed])Object.assign(s.players[0],{dashCd:0,inv:0,tumble:0})
  stepFeast(calm,{p0:{x:0,y:-1,dash:true}},DT)
  stepFeast(dashed,{p0:{x:0,y:-1,dash:true}},DT)
  const speed=s=>Math.hypot(s.players[0].vx,s.players[0].vz)
  assert.ok(Math.abs(speed(dashed)-speed(calm))<.05,'roof dash '+speed(dashed)+' vs '+speed(calm))
  assert.equal(dashed.players[0]._.mods.dash,calm.players[0]._.mods.dash)
})

test('a blind dash on empty floor is slower than a dash that ducks a chopstick',()=>{
  const empty=open(1,5),taught=open(1,5),q=taught._.act.course.sweeps[0]
  put(empty,0,8);put(taught,0,-q.z,{x:q.x})
  run(empty,.28,{p0:{x:0,y:-1,dash:true}})
  run(taught,.28,{p0:{x:0,y:-1,dash:true}})
  assert.ok(-empty.players[0].z<8+3.4,'empty dash still rockets '+(-empty.players[0].z-8))
  assert.ok(-taught.players[0].z>-q.z+2.6,'useful dash lost its burst')
  assert.ok(-taught.players[0].z-(-q.z)>-empty.players[0].z-8)
})

test('holding the centre line is no longer a free ride through the hotpot',()=>{
  const s=open(1,11);let fell=false
  put(s,0,50,{x:0,inv:9})
  run(s,3.2,{p0:{x:0,y:-1}},()=>{fell||=s.players[0].y<PIT+.6||(s.players[0]._.stats.falls||0)>0})
  assert.ok(fell)
})

test('the last chopsticks cover the roadside and easy difficulty slows them',()=>{
  const c=buildCourse(21),last=c.sweeps.at(-1),[lo,hi]=roadSpan(c,-last.z)
  assert.ok(last.len>=(hi-lo)/2-.15,'last chopstick leaves an edge')
  const easy=paceCourse(buildCourse(21),'easy'),normal=paceCourse(buildCourse(21),'normal')
  assert.ok(Math.abs(easy.sweeps[0].v)<Math.abs(normal.sweeps[0].v)*.85)
})

test('old hill safe lines are no longer always safe',()=>{
  const c=buildCourse(9);let hits=0
  for(let t=0;t<8;t+=.05)for(const q of rolling(c,t))if(Math.abs(Math.abs(q.x)-2)<.55&&q.y>0)hits++
  assert.ok(hits>8,'safe line still empty '+hits)
})
