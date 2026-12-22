// Rule space is a 1200 x 720 plane with y pointing down. One metre is 50 units.
// Everything the rules can touch is drawn so that it projects onto that plane.
import {RAIL} from '../mine.js'
export {EDGE} from '../mine-field.js'
export const S=.02,DIST=25
export const wx=x=>(x-600)*S,wy=y=>(360-y)*S
export const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
export const mix=(a,b,f)=>a+(b-a)*f
export const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)}
export const damp=(rate,dt)=>1-Math.exp(-rate*dt)
export const rng=n=>()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
const hash=(x,y,s)=>{let n=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(s,2147483647);n=Math.imul(n^n>>>13,1274126177);return ((n^n>>>16)>>>0)/4294967296}
export function noise(x,y,s=1){
  const i=Math.floor(x),j=Math.floor(y);let f=x-i,g=y-j;f=f*f*(3-2*f);g=g*g*(3-2*g)
  return mix(mix(hash(i,j,s),hash(i+1,j,s),f),mix(hash(i,j+1,s),hash(i+1,j+1,s),f),g)
}
export function fbm(x,y,s=1,n=4){let a=.5,r=0;while(n--){r+=a*noise(x,y,s+n);x=x*2.03+3.1;y=y*2.03+1.7;a*=.5}return r}
// Fractured slabs: every cell of an irregular grid is a tilted plane.
export function slabs(x,y,s=1){
  const i=Math.floor(x),j=Math.floor(y);let d1=9,d2=9,v=0
  for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){
    const cx=i+a+.1+.8*hash(i+a,j+b,s),cy=j+b+.1+.8*hash(i+a,j+b,s+1),dx=x-cx,dy=y-cy,d=dx*dx+dy*dy
    if(d<d1){d2=d1;d1=d;v=hash(i+a,j+b,s+2)+dx*(hash(i+a,j+b,s+3)-.5)*1.1+dy*(hash(i+a,j+b,s+4)-.5)*1.1}else if(d<d2)d2=d
  }
  return {v,edge:Math.sqrt(d2)-Math.sqrt(d1)}
}
export class Spring{
  constructor(k=140,c=13){this.k=k;this.c=c;this.x=this.v=0}
  step(to,dt){for(let n=Math.ceil(dt/.012),h=dt/n;n--;){this.v+=((to-this.x)*this.k-this.v*this.c)*h;this.x+=this.v*h}return this.x}
}
// Screen framing in rule units. Same scale and offsets the mine always used.
export function frame(w,h){
  const portrait=h>w,short=h<530,top=portrait?134:short?56:85,bottom=portrait?130:short?14:56
  const room=Math.max(160,h-top-bottom),scale=portrait?Math.min(room/720,w/528):Math.min(room/720,w/734)
  return {portrait,scale,y:top+Math.max(0,(room-720*scale)*.46)}
}
// Moves a point off the rule plane without moving it on screen.
export function seat(out,x,y,z,cam){const f=(DIST-z)/DIST;return out.set(cam.x+(wx(x)-cam.x)*f,cam.y+(wy(y)-cam.y)*f,z)}
// The claw closes on anything within r + 10 (35% more with the giant card), so
// its half-width is exactly what is left after the ore's own radius.
export const clawSize=(giant,r=28)=>giant?((r+10)*1.35-r)/10:1
export const REST=51
// Where a hook is drawn. It never slides back inside its own pulley.
export function hookPoint(p,h){
  const dx=h.x-p.x,dy=h.y-RAIL,d=Math.hypot(dx,dy)
  if(d>=REST)return {x:h.x,y:h.y}
  const [ux,uy]=h.mode==='cast'?[h.ux,h.uy]:d>4?[dx/d,dy/d]:[Math.sin(p.angle),Math.cos(p.angle)]
  return {x:p.x+ux*REST,y:RAIL+uy*REST}
}
