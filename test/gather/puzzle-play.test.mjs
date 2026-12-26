import test from 'node:test'
import assert from 'node:assert/strict'
import {isPrivate,step} from '../../dist/js/sim.js'
import {game,run,snap,press,moveTo,atTime,endPart} from './helpers.mjs'
import {cellOf,cellPos,path,flagReach} from '../../dist/js/gather/games/fog.js'
import {tileSpot,letterSpot} from '../../dist/js/gather/games/couplet.js'
import {stencil} from '../../dist/js/gather/stencil.js'
import {PAPER_MIN} from '../../dist/js/gather/games/shadow.js'
import {PANS,sackSpot,balanced} from '../../dist/js/gather/games/weigh.js'
import {sideAt,tile} from '../../dist/js/gather/games/print.js'
import {actionState} from '../../dist/js/gather/controls.js'
const controls=(g,i=0)=>{const s=snap(g,i);return actionState(s,s.players[i])}

for(const id of ['fog','couplet','shadow','weigh','print'])test(id+': the only human has a real job, an idle practice table cannot pass itself',()=>{
  for(const humans of [0,1]){
    const g=game(id,6,51,humans)
    for(let i=0;i<2300&&g.phase==='play';i++)step(g)
    assert.equal(g.phase,'recap')
    assert.equal(g.players[0].verdict,humans?-1:1)
  }
})

test('fog: a distant flag cannot teleport a scout past the street, an approaching flag stays usable',()=>{
  const g=game('fog',2)
  const {tiles,start,exit}=g._.secret
  const p=g.players[1],pit=tiles.indexOf(2)
  press(g,0,'fire',{ops:['cell:'+exit]})
  assert.equal(g.field.flags.at(-1),exit)
  moveTo(g,1,cellPos(pit));step(g)
  assert.equal(cellOf(p),start)
  assert.ok(!g.field.arrived[1])
  assert.ok(!g.field.checkpoints.includes(exit))
})

test('fog: solo practice rejects an exit-only click and follows successive visible corners',()=>{
  const g=game('fog',6,51,1),exit=snap(g,0).field.tiles.indexOf(3)
  assert.equal(flagReach(g,exit),false)
  press(g,0,'fire',{ops:['cell:'+exit]})
  run(g,90)
  assert.deepEqual(g.field.flags,[])
  assert.equal(g.field.arrived.some(Boolean),false)
  for(let i=0;i<680&&g.part===1;i++){
    const v=snap(g,0),scout=v.players.find(p=>p.i!==0&&!v.field.arrived[p.i])
    const route=path(v.field.tiles,cellOf(scout),exit)
    const j=route[Math.min(2,route.length-1)]
    if(i%8===0&&j!=null&&j!==v.field.flags.at(-1))step(g,{p0:{fire:true,ops:['cell:'+j]}})
    else step(g)
  }
  assert.equal(g.progress,1)
  assert.notEqual(g.field.guide,0)
})

test('couplet: solo couriers keep the whole rack, swap in one press, and become the only reader next',()=>{
  const g=game('couplet',6,51,1),f=g.field
  assert.deepEqual(f.readers,[false,true,true,true,true,true])
  run(g,180)
  assert.ok(f.tiles.every(Boolean));assert.ok(f.hands.every(i=>i===-1))
  moveTo(g,0,tileSpot(0,6));press(g,0)
  press(g,0,'dash');assert.ok(f.ask[0]>g.time)
  moveTo(g,0,tileSpot(1,6));assert.equal(controls(g).j,'换字')
  press(g,0);assert.equal(f.hands[0],1);assert.equal(f.ask[0],0)
  assert.equal(controls(g).j,'放回')
  press(g,0);assert.equal(f.hands[0],-1)
  for(const [i,ch] of f.hints.entries()){
    moveTo(g,0,tileSpot(f.tiles.indexOf(ch),6));press(g,0)
    moveTo(g,0,letterSpot(i,6));press(g,0)
  }
  assert.equal(g.progress,1)
  assert.deepEqual(g.field.readers,[true,false,false,false,false,false])
})

