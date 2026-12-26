import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../dist/js/duel.js'
import {captureMouse} from '../dist/js/play/mouse.js'
import {focal} from '../dist/js/fuse-gl.js'
import {Harbour} from '../dist/js/fuse3d/engine.js'

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+' ≠ '+expected)
function controls(t,fps=true){
  const win=new EventTarget(),doc=new EventTarget(),field=new EventTarget()
  const nodes={battle:field,field,overlay:{hidden:true}}
  doc.getElementById=id=>nodes[id]
  field.closest=()=>null
  const emit=(el,name,data={})=>el.dispatchEvent(Object.assign(new Event(name,{cancelable:true}),data))
  globalThis.document=doc
  globalThis.addEventListener=win.addEventListener.bind(win)
  t.after(()=>{delete globalThis.document;delete globalThis.addEventListener})
  const b=new Battle({prefs:{look:1.5}})
  Object.assign(b,{angle:0,pitch:0,fps,active:true,phase:'play',state:{deal:1}})
  const mouse=(type,data)=>emit(type==='mouseup'?win:field,type,{pointerType:'mouse',pointerId:1,...data})
  return {b,doc,win,field,emit,mouse}
}

test('locked aiming uses the full delta once and applies the current sensitivity',t=>{
  const {b,doc,field,emit,mouse}=controls(t)
  doc.pointerLockElement=field;emit(doc,'pointerlockchange')
  const move={movementX:330,movementY:-115}
  mouse('pointermove',move);mouse('mousemove',move)
  near(b.angle,.003*330*1.5);near(b.pitch,.003*115*1.5)
  mouse('mousedown',{button:0});mouse('mousedown',{button:2})
  assert.ok(b.input().fire&&b.input().ads)
  b.prefs.look=.5
  mouse('mousemove',{movementX:10,movementY:10000})
  near(b.angle,.003*330*1.5+.00165*10*.5);near(b.pitch,-1.15)
  b.tap=false;mouse('mouseup',{button:0});assert.ok(!b.input().fire&&b.input().ads)
  doc.pointerLockElement=null;emit(doc,'pointerlockchange')
  assert.equal(b.input().ads,false)
  const angle=b.angle
  mouse('pointermove',move);near(b.angle,angle)
  mouse('pointermove',{...move,buttons:2});near(b.angle,angle+.003*330*.5)
  b.paused=true;mouse('pointermove',{...move,buttons:2});near(b.angle,angle+.003*330*.5)
})

test('a missed release outside the canvas only clears the released button',t=>{
  const {b,mouse}=controls(t)
  b.prefs.invert=true
  mouse('mousedown',{button:0});mouse('mousedown',{button:2});b.spent()
  mouse('pointermove',{buttons:1,movementY:60})
  assert.equal(b.input().ads,false);assert.equal(b.input().fire,true)
  near(b.pitch,.003*1.5*60)
  mouse('mousedown',{button:2});mouse('pointermove',{buttons:2,movementX:450})
  assert.equal(b.input().fire,false);assert.equal(b.input().ads,true)
  near(b.angle,.00165*1.5*450)
})

test('middle and side buttons never fire, recall, aim or capture the pointer',t=>{
  const {b,field,mouse,win,emit}=controls(t)
  let requests=0
  field.requestPointerLock=()=>requests++
  for(const fps of [true,false]){
    b.fps=fps
    for(const button of [1,3,4]){
      mouse('pointerdown',{button});mouse('mousedown',{button})
      mouse('pointermove',{buttons:button===1?4:1<<button,movementX:40})
      const k=b.input()
      assert.ok(!k.fire&&!k.dash&&!k.ads);near(b.angle,0)
    }
  }
  assert.equal(requests,0)
  mouse('mousedown',{button:2});assert.ok(b.input().dash&&!b.input().fire)
  b.boost=false;mouse('mouseup',{button:2});assert.equal(b.input().dash,false)
  mouse('mousedown',{button:0});b.tap=false
  emit(win,'pointercancel',{pointerType:'mouse'});assert.equal(b.input().fire,false)
})

