import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step} from '../../dist/js/sim.js'
import {at,range} from '../../dist/js/gather/rules.js'
import {middle,seal,VALUES} from '../../dist/js/gather/games/auction.js'
import {resolveDraw} from '../../dist/js/gather/games/harvest.js'
import {STALLS} from '../../dist/js/gather/games/stalls.js'
import {TOWERS} from '../../dist/js/gather/games/windows.js'
import {game,seats,snap,press,atTime,endPart,moveTo,run} from './helpers.mjs'

test('private bids use the two middle seats, a whole-number floor, winner-only payment, carry and final split',()=>{
  const s=game('auction',8)
  assert.deepEqual(s.lots.map(i=>VALUES[i]),[2,4,3,5,2])
  const teams=[0,1].map(t=>s.players.filter(p=>p.team===t))
  const set=(t,values)=>teams[t].forEach((p,i)=>{s.field.bids[p.i]=values[i]})
  set(0,[5,4,1,8]);set(1,[3,5,2,3])
  assert.equal(middle(s,0).value,4)
  const v=snap(s,teams[0][0].i)
  for(const p of teams[1])assert.equal(v.field.bids[p.i],null)
  assert.ok(snap(s,-1).field.bids.every(x=>x==null))
  atTime(s,9.99);step(s);assert.deepEqual(s.field.sealed,[4,3])
  assert.deepEqual(s.bank,[8,12]);assert.deepEqual(s.scores,[2,0])
  endPart(s);set(1,[3,3,3,3]);seal(s);endPart(s)
  seal(s);endPart(s);assert.equal(s.field.value,8)
  set(0,[5,5,5,5]);seal(s);endPart(s)
  assert.deepEqual(s.bank,[3,9]);seal(s)
  assert.deepEqual(s.scores,[11,5])
  const again=createGame(seats(4),{modes:['relay'],pool:['auction'],avoid:['auction'],seed:665})
  assert.notDeepEqual(again._.game.lots,s.lots)
})

test('a majority is required to draw. Held insurance rotates only successful claims and survives a bust',()=>{
  const s=game('harvest',4)
  assert.ok(!('deck' in snap(s,0).field))
  s.field.vote=[1,1,0,0];resolveDraw(s)
  assert.equal(s.progress,2);assert.ok(s.field.closed)
  endPart(s)
  run(s,24,{p0:{dash:true},p1:{dash:true},p2:{dash:true}})
  resolveDraw(s)
  assert.deepEqual(s.used,[false,true,true,false])
  assert.equal(s.insured,2);assert.equal(s.progress,4)
  endPart(s)
  s._.secret.deck=[true,true,true,true,false]
  s.field.vote=[1,1,1,-1];s.field.requests[3]=true
  resolveDraw(s);assert.equal(s.progress,5);assert.equal(s.field.bust,true)
  endPart(s)
  s._.secret.deck=[false,true,true,true,true]
  for(let i=0;i<4;i++){s.field.vote.fill(1);resolveDraw(s)}
  assert.equal(s.progress,15);assert.equal(s.field.closed,true)
})

test('gifts require consent, never unlock a packed gift, and finish with exactly one permutation cycle',()=>{
  const s=game('gifts',5),f=s.field
  f.box=[...f.wish]
  ;[f.box[0],f.box[1]]=[f.box[1],f.box[0]]
  moveTo(s,0,at(0,0));moveTo(s,1,at(1.15,0))
  const before=f.box.slice()
  press(s,0);assert.equal(f.offer[1],0)
  press(s,1,'dash');assert.deepEqual(f.box,before)
  press(s,0);press(s,1)
  assert.ok(f.packed[0]&&f.packed[1]);assert.equal(f.box[1],f.wish[1])
  press(s,0);assert.equal(f.offer[0],-1)
  endPart(s)
  assert.ok(snap(s,0).field.box.some(n=>n===-1))
  press(s,0,'dash');assert.ok(snap(s,0).field.link[0]>=0)
  endPart(s)
  const last=s.field,visited=new Set()
  let i=0
  for(let j=0;j<5;j++){visited.add(i);i=last.wish.indexOf(last.box[i])}
  assert.equal(visited.size,5);assert.equal(i,0)
  atTime(s,19.2);step(s)
  const [a,b]=last.hint
  assert.equal(last.box[b],last.wish[a])
})

test('stall counts freeze at nine seconds, only captains switch, and both changes reveal together at thirteen',()=>{
  const s=game('stalls',4),f=s.field
  const teams=[0,1].map(t=>s.players.filter(p=>p.team===t))
  f.value=[3,2,1]
  for(const [i,group] of teams.entries())for(const p of group)f.seat[p.i]=i
  const [a,b]=f.flex
  const v=snap(s,a)
  assert.equal(v.players[b].hidden,true);assert.equal(v.field.seat[b],-1)
  atTime(s,8.99);step(s)
  assert.deepEqual(f.counts,[[2,0,0],[0,2,0]])
  moveTo(s,a,STALLS[2]);press(s,a,'dash')
  const other=teams[0][1].i
  moveTo(s,other,STALLS[2]);press(s,other,'dash')
  assert.equal(f.seat[other],0);assert.ok(f.changed[0])
  assert.equal(snap(s,b).field.changed[0],null)
  assert.equal(snap(s,b).field.seat[a],-1)
  assert.deepEqual(f.counts,[[2,0,0],[0,2,0]])
  atTime(s,12.99);step(s)
  assert.deepEqual(f.totals,[[1,0,1],[0,2,0]])
  assert.deepEqual(s.scores,[4,2])
  assert.equal(snap(s,b).field.seat[a],2)
})

test('window quotas exactly conserve sparks. Undo is LIFO, new deposits stay legal after lock and the last quota arrives at eight',()=>{
  const s=game('windows',5),f=s.field
  for(const j of [1,2]){moveTo(s,0,TOWERS[j]);press(s,0)}
  press(s,0,'dash');assert.deepEqual(f.sent[0],[1])
  atTime(s,10.25);press(s,0,'dash');assert.deepEqual(f.sent[0],[1])
  press(s,0);assert.deepEqual(f.sent[0],[1,2])
  for(let i=0;i<4;i++){
    assert.equal(s.field.quota.reduce((a,b)=>a+b),10)
    endPart(s)
  }
  assert.equal(snap(s,0).field.quota[2],null)
  atTime(s,7.99);step(s)
  assert.equal(snap(s,0).field.quota.reduce((a,b)=>a+b),10)
  const order=s.field.quota.flatMap((n,i)=>range(n,()=>i))
  for(const [i,j] of order.entries()){
    const seat=Math.floor(i/2)
    moveTo(s,seat,TOWERS[j]);press(s,seat)
  }
  endPart(s)
  assert.ok(s.history[4]);assert.equal(s.lastLights[0],order[1])
})
