// 6 samples per metre. Paper, hatching and the referee all use this same
// orthographic stencil. The player's distance to the lamp changes its scale.
import {at,range,TAU} from './rules.js'
export const WIDTH=104,HEIGHT=68,U=6
const halfX=WIDTH/2,halfY=HEIGHT/2,SIZE=WIDTH*HEIGHT
export const PUPPETS=['玉兔','金鱼','蝴蝶']
const ellipse=(x,y,a,b)=>x*x/(a*a)+y*y/(b*b)<=1
const FAN=[[0,-1.9],[.56,-1.72],[.86,-1.16],[.85,-.5],[.17,1.82],[-.28,1.74],[-.77,-.6],[-.6,-1.5]]
function polygon(x,y,pts){
  let inside=false
  for(let i=0,j=pts.length-1;i<pts.length;j=i++){
    const [a,b]=pts[i],[c,d]=pts[j]
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside
  }
  return inside
}
function body(k,x,y){
  if(k===0)return ellipse(x,y-.08,2.05,1.73)||ellipse(x,y-2.2,2.54,1.96)||
    ellipse(Math.abs(x)-2.1,y-3.56,1.08,.64)||ellipse(x-2.65,y-1.92,.72,.72)
  if(k===1)return ellipse(x-1.08,y,4.03,2.34)||polygon(x,y,[[.1,-2],[-1.8,-3.72],[2,-2.45],[2,-1]])||
    polygon(x,y,[[-.6,1.4],[-1.2,3.22],[2,2.02],[2,1]])||ellipse(x-4.84,y+.52,.68,.47)
  return ellipse(x,y,.78,3.45)||ellipse(Math.abs(x)-3.4,y+1.44,2.7,2.34)||
    ellipse(Math.abs(x)-2.25,y-1.72,2.13,1.85)||ellipse(x,y+3.2,1,.83)
}
const turn=(x,y,r,flip)=>{
  if(flip)x=-x
  switch(r&3){case 1:return [-y,x];case 2:return [-x,-y];case 3:return [y,-x];default:return [x,y]}
}
export const projectPaper=(x,z)=>({x:x*(1+.065*z),z:z*1.2,scale:1+.065*z})
export const standAt=(x,y)=>at(x/(1+.065*y/1.2),y/1.2)
const index=(x,y)=>x+halfX+(y+halfY)*WIDTH
const cache=new Map()
// First two cuts are fans in every production. For a duet the rest stays
// pinned to the screen as a fixed backdrop and contributes no free points.
export function stencil(part,n){
  const id=part*100+n
  if(cache.has(id))return cache.get(id)
  const k=part-1
  const bins=range(n,()=>[]),back=new Uint8Array(SIZE)
  const centers=range(n-2,i=>{
    const a=i*TAU/(n-2)
    return [Math.cos(a)*(k===2?4:2.25)+(k===1?1:0),Math.sin(a)*2.1+(k===0?1.5:0)]
  })
  for(let j=-halfY;j<halfY;j++)for(let i=-halfX;i<halfX;i++){
    const x=i/U,y=j/U
    let label=-1
    for(const dir of [-1,1]){
      const f=k===0?[x*dir-1.06+.19*(y+2.72),y+2.72]:
        k===1?[y*dir-1.14+.31*(x+4.08),x+4.08]:
        [(x*dir-1.65)+.42*(y+3.22),y+3.22]
      if(polygon(...f,FAN)){label=dir===1?1:0;break}
    }
    if(label===-1&&body(k,x,y)){
      if(n===2){back[index(i,j)]=1;continue}
      let best=Infinity
      centers.forEach(([u,v],m)=>{
        const d=(x-u)**2+(y-v)**2
        if(d<best){best=d;label=m+2}
      })
    }
    if(label!==-1)bins[label].push([i,j])
  }
  const target=new Uint8Array(SIZE)
  const parts=bins.map((pts,i)=>{
    const x=Math.round(pts.reduce((s,q)=>s+q[0],0)/pts.length)
    const y=Math.round(pts.reduce((s,q)=>s+q[1],0)/pts.length)
    const home=standAt(x/U,y/U),scale=projectPaper(home.x,home.z).scale
    const turnBy=(part+i*3)%4,reverse=i%3===1
    const dots=pts.map(([u,v])=>{
      target[index(u,v)]=i+1
      const [a,b]=turn(u-x,v-y,4-turnBy,false)
      return [reverse?-a:a,b]
    })
    return {dots,scale,home,angle:turnBy,flip:reverse}
  })
  const out={parts,target,back,count:target.reduce((m,t)=>m+Number(!!t),0)}
  cache.set(id,out);return out
}
// Scan a scaled point as a half-open pixel square. Adjacent pixels still
// tile exactly when a piece gets larger and multiple papers may overlap.
export function castPiece(part,p,rotation,flip,draw,outside){
  const q=projectPaper(p.x,p.z),a=q.scale/part.scale
  const cx=q.x*U,cy=q.z*U
  for(let i=0;i<part.dots.length;i++){
    const v=part.dots[i]
    const [x,y]=turn(v[0],v[1],rotation,flip)
    const u=cx+a*x,t=cy+a*y
    for(let j=Math.ceil(t-a/2);j<t+a/2;j++)for(let l=Math.ceil(u-a/2);l<u+a/2;l++){
      if(l>=-halfX&&l<halfX&&j>=-halfY&&j<halfY)draw(index(l,j))
      else if(outside)outside.add(j*512+l)
    }
  }
}
export function comparePapers(s,mask=new Uint16Array(SIZE),fit){
  const f=s.field,art=stencil(s.part,s.players.length)
  mask.fill(0)
  const outside=new Set()
  let intersection=0,union=art.count
  for(const p of s.players){
    let own=0
    castPiece(art.parts[p.i],p,f.rotation[p.i],f.flip[p.i],idx=>{
      if(fit&&art.target[idx]===p.i+1&&!(mask[idx]&(1<<p.i)))own++
      if(!mask[idx]){
        if(art.target[idx])intersection++
        else union++
      }
      mask[idx]|=1<<p.i
    },outside)
    if(fit)fit[p.i]=own/art.parts[p.i].dots.length
  }
  return intersection/(union+outside.size)
}
