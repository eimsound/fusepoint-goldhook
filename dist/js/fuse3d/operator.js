// Same Blender skeleton as the village. Root proportions fit the harbour's
// existing hit model. All angles and event times come from the combat snapshot.
import * as THREE from '../../vendor/three.js'
import {Hero,CAST} from '../kit/character.js'
import {relative} from '../kit/relatives.js'
import {ornament} from '../kit/lantern.js'
import {U} from './surface.js'
import {weaponModel,fitGun,iron} from './armory.js'

export function operatorGeometry(skin){return relative(skin)}
// Geometry is shared with the portrait and game instances, kept until page unload.
export function freeOperators(){}
const {sin,cos,exp,min,max,PI}=Math
const clamp=t=>max(0,min(1,t))
// Two-link reach in the torso's frame. Every cast member has different
// shoulder, forearm and wrist anchors. Keep bone lengths at their rest values.
const vec=()=>new THREE.Vector3()
const dir=vec(),pole=vec(),elbow=vec(),axis=vec(),grip=vec(),rot=new THREE.Quaternion(),torso=new THREE.Matrix4()
function reachGrip(bones,side,target){
  const arm=bones['arm'+side],fore=bones['fore'+side],hand=bones['hand'+side]
  const upper=fore.position.length(),lower=hand.position.length()
  dir.copy(target).applyMatrix4(torso).sub(arm.position)
  const d=max(Math.abs(upper-lower)+.001,min(dir.length(),upper+lower-.001))
  dir.normalize()
  pole.set(-.18,-1,side==='R'?.66:-.66)
  pole.addScaledVector(dir,-pole.dot(dir)).normalize()
  const along=(upper*upper-lower*lower+d*d)/(2*d)
  elbow.copy(dir).multiplyScalar(along).addScaledVector(pole,Math.sqrt(max(0,upper*upper-along*along)))
  arm.scale.set(1,1,1)
  arm.quaternion.setFromUnitVectors(axis.copy(fore.position).normalize(),pole.copy(elbow).normalize())
  dir.multiplyScalar(d).sub(elbow).normalize().applyQuaternion(rot.copy(arm.quaternion).invert())
  fore.quaternion.setFromUnitVectors(axis.copy(hand.position).normalize(),dir)
}

// Dou carries a bowl in the festival. The original three separate shells
// (bowl, left arm, right arm) are all weighted to the torso. Split them at
// their welded edges once, without touching the mesh used in other games.
let freeHands
function douHands(h){
  if(freeHands)return freeHands
  const g=h.mesh.geometry.clone(),tri=g.index.array,{position:p,skinIndex:b}=g.attributes
  const bone=name=>h.mesh.skeleton.bones.indexOf(h.bones[name])
  const body=bone('torso'),left=bone('armL'),right=bone('armR')
  const key=i=>[p.getX(i),p.getY(i),p.getZ(i)].join(',')
  const links=new Map()
  for(let i=0;i<tri.length;i+=3)if(b.getX(tri[i])===body){
    const corners=[key(tri[i]),key(tri[i+1]),key(tri[i+2])]
    for(const k of corners){
      if(!links.has(k))links.set(k,new Set())
      for(const v of corners)links.get(k).add(v)
    }
  }
  // Only the bowl crosses the centreline.
  const bowl=new Set()
  for(let i=0;i<p.count;i++)if(b.getX(i)===body&&Math.abs(p.getZ(i))<.001)bowl.add(key(i))
  for(const k of bowl)for(const v of links.get(k)||[])bowl.add(v)
  const keep=[]
  for(let i=0;i<tri.length;i+=3){
    if(b.getX(tri[i])===body&&bowl.has(key(tri[i])))continue
    keep.push(tri[i],tri[i+1],tri[i+2])
  }
  for(let i=0;i<p.count;i++)if(b.getX(i)===body&&!bowl.has(key(i))){
    const arm=p.getZ(i)<0?left:right
    b.setXY(i,arm,arm)
  }
  g.setIndex(keep);g.userData.tris=keep.length/3
  return freeHands=g
}

