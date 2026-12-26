import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,snapshot,step} from '../../dist/js/sim.js'
import {actionState} from '../../dist/js/gather/controls.js'
import {at,distance,go,near as nearest} from '../../dist/js/gather/rules.js'
import {assignFrames} from '../../dist/js/gather/games/album.js'
import {choices} from '../../dist/js/gather/games/minds.js'
import {marks,SKITS} from '../../dist/js/gather/games/mime.js'
import {inversions} from '../../dist/js/gather/games/seats.js'
import {pivotTarget} from '../../dist/js/gather/games/carry.js'
import {strength} from '../../dist/js/gather/games/lion.js'
import {VENTS} from '../../dist/js/gather/games/kite.js'
import {crest,landingX,waveTime} from '../../dist/js/gather/games/boat.js'
import {BASE,canPush} from '../../dist/js/gather/games/snowball.js'
import {atTime,endPart,game,moveTo,near,press,run,seats,snap} from './helpers.mjs'

test('two idle people cannot win on a full team of helpers, including separate pairs',()=>{
  for(const id of ['album','minds','mime','thread','seats','carry','lion','kite','boat','snowball']){
    const g=game(id,id==='minds'?8:10,1,2)
    run(g,Math.ceil(g.parts*g.span*30))
    for(const p of g.players.filter(p=>!p.bot))assert.equal(p.verdict,-1,id)
  }
  for(const id of ['carry','lion','kite']){
    const g=game(id,2)
    run(g,30*75)
    assert.ok(g.players.every(p=>p.verdict===-1),id)
  }
})

test('album keeps the current pose until the guest leaves and real guests outrank relief hands',()=>{
  const frame=[at(0,0)],a={i:0,x:0,z:0},b={i:1,x:1,z:0}
  assert.deepEqual(assignFrames([a,b],frame,[1]),[1])
  assert.deepEqual(assignFrames([a,{...b,auto:true}],frame,[1]),[0])
  assert.deepEqual(assignFrames([a,{...b,x:1.3}],frame,[1]),[0])
  for(const n of [2,10]){
    const g=game('album',n,51,2),p=g.players[0]
    run(g,99)
    assert.ok(g.field.owners.every(i=>i<0))
    for(let t=0;t<1800&&g.phase==='play';t++){
      const f=g.field,own=f.owners.indexOf(p.i)
      const q=own>=0?f.frames[own]:f.frames.find((q,i)=>f.owners[i]<0)
      const command=go(p,q,.21,{fire:f.crouch[0]!==q?.low&&t%2===0,dash:t%30===27})
      step(g,{p0:command})
    }
    assert.equal(g.progress,5)
  }
})

test('album lets two guests call different frames together and clears the calls independently',()=>{
  const g=game('album',4),f=g.field
  for(const i of [0,1])moveTo(g,i,at(f.frames[i].x,f.frames[i].z+1.5))
  step(g,{p0:{dash:true},p1:{dash:true}})
  assert.deepEqual(f.waves.map(w=>w.index),[0,1])
  moveTo(g,0,f.frames[0])
  step(g)
  assert.deepEqual(f.waves.map(w=>w.index),[1])
  run(g,46)
  assert.deepEqual(f.waves,[])
  assert.equal(f.wave,null)
})

test('minds leaves a deciding vote at a bot-heavy table and keeps both revisions private',()=>{
  for(const n of [8,10]){
    const g=game('minds',n,1,2)
    run(g,180)
    const initial=g.field.counts.slice()
    assert.equal(initial.reduce((a,b)=>a+b),n-2)
    const target=initial.indexOf(Math.max(...initial))
    for(let t=0;t<96;t++){
      const keys={}
      for(const p of g.players.slice(0,2))keys[p.id]=go(p,choices[target],.28,{dash:true})
      step(g,keys)
    }
    for(const i of [0,1]){
      const v=snap(g,i)
      assert.equal(v.field.mine,target)
      assert.equal(v.field.changed,true)
      assert.deepEqual(v.field.counts,initial)
      assert.ok(v.players[1-i].hidden)
    }
    run(g,24)
    assert.equal(g.progress,1)
  }
})

