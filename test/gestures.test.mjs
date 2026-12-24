import test from 'node:test'
import assert from 'node:assert/strict'

test('live game suppresses browser gestures at earliest pointer events without intercepting gameplay or menus',async t=>{
  const battle=new EventTarget(),phase={hidden:true},overlay={hidden:true}
  const elements={battle,phase,overlay}
  const doc=Object.assign(new EventTarget(),{documentElement:{},getElementById:id=>elements[id]})
  globalThis.document=doc
  if(!globalThis.navigator){globalThis.navigator={};t.after(()=>{delete globalThis.navigator})}
  t.after(()=>{delete globalThis.document})
  const {guard}=await import('../dist/js/shell/device.js')
  guard()

  battle.closest=()=>null
  const blocked=(type,data={},target=battle)=>!target.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),data))
  const received=[]
  battle.addEventListener('pointerdown',e=>received.push(e.button))
  for(const button of [0,2,1,3,4]){
    assert.equal(blocked('pointerdown',{button}),button!==0,'pointerdown button '+button)
    assert.equal(blocked('pointerup',{button}),button!==0,'pointerup button '+button)
    assert.equal(blocked('mousedown',{button}),button!==0,'mousedown button '+button)
    assert.equal(blocked('mouseup',{button}),button!==0,'mouseup button '+button)
  }
  assert.deepEqual(received,[0,2,1,3,4])
  for(const type of ['pointermove','mousemove']){
    for(const buttons of [0,1,2,3,4,8,16])assert.equal(blocked(type,{buttons}),buttons>1)
  }
  for(const type of ['wheel','auxclick','contextmenu','dblclick','dragstart','selectstart','gesturestart','gesturechange','gestureend','touchmove'])
    assert.equal(blocked(type),true,type)
  assert.equal(blocked('click'),false)
  assert.equal(blocked('keydown',{key:'Escape'}),false)

  // Non-primary drag that began inside #battle stays suppressed across boundary on document.
  assert.equal(blocked('pointerdown',{button:2,buttons:2}),true)
  assert.equal(blocked('pointermove',{buttons:2},doc),true)
  assert.equal(blocked('mousemove',{buttons:2},doc),true)
  assert.equal(blocked('pointerup',{button:2,buttons:0},doc),true)
  assert.equal(blocked('contextmenu',{},doc),true)
  assert.equal(blocked('auxclick',{button:2},doc),true)

  // Without an active #battle drag, document does not globally hijack events.
  doc.dispatchEvent(new Event('pointercancel'))
  assert.equal(blocked('pointermove',{buttons:2},doc),false)
  assert.equal(blocked('pointerup',{button:2},doc),false)
  assert.equal(blocked('contextmenu',{},doc),false)

  // Non-game states (menu/home, phase screen, pause/settings overlay) are never intercepted.
  for(const element of [phase,overlay,battle]){
    element.hidden=element===battle
    for(const type of ['wheel','touchmove','contextmenu','pointerdown','pointerup','mousedown'])
      assert.equal(blocked(type,{button:2}),false)
    assert.equal(blocked('contextmenu',{},doc),false)
    element.hidden=element!==battle
  }
  battle.closest=selector=>selector.includes('input')?{}:null
  assert.equal(blocked('pointerdown',{button:2}),false)
  assert.equal(blocked('contextmenu'),false)
  assert.equal(blocked('selectstart'),false)
})
