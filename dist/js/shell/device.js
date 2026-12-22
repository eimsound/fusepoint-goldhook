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
const typing=e=>e.target.closest?.('input')
export function guard(){
  const stop=e=>e.preventDefault()
  for(const t of ['gesturestart','gesturechange','gestureend'])document.addEventListener(t,stop,{passive:false})
  document.addEventListener('touchmove',e=>{if(e.touches.length>1)e.preventDefault()},{passive:false})
  document.addEventListener('dblclick',e=>{if(!typing(e))e.preventDefault()},{passive:false})
  for(const t of ['selectstart','contextmenu','dragstart'])document.addEventListener(t,e=>{if(!typing(e))e.preventDefault()})
  document.addEventListener('visibilitychange',hold)
  // The iOS keyboard leaves the page shifted after it closes.
  document.addEventListener('focusout',()=>setTimeout(()=>scrollTo(0,0),60))
}
