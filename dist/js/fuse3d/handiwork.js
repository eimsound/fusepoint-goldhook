// What busy hands hold: the core with its keypad while it is being armed, and a
// pair of cutters for whoever takes it apart. One set for the first-person view
// and a small one for everybody seen from outside.
import * as THREE from '../../vendor/three.js'
import {ornament} from '../kit/lantern.js'

const {sin,cos,min,max,floor,PI,exp}=Math
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t),span=(t,a,b)=>ease((t-a)/(b-a))
const CODE='7355608',ROWS=['123','456','789','*0#']
// The code goes in between these shares of the job.
const FROM=.17,TO=.79
export const typed=t=>max(0,min(CODE.length,floor((t-FROM)/(TO-FROM)*CODE.length+1e-6)))
const V=(x,y,z)=>new THREE.Vector3(x,y,z)
const turn=(x,y,z)=>new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(...x).normalize(),V(...y).normalize(),V(...z).normalize()))
// +X along the fingers, +Y from pinky to index.
const CARRY=turn([.2,.3,-.93],[-.957,.25,-.13],[.194,.916,.34]).normalize()
const PRESS=turn([-.779,-.1,-.619],[.119,-.993,.012],[-.616,-.064,.786]).normalize()
const SQUEEZE=turn([0,0,-1],[0,1,0],[1,0,0])
const finger=V(0,0,0),pole=V(-1,.5,.4).normalize(),into=V(0,0,-1)
const flat=color=>new THREE.MeshBasicMaterial({color,toneMapped:false})

