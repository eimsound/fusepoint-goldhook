// Survey coordinates are metres, Y up. Fuse uses 20 units per metre and
// (x,y,elev) for east, south, up. Coincident floors have separate graph nodes.
import {SURVEYS} from './art/districts.js'

const CELL=20,STEP=23.01
const {abs,min,max,floor,hypot}=Math
const offsets=[[-1,0],[1,0],[0,-1],[0,1]]
const decks=new Map()
const keyAt=(t,x,y)=>floor(x/CELL)+floor(y/CELL)*t.w
const closest=(list,z)=>{
  if(!list)return null
  let best=list[0]
  if(z!=null)for(let i=1;i<list.length;i++)if(abs(list[i].elev-z)<abs(best.elev-z))best=list[i]
  return best
}
export function floorAt(t,x,y,z){
  if(x<0||y<0||x>=CELL*t.w||y>=CELL*t.h)return null
  return closest(t.columns[keyAt(t,x,y)],z)
}

export function floorHeight(n,x,y){
  const u=(x-n.x)/CELL+.5,v=(y-n.y)/CELL+.5,[a,b,c,d]=n.corners
  return u>v?a+(b-a)*u+(d-b)*v:a+(c-a)*v+(d-c)*u
}

function decode(id){
  const source=SURVEYS[id],{w,h,origin}=source
  const cells=[],columns=new Array(w*h),raw=atob(source.grid),tops=atob(source.eaves)
  const u16=i=>raw.charCodeAt(i)+256*raw.charCodeAt(i+1)
  const t={id,w,h,origin,cells,columns,yaw:source.yaw,paths:new Map(),
    // Columns, links and path costs are derived indices, not level data.
    toJSON(){return {id,w,h,origin,grid:cells.map(n=>[n.k,n.elev,n.site]),spawns:this.spawns,sites:this.sites}}
  }
  const stream=atob(source.blocks),stride=w+24
  const blocks=new Uint8Array(stride*(h+24))
  for(let i=0,at=0;i<stream.length;i+=3){
    const size=stream.charCodeAt(i)+256*stream.charCodeAt(i+1)
    blocks.fill(stream.charCodeAt(i+2),at,at+size);at+=size
  }
  t.block=(x,y)=>x< -12||x>=w+12||y< -12||y>=h+12?0:blocks[x+12+(y+12)*stride]*.5
  const cover=atob(source.cover||'')
  t.cover=new Map()
  for(let i=0;i<cover.length;i+=4){
    const key=cover.charCodeAt(i)+256*cover.charCodeAt(i+1),top=cover.charCodeAt(i+2)+256*cover.charCodeAt(i+3)
    t.cover.set(key,{k:key,x:(key%w+.5)*CELL,y:(floor(key/w)+.5)*CELL,top})
  }
  t.panes=new Map()
  const panels=atob(source.panes||'')
  const cm=i=>(panels.charCodeAt(i)+256*panels.charCodeAt(i+1)<<16>>16)*.2
  for(let i=0;i<panels.length;i+=18){
    const x=cm(i),y=cm(i+4),z=cm(i+2),bx=cm(i+6),by=cm(i+10),bz=cm(i+8),cx=cm(i+12),cy=cm(i+16),cz=cm(i+14)
    const face=[x,y,z,bx-x,by-y,bz-z,cx-x,cy-y,cz-z]
    for(let a=floor(min(x,bx,cx)/CELL);a<=floor(max(x,bx,cx)/CELL);a++){
      for(let b=floor(min(y,by,cy)/CELL);b<=floor(max(y,by,cy)/CELL);b++){
        const key=a+b*w
        if(!t.panes.has(key))t.panes.set(key,[])
        t.panes.get(key).push(face)
      }
    }
  }
  for(let i=0;i<raw.length;i+=4){
    const k=u16(i),node={i:cells.length,k,x:(k%w+.5)*CELL,y:(floor(k/w)+.5)*CELL,elev:u16(i+2)*.2}
    node.roof=tops.charCodeAt(node.i)*.1
    cells.push(node);(columns[k]??=[]).push(node)
  }
  for(const n of cells){
    n.links=offsets.map(([x,y])=>{
      const q=closest(columns[n.k+x+y*w],n.elev)
      return q&&abs(q.elev-n.elev)<=STEP&&closest(columns[n.k],q.elev)===n?q:null
    })
  }
  for(const n of cells){
    n.corners=[]
    for(const j of [2,3])for(const i of [0,1]){
      const q=n.links[i],r=n.links[j],s=q?.links[j]||r?.links[i]
      const cluster=[n,q,r,s].filter(Boolean)
      n.corners.push(cluster.reduce((v,m)=>v+m.elev,0)/cluster.length)
    }
  }
  t.sites=source.sites.map(({anchor,hulls},i)=>{
    const n=cells[anchor]
    const site={name:i?'B':'A',x:n.x,y:n.y,elev:floorHeight(n,n.x,n.y),r:64,district:id,anchor}
    n.site=i+1
    for(const q of cells){
      if(hypot(q.x-n.x,q.y-n.y)>460)continue
      if(inBrush(t,q,hulls))q.site=i+1
    }
    return site
  })
  t.spawns=source.spawns.map(indices=>indices.map(index=>{
    const n=cells[index]
    return {x:n.x,y:n.y,elev:floorHeight(n,n.x,n.y)}
  }))
  return t
}
function inBrush(t,p,hulls){
  const [a,b,c]=t.origin,x=p.x/20+a,y=p.elev/20+b,z=p.y/20+c
  // The survey's eye heights are quantised to 2m, allow a vertical margin.
  return hulls.some(hull=>hull.every(([nx,ny,nz,lo,hi])=>{
    const d=nx*x+ny*(y+.85)+nz*z,r=.4*(abs(nx)+abs(nz))+1.4*abs(ny)
    return d+r>=lo&&d-r<=hi
  }))
}
export function district(id){
  if(!Object.hasOwn(SURVEYS,id))return null
  if(!decks.has(id))decks.set(id,decode(id))
  return decks.get(id)
}
export const DISTRICTS=Object.fromEntries(Object.entries(SURVEYS).map(([id,d])=>[id,{
  name:d.name,imported:true,preview:d.preview,width:d.w*CELL,height:d.h*CELL,
  get sites(){return district(id).sites},
  get walls(){return district(id)}
}]))

