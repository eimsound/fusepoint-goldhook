import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step} from '../../dist/js/sim.js'
import {assignFrames} from '../../dist/js/gather/games/album.js'
import {choices} from '../../dist/js/gather/games/minds.js'
import {answers} from '../../dist/js/gather/games/mime.js'
import {game,press,run,endPart,atTime,moveTo,seats,snap} from './helpers.mjs'

test('album uses distinct actors and slots, slides just two at three seconds, and saves even a failed photo',()=>{
  const s=game('album',6)
  assert.equal(s.field.need,5)
  const frames=s.field.frames
  assert.deepEqual(assignFrames([{x:0,z:0,i:0}],[{x:0,z:0},{x:.5,z:0}]),[0,-1])
  atTime(s,8.8);step(s)
  assert.equal(frames.filter(q=>q.home!==q.x).length,0)
  run(s,45)
  assert.equal(frames.filter(q=>q.home!==q.x).length,2)
  for(let i=0;i<6;i++){
    moveTo(s,i,frames[i])
    s.field.crouch[i]=i<5?frames[i].low:!frames[i].low
  }
  endPart(s)
  assert.equal(s.album[0].n,5);assert.ok(s.album[0].ok)
  run(s,5);s.players.forEach((_,i)=>moveTo(s,i,{x:8,z:4}))
  endPart(s)
  assert.equal(s.album.length,2);assert.ok(!s.album[1].ok)
  endPart(s);endPart(s);assert.ok(s.field.photographer)
  endPart(s);assert.equal(s.album.length,5)
})

test('minds hides the other players and freezes anonymous counts while the one revision stays private',()=>{
  const s=game('minds',4)
  for(const [i,v] of [0,0,1,2].entries()){
    moveTo(s,i,choices[v]);press(s,i)
  }
  const a=snap(s,0)
  assert.equal(a.field.mine,0)
  assert.equal(a.field.counts,null)
  for(const p of a.players.slice(1)){assert.ok(p.hidden);assert.ok(!('x' in p||'intent' in p))}
  assert.ok(!('mine' in snap(s,-1).field))
  atTime(s,5.99);step(s);assert.deepEqual(s.field.counts,[2,1,1])
  moveTo(s,2,choices[0]);press(s,2,'dash')
  const revised=snap(s,2)
  assert.equal(revised.field.mine,0);assert.ok(revised.field.changed)
  moveTo(s,2,choices[2]);press(s,2,'dash')
  assert.deepEqual(snap(s,1).field.counts,[2,1,1]);assert.equal(snap(s,2).field.mine,0)
  endPart(s);assert.equal(s.progress,1)
  assert.deepEqual(s.reveal.counts,[3,0,1])
})

test('only the mime knows the card. Undo, the eight second clue and strict audience majority all matter',()=>{
  const s=game('mime',5),task=snap(s,0).field.task
  assert.equal(snap(s,1).field.task,undefined)
  assert.equal(snap(s,-1).field.task,undefined)
  moveTo(s,1,answers[task]);press(s,1);assert.equal(snap(s,1).field.vote,task)
  press(s,1,'dash')
  assert.equal(snap(s,1).field.vote,-1);assert.equal(snap(s,2).field.vote,-1)
  atTime(s,7.99);step(s)
  assert.ok(snap(s,1).field.clue)
  for(const i of [1,2]){moveTo(s,i,answers[task]);press(s,i)}
  endPart(s)
  assert.equal(s.progress,0);assert.equal(s.field.actor,1)
  const next=snap(s,1).field.task
  for(const i of [0,2,4]){moveTo(s,i,answers[next]);press(s,i)}
  endPart(s);assert.equal(s.progress,1)
})

