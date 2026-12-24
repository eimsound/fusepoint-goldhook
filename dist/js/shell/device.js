// Phone manners: keep the screen awake, buzz, go full screen, and never zoom,
// scroll or select text by accident. Everything degrades silently.
let lock=null,wanted=false
async function hold(){
  if(!wanted||lock||document.hidden||!navigator.wakeLock)return
  try{lock=await navigator.wakeLock.request('screen');lock.addEventListener('release',()=>{lock=null})}catch{}
}
export function keepAwake(on){wanted=on;if(on)hold();else{lock?.release().catch(()=>{});lock=null}}
export const canBuzz=typeof navigator.vibrate==='function'&&matchMedia('(pointer:coarse)').matches
export function buzz(pattern){if(canBuzz)try{navigator.vibrate(pattern)}catch{}}
const root=document.documentElement
export const canFull=!!(document.fullscreenEnabled||document.webkitFullscreenEnabled)
export const isFull=()=>!!(document.fullscreenElement||document.webkitFullscreenElement)
export async function toggleFull(){
  if(isFull())await(document.exitFullscreen||document.webkitExitFullscreen).call(document)
  else await(root.requestFullscreen||root.webkitRequestFullscreen).call(root,{navigationUI:'hide'})
}
export function guard(){
  const battle=document.getElementById('battle'),phase=document.getElementById('phase'),overlay=document.getElementById('overlay')
  const clock=()=>globalThis.performance?.now?.()??Date.now()
  const live=()=>!battle.hidden&&phase.hidden&&overlay.hidden
  const editable=e=>!!e.target?.closest?.('input,textarea,[contenteditable]')
  const prevent=e=>{
    if(e.cancelable&&live()&&!editable(e))e.preventDefault()
  }
  const options={capture:true,passive:false}
  const dragButtons=2|4|8|16 // right, middle, back and forward
  let dragActive=false,dragEndedAt=-Infinity
  const clearDrag=()=>{dragActive=false;dragEndedAt=-Infinity}
  for(const t of ['contextmenu','auxclick','dblclick','selectstart','dragstart','wheel','touchmove','gesturestart','gesturechange','gestureend'])
    battle.addEventListener(t,prevent,options)
  // Cancel non-primary pointerdown/pointerup at the earliest pointer event;
  // gameplay controllers handle pointer-only streams and chorded buttons.
  battle.addEventListener('pointerdown',e=>{
    if(e.button!==0||(e.buttons&dragButtons)){
      if(live()&&!editable(e))dragActive=true
      prevent(e)
    }
  },options)
  battle.addEventListener('mousedown',e=>{
    if(e.button!==0){
      if(live()&&!editable(e))dragActive=true
      prevent(e)
    }
  },options)
  for(const t of ['pointerup','mouseup'])battle.addEventListener(t,e=>{
    if(e.button!==0){
      if(dragActive){dragActive=false;dragEndedAt=clock()}
      prevent(e)
    }
  },options)
  for(const t of ['pointermove','mousemove'])battle.addEventListener(t,e=>{
    if(e.buttons&dragButtons){
      if(live()&&!editable(e))dragActive=true
      prevent(e)
    }else if(dragActive&&Number.isInteger(e.buttons)){
      dragActive=false;dragEndedAt=clock()
    }
  },options)
  // Complete suppression if a live gameplay non-primary drag crosses outside #battle.
  for(const t of ['pointermove','mousemove'])document.addEventListener(t,e=>{
    if(!dragActive)return
    if(!live()){clearDrag();return}
    if(e.buttons&dragButtons)prevent(e)
    else if(Number.isInteger(e.buttons)){dragActive=false;dragEndedAt=clock()}
  },options)
  for(const t of ['pointerup','mouseup'])document.addEventListener(t,e=>{
    if(!dragActive)return
    if(!live()){clearDrag();return}
    if(e.button!==0){dragActive=false;dragEndedAt=clock();prevent(e)}
  },options)
  for(const t of ['contextmenu','auxclick'])document.addEventListener(t,e=>{
    if(!live()){clearDrag();return}
    if(dragActive||clock()-dragEndedAt<150)prevent(e)
  },options)
  document.addEventListener('pointercancel',clearDrag,true)
  globalThis.addEventListener?.('blur',clearDrag)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clearDrag();hold()})
  // The iOS keyboard leaves the page shifted after it closes.
  document.addEventListener('focusout',()=>setTimeout(()=>scrollTo(0,0),60))
}