export function onSite(p,z){
  if(!z.district)return hypot(p.x-z.x,p.y-z.y)<=z.r
  const t=district(z.district),n=floorAt(t,p.x,p.y,p.elev)
  return n?.site===(z.name==='A'?1:2)&&abs(n.elev-p.elev)<=STEP
}
function fits(t,x,y,elev,r){
  const n=floorAt(t,x,y,elev)
  if(!n||abs(elev-n.elev)>STEP)return null
  for(const [dx,dy] of offsets){
    const q=floorAt(t,x+dx*r,y+dy*r,n.elev)
    if(!q||q!==n&&!n.links.includes(q))return null
  }
  return n
}
export function moveOn(t,p,dx,dy){
  // Axis sliding with substeps also covers high speed dashes at 30 Hz.
  const count=max(1,Math.ceil(max(abs(dx),abs(dy))/5)),r=min(9.6,8.2*(p.giant||1))
  let n=floorAt(t,p.x,p.y,p.elev)
  if(!n)return
  for(let i=0;i<count;i++){
    const x=p.x+dx/count,y=p.y+dy/count
    const a=fits(t,x,p.y,n.elev,r)
    if(a){p.x=x;n=a}
    const b=fits(t,p.x,y,n.elev,r)
    if(b){p.y=y;n=b}
  }
  p.elev=floorHeight(n,p.x,p.y)
}

