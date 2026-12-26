import test from 'node:test'
import assert from 'node:assert/strict'
import {step} from '../../dist/js/sim.js'
import {at} from '../../dist/js/gather/rules.js'
import {petalPosition} from '../../dist/js/gather/games/ink.js'
import {ballAt} from '../../dist/js/gather/games/volley.js'
import {pointsAt,hitStone,HOUSE} from '../../dist/js/gather/games/curling.js'
import {boardPos,protection,reachBridge,buildable} from '../../dist/js/gather/games/bridge.js'
import {canBite,flags,headOf,tailOf} from '../../dist/js/gather/games/dragon.js'
import {game,snap,run,moveTo,press,near,atTime,endPart} from './helpers.mjs'

test('one painter cannot take the whole gold brick, and a late wave cannot erase a seal',()=>{
  const s=game('ink',4),f=s.field,n=f.gold,q=f.bricks[n]
  const [a,b]=s.players.filter(p=>p.team===0),enemy=s.players.find(p=>p.team===1)
  for(let j=0;j<3;j++){moveTo(s,a.i,petalPosition(n,j));press(s,a.i)}
  assert.deepEqual(q.petals,[a.i,a.i,-1,-1])
  moveTo(s,enemy.i,petalPosition(n,0));press(s,enemy.i,'dash')
  assert.ok(f.cool[enemy.i]>s.time);assert.equal(f.spray.length,1)
  for(let j=2;j<4;j++){moveTo(s,b.i,petalPosition(n,j));press(s,b.i)}
  run(s,16)
  assert.equal(q.owner,0);assert.equal(q.petals[0],a.i);assert.equal(s.scores[0],2)
  run(s,151);assert.equal(q.owner,-1);assert.equal(q.petals[0],-1)
})

test('volley enforces the three-contact and no-repeat rules, saves one eave per rally and ends on overtime',()=>{
  for(const repeat of [false,true]){
    const s=game('volley',4),f=s.field,b=f.ball,p=s.players.find(p=>p.team===b.side)
    b.start=-1.91
    moveTo(s,p.i,ballAt(b,s.time))
    f.last=repeat?p.i:-1;f.touches=repeat?1:3
    step(s,{[p.id]:{dash:true}})
    assert.equal(s.scores[1-p.team],1)
    assert.equal(f.serve,p.team)
  }
  const s=game('volley',4),f=s.field
  const drop=()=>{Object.assign(f.ball,{start:0,duration:.01,to:at(8.1,0),slide:0,side:1});step(s)}
  drop();assert.equal(f.saves[1],0);assert.deepEqual(s.scores,[0,0])
  drop();assert.deepEqual(s.scores,[1,0])
  run(s,33)
  atTime(s,74.99);f.ball.start=74.99;f.ball.duration=8;step(s)
  assert.equal(s.phase,'play')
  run(s,151);assert.equal(s.phase,'recap');assert.deepEqual(s.scores,[1,0])
})

test('curling has alternating throws and open measuring time. Collisions transfer speed and ties are neutral',()=>{
  const stone=(x,t)=>({x,z:HOUSE.z,team:t,vx:0,vz:0})
  const a=stone(-.7,0),b=stone(.2,1);a.vx=4
  assert.ok(hitStone(a,b));assert.ok(b.vx>a.vx);near(a.vx+b.vx,4)
  assert.deepEqual(pointsAt([stone(-1,0),stone(1,1)]),[0,0])
  assert.deepEqual(pointsAt([stone(.2,0),stone(-.8,0),stone(2,1),stone(5,1)]),[2,0])
  const s=game('curling',4),f=s.field,p=s.players[f.thrower]
  run(s,12,{[p.id]:{fire:true,x:.5}})
  assert.ok(f.power>0&&f.angle>0)
  step(s,{[p.id]:{dash:true,fire:true}});step(s);assert.equal(f.power,0);assert.equal(f.mode,'aim')
  run(s,47);assert.equal(f.mode,'aim');assert.equal(f.stones.length,0)
  run(s,36);assert.equal(f.mode,'slide');assert.equal(f.stones.length,1)
  run(s,85);assert.equal(f.team,1)
  run(s,540);assert.equal(f.mode,'measure');assert.equal(f.stones.length,4)
  endPart(s);assert.equal(s.field.team,1)
})

