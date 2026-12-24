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

test('R1(1): stale lock resolution never unlocks a newer active or pending lock, and releases hardware if newer rejects',async()=>{
  // 1a: parent repro — lock2 resolves first, then stale lock1 resolves: must NOT unlock live hardware.
  {
    const lock1=deferred(),lock2=deferred()
    let n=0
    const h=createHarness({fullscreen:true,lockImpl:()=>(++n===1?lock1.promise:lock2.promise)})
    h.ctrl.sync()
    assert.equal(h.ctrl.status().state,'locking')
    h.dialog='pause';h.ctrl.sync()
    const unlocksAfterPause=h.unlocks.length
    assert.equal(unlocksAfterPause,1)
    h.dialog='';h.ctrl.sync()
    assert.equal(h.ctrl.status().state,'locking')
    assert.equal(h.locks.length,2)

    lock2.resolve()
    await Promise.resolve();await Promise.resolve()
    assert.equal(h.ctrl.status().state,'locked')
    assert.equal(h.unlocks.length,unlocksAfterPause)

    lock1.resolve()
    await Promise.resolve();await Promise.resolve()
    assert.equal(h.ctrl.status().state,'locked')
    assert.equal(h.unlocks.length,unlocksAfterPause,'stale lock1 resolution must not unlock hardware held by lock2')
  }

  // 1b: stale lock1 resolves while lock2 is still pending, then lock2 resolves: must NOT unlock during lock2.
  {
    const lock1=deferred(),lock2=deferred()
    let n=0
    const h=createHarness({fullscreen:true,lockImpl:()=>(++n===1?lock1.promise:lock2.promise)})
    h.ctrl.sync()
    h.dialog='pause';h.ctrl.sync()
    const unlocksAfterPause=h.unlocks.length
    h.dialog='';h.ctrl.sync()

    lock1.resolve()
    await Promise.resolve();await Promise.resolve()
    assert.equal(h.ctrl.status().state,'locking')
    assert.equal(h.unlocks.length,unlocksAfterPause,'stale lock1 must not unlock while lock2 is pending')

    lock2.resolve()
    await Promise.resolve();await Promise.resolve()
    assert.equal(h.ctrl.status().state,'locked')
    assert.equal(h.unlocks.length,unlocksAfterPause)
  }

  // 1c: stale lock1 resolves while lock2 is pending, then lock2 rejects: MUST unlock hardware so it is not left held.
  {
    const lock1=deferred(),lock2=deferred()
    let n=0
    const h=createHarness({fullscreen:true,lockImpl:()=>(++n===1?lock1.promise:lock2.promise)})
    h.ctrl.sync()
    h.dialog='pause';h.ctrl.sync()
    const unlocksAfterPause=h.unlocks.length
    h.dialog='';h.ctrl.sync()

    lock1.resolve()
    await Promise.resolve();await Promise.resolve()
    assert.equal(h.unlocks.length,unlocksAfterPause,'must not unlock before lock2 settles')

    lock2.reject(new DOMException('Denied','NotAllowedError'))
    await Promise.resolve();await Promise.resolve()
    assert.equal(h.ctrl.status().state,'denied')
    assert.equal(h.unlocks.length,unlocksAfterPause+1,'must unlock hardware when newer lock rejects after stale resolution')
  }

  // 1d: lock2 rejects first, then stale lock1 resolves: MUST unlock hardware.
  {
    const lock1=deferred(),lock2=deferred()
    let n=0
    const h=createHarness({fullscreen:true,lockImpl:()=>(++n===1?lock1.promise:lock2.promise)})
    h.ctrl.sync()
    h.dialog='pause';h.ctrl.sync()
    const unlocksAfterPause=h.unlocks.length
    h.dialog='';h.ctrl.sync()

    lock2.reject(new DOMException('Denied','NotAllowedError'))
    await Promise.resolve();await Promise.resolve()
    assert.equal(h.ctrl.status().state,'denied')
    assert.equal(h.unlocks.length,unlocksAfterPause)

    lock1.resolve()
    await Promise.resolve();await Promise.resolve()
    assert.equal(h.ctrl.status().state,'denied')
    assert.equal(h.unlocks.length,unlocksAfterPause+1)
  }
})

