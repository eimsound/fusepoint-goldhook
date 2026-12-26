import assert from 'node:assert/strict'
import test from 'node:test'
import {step} from '../../dist/js/sim.js'
import {receiveInput,consumeInputs} from '../../dist/js/room.js'
import {actionState} from '../../dist/js/gather/controls.js'
import {at,distance} from '../../dist/js/gather/rules.js'
import {petalPosition} from '../../dist/js/gather/games/ink.js'
import {landing} from '../../dist/js/gather/games/volley.js'
import {HOUSE,eligibleBrush} from '../../dist/js/gather/games/curling.js'
import {boardPos} from '../../dist/js/gather/games/bridge.js'
import {headOf,tailOf,flags} from '../../dist/js/gather/games/dragon.js'
import {giftTarget} from '../../dist/js/gather/games/gifts.js'
import {STALLS} from '../../dist/js/gather/games/stalls.js'
import {TOWERS} from '../../dist/js/gather/games/windows.js'
import {game,snap,run,moveTo,press,atTime} from './helpers.mjs'

const hud=(s,i)=>{
  const v=snap(s,i)
  return actionState(v,v.players[i])
}

test('ink judges a contested petal by brush distance and cannot wash paint that was invisible at input',()=>{
  for(const reverse of [false,true]){
    const s=game('ink',4),first=s.players[0],second=s.players.find(p=>p.team!==first.team)
    const [a,b]=reverse?[second,first]:[first,second],q=petalPosition(4,0)
    moveTo(s,a.i,at(q.x+.65,q.z));moveTo(s,b.i,q)
    step(s,{[a.id]:{fire:true},[b.id]:{fire:true}})
    assert.equal(s.field.bricks[4].petals[0],b.i)
    step(s)
    for(const p of [a,b])moveTo(s,p.i,petalPosition(4,1))
    assert.ok(hud(s,b.i).muteK)
    step(s,{[a.id]:{fire:true},[b.id]:{dash:true}})
    assert.equal(s.field.cool[b.i],0)
    assert.equal(s.field.spray.length,0)
    assert.equal(hud(s,b.i).ready,2)
    step(s);press(s,b.i,'dash')
    assert.equal(s.field.spray.length,1)
  }
})

test('ink helpers leave a capped brick and can still finish a human teammate’s flower',()=>{
  const s=game('ink',4,9),p=s.players[0],mate=s.players.find(q=>q!==p&&q.team===p.team)
  p.bot=true
  run(s,240)
  const touched=s.field.bricks.filter(b=>b.petals.includes(p.i))
  assert.ok(touched.length>=2)
  assert.ok(touched.every(b=>b.petals.filter(i=>i===p.i).length<=2))
  const n=s.field.bricks.findIndex(b=>b.petals.every(i=>i<0))
  for(const j of [0,1]){
    moveTo(s,mate.i,petalPosition(n,j));press(s,mate.i)
  }
  for(let i=0;i<180&&s.field.bricks[n].owner<0;i++)step(s)
  assert.equal(s.field.bricks[n].owner,p.team)
})

test('volley remembers an approach after stopping, while a parked hold cannot handle the next serve',()=>{
  for(const moving of [false,true]){
    const s=game('volley',4),f=s.field,p=s.players.find(q=>q.team!==f.ball.side)
    const held={[p.id]:{fire:true}}
    f.ball.duration=.02
    run(s,35,held)
    assert.equal(f.ball.side,p.team)
    moveTo(s,p.i,landing(f.ball))
    if(moving)step(s,{[p.id]:{fire:true,x:.5}})
    run(s,65,held)
    assert.equal(f.last,moving?p.i:-1)
    assert.equal(f.touches,moving?1:0)
    assert.equal(f.buffer[p.i],null)
    assert.equal(s.scores[1-p.team],moving?0:1)
  }
})

test('volley backs up an idle receiver while keeping a live reception for the human',()=>{
  for(const active of [false,true]){
    const s=game('volley',4,1,1),f=s.field,p=s.players[0]
    const mate=s.players.find(q=>q.team===p.team&&q.bot)
    Object.assign(f.ball,{side:p.team,from:at(4,0),to:at(-4,0),duration:2.65,slide:0})
    moveTo(s,p.i,landing(f.ball));moveTo(s,mate.i,at(-4,1))
    run(s,80,active?{p0:{fire:true}}:{})
    assert.equal(f.last,active?p.i:mate.i)
    assert.deepEqual(s.scores,[0,0])
  }
})

