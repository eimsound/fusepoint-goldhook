// One batch spans several streets, so the bounds of the batch nearly always hit
// the camera. Keep the Blender transforms immutable and pack just the visible rows.
import * as THREE from '../../vendor/three.js'
import {commitInstances} from '../kit/buffer.js'

function bounds(mesh,matrix,sun,hop=0){
  const geometry=mesh.geometry
  if(!geometry.boundingBox)geometry.computeBoundingBox()
  const box=geometry.boundingBox.clone().applyMatrix4(matrix)
  box.max.y+=hop
  // Keep off-camera casters until their entire footprint leaves the ground.
  // A small guard covers camera shake after the lens has been composed.
  if(mesh.castShadow&&sun){
    const travel=Math.max(0,box.max.y)/sun[1]
    const dx=-travel*sun[0],dz=-travel*sun[2]
    box.min.x+=Math.min(0,dx);box.max.x+=Math.max(0,dx)
    box.min.z+=Math.min(0,dz);box.max.z+=Math.max(0,dz)
    box.min.y=Math.min(box.min.y,0)
  }
  return box.expandByScalar(.36)
}

export class Scenery{
  constructor(nodes,sun){
    this.sun=sun
    this.view=new THREE.Frustum()
    this.vp=new THREE.Matrix4()
    this.static=[]
    const m=new THREE.Matrix4()
    for(const mesh of nodes){
      if(!mesh.isInstancedMesh||!mesh.count)continue
      const boxes=[]
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,m)
        boxes.push(bounds(mesh,m,sun))
      }
      mesh.frustumCulled=false
      mesh.matrixAutoUpdate=false
      const slots=new Int32Array(mesh.count)
      for(let i=0;i<slots.length;i++)slots[i]=i
      this.static.push({mesh,boxes,slots,transforms:mesh.instanceMatrix.array.slice(),colors:mesh.instanceColor?.array.slice()})
    }
  }
  spectator(mesh,matrix){return bounds(mesh,matrix,this.sun,.23)}
  compose(camera){
    camera.updateMatrixWorld()
    const view=this.view
    view.setFromProjectionMatrix(this.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for(const {mesh,boxes,slots,transforms,colors} of this.static){
      const ma=mesh.instanceMatrix.array,ca=mesh.instanceColor?.array
      let n=0,dirty=false
      for(let i=0;i<boxes.length;i++){
        if(!view.intersectsBox(boxes[i]))continue
        if(slots[n]!==i){
          for(let j=0;j<16;j++)ma[n*16+j]=transforms[i*16+j]
          if(ca)for(let j=0;j<3;j++)ca[n*3+j]=colors[i*3+j]
          slots[n]=i;dirty=true
        }
        n++
      }
      if(dirty)commitInstances(mesh,n)
      else{mesh.count=n;mesh.visible=n>0}
    }
    return view
  }
}