test('R1(2): concurrent enable requests and separate header fullscreen toggle prevent stale enterFull rejection from clobbering live lock',async()=>{
  // 2a: concurrent enable1 & enable2; enable2 succeeds then stale enable1 rejects.
  {
    const ef1=deferred(),ef2=deferred()
    let n=0
    const h=createHarness({
      fullscreen:false,
      enterFullImpl:()=>(++n===1?ef1.promise:ef2.promise)
    })
    const p1=h.ctrl.enable()
    const p2=h.ctrl.enable()

    h.doc.fullscreenElement={}
    h.doc.dispatchEvent(new Event('fullscreenchange'))
    ef2.resolve()
    const st2=await p2
    assert.equal(st2.state,'locked')
    const unlocksBefore=h.unlocks.length

    ef1.reject(new DOMException('Stale fail','NotAllowedError'))
    await p1
    assert.equal(h.ctrl.status().state,'locked')
    assert.equal(h.unlocks.length,unlocksBefore)
    assert.equal(h.toasts.length,0)
  }

  // 2b: concurrent enable1 & enable2; enable1 succeeds first then enable2 rejects while already fullscreen.
  {
    const ef1=deferred(),ef2=deferred()
    let n=0
    const h=createHarness({
      fullscreen:false,
      enterFullImpl:()=>(++n===1?ef1.promise:ef2.promise)
    })
    const p1=h.ctrl.enable()
    const p2=h.ctrl.enable()

    h.doc.fullscreenElement={}
    h.doc.dispatchEvent(new Event('fullscreenchange'))
    ef1.resolve()
    await p1
    await Promise.resolve()
    assert.equal(h.ctrl.status().state,'locked')
    const unlocksBefore=h.unlocks.length

    ef2.reject(new DOMException('Duplicate request failed','NotAllowedError'))
    await p2
    assert.equal(h.ctrl.status().state,'locked')
    assert.equal(h.unlocks.length,unlocksBefore)
    assert.equal(h.toasts.length,0)
  }

  // 2c: separate header toggle enters fullscreen and locks before pending enable's enterFull rejects.
  {
    const ef=deferred()
    const h=createHarness({fullscreen:false,enterFullImpl:()=>ef.promise})
    const p=h.ctrl.enable()

    // Separate header toggle succeeds and triggers fullscreenchange.
    h.setFullscreen(true)
    await Promise.resolve();await Promise.resolve()
    assert.equal(h.ctrl.status().state,'locked')
    const unlocksBefore=h.unlocks.length

    ef.reject(new DOMException('Old gesture rejected','NotAllowedError'))
    await p
    assert.equal(h.ctrl.status().state,'locked')
    assert.equal(h.unlocks.length,unlocksBefore)
    assert.equal(h.toasts.length,0)
  }

  // 2d: separate header toggle enters fullscreen and then user exits fullscreen before stale enterFull rejects.
  {
    const ef=deferred()
    const h=createHarness({fullscreen:false,enterFullImpl:()=>ef.promise})
    const p=h.ctrl.enable()
    h.setFullscreen(true)
    await Promise.resolve();await Promise.resolve()
    h.setFullscreen(false)
    ef.reject(new DOMException('Old gesture rejected','NotAllowedError'))
    await p
    assert.equal(h.ctrl.status().state,'windowed')
    assert.equal(h.toasts.length,0)
  }
})