test('diagonals stay at 45 degrees after turning and touch aim still works',t=>{
  const {b,field,win,emit}=controls(t)
  b.keys.add('KeyW');b.keys.add('KeyD');b.angle=.27
  const k=b.input()
  near(Math.hypot(k.x,k.y),1);near(Math.atan2(k.y,k.x),b.angle+Math.PI/4)
  field.closest=s=>s==='[data-pad]'?{dataset:{pad:'fire'}}:null
  const point={pointerId:7,pointerType:'touch',clientX:0,clientY:0}
  emit(field,'pointerdown',point)
  assert.equal(b.input().ax,0);assert.ok(b.input().fire)
  emit(field,'pointermove',{...point,clientX:10})
  near(b.angle,.27+10*.0067*1.5);near(b.input().ax,Math.cos(b.angle))
  b.tap=false;emit(win,'pointercancel',point);assert.equal(b.input().fire,false)
})

test('dashing never changes magnification, sights still zoom',()=>{
  for(const [w,h] of [[1600,900],[412,915]]){
    for(const zoom of [0,.4,1])near(focal(zoom,w,h,true),focal(zoom,w,h,false))
    assert.ok(focal(1,w,h)>focal(0,w,h))
  }
})

test('automatic harbour quality lowers reflections first and restores resolution after recovery',()=>{
  const ground={u:{uMirrorOn:{value:1}}},sizes=[]
  const h=Object.assign(Object.create(Harbour.prototype),{
    rate:1/60,slow:0,fast:0,load:0,scale:1,mirror:{},ground,size(){sizes.push(this.scale)}
  })
  const run=(n,dt)=>{for(let i=0;i<n;i++)h.watch(dt)}
  run(1,.18);run(60,1/60);assert.equal(h.load,0)
  run(40,1/30);assert.equal(ground.u.uMirrorOn.value,0);assert.equal(sizes.length,0)
  run(40,1/30);assert.ok(h.scale<1)
  run(1200,1/60);assert.equal(h.scale,1);assert.equal(ground.u.uMirrorOn.value,1)
  h.fixed=true;run(200,1/20);assert.equal(h.load,0)
})

test('Ctrl+W crouch-forward preserves movement and crouch on both Ctrl sides and prevents default on repeats without C remap or trapping Escape',t=>{
  for(const rules of [{hex:true,classic:true},{hex:true,classic:false},{hex:false,classic:false}]){
    const {b,win,emit}=controls(t,true)
    b.state={deal:1,...rules,players:[{id:'p1',guns:{1:{id:'ak47'},2:{id:'glock'},3:{id:'knife'}},slot:1}],raid:{winner:-1}}
    b.me='p1';b.angle=0
    const sendKey=(type,code,extra={})=>{
      const ev=Object.assign(new Event(type,{cancelable:true}),{code,...extra})
      win.dispatchEvent(ev)
      return ev.defaultPrevented
    }
    for(const ctrl of ['ControlLeft','ControlRight']){
      assert.equal(sendKey('keydown',ctrl,{ctrlKey:true}),true)
      assert.equal(sendKey('keydown','KeyW',{ctrlKey:true}),true)
      let k=b.input()
      assert.equal(k.crouch,true,ctrl+' should crouch')
      near(k.x,1);near(k.y,0)
      // Repeated Ctrl+W and Ctrl keydowns must still preventDefault without swallowing crouch or forward movement.
      assert.equal(sendKey('keydown','KeyW',{ctrlKey:true,repeat:true}),true)
      assert.equal(sendKey('keydown',ctrl,{ctrlKey:true,repeat:true}),true)
      k=b.input()
      assert.equal(k.crouch,true,ctrl+' repeat must keep crouch')
      near(k.x,1);near(k.y,0)
      sendKey('keyup','KeyW',{ctrlKey:true})
      assert.equal(b.input().crouch,true)
      near(b.input().x,0);near(b.input().y,0)
      sendKey('keyup',ctrl)
      assert.equal(b.input().crouch,false)
    }
    // Normal WASD movement and chord-susceptible FPS keys still work and preventDefault on initial + repeat.
    assert.equal(sendKey('keydown','KeyR',{ctrlKey:true}),true)
    assert.equal(b.input().deploy,1)
    b.spent()
    assert.equal(sendKey('keydown','KeyR',{ctrlKey:true,repeat:true}),true)
    assert.equal(b.input().deploy,0)
    sendKey('keyup','KeyR')
    if(rules.hex){
      assert.equal(sendKey('keydown','Digit2',{ctrlKey:true}),true)
      assert.deepEqual(b.input().ops,['slot:2'])
      b.spent()
      assert.equal(sendKey('keydown','Digit2',{ctrlKey:true,repeat:true}),true)
      assert.deepEqual(b.input().ops,[])
      assert.equal(sendKey('keydown','KeyQ',{ctrlKey:true}),true)
      assert.equal(sendKey('keydown','KeyQ',{ctrlKey:true,repeat:true}),true)
      b.spent()
    }
    // No C remap and never swallow Escape during play.
    assert.equal(sendKey('keydown','KeyC'),false)
    assert.equal(b.input().crouch,false)
    assert.equal(sendKey('keydown','Escape'),false)
  }
})

