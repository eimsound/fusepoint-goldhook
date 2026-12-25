import test from 'node:test'
import assert from 'node:assert/strict'
import {BaseBattle} from '../dist/js/play/base.js'
import {captureMouse,releaseMouse} from '../dist/js/play/mouse.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' ≠ '+b)
function setup(t){
  const win=new EventTarget(),doc=new EventTarget(),field=new EventTarget(),battle=new EventTarget()
  const nodes={field,battle,port:new EventTarget(),overlay:{hidden:true}}
  doc.getElementById=id=>nodes[id]
  battle.closest=()=>null
  globalThis.document=doc
  globalThis.addEventListener=win.addEventListener.bind(win)
  globalThis.requestAnimationFrame=()=>1
  t.after(()=>{delete globalThis.document;delete globalThis.addEventListener;delete globalThis.requestAnimationFrame})

  const packets=[],game=new BaseBattle({prefs:{look:1},send:k=>packets.push(k),draw(){}})
  Object.assign(game,{active:true,phase:'play',state:{deal:1},prev:0,sinceSend:0})
  const emit=(to,type,data)=>to.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),data))
  const key=(code,down)=>emit(win,down?'keydown':'keyup',{code})
  const lock=on=>{doc.pointerLockElement=on?field:null;emit(doc,'pointerlockchange')}
  // Browsers dispatch both pointer and compatibility mouse events for one move.
  function move(movementX,movementY,buttons=0){
    const data={pointerType:'mouse',movementX,movementY,buttons}
    emit(battle,'pointermove',data);emit(field,'mousemove',data)
  }
  return {game,packets,field,win,lock,key,move,down:button=>emit(battle,'mousedown',{button}),
    up:button=>emit(win,'mouseup',{button}),press:button=>emit(battle,'pointerdown',{button,pointerType:'mouse'})}
}

test('a flick counts once while dragging and on the first sample after capture',t=>{
  const {game,lock,move}=setup(t),yaw=game.yaw,pitch=game.camPitch
  move(30,-22);near(game.yaw,yaw);near(game.camPitch,pitch)
  move(400,125,2)
  const gain=.0028
  near(game.yaw,yaw+400*gain);near(game.camPitch,pitch+125*gain*.7)
  game.prefs.look=1.5;game.prefs.invert=true
  lock(true);move(-300,105,2)
  near(game.yaw,yaw+(400-300*1.5)*gain)
  near(game.camPitch,pitch+(125-105*1.5)*gain*.7)
  const angle=game.yaw
  move(120,0);near(game.yaw,angle+120*1.5*gain)
  lock(false);move(150,0);near(game.yaw,angle+120*1.5*gain)
})

test('holding only the right button across rapid reversals preserves the dash and returns to the original heading',t=>{
  const {game,lock,move,press,down,up}=setup(t),start=game.yaw
  press(2);down(2);lock(true)
  let total=0
  for(const dx of [640,-1280,1280,-640]){
    move(dx,0,2);total+=dx
    near(game.yaw,start+total*.0028)
    assert.ok(game.input().dash&&!game.input().fire)
    game.spent()
  }
  up(2);near(game.yaw,start)
  assert.ok(!game.input().dash&&!game.input().fire)
})

test('a stopped controller sharing the same canvas cannot cancel the active mouse lock',t=>{
  const {game,lock}=setup(t)
  const other=new BaseBattle({})
  other.active=false
  let exits=0
  document.exitPointerLock=()=>{exits++}
  lock(true)
  assert.equal(exits,0)
  game.freeLook=false
  lock(true)
  assert.equal(exits,1)
})

test('pointer capture retries unsupported raw input but respects a denied request',async t=>{
  const {field}=setup(t),requests=[]
  field.requestPointerLock=options=>{
    requests.push(options)
    if(options)return Promise.reject(new DOMException('Raw mouse unavailable','NotSupportedError'))
  }
  await captureMouse(field)
  assert.deepEqual(requests,[{unadjustedMovement:true},undefined])
  field.requestPointerLock=()=>{requests.push(null);throw new DOMException('Denied','NotAllowedError')}
  await captureMouse(field)
  assert.equal(requests.length,3)
})

test('mouse buttons fire and dash independently and unlock clears held buttons',t=>{
  const {game,field,lock,press,down,up,move}=setup(t),yaw=game.yaw
  let captures=0
  field.requestPointerLock=()=>captures++
  for(const [button,buttons] of [[1,4],[3,8],[4,16]]){
    press(button);down(button);move(50,5,buttons);up(button)
    assert.ok(!game.input().fire&&!game.input().dash)
  }
  assert.equal(captures,0);near(game.yaw,yaw)
  press(0);down(0);lock(true);down(2)
  assert.equal(captures,1)
  assert.ok(game.input().fire&&game.input().dash)
  game.spent();up(0)
  assert.ok(!game.input().fire&&game.input().dash)
  down(0);game.spent();lock(false)
  assert.ok(!game.input().fire&&!game.input().dash)
})

