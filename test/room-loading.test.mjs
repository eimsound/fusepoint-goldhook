import test from 'node:test'
import assert from 'node:assert/strict'
import {Net} from '../dist/js/net.js'

// The shell and the renderer are separate modules in a hosted game.
// Simulate the single terminal room frame arriving before the renderer.
async function delayed(t,slug){
  const item=()=>Object.assign(new EventTarget(),{
    hidden:false,dataset:{},style:{setProperty(){}},classList:{add(){},remove(){},toggle(){}},
    firstElementChild:{style:{}},setAttribute(){},replaceChildren(){},querySelector(){return this},
    insertAdjacentHTML(){},hasAttribute(){return false}
  })
  const nodes=new Map(),get=id=>{
    if(!nodes.has(id))nodes.set(id,item())
    return nodes.get(id)
  }
  const doc=Object.assign(item(),{getElementById:get,body:get('body'),head:item(),documentElement:item()})
  doc.body.dataset.game='party'
  const win=Object.assign(new EventTarget(),{document:doc,matchMedia:()=>({matches:false}),history:{}})
  const storage={getItem:k=>k==='club:seat'?JSON.stringify({code:'123456',via:'server',at:Date.now(),id:'p1'}):null,setItem(){},removeItem(){}}
  const globals={window:win,document:doc,location:new URL('http://localhost/party.html'),localStorage:storage,sessionStorage:storage,
    fetch:async()=>({headers:{get:()=>'application/json'}}),addEventListener:win.addEventListener.bind(win),matchMedia:win.matchMedia}
  for(const [key,value] of Object.entries(globals)){
    const old=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,value})
    t.after(()=>old?Object.defineProperty(globalThis,key,old):delete globalThis[key])
  }
  const timer=globalThis.setTimeout
  t.mock.method(globalThis,'setTimeout',(...args)=>timer(...args).unref())
  let connection,wire,svc
  t.mock.method(Net.prototype,'connect',function(){connection=this})
  t.mock.method(Net.prototype,'send',m=>{wire=m})
  const calls=[],controller={online(){},stop(){},accept:s=>calls.push(s)}
  const {attach}=await import('../dist/js/launch.js?late-'+slug)
  const room=(matchId,playing=true)=>connection.emit({type:'room',me:'p1',room:{
    matchId,code:'123456',host:'p0',players:[{name:'客',id:'p1',skin:2}],
    settings:{modes:['relay'],pool:['loot']},playing
  }})
  const state=v=>connection.emit({type:'state',state:v})
  const mount=()=>attach({make:s=>{svc=s;return controller}})
  const input=k=>{svc.send(k);return wire.input}
  room('first')
  return {state,room,mount,calls,doc,input}
}

test('a single result sent before the client is ready is displayed exactly once',async t=>{
  const h=await delayed(t,'result')
  const frame={phase:'result'}
  h.state(frame)
  assert.deepEqual(h.calls,[])
  h.mount()
  assert.deepEqual(h.calls,[frame])
  assert.equal(h.doc.body.dataset.screen,'battle')
  assert.equal(h.input({choice:0}).matchId,'first')
})

test('latest state wins across a rematch, and inputs keep the ID visible at the time',async t=>{
  const h=await delayed(t,'latest')
  h.state({phase:'result'})
  h.room('second')
  h.state({phase:'intro',t:0})
  h.state({phase:'play',t:.9})
  h.mount()
  assert.deepEqual(h.calls,[{phase:'play',t:.9}])
  h.room('third')
  assert.equal(h.input({fire:true}).matchId,'second')
  h.state({phase:'intro',t:0})
  assert.equal(h.input({fire:true}).matchId,'third')
})

test('going back to the waiting room drops any buffered result',async t=>{
  const h=await delayed(t,'lobby')
  h.state({phase:'result'})
  h.room(null,false)
  h.mount()
  assert.equal(h.doc.body.dataset.screen,'room')
  assert.equal(h.calls.length,0)
})

test('a slow feast client keeps the layout only for the matching level and relay turn',async t=>{
  const h=await delayed(t,'level')
  const frame={mode:'feast',phase:'play',relay:{turn:3},actId:'market',levelId:1}
  h.state({...frame,level:{name:'market'}})
  h.state({...frame,t:1.7})
  h.mount()
  assert.equal(h.calls.length,1)
  assert.equal(h.calls[0].level.name,'market')
  assert.equal(h.calls[0].t,1.7)
})
