import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,snapshot} from '../../dist/js/sim.js'
import {receiveInput,consumeInputs} from '../../dist/js/room.js'
import {GatheringBattle} from '../../dist/js/gather/battle.js'
import {actionState} from '../../dist/js/gather/controls.js'
import {STALLS,stallAt} from '../../dist/js/gather/games/stalls.js'
import {TOWERS} from '../../dist/js/gather/games/windows.js'
import {game,seats,snap,run,press,moveTo,atTime,endPart} from './helpers.mjs'

const send=(room,...inputs)=>{
  for(const input of inputs)receiveInput(room,'p0',input)
  step(room.game,room.inputs);consumeInputs(room);room.tick++
}
const roomFor=g=>({game:g,inputs:{},tick:0})
function browser(t,g){
  const win=new EventTarget(),doc=new EventTarget(),field=new EventTarget(),battle=new EventTarget()
  const nodes={field,battle,port:new EventTarget(),overlay:{hidden:true}}
  doc.getElementById=id=>nodes[id]
  globalThis.document=doc
  globalThis.addEventListener=win.addEventListener.bind(win)
  t.after(()=>{delete globalThis.document;delete globalThis.addEventListener})
  const b=new GatheringBattle({prefs:{look:1}})
  Object.assign(b,{state:snap(g,0),active:true,phase:'play',me:'p0'})
  const emit=(host,type,data)=>host.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),data))
  const key=code=>{emit(win,'keydown',{code});emit(win,'keyup',{code})}
  let price=null,pad=null
  battle.closest=selector=>selector.includes('data-act')&&price!=null?{dataset:{act:'offerPrice:'+price}}:
    selector.includes('data-pad')&&pad?{dataset:{pad}}:null
  const button=i=>{price=i;emit(battle,'click',{});price=null}
  const touch=action=>{
    b.touchMode=true;pad=action
    const data={pointerId:5,pointerType:'touch',clientX:120,clientY:340}
    emit(battle,'pointerdown',data);emit(battle,'pointerup',data)
    pad=null
  }
  const mouse=button=>{
    const data={button,pointerId:4,pointerType:'mouse',clientX:520,clientY:220}
    emit(battle,'pointerdown',data);emit(battle,'mousedown',data)
    emit(battle,'pointerup',data);emit(win,'mouseup',data)
  }
  const sample=()=>{const input=b.input();b.spent();return input}
  return {b,key,button,touch,mouse,sample}
}

test('auction: keyboard, direct price, mouse compatibility event and touch stay ordered in a single browser frame',t=>{
  const g=game('auction',6,29,1),b=browser(t,g),room=roomFor(g)
  b.button(5);b.key('KeyJ');b.key('KeyJ');b.mouse(0);b.touch('dash');b.touch('fire')
  const input=b.sample()
  assert.deepEqual(input.ops,['bid:1:5','bid:1:j','bid:1:j','bid:1:j','bid:1:k','bid:1:j'])
  send(room,input,b.sample())
  assert.equal(g.field.bids[0],8)
  assert.equal(b.sample().ops,undefined)
  assert.deepEqual(room.inputs.p0.ops,[])
  b.key('KeyK');b.button(12);b.key('KeyK')
  send(room,b.sample())
  assert.equal(g.field.bids[0],11)
  b.key('KeyJ');b.b.reset()
  assert.equal(b.sample().ops,undefined)
})

test('auction: rapid edges survive a relay frame and a long simulation step never consumes them twice',()=>{
  const g=createGame(seats(6,1),{modes:['relay'],pool:['auction'],seed:17})
  while(g.phase!=='play')step(g)
  const room=roomFor(g),amount=()=>snapshot(g,'p0').field.bids[0]
  send(room,{deal:1,fire:true,ops:['bid:1:j']},{deal:1,fire:false},{deal:1,fire:true,ops:['bid:1:j']})
  assert.equal(amount(),2)
  step(g,{p0:{deal:1,fire:true,ops:['bid:1:j','bid:1:j']}},1/15)
  assert.equal(amount(),4)
  send(room,{deal:1,ops:['bid:1:0','bid:1:k','bid:1:j']})
  assert.equal(amount(),1)
})

test('auction: a held key, an old command and a delayed release cannot charge the next lot',()=>{
  const g=game('auction',6,13,1),room=roomFor(g)
  atTime(g,14.97)
  send(room,{fire:true,deal:1,ops:['bid:1:j']})
  assert.equal(g.part,2)
  send(room,{fire:true,deal:1,ops:['bid:1:j']})
  for(let j=0;j<32;j++)send(room,{fire:true,deal:2})
  assert.equal(g.field.bids[0],0)
  send(room,{fire:false,deal:2})
  send(room,{fire:true,deal:1,ops:['bid:1:j']},{deal:2,ops:['bid:2:4']})
  assert.equal(g.field.bids[0],4)
  atTime(g,9.98)
  send(room,{deal:2,ops:['bid:2:7','bid:2:j']})
  assert.equal(g.field.sealed[0],8)
})

