// Use the sampled input, including a tap shorter than a render frame. Keep the
// light on through one short tap and clear it as soon as the HUD is replaced.
export function showPress(el,down) {
  if(!el?.classList||!!el.pressed===!!down)return
  el.pressed=!!down
  clearTimeout(el.pressTimer)
  if(down)el.classList.add('pressing')
  else el.pressTimer=setTimeout(()=>el.classList.remove('pressing'),75)
}
