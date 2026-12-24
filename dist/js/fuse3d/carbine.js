// The Blender origin is the grip. The sight, muzzle and hand targets are in metres.
import * as THREE from '../../vendor/three.js'
import {ornament} from '../kit/lantern.js'
import {weaponModel,fitGun,iron} from './armory.js'
import {GUNS} from '../fuse-arms.js'
import {Handiwork} from './handiwork.js'
const {PI,sin,cos,exp,min,max}=Math
export const SIGHT=.118,MUZZLE=[.6,.04,0]
const V=(x,y,z)=>new THREE.Vector3(x,y,z),ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t),span=(t,a,b)=>ease((t-a)/(b-a))
export class Arms{
  constructor(scene,shared){
    this.material=iron();this.fabric=iron(true)
    this.root=new THREE.Group();this.root.name='武器';scene.add(this.root)
    this.gun=new THREE.Group();this.root.add(this.gun)
    const part=(name,parent=this.root)=>{
      const m=ornament(name,this.material)
      m.frustumCulled=false;parent.add(m);return m
    }
    this.body=part('brocade',this.gun)
    this.mag=part('capsule',this.gun)
    this.bolt=part('slide',this.gun)
    this.offhand=this.gun.clone();this.offhand.visible=false;this.root.add(this.offhand)
    this.offhand.children.forEach(o=>o.material=this.material)
    this.charm=part('knot',this.gun)
    this.charm.position.set(.205,.03,-.026)
    this.right=part('mittenR');this.left=part('mittenL')
    this.armR=part('brocadeSleeve');this.armL=part('brocadeSleeve')
    for(const m of [this.armR,this.armL,this.left,this.right])m.material=this.fabric
    this.craft=new Handiwork(this.material);this.root.add(this.craft.root)
    this.kick=this.rise=this.sway=this.roll=0;this.swing=[0,0];this.muzzle=V(0,0,0);this.old=null;this.blast=0;this.step=0;this.push=V(0,0,0)
  }
  place(mesh,x,y,z,rx,ry,rz){mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,rz,'YXZ')}
  fire(){this.kick=1;this.blast=1;this.rise=min(1.6,this.rise+1);this.roll=(Math.random()-.5)*.05}
  // Camera looks down -Z here; the carbine group turns +X into -Z.
  update(p,dt,zoom,yaw,pitch,camera,narrow,steady=false){
    const model=weaponModel(p.gun),weapon=GUNS[p.gun],dual=p.gun==='dual'
    if(this.model!==model){
      this.model=model;fitGun(model,this.body,this.mag,this.bolt)
      this.charm.visible=!model
      this.offhand.visible=dual
      if(dual)fitGun(model,...this.offhand.children)
    }
    if(dual||p.slot===3||p.slot===4)zoom=0
    const craft=this.craft.update(p,dt);if(craft>.05)zoom=0
    const o=this.old||{yaw,pitch},ty=max(-.09,min(.09,(yaw-o.yaw)*.55/max(dt,.004)/60)),tp=max(-.07,min(.07,(pitch-o.pitch)*.5/max(dt,.004)/60));this.old={yaw,pitch}
    const k=1-exp(-dt*13);this.sway+=(ty-this.sway)*k;this.tilt=(this.tilt||0)+(tp-(this.tilt||0))*k
    this.kick*=exp(-dt*17);this.rise*=exp(-dt*7.5);this.blast*=exp(-dt*26);this.roll*=exp(-dt*9)
    const speed=min(1,Math.hypot(p.vx||0,p.vy||0)/155),motion=steady?.22:1,still=(1-zoom*.88)*motion;this.step+=dt*(4+speed*8.5);this.run=(this.run||0)+(speed-(this.run||0))*(1-exp(-dt*9))
    const bob=this.run*still,bx=sin(this.step)*.0075*bob,by=Math.abs(cos(this.step))*.0095*bob+sin(performanceNow(dt,this)*1.6)*.0014*still
    const dash=this.dash=(this.dash||0)+((p.dashing>0?1:0)-(this.dash||0))*(1-exp(-dt*16))
    // Hip to sight. In portrait the hip pose moves in so the gun stays on screen.
    const z=ease(zoom),hx=narrow?.068:.122,mix=(a,b)=>a+(b-a)*z
    this.root.position.copy(camera.position);this.root.quaternion.copy(camera.quaternion)
    let gx=mix(hx,0),gy=mix(narrow?-.205:-.175,-(model?.sight??SIGHT)),gz=mix(narrow?-.335:-.29,-.19),roll=mix(-.045,0),yw=mix(.035,0),pt=mix(.018,0)
    // The gun drops out of sight while the hands are busy with the core.
    gy-=craft*.42;pt-=craft*.7;gz+=craft*.08
    if(model){
      const stow=span(p.draw||0,0,.32)
      gz-=weapon?.slot===2||weapon?.slot===5?.14:.055
      gy-=stow*.26;pt-=stow*.45
      if(p.slot===3){roll+=.44+this.kick*.66;gz-=this.kick*.25;pt+=.13;gx+=.05-this.kick*.2}
      if(p.slot===4){gy+=.04;gx+=.04}
    }
    const r=p.reload>0?1-p.reload/p.reloadMax:0,on=p.reload>0,lift=on?span(r,0,.16)*(1-span(r,.82,1)):0
    gx+=-lift*.03;gy+=lift*.02;roll+=lift*-.42;gz-=lift*.05;pt+=lift*.3;yw+=lift*.2
    gx+=bx-this.sway*.12*motion+dash*.02;gy+=-by-this.tilt*.12*motion-dash*.05;roll+=this.sway*1.5*still-bx*2.2+this.roll+dash*.42*motion;yw+=-this.sway*.7*still;pt+=this.tilt*.7*still-dash*.3*motion
    // The sight must stay on the crosshair, so recoil while aiming is mostly a straight push.
    gz+=this.kick*mix(.052,.03);pt+=this.rise*mix(.05,.004);gy+=this.rise*mix(.004,0)
    const slap=on?exp(-Math.abs(r-.62)*46)*.016+exp(-Math.abs(r-.86)*60)*.012:0;gy+=slap;roll+=slap*3
    this.gun.position.set(gx,gy,gz);this.gun.rotation.set(0,0,0,'YXZ');this.gun.quaternion.setFromEuler(new THREE.Euler(pt,yw,roll,'YXZ')).multiply(TURN)
    this.gun.updateMatrix()
    // Magazine out, fresh one in, then the charging handle.
    const out=span(r,.17,.3),back=span(r,.44,.62),gone=on?max(0,out-back):0
    this.mag.visible=(!model||!!model.mag)&&(!on||gone<.98||weapon?.tube)
    this.mag.position.set(weapon?.tube?0:gone*-.03,weapon?.tube?0:-gone*.24,0);this.mag.rotation.z=weapon?.tube?0:gone*.5
    const pull=on?span(r,.74,.82)*(1-span(r,.85,.89)):0;this.bolt.position.x=-(this.kick>.25?this.kick*.034:0)-pull*.05-(p.ammo||on&&r<.86?0:.034)
    const w=(x,y,z)=>V(x,y,z).applyMatrix4(this.gun.matrix)
    // Right hand rides the grip, left hand the foregrip or the magazine.
    const g=w(-.034,-.034,.022);this.right.position.copy(g);this.right.quaternion.copy(this.gun.quaternion).multiply(GRIP)
    const reach=on?span(r,.02,.15)*(1-span(r,.64,.72)):0,knob=on?span(r,.68,.75)*(1-span(r,.88,.96)):0
    const m=w((model?.magX??.118)-gone*.03,-.1-gone*.24,-.03),f=w(model?.fore??.3,.014,-.016),c=w(-.035-pull*.05,.07,-.045)
    this.left.position.copy(f).lerp(m,reach).lerp(c,knob);this.left.quaternion.copy(this.gun.quaternion).multiply(TMP.copy(FORE).slerp(MAGQ,reach).slerp(BOLT,knob))
    this.left.visible=this.armL.visible=p.slot!==3&&p.slot!==4
    if(dual){
      this.offhand.position.set(-gx,gy,gz+(p.ammo%2?-.04:.025)*this.kick)
      this.offhand.rotation.set(pt,PI/2-yw,-roll,'YXZ')
      this.offhand.updateMatrix()
      this.left.position.set(-.034,-.034,-.022).applyMatrix4(this.offhand.matrix)
      this.left.quaternion.copy(this.offhand.quaternion).multiply(GRIP)
    }
    if(craft>.02){
      // Whichever hand was hidden or on the gun now does the work.
      const {left,right}=this.craft
      if(!this.left.visible)this.left.position.copy(left.p).y-=.3*(1-craft)
      this.left.visible=this.armL.visible=true
      this.left.position.lerp(left.p,craft);this.left.quaternion.slerp(left.q,craft)
      this.right.position.lerp(right.p,craft);this.right.quaternion.slerp(right.q,craft)
      this.gun.visible=craft<.9;if(dual)this.offhand.visible=craft<.9
    }else{this.gun.visible=true;if(dual)this.offhand.visible=true}
    // Elbows stay with the body, so forearms always leave through the bottom of the frame.
    const arm=(m,hand,x,y,z)=>{const a=V(-.004,-.042,0).applyQuaternion(hand.quaternion).add(hand.position),d=a.clone().sub(V(x,y,z)).normalize(),n=V(0,1,0).applyQuaternion(this.gun.quaternion).addScaledVector(d,-d.dot(V(0,1,0).applyQuaternion(this.gun.quaternion))).normalize();m.position.copy(a);m.quaternion.setFromRotationMatrix(M.makeBasis(d,n,V(0,0,0).crossVectors(d,n)))}
    arm(this.armL,this.left,narrow?-.15:-.2,-.56,mix(-.3,-.24));arm(this.armR,this.right,mix(.3,.24),-.4,.1)
    // Pendulum driven by weapon motion.
    const s=this.swing,ax=(gx-(this.lx??gx))/max(dt,.004),want=-ax*.5-roll*1;this.lx=gx;s[1]+=((want-s[0])*95-s[1]*4.5)*min(dt,.033);s[0]+=s[1]*min(dt,.033);this.charm.rotation.set(max(-1.2,min(1.2,s[0]+this.kick*.25)),0,-pt-this.kick*.5)
    this.root.updateMatrixWorld(true);this.muzzle.fromArray(model?.tip||MUZZLE);this.muzzle.x+=.02;this.muzzle.applyMatrix4(dual&&p.ammo%2?this.offhand.matrixWorld:this.gun.matrixWorld)
    this.root.visible=!p.dead
  }
  dispose(){this.craft.dispose();this.material.dispose();this.fabric.dispose();this.root.removeFromParent()}
}
const performanceNow=(dt,o)=>o.age=(o.age||0)+dt
const Q=(x,y,z)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z,'YXZ')),TURN=Q(0,PI/2,0),TMP=new THREE.Quaternion(),M=new THREE.Matrix4()
// Palm normal, finger direction and finger row, given in carbine axes, then a wrist turn.
const hold=(x,y,z,turn)=>turn.multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(...x),V(...y),V(...z))))
const GRIP=hold([0,0,-1],[1,0,0],[0,-1,0],Q(0,.28,.34)),FORE=hold([0,1,0],[0,0,1],[1,0,0],Q(.5,.62,.1)),MAGQ=hold([0,0,1],[1,0,0],[0,1,0],Q(0,-.42,.5)),BOLT=hold([0,0,1],[1,0,0],[0,1,0],Q(.2,-.55,.62))