test('a matchmaker cannot see their own half or match themselves. Both parties consent, including the last pair',()=>{
  const roster=seats(4)
  const first=createGame(roster,{modes:['thread'],seed:2})
  assert.equal(snap(first,0).field.back[0],-1)
  const s=game('thread'),f=s.field
  s._.secret.back=[0,1,2,3]
  for(let i=0;i<4;i++){
    const {back}=snap(s,i).field
    assert.equal(back[i],-1);assert.equal(back.filter(n=>n<0).length,1)
  }
  moveTo(s,0,{x:0,z:0},0);moveTo(s,1,{x:4,z:0})
  moveTo(s,2,{x:0,z:4});moveTo(s,3,{x:-4,z:0})
  press(s,0);assert.equal(f.chosen[0],1)
  s.players[0].a=Math.PI/2;press(s,0)
  assert.equal(f.offers[1],2);assert.equal(f.offers[0],-1)
  press(s,1,'dash');assert.equal(f.links[2],-1)
  press(s,2,'dash');assert.equal(f.offers[2],-1);assert.ok(f.wrong)
  press(s,0);s.players[0].a=Math.PI;press(s,0)
  press(s,2,'dash');press(s,3,'dash')
  assert.deepEqual(f.links,[-1,-1,3,2])
  assert.equal(f.offers[0],1);assert.equal(f.yes[0],false)
  atTime(s,51);assert.equal(snap(s,0).field.back[0],0)
  press(s,0,'dash');press(s,1,'dash')
  assert.equal(s.phase,'recap');assert.equal(s.progress,2)
})

test('seats perform disjoint mutual swaps, expire one-sided requests, show a hint, and announce a chef change',()=>{
  const s=game('seats',4),f=s.field
  f.number=[1,2,3,4];f.order=[1,0,3,2]
  step(s,{p1:{dash:true}})
  run(s,65)
  assert.equal(f.request[1],null)
  atTime(s,5.2);step(s);assert.deepEqual(f.hint,[1,0])
  step(s,{p0:{fire:true},p1:{dash:true},p2:{fire:true},p3:{dash:true}})
  assert.deepEqual(f.order,[0,1,2,3])
  assert.equal(s.progress,1)
  endPart(s);assert.equal(s.part,3)
  atTime(s,6.5);step(s)
  const third=s.field,[a,b]=third.chef,nums=third.number.slice()
  assert.equal(Math.abs(nums[a]-nums[b]),1)
  atTime(s,7.5);step(s);assert.equal(third.number[a],nums[b])
})

test('a photographer gets a free place even when the middle frame is already occupied',()=>{
  for(let n=2;n<=10;n++){
    const s=game('album',n)
    for(let j=0;j<4;j++)endPart(s)
    atTime(s,11.3);step(s)
    const {photographer,frames}=s.field
    assert.ok(frames.every(q=>Math.hypot(q.x-photographer.x,q.z-photographer.z)>1.25))
  }
})

test('manual votes need a marked area. Only the first minds timeout chooses from the aisle',()=>{
  const s=game('minds',4)
  moveTo(s,0,{x:-5.6,z:4.2})
  press(s,0)
  assert.equal(snap(s,0).field.mine,-1)
  atTime(s,5.99);step(s)
  assert.equal(snap(s,0).field.mine,0)
  moveTo(s,0,{x:5.6,z:4.2});press(s,0,'dash')
  assert.equal(snap(s,0).field.mine,0)
  assert.equal(snap(s,0).field.changed,false)
  moveTo(s,0,choices[2]);press(s,0,'dash')
  assert.equal(snap(s,0).field.mine,2)
  const g=game('mime',4)
  moveTo(g,1,answers[0]);press(g,1)
  moveTo(g,1,{x:5,z:1});press(g,1)
  assert.equal(snap(g,1).field.vote,0)
  press(g,1,'dash')
  assert.equal(snap(g,1).field.vote,-1)
})

test('a rejected pair reveals the mismatched edges but keeps the hidden half sealed until the mirror lights',async()=>{
  const {missedEdges}=await import('../../dist/js/gather/games/thread.js')
  for(let a=0;a<10;a++)for(let b=0;b<10;b++){
    assert.equal(missedEdges(a,b)===0,(a^1)===b)
  }
  const s=game('thread',4)
  s._.secret.back=[0,1,2,3]
  Object.assign(s.field,{offers:[3,-1,-1,0],yes:[false,false,false,true],expire:[5,0,0,5]})
  press(s,0,'dash')
  const v=snap(s,0)
  assert.equal(v.field.back[0],-1)
  assert.equal(v.field.wrong.edges,missedEdges(0,3))
  assert.deepEqual(v.field.offers,[-1,-1,-1,-1])
  atTime(s,50)
  assert.equal(snap(s,0).field.back[0],0)
})