test('FPS canvas pointer capture notifies play gesture hook without interfering with mine mode',t=>{
  let gestures=0,syncs=0,captures=0
  const {b,field,mouse}=controls(t,true)
  b.onPlayGesture=()=>{gestures++}
  b.onGuardSync=()=>{syncs++}
  field.requestPointerLock=()=>{captures++}
  mouse('pointerdown',{button:0})
  assert.equal(captures,1)
  assert.equal(gestures,1)
  b.fps=false
  mouse('pointerdown',{button:0})
  assert.equal(captures,1)
  assert.equal(gestures,1)
  b.pause(true)
  assert.equal(syncs,1)
})

test('R1(7): clicking or tapping #fpsGuard text/padding never fires weapon, aims, captures mouse or starts touch holds',t=>{
  let gestures=0,captures=0
  const {b,field,emit,mouse}=controls(t,true)
  b.onPlayGesture=()=>{gestures++}
  field.requestPointerLock=()=>{captures++}

  // Simulate event target inside #fpsGuard (e.g. text span or banner padding, NOT a [data-act] button).
  field.closest=sel=>sel.includes('#fpsGuard')?{id:'fpsGuard'}:null
  mouse('pointerdown',{button:0})
  mouse('mousedown',{button:0})
  mouse('pointerdown',{button:2})
  mouse('mousedown',{button:2})
  let k=b.input()
  assert.equal(captures,0,'clicking #fpsGuard must not capture pointer')
  assert.equal(gestures,0,'clicking #fpsGuard must not trigger play gesture')
  assert.equal(k.fire,false,'clicking #fpsGuard must not fire weapon')
  assert.equal(k.ads,false,'right-clicking #fpsGuard must not ADS')

  // Touch tap on #fpsGuard must not start move/look/fire hold or preventDefault.
  const touchEv=Object.assign(new Event('pointerdown',{cancelable:true}),{pointerType:'touch',pointerId:9,clientX:10,clientY:10})
  field.dispatchEvent(touchEv)
  assert.equal(touchEv.defaultPrevented,false,'touching #fpsGuard must not be captured as gameplay')
  assert.equal(b.holds.size,0)
  assert.equal(b.input().fire,false)

  // Clicking outside #fpsGuard on the canvas still works normally.
  field.closest=()=>null
  mouse('pointerdown',{button:0})
  mouse('mousedown',{button:0})
  assert.equal(captures,1)
  assert.equal(gestures,1)
  assert.equal(b.input().fire,true)
})

test('pointer-only right-drag captures across boundaries, prioritizes pointer lock and preserves ADS on lock entry',t=>{
  const {b,doc,win,field,emit}=controls(t)
  const captured=new Set(),releases=[]
  let lockRequests=0
  field.setPointerCapture=id=>captured.add(id)
  field.hasPointerCapture=id=>captured.has(id)
  field.releasePointerCapture=id=>{captured.delete(id);releases.push(id)}
  field.requestPointerLock=()=>{lockRequests++;return Promise.resolve()}

  // Cancelled pointerdown suppresses mousedown/mousemove/mouseup: right press still ADS + captures + requests lock.
  emit(field,'pointerdown',{pointerType:'mouse',pointerId:1,button:2,buttons:2})
  assert.equal(b.input().ads,true)
  assert.equal(captured.has(1),true)
  assert.equal(lockRequests,1)

  // Dragging across canvas boundary (event target is no longer field) still aims smoothly while captured.
  const otherTarget=new EventTarget()
  const moveEvt=Object.assign(new Event('pointermove',{cancelable:true}),{pointerType:'mouse',pointerId:1,buttons:2,movementX:100,movementY:-40})
  Object.defineProperty(moveEvt,'target',{value:otherTarget})
  field.dispatchEvent(moveEvt)
  near(b.angle,.00165*1.5*100)
  near(b.pitch,.00165*1.5*40)

  // Entering pointer lock triggers lostpointercapture + pointerlockchange; ADS stays held.
  doc.pointerLockElement=field
  captured.delete(1)
  emit(win,'lostpointercapture',{pointerType:'mouse',pointerId:1,buttons:2})
  emit(doc,'pointerlockchange')
  assert.equal(b.input().ads,true)
  assert.equal(captured.size,0)

  // Locked pointermove-only (suppressed mousemove) turns once; paired pointermove+mousemove also turns once.
  const a0=b.angle
  emit(field,'pointermove',{pointerType:'mouse',pointerId:1,buttons:2,movementX:40,movementY:0})
  near(b.angle,a0+.00165*1.5*40)
  emit(field,'pointermove',{pointerType:'mouse',pointerId:1,buttons:2,movementX:20,movementY:0})
  emit(field,'mousemove',{movementX:20,movementY:0})
  near(b.angle,a0+.00165*1.5*60)

  // Pointer-only release clears ADS cleanly.
  emit(win,'pointerup',{pointerType:'mouse',pointerId:1,button:2,buttons:0})
  assert.equal(b.input().ads,false)
})

