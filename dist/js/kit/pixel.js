// Stage 1 uses a small WebGL drawing buffer with no multisampling. The compositor
// scales that buffer with nearest neighbour. Layout, HUD and input stay in CSS pixels.
const size={low:320,medium:400,high:512}
export function pixelRatio(canvas,w,h,tier,scale=1){
  if(canvas.style)canvas.style.imageRendering='pixelated'
  const edge=Math.max(w,h),short=Math.min(w,h)
  // Keep a portrait view wide enough to capture portraits in the photo booth.
  const target=Math.max(320,Math.round((size[tier]||400)*scale))
  return Math.min(1,Math.max(target/edge,140/short))
}
