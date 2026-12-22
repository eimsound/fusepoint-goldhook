// Pixel art is in the textures. Give silhouettes and distant objects enough
// samples to stay readable in motion. HUD and input always use CSS pixels.
const budgets={
  high:{edge:1920,area:1920*1080,dpr:2},
  medium:{edge:1280,area:1280*720,dpr:1.5},
  low:{edge:896,area:896*504,dpr:1}
}
export function pixelRatio(canvas,w,h,tier,scale=1){
  if(canvas.style&&canvas.style.imageRendering!=='pixelated')canvas.style.imageRendering='pixelated'
  const budget=budgets[tier]||budgets.medium,edge=Math.max(w,h)
  const native=Math.min(globalThis.devicePixelRatio||1,budget.dpr,budget.edge/edge,Math.sqrt(budget.area/(w*h)))
  return Math.min(native,Math.max(640/edge,native*scale))
}
