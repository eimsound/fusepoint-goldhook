import test from 'node:test'
import assert from 'node:assert/strict'

test('live game suppresses browser gestures without intercepting gameplay or menus',async t=>{
  const battle=new EventTarget(),phase={hidden:true},overlay={hidden:true}
  const elements={battle,phase,overlay}
  globalThis.document=Object.assign(new EventTarget(),{documentElement:{},getElementById:id=>elements[id]})
  if(!globalThis.navigator){globalThis.navigator={};t.after(()=>{delete globalThis.navigator})}
  t.after(()=>{delete globalThis.document})
  const {guard}=await import('../dist/js/shell/device.js')
  guard()

  battle.closest=()=>null
  const blocked=(type,data={})=>!battle.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),data))
  const received=[]
  battle.addEventListener('mousedown',e=>received.push(e.button))
  for(const button of [0,2,1,3,4]){
    assert.equal(blocked('pointerdown',{button}),false)
    assert.equal(blocked('mousedown',{button}),button!==0)
    assert.equal(blocked('mouseup',{button}),button!==0)
  }
  assert.deepEqual(received,[0,2,1,3,4])
  for(const type of ['pointermove','mousemove']){
    for(const buttons of [0,1,2,3,4,8,16])assert.equal(blocked(type,{buttons}),buttons>1)
  }
  for(const type of ['wheel','auxclick','contextmenu','dblclick','dragstart','selectstart','gesturestart','gesturechange','gestureend','touchmove'])
    assert.equal(blocked(type),true,type)
  assert.equal(blocked('click'),false)
  assert.equal(blocked('keydown',{key:'Escape'}),false)
  for(const element of [phase,overlay,battle]){
    element.hidden=element===battle
    for(const type of ['wheel','touchmove','contextmenu','mousedown'])assert.equal(blocked(type,{button:2}),false)
    element.hidden=element!==battle
  }
  battle.closest=selector=>selector.includes('input')?{}:null
  assert.equal(blocked('contextmenu'),false)
  assert.equal(blocked('selectstart'),false)
})