test('pointer-only two-button chords work in both orders without missed taps and blur/cancel clear state',t=>{
  const {b,win,field,emit}=controls(t)
  const captured=new Set()
  field.setPointerCapture=id=>captured.add(id)
  field.hasPointerCapture=id=>captured.has(id)
  field.releasePointerCapture=id=>captured.delete(id)

  // Order 1: Right down -> Left down via pointermove buttons 2->3 -> Left up 3->2 -> re-tap -> Right up.
  emit(field,'pointerdown',{pointerType:'mouse',pointerId:1,button:2,buttons:2})
  assert.ok(b.input().ads&&!b.input().fire)
  emit(field,'pointermove',{pointerType:'mouse',pointerId:1,button:0,buttons:3,movementX:0,movementY:0})
  assert.ok(b.input().ads&&b.input().fire)
  emit(field,'pointermove',{pointerType:'mouse',pointerId:1,button:0,buttons:2,movementX:0,movementY:0})
  // Tap stays latched until spent() so quick clicks while ADS are never dropped.
  assert.ok(b.input().fire&&b.input().ads)
  b.spent()
  assert.ok(!b.input().fire&&b.input().ads)
  emit(field,'pointermove',{pointerType:'mouse',pointerId:1,button:0,buttons:3,movementX:0,movementY:0})
  assert.ok(b.input().fire&&b.input().ads)
  emit(win,'pointerup',{pointerType:'mouse',pointerId:1,button:2,buttons:0})
  b.spent()
  assert.ok(!b.input().fire&&!b.input().ads)
  assert.equal(captured.size,0)

  // Order 2: Left down -> Right joins via pointermove buttons 1->3 (captures!) -> Left released first -> Right released.
  emit(field,'pointerdown',{pointerType:'mouse',pointerId:2,button:0,buttons:1})
  assert.ok(b.input().fire&&!b.input().ads)
  assert.equal(captured.size,0)
  emit(field,'pointermove',{pointerType:'mouse',pointerId:2,button:2,buttons:3,movementX:0,movementY:0})
  assert.ok(b.input().fire&&b.input().ads)
  assert.equal(captured.has(2),true)
  b.spent()
  emit(field,'pointermove',{pointerType:'mouse',pointerId:2,button:0,buttons:2,movementX:0,movementY:0})
  assert.ok(!b.input().fire&&b.input().ads)
  emit(win,'pointerup',{pointerType:'mouse',pointerId:2,button:2,buttons:0})
  assert.ok(!b.input().fire&&!b.input().ads)
  assert.equal(captured.size,0)

  // Blur clears held buttons and pointer capture.
  emit(field,'pointerdown',{pointerType:'mouse',pointerId:3,button:2,buttons:2})
  assert.ok(b.input().ads&&captured.has(3))
  emit(win,'blur')
  assert.ok(!b.input().ads&&captured.size===0)

  // Gold Hook (fps=false): pointer-only right click triggers recall without pointer lock, and K still works.
  let lockRequests=0
  field.requestPointerLock=()=>lockRequests++
  b.fps=false
  emit(field,'pointerdown',{pointerType:'mouse',pointerId:4,button:2,buttons:2})
  assert.ok(b.input().dash&&!b.input().ads)
  assert.equal(lockRequests,0)
  b.spent()
  emit(win,'pointerup',{pointerType:'mouse',pointerId:4,button:2,buttons:0})
  assert.equal(b.input().dash,false)
  emit(win,'keydown',{code:'KeyK'})
  assert.equal(b.input().dash,true)
  b.spent()
  emit(win,'keyup',{code:'KeyK'})
  assert.equal(b.input().dash,false)
})

