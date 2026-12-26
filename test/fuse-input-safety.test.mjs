import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step} from '../dist/js/sim.js'
import {receiveInput,consumeInputs,expireInputs,trimFloats} from '../dist/js/room.js'
import {announce} from '../dist/js/fuse-calls.js'
import {redundantInput} from '../dist/js/input-wire.js'
import {closestLane,siteRoute} from '../dist/js/fuse.js'
import {mapPool,mapFor} from '../dist/js/fuse-map.js'
import {district} from '../dist/js/fuse-terrain.js'

for(const rules of ['classic','hex'])for(const end of ['release','timeout','disconnect','safe']){
  test(rules+' short series keeps a held grenade safe on '+end,()=>{
    const s=createGame([{id:'a',skin:0},{id:'b',skin:1}],{modes:['fuse'],rules,map:'deck',rounds:4,seed:4})
    const room={game:s,inputs:{},tick:0}
    const p=s.players[0]
    const frame=k=>{
      if(k)receiveInput(room,'a',{deal:s.deal,ax:1,...k})
      room.tick++;expireInputs(room);step(s,room.inputs);consumeInputs(room)
    }
    for(let i=0;i<500&&s.phase==='augment';i++)frame({choice:0})
    assert.equal(p.money,800)
    frame({ops:['buy:he','ready']})
    assert.equal(p.money,500)
    for(let i=0;i<500&&s.phase==='intro';i++)frame({})
    assert.deepEqual([s.left,s.raid.blast],[115,40])
    frame({ops:['slot:4']})
    for(let i=0;i<45;i++)frame({fire:true})
    assert.equal(p.pin,1)
    assert.equal(s.raid.grenades.length,0)
    if(end==='disconnect'){p.bot=true;delete room.inputs.a}
    if(end==='safe')frame({ops:['safe']})
    if(end==='release')frame({})
    for(let i=0;i<26;i++)frame()
    assert.equal(s.raid.grenades.length,+(end==='release'))
    assert.equal(p.bag.he,+(end!=='release'))
    assert.equal(p.pin,0)
  })
}
test('precision survives snapshot compression and a congested link preserves releases and orders',()=>{
  for(const key of ['pitch','ax','ay','angle','recoilX','recoilY','cone']){
    assert.ok(Math.abs(trimFloats(key,.0006375)-.0006375)<.000005)
  }
  const link={},discard=input=>redundantInput(link,{type:'input',input},24000)
  assert.equal(discard({fire:true}),false)
  assert.equal(discard({fire:true}),true)
  assert.equal(discard({fire:false}),false)
  assert.equal(discard({ops:['safe']}),false)
})
test('routes use the two public sites, without following a hidden dropped core',()=>{
  for(const map of mapPool()){
    const sites=mapFor(map).sites
    const s={hex:true,map,raid:{sites,attacker:0,planted:-1,winner:-1,bomb:{x:200,y:220}}}
    for(const pt of district(map)?.spawns[1]||[{x:1114,y:360}]){
      const p={...pt,team:1,giant:1}
      const lane=closestLane(s,p)
      for(const i of [lane,1-lane]){
        const line=siteRoute(s,p,i)
        assert.equal(line.name,sites[i].name)
        assert.ok(line.points.length&&line.points.every(v=>Number.isFinite(v.x+v.y)),map)
      }
    }
  }
})
test('the first call survives a late audio decode and is played once',async t=>{
  globalThis.PORT_CALLS='AA=='
  t.after(()=>delete globalThis.PORT_CALLS)
  let ready,heard=0
  const ctx={state:'running',currentTime:0,decodeAudioData:()=>new Promise(resolve=>{ready=resolve}),
    createBufferSource:()=>({connect(){},start(){heard++}}),createGain:()=>({connect(){},gain:{linearRampToValueAtTime(){}}})}
  const b={sound:{sfx:true,fx:{},ctx}},p={id:'a'},s={hex:true,t:1,stage:1,players:[p],raid:{feed:[{k:'a',v:'b',at:1}]}}
  announce(b,s,p);ready({})
  await new Promise(resolve=>setImmediate(resolve))
  for(let i=0;i<6;i++){s.t+=1/30;announce(b,s,p)}
  assert.equal(heard,1)
})
