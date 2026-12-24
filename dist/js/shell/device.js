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
export async function enterFull(){
  if(isFull())return
  await(root.requestFullscreen||root.webkitRequestFullscreen).call(root,{navigationUI:'hide'})
}
export async function toggleFull(){
  if(isFull())await(document.exitFullscreen||document.webkitExitFullscreen).call(document)
  else await enterFull()
}
export function guard(){
  const battle=document.getElementById('battle'),phase=document.getElementById('phase'),overlay=document.getElementById('overlay')
  // Keep pointerdown intact. Cancelling it suppresses the mouse events used for
  // firing and dashing together. Only cancel the browser's own action.
  const prevent=e=>{
    if(e.cancelable&&!battle.hidden&&phase.hidden&&overlay.hidden&&!e.target.closest?.('input,textarea,[contenteditable]'))e.preventDefault()
  }
  const options={capture:true,passive:false}
  for(const t of ['contextmenu','auxclick','dblclick','selectstart','dragstart','wheel','touchmove','gesturestart','gesturechange','gestureend'])
    battle.addEventListener(t,prevent,options)
  for(const t of ['mousedown','mouseup'])battle.addEventListener(t,e=>{if(e.button!==0)prevent(e)},options)
  const dragButtons=2|4|8|16 // right, middle, back and forward
  for(const t of ['pointermove','mousemove'])battle.addEventListener(t,e=>{if(e.buttons&dragButtons)prevent(e)},options)
  document.addEventListener('visibilitychange',hold)
  // The iOS keyboard leaves the page shifted after it closes.
  document.addEventListener('focusout',()=>setTimeout(()=>scrollTo(0,0),60))
}
