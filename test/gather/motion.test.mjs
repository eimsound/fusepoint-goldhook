import test from 'node:test'
import assert from 'node:assert/strict'
import {step} from '../../dist/js/sim.js'
import {distance,at} from '../../dist/js/gather/rules.js'
import {endOf,hitsWall} from '../../dist/js/gather/games/carry.js'
import {jumpTo,strength} from '../../dist/js/gather/games/lion.js'
import {BASE,ARCHES} from '../../dist/js/gather/games/snowball.js'
import {game,run,press,moveTo,near,snap,atTime} from './helpers.mjs'

test('table carriers translate together and pivot around the held end, without passing a wall broadside',()=>{
  const s=game('carry',2),q=s.field.tables[0]
  const p=s.players.find(p=>p.side===0),u=s.players[1-p.i]
  run(s,9,{p0:{y:-1},p1:{y:-1}})
  assert.ok(q.z<6)
  const edge=endOf(q,0)
  run(s,9,{[p.id]:{dash:true},[u.id]:{x:1}})
  near(distance(endOf(q,0),edge),0)
  assert.ok(Math.abs(q.a+Math.PI/2)>.2)
  assert.ok(hitsWall({x:0,z:3,a:0}))
  assert.ok(!hitsWall({x:0,z:3,a:-Math.PI/2}))
  Object.assign(q,{x:0,z:4.06,a:0,press:0,stun:0})
  run(s,29,{p0:{y:-1},p1:{y:-1}})
  assert.equal(q.soups,3)
  run(s,2,{p0:{y:-1},p1:{y:-1}})
  assert.equal(q.soups,2)
  const many=game('carry',5)
  assert.equal(snap(many,0).players.filter(p=>!p.hidden).length,2)
})

test('lion head withdraws, tail unloads and a caught ledge can be saved before exchanging roles',()=>{
  const s=game('lion',2),q=s.field.lions[0]
  const lead=s.players.find(p=>p.side===0),other=s.players[1-lead.i]
  press(s,lead.i,'fire',{x:1})
  assert.equal(jumpTo(q),2);assert.ok(q.marked)
  press(s,lead.i,'dash');assert.ok(!q.marked)
  press(s,lead.i,'fire')
  run(s,8,{[other.id]:{fire:true}})
  step(s,{[other.id]:{fire:true,dash:true}});step(s)
  assert.equal(q.charge,0);assert.equal(q.state,'ready')
  q.pole=2;q.marked=true;q.far=true
  run(s,Math.round((strength(q)-.15)/.66*30),{[other.id]:{fire:true}});step(s)
  assert.equal(q.state,'air')
  run(s,33);assert.equal(q.state,'edge')
  press(s,lead.i,'dash');assert.equal(q.state,'caught')
  press(s,other.i);assert.equal(q.pole,4);assert.equal(q.head,1)
})

test('kite pilot alone cannot reach the high hoop, a fan frees it, and screens expire',()=>{
  const s=game('kite',2),f=s.field
  for(let i=0;i<70;i++)step(s,{p0:{dash:true},p1:{x:.1}})
  assert.ok(f.kite.h<5);assert.equal(s.progress,0)
  f.caught=true;moveTo(s,1,at(0,1.5),-Math.PI/2)
  press(s,1);assert.ok(!f.caught);assert.ok(f.wind>0)
  press(s,1,'dash');assert.ok(f.screen>3)
  run(s,135,{p1:{x:-.12},p0:{dash:true}})
  assert.equal(f.screen,0)
})

test('left oars steer right, two oars cap the force, and a crouching paddler arrests the side wave',()=>{
  const s=game('boat',4),f=s.field
  for(const p of s.players)moveTo(s,p.i,at(-1.2,p.i-2))
  step(s,Object.fromEntries(s.players.map(p=>[p.id,{fire:true}])))
  assert.equal(f.push,2);assert.ok(f.speed>0)
  f.oars.fill(0);f.next=1;f.speed=0
  atTime(s,14.69)
  moveTo(s,0,at(1.25,0));step(s,{p0:{dash:true,fire:true}})
  assert.ok(f.protect);assert.equal(f.push,0);near(f.speed,0)
  atTime(s,14.69);step(s);assert.ok(f.speed< -8)
})

