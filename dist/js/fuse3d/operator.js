// Same Blender skeleton as the village. Root proportions fit the harbour's
// existing hit model. All angles and event times come from the combat snapshot.
import * as THREE from '../../vendor/three.js'
import {Hero,CAST} from '../kit/character.js'
import {relative} from '../kit/relatives.js'
import {ornament} from '../kit/lantern.js'
import {U} from './surface.js'

export function operatorGeometry(skin){return relative(skin)}
// Geometry is shared with the portrait and game instances, kept until page unload.
export function freeOperators(){}
const {sin,cos,exp,min,max,PI}=Math
const clamp=t=>max(0,min(1,t))

export class Operator{
  constructor(scene,shared,skin,team){
    this.skin=skin
    this.hero=new Hero(CAST[skin]?skin:0,{idle:false})
    this.root=this.hero.group
    this.mesh=this.hero.mesh
    this.m=this.mesh.skeleton.bones.map(b=>b.matrixWorld)
    this.gun=ornament('brocade',new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false}))
    this.mag=ornament('capsule',this.gun.material);this.gun.add(this.mag)
    this.gun.scale.setScalar(1.24)
    this.root.add(this.gun);scene.add(this.root)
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
    this.root.scale.set(scale*1.13,scale*(1.32-this.lean*.23),scale*1.05)
    this.root.rotation.set(0,down?-this.face:-a,fall*PI*.5,'YXZ')
    this.root.position.y=(fall*.5+sin(t*PI)*.56)*giant
    h.head.rotation.z+=b*.54-this.hit*.08-slump*.2
    h.torso.rotation.z+=this.kick*.09-this.lean*.27
    if(!cheer){
      h.bones.armL.rotation.z=1.37+.33*b
      h.bones.armR.rotation.z=1.12+.43*b
      h.bones.foreL.rotation.z=.25
      h.bones.foreR.rotation.z=.48
      h.bones.armL.rotation.y=-.37
      h.bones.armR.rotation.y=.28
    }
    const reload=q.reload>0?1:0
    this.mag.layers.mask=this.gun.layers.mask=this.mesh.layers.mask
    this.mag.position.y=reload?-.13:0
    this.gun.visible=!cheer&&fall<.8
    this.gun.position.set(.31-this.kick*.058,.725+sin(h.phase*2)*.017-reload*.095,.213)
    this.gun.rotation.set(reload*.58,-.09,b*.83+this.kick*.138-.15*this.lean+.55*reload)
    this.gun.updateMatrix()
    this.root.updateMatrix()
    this.muzzle.set(.631,.067,0).applyMatrix4(this.gun.matrix).applyMatrix4(this.root.matrix)
  }
  dispose(){this.gun.material.dispose();this.hero.dispose();this.root.removeFromParent()}
}