test('curling cancels a helper charge when the marker is withdrawn and accepts a replacement',()=>{
  const s=game('curling',4,4,1),f=s.field
  run(s,361)
  assert.ok(s.players[f.thrower].bot)
  moveTo(s,0,HOUSE);press(s,0);run(s,12)
  assert.ok(f.charging&&f.power>0)
  press(s,0,'dash');run(s,5)
  assert.equal(f.mode,'aim')
  assert.equal(f.power,0)
  assert.equal(f.markers[0],null)
  moveTo(s,0,at(1,HOUSE.z));press(s,0);run(s,38)
  assert.equal(f.mode,'slide')
  assert.ok(f.stones.at(-1).vx>0)
})

test('curling disables sweeping on a stopped stone during the last animation frames',()=>{
  const s=game('curling',4),f=s.field,p=s.players[f.thrower]
  const q=s.players.find(a=>a.team===p.team&&a!==p)
  press(s,p.i);run(s,85)
  const stone=f.stones[0]
  moveTo(s,q.i,at(stone.x,stone.z-.75))
  assert.equal(f.mode,'slide')
  assert.equal(eligibleBrush(f,q),false)
  assert.equal(hud(s,q.i).ready,0)
  step(s,{[q.id]:{fire:true}})
  assert.equal(f.sweeper,-1)
})

test('bridge treats simultaneous opening taps as one lane choice and preserves both players’ planks',()=>{
  const s=game('bridge',6),f=s.field,[a,b]=s.players.filter(p=>p.team===0)
  step(s,{[a.id]:{ops:['cell:0'],fire:true},[b.id]:{ops:['cell:2'],fire:true}})
  assert.equal(f.board[0].filter(Boolean).length,2)
  assert.equal(f.placed[a.i],-1)
  assert.equal(f.placed[b.i],-1)
  assert.equal(hud(s,b.i).ready,1)
  step(s);press(s,b.i)
  assert.equal(f.placed[b.i],2)
})

test('bridge timeout uses the human lane even when an earlier seat is a helper',()=>{
  const s=game('bridge',4),[a,b]=s.players.filter(p=>p.team===0)
  a.bot=true
  moveTo(s,b.i,boardPos(10))
  run(s,92)
  assert.deepEqual(s.field.board[0].slice(10,12),[1,1])
})

test('bridge cannot spend a teammate’s plank on a disconnected tile during a simultaneous build',()=>{
  const s=game('bridge',6),f=s.field,[a,b]=s.players.filter(p=>p.team===0)
  press(s,a.i,'fire',{ops:['cell:0']})
  moveTo(s,a.i,boardPos(2));moveTo(s,b.i,boardPos(3))
  assert.ok(hud(s,b.i).muteJ)
  step(s,{[a.id]:{fire:true},[b.id]:{fire:true}})
  assert.equal(f.placed[a.i],2)
  assert.equal(f.placed[b.i],-1)
  assert.equal(hud(s,b.i).ready,1)
  step(s);press(s,b.i)
  assert.equal(f.placed[b.i],3)
})

test('dragon helper tucks its flag as the enemy closes in',()=>{
  const s=game('dragon',4),tail=tailOf(s,0),enemy=headOf(s,1)
  tail.bot=true
  moveTo(s,enemy.i,at(tail.x-2,tail.z),0)
  const before=distance(tail,flags(s,0)[0])
  run(s,12)
  assert.equal(hud(s,tail.i).j,'缩旗')
  assert.ok(distance(tail,flags(s,0)[0])<before)
})

test('auction keeps an exact bid intact until a new adjustment after a held key',()=>{
  for(const key of ['fire','dash']){
    const s=game('auction',4,17,1),f=s.field,held={p0:{[key]:true}}
    run(s,10,held)
    step(s,{p0:{[key]:true,ops:['bid:1:8']}})
    run(s,20,held)
    assert.equal(f.bids[0],8)
    step(s);press(s,0,key)
    assert.equal(f.bids[0],key==='fire'?9:7)
  }
})

test('harvest ignores an old hold or stick drift in a new poll, while a fresh split vote banks',()=>{
  for(const input of [{fire:true},{x:1},{dash:true}]){
    const s=game('harvest',2),f=s.field
    s._.secret.deck=[true,false,true,true,true]
    run(s,90,{p0:{fire:true},p1:{fire:true}})
    step(s,{p1:input})
    run(s,89,{p1:input,p0:{fire:true}})
    assert.equal(f.wins,input.dash?1:2)
    assert.equal(f.closed,!!input.dash)
  }
})

