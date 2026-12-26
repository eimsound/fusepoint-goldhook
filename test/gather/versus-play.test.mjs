import test from 'node:test'
import assert from 'node:assert/strict'
import {step} from '../../dist/js/sim.js'
import {game,run,snap,press,moveTo,near,atTime} from './helpers.mjs'
import {distance} from '../../dist/js/gather/rules.js'
import {actionState} from '../../dist/js/gather/controls.js'
import {INK,petalPosition,mayWash,guardable} from '../../dist/js/gather/games/ink.js'
import {ballAt,landing,outside,teammate} from '../../dist/js/gather/games/volley.js'
import {HOUSE,RING,ICE,shotPreview,drawSpeed,openAngle,needsMarker} from '../../dist/js/gather/games/curling.js'
import {PLANK,buildable,loadBearing,boardPos} from '../../dist/js/gather/games/bridge.js'
import {headOf,tailOf,flags,bodyScreen,BITE} from '../../dist/js/gather/games/dragon.js'

test('ink: one held stroke can turn a corner but cannot complete a whole brick',()=>{
  const g=game('ink',4),p=g.players[0],n=g.field.gold,b=g.field.bricks[n]
  for(const k of [0,1,2,3]){
    moveTo(g,0,petalPosition(n,k))
    step(g,{p0:{fire:true}})
  }
  assert.deepEqual(b.petals,[p.i,p.i,-1,-1])
  const c=actionState(g,p)
  assert.ok(c.muteJ)
  assert.match(c.line,/我 2\/2/)
})

test('ink: duplicate washes do not spend the next player’s cooldown, a fresh guard counters the advertised wash',()=>{
  const g=game('ink',4),p=g.players[0],f=g.field,n=f.gold,q=f.bricks[n]
  const [one,two]=g.players.filter(v=>v.team!==p.team)
  for(const v of [p,one,two])moveTo(g,v.i,petalPosition(n,0))
  press(g,0)
  step(g,{[one.id]:{dash:true},[two.id]:{dash:true}})
  assert.equal(f.spray.length,1)
  assert.equal(f.cool.filter(t=>t>0).length,1)
  assert.equal(mayWash(g,two,n,0),false);assert.ok(guardable(g,p,n,0))
  assert.equal(actionState(g,p).j,'护瓣')
  press(g,0)
  assert.equal(f.spray.length,0);assert.equal(q.petals[0],0)
  assert.ok(f.guard[0]>g.time)
  press(g,two.i,'dash')
  assert.equal(f.spray.length,1)
  assert.equal(guardable(g,p,n,0),undefined)
  run(g,Math.ceil(INK.wash*30))
  assert.equal(q.petals[0],-1)
})

test('volley: hold to receive, no second contact on the same hold, a third bump crosses the net',()=>{
  const g=game('volley',4),f=g.field,b=f.ball
  const p=g.players.find(q=>q.team===b.side)
  moveTo(g,p.i,landing(b))
  for(let i=0;i<91&&f.ball===b;i++)step(g,{[p.id]:{fire:true}})
  assert.equal(f.last,p.i);assert.equal(f.touches,1)
  assert.equal(outside(landing(f.ball)),false)
  run(g,12,{[p.id]:{fire:true}})
  assert.equal(f.buffer[p.i],null)
  assert.deepEqual(g.scores,[0,0])
  const q=g.players.find(v=>v.team===p.team&&v!==p)
  f.touches=2;f.ball.start=g.time-f.ball.duration+.12
  moveTo(g,q.i,ballAt(f.ball,g.time))
  assert.equal(actionState(g,q).j,'送过网')
  step(g,{[q.id]:{fire:true}})
  assert.equal(f.ball.side,1-q.team);assert.equal(f.touches,0)
  assert.equal(f.ball.fast,false)
})

test('volley: a practice set finds the human and explicitly names a repeated hit on loss',()=>{
  const g=game('volley',6,51,1),p=g.players[0],f=g.field
  const mate=g.players.find(q=>q.team===p.team&&q.bot)
  assert.equal(teammate(g,mate),p)
  f.ball.side=p.team;f.ball.to={x:-4.8,z:1};f.ball.start=-f.ball.duration+.11;f.last=p.i
  moveTo(g,0,ballAt(f.ball,g.time))
  step(g,{p0:{dash:true}})
  assert.equal(g.scores[1-p.team],1)
  assert.match(actionState(g,p).tip,/连碰/)
})

