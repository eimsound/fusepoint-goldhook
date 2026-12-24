// The nine imported maps: real collision faces, the navigation mesh and the
// plant zones. The game counts 20 units per metre, x east, y south, elev up.
import {SURVEYS} from './art/districts.js'
import {Solid,PLAYER,BULLET,GRENADE} from './solid.js'
import {UNIT,HULL,TALL,LOW,STEP,stride,shove,floorUnder,fits} from './fuse-motion.js'

const {abs,min,max,floor,hypot,atan2,cos,sin,PI}=Math
const maps=new Map(),waiting=new Map(),GRID=4,CM=.01
export const EYES=32
const dist3=(a,b)=>hypot(a.x-b.x,a.y-b.y,a.z-b.z)

// ---- Loading ---------------------------------------------------------------
// Mirrors the packing in scripts/fuse-maps.mjs.
export function unfold(raw){
  const view=new DataView(raw.buffer,raw.byteOffset,raw.length),size=view.getUint32(0,true)
  const head=JSON.parse(new TextDecoder().decode(raw.subarray(4,4+size))),body=raw.subarray(4+size)
  return {head,body}
}
export function readCorners(body,at,count,width){
  const out=new Uint32Array(count)
  for(let i=0,top=0;i<count;i++){
    let d=0;for(let w=0;w<width;w++)d|=body[at+w*count+i]<<8*w
    const v=out[i]=top-d;if(v===top)top++
  }
  return out
}
function decode(id,raw){
  const {head,body}=unfold(raw),{points,low,scale,faces}=head,n=points*3
  const P=new Float32Array(n),count=faces.reduce((v,f)=>v+f[1],0)
  for(let c=0;c<3;c++)for(let i=0,last=0;i<points;i++){
    const k=c*points+i,z=body[k]|body[n+k]<<8
    last=last+((z>>>1)^-(z&1))&65535;P[i*3+c]=low[c]+last*scale[c]
  }
  const idx=readCorners(body,n*2,count*3,3),tri=new Float32Array(count*9),mask=new Uint8Array(count)
  for(let i=0;i<idx.length;i++){const v=idx[i]*3;tri[i*3]=P[v];tri[i*3+1]=P[v+1];tri[i*3+2]=P[v+2]}
  let at=0;for(const [bits,k] of faces){mask.fill(bits,at,at+k);at+=k}
  const {w,h,yaw,radar}=SURVEYS[id]
  const t={id,w,h,yaw,radar,solid:new Solid(tri,mask),ladders:head.ladders,fields:new Map(),posts:new Map(),buckets:new Map(),
    sites:sitesOf(id),spawns:seatsOf(id),
    toJSON(){return {id,w,h,sites:this.sites,spawns:this.spawns}}}
  t.areas=head.areas.map(([x,y,z,stand,corners,links],i)=>{
    const a={i,x:x*CM,y:y*CM,z:z*CM,stand,corners:[],links:[],back:[]}
    for(let c=0;c<corners.length;c+=3)a.corners.push([corners[c]*CM,corners[c+1]*CM,corners[c+2]*CM])
    for(const [to,mode,...p] of links)a.links.push({to,mode,a:[p[0]*CM,p[2]*CM],b:[p[3]*CM,p[5]*CM]})
    plane(a)
    return a
  })
  for(const a of t.areas){
    for(const l of a.links)t.areas[l.to].back.push([a.i,l])
    const xs=a.corners.map(c=>c[0]),zs=a.corners.map(c=>c[2])
    for(let x=floor((min(...xs)-1)/GRID);x<=(max(...xs)+1)/GRID;x++)for(let z=floor((min(...zs)-1)/GRID);z<=(max(...zs)+1)/GRID;z++){
      const k=x+z*512,b=t.buckets.get(k);if(b)b.push(a);else t.buckets.set(k,[a])
    }
  }
  return t
}
function plane(a){
  let nx=0,ny=0,nz=0;const c=a.corners
  for(let i=0;i<c.length;i++){const p=c[i],q=c[(i+1)%c.length];nx+=(p[1]-q[1])*(p[2]+q[2]);ny+=(p[2]-q[2])*(p[0]+q[0]);nz+=(p[0]-q[0])*(p[1]+q[1])}
  a.mx=c.reduce((v,p)=>v+p[0],0)/c.length;a.mz=c.reduce((v,p)=>v+p[2],0)/c.length
  a.sx=ny?-nx/ny:0;a.sz=ny?-nz/ny:0;a.turn=ny<0?-1:1
}
const packetIn=text=>JSON.parse(text.slice(text.indexOf('{detail:')+8,text.lastIndexOf('})')))[1]
const nodeFs=globalThis.process?.getBuiltinModule?.('node:fs'),nodeZip=globalThis.process?.getBuiltinModule?.('node:zlib')
// The server and the tests read a packet the moment a match needs it. A browser
// has to call loadDistrict first, scripts cannot be fetched in the middle of a tick.
export function district(id){
  if(!Object.hasOwn(SURVEYS,id))return null
  let t=maps.get(id)
  if(!t&&nodeFs){
    const file=new URL('../fuse-maps/'+id+'-solid.js',import.meta.url)
    t=decode(id,nodeZip.gunzipSync(bytes(packetIn(nodeFs.readFileSync(file,'utf8')))))
    maps.set(id,t)
  }
  return t||null
}
export const missing=id=>Object.hasOwn(SURVEYS,id)&&!maps.has(id)&&!nodeFs
export const bytes=b64=>Uint8Array.fromBase64?Uint8Array.fromBase64(b64):Uint8Array.from(atob(b64),c=>c.charCodeAt(0))
export async function unzip(data){
  const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}
