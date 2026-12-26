// The rail and hook stay in rule space. Wheels, winch and pulley have their
// own local origins on the cart so a fast reel still turns them independently.
import * as THREE from '../../vendor/three.js'
import {Hero,CAST} from '../kit/character.js'
import {model,sharedFacade} from '../kit/town.js'
import {S,clamp,mix,damp,Spring} from './space.js'
const {sin,cos,PI,abs,max,min,sqrt}=Math
const WHEEL=.29
const A=new THREE.Vector3(),B=new THREE.Vector3(),D=new THREE.Vector3(),H0=new THREE.Vector3(),H1=new THREE.Vector3()
const WHITE=new THREE.Color(0xffffff)
const INV=new THREE.Matrix4()
const RANK={'':0,empty:1,cheer:2,gloat:3,boom:4,robbed:4}
export const WEIGHT={ruby:.3,gold:.5,koi:.55,crown:.85,rock:1}
// Warm key from the ore cart's lantern and cool light on hair. The original
// animated facial atlas and expression uniforms still render underneath.
function lanternLight(material){
  const own={value:0},base=material.onBeforeCompile
  material.onBeforeCompile=function(sh,renderer){
    base.call(this,sh,renderer)
    sh.uniforms.mineLead=own
    sh.vertexShader='varying vec3 mineLight; uniform float mineLead;\n'+sh.vertexShader
      .replace('#include <project_vertex>',`#include <project_vertex>
        vec3 n=normalize(transformedNormal);
        float key=max(0.,dot(n,vec3(-.52,.48,.70)));
        float edge=1.-abs(n.z);
        mineLight=vec3(.55,.64,.77)+vec3(.65,.50,.36)*key+vec3(.19,.23,.29)*edge*edge;
        mineLight*=mix(.68,1.14,mineLead);`)
    sh.fragmentShader='varying vec3 mineLight; uniform float mineLead;\n'+sh.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        diffuseColor.rgb=diffuseColor.rgb*mineLight+mineLead*vec3(.019,.009,.004);
        vec3 high=max(vec3(0.),diffuseColor.rgb-.77);
        diffuseColor.rgb=min(vec3(.77),diffuseColor.rgb)+high/(1.+high*3.9);`)
  }
  material.customProgramCacheKey=()=>'lamp-costume'
  return own
}

export class Miner{
  constructor(surfaces,skin){
    const i=CAST[skin]?skin:0,c=this.cast=CAST[i]
    this.hero=new Hero(i,{idle:false});this.mesh=new THREE.Group()
    this.key=lanternLight(this.hero.mesh.material)
    this.color=new THREE.Color(c.coat);this.trim=new THREE.Color(c.trim)
    this.paint=sharedFacade();this.bodyTint=this.color.clone().lerp(WHITE,.38)
    this.line=this.color.clone().lerp(new THREE.Color('#847894'),.51).multiplyScalar(.57)
    const group=this.mesh,parts=this.b={}
    const part=(label,key,x,y,z,s=1)=>{
      const o=parts[label]=new THREE.Mesh(model(key),this.paint)
      o.name=key;o.castShadow=label==='cart';o.userData.batch=true
      if(label==='cart')o.userData.tint=this.bodyTint
      o.position.set(x,y,z);o.scale.setScalar(s)
      ;(label==='cart'?group:parts.cart).add(o)
    }
    part('cart','minecart',0,0,0)
    part('boom','towbar',0,0,0);part('sheave','windlass',0,0,.93,.32)
    part('wl','rollers',-.46,.17,0);part('wr','rollers',.46,.17,0)
    part('winch','windlass',.46,1.02,.68);part('lamp','lantern',-.59,1.314,.12,.32)
    part('loot','orebasket',.39,.69,-.18)
    parts.cart.add(this.hero.group)
    parts.head=this.hero.head
    this.tilt=new Spring(150,9);this.hop=new Spring(240,13);this.lean=new Spring(110,12);this.squash=new Spring(210,11);this.nod=new Spring(170,11);this.swing=new Spring(46,2.4);
    this.theta=0;this.length=0;this.act='';this.left=0;this.hands=[new THREE.Vector3(-.5,.86,.5),new THREE.Vector3(.2,1,.6)];this.drop=0;this.seed=i*1.37;this.soot=0;this.pile=.02;this.vx=0
  }
  lead(own){
    if(own===this.own)return
    this.own=own;this.key.value=own?1:0
    this.bodyTint.copy(this.color).lerp(WHITE,own?.63:.31)
    if(own)this.bodyTint.lerp(new THREE.Color('#ffd876'),.64)
    else this.bodyTint.multiplyScalar(.69)
  }
  // A short scene that takes over from the working pose.
  play(act,seconds,dir=0){
    // Heartbreak and gloating are the punchlines: a routine cheer never cuts them short.
    if(this.left>0&&RANK[act]<RANK[this.act])return
    this.act=act;this.left=this.span=seconds;this.dir=dir
    if(act==='cheer'){this.hop.v+=2.6;this.squash.v-=3.5}else if(act==='robbed'){this.tilt.v+=2.2*(dir||1);this.hop.v+=1.6}else if(act==='boom'){this.soot=1.25;this.hop.v+=3.4;this.tilt.v+=3;this.squash.v+=4}else if(act==='empty')this.nod.v+=3}
  yank(dir,weight){this.tilt.v-=dir*(1.4+weight*3);this.hop.v+=.6+weight;this.squash.v+=2+weight*3;this.nod.v+=2}
  recoil(){this.squash.v+=1.6;this.hop.v+=.5}
  // p: smoothed player, k: {hook:{x,y}|null, mode, weight, length}, laneZ: depth of the cart.
  update(p,k,dt,t,laneZ,fx){
    const {b}=this,u=t+this.seed,f=damp(16,dt),busy=k.mode==='reel',w=k.cargo?k.weight:0;this.left=max(0,this.left-dt);const act=this.left>0?this.act:'',age=act?1-this.left/this.span:0
    const acc=clamp((p.vx-this.vx)/420,-1,1);this.vx=mix(this.vx,p.vx,damp(9,dt));b.boom.scale.z=.93-laneZ;b.sheave.position.z=.93-laneZ
    // Rope paid out or wound in turns the wheel.
    const dl=clamp((k.length-this.length)*S,-.5,.5);this.length=k.length;this.theta-=dl/WHEEL*(k.hook?1:.2);b.winch.rotation.z=this.theta;b.sheave.rotation.z=this.theta*2.4;const roll=-p.x*S/.17;b.wl.rotation.z=b.wr.rotation.z=roll
    const pull=k.hook?clamp((k.hook.x-p.x)/300,-1,1):0,beat=sin(this.theta*3),haul=busy&&k.cargo
    // Cart: rattles, tips towards the load and lifts its back wheels under rock.
    this.tilt.step(-acc*.05+(haul?-pull*(.05+w*.13)-.03*w+beat*.022*w:0),dt);this.hop.step(haul?.018*w*(1+beat):0,dt);b.cart.rotation.z=clamp(this.tilt.x,-.32,.32);b.cart.position.y=max(-.03,this.hop.x)+abs(sin(p.x*.21))*.012*min(1,abs(p.vx)/200)
    b.cart.position.x=clamp(this.tilt.x,-.32,.32)*.12
    let lean=haul?.16+w*.42+beat*(.07+w*.17):acc*.16+sin(u*1.7)*.03,crouch=haul?-.03-w*.1+beat*.03*w:sin(u*2.1)*.008,twist=haul?.32:.12,yaw=0,nodX=0,legs=haul?w:0,roll2=0,open=.12,joy=0,brow=0,wide=1,mouth=1
    if(k.hook){const dx=(k.hook.x-p.x)/260,dy=(k.hook.y-127)/520;yaw=clamp(dx,-.85,.85);nodX=.12+dy*.32}else{yaw=clamp(sin(p.angle)*.9,-.7,.7);nodX=.2}
    const hands=[H0.set(-.56,.86,.6),H1.set(.21,1.02,.74)]
    if(haul){
      // Hand over hand down the near side of the wheel.
      for(const n of [0,1]){const q=(((this.theta/(PI*.86)+n*.5)%1)+1)%1,grip=q<.62?q/.62:1-(q-.62)/.38,a=PI*(.62+grip*.72);hands[n].set(.46+cos(a)*WHEEL*1.05,1.02+sin(a)*WHEEL*1.05,.76+(q<.62?0:.1))}
      open=.25+w*.35+beat*.12*w;brow=-.5-w*.5;wide=1-w*.35;mouth=1.25+w*.5;roll2=beat*.08*w
      if(fx&&(this.drop-=dt*(w*5+.6))<0){this.drop=1;const s=this.point(b.head,0,.35,.2);fx.sweat(s.x,s.y);if(w>.7)fx.scrape(this.mesh.position.x-.46,this.mesh.position.y+.02,1)}
    }else if(k.mode==='cast'){hands[1].set(.1+pull*.35,1.18,.95);hands[0].set(-.5,1.3,.62);open=.5;brow=.6;wide=1.2;lean-=pull*.16;crouch=.03}
    else if(busy){hands[1].set(.46+cos(this.theta)*.2,1.02+sin(this.theta)*.2,.8);open=.05;brow=.3}
    else if(sin(u*.61)>.72){hands[1].set(-.1,1.52,.52);brow=-.25;lean+=.05}
    if(act==='cheer'){
      const h=abs(sin(age*PI*3.5))*(1-age*.6);crouch+=h*.24;hands[0].set(-.74,1.56+h*.2+sin(u*22)*.06,.42);hands[1].set(.27,1.6+h*.2-sin(u*22)*.06,.42);open=.95;joy=1;brow=.8;lean=sin(u*13)*.12;roll2=sin(u*13)*.16;nodX=-.2;yaw=0;legs=.5*h;twist=0
    }else if(act==='robbed'){
      const s=min(1,age*7);hands[0].set(-.5,1.64,.34);hands[1].set(.02,1.66,.34);open=1.15*s;mouth=1.25;brow=1.1;wide=1.38;nodX=age<.35?-.15:.25;roll2=sin(u*17)*.13;crouch=-.1*s+(age<.18?.2:0);lean=sin(u*8)*.07;yaw=clamp((this.dir||0)*.7,-.7,.7)*(age<.3?1:.2);legs=0
      if(fx&&(this.drop-=dt*15)<0){this.drop=1;const e=this.point(b.head,0,.3,.3);fx.tears(e.x,e.y)}
    }else if(act==='gloat'){
      const d=this.dir>=0?1:-1,far=[-.24+d*.95,1.18+sin(u*15)*.04,.6],belly=[-.24-d*.06,.86,.58];hands[d>0?1:0].set(...far);hands[d>0?0:1].set(...belly);open=.9;joy=1;nodX=-.32;lean=-d*.1;crouch=abs(sin(u*15))*.05;roll2=sin(u*15)*.07;yaw=d*.45;twist=d*.3
    }else if(act==='empty'){hands[1].set(-.17,1.34,.5);hands[0].set(-.55,.84,.6);open=.02;brow=.7;nodX=.42;roll2=.12*sin(u*7);lean=-.05;crouch=-.05}
    else if(act==='boom'){hands[0].set(-.82,1.05+sin(u*31)*.03,.5);hands[1].set(.36,1.05-sin(u*31)*.03,.5);open=.62;wide=1.45;brow=1.2;nodX=0;yaw=0;crouch=.02;legs=age<.3?.8:0;if(fx&&(this.drop-=dt*9)<0){this.drop=1;const e=this.point(b.head,0,.62,0);fx.puff(e.x,e.y,'#6b625a',1)}}
    this.squash.step(0,dt)
    const q=clamp(1-this.squash.x*.55,.77,1.24),v=1/sqrt(q),h=this.hero
    this.lean.step(lean,dt);this.nod.step(nodX,dt);this.soot=max(0,this.soot-dt)
    h.mood=act==='robbed'?'sad':act==='gloat'?'smug':act==='boom'?'dizzy':joy?'happy':brow<-.42?'angry':open>.7?'scared':null
    h.pose=act==='cheer'?'cheer':null
    h.heat=this.soot*.39
    h.update({x:-.153,y:.511+crouch,z:.027,a:PI/2,ground:true},dt,t)
    h.blob.visible=false
    h.group.scale.set(.96*v,.94*q,.96*v)
    h.group.rotation.set(0,twist,this.lean.x*.83)
    h.head.rotation.set(roll2-this.lean.x*.85,yaw-twist*.8,-this.nod.x*.7)
    h.bones.legL.rotation.z+=legs*.45;h.bones.legR.rotation.z+=legs*.64
    b.lamp.rotation.z=this.swing.step(-this.tilt.x*2-acc*.7,dt)-b.cart.rotation.z;b.lamp.rotation.x=sin(u*2.3)*.06
    this.pile=mix(this.pile,clamp((p.hauled||0)/14,.02,1),damp(5,dt));const l=.35+this.pile*.8;b.loot.scale.set(this.pile>.03?l:1e-3,this.pile>.03?l*(1+max(0,this.squash.x)*.5):1e-3,l);
    // Solve in the shoulder's parent space, after the cart and torso moved.
    // Only the shoulder chain is needed to solve the grips. Stage traverses
    // the full skeleton once later, after both arm poses have been set.
    let shoulder
    if(!h.pose)for(let n=0;n<2;n++){
      const arm=h.arms[n],fore=h.bones[n?'foreR':'foreL']
      if(shoulder!==arm.parent){
        shoulder=arm.parent;shoulder.updateWorldMatrix(true,false)
        INV.copy(shoulder.matrixWorld).invert()
      }
      this.hands[n].lerp(hands[n],damp(haul?34:19,dt))
      A.copy(this.hands[n]).applyMatrix4(b.cart.matrixWorld)
      A.applyMatrix4(INV).sub(arm.position)
      const span=A.length()
      B.copy(fore.position).add(h.hands[n].position).normalize()
      if(span>.0001)arm.quaternion.setFromUnitVectors(B,A.normalize())
      arm.scale.set(1,clamp(span/.35,1,1.7),1)
      fore.rotation.z=.17
    }
  }
  point(bone,x,y,z){return D.set(x,y,z).applyMatrix4(bone.matrixWorld)}
  dispose(){this.hero.dispose();this.mesh.removeFromParent()}
}
