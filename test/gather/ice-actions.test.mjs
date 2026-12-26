import test from 'node:test'
import assert from 'node:assert/strict'
import {snapshot,step} from '../../dist/js/sim.js'
import {at} from '../../dist/js/gather/rules.js'
import {PHOTO_REACH} from '../../dist/js/gather/games/album.js'
import {choices} from '../../dist/js/gather/games/minds.js'
import {answers} from '../../dist/js/gather/games/mime.js'
import {TEA} from '../../dist/js/gather/games/carry.js'
import {strength,reachLedge} from '../../dist/js/gather/games/lion.js'
import {flightPreview} from '../../dist/js/gather/games/kite.js'
import {gateTime} from '../../dist/js/gather/games/boat.js'
import {BASE} from '../../dist/js/gather/games/snowball.js'
import {atTime,game,moveTo,near,press,run,snap} from './helpers.mjs'

test('album calls use the vacancies after this step and stop when the last guest arrives',()=>{
  const s=game('album',4),f=s.field,q=f.frames[0]
  moveTo(s,0,at(q.x,q.z+PHOTO_REACH+.02))
  step(s,{p0:{y:-1,dash:true}})
  assert.equal(f.owners[0],0)
  assert.equal(f.owners[f.wave.index],-1)
  for(let i=1;i<4;i++)moveTo(s,i,f.frames[i])
  step(s,{p1:{dash:true}})
  assert.equal(f.wave,null)
  assert.equal(s.events.filter(e=>e.type==='call').length,1)
  assert.notEqual(s.players[1].pose,'wave')
})

test('minds lets voters return to the door and never manufactures a majority from an empty poll',()=>{
  const s=game('minds',4)
  run(s,8,{p0:{x:1}});run(s,8,{p0:{x:-1}})
  run(s,240)
  assert.deepEqual(s.field.counts,[0,0,0])
  for(const p of s.players)assert.equal(snap(s,p.i).field.mine,-1)
  moveTo(s,0,choices[2]);press(s,0,'dash')
  assert.equal(snap(s,0).field.mine,2)
  assert.deepEqual(snap(s,1).field.counts,[0,0,0])
})

test('mime presents the gestures without telegraphing a bot actor’s mark and respects a withdrawal',()=>{
  const s=game('mime',4)
  step(s,{p0:{fire:true}})
  moveTo(s,1,answers[1]);press(s,1);press(s,1,'dash')
  run(s,100)
  assert.ok(snap(s,0).players[0].intent)
  for(const viewer of [undefined,'p1']){
    const v=snapshot(s,viewer)
    assert.equal(v.players[0].intent,undefined)
    assert.equal(v.field.task,undefined)
    assert.ok(Number.isFinite(v.players[0].x))
  }
  run(s,220)
  assert.equal(snap(s,1).field.vote,-1)
  assert.equal(s.players[1].auto,false)
  press(s,1)
  assert.equal(snap(s,1).field.vote,1)
})

test('thread never treats cycling as consent to a new offer, regardless of seat order',()=>{
  for(const [i,a,b] of [[0,1,2],[2,0,1]]){
    const s=game('thread',4),f=s.field
    s._.secret.back[i]=2;s._.secret.back[a]=0;s._.secret.back[b]=1;s._.secret.back[3]=3
    moveTo(s,i,at(0,0),0);moveTo(s,a,at(4,0));moveTo(s,b,at(0,4));moveTo(s,3,at(-4,0))
    press(s,i)
    assert.equal(f.chosen[i],a)
    const cycle={['p'+a]:{dash:true},['p'+b]:{dash:true}}
    step(s,{...cycle,['p'+i]:{y:1,fire:true}})
    run(s,5,cycle)
    assert.equal(f.offers[a],b)
    assert.equal(f.yes[a]||f.yes[b],false)
    assert.equal(s.progress,0)
    step(s);step(s,cycle)
    assert.equal(f.links[a],b)
    assert.equal(s.progress,1)
  }
})

test('seats renews an explicit second request, then clears it after one swap',()=>{
  const s=game('seats',4),f=s.field
  f.number=[1,2,3,4];f.order=[1,0,3,2]
  press(s,0);run(s,50);press(s,0);run(s,58)
  assert.equal(f.request[0]?.to,1)
  press(s,1,'dash')
  assert.deepEqual(f.order,[0,1,3,2])
  assert.ok(f.request.every(r=>!r))
  press(s,0,'dash');run(s,60)
  assert.equal(f.request[0],null)
})

test('a turning table must settle for two full seconds before a tea refill',()=>{
  const s=game('carry',2),q=s.field.tables[0]
  Object.assign(q,TEA[1],{gates:2,soups:2,a:0})
  for(let i=0;i<65;i++){
    const x=-Math.sin(q.a),y=Math.cos(q.a)
    step(s,{p0:{x,y},p1:{x:-x,y:-y}})
  }
  near(q.x,TEA[1].x);near(q.z,TEA[1].z)
  assert.ok(Math.abs(q.a)>1)
  assert.equal(q.tea,0);assert.equal(q.soups,2)
  run(s,59);assert.equal(q.soups,2)
  step(s);assert.equal(q.soups,3);assert.equal(q.used,2)
})

