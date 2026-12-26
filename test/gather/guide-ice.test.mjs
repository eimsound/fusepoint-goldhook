import test from 'node:test'
import assert from 'node:assert/strict'
import {step,snapshot} from '../../dist/js/sim.js'
import {actionState} from '../../dist/js/gather/controls.js'
import {assignFrames} from '../../dist/js/gather/games/album.js'
import {choices} from '../../dist/js/gather/games/minds.js'
import {answers} from '../../dist/js/gather/games/mime.js'
import {nominate} from '../../dist/js/gather/games/thread.js'
import {inversions} from '../../dist/js/gather/games/seats.js'
import {atTime,endPart,game,moveTo,press,run,snap} from './helpers.mjs'

const hud=(s,i=0)=>{const v=snap(s,i);return actionState(v,v.players[i])}
for(const id of ['album','minds','mime','thread','seats'])test(id+' makes room for the only human, but remains playable when everyone is a bot',()=>{
  for(const n of [4,6,10]){
    const idle=game(id,n,127+n,1),bots=game(id,n,127+n,0)
    run(idle,1900);run(bots,1900)
    assert.equal(idle.players[0].verdict,-1,id+' idle '+n)
    assert.equal(bots.players[0].verdict,1,id+' bots '+n)
  }
})
test('album lets a human claim a shared silhouette, and posing summons the waiting relatives',()=>{
  const s=game('album',6,721,1),f=s.field
  assert.equal(hud(s).role,'领拍人')
  run(s,96)
  assert.ok(f.owners.every(i=>i<0))
  moveTo(s,0,f.frames[0]);run(s,5)
  assert.ok(hud(s).bar>0);assert.equal(hud(s).k,'集合')
  press(s,0,'dash')
  assert.equal(f.lead,-1)
  run(s,180);assert.ok(f.owners.filter(i=>i>=0).length>=5)
  assert.deepEqual(assignFrames([{i:0,x:0,z:0,bot:true},{i:1,x:.85,z:0,bot:false}],[{x:0,z:0}]),[1])
  endPart(s);assert.equal(s.field.lead,0)
  moveTo(s,0,s.field.frames[0]);run(s,12);assert.equal(s.field.lead,-1)
})
test('minds keeps the waiting area neutral, and a late human still gets exactly one vote',()=>{
  const s=game('minds',6,13,1)
  run(s,181)
  const a=snap(s,0).field
  assert.equal(a.mine,-1);assert.equal(a.counts.reduce((sum,n)=>sum+n,0),5)
  assert.equal(hud(s).k,'补票')
  const best=a.counts.indexOf(Math.max(...a.counts))
  moveTo(s,0,choices[best]);press(s,0,'dash')
  moveTo(s,0,choices[(best+1)%3]);press(s,0,'dash')
  assert.equal(snap(s,0).field.mine,best)
  assert.deepEqual(snap(s,0).field.counts,a.counts)
  run(s,120)
  assert.equal(s.progress,1)
})
test('mime keeps the performer visible but other votes and footsteps private, even with bot helpers',()=>{
  const s=game('mime',6,9,2),key=snap(s,0).field.task
  moveTo(s,1,answers[key]);press(s,1)
  const watcher=snap(s,2),actor=snap(s,0)
  assert.ok(watcher.players[1].hidden&&!('x' in watcher.players[1])&&!('intent' in watcher.players[1]))
  assert.ok(!watcher.players[0].hidden&&!('task' in watcher.field))
  assert.ok(actor.players[1].hidden)
  assert.equal(actor.field.answered,1)
  assert.equal(s.field.need,1)
  endPart(s);assert.equal(s.progress,1)
  endPart(s);assert.equal(s.progress,1)
  assert.equal(s.field.actor,2);assert.equal(s.field.need,2)
  const a=snap(s,2).field.task
  moveTo(s,0,answers[a]);press(s,0)
  atTime(s,7.99);step(s);assert.ok(snapshot(s,'p0').field.clue)
  endPart(s);assert.equal(s.progress,1)
})
test('thread offers a complete stationary selection cycle, cancellation and a manual last handshake',()=>{
  const s=game('thread',6,9,1),f=s.field
  run(s,210);assert.equal(s.progress,0)
  const seen=new Set()
  for(let j=0;j<5;j++){
    seen.add(nominate(s,s.players[0]).i)
    press(s,0,'dash')
  }
  assert.equal(seen.size,5)
  press(s,0);assert.ok(f.chosen[0]>=0)
  run(s,18,{p0:{dash:true}});step(s);assert.equal(f.chosen[0],-1)
  function choose(i){
    for(let j=0;j<7&&nominate(s,s.players[0])?.i!==i;j++)press(s,0,'dash')
    assert.equal(nominate(s,s.players[0])?.i,i)
    press(s,0)
  }
  const back=snap(s,0).field.back
  for(const [i,half] of back.entries())if(half>=0&&half%2===0&&back.includes(half+1)){
    choose(i);choose(back.indexOf(half+1));run(s,95)
  }
  assert.equal(s.progress,2);assert.ok(f.offers[0]>=0)
  run(s,150);assert.equal(f.yes[0],false)
  press(s,0,'dash');assert.equal(s.progress,3)
})
test('the seated solo player drags no table through on autopilot, and can match the requested direction',()=>{
  for(const n of [3,6,10])for(const seed of [3,16,71]){
    const s=game('seats',n,seed,1)
    for(let part=1;part<=4;part++){
      assert.equal(s.part,part)
      assert.ok(inversions(s.field).some(pair=>pair.includes(0)))
      for(let i=0;i<450&&s.phase==='play'&&s.part===part;i++){
        const d=hud(s)
        step(s,{p0:{fire:d.ready===1&&i%2===0,dash:d.ready===2&&i%2===0}})
      }
      assert.equal(s.progress,part)
    }
  }
})

