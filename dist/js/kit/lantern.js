// Immutable meshes authored in art/lantern.py. Clone only for mutable batches.
import * as THREE from '../../vendor/three.js'
import {meshes} from '../art/lantern.js'
import {decode} from './library.js'

export const prop=name=>decode(meshes[name])
export function ornament(name,material){
  const mesh=new THREE.Mesh(prop(name),material)
  mesh.name='Blender / '+name
  mesh.castShadow=true
  mesh.receiveShadow=true
  return mesh
}
export function lacquer(){
  return new THREE.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.12,side:THREE.DoubleSide})
}
