// Dumpling soldiers. Seven merged models, one instanced draw call each. Walking,
// stabbing and wobbling happen in the vertex shader from four numbers per soldier.
import * as THREE from '../../../../vendor/three.js'
import {ARRIVE,DIZZY,FIGHT,FLY,KINDS} from '../../acts/dumpling.js'
import {commitInstances,uploadUsed} from '../../../kit/buffer.js'
import {model} from '../../../kit/town.js'
import {SCREEN,THIN} from './surfaces.js'

export const RIBBON=[new THREE.Color('#ff3322'),new THREE.Color('#159cf0')]
// aTag is exported by Blender with each vertex. Per-match instancing
// buffers are private so replays and live games can share the model library.
const MODEL=['pork','prawn','pepper','chef','porkKing','prawnKing','pepperKing']
export const SEE=`
  vec2 lens=mix(vec2(1.5,3.6),vec2(3.,5.5),hero.w);
  float viewFade=min(smoothstep(lens.x,lens.y,length(vViewPosition)),clearing(-vViewPosition,vec2(.86,1.27)));
  if(smoothstep(.34,.66,viewFade)<${SCREEN})discard;`
function skin(time,hero){
  const m=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.6})
  m.onBeforeCompile=sh=>{
    sh.uniforms.time=time;sh.uniforms.hero=hero
    sh.vertexShader=sh.vertexShader.replace('#include <common>',`#include <common>
      attribute vec3 aTag,iTeam;attribute vec4 iA;attribute vec2 iB;varying vec3 vTag,vTeam;varying float vFlash;uniform float time;
      void spinZ(inout vec3 p,inout vec3 n,vec2 c,float a){float s=sin(a),k=cos(a);p.xy=mat2(k,s,-s,k)*(p.xy-c)+c;n.xy=mat2(k,s,-s,k)*n.xy;}
      void pose(inout vec3 p,inout vec3 n){
        float part=aTag.x,run=iA.y,sw=sin(iA.x),hit=iA.z,mess=iB.x;
        if(part>.5&&part<2.5){float s=part<1.5?1.:-1.;spinZ(p,n,vec2(0.,.27),s*sw*run*1.05+mess*sin(time*27.+s*1.6)*1.1);}
        else{
          if(part>2.5&&part<3.5)spinZ(p,n,vec2(.02,.5),.35+sw*run*.5+(hit<.45?hit*3.6:1.62-(hit-.45)*7.2*step(hit,.72)-1.94*step(.72,hit)*(1.-(hit-.72)/.28))+mess*sin(time*23.)*1.4);
          if(part>3.5)spinZ(p,n,vec2(.02,.5),.35-sw*run*.6+(hit>0.?sin(hit*6.283)*1.1:0.)+mess*sin(time*21.+2.)*1.4);
          float r=sw*run*.17+mess*sin(time*15.)*.12,s=sin(r),k=cos(r);p.zy=mat2(k,s,-s,k)*(p.zy-vec2(0.,.2))+vec2(0.,.2);n.zy=mat2(k,s,-s,k)*n.zy;
          p.y+=abs(cos(iA.x))*.085*run+sin(time*3.2+iA.x)*.012;p.x+=(hit>0.?sin(hit*3.1416)*.12:0.)+max(0.,p.y-.6)*sin(iA.x*2.+.8)*.07*run;
        }
        float q=iA.w,w=1./sqrt(max(.12,q));p*=vec3(w,q,w);n=normalize(n*vec3(1./w,1./q,1./w));
      }`)
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvec3 posed=position;pose(posed,objectNormal);vTag=aTag;vTeam=iTeam;vFlash=iB.y;')
      .replace('#include <begin_vertex>','vec3 transformed=posed;')
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vTag,vTeam;varying float vFlash;'+THIN)
      .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vTeam,step(.5,vTag.y));if(vTag.z<.5&&vTag.y<.5)diffuseColor.rgb*=vec3(1.04,.95,.8);'+SEE)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=vTag.z<.5?.58:vTag.z<1.5?.27:.2;')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=step(.5,vTag.z)*step(vTag.z,1.5)*.85;')
      // Thin dough glows a little where light grazes it.
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        float graze=pow(1.-saturate(dot(normalize(vNormal),normalize(vViewPosition))),2.6);
        totalEmissiveRadiance+=diffuseColor.rgb*(vTag.z<.5?vec3(.2,.15,.09)+graze*vec3(.5,.36,.2):vec3(vTag.z>2.5?2.4:graze*.12))+vFlash*vec3(.9,.75,.6);`)
  }
  m.customProgramCacheKey=()=>'dumpling-soldier';return m
}
const SCALE=k=>k>3?2.3:k===3?1.35:1.1
const LIMIT=[64,64,64,8,20,20,20]
export class Soldiers{
  constructor({root,time,fx,marks,bars,bits,hero}){
    Object.assign(this,{fx,marks,bars,bits});this.all=new Map();this.ghosts=[];this.material=skin(time,hero)
    this.sets=MODEL.map((key,k)=>{
      const src=model(key).clone(),n=LIMIT[k],mesh=new THREE.InstancedMesh(src,this.material,n)
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      mesh.frustumCulled=false;mesh.castShadow=k>=3;mesh.receiveShadow=true;mesh.count=0;mesh.visible=false
      for(const [name,size] of [['iA',4],['iB',2],['iTeam',3]])src.setAttribute(name,new THREE.InstancedBufferAttribute(new Float32Array(n*size),size).setUsage(THREE.DynamicDrawUsage))
      root.add(mesh);return mesh
    })
    this.bounds=new THREE.Sphere();this.counts=new Uint16Array(MODEL.length);this.seen=new Set()
    this.m=new THREE.Matrix4();this.q=new THREE.Quaternion();this.r=new THREE.Quaternion();this.p=new THREE.Vector3();this.s=new THREE.Vector3();this.axis=new THREE.Vector3();this.up=new THREE.Vector3(0,1,0)
  }
  update(list,mine,dt,t,camera,clip){
    const eye=camera.position,n=this.counts.fill(0),seen=this.seen;seen.clear()
    for(const u of list){
      seen.add(u.id);let o=this.all.get(u.id)
      if(!o||o.k!==u.k||o.o!==u.o||Math.hypot(u.x-o.x,u.z-o.z)>9){o={x:u.x,y:u.y,z:u.z,a:u.a,phase:u.id*1.7,run:0,squash:1,v:0,spin:0,roll:u.id*2.4,flash:0,hp:u.hp,beat:0,born:0,st:u.st};this.all.set(u.id,o)}
      const near=1-Math.exp(-dt*(u.st===FLY||u.st===ARRIVE?24:13)),ox=o.x,oz=o.z
      if(u.st!==o.st){if(u.st===FLY)o.squash=1.45;if(o.st===FLY||o.st===ARRIVE){o.squash=.42;o.v=0}o.beat=0}
      if(u.hp<o.hp-.01)o.flash=1
      o.k=u.k;o.t=u.t;o.o=u.o;o.st=u.st;o.hp=u.hp;o.born+=dt
      o.x+=(u.x-o.x)*near;o.y+=(u.y-o.y)*near;o.z+=(u.z-o.z)*near;o.a+=Math.atan2(Math.sin(u.a-o.a),Math.cos(u.a-o.a))*(1-Math.exp(-dt*11))
      const speed=Math.hypot(o.x-ox,o.z-oz)/Math.max(dt,.001);o.run+=((u.st===FLY?0:Math.min(1,speed/3.4))-o.run)*Math.min(1,dt*10);o.phase+=(speed*3.1/Math.sqrt(SCALE(u.k))+.4)*dt
      // Spring back from every squash, with one visible overshoot.
      o.v+=(1-o.squash)*190*dt;o.v*=Math.exp(-dt*9);o.squash=THREE.MathUtils.clamp(o.squash+o.v*dt,.35,1.6)
      if(u.st===FLY)o.spin+=dt*(9+u.id%5);else o.spin=0
      o.beat=u.st===FIGHT?(o.beat+dt/KINDS[u.k].every)%1:0;o.flash=Math.max(0,o.flash-dt*5)
      // Offscreen actors still interpolate, land and expire. Only skip their
      // instances and bars, with room for spinning weapons and a frame of motion.
      this.bounds.center.set(o.x,o.y+SCALE(o.k),o.z);this.bounds.radius=1.6+SCALE(o.k)*1.7
      if(!clip.intersectsSphere(this.bounds))continue
      this.put(o,u.st,n,t)
      const big=u.k>3,r=KINDS[u.k].r*(big?1.45:1.5),floor=u.st===FLY||u.st===ARRIVE?Math.max(0,1-o.y*.09):1
      this.marks.put(o.x,u.st===FLY||u.st===ARRIVE?.32:o.y,o.z,r*(u.st===ARRIVE?1.9-floor*.7:1),RIBBON[u.t],u.st===ARRIVE?.4+floor*.6:floor,u.o===mine?2:1)
      if((big||u.k===3)&&u.st!==ARRIVE&&(o.hp<.99||u.o===mine)&&Math.hypot(o.x-eye.x,o.z-eye.z)>8)this.bars.put(o.x,o.y+(big?4.1:2.6),o.z,big?1.7:1.1,RIBBON[u.t],Math.max(.03,o.hp))
    }
    for(const [id,o] of this.all)if(!seen.has(id)){this.all.delete(id);this.fall(o)}
    if(this.ghosts.length)this.ghosts=this.ghosts.filter(o=>{o.left-=dt;if(o.left<=0)return false;o.squash=Math.max(.1,o.squash-dt*5);o.y=Math.max(0,o.y-dt*6);this.put(o,-1,n,t,Math.min(1,o.left*3));return true})
    this.sets.forEach((mesh,k)=>{
      const count=n[k]
      commitInstances(mesh,count)
      if(!count)return
      const g=mesh.geometry.attributes
      uploadUsed(g.iA,count);uploadUsed(g.iB,count);uploadUsed(g.iTeam,count)
    })
  }
  put(o,st,n,t,shrink=1){
    const mesh=this.sets[o.k],i=n[o.k];if(i>=LIMIT[o.k])return
    n[o.k]++;const g=mesh.geometry.attributes,k=SCALE(o.k)*(o.born<.25?.4+o.born*2.4:1)*shrink
    this.q.setFromAxisAngle(this.up,-o.a);let lift=0
    if(st===FLY){this.axis.set(Math.sin(o.roll),.25,Math.cos(o.roll)).normalize();this.r.setFromAxisAngle(this.axis,o.spin);this.q.premultiply(this.r);lift=.55*k}
    else if(st===DIZZY){this.r.setFromAxisAngle(this.axis.set(0,0,1),1.25);this.q.multiply(this.r);lift=.3*k}
    this.p.set(0,-(st===FLY?.55:0)*k,0).applyQuaternion(this.q);this.p.x+=o.x;this.p.y+=o.y+lift;this.p.z+=o.z
    mesh.setMatrixAt(i,this.m.compose(this.p,this.q,this.s.setScalar(k)))
    g.iA.setXYZW(i,o.phase,o.run,o.beat||0,o.squash);g.iB.setXY(i,st===FLY||st===DIZZY||st===ARRIVE?1:0,o.flash);const c=RIBBON[o.t];g.iTeam.setXYZ(i,c.r,c.g,c.b)
  }
  // Defeated soldiers go flat like a pancake and leave crumbs of dough.
  fall(o){
    if(o.y<-1)return
    o.left=.55;o.beat=0;this.ghosts.push(o);if(this.ghosts.length>24)this.ghosts.shift()
    this.bits.burst(o.x,o.y+.5,o.z,o.k>3?16:6,o.k>3?1.7:1,['#fff3dc','#f4dcb4',['#d9666a','#ff9a5e','#e0241a'][o.k%4===3?0:(o.k>3?o.k-4:o.k)]])
  }
  dispose(){for(const m of this.sets){m.dispose();m.geometry.dispose()}this.material.dispose()}
}
