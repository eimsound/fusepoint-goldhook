// The scene director supplies coordinates only. Shapes, UVs and lighting colours
// are exported from the Blender stage library.
import * as THREE from '../../vendor/three.js'
import {swatches,meshes} from '../art/town.js'
import {decode,pixels} from './library.js'
let paint,shared
export const model=key=>decode(meshes[key])
export function facade(){
  paint??=pixels(typeof document==='undefined'?new THREE.Texture():new THREE.TextureLoader().load('data:image/png;base64,'+swatches))
  const material=new THREE.MeshBasicMaterial({vertexColors:true,map:paint,side:THREE.DoubleSide,toneMapped:false})
  material.userData.shared=true
  return material
}
export const sharedFacade=()=>shared??=facade()
export function place(parent,key,x=0,y=0,z=0,turn=0,scale=1){
  const o=new THREE.Mesh(model(key),shared??=facade())
  o.name='Blender / '+key
  o.position.set(x,y,z);o.rotation.y=turn
  if(Array.isArray(scale))o.scale.set(...scale);else o.scale.setScalar(scale)
  o.updateMatrix();o.matrixAutoUpdate=false
  o.castShadow=true;o.userData.batch=true;parent.add(o)
  return o
}
export function districts(parent,sites,shadow=true){
  const grouped=new Map(),tmp=new THREE.Object3D()
  for(const [key,x=0,y=0,z=0,ry=0,s=1] of sites){
    if(!grouped.has(key))grouped.set(key,[])
    tmp.position.set(x,y,z);tmp.rotation.set(0,ry,0)
    if(Array.isArray(s))tmp.scale.set(...s);else tmp.scale.setScalar(s)
    tmp.updateMatrix();grouped.get(key).push(tmp.matrix.clone())
  }
  for(const [key,list] of grouped){
    const mesh=new THREE.InstancedMesh(model(key),shared??=facade(),list.length)
    list.forEach((m,i)=>mesh.setMatrixAt(i,m))
    mesh.name='Blender / '+key;mesh.castShadow=shadow;parent.add(mesh)
  }
}
