import test from 'node:test'
import assert from 'node:assert/strict'
import {step} from '../../dist/js/sim.js'
import {at,go} from '../../dist/js/gather/rules.js'
import {cellOf} from '../../dist/js/gather/games/fog.js'
import {tileSpot} from '../../dist/js/gather/games/couplet.js'
import {stencil} from '../../dist/js/gather/stencil.js'
import {sackSpot} from '../../dist/js/gather/games/weigh.js'
import {carrying,pantry,relayTarget} from '../../dist/js/gather/games/kitchen.js'
import {WINDOWS} from '../../dist/js/gather/games/leaks.js'
import {FORKS,RAIL} from '../../dist/js/gather/games/tracks.js'
import {manualCatch,nextCatch} from '../../dist/js/gather/games/lids.js'
import {game,run,snap,press,moveTo,atTime,endPart,near} from './helpers.mjs'

test('relief waits for another person to play this puzzle and hands back control immediately',()=>{
  for(const id of ['fog','couplet','shadow','weigh','print']){
    const g=game(id,2,51)
    run(g,100)
    assert.equal(g.players[0].auto,false,id)
    run(g,2,{p1:{x:.5}})
    assert.equal(g.players[0].auto,true,id)
    step(g,{p0:{x:.5}})
    assert.equal(g.players[0].auto,false,id)
    endPart(g);run(g,100)
    assert.ok(g.players.every(p=>!p.auto),id)
  }
})

test('computer teammates cannot pass a puzzle while both people at a mixed table are idle',()=>{
  for(const id of ['fog','couplet','shadow','weigh','print']){
    const g=game(id,6,51,2)
    run(g,750)
    assert.equal(g.progress,0,id)
    assert.equal(g.part,2,id)
  }
})

test('fog helpers stay at a live call and resume exploring when it expires',()=>{
  const g=game('fog',3,51,2),scout=g.players[2]
  press(g,1,'dash')
  const call=g.field.calls[0]
  while(g.time<call.until){
    assert.equal(cellOf(scout),call.n)
    step(g)
  }
  run(g,9)
  assert.notEqual(cellOf(scout),call.n)
})

test('a contested courier hook cannot redirect a grab or drop a failed swap',()=>{
  for(const swapping of [false,true]){
    const g=game('couplet',6)
    endPart(g);endPart(g)
    assert.equal(g.field.tiles.length,8)
    if(swapping){moveTo(g,2,tileSpot(0,8));press(g,2)}
    for(const i of [0,2])moveTo(g,i,tileSpot(2,8))
    step(g,{p0:{fire:true},p2:{fire:true}})
    assert.equal(g.field.hands[0],2)
    assert.equal(g.field.hands[2],swapping?0:-1)
  }
})

test('shadow relief stays on the second ear until a duet can hold the whole picture',()=>{
  const g=game('shadow',2,1),f=g.field,cut=stencil(1,2).parts[0]
  let relief=false
  for(let t=0;t<330&&g.part===1;t++){
    const action=go(g.players[0],cut.home,.15,{
      fire:t%3===0&&f.rotation[0]!==cut.angle,dash:t%3===0&&f.flip[0]!==cut.flip
    })
    step(g,{p0:action})
    relief||=g.players[1].auto
  }
  assert.ok(relief)
  assert.equal(g.progress,1)
  assert.ok(f.ratio>=.8)
})

test('weighing consent respects all movement and every hand changing the sample',()=>{
  for(const grab of [false,true]){
    const g=game('weigh',3),f=g.field
    f.bags=[0,1,-1,-1,-1,-1]
    press(g,0,'dash')
    moveTo(g,2,sackSpot(2))
    step(g,{p1:{dash:true},p2:{x:1,fire:grab}})
    assert.ok(g.players[2].vx>0)
    assert.equal(f.logs.length,grab?0:1)
    assert.equal(f.proposal,-1)
    if(grab)assert.equal(f.bags[2],4)
  }
})

test('the final scale frame accepts consent without turning a grab into the first ballot',()=>{
  const last=game('weigh',3)
  last.field.bags=[0,1,-1,-1,-1,-1]
  press(last,0,'dash')
  atTime(last,19-1/30);step(last,{p1:{dash:true}})
  assert.equal(last.field.logs.length,1)
  assert.ok(last.field.voting)
  const g=game('weigh',3)
  atTime(g,19-1/30);moveTo(g,0,sackSpot(3))
  run(g,2,{p0:{fire:true}})
  assert.ok(g.field.voting)
  assert.equal(g.field.vote[0],-1)
  step(g);press(g,0)
  assert.equal(g.field.vote[0],3)
})