test('mime practice judges a real gesture at the mark, including short opening taps and overlapping hands',()=>{
  for(const [part,option] of [[1,0],[1,2],[2,0],[3,2]]){
    const g=game('mime',6,41)
    for(let i=1;i<part;i++)endPart(g)
    const f=g.field,p=g.players[f.actor]
    for(const a of g.players)a.bot=a!==p
    g._.secret.key=f.options.indexOf(option)
    const [,spot,act]=SKITS[f.q][option],mark=marks[spot]
    for(let t=0;t<50&&distance(p,mark)>.24;t++)step(g,{[p.id]:go(p,mark,.21)})
    step(g,{[p.id]:{fire:act!=='bow',dash:act==='bow',x:act==='sweep'?.35:0}})
    if(act==='both'){
      assert.equal(snapshot(g,p.id).field.performed,false)
      step(g,{[p.id]:{fire:true,dash:true}})
      assert.equal(p.pose,'bend')
    }
    assert.equal(snapshot(g,p.id).field.performed,true)
    assert.equal(snapshot(g,g.players[(p.i+1)%6].id).field.performed,undefined)
    run(g,250)
    assert.equal(p.auto,false)
    assert.equal(f.clue,'')
    assert.ok(f.answered>=f.need)
    endPart(g)
    assert.equal(g.history.at(-1),1)
  }
  const idle=game('mime',4,91,1)
  run(idle,359)
  assert.equal(idle.field.answered,0)
  assert.ok(idle.field.clue)
  step(idle)
  assert.equal(idle.progress,0)
})

test('changing jobs requires a fresh gesture, reel or gust but keeps an uninterrupted fan working',()=>{
  const mime=game('mime',3),vote={p1:{fire:true}}
  atTime(mime,mime.span-2/30)
  run(mime,7,vote)
  assert.equal(mime.field.actor,1)
  assert.equal(mime.players[1].pose,'')
  assert.equal(snap(mime,1).field.rearm,true)
  assert.equal(snap(mime,0).field.rearm,undefined)
  step(mime,{p1:{fire:true,dash:true}})
  assert.equal(mime.players[1].pose,'bend')
  step(mime)
  step(mime,vote)
  assert.equal(mime.players[1].pose,'raise')
  assert.equal(snap(mime,1).field.rearm,false)
  for(const n of [2,3]){
    const g=game('kite',n),keys={p0:{dash:true},p1:{fire:true},p2:{fire:true,y:-.5}}
    atTime(g,g.span-2/30)
    run(g,10,keys)
    const f=g.field
    assert.equal(f.pilot,1)
    assert.equal(f.rearm,3)
    near(f.line,2.5)
    near(f.screen,0)
    assert.equal(f.wind>0,n===3)
    step(g)
    step(g,keys)
    assert.equal(f.rearm,0)
    assert.ok(f.line<2.5)
    if(n===2)assert.ok(f.screen>0)
  }
})

test('thread lets two mistaken pairs see their own seams and retry without stale nominations',()=>{
  const g=game('thread',6),f=g.field
  g._.secret.back=[0,1,2,4,3,5]
  f.chosen[0]=1;f.focus[0]=2
  f.chosen[3]=4;f.focus[3]=5
  f.chosen[1]=3;f.focus[4]=0
  step(g,{p0:{fire:true},p3:{fire:true}})
  assert.equal(f.chosen[1],-1)
  assert.equal(f.focus[4],-1)
  step(g,{p1:{dash:true},p2:{dash:true},p4:{dash:true},p5:{dash:true}})
  assert.equal(f.misses.length,2)
  for(const [i,a,b] of [[1,1,2],[5,4,5]]){
    const v=snap(g,i)
    assert.equal(v.field.back[i],-1)
    assert.equal(v.field.wrong.a,a)
    assert.equal(v.field.wrong.b,b)
  }
  f.chosen[0]=1;f.focus[0]=3
  step(g,{p0:{fire:true}})
  assert.equal(f.offers[1],3)
  assert.equal(f.misses.length,1)
  assert.equal(f.wrong.a,4)
})

