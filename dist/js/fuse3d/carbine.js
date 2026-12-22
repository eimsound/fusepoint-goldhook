// The Blender origin is the grip. The sight, muzzle and hand targets are in metres.
import * as THREE from '../../vendor/three.js'
import {ornament,lacquer} from '../kit/lantern.js'
const {PI,sin,cos,exp,min,max}=Math
export const SIGHT=.118,MUZZLE=[.6,.04,0]
const V=(x,y,z)=>new THREE.Vector3(x,y,z),ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t),span=(t,a,b)=>ease((t-a)/(b-a))
export class Arms{
  constructor(scene,shared){
    this.material=lacquer()
    this.root=new THREE.Group();this.root.name='锦鳞';scene.add(this.root)
    this.gun=new THREE.Group();this.root.add(this.gun)
    const part=(name,parent=this.root)=>{
      const m=ornament(name,this.material)
      m.frustumCulled=false;parent.add(m);return m
    }
    part('brocade',this.gun)
    this.mag=part('capsule',this.gun)
    this.bolt=part('slide',this.gun)
    this.charm=part('knot',this.gun)
    this.charm.position.set(.205,.03,-.026)
    this.right=part('mittenR');this.left=part('mittenL')
    this.armR=part('brocadeSleeve');this.armL=part('brocadeSleeve')
    this.kick=this.rise=this.sway=this.roll=0;this.swing=[0,0];this.muzzle=V(0,0,0);this.old=null;this.blast=0;this.step=0;this.push=V(0,0,0)
  }
  place(mesh,x,y,z,rx,ry,rz){mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,rz,'YXZ')}
  fire(){this.kick=1;this.blast=1;this.rise=min(1.6,this.rise+1);this.roll=(Math.random()-.5)*.05}
  // Camera looks down -Z here; the carbine group turns +X into -Z.
  update(p,dt,zoom,yaw,pitch,camera,narrow,steady=false){
    const o=this.old||{yaw,pitch},ty=max(-.09,min(.09,(yaw-o.yaw)*.55/max(dt,.004)/60)),tp=max(-.07,min(.07,(pitch-o.pitch)*.5/max(dt,.004)/60));this.old={yaw,pitch}
    const k=1-exp(-dt*13);this.sway+=(ty-this.sway)*k;this.tilt=(this.tilt||0)+(tp-(this.tilt||0))*k
    this.kick*=exp(-dt*17);this.rise*=exp(-dt*7.5);this.blast*=exp(-dt*26);this.roll*=exp(-dt*9)
    const speed=min(1,Math.hypot(p.vx,p.vy)/155),motion=steady?.22:1,still=(1-zoom*.88)*motion;this.step+=dt*(4+speed*8.5);this.run=(this.run||0)+(speed-(this.run||0))*(1-exp(-dt*9))
    const bob=this.run*still,bx=sin(this.step)*.0075*bob,by=Math.abs(cos(this.step))*.0095*bob+sin(performanceNow(dt,this)*1.6)*.0014*still
    const dash=this.dash=(this.dash||0)+((p.dashing>0?1:0)-(this.dash||0))*(1-exp(-dt*16))
    // Hip to sight. In portrait the hip pose moves in so the gun stays on screen.
    const z=ease(zoom),hx=narrow?.068:.122,mix=(a,b)=>a+(b-a)*z
    this.root.position.copy(camera.position);this.root.quaternion.copy(camera.quaternion)
    let gx=mix(hx,0),gy=mix(narrow?-.205:-.175,-SIGHT),gz=mix(narrow?-.335:-.29,-.19),roll=mix(-.045,0),yw=mix(.035,0),pt=mix(.018,0)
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
    this.mag.visible=!on||gone<.98;this.mag.position.set(gone*-.03,-gone*.24,0);this.mag.rotation.z=gone*.5
    const pull=on?span(r,.74,.82)*(1-span(r,.85,.89)):0;this.bolt.position.x=-(this.kick>.25?this.kick*.034:0)-pull*.05-(p.ammo||on&&r<.86?0:.034)
    const w=(x,y,z)=>V(x,y,z).applyMatrix4(this.gun.matrix)
    // Right hand rides the grip, left hand the foregrip or the magazine.
    const g=w(-.034,-.034,.022);this.right.position.copy(g);this.right.quaternion.copy(this.gun.quaternion).multiply(GRIP)
    const reach=on?span(r,.02,.15)*(1-span(r,.64,.72)):0,knob=on?span(r,.68,.75)*(1-span(r,.88,.96)):0
    const m=w(.118-gone*.03,-.1-gone*.24,-.03),f=w(.3,.014,-.016),c=w(-.035-pull*.05,.07,-.045)
    this.left.position.copy(f).lerp(m,reach).lerp(c,knob);this.left.quaternion.copy(this.gun.quaternion).multiply(TMP.copy(FORE).slerp(MAGQ,reach).slerp(BOLT,knob))
    // Elbows stay with the body, so forearms always leave through the bottom of the frame.
    const arm=(m,hand,x,y,z)=>{const a=V(-.004,-.042,0).applyQuaternion(hand.quaternion).add(hand.position),d=a.clone().sub(V(x,y,z)).normalize(),n=V(0,1,0).applyQuaternion(this.gun.quaternion).addScaledVector(d,-d.dot(V(0,1,0).applyQuaternion(this.gun.quaternion))).normalize();m.position.copy(a);m.quaternion.setFromRotationMatrix(M.makeBasis(d,n,V(0,0,0).crossVectors(d,n)))}
    arm(this.armL,this.left,narrow?-.15:-.2,-.56,mix(-.3,-.24));arm(this.armR,this.right,mix(.3,.24),-.4,.1)
    // Pendulum driven by weapon motion.
    const s=this.swing,ax=(gx-(this.lx??gx))/max(dt,.004),want=-ax*.5-roll*1;this.lx=gx;s[1]+=((want-s[0])*95-s[1]*4.5)*min(dt,.033);s[0]+=s[1]*min(dt,.033);this.charm.rotation.set(max(-1.2,min(1.2,s[0]+this.kick*.25)),0,-pt-this.kick*.5)
    this.root.updateMatrixWorld(true);this.muzzle.set(MUZZLE[0]+.02,MUZZLE[1],0).applyMatrix4(this.gun.matrixWorld)
    this.root.visible=!p.dead
  }
  dispose(){this.material.dispose();this.root.removeFromParent()}
}
const performanceNow=(dt,o)=>o.age=(o.age||0)+dt
const Q=(x,y,z)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z,'YXZ')),TURN=Q(0,PI/2,0),TMP=new THREE.Quaternion(),M=new THREE.Matrix4()
// Palm normal, finger direction and finger row, given in carbine axes, then a wrist turn.
const hold=(x,y,z,turn)=>turn.multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(...x),V(...y),V(...z))))
const GRIP=hold([0,0,-1],[1,0,0],[0,-1,0],Q(0,.28,.34)),FORE=hold([0,1,0],[0,0,1],[1,0,0],Q(.5,.62,.1)),MAGQ=hold([0,0,1],[1,0,0],[0,1,0],Q(0,-.42,.5)),BOLT=hold([0,0,1],[1,0,0],[0,1,0],Q(.2,-.55,.62))
