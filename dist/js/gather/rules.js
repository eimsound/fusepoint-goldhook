// Gameplay is measured on the X/Z ground plane in metres. +Z is screen down.
// This module has no renderer or DOM dependencies. Clients use the same
// geometry for target previews as the server uses for hits.
export const TAU=2*Math.PI
export const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n))
export const mix=(a,b,f)=>a+(b-a)*f
export const mod=(n,d)=>(n%d+d)%d
export const range=(n,make=i=>i)=>Array.from({length:n},(_,i)=>make(i))
export const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)
export const bearing=(a,b)=>Math.atan2(b.z-a.z,b.x-a.x)
export const ahead=(p,t)=>Math.cos(bearing(p,t)-p.a)
export const at=(x,z)=>({x,z})
export const circle=(i,n,rx,rz=rx,angle=-Math.PI/2)=>at(rx*Math.cos(angle+TAU*i/n),rz*Math.sin(angle+TAU*i/n))
export const near=(list,p,r=Infinity,filter=()=>true)=>{
  let best=null
  for(const t of list){
    if(!t||!filter(t))continue
    const d=distance(t,p)
    if(d<r){r=d;best=t}
  }
  return best
}
export const facing=(list,p,r=Infinity,filter=()=>true)=>{
  let best=null,score=Infinity
  for(const t of list){
    if(!t||!filter(t))continue
    const d=distance(t,p),f=ahead(p,t),v=d*(1.35-f*.52)-f*.35
    if(d<=r&&(f>-.1||d<.48)&&v<score){best=t;score=v}
  }
  return best
}
export const first=(list,fn)=>list.reduce((best,t)=>!best||fn(t)<fn(best)?t:best,null)
export const pick=(s,list)=>list[Math.floor(s._.rng()*list.length)]
export const shuffle=(s,list)=>{
  const r=list.slice()
  for(let i=r.length-1;i>0;i--){
    const j=Math.floor(s._.rng()*(i+1))
    ;[r[i],r[j]]=[r[j],r[i]]
  }
  return r
}
export const count=(list,fn)=>list.reduce((n,t,i)=>n+Number(!!fn(t,i)),0)
export function place(p,q,angle=Math.PI/2){
  p.x=q.x;p.z=q.z;p.a=angle;p.vx=p.vz=0
}
export function walk(p,c,dt,box=[-8,8,-5,5],speed=6){
  const x=p.x,z=p.z
  p.x=clamp(x+c.x*speed*dt,box[0],box[1])
  p.z=clamp(z+c.z*speed*dt,box[2],box[3])
  if(c.move)p.a=Math.atan2(c.z,c.x)
  return distance(p,{x,z})
}
export function pose(p,name,duration=.45){
  p.pose=name;p.anim=duration
}
export function fx(s,type,pt,n=0,who=-1){
  s.events.push({id:++s._.seq,type,x:pt.x,z:pt.z,t:s.t,n,who})
  if(s.events.length>14)s.events.shift()
}
export function duo(s){return range(s.players.length/2,i=>s.players.filter(p=>p.pair===i))}
export function lastSeconds(s,t){return s.span-s.time<=t+1e-6}
export function rowOf(p,n,spacing=2){return (p-(n-1)/2)*spacing}
export function slot(p,cols,rows,dx,dz,x=0,z=0){
  const col=clamp(Math.round((p.x-x)/dx+(cols-1)/2),0,cols-1)
  const row=clamp(Math.round((p.z-z)/dz+(rows-1)/2),0,rows-1)
  return row*cols+col
}
export const grid=(i,cols,rows,dx,dz,x=0,z=0)=>at(rowOf(i%cols,cols,dx)+x,rowOf(Math.floor(i/cols),rows,dz)+z)
// Drive the exact same stick as a player, and expose the destination to
// teammates. A short braking radius prevents circular motion near a target.
export function go(p,target,stop=.16,action={}){
  if(!target)return action
  const d=distance(p,target)
  if(d<=stop)return {...action,goal:target}
  const f=Math.min(1/d,2.9)
  return {x:(target.x-p.x)*f,y:(target.z-p.z)*f,goal:target}
}
export const face=(from,to)=>({x:Math.cos(bearing(from,to)),y:Math.sin(bearing(from,to))})
export const tap=(goal,second=false)=>({goal,fire:!second,dash:second})
// Use the same tolerance at both ends. At 30 Hz the ninth second can
// otherwise trigger both the tick ending at 8.99999999 and the next tick.
export const ticked=(t,dt,when)=>t+1e-7<when&&t+dt+1e-7>=when
export const seconds=n=>String(Math.max(0,Math.ceil(n-1e-6)))+' 秒'
export function separate(list,r=1,box=[-8,8,-5,5],strength=.5){
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
    const a=list[i],b=list[j],d=distance(a,b)
    if(d>=r)continue
    const t=d<.001?i+j:bearing(a,b),f=(r-d)*strength,dx=Math.cos(t)*f,dz=Math.sin(t)*f
    a.x=clamp(a.x-dx,box[0],box[1]);a.z=clamp(a.z-dz,box[2],box[3])
    b.x=clamp(b.x+dx,box[0],box[1]);b.z=clamp(b.z+dz,box[2],box[3])
  }
}
export const angleDelta=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from))
