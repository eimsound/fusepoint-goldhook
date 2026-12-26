// Same Blender skeleton as the village. Root proportions fit the harbour's
// existing hit model. All angles and event times come from the combat snapshot.
import * as THREE from '../../vendor/three.js'
import {Hero,CAST} from '../kit/character.js'
import {relative} from '../kit/relatives.js'
import {ornament} from '../kit/lantern.js'
import {U} from './surface.js'
import {weaponModel,fitGun,iron} from './armory.js'
import {Harness} from './harness.js'
import {OperatorMotion} from './operator-motion.js'

export function operatorGeometry(skin){return relative(skin)}
// Geometry is shared with the portrait and game instances, kept until page unload.
export function freeOperators(){}
const {sin,cos,exp,min,max,PI}=Math
const clamp=t=>max(0,min(1,t))
// Two-link reach in the torso's frame. Every cast member has different
// shoulder, forearm and wrist anchors. Keep bone lengths at their rest values.
const vec=()=>new THREE.Vector3()
const dir=vec(),pole=vec(),elbow=vec(),axis=vec(),grip=vec(),rot=new THREE.Quaternion(),torso=new THREE.Matrix4()

// Distant operators use a separate draw range, but
// share the main mesh's vertex and index buffers. A distant character
// never changes what the first-person camera or the shop sees.
const broadViews=new WeakMap()
function broadView(g,count){
  if(!broadViews.has(g)){
    const view=new THREE.BufferGeometry()
    for(const name in g.attributes)view.setAttribute(name,g.attributes[name])
    view.setIndex(g.index)
    view.boundingBox=g.boundingBox;view.boundingSphere=g.boundingSphere
    view.userData={shared:true,outlineCount:count}
    broadViews.set(g,view)
  }
  return broadViews.get(g)
}
function rangeForCamera(renderer,scene,camera,geometry){
  const count=geometry.userData.outlineCount
  if(!count)return
  const a=this.matrixWorld.elements,b=camera.matrixWorld.elements
  const dist2=(a[12]-b[12])**2+(a[13]-b[13])**2+(a[14]-b[14])**2
  geometry.setDrawRange(0,dist2>this.userData.detailRange2?count:Infinity)
}

