// Phone manners: keep the screen awake, buzz, go full screen, and never zoom,
// scroll or select text by accident. Everything degrades silently.
import {hasActiveFpsHandler,notifySuppressedEvent} from '../play/mouse.js'
let lock=null,wanted=false
async function hold(){
  const doc=globalThis.document
  if(!wanted||lock||doc?.hidden||!globalThis.navigator?.wakeLock)return
  try{lock=await navigator.wakeLock.request('screen');lock.addEventListener('release',()=>{lock=null})}catch{}
}
export function keepAwake(on){wanted=on;if(on)hold();else{lock?.release().catch(()=>{});lock=null}}
export const canBuzz=typeof globalThis.navigator?.vibrate==='function'&&!!globalThis.matchMedia?.('(pointer:coarse)')?.matches
export function buzz(pattern){if(canBuzz)try{navigator.vibrate(pattern)}catch{}}
export const canFull=!!(globalThis.document?.fullscreenEnabled||globalThis.document?.webkitFullscreenEnabled)
export const isFull=()=>!!(globalThis.document?.fullscreenElement||globalThis.document?.webkitFullscreenElement)
export async function enterFull(){
  const root=globalThis.document?.documentElement
  if(!root||isFull())return
  await(root.requestFullscreen||root.webkitRequestFullscreen).call(root,{navigationUI:'hide'})
}
export async function toggleFull(){
  const doc=globalThis.document
  if(!doc)return
  if(isFull())await(doc.exitFullscreen||doc.webkitExitFullscreen).call(doc)
  else await enterFull()
}
export function guard(win=globalThis.window||globalThis){
  const doc=win?.document||globalThis.document
  const battle=doc.getElementById('battle'),phase=doc.getElementById('phase'),overlay=doc.getElementById('overlay')
  const clock=()=>win?.performance?.now?.()??globalThis.performance?.now?.()??Date.now()
  const live=()=>!!battle&&!battle.hidden&&!!phase?.hidden&&!!overlay?.hidden
  const closest=(target,sel)=>!!(target?.closest?.(sel)||target?.parentElement?.closest?.(sel))
  const editable=e=>closest(e.target,'input,textarea,[contenteditable]')
  const controlUi=e=>closest(e.target,'[data-act],[data-pad],[data-store],#fpsGuard,#kitBar,#kitPage,#pLens,#noGL,button,a,select')
  const nonMousePointer=e=>!!e.pointerType&&e.pointerType!=='mouse'
  const inBattle=e=>{
    const target=e.target
    if(!target||!battle)return false
    if(target===battle)return true
    if(typeof battle.contains==='function')return battle.contains(target)
    if(typeof e.composedPath==='function')return e.composedPath().includes(battle)
    return false
  }
  const nonPrimary=e=>Number.isInteger(e.button)&&e.button>0
  const prevent=e=>{
    // A scrollable score or equipment sheet owns vertical drags. A second
    // finger or modified wheel still belongs to the browser zoom guard.
    const scroll=e.type==='wheel'?!e.ctrlKey&&!e.metaKey:e.type==='touchmove'&&e.touches?.length===1
    if(scroll&&closest(e.target,'[data-scroll]'))return
    if(e.cancelable&&live()&&!editable(e))e.preventDefault()
  }
  const options={capture:true,passive:false}
  const dragButtons=2|4|8|16 // right, middle, back and forward
  const TRAIL_MS=180
  let dragActive=false,dragEndedAt=-Infinity
  const trailing=()=>clock()-dragEndedAt<TRAIL_MS
  const endDrag=()=>{dragActive=false;dragEndedAt=clock()}
  const clearDrag=()=>{dragActive=false;dragEndedAt=-Infinity}
  const handled=new WeakSet(),suppressed=new WeakSet()
  const stopDirect=(e,notify=true)=>{
    if(e.cancelable)e.preventDefault()
    e.stopImmediatePropagation()
    if(notify)notifySuppressedEvent(doc,e)
  }

  // Prevent non-gesture defaults inside #battle without blocking gameplay wheel/touch.
  for(const t of ['dblclick','selectstart','dragstart','wheel','touchmove','gesturestart','gesturechange','gestureend'])
    battle.addEventListener(t,prevent,options)
  battle.addEventListener('dragstart',e=>{
    if(live()&&!editable(e))e.stopPropagation()
  })

  // Earliest practical interception for right-drag and secondary gesture signals.
  // - contextmenu/auxclick are never needed by canvas gameplay, so stop immediately at window capture.
  // - During active live FPS canvas gameplay, secondary drag signals (pointer + mouse compatibility,
  //   including chords and left-release while right is held) stop immediately at window capture
  //   before document capture listeners and route directly to active Battle + protectMatch hooks.
  // - When no active FPS handler is mounted (other party modes / Gold Hook / standalone), inside #battle
  //   keeps normal DOM dispatch and stops bubbling out of #battle.
  // - Outside #battle continuation/trailing signals stop immediately at window capture and notify hooks.
  const handleCapture=e=>{
    if(handled.has(e))return
    handled.add(e)
    const type=e.type,inside=inBattle(e)
    if(!live()){clearDrag();return}
    if(editable(e))return
    if(nonMousePointer(e))return

    const direct=hasActiveFpsHandler(doc)
    const onControl=inside&&controlUi(e)

    if(type==='contextmenu'||type==='auxclick'){
      if(dragActive||trailing()||(inside&&!onControl)){
        stopDirect(e,false)
      }
      return
    }

    if(type==='pointerdown'||type==='mousedown'){
      if(inside){
        if(onControl&&!dragActive){clearDrag();return}
        if(nonPrimary(e)||(e.buttons&dragButtons)){
          dragActive=true
          if(direct)stopDirect(e,true)
          else{
            if(e.cancelable)e.preventDefault()
            suppressed.add(e)
          }
        }
        return
      }
      if(!dragActive){clearDrag();return}
      if(nonPrimary(e)||(e.buttons&dragButtons)){
        stopDirect(e,direct)
      }
      return
    }

    if(type==='pointermove'||type==='mousemove'){
      if(inside){
        if(onControl&&!dragActive&&!(trailing()&&nonPrimary(e)))return
        if(e.buttons&dragButtons){
          dragActive=true
          if(direct)stopDirect(e,true)
          else{
            if(e.cancelable)e.preventDefault()
            suppressed.add(e)
          }
        }else if((dragActive||trailing()&&nonPrimary(e))&&Number.isInteger(e.buttons)){
          endDrag()
          if(direct)stopDirect(e,true)
          else{
            if(nonPrimary(e)&&e.cancelable)e.preventDefault()
            suppressed.add(e)
          }
        }
        return
      }
      if(!dragActive&&!trailing())return
      if(e.buttons&dragButtons){
        dragActive=true
        stopDirect(e,true)
      }else if((dragActive||trailing()&&nonPrimary(e))&&Number.isInteger(e.buttons)){
        endDrag()
        stopDirect(e,true)
      }
      return
    }

    if(type==='pointerup'||type==='mouseup'){
      const stillDragging=!!(Number.isInteger(e.buttons)&&(e.buttons&dragButtons))
      if(inside){
        if(onControl&&!dragActive&&!trailing())return
        if(nonPrimary(e)){
          if(stillDragging)dragActive=true
          else endDrag()
          if(direct)stopDirect(e,true)
          else{
            if(e.cancelable)e.preventDefault()
            suppressed.add(e)
          }
        }else if(dragActive){
          if(stillDragging){
            if(direct)stopDirect(e,true)
            else{
              if(e.cancelable)e.preventDefault()
              suppressed.add(e)
            }
          }else if(Number.isInteger(e.buttons)){
            endDrag()
          }
        }
        return
      }
      if(!dragActive&&!trailing())return
      if(nonPrimary(e)){
        if(stillDragging)dragActive=true
        else endDrag()
        stopDirect(e,true)
      }else if(dragActive&&stillDragging){
        stopDirect(e,true)
      }
    }
  }

  const dragTypes=['contextmenu','auxclick','pointerdown','mousedown','pointermove','mousemove','pointerup','mouseup']
  const battleStopTypes=['pointerdown','mousedown','pointermove','mousemove','pointerup','mouseup']
  const stopBubble=e=>{if(suppressed.has(e))e.stopPropagation()}
  for(const t of dragTypes){
    win?.addEventListener?.(t,handleCapture,options)
    doc.addEventListener(t,handleCapture,options)
    battle.addEventListener(t,handleCapture,options)
  }
  for(const t of battleStopTypes)battle.addEventListener(t,stopBubble)

  win?.addEventListener?.('pointercancel',clearDrag,true)
  doc.addEventListener('pointercancel',clearDrag,true)
  win?.addEventListener?.('blur',clearDrag)
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)clearDrag();hold()})
  // The iOS keyboard leaves the page shifted after it closes.
  doc.addEventListener('focusout',()=>setTimeout(()=>win?.scrollTo?.(0,0),60))
}
