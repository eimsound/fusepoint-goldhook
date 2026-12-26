// Wearable pieces keep the original face, hair, hats and sleeve badges.
// Small cloth parts follow the torso instead of sliding with the root.
import * as T from '../../vendor/three.js'
import {Forge,P,sides} from './forge.js'
import {weaponModel} from './armory.js'

const {PI,sin}=Math
function carrier(g){
  g.post(-52,-13,0,218,P.strap,191,16)
  g.post(-27,-21,0,220,P.canvas,210,16)
  g.box(192,-31,0,41,42,92,P.dark,5)
  g.box(215,-31,0,10,33,64,P.chrome,3)
  g.box(221,-31,0,4,20,47,P.strap)
  g.box(-175,62,0,66,180,246,P.strap,10)
  g.box(-202,56,0,46,144,213,P.canvas,8)
  for(const s of sides){
    g.box(163,73,112*s,47,181,41,P.strap,11)
    g.box(121,166,127*s,128,30,47,P.canvas,9)
    g.box(189,78,114*s,13,56,47,P.steel,4)
    g.box(197,78,114*s,5,28,31,P.rubber)
    g.box(198,55,112*s,7,9,46,P.silver)
    for(let i=0;i<2;i++){
      const x=38-84*i,z=207*s
      g.box(x,0,z,75,128,47,P.strap,10)
      g.box(x,6,z+18*s,60,102,22,P.canvas,7)
      g.box(x,35,z+31*s,63,35,8,P.grip,6)
      g.box(x,9,z+36*s,16,60,5,P.strap)
      g.screw(x,12,z+39*s,6,P.grey)
    }
  }
  for(let i=0;i<3;i++)g.box(-228,12+i*43,0,11,21,198,P.grip,2)
}
function headset(g){
  // Side armour, hinge and grille sit below the signature hat or ears.
  for(const s of sides){
    g.box(5,209,s*430,134,168,61,P.strap,37)
    g.box(26,194,s*453,99,140,43,P.grip,26)
    g.dial(470*s,49,23,195,68,P.olive,0,14)
    g.dial(496*s,17,23,195,52,P.ink,0,14)
    for(let j=-2;j<=2;j++)g.box(23,195+j*14,506*s,70-Math.abs(j)*10,6,4,j===0?P.grey:P.steel)
    g.line(-23,268,50,329,463*s,27,25,P.dark)
    g.screw(-23,265,s*478,13,P.chrome)
    g.line(-21,155,81,126,475*s,9,8,P.rubber)
    g.box(83,126,475*s,33,18,17,P.chrome,4)
  }
}
function pouch(g){
  g.box(0,0,0,104,148,56,P.olive,12)
  g.box(0,0,26,87,118,18,P.canvas,6)
  g.box(0,31,36,97,49,10,P.strap,7)
  for(const s of sides)g.screw(30*s,29,42,5,P.bronze)
  g.box(0,-17,36,42,11,5,P.silver)
  g.box(0,-17,36,11,42,5,P.silver)
}
function shell(g){
  g.barrel(-34,29,0,10,P.wine,0,10)
  g.barrel(-36,-25,0,11,P.brass,0,10)
  g.barrel(-38,-35,0,12,P.bronze,0,10)
  g.barrel(29,31,0,9,P.rubber,0,10)
}
const parts=new Map()
function shape(draw){
  if(!parts.has(draw)){
    const g=new Forge()
    draw(g);parts.set(draw,g.mesh())
  }
  return parts.get(draw)
}
export class Harness{
  constructor(hero,material){
    const frog=hero.cast.id==='naiwa',bear=hero.cast.id==='dou'
    const width=frog?1.86:bear?1.43:1
    const mount=(name,geometry,parent=hero.torso)=>{
      const o=new T.Mesh(geometry,material)
      o.name=name;o.visible=false;o.castShadow=true
      parent.add(o)
      return o
    }
    this.vest=mount('护甲挂带',shape(carrier))
    this.vest.scale.set(width,frog?1.25:1,width)
    this.vest.position.y=frog?.06:0
    this.helmet=mount('护耳装甲',shape(headset),hero.head)
    this.helmet.scale.set(1,frog?.59:1,frog?.73:bear?1.01:1)
    this.kit=mount('拆除包',shape(pouch))
    this.kit.position.set(-.094*width,-.033,-.231*width)
    this.kit.rotation.y=PI
    this.primary=mount('肩背武器',shape(pouch))
    this.primary.position.set(-.269*width,.147,.112*width)
    this.primary.scale.setScalar(.8)
    this.sidearm=mount('腰挂副武器',shape(pouch))
    this.sidearm.position.set(-.083*width,-.034,.268*width)
    this.sidearm.scale.setScalar(.84)
    this.shell=mount('换弹动作',shape(shell),hero.group)
    this.pieces=[this.vest,this.helmet,this.kit,this.primary,this.sidearm,this.shell]
  }
  update(q,mask,show,phase,run){
    const {vest,helmet,kit,primary,sidearm}=this
    for(const o of this.pieces)o.layers.mask=mask
    vest.visible=show&&q.armor>0
    helmet.visible=show&&!!q.helmet
    kit.visible=show&&!!q.kit
    const first=q.guns?.[1]?.id,second=q.guns?.[2]?.id
    primary.visible=!!(show&&first&&q.gun!==first)
    sidearm.visible=!!(show&&second&&q.gun!==second)
    const drift=sin(phase)*run*.052
    if(primary.visible){
      primary.geometry=weaponModel(first)?.carry||shape(pouch)
      primary.rotation.set(-.11,PI*.52,-.88+drift,'YXZ')
    }
    if(sidearm.visible){
      sidearm.geometry=weaponModel(second)?.carry||shape(pouch)
      sidearm.rotation.z=-1.25-drift
    }
  }
}