// Classic script packets, so a double-clicked HTML file can load them too.
export function packet(file,event,id){
  return new Promise((resolve,reject)=>{
    const tag=document.createElement('script')
    const done=()=>{removeEventListener(event,accept);tag.onload=tag.onerror=null;tag.remove()}
    function accept({detail}){if(detail[0]===id){done();resolve(detail)}}
    addEventListener(event,accept)
    tag.src='fuse-maps/'+file+'.js'
    tag.onload=tag.onerror=()=>{done();reject(Error('地图文件没有找到：'+file))}
    document.head.append(tag)
  })
}
export function loadDistrict(id){
  if(!missing(id))return Promise.resolve(district(id))
  let job=waiting.get(id)
  if(!job){
    job=packet(id+'-solid','fuse-solid',id).then(([,data])=>unzip(bytes(data))).then(raw=>{const t=decode(id,raw);maps.set(id,t);return t})
      .finally(()=>waiting.delete(id))
    waiting.set(id,job)
  }
  return job
}
function sitesOf(id){
  return SURVEYS[id].sites.map(({at,area,hulls},i)=>({name:i?'B':'A',x:at[0]*UNIT,y:at[2]*UNIT,elev:at[1]*UNIT,r:64,district:id,area}))
}
const seatsOf=id=>SURVEYS[id].spawns.map(list=>list.map(([x,y,z])=>({x:x*UNIT,y:z*UNIT,elev:y*UNIT})))
export const DISTRICTS=Object.fromEntries(Object.entries(SURVEYS).map(([id,d])=>[id,{
  name:d.name,imported:true,preview:d.preview,width:d.w*UNIT,height:d.h*UNIT,sites:sitesOf(id),
  get walls(){return district(id)}
}]))

