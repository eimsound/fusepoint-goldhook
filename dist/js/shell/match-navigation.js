import {captureMouse} from '../play/mouse.js'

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
    return input?.active&&!input.paused&&input.phase==='play'&&!dialog()?input:null
  }
  let baseKey,armed=false,triedLock=false,distance=0,recent=-Infinity
  function clearDrag(){distance=0;recent=-Infinity}
  // Called on phase changes, resume and exit, never to undo a Back in popstate.
  function sync(){
    clearDrag();triedLock=false
    if(!running()){
      if(armed&&own())history.back()
      armed=false
      return
    }
    if(armed||dialog()||!mouse.matches)return
    baseKey=navigation?.currentEntry?.key
    try{
      history.pushState({partyMatch:token},'')
      armed=true
    }catch{} // An embedded page may disallow history changes.
  }
  win.addEventListener('keydown',e=>{
    if(triedLock||!e.isTrusted||e.repeat||e.ctrlKey||e.metaKey||e.altKey||!/^Key[WASD]$/.test(e.code))return
    const input=playing()
    if(!input||input.touchMode||!mouse.matches||!(input.fps||input.freeLook))return
    triedLock=true
    captureMouse(input.canvas)
  })
  document.addEventListener('pointerlockchange',()=>{
    if(document.pointerLockElement&&document.pointerLockElement===playing()?.canvas)triedLock=true
  })
  win.addEventListener('blur',clearDrag)
  win.addEventListener('pointercancel',clearDrag)
  win.addEventListener('mousedown',e=>{if(e.button===2)clearDrag()},true)
  win.addEventListener('mousemove',e=>{
    if(!(e.buttons&2)||!armed||!playing())return
    distance+=Math.hypot(e.movementX,e.movementY)
    if(distance>20)recent=win.performance.now()
  },true)
  win.addEventListener('mouseup',e=>{
    if(e.button!==2)return
    if(distance>20&&playing())recent=win.performance.now()
    distance=0
  },true)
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
