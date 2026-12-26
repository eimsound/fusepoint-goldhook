// Everything a hook can grab. One instanced mesh per shape, sized so that its
// outline matches the radius used by the rules.
import * as THREE from '../../vendor/three.js'
import {commitInstances,uploadUsed} from '../kit/buffer.js'
import {ORE} from '../mine.js'
import {S,mix,clamp,damp,seat,wx,wy} from './space.js'
import {prop} from '../kit/lantern.js'
import {ROCK,PAINT,STEEL,GOLD,PLAIN} from './surface.js'

const {sin,PI,min,max}=Math,CAP=56
const SHAPES={
  gold:['sycee','nugget'],ruby:['garnet','coral'],rock:['slate','basalt'],
  crown:['silver','lode'],bed:['socket']
}

// The cave shader needs local coordinates and four surface channels. Keep the
// Blender mesh immutable so a second renderer can share its decoded buffers.
function oreMesh(key){
  const g=prop(key).clone(),{position,color,aTag}=g.attributes
  const n=position.count,surf=new Uint8Array(4*n),jaw=key==='grab'?new Float32Array(n):null
  const stone=['slate','basalt','socket'].includes(key),silver=key==='silver'||key==='lode'
  delete g.userData.shared
  for(let i=0;i<n;i++){
    const tag=aTag.getX(i),gold=color.getX(i)>.57&&color.getY(i)>.22&&color.getZ(i)<.24
    if(jaw)jaw[i]=tag===1?-1:tag===2?1:0
    const paint=jaw&&tag===3
    const kind=stone?ROCK:paint?PAINT:gold?GOLD:silver||jaw?STEEL:PLAIN
    surf.set(stone?[204,14,key==='socket'?255:0,kind]:[silver?68:82,gold?172:silver?181:74,0,kind],4*i)
  }
  g.setAttribute('loc',position)
  g.setAttribute('surf',new THREE.BufferAttribute(surf,4,true))
  if(jaw)g.setAttribute('jaw',new THREE.BufferAttribute(jaw,1))
  return g
}
function mole(material){
  const mesh=new THREE.Group(),b={}
  const part=(key,x,y,z)=>{
    const m=new THREE.Mesh(oreMesh(key),material)
    m.position.set(x,y,z);m.castShadow=m.receiveShadow=true
    ;(b.root||mesh).add(m)
    return m
  }
  b.root=part('scout',0,0,0)
  b.drill=part('borer',.4,-.02,0)
  b.fan=part('rotor',0,.34,0)
  b.bag=part('satchel',-.06,-.3,.02)
  return {mesh,b}
}