// ---- Bodies ----------------------------------------------------------------
const feet=p=>((p.elev||0)+(p.air||0))/UNIT
function body(p,u){
  const v=u?.vel
  return {x:p.x/UNIT,y:feet(p),z:p.y/UNIT,vx:v?.x||0,vy:v?.y||0,vz:v?.z||0,ground:!(p.air>0),crouch:p.crouch||0,rail:u?.rail,off:u?.off}
}
// elev is the floor below the player and air the height above it, so shadows,
// sounds and accuracy keep working for somebody on top of a crate or a ladder.
function settle(t,p,b){
  p.x=b.x*UNIT;p.y=b.z*UNIT
  if(b.ground){p.elev=b.y*UNIT;p.air=0;return true}
  const y=floorUnder(t.solid,b.x,b.y,b.z,30)
  p.elev=(y===null?b.y-1:min(y,b.y-.001))*UNIT;p.air=b.y*UNIT-p.elev
  return y!==null
}
export function moveOn(t,p,dx,dy){
  const b=body(p);shove(t.solid,b,dx/UNIT,dy/UNIT);settle(t,p,b)
}
// One tick of walking, jumping, crouching and climbing. Speed is in game units.
export function walkOn(t,p,u,k,dt){
  const b=body(p,u),fine=!(p.air>0)
  const hard=stride(t.solid,b,{...k,speed:k.speed/UNIT,ladders:t.ladders},dt)
  const over=settle(t,p,b)
  p.crouch=b.crouch;u.rail=b.rail;u.off=b.off
  u.vel={x:b.vx,y:b.vy,z:b.vz}
  // Whoever slips out of the world returns to the last solid footing.
  if(over){u.lost=0;if(fine)u.safe={x:p.x,y:p.y,elev:p.elev}}
  else if((u.lost=(u.lost||0)+dt)>1.2&&u.safe){Object.assign(p,u.safe,{air:0});u.vel=null;u.lost=0}
  return hard
}
export const floorLevel=(t,x,y,z,reach=30)=>{
  const f=floorUnder(t.solid,x/UNIT,z/UNIT,y/UNIT,reach,.06)
  return f===null?null:f*UNIT
}

// ---- Rays ------------------------------------------------------------------
// A shot from eye height above z. d is measured along the ground.
export function terrainRay(t,x,y,dx,dy,slope,z,limit=5500){
  const len=hypot(1,slope),d=t.solid.ray(x/UNIT,((z??0)+EYES)/UNIT,y/UNIT,dx/len,slope/len,dy/len,limit*len/UNIT,BULLET)
  const hit=t.solid.face>=0
  return {d:hit?d*UNIT/len:limit,axis:hit?abs(t.solid.ny)>.7?'z':'panel':'',index:hit?t.solid.face:-1}
}
const eye=q=>q.z!=null?q.z:(q.elev||0)+(q.air||0)+(q.hp==null?10:EYES-(q.crouch||0)*10)
function open(t,ax,ay,az,bx,by,bz){
  const x=bx-ax,y=by-ay,z=bz-az,d=hypot(x,y,z)
  return d<1e-4||t.solid.ray(ax,ay,az,x/d,y/d,z/d,d-.02,BULLET)>=d-.03
}
// Without padding this asks whether a can see any part of b. With padding it
// asks whether a body could walk straight there.
export function terrainClear(t,a,b,pad){
  const ax=a.x/UNIT,az=a.y/UNIT,bx=b.x/UNIT,bz=b.y/UNIT
  if(pad){
    const y=feet(a),h=TALL-STEP,f=t.solid.sweep(ax,y+STEP+h*.5,az,HULL*.95,h*.5-.02,HULL*.95,bx-ax,(b.elev==null?0:feet(b)-y),bz-az)
    return f===1
  }
  const from=eye(a),to=b.elev==null&&b.z==null?from:eye(b)
  if(open(t,ax,from/UNIT,az,bx,to/UNIT,bz))return true
  return b.hp!=null&&open(t,ax,from/UNIT,az,bx,(to-16)/UNIT,bz)
}
// Which way the surface under an impact faces, for bullet holes and sparks.
export function facing(t,x,y,z){
  let best=.32,out=null
  for(let i=0;i<14;i++){
    const q=i<6?[+(i===0)-+(i===1),+(i===2)-+(i===3),+(i===4)-+(i===5)]:[i&1?.577:-.577,i&2?.577:-.577,i&4?.577:-.577]
    const d=t.solid.ray(x+q[0]*.2,y+q[1]*.2,z+q[2]*.2,-q[0],-q[1],-q[2],.4,BULLET)
    if(t.solid.face>=0&&abs(d-.2)<best){best=abs(d-.2);out=[t.solid.nx,t.solid.ny,t.solid.nz]}
  }
  return out
}
// Bounces a thrown device. Returns true once it lies still.
export function toss(t,g,dt){
  let left=dt
  for(let i=0;i<4&&left>1e-5;i++){
    const v=hypot(g.vx,g.vy,g.vz);if(v<1)return true
    const len=v*left/UNIT,d=t.solid.ray(g.x/UNIT,g.z/UNIT,g.y/UNIT,g.vx/v,g.vz/v,g.vy/v,len+.05,GRENADE)
    if(t.solid.face<0||d>=len+.05){g.x+=g.vx*left;g.y+=g.vy*left;g.z+=g.vz*left;return false}
    const {nx,ny,nz}=t.solid,go=max(0,d-.05)*UNIT
    g.x+=g.vx/v*go;g.y+=g.vy/v*go;g.z+=g.vz/v*go;left-=go/v
    const into=g.vx*nx+g.vz*ny+g.vy*nz;g.touched=true
    g.vx=(g.vx-2*into*nx)*.45;g.vz=(g.vz-2*into*ny)*.45;g.vy=(g.vy-2*into*nz)*.45
    if(ny>.7&&hypot(g.vx,g.vy,g.vz)<26){g.vx=g.vy=g.vz=0;return true}
  }
  return false
}

