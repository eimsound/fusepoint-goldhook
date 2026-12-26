// Static props are merged by material. Cull their original bounds first, then
// repack only the index stream on visibility changes. This leaves the vertex
// buffers (including Blender normals, colours and UV seams) untouched.
import * as THREE from '../../../vendor/three.js'
import {uploadUsed,commitInstances} from '../../kit/buffer.js'

export class SceneClip{
  constructor(){
    this.frustum=new THREE.Frustum()
    this.matrix=new THREE.Matrix4()
    this.draw=[]
  }
  update(camera){
    camera.updateMatrixWorld()
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for(const submit of this.draw)submit(this.frustum,camera)
  }
  geometry(mesh,sources,pad=0,selectors){
    const submit=indexClip(mesh,sources,pad,selectors)
    if(submit)this.draw.push(submit)
  }
  // For seats, lamps and other fixed transforms with shader animation.
  instances(mesh,pad=0,mask){
    const g=mesh.geometry
    if(!g.boundingSphere)g.computeBoundingSphere()
    const matrices=mesh.instanceMatrix.array.slice(),colors=mesh.instanceColor?.array.slice()
    const instances=[]
    for(let i=0;i<mesh.count;i++){
      this.matrix.fromArray(matrices,i*16)
      const sphere=g.boundingSphere.clone().applyMatrix4(this.matrix);sphere.radius+=pad
      instances.push({sphere,mask:mask?.[i],matrix:matrices.subarray(i*16,i*16+16),color:colors?.subarray(i*3,i*3+3),visible:true})
    }
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.instanceColor?.setUsage(THREE.DynamicDrawUsage)
    this.draw.push(clip=>{
      let changed=false
      for(const part of instances){
        const visible=!part.mask?.cut&&clip.intersectsSphere(part.sphere)
        if(part.visible!==visible){part.visible=visible;changed=true}
      }
      if(!changed)return
      let count=0
      for(const part of instances)if(part.visible){
        mesh.instanceMatrix.array.set(part.matrix,count*16)
        if(colors)mesh.instanceColor.array.set(part.color,count*3)
        count++
      }
      commitInstances(mesh,count)
    })
  }
}

// Each source is already in world space. Pad the bounds of shadow casters so
// they can still shade a nearby player after leaving the edge of the picture.
export function indexClip(mesh,sources,pad=0,selectors){
  if(sources.length<2)return
  const g=mesh.geometry,idx=g.index,all=idx.array.slice()
  let start=0
  const parts=sources.map(source=>{
    if(!source.boundingSphere)source.computeBoundingSphere()
    const sphere=source.boundingSphere.clone();sphere.radius+=pad
    const end=start+source.index.count,indices=all.subarray(start,end);start=end
    const choose=selectors?.get(source)?.(source,indices)
    return {sphere,indices,choose,current:indices}
  })
  idx.setUsage(THREE.DynamicDrawUsage)
  return (clip,camera,reach)=>{
    let changed=false
    for(const part of parts){
      const sphere=part.sphere
      const inFog=reach&&sphere.center.distanceToSquared(camera.position)>(reach+sphere.radius)**2
      const next=inFog||!clip.intersectsSphere(sphere)?null:part.choose?part.choose():part.indices
      if(part.current!==next){part.current=next;changed=true}
    }
    if(!changed)return
    let count=0
    for(const part of parts)if(part.current){
      idx.array.set(part.current,count);count+=part.current.length
    }
    mesh.visible=count>0;g.setDrawRange(0,count);uploadUsed(idx,count)
  }
}