test('the large snowball jams at a narrow gate, the shovel and pack cooldown are shared, only a five fits the base',()=>{
  const s=game('snowball',2),f=s.field,q=f.ball,door=ARCHES[0]
  Object.assign(q,{x:door.x,z:door.z+.65,size:5})
  step(s);assert.equal(f.caught,0)
  for(const p of s.players)moveTo(s,p.i,at(q.x+p.i,q.z+1.4))
  step(s,{p0:{dash:true},p1:{dash:true}})
  assert.equal(q.size,4);assert.equal(f.chips.length,1)
  press(s,1,'dash');assert.equal(q.size,4)
  f.gate=2;Object.assign(q,BASE,{vx:0,vz:0});step(s)
  assert.equal(s.phase,'play');q.size=5;step(s)
  assert.equal(s.phase,'recap');assert.equal(s.progress,5)
})

test('finished pairs may watch another lane without changing its controls, the other viewer or final results',()=>{
  for(const id of ['carry','lion']){
    const s=game(id,6),p=s.players[0],done=s.field.tables||s.field.lions
    const partner=s.players.find(q=>q!==p&&q.pair===p.pair)
    if(id==='carry')done[p.pair].served=true
    else Object.assign(done[p.pair],{state:'finish',pole:7})
    press(s,0)
    const first=snap(s,0)
    assert.notEqual(first.watching,p.pair)
    assert.equal(first.players.filter(q=>!q.hidden).length,2)
    assert.ok(first.players.filter(q=>!q.hidden).every(q=>q.pair===first.watching))
    assert.equal(snap(s,partner.i).watching,undefined)
    press(s,0)
    assert.notEqual(snap(s,0).watching,first.watching)
    for(const [j,lane] of done.entries())if(j!==p.pair){
      if(id==='carry')assert.equal(lane.gates,0)
      else assert.ok(!lane.marked)
    }
    press(s,0,'dash')
    assert.equal(snap(s,0).watching,undefined)
    press(s,0)
    atTime(s,74.99);step(s)
    assert.equal(s.phase,'recap')
    assert.equal(snap(s,0).watching,undefined)
    assert.equal(s.players[0].verdict,1)
  }
})

test('the kite stays steerable between complete rings and the next handoff, without extra credit',()=>{
  const s=game('kite',2),f=s.field
  f.rings.forEach(q=>q.hit=true);s.progress=2
  const x=f.kite.x
  run(s,36,{p0:{x:1,dash:true}})
  assert.ok(f.kite.x>x+1&&f.kite.h>3)
  assert.equal(s.progress,2)
})

test('the second hoop needs cover even at the end of the line, and the visible preview follows the same physics',async()=>{
  const {flightPreview,VENTS}=await import('../../dist/js/gather/games/kite.js')
  const s=game('kite',2),f=s.field
  f.rings[0].hit=true;s.progress=1
  f.line=f.kite.h=f.rings[1].h
  moveTo(s,0,at(-7,4.25))
  moveTo(s,1,VENTS[0],-Math.PI/2)
  run(s,58,{p0:{x:-1}})
  const q=flightPreview(s).at(-1)
  run(s,30,{p0:{x:-1}})
  near(q.x,f.kite.x);near(q.h,f.kite.h)
  assert.equal(s.progress,1)
  step(s,{p0:{x:1},p1:{dash:true}})
  for(let i=0;i<50&&!f.rings[1].hit;i++){
    step(s,{p0:{x:s.players[0].x< -4.61?1:0},p1:{x:.09}})
  }
  assert.equal(s.progress,2)
})