function keypad(){
  const root=new THREE.Group(),box=new THREE.BoxGeometry(1,1,1),part=(mat,x,y,z,w,h,d)=>{const o=new THREE.Mesh(box,mat);o.position.set(x,y,z);o.scale.set(w,h,d);root.add(o);return o}
  const mats={shell:flat(0x2b3138),rim:flat(0x59646e),key:flat(0xc9c2ac),down:flat(0xff8a3c),lamp:flat(0x5a1712)}
  part(mats.shell,0,0,0,.104,.132,.018);part(mats.rim,0,.044,.0095,.09,.03,.003)
  const keys=new Map();ROWS.forEach((row,j)=>[...row].forEach((c,i)=>keys.set(c,part(mats.key,-.026+i*.026,.012-j*.021,.012,.02,.0155,.008))))
  const lamp=part(mats.lamp,.041,.058,.011,.007,.007,.006)
  let g=null,texture=null,face=null
  if(globalThis.document){
    const c=document.createElement('canvas');c.width=128;c.height=36;g=c.getContext('2d')
    texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace
    face=new THREE.Mesh(new THREE.PlaneGeometry(.084,.0236),new THREE.MeshBasicMaterial({map:texture,toneMapped:false}));face.position.set(0,.044,.0115);root.add(face)
  }
  let shown=null
  return {root,keys,mats,show(n,armed){
    const text=armed?'READY':CODE.slice(0,n).padEnd(7,'-');if(text===shown)return;shown=text;lamp.material=armed?mats.down:mats.lamp
    if(!g)return
    g.fillStyle='#0d1512';g.fillRect(0,0,128,36);g.fillStyle='#8dffb2';g.font='bold 25px monospace';g.textAlign='center';g.textBaseline='middle';g.fillText(text,64,19);texture.needsUpdate=true
  },dispose(){box.dispose();for(const m of Object.values(mats))m.dispose();texture?.dispose();face?.geometry.dispose();face?.material.dispose()}}
}
function cutters(){
  const root=new THREE.Group(),steel=flat(0xaab6bf),grip=flat(0xe2582e),jaws=[],box=new THREE.BoxGeometry(1,1,1)
  for(const s of [-1,1]){
    const half=new THREE.Group(),add=(m,x,y,z,w,h,d,r)=>{const o=new THREE.Mesh(box,m);o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.y=r;half.add(o)}
    add(steel,-s*.006,0,-.034,.009,.012,.06,s*.1);add(steel,s*.004,0,.004,.011,.013,.03,-s*.3);add(grip,s*.019,0,.062,.013,.016,.095,s*.12)
    root.add(half);jaws.push(half)
  }
  return {root,snip(k){jaws[0].rotation.y=-.24*k;jaws[1].rotation.y=.24*k},dispose(){box.dispose();steel.dispose();grip.dispose()}}
}
const STAGE={plant:3.2}
export class Handiwork{
  constructor(material){
    this.root=new THREE.Group();this.root.visible=false
    this.core=ornament('hexCharge',material);this.core.frustumCulled=false
    // The big firework shrinks to something two hands can hold.
    this.core.geometry.computeBoundingBox();const b=this.core.geometry.boundingBox,k=.21/(b.max.y-b.min.y)
    this.core.scale.setScalar(k);this.core.position.y=-b.min.y*k-.1
    this.pack=new THREE.Group();this.pad=keypad();this.pad.root.position.set(0,-.006,(b.max.z-b.min.z)*k*.5+.006);this.pack.add(this.core,this.pad.root)
    this.tool=cutters();this.root.add(this.pack,this.tool.root)
    this.on=0;this.t=0;this.kind=0;this.tap=0;this.left={p:V(0,0,0),q:CARRY.clone()};this.right={p:V(0,0,0),q:PRESS.clone()}
    this.target=V(0,0,0)
  }
  // Positions are in camera space. Returns how far the hands have taken over.
  update(p,dt){
    const busy=p.work&&!p.dead?p.work:0
    if(busy&&busy!==this.kind){this.kind=busy;this.t=p.done||0;this.clock=0}
    this.on+=((busy?1:0)-this.on)*(1-exp(-dt*(busy?13:17)));if(!busy&&this.on<.01)this.on=0
    this.root.visible=this.on>.02;if(!this.root.visible)return this.on
    this.clock+=dt
    // Snapshots arrive in steps, the hands move on in between.
    if(busy)this.t+=((p.done||0)-this.t)*min(1,dt*9)+(this.kind===1?dt/STAGE.plant*.4:0)
    const plant=this.kind===1,t=min(1,this.t),low=1-this.on
    this.pack.visible=plant;this.tool.root.visible=!plant
    if(plant){
      const n=typed(t),beat=(t-FROM)/(TO-FROM)*CODE.length%1,lift=span(t,0,.12),set=span(t,.84,1),typing=t>FROM-.03&&t<TO+.02
      const press=typing?max(0,1-Math.abs(beat-.06)*7,1-Math.abs(beat-1.02)*9):0
      this.pack.position.set(-.012+sin(this.clock*1.7)*.0015,-.33+lift*.15-set*.26-low*.3,-.46-set*.14);this.pack.rotation.set(-.42+set*.42,.1*(1-set),.02)
      this.pack.updateMatrix()
      this.pad.show(n,t>TO+.01)
      const next=CODE[min(n,6)],last=CODE[max(0,n-1)]
      for(const [c,o] of this.pad.keys){const hit=press>.4&&typing&&(beat>.5?c===next:c===last);o.material=hit?this.pad.mats.down:this.pad.mats.key;o.position.z=hit?.009:.012}
      // The finger travels to the next key, dips, and leaves for the floor.
      const from=this.pad.keys.get(last).position,to=this.pad.keys.get(next).position,go=span(beat,.25,.85),away=1-span(t,FROM-.09,FROM)+span(t,TO+.02,TO+.08)
      this.target.set(from.x+(to.x-from.x)*go,from.y+(to.y-from.y)*go,.0188+.025*(1-press))
        .add(this.pad.root.position).applyMatrix4(this.pack.matrix)
      this.typing=1-min(1,away)
      this.right.q.copy(PRESS)
      finger.set(.093,.03,-.006).applyQuaternion(PRESS)
      this.right.p.copy(this.target).sub(finger).lerp(finger.set(.135,-.069,.065).applyMatrix4(this.pack.matrix),min(1,away))
      this.left.p.set(-.083,-.119,.046).applyMatrix4(this.pack.matrix);this.left.q.copy(CARRY)
    }else{
      const beat=this.clock*1.35%1,snip=beat<.3?sin(beat/.3*PI):0,wander=floor(this.clock*1.35)
      this.tool.root.position.set(.035+sin(wander*2.4)*.028,-.17-low*.3+cos(wander*1.7)*.012,-.4-snip*.018);this.tool.root.rotation.set(-.5,.22+sin(wander)*.18,-.2);this.tool.snip(1-snip)
      this.tool.root.updateMatrix()
      this.tap=snip
      this.right.p.set(.044,-.008,.118).applyMatrix4(this.tool.root.matrix)
      this.right.q.copy(this.tool.root.quaternion).multiply(SQUEEZE)
      this.left.p.set(-.105,-.215-low*.3,-.4+sin(this.clock*2.1)*.004);this.left.q.copy(CARRY)
    }
    return this.on
  }
  pose(left,right,blend){
    left.position.lerp(this.left.p,blend);left.quaternion.slerp(this.left.q,blend)
    right.position.lerp(this.right.p,blend);right.quaternion.slerp(this.right.q,blend)
    if(blend<.25)return
    if(this.kind===1){
      left.flex('fore','wide',.57)
      right.flex('rest','press',this.typing)
      if(this.typing>.01){
        into.set(0,0,-1).applyQuaternion(this.pack.quaternion)
        right.touch(0,this.target,into,pole,this.typing*blend)
      }
    }else{
      right.flex('wide','fist',.3+.58*this.tap)
      left.flex('rest','pinch',.4)
    }
  }
  dispose(){this.pad.dispose();this.tool.dispose()}
}