const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(),P=new THREE.Vector3(),K=new THREE.Vector3()
export class Ores{
  constructor(scene,surfaces){
    this.group=new THREE.Group();scene.add(this.group);this.live=new Map();this.pools={};this.surfaces=surfaces
    const solid=surfaces.solid(),ore=surfaces.solid({mineral:true}),gem=surfaces.gem()
    for(const [k,list] of Object.entries(SHAPES))this.pools[k]=list.map(key=>{const m=new THREE.InstancedMesh(oreMesh(key),k==='ruby'?gem:ore,k==='bed'?CAP*2:CAP);m.castShadow=k!=='bed';m.receiveShadow=true;m.frustumCulled=false;m.count=0;this.group.add(m);return m})
    const j=oreMesh('grab');this.claws=new THREE.InstancedMesh(j,surfaces.solid({jaw:true}),160);this.tint=new THREE.InstancedBufferAttribute(new Float32Array(640),4);j.setAttribute('tint',this.tint)
    this.batches=Object.values(this.pools).flat()
    for(const m of [...this.batches,this.claws])m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    for(const m of this.batches)m.userData.pose=new Float64Array(m.instanceMatrix.count*9).fill(NaN)
    this.tint.setUsage(THREE.DynamicDrawUsage);this.claws.count=0
    this.claws.castShadow=true;this.claws.receiveShadow=true;this.claws.frustumCulled=false;this.group.add(this.claws);this.nClaw=0
    this.moles=Array.from({length:4},()=>{const r=mole(solid);r.mesh.visible=false;this.group.add(r.mesh);return r});this.clear()
  }
  clear(){this.live.clear();this.fresh=true}
  begin(left=-Infinity,right=Infinity){
    for(const m of this.batches){m.count=0;m.userData.dirty=false}
    this.left=left-94;this.right=right+94
    this.nClaw=0;this.nMole=0
    for(const m of this.moles)m.mesh.visible=false
  }
  // Keep the lifetime of every ore and socket, including off-camera ones. A
  // stationary slot requires neither quaternion composition nor a GPU upload.
  put(kind,variant,x,y,z,rx,ry,rz,s,cam){
    if(x<this.left||x>this.right)return
    const list=this.pools[kind],m=list[variant%list.length]
    if(m.count>=m.instanceMatrix.count)return
    if(z)seat(P,x,y,z,cam);else P.set(wx(x),wy(y),0)
    const n=m.count++,j=n*9,pose=m.userData.pose
    const sx=typeof s==='number'?s:s[0],sy=typeof s==='number'?s:s[1],sz=typeof s==='number'?s:s[2]
    if(pose[j]===P.x&&pose[j+1]===P.y&&pose[j+2]===z&&pose[j+3]===rx&&pose[j+4]===ry&&
       pose[j+5]===rz&&pose[j+6]===sx&&pose[j+7]===sy&&pose[j+8]===sz)return
    pose[j]=P.x;pose[j+1]=P.y;pose[j+2]=z;pose[j+3]=rx;pose[j+4]=ry
    pose[j+5]=rz;pose[j+6]=sx;pose[j+7]=sy;pose[j+8]=sz
    M.compose(P,Q.setFromEuler(E.set(rx,ry,rz,'XYZ')),K.set(sx,sy,sz))
    m.setMatrixAt(n,M);m.userData.dirty=true
  }
  claw(x,y,z,angle,size,open,color,cam,twist=0){
    if(this.nClaw>=160||x<this.left-60||x>this.right+60)return
    seat(P,x,y,z,cam);M.compose(P,Q.setFromEuler(E.set(0,twist,angle,'ZYX')),K.set(size,size,size));this.claws.setMatrixAt(this.nClaw,M);this.tint.setXYZW(this.nClaw++,color.r,color.g,color.b,open)
  }
  // o is what the rules hold; held tells where a hook has it and how it hangs.
  item(o,t,dt,cam,held){
    let a=this.live.get(o.id)
    if(!a){a={born:this.fresh?.34:0,x:o.x,y:o.y,z:0,rot:0,pull:0,seed:o.id*1.921%1};this.live.set(o.id,a)}
    a.seen=t;a.born=min(.34,a.born+dt);a.o=o
    const f=held&&!held.focus?damp(26,dt):1;a.x=mix(a.x,held?held.x:o.x,f);a.y=mix(a.y,held?held.y:o.y,f)
    a.pull=held?min(1,a.pull+dt*7):0;a.rot=held?mix(a.rot,held.angle+sin(t*9+a.seed*9)*held.shake,damp(11,dt)):(a.seed-.5)*.7
    // Drifting ore has no socket anchored to its original spawn point.
    if(!held&&o.k!=='koi'&&!o.pace&&a.home===undefined){a.home=[o.x,o.y];a.bed=1}
    const grow=min(1,a.born/.16),pop=grow<1?1+sin(grow*PI)*.14:1,s=grow*pop*(held?.scale??1)
    if(o.k==='koi'){this.mole(o,a,t,dt,cam,held);return a}
    const z=held?.z??mix(0,.42,a.pull),yaw=(a.seed-.5)*.5+(held?sin(t*4+a.seed*7)*held.shake*2:0)
    this.put(o.k,o.id,a.x,a.y,z,held?0:(a.seed*7%1-.5)*.3,yaw,a.rot,s,cam);return a
  }
  mole(o,a,t,dt,cam,held){
    if(a.x<this.left||a.x>this.right)return
    const m=this.moles[this.nMole++];if(!m)return
    const {mesh,b}=m,dir=o.dir||1;mesh.visible=true;seat(mesh.position,a.x,a.y,held?.z??.42,cam);mesh.scale.setScalar(1.08*(held?.scale??1))
    const panic=held?1:0;b.root.rotation.set(0,(dir>0?0:PI)+sin(t*2.2)*.12+(panic?sin(t*21)*.35:0),held?a.rot:sin(t*4+o.id)*.1*dir);b.root.scale.setScalar(1+panic*sin(t*26)*.04)
    b.drill.rotation.x=t*(panic?38:16);b.fan.rotation.y=t*34;b.bag.rotation.z=sin(t*5.1+1)*.24-(panic?0:.22);b.bag.rotation.x=sin(t*4.3)*.12
  }
  finish(t,dt,cam){
    for(const [id,a] of this.live){
      if(a.home){
        // An emptied socket stays open for a moment, then the rock settles.
        const here=a.seen===t&&!a.pull;a.bed=here?1:max(0,a.bed-dt*.8);const s=ORE[a.o.k].r*S*clamp(a.born/.2)*min(1,a.bed*2.4)
        if(s>.01){
          const size=a.socket??=[0,0,1];size[0]=size[1]=s
          this.put('bed',0,a.home[0],a.home[1],-.12,0,0,a.seed*6.28,size,cam)
        }
      }
      if(a.seen!==t&&!(a.bed>0&&a.home))this.live.delete(id)
    }
    this.fresh=false
    for(const m of this.batches){
      m.visible=m.count>0
      if(m.userData.dirty)uploadUsed(m.instanceMatrix,m.count)
    }
    commitInstances(this.claws,this.nClaw);uploadUsed(this.tint,this.nClaw)
  }
  dispose(){this.group.traverse(o=>{o.geometry?.dispose();if(o.isInstancedMesh)o.dispose();o.skeleton?.dispose()});this.group.removeFromParent()}
}
export {SHAPES,oreMesh}