test('the room gets key edges next frame, including taps between two frames',t=>{
  const {game,key,packets,move,lock}=setup(t)
  game.frame(5);packets.length=0
  lock(true);move(185,0);key('KeyW',true);key('KeyD',true)
  game.frame(10)
  assert.equal(packets.length,1)
  const {x,y,ax,ay}=packets[0]
  near(Math.hypot(x,y),1);near(x*ax+y*ay,Math.SQRT1_2);near(y*ax-x*ay,Math.SQRT1_2)
  for(const code of ['Space','ShiftRight']){key(code,true);key(code,false)}
  game.frame(15)
  assert.equal(packets.length,2)
  assert.ok(packets[1].jump&&packets[1].dash)
  key('KeyW',false);key('KeyD',false);game.frame(20)
  assert.equal(packets.length,3)
  const stop=packets[2]
  assert.ok(!stop.dash&&!stop.jump&&!stop.x&&!stop.y)
})

test('unlocked drags recover individual buttons released outside the window',t=>{
  const {game,down,move}=setup(t)
  down(0);down(2);game.spent();move(5,0,2)
  assert.ok(!game.input().fire&&game.input().dash)
  move(0,0,0)
  assert.ok(!game.input().fire&&!game.input().dash)
})

test('idle input keeps the 30 Hz room cadence across display refresh rates',t=>{
  const {game,packets}=setup(t)
  let now=0
  for(const hz of [60,90,144,165]){
    packets.length=0
    for(let frame=0;frame<hz;frame++)game.frame(now+=1000/hz)
    assert.ok(Math.abs(packets.length-30)<=1,hz+' Hz sent '+packets.length+' packets')
  }
})

test('pointer lock guards against concurrent permission prompts, key denial, and post-exit cooldown',async t=>{
  const {field,lock}=setup(t)
  let resolveLock,calls=0
  field.requestPointerLock=()=>{
    calls++
    return new Promise(r=>{resolveLock=r})
  }
  const first=captureMouse(field,{source:'pointer'})
  // A second request while the first is pending must not compete with browser permission prompts.
  assert.equal(await captureMouse(field,{source:'pointer'}),false)
  assert.equal(await captureMouse(field,{source:'key'}),false)
  assert.equal(calls,1)
  resolveLock()
  assert.equal(await first,true)

  // A fresh canvas: passive key NotAllowedError stops passive retries without blocking explicit canvas press.
  const canvas2=new EventTarget()
  let calls2=0
  canvas2.requestPointerLock=()=>{
    calls2++
    if(calls2===1)return Promise.reject(new DOMException('Key gesture rejected','NotAllowedError'))
    return Promise.resolve()
  }
  assert.equal(await captureMouse(canvas2,{source:'key'}),false)
  assert.equal(await captureMouse(canvas2,{source:'key'}),false)
  assert.equal(calls2,1)
  assert.equal(await captureMouse(canvas2,{source:'pointer'}),true)
  assert.equal(calls2,2)

  // Programmatic releaseMouse allows immediate reacquisition without unexpected-exit cooldown.
  let exits=0
  document.exitPointerLock=()=>{exits++;lock(false)}
  lock(true)
  releaseMouse(field)
  assert.equal(exits,1)
  field.requestPointerLock=()=>{calls++;return Promise.resolve()}
  assert.equal(await captureMouse(field,{source:'resume'}),true)
  assert.equal(calls,2)
})

