import assert from 'node:assert/strict'
import test from 'node:test'
import {snapshot,step} from '../../dist/js/sim.js'
import {actionState} from '../../dist/js/gather/controls.js'
import {choices} from '../../dist/js/gather/games/minds.js'
import {at,go} from '../../dist/js/gather/rules.js'
import {hintedLetter,letterSpot,tileSpot} from '../../dist/js/gather/games/couplet.js'
import {couplet} from '../../dist/js/gather/views/puzzles.js'
import {tile,PRINT} from '../../dist/js/gather/games/print.js'
import {FORKS,routeJob,trackFor} from '../../dist/js/gather/games/tracks.js'
import {game,moveTo,press,run,snap,atTime} from './helpers.mjs'

function hud(g,i=0){
  const s=snap(g,i)
  return actionState(s,s.players[i])
}
test('once votes open, a player without a ballot only sees an active late vote',()=>{
  const g=game('minds',5)
  atTime(g,5.99);step(g)
  moveTo(g,0,choices[1])
  const state=hud(g)
  assert.equal(state.muteJ,true)
  assert.equal(state.muteK,false)
  assert.equal(state.ready,2)
  assert.equal(state.k,'补票')
  press(g,0,'dash')
  assert.equal(snap(g,0).field.mine,1)
  assert.equal(hud(g).ready,0)
})

function arrows(g,i=0,pins=[]){
  const s=snap(g,i),p=s.players[i],ps=s.players.map(q=>({size:1,...q})),out=[],noop=()=>{}
  // Run the real scene logic and capture its arrow destinations.
  couplet({p,s,f:s.field,layout:{x:1},cache:{},layer:{reserve:noop,pin:q=>pins.push(q)},at:q=>ps[q.i],prop:noop,tag:noop,sheet:noop,pad:noop,
    cues:{disc:noop,box:noop,impact:noop,arrow:(a,b)=>out.push(b.x)}})
  return out
}

test('the live label layer can pin a courier hovering over the rack with a raised or lowered glyph',()=>{
  const g=game('couplet',6,2,1),pins=[]
  moveTo(g,0,tileSpot(0,6));press(g,0)
  assert.equal(g.field.hands[0],0)
  arrows(g,0,pins)
  press(g,0,'dash')
  arrows(g,0,pins)
  assert.equal(pins.length,2)
  for(const q of pins)assert.ok(Number.isFinite(q.y)&&q.y>0)
})

test('a courier holding 金 sees one arrow to its public slot even beside 送 or after asking',()=>{
  const g=game('couplet',6,2,1)
  run(g,185)
  const f=snap(g,0).field
  assert.equal(f.hints.join(''),'金龙送福到家')
  moveTo(g,0,tileSpot(f.tiles.indexOf('金'),6));press(g,0)
  const correct=letterSpot(0,6)
  assert.deepEqual(arrows(g),[correct.x])
  moveTo(g,0,letterSpot(2,6))
  for(const k of [null,'dash','fire']){
    if(k)press(g,0,k)
    assert.deepEqual(arrows(g),[correct.x])
    assert.match(hud(g).tip,/金.*第 1 格/)
    assert.equal(hud(g).ready,0)
  }
  assert.equal(g.field.filled[2],null)
  moveTo(g,0,correct)
  assert.equal(hud(g).ready,1)
  press(g,0)
  assert.equal(g.field.filled[0],'金')
  assert.deepEqual(arrows(g),[])
})

test('a mismatch does not reveal the draft or an unraised tile, and erased hints stop guiding immediately',()=>{
  const g=game('couplet',6,3)
  const f=snap(g,0).field
  moveTo(g,0,tileSpot(f.tiles.indexOf('金'),6));press(g,0)
  moveTo(g,0,letterSpot(2,6));press(g,0)
  assert.deepEqual(arrows(g),[])
  assert.equal(snap(g,0).field.error.need,null)
  assert.equal(snap(g,1).field.error.have,null)
  assert.equal(snapshot(g).field.error.need,null)
  assert.equal(snapshot(g).field.error.have,null)
  assert.equal(snap(g,0).field.draft,undefined)
  assert.equal(hud(g).ready,2)
  press(g,0,'dash')
  assert.equal(snap(g,1).field.error.have,'金')
  moveTo(g,1,letterSpot(0,6));press(g,1)
  assert.deepEqual(arrows(g),[letterSpot(0,6).x])
  press(g,1,'dash')
  assert.deepEqual(arrows(g),[])
  assert.equal(snap(g,0).field.error.need,null)
})
test('repeated glyphs select the closest unfilled public hint',()=>{
  const f={readers:[false],hints:['年','年',null,null],filled:[null,null,null,null],hands:[0],tiles:['年']}
  const p={i:0,...letterSpot(1,4)}
  assert.equal(hintedLetter(f,p).i,1)
  f.filled[1]='年';assert.equal(hintedLetter(f,p).i,0)
  f.hints[0]=null;assert.equal(hintedLetter(f,p),null)
})

