// Ten chubby relatives. Pose is derived from simulation state every frame, so
// animation needs no clips and stays in sync over the network.
import * as THREE from '../../vendor/three.js'
import {material} from './materials.js'

import {CAST} from '../cast.js'
export {CAST}
const mesh=(g,m,x=0,y=0,z=0,s)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);if(s)o.scale.set(...s);o.castShadow=true;return o}
const ball=(r,w=20)=>new THREE.SphereGeometry(r,w,Math.ceil(w*.7))
function hat(kind,coat,trim){
  const g=new THREE.Group()
  if(kind==='chef')g.add(mesh(new THREE.CylinderGeometry(.24,.22,.22,18),coat,0,.3),mesh(ball(.29),coat,0,.48,0,[1,.7,1]))
  else if(kind==='wealth')g.add(mesh(new THREE.CylinderGeometry(.27,.3,.26,18),coat,0,.3),mesh(new THREE.BoxGeometry(.06,.07,1.05),trim,0,.34))
  else if(kind==='bun'||kind==='flower')g.add(mesh(ball(.17),material('rubber',{color:'#2b1c18'}),-.12,.4),mesh(ball(.09),trim,.05,.42,.18))
  else if(kind==='tiger')g.add(mesh(ball(.36),coat,-.03,.12,0,[1,.8,1.04]),mesh(ball(.11),trim,0,.38,.24),mesh(ball(.11),trim,0,.38,-.24))
  else g.add(mesh(ball(.36),coat,-.04,.12,0,[1,.82,1.05]),mesh(ball(kind==='pom'?.13:.07),trim,0,.45),mesh(new THREE.TorusGeometry(.31,.07,8,20),trim,.02,.15,0))
  if(kind!=='bun'&&kind!=='flower')g.children.at(-1).rotation.x=kind==='tiger'||kind==='wealth'||kind==='chef'?0:Math.PI/2
  return g
}
export class Hero{
  constructor(skin=0,{ring}={}){
    const c=CAST[skin]||CAST[0],coat=material('cloth',{color:c.coat,wear:'#2a1512'}),trim=material('cloth',{color:c.trim}),skinM=material('skin'),dark=material('rubber')
    this.cast=c;this.group=new THREE.Group();this.body=new THREE.Group();this.torso=new THREE.Group();this.head=new THREE.Group()
    this.torso.add(mesh(ball(.44,24),coat,0,0,0,[.94*c.girth,1,c.girth]),mesh(new THREE.TorusGeometry(.4*c.girth,.055,8,24),trim,0,-.1))
    this.torso.children[1].rotation.x=Math.PI/2
    this.head.add(mesh(ball(.33,24),skinM),mesh(ball(.055,10),dark,.29,.05,.12),mesh(ball(.055,10),dark,.29,.05,-.12),mesh(ball(.07,10),material('skin',{color:'#e89a80'}),.33,-.04),hat(c.hat,coat,trim))
    this.arms=[-1,1].map(s=>{const a=new THREE.Group();a.add(mesh(new THREE.CapsuleGeometry(.105,.24,6,12),coat,0,-.17),mesh(ball(.115,12),skinM,0,-.38));a.position.set(0,.2,s*.42*c.girth);return a})
    this.legs=[-1,1].map(s=>{const a=new THREE.Group();a.add(mesh(new THREE.CapsuleGeometry(.12,.16,6,12),dark,0,-.13),mesh(ball(.14,12),dark,.06,-.29,0,[1.35,.75,1]));a.position.set(0,.42,s*.18);return a})
    this.torso.position.y=.78;this.head.position.y=1.36
    this.body.add(this.torso,this.head,...this.arms.map(a=>{a.position.y+=.78;return a}),...this.legs)
    this.group.add(this.body);this.phase=0;this.squash=0;this.lean=0
    if(ring){
      this.ring=new THREE.Mesh(new THREE.RingGeometry(.58,.7,32),new THREE.MeshBasicMaterial({color:ring,transparent:true,opacity:.85,depthWrite:false}))
      this.ring.rotation.x=-Math.PI/2;this.ring.position.y=.03;this.group.add(this.ring)
    }
  }
  // p is a player state; extra fields are optional.
  update(p,dt,t){
    const speed=Math.hypot(p.vx||0,p.vz||0),b=this.body
    this.group.position.set(p.x,p.y||0,p.z);this.group.scale.setScalar(p.size||1)
    b.rotation.set(0,-p.a,0)
    this.phase+=speed*dt*2.3
    const run=Math.min(1,speed/6),swing=Math.sin(this.phase)*run
    if(this.wasAir&&p.ground)this.squash=.28
    this.wasAir=!p.ground;this.squash=Math.max(0,this.squash-dt*1.7)
    const q=1-this.squash+(!p.ground&&!(p.tumble>0)?.07:0)
    b.scale.set(1/Math.sqrt(q),q,1/Math.sqrt(q));b.position.y=Math.abs(Math.cos(this.phase))*run*.07
    this.legs[0].rotation.z=swing*.95;this.legs[1].rotation.z=-swing*.95
    const carry=(p.stack?.length||0)>0
    for(const [i,a] of this.arms.entries())a.rotation.set(carry?0:(i?-.25:.25),0,carry?2.85:(i?swing:-swing)*.9)
    this.torso.rotation.z=-run*.16;this.head.rotation.z=run*.05+Math.sin(t*2+this.phase)*.03
    if(p.dash>0){b.rotation.y+=Math.PI;this.torso.rotation.z=.75;this.arms.forEach(a=>a.rotation.z=-1.4)}
    if(p.tumble>0){
      this.spin=(this.spin||0)+dt*(6+speed*1.3);b.position.y=.45
      b.rotation.set(0,Math.atan2(-(p.vz||0),p.vx||.01),-this.spin,'YZX');this.arms.forEach((a,i)=>a.rotation.z=Math.sin(t*19+i*2)*2)
    }else this.spin=0
    this.group.visible=!(p.inv>0&&!(p.tumble>0)&&Math.sin(t*32)>.45)
  }
  dispose(){this.group.traverse(o=>{o.geometry?.dispose();if(o.material&&!o.material.userData.shared)o.material.dispose()});this.group.removeFromParent()}
}
