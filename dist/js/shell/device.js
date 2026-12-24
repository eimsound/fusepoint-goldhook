// Phone manners: keep the screen awake, buzz, go full screen, and never zoom,
// scroll or select text by accident. Everything degrades silently.
import {notifySuppressedEvent} from '../play/mouse.js'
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
export async function toggleFull(){
  const doc=globalThis.document,root=doc?.documentElement
  if(!doc||!root)return
  if(isFull())await(doc.exitFullscreen||doc.webkitExitFullscreen).call(doc)
  else await(root.requestFullscreen||root.webkitRequestFullscreen).call(root,{navigationUI:'hide'})
}
export function guard(win=globalThis.window||globalThis){
  const doc=win?.document||globalThis.document
  const battle=doc.getElementById('battle'),phase=doc.getElementById('phase'),overlay=doc.getElementById('overlay')
  const clock=()=>win?.performance?.now?.()??globalThis.performance?.now?.()??Date.now()
  const live=()=>!!battle&&!battle.hidden&&!!phase?.hidden&&!!overlay?.hidden
  const editable=e=>!!(e.target?.closest?.('input,textarea,[contenteditable]')||e.target?.parentElement?.closest?.('input,textarea,[contenteditable]'))
  const inBattle=e=>{
    const target=e.target
    if(!target||!battle)return false
    if(target===battle)return true
    if(typeof battle.contains==='function')return battle.contains(target)
    if(typeof e.composedPath==='function')return e.composedPath().includes(battle)
    return false
  }
  const nonPrimary=e=>Number.isInteger(e.button)&&e.button!==0
  const prevent=e=>{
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

  // Prevent non-gesture defaults inside #battle without blocking gameplay wheel/touch.
  for(const t of ['dblclick','selectstart','dragstart','wheel','touchmove','gesturestart','gesturechange','gestureend'])
    battle.addEventListener(t,prevent,options)
  battle.addEventListener('dragstart',e=>{
    if(live()&&!editable(e))e.stopPropagation()
  })

  // Earliest practical interception for right-drag and secondary gesture signals.
  // - contextmenu/auxclick are never needed by gameplay, so stop immediately at window capture.
  // - Inside #battle pointer/mouse signals keep descending to #field/#battle gameplay controllers
  //   and stop bubbling out of #battle so document/window bubble listeners never see them.
  // - Outside #battle continuation/trailing signals stop immediately at window capture (blocking
  //   later window/document capture and all bubble listeners) and notify gameplay/navigation hooks.
  const handleCapture=e=>{
    if(handled.has(e))return
    handled.add(e)
    const type=e.type,inside=inBattle(e)
    if(!live()){clearDrag();return}
    if(editable(e))return

    if(type==='contextmenu'||type==='auxclick'){
      if(inside||dragActive||trailing()){
        if(e.cancelable)e.preventDefault()
        e.stopImmediatePropagation()
      }
      return
    }

    if(type==='pointerdown'||type==='mousedown'){
      if(inside){
        if(nonPrimary(e)||(e.buttons&dragButtons)){
          dragActive=true
          if(e.cancelable)e.preventDefault()
          suppressed.add(e)
        }
        return
      }
      if(!dragActive){clearDrag();return}
      if(nonPrimary(e)){
        if(e.cancelable)e.preventDefault()
        e.stopImmediatePropagation()
      }
      return
    }

    if(type==='pointermove'||type==='mousemove'){
      if(inside){
        if(e.buttons&dragButtons){
          dragActive=true
          if(e.cancelable)e.preventDefault()
          suppressed.add(e)
        }else if(dragActive&&Number.isInteger(e.buttons)){
          endDrag()
          if(nonPrimary(e)&&e.cancelable)e.preventDefault()
          suppressed.add(e)
        }
        return
      }
      if(!dragActive&&!trailing())return
      if(e.buttons&dragButtons){
        dragActive=true
        if(e.cancelable)e.preventDefault()
        e.stopImmediatePropagation()
        notifySuppressedEvent(doc,e)
      }else if(dragActive&&Number.isInteger(e.buttons)){
        endDrag()
        if(nonPrimary(e)&&e.cancelable)e.preventDefault()
        e.stopImmediatePropagation()
        notifySuppressedEvent(doc,e)
      }
      return
    }

    if(type==='pointerup'||type==='mouseup'){
      if(inside){
        if(nonPrimary(e)){
          if(Number.isInteger(e.buttons)&&(e.buttons&dragButtons))dragActive=true
          else endDrag()
          if(e.cancelable)e.preventDefault()
          suppressed.add(e)
        }else if(dragActive&&Number.isInteger(e.buttons)&&!(e.buttons&dragButtons)){
          endDrag()
        }
        return
      }
      if(!dragActive&&!trailing())return
      if(nonPrimary(e)){
        if(Number.isInteger(e.buttons)&&(e.buttons&dragButtons))dragActive=true
        else endDrag()
        if(e.cancelable)e.preventDefault()
        e.stopImmediatePropagation()
        notifySuppressedEvent(doc,e)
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