// Two-sided ray/triangle contacts in the current metre of the spatial grid.
function surfaceHit(list,x,y,z,dx,dy,dz,from,limit){
  let best=limit
  for(const [a,b,c,ux,uy,uz,vx,vy,vz] of list){
    const px=dy*vz-dz*vy,py=dz*vx-dx*vz,pz=dx*vy-dy*vx
    const det=px*ux+py*uy+pz*uz
    if(abs(det)<1e-8)continue
    const tx=x-a,ty=y-b,tz=z-c
    const u=(tx*px+ty*py+tz*pz)/det
    if(u<0||u>1)continue
    const qx=ty*uz-tz*uy,qy=tz*ux-tx*uz,qz=tx*uy-ty*ux
    const v=(dx*qx+dy*qy+dz*qz)/det
    if(v<0||u+v>1)continue
    const d=(vx*qx+vy*qy+vz*qz)/det
    if(d>=from&&d<best)best=d
  }
  return best
}
// Walk the exact floor triangles, vertical panels and measured low blocks.
export function terrainRay(t,x,y,dx,dy,slope,z,limit=5500){
  let n=floorAt(t,x,y,z)
  if(!n)return {d:0,axis:'x',index:-1}
  const eye=(z??floorHeight(n,x,y))+32
  const stepX=dx?CELL/abs(dx):Infinity,stepY=dy?CELL/abs(dy):Infinity
  let tx=dx?(n.x+(dx<0?-10:10)-x)/dx:Infinity,ty=dy?(n.y+(dy<0?-10:10)-y)/dy:Infinity,d=0
  while(d<limit){
    const edge=min(tx,ty,limit),height=eye+slope*edge
    const faces=t.panes.get(n.k)
    const stop=faces?surfaceHit(faces,x,y,eye,dx,dy,slope,d,edge):edge
    if(n.top!=null){
      if(height<n.top)return {d:max(d,(n.top-eye)/slope),axis:'z',index:-2}
    }else{
      const above=t.columns[n.k].find(q=>q.elev>n.elev+35)
      const diagonal=dx===dy?Infinity:((y-n.y)-(x-n.x))/(dx-dy)
      let start=d
      for(let j=0;j<2;j++){
        if(!j&&(diagonal<=d||diagonal>=stop))continue
        const end=j?stop:diagonal
        const gap=(n,t,ceil)=>ceil?floorHeight(n,x+dx*t,y+dy*t)-4.2-eye-slope*t:eye+slope*t-floorHeight(n,x+dx*t,y+dy*t)
        for(let k=0;k<(above?2:1);k++){
          const floor=k?above:n,right=gap(floor,end,k)
          if(right>=0)continue
          const left=gap(floor,start,k)
          return {d:left<=0?start:start+(end-start)*left/(left-right),axis:'z',index:n.i}
        }
        start=end
      }
      if(stop<edge)return {d:stop,axis:'panel',index:n.i}
    }
    if(edge===limit)break
    const alongX=tx<=ty,face=alongX?dx<0?0:1:dy<0?2:3
    const key=n.k+(alongX?(dx<0?-1:1):(dy<0?-t.w:t.w))
    const low=t.cover.get(key)
    let next=n.links?.[face]||(low&&height>low.top?low:null)
    if(n.top!=null&&!next)next=t.columns[key]?.findLast(q=>q.elev<=height)
    if(!next)return {d:edge,axis:alongX?'x':'y',index:n.i??-2}
    d=edge;n=next
    if(alongX)tx+=stepX
    else ty+=stepY
  }
  return {d:limit,axis:'',index:-1}
}
export function terrainClear(t,a,b,pad){
  const dx=b.x-a.x,dy=b.y-a.y,d=hypot(dx,dy)
  const from=floorAt(t,a.x,a.y,a.elev),to=floorAt(t,b.x,b.y,b.elev??a.elev)
  if(!from||!to)return false
  if(!d)return from===to
  if(from!==to&&from.k===to.k)return false
  if(!pad){
    const z=a.elev??from.elev,end=b.elev??to.elev
    const hit=terrainRay(t,a.x,a.y,dx/d,dy/d,(end-z)/d,z,d)
    return hit.d>=d-.001&&hit.index<0
  }
  let n=from
  const count=Math.ceil(d/3)
  for(let i=1;i<=count;i++){
    n=fits(t,a.x+dx*i/count,a.y+dy*i/count,n.elev,min(pad,9.6))
    if(!n)return false
  }
  return n===to
}
function routeField(t,anchor){
  if(t.paths.has(anchor))return t.paths.get(anchor)
  const cost=new Int32Array(t.cells.length).fill(-1),queue=[t.cells[anchor]]
  cost[anchor]=0
  for(const n of queue)for(const q of n.links)if(q&&cost[q.i]===-1){
    queue.push(q);cost[q.i]=cost[n.i]+1
  }
  if(t.paths.size>=48)t.paths.delete(t.paths.keys().next().value)
  t.paths.set(anchor,cost)
  return cost
}
export function wayPoint(t,p,site,variant=0){
  const cost=routeField(t,site.anchor)
  const start=floorAt(t,p.x,p.y,p.elev)
  let n=start,goal=n,first
  if(!n)return site
  for(let j=0;j<10&&cost[n.i]>0;j++){
    let q
    for(let k=0;k<4;k++){
      const r=n.links[(k+variant)%4]
      if(r&&cost[r.i]===cost[n.i]-1){q=r;break}
    }
    if(!q||!terrainClear(t,p,q,9.6))break
    first??=q
    n=goal=q
  }
  if(first&&goal!==first){
    // A diagonal shortcut can graze both corners while the two axis
    // movements would each be blocked. Approach the doorway head-on.
    const dx=goal.x-p.x,dy=goal.y-p.y,k=5/max(5,hypot(dx,dy))
    if(!fits(t,p.x+dx*k,p.y,start.elev,9.6)||!fits(t,p.x,p.y+dy*k,start.elev,9.6))return first
  }
  return goal
}
export function spawnAim(t,p,site){
  const base=Math.atan2(site.y-p.y,site.x-p.x)
  let best=base,score=-1e9
  for(let i=-12;i<=12;i++){
    const a=base+i*Math.PI/12
    const d=terrainRay(t,p.x,p.y,Math.cos(a),Math.sin(a),0,p.elev,450).d
    const f=d+105*Math.cos(a-base)
    if(f>score){best=a;score=f}
  }
  return best
}
