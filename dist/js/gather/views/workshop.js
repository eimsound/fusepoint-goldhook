import * as THREE from '../../../vendor/three.js'
import {meshes} from '../../art/gather.js'
import {decode} from '../../kit/library.js'
import {model,sharedFacade} from '../../kit/town.js'
import {prop as festival} from '../../kit/lantern.js'
import {geometry as party,lacquer} from '../../classic/sculpt.js'
import {shade,halo} from '../../kit/decals.js'
import {release} from '../../kit/engine.js'

// A coloured mask baked on specific Blender faces lets a single instance
// change silk, paper or paint without recolouring brass, eyes and shadows.
let painted,festivalMat,partyMat,solid,plain,line,ring,orb,slab
function art(){
  if(painted)return painted
  painted=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.66,metalness:.07})
  painted.userData.shared=true
  painted.onBeforeCompile=sh=>{
    sh.vertexShader='attribute vec3 aTag;\n'+sh.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      #ifdef USE_INSTANCING_COLOR
        if(aTag.x<.5)vColor.rgb=color.rgb;
      #endif`)
  }
  painted.customProgramCacheKey=()=>'village-lacquer'
  return painted
}
function shared(item){item.userData.shared=true;return item}
function object(id){
  const name=id.slice(2)
  let mesh
  if(id.startsWith('p/'))mesh=new THREE.Mesh(party(name),partyMat??=lacquer())
  else if(id.startsWith('t/'))mesh=new THREE.Mesh(model(name),sharedFacade())
  else if(id.startsWith('l/'))mesh=new THREE.Mesh(festival(name),festivalMat??=shared(new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.64,metalness:.08})))
  else if(id==='shade')mesh=shade()
  else if(id==='halo')mesh=halo()
  else if(id==='rod'||id==='glint'||id==='band'||id==='point'||id==='plate'){
    solid??=shared(new THREE.MeshStandardMaterial({roughness:.74,side:THREE.DoubleSide}))
    plain??=shared(new THREE.MeshBasicMaterial({side:THREE.DoubleSide,toneMapped:false}))
    const geo=id==='plate'?(slab??=shared(new THREE.BoxGeometry(1,1,1))):
      id==='point'?(orb??=shared(new THREE.IcosahedronGeometry(1,1))):
      id==='band'?(ring??=shared(new THREE.TorusGeometry(1,.033,6,48))):
      (line??=shared(new THREE.CylinderGeometry(1,1,1,7)))
    mesh=new THREE.Mesh(geo,id==='rod'||id==='plate'?solid:plain)
  }else{
    if(!Object.hasOwn(meshes,id))throw Error('Missing village model '+id)
    mesh=new THREE.Mesh(decode(meshes[id]),art())
  }
  mesh.name='Village / '+id
  mesh.castShadow=mesh.receiveShadow=!['halo','shade','glint','point','band'].includes(id)
  mesh.userData.batch=true;mesh.userData.tint??=new THREE.Color()
  return mesh
}
const up=new THREE.Vector3(0,1,0),axis=new THREE.Vector3()
// Dynamic props keep their mesh between frames and join Stage's instanced
// batches. No scene traversal or allocation for discarded snapshots.
export class Props{
  constructor(parent){this.xScale=1;this.root=new THREE.Group();parent.add(this.root);this.rows=new Map()}
  begin(){for(const row of this.rows.values())row.n=0}
  put(id,x,y,z,scale=1,yaw=0,color='#ffffff',pitch=0,roll=0){
    let row=this.rows.get(id)
    if(!row)this.rows.set(id,row={list:[],n:0})
    let mesh=row.list[row.n++]
    if(!mesh){mesh=object(id);row.list.push(mesh);this.root.add(mesh)}
    mesh.visible=true;mesh.position.set(x*this.xScale,y,z);mesh.rotation.set(pitch,yaw,roll,'YXZ')
    if(Array.isArray(scale))mesh.scale.set(...scale)
    else mesh.scale.setScalar(scale)
    if(this.xScale!==1){
      if(['plate','feastTable','plank','stall','t/garden','letter','t/home','t/gate'].includes(id))mesh.scale.x*=this.xScale
      if(['pan','stool','pedestal','sachet','tray','basin','present'].includes(id))mesh.scale.multiplyScalar(Math.sqrt(this.xScale))
      if(id==='beam')mesh.scale.x*=this.xScale
    }
    mesh.userData.tint.set(color)
    return mesh
  }
  rod(a,b,r,c,lit=false){
    axis.set((b.x-a.x)*this.xScale,(b.y||0)-(a.y||0),b.z-a.z)
    const n=axis.length()
    if(n<.0001)return
    const o=this.put(lit?'glint':'rod',(a.x+b.x)/2,(a.y||0)+axis.y/2,a.z+axis.z/2,[r,n,r],0,c)
    o.quaternion.setFromUnitVectors(up,axis.normalize())
    return o
  }
  shadow(x,y,z,w,h=w,k=.88){
    this.put('shade',x,y+.027,z,[w,k,h],0,'#000000')
  }
  glow(x,y,z,r,color,k=.33){
    this.put('halo',x,y,z,r,0,color).userData.tint.multiplyScalar(k)
  }
  end(){
    for(const {n,list} of this.rows.values())for(let i=n;i<list.length;i++)list[i].visible=false
  }
  dispose(){release(this.root);this.rows.clear()}
}
