// Compiles the nine full maps from the dust2-web release into game packets.
//   node scripts/fuse-maps.mjs <maps folder> <source folder> [map ids | join]
// maps:   maps-v1-doors.tgz of the online-v1.4.0-perf.7.1 release, unpacked
// source: a checkout of ETO-ze/dust2-web, for skies, previews, plant zones and ladders
// Writes dist/fuse-maps/<id>.js (scene, sky, radar), <id>-solid.js (collision,
// navigation) and dist/js/art/districts.js (names, previews, sites, spawns).
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {MeshoptSimplifier as Simplifier} from 'meshoptimizer'
import {Solid,PLAYER,BULLET,GRENADE,SIGHT} from '../dist/js/solid.js'
import {HULL,TALL,LOW,floorUnder,fits,stride} from '../dist/js/fuse-motion.js'
import {cell} from '../dist/js/fuse3d/district-art.js'

const [mapsDir,sourceDir,...only]=process.argv.slice(2)
if(!mapsDir||!sourceDir)throw Error('usage: node scripts/fuse-maps.mjs <maps folder> <source folder> [ids | join]')
const OUT=fileURLToPath(new URL('../dist/',import.meta.url))
const NAMES={de_dust2:'炙热沙城 II',de_mirage:'荒漠迷城',de_inferno:'炼狱小镇',de_nuke:'核子危机',de_ancient:'远古遗迹',
  de_anubis:'阿努比斯',de_cache:'死城之谜',de_train:'列车停放站',de_vertigo:'殒命大厦'}
const MARGIN=8,REACH=6
const source=name=>import(pathToFileURL(path.resolve(sourceDir,name)).href)
const {BOMB_ZONES}=await source('shared/bomb-zones-data.js')
const {SOURCE_LADDERS}=await source('shared/private-map-ladders-data.js')
const {privateEntities}=await source('shared/private-map-entities.js')
const {SOURCE_DOORS}=await source('shared/private-map-doors-data.js')
const {applyPrivateCollisionExclusions}=await source('shared/private-map-collision.js')
const skies=JSON.parse(fs.readFileSync(path.join(sourceDir,'shared/performance-skies.json'),'utf8'))
const radars=JSON.parse(fs.readFileSync(path.join(mapsDir,'radars/transforms.json'),'utf8'))
await Simplifier.ready

const cm=v=>Math.round(v*100)
// Surface classes, in the order of SURFACES in dist/js/fuse-guns.js.
const CLASS=[[/glass|window/,11],[/sand_barrel|metal_barrel|paintcan/,14],[/solidmetal|dumpster/,8],[/grate|chainlink|ladder/,10],[/vent|panel|metal_box|sheetmetal|metalvehicle|canister|computer/,9],[/metal|brass|bell/,7],
  [/wood_dense/,6],[/wood|basket/,5],[/plaster|sheetrock/,13],[/foliage|paper|cardboard|cloth/,15],[/plastic|rubber|carpet|upholstery/,12],[/sand|water/,4],[/dirt/,3],[/brick|tile/,2],[/concrete|rock|boulder|pottery|clay|porcelain/,1]]
// Two exports filed nearly everything under wood, brick walls included.
const VAGUE={de_train:'wood',de_inferno:'wood'}
const GLASS=11,LOOK=[[150,146,136],[168,162,150],[156,104,84],[136,116,90],[186,166,124],[146,112,76],[120,90,60],[122,130,134],[104,112,118],[112,122,120],[110,116,118],[0,0,0],[92,96,100],[190,182,166],[120,96,70],[96,116,70]]
const floats=b=>new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))
// Bytes of equal weight next to each other, each the difference to the last.
function planar(values,width){
  const n=values.length,out=Buffer.alloc(n*width)
  for(let w=0;w<width;w++)for(let i=0;i<n;i++)out[w*n+i]=(values[i]>>>(8*w))&255
  return out
}
function deltas(values,stride,bits){
  const out=new Uint32Array(values.length),n=values.length/stride,wrap=bits===16?65535:255
  for(let c=0;c<stride;c++)for(let i=0,last=0;i<n;i++){const v=values[i*stride+c],d=((v-last)<<(32-bits))>>(32-bits);out[c*n+i]=((d<<1)^(d>>31))&wrap;last=v}
  return out
}
// Corner indices as the distance from the highest one seen, mostly tiny numbers.
function corners(idx){
  const out=new Uint32Array(idx.length);let top=0
  for(let i=0;i<idx.length;i++){out[i]=top-idx[i];if(idx[i]===top)top++}
  return out
}
function byFirstUse(idx,n){
  const at=new Int32Array(n).fill(-1),order=[]
  const out=idx.map(v=>{if(at[v]<0){at[v]=order.length;order.push(v)}return at[v]})
  return {idx:out,order}
}
function pack(header,...parts){
  let head=Buffer.from(JSON.stringify(header));head=Buffer.concat([head,Buffer.alloc((4-head.length%4)%4,32)])
  const size=Buffer.alloc(4);size.writeUInt32LE(head.length)
  return zlib.gzipSync(Buffer.concat([size,head,...parts]),{level:9})
}
const packet=(event,detail)=>'/*! ETO-ze/dust2-web, Valve · see NOTICES.txt */\nwindow.dispatchEvent(new CustomEvent("'+event+'",{detail:'+JSON.stringify(detail)+'}));\n'

