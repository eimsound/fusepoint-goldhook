import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {FPS_LOCK_KEYS,protectFpsKeys} from '../dist/js/shell/keyboard-lock.js'

function deferred(){
  let resolve,reject
  const promise=new Promise((ok,fail)=>{resolve=ok;reject=fail})
  return {promise,resolve,reject}
}

function createHarness({secure=true,keyboardApi=true,canFull=true,fine=true,fullscreen=false,lockImpl,enterFullImpl}={}){
  const win=new EventTarget()
  const doc=new EventTarget()
  doc.hidden=false
  doc.fullscreenEnabled=canFull
  doc.fullscreenElement=fullscreen?{}:null
  doc.pointerLockElement=null

  const locks=[],unlocks=[],toasts=[],changes=[],pointerRequests=[]
  const keyboard=keyboardApi?{
    lock(keys){
      locks.push(keys)
      return lockImpl?lockImpl(keys):Promise.resolve()
    },
    unlock(){unlocks.push(true)}
  }:undefined

  Object.assign(win,{
    document:doc,
    isSecureContext:secure,
    navigator:{keyboard},
    matchMedia:()=>({matches:fine})
  })

  const canvas={
    requestPointerLock(opts){
      pointerRequests.push(opts??null)
      return Promise.resolve()
    }
  }
  let game={active:true,fps:true,phase:'play',paused:false,shopping:false,touchMode:false,canvas,state:{mode:'fuse',phase:'play'}}
  let dialog=''

  const enterFull=enterFullImpl||async function(){
    doc.fullscreenElement={}
    doc.dispatchEvent(new Event('fullscreenchange'))
  }

  const ctrl=protectFpsKeys({
    current:()=>game,
    dialog:()=>dialog,
    enterFull,
    onChange:s=>changes.push(s),
    toast:msg=>toasts.push(msg)
  },win)

  const setFullscreen=on=>{
    doc.fullscreenElement=on?{}:null
    doc.dispatchEvent(new Event('fullscreenchange'))
  }
  const setHidden=on=>{
    doc.hidden=on
    doc.dispatchEvent(new Event('visibilitychange'))
  }

  return {
    win,doc,ctrl,locks,unlocks,toasts,changes,pointerRequests,canvas,
    get game(){return game},set game(v){game=v},
    get dialog(){return dialog},set dialog(v){dialog=v},
    setFullscreen,setHidden
  }
}

test('FPS_LOCK_KEYS is a minimal explicit FPS chord list including KeyW and reload, never empty or locking Escape',()=>{
  assert.ok(Array.isArray(FPS_LOCK_KEYS)&&FPS_LOCK_KEYS.length>=5)
  for(const code of ['KeyW','KeyA','KeyS','KeyD','KeyR','KeyE','KeyF','Digit1','Digit2'])assert.ok(FPS_LOCK_KEYS.includes(code),code)
  assert.ok(!FPS_LOCK_KEYS.includes('Escape'))
  assert.ok(!FPS_LOCK_KEYS.includes('KeyC'))
})

test('acquires keyboard lock immediately when already in page fullscreen and via one-click enable from windowed mode',async()=>{
  const already=createHarness({fullscreen:true})
  already.ctrl.sync()
  await Promise.resolve()
  assert.equal(already.locks.length,1)
  assert.deepEqual(already.locks[0],[...FPS_LOCK_KEYS])
  assert.equal(already.ctrl.status().state,'locked')

  const windowed=createHarness({fullscreen:false})
  windowed.ctrl.sync()
  assert.equal(windowed.locks.length,0)
  assert.equal(windowed.ctrl.status().state,'windowed')

  const res=await windowed.ctrl.enable()
  assert.equal(res.state,'locked')
  assert.equal(windowed.locks.length,1,'must not double-lock when fullscreenchange fires during enable')
  assert.deepEqual(windowed.locks[0],[...FPS_LOCK_KEYS])
  assert.equal(windowed.pointerRequests.length,1,'one-click protect keeps pointer lock flow working')
})

