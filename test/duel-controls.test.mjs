import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../dist/js/duel.js'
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
