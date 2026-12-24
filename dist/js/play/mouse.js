// Pointer lock lifecycle and mouse pointer/compatibility-event stream handling.
// Prioritizes true pointer lock without competing with permission prompts, and
// keeps right-button gameplay intact when pointerdown is cancelled to suppress
// browser gestures (which suppresses compatibility mousedown/mousemove/mouseup).
const lockStates=new WeakMap()
const watchedDocs=new WeakSet()
const lastRequestedByDoc=new WeakMap()
const suppressedByDoc=new WeakMap()
const fpsHandlersByDoc=new WeakMap()
const clock=()=>globalThis.performance?.now?.()??Date.now()

export function registerFpsHandler(doc,isActive){
  if(!doc||typeof isActive!=='function')return ()=>{}
  let set=fpsHandlersByDoc.get(doc)
  if(!set){
    set=new Set()
    fpsHandlersByDoc.set(doc,set)
  }
  set.add(isActive)
  return ()=>set.delete(isActive)
}

export function hasActiveFpsHandler(doc){
  const set=doc&&fpsHandlersByDoc.get(doc)
  if(!set)return false
  for(const fn of set)if(fn())return true
  return false
}

export function onSuppressedEvent(doc,fn){
  if(!doc||typeof fn!=='function')return ()=>{}
  let set=suppressedByDoc.get(doc)
  if(!set){
    set=new Set()
    suppressedByDoc.set(doc,set)
  }
  set.add(fn)
  return ()=>set.delete(fn)
}

export function notifySuppressedEvent(doc,e){
  const set=doc&&suppressedByDoc.get(doc)
  if(!set)return
  for(const fn of set)fn(e)
}

function stateFor(canvas){
  let s=lockStates.get(canvas)
  if(!s){
    s={pending:false,rawUnsupported:false,denied:false,blockedUntil:0,keyBlockedUntil:0,programmaticExit:false}
    lockStates.set(canvas,s)
  }
  return s
}

function watchDoc(doc){
  if(!doc||watchedDocs.has(doc))return
  watchedDocs.add(doc)
  let lockedCanvas=null
  doc.addEventListener('pointerlockchange',()=>{
    const el=doc.pointerLockElement||null
    if(el){
      const s=lockStates.get(el)
      if(s){
        s.pending=false;s.denied=false;s.blockedUntil=0;s.keyBlockedUntil=0;s.programmaticExit=false
      }
      lockedCanvas=el
      return
    }
    if(lockedCanvas){
      const s=lockStates.get(lockedCanvas)
      if(s){
        s.pending=false
        // Chromium enforces a ~1.25s cooldown after an Escape exit; keep passive
        // key reacquisition quiet during that window while still allowing clicks.
        if(!s.programmaticExit)s.keyBlockedUntil=Math.max(s.keyBlockedUntil,clock()+1400)
        s.programmaticExit=false
      }
      lockedCanvas=null
    }
  })
  doc.addEventListener('pointerlockerror',()=>{
    const last=lastRequestedByDoc.get(doc),t=clock()
    if(!last||t-last.at>600)return
    const s=stateFor(last.canvas)
    s.pending=false
    if(last.source==='pointer')s.blockedUntil=Math.max(s.blockedUntil,t+500)
    else s.keyBlockedUntil=Math.max(s.keyBlockedUntil,t+1500)
  })
}

export function releaseMouse(canvas,doc=canvas?.ownerDocument||globalThis.document){
  if(!doc||doc.pointerLockElement!==canvas)return
  const s=canvas&&lockStates.get(canvas)
  if(s)s.programmaticExit=true
  doc.exitPointerLock?.()
}

export function resetMouseLock(canvas){
  const s=canvas&&lockStates.get(canvas)
  if(s&&!s.denied)s.keyBlockedUntil=0
}