test('BaseBattle handles pointer-only right-drag capture, both chord orders, locked pointermove and K dash',t=>{
  const {game,field,win,lock,key}=setup(t)
  const battle=document.getElementById('battle')
  const captured=new Set()
  battle.setPointerCapture=id=>captured.add(id)
  battle.hasPointerCapture=id=>captured.has(id)
  battle.releasePointerCapture=id=>captured.delete(id)
  let lockRequests=0
  field.requestPointerLock=()=>{lockRequests++;return Promise.resolve()}
  const emit=(el,type,data)=>el.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),data))

  // Pointer-only right press captures drag and requests lock; entering lock keeps dash held.
  const startYaw=game.yaw
  emit(battle,'pointerdown',{pointerType:'mouse',pointerId:1,button:2,buttons:2})
  assert.equal(game.input().dash,true)
  assert.equal(captured.has(1),true)
  assert.equal(lockRequests,1)
  lock(true)
  assert.equal(game.input().dash,true)
  assert.equal(captured.size,0)

  // Locked pointermove-only (when mousemove is suppressed) turns once; paired move also turns once.
  emit(battle,'pointermove',{pointerType:'mouse',pointerId:1,buttons:2,movementX:100,movementY:0})
  near(game.yaw,startYaw+100*.0028)
  emit(battle,'pointermove',{pointerType:'mouse',pointerId:1,buttons:2,movementX:50,movementY:0})
  emit(field,'mousemove',{movementX:50,movementY:0})
  near(game.yaw,startYaw+150*.0028)

  // Chord order A: Right held -> Left pressed via buttons=3 -> Left released via buttons=2 -> Right pointerup.
  emit(battle,'pointermove',{pointerType:'mouse',pointerId:1,button:0,buttons:3,movementX:0,movementY:0})
  assert.ok(game.input().fire&&game.input().dash)
  game.spent()
  emit(battle,'pointermove',{pointerType:'mouse',pointerId:1,button:0,buttons:2,movementX:0,movementY:0})
  assert.ok(!game.input().fire&&game.input().dash)
  emit(win,'pointerup',{pointerType:'mouse',pointerId:1,button:2,buttons:0})
  assert.ok(!game.input().fire&&!game.input().dash)
  lock(false)

  // Chord order B: Left down -> Right joins via buttons=3 (captures!) -> Right released first (releases capture!) -> Left pointerup.
  emit(battle,'pointerdown',{pointerType:'mouse',pointerId:2,button:0,buttons:1})
  emit(battle,'pointermove',{pointerType:'mouse',pointerId:2,button:2,buttons:3,movementX:0,movementY:0})
  assert.ok(game.input().fire&&game.input().dash)
  assert.equal(captured.has(2),true)
  game.spent()
  emit(battle,'pointermove',{pointerType:'mouse',pointerId:2,button:2,buttons:1,movementX:0,movementY:0})
  assert.ok(game.input().fire&&!game.input().dash)
  assert.equal(captured.has(2),false,'capture released when right leaves chord')
  emit(win,'pointerup',{pointerType:'mouse',pointerId:2,button:0,buttons:0})
  assert.ok(!game.input().fire&&!game.input().dash)
  assert.equal(captured.size,0)

  // Inactive sibling sharing #battle must never release the active controller's capture.
  const sibling=new BaseBattle({prefs:{look:1},send(){},draw(){}})
  sibling.active=false
  emit(battle,'pointerdown',{pointerType:'mouse',pointerId:9,button:2,buttons:2})
  assert.equal(captured.has(9),true)
  emit(win,'pointerup',{pointerType:'mouse',pointerId:9,button:0,buttons:2})
  assert.equal(captured.has(9),true)
  emit(win,'pointerup',{pointerType:'mouse',pointerId:9,button:2,buttons:0})
  assert.equal(captured.size,0)

  // KeyK fallback stays intact.
  key('KeyK',true)
  assert.equal(game.input().dash,true)
  game.spent()
  key('KeyK',false)
  assert.equal(game.input().dash,false)
})

for(const act of ['default','market']){
  test(`${act}: first click while holding W works without a compatibility mousedown`,t=>{
    const {game,key,press,up,win}=setup(t)
    if(act==='market')game.state.actId=act
    const pointerUp=button=>win.dispatchEvent(Object.assign(new Event('pointerup'),{pointerType:'mouse',button,buttons:0}))
    key('KeyW',true)
    for(const release of [up,pointerUp]){
      press(0);release(0)
      const move=game.input()
      assert.equal(move.fire,true)
      assert.ok(Math.abs(move.y)>0)
      game.spent();assert.equal(game.input().fire,false)
      press(2);assert.equal(game.input().dash,true)
      game.spent();release(2);assert.equal(game.input().dash,false)
    }
  })
}

test('middle click and F operate the bench once and only during a market round',async t=>{
  const {FeastBattle}=await import('../dist/js/feast/battle.js')
  const {game,press,down,up,key}=setup(t)
  game.useTool=FeastBattle.prototype.useTool
  const middle=()=>{down(1);up(1)},f=()=>{key('KeyF',true);key('KeyF',false)}
  for(const action of [middle,()=>{press(1);up(1)},f]){
    game.state.actId='market'
    action()
    assert.equal(game.input().deploy,1)
    assert.ok(!game.input().fire&&!game.input().dash)
    game.spent()
    assert.equal(game.input().deploy,0)
    game.state.actId='rush'
    action();assert.equal(game.input().deploy,0)
  }
})