test('an absent teammate can fill an empty frame or booth, never replacing an answer already given',()=>{
  const photo=game('album',2,8)
  moveTo(photo,0,photo.field.frames[0]);press(photo,0,'dash')
  run(photo,120)
  assert.ok(photo.players[1].auto)
  step(photo,{p1:{x:1}});assert.equal(photo.players[1].auto,false)
  run(photo,145)
  moveTo(photo,0,photo.field.frames[0])
  run(photo,92);assert.equal(photo.progress,1)
  const poll=game('minds',2,37)
  moveTo(poll,0,choices[2]);press(poll,0)
  run(poll,290);assert.equal(snap(poll,0).field.mine,2)
  assert.equal(snap(poll,1).field.mine,2)
  run(poll,9);assert.equal(poll.progress,1)
  moveTo(poll,0,choices[1]);press(poll,0);moveTo(poll,1,choices[2]);press(poll,1)
  run(poll,265);assert.equal(snap(poll,1).field.mine,2);assert.equal(poll.players[1].auto,false)
})

test('a missing mime voter follows the public clue only while idle, and manual withdrawal is immediate',()=>{
  const s=game('mime',3,52),answer=snap(s,0).field.task
  moveTo(s,1,answers[answer]);press(s,1)
  run(s,245);assert.ok(s.field.clue);assert.ok(s.players[2].auto)
  run(s,91);assert.equal(snap(s,2).field.vote,answer)
  press(s,2,'dash');assert.equal(snap(s,2).field.vote,-1)
  assert.equal(s.players[2].auto,false)
  press(s,2);endPart(s);assert.equal(s.progress,1)
})

test('active matchmakers and seat neighbours can finish despite one idle hand',()=>{
  const m=game('thread',4,3),f=m.field
  m._.secret.back=[0,1,2,3]
  moveTo(m,0,{x:0,z:0},0);moveTo(m,1,{x:-4,z:0});moveTo(m,2,{x:4,z:0});moveTo(m,3,{x:0,z:4})
  press(m,0);m.players[0].a=Math.PI/2;press(m,0)
  press(m,2,'dash');run(m,112)
  assert.deepEqual(f.links,[-1,-1,3,2])
  press(m,0,'dash');press(m,1,'dash')
  assert.equal(m.progress,2)
  const table=game('seats',3,6)
  Object.assign(table.field,{order:[1,0,2],number:[1,2,3]})
  for(let k=0;k<245&&table.part===1;k++)step(table,{p0:{fire:k%28===0},p2:{dash:k%31===0}})
  assert.equal(table.progress,1)
})
