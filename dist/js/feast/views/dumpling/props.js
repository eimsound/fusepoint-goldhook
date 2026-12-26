// Moving scenery: crumbs, peas, soup balls, stove flags, grandma's chopsticks and
// the golden dumpling.
import * as THREE from '../../../../vendor/three.js'
import {commitInstances} from '../../../kit/buffer.js'
import {glow,material} from '../../../kit/materials.js'
import {PLATES,STOVES,TURN} from '../../acts/dumpling.js'
import {Parts,ball,fuse,place,rod,slab,tint,tube} from './geo.js'
import {RIBBON,SEE} from './soldiers.js'
import {THIN,seeThrough} from './surfaces.js'

const TAU=Math.PI*2
// Every loose crumb and projectile is one instanced ball with its own colour.
export class Bits{
  constructor(root,max=170){
    this.max=max;this.list=[];this.pending=[];this.bounds=new THREE.Sphere();this.mesh=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),new THREE.MeshStandardMaterial({roughness:.38}),max)
    this.mesh.frustumCulled=false;this.mesh.count=0;this.mesh.setColorAt(0,new THREE.Color('#fff'));this.m=new THREE.Matrix4();root.add(this.mesh)
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage)
  }
  burst(x,y,z,n,power,colors,push=[0,0,0]){
    for(let i=0;i<n;i++){
      const a=Math.random()*TAU,s=(1.4+Math.random()*3.6)*power
      this.add({x,y,z,vx:Math.cos(a)*s+push[0],vy:2.5+Math.random()*5*power+push[1],vz:Math.sin(a)*s+push[2],g:17,r:(.05+Math.random()*.1)*Math.min(1.7,power+.2),life:.55+Math.random()*.55,color:new THREE.Color(colors[i%colors.length]),bounce:true})
    }
  }
  // A shot from a to b that arrives after `time`, then calls `done`.
  lob(a,b,time,r,color,done,high=0){
    const g=high*8/(time*time);this.add({x:a[0],y:a[1],z:a[2],vx:(b[0]-a[0])/time,vy:(b[1]-a[1])/time+g*time/2,vz:(b[2]-a[2])/time,g,r,life:time,color:new THREE.Color(color),done,keep:true})
  }
  add(o){
    if(this.list.length>=this.max){
      const expendable=this.list.findIndex(p=>!p.keep)
      if(expendable<0)return
      this.list.splice(expendable,1)
    }
    o.age=0;this.list.push(o)
  }
  update(dt,clip){
    let live=0
    for(const o of this.list){
      o.age+=dt
      if(o.age>=o.life){if(o.done)this.pending.push(o.done);continue}
      // Integrate constant gravity exactly so the soup arc is identical at
      // 30, 60 and 120 Hz. Keep advancing off-screen launches until impact.
      o.x+=o.vx*dt;o.y+=(o.vy-.5*o.g*dt)*dt;o.z+=o.vz*dt;o.vy-=o.g*dt
      if(o.bounce&&o.y<o.r&&o.vy<0&&Math.abs(o.x)<32&&Math.abs(o.z)<20){o.y=o.r;o.vy*=-.35;o.vx*=.5;o.vz*=.5}
      this.list[live++]=o
    }
    // A landing can spawn its own splashes. Finish compaction first, so
    // those new particles survive instead of being lost in Array.filter().
    this.list.length=live
    for(const done of this.pending)done()
    this.pending.length=0
    let n=0
    for(const o of this.list){
      this.bounds.center.set(o.x,o.y,o.z);this.bounds.radius=o.r
      if(clip&&!clip.intersectsSphere(this.bounds))continue
      const s=o.r*(o.keep?1:Math.min(1,(o.life-o.age)*4))
      this.m.makeScale(s,s*(o.keep?1:.8),s).setPosition(o.x,o.y,o.z)
      this.mesh.setMatrixAt(n,this.m);this.mesh.setColorAt(n++,o.color)
    }
    commitInstances(this.mesh,n)
  }
  dispose(){this.mesh.material.dispose()}
}
// Stove owners raise a flag that reads from the other end of the table.
export class Flags{
  constructor(root,time,k,hero){
    this.root=root;const parts=new Parts(),place5=(m,g,c,w)=>STOVES.forEach(s=>{if(s.x)parts.add(m,g.clone(),c,w,{at:[s.x+Math.sign(s.x)*-1.5,0,s.z+.0],turn:[0,0,0]});else this.mid=[...(this.mid||[]),[m,g.clone(),c,w]]})
    place5(k.gold,rod(.05,.065,3.5,10),null,{at:[0,1.75,0]});place5(k.gold,ball(.13,14,10),null,{at:[0,3.55,0]});place5(k.lacquer,rod(.22,.3,.22,16),'#7a1613',{at:[0,.11,0]});parts.build(root)
    const s=new THREE.PlaneGeometry(1.75,1.05,14,5);s.translate(.93,0,0)
    this.material=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.82,vertexColors:false})
    this.material.onBeforeCompile=sh=>{
      sh.uniforms.time=time;sh.uniforms.hero=hero
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float time;varying vec2 vF;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvF=vec2(position.x/1.8,position.y/1.05);float k=vF.x;transformed.z+=sin(position.x*3.6-time*6.+instanceMatrix[3].x)*.16*k;transformed.y-=k*k*.12;transformed.x-=k*.06*abs(sin(time*3.));')
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vF;'+THIN)
        .replace('#include <color_fragment>',`#include <color_fragment>
          vec2 q=abs(vF-vec2(.52,0.));float edge=max(q.x-.40,q.y-.36);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.66,.2),smoothstep(-.012,.0,edge)*smoothstep(.055,.035,edge));
          vec2 c=(vF-vec2(.5,0.))*vec2(1.75,1.);float f=length(c*vec2(1.,.8)+vec2(0.,.06));float drop=max(length(c+vec2(0.,.08))-.17,-9.);float tip=abs(c.x)-(.22-c.y)*.36;float fire=min(drop,max(tip,max(-c.y-.05,c.y-.27)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.9,.72),smoothstep(.012,-.012,fire));`+SEE)
    };this.material.customProgramCacheKey=()=>'dumpling-flag'
    this.mesh=new THREE.InstancedMesh(s,this.material,5);this.mesh.castShadow=true;this.mesh.frustumCulled=false;root.add(this.mesh);this.m=new THREE.Matrix4();this.lift=STOVES.map(()=>0);this.shade=STOVES.map(()=>new THREE.Color('#cbb79a'))
    STOVES.forEach((s,i)=>this.mesh.setColorAt(i,this.shade[i]))
  }
  // The middle pole turns with the lazy Susan.
  attach(group,k){const parts=new Parts();for(const [m,g,c,w] of this.mid)parts.add(m,g,c,w,{at:[1.55,TURN.h,0]});parts.build(group)}
  update(act,dt){
    STOVES.forEach((s,i)=>{
      const o=act.st?.[i]?.[0]??-1;this.lift[i]+=((o<0?.9:2.86)-this.lift[i])*Math.min(1,dt*4);this.shade[i].lerp(o<0?NEUTRAL:RIBBON[o],Math.min(1,dt*6))
      const a=s.x?0:-(act.spin||0),x=s.x?s.x-Math.sign(s.x)*1.5:Math.cos(a)*1.55,z=s.x?s.z:-Math.sin(a)*1.55
      this.m.makeRotationY(s.x?-.35:a-.35).setPosition(x,this.lift[i],z);this.mesh.setMatrixAt(i,this.m);this.mesh.setColorAt(i,this.shade[i])
    });this.mesh.instanceMatrix.needsUpdate=true;this.mesh.instanceColor.needsUpdate=true
  }
  dispose(){this.material.dispose()}
}
const NEUTRAL=new THREE.Color('#cbb79a')
// Big food signs turn slowly above the recruiting plates.
export class Signs{
  constructor(root,k){
    const meat=()=>{const l=[];const slice=(y,h,c)=>{const g=slab(1.15,h,.86,.09,2);l.push(tint(place(g,{at:[0,y,0]}),c))}
      slice(-.36,.17,'#8c2a1c');slice(-.2,.2,'#fbe6d4');slice(-.02,.2,'#d9595c');slice(.15,.16,'#fbe6d4');slice(.32,.2,'#c8464b');for(const a of [-.35,.35])l.push(tint(place(slab(.09,1.02,.93,.03,2),{at:[a,-.01,0]}),'#e9c47c'));return l}
    const shrimp=()=>{const l=[];for(let i=0;i<8;i++){const a=.3+i*.56,r=.46;l.push(tint(place(ball(.32-i*.026,18,12),{at:[Math.cos(a)*r,Math.sin(a)*r,0],turn:[0,0,a],size:[1,.82,.86]}),i%2?'#ffb58a':'#fa7440'))}
      for(const s of [-1,1])l.push(tint(place(ball(.26,14,8),{at:[.42+.02,-.62,s*.16],turn:[s*.5,0,.9],size:[1.35,.28,.62]}),'#e4491f'),tint(tube([[.42,.36,s*.1],[.9,.72,s*.24],[.7,1.12,s*.42]],.03,12,6),'#e4491f'),tint(place(ball(.065,8,6),{at:[.62,.27,s*.2]}),'#1c0f0c'));return l}
    const chili=()=>{const l=[];for(const [x,t,s] of [[-.2,.5,1],[.22,-.35,.9]]){const g=new THREE.ConeGeometry(.24,1.35,18,12),p=g.attributes.position;for(let i=0;i<p.count;i++){const k=(p.getY(i)+.675)/1.35;p.setXYZ(i,p.getX(i)*(1.05-.2*k)+k*k*.4,-p.getY(i),p.getZ(i)*(1.05-.2*k))}g.index.array.reverse();g.computeVertexNormals()
        l.push(tint(place(g,{at:[x,0,0],turn:[0,0,t],size:s}),'#df1512'),tint(place(rod(.12,.2,.12,12),{at:[x-Math.sin(t)*.7*s,Math.cos(t)*.7*s,0],turn:[0,0,t]}),'#2f8a34'),tint(place(rod(.035,.05,.36,8),{at:[x-Math.sin(t)*.9*s,Math.cos(t)*.9*s,0],turn:[0,0,t+.2]}),'#3f9a3c'))}return l}
    this.meshes=[meat,shrimp,chili].map(make=>{const m=new THREE.InstancedMesh(fuse(make(),['position','normal','color']),k.food,2);m.castShadow=true;m.frustumCulled=false;root.add(m);return m})
    this.m=new THREE.Matrix4();this.pop=PLATES.map(()=>0)
  }
  hop(x,z){PLATES.forEach((p,i)=>{if(Math.hypot(p.x-x,p.z-z)<2)this.pop[i]=1})}
  update(dt,t,eye){
    PLATES.forEach((p,i)=>{this.pop[i]=Math.max(0,this.pop[i]-dt*3);const s=THREE.MathUtils.smoothstep(Math.hypot(p.x-eye.x,p.z-eye.z),4,9)*.98+Math.sin(this.pop[i]*Math.PI)*.4;this.m.makeRotationY(t*.9+i).scale(new THREE.Vector3(s,s,s)).setPosition(p.x,3.1+Math.sin(t*1.8+i)*.14,p.z);this.meshes[p.k].setMatrixAt(p.x<0?0:1,this.m)})
    for(const m of this.meshes)m.instanceMatrix.needsUpdate=true
  }
}
// Chopsticks longer than a bus, held by a hand that nobody has seen the end of.
export class Chopsticks{
  constructor(root,k){
    const parts=new Parts(),g=this.group=new THREE.Group(),skin=material('skin',{color:'#ffffff',wear:'#c9805c',vertexColors:true,amount:.3})
    for(const s of [-1,1]){
      const tilt={turn:[0,0,s*.035],at:[s*.55,0,0]},on=(m,q,c,w)=>parts.add(m,q,c,w,tilt)
      on(k.lacquer,rod(.62,.34,24,20),'#a5161b',{at:[0,17,0]});on(k.lacquer,rod(.34,.2,5,18),'#1c0b09',{at:[0,2.5,0]});on(k.lacquer,ball(.2,14,8),'#1c0b09',{at:[0,.05,0],size:[1,.4,1]})
      for(const y of [5,5.4,12])on(k.gold,rod(.4+y*.008,.38+y*.008,.16,20),null,{at:[0,y,0]})
    }
    for(let i=0;i<4;i++){parts.add(skin,new THREE.CapsuleGeometry(.85,3.4,8,16),'#f1bd97',{at:[-.4,19-i*1.55,1.1+i*.12],turn:[0,0,1.5+i*.05]});parts.add(skin,ball(.55,12,8),'#f7cdb0',{at:[-2.5,19-i*1.55,1.5],size:[1,.62,.6]})}
    parts.add(skin,ball(2.6,24,16),'#eeb690',{at:[2.4,17.6,1.8],size:[1,1.35,.8]});parts.add(skin,new THREE.CapsuleGeometry(.9,3.2,8,16),'#f1bd97',{at:[.6,20.5,-1],turn:[.4,0,.7]})
    parts.add(k.lacquer,rod(3.4,2.5,14,28),'#7a2f63',{at:[8.4,24.4,3.2],turn:[-.12,0,-.95]});parts.add(k.gold,new THREE.TorusGeometry(2.55,.28,10,36),null,{at:[4,20.2,2.4],turn:[1.2,.9,0]})
    parts.build(g);g.visible=false;root.add(g);this.y=30;this.hold=0
  }
  strike(x,z){this.x=x;this.z=z;this.hold=.42;this.y=0;this.group.visible=true}
  update(ev,dt,t){
    const g=this.group;this.hold=Math.max(0,this.hold-dt)
    if(ev?.k==='chop'){
      if(this.hold<=0){const k=Math.min(1,ev.t/1.1),goal=ev.t<.16?ev.t*50:3.6+k*4.4+Math.sin(t*9)*.25;this.y+=(goal-this.y)*Math.min(1,dt*(ev.t<.16?30:7));this.x=THREE.MathUtils.lerp(this.x??ev.x,ev.x,Math.min(1,dt*7));this.z=THREE.MathUtils.lerp(this.z??ev.z,ev.z,Math.min(1,dt*7))}
      g.visible=true
    }else if(this.hold<=0){this.y+=dt*38;if(this.y>42){g.visible=false;this.x=this.z=undefined}}
    if(g.visible)g.position.set(this.x||0,Math.max(0,this.y),this.z||0),g.rotation.set(.08,.5,.12+(this.hold>0?Math.sin(t*60)*.012:0))
  }
}
export class Golden{
  constructor(root,hero){
    const d=[],put=(g,c,w)=>d.push(tint(w?place(g,w):g,c)),body=ball(1,34,24),p=body.attributes.position
    for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);p.setXYZ(i,x*1.05*(1-.25*Math.max(0,y)),y*.86+Math.exp(-x*x*14)*Math.max(0,y)*.28,z*1.45*(1-.12*Math.max(0,y)))}
    body.computeVertexNormals();put(body,'#ffffff');const n=17
    for(let i=0;i<n;i++){const a=-1.25+i*2.5/(n-1);put(ball(.21,10,8),'#fff1c0',{at:[0,Math.cos(a)*1.12,Math.sin(a)*1.5],turn:[a,0,0],size:[.62,1.35,.72]})}
    this.group=new THREE.Group();this.gold=seeThrough(material('gold',{color:'#ffffff',wear:'#b8741c',amount:.2,rough:.2,vertexColors:true,glow:'#ff9a1c',power:.32}),hero)
    const main=new THREE.Mesh(fuse(d.map(g=>{const c=g.attributes.color;for(let i=0;i<c.count;i++)c.setXYZ(i,c.getX(i)*1,c.getY(i)*.62,c.getZ(i)*.13);return g}),['position','normal','color']),this.gold);main.castShadow=true;this.group.add(main)
    const e=[];for(const s of [-1,1]){e.push(tint(place(ball(.17,14,10),{at:[.88,.3,s*.4],size:[.55,1.3,1]}),'#20100a'),tint(place(ball(.06,8,6),{at:[.98,.38,s*.4-.05]}),'#ffffff'),tint(place(ball(.15,10,8),{at:[.86,.0,s*.72],size:[.4,.7,1]}),'#ff6a3a'),tint(place(ball(.22,12,8),{at:[.15,-.92,s*.5],size:[1.4,.6,1]}),'#c4181a'))}
    e.push(tint(place(ball(.14,12,8),{at:[.98,-.02,0],size:[.5,.8,1.4]}),'#7a1410'));this.face=new THREE.Mesh(fuse(e,['position','normal','color']),seeThrough(material('lacquer',{color:'#ffffff',amount:0,vertexColors:true}),hero));this.group.add(this.face)
    const halo=new THREE.Mesh(new THREE.TorusGeometry(1.95,.035,6,48),glow('#ffd35c',2.2));halo.rotation.x=Math.PI/2;halo.position.y=-.6;this.group.add(halo);this.halo=halo
    this.group.visible=false;root.add(this.group);this.at=new THREE.Vector3();this.hit=0;this.a=0;this.q=1
  }
  update(g,dt,t){
    const o=this.group;if(!g){o.visible=false;this.live=false;return}
    const to=new THREE.Vector3(g[0],g[2],g[1]);if(!this.live){this.at.copy(to);this.live=true}
    const old=this.at.clone();this.at.lerp(to,Math.min(1,dt*18));const dx=this.at.x-old.x,dz=this.at.z-old.z;if(Math.hypot(dx,dz)>.004)this.a=Math.atan2(dz,dx)
    this.hit=Math.max(0,this.hit-dt*4);const fall=(this.at.y-old.y)/Math.max(dt,.001),want=g[2]<.6?.72:1+Math.min(.22,Math.abs(fall)*.014);this.q+=(want-this.q)*Math.min(1,dt*16)
    const q=this.q*(1-this.hit*.25);o.visible=true;o.position.set(this.at.x,this.at.y+1.02*q,this.at.z);o.rotation.set(0,-this.a,Math.sin(t*20)*this.hit*.3);const w=1/Math.sqrt(q)*1.15;o.scale.set(w,q*1.15,w);this.halo.rotation.z=t*2;this.halo.scale.setScalar(1+Math.sin(t*6)*.05)
  }
}
export function sack(k){
  const p=new Parts(),g=new THREE.Group(),bag=ball(.3,18,14),a=bag.attributes.position
  for(let i=0;i<a.count;i++){const y=a.getY(i)/.3,n=1+Math.sin(Math.atan2(a.getZ(i),a.getX(i))*7)*.03*(1+y);a.setXYZ(i,a.getX(i)*n*(y>.55?1.25-y*.75:1.04),a.getY(i)*1.05+.28,a.getZ(i)*n*(y>.55?1.25-y*.75:1.04))}
  bag.computeVertexNormals();p.add(k.food,bag,(x,y)=>new THREE.Color(y>.55?'#ffffff':'#f1dfb8'));p.add(k.food,new THREE.TorusGeometry(.12,.035,6,16),'#d3222a',{at:[0,.52,0],turn:[1.57,0,0]});p.add(k.food,ball(.13,10,8),'#ffffff',{at:[0,.6,0],size:[1,.7,1]});p.add(k.food,slab(.02,.2,.2,.01,1),'#d3222a',{at:[.3,.28,0],turn:[.78,0,0]})
  p.build(g);g.children[0].matrixAutoUpdate=true;return g
}
