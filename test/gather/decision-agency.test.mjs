import test from 'node:test'
import assert from 'node:assert/strict'
import {step,snapshot} from '../../dist/js/sim.js'
import {receiveInput,consumeInputs} from '../../dist/js/room.js'
import {actionState} from '../../dist/js/gather/controls.js'
import {middle,PURSE} from '../../dist/js/gather/games/auction.js'
import {giftTarget} from '../../dist/js/gather/games/gifts.js'
import {STALLS,forecast,goodsScore} from '../../dist/js/gather/games/stalls.js'
import {TOWERS} from '../../dist/js/gather/games/windows.js'
import {game,snap,moveTo,press,atTime,endPart,run} from './helpers.mjs'

const view=s=>snapshot(s,'p0')
const prompt=s=>{const v=view(s);return actionState(v,v.players[0])}

test('one human bidder directs their computer partners even at the last instant; enemies see no bid or pose',()=>{
  for(const n of [2,6,10]){
    const s=game('auction',n,13,1),p=s.players[0],rival=s.players.find(q=>q.team!==p.team)
    const room={game:s,inputs:{},tick:0}
    receiveInput(room,p.id,{deal:1,ops:['bid:1:9']})
    receiveInput(room,p.id,{deal:1})
    step(s,room.inputs);consumeInputs(room)
    assert.equal(middle(s,p.team).value,9)
    assert.equal(snap(s,rival.i).field.bids[0],null)
    assert.equal(snap(s,rival.i).players[0].pose,'')
    assert.equal(snap(s,rival.i).field.appetite[p.team],null)
    assert.ok(view(s).field.appetite.every(x=>x==null))
    assert.equal(room.inputs.p0.ops.length,0)
    step(s,{p0:{ops:['bid:2:1','bid:1:-2','bid:1:0.5']}})
    assert.equal(s.field.bids[0],9)
    atTime(s,9.98);step(s,{p0:{ops:['bid:1:3','bid:1:99']}})
    assert.equal(s.field.sealed[p.team],PURSE)
    const wallet=s.bank.slice()
    step(s,{p0:{ops:['bid:1:0']}});assert.equal(s.field.bids[0],PURSE)
    assert.deepEqual(s.bank,wallet);assert.equal(s.sales.length,1)
    endPart(s);step(s,{p0:{ops:['bid:1:6']}})
    assert.equal(s.field.bids[0],0)
  }
})
test('clicks on adjacent ticks each count, holding repeats in both directions, and never spills into another lot',()=>{
  const s=game('auction',4)
  run(s,5,{p0:{fire:true,ops:['bid:1:j']}})
  assert.equal(s.field.bids[0],5)
  step(s);run(s,62,{p0:{fire:true}})
  assert.equal(s.field.bids[0],PURSE)
  run(s,19,{p0:{dash:true}})
  assert.ok(s.field.bids[0]<PURSE-1)
  run(s,85,{p0:{dash:true}});assert.equal(s.field.bids[0],0)
  atTime(s,14.99);step(s,{p0:{fire:true}})
  run(s,34,{p0:{fire:true}})
  assert.equal(s.field.bids[0],0)
  step(s);press(s,0);assert.equal(s.field.bids[0],1)
})

test('six-seat practice leaves a deciding vote, distinguishes protected plates from empty tables and permits a risk after insurance',()=>{
  const s=game('harvest',6,55,1)
  s._.secret.deck=[true,true,true,true,false]
  run(s,24,{p0:{dash:true}})
  assert.ok(s.field.requests[0]);assert.equal(s.field.vote[0],-1)
  assert.ok(!prompt(s).muteJ)
  step(s);press(s,0)
  assert.equal(s.field.vote[0],1)
  run(s,63)
  assert.ok(s.field.bust);assert.equal(s.field.last,4)
  assert.equal(s.field.saved,1);assert.equal(s.progress,1)
  assert.equal(s.insured,1);assert.equal(s.used[0],true)
  assert.match(prompt(s).line,/保住 1 盘/)
  endPart(s)
  run(s,90,{p0:{dash:true}})
  assert.equal(s.field.last,3)
  assert.equal(s.field.saved,2);assert.equal(s.progress,3)
  assert.equal(s.insured,1)
  const stop=game('harvest',6,55,1)
  run(stop,90,{p0:{dash:true}})
  assert.equal(stop.progress,2);assert.equal(stop.field.saved,2)
  assert.equal(stop.field.protected,1)
})
test('an idle human does not automatically run the three decision co-ops',()=>{
  for(const mode of ['harvest','gifts','windows']){
    const s=game(mode,6,16,1)
    for(let i=0;i<2400&&s.phase==='play';i++)step(s)
    assert.equal(s.phase,'recap')
    assert.equal(s.players[0].verdict,-1,mode)
    assert.ok(s.progress<s.goal)
    if(mode==='windows')assert.deepEqual(s.field.sent[0],[])
  }
})

