// Run the same 30 Hz controller as real rooms. Practice partners can
// demonstrate a step but can't finish a solo player's part for them.
import test from 'node:test'
import assert from 'node:assert/strict'
import {step} from '../../dist/js/sim.js'
import {game,run,moveTo,near,snap,press} from './helpers.mjs'
import {distance,at} from '../../dist/js/gather/rules.js'
import {actionState} from '../../dist/js/gather/controls.js'
import {clearOfGate,endOf,SERVE} from '../../dist/js/gather/games/carry.js'
import {strength,jumpSeconds} from '../../dist/js/gather/games/lion.js'
import {VENTS} from '../../dist/js/gather/games/kite.js'
import {waveTime,crest,landingX} from '../../dist/js/gather/games/boat.js'
import {BASE,canPack} from '../../dist/js/gather/games/snowball.js'
import {soloPlayer} from '../../dist/js/gather/games/solo.js'

for(const id of ['carry','lion','kite','boat','snowball'])test(id+': waiting alone is not a winning strategy, the bot demonstration remains solvable',()=>{
  for(const humans of [0,1]){
    const g=game(id,6,51,humans)
    for(let k=0;k<2300&&g.phase==='play';k++)step(g)
    assert.equal(g.phase,'recap')
    assert.equal(g.players[0].verdict,humans?-1:1)
  }
})

test('carry: the rear edge must clear, then a held front pivot lets a practice pair finish with normal keys',()=>{
  const g=game('carry',2,51,1),q=g.field.tables[0]
  assert.equal(clearOfGate({...q,z:1.1}),false)
  assert.equal(clearOfGate({...q,z:.6}),true)
  run(g,55,{p0:{y:-1}})
  assert.equal(q.gates,1)
  run(g,26,{p0:{x:1}})
  run(g,59,{p0:{y:-1}})
  assert.equal(q.gates,2)
  const start=endOf(q,0)
  run(g,75,{p0:{dash:true}})
  near(distance(endOf(q,0),start),0)
  near(q.a,0,.002)
  run(g,12,{p0:{y:1}})
  run(g,97,{p0:{x:1}})
  assert.equal(g.players[0].verdict,1)
  assert.equal(q.soups,3)
})

test('carry: the host can top up one last bowl after both tea stalls have been used',()=>{
  const g=game('carry',2),q=g.field.tables[0]
  Object.assign(q,SERVE,{a:0,gates:3,soups:1,used:3})
  run(g,53);assert.equal(q.soups,1)
  run(g,12);assert.equal(q.served,true)
  assert.equal(q.soups,2)
})

test('carry: a real idle partner is covered and takes back their handle immediately',()=>{
  const g=game('carry',2)
  assert.equal(soloPlayer(g),null)
  run(g,100,{p0:{dash:true}})
  assert.equal(g.players[1].auto,true)
  step(g,{p1:{x:1}})
  assert.equal(g.players[1].auto,false)
  g.players[1].bot=true;step(g)
  assert.equal(g.field.tables[0].follow,true)
  g.players[1].bot=false;step(g)
  assert.equal(g.field.tables[0].follow,false)
})

test('lion: holding past full crosses the green band on the return, and an early catch still needs the tail',()=>{
  const g=game('lion',2),q=g.field.lions[0]
  const head=g.players.find(p=>p.side===0),tail=g.players[1-head.i]
  press(g,head.i)
  run(g,50,{[tail.id]:{fire:true}})
  assert.equal(q.draining,true)
  while(q.charge>strength(q))step(g,{[tail.id]:{fire:true}})
  step(g);assert.equal(q.state,'air')
  run(g,27);assert.equal(q.pole,1)
  press(g,head.i)
  run(g,Math.round((strength(q)-.21)/.66*30),{[tail.id]:{fire:true}})
  step(g);run(g,Math.floor((jumpSeconds(q)-.2)*30))
  const v=snap(g,head.i)
  assert.equal(actionState(v,v.players[head.i]).k,'咬住')
  press(g,head.i,'dash')
  run(g,6);assert.equal(q.state,'caught')
  press(g,tail.i);assert.equal(q.pole,2)
})

