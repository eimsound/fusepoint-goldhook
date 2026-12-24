import {captureMouse,onSuppressedEvent,resetMouseLock} from '../play/mouse.js'

const LOCK_KEYS=/^(Key[WASDQERFJK]|Digit[1-5]|Arrow(Up|Right|Down|Left)|Space|ShiftLeft|ShiftRight|ControlLeft|ControlRight)$/

// One same-document history step per match, including all votes and rounds.
// A normal Back opens pause. Back again is always left to the browser.
export function protectMatch({current,dialog,pause,resume,toast},win=window){
  const {history,navigation,document}=win
  const mouse=win.matchMedia('(any-pointer: fine)')
  const token=Math.random().toString(36).slice(2)
  const own=()=>history.state?.partyMatch===token
  const running=()=>{
    const game=current()
    return game?.state&&game.state.phase!=='result'
  }
  const playing=()=>{
    const game=current(),input=game?.child??game
    return input?.active&&!input.paused&&!input.shopping&&input.phase==='play'&&!dialog()?input:null
  }
  let baseKey,armed=false,triedLock=false,distance=0,recent=-Infinity,rightDown=false,lastX=NaN,lastY=NaN,seenMove=null
  function clearDrag(){distance=0;recent=-Infinity;rightDown=false;lastX=lastY=NaN;seenMove=null}
  function requestLock(input,source){
    if(!input||input.touchMode||!mouse.matches||!(input.fps||input.freeLook)||!input.canvas)return
    if(document.pointerLockElement===input.canvas){triedLock=true;return}
    triedLock=true
    captureMouse(input.canvas,{source,doc:document}).then(ok=>{
      if(!ok&&document.pointerLockElement!==input.canvas)triedLock=false
    })
  }
  // Called on phase changes, resume and exit, never to undo a Back in popstate.
  function sync(){
    clearDrag();triedLock=false
    const input=playing()
    if(input?.canvas)resetMouseLock(input.canvas)
    if(!running()){
      if(armed&&own())history.back()
      armed=false
      return
    }
    if(!armed&&!dialog()&&mouse.matches){
      baseKey=navigation?.currentEntry?.key
      try{
        history.pushState({partyMatch:token},'')
        armed=true
      }catch{} // An embedded page may disallow history changes.
    }
    if(input&&win.navigator?.userActivation?.isActive&&!document.pointerLockElement){
      requestLock(input,'resume')
    }
  }
  win.addEventListener('keydown',e=>{
    if(triedLock||!e.isTrusted||e.repeat||e.ctrlKey||e.metaKey||e.altKey||!LOCK_KEYS.test(e.code))return
    if(e.target?.closest?.('input,textarea,[contenteditable]'))return
    requestLock(playing(),'key')
  })
  document.addEventListener('pointerlockchange',()=>{
    const input=playing()
    if(document.pointerLockElement&&document.pointerLockElement===input?.canvas)triedLock=true
    else if(!document.pointerLockElement)triedLock=false
  })
  win.addEventListener('blur',clearDrag)
  win.addEventListener('pointercancel',clearDrag)
  const seen=new WeakSet()
  const once=fn=>e=>{if(seen.has(e))return;seen.add(e);fn(e)}
  const onPointerDown=once(e=>{
    if(e.pointerType&&e.pointerType!=='mouse')return
    if(e.button!==2)return
    clearDrag();rightDown=true;lastX=e.clientX;lastY=e.clientY
  })
  const onMouseDown=once(e=>{
    if(e.button!==2)return
    if(!rightDown){clearDrag();rightDown=true;lastX=e.clientX;lastY=e.clientY}
  })
  win.addEventListener('pointerdown',onPointerDown,true)
  win.addEventListener('mousedown',onMouseDown,true)
  function stepDrag(e,fromPointer){
    const down=!!(e.buttons&2)
    if(!armed||!playing()){
      if(!down&&rightDown){distance=0;rightDown=false;lastX=lastY=NaN;seenMove=null}
      return
    }
    if(!down){
      if(rightDown){
        if(distance>20)recent=win.performance.now()
        distance=0;rightDown=false;lastX=lastY=NaN;seenMove=null
      }
      return
    }
    if(!rightDown){rightDown=true;distance=0;lastX=e.clientX;lastY=e.clientY;seenMove=null}
    const hasMove=Number.isFinite(e.movementX)||Number.isFinite(e.movementY)
    let dx=hasMove?(Number.isFinite(e.movementX)?e.movementX:0):0
    let dy=hasMove?(Number.isFinite(e.movementY)?e.movementY:0):0
    if(!dx&&!dy&&!document.pointerLockElement&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)&&Number.isFinite(lastX)&&Number.isFinite(lastY)){
      dx=e.clientX-lastX;dy=e.clientY-lastY
    }
    if(Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)){lastX=e.clientX;lastY=e.clientY}
    const now=win.performance.now()
    if(fromPointer){
      seenMove={dx,dy,at:now}
    }else if(seenMove&&seenMove.dx===dx&&seenMove.dy===dy&&now-seenMove.at<32){
      seenMove=null;return
    }else{
      seenMove=null
    }
    distance+=Math.hypot(dx,dy)
    if(distance>20)recent=now
  }
  const onPointerMove=once(e=>{
    if(e.pointerType&&e.pointerType!=='mouse')return
    stepDrag(e,true)
  })
  const onMouseMove=once(e=>{stepDrag(e,false)})
  win.addEventListener('pointermove',onPointerMove,true)
  win.addEventListener('mousemove',onMouseMove,true)
  function endDrag(e){
    if(e.button!==2&&!(rightDown&&Number.isInteger(e.buttons)&&!(e.buttons&2)))return
    if(distance>20&&playing())recent=win.performance.now()
    distance=0;rightDown=false;lastX=lastY=NaN;seenMove=null
  }
  const onPointerUp=once(e=>{if(e.pointerType&&e.pointerType!=='mouse')return;endDrag(e)})
  const onMouseUp=once(endDrag)
  win.addEventListener('pointerup',onPointerUp,true)
  win.addEventListener('mouseup',onMouseUp,true)
  onSuppressedEvent(document,e=>{
    if(e.type==='pointerdown')onPointerDown(e)
    else if(e.type==='mousedown')onMouseDown(e)
    else if(e.type==='pointermove')onPointerMove(e)
    else if(e.type==='mousemove')onMouseMove(e)
    else if(e.type==='pointerup')onPointerUp(e)
    else if(e.type==='mouseup')onMouseUp(e)
  })
  // Only cancel a single traversal to our own menu immediately after a right drag.
  navigation?.addEventListener('navigate',e=>{
    if(!armed||!baseKey||!own()||!playing()||e.navigationType!=='traverse'||!e.userInitiated||
       !e.cancelable||!e.destination.sameDocument||e.destination.key!==baseKey||win.performance.now()-recent>250)return
    e.preventDefault()
    clearDrag()
    toast('已拦下误后退',1100)
  })
  win.addEventListener('popstate',()=>{
    clearDrag()
    if(!running())return
    if(armed&&!own()){
      armed=false
      if(!dialog())pause()
    }else if(!armed&&own()){
      armed=true
      if(dialog()==='pause')resume()
    }
  })
  return sync
}