test('print calls can only judge an already visible rubbing in either seating order',()=>{
  for(const from of [0,1])for(const different of [false,true]){
    const g=game('print',2),to=1-from
    const a=snap(g,from).field.sheet,b=snap(g,to).field.sheet
    const j=a.findIndex((v,k)=>(v!==b[k])===different)
    const ops=['cell:'+j]
    step(g,{['p'+from]:{ops,fire:true},['p'+to]:{ops,dash:true}})
    const f=snap(g,to).field
    assert.equal(f.stamps[j].value,a[j])
    assert.equal(f.retry,0);assert.equal(f.stain[j],0);assert.equal(g.progress,0)
    step(g);press(g,to,'dash')
    assert.equal(g.progress,Number(different))
    assert.equal(g.field.stain[j]>0,!different)
  }
})

test('two plates aimed at one receiver leave one in hand and do not fill the warmer',()=>{
  const g=game('kitchen',3),f=g.field
  for(const i of [0,1]){
    moveTo(g,i,pantry(g));press(g,i)
    moveTo(g,i,at(i-6,0),0)
  }
  moveTo(g,2,at(-4,0))
  for(const i of [0,1])assert.equal(relayTarget(g,g.players[i]).i,2)
  const held=carrying(f,1)
  step(g,{p0:{dash:true},p1:{dash:true}})
  assert.equal(carrying(f,1),held)
  assert.equal(f.dishes.filter(d=>d.where==='slide').length,1)
  run(g,18)
  assert.ok(carrying(f,2)?.seal)
  assert.ok(!f.dishes.some(d=>d.where==='warm'))
})

test('a basin drains on pickup at a window and stops catching at its old location',()=>{
  const g=game('leaks',2),b=g.field.basins[0],h=g.field.holes[0]
  moveTo(g,0,h);press(g,0)
  const level=b.fill
  moveTo(g,0,at(h.x+1.5,h.z))
  step(g,{p0:{fire:true}})
  assert.equal(b.held,true);near(b.fill,level);assert.equal(h.covered,false)
  const window=WINDOWS[0]
  moveTo(g,0,at(window.x+1.84,window.z));step(g);press(g,0)
  assert.ok(b.fill>0)
  moveTo(g,0,window);step(g,{p0:{fire:true}})
  assert.ok(b.held);near(b.x,window.x);near(b.fill,0)
})

test('a spent brake costs the next operator nothing and other tracks keep their controls private',()=>{
  const g=game('tracks',4),f=g.field,lane=f.lanes[0]
  step(g,{p0:{dash:true},p2:{dash:true}})
  assert.equal(f.cool[2],6)
  const v=snap(g,0)
  assert.equal(v.field.cool[2],0)
  assert.ok(v.players[2].hidden&&!('x' in v.players[2])&&!('pose' in v.players[2]))
  run(g,125,{p0:{y:.1},p1:{y:.1}})
  const first=lane.boxes[0]
  near(first.lag,RAIL.brake)
  near(first.age-lane.boxes[1].age,1.42)
  assert.equal(lane.boxes[1].route.length,0)
  assert.equal(first.route.length,1)
  moveTo(g,1,FORKS[1+first.route[0]])
  step(g,{p1:{dash:true}})
  assert.equal(f.cool[1],0)
  assert.equal(lane.brakes[1+first.route[0]],0)
})

test('a last-second scoring arc cannot give a second dumpling another catch after time',()=>{
  const g=game('lids',4),[shot,late]=g.field.balls
  atTime(g,9.98)
  Object.assign(shot,{start:9.8,flight:1.27,scoring:true,relay:true})
  Object.assign(late,{start:8.2,flight:2.02,relay:true,side:1,to:at(4,0)})
  moveTo(g,1,late.to,0)
  run(g,65,{p1:{fire:true}})
  assert.equal(g.part,2)
  assert.equal(shot.done,1)
  assert.equal(late.done,-1)
  assert.equal(g.progress,1)
})

test('helpers lining up a later red dumpling leave the earlier catch to its receiver',()=>{
  for(const [n,seed] of [[5,1123321],[6,51]]){
    const g=game('lids',n,seed,1),p=g.players[0]
    for(let tick=0;tick<2900&&g.phase==='play';tick++){
      const b=nextCatch(g,p)
      if(!b||!manualCatch(g,b)){step(g);continue}
      const left=b.start+b.flight-g.time
      step(g,{p0:left<.24?{x:.1,fire:true}:go(p,b.to,.18)})
    }
    assert.equal(g.progress,9*Math.floor(n/2))
  }
})

test('a player walking up to the power source can hold to pull through all six sections at every table size',()=>{
  for(let n=2;n<=10;n++){
    const g=game('lamps',n,138,1)
    for(let t=0;t<2700&&g.phase==='play';t++){
      const f=g.field,key=f.up[0]===-1?go(g.players[0],f.source,.1,{fire:true}):{fire:true}
      step(g,{p0:key})
    }
    assert.equal(g.progress,6,'table size '+n)
  }
})