test('async races: stale lock resolution after pause, fullscreen loss, hidden or exit unlocks immediately without claiming locked',async()=>{
  for(const interrupt of ['pause','fullscreen','hidden','shopping','exit']){
    const pending=deferred()
    const h=createHarness({fullscreen:true,lockImpl:()=>pending.promise})
    h.ctrl.sync()
    assert.equal(h.ctrl.status().state,'locking')
    assert.equal(h.locks.length,1)

    if(interrupt==='pause'){h.dialog='pause';h.ctrl.sync()}
    else if(interrupt==='fullscreen'){h.setFullscreen(false)}
    else if(interrupt==='hidden'){h.setHidden(true)}
    else if(interrupt==='shopping'){h.game.shopping=true;h.ctrl.sync()}
    else if(interrupt==='exit'){h.game=null;h.ctrl.sync()}

    const unlocksBefore=h.unlocks.length
    assert.ok(unlocksBefore>=1,interrupt+' must release right away')
    pending.resolve()
    await Promise.resolve();await Promise.resolve()
    assert.ok(h.unlocks.length>unlocksBefore,interrupt+' stale resolution must immediately unlock')
    assert.notEqual(h.ctrl.status().state,'locked',interrupt+' must never report locked')
  }

  // Stale rejection after release + fresh lock must not corrupt the active locked state.
  const first=deferred(),second=deferred()
  let n=0
  const race=createHarness({fullscreen:true,lockImpl:()=>(++n===1?first.promise:second.promise)})
  race.ctrl.sync()
  assert.equal(race.ctrl.status().state,'locking')
  race.dialog='pause';race.ctrl.sync()
  race.dialog='';race.ctrl.sync()
  second.resolve()
  await Promise.resolve();await Promise.resolve()
  assert.equal(race.ctrl.status().state,'locked')
  first.reject(new DOMException('Stale abort','AbortError'))
  await Promise.resolve();await Promise.resolve()
  assert.equal(race.ctrl.status().state,'locked')
})

test('handles fullscreen denial, keyboard lock rejection, sync throw, and single gesture retry cleanly',async()=>{
  const fsDenied=createHarness({
    fullscreen:false,
    enterFullImpl:()=>Promise.reject(new DOMException('Denied','NotAllowedError'))
  })
  const st1=await fsDenied.ctrl.enable()
  assert.equal(st1.state,'denied')
  assert.equal(st1.reason,'fullscreen')
  assert.equal(fsDenied.locks.length,0)
  assert.ok(fsDenied.toasts.length>=1)

  let attempt=0
  const kbDenied=createHarness({
    fullscreen:true,
    lockImpl:()=>{
      attempt++
      if(attempt===1)return Promise.reject(new DOMException('Denied','NotAllowedError'))
      if(attempt===2)throw new DOMException('Blocked','SecurityError')
      return Promise.resolve()
    }
  })
  kbDenied.ctrl.sync()
  await Promise.resolve();await Promise.resolve()
  assert.equal(kbDenied.ctrl.status().state,'denied')
  assert.equal(kbDenied.ctrl.status().reason,'keyboard')
  // Non-gesture sync must not infinitely retry after denial.
  kbDenied.ctrl.sync()
  assert.equal(kbDenied.locks.length,1)
  // First canvas click retries once in gesture; second canvas click does not spam after failure.
  kbDenied.ctrl.onGesture()
  await Promise.resolve()
  assert.equal(kbDenied.locks.length,2)
  assert.equal(kbDenied.ctrl.status().state,'denied')
  kbDenied.ctrl.onGesture()
  assert.equal(kbDenied.locks.length,2)
  // Explicit retry button clears denial and succeeds.
  const st2=await kbDenied.ctrl.enable()
  assert.equal(st2.state,'locked')
  assert.equal(kbDenied.locks.length,3)
})

test('reports honest fallback warnings without locking when insecure, unsupported, or fullscreen unavailable',async()=>{
  for(const [opts,expected] of [
    [{secure:false,fullscreen:true},'insecure'],
    [{secure:true,keyboardApi:false,fullscreen:true},'unsupported'],
    [{secure:true,canFull:false,fullscreen:true},'unsupported']
  ]){
    const h=createHarness(opts)
    h.ctrl.sync()
    assert.equal(h.ctrl.status().state,expected)
    assert.equal(h.ctrl.status().canEnable,false)
    assert.equal(h.locks.length,0)
    const after=await h.ctrl.enable()
    assert.equal(after.state,expected)
    assert.equal(h.locks.length,0)
  }
})