test('a fresh gift offer needs a separate acceptance and a cancellation wins same-frame races in either seating order',()=>{
  for(const sender of [0,1]){
    const s=game('gifts',4,7),f=s.field
    moveTo(s,0,{x:0,z:0});moveTo(s,1,{x:1.3,z:0})
    moveTo(s,2,{x:-5,z:0});moveTo(s,3,{x:5,z:1})
    const before=f.box.slice()
    step(s,{p0:{fire:true},p1:{fire:true}})
    assert.deepEqual(f.box,before);assert.equal(f.offer[0],1)
    step(s);press(s,0,'dash')
    press(s,sender)
    step(s,{['p'+sender]:{dash:true},['p'+(1-sender)]:{fire:true}})
    assert.deepEqual(f.box,before)
    assert.equal(f.offer[1],-1)
    assert.ok(view(s).field.reply[0]);assert.equal(snap(s,2).field.reply[0],null)
  }
})
test('a visible wish locks on to the right gift in a crowd without disclosing the distant wrappers',()=>{
  const s=game('gifts',6,11)
  endPart(s)
  const f=s.field,j=f.box.indexOf(f.wish[0]),other=j===1?2:1
  moveTo(s,0,{x:0,z:0});moveTo(s,other,{x:1.26,z:0});moveTo(s,j,{x:-2.12,z:0})
  assert.equal(giftTarget(view(s),view(s).players[0]).i,other)
  press(s,0,'dash')
  assert.equal(giftTarget(view(s),view(s).players[0]).i,j)
  assert.ok(view(s).field.box.includes(-1))
  press(s,0)
  assert.equal(f.offer[0],j)
  assert.equal(f.from[0],true)
  assert.ok(prompt(s).muteJ)
})

test('a solo reserve can undo before the bell, see a public forecast and secretly redeploy exactly once',()=>{
  const s=game('stalls',6,19,1),t=s.players[0].team,f=s.field
  assert.equal(f.flex[t],0)
  moveTo(s,0,STALLS[0]);press(s,0)
  assert.equal(prompt(s).k,'撤回')
  press(s,0,'dash');assert.equal(f.seat[0],-1)
  moveTo(s,0,STALLS[2]);press(s,0)
  atTime(s,8.99);step(s)
  const before=structuredClone(f.counts)
  moveTo(s,0,STALLS[1])
  const expected=forecast(view(s).field,s.players[0],1)
  assert.match(prompt(s).tip,/预计/)
  press(s,0,'dash');assert.equal(f.seat[0],1)
  assert.deepEqual(f.counts,before)
  const enemy=s.players.find(q=>q.team!==t)
  const other=snap(s,enemy.i)
  assert.equal(other.field.seat[0],-1);assert.equal(other.field.changed[t],null)
  assert.ok(other.players[0].hidden);assert.equal(other.field.plan?.[t]?.length,undefined)
  moveTo(s,0,STALLS[0]);press(s,0,'dash');assert.equal(f.seat[0],1)
  const counts=structuredClone(before)
  counts[t][2]--;counts[t][1]++
  assert.deepEqual(goodsScore(counts,f.value),expected)
  endPart(s);assert.equal(s.field.flex[t],0)
})

test('windows: at lock only excess embers return; no one can strand a new deposit in a full tower',()=>{
  const s=game('windows',3,12),f=s.field
  f.quota=[1,2,3];s._.secret.quota=f.quota.slice()
  moveTo(s,0,TOWERS[0]);moveTo(s,1,TOWERS[0])
  step(s,{p0:{fire:true},p1:{fire:true}});step(s)
  assert.equal(f.light[0],2)
  atTime(s,10);step(s)
  assert.deepEqual(f.light,[1,0,0])
  const returned=f.sent.findIndex(q=>q.length===0)
  assert.ok(returned===0||returned===1)
  press(s,returned);assert.equal(f.sent[returned].length,0)
  for(const [i,j] of [[0,1],[1,1],[2,2],[2,2],[returned,2]]){
    moveTo(s,i,TOWERS[j]);press(s,i)
  }
  assert.deepEqual(f.light,f.quota)
  assert.ok(f.sent.every(q=>q.length===2))
  run(s,34)
  assert.equal(s.history[0],1);assert.equal(s.part,2)
})
