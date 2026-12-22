import test from 'node:test'
import assert from 'node:assert/strict'
import {TUNE,collide,groundAt,makeApi,random,spawn,updateBody,updateItems} from '../dist/js/feast/core.js'
import {combine} from '../dist/js/feast/cards.js'

const dt=1/30
function arena(grip=1){
  const p=spawn({id:'p'},{x:0,z:0},combine([]))
  const level={open:true,floor:0,solids:[],grip}
  const s={players:[p],act:{},events:[],items:[],_:{seq:0,def:{},level}}
  const api=makeApi(s,random(7),()=>s._.def)
  const tick=(k={})=>{updateBody(s,api,p,k,dt);collide(s,api,dt)}
  return {p,s,api,tick,level}
}

test('starting, reversing and braking respond on foot without changing top speed or air control',()=>{
  const {p,tick}=arena(),slide=arena(.36),air=arena()
  air.p.y=3;air.p.ground=false
  for(const move of [tick,slide.tick,air.tick])move({x:1})
  assert.ok(Number.isFinite(p.a))
  assert.ok(p.vx>TUNE.speed*.4)
  assert.ok(air.p.vx<slide.p.vx&&slide.p.vx<p.vx)
  for(let i=0;i<30;i++)tick({x:1})
  assert.ok(Math.abs(p.vx-TUNE.speed)<1e-6)
  tick({x:-1});tick({x:-1})
  assert.ok(p.vx<0)
  for(let i=0;i<3;i++)tick()
  assert.ok(Math.abs(p.vx)<TUNE.speed*.05)
})

test('jump starts on the first tick, does not repeat on hold, and accepts a tap just before landing',()=>{
  const {p,s,tick}=arena()
  tick({jump:true})
  assert.equal(p.vy,TUNE.jump-TUNE.gravity*dt)
  for(let i=0;i<40;i++)tick({jump:true})
  assert.equal(s.events.filter(e=>e.type==='jump').length,1)
  tick()
  Object.assign(p,{ground:false,y:.06,vy:-4});p._.coyote=0
  tick({jump:true})
  assert.ok(p.ground)
  tick()
  assert.ok(p.vy>0)
})

test('a dash tap near cooldown keeps its direction, fires only when ready, and never repeats on hold',()=>{
  const {p,tick,s}=arena()
  p.dashCd=3*dt
  tick({dash:true,y:-1})
  tick({ax:1})
  assert.equal(p.dash,0)
  tick({ax:1})
  assert.equal(p.vz,-TUNE.dashSpeed)
  assert.equal(p.dashCd,p.dashMax)
  for(let i=0;i<65;i++)tick({dash:true})
  assert.equal(s.events.filter(e=>e.type==='dash').length,1)
})

test('an early dash expires and interrupted or role-specific controls never replay',()=>{
  const pending=arena()
  pending.p.dashCd=3*dt;pending.tick({dash:true,x:1});pending.p.tumble=2*dt
  pending.tick();pending.tick()
  assert.equal(pending.p.dash,0)
  for(const state of ['early','tumble','down','ice','beast']){
    const {p,s,tick}=arena()
    p.dashCd=state==='early'?.2:dt*2
    if(state==='beast')s.act.beast=p.id
    else if(state!=='early')p[state]=1
    tick({dash:true,jump:state!=='early'})
    p.tumble=p.ice=0;p.down=false;delete s.act.beast
    for(let i=0;i<10;i++)tick()
    assert.equal(s.events.length,0,state)
  }
})

test('solid bounds follow moving platforms, circular edges and rectangular corners',()=>{
  const {level,p,s,tick}=arena()
  const box={x:9,y:0,z:0,w:2,d:2,h:.3}
  level.solids.push(box)
  assert.equal(groundAt(s,p).base,null)
  box.x=1.3;box.z=1.3
  assert.equal(groundAt(s,p).base,null)
  box.z=0
  assert.equal(groundAt(s,p).base,box)
  box.r=1;box.z=1
  assert.equal(groundAt(s,p).base,null)
  box.h=2;box.z=0
  tick({x:1})
  assert.ok(Math.abs(box.x-p.x-(box.r+TUNE.radius))<1e-6)
  assert.equal(p.vx,0)
})

test('distant goods are skipped while extended pickup range still works diagonally',()=>{
  const {p,s,api}=arena()
  p._.mods.reach=2
  api.item('a',1.4,0,1.4)
  api.item('b',2,0,2)
  api.item('c',0,0,18)
  updateItems(s,api,dt)
  assert.deepEqual(p.stack,['a'])
  assert.deepEqual(s.items.map(o=>o.kind),['b','c'])
})