test('bridge builds only along valid edges. Secret demolition and the furthest/upper tiebreak are simultaneous',()=>{
  const s=game('bridge',6),f=s.field
  const teams=[0,1].map(t=>s.players.filter(p=>p.team===t))
  const a=teams[0][0]
  moveTo(s,a.i,boardPos(10));press(s,a.i)
  assert.deepEqual(f.board[0].slice(10,12),[1,1])
  assert.ok(!buildable(f.board[0],8));assert.ok(buildable(f.board[0],12))
  moveTo(s,a.i,boardPos(12));press(s,a.i);assert.equal(f.placed[a.i],12)
  moveTo(s,a.i,boardPos(13));press(s,a.i);assert.equal(f.board[0][13],0)
  moveTo(s,a.i,boardPos(6));press(s,a.i,'dash');assert.equal(f.board[0][12],0);assert.equal(f.board[0][6],1)
  atTime(s,9);step(s)
  for(const [t,list] of teams.entries()){
    f.board[t].fill(0);f.board[t].fill(1,0,5);f.board[t][9]=1
    f.vote[list[0].i]=4
    f.vote[list[1].i]=9;f.vote[list[2].i]=4
    assert.equal(protection(s,t),4)
  }
  const v=snap(s,a.i)
  for(const p of teams[1]){
    assert.equal(v.field.vote[p.i],-1)
    assert.ok(!('x' in v.players[p.i]))
  }
  assert.equal(reachBridge(f.board[0]).furthest,5)
  endPart(s);assert.deepEqual(s.scores,[1,1])
  assert.ok(s.reveal.passed.every(Boolean))
})

test('two biting heads can score together, but not twice on extra flags, and reverse after a stalemate',()=>{
  const s=game('dragon',4),f=s.field
  atTime(s,63)
  const a=headOf(s,0),b=headOf(s,1),c=tailOf(s,0),d=tailOf(s,1)
  moveTo(s,a.i,at(0,-1.2),Math.PI/2)
  moveTo(s,b.i,at(1.4,1.2),-Math.PI/2)
  moveTo(s,c.i,at(1.4,-1.2),Math.PI)
  moveTo(s,d.i,at(0,1.2),0)
  a.a=Math.atan2(2.4,-.78);b.a=Math.atan2(-2.4,.78)
  f.rotate=s.time+15
  const saved=flags(s,0);assert.equal(saved.length,2)
  assert.ok(canBite(s,a));assert.ok(canBite(s,b))
  step(s,{[a.id]:{fire:true},[b.id]:{fire:true}})
  assert.deepEqual(s.scores,[1,1])
  assert.equal(headOf(s,0),c);assert.ok(!canBite(s,c))
  const u=game('dragon',6),t=tailOf(u,1)
  run(u,452)
  assert.equal(headOf(u,1),t)
})

test('a waiting team keeps a private suggestion across the handoff, then spends it on release',()=>{
  const s=game('curling',6),f=s.field
  const adviser=s.players.find(p=>p.team!==f.team),opponent=s.players[f.thrower]
  moveTo(s,adviser.i,at(6,-.1))
  press(s,adviser.i)
  const target={...f.markers[adviser.i]}
  assert.ok(Number.isFinite(target.x+target.z))
  for(const viewer of [opponent.i,-1]){
    const v=snap(s,viewer)
    assert.ok(v.field.markers.every(q=>!q))
    assert.equal(v.suggestions,undefined)
  }
  run(s,180)
  assert.equal(f.team,adviser.team)
  assert.deepEqual(snap(s,f.thrower).field.markers[adviser.i],target)
  run(s,7,{[s.players[f.thrower].id]:{fire:true}})
  step(s)
  assert.ok(f.stones.length===2&&f.markers.every(q=>!q))
})

test('only an intervening defender can screen a reachable tail flag',()=>{
  const s=game('dragon',6),f=s.field,h=headOf(s,0),guard=f.chains[1][1],tail=tailOf(s,1)
  atTime(s,6)
  moveTo(s,h.i,at(0,0),0)
  moveTo(s,tail.i,at(1.96,0))
  moveTo(s,guard,at(1.14,0))
  assert.ok(!canBite(s,h))
  moveTo(s,guard,at(1.14,1.47))
  assert.ok(canBite(s,h))
  f.miss[h.i]=s.time+.3
  assert.ok(!canBite(s,h))
})

test('a pass lost outside the sideline is charged to the last touch, even if it stayed on their side',()=>{
  const s=game('volley',6),f=s.field
  Object.assign(f.ball,{by:0,side:0,slide:.4,duration:.02,to:at(-8.72,2.63)})
  step(s)
  assert.deepEqual(s.scores,[0,1])
  assert.equal(f.serve,0)
})
