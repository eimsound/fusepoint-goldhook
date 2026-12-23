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
import {Solid,PLAYER,BULLET,GRENADE} from '../dist/js/solid.js'
import {HULL,TALL,LOW,floorUnder,fits,stride} from '../dist/js/fuse-motion.js'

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
const {applyPrivateCollisionExclusions}=await source('shared/private-map-collision.js')
const skies=JSON.parse(fs.readFileSync(path.join(sourceDir,'shared/performance-skies.json'),'utf8'))
const radars=JSON.parse(fs.readFileSync(path.join(mapsDir,'radars/transforms.json'),'utf8'))
await Simplifier.ready

const cm=v=>Math.round(v*100)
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

function collision(id,dir,meta,nav){
  const read=f=>fs.readFileSync(path.join(dir,f)),f=floats(read('compiled/physics.f32')),mask=Uint8Array.from(read('compiled/physics-mask.u8'))
  applyPrivateCollisionExclusions(mask,JSON.parse(read('compiled/physics-groups.json')),JSON.parse(read('entity-collision-policy.json')))
  // Vents, shutters and panes start broken, there is no destruction here.
  for(const o of privateEntities(id)?.objects||[])if(Number.isInteger(o.firstTriangle))mask.fill(0,o.firstTriangle,o.firstTriangle+o.triangles)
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
    if(!mask[i]||!inside(i*9))continue
    const key=mask[i]*2+(close(i*9)?1:0);let s=soups.get(key)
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
  const tri=[],bits=[]
  for(const [key,s] of soups){
    // Details within reach keep to three centimetres, rooftops to eight.
    const pos=new Float32Array(s.pos),[idx]=Simplifier.simplify(new Uint32Array(s.idx),pos,3,0,key&1?.03:.08,['ErrorAbsolute','Prune'])
    for(let i=0;i<idx.length;i++){const v=idx[i]*3;tri.push(pos[v],pos[v+1],pos[v+2]);if(i%3===0)bits.push(key>>1)}
  }
  return {tri:new Float32Array(tri),mask:new Uint8Array(bits),from:mask.length}
}
// Drops faces nothing on the playable floor could ever touch or hit.
function reachable({tri,mask},nav){
  const S=new Solid(tri,mask),seen=new Uint8Array(S.count),dirs=[],N=144
  for(let i=0;i<N;i++){const y=1-2*(i+.5)/N,r=Math.sqrt(1-y*y),a=i*2.399963;dirs.push([r*Math.cos(a),y,r*Math.sin(a)])}
  let turn=0
  for(const a of nav){
    const xs=a.corners.map(c=>c[0]),zs=a.corners.map(c=>c[2]),spots=[[a.x,a.z]]
    for(let x=Math.min(...xs)+.2;x<Math.max(...xs);x+=.8)for(let z=Math.min(...zs)+.2;z<Math.max(...zs);z+=.8)spots.push([x,z])
    for(const [x,z] of spots){
      const y=floorUnder(S,x,a.y+.4,z,1.6,.05);if(y===null)continue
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
  const key=i=>Math.round(S.tri[i]*200)+','+Math.round(S.tri[i+1]*200)+','+Math.round(S.tri[i+2]*200),near=new Set()
  for(let i=0;i<S.count;i++)if(seen[i])for(let c=0;c<9;c+=3)near.add(key(i*9+c))
  const keep=[];for(let i=0;i<S.count;i++)if(seen[i]||near.has(key(i*9))||near.has(key(i*9+3))||near.has(key(i*9+6)))keep.push(i)
  return {S,keep}
}
function solidParts(S,keep,origin){
  const idx=[],pts=[],ids=new Map(),kept=[]
  const step=[0,0,0];for(const i of keep)for(let c=0;c<9;c++)step[c%3]=Math.max(step[c%3],S.tri[i*9+c]-origin[c%3])
  const low=[0,0,0];for(const i of keep)for(let c=0;c<9;c++)low[c%3]=Math.min(low[c%3],S.tri[i*9+c]-origin[c%3])
  const scale=step.map((v,c)=>(v-low[c])/65535)
  // The tree already keeps neighbours together, only the channels need sorting.
  for(const i of keep.slice().sort((a,b)=>S.mask[a]-S.mask[b]||a-b)){
    const q=[]
    for(let c=0;c<9;c+=3){
      const p=[0,1,2].map(a=>Math.round((S.tri[i*9+c+a]-origin[a]-low[a])/scale[a])),k=p.join();let v=ids.get(k)
      if(v===undefined){v=pts.length/3;ids.set(k,v);pts.push(...p)}
      q.push(v)
    }
    if(q[0]===q[1]||q[1]===q[2]||q[0]===q[2])continue
    idx.push(...q);kept.push(S.mask[i])
  }
  const runs=[];for(const m of kept)if(runs.at(-1)?.[0]===m)runs.at(-1)[1]++;else runs.push([m,1])
  // Dropped slivers leave numbers unused, so count the corners afresh.
  const tidy=byFirstUse(idx,pts.length/3),used=tidy.order.flatMap(v=>pts.slice(v*3,v*3+3))
  return {header:{points:used.length/3,faces:runs,low,scale},body:[planar(deltas(used,3,16),2),planar(corners(tidy.idx),3)],count:kept.length}
}
// The stretch two areas really share. The export lists the whole edge.
function doorway(p,next){
  const ex=p.b[0]-p.a[0],ez=p.b[2]-p.a[2],l=ex*ex+ez*ez;if(l<1e-4)return [p.a,p.b]
  const on=c=>Math.min(1,Math.max(0,((c[0]-p.a[0])*ex+(c[2]-p.a[2])*ez)/l)),at=k=>p.a.map((v,i)=>v+(p.b[i]-v)*k)
  const u=on(next[p.neighborEdge]),v=on(next[(p.neighborEdge+1)%next.length]),lo=Math.min(u,v),hi=Math.max(u,v)
  return [at(lo),at(hi)]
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
    const goals=[portal,e];let g=0,stuck=0
    for(let i=0;i<30*5;i++){
      const t=goals[g],dx=t.x-b.x,dz=t.z-b.z,d=Math.hypot(dx,dz)
      if(g===0&&d<.35){g=1;continue}
      if(g===1&&d<.4&&Math.abs(b.y-e.y)<.6&&b.ground)return true
      const x=b.x,z=b.z,low=mode===2||s.low||e.low
      const jump=mode===1&&b.ground&&(stuck>2||g===0&&d<1.1)
      stride(S,b,{wx:dx/(d||1),wz:dz/(d||1),speed:mode===2?2.4:5.4,jump,duck:low||mode===1&&!b.ground,brake:1},1/30)
      stuck=Math.hypot(b.x-x,b.z-z)<.02?stuck+1:0
      if(stuck>25||b.y<e.y-4&&b.y<s.y-4)return false
    }
    return false
  }
  let failed=0
  for(const [i,a] of areas.entries()){
    if(!stand[i]){failed+=a.links.length;a.links=[];continue}
    a.links=a.links.filter(l=>{
      if(!stand[l.to]){failed++;return false}
      const p={x:(l.a[0]+l.b[0])/2,z:(l.a[2]+l.b[2])/2}
      for(const mode of l.mode===1?[0,1]:[0,2,1])if(run(i,l.to,p,mode)){l.mode=mode;return true}
      failed++;return false
    })
  }
  return {stand,failed}
}
function scene(id,dir,origin,hidden){
  const doc=JSON.parse(fs.readFileSync(path.join(dir,'render/map.gltf'),'utf8')),bin=fs.readFileSync(path.join(dir,'render/map.bin'))
  const parts=[],body=[]
  const view=(n,Type,size)=>{const a=doc.accessors[n],v=doc.bufferViews[a.bufferView],stride=v.byteStride||size*Type.BYTES_PER_ELEMENT,out=new Type(a.count*size)
    for(let i=0;i<a.count;i++){const at=(v.byteOffset||0)+(a.byteOffset||0)+i*stride;for(let c=0;c<size;c++)out[i*size+c]=Type===Uint8Array?bin[at+c]:Type===Uint16Array?bin.readUInt16LE(at+c*2):bin.readUInt32LE(at+c*4)}
    return out}
  for(const node of doc.nodes){
    if(node.mesh===undefined||hidden(node.name))continue
    if(node.rotation||node.matrix)throw Error('rotated node '+node.name)
    const T=node.translation||[0,0,0],K=node.scale||[1,1,1]
    for(const p of doc.meshes[node.mesh].primitives){
      const wide=doc.accessors[p.indices].componentType===5125,pos=view(p.attributes.POSITION,Uint16Array,3),col=view(p.attributes.COLOR_0,Uint8Array,4),raw=view(p.indices,wide?Uint32Array:Uint16Array,1)
      const {idx,order}=byFirstUse(Array.from(raw),pos.length/3),P=[],C=[]
      // The scene is authored a quarter turn away from the collision data.
      for(const v of order){P.push(pos[v*3+2],pos[v*3+1],65535-pos[v*3]);C.push(col[v*4],col[v*4+1],col[v*4+2],col[v*4+3])}
      parts.push({f:doc.materials[p.material].extras?.performanceFence?1:0,n:order.length,i:idx.length,
        t:[T[2]-origin[0],T[1]-origin[1],-(T[0]+K[0])-origin[2]].map(v=>+v.toFixed(5)),k:[K[2],K[1],K[0]].map(v=>+v.toFixed(6))})
      body.push(planar(deltas(P,3,16),2),planar(deltas(C,4,8),1),planar(corners(idx),order.length>65535?3:2))
    }
  }
  return {data:pack({id,parts},...body),triangles:parts.reduce((n,p)=>n+p.i/3,0)}
}
async function compile(id){
  const dir=path.join(mapsDir,id),json=f=>JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'))
  const meta=json('compiled/map.json'),nav=json('compiled/nav.json'),tested=json('navigation-audit.json')
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
  for(const a of nav)for(const c of a.corners)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],c[k]);hi[k]=Math.max(hi[k],c[k])}
  const origin=[Math.floor(lo[0]-MARGIN),Math.floor(lo[1]-4),Math.floor(lo[2]-MARGIN)],[ox,oy,oz]=origin
  const w=Math.ceil(hi[0]+MARGIN)-ox,h=Math.ceil(hi[2]+MARGIN)-oz
  // Finding the reachable faces takes minutes, trying the links takes seconds.
  const stage=path.join(mapsDir,id+'.faces.json'),known=fs.existsSync(stage)&&JSON.parse(fs.readFileSync(stage,'utf8'))
  const packed=known?{...known,body:known.body.map(b=>Buffer.from(b,'base64'))}:(()=>{
    const {S,keep}=reachable(collision(id,dir,meta,nav),nav),fresh=solidParts(S,keep,origin)
    fs.writeFileSync(stage,JSON.stringify({...fresh,body:fresh.body.map(b=>b.toString('base64'))}))
    return fresh
  })()
  // Everything after this point runs on exactly what the game will load.
  const solid=new Solid(...unpack(packed))
  const number=new Map(nav.map((a,i)=>[a.id,i])),modes=new Map(tested.edgePlans.map(e=>[e.key,e.mode==='walk'?0:e.mode==='crouch'?2:1])),accepted=new Set(tested.acceptedEdges)
  const areas=nav.map(a=>({x:a.x-ox,y:a.y-oy,z:a.z-oz,corners:a.corners.map(c=>[c[0]-ox,c[1]-oy,c[2]-oz]),
    links:a.portals.filter(p=>accepted.has(a.id+'>'+p.to)&&number.has(p.to)).map(p=>({to:number.get(p.to),...doorway(p,nav[number.get(p.to)].corners).reduce((o,q,i)=>({...o,[i?'b':'a']:[q[0]-ox,q[1]-oy,q[2]-oz]}),{}),mode:modes.get(a.id+'>'+p.to)??0}))}))
  const before=areas.reduce((n,a)=>n+a.links.length,0),{stand,failed}=audit(solid,areas)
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
  const header={id,...packed.header,ladders,
    areas:areas.map((a,i)=>[...(stand[i]?[stand[i].x,stand[i].y,stand[i].z]:[a.x,a.y,a.z]).map(cm),stand[i]?stand[i].low?1:0:2,a.corners.flat().map(cm),a.links.map(l=>[l.to,l.mode,...[...l.a,...l.b].map(cm)])])}
  const solidData=pack(header,...packed.body)
  const broken=new Set((privateEntities(id)?.objects||[]).map(o=>o.id))
  const hidden=name=>name.startsWith('door-')||broken.has(name)
  const art=scene(id,dir,origin,hidden)
  // Two tiling grey textures, one for walls and one for the ground.
  const tones=await source('client/map-finishes/'+id+'.js')
  const sky=fs.readFileSync(path.join(sourceDir,'client/flat-skies',id+'.webp')),radar=fs.readFileSync(path.join(mapsDir,'radars',id+'.png')),r=radars[id],px=.0254*r.scale
  fs.writeFileSync(path.join(OUT,'fuse-maps',id+'.js'),packet('fuse-district',[id,art.data.toString('base64'),sky.toString('base64'),radar.toString('base64'),tones.packed,tones.finishes.map(([,metres,contrast])=>[metres,contrast])]))
  fs.writeFileSync(path.join(OUT,'fuse-maps',id+'-solid.js'),packet('fuse-solid',[id,solidData.toString('base64')]))
  console.log(id,'faces',meta.physics.triangles,'>',packed.count,'links',before,'failed',failed,'solid KB',solidData.length>>10,'scene KB',art.data.length>>10,'triangles',art.triangles)
  return {name:NAMES[id],w,h,yaw:skies[id].yaw,
    // Left edge, top edge and width of the square radar image in map metres.
    radar:[r.pos_x*.0254-ox,-r.pos_y*.0254-oz,px*1024].map(v=>+v.toFixed(3)),
    spawns:[seats('T'),seats('CT')],sites:[site('A'),site('B')],
    preview:fs.readFileSync(path.join(sourceDir,'scripts/maps/mode-previews',id+'-thumb.webp')).toString('base64')}
}
// The mirror image of solidParts, shared in spirit with fuse-terrain.js.
function unpack({header:{points,faces,low,scale},body:[verts,index]}){
  const P=new Float32Array(points*3),n=points*3
  for(let c=0;c<3;c++)for(let i=0,last=0;i<points;i++){const k=c*points+i,z=verts[k]|verts[n+k]<<8;last=(last+((z>>>1)^-(z&1)))&65535;P[i*3+c]=low[c]+last*scale[c]}
  const m=index.length/3,tri=new Float32Array(m*3),mask=new Uint8Array(m/3)
  for(let i=0,top=0;i<m;i++){const v=top-(index[i]|index[m+i]<<8|index[2*m+i]<<16);if(v===top)top++;tri.set(P.subarray(v*3,v*3+3),i*3)}
  let at=0;for(const [bits,count] of faces){mask.fill(bits,at,at+count);at+=count}
  return [tri,mask]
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
