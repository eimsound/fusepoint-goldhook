import test from 'node:test'
import assert from 'node:assert/strict'
import {receiveInput,consumeInputs} from '../dist/js/room.js'
import {handTarget,passTarget} from '../dist/js/classic/rules.js'
import {step,snapshot,createGame} from '../dist/js/sim.js'
import {actionState} from '../dist/js/gather/controls.js'
import {game,snap} from './gather/helpers.mjs'

for(const mode of ['bomb','loot','ball'])test(mode+' keeps the intended target when a directed tap and its release arrive together',()=>{
  const roster=Array.from({length:4},(_,i)=>({id:'p'+i,skin:i,name:'友'+i}))
  const state=createGame(roster,{modes:[mode],seed:145})
  for(let i=0;i<190&&state.phase!=='play';i++)step(state)
  const [p,near,aimed,far]=state.players
  Object.assign(p,{x:600,y:400,team:0})
  Object.assign(near,{x:600,y:443,team:0,bag:3})
  Object.assign(aimed,{x:658,y:400,team:0,bag:3})
  Object.assign(far,{x:390,y:540,team:1})
  const room={game:state,inputs:{},tick:25}
  receiveInput(room,p.id,{ax:1,ay:0,fire:mode==='bomb',dash:mode!=='bomb'})
  receiveInput(room,p.id,{ax:0,ay:0,x:-.5,fire:false,dash:false})
  const k=room.inputs[p.id]
  assert.deepEqual([k.ax,k.ay],[1,0])
  assert.equal(k.x,-.5,'movement and pointing are independent')
  const to=mode==='ball'?passTarget:handTarget
  assert.equal(to(state,p,k.ax,k.ay)?.id,aimed.id)
  consumeInputs(room)
  assert.deepEqual([k.ax,k.ay,k.fire,k.dash],[0,0,false,false])
})

test('a new aim vector wins, and an FPS turn never borrows the previously sampled aim',()=>{
  for(const [mode,ax,ay] of [['ball',0,-1],['fuse',0,0],['mine',0,0]]){
    const room={game:{mode,phase:'play'},tick:0,inputs:{}}
    receiveInput(room,'a',{fire:true,ax:1})
    receiveInput(room,'a',{fire:false,ax,ay})
    assert.deepEqual([room.inputs.a.ax,room.inputs.a.ay],[ax,ay])
  }
})

test('a late release cannot clear an intermission vote or override a new relay round',()=>{
  const roster=Array.from({length:6},(_,i)=>({id:'p'+i,skin:i,bot:i>0}))
  const g=createGame(roster,{modes:['relay'],pool:['ball','bomb','loot'],turns:3,order:'vote',seed:71})
  const room={game:g,tick:0,inputs:{}}
  const advance=()=>{step(g,room.inputs);consumeInputs(room);room.tick++}
  for(let i=0;i<2100&&g.phase!=='intermission';i++)advance()
  assert.equal(g.phase,'intermission')
  const wanted=g.ballot.options[1]
  receiveInput(room,'p0',{nextVote:1,turn:1})
  receiveInput(room,'p0',{turn:1,fire:false})
  advance()
  assert.equal(snapshot(g,'p0').myVote,1)
  for(let i=0;i<120&&g.round===1;i++)advance()
  assert.equal(g.current,wanted)
  receiveInput(room,'p0',{turn:2,x:1,fire:true})
  receiveInput(room,'p0',{turn:1,x:-1,fire:false,wrap:true})
  assert.equal(room.inputs.p0.x,1)
  assert.equal(room.inputs.p0.wrap,false)
})

test('the lion tail can see a lift after a midair catch and cannot offer it twice',()=>{
  const s=game('lion',4),q=s.field.lions[0]
  const [head,tail]=[0,1].map(side=>s.players.find(p=>p.pair===0&&p.side===side))
  Object.assign(q,{state:'air',age:.71,grip:true,head:0,to:1,error:.2})
  const cue=p=>{const v=snap(s,p.i);return actionState(v,v.players[p.i])}
  assert.equal(cue(tail).j,'翻上')
  assert.equal(cue(tail).ready,1)
  assert.equal(cue(tail).muteJ,false)
  assert.equal(cue(head).muteJ,true)
  q.lift=true
  assert.equal(cue(tail).muteJ,true)
  assert.equal(cue(tail).ready,0)
})

test('a cancelled lion charge clearly waits for release before it can be armed again',()=>{
  const g=game('lion',2),q=g.field.lions[0]
  const [head,tail]=[0,1].map(side=>g.players.find(p=>p.side===side))
  const cue=()=>{const v=snap(g,tail.i);return actionState(v,v.players[tail.i])}
  step(g,{[head.id]:{fire:true},[tail.id]:{fire:true}})
  assert.ok(q.charge>0)
  step(g,{[tail.id]:{fire:true,dash:true}})
  assert.equal(q.charge,0)
  assert.equal(cue().j,'松开')
  assert.ok(cue().muteJ)
  assert.equal(cue().ready,0)
  step(g)
  assert.equal(q.state,'ready')
  assert.equal(cue().j,'蓄力')
  assert.equal(cue().ready,1)
})

test('a harvest request without a plate does not promise protection or consume the one-use safety net',()=>{
  const g=game('harvest',4)
  const before={p0:{dash:true},p1:{dash:true},p2:{dash:true}}
  for(let i=0;i<24;i++)step(g,before)
  const cue=i=>{const v=snap(g,i);return actionState(v,v.players[i])}
  assert.equal(cue(0).k,'收菜')
  assert.match(cue(2).tip,/不足/)
  assert.equal(cue(2).k,'只收菜')
  for(let i=0;i<68;i++)step(g)
  assert.deepEqual(g.used,[true,true,false,false])
  assert.equal(g.insured,2)
})