test('R1(3): pending enable failing after home, result, non-FPS or session restart shows no stale toast and does not poison later fullscreen match',async()=>{
  const scenarios=['home','result','nonFPS','reusedController','newController','noSyncHome']
  for(const mode of scenarios){
    const ef=deferred()
    const h=createHarness({fullscreen:false,enterFullImpl:()=>ef.promise})
    const firstGame=h.game
    const p=h.ctrl.enable()

    if(mode==='home'){
      h.game=null;h.ctrl.sync()
    }else if(mode==='result'){
      h.game.phase='result';h.game.state.phase='result';h.ctrl.sync()
    }else if(mode==='nonFPS'){
      h.game={active:true,fps:false,phase:'play',paused:false,shopping:false,touchMode:false,canvas:h.canvas,state:{mode:'mine',phase:'play'}}
      h.ctrl.sync()
    }else if(mode==='reusedController'){
      // Simulates singleton Battle stopping to home then starting a new match with the same instance.
      firstGame.active=false;h.ctrl.sync()
      firstGame.active=true;firstGame.phase='play';firstGame.state={mode:'fuse',phase:'play'}
      h.ctrl.sync()
    }else if(mode==='newController'){
      h.game={active:true,fps:true,phase:'play',paused:false,shopping:false,touchMode:false,canvas:h.canvas,state:{mode:'fuse',phase:'play'}}
      h.ctrl.sync()
    }else if(mode==='noSyncHome'){
      h.game=null
    }

    ef.reject(new DOMException('Denied','NotAllowedError'))
    await p
    assert.equal(h.toasts.length,0,mode+' must not show stale toast')

    // Now start a fresh FPS match already in fullscreen (without triggering a new fullscreenchange).
    h.doc.fullscreenElement={}
    h.game={active:true,fps:true,phase:'play',paused:false,shopping:false,touchMode:false,canvas:h.canvas,state:{mode:'fuse',phase:'play'}}
    h.ctrl.sync()
    await Promise.resolve();await Promise.resolve()
    assert.equal(h.ctrl.status().state,'locked',mode+' must not poison later fullscreen match as denied')
    assert.equal(h.locks.length,1,mode+' should acquire lock cleanly on later match')
  }

  // Also guard stale enterFull successes after transitioning to home, result, non-FPS or another controller.
  for(const mode of ['home','result','nonFPS','newController']){
    const ef=deferred()
    const h=createHarness({fullscreen:false,enterFullImpl:()=>ef.promise})
    const p=h.ctrl.enable()
    const oldCanvas=h.canvas

    if(mode==='home'){h.game=null;h.ctrl.sync()}
    else if(mode==='result'){h.game.phase='result';h.game.state.phase='result';h.ctrl.sync()}
    else if(mode==='nonFPS'){
      h.game={active:true,fps:false,phase:'play',paused:false,shopping:false,touchMode:false,canvas:oldCanvas,state:{mode:'mine',phase:'play'}}
      h.ctrl.sync()
    }else if(mode==='newController'){
      const newCanvas={requestPointerLock(){return Promise.resolve()}}
      h.game={active:true,fps:true,phase:'play',paused:true,shopping:false,touchMode:false,canvas:newCanvas,state:{mode:'fuse',phase:'play'}}
      h.ctrl.sync()
    }

    h.doc.fullscreenElement={}
    h.doc.dispatchEvent(new Event('fullscreenchange'))
    ef.resolve()
    await p
    assert.equal(h.locks.length,0,mode+' stale enterFull success must not acquire keyboard lock')
    assert.equal(h.pointerRequests.length,0,mode+' stale enterFull success must not capture old canvas pointer')
    assert.equal(h.toasts.length,0,mode+' stale enterFull success must not toast')
  }

  // Also guard the second await (acquire) inside enable when leaving to home/result before lock rejects or resolves.
  {
    const pendingLock=deferred()
    const h=createHarness({fullscreen:true,lockImpl:()=>pendingLock.promise})
    const p=h.ctrl.enable()
    h.game=null;h.ctrl.sync()
    pendingLock.reject(new DOMException('Denied','NotAllowedError'))
    await p
    assert.equal(h.toasts.length,0,'stale acquire rejection after leaving match must not toast')
    h.game={active:true,fps:true,phase:'play',paused:false,shopping:false,touchMode:false,canvas:h.canvas,state:{mode:'fuse',phase:'play'}}
    h.ctrl.sync()
    assert.equal(h.ctrl.status().state,'locking','later match must not be poisoned as denied')
  }
  {
    const pendingLock=deferred()
    const h=createHarness({fullscreen:true,lockImpl:()=>pendingLock.promise})
    const p=h.ctrl.enable()
    h.game=null;h.ctrl.sync()
    const unlocksBefore=h.unlocks.length
    pendingLock.resolve()
    await p
    assert.equal(h.unlocks.length,unlocksBefore+1,'stale acquire success inside enable must unlock hardware')
    assert.equal(h.pointerRequests.length,0,'stale acquire success inside enable must not capture pointer')
    assert.equal(h.toasts.length,0)
  }
})

test('R1(4): fullscreenchange auto-acquire with fast rejection or sync throw before enterFull returns does not call keyboard.lock twice',async()=>{
  // 4a: async rejection settles before enterFull resolves.
  {
    const h=createHarness({
      fullscreen:false,
      enterFullImpl:async()=>{
        h.doc.fullscreenElement={}
        h.doc.dispatchEvent(new Event('fullscreenchange'))
        await Promise.resolve()
        await Promise.resolve()
      },
      lockImpl:()=>Promise.reject(new DOMException('Denied','NotAllowedError'))
    })
    const st=await h.ctrl.enable()
    assert.equal(st.state,'denied')
    assert.equal(st.reason,'keyboard')
    assert.equal(h.locks.length,1,'must not issue a second keyboard.lock for the same enable click')
    assert.equal(h.toasts.length,1)
  }

  // 4b: synchronous throw inside fullscreenchange during enterFull.
  {
    const h=createHarness({
      fullscreen:false,
      enterFullImpl:async()=>{
        h.doc.fullscreenElement={}
        h.doc.dispatchEvent(new Event('fullscreenchange'))
      },
      lockImpl:()=>{throw new DOMException('Blocked','SecurityError')}
    })
    const st=await h.ctrl.enable()
    assert.equal(st.state,'denied')
    assert.equal(st.reason,'keyboard')
    assert.equal(h.locks.length,1,'sync throw during fullscreenchange must not cause second keyboard.lock')
    assert.equal(h.toasts.length,1)
  }
})

