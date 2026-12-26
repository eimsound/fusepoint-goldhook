// The countdown accepts held movement, never an action. Do not feed the
// simulation before the start, or reuse a press released during the poster.
export function openingDirection(b,e){
  if(b.phase!=='intro'||!/^Key[WASD]$|^Arrow(Left|Right|Up|Down)$/.test(e.code))return false
  if(e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented||e.target?.closest?.('input,select,textarea,[contenteditable],#turntable'))return false
  if(!e.repeat){
    b.openingKeys??=new Set()
    b.openingKeys.add(e.code)
  }
  e.preventDefault()
  return true
}

export function resetForPhase(b,before,after){
  const held=before==='intro'&&after==='play'&&b.openingKeys
  b.reset()
  if(held)for(const code of held)b.keys.add(code)
}

// Give each control one owner. A stray second thumb may neither release
// the first nor create another tap on an already held control.
export function claimPad(holds,id,point){
  if(holds.has(id))return false
  for(const h of holds.values())if(h.kind===point.kind)return false
  holds.set(id,point)
  return true
}

// A radial dead zone preserves shallow steering angles and reaches full
// speed without an initial jump from zero to 18%.
export function stick(axes,offset=0){
  const x=axes?.[offset]||0,y=axes?.[offset+1]||0,len=Math.hypot(x,y)
  if(len<=.18||!Number.isFinite(len))return {x:0,y:0}
  const k=Math.min(1,(len-.18)/.82)/len
  return {x:x*k,y:y*k}
}
