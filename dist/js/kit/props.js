// Small shared objects. `goods(kind)` is centred on its base and about 0.35 m tall.
import * as THREE from '../../vendor/three.js'
import {material,glow} from './materials.js'
const part=(g,m,x=0,y=0,z=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;return o}
export function goods(kind){
  const g=new THREE.Group()
  if(kind==='fish'){const b=part(new THREE.SphereGeometry(.22,16,10),material('lacquer',{color:'#d8552e'}),0,.14);b.scale.set(1.5,.6,.6);g.add(b,part(new THREE.ConeGeometry(.14,.2,4),material('lacquer',{color:'#f0a03a'}),-.38,.14))}
  else if(kind==='bun')g.add(part(new THREE.SphereGeometry(.24,18,10,0,6.2832,0,1.6),material('dough'),0,.03),part(new THREE.SphereGeometry(.05,8,6),material('lacquer'),0,.28))
  else if(kind==='orange')g.add(part(new THREE.SphereGeometry(.2,18,12),material('skin',{color:'#f08a24',wear:'#c85a10'}),0,.2),part(new THREE.SphereGeometry(.05,8,6),material('cloth',{color:'#3f8a3c'}),0,.4))
  else if(kind==='envelope')g.add(part(new THREE.RoundedBoxGeometry(.4,.1,.28,2,.03),material('lacquer'),0,.06),part(new THREE.CylinderGeometry(.07,.07,.12,16),material('gold'),0,.07))
  else g.add(part(new THREE.RoundedBoxGeometry(.4,.32,.4,2,.05),material('lacquer'),0,.17),part(new THREE.BoxGeometry(.42,.06,.42),material('gold'),0,.18))
  return g
}
export function lantern(scale=1){
  const g=new THREE.Group(),body=part(new THREE.SphereGeometry(.4,18,12),material('paper',{color:'#d92f22',wear:'#8e1512',glow:'#ff5a24',power:1.3}))
  body.scale.y=.82;g.add(body,part(new THREE.CylinderGeometry(.17,.17,.09,14),material('gold'),0,.34),part(new THREE.CylinderGeometry(.17,.17,.09,14),material('gold'),0,-.34),part(new THREE.CylinderGeometry(.02,.05,.36,8),material('gold'),0,-.55))
  g.scale.setScalar(scale);return g
}
export function rocket(){
  const g=new THREE.Group(),b=part(new THREE.CylinderGeometry(.07,.07,.36,10),material('lacquer'));b.rotation.z=-Math.PI/2
  const n=part(new THREE.ConeGeometry(.09,.16,10),material('gold'),.25);n.rotation.z=-Math.PI/2
  g.add(b,n,part(new THREE.SphereGeometry(.09,8,6),glow('#ffb347',4),-.22));return g
}
