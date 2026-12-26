// Particles. Sprites (sparks, smoke, tears, rings) share one instanced quad;
// rubble and coins are real lit geometry that falls and tumbles.
import * as THREE from '../../vendor/three.js'
import {commitInstances,uploadUsed} from '../kit/buffer.js'
import {clamp} from './space.js'
import {Build,boulder} from './build.js'
import {ROCK,GOLD} from './surface.js'
const {sin,cos,PI,random,hypot,min}=Math
const SPARK=0,GLOWS=1,SMOKE=2,RING=3,DROP=4,STAR=5,FLAME=6,MAX=900
const VERT=`attribute vec4 at,go,tone,form;varying vec2 u;varying vec4 c;varying vec4 f;
void main(){u=position.xy*2.;c=tone;f=form;vec4 p=viewMatrix*vec4(at.xyz,1.);vec2 q=position.xy*at.w*2.;
  if(form.x<.5||form.x>3.5&&form.x<4.5){vec2 d=(viewMatrix*vec4(go.xyz,0.)).xy;float l=length(d)+1e-4;d/=l;q=d*position.y*at.w*2.*(1.+min(form.x<.5?9.:2.5,l*form.y))+vec2(-d.y,d.x)*position.x*at.w*2.;}
  else{float s=sin(form.y),k=cos(form.y);q=mat2(k,s,-s,k)*q;}
  p.xy+=q;gl_Position=projectionMatrix*p;}`
const FRAG=`uniform sampler2D tSheet;varying vec2 u;varying vec4 c;varying vec4 f;
void main(){float d=length(u),a=0.,add=1.;vec3 k=c.rgb;
  if(f.x<.5){a=smoothstep(1.,0.,abs(u.x))*smoothstep(1.,.2,abs(u.y));k=mix(k,vec3(1.),smoothstep(.5,1.,a)*.6);}
  else if(f.x<1.5)a=pow(max(0.,1.-d),2.2);
  else if(f.x<2.5){float n=texture2D(tSheet,u*.16+f.zw).a*.7+texture2D(tSheet,u*.4+f.wz).r*.4;a=smoothstep(1.,.25,d+(n-.5)*.9);k*=.45+.9*n+.25*(u.y-u.x)*.5;add=0.;}
  else if(f.x<3.5){a=smoothstep(.14,0.,abs(d-.84))+.18*smoothstep(1.,.3,d)*step(d,.84);}
  else if(f.x<4.5){a=smoothstep(1.,.5,d);k+=.5*smoothstep(.5,0.,length(u-vec2(-.3,.3)));add=0.;}
  else if(f.x>5.5){float h=c.a,n=texture2D(tSheet,u*.17+f.zw).a*.75+texture2D(tSheet,u*.42+f.wz).r*.45,e=(1.-d)*1.25+(n-.55)*1.5-(1.-h)*1.1;a=smoothstep(.0,.16,e);float q=e*1.5*h+.1;k=mix(vec3(.09,.045,.035),vec3(1.1,.13,.02),smoothstep(.08,.35,q));k=mix(k,vec3(1.5,.5,.07),smoothstep(.3,.7,q));k=mix(k,vec3(1.6,1.05,.36),smoothstep(.75,1.2,q));add=.04*h;a*=smoothstep(0.,.25,h);gl_FragColor=vec4(k,1.);}
  else{vec2 p=abs(u);a=max(0.,1.-(p.x*p.y*22.+max(p.x,p.y)))+.7*pow(max(0.,1.-d),4.);}
  if(f.x<5.5)a*=c.a;if(a<.004)discard;gl_FragColor=vec4(k,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.-add));}`