test('kite: the human alternates jobs at a full table, and a held fan frees a low catch without blowing it upwards',()=>{
  const g=game('kite',10,43,1),pilots=[]
  for(let j=0;j<5;j++){
    const f=g.field
    pilots.push(f.pilot===0)
    if(j===1){
      moveTo(g,0,VENTS[0],-Math.PI/2)
      f.rings[0].hit=true
      step(g,{p0:{fire:true}})
      f.caught=true
      step(g,{p0:{fire:true}})
      assert.equal(f.caught,false);assert.equal(f.wind,0)
    }
    f.rings.forEach(r=>r.hit=true)
    const part=g.part
    run(g,35)
    assert.equal(g.part,part)
    for(let k=0;k<40&&g.part===part&&g.phase==='play';k++)step(g)
  }
  assert.deepEqual(pilots,[true,false,true,false,true])
  assert.equal(g.phase,'recap')
})

test('boat: a stroke stays on its own side, crouching cancels it and sustained bank pressure only bounces once',()=>{
  const g=game('boat',2),f=g.field
  moveTo(g,0,at(-.4,0))
  step(g,{p0:{fire:true}})
  run(g,6,{p0:{x:1}})
  assert.ok(g.players[0].x>.26);assert.equal(f.push,1)
  step(g,{p0:{dash:true}})
  assert.equal(f.oars[0],0);assert.equal(f.push,0)
  f.x=6.8;f.speed=2.5
  moveTo(g,0,at(-.9,0))
  run(g,30,{p0:{fire:true}})
  assert.equal(g.events.filter(e=>e.type==='bump').length,1)
  assert.ok(f.x<=6.85)
})

test('boat: steering to the predicted line and moving to the exposed side clears all eight gates',()=>{
  const g=game('boat',6,51,1)
  for(let t=0;t<2300&&g.phase==='play';t++){
    const f=g.field,p=g.players[0],i=f.next,when=waveTime(i)-g.time
    const defend=i%2===1&&when>=0&&when<1.2
    const x=f.course[i]-landingX(f),dir=defend?crest(i):-Math.sign(x)
    const key=i>=8||!defend&&Math.abs(x)<1.1?{}:dir*p.x<1?{x:dir}:{fire:!defend,dash:defend}
    step(g,{p0:key})
  }
  assert.equal(g.progress,8)
})

test('snowball: keep a spare chip at the gate limit, follow the push and pack it later at the base',()=>{
  const g=game('snowball',2),p=g.players[0],f=g.field,b=f.ball
  b.size=3;f.carrying[0]=true
  moveTo(g,0,at(b.x,b.z+1.8))
  assert.equal(canPack(f,p),false)
  assert.equal(actionState(g,p).j,'推球')
  run(g,18,{p0:{fire:true}})
  assert.ok(p.z<10.7);assert.equal(b.size,3);assert.equal(f.carrying[0],true)
  step(g)
  Object.assign(b,BASE,{size:4,vx:0,vz:0});f.gate=2
  moveTo(g,0,at(b.x,b.z+1.8))
  assert.equal(actionState(g,p).j,'贴雪')
  step(g,{p0:{fire:true}})
  assert.equal(f.done,true)
})

test('snowball: an overshooting player sees both ball and character on phones and wide windows',async()=>{
  const {Vector3,PerspectiveCamera}=await import('../../dist/vendor/three.js')
  const {SETS}=await import('../../dist/js/gather/direction.js')
  const {layout,moveCamera}=await import('../../dist/js/gather/views/camera.js')
  const g=game('snowball',6,51,1)
  run(g,69,{p0:{y:-1,fire:true}})
  const p=g.players[0],b=g.field.ball
  assert.match(actionState(g,p).tip,/找雪球/)
  for(const aspect of [390/844,1,1280/720,844/390]){
    const camera=new PerspectiveCamera(36,aspect,.5,180)
    const stage={camera,mood:SETS.snowball.mood,focus:new Vector3(),scene:{fog:{}}}
    const v={s:g,p,stage,snap:true,tall:aspect<.85,arm:new Vector3(),look:new Vector3(),to:new Vector3(),layout:layout(g,p,aspect),at:()=>({...p,y:0,size:1.18})}
    moveCamera(v,1/30)
    for(const [x,y,z] of [[b.x,1,b.z],[p.x,0,p.z],[p.x,2.2,p.z]]){
      const q=new Vector3(x,y,z).project(camera)
      assert.ok(Math.abs(q.y)<.85&&Math.abs(q.x)<.95,[aspect,q.x,q.y].join(' '))
    }
  }
})