// ---- Plant zones and starts --------------------------------------------------
export function onSite(p,z){
  if(!z.district)return hypot(p.x-z.x,p.y-z.y)<=z.r
  const x=p.x/UNIT,y=feet(p)+.9,k=p.y/UNIT
  return SURVEYS[z.district].sites[z.name==='A'?0:1].hulls.some(hull=>hull.every(([nx,ny,nz,lo,hi])=>{
    const d=nx*x+ny*y+nz*k,r=HULL*(abs(nx)+abs(nz))+.9*abs(ny)
    return d+r>=lo&&d-r<=hi
  }))
}
export function spawnAim(t,p,site){
  const go=wayPoint(t,p,site),base=atan2(go.y-p.y,go.x-p.x)
  let best=base,score=-1e9
  for(let i=-8;i<=8;i++){
    const a=base+i*PI/12,d=terrainRay(t,p.x,p.y,cos(a),sin(a),0,p.elev,600).d,f=d+260*cos(a-base)
    if(f>score){best=a;score=f}
  }
  return best
}

// ---- Navigation ------------------------------------------------------------
const heightAt=(a,x,z)=>a.corners[0][1]+a.sx*(x-a.corners[0][0])+a.sz*(z-a.corners[0][2])
function outside(a,x,z){
  let far=0
  for(let i=0,c=a.corners,n=c.length;i<n;i++){
    const p=c[i],q=c[(i+1)%n],ex=q[0]-p[0],ez=q[2]-p[2],s=((x-p[0])*ez-(z-p[2])*ex)*a.turn
    if(s>=0)continue
    const k=min(1,max(0,((x-p[0])*ex+(z-p[2])*ez)/(ex*ex+ez*ez||1)))
    const d=hypot(x-p[0]-ex*k,z-p[2]-ez*k);if(!far||d<far)far=d
  }
  return far
}
// The area under a point given in metres, or the closest one on that floor.
// Along a seam the one closer to the goal wins, or a walker would dither there.
export function locate(t,x,y,z,cost){
  let best=null,score=Infinity
  const look=list=>{for(const a of list){
    if(a.stand===2)continue
    const off=outside(a,x,z),rise=y-heightAt(a,x,z),s=off*2+(rise<-.6?abs(rise)*3:abs(rise))
    if(s<score){score=s;best=a}
  }}
  const near=t.buckets.get(floor(x/GRID)+floor(z/GRID)*512);if(near)look(near)
  if(score>3)look(t.areas)
  if(cost&&near)for(const a of near){
    if(a.stand===2||cost[a.i]>=cost[best.i])continue
    const off=outside(a,x,z),rise=abs(y-heightAt(a,x,z))
    if(off<.45&&off*2+rise<score+.5&&rise<.5)best=a
  }
  return best
}
export const areaOf=(t,p)=>locate(t,p.x/UNIT,feet(p),p.y/UNIT)
const taste=(i,v)=>{const n=Math.imul(i*7919+v*104729+1,2654435761)>>>0;return n/4294967296}
// Steps from every area to the goal. A variant prefers other corridors.
function field(t,goal,variant){
  const key=goal*8+variant,known=t.fields.get(key)
  if(known)return known
  const n=t.areas.length,cost=new Float64Array(n).fill(Infinity),via=new Int32Array(n).fill(-1),heap=[[0,goal]]
  cost[goal]=0
  const up=(d,i)=>{let k=heap.length;heap.push(0);while(k){const p=k-1>>1;if(heap[p][0]<=d)break;heap[k]=heap[p];k=p}heap[k]=[d,i]}
  const pop=()=>{
    const top=heap[0],last=heap.pop();if(!heap.length)return top
    let k=0;for(;;){let c=k*2+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;if(heap[c][0]>=last[0])break;heap[k]=heap[c];k=c}
    heap[k]=last;return top
  }
  while(heap.length){
    const [d,i]=pop();if(d>cost[i])continue
    for(const [from,l] of t.areas[i].back){
      const a=t.areas[from],e=d+dist3(a,t.areas[i])*(variant?1+taste(from>>3,variant)*.9:1)+(l.mode===1?4:l.mode===2?5:0)
      if(e<cost[from]){cost[from]=e;via[from]=a.links.indexOf(l);up(e,from)}
    }
  }
  if(t.fields.size>=48)t.fields.delete(t.fields.keys().next().value)
  const f={cost,via};t.fields.set(key,f)
  return f
}
export const reach=(t,p,goal)=>field(t,goal,0).cost[areaOf(t,p).i]
export function pathOf(t,p,goal,variant=0){
  const {via}=field(t,goal,variant),out=[areaOf(t,p)]
  while(out.at(-1).i!==goal&&via[out.at(-1).i]>=0&&out.length<900)out.push(t.areas[out.at(-1).links[via[out.at(-1).i]].to])
  return out
}
const cross=(ax,az,bx,bz,cx,cz)=>(bx-ax)*(cz-az)-(bz-az)*(cx-ax)
// Where to walk next. Pulls a string through the doorways ahead and says when
// the way needs a jump or a crouch.
export function wayPoint(t,p,site,variant=0){
  const goal=site.area??areaOf(t,site).i,{via,cost}=field(t,goal,variant%5),px=p.x/UNIT,pz=p.y/UNIT
  let a=locate(t,px,feet(p),pz,cost)
  const point=(x,y,z,extra)=>({x:x*UNIT,y:z*UNIT,elev:y*UNIT,...extra})
  // Areas overlap a little. Standing on the next one counts as being there.
  for(let i=0;i<6&&a.i!==goal&&via[a.i]>=0;i++){
    const q=t.areas[a.links[via[a.i]].to];if(hypot(q.x-px,q.z-pz)>.38||abs(q.y-feet(p))>.5)break
    a=q
  }
  if(a.i===goal||via[a.i]<0)return point(site.x/UNIT,(site.elev||0)/UNIT,site.y/UNIT)
  const first=a.links[via[a.i]],next=t.areas[first.to]
  if(first.mode||next.stand===1||a.stand===1){
    const x=(first.a[0]+first.b[0])/2,z=(first.a[1]+first.b[1])/2,d=hypot(x-px,z-pz),near=d<.4
    return point(near?next.x:x,next.y,near?next.z:z,{jump:first.mode===1&&d<1.1,over:first.mode===1?{x:next.x*UNIT,y:next.z*UNIT}:null,duck:first.mode===2||first.mode===1&&p.air>0||next.stand===1||a.stand===1&&!fits(t.solid,px,feet(p),pz)})
  }
  let lx,lz,rx,rz,li=0,ri=0,begun=false
  const mids=[]
  for(let i=0;i<16;i++){
    const l=a.i===goal?null:a.links[via[a.i]]
    let ax,az,bx,bz
    if(!l||l.mode||i===15){const e=l?{x:(l.a[0]+l.b[0])/2,z:(l.a[1]+l.b[1])/2}:{x:site.x/UNIT,z:site.y/UNIT};ax=bx=e.x;az=bz=e.z}
    else{
      const left=cross(a.mx,a.mz,l.b[0],l.b[1],l.a[0],l.a[1])>0,[u,v]=left?[l.a,l.b]:[l.b,l.a]
      const w=hypot(u[0]-v[0],u[1]-v[1]),k=w>.01?min(.45,.3/w):0
      ax=u[0]+(v[0]-u[0])*k;az=u[1]+(v[1]-u[1])*k;bx=v[0]+(u[0]-v[0])*k;bz=v[1]+(u[1]-v[1])*k
    }
    mids.push([(ax+bx)/2,(az+bz)/2])
    if(!begun){
      // Doorways already behind the feet would pull the string backwards.
      if(l&&!l.mode&&i<15&&cross(px,pz,bx,bz,ax,az)<=.01){a=t.areas[l.to];continue}
      lx=ax;lz=az;rx=bx;rz=bz;li=ri=i;begun=true
    }
    else{
      if(cross(px,pz,lx,lz,ax,az)<=0){if(cross(px,pz,rx,rz,ax,az)>=0){lx=ax;lz=az;li=i}else return corner(rx,rz,ri)}
      if(cross(px,pz,rx,rz,bx,bz)>=0){if(cross(px,pz,lx,lz,bx,bz)<=0){rx=bx;rz=bz;ri=i}else return corner(lx,lz,li)}
    }
    if(!l||l.mode)break
    a=t.areas[l.to]
  }
  return corner(...mids.at(-1),mids.length-1)
  // Standing in the doorway already, head for the one after it.
  function corner(x,z,i){
    while(hypot(x-px,z-pz)<.3&&i<mids.length-1)[x,z]=mids[++i]
    return point(x,a.y,z)
  }
}
// Corners around a site that watch the way in. side 1 guards it before the
// plant, side 0 holds the armed charge against the other team.
export function watchPosts(t,index,side){
  const key=index*2+side,known=t.posts.get(key)
  if(known)return known
  const site=t.sites[index],from=t.spawns[side?0:1][0],{cost}=field(t,site.area,0),lanes=[]
  for(let v=0;v<5;v++)for(const a of pathOf(t,from,site.area,v))if(cost[a.i]>5&&cost[a.i]<42&&!lanes.includes(a))lanes.push(a)
  const at={x:site.x/UNIT,y:site.elev/UNIT,z:site.y/UNIT},found=[]
  for(const a of t.areas){
    const c=cost[a.i];if(a.stand||c<2||c>24||dist3(a,at)>20)continue
    if(!open(t,a.x,a.y+1.6,a.z,at.x,at.y+1,at.z))continue
    let seen=0,look=null
    for(const q of lanes)if(dist3(a,q)>5&&open(t,a.x,a.y+1.6,a.z,q.x,q.y+1.5,q.z)){seen++;if(!look||cost[q.i]>cost[look.i]&&dist3(a,q)<32)look=q}
    if(!seen)continue
    let cover=0;for(let i=0;i<8;i++)if(t.solid.ray(a.x,a.y+1,a.z,cos(i*PI/4),0,sin(i*PI/4),1.6,BULLET)<1.5)cover++
    found.push({x:a.x*UNIT,y:a.z*UNIT,elev:a.y*UNIT,area:a.i,look:atan2(look.z-a.z,look.x-a.x),score:min(cover,3)*.35-seen/lanes.length*2-c/40})
  }
  found.sort((a,b)=>b.score-a.score)
  const posts=[]
  for(const p of found)if(posts.length<5&&posts.every(q=>hypot(p.x-q.x,p.y-q.y)>90||abs(p.elev-q.elev)>50))posts.push(p)
  if(!posts.length)posts.push({x:site.x,y:site.y,elev:site.elev,area:site.area,look:0})
  t.posts.set(key,posts)
  return posts
}