test('curling: a late draw uses all 120 preview samples and lands at the same point at four input rates',()=>{
  for(const hz of [15,30,60,120]){
    const g=game('curling',4),f=g.field,p=g.players[f.thrower]
    const held={[p.id]:{fire:true}}
    for(let t=0;t<Math.floor(2.45*hz);t++)step(g,{},1/hz)
    assert.equal(f.mode,'aim')
    for(let t=0;t<Math.round(.58*hz);t++)step(g,held,1/hz)
    const prediction=shotPreview(f,f.power)
    assert.ok(!prediction.hit&&!prediction.out)
    step(g,{},1/hz)
    assert.equal(f.mode,'slide')
    while(f.shot===0&&f.mode==='slide'&&g.time<6.1)step(g,{},1/hz)
    assert.equal(f.frames,120)
    const stone=f.stones[0]
    near(stone.x,prediction.x);near(stone.z,prediction.z)
    assert.equal(stone.vz,0)
  }
})

test('curling: holding through the deadline uses current power, an uncharged throw stops short and is not an automatic draw',()=>{
  for(const charged of [true,false]){
    const g=game('curling',4),f=g.field,p=g.players[f.thrower]
    run(g,78)
    assert.equal(f.mode,'aim')
    run(g,18,charged?{[p.id]:{fire:true}}:{})
    assert.equal(f.mode,'slide')
    const q=f.stones.at(-1)
    const expected=drawSpeed(charged?18/30*.76:ICE.guard)
    near(Math.hypot(q.vx,q.vz)+1.91*f.frames/30,expected)
    run(g,84)
    assert.equal(distance(q,HOUSE)>RING,!charged)
    if(!charged)assert.ok(Math.abs(openAngle(f,0))>.1)
  }
})

test('curling: all players rotate through the tee; helpers wait for a team-only shot call in solo play',()=>{
  for(const n of [4,6,8,10]){
    const g=game('curling',n,71,1),shooters=new Set()
    let prompts=0
    while(g.phase==='play'){
      const f=g.field
      if(f.mode==='aim'){
        shooters.add(f.thrower)
        if(f.team===0&&f.thrower!==0&&!f.markers[0]){
          assert.equal(needsMarker(g,g.players[0]),true)
          moveTo(g,0,HOUSE);press(g,0);prompts++
          assert.deepEqual(snap(g,f.thrower).field.markers[0],HOUSE)
          const rival=g.players.find(p=>p.team===1)
          const v=snap(g,rival.i)
          assert.ok(v.field.markers.every(q=>!q));assert.equal(v.field.angle,0)
          assert.equal(v.players[f.thrower].a,-Math.PI/2)
        }
      }
      step(g)
    }
    assert.equal(shooters.size,n)
    assert.ok(prompts>=3)
  }
})

test('bridge: bots let the human choose the opening lane and cannot lay the third board before that interval ends',()=>{
  const g=game('bridge',6,71,1),f=g.field
  moveTo(g,0,boardPos(0));press(g,0)
  run(g,Math.floor(PLANK.opening*30)-2)
  assert.equal(f.board[0][0],1);assert.equal(f.board[0][1],1)
  assert.ok(f.board.every(b=>b.reduce((a,n)=>a+n,0)===2))
  run(g,125)
  assert.ok(f.board[1].filter(Boolean).length>2)
})

test('bridge: orphan planks cannot extend, and a new link cannot strand teammates already connected',()=>{
  const b=Array(15).fill(0)
  b[0]=b[1]=b[3]=1
  assert.equal(buildable(b,4),false)
  assert.equal(buildable(b,2),true)
  b[2]=b[4]=1
  assert.equal(loadBearing(b,2),true)
  assert.equal(buildable(b,5,2),false)
  b[5]=b[6]=b[7]=b[8]=b[9]=1
  assert.equal(loadBearing(b,2),false)
  assert.equal(buildable(b,11,2),true)
})

test('dragon: the former tail leads and every player gets to be head even on odd-length chains',()=>{
  for(const n of [4,6,8,10]){
    const g=game('dragon',n)
    const seen=new Set()
    for(let i=0;i<n/2;i++){
      seen.add(headOf(g,0).i);seen.add(headOf(g,1).i)
      if(i===n/2-1)break
      const tails=[tailOf(g,0),tailOf(g,1)]
      atTime(g,g.field.rotate)
      step(g)
      assert.equal(headOf(g,0),tails[0]);assert.equal(headOf(g,1),tails[1])
      near(g.field.safe-g.time,BITE.shield-1/30)
      assert.deepEqual(g.scores,[0,0])
    }
    assert.equal(seen.size,n)
  }
})

test('dragon: the opener leaves time to orient; the tail tucks its flag and tightening the body broadens the block',()=>{
  const g=game('dragon',6),f=g.field,tail=tailOf(g,0),body=f.chains[0][1]
  const before=distance(flags(g,0)[0],tail),range=bodyScreen(f,body)
  assert.equal(f.safe,4)
  run(g,20,{[tail.id]:{fire:true},[g.players[body].id]:{fire:true}})
  assert.ok(distance(flags(g,0)[0],tail)<before)
  assert.ok(bodyScreen(f,body)>range)
  assert.equal(actionState(g,tail).j,'缩旗')
})
