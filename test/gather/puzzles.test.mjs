import test from 'node:test'
import assert from 'node:assert/strict'
import {step} from '../../dist/js/sim.js'
import {cellPos,path,tilesAway} from '../../dist/js/gather/games/fog.js'
import {tileSpot,letterSpot} from '../../dist/js/gather/games/couplet.js'
import {comparePapers,stencil} from '../../dist/js/gather/stencil.js'
import {candidates} from '../../dist/js/gather/games/weigh.js'
import {tile} from '../../dist/js/gather/games/print.js'
import {game,run,snap,press,moveTo,atTime,endPart} from './helpers.mjs'

test('fog has a real detour, a blind guide and a local walker whose sign and safe flag survive the pit',()=>{
  for(let seed=10;seed<32;seed++){
    const s=game('fog',3,seed),{tiles,start,exit}=s._.secret
    const guide=snap(s,0),walker=snap(s,1)
    assert.ok(path(tiles,start,exit).length>path(guide.field.tiles,start,exit).length)
    assert.equal(guide.field.tiles.includes(2),false)
    assert.equal(walker.field.tiles[exit],-1)
    assert.ok(walker.field.tiles.every((v,i)=>tilesAway(start,i)<=2||v===-1))
    assert.equal(snap(s,-1).field.tiles.every(n=>n===-1),true)
    const pit=walker.field.tiles.indexOf(2)
    assert.ok(pit>=0)
    press(s,1);assert.equal(snap(s,0).field.tiles[pit],2)
    const flag=path(tiles,start,exit)[1]
    moveTo(s,0,cellPos(flag));press(s,0)
    moveTo(s,1,cellPos(pit));step(s)
    assert.equal(s.players[1].x,cellPos(flag).x)
    assert.equal(s.players[1].z,cellPos(flag).z)
    atTime(s,20.3)
    assert.ok(snap(s,1).field.tiles.some((v,i)=>tilesAway(flag,i)===3&&v>=0))
    endPart(s);assert.equal(s.field.guide,1)
  }
})

test('couplet readers cannot see assignments, couriers cannot see the draft, and a rejected glyph stays in hand',()=>{
  const s=game('couplet',6),f=s.field,reader=f.readers.indexOf(true),courier=f.readers.indexOf(false)
  assert.equal(f.filled.length,6)
  const view=snap(s,reader).field
  assert.ok(view.tiles.every(v=>v==='？'));assert.ok(!snap(s,courier).field.draft)
  moveTo(s,reader,letterSpot(0,6));press(s,reader)
  const word=snap(s,courier).field.hints[0]
  assert.equal(word,view.draft[0])
  const wrong=f.tiles.findIndex(v=>v!==word)
  moveTo(s,courier,tileSpot(wrong,6));press(s,courier)
  press(s,courier,'dash');assert.equal(snap(s,reader).field.tiles[wrong],f.tiles[wrong])
  moveTo(s,courier,letterSpot(0,6));press(s,courier)
  assert.equal(f.hands[courier],wrong);assert.equal(f.error.need,word);assert.equal(f.filled[0],null)
  moveTo(s,courier,tileSpot(wrong,6));press(s,courier)
  moveTo(s,courier,tileSpot(f.tiles.indexOf(word),6));press(s,courier)
  moveTo(s,courier,letterSpot(0,6));press(s,courier)
  assert.equal(f.filled[0],word);assert.equal(f.hands[courier],-1)
  endPart(s);assert.equal(s.field.readers[reader],false);assert.ok(s.field.tiles.length>6)
})

test('paper silhouettes reconstruct exactly for all seat counts, reset on a slip, and demand a full second of overlap',()=>{
  for(let part=1;part<=3;part++)for(let n=2;n<=10;n++){
    const art=stencil(part,n)
    assert.ok(art.parts.every(q=>q.dots.length>0))
    const players=art.parts.map((q,i)=>({...q.home,i}))
    const field={rotation:art.parts.map(q=>q.angle),flip:art.parts.map(q=>q.flip)}
    assert.equal(comparePapers({part,players,field}),1)
  }
  const s=game('shadow',2),f=s.field
  const solve=()=>stencil(1,2).parts.forEach((cut,i)=>{
    moveTo(s,i,cut.home);f.rotation[i]=cut.angle;f.flip[i]=cut.flip
  })
  solve();run(s,29);assert.equal(s.progress,0)
  moveTo(s,0,{x:5,z:0});step(s);assert.equal(f.held,0)
  solve();run(s,30);assert.equal(s.progress,1)
})

test('weighing needs consent and equal pans, publishes only outcomes, and the rotating owner breaks tied votes',()=>{
  const s=game('weigh',4),f=s.field
  s._.secret.heavy=4
  f.bags[0]=0;press(s,0,'dash');assert.equal(f.proposal,-1)
  f.bags=[0,0,1,1,-1,-1]
  press(s,0,'dash');press(s,0,'dash');assert.equal(f.logs.length,0)
  press(s,2,'dash')
  assert.equal(f.logs.length,1)
  assert.deepEqual(candidates(f.logs),[4,5])
  assert.ok(!JSON.stringify(snap(s,0)).includes('heavy'))
  run(s,43);f.bags[4]=0;f.bags[5]=1
  press(s,1,'dash');press(s,2,'dash')
  assert.deepEqual(candidates(f.logs),[4])
  run(s,43);assert.ok(f.voting)
  f.vote=[4,5,4,5];endPart(s)
  assert.equal(s.reveal.answer,4);assert.equal(s.progress,1)
  atTime(s,19);step(s);assert.ok(s.field.voting)
  assert.equal(s.field.shop,1)
})

test('print sends a single temporary rubbing to the opposite group and locks only a false cell',()=>{
  const s=game('print',4),f=s.field
  const a=snap(s,0).field.sheet,b=snap(s,1).field.sheet
  assert.ok(!JSON.stringify(snap(s,0)).includes('"panels"'))
  assert.equal(snap(s,0).players[1].hidden,true)
  const differences=a.map((v,i)=>v===b[i]?-1:i).filter(i=>i>=0)
  assert.equal(differences.length,3)
  const same=a.findIndex((v,i)=>v===b[i])
  moveTo(s,0,tile(same));press(s,0)
  assert.equal(snap(s,1).field.stamps[same].value,a[same])
  moveTo(s,1,tile(same));press(s,1,'dash')
  assert.ok(f.stain[same]>s.time)
  const d=differences[0]
  moveTo(s,0,tile(d));press(s,0);run(s,125)
  assert.equal(snap(s,1).field.stamps[d],null)
  press(s,0);moveTo(s,1,tile(d));press(s,1,'dash')
  assert.equal(s.progress,1);assert.equal(f.found[d],true)
})
