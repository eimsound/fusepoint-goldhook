// Where a camera may sit when towers and gate pillars stand in its way. Plain
// numbers only, so the tests can run it without a screen.
const AXES=['x','y','z'],along=(look,eye,k)=>AXES.map(a=>look[a]+(eye[a]-look[a])*k)
// How far from the look point towards the eye the view stays open, .25 to 1.
export function open(solids,eye,look){
  let best=1
  for(const o of solids){
    const pad=o.kind==='tower'?.9:.35;let lo=0,hi=1
    for(const [k,c,w] of [['x',o.x,o.w/2+pad],['y',o.h/2,o.h/2+2],['z',o.z,o.d/2+pad]]){
      const d=eye[k]-look[k]
      if(Math.abs(d)<1e-5){if(Math.abs(look[k]-c)>w)lo=2;continue}
      const p=(c-w-look[k])/d,q=(c+w-look[k])/d;lo=Math.max(lo,Math.min(p,q));hi=Math.min(hi,Math.max(p,q))
    }
    if(lo<=hi&&lo>0&&lo<best)best=lo
  }
  return best<1?Math.max(.25,best-.03):1
}
export const clearSeat=(solids,eye,look)=>along(look,eye,open(solids,eye,look))
// The beast is far too big to be pulled in on: rise over the obstacle instead.
export function giantSeat(solids,eye,look,near=11){
  let best=null,far=-1
  for(let lift=0;lift<=15;lift+=3){
    const up={x:eye.x,y:eye.y+lift,z:eye.z},k=open(solids,up,look),d=k*Math.hypot(...AXES.map(a=>up[a]-look[a]))
    if(d>far+.5){far=d;best=along(look,up,k)}
    if(d>=near)break
  }
  return best
}
