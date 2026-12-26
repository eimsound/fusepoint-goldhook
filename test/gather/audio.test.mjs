import test from 'node:test'
import assert from 'node:assert/strict'
import {GatheringBattle} from '../../dist/js/gather/battle.js'
import {choices} from '../../dist/js/gather/games/minds.js'
import {answers} from '../../dist/js/gather/games/mime.js'
import {game,snap,press,moveTo,atTime,run,endPart} from './helpers.mjs'

function listener(){
  const heard=[]
  const b=Object.assign(Object.create(GatheringBattle.prototype),{
    sound:{play:(...args)=>heard.push(args)},view:{event(){}},hud:{update(){}}
  })
  return {b,heard,listen:(s,i)=>{const v=snap(s,i);b.update(v,v.players[i])}}
}

test('blind poll confirmations are local, public counts play once, and secret revisions stay private',()=>{
  const s=game('minds',4),a=listener(),b=listener()
  const frame=()=>{a.listen(s,0);b.listen(s,1)}
  frame()
  moveTo(s,0,choices[0]);press(s,0);frame();frame()
  assert.deepEqual(a.heard,[['stamp']])
  assert.deepEqual(b.heard,[])
  atTime(s,5.99);run(s,1);frame();frame()
  assert.deepEqual(a.heard,[['stamp'],['qin']])
  assert.deepEqual(b.heard,[['qin']])
  moveTo(s,0,choices[1]);press(s,0,'dash');frame()
  assert.deepEqual(a.heard.at(-1),['stamp'])
  assert.deepEqual(b.heard,[['qin']])
  endPart(s);frame()
  assert.equal(a.heard.length,3,'a new question is not a withdrawal')
})

test('mime spectators hear only their own vote or withdrawal, regardless of the correct answer',()=>{
  const s=game('mime',5),actor=listener(),audience=listener(),other=listener()
  const frame=()=>{actor.listen(s,0);audience.listen(s,1);other.listen(s,2)}
  frame()
  for(const spot of answers){moveTo(s,1,spot);press(s,1);frame()}
  press(s,1,'dash');frame()
  assert.deepEqual(audience.heard,[['stamp'],['stamp'],['stamp'],['back']])
  assert.deepEqual(actor.heard,[])
  assert.deepEqual(other.heard,[])
  atTime(s,7.99);run(s,1);frame()
  for(const h of [actor,audience,other])assert.deepEqual(h.heard.at(-1),['qin'])
})

test('lantern gates, volleyball saves and pickups use their own props, hidden actions stay silent',()=>{
  const {b,heard}=listener(),p={i:0,x:0,z:0}
  for(const [mode,type,id] of [['lamps','gate','qin'],['volley','save','block'],['couplet','pick','paper'],
    ['weigh','pick','cloth'],['snowball','pick','cloth'],['kitchen','pick','block']]){
    const s={mode,phase:'play',t:1,players:[p,{i:1,hidden:true}]}
    const e={t:1,who:0,x:2,z:0,type}
    b.event(e,s,p)
    assert.equal(heard.at(-1)[0],id)
    const n=heard.length
    b.event({...e,who:1},s,p)
    b.event({...e,t:.3},s,p)
    assert.equal(heard.length,n)
  }
})