test('pause, buy screen, hidden tab and fullscreen loss release lock and reacquire on return',async()=>{
  const h=createHarness({fullscreen:false})
  // Buy screen (intro): clicking enable enters fullscreen without locking keys early.
  h.game.phase='intro';h.game.shopping=true;h.game.state.phase='intro'
  const introStatus=await h.ctrl.enable()
  assert.equal(introStatus.state,'ready')
  assert.equal(h.locks.length,0)

  // Entering play automatically locks because page is already fullscreen.
  h.game.phase='play';h.game.shopping=false;h.game.state.phase='play'
  h.ctrl.sync();await Promise.resolve()
  assert.equal(h.ctrl.status().state,'locked')
  assert.equal(h.locks.length,1)

  // Pause releases; resume reacquires.
  h.dialog='pause';h.game.paused=true;h.ctrl.sync()
  assert.equal(h.unlocks.length,1)
  assert.equal(h.ctrl.status().state,'ready')
  h.dialog='';h.game.paused=false;h.ctrl.sync();await Promise.resolve()
  assert.equal(h.locks.length,2)
  assert.equal(h.ctrl.status().state,'locked')

  // Buy menu during play releases; closing reacquires.
  h.game.shopping=true;h.ctrl.sync()
  assert.equal(h.unlocks.length,2)
  h.game.shopping=false;h.ctrl.sync();await Promise.resolve()
  assert.equal(h.locks.length,3)

  // Hidden tab releases; returning reacquires.
  h.setHidden(true)
  assert.equal(h.unlocks.length,3)
  h.setHidden(false);await Promise.resolve()
  assert.equal(h.locks.length,4)
  assert.equal(h.ctrl.status().state,'locked')

  // Fullscreen loss releases and warns; re-entering fullscreen reacquires.
  h.setFullscreen(false)
  assert.equal(h.unlocks.length,4)
  assert.equal(h.ctrl.status().state,'windowed')
  h.setFullscreen(true);await Promise.resolve()
  assert.equal(h.locks.length,5)
  assert.equal(h.ctrl.status().state,'locked')
})

test('relay FPS acquires and releases across intermission and other games, never interfering with touch or menus',async()=>{
  const h=createHarness({fullscreen:true})
  const fuseChild={active:true,fps:true,phase:'play',paused:false,shopping:false,touchMode:false,canvas:h.canvas,state:{mode:'fuse',phase:'play'}}
  h.game={state:{phase:'play'},child:fuseChild}
  h.ctrl.sync();await Promise.resolve()
  assert.equal(h.ctrl.status().state,'locked')
  assert.equal(h.locks.length,1)

  // Intermission voting releases immediately.
  h.game={state:{phase:'intermission'},child:null}
  h.ctrl.sync()
  assert.equal(h.unlocks.length,1)
  assert.equal(h.ctrl.status().state,'off')

  // Switching to Gold Hook (mine), Feast, or Classic party game never locks.
  for(const other of [
    {active:true,fps:false,phase:'play',state:{mode:'mine',phase:'play'}},
    {active:true,phase:'play',state:{mode:'feast',phase:'play'}},
    {active:true,phase:'play',state:{mode:'loot',phase:'play'}}
  ]){
    h.game={state:{phase:'play'},child:other}
    h.ctrl.sync();await Promise.resolve()
    assert.equal(h.ctrl.status().state,'off')
    assert.equal(h.locks.length,1)
  }

  // Returning to relay FPS reacquires.
  h.game={state:{phase:'play'},child:fuseChild}
  h.ctrl.sync();await Promise.resolve()
  assert.equal(h.ctrl.status().state,'locked')
  assert.equal(h.locks.length,2)

  // Touch mode or coarse-only device never locks.
  fuseChild.touchMode=true
  h.ctrl.sync()
  assert.equal(h.unlocks.length,2)
  assert.equal(h.ctrl.status().state,'off')

  const touchOnly=createHarness({fullscreen:true,fine:false})
  touchOnly.ctrl.sync();await Promise.resolve()
  assert.equal(touchOnly.ctrl.status().state,'off')
  assert.equal(touchOnly.locks.length,0)

  // Home / result menu never locks.
  fuseChild.touchMode=false
  h.game={state:{phase:'result'},child:null}
  h.ctrl.sync()
  assert.equal(h.ctrl.status().state,'off')
  h.game=null
  h.ctrl.sync()
  assert.equal(h.ctrl.status().state,'off')
})

test('no beforeunload handler is added anywhere in dist/js',()=>{
  const dir=fileURLToPath(new URL('../dist/js/',import.meta.url))
  const walk=p=>{
    for(const entry of readdirSync(p,{withFileTypes:true})){
      const full=p+entry.name+(entry.isDirectory()?'/':'')
      if(entry.isDirectory())walk(full)
      else if(entry.name.endsWith('.js')){
        assert.ok(!readFileSync(full,'utf8').includes('beforeunload'),full+' must not use beforeunload')
      }
    }
  }
  walk(dir)
})