test('lion buffers a fresh lift after a grip, never one held before the grip',()=>{
  for(const early of [false,true]){
    const s=game('lion',2),q=s.field.lions[0]
    const head=s.players.find(p=>p.side===0),tail=s.players[1-head.i]
    press(s,head.i)
    const lift={[tail.id]:{fire:true}}
    run(s,Math.round((strength(q)-.21)/.66*30),lift)
    step(s)
    for(let n=0;n<30&&!reachLedge(q);n++)step(s,early?lift:{})
    assert.ok(reachLedge(q))
    step(s,{[head.id]:{dash:true},...(early?lift:{})})
    assert.ok(q.grip)
    run(s,10,lift)
    if(early){
      assert.equal(q.state,'caught')
      step(s);press(s,tail.i)
    }
    assert.equal(q.pole,1)
    assert.equal(s.events.filter(e=>e.type==='step').length,1)
  }
})

test('kite preview follows the real trajectory across the first hoop and through a snag',()=>{
  for(const snag of [false,true]){
    const s=game('kite',2),f=s.field
    f.wind=.99;f.line=3.1;f.lineX=f.rings[0].x+(snag?1.14:0)
    moveTo(s,0,at(f.lineX,4.25))
    f.kite=snag?{x:f.lineX,h:6.5}:{x:2.4,h:6}
    const before=structuredClone(f),preview=flightPreview(s)
    assert.deepEqual(f,before)
    assert.equal(preview.length,6)
    for(const q of preview){
      run(s,5)
      near(q.x,f.kite.x);near(q.h,f.kite.h)
    }
    assert.equal(f.caught,snag)
    assert.equal(s.progress,snag?0:1)
  }
})

test('kite fills exactly one vacant fan duty for an active pilot and relinquishes it on input',()=>{
  for(const n of [3,6,10]){
    const s=game('kite',n)
    run(s,89,{p0:{dash:true}})
    assert.ok(s.players.every(p=>!p.auto))
    run(s,65,{p0:{dash:true}})
    assert.deepEqual(s.players.filter(p=>p.auto).map(p=>p.i),[1])
    assert.ok(s.field.wind>0)
    step(s,{p0:{dash:true},p1:{x:1}})
    assert.ok(s.players.every(p=>!p.auto))
  }
})

test('boat brakes stop a practice partner mid-stroke but leave another player in control',()=>{
  for(const n of [2,6,10]){
    const s=game('boat',n,61,1),f=s.field
    moveTo(s,0,at(1.4,0))
    press(s,0)
    for(let t=0;t<40&&!f.oars.slice(1).some(Boolean);t++)step(s)
    assert.ok(f.oars.slice(1).some(Boolean))
    step(s,{p0:{dash:true}})
    assert.equal(f.push,0)
    assert.ok(f.oars.every(t=>!t))
    assert.equal(f.helpUntil,0)
  }
  const s=game('boat',2)
  step(s,{p1:{fire:true}})
  step(s,{p0:{dash:true}})
  assert.equal(s.field.push,-1)
})

test('boat coasts after the final gate without accepting strokes or crouches',()=>{
  const s=game('boat',2),f=s.field
  f.next=f.course.length-1
  atTime(s,gateTime(f.next)-1/30);step(s)
  assert.equal(f.next,f.course.length)
  run(s,5,{p0:{fire:true},p1:{dash:true}})
  assert.equal(f.push,0)
  assert.deepEqual(f.crouch,[0,0])
  assert.ok(!s.events.some(e=>e.type==='splash'))
})

test('snowball holds a pack through cooldown, and release or loss of contact cancels without a shove',()=>{
  for(const cancel of ['release','leave','none']){
    const s=game('snowball',2),f=s.field,b=f.ball
    Object.assign(b,BASE,{size:4});f.gate=2;f.lock=.4;f.carrying[0]=true
    moveTo(s,0,at(b.x,b.z+1.8))
    const hold={p0:{fire:true}}
    run(s,5,hold)
    near(b.z,BASE.z);near(b.vz,0)
    if(cancel==='leave')moveTo(s,0,at(b.x,b.z+4))
    run(s,7,cancel==='release'?{}:hold)
    assert.equal(f.done,cancel==='none')
    assert.equal(f.carrying[0],cancel!=='none')
    assert.equal(b.size,cancel==='none'?5:4)
    near(b.z,BASE.z)
  }
})

test('two simultaneous packs at a gate limit use one chip without moving the ball',()=>{
  const s=game('snowball',2),f=s.field,b=f.ball
  f.carrying.fill(true)
  moveTo(s,0,at(b.x+1.5,b.z));moveTo(s,1,at(b.x,b.z+1.8))
  step(s,{p0:{fire:true},p1:{fire:true}})
  assert.equal(b.size,3)
  assert.equal(f.carrying.filter(Boolean).length,1)
  near(b.vz,0);near(b.vx,0)
})