const col=(h,p=1)=>new THREE.Color(h).multiplyScalar(p)
const FIRE=[col('#ffe6a4',2.6),col('#ffb03a',2),col('#ff6a1c',1.9),col('#dc3212',1.6)],GOLDEN=[col('#ffe9a0',3),col('#ffc23e',2.6),col('#ff9d1e',2.4)]
export const TINT={gold:['#ffbe3a','#e8961c','#ffd76e'],ruby:['#ff2a50','#c9102f','#ff6a80'],rock:['#6d7178','#54585f','#83878c'],crown:['#dfeaf5','#a8bccf','#f4f8ff'],koi:['#d99632','#8f979d','#c94a2b'],dirt:['#5b4a3d','#463b34','#6f5843']}
export class Fx{
  constructor(scene,surfaces,low){
    this.low=low;const quad=new THREE.PlaneGeometry(1,1),g=new THREE.InstancedBufferGeometry();g.index=quad.index;g.setAttribute('position',quad.attributes.position);this.buf={}
    for(const k of ['at','go','tone','form']){const a=new THREE.InstancedBufferAttribute(new Float32Array(MAX*4),4);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a);this.buf[k]=a}
    this.mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:FRAG,uniforms:{tSheet:{value:surfaces.sheet.texture}},transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendEquation:THREE.AddEquation}))
    this.mesh.frustumCulled=false;this.mesh.renderOrder=8;scene.add(this.mesh);this.list=[];this.solid=[];this.plumes=[]
    const chip=new Build(3).add(boulder(7,12,{x:1.2,y:.8,z:.7,soft:.05}),{color:'#fff',kind:ROCK,rough:.8}).geometry(),coin=new Build(4);
    // Round coin, square hole.
    const s=new THREE.Shape();s.absarc(0,0,1,0,2*PI);const h=new THREE.Path();h.moveTo(-.3,-.3);h.lineTo(-.3,.3);h.lineTo(.3,.3);h.lineTo(.3,-.3);h.closePath();s.holes.push(h)
    coin.add(new THREE.ExtrudeGeometry(s,{depth:.2,bevelEnabled:true,bevelSize:.08,bevelThickness:.06,bevelSegments:1,curveSegments:9}),{at:[0,0,-.1],color:'#ffc23e',kind:GOLD,metal:1,rough:.2})
    const m=surfaces.solid();this.chips=new THREE.InstancedMesh(chip,m,150);this.coins=new THREE.InstancedMesh(coin.geometry(),m,150)
    for(const q of [this.chips,this.coins]){q.frustumCulled=false;q.castShadow=!low;q.count=0;q.setColorAt(0,new THREE.Color());q.instanceMatrix.setUsage(THREE.DynamicDrawUsage);q.instanceColor.setUsage(THREE.DynamicDrawUsage);scene.add(q)}
    this.o=new THREE.Object3D()
  }
  add(p){if(this.list.length>=(this.low?135:MAX))return;this.list.push({z:.6,vx:0,vy:0,vz:0,g:0,drag:0,age:0,life:.5,size:.1,grow:0,kind:SPARK,rot:0,spin:0,a:1,c:FIRE[1],delay:0,...p})}
  many(n,f){n=Math.ceil(n*(this.low?.31:.68));for(let i=0;i<n;i++)this.add(f(i))}
  throwSolid(kind,n,x,y,z,colors,{speed=4,up=3,size=.08,life=1.5,to}={}){
    n=Math.ceil(n*(this.low?.31:.68));for(let i=0;i<n;i++){const a=random()*2*PI,s=speed*(.3+random()*.7);if(this.solid.length>=(this.low?66:180))break;this.solid.push({kind,x:x+cos(a)*.2,y:y+sin(a)*.2,z:z+random()*.3,vx:cos(a)*s,vy:sin(a)*s*.7+up*(.4+random()*.8),vz:random()*2.2,rx:random()*6,ry:random()*6,sx:(random()-.5)*16,sy:(random()-.5)*16,size:size*(.6+random()*.8),age:-i*.006,life:life*(.7+random()*.5),c:new THREE.Color(colors[i%colors.length]),to})}
  }
  // Each recipe is one readable beat of feedback.
  catch(x,y,kind,mine){
    const p=mine?1:.45,c=TINT[kind],hot=col(c[2],kind==='rock'?1:2.6);this.many(16*p,()=>{const a=random()*2*PI,s=3+random()*6;return {x,y,z:.7,vx:cos(a)*s,vy:sin(a)*s+1,g:9,size:.03,life:.28+random()*.25,rot:.55,c:kind==='rock'?FIRE[2]:hot}})
    this.add({kind:STAR,x,y,z:.9,size:mine?.75:.45,grow:-1,life:.24,rot:random(),c:col('#fff3cf',2)})
    this.throwSolid('chip',mine?10:5,x,y,.1,TINT.dirt,{speed:2.6,up:2,size:.07});this.dust(x,y,mine?5:3,.35)
  }
  dust(x,y,n=5,size=.4,c='#8a7461'){
    // Several hooks can reach the same cart on a single snapshot. Keep
    // each catch and its fare, but give this spot just one puff of dust.
    if(this.plumes.some(q=>hypot(q.x-x,q.y-y)<.78))return
    this.plumes.push({x,y,left:.27})
    const k=col(c,.5)
    this.many(n,()=>({kind:SMOKE,x:x+(random()-.5)*.4,y:y+(random()-.5)*.3,z:.3,vx:(random()-.5)*1.6,vy:random()*.9,drag:2,size:size*(.6+random()*.6),grow:.68,life:.47+random()*.3,rot:random()*6,spin:random()-.5,a:.37,c:k,s:random(),q:random()}))
  }
  crumbs(x,y,n=3){this.throwSolid('chip',n,x,y,-.1,TINT.dirt,{speed:.6,up:0,size:.045,life:1.2})}
  bank(x,y,kind,mine,value=11){
    const rich=clamp(value/40,.2,1.2),p=mine?1:.45
    if(kind==='rock'){this.dust(x,y+.6,mine?8:4,.5,'#77797c');this.throwSolid('chip',6*p,x,y+.6,.7,TINT.rock,{speed:2,up:3});return}
    this.throwSolid('coin',(7+17*rich)*p,x,y+.5,.8,['#ffc23e','#ffd76e','#f2a01c'],{speed:1.6+rich*1.6,up:4.6+rich*1.6,size:.1,life:1.1});if(kind!=='gold')this.throwSolid('chip',8*p,x,y+.5,.8,TINT[kind],{speed:2.4,up:4.6,size:.08,life:1})
    this.many((10+20*rich)*p,()=>{const a=random()*PI,s=3+random()*5*(.6+rich*.5);return {x,y:y+.4,z:.9,vx:cos(a)*s*.7,vy:sin(a)*s,g:8,size:.034,rot:.4,life:.5+random()*.35,c:GOLDEN[random()*3|0]}})
    this.add({kind:GLOWS,x,y:y+.6,z:.5,size:1+rich,life:.35,a:.55*p,c:col('#ffb43c',1.6)});if(mine)this.many(4+rich*7,()=>({kind:STAR,x:x+(random()-.5)*2,y:y+random()*1.9,z:1,size:.16+random()*.24,grow:-.2,life:.35+random()*.35,delay:random()*.25,rot:random(),spin:2,c:col('#ffe28a',2.4)}))
  }
  steal(x,y,mine){
    const c=[col('#ff5a3c',3),col('#ffe27a',3)];this.many(mine?26:12,i=>{const a=i*2.4,s=5+random()*6;return {x,y,z:.8,vx:cos(a)*s,vy:sin(a)*s,g:3,drag:2,size:.045,rot:.5,life:.38+random()*.2,c:c[i%2]}})
    this.add({kind:RING,x,y,z:.8,size:.25,grow:7,life:.36,c:c[0]});this.add({kind:STAR,x,y,z:1,size:1.5,grow:-2,life:.3,rot:.4,c:col('#fff',2)})
  }
  boom(x,y,size=1,colors=TINT.dirt){
    this.add({kind:GLOWS,x,y,z:.9,size:1.2*size,grow:2,life:.12,a:.8,c:col('#ffc271',1)});this.add({kind:RING,x,y,z:.7,size:.3*size,grow:4*size,life:.18,a:.34,c:col('#ffb35a',1.4)})
    this.many(12*size,()=>{const a=random()*2*PI,s=random()*2.6*size;return {kind:FLAME,x:x+cos(a)*.15,y:y+sin(a)*.15,z:.7+random()*.3,vx:cos(a)*s*1.5,vy:sin(a)*s*1.5+.8,drag:4,size:(.34+random()*.4)*size,grow:1.3,life:.3+random()*.26,rot:random()*6,spin:random()*2-1,c:FIRE[1],s:random(),q:random()}})
    this.many(13*size,()=>{const a=random()*2*PI,s=(1+random()*3)*size;return {kind:SMOKE,x,y,z:.4,vx:cos(a)*s,vy:sin(a)*s+.7,drag:3.2,size:(.35+random()*.4)*size,grow:1.1,life:.51+random()*.28,delay:.05,rot:random()*6,spin:random()-.5,a:.51,c:col('#4a4039',.62),s:random(),q:random()}})
    this.many(24*size,()=>{const a=random()*2*PI,s=(4+random()*9)*size;return {x,y,z:.8,vx:cos(a)*s,vy:sin(a)*s+2,g:11,size:.04,rot:.5,life:.35+random()*.4,c:FIRE[random()*4|0]}});this.throwSolid('chip',16*size,x,y,.4,colors,{speed:6*size,up:4,size:.12})
  }
  tears(x,y,s=1){for(const k of [-1,1])this.add({kind:DROP,x:x+k*.16,y,z:1.1,vx:k*(1.3+random()*.9),vy:2.2+random()*.9,g:9,size:.05*s,rot:.12,life:.55,c:col('#8fd6ff',.95)})}
  sweat(x,y){this.add({kind:DROP,x:x+(random()-.5)*.5,y,z:1.1,vx:(random()<.5?-1:1)*(1+random()),vy:1.6+random(),g:7,size:.04,rot:.12,life:.5,c:col('#bfe6ff',.95)})}
  puff(x,y,c='#d9d2c8',n=3){this.many(n,()=>({kind:SMOKE,x:x+(random()-.5)*.2,y,z:.9,vx:(random()-.5)*.6,vy:.7+random()*.6,drag:.8,size:.12+random()*.1,grow:.45,life:.7+random()*.4,rot:random()*6,a:.5,c:col(c,.5),s:random(),q:random()}))}
  scrape(x,y,dir=1){this.add({x,y,z:.8,vx:-dir*(2+random()*4),vy:1+random()*2.5,g:9,size:.024,rot:.5,life:.22+random()*.16,c:FIRE[random()*3|0]})}
  glint(x,y,c='#fff2cf'){this.add({kind:STAR,x,y,z:.85,size:.24+random()*.2,grow:-.12,life:.42,rot:random()*.6,spin:1.6,c:col(c,1.9)})}
  // Continuous emitters supply exactly one sample per render. A fixed
  // lifetime used to stack twice as much light on a 120 Hz monitor.
  glow(x,y,size,color,a=1,z=.7){this.add({kind:GLOWS,x,y,z,size,a,c:color,flat:true,single:true})}
  update(dt){
    if(this.plumes.length)this.plumes=this.plumes.filter(p=>(p.left-=dt)>0)
    const {at,go,tone,form}=this.buf;let n=0,live=0
    for(const p of this.list){
      if(p.delay>0){p.delay-=dt;this.list[live++]=p;continue}
      if(p.age>=p.life&&p.shown)continue
      p.shown=true;const f=clamp(p.age/p.life);p.age+=dt
      if(!p.single&&p.age<p.life)this.list[live++]=p
      p.vy-=p.g*dt
      if(p.drag){const k=Math.exp(-p.drag*dt);p.vx*=k;p.vy*=k}
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt
      const size=p.size+p.grow*(p.kind===RING?p.age*(1.25-f*.5):p.age);if(size<=0)continue
      const fade=p.flat?1:p.kind===SMOKE?min(1,f*7)*(1-f)*(1-f*.3):p.kind===RING?1-f*f:p.kind===DROP?1-f*f*f:1-f*f,i=n++
      at.setXYZW(i,p.x,p.y,p.z,size);go.setXYZW(i,p.vx,p.vy,p.vz,0)
      tone.setXYZW(i,p.c.r,p.c.g,p.c.b,p.a*fade);form.setXYZW(i,p.kind,p.rot+p.spin*p.age,p.s||0,p.q||0)
    }
    this.list.length=live
    this.mesh.geometry.instanceCount=n;this.mesh.visible=n>0
    for(const k in this.buf)uploadUsed(this.buf[k],n)
    let a=0,b=0;const o=this.o
    this.solid=this.solid.filter(p=>{
      p.age+=dt;if(p.age<0)return true;if(p.age>p.life)return false
      p.vy-=12*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z=min(2.5,p.z+p.vz*dt);const f=p.age/p.life,m=p.kind==='coin'?this.coins:this.chips,i=p.kind==='coin'?b:a;if(i>=150)return true
      o.position.set(p.x,p.y,p.z);o.rotation.set(p.rx+p.sx*p.age,p.ry+p.sy*p.age,p.rx);o.scale.setScalar(p.size*min(1,(1-f)*4));o.updateMatrix();m.setMatrixAt(i,o.matrix);m.setColorAt(i,p.kind==='coin'?WHITE:p.c);if(p.kind==='coin')b++;else a++;return true
    })
    commitInstances(this.chips,a);commitInstances(this.coins,b)
  }
  clear(){this.list.length=this.solid.length=this.plumes.length=0}
  dispose(){for(const m of [this.mesh,this.chips,this.coins]){m.geometry.dispose();m.dispose?.();m.removeFromParent()}this.mesh.material.dispose()}
}
const WHITE=new THREE.Color('#fff')
