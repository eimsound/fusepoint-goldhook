import test from 'node:test'
import assert from 'node:assert/strict'
import {step} from '../../dist/js/sim.js'
import {at,distance} from '../../dist/js/gather/rules.js'
import {STOVE,WARMER,OUTLETS,ovenTime,pantry,carrying} from '../../dist/js/gather/games/kitchen.js'
import {rainSpot,WINDOWS} from '../../dist/js/gather/games/leaks.js'
import {FORKS} from '../../dist/js/gather/games/tracks.js'
import {BOWL,BOUNCE,reach,sendTo} from '../../dist/js/gather/games/lids.js'
import {blocked,connected,lampRoute,upstream,energize} from '../../dist/js/gather/games/lamps.js'
import {game,run,snap,press,moveTo,atTime,endPart,near} from './helpers.mjs'

test('dishes require two hands, the warmer has one space, overcooking restarts heat, and exits rotate',()=>{
  const s=game('kitchen',4),f=s.field
  moveTo(s,0,pantry(s));press(s,0)
  const d=carrying(f,0)
  moveTo(s,0,STOVE);press(s,0)
  assert.equal(d.where,'pot')
  d.heat=ovenTime[d.food]+4.24;step(s)
  assert.equal(d.heat,0)
  d.heat=ovenTime[d.food]+1;press(s,0)
  moveTo(s,0,OUTLETS[0]);press(s,0)
  assert.equal(s.progress,0);assert.equal(d.seal,false)
  moveTo(s,0,WARMER);press(s,0);assert.equal(d.where,'warm')
  moveTo(s,2,pantry(s));press(s,2)
  moveTo(s,2,WARMER);press(s,2);assert.ok(carrying(f,2))
  moveTo(s,1,WARMER);press(s,1);assert.ok(d.seal)
  atTime(s,30);step(s);assert.equal(f.door,1)
  moveTo(s,1,OUTLETS[1]);press(s,1)
  assert.equal(s.progress,1);assert.equal(d.where,'done')
})

test('a sliding plate is reserved for the receiver and acquires its stamp only on arrival',()=>{
  const s=game('kitchen',2),f=s.field
  moveTo(s,0,pantry(s));press(s,0)
  const d=carrying(f,0)
  moveTo(s,0,at(-6,1),0);moveTo(s,1,at(-2,1))
  press(s,0,'dash');assert.equal(d.where,'slide');assert.equal(d.to,1)
  assert.ok(!d.seal);run(s,18);assert.equal(carrying(f,1),d);assert.equal(d.seal,true)
})

test('leaks use individual basins, a two-second repair and a 4N flood limit. Crosswind shifts only the water',()=>{
  const s=game('leaks',4),f=s.field,h=f.holes[0]
  moveTo(s,0,h);press(s,0);assert.ok(!f.basins[0].held)
  run(s,59,{p0:{dash:true}});assert.ok(!h.fixed)
  step(s,{p0:{dash:true}});assert.ok(h.fixed)
  assert.ok(f.basins[0].fill>0)
  press(s,0);moveTo(s,0,WINDOWS[0]);step(s);assert.equal(f.basins[0].fill,0)
  s.flood=15.99;step(s);assert.equal(s.wet,1);assert.equal(s.flood,0)
  for(let i=0;i<4;i++)endPart(s)
  const leak=s.field.holes[0]
  near(rainSpot(s,leak).x-leak.x,1.72)
  assert.ok(s.field.basins.every(v=>v.held&&v.fill===0))
})

test('dispatch commits each crossing separately, brakes and retries one wrong box before the next shift',()=>{
  const s=game('tracks',5),f=s.field,lane=f.lanes[0],b=lane.boxes[0]
  assert.deepEqual(f.lanes.map(l=>l.boxes.length),[2,2,1])
  assert.equal(s.goal,25)
  assert.equal(snap(s,0).players.filter(p=>!p.hidden).length,2)
  b.town=3;lane.switches=[0,0,1]
  moveTo(s,0,FORKS[0]);press(s,0,'dash')
  assert.equal(b.age,0);assert.ok(f.cool[0]>5)
  run(s,126,{p0:{y:.09},p1:{y:.09}})
  assert.equal(b.route[0],0)
  lane.switches[0]=1
  assert.equal(b.route[0],0)
  run(s,131,{p0:{y:.09},p1:{y:.09}})
  assert.equal(b.lap,1)
  run(s,163,{p0:{y:.09},p1:{y:.09}})
  assert.equal(b.done,1)
  assert.ok(s.time<15)
  for(let i=0;i<3;i++)endPart(s)
  for(const l of s.field.lanes)if(l.boxes.length===2)assert.equal(l.boxes[0].town+l.boxes[1].town,3)
})