function collision(id,dir,nav){
  const read=f=>fs.readFileSync(path.join(dir,f)),f=floats(read('compiled/physics.f32')),mask=Uint8Array.from(read('compiled/physics-mask.u8')),groups=JSON.parse(read('compiled/physics-groups.json'))
  applyPrivateCollisionExclusions(mask,groups,JSON.parse(read('entity-collision-policy.json')))
  const mat=new Uint8Array(mask.length),part=new Uint8Array(mask.length)
  for(const g of groups){
    const name=(g.extras?.SurfaceProperty||'').toLowerCase(),tags=[g.name,...g.extras?.InteractAs||[]].join(' ').toLowerCase(),to=g.firstTriangle+g.triangles
    const cls=/window/.test(tags)?GLASS:name===VAGUE[id]?0:CLASS.find(([r])=>r.test(name))?.[1]??0
    mat.fill(cls,g.firstTriangle,to)
    for(let i=g.firstTriangle;i<to;i++){if(/sky|foliage/.test(tags))mask[i]&=~BULLET;if(mask[i]&BULLET)mask[i]|=SIGHT}
  }
  for(const [n,o] of (privateEntities(id)?.objects||[]).entries())for(let i=o.firstTriangle;i<o.firstTriangle+o.triangles;i++){part[i]=n+1;mat[i]=o.material==='glass'?GLASS:o.material==='wood'?5:9;mask[i]=o.material==='glass'?7:15}
  // Floor heights above every metre that a player can stand on or lean over.
  const cols=new Map(),spread=(d,put)=>{for(const a of nav){const xs=a.corners.map(c=>c[0]),zs=a.corners.map(c=>c[2])
    for(let x=Math.floor(Math.min(...xs)-d);x<=Math.max(...xs)+d;x++)for(let z=Math.floor(Math.min(...zs)-d);z<=Math.max(...zs)+d;z++)put(x*4096+z,a.y)}}
  spread(1.2,(k,y)=>{const c=cols.get(k);if(c)c.push(y);else cols.set(k,[y])})
  const wide=new Set();spread(REACH,k=>wide.add(k))
  const close=o=>{for(let c=0;c<9;c+=3){const at=cols.get(Math.floor(f[o+c])*4096+Math.floor(f[o+c+2]));if(at)for(const y of at)if(f[o+c+1]>y-.8&&f[o+c+1]<y+3)return true}return false}
  const inside=o=>{
    const x0=Math.floor(Math.min(f[o],f[o+3],f[o+6])),x1=Math.max(f[o],f[o+3],f[o+6]),z0=Math.floor(Math.min(f[o+2],f[o+5],f[o+8])),z1=Math.max(f[o+2],f[o+5],f[o+8])
    for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++)if(wide.has(x*4096+z))return true
    return false
  }
  const soups=new Map()
  for(let i=0;i<mask.length;i++){
    if(!mask[i]||!part[i]&&!inside(i*9))continue
    const key=[mask[i],mat[i],part[i],close(i*9)?1:0].join();let s=soups.get(key)
    if(!s)soups.set(key,s={ids:new Map(),pos:[],idx:[],seen:new Set()})
    const q=[]
    for(let c=0;c<9;c+=3){
      const o=i*9+c,k=Math.round(f[o]*1000)+','+Math.round(f[o+1]*1000)+','+Math.round(f[o+2]*1000);let v=s.ids.get(k)
      if(v===undefined){v=s.pos.length/3;s.ids.set(k,v);s.pos.push(f[o],f[o+1],f[o+2])}
      q.push(v)
    }
    if(q[0]===q[1]||q[1]===q[2]||q[0]===q[2])continue
    const k=q.slice().sort((a,b)=>a-b).join();if(s.seen.has(k))continue
    s.seen.add(k);s.idx.push(...q)
  }
  const tri=[],out={mask:[],mat:[],part:[]}
  for(const [key,s] of soups){
    // Details within reach keep to three centimetres, rooftops to eight. Things
    // that break stay as they are.
    const [bits,cls,piece,near]=key.split(',').map(Number),pos=new Float32Array(s.pos),raw=new Uint32Array(s.idx)
    const idx=piece?raw:Simplifier.simplify(raw,pos,3,0,near?.03:.08,['ErrorAbsolute','Prune'])[0]
    for(let i=0;i<idx.length;i++){const v=idx[i]*3;tri.push(pos[v],pos[v+1],pos[v+2]);if(i%3===0){out.mask.push(bits);out.mat.push(cls);out.part.push(piece)}}
  }
  return {tri:new Float32Array(tri),mask:Uint8Array.from(out.mask),mat:Uint8Array.from(out.mat),part:Uint8Array.from(out.part)}
}
// Drops faces nothing on the playable floor could ever touch or hit.
function reachable({tri,mask,mat,part},nav){
  const S=new Solid(tri,mask,mat,part),seen=new Uint8Array(S.count),dirs=[],N=144,eyes=[]
  for(let i=0;i<S.count;i++)if(S.part[i])seen[i]=1
  // Look straight through anything that can be shot to pieces.
  S.gone=new Uint8Array(256).fill(1);S.gone[0]=0
  for(let i=0;i<N;i++){const y=1-2*(i+.5)/N,r=Math.sqrt(1-y*y),a=i*2.399963;dirs.push([r*Math.cos(a),y,r*Math.sin(a)])}
  let turn=0
  for(const a of nav){
    const xs=a.corners.map(c=>c[0]),zs=a.corners.map(c=>c[2]),spots=[[a.x,a.z]]
    for(let x=Math.min(...xs)+.2;x<Math.max(...xs);x+=.8)for(let z=Math.min(...zs)+.2;z<Math.max(...zs);z+=.8)spots.push([x,z])
    for(const [x,z] of spots){
      const y=floorUnder(S,x,a.y+.4,z,1.6,.05);if(y===null)continue
      eyes.push([x,y,z])
      for(const h of [.25,1,1.7,2.9]){
        const s=Math.sin(++turn*1.7),c=Math.cos(turn*1.7)
        for(const [dx,dy,dz] of dirs)for(const ch of [PLAYER,BULLET,GRENADE]){
          if(ch===GRENADE&&h!==1.7)continue
          S.ray(x,y+h,z,dx*c-dz*s,dy,dx*s+dz*c,70,ch);if(S.face>=0)seen[S.face]=1
        }
      }
    }
  }
  // Keep the neighbours of every face that was hit, slivers are easy to miss.
  const key=i=>Math.round(S.tri[i]*200)+','+Math.round(S.tri[i+1]*200)+','+Math.round(S.tri[i+2]*200),near=new Set(),keep=new Uint8Array(S.count)
  for(let i=0;i<S.count;i++)if(seen[i])for(let c=0;c<9;c+=3)near.add(key(i*9+c))
  for(let i=0;i<S.count;i++)if(seen[i]||near.has(key(i*9))||near.has(key(i*9+3))||near.has(key(i*9+6)))keep[i]=1
  // Then shoot at random until next to nothing new turns up, mostly at eye level.
  // The far side of thin walls counts too, bullets come out there.
  let seed=7,missed=1,rounds=0
  const rnd=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  while(missed>2e-4&&rounds++<14){
    let fresh=0;const n=400000
    for(let i=0;i<n;i++){
      const [x,y,z]=eyes[Math.floor(rnd()*eyes.length)],h=.9+rnd()*.9,a=rnd()*6.2832,dy=(rnd()-.5)*(i%3?.5:1.8),l=Math.hypot(1,dy),dx=Math.cos(a)/l,dz=Math.sin(a)/l,d=S.ray(x,y+h,z,dx,dy/l,dz,70,BULLET)
      if(S.face<0)continue
      if(!keep[S.face]){keep[S.face]=1;fresh++}
      for(let at=d+.001,j=0;j<6;j++){const e=S.ray(x+dx*at,y+h+dy/l*at,z+dz*at,dx,dy/l,dz,d+1-at,BULLET);if(S.face<0||at+e>d+1)break;keep[S.face]=1;at+=e+.0005}
    }
    missed=fresh/n
  }
  const pick=[];for(let i=0;i<S.count;i++)if(keep[i])pick.push(i)
  const take=A=>Uint8Array.from(pick,i=>A[i]),kept=new Float32Array(pick.length*9);pick.forEach((k,i)=>kept.set(S.tri.subarray(k*9,k*9+9),i*9))
  console.log(id0,'missed',missed.toExponential(1),'after',rounds)
  return {tri:kept,mask:take(S.mask),mat:take(S.mat),part:take(S.part)}
}
let id0=''
// Solid things the scene never drew: windows mostly, some sheet metal. Windows
// turn into glass that can be seen through, the rest gets drawn from its hull.
function undrawn(F,view,see,floors){
  const axes=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],extra=[],spots=[],cut={tri:[],mask:[],mat:[],part:[],bare:[],alone:[]};let glass=0,hull=0
  for(let u=1;u<5;u++)for(let v=1;v<6-u;v++)spots.push([u/6+.03,v/6+.03])
  // How much of a face has nothing drawn right in front of or behind it.
  const share=t=>{
    const u=[0,1,2].map(a=>t[3+a]-t[a]),v=[0,1,2].map(a=>t[6+a]-t[a]),c=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...c)||1,q=c.map(x=>x/l),dirs=l>.1?[q,q.map(x=>-x)]:axes
    return spots.filter(([b,d])=>{const p=[0,1,2].map(a=>t[a]*(1-b-d)+t[3+a]*b+t[6+a]*d);return dirs.every(q=>{see.ray(...p,...q,.4,3);return see.face<0})}).length/spots.length
  }
  const near=new Map();for(const a of floors)for(let x=-1;x<2;x++)for(let z=-1;z<2;z++){const k=Math.floor(a.x/4)+x+(Math.floor(a.z/4)+z)*4096;if(near.has(k))near.get(k).push(a);else near.set(k,[a])}
  // What can count as a window: glass, and upright faces of metal or no known kind.
  const steep=t=>{const u=[0,1,2].map(a=>t[3+a]-t[a]),v=[0,1,2].map(a=>t[6+a]-t[a]),c=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];return Math.abs(c[1])<.4*Math.hypot(...c)}
  // A window has bars and a frame, so halve it until each piece is open or drawn.
  const parts=(t,deep)=>{
    const s=share(t);if(s<.12||s>.88)return [[t,s>.5]]
    const edge=k=>Math.hypot(t[(k+1)%3*3]-t[k*3],t[(k+1)%3*3+1]-t[k*3+1],t[(k+1)%3*3+2]-t[k*3+2]),k=[0,1,2].reduce((a,b)=>edge(b)>edge(a)?b:a)
    if(edge(k)<.6||deep>9)return [[t,s>.5]]
    const p=c=>t.slice(c%3*3,c%3*3+3),A=p(k),B=p(k+1),C=p(k+2),M=A.map((x,i)=>(x+B[i])/2)
    return [...parts([...A,...M,...C],deep+1),...parts([...M,...B,...C],deep+1)]
  }
  for(let i=0;i<F.mask.length;i++){
    const t=Array.from(F.tri.subarray(i*9,i*9+9)),shot=F.mask[i]&BULLET&&!F.part[i],pane=shot&&(F.mat[i]===GLASS||[0,7].includes(F.mat[i])&&steep(t)),open=pane?parts(t,0):[[t,false]]
    for(const [tri,bare] of open.every(o=>o[1]===open[0][1])?[[t,open[0][1]]]:open){cut.tri.push(...tri);cut.mask.push(F.mask[i]);cut.mat.push(F.mat[i]);cut.part.push(F.part[i]);cut.bare.push(bare?1:0);cut.alone.push(shot&&!pane?share(tri):-1)}
  }
  F.tri=new Float32Array(cut.tri);for(const k of ['mask','mat','part'])F[k]=Uint8Array.from(cut[k])
  const {bare}=cut,n=bare.length,T=F.tri
  // Solid things are judged one flat side at a time, half a board would look like a
  // shard. Nothing out of reach overhead is added.
  const side=Int32Array.from({length:n},(_,i)=>i),root=i=>{while(side[i]!==i)i=side[i]=side[side[i]];return i},rim=new Map(),face=i=>{const u=[0,1,2].map(a=>T[i*9+3+a]-T[i*9+a]),v=[0,1,2].map(a=>T[i*9+6+a]-T[i*9+a]),c=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...c)||1;return [...c.map(x=>x/l),l]}
  const faces=new Map(),corner=(i,c)=>[0,1,2].map(a=>Math.round(T[i*9+c*3+a]*200)).join()
  for(let i=0;i<n;i++){
    if(cut.alone[i]<0)continue
    const f=face(i);faces.set(i,f)
    for(let c=0;c<3;c++){const a=corner(i,c),b=corner(i,(c+1)%3),k=a<b?a+b:b+a,list=rim.get(k)||[];for(const j of list){const g=faces.get(j);if(F.mat[i]===F.mat[j]&&f[0]*g[0]+f[1]*g[1]+f[2]*g[2]>.99)side[root(i)]=root(j)}list.push(i);rim.set(k,list)}
  }
  const whole=new Map();for(const [i,f] of faces){const r=root(i),w=whole.get(r)||[0,0];w[0]+=cut.alone[i]*f[3];w[1]+=f[3];whole.set(r,w)}
  for(const i of faces.keys()){
    const w=whole.get(root(i));if(w[0]<w[1]*.7)continue
    const x=(T[i*9]+T[i*9+3]+T[i*9+6])/3,z=(T[i*9+2]+T[i*9+5]+T[i*9+8])/3,y=Math.min(T[i*9+1],T[i*9+4],T[i*9+7]);let floor=-Infinity
    for(const a of near.get(Math.floor(x/4)+Math.floor(z/4)*4096)||[])if(a.y<y+.6&&a.y>floor)floor=a.y
    if(y<floor+3.2)bare[i]=1
  }
  for(let i=0;i<n;i++){
    if(!bare[i])continue
    const k=i*9,u=[0,1,2].map(a=>T[k+3+a]-T[k+a]),v=[0,1,2].map(a=>T[k+6+a]-T[k+a]),c=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...c)||1,up=c[1]/l
    const pane=F.mat[i]===GLASS||[0,7].includes(F.mat[i])&&Math.abs(up)<.4
    if(pane){F.mat[i]=GLASS;F.mask[i]&=~SIGHT;glass++}else hull++
    const shade=.72+.2*up+.1*(c[0]/l),rgb=LOOK[F.mat[i]].map(x=>Math.round(Math.max(0,Math.min(255,x*shade))))
    extra.push({tri:Array.from(T.subarray(k,k+9)),rgb,kind:pane?2:0})
  }
  view.add(extra)
  return {glass,hull}
}
function solidParts(F){
  const idx=[],pts=[],ids=new Map(),kept=[],n=F.mask.length,low=[0,0,0],top=[0,0,0]
  for(let i=0;i<n*9;i++){low[i%3]=Math.min(low[i%3],F.tri[i]);top[i%3]=Math.max(top[i%3],F.tri[i])}
  const scale=top.map((v,c)=>(v-low[c])/65535),tag=i=>F.mask[i]<<16|F.mat[i]<<8|F.part[i]
  // The tree already keeps neighbours together, only the kinds need sorting.
  for(const i of Array.from({length:n},(_,i)=>i).sort((a,b)=>tag(a)-tag(b)||a-b)){
    const q=[]
    for(let c=0;c<9;c+=3){
      const p=[0,1,2].map(a=>Math.round((F.tri[i*9+c+a]-low[a])/scale[a])),k=p.join();let v=ids.get(k)
      if(v===undefined){v=pts.length/3;ids.set(k,v);pts.push(...p)}
      q.push(v)
    }
    if(q[0]===q[1]||q[1]===q[2]||q[0]===q[2])continue
    idx.push(...q);kept.push(tag(i))
  }
  const runs=[];for(const m of kept)if(runs.at(-1)?.[0]===m)runs.at(-1)[1]++;else runs.push([m,1])
  // Dropped slivers leave numbers unused, so count the corners afresh.
  const tidy=byFirstUse(idx,pts.length/3),used=tidy.order.flatMap(v=>pts.slice(v*3,v*3+3))
  return {header:{points:used.length/3,faces:runs.map(([m,k])=>[m>>16,m>>8&255,m&255,k]),low,scale},body:[planar(deltas(used,3,16),2),planar(corners(tidy.idx),3)],count:kept.length}
}
// The stretch two areas really share. The export lists the whole edge.
function doorway(p,next){
  const ex=p.b[0]-p.a[0],ez=p.b[2]-p.a[2],l=ex*ex+ez*ez;if(l<1e-4)return [p.a,p.b]
  const on=c=>Math.min(1,Math.max(0,((c[0]-p.a[0])*ex+(c[2]-p.a[2])*ez)/l)),at=k=>p.a.map((v,i)=>v+(p.b[i]-v)*k)
  const u=on(next[p.neighborEdge]),v=on(next[(p.neighborEdge+1)%next.length]),lo=Math.min(u,v),hi=Math.max(u,v)
  return [at(lo),at(hi)]
}
// Narrows a doorway to the stretches a body fits in, upright if it can. A post in
// the middle leaves two of them.
function narrow(S,l){
  const w=Math.hypot(l.b[0]-l.a[0],l.b[2]-l.a[2]),n=Math.max(1,Math.ceil(w/.1)),at=k=>l.a.map((v,i)=>v+(l.b[i]-v)*k/n),free=[]
  for(let k=0;k<=n;k++){const p=at(k),y=floorUnder(S,p[0],p[1]+.5,p[2],1.4);free.push(y===null?0:fits(S,p[0],y,p[2],TALL)?2:fits(S,p[0],y,p[2],LOW)?1:0)}
  for(const need of [2,1]){
    const runs=[];for(let k=0;k<=n;k++)if(free[k]>=need){let e=k;while(e<n&&free[e+1]>=need)e++;runs.push([k,e]);k=e}
    if(runs.length)return runs.sort((p,q)=>q[1]-q[0]-p[1]+p[0]).slice(0,3).map(([p,q])=>({...l,a:at(p),b:at(q)}))
  }
  return []
}
// Tries every link of the navigation mesh with the real movement code.
function audit(S,areas,ladders){
  const stand=areas.map(a=>{
    for(const [dx,dz] of [[0,0],[.2,0],[-.2,0],[0,.2],[0,-.2]]){
      const y=floorUnder(S,a.x+dx,a.y+.5,a.z+dz,1.6);if(y===null)continue
      for(const h of [TALL,LOW])if(fits(S,a.x+dx,y,a.z+dz,h))return {x:a.x+dx,y,z:a.z+dz,low:h===LOW}
    }
    return null
  })
  const run=(from,to,portal,mode)=>{
    const s=stand[from],e=stand[to]
    const b={x:s.x,y:s.y+.01,z:s.z,vx:0,vy:0,vz:0,ground:true,crouch:s.low?1:0}
    // Slivers lie closer together than a body is wide, so being near is no proof there.
    const goals=[portal,e],near=Math.min(.35,Math.max(.1,Math.hypot(e.x-s.x,e.z-s.z)*.3));let g=0,stuck=0
    for(let i=0;i<30*5;i++){
      const t=goals[g],dx=t.x-b.x,dz=t.z-b.z,d=Math.hypot(dx,dz)
      if(g===0&&d<near){g=1;continue}
      if(g===1&&d<.12&&Math.abs(b.y-e.y)<.2&&b.ground)return true
      const x=b.x,z=b.z,low=mode===2||s.low||e.low
      const jump=mode===1&&b.ground&&(stuck>2||g===0&&d<1.1)
      const ease=g?Math.min(1,d/.3):1
      stride(S,b,{wx:dx/(d||1)*ease,wz:dz/(d||1)*ease,speed:mode===2?2.4:5.4,jump,duck:low||mode===1&&!b.ground,brake:1},1/30)
      stuck=Math.hypot(b.x-x,b.z-z)<.02?stuck+1:0
      if(stuck>25||b.y<e.y-4&&b.y<s.y-4)return false
    }
    return false
  }
  let failed=0
  for(const [i,a] of areas.entries()){
    if(!stand[i]){failed+=a.links.length;a.links=[];continue}
    a.links=a.links.flatMap(l=>{
      const pass=way=>{
        const p={x:(way.a[0]+way.b[0])/2,z:(way.a[2]+way.b[2])/2}
        for(const mode of l.mode===1?[0,1]:[0,2,1])if(run(i,l.to,p,mode))return [{...way,mode}]
        return []
      }
      const open=stand[l.to]?narrow(S,l).flatMap(pass):[],ways=open.length||!stand[l.to]?open:pass(l)
      if(!ways.length)failed++
      return ways
    })
  }
  // A post in the middle of an area only shows when walking straight across it.
  // Doorways that lead into such a line get a mark, and the way around wins.
  const middle=l=>[(l.a[0]+l.b[0])/2,(l.a[1]+l.b[1])/2,(l.a[2]+l.b[2])/2]
  const across=(from,to)=>{
    const y=floorUnder(S,from[0],from[1]+.5,from[2],1.4);if(y===null)return true
    const low=!fits(S,from[0],y,from[2],TALL);if(low&&!fits(S,from[0],y,from[2],LOW))return true
    const b={x:from[0],y:y+.01,z:from[2],vx:0,vy:0,vz:0,ground:true,crouch:low?1:0},far=Math.hypot(to[0]-b.x,to[2]-b.z)
    for(let i=0;i<20+far*(low?14:7);i++){
      const dx=to[0]-b.x,dz=to[2]-b.z,d=Math.hypot(dx,dz);if(d<.3)return true
      stride(S,b,{wx:dx/d,wz:dz/d,speed:low?2.4:5.4,duck:low,brake:1},1/30)
    }
    return false
  }
  let rough=0
  for(const [i,a] of areas.entries())for(const l of a.links){
    if(l.mode)continue
    const on=areas[l.to].links.filter(m=>m.to!==i&&!m.mode),bad=on.filter(m=>!across(middle(l),middle(m))).length
    if(bad&&bad*3>=on.length){l.rough=4;rough++}
  }
  return {stand,failed,rough}
}
// The whole picture as loose triangles in map coordinates. Kinds: 0 solid,
// 1 wire fence, 2 glass, 3 breaks, 4 swings.
class View{
  constructor(){this.tri=[];this.col=[];this.kind=[];this.tag=[]}
  add(list){for(const {tri,rgb,kind,tag=0} of list){this.tri.push(...tri);for(let i=0;i<3;i++)this.col.push(...rgb,255);this.kind.push(kind);this.tag.push(tag)}}
  get count(){return this.kind.length}
}
// Whatever moves or breaks has to be drawn where its collision is.
function seated(what,view,kind,tag,c){
  const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<view.count;i++)if(view.kind[i]===kind&&view.tag[i]===tag)for(let k=0;k<9;k++){const v=view.tri[i*9+k];lo[k%3]=Math.min(lo[k%3],v);hi[k%3]=Math.max(hi[k%3],v)}
  const off=Math.hypot(...c.map((v,a)=>(lo[a]+hi[a])/2-v));if(!(off<.35))throw Error(what+' is drawn '+off.toFixed(2)+' m away')
}
function scenery(dir,origin,special){
  const doc=JSON.parse(fs.readFileSync(path.join(dir,'render/map.gltf'),'utf8')),bin=fs.readFileSync(path.join(dir,'render/map.bin')),view=new View()
  const wide={5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array}
  const read=(n,size)=>{const a=doc.accessors[n],Type=wide[a.componentType],v=doc.bufferViews[a.bufferView],stride=v.byteStride||size*Type.BYTES_PER_ELEMENT,share=Type===Uint16Array&&a.normalized?65535:1,out=share>1?new Float64Array(a.count*size):new Type(a.count*size)
    for(let i=0;i<a.count;i++){const at=(v.byteOffset||0)+(a.byteOffset||0)+i*stride;for(let c=0;c<size;c++)out[i*size+c]=Type===Uint8Array?bin[at+c]:Type===Uint16Array?bin.readUInt16LE(at+c*2)/share:Type===Float32Array?bin.readFloatLE(at+c*4):bin.readUInt32LE(at+c*4)}
    return out}
  for(const node of doc.nodes){
    if(node.mesh===undefined)continue
    if(node.rotation||node.matrix)throw Error('rotated node '+node.name)
    const own=special(node.name);if(own===null)continue
    const T=node.translation||[0,0,0],K=node.scale||[1,1,1]
    for(const p of doc.meshes[node.mesh].primitives){
      const pos=read(p.attributes.POSITION,3),col=read(p.attributes.COLOR_0,4),idx=read(p.indices,1),turn=own?.[2]||0,c=Math.cos(turn),s=Math.sin(turn),fence=doc.materials[p.material].extras?.performanceFence
      for(let i=0;i<idx.length;i++){
        const v=idx[i]
        // The scene is authored a quarter turn away from the collision data.
        const x=pos[v*3+2]*K[2],z=-pos[v*3]*K[0]
        view.tri.push(x*c+z*s+T[2]-origin[0],pos[v*3+1]*K[1]+T[1]-origin[1],z*c-x*s-T[0]-origin[2])
        view.col.push(col[v*4],col[v*4+1],col[v*4+2],col[v*4+3])
        if(i%3===0){view.kind.push(own?own[0]:fence?1:0);view.tag.push(own?own[1]:0)}
      }
    }
  }
  return view
}
// Cuts the picture into blocks of a few metres and works out, for every spot of
// four metres and every storey, which of them can be seen from there.
function blocks(id,view,areas,stand){
  const wide=new Set();for(const a of areas)for(let x=-14;x<=14;x+=2)for(let z=-14;z<=14;z+=2)wide.add(Math.floor((a.x+x)/8)+Math.floor((a.z+z)/8)*256)
  const groups=new Map(),owner=new Int32Array(view.count)
  for(let i=0;i<view.count;i++){
    const m=[0,1,2].map(a=>(view.tri[i*9+a]+view.tri[i*9+3+a]+view.tri[i*9+6+a])/3),near=wide.has(Math.floor(m[0]/8)+Math.floor(m[2]/8)*256),g=near?view.kind[i]?16:8:32
    const key=view.kind[i]>2?view.kind[i]+'/'+view.tag[i]:[view.kind[i],g,Math.floor(m[0]/g),near?Math.floor(m[1]/5):0,Math.floor(m[2]/g)].join()
    let b=groups.get(key);if(!b)groups.set(key,b=[]);b.push(i)
  }
  const parts=[],body=[],list=[...groups.values()]
  for(const [n,ids] of list.entries()){
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const i of ids){owner[i]=n;for(let c=0;c<9;c++){const v=view.tri[i*9+c];if(v<lo[c%3])lo[c%3]=v;if(v>hi[c%3])hi[c%3]=v}}
    // Steps are powers of two, so neighbours round shared corners alike.
    let step=1/4096;while(Math.max(...hi.map((v,c)=>v-lo[c]))+step*2>65535*step)step*=2
    const at=lo.map(v=>Math.floor(v/step)*step),known=new Map(),P=[],C=[],raw=[]
    for(const i of ids){
      const q=[]
      for(let c=0;c<3;c++){const p=[0,1,2].map(a=>Math.round((view.tri[i*9+c*3+a]-at[a])/step)),k=(i*3+c)*4,rgba=view.col.slice(k,k+4),key=p.join()+'/'+rgba.join();let v=known.get(key);if(v===undefined){v=known.size;known.set(key,v);P.push(...p);C.push(...rgba)}q.push(v)}
      if(q[0]!==q[1]&&q[1]!==q[2]&&q[0]!==q[2])raw.push(...q)
    }
    const {idx,order}=byFirstUse(raw,known.size),pick=(A,w)=>order.flatMap(v=>A.slice(v*w,v*w+w))
    parts.push({f:view.kind[ids[0]],g:view.tag[ids[0]],n:order.length,i:idx.length,t:at,k:step*65535})
    body.push(planar(deltas(pick(P,3),3,16),2),planar(deltas(pick(C,4),4,8),1),planar(corners(idx),order.length>65535?3:2))
  }
  const fixed=[];for(let i=0;i<view.count;i++)if(view.kind[i]<3)fixed.push(i)
  const tri=new Float32Array(fixed.length*9);fixed.forEach((k,i)=>{for(let c=0;c<9;c++)tri[i*9+c]=view.tri[k*9+c]})
  const R=new Solid(tri,Uint8Array.from(fixed,i=>view.kind[i]?2:1)),rows=new Map(),size=Math.ceil(parts.length/8),order=R.order;let turn=0
  for(const [n,a] of areas.entries()){
    const y=stand[n]?.y??a.y,xs=a.corners.map(c=>c[0]),zs=a.corners.map(c=>c[2]),spots=[[a.x,a.z]]
    for(const c of a.corners)spots.push([c[0]+(a.x-c[0])*.1,c[2]+(a.z-c[2])*.1])
    for(let x=Math.min(...xs)+1;x<Math.max(...xs);x+=2)for(let z=Math.min(...zs)+1;z<Math.max(...zs);z+=2)spots.push([x,z])
    for(const [x,z] of spots)for(const h of [1.1,1.65,3.1]){
      const key=cell(x,y+h,z);let row=rows.get(key);if(!row)rows.set(key,row=new Uint8Array(size))
      const N=h===1.65?620:300,s=++turn*.618
      for(let i=0;i<N;i++){
        // Two thirds of the looks go near the horizon, where the far things are.
        const u=(i+.5)/N,dy=i%3?(u*2-1)*.42:u*2-1,r=Math.sqrt(1-dy*dy),an=(i+s)*2.399963,dx=r*Math.cos(an),dz=r*Math.sin(an)
        const d=R.ray(x,y+h,z,dx,dy,dz,400,1);if(R.face>=0){const o=owner[fixed[order[R.face]]];row[o>>3]|=1<<(o&7)}
        // Every pane and fence on the way, one often stands behind another.
        for(let at=0,j=0;j<12&&at<d;j++){const e=R.ray(x+dx*at,y+h+dy*at,z+dz*at,dx,dy,dz,d-at,2);if(R.face<0)break;const o=owner[fixed[order[R.face]]];row[o>>3]|=1<<(o&7);at+=e+.002}
      }
    }
  }
  // Whatever a neighbour sees may slide into view within a step.
  const wideRows=new Map();for(const [key,row] of rows){const out=Uint8Array.from(row);for(const dx of [-1,0,1])for(const dz of [-1,0,1]){const q=rows.get(key+dx+dz*128);if(q)for(let i=0;i<size;i++)out[i]|=q[i]}wideRows.set(key,out)}
  const keys=[...wideRows.keys()].sort((a,b)=>a-b),count=keys.reduce((n,k)=>n+wideRows.get(k).reduce((v,b)=>v+(b.toString(2).match(/1/g)||[]).length,0),0)
  return {data:pack({id,parts,sight:{size,keys}},...body,...keys.map(k=>Buffer.from(wideRows.get(k)))),parts:parts.length,seen:count/keys.length}
}
async function compile(id){
  const dir=path.join(mapsDir,id),json=f=>JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'))
  const meta=json('compiled/map.json'),nav=json('compiled/nav.json'),tested=json('navigation-audit.json')
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
  for(const a of nav)for(const c of a.corners)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],c[k]);hi[k]=Math.max(hi[k],c[k])}
  const origin=[Math.floor(lo[0]-MARGIN),Math.floor(lo[1]-4),Math.floor(lo[2]-MARGIN)],[ox,oy,oz]=origin
  const w=Math.ceil(hi[0]+MARGIN)-ox,h=Math.ceil(hi[2]+MARGIN)-oz
  id0=id
  // Finding the reachable faces takes minutes, trying the links takes seconds.
  const stage=path.join(mapsDir,id+'.reach.json')
  if(!fs.existsSync(stage)){
    const F=reachable(collision(id,dir,nav),nav)
    fs.writeFileSync(stage,JSON.stringify(Object.fromEntries(Object.entries(F).map(([k,v])=>[k,Buffer.from(v.buffer,v.byteOffset,v.byteLength).toString('base64')]))))
  }
  const F=JSON.parse(fs.readFileSync(stage,'utf8'));for(const k in F)F[k]=Uint8Array.from(Buffer.from(F[k],'base64'));F.tri=new Float32Array(F.tri.buffer);for(let i=0;i<F.tri.length;i++)F.tri[i]-=origin[i%3]
  const things=privateEntities(id)?.objects||[],doors=(SOURCE_DOORS[id]?.doors||[])
  const view=scenery(dir,origin,name=>{
    if(name==='nuke-vent-slats-open')return null
    const n=things.findIndex(o=>o.id===name),d=doors.findIndex(o=>o.flatNodeName===name||o.id===name)
    return n>=0?[3,n+1]:d>=0?[4,d,doors[d].visualYawCorrection]:undefined
  })
  for(const [n,o] of things.entries()){
    if(view.tag.some((t,i)=>view.kind[i]===3&&t===n+1))continue
    // Panes come with their outline, two vents only with a collision box.
    const list=o.pane?[o.pane.slice(0,9),o.pane.slice(9)].map(q=>[0,3,6].flatMap(c=>[q[c+2]-origin[0],q[c+1]-origin[1],-q[c]-origin[2]])):[...F.part.keys()].filter(i=>F.part[i]===n+1).map(i=>Array.from(F.tri.subarray(i*9,i*9+9)))
    view.add(list.map(tri=>({tri,rgb:o.pane?[190,216,226]:[112,122,120],kind:3,tag:n+1})))
  }
  const drawn=[];for(let i=0;i<view.count;i++)if(view.kind[i]<4)drawn.push(i)
  const see=new Solid(Float32Array.from(drawn.flatMap(i=>view.tri.slice(i*9,i*9+9))),new Uint8Array(drawn.length).fill(1)),bare=undrawn(F,view,see,nav.map(a=>({x:a.x-ox,y:a.y-oy,z:a.z-oz}))),packed=solidParts(F)
  // Everything after this point runs on exactly what the game will load.
  const solid=new Solid(...unpack(packed));solid.gone=new Uint8Array(256).fill(1);solid.gone[0]=0
  const number=new Map(nav.map((a,i)=>[a.id,i])),modes=new Map(tested.edgePlans.map(e=>[e.key,e.mode==='walk'?0:e.mode==='crouch'?2:1])),accepted=new Set(tested.acceptedEdges)
  const areas=nav.map(a=>({x:a.x-ox,y:a.y-oy,z:a.z-oz,corners:a.corners.map(c=>[c[0]-ox,c[1]-oy,c[2]-oz]),
    links:a.portals.filter(p=>accepted.has(a.id+'>'+p.to)&&number.has(p.to)).map(p=>({to:number.get(p.to),...doorway(p,nav[number.get(p.to)].corners).reduce((o,q,i)=>({...o,[i?'b':'a']:[q[0]-ox,q[1]-oy,q[2]-oz]}),{}),mode:modes.get(a.id+'>'+p.to)??0}))}))
  const before=areas.reduce((n,a)=>n+a.links.length,0),{stand,failed,rough}=audit(solid,areas)
  const seats=side=>{
    const list=meta.spawns[side].slice().sort((a,b)=>a.priority-b.priority).map(p=>({x:p.x-ox,y:p.y-oy,z:p.z-oz})),out=[]
    for(const gap of [1.9,1.3,.9])for(const p of list){
      if(out.length===5)break
      const y=floorUnder(solid,p.x,p.y+.3,p.z,3);if(y===null||!fits(solid,p.x,y,p.z)||out.some(q=>Math.hypot(q[0]-p.x,q[2]-p.z)<gap))continue
      out.push([p.x,y,p.z])
    }
    if(out.length<5)throw Error(id+' '+side+' has only '+out.length+' seats')
    return out.map(p=>p.map(v=>+v.toFixed(3)))
  }
  const site=name=>{
    const {navId}=meta.sites[name],{hulls}=BOMB_ZONES[id].sites[name],i=number.get(navId),p=stand[i]
    if(!p)throw Error(id+' '+name+' has no floor')
    return {area:i,at:[p.x,p.y,p.z].map(v=>+v.toFixed(3)),hulls:hulls.map(hull=>hull.map(([nx,ny,nz,a,b])=>{const d=nx*ox+ny*oy+nz*oz;return [nx,ny,nz,a-d,b-d].map(v=>+v.toFixed(4))}))}
  }
  const ladders=(SOURCE_LADDERS[id]?.ladders||[]).map(l=>({x:l.bottom[0]-ox,z:l.bottom[2]-oz,dx:l.top[0]-l.bottom[0],dz:l.top[2]-l.bottom[2],low:l.bottom[1]-oy,top:l.top[1]-oy,nx:l.normal[0],nz:l.normal[1],w:l.width})).map(l=>Object.fromEntries(Object.entries(l).map(([k,v])=>[k,+v.toFixed(3)])))
  const leaf=d=>({x:+(d.hinge.x-ox).toFixed(4),z:+(d.hinge.z-oz).toFixed(4),c:[d.closed.center.x-ox,d.closed.center.y-oy,d.closed.center.z-oz].map(v=>+v.toFixed(4)),h:[d.closed.half.x,d.closed.half.y,Math.max(.03,d.closed.half.z)],yaw:d.closed.yaw,turn:d.openAngle,time:d.durationMs/1000,both:!!d.bidirectional,mat:d.material==='wood'?5:d.material==='metal'?9:12})
  const header={id,...packed.header,ladders,doors:doors.map(leaf),
    things:things.map((o,n)=>{const f=[...F.part.keys()].filter(i=>F.part[i]===n+1),m=[0,1,2].map(a=>f.reduce((v,i)=>v+F.tri[i*9+a]+F.tri[i*9+3+a]+F.tri[i*9+6+a],0)/Math.max(1,f.length*3));return [o.material==='glass'?1:0,...m.map(v=>+v.toFixed(2))]}),
    areas:areas.map((a,i)=>[...(stand[i]?[stand[i].x,stand[i].y,stand[i].z]:[a.x,a.y,a.z]).map(cm),stand[i]?stand[i].low?1:0:2,a.corners.flat().map(cm),a.links.map(l=>[l.to,l.mode|(l.rough||0),...[...l.a,...l.b].map(cm)])])}
  for(const [n,d] of header.doors.entries())seated(id+' door '+n,view,4,n,d.c)
  for(const [n,o] of header.things.entries())seated(id+' piece '+(n+1),view,3,n+1,o.slice(1))
  const solidData=pack(header,...packed.body)
  const art=blocks(id,view,areas,stand),lower=path.join(sourceDir,'client/radar-assets',id+'_lower_radar_psd.png')
  // Two tiling grey textures, one for walls and one for the ground.
  const tones=await source('client/map-finishes/'+id+'.js')
  const sky=fs.readFileSync(path.join(sourceDir,'client/flat-skies',id+'.webp')),radar=fs.readFileSync(path.join(mapsDir,'radars',id+'.png')),r=radars[id],px=.0254*r.scale
  fs.writeFileSync(path.join(OUT,'fuse-maps',id+'.js'),packet('fuse-district',[id,art.data.toString('base64'),sky.toString('base64'),radar.toString('base64'),tones.packed,tones.finishes.map(([,metres,contrast])=>[metres,contrast]),fs.existsSync(lower)?fs.readFileSync(lower).toString('base64'):'']))
  fs.writeFileSync(path.join(OUT,'fuse-maps',id+'-solid.js'),packet('fuse-solid',[id,solidData.toString('base64')]))
  console.log(id,'faces',meta.physics.triangles,'>',packed.count,'links',before,'failed',failed,'rough',rough,'solid KB',solidData.length>>10,'scene KB',art.data.length>>10,'triangles',view.count,'blocks',art.parts,'seen',art.seen.toFixed(0),'glass',bare.glass,'hull',bare.hull,'doors',doors.length,'things',things.length)
  return {name:NAMES[id],w,h,yaw:skies[id].yaw,
    // Left edge, top edge and width of the square radar image in map metres.
    radar:[r.pos_x*.0254-ox,-r.pos_y*.0254-oz,px*1024].map(v=>+v.toFixed(3)),
    ...(r.verticalsections?{split:+(r.verticalsections.default.AltitudeMin*.0254-oy).toFixed(2)}:{}),
    spawns:[seats('T'),seats('CT')],sites:[site('A'),site('B')],
    preview:fs.readFileSync(path.join(sourceDir,'scripts/maps/mode-previews',id+'-thumb.webp')).toString('base64')}
}
// The mirror image of solidParts, shared in spirit with fuse-terrain.js.
function unpack({header:{points,faces,low,scale},body:[verts,index]}){
  const P=new Float32Array(points*3),n=points*3
  for(let c=0;c<3;c++)for(let i=0,last=0;i<points;i++){const k=c*points+i,z=verts[k]|verts[n+k]<<8;last=(last+((z>>>1)^-(z&1)))&65535;P[i*3+c]=low[c]+last*scale[c]}
  const m=index.length/3,tri=new Float32Array(m*3),mask=new Uint8Array(m/3),mat=new Uint8Array(m/3),part=new Uint8Array(m/3)
  for(let i=0,top=0;i<m;i++){const v=top-(index[i]|index[m+i]<<8|index[2*m+i]<<16);if(v===top)top++;tri.set(P.subarray(v*3,v*3+3),i*3)}
  let at=0;for(const [bits,cls,piece,count] of faces){mask.fill(bits,at,at+count);mat.fill(cls,at,at+count);part.fill(piece,at,at+count);at+=count}
  return [tri,mask,mat,part]
}