// Ask for unaccelerated deltas where supported. Older browsers either ignore
// the option or reject it, and some return void instead of a Promise.
export async function captureMouse(canvas,{source='pointer',doc=canvas?.ownerDocument||globalThis.document}={}){
  if(!canvas?.requestPointerLock||!doc)return false
  watchDoc(doc)
  if(doc.pointerLockElement===canvas)return true
  if(doc.pointerLockElement||doc.hidden)return false
  const s=stateFor(canvas),t=clock()
  if(s.pending)return false
  if(source!=='pointer'){
    if(s.denied||t<s.keyBlockedUntil||t<s.blockedUntil)return false
  }else if(t<s.blockedUntil){
    return false
  }
  const attempt=async raw=>{
    const res=raw?canvas.requestPointerLock({unadjustedMovement:true}):canvas.requestPointerLock()
    if(res&&typeof res.then==='function'){
      s.pending=true
      try{await res}finally{s.pending=false}
    }
  }
  lastRequestedByDoc.set(doc,{canvas,source,at:t})
  try{
    await attempt(!s.rawUnsupported)
    return true
  }catch(err){
    if(doc.pointerLockElement===canvas)return true
    if(!s.rawUnsupported&&['NotSupportedError','TypeError'].includes(err?.name)){
      s.rawUnsupported=true
      try{
        await attempt(false)
        return true
      }catch(retryErr){
        err=retryErr
      }
    }
    const failAt=clock(),name=err?.name
    if(name==='NotAllowedError'){
      if(source==='pointer'){
        s.denied=true;s.blockedUntil=failAt+3000;s.keyBlockedUntil=Infinity
      }else{
        // Some browsers do not accept keydown/resume as pointer-lock activation;
        // stop passive retries without blocking explicit canvas presses.
        s.keyBlockedUntil=Infinity
      }
    }else if(source==='pointer'){
      s.blockedUntil=failAt+400
      s.keyBlockedUntil=Math.max(s.keyBlockedUntil,failAt+1500)
    }else{
      s.keyBlockedUntil=Math.max(s.keyBlockedUntil,failAt+1500)
    }
    return false
  }
}