test('seats saves an actual exchange for a human and discards old-menu presses only for affected diners',()=>{
  for(const n of [4,6,10])for(const seed of [1,4,12,61]){
    const g=game('seats',n,seed,2)
    assert.ok(inversions(g.field).some(pair=>pair.some(i=>!g.players[i].bot)))
  }
  const g=game('seats',6)
  endPart(g);endPart(g)
  const f=g.field
  Object.assign(f,{order:[0,1,3,2,5,4],number:[2,1,3,4,5,6],chef:[0,1]})
  atTime(g,f.turnAt-1/30)
  step(g,{p0:{dash:true},p1:{fire:true},p3:{dash:true},p2:{fire:true}})
  assert.deepEqual(f.order,[0,1,2,3,5,4])
  assert.ok(f.request.every(r=>!r))
  assert.equal(g.events.filter(e=>e.type==='swap').length,1)
})

test('seats lets one active diner finish when an absent neighbour must move several places',()=>{
  for(const seed of [3,127]){
    const g=game('seats',10,seed,2)
    for(let t=0;t<1800&&g.phase==='play';t++){
      const pair=inversions(g.field).find(pair=>pair.includes(0))
      const press=pair&&t%5===0&&!g.field.chef?.includes(0)
      step(g,press?{p0:{fire:pair[1]===0,dash:pair[0]===0}}:{})
    }
    assert.equal(g.players[0].verdict,1)
  }
})

test('seats leaves enough time for the slowest neighbour when following only the visible practice hints',()=>{
  for(const seed of [24,39]){
    const g=createGame(seats(10,1),{modes:['seats'],difficulty:'easy',seed})
    while(g.phase==='intro')step(g)
    for(let t=0;t<1800&&g.phase==='play';t++){
      const v=snapshot(g,'p0'),hint=actionState(v,v.players[0]).ready
      step(g,{p0:{fire:hint===1&&t%3===0,dash:hint===2&&t%3===0}})
    }
    assert.deepEqual(g.history,[1,1,1,1])
  }
})

test('carry gives an odd guest the same pivot and braking control as a practice pair',()=>{
  for(const n of [4,10]){
    const g=game('carry',n,51,3),p=g.players.find(p=>p.pair===1&&!p.bot)
    const table=g.field.tables[1]
    const drive=(ticks,cmd)=>run(g,ticks,{[p.id]:cmd})
    run(g,110)
    assert.equal(table.z,7)
    drive(55,{y:-1});drive(26,{x:1});drive(59,{y:-1})
    assert.equal(table.gates,2)
    const before=at(p.x,p.z)
    const partner=g.players.find(q=>q.pair===p.pair&&q!==p)
    const target=pivotTarget(table,partner.side)
    drive(75,{dash:true})
    near(distance(before,p),0)
    near(distance(target,partner),0,.01)
    drive(12,{y:1});drive(97,{x:1})
    assert.equal(table.served,true)
    assert.equal(table.soups,3)
    assert.equal(g.field.tables[0].gates,0)
  }
})

test('lion covers an unanswered human call once and a held report cannot charge after switching roles',()=>{
  const g=game('lion',2),q=g.field.lions[0]
  const head=g.players.find(p=>p.side===0),tail=g.players[1-head.i]
  press(g,head.i)
  run(g,280)
  assert.equal(q.pole,1)
  assert.equal(q.marked,false)
  q.pole=3
  step(g,{[head.id]:{fire:true}})
  run(g,Math.round(strength(q)/.66*30),{[head.id]:{fire:true},[tail.id]:{fire:true}})
  const hold={[head.id]:{fire:true}}
  run(g,60,hold)
  assert.equal(q.head,1)
  assert.equal(q.state,'ready')
  step(g,{...hold,[tail.id]:{fire:true}})
  run(g,8,hold)
  assert.equal(q.marked,true)
  assert.equal(q.charge,0)
  step(g)
  assert.equal(q.state,'ready')
  step(g,hold)
  assert.ok(q.charge>0)
})

test('lion offers an idle head’s first mark to a waiting tail without taking the jump for them',()=>{
  const g=game('lion',2),q=g.field.lions[0],tail=g.players.find(p=>p.side===1)
  run(g,170)
  assert.equal(q.marked,true)
  assert.equal(q.charge,0)
  assert.equal(q.pole,0)
  assert.equal(tail.auto,false)
  for(let t=0;t<1500&&g.phase==='play';t++){
    const head=tail.side===q.head
    const fire=q.state==='ready'&&(head?!q.marked&&t%5===0:q.marked&&!q.cancel&&q.charge<strength(q))
    step(g,{[tail.id]:{fire}})
  }
  assert.equal(q.state,'finish')
})