const frame=new THREE.Matrix4(),swing=new THREE.Quaternion()
function mascotGrip(h,gun,dual,single,compact,cycle,kick){
  const frog=h.cast.id==='naiwa'
  const turn=dual||single?0:frog?.43:.29
  h.torso.rotation.y-=turn;h.head.rotation.y+=turn
  h.torso.updateWorldMatrix(true,false)
  frame.copy(h.group.matrixWorld).invert().multiply(h.torso.matrixWorld)
  const x=frog?.532:.395,y=frog?.396:.161,side=dual||single?.2:.098
  gun.position.set(x-kick*.016,y+cycle*.026,side).applyMatrix4(frame)
  gun.rotation.y=dual||single?0:1.19-kick*.1+cycle*.14
  gun.rotation.z*=.67
  gun.quaternion.premultiply(swing.setFromRotationMatrix(torso.extractRotation(frame)))
  gun.updateMatrix()
  torso.copy(frame).invert()
  for(const sign of [1,-1]){
    const joint=h.bones[(frog?'hug':'arm')+(sign>0?'R':'L')]
    joint.scale.setScalar(1)
    if(sign<0&&single){joint.quaternion.identity();continue}
    if(sign>0||dual)grip.set(-.028,-.056,0)
    else grip.set(compact?.047:.165,compact?-.048:-.021-cycle*.08,-.014)
    grip.applyMatrix4(gun.matrix)
    if(dual&&sign<0)grip.z=-side
    dir.copy(grip).applyMatrix4(torso).sub(joint.position).normalize()
    if(frog)axis.set(.446,.178,sign*.195)
    else axis.set(.362,.023,sign*.186)
    joint.quaternion.setFromUnitVectors(axis.sub(joint.position).normalize(),dir)
  }
}