// Unified mouse stream for gameplay controllers: handles pointer-only streams
// (when pointerdown is cancelled), compatibility mouse events, two-button chords
// in either order, right-drag pointer capture across boundaries, and locked
// relative movement deduplication.
export function createMouseControl({el,canvas,doc=canvas?.ownerDocument||globalThis.document,playing,wantsLock,ignore,onButton,onMove}){
  watchDoc(doc)
  let left=false,right=false,active=false,captureId=null,seenLocked=null

  const setButton=(button,down)=>{
    if(button===0){
      if(left===down)return
      left=down;onButton(0,down)
    }else if(button===2){
      if(right===down)return
      right=down;onButton(2,down)
    }
  }

  const capture=id=>{
    if(id==null||captureId===id||doc.pointerLockElement===canvas||typeof el.setPointerCapture!=='function')return
    try{el.setPointerCapture(id);captureId=id}catch{}
  }

  const uncapture=(id=captureId)=>{
    if(captureId==null||id==null||captureId!==id)return
    captureId=null
    if(typeof el.releasePointerCapture!=='function')return
    try{if(!el.hasPointerCapture||el.hasPointerCapture(id))el.releasePointerCapture(id)}catch{}
  }

  const clear=()=>{
    seenLocked=null;active=false;uncapture()
    setButton(0,false);setButton(2,false)
  }

  const syncButtons=(buttons,pointerId)=>{
    if(!Number.isInteger(buttons))return
    const hasLeft=!!(buttons&1),hasRight=!!(buttons&2)
    // Only synthesize chord presses (0 -> 1) during an active playfield press,
    // so dragging into the canvas from HUD/outside never fires or scopes.
    if(active){
      if(hasLeft&&!left)setButton(0,true)
      if(hasRight){
        const joined=!right
        if(joined)setButton(2,true)
        if(!doc.pointerLockElement){
          if(captureId==null)capture(pointerId)
          if(joined&&wantsLock())captureMouse(canvas,{source:'pointer',doc})
        }
      }
    }
    if(!hasLeft&&left)setButton(0,false)
    if(!hasRight&&right)setButton(2,false)
    if(!hasLeft&&!hasRight){
      active=false
      if(captureId!=null&&(pointerId==null||pointerId===captureId))uncapture()
    }else if(!hasRight&&captureId!=null&&(pointerId==null||pointerId===captureId)){
      uncapture()
    }
  }

  return {
    clear,
    onPointerDown(e){
      if(!playing()||ignore(e.target))return
      if(e.button!==0&&e.button!==2)return
      seenLocked=null;active=true
      setButton(e.button,true)
      if(!doc.pointerLockElement){
        if(e.button===2)capture(e.pointerId)
        if(wantsLock())captureMouse(canvas,{source:'pointer',doc})
      }
    },
    onMouseDown(e){
      if(!playing()||ignore(e.target))return
      if(e.button!==0&&e.button!==2)return
      seenLocked=null;active=true
      const joinedRight=e.button===2&&!right
      setButton(e.button,true)
      if(joinedRight&&!doc.pointerLockElement&&wantsLock())captureMouse(canvas,{source:'pointer',doc})
    },
    onPointerMove(e){
      if(!playing())return
      syncButtons(e.buttons,e.pointerId)
      const locked=doc.pointerLockElement===canvas
      if(locked){
        const dx=Number.isFinite(e.movementX)?e.movementX:0
        const dy=Number.isFinite(e.movementY)?e.movementY:0
        if(dx||dy){
          seenLocked={dx,dy,at:clock()}
          onMove(e,true,false)
        }
        return
      }
      seenLocked=null
      const captured=(captureId!=null&&captureId===e.pointerId)||(active&&!!(e.buttons&3))
      onMove(e,false,captured)
    },
    onLockedMouseMove(e){
      if(!playing()||doc.pointerLockElement!==canvas)return
      const dx=Number.isFinite(e.movementX)?e.movementX:0
      const dy=Number.isFinite(e.movementY)?e.movementY:0
      if(seenLocked&&seenLocked.dx===dx&&seenLocked.dy===dy&&clock()-seenLocked.at<32){
        seenLocked=null;return
      }
      seenLocked=null
      onMove(e,true,false)
    },
    onPointerUp(e){
      seenLocked=null
      if(e.button===0||e.button===2)setButton(e.button,false)
      if(Number.isInteger(e.buttons)){
        if(!(e.buttons&1))setButton(0,false)
        if(!(e.buttons&2))setButton(2,false)
      }
      const match=e.pointerId==null||captureId===e.pointerId
      if(!left&&!right){active=false;if(match)uncapture()}
      else if(!right&&match)uncapture()
    },
    onMouseUp(e){
      seenLocked=null
      if(e.button===0||e.button===2)setButton(e.button,false)
      if(!left&&!right){active=false;uncapture()}
      else if(!right)uncapture()
    },
    onExternalRelease(e){
      if(e.type==='pointerup'){this.onPointerUp(e);return}
      if(e.type==='mouseup'){this.onMouseUp(e);return}
      if(e.type==='pointermove'&&Number.isInteger(e.buttons)){
        seenLocked=null
        if(!(e.buttons&1))setButton(0,false)
        if(!(e.buttons&2))setButton(2,false)
        const match=e.pointerId==null||captureId===e.pointerId
        if(!left&&!right){active=false;if(match)uncapture()}
        else if(!right&&match)uncapture()
      }
    },
    onPointerCancel(){clear()},
    onLostPointerCapture(e){
      if(captureId===e.pointerId)captureId=null
      // Entering pointer lock releases pointer capture; keep held buttons intact.
      if(doc.pointerLockElement!==canvas&&Number.isInteger(e.buttons)){
        if(!(e.buttons&1))setButton(0,false)
        if(!(e.buttons&2))setButton(2,false)
        if(!left&&!right)active=false
      }
    },
    onPointerLockChange(){
      seenLocked=null
      if(doc.pointerLockElement===canvas)uncapture()
      else clear()
    }
  }
}
