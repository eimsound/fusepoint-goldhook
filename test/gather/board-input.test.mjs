import test from 'node:test'
import assert from 'node:assert/strict'
import {step} from '../../dist/js/sim.js'
import {receiveInput,consumeInputs} from '../../dist/js/room.js'
import {GatheringBattle} from '../../dist/js/gather/battle.js'
import {aimTile,tile} from '../../dist/js/gather/games/print.js'
import {selected} from '../../dist/js/gather/games/bridge.js'
import {game,snap,atTime,endPart} from './helpers.mjs'

function board(t,g){
  const doc=new EventTarget(),win=new EventTarget(),battle=new EventTarget()
  const nodes={field:new EventTarget(),battle,port:new EventTarget(),overlay:{hidden:true}}
  doc.getElementById=id=>nodes[id]
  for(const [k,value] of Object.entries({document:doc,addEventListener:win.addEventListener.bind(win),innerWidth:960,innerHeight:540})){
    const old=Object.getOwnPropertyDescriptor(globalThis,k)
    Object.defineProperty(globalThis,k,{configurable:true,value,writable:true})
    t.after(()=>old?Object.defineProperty(globalThis,k,old):delete globalThis[k])
  }
  const b=new GatheringBattle({prefs:{look:1}})
  Object.assign(b,{state:snap(g,0),active:true,phase:'play',me:'p0',touchMode:true,
    view:{ground:x=>x>500?tile(7):tile(2)}})
  battle.closest=()=>null
  const point=(type,x,id=1)=>battle.dispatchEvent(Object.assign(new Event(type==='lostpointercapture'?type:'pointer'+type,{cancelable:true}),{
    pointerType:'touch',clientX:x,clientY:210,pointerId:id}))
  const tap=x=>{point('down',x);point('up',x)}
  const sample=()=>{const k=b.input();b.spent();return k}
  const update=()=>{const v=snap(g,0);b.incoming?.(v);b.state=v}
  return {point,tap,sample,update,b}
}
const frame=r=>{step(r.game,r.inputs);consumeInputs(r);r.tick++}

test('a joystick drag that returns to its starting point never picks a board square',t=>{
  const {point,sample}=board(t,game('print'))
  point('down',230);point('move',312);assert.ok(sample().x>.95)
  point('move',230);point('up',230)
  assert.equal(sample().ops,undefined)
})

test('a rejected second finger and an unrelated cancellation leave the real tap alone',t=>{
  const {point,sample}=board(t,game('print'))
  point('down',215);point('down',303,2);point('cancel',303,2)
  point('up',215)
  assert.deepEqual(sample().ops,['cell:2'])
  point('down',720);point('lostpointercapture',720);point('up',720)
  assert.equal(sample().ops,undefined)
})

test('a board change cancels both unsent selections and fingers still touching the previous board',t=>{
  const g=game('print'),{tap,point,sample,update,b}=board(t,g)
  tap(700);point('down',260)
  endPart(g);update();point('up',260)
  assert.equal(sample().ops,undefined)
  assert.equal(b.detail,null)
  tap(240);const command=sample()
  assert.equal(command.deal,g.part)
  assert.deepEqual(command.ops,['cell:2'])
})

test('print confirms the latest valid touch on a coalesced sample, then clears it',()=>{
  const g=game('print'),r={game:g,inputs:{},tick:0}
  for(const packet of [{ops:['cell:2']},{ops:['cell:7','cell:98']},{fire:true},{fire:false}])receiveInput(r,'p0',packet)
  frame(r)
  assert.equal(aimTile(g.players[0]),7)
  assert.equal(g.field.visited[7],true)
  assert.equal(g.field.visited[2],false)
  assert.deepEqual(r.inputs.p0.ops,[])
})

test('a delayed stamp cannot send a rubbing or move a cursor on the new picture',t=>{
  const g=game('print'),r={game:g,inputs:{},tick:0},{tap,sample}=board(t,g)
  tap(640);const delayed={...sample(),fire:true}
  endPart(g)
  const origin=aimTile(g.players[0])
  receiveInput(r,'p0',delayed);frame(r)
  assert.equal(aimTile(g.players[0]),origin);assert.ok(g.field.visited.every(k=>!k))
  step(g,{p0:delayed})
  assert.equal(aimTile(g.players[0]),origin);assert.ok(g.field.visited.every(k=>!k))
})

test('a daylight bridge selection arriving at night cannot cast the new secret ballot',t=>{
  const g=game('bridge'),r={game:g,inputs:{},tick:0},{sample,update}=board(t,g)
  const day={...sample(),fire:true,ops:['cell:5']}
  atTime(g,8.985);step(g);assert.ok(g.field.night)
  receiveInput(r,'p0',day);frame(r)
  assert.equal(g.field.vote[0],-1);assert.equal(selected(g.players[0]),7)
  update()
  const night={...sample(),fire:true,ops:['cell:5']}
  assert.notEqual(night.deal,day.deal)
  receiveInput(r,'p0',night);frame(r);assert.equal(g.field.vote[0],5)
})