test('R1(5): dispose during enterFull or pending lock prevents post-disposal acquisition, mouse capture, notifications and toasts',async()=>{
  // 5a: dispose while enterFull is pending, then enterFull resolves.
  {
    const ef=deferred()
    const h=createHarness({fullscreen:false,enterFullImpl:()=>ef.promise})
    const p=h.ctrl.enable()
    const changesBefore=h.changes.length
    h.ctrl.dispose()

    h.doc.fullscreenElement={}
    h.doc.dispatchEvent(new Event('fullscreenchange'))
    ef.resolve()
    const st=await p
    assert.equal(st.state,'off')
    assert.equal(h.locks.length,0,'must not acquire keyboard lock after dispose')
    assert.equal(h.pointerRequests.length,0,'must not capture mouse after dispose')
    assert.equal(h.toasts.length,0,'must not toast after dispose')
    assert.equal(h.changes.length,changesBefore,'must not notify after dispose')

    // Subsequent calls after dispose stay no-ops.
    h.ctrl.sync()
    h.ctrl.onGesture()
    await h.ctrl.enable()
    assert.equal(h.locks.length,0)
  }

  // 5b: dispose while enterFull is pending, then enterFull rejects.
  {
    const ef=deferred()
    const h=createHarness({fullscreen:false,enterFullImpl:()=>ef.promise})
    const p=h.ctrl.enable()
    const changesBefore=h.changes.length
    h.ctrl.dispose()
    ef.reject(new DOMException('Denied','NotAllowedError'))
    const st=await p
    assert.equal(st.state,'off')
    assert.equal(h.toasts.length,0)
    assert.equal(h.changes.length,changesBefore)
  }

  // 5c: dispose while lock is pending, then lock resolves -> unlocks hardware and does not notify.
  {
    const pending=deferred()
    const h=createHarness({fullscreen:true,lockImpl:()=>pending.promise})
    h.ctrl.sync()
    const changesBefore=h.changes.length
    h.ctrl.dispose()
    const unlocksAfterDispose=h.unlocks.length
    assert.ok(unlocksAfterDispose>=1)
    pending.resolve()
    await Promise.resolve();await Promise.resolve()
    assert.equal(h.unlocks.length,unlocksAfterDispose+1)
    assert.equal(h.changes.length,changesBefore)
    assert.equal(h.ctrl.status().state,'off')
  }
})

test('R1(6): synchronous keyboard.lock throw does not leave a settled activeAttempt and subsequent retries work cleanly',async()=>{
  let calls=0
  const second=deferred()
  const h=createHarness({
    fullscreen:true,
    lockImpl:()=>{
      calls++
      if(calls===1)throw new DOMException('Sync block','SecurityError')
      return second.promise
    }
  })
  h.ctrl.sync()
  assert.equal(h.ctrl.status().state,'denied')
  assert.equal(h.locks.length,1)

  // Retry via gesture starts a live pending attempt (not returning a stale settled promise).
  h.ctrl.onGesture()
  assert.equal(h.ctrl.status().state,'locking')
  assert.equal(h.locks.length,2)
  // Concurrent enable awaits the live in-flight attempt instead of starting a 3rd call.
  const en=h.ctrl.enable()
  assert.equal(h.locks.length,2)
  second.resolve()
  const st=await en
  assert.equal(st.state,'locked')
  assert.equal(h.locks.length,2)
})

test('inline store guard button does not inherit 49px height from .armActions button rules',()=>{
  const css=readFileSync(new URL('../dist/iron.css',import.meta.url),'utf8')
  assert.ok(!/\.armActions\s+button\b/.test(css),'must scope .armActions>button so #fpsStoreGuard button does not inherit 49px height')
  assert.match(css,/\.armActions>button\{[^}]*height:49px/)
  assert.match(css,/#fpsGuard button,\.fpsInlineGuard button\{[^}]*height:auto/)
})