test('kite leaves the gust and windbreak to people when a bot is on the line',()=>{
  for(const n of [4,10]){
    const g=game('kite',n,51,2),p=g.players[0]
    endPart(g);endPart(g)
    const f=g.field
    run(g,82)
    assert.equal(f.pilot,2)
    assert.equal(f.wind,0)
    const vent=nearest(VENTS,p)
    for(let i=0;i<320&&!f.rings[1].hit;i++){
      const cmd=distance(p,vent)>1.2?go(p,vent,.9):{
        y:p.z>vent.z+.12?-.3:0,fire:!f.rings[0].hit||f.caught,dash:f.rings[0].hit}
      step(g,{p0:cmd})
    }
    assert.equal(g.progress,2)
    assert.ok(f.screen>0)
    const seq=g.events.at(-1).id
    run(g,10,{p0:{dash:true,fire:true}})
    assert.equal(g.events.at(-1).id,seq)
  }
})

test('boat cancels conflicting calls in either seat order, then accepts steering through all gates',()=>{
  for(const n of [2,6,10]){
    const g=game('boat',n,51,2),f=g.field,p=g.players[0]
    step(g,{p0:{fire:true},p1:{fire:true}})
    assert.equal(f.helpUntil,0)
    assert.equal(f.push,0)
    for(let t=0;t<2300&&g.phase==='play';t++){
      const i=f.next,when=waveTime(i)-g.time
      const defend=i%2===1&&when>=0&&when<1.2
      const offset=f.course[i]-landingX(f),dir=defend?crest(i):-Math.sign(offset)
      const command=i>=8||!defend&&Math.abs(offset)<1.1?{}:dir*p.x<1?{x:dir}:{fire:!defend,dash:defend}
      step(g,{p0:command})
    }
    assert.equal(g.progress,8)
  }
})

test('boat landing marker follows the remaining overlapping strokes when both hands let go',()=>{
  const g=game('boat',4),f=g.field
  step(g,{p0:{fire:true},p2:{fire:true}})
  run(g,3)
  step(g,{p1:{fire:true}})
  const projected=landingX(f)
  run(g,164)
  near(f.x,projected,.001)
})

test('snowball waits for a push, not just a nearby player, and does not push during a repair',()=>{
  for(const n of [4,10]){
    const g=game('snowball',n,21,2),f=g.field,b=f.ball,p=g.players[0]
    moveTo(g,0,at(0,b.z+1.75))
    run(g,315)
    near(b.z,9)
    press(g,0,'dash')
    assert.equal(f.helpUntil,0)
    run(g,32)
    near(b.z,9)
    assert.ok(canPush(p,b))
    press(g,0)
    assert.ok(f.helpUntil>g.time)
    run(g,110)
    assert.ok(b.z<9)
    assert.ok(g.players.every(q=>q.pose!=='push'))
    Object.assign(b,BASE,{size:4,vx:0,vz:0});f.gate=2;f.lock=0;f.carrying[0]=true
    moveTo(g,0,at(0,BASE.z+2))
    press(g,0)
    assert.equal(f.done,true)
    near(b.vz,0)
  }
})

test('snowball gives a repair priority over a pending helper push and saves loose chips for people',()=>{
  const g=game('snowball',4,91,1),f=g.field,b=f.ball
  moveTo(g,0,at(0,b.z+1.7))
  press(g,0)
  assert.ok(f.helpUntil>g.time)
  f.chips.push({x:g.players[1].x,z:g.players[1].z,ready:0})
  f.carrying[0]=true
  step(g,{p0:{fire:true}})
  assert.equal(f.helpUntil,0)
  assert.equal(b.size,3)
  assert.equal(f.chips.length,1)
  assert.ok(!f.carrying[1])
  moveTo(g,0,f.chips[0])
  step(g)
  assert.ok(f.carrying[0])
  assert.equal(f.chips.length,0)
})