function reachGrip(bones,side,target){
  const arm=bones['arm'+side],fore=bones['fore'+side],hand=bones['hand'+side]
  const upper=fore.position.length(),lower=hand.position.length()
  dir.copy(target).applyMatrix4(torso).sub(arm.position)
  const length=dir.length(),d=max(Math.abs(upper-lower)+.001,min(length,upper+lower-.001))
  dir.normalize()
  // Small clavicle travel accommodates a long reach without stretching
  // the actual limb or pulling the sleeve away from the body.
  if(length>d)arm.position.addScaledVector(dir,min(.065,length-d))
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

function reach(h,side,target){
  const frog=h.cast.id==='naiwa'
  if(!frog&&h.cast.id!=='dou'){reachGrip(h.bones,side,target);return}
  const sign=side==='R'?1:-1,joint=h.bones[(frog?'hug':'arm')+side]
  // Dou and Naiwa have a single hinged paw, without a human wrist.
  const rest=joint.userData.rest
  dir.copy(target).applyMatrix4(torso).sub(rest)
  if(frog)axis.set(.446,.178,sign*.195)
  else axis.set(.362,.023,sign*.186)
  const travel=dir.length()-axis.sub(rest).length()
  joint.position.copy(rest).addScaledVector(dir.normalize(),max(-.027,min(.071,travel)))
  joint.scale.setScalar(1)
  joint.quaternion.setFromUnitVectors(axis.normalize(),dir)
}

export class Operator{
  constructor(scene,shared,skin,team,lean=false,distanceDetail=lean){
    this.skin=skin;this.light=lean
    this.hero=new Hero(CAST[skin]?skin:0,{idle:false,ghostLamp:false})
    this.root=this.hero.group
    this.mesh=this.hero.mesh
    // Keep the costume and arm patch. A cool key separates dark clothes
    // from crates, and a broad shoulder light keeps teams legible at range.
    const mat=this.mesh.material,base=mat.onBeforeCompile
    mat.onBeforeCompile=(shader,renderer)=>{
      base.call(mat,shader,renderer)
      shader.vertexShader='varying vec3 sleeveNormal;\n'+shader.vertexShader.replace('#include <project_vertex>',
        'sleeveNormal=transformedNormal;\n#include <project_vertex>')
      shader.fragmentShader='varying vec3 sleeveNormal;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 n=normalize(sleeveNormal)*(gl_FrontFacing?1.:-1.);
        float key=max(dot(n,normalize(vec3(.45,.68,.48))),0.);
        float rim=pow(1.-abs(n.z),2.);
        float shoulder=smoothstep(.48,.76,seam.x)*(1.-smoothstep(.96,1.35,seam.x));
        float top=smoothstep(.16,.87,n.y-.22*n.x);
        vec3 cloth=diffuseColor.rgb*(vec3(.53,.59,.69)+vec3(.67,.58,.49)*key)+vec3(.006,.012,.021);
        float sheen=pow(max(dot(n,normalize(vec3(-.32,.61,.78))),0.),13.);
        cloth+=vec3(.085,.092,.104)*sheen*smoothstep(.7,1.19,seam.x);
        diffuseColor.rgb=mix(cloth,squad,.23*shoulder)+squad*rim*.19+vec3(.12,.125,.13)*top*rim;
      `)
    }
    mat.customProgramCacheKey=()=>'cast-operator'
    this.m=this.mesh.skeleton.bones.map(b=>b.matrixWorld)
    this.gun=ornament('brocade',iron())
    // The rig and every moving part share one material. Hero.dispose
    // skips shared materials; the owning Operator releases this one.
    this.gun.material.userData.shared=true
    this.mag=ornament('capsule',this.gun.material);this.gun.add(this.mag)
    this.bolt=ornament('slide',this.gun.material);this.gun.add(this.bolt)
    this.second=this.gun.clone();this.second.visible=false;this.root.add(this.second)
    // Keep all close-ups, hands and shop previews at full detail. The
    // original outline includes the stock, sight and barrel at distance.
    this.gun.userData.detailRange2=lean?36:100
    this.distanceDetail=distanceDetail
    if(distanceDetail)this.gun.onBeforeRender=rangeForCamera
    this.pin=ornament('slide',this.gun.material);this.pin.visible=false;this.gun.add(this.pin)
    this.harness=new Harness(this.hero,this.gun.material)
    this.motion=new OperatorMotion()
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
  fire(){this.kick=1;this.motion.sinceShot=0}
  flinch(){this.hit=1;this.hero.react('angry',.26)}
  fall(from){this.dead=.001;this.face=from??-this.root.rotation.y}
  rise(){this.dead=0;this.air=1;this.motion.flight=false;this.motion.landing=0}
  update(q,dt,now,{cheer=0,slump=0}={}){
    const h=this.hero,a=q.angle||0,b=q.pitch||0,giant=q.giant||1,down=this.dead>0
    if(down)this.dead+=dt
    this.root.visible=this.dead<1.7
    if(!this.root.visible)return
    const t=clamp(this.dead/.58),fall=t*t*(3-2*t),fade=clamp((this.dead-1.15)/.55)
    this.kick*=exp(-dt*15);this.hit*=exp(-dt*9);this.air*=exp(-dt*5)
    this.lean+=((q.dashing>0?1:0)-this.lean)*(1-exp(-dt*19))
    const vx=(q.vx||0)*U,vz=(q.vy||0)*U,motion=this.motion
    motion.travel(q,dt,down)
    h.pose=cheer?'cheer':null
    h.flash=this.hit*.55+(q.inv>0?.18+.11*sin(now*22):0)
    h.ghost=fade
    h.update({x:(q.x||0)*U,z:(q.y||0)*U,vx:vx*cos(a)+vz*sin(a),vz:vz*cos(a)-vx*sin(a),a:0,ground:!motion.flight,vy:motion.flight?motion.vy:0},dt,now)
    if(h.cast.id==='naiwa'){
      h.bones.hugR.position.copy(h.bones.hugR.userData.rest)
      h.bones.hugL.position.copy(h.bones.hugL.userData.rest)
    }
    motion.settle(h,q)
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
    const model=weaponModel(q.gun),mask=this.mesh.layers.mask
    if(model!==this.model){
      if(h.cast.id==='dou')this.mesh.geometry=model?douHands(h):relative(this.skin)
      this.model=model;fitGun(model,this.gun,this.mag,this.bolt,this.pin)
      if(this.distanceDetail&&model?.outlineCount)this.gun.geometry=broadView(this.gun.geometry,model.outlineCount)
      if(q.gun==='dual')fitGun(model,this.second,...this.second.children)
    }
    this.mag.layers.mask=this.bolt.layers.mask=this.pin.layers.mask=this.gun.layers.mask=mask
    this.gun.visible=!cheer&&fall<.8&&labor<.5
    this.second.visible=q.gun==='dual'&&this.gun.visible
    this.cargo.visible=q.work===1&&labor>.35;this.cargo.layers.mask=mask
    this.harness.update(q,mask,!!model&&!down,h.phase,motion.run)
    this.harness.shell.visible=false
    if(model&&!cheer){
      if(labor>.5){
        // Both hands meet in front of the knees and never quite rest.
        const y=.36-.06*(q.done||0)*(q.work===1?1:0)
        this.cargo.position.set(.43,y-.17,0)
        h.torso.updateWorldMatrix(true,false)
        torso.copy(h.torso.matrixWorld).invert().multiply(this.root.matrixWorld)
        for(const side of ['R','L']){
          const s=side==='R'?1:-1
          grip.set(.4+s*knead*.02,y+.05*max(0,s*knead),s*.105)
          reach(h,side,grip)
        }
      }else{
        motion.hold(this,q)
        h.torso.updateWorldMatrix(true,false)
        torso.copy(h.torso.matrixWorld).invert().multiply(this.root.matrixWorld)
        reach(h,'R',motion.right)
        if(motion.useLeft)reach(h,'L',motion.left)
      }
    }else if(!model){
      this.mag.position.set(0,q.reload>0?-.13:0,0);this.mag.rotation.set(0,0,0)
      this.bolt.position.x=0
      this.gun.scale.setScalar(1.24)
      this.gun.position.set(.31-this.kick*.058,.725+sin(h.phase*2)*.017-(q.reload>0?.095:0),.213)
      this.gun.rotation.set(q.reload>0?.58:0,-.09,b*.83+this.kick*.138-.15*this.lean+(q.reload>0?.55:0))
    }
    if(this.second.visible){
      this.second.layers.mask=this.second.children[0].layers.mask=this.second.children[1].layers.mask=mask
    }
    this.gun.updateMatrix()
    this.root.updateMatrix()
    const fired=this.second.visible&&motion.fireLeft?this.second:this.gun
    this.muzzle.fromArray(model?.tip||[.631,.067,0]).applyMatrix4(fired.matrix).applyMatrix4(this.root.matrix)
  }
  dispose(){this.gun.material.dispose();this.hero.dispose();this.root.removeFromParent()}
}