test('windows: same-frame touch taps, adjacent legacy packets and undo conserve exactly two sparks',t=>{
  const g=game('windows',4),f=g.field,room=roomFor(g),b=browser(t,g)
  moveTo(g,0,TOWERS[1])
  b.touch('fire');b.touch('fire')
  send(room,b.sample())
  assert.deepEqual(f.sent[0],[1,1])
  assert.equal(f.light[1],2)
  b.key('KeyK');b.key('KeyK');send(room,b.sample())
  assert.deepEqual(f.sent[0],[])
  for(let i=0;i<2;i++)send(room,{fire:true},{fire:false})
  assert.deepEqual(f.sent[0],[1,1])
  moveTo(g,0,TOWERS[0])
  send(room,{ops:['lamp:1:k','lamp:1:j','lamp:1:j']})
  assert.deepEqual(f.sent[0],[1,0])
  assert.deepEqual(f.light,[1,1,0])
  atTime(g,9.98);step(g);assert.equal(f.lock,true)
})

test('stalls: a held registration stays cancelled until released. Gap guidance leaves the circle test intact',()=>{
  const g=game('stalls',10,17,1),room=roomFor(g),f=g.field
  moveTo(g,0,STALLS[0]);send(room,{fire:true})
  assert.equal(f.seat[0],0)
  send(room,{fire:true,dash:true});send(room,{fire:true,x:1})
  assert.equal(f.seat[0],-1)
  const v=snap(g,0);assert.match(actionState(v,v.players[0]).tip,/松开/)
  send(room,{fire:false});moveTo(g,0,{x:-2.7,z:-.25})
  send(room,{fire:true})
  assert.equal(stallAt(g.players[0]),-1);assert.equal(f.seat[0],-1)
  assert.match(actionState(g,g.players[0]).tip,/右.*包子铺/)
  send(room,{fire:true,x:1});assert.equal(f.seat[0],1)
  atTime(g,8.98);send(room,{fire:false});moveTo(g,0,STALLS[2])
  send(room,{dash:true,ops:['stall:1:0:k']})
  assert.equal(f.changed[0],false)
  send(room,{dash:true,ops:['stall:1:1:k']})
  assert.equal(f.changed[0],true)
})

test('stalls: ten seats vary both the formation and the people, not just who walks to each price rank',()=>{
  const seen=new Set()
  for(let seed=1;seed<=24;seed++){
    const g=game('stalls',10,seed*319+13,1)
    run(g,270)
    const f=snap(g,0).field
    assert.equal(f.plan,undefined)
    const pattern=[3,2,1].map(value=>f.counts[1][f.value.indexOf(value)])
    assert.equal(pattern.reduce((a,b)=>a+b,0),5)
    seen.add(pattern.join())
  }
  assert.ok(seen.size>=4)
})

test('gifts: a third party cannot identify a distant wrapper through another person’s public wish',()=>{
  const g=game('gifts',10,23);endPart(g)
  const f=g.field,holder=f.box.indexOf(f.wish[1])
  assert.ok(holder!==0&&holder!==1)
  moveTo(g,0,{x:-7,z:-3});moveTo(g,holder,{x:7,z:3})
  press(g,1,'dash')
  assert.equal(snap(g,1).field.link[1],holder)
  assert.equal(snap(g,holder).field.link[1],holder)
  for(const i of [0,-1]){
    const v=snap(g,i)
    assert.equal(v.field.link[1],-1);assert.equal(v.field.box[holder],-1)
  }
})

test('harvest: two people can bank against eight helpers, a completely idle voter abstains, and two taps cannot fake a long hold',()=>{
  const g=game('harvest',10,51,2)
  run(g,90,{p0:{dash:true},p1:{dash:true}})
  assert.ok(g.field.closed&&!g.field.bust);assert.equal(g.progress,2)
  endPart(g)
  g._.secret.deck=[true,true,true,false,true]
  run(g,90,{p0:{fire:true}})
  assert.equal(g.field.wins,1);assert.equal(g.field.closed,false)
  const room=roomFor(g)
  send(room,{fire:true,ops:['draw:2:0:j']})
  assert.equal(g.field.vote[0],0)
  send(room,{fire:true,dash:true,ops:['draw:2:1:j','draw:2:1:k']})
  assert.equal(g.field.vote[0],-1)
  const s=game('harvest',2),r=roomFor(s)
  for(let i=0;i<25;i++)send(r,{dash:true},{dash:false})
  assert.equal(s.field.requests[0],false)
})

for(const mode of ['gifts','windows'])test(mode+': only an idle teammate may be covered after somebody plays, never the entire table',()=>{
  const g=game(mode,6)
  run(g,252)
  assert.ok(g.players.every(p=>!p.auto))
  step(g,{p0:{x:1}})
  run(g,3)
  assert.ok(!g.players[0].auto)
  assert.ok(g.players.slice(1).some(p=>p.auto))
  step(g,{p1:{x:-1}})
  assert.ok(!g.players[1].auto)
  run(g,100)
  assert.ok(!g.players[0].auto&&!g.players[1].auto)
})