test('shadow: a missing small cut prevents a free win even when the rest exceeds eighty percent',()=>{
  const g=game('shadow',10),f=g.field,art=stencil(1,10)
  const small=art.parts.reduce((j,p,i)=>p.dots.length<art.parts[j].dots.length?i:j,0)
  for(const [i,p] of art.parts.entries()){
    moveTo(g,i,p.home);f.rotation[i]=p.angle;f.flip[i]=p.flip
  }
  moveTo(g,small,{x:7.6,z:-4.35});run(g,37)
  assert.ok(f.ratio>.8)
  assert.ok(f.fit[small]<PAPER_MIN);assert.equal(f.held,0)
  assert.equal(g.part,1)
  moveTo(g,small,art.parts[small].home);run(g,30)
  assert.equal(g.progress,1)
})

test('weigh: two same-frame taps cannot spend a weighing, and a bag in hand prevents a false green light',()=>{
  const g=game('weigh',4),f=g.field
  f.bags=[0,1,-1,-1,-1,5]
  assert.equal(balanced(f),false)
  assert.ok(controls(g).muteK);assert.equal(controls(g).k,'先配平')
  f.bags[5]=-1
  step(g,{p1:{dash:true},p2:{dash:true}})
  assert.equal(f.proposal,1);assert.equal(f.logs.length,0)
  step(g);press(g,2,'dash')
  assert.equal(f.logs.length,1)
})

test('weigh: a single assistant balances my sample, waits for consent and never casts my vote',()=>{
  const g=game('weigh',10,51,1),f=g.field
  run(g,62);assert.ok(f.bags.every(x=>x===-1))
  moveTo(g,0,sackSpot(0));press(g,0)
  moveTo(g,0,PANS[0]);press(g,0)
  run(g,140)
  assert.ok(balanced(f));assert.equal(f.logs.length,0)
  assert.ok(f.proposal>=1);assert.equal(controls(g).k,'确认')
  press(g,0,'dash');assert.equal(f.logs.length,1)
  atTime(g,19);run(g,82);assert.ok(f.voting)
  assert.ok(f.vote.every(i=>i<0))
  moveTo(g,0,sackSpot(0));press(g,0)
  moveTo(g,0,sackSpot(1));press(g,0,'dash')
  assert.equal(f.vote[0],1)
  run(g,78);assert.equal(g.part,2)
})

test('weigh: observers cannot trace votes by motion, labels, particles or intent. Only the shop gets tied options',()=>{
  const g=game('weigh',4)
  assert.ok(isPrivate(g))
  atTime(g,19);step(g)
  moveTo(g,1,sackSpot(3));press(g,1)
  moveTo(g,2,sackSpot(4));press(g,2)
  const q=snap(g,3)
  assert.ok(q.players[1].hidden&&!('x' in q.players[1]))
  assert.ok(q.field.vote.every(i=>i===-1))
  assert.ok(!q.events.some(e=>e.type==='vote'))
  assert.equal(snap(g,1).field.vote[1],3)
  assert.equal(snap(g,0).field.leaders,undefined)
  atTime(g,23);step(g)
  assert.deepEqual(snap(g,0).field.leaders,[3,4])
  assert.equal(snap(g,1).field.leaders,undefined)
  endPart(g)
  assert.equal(g.reveal.answer,-1)
  assert.equal(g.reveal.tie,true)
})

test('print: an outgoing stamp only acknowledges delivery. A returning stamp enables the private comparison',()=>{
  const g=game('print',4),f=g.field
  const distinct=snap(g,0).field.sheet.findIndex((ch,j)=>ch!==snap(g,1).field.sheet[j])
  moveTo(g,0,tile(distinct));press(g,0)
  const a=snap(g,0).field,b=snap(g,1).field
  assert.ok(a.sent[distinct]>0);assert.equal(a.stamps[distinct],null)
  assert.equal(b.sent[distinct],0);assert.equal(b.stamps[distinct].value,a.sheet[distinct])
  assert.equal(controls(g).j,'续印');assert.ok(controls(g).muteK)
  moveTo(g,1,tile(distinct));press(g,1)
  assert.equal(controls(g).k,'报错')
  press(g,0,'dash')
  assert.ok(f.found[distinct]);assert.equal(g.progress,1)
})

test('print: one helper cycles all nine tiles rather than resending the first few forever',()=>{
  const g=game('print',2,51,1),seen=new Set()
  assert.notEqual(sideAt(g,g.players[0]),sideAt(g,g.players[1]))
  for(let t=0;t<680;t++){
    if(t<36&&t%4===0)step(g,{p0:{fire:true,ops:['cell:'+t/4]}})
    else step(g)
    snap(g,0).field.stamps.forEach((q,i)=>{if(q)seen.add(i)})
  }
  assert.equal(seen.size,9)
  assert.equal(g.progress,0)
})
