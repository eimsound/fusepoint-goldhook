import * as THREE from '../../../vendor/three.js'
import {material} from '../../kit/materials.js'
import {release} from '../../kit/engine.js'
export class StubView{
  constructor({stage,level}){
    this.root=new THREE.Group();stage.scene.add(this.root);stage.setMood('night')
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(level.w+40,level.d+40,1,1),material('snow'))
    floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;this.root.add(floor)
    for(const o of level.solids){
      const m=new THREE.Mesh(new THREE.RoundedBoxGeometry(o.w,o.h,o.d,3,.08),material('wood',{snow:.9}))
      m.position.set(o.x,o.y+o.h/2,o.z);m.castShadow=m.receiveShadow=true;this.root.add(m)
    }
  }
  update(){}
  dispose(){release(this.root)}
}
