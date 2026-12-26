// The nine imported maps: real collision faces, the navigation mesh and the
// plant zones. The game counts 20 units per metre, x east, y south, elev up.
import {SURVEYS} from './art/districts.js'
import {Solid,PLAYER,BULLET,GRENADE,SIGHT} from './solid.js'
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
  const P=new Float32Array(n),count=faces.reduce((v,f)=>v+f[3],0)
  for(let c=0;c<3;c++)for(let i=0,last=0;i<points;i++){
    const k=c*points+i,z=body[k]|body[n+k]<<8
    last=last+((z>>>1)^-(z&1))&65535;P[i*3+c]=low[c]+last*scale[c]
  }
  const idx=readCorners(body,n*2,count*3,3),tri=new Float32Array(count*9),mask=new Uint8Array(count),mat=new Uint8Array(count),part=new Uint8Array(count)
  for(let i=0;i<idx.length;i++){const v=idx[i]*3;tri[i*3]=P[v];tri[i*3+1]=P[v+1];tri[i*3+2]=P[v+2]}
  let at=0;for(const [bits,cls,piece,k] of faces){mask.fill(bits,at,at+k);mat.fill(cls,at,at+k);part.fill(piece,at,at+k);at+=k}
  const {w,h,yaw,radar,split}=SURVEYS[id]
  const t={id,w,h,yaw,radar,split,solid:new Solid(tri,mask,mat,part),doors:head.doors,things:head.things,leaves:head.doors.map(()=>[]),ladders:head.ladders,fields:new Map(),posts:new Map(),buckets:new Map(),
    sites:sitesOf(id),spawns:seatsOf(id),
    toJSON(){return {id,w,h,sites:this.sites,spawns:this.spawns}}}
  t.areas=head.areas.map(([x,y,z,stand,corners,links],i)=>{
    const a={i,x:x*CM,y:y*CM,z:z*CM,stand,corners:[],links:[],back:[]}
    for(let c=0;c<corners.length;c+=3)a.corners.push([corners[c]*CM,corners[c+1]*CM,corners[c+2]*CM])
    for(const [to,mode,...p] of links)a.links.push({to,mode:mode&3,rough:mode>>2,a:[p[0]*CM,p[2]*CM],b:[p[3]*CM,p[5]*CM]})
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
const nodeUrl=globalThis.process?.getBuiltinModule?.('node:url')
// Dist leaves the heavy scripts out of git. Node restores a missing file from
// the offline copies before the server or a test reads it.
function restoreKeptMaps(){
  if(!nodeFs||!nodeUrl)return
  const kept=nodeUrl.fileURLToPath(new URL('../../standalone/fuse-maps/',import.meta.url))
  const destDir=nodeUrl.fileURLToPath(new URL('../fuse-maps/',import.meta.url))
  if(!nodeFs.existsSync(kept))return
  nodeFs.mkdirSync(destDir,{recursive:true})
  for(const name of nodeFs.readdirSync(kept)){
    const dest=destDir+name
    if(!nodeFs.existsSync(dest))nodeFs.copyFileSync(kept+name,dest)
  }
}
// The server and the tests read a packet the moment a match needs it. A browser
// has to call loadDistrict first, scripts cannot be fetched in the middle of a tick.
export function district(id){
  if(!Object.hasOwn(SURVEYS,id))return null
  let t=maps.get(id)
  if(!t&&nodeFs){
    restoreKeptMaps()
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
function scriptPacket(file,event,id){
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
export async function packet(file,event,id){
  // Published copies keep the heavy map packets in app storage, because the
  // script files are too large for the site upload. Offline pages still use
  // the classic scripts beside the HTML.
  const page=globalThis.location,offline=globalThis.document?.body?.hasAttribute?.('data-standalone')
  if(!offline&&page&&(page.protocol==='http:'||page.protocol==='https:')&&typeof fetch==='function'){
    try{
      const res=await fetch('/__cursor/assets/fuse-maps/'+file+'.json',{cache:'no-cache'})
      if(res.ok){
        const detail=await res.json()
        if(Array.isArray(detail)&&detail[0]===id)return detail
      }
    }catch{}
  }
  return scriptPacket(file,event,id)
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

// ---- Doors and things that break ---------------------------------------------
// One solid per map serves every room, so each tick first puts the doors and the
// broken panes of its own match in place.
export const DOOR_STEPS=8
const NOTHING={doors:[],broken:[]}
function leaf(t,n,f){
  const step=Math.round(f*DOOR_STEPS),known=t.leaves[n][step+DOOR_STEPS];if(known)return known
  const d=t.doors[n],a=step/DOOR_STEPS*d.turn,yaw=d.yaw+a,c=cos(a),s=sin(a),rx=d.c[0]-d.x,rz=d.c[2]-d.z
  const mx=d.x+rx*c+rz*s,mz=d.z-rx*s+rz*c,cy=cos(yaw),sy=sin(yaw),v=[]
  for(let i=0;i<8;i++){const x=(i&1?1:-1)*d.h[0],y=(i&2?1:-1)*d.h[1],z=(i&4?1:-1)*d.h[2];v.push([mx+x*cy+z*sy,d.c[1]+y,mz-x*sy+z*cy])}
  const tri=[];for(const [p,q,r,o] of [[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3],[0,2,3,1],[4,5,7,6]])tri.push(...v[p],...v[q],...v[r],...v[p],...v[r],...v[o])
  return t.leaves[n][step+DOOR_STEPS]=new Solid(new Float32Array(tri),new Uint8Array(12).fill(15),new Uint8Array(12).fill(d.mat))
}
export function arrange(t,raid){
  if(!t?.solid)return
  const {doors=[],broken=[]}=raid||NOTHING,S=t.solid
  if(t.things.length){
    const gone=t.gone||=new Uint8Array(256);gone.fill(0);for(const n of broken)gone[n]=1
    S.gone=broken.length?gone:null
  }
  if(t.doors.length)S.extra=t.doors.map((_,n)=>leaf(t,n,doors[n]?.f||0))
}
// The door a player means: the one looked at, or the one right in front.
export function doorAt(t,p,tilt=p.pitch||0){
  if(!t?.doors?.length)return -1
  const x=p.x/UNIT,y=(eyeLine(p))/UNIT,z=p.y/UNIT,l=cos(tilt),dx=cos(p.angle)*l,dy=sin(tilt),dz=sin(p.angle)*l,S=t.solid
  const wall=S.ray(x,y,z,dx,dy,dz,1.9,PLAYER);let best=-1,near=wall+.02
  t.doors.forEach((d,n)=>{const e=S.extra?.[n]||leaf(t,n,0),q=e.ray(x,y,z,dx,dy,dz,1.9,PLAYER);if(e.face>=0&&q<near){near=q;best=n}})
  if(best<0)t.doors.forEach((d,n)=>{const ex=d.c[0]-x,ez=d.c[2]-z,far=hypot(ex,ez);if(far<1.5&&abs(d.c[1]-y)<1.6&&(ex*cos(p.angle)+ez*sin(p.angle))>far*.55)best=n})
  return best
}
export function turnDoor(t,raid,n,p){
  const d=t.doors[n],q=raid.doors[n];if(!q||abs(q.f-q.to)>.01)return false
  // It opens away from whoever pushes it.
  const ex=d.c[0]-d.x,ez=d.c[2]-d.z,away=d.both&&d.turn*(ez*(p.x/UNIT-d.c[0])-ex*(p.y/UNIT-d.c[2]))>0?-1:1
  q.to=q.to?0:away
  return true
}
export function swingDoors(t,raid,players,dt){
  if(!t?.doors?.length)return
  raid.doors.forEach((q,n)=>{
    if(q.f===q.to)return
    const f=q.f<q.to?min(q.to,q.f+dt/t.doors[n].time):max(q.to,q.f-dt/t.doors[n].time),e=leaf(t,n,f)
    // Nobody gets crushed, the door waits.
    if(players.some(p=>!p.dead&&abs(p.x/UNIT-t.doors[n].x)<3&&abs(p.y/UNIT-t.doors[n].z)<3&&e.push(p.x/UNIT,feet(p)+.9,p.y/UNIT,HULL-.02,.85,HULL-.02)))return
    q.f=abs(f-q.to)<1e-3?q.to:+f.toFixed(3)
  })
}
export const fresh=t=>({doors:(t?.doors||[]).map(()=>({f:0,to:0})),broken:[]})

// ---- Bodies ----------------------------------------------------------------
const feet=p=>((p.elev||0)+(p.air||0))/UNIT
const eyeLine=p=>(p.elev||0)+(p.air||0)+EYES-(p.crouch||0)*10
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
  return d<1e-4||t.solid.ray(ax,ay,az,x/d,y/d,z/d,d-.02,SIGHT)>=d-.03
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
// Walls along a shot. The first entry is what the bullet meets first, every wall
// it can enter carries its thickness and both surfaces. smash gets broken pieces.
// Tracing keeps going past five faces so a later solid wall still stops the shot.
export function crossings(t,x,y,z,dx,dy,slope,limit,reach,smash){
  const l=hypot(1,slope),S=t.solid,ox=x/UNIT,oy=z/UNIT,oz=y/UNIT,ax=dx/l,ay=slope/l,az=dy/l,far=limit*l/UNIT,out=[]
  let at=0
  const see=()=>{
    const d=S.ray(ox+ax*at,oy+ay*at,oz+az*at,ax,ay,az,far-at,BULLET);if(S.face<0)return null
    const hit=at+d,front=S.stuff,piece=S.piece,nx=S.nx,ny=S.ny,nz=S.nz
    const thick=S.thickness(ox,oy,oz,ax,ay,az,hit,reach)
    const wall={d:hit*UNIT/l,thick,front,back:thick===null?front:S.far,piece,n:[nx,ny,nz]}
    out.push(wall)
    if(piece)smash?.push([piece,out.length-1])
    return {hit,thick}
  }
  while(at<far&&out.length<32){
    const wall=see();if(!wall||wall.thick===null)break
    at=wall.hit+wall.thick+.002
  }
  // A safety cap must not drop the next wall and leave the rest of the ray empty.
  if(out.length===32&&out[31].thick!==null&&at<far){
    const wall=see();if(wall)out[out.length-1].thick=null
  }
  return out
}
// Bounces a thrown device. Returns true once it lies still.
export function toss(t,g,dt,smash){
  let left=dt
  for(let i=0;i<4&&left>1e-5;i++){
    const v=hypot(g.vx,g.vy,g.vz);if(v<1)return true
    const len=v*left/UNIT,d=t.solid.ray(g.x/UNIT,g.z/UNIT,g.y/UNIT,g.vx/v,g.vz/v,g.vy/v,len+.05,GRENADE)
    if(t.solid.face<0||d>=len+.05){g.x+=g.vx*left;g.y+=g.vy*left;g.z+=g.vz*left;return false}
    const {nx,ny,nz,piece}=t.solid,go=max(0,d-.05)*UNIT
    // Glass gives way and takes some of the speed.
    if(piece&&t.things[piece-1]?.[0]&&smash){smash(piece);t.solid.gone||=(t.gone||=new Uint8Array(256));t.solid.gone[piece]=1;g.vx*=.6;g.vy*=.6;g.vz*=.8;continue}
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
  // A long sightline down a different street is a poor first step.
  for(let i=-4;i<=4;i++){
    const a=base+i*PI/24,d=terrainRay(t,p.x,p.y,cos(a),sin(a),0,p.elev,115).d,f=min(d,110)+370*cos(a-base)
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
      const a=t.areas[from],e=d+dist3(a,t.areas[i])*(variant?1+taste(from>>3,variant)*.9:1)+(l.mode===1?4:l.mode===2?5:0)+(l.rough?6:0)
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
// With steps it keeps to the tested line from the middle of one area through the
// doorway to the middle of the next, for whoever got stuck cutting a corner. When
// that is not enough, strict steps touch every point on the way.
export function wayPoint(t,p,site,variant=0,steps=null){
  const goal=site.area??areaOf(t,site).i,{via,cost}=field(t,goal,variant%5),px=p.x/UNIT,pz=p.y/UNIT
  let a=locate(t,px,feet(p),pz,cost)
  const point=(x,y,z,extra)=>({x:x*UNIT,y:z*UNIT,elev:y*UNIT,...extra})
  // Areas overlap a little. Standing on the next one counts as being there.
  for(let i=0;i<6&&a.i!==goal&&via[a.i]>=0;i++){
    const q=t.areas[a.links[via[a.i]].to];if(hypot(q.x-px,q.z-pz)>(steps?.strict?.2:.38)||abs(q.y-feet(p))>.5)break
    a=q
  }
  // Low ceilings: stay down while under one and before walking into one.
  const low=(x,z)=>!(p.air>0)&&(!fits(t.solid,px,feet(p)+.02,pz)||under(t.solid,px,feet(p),pz,x-px,z-pz))
  if(a.i===goal||via[a.i]<0)return point(site.x/UNIT,(site.elev||0)/UNIT,site.y/UNIT,{duck:low(site.x/UNIT,site.y/UNIT)})
  const first=a.links[via[a.i]],next=t.areas[first.to]
  if(first.mode||next.stand===1||a.stand===1){
    const x=(first.a[0]+first.b[0])/2,z=(first.a[1]+first.b[1])/2,d=hypot(x-px,z-pz),near=d<.4
    return point(near?next.x:x,next.y,near?next.z:z,{jump:first.mode===1&&d<1.1&&!(p.crouch>.05),over:first.mode===1?{x:next.x*UNIT,y:next.z*UNIT}:null,duck:first.mode===2||first.mode===1&&p.air>0||next.stand===1||first.mode!==1&&low(near?next.x:x,near?next.z:z)})
  }
  if(steps){
    const x=(first.a[0]+first.b[0])/2,z=(first.a[1]+first.b[1])/2
    if(steps.i!==a.i){steps.i=a.i;steps.leg=!steps.strict&&hypot(a.x-px,a.z-pz)<.7?1:0}
    const near=steps.strict?.2:.35
    if(steps.leg===0&&hypot(a.x-px,a.z-pz)<near)steps.leg=1
    if(steps.leg===1&&hypot(x-px,z-pz)<near)steps.leg=2
    const q=steps.leg===0?a:steps.leg===1?{x,y:a.y,z}:next
    return point(q.x,q.y,q.z,{duck:low(q.x,q.z)})
  }
  let lx,lz,rx,rz,li=0,ri=0,begun=false
  const mids=[]
  for(let i=0;i<16;i++){
    const l=a.i===goal?null:a.links[via[a.i]]
    let ax,az,bx,bz
    if(!l||l.mode||i===15){const e=l?{x:(l.a[0]+l.b[0])/2,z:(l.a[1]+l.b[1])/2}:{x:site.x/UNIT,z:site.y/UNIT};ax=bx=e.x;az=bz=e.z}
    else{
      const left=cross(a.mx,a.mz,l.b[0],l.b[1],l.a[0],l.a[1])>0,[u,v]=left?[l.a,l.b]:[l.b,l.a]
      const w=hypot(u[0]-v[0],u[1]-v[1]),k=w>.01?min(.45,.06/w):0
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
    return point(x,a.y,z,{duck:low(x,z)})
  }
}
// Would the head bump within the next step where everything below it passes?
function under(S,x,y,z,dx,dz){
  const d=hypot(dx,dz)||1,k=min(.5,d)/d
  const slab=(lo,hi)=>S.sweep(x,y+(lo+hi)*.5,z,HULL,(hi-lo)*.5,HULL,dx*k,0,dz*k)
  return slab(LOW+.03,TALL)<1&&slab(STEP,LOW)===1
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
  // Some ledges can only be left. A post has to be reached from both starts too.
  const ways=t.spawns.map(l=>areaOf(t,l[0]).i),fair=i=>{const {cost:c}=field(t,i,0);return c[site.area]<90&&ways.every(w=>c[w]<Infinity)}
  for(const p of found)if(posts.length<5&&posts.every(q=>hypot(p.x-q.x,p.y-q.y)>90||abs(p.elev-q.elev)>50)&&fair(p.area))posts.push(p)
  if(!posts.length)posts.push({x:site.x,y:site.y,elev:site.elev,area:site.area,look:0})
  t.posts.set(key,posts)
  return posts
}