test('closing the buy menu via B or close button reacquires pointer lock, while Escape does not',async t=>{
  const {b,doc,win,field,emit}=controls(t)
  const phase={hidden:false,innerHTML:'',classList:{remove(){}}}
  const prevGet=doc.getElementById
  doc.getElementById=id=>id==='phase'?phase:prevGet(id)
  let lockRequests=0
  field.requestPointerLock=()=>{lockRequests++;return Promise.resolve()}
  b.state={deal:1,hex:true,phase:'play',players:[]}

  // Closing via Escape leaves pointer unlocked.
  b.shopping=true
  emit(win,'keydown',{code:'Escape'})
  assert.equal(b.shopping,false)
  assert.equal(lockRequests,0)

  // Closing via KeyB reacquires pointer lock.
  b.shopping=true
  emit(win,'keydown',{code:'KeyB'})
  assert.equal(b.shopping,false)
  assert.equal(lockRequests,1)
  await Promise.resolve()

  // Closing via [data-store="close"] click reacquires pointer lock.
  b.shopping=true
  field.closest=s=>s==='[data-store]'?{dataset:{store:'close'}}:null
  emit(field,'click',{detail:1,pointerType:'mouse'})
  assert.equal(b.shopping,false)
  assert.equal(lockRequests,2)
  await Promise.resolve()

  // After passive key NotAllowedError denial, KeyB stays quiet while explicit pointer click on close still retries.
  let denyNext=true
  field.requestPointerLock=()=>{
    lockRequests++
    if(denyNext){denyNext=false;return Promise.reject(new DOMException('Key rejected','NotAllowedError'))}
    return Promise.resolve()
  }
  assert.equal(await captureMouse(field,{source:'key',doc}),false)
  assert.equal(lockRequests,3)
  b.shopping=true
  emit(win,'keydown',{code:'KeyB'})
  assert.equal(b.shopping,false)
  assert.equal(lockRequests,3,'passive KeyB resume respects key denial')
  b.shopping=true
  emit(field,'click',{detail:1,pointerType:'mouse'})
  assert.equal(b.shopping,false)
  assert.equal(lockRequests,4,'explicit store-close pointer click retries despite key denial')
})

test('lowering a bolt-action scope restores unzoomed mouse and touch gain without cancelling held aim',t=>{
  const {b}=controls(t)
  b.me='p';b.state={hex:true,players:[{id:'p',gun:'awp'}]};b.scopeToggle=true
  b.port={zoom:1};near(b.turnGain(),.00255/4*1.5);near(b.turnGain(true),.0035*1.5)
  b.port.zoom=.5;near(b.turnGain(),(.003+.00255/4)*.75)
  b.port.zoom=0;near(b.turnGain(),.003*1.5);near(b.turnGain(true),.0067*1.5)
  assert.ok(b.zooming())
})

test('a quick knife secondary attack between simulation frames lasts one sample on mouse and touch',t=>{
  const {b,mouse}=controls(t)
  b.me='you'
  b.state={hex:true,deal:1,players:[{id:'you',slot:3,gun:'knife'}]}
  mouse('mousedown',{button:2,buttons:2})
  mouse('mouseup',{button:2,buttons:0})
  assert.equal(b.input().ads,true)
  assert.equal(b.input().fire,false)
  b.spent()
  assert.equal(b.input().ads,false)
  b.secondary(true,true);b.secondary(false,true)
  assert.equal(b.input().ads,true)
  b.spent()
  assert.equal(b.input().ads,false)
  b.person.gun='awp';b.person.slot=1
  b.secondary(true);b.secondary(false)
  assert.equal(b.input().ads,false,'a short scope press must not be converted to a secondary strike')
})

test('a held scope lowers for a plant or defuse and is restored after the interaction',t=>{
  const {b}=controls(t)
  b.me='you'
  b.state={hex:true,deal:1,players:[{id:'you',slot:1,gun:'awp'}]}
  b.secondary(true)
  assert.equal(b.zooming(),true)
  for(const work of [1,2]){
    b.person.work=work
    assert.equal(b.zooming(),false)
    assert.equal(b.input().ads,true,'the raw held input is preserved')
    b.person.work=0
    assert.equal(b.zooming(),true)
  }
})
