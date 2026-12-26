import test from 'node:test'
import assert from 'node:assert/strict'
import {step} from '../../dist/js/sim.js'
import {actionState} from '../../dist/js/gather/controls.js'
import {distance} from '../../dist/js/gather/rules.js'
import {KITCHEN,STOVE,WARMER,OUTLETS,carrying,ovenTime,waitingForCook} from '../../dist/js/gather/games/kitchen.js'
import {WINDOWS,RAIN,canDry} from '../../dist/js/gather/games/leaks.js'
import {FORKS,routeJob} from '../../dist/js/gather/games/tracks.js'
import {manualCatch,nextCatch} from '../../dist/js/gather/games/lids.js'
import {ownPost} from '../../dist/js/gather/games/lamps.js'
import {game,run,snap,press,moveTo,atTime,near} from './helpers.mjs'

const hud=(s,i=0)=>{const v=snap(s,i);return actionState(v,v.players[i])}

test('hot plates cool only in transit, bank one handoff and reheat in the same pot',()=>{
  const s=game('kitchen',3),f=s.field,d=f.dishes[0]
  Object.assign(d,{where:'pot',who:0,heat:ovenTime[d.food]})
  moveTo(s,0,STOVE);press(s,0)
  assert.ok(d.hot<=KITCHEN.hot&&d.hot>KITCHEN.hot-.1)
  moveTo(s,0,WARMER);press(s,0);const kept=d.hot
  run(s,220);near(d.hot,kept)
  moveTo(s,1,WARMER);step(s,{p1:{fire:true}})
  assert.equal(carrying(f,1),d);near(d.hot,kept+KITCHEN.boost)
  step(s);press(s,1)
  const left=d.hot
  moveTo(s,0,WARMER);step(s,{p0:{fire:true}});near(d.hot,left)
  d.hot=.04;moveTo(s,0,OUTLETS[0]);run(s,2);press(s,0)
  assert.equal(s.progress,0);assert.equal(hud(s).j,'回锅')
  moveTo(s,0,STOVE);step(s,{p0:{fire:true}})
  near(ovenTime[d.food]-d.heat,KITCHEN.reheat)
  run(s,38);press(s,0)
  assert.ok(d.hot>5);assert.equal(d.seal,true)
})

test('the kitchen crew parks the last dish and cannot take it away from a player',()=>{
  const s=game('kitchen',5,123,1)
  run(s,720)
  assert.equal(s.progress,2);assert.ok(waitingForCook(s))
  const d=s.field.dishes.find(d=>d.where==='warm')
  assert.ok(d);assert.match(hud(s).tip,/压轴菜/)
  moveTo(s,0,WARMER);press(s,0)
  assert.equal(carrying(s.field,0),d);assert.equal(s.field.cook,0)
  moveTo(s,0,OUTLETS[s.field.door]);press(s,0)
  assert.equal(s.progress,3);assert.equal(s.field.table,2);assert.equal(s.field.cook,-1)
})

test('window backflow can be stopped once per storm, with one subsequent painting rescue',()=>{
  const s=game('leaks',4),f=s.field
  f.holes.forEach(q=>q.fixed=true)
  atTime(s,RAIN.backflow);step(s)
  assert.ok(s.flood>0)
  s.wet=2;s.progress=1;s.flood=7
  for(const i of [0,1])moveTo(s,i,WINDOWS[f.drain])
  const held={p0:{dash:true},p1:{dash:true}}
  run(s,20,held);assert.ok(!f.clear);assert.equal(hud(s).k,'通沟')
  step(s);assert.equal(f.pump,0)
  run(s,33,held);assert.ok(f.clear);assert.ok(s.flood<7)
  assert.ok(canDry(s));assert.equal(hud(s).k,'晾画')
  run(s,48,held);assert.equal(s.wet,1);assert.equal(s.progress,2)
  run(s,52,held);assert.equal(s.wet,1);assert.ok(!canDry(s))
})

test('two crews on a lever get one throw, with a short latch and a truthful next-box cue',()=>{
  const s=game('tracks',4),f=s.field,lane=f.lanes[0]
  run(s,15);assert.equal(lane.boxes[0].age,0)
  for(const i of [0,1])moveTo(s,i,FORKS[0])
  step(s,{p0:{fire:true},p1:{fire:true}})
  assert.equal(lane.switches[0],1);assert.equal(f.wait,false)
  step(s);press(s,1);assert.equal(lane.switches[0],1)
  run(s,4);press(s,1);assert.equal(lane.switches[0],0)
  assert.equal(hud(s).muteJ,true);run(s,5)
  Object.assign(lane.boxes[0],{age:3.8,route:[0,0],town:2})
  Object.assign(lane.boxes[1],{age:.8,route:[],town:3})
  assert.equal(routeJob(lane,s.players[0]).i,1)
  assert.equal(hud(s).ready,1)
  lane.switches[0]=1
  assert.equal(hud(s).ready,0);assert.match(hud(s).tip,/方向对/)
})

