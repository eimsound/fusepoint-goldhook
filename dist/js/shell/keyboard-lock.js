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

  let gen=0,lockState='idle',denyReason='',held=false,gestureRetried=false,lastKey='',activeAttempt=null

  function unlockHardware(){
    if(!hasLockApi())return
    try{keyboard().unlock()}catch{}
  }

  function release(clearDeny=false){
    gen++
    activeAttempt=null
    const had=held||lockState==='locked'||lockState==='locking'
    held=false
    if(clearDeny){denyReason='';gestureRetried=false;lockState='idle'}
    else if(lockState!=='denied')lockState='idle'
    if(had)unlockHardware()
  }

  function status(){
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
    const key=`${s.state}:${s.reason}:${s.fullscreen}:${!!activePlay()}`
    if(!force&&key===lastKey)return s
    lastKey=key
    onChange?.(s)
    return s
  }

  function acquire(){
    if(!activePlay()||!isFull()||!win.isSecureContext||!hasLockApi()||!canFull()){
      release()
      notify()
      return Promise.resolve(false)
    }
    if(lockState==='locking'&&activeAttempt)return activeAttempt
    if(lockState==='locked')return Promise.resolve(true)
    const token=++gen
    lockState='locking';held=true;denyReason=''
    notify()
    const run=(async()=>{
      let pending
      try{
        pending=keyboard().lock([...FPS_LOCK_KEYS])
      }catch{
        if(token!==gen)return false
        held=false;lockState='denied';denyReason='keyboard'
        notify()
        return false
      }
      try{
        await pending
        if(token!==gen||!activePlay()||!isFull()){
          unlockHardware()
          if(token===gen){held=false;if(lockState==='locking')lockState='idle';notify()}
          return false
        }
        lockState='locked';held=true
        notify()
        return true
      }catch{
        if(token!==gen)return false
        held=false;lockState='denied';denyReason='keyboard'
        notify()
        return false
      }finally{
        if(activeAttempt===run)activeAttempt=null
      }
    })()
    activeAttempt=run
    return run
  }

  function sync(forceNotify=false){
    const input=fpsController()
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
    const input=fpsController()
    if(!input)return notify(true)
    if(!win.isSecureContext){
      toast?.('当前不是 HTTPS 或 localhost，浏览器禁止锁定 Ctrl+W',3200)
      return notify(true)
    }
    if(!hasLockApi()||!canFull()){
      toast?.('当前浏览器不支持键盘锁，全屏下 Ctrl+W 仍可能关闭标签页',3200)
      return notify(true)
    }
    denyReason='';gestureRetried=false
    if(!isFull()){
      try{
        await enterFull()
      }catch{
        release()
        lockState='denied';denyReason='fullscreen'
        notify(true)
        toast?.('未能进入全屏，窗口模式下 Ctrl+W 仍可能关闭标签页',3200)
        return status()
      }
    }
    if(!isFull()){
      release()
      lockState='denied';denyReason='fullscreen'
      notify(true)
      return status()
    }
    const play=activePlay()
    if(!play){
      release(true)
      return notify(true)
    }
    const ok=await acquire()
    if(ok&&activePlay()===play&&!doc.pointerLockElement){
      captureMouse(play.canvas,doc)
    }else if(!ok&&lockState==='denied'){
      toast?.('按键锁未获授权，Ctrl+W 仍可能关闭标签页',3200)
    }
    return status()
  }

  function onGesture(){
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
    if(!isFull()){
      release(true)
      notify(true)
      return
    }
    if(lockState==='denied')release(true)
    sync(true)
  }
  const onVisibility=()=>{
    if(doc.hidden){
      release(false)
      notify(true)
    }else{
      sync(true)
    }
  }
  const onPageHide=()=>{release(true);notify()}

  doc.addEventListener('fullscreenchange',onFullscreen)
  doc.addEventListener('webkitfullscreenchange',onFullscreen)
  doc.addEventListener('visibilitychange',onVisibility)
  win.addEventListener('pagehide',onPageHide)

  function dispose(){
    release(true)
    doc.removeEventListener('fullscreenchange',onFullscreen)
    doc.removeEventListener('webkitfullscreenchange',onFullscreen)
    doc.removeEventListener('visibilitychange',onVisibility)
    win.removeEventListener('pagehide',onPageHide)
  }

  return {sync,enable,onGesture,release:()=>{release(true);notify(true)},status,dispose}
}