export class Operator{
  constructor(scene,shared,skin,team){
    this.skin=skin
    this.hero=new Hero(CAST[skin]?skin:0,{idle:false})
    this.root=this.hero.group
    this.mesh=this.hero.mesh
    this.m=this.mesh.skeleton.bones.map(b=>b.matrixWorld)
    this.gun=ornament('brocade',iron())
    this.mag=ornament('capsule',this.gun.material);this.gun.add(this.mag)
    this.bolt=ornament('slide',this.gun.material);this.gun.add(this.bolt)
    this.second=this.gun.clone();this.second.visible=false;this.root.add(this.second)
    this.gun.scale.setScalar(1.24)
    this.root.add(this.gun);scene.add(this.root)
    this.cargo=ornament('hexCharge',this.gun.material);this.cargo.visible=false;this.cargo.scale.setScalar(.3);this.root.add(this.cargo)
    this.labor=0
    this.muzzle=new THREE.Vector3()
    this.kick=this.dead=this.hit=this.air=this.lean=0
    this.tint(team)
  }
  tint(color){
    this.color=color
    this.mesh.material.userData.squad.set(color)
  }
  fire(){this.kick=1}
  flinch(){this.hit=1;this.hero.react('angry',.26)}
  fall(from){this.dead=.001;this.face=from??-this.root.rotation.y}
  rise(){this.dead=0;this.air=1}
  update(q,dt,now,{cheer=0,slump=0}={}){
    const h=this.hero,a=q.angle||0,b=q.pitch||0,giant=q.giant||1,down=this.dead>0
    if(down)this.dead+=dt
    this.root.visible=this.dead<1.7
    if(!this.root.visible)return
    const t=clamp(this.dead/.58),fall=t*t*(3-2*t),fade=clamp((this.dead-1.15)/.55)
    this.kick*=exp(-dt*15);this.hit*=exp(-dt*9);this.air*=exp(-dt*5)
    this.lean+=((q.dashing>0?1:0)-this.lean)*(1-exp(-dt*19))
    const vx=(q.vx||0)*U,vz=(q.vy||0)*U
    h.pose=cheer?'cheer':null
    h.flash=this.hit*.55+(q.inv>0?.18+.11*sin(now*22):0)
    h.ghost=fade
    h.update({x:(q.x||0)*U,z:(q.y||0)*U,vx:vx*cos(a)+vz*sin(a),vz:vz*cos(a)-vx*sin(a),a:0,ground:true},dt,now)
    h.blob.visible=false
    // Fold the long whale and dragon tails inside the combat footprint.
    if(h.cast.id==='deepseek'||h.cast.id==='gpt')h.bones.tail.scale.setScalar(.79)
    const scale=giant*(1-this.air*.31)*(1-fade)
    this.root.scale.set(scale*1.13,scale*(1.32-this.lean*.23)*(1-.24*(q.crouch||0)),scale*1.05)
    this.root.rotation.set(0,down?-this.face:-a,fall*PI*.5,'YXZ')
    this.root.position.y=((q.elev||0)+(q.air||0))*U+(fall*.5+sin(t*PI)*.56)*giant
    h.head.rotation.z+=b*.54-this.hit*.08-slump*.2
    h.torso.rotation.z+=this.kick*.09-this.lean*.27
    if(!cheer&&!q.gun){
      h.bones.armL.rotation.z=1.37+.33*b
      h.bones.armR.rotation.z=1.12+.43*b
      h.bones.foreL.rotation.z=.25
      h.bones.foreR.rotation.z=.48
      h.bones.armL.rotation.y=-.37
      h.bones.armR.rotation.y=.28
    }
    // Down on one knee over the core, eyes on the hands.
    this.labor+=((q.work&&!down?1:0)-this.labor)*(1-exp(-dt*10));if(this.labor<.01)this.labor=0
    const labor=this.labor,knead=labor?sin(now*(q.work===2?8.5:13)):0
    if(labor){h.torso.rotation.z-=.16*labor;h.head.rotation.z-=.2*labor;h.head.rotation.y+=.05*labor*sin(now*1.9)}
    const reload=q.reload>0?1:0
    const model=weaponModel(q.gun)
    if(model!==this.model){
      if(h.cast.id==='dou')this.mesh.geometry=model?douHands(h):relative(this.skin)
      this.model=model;fitGun(model,this.gun,this.mag,this.bolt)
      if(q.gun==='dual')fitGun(model,this.second,...this.second.children)
    }
    this.mag.layers.mask=this.bolt.layers.mask=this.gun.layers.mask=this.mesh.layers.mask
    this.mag.position.y=reload?-.13:0
    this.gun.visible=!cheer&&fall<.8&&labor<.5
    this.cargo.visible=q.work===1&&labor>.35;this.cargo.layers.mask=this.mesh.layers.mask
    this.gun.position.set(.31-this.kick*.058,.725+sin(h.phase*2)*.017-reload*.095,.213)
    this.gun.rotation.set(reload*.58,-.09,b*.83+this.kick*.138-.15*this.lean+.55*reload)
    if(model&&!cheer){
      const single=q.slot===3||q.slot===4,dual=q.gun==='dual',compact=model.tip[0]<.34
      const cycle=reload?sin(PI*(1-q.reload/q.reloadMax)):0
      this.gun.scale.setScalar(compact?1.12:.98)
      this.gun.position.set(.208-this.kick*.025,.561+sin(h.phase*2)*.009+cycle*.025,dual?.175:single?.194:.086)
      this.gun.rotation.set(-cycle*.56,dual?0:single?-.09:.47-.21*this.kick+.26*cycle,b*.53+this.kick*.13-.12*this.lean+.22*cycle,'YXZ')
      if(labor>.5){
        // Both hands meet in front of the knees and never quite rest.
        const y=.36-.06*(q.done||0)*(q.work===1?1:0)
        this.cargo.position.set(.43,y-.17,0)
        h.torso.updateWorldMatrix(true,false)
        torso.copy(h.torso.matrixWorld).invert().multiply(this.root.matrixWorld)
        for(const side of ['R','L']){
          const s=side==='R'?1:-1,joint=h.bones[(h.cast.id==='naiwa'?'hug':'arm')+side]
          grip.set(.4+s*knead*.02,y+.05*max(0,s*knead),s*.105)
          if(h.cast.id==='dou'||h.cast.id==='naiwa'){
            dir.copy(grip).applyMatrix4(torso).sub(joint.position).normalize()
            if(h.cast.id==='naiwa')axis.set(.446,.178,s*.195);else axis.set(.362,.023,s*.186)
            joint.scale.setScalar(1);joint.quaternion.setFromUnitVectors(axis.sub(joint.position).normalize(),dir)
          }else reachGrip(h.bones,side,grip)
        }
      }else if(h.cast.id==='dou'||h.cast.id==='naiwa')mascotGrip(h,this.gun,dual,single,compact,cycle,this.kick)
      else{
        this.gun.updateMatrix()
        h.torso.rotation.y-=.18;h.head.rotation.y+=.18
        h.torso.updateWorldMatrix(true,false)
        torso.copy(h.torso.matrixWorld).invert().multiply(this.root.matrixWorld)
        grip.set(-.028,-.058,0).applyMatrix4(this.gun.matrix)
        reachGrip(h.bones,'R',grip)
        if(dual){grip.z=-.175;reachGrip(h.bones,'L',grip)}
        else if(!single){
          grip.set(compact?.023:.125,compact?-.061:-.028-cycle*.135,-.035).applyMatrix4(this.gun.matrix)
          reachGrip(h.bones,'L',grip)
        }
      }
      this.mag.position.y=-.15*cycle;this.bolt.position.x=-.032*this.kick
    }
    this.gun.updateMatrix()
    this.root.updateMatrix()
    this.second.visible=q.gun==='dual'&&this.gun.visible
    if(this.second.visible){
      this.second.layers.mask=this.second.children[0].layers.mask=this.second.children[1].layers.mask=this.mesh.layers.mask
      this.second.scale.copy(this.gun.scale);this.second.position.copy(this.gun.position);this.second.position.z*=-1
      this.second.rotation.copy(this.gun.rotation)
    }
    this.muzzle.fromArray(model?.tip||[.631,.067,0]).applyMatrix4(this.gun.matrix).applyMatrix4(this.root.matrix)
  }
  dispose(){this.gun.material.dispose();this.hero.dispose();this.root.removeFromParent()}
}
