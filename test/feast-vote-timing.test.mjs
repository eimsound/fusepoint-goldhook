import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,snapshot} from '../dist/js/sim.js'
import {receiveInput,consumeInputs,trimFloats} from '../dist/js/room.js'
import {FeastBattle} from '../dist/js/feast/battle.js'
import {SEATS} from '../dist/js/feast/acts/dance-night.js'

function voting(relay){
  const seats=Array.from({length:6},(_,i)=>({id:'p'+i,name:'客'+i,skin:i,bot:false}))
  const g=createGame(seats,{seed:39,modes:[relay?'relay':'feast'],pool:['dance'],acts:['dance']})
  const act=relay?g._.game:g
  for(let i=0;i<2600&&!(act.phase==='play'&&act.act.step==='vote');i++){
    const playing=act.phase==='play'&&act.act.step==='dark'
    const thief=playing&&act.players.find(p=>act._.act.who[p.id].role==='thief')
    if(thief)Object.assign(thief,{x:SEATS[1].x,z:SEATS[1].z,y:0,vx:0,vy:0,ground:true})
    step(g,thief?{[thief.id]:{fire:true}}:{})
  }
  assert.equal(act.act.step,'vote')
  return {game:g,inputs:{},tick:0,act}
}
function click(room,i){
  const state=JSON.parse(JSON.stringify(snapshot(room.game,'p0'),trimFloats))
  const ctl=Object.assign(Object.create(FeastBattle.prototype),{
    state,phase:'play',me:'p0',freeLook:false,pad:{x:0,y:0},move:{x:0,y:0},keys:new Set(),
    yaw:-Math.PI/2,play:{},ballot:{i,from:state.act.from}
  })
  return ctl.input()
}
function cast(room,...commands){
  for(const k of commands)receiveInput(room,'p0',k)
  step(room.game,room.inputs);consumeInputs(room);room.tick++
}
for(const relay of [false,true])test((relay?'relay':'feast')+': the first poll cannot override a choice in the runoff',()=>{
  const r=voting(relay)
  const late=click(r,3)
  step(r.game,{p0:{accuse:2},p1:{accuse:3}})
  for(let i=0;i<300&&!r.act.act.runoff;i++)step(r.game)
  assert.deepEqual(r.act.act.runoff,['p2','p3'])
  const vote=id=>snapshot(r.game,id).act.mine.vote
  assert.equal(vote('p0'),'p2')
  cast(r,late)
  assert.equal(vote('p0'),'p2')
  cast(r,click(r,3),{})
  assert.equal(vote('p0'),'p3')
  cast(r,click(r,2),late,{})
  assert.equal(vote('p0'),'p2')
  assert.equal(vote('p1'),'p3')
  assert.equal(vote('p4'),null)
  assert.equal(snapshot(r.game).act.mine,undefined)
})