test('gifts never redirect a competing proposal to a different neighbour in the same tick',()=>{
  const s=game('gifts',4),f=s.field
  for(const [i,x] of [0,1.2,2.4,3.72].entries())moveTo(s,i,at(x,0))
  for(const i of [0,2])assert.equal(giftTarget(s,s.players[i]).i,1)
  step(s,{p0:{fire:true},p2:{fire:true}})
  assert.ok([0,2].includes(f.offer[1]))
  assert.equal(f.offer[3],-1)
  assert.equal(f.offer.filter(i=>i>=0).length,2)
})

test('gifts distinguishes proposing then withdrawing from raising a wish then proposing',()=>{
  const s=game('gifts',4),f=s.field,j=f.box.indexOf(f.wish[0])
  moveTo(s,0,at(0,0));moveTo(s,j,at(1.2,0))
  step(s,{p0:{ops:['gift:1:j','gift:1:k']}})
  assert.equal(f.offer[0],-1)
  assert.equal(f.ask[0],0)
  assert.equal(f.reply[0].text,'已撤回')
  step(s,{p0:{ops:['gift:1:k','gift:1:j']}})
  assert.equal(f.offer[0],j)
  assert.equal(f.from[0],true)
  assert.equal(f.reply[0],null)
})

test('gifts helper raises its wish when a closer guest obstructs the intended trade',()=>{
  const s=game('gifts',4,2),f=s.field,i=3,j=f.box.indexOf(f.wish[i])
  const other=s.players.find(p=>p.i!==i&&p.i!==j)
  s.players[i].bot=true
  moveTo(s,i,at(0,0));moveTo(s,j,at(1.5,0));moveTo(s,other.i,at(-1.2,0))
  assert.equal(giftTarget(s,s.players[i]),other)
  run(s,100)
  assert.ok(f.ask[i]>s.time)
  assert.equal(f.offer[i],j)
  assert.equal(f.offer[other.i],-1)
})

test('stalls reads ordered taps from the room, including a short registration without a held key',()=>{
  const s=game('stalls',4),room={game:s,inputs:{},tick:0}
  moveTo(s,0,STALLS[0])
  const send=(...keys)=>{
    receiveInput(room,'p0',{deal:1,ops:keys.map(k=>'stall:1:0:'+k)})
    step(s,room.inputs);consumeInputs(room)
    return s.field.seat[0]
  }
  assert.equal(send('j'),0)
  assert.equal(send('k','j'),0)
  assert.equal(send('j','k'),-1)
  assert.equal(hud(s,0).ready,1)
})

test('windows reserves the last post-lock space for a simultaneous human delivery before a helper',()=>{
  const s=game('windows',2,9,0),f=s.field
  s.players[1].bot=false
  f.quota=[1,2,1];s._.secret.quota=f.quota.slice()
  atTime(s,10.1)
  moveTo(s,0,at(TOWERS[0].x-.86,TOWERS[0].z-1.125))
  moveTo(s,1,TOWERS[0])
  run(s,7)
  assert.equal(hud(s,1).ready,1)
  step(s,{p1:{fire:true}})
  assert.ok(s._.input[0].j)
  assert.deepEqual(f.sent,[[],[0]])
  assert.deepEqual(f.light,[1,0,0])
  run(s,90)
  assert.equal(f.sent[0].length,2)
  assert.equal(f.light[0],1)
})

test('bridge resolves the last daylight press on its selected plank before resetting everyone for night',()=>{
  const s=game('bridge',4),f=s.field
  const [captain,guard]=s.players.filter(p=>p.team===0)
  run(s,90)
  assert.ok(f.begun.every(Boolean),'the opening prompt has expired at exactly three seconds')
  press(s,captain.i,'fire',{ops:['cell:7']})
  assert.equal(f.placed[captain.i],7)
  run(s,177)
  moveTo(s,guard.i,boardPos(8))
  assert.equal(f.night,false)
  assert.equal(hud(s,guard.i).ready,1)
  step(s,{[guard.id]:{fire:true}})
  assert.equal(f.placed[guard.i],8)
  assert.equal(f.night,true)
  assert.ok(f.vote.every(v=>v===-1))
  step(s,{[guard.id]:{fire:true}})
  assert.equal(f.vote[guard.i],-1,'holding the old input must not vote on the new tile')
  step(s)
  press(s,guard.i,'fire',{ops:['cell:8']})
  assert.equal(f.vote[guard.i],8)
})