test('a broad lid needs a second holder on the same bank, and a shot must cross hands before it can score',()=>{
  const s=game('lids',4),f=s.field,b=f.balls[0]
  moveTo(s,0,at(-4,0),0);moveTo(s,2,at(-4,-1),0)
  moveTo(s,1,at(3,0),0)
  f.up[0]=1;f.up[2]=1
  assert.ok(reach(s,s.players[0])>2)
  f.up[2]=0;assert.ok(reach(s,s.players[0])<2)
  assert.ok(distance(s.players[0],sendTo(s,s.players[0],b))<=BOUNCE+1e-6)
  b.to=at(-4,0);b.flight=.02
  step(s,{p0:{dash:true}});assert.equal(b.holder,0)
  step(s);assert.equal(b.last,0);assert.equal(b.scoring,false)
  assert.equal(b.side,1)
  moveTo(s,1,b.to,0)
  assert.deepEqual(sendTo(s,s.players[1],b),BOWL)
  b.flight=.02;step(s,{p1:{fire:true}})
  assert.equal(b.scoring,true);assert.equal(b.last,1)
  run(s,42);assert.equal(s.progress,1)
})

test('all lamp paths fit four-step spans. An open circuit is retained, a manual cut is permanent',()=>{
  for(let n=2;n<=10;n++)for(let j=0;j<6;j++){
    const route=lampRoute(n,j),points=[route.source,...route.posts,route.target]
    let length=0
    for(let k=1;k<points.length;k++){
      assert.ok(connected(route,points[k-1],points[k]))
      length+=distance(points[k-1],points[k])
    }
    near(length,route.limit*(n+1)-route.unit)
    if(route.wall)assert.ok(blocked(route,route.source,route.target))
  }
  const s=game('lamps',3),f=s.field
  f.posts.forEach((q,j)=>moveTo(s,j,q))
  for(const p of s.players)press(s,p.i)
  assert.deepEqual(f.up,[-2,0,1])
  assert.ok(energize(s))
  moveTo(s,1,at(7,1))
  assert.ok(!energize(s));assert.deepEqual(f.on,[true,false,false])
  assert.deepEqual(f.up,[-2,0,1])
  moveTo(s,1,f.posts[1]);assert.ok(energize(s))
  assert.equal(upstream(s,2),null)
  press(s,1,'dash');assert.equal(f.up[1],-1);assert.equal(f.up[2],1)
  press(s,1);run(s,60)
  assert.equal(s.progress,1);assert.ok(s.field.up.every(q=>q===-1))
})

test('the second wave retains the relief player on a vacant bank and returns control on a movement',()=>{
  const s=game('lids',2,439,1)
  run(s,302)
  assert.equal(s.part,2)
  assert.equal(s.players[0].auto,true)
  step(s,{p0:{x:.51}})
  assert.equal(s.players[0].auto,false)
  assert.ok(s.players[0].vx>0)
})

test('a flat lid can hold one ball but cannot provide the shared raised area',()=>{
  const s=game('lids',4)
  moveTo(s,0,at(-4,0))
  moveTo(s,2,at(-4,.6))
  step(s,{p0:{fire:true},p2:{dash:true}})
  assert.ok(reach(s,s.players[0])<2)
  step(s,{p0:{fire:true},p2:{fire:true}})
  assert.ok(reach(s,s.players[0])>2)
})

test('dispatch views keep the other lanes and their switch sounds out of my scene',()=>{
  const s=game('tracks',5)
  moveTo(s,0,FORKS[0]);moveTo(s,3,FORKS[2])
  press(s,0);press(s,3)
  const v=snap(s,0)
  assert.ok(v.field.lanes[0])
  assert.deepEqual(v.field.lanes.slice(1),[null,null])
  assert.equal(v.events.filter(e=>e.type==='switch').length,1)
  assert.equal(v.events.at(-1).who,0)
})

test('empty dispatch time can prepare the actual next route. Changing shift keeps positions, settings and brake cooldown',()=>{
  const s=game('tracks',3),lane=s.field.lanes[0]
  lane.boxes.forEach(q=>q.done=1)
  step(s)
  assert.equal(lane.next.length,2)
  assert.ok(!snap(s,2).field.lanes[0])
  moveTo(s,0,FORKS[0]);press(s,0)
  const pos=at(s.players[0].x,s.players[0].z)
  s.field.cool[0]=3
  endPart(s)
  const next=s.field.lanes[0]
  assert.deepEqual(next.boxes.map(b=>b.town),lane.next)
  assert.deepEqual(next.switches,lane.switches)
  assert.ok(s.field.cool[0]>2.9)
  assert.equal(distance(pos,s.players[0]),0)
})

test('rain previews are absent until every leak closes and already include the next crosswind',()=>{
  const s=game('leaks',5)
  for(let i=0;i<3;i++)endPart(s)
  const f=s.field
  assert.ok(!f.preview)
  f.holes.forEach(h=>h.fixed=true)
  step(s)
  assert.equal(f.preview.length,5)
  moveTo(s,0,f.preview[0])
  endPart(s)
  assert.equal(s.field.wind,1)
  assert.deepEqual(s.field.holes.map(h=>rainSpot(s,h)),f.preview)
  assert.equal(distance(s.players[0],f.preview[0]),0)
})