test('a wrong-side paddle never recruits helpers, and crouching explicitly releases their stroke request',()=>{
  const g=game('boat',6,61,1),p=g.players[0]
  assert.ok(p.x<0&&g.field.course[0]<0)
  step(g,{p0:{fire:true}})
  assert.equal(g.field.helpUntil,0)
  run(g,31)
  assert.ok(g.field.oars.slice(1).every(t=>!t))
  moveTo(g,0,at(1,0));step(g,{p0:{fire:true}})
  assert.ok(g.field.helpUntil>g.time)
  step(g,{p0:{dash:true}})
  assert.equal(g.field.helpUntil,0)
  const d=hud(g)
  assert.ok(d.muteJ&&!d.ready)
  assert.match(d.tip,/松开压船/)
})
test('a single operator cannot idle through an entire batch while hidden lanes pay their goal',()=>{
  for(const n of [2,6,10]){
    const g=game('tracks',n,702,1)
    assert.equal(g.goal,10)
    for(let k=0;g.phase==='play'&&k<3000;k++){
      step(g,g.field.wait?{p0:{y:1}}:{})
      assert.ok(!g.players[0].auto)
    }
    assert.equal(g.phase,'recap')
    assert.ok(g.progress<g.goal)
  }
})
test('reading the visible main fork clears practice while partners operate the branch',()=>{
  for(const n of [2,6,10]){
    const g=game('tracks',n,702,1)
    for(let tick=0;g.phase==='play'&&tick<3000;tick++){
      const s=snapshot(g,'p0'),p=s.players[0],lane=trackFor(s,p),job=routeJob(lane,p,true)
      const key=job?.change?go(p,FORKS[0],1.35,{fire:tick%4===0}):s.field.wait?{x:.25}:go(p,FORKS[0],1.35)
      step(g,{p0:key})
    }
    assert.equal(g.progress,12)
    assert.equal(g.players[0].verdict,1)
  }
})
test('an operator keeps the same target across a reconnect while shared rooms and bot crews use all lines',()=>{
  const g=game('tracks',6,51,1),p=g.players[0]
  p.bot=true;run(g,460)
  assert.equal(g.goal,10)
  assert.ok(p.auto&&g.progress>=2)
  p.bot=false;step(g,{p0:{x:1}})
  assert.ok(!p.auto);assert.equal(g.goal,10)
  for(const people of [0,2]){
    const table=game('tracks',6,51,people)
    assert.equal(table.goal,30)
    assert.equal(table.dispatcher,null)
    for(let i=0;i<3000&&table.phase==='play';i++)step(table,table.field.wait?{p0:{x:1}}:{})
    assert.ok(table.progress>=30)
  }
})

test('wrong print calls pause just that reporter, without blocking a teammate or another stamp',()=>{
  const g=game('print',6),f=g.field
  const a=snap(g,0).field.sheet,b=snap(g,1).field.sheet
  const same=a.findIndex((v,i)=>v===b[i]),diff=a.findIndex((v,i)=>v!==b[i])
  moveTo(g,0,tile(same));press(g,0)
  moveTo(g,1,tile(same));press(g,1,'dash')
  assert.ok(f.stain[same]>g.time)
  assert.ok(snap(g,1).field.retry>g.time+PRINT.review-.1)
  assert.equal(snap(g,3).field.retry,0)
  moveTo(g,0,tile(diff));press(g,0)
  moveTo(g,1,tile(diff))
  assert.ok(hud(g,1).muteK&&!hud(g,1).muteJ)
  press(g,1,'dash');assert.equal(g.progress,0)
  press(g,1);assert.ok(snap(g,0).field.stamps[diff])
  moveTo(g,3,tile(diff));press(g,3,'dash')
  assert.equal(g.progress,1)
  run(g,Math.ceil(PRINT.review*30))
  assert.ok(snap(g,1).field.retry<=g.time)
})
