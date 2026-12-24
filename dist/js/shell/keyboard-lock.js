import {captureMouse} from '../play/mouse.js'

// Minimal explicit FPS key list susceptible to Ctrl+<key> browser chords.
// Never pass an empty list (all keys) and never lock Escape.
export const FPS_LOCK_KEYS=Object.freeze([
  'KeyW','KeyA','KeyS','KeyD',
  'KeyR','KeyE','KeyF','KeyG','KeyQ','KeyJ','KeyK',
  'Digit1','Digit2','Digit3','Digit4','Digit5'
])

// Real Keyboard Lock lifecycle for desktop FPS (classic CS, hex shooter, relay FPS).
// Keyboard Lock only takes effect in JS-requested fullscreen on supporting secure contexts.
export function protectFpsKeys({current,dialog,enterFull,onChange,toast},win=window){
  const doc=win.document
  const fine=()=>win.matchMedia?win.matchMedia('(any-pointer: fine)').matches:true
  const isFull=()=>!!(doc.fullscreenElement||doc.webkitFullscreenElement)
  const canFull=()=>!!(doc.fullscreenEnabled||doc.webkitFullscreenEnabled)
  const keyboard=()=>win.navigator?.keyboard
  const hasLockApi=()=>!!(keyboard()&&typeof keyboard().lock==='function'&&typeof keyboard().unlock==='function')
  const fpsController=()=>{
    const game=current(),input=game?.child??game
    if(!input||!input.active||!(input.fps||input.state?.mode==='fuse'))return null
    if(input.touchMode||!fine())return null
    if(input.phase==='result'||game?.state?.phase==='result')return null
    return input
  }
  const activePlay=()=>{
    const input=fpsController()
    if(!input)return null
    if(doc.hidden||input.paused||input.shopping||dialog()||input.phase!=='play')return null
    return input
  }

  let gen=0,lockSeq=0,enableSeq=0,fsGen=0,sessionGen=0,sessionInput=null
  let lockState='idle',denyReason='',held=false,unclaimedLock=false,gestureRetried=false,lastKey='',activeAttempt=null,disposed=false

  function trackSession(){
    const input=fpsController()
    if(input!==sessionInput){
      sessionInput=input
      sessionGen++
    }
    return input
  }

  function unlockHardware(){
    if(!hasLockApi())return
    try{keyboard().unlock()}catch{}
  }

  function release(clearDeny=false){
    gen++
    activeAttempt=null
    const had=held||unclaimedLock||lockState==='locked'||lockState==='locking'
    held=false
    unclaimedLock=false
    if(clearDeny){denyReason='';gestureRetried=false;lockState='idle'}
    else if(lockState!=='denied')lockState='idle'
    if(had)unlockHardware()
  }

  function status(){
    if(disposed)return {state:'off',reason:'',fullscreen:isFull(),supported:false,canEnable:false}
    const input=fpsController()
    if(!input)return {state:'off',reason:'',fullscreen:isFull(),supported:false,canEnable:false}
    if(!win.isSecureContext)return {state:'insecure',reason:'insecure',fullscreen:isFull(),supported:false,canEnable:false}
    if(!hasLockApi()||!canFull())return {state:'unsupported',reason:'unsupported',fullscreen:isFull(),supported:false,canEnable:false}
    const full=isFull()
    if(lockState==='denied')return {state:'denied',reason:denyReason||'keyboard',fullscreen:full,supported:true,canEnable:true}
    if(!full)return {state:'windowed',reason:'windowed',fullscreen:false,supported:true,canEnable:true}
    if(!activePlay())return {state:'ready',reason:'',fullscreen:true,supported:true,canEnable:false}
    if(lockState==='locked')return {state:'locked',reason:'',fullscreen:true,supported:true,canEnable:false}
    if(lockState==='locking')return {state:'locking',reason:'',fullscreen:true,supported:true,canEnable:false}
    return {state:'ready',reason:'',fullscreen:true,supported:true,canEnable:false}
  }

  function notify(force=false){
    const s=status()
    if(disposed)return s
    const key=`${s.state}:${s.reason}:${s.fullscreen}:${!!activePlay()}`
    if(!force&&key===lastKey)return s
    lastKey=key
    onChange?.(s)
    return s
  }

  function acquire(){
    if(disposed)return Promise.resolve(false)
    trackSession()
    const startInput=activePlay()
    if(!startInput||!isFull()||!win.isSecureContext||!hasLockApi()||!canFull()){
      release()
      notify()
      return Promise.resolve(false)
    }
    if(lockState==='locking'&&activeAttempt)return activeAttempt
    if(lockState==='locked')return Promise.resolve(true)
    const token=++gen
    lockSeq++
    lockState='locking';held=true;denyReason=''
    let pending
    try{
      pending=keyboard().lock([...FPS_LOCK_KEYS])
    }catch{
      if(disposed||token!==gen)return Promise.resolve(false)
      held=false
      if(unclaimedLock){unclaimedLock=false;unlockHardware()}
      if(activePlay()===startInput&&isFull()){
        lockState='denied';denyReason='keyboard'
      }else{
        lockState='idle';denyReason=''
      }
      notify()
      return Promise.resolve(false)
    }
    let settled=false
    const run=(async()=>{
      try{
        await pending
        if(disposed){
          unclaimedLock=false
          unlockHardware()
          return false
        }
        if(token!==gen){
          if(lockState==='locked')return false
          if(lockState==='locking'){unclaimedLock=true;return false}
          unclaimedLock=false
          unlockHardware()
          return false
        }
        if(activePlay()!==startInput||!isFull()){
          held=false;unclaimedLock=false
          if(lockState==='locking')lockState='idle'
          unlockHardware()
          notify()
          return false
        }
        lockState='locked';held=true;unclaimedLock=false
        notify()
        return true
      }catch{
        if(disposed||token!==gen)return false
        held=false
        if(unclaimedLock){unclaimedLock=false;unlockHardware()}
        if(activePlay()===startInput&&isFull()){
          lockState='denied';denyReason='keyboard'
        }else{
          lockState='idle';denyReason=''
        }
        notify()
        return false
      }finally{
        settled=true
        if(activeAttempt===run)activeAttempt=null
      }
    })()
    if(!settled&&token===gen&&!disposed)activeAttempt=run
    if(!disposed&&token===gen&&lockState==='locking')notify()
    return run
  }

  function sync(forceNotify=false){
    if(disposed)return status()
    const input=trackSession()
    if(!input){
      release(true)
      return notify(forceNotify)
    }
    if(!win.isSecureContext||!hasLockApi()||!canFull()){
      release(true)
      return notify(forceNotify)
    }
    const play=activePlay()
    if(!play||!isFull()){
      release(false)
      return notify(forceNotify)
    }
    if(lockState==='locked'||lockState==='locking'||lockState==='denied'){
      return notify(forceNotify)
    }
    void acquire()
    return status()
  }

  async function enable(){
    if(disposed)return status()
    const startInput=trackSession()
    if(!startInput)return notify(true)
    if(!win.isSecureContext){
      toast?.('当前不是 HTTPS 或 localhost，浏览器禁止锁定 Ctrl+W',3200)
      return notify(true)
    }
    if(!hasLockApi()||!canFull()){
      toast?.('当前浏览器不支持键盘锁，全屏下 Ctrl+W 仍可能关闭标签页',3200)
      return notify(true)
    }
    const myEnable=++enableSeq
    const mySession=sessionGen
    const startFsGen=fsGen
    const stale=()=>disposed||myEnable!==enableSeq||mySession!==sessionGen||trackSession()!==startInput

    denyReason='';gestureRetried=false
    if(lockState==='denied')lockState='idle'
    let enteredHere=false
    const lockSeqBefore=lockSeq
    if(!isFull()){
      enteredHere=true
      try{
        await enterFull()
      }catch{
        if(stale())return status()
        if(isFull()){
          if(lockState==='idle'&&activePlay()===startInput)void acquire()
          return notify(true)
        }
        if(fsGen!==startFsGen)return status()
        release(false)
        lockState='denied';denyReason='fullscreen'
        notify(true)
        toast?.('未能进入全屏，窗口模式下 Ctrl+W 仍可能关闭标签页',3200)
        return status()
      }
      if(stale())return status()
    }
    if(!isFull()){
      if(fsGen!==startFsGen)return status()
      release(false)
      lockState='denied';denyReason='fullscreen'
      notify(true)
      return status()
    }
    const play=activePlay()
    if(!play||play!==startInput){
      release(true)
      return notify(true)
    }
    let ok=false,attemptToken=0
    if(enteredHere&&lockSeq>lockSeqBefore){
      attemptToken=gen
      if(lockState==='locked')ok=true
      else if(lockState==='locking'&&activeAttempt)ok=await activeAttempt
      else if(lockState==='denied')ok=false
      else{const p=acquire();attemptToken=gen;ok=await p}
    }else{
      const p=acquire()
      attemptToken=gen
      ok=await p
    }
    if(stale())return status()
    if(ok&&attemptToken===gen&&activePlay()===play&&isFull()&&!doc.pointerLockElement){
      captureMouse(play.canvas,{doc,source:'pointer'})
    }else if(!ok&&attemptToken===gen&&lockState==='denied'&&denyReason==='keyboard'){
      toast?.('按键锁未获授权，Ctrl+W 仍可能关闭标签页',3200)
    }
    return status()
  }

  function onGesture(){
    if(disposed)return
    trackSession()
    const play=activePlay()
    if(!play||!isFull()||!win.isSecureContext||!hasLockApi()||!canFull())return
    if(lockState==='idle'){
      void acquire()
    }else if(lockState==='denied'&&!gestureRetried){
      gestureRetried=true
      void acquire()
    }
  }

  const onFullscreen=()=>{
    if(disposed)return
    fsGen++
    trackSession()
    if(!isFull()){
      release(true)
      notify(true)
      return
    }
    if(lockState==='denied')release(true)
    sync(true)
  }
  const onVisibility=()=>{
    if(disposed)return
    trackSession()
    if(doc.hidden){
      release(false)
      notify(true)
    }else{
      sync(true)
    }
  }
  const onPageHide=()=>{
    if(disposed)return
    sessionGen++;enableSeq++
    release(true)
    notify()
  }

  doc.addEventListener('fullscreenchange',onFullscreen)
  doc.addEventListener('webkitfullscreenchange',onFullscreen)
  doc.addEventListener('visibilitychange',onVisibility)
  win.addEventListener('pagehide',onPageHide)

  function dispose(){
    if(disposed)return
    disposed=true
    sessionGen++;enableSeq++
    release(true)
    doc.removeEventListener('fullscreenchange',onFullscreen)
    doc.removeEventListener('webkitfullscreenchange',onFullscreen)
    doc.removeEventListener('visibilitychange',onVisibility)
    win.removeEventListener('pagehide',onPageHide)
  }

  return {
    sync,enable,onGesture,
    release:()=>{
      if(disposed)return
      sessionGen++;enableSeq++
      release(true)
      notify(true)
    },
    status,dispose
  }
}