test('dispatch ahead is shared by the whole shipment and preserves preselected levers',()=>{
  const s=game('tracks',4),f=s.field
  moveTo(s,0,FORKS[0]);press(s,0)
  for(const b of f.lanes[0].boxes)b.done=1
  run(s,48);assert.ok(!f.canSend)
  for(const b of f.lanes[1].boxes)b.done=1
  run(s,48);assert.ok(f.canSend);assert.equal(hud(s).k,'发下批')
  const next=f.lanes[0].next.slice(),switches=f.lanes[0].switches.slice()
  press(s,0,'dash')
  assert.equal(s.part,2);assert.ok(!s.field.wait)
  assert.deepEqual(s.field.lanes[0].switches,switches)
  assert.deepEqual(s.field.lanes[0].boxes.map(q=>q.town),next)
})

test('a nearer bot never steals a featured catch and the follow-up is readable before release',()=>{
  const s=game('lids',6,33,1),f=s.field,b=f.balls[0]
  const featured=f.balls.filter(ball=>manualCatch(s,ball))
  assert.equal(featured.length,2);assert.ok(featured[1].flight-featured[0].flight>1.5)
  run(s,71)
  moveTo(s,0,{x:b.to.x+.5,z:b.to.z},0);moveTo(s,2,b.to,0)
  assert.equal(nextCatch(s,s.players[0]),b)
  run(s,3,{p0:{dash:true}})
  assert.equal(b.holder,0);assert.equal(hud(s).k,'松手弹')
  step(s);assert.equal(b.last,0);assert.equal(b.played,true)
  assert.equal(nextCatch(s,s.players[0]),featured[1])
})

test('the final scoring arc finishes across the round boundary',()=>{
  const s=game('lids',2),b=s.field.balls[0]
  atTime(s,9.98);Object.assign(b,{start:9,flight:1.27,scoring:true,relay:true})
  step(s);assert.equal(s.part,1)
  run(s,12);assert.equal(s.part,2);assert.equal(s.progress,1)
})

test('either bank can make the featured catch when the other operator steps away',()=>{
  for(const seat of [0,1]){
    const s=game('lids',3,114,2)
    run(s,300)
    const b=s.field.balls[0]
    assert.ok(manualCatch(s,b))
    for(let t=0;t<254;t++){
      if(b.side===seat&&!b.scoring){
        moveTo(s,seat,b.to,0)
        step(s,{['p'+seat]:{fire:true}})
      }else step(s)
    }
    assert.ok(b.played)
    assert.equal(b.done,1)
  }
})

test('an unattended station leaves the loading track when the last operator disconnects and accepts them back',()=>{
  const s=game('tracks',4,114,1),p=s.players[0],lane=s.field.lanes[0]
  run(s,130);assert.ok(s.field.wait)
  p.bot=true
  run(s,8);assert.ok(!s.field.wait&&p.auto&&lane.boxes[0].age>0)
  p.bot=false
  const x=p.x;step(s,{p0:{x:.75}})
  assert.ok(!p.auto&&p.x>x)
  atTime(s,14.97);step(s)
  assert.ok(s.field.wait)
  assert.equal(s.field.lanes[0].boxes[0].age,0)
})

test('the first lamp can be armed early and cancelled before the source arrives',()=>{
  for(const cancel of [true,false]){
    const s=game('lamps',5,114,1),f=s.field
    const start={x:f.source.x+f.limit+.8,z:f.source.z}
    moveTo(s,0,start);press(s,0)
    assert.ok(f.armed[0]>s.time)
    if(cancel)press(s,0,'dash')
    moveTo(s,0,f.source);step(s)
    assert.equal(f.up[0],cancel?-1:-2)
    assert.equal(f.armed[0],0)
  }
})

test('holding after wiring pulls to my own notch, with finite coordinates',()=>{
  const s=game('lamps',5,33,1),f=s.field
  moveTo(s,0,f.source);step(s,{p0:{fire:true}})
  assert.equal(f.up[0],-2)
  const post=ownPost(s,s.players[0]);assert.equal(post,f.posts[0])
  for(let i=0;i<28;i++){
    step(s,{p0:{fire:true}})
    assert.ok(Number.isFinite(s.players[0].x+s.players[0].z))
  }
  near(distance(s.players[0],post),0)
  assert.equal(hud(s).j,'拢线')
})

test('a short voltage dip keeps charge but does not award an open circuit',()=>{
  const s=game('lamps',3),f=s.field
  f.posts.forEach((p,i)=>moveTo(s,i,p))
  s.players.forEach((p,i)=>press(s,i))
  run(s,43);assert.ok(f.closed)
  const charge=f.held
  moveTo(s,1,{x:6,z:8});run(s,5)
  near(charge,f.held);assert.equal(s.progress,0);assert.ok(!f.closed)
  run(s,10);assert.ok(f.held<charge)
  moveTo(s,1,f.posts[1]);run(s,45)
  assert.equal(s.progress,1)
})

for(const id of ['kitchen','leaks','tracks','lids','lamps'])test(id+' leaves a real job for the player while an all-computer crew can finish',()=>{
  for(const humans of [1,0]){
    const s=game(id,6,492,humans)
    for(let i=0;s.phase==='play'&&i<3500;i++)step(s)
    assert.equal(s.phase,'recap');assert.equal(s.progress>=s.goal,!humans)
  }
})