fs.mkdirSync(path.join(OUT,'fuse-maps'),{recursive:true})
// Maps can be compiled one at a time or side by side, "join" only rebuilds the list.
const file=path.join(OUT,'js/art/districts.js'),surveys={}
for(const id of Object.keys(NAMES)){
  const cache=path.join(mapsDir,id+'.survey.json')
  if(!only.length||only.includes(id))fs.writeFileSync(cache,JSON.stringify(await compile(id)))
  if(fs.existsSync(cache))surveys[id]=JSON.parse(fs.readFileSync(cache,'utf8'))
}const notice=['LICENSE.md','THIRD-PARTY-NOTICES.md'].map(f=>fs.readFileSync(path.join(sourceDir,f),'utf8').trim()).join('\n\n')
const prefix='/*! Derived from ETO-ze/dust2-web · https://github.com/ETO-ze/dust2-web\n'+notice.split('## Match review data')[0].trim()+'\n\nFull notices: fuse-maps/NOTICES.txt\n*/\n'
fs.writeFileSync(path.join(OUT,'fuse-maps/NOTICES.txt'),'Derived from ETO-ze/dust2-web · https://github.com/ETO-ze/dust2-web\nMap geometry, collision, navigation, radar images and skies come from Counter-Strike 2 and belong to Valve.\n\n'+notice+'\n')
fs.writeFileSync(file,prefix+'// Generated by scripts/fuse-maps.mjs\nexport const SURVEYS={\n'+Object.entries(surveys).map(([k,v])=>k+':'+JSON.stringify(v)).join(',\n')+'\n}\n')
