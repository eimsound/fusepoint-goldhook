import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,snapshot,step} from '../dist/js/sim.js'
import {classicGuide} from '../dist/js/classic/battle.js'

// Run the actual menu dispatch and Escape handlers with synthetic DOM events.
// A between-games snapshot has no child controller or classic action slots.
test('Escape and the pause button both open the intermission dialog, resume it and wrap the just-finished game',async t=>{
  const item=()=>Object.assign(new EventTarget(),{
    hidden:false,dataset:{},style:{setProperty(){}},classList:{add(){},remove(){},toggle(){}},
    setAttribute(){},replaceChildren(){},querySelector(){return this},insertAdjacentHTML(){},hasAttribute(){return false}
  })
  const nodes=new Map(),get=id=>{
    if(id==='kitPage')return null
    if(!nodes.has(id))nodes.set(id,item())
    return nodes.get(id)
  }
  const doc=Object.assign(item(),{getElementById:get,body:get('body'),head:item(),documentElement:item()})
  doc.body.dataset.game='party'
  const win=Object.assign(new EventTarget(),{document:doc,matchMedia:()=>({matches:false}),history:{}})
  const storage={getItem(){return null},setItem(){},removeItem(){}}
  const globals={window:win,document:doc,location:new URL('file:///party.html'),localStorage:storage,sessionStorage:storage,
    addEventListener:win.addEventListener.bind(win),matchMedia:win.matchMedia}
  for(const [k,v] of Object.entries(globals)){
    const old=Object.getOwnPropertyDescriptor(globalThis,k)
    Object.defineProperty(globalThis,k,{value:v,configurable:true})
    t.after(()=>old?Object.defineProperty(globalThis,k,old):delete globalThis[k])
  }
  const {attach}=await import('../dist/js/launch.js')
  const controller={
    pause(on){this.paused=on},
    practice(me,players){
      this.game=createGame(players,{modes:['relay'],pool:['loot','bomb','ball'],order:'vote',seed:7})
      for(let i=0;i<1900&&this.game.phase!=='intermission';i++)step(this.game)
      this.state=snapshot(this.game,me)
      this.person=this.state.players.find(p=>p.id===me)
    },
    submit(command){step(this.game,{you:command});this.state=snapshot(this.game,'you')}
  }
  let finish
  attach({controls:classicGuide,make:services=>{finish=services.results;return controller}})
  const click=act=>{
    doc.closest=()=>({dataset:{act}})
    doc.dispatchEvent(new Event('click'))
  }
  const escape=()=>doc.dispatchEvent(Object.assign(new Event('keydown'),{key:'Escape',code:'Escape'}))
  click('quick')
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(controller.state.phase,'intermission')
  escape()
  assert.ok(controller.paused)
  assert.equal(get('overlay').hidden,false)
  assert.match(get('overlay').innerHTML,/投票/)
  assert.match(get('overlay').innerHTML,/刚才一局双倍/)
  assert.doesNotMatch(get('overlay').innerHTML,/倒计时内可以改选|倒计时结束后进入下一关/)
  escape()
  assert.equal(get('overlay').hidden,true)
  assert.ok(!controller.paused)
  controller.state.ballot.vote=false
  click('pause')
  assert.ok(controller.paused)
  assert.match(get('overlay').innerHTML,/下一关/)
  click('wrap')
  assert.ok(!controller.paused)
  assert.equal(controller.state.phase,'result')
  assert.equal(controller.state.total,1)
  finish(controller.state)
  const result=get('phase').innerHTML
  assert.equal((result.match(/class="scoreRow /g)||[]).length,controller.state.players.length)
  assert.doesNotMatch(result,/最佳名次|拿下 1 局/)
  assert.match(result,/再来一局/)
})
