// Weather, fire, smoke, light and signals. Everything is animated on the GPU and
// each effect is one draw call.
import * as THREE from '../../../../vendor/three.js'
import {CUT} from './surface.js'
const {clamp}=THREE.MathUtils
const NOISE=`float mh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float mn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mh(i),mh(i+vec2(1,0)),f.x),mix(mh(i+vec2(0,1)),mh(i+vec2(1,1)),f.x),f.y);}`
const OUT='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'
const shader=(uniforms,vertexShader,fragmentShader,extra={})=>new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,...extra})
const add={blending:THREE.AdditiveBlending}
// A quad repeated `list.length` times; `list` holds [x,y,z,size,...extra].
function cards(list,material,extra=0,geometry=new THREE.PlaneGeometry(1,1)){
  const g=new THREE.InstancedBufferGeometry();g.index=geometry.index;for(const k of ['position','uv'])g.setAttribute(k,geometry.attributes[k])
  g.setAttribute('spot',new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(o=>o.slice(0,4))),4))
  if(extra)g.setAttribute('more',new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(o=>o.slice(4,8))),4))
  g.instanceCount=list.length;const m=new THREE.Mesh(g,material);m.frustumCulled=false;return m
}
export function snowfall(count,time){
  const g=new THREE.BufferGeometry(),p=new Float32Array(count*3);for(let i=0;i<p.length;i++)p[i]=Math.random()
  g.setAttribute('position',new THREE.BufferAttribute(p,3))
  const m=new THREE.Points(g,shader({uTime:time,uEye:{value:new THREE.Vector3()},h:{value:700}},
    `uniform float uTime,h;uniform vec3 uEye;varying float a;void main(){vec3 s=vec3(34.,18.,34.);vec3 p=position*s;
      p.y-=uTime*(1.1+position.x*1.1);p.x+=sin(uTime*.6+position.z*40.)*.7+uTime*.55;p.z+=cos(uTime*.5+position.x*40.)*.6;
      vec3 o=uEye-s*.5+vec3(0.,1.,0.);p=o+mod(p-o,s);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;
      a=smoothstep(1.2,3.5,-v.z)*smoothstep(20.,12.,-v.z);gl_PointSize=clamp((.03+.045*position.y)*h/max(1.,-v.z),1.,14.);}`,
    `varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.82,.9,1.)*.95,smoothstep(1.,.35,d)*a*.8);${OUT}}`))
  m.frustumCulled=false;m.renderOrder=6;return m
}
export function flames(fires,time){
  const m=shader({uTime:time},`attribute vec4 spot;uniform float uTime;varying vec2 u;varying float s;void main(){u=uv;s=spot.w*7.+spot.x;
      vec3 c=vec3(spot.x,spot.y,spot.z);vec4 v=viewMatrix*vec4(c,1.);vec3 up=(viewMatrix*vec4(0.,1.,0.,0.)).xyz;v.xyz+=vec3(1.,0.,0.)*position.x*spot.w*1.25+up*(position.y+.5)*spot.w*2.;v.z+=.35;gl_Position=projectionMatrix*v;}`,
    `uniform float uTime;varying vec2 u;varying float s;${NOISE}
      void main(){vec2 p=vec2(u.x-.5,u.y);float t=uTime*1.7+s;p.x+=(mn(vec2(u.y*3.2-t*1.9,s))-.5)*.42*u.y;
      float n=mn(vec2(p.x*6.,u.y*4.-t*3.2))*.6+mn(vec2(p.x*13.,u.y*9.-t*5.))*.4;
      float w=mix(.40,.03,pow(u.y,.8));float b=1.-smoothstep(w*.35,w,abs(p.x));float f=b*smoothstep(0.,.06,u.y)*(1.15-u.y)-n*(.25+u.y*.75);
      f=clamp(f*2.4,0.,1.);vec3 c=mix(vec3(.9,.10,.01),vec3(1.,.52,.08),smoothstep(.1,.5,f));c=mix(c,vec3(1.,.80,.36),smoothstep(.55,1.,f));
      gl_FragColor=vec4(c*f*1.35,1.);${OUT}}`,add)
  return cards(fires.flatMap(([x,z])=>[[x,.08,z,1],[x+.24,.1,z+.12,.62],[x-.22,.1,z-.1,.7]]),m)
}
export function smoke(list,time,color='#8f9bb8',strength=.2){
  const rows=list.flatMap(([x,y,z,s])=>Array.from({length:6},(_,i)=>[x,y,z,s,i/6,Math.random(),Math.random(),0]))
  const m=shader({uTime:time,c:{value:new THREE.Color(color)},k:{value:strength}},`attribute vec4 spot,more;uniform float uTime;varying vec2 u;varying float a,s;void main(){
      float t=fract(uTime*.13*(1.+more.y*.3)+more.x);u=uv;s=more.y*30.;a=smoothstep(0.,.18,t)*smoothstep(1.,.45,t);
      vec3 c=spot.xyz+vec3(t*1.7*spot.w+sin(uTime*.7+more.y*9.)*.12,t*4.2*spot.w,(more.z-.5)*.8*t);
      vec4 v=viewMatrix*vec4(c,1.);v.xy+=position.xy*spot.w*(.5+t*2.3);gl_Position=projectionMatrix*v;}`,
    `uniform vec3 c;uniform float k,uTime;varying vec2 u;varying float a,s;${NOISE}
      void main(){float d=length(u-.5)*2.;float n=mn(u*4.+s+uTime*.25)*.65+mn(u*9.+s)*.35;gl_FragColor=vec4(c,smoothstep(1.,.15,d+n*.55)*a*k);${OUT}}`)
  const o=cards(rows,m,4);o.renderOrder=4;return o
}
// Soft halos around lamps plus one low disc of light under every loose good.
export function halos(list,time,uMe){
  const m=shader({uTime:time,uMe},`${CUT.split('void dissolve')[0]}attribute vec4 spot;uniform float uTime;varying vec2 u;varying float a;void main(){u=uv;vec4 v=viewMatrix*vec4(spot.xyz,1.);
      a=(.88+.12*sin(uTime*2.3+spot.x*3.+spot.z*5.))*smoothstep(2.5,6.,-v.z)*smoothstep(75.,30.,-v.z)*cutaway(spot.xyz,.6);v.xy+=position.xy*spot.w*3.1;v.z+=.4;gl_Position=projectionMatrix*v;}`,
    `varying vec2 u;varying float a;void main(){float d=length(u-.5)*2.;float f=pow(max(0.,1.-d),2.4);gl_FragColor=vec4(vec3(1.,.36,.12)*f*a*.42,1.);${OUT}}`,add)
  return cards(list,m)
}
export function fireworks(time){
  const rows=[];for(let b=0;b<6;b++)for(let i=0;i<70;i++){const y=1-2*(i+.5)/70,r=Math.sqrt(1-y*y),a=i*2.39996;rows.push([Math.cos(a)*r,y,Math.sin(a)*r,b])}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(rows.flatMap(o=>o.slice(0,3)),3));g.setAttribute('burst',new THREE.Float32BufferAttribute(rows.map(o=>o[3]),1))
  const m=new THREE.Points(g,shader({uTime:time,h:{value:700},uJoy:{value:0}},`attribute float burst;uniform float uTime,h,uJoy;varying vec3 c;
      float r1(float n){return fract(sin(n*91.7)*4375.5);}void main(){float w=uTime*.27*(1.+uJoy)+burst*.37,n=floor(w),t=fract(w)*1.9;float s=n*7.+burst*13.;
      float a=r1(s)*6.283,R=74.+r1(s+1.)*18.;vec3 o=vec3(cos(a)*R,24.+r1(s+2.)*15.,sin(a)*R);float e=1.-exp(-t*3.2);
      vec3 p=o+position*(7.+r1(s+3.)*6.)*e-vec3(0.,t*t*2.6,0.);float f=smoothstep(1.55,.2,t)*step(.02,t);
      float k=r1(s+4.);c=(k<.3?vec3(1.,.3,.12):k<.55?vec3(1.,.72,.2):k<.8?vec3(.35,.8,1.):vec3(1.,.35,.7))*f*3.2;c+=vec3(1.)*exp(-t*9.)*2.;
      vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(h*.85*(.5+.5*f)/max(1.,-v.z),1.,16.)*step(.01,f);}`,
    `varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*smoothstep(1.,.0,d),1.);${OUT}}`,add))
  m.frustumCulled=false;return m
}
export function moon(){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(26,26),shader({},'varying vec2 u;void main(){u=uv;vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.);v.xy+=position.xy;gl_Position=projectionMatrix*v;}',
    `varying vec2 u;${NOISE}void main(){float d=length(u-.5)*2.;float disc=smoothstep(.235,.225,d);float sea=mn(u*17.)*.5+mn(u*34.)*.3;vec3 c=vec3(1.,.95,.82)*(1.15-sea*.55)*disc+vec3(.42,.55,.95)*pow(max(0.,1.-d),3.)*.34;gl_FragColor=vec4(c,1.);${OUT}}`,{...add,fog:false}))
  m.position.set(-62,62,-104);m.frustumCulled=false;return m
}
// Signal pillars: home, fire, tricycle and whatever grandma just asked for.
export class Beacons{
  constructor(time,max=24){
    const g=new THREE.CylinderGeometry(1,1,1,20,1,true);g.translate(0,.5,0)
    this.mesh=new THREE.InstancedMesh(g,shader({uTime:time},`varying vec2 u;varying vec3 c;varying float e;void main(){u=uv;c=instanceColor;vec4 w=instanceMatrix*vec4(position,1.);vec3 n=normalize(vec3(position.x,0.,position.z));vec2 q=cameraPosition.xz-instanceMatrix[3].xz;e=abs(dot(n,normalize(vec3(q.x,0.,q.y))));e*=e;c*=smoothstep(2.,7.,length(q));gl_Position=projectionMatrix*viewMatrix*w;}`,
      `uniform float uTime;varying vec2 u;varying vec3 c;varying float e;void main(){float a=pow(1.-u.y,2.1)*e;a*=.72+.28*sin(u.y*26.-uTime*5.);a+=smoothstep(.05,.0,u.y)*.5*e;gl_FragColor=vec4(c*a,1.);${OUT}}`,{...add,side:THREE.DoubleSide}),max)
    this.mesh.setColorAt(0,new THREE.Color());this.mesh.frustumCulled=false;this.mesh.renderOrder=3;this.m=new THREE.Matrix4();this.c=new THREE.Color();this.n=0;this.max=max
  }
  begin(){this.n=0}
  put(x,y,z,r,h,color,power=1){if(this.n>=this.max)return;this.mesh.setMatrixAt(this.n,this.m.makeScale(r,h,r).setPosition(x,y,z));this.mesh.setColorAt(this.n++,this.c.set(color).multiplyScalar(power))}
  end(){this.mesh.count=this.n;this.mesh.instanceMatrix.needsUpdate=this.mesh.instanceColor.needsUpdate=true}
}
// Flat marks on the snow: owner rugs, goods glow, the guide arrow, footprints.
export class Marks{
  constructor(time,max=420){
    const g=new THREE.PlaneGeometry(1,1);g.rotateX(-Math.PI/2);this.kind=new THREE.InstancedBufferAttribute(new Float32Array(max*2),2);g.setAttribute('kind',this.kind)
    this.mesh=new THREE.InstancedMesh(g,shader({uTime:time},'attribute vec2 kind;varying vec2 u,k;varying vec3 c;void main(){u=uv-.5;k=kind;c=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      `uniform float uTime;varying vec2 u,k;varying vec3 c;void main(){float r=length(u)*2.,a=0.;vec3 o=c;
        if(k.x<.5){a=(smoothstep(1.,.96,r)*smoothstep(.86,.9,r)+smoothstep(1.,.0,r)*.22+step(abs(r-.74),.018)*.6)*(.62+.38*k.y*sin(uTime*6.));o*=1.+k.y*.8;}
        else if(k.x<1.5){a=pow(max(0.,1.-r),1.6)*.75+smoothstep(.12,.0,abs(r-.62-.1*sin(uTime*3.)))*.35;a*=k.y;}
        else if(k.x<2.5){vec2 p=u*2.;float w=0.;for(int i=0;i<3;i++){float x=p.x+.62-float(i)*.52;float d=abs(x+abs(p.y)*.62-.3);w=max(w,smoothstep(.13,.07,d)*step(abs(p.y),.62)*(.45+.55*sin(uTime*7.-float(i)*1.3)));}a=w*k.y;}
        else if(k.x>3.5)a=smoothstep(1.,.1,r)*k.y;
        else{vec2 p=u*2.;float d=min(length((p-vec2(.22,0.))/vec2(.5,.42)),length((p+vec2(.42,0.))/vec2(.32,.36)));a=smoothstep(1.,.7,d)*k.y*.5;}
        if(a<.004)discard;gl_FragColor=vec4(o,min(1.,a));${OUT}}`,{polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),max)
    this.mesh.setColorAt(0,new THREE.Color());this.mesh.frustumCulled=false;this.mesh.renderOrder=1;this.o=new THREE.Object3D();this.c=new THREE.Color();this.n=0;this.max=max
  }
  begin(){this.n=0}
  // kind: 0 rug, 1 glow, 2 arrow, 3 footprint, 4 soft shadow
  put(kind,x,y,z,size,turn,color,power=1){
    if(this.n>=this.max)return;const o=this.o;o.position.set(x,y,z);o.rotation.y=-turn;o.scale.setScalar(size);o.updateMatrix()
    this.mesh.setMatrixAt(this.n,o.matrix);this.mesh.setColorAt(this.n,this.c.set(color));this.kind.setXY(this.n++,kind,power)
  }
  end(){this.mesh.count=this.n;this.mesh.instanceMatrix.needsUpdate=this.mesh.instanceColor.needsUpdate=this.kind.needsUpdate=true}
}
// Ice ferns creep in from the screen edge as you get cold.
export function frost(){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(2,2),shader({k:{value:0},asp:{value:1.7}},'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    `uniform float k,asp;varying vec2 u;${NOISE}
      float edge(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y);float d=length(g+vec2(mh(i+g),mh(i+g+31.))-f);if(d<a){b=a;a=d;}else b=min(b,d);}return b-a;}
      void main(){vec2 p=(u-.5)*2.;vec2 s=vec2(asp,1.)/min(asp,1.);float e=mix(max(abs(p.x),abs(p.y)),length(p)*.74,.45);vec2 q=u*s;
      float n=mn(q*5.)*.6+mn(q*13.)*.4,a=smoothstep(1.13-k*.5,1.24-k*.18,e+(n-.5)*.42);
      vec2 w=q*9.+vec2(mn(q*17.),mn(q*17.+9.))*.5;float v=max(smoothstep(.07,.0,edge(w)),smoothstep(.12,.0,edge(w*2.7))*.6);float grain=mh(floor(q*420.));
      gl_FragColor=vec4(mix(vec3(.45,.66,.92),vec3(.93,.98,1.),v*.8+n*.25),min(.8,a*(.34+v*.42+grain*.07+a*a*.18))*step(.01,k));${OUT}}`,{depthTest:false}))
  m.frustumCulled=false;m.renderOrder=999;return m
}
export function iceMaterial(time){
  return shader({uTime:time},`varying vec3 n,w,l;void main(){l=position;vec4 p=instanceMatrix*vec4(position,1.);w=p.xyz;n=normalize(mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;}`,
    `uniform float uTime;varying vec3 n,w,l;${NOISE}void main(){vec3 v=normalize(cameraPosition-w);float f=pow(1.-abs(dot(n,v)),2.2);
      float a=mn(l.xy*5.+l.z*3.),b=mn(l.zy*11.+4.),crack=smoothstep(.045,.0,abs(mn(l.xy*2.6+l.zx*2.2)-.5))*.8;float spec=pow(max(0.,dot(reflect(-v,n),normalize(vec3(-.5,.8,-.4)))),26.);
      vec3 c=mix(vec3(.18,.45,.72),vec3(.72,.92,1.),f+a*.35)+spec*1.6+crack*.5;gl_FragColor=vec4(c,clamp(.34+f*.55+b*.12+crack*.3+spec,0.,.95));${OUT}}`)
}
// Words that pop out of heads: a small pool of canvas sprites.
export class Popups{
  constructor(scene){this.scene=scene;this.pool=[]}
  say(text,x,y,z,{color='#ffe08a',size=1,life=1.25,edge='#5a1108'}={}){
    let p=this.pool.find(o=>!o.live)
    if(!p){if(this.pool.length>9)return;const c=document.createElement('canvas');c.width=512;c.height=128;const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;p={c,map,mesh:new THREE.Sprite(new THREE.SpriteMaterial({map,transparent:true,depthTest:false,depthWrite:false,fog:false}))};p.mesh.renderOrder=20;this.scene.add(p.mesh);this.pool.push(p)}
    const g=p.c.getContext('2d');g.clearRect(0,0,512,128);g.font='900 76px "PingFang SC","Microsoft YaHei",sans-serif';const fit=Math.min(1,480/g.measureText(text).width)
    g.save();g.translate(256,66);g.scale(fit,fit);g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=16;g.strokeStyle=edge;g.strokeText(text,0,0);g.fillStyle=color;g.fillText(text,0,0);g.restore();p.map.needsUpdate=true
    Object.assign(p,{live:life,life,x,y,z,size});p.mesh.visible=true
  }
  update(dt,eye){
    for(const p of this.pool){
      if(!p.live)continue;p.live-=dt;if(p.live<=0){p.live=0;p.mesh.visible=false;continue}
      const t=1-p.live/p.life,near=clamp(eye.distanceTo(p.mesh.position)/9,.3,1.5),k=near*(t<.14?t/.14*1.25:t<.24?1.25-(t-.14)*2.5:1)
      p.mesh.position.set(p.x,p.y+t*1.15,p.z);p.mesh.scale.set(2.8*p.size*k,.7*p.size*k,1);p.mesh.material.opacity=Math.min(1,(1-t)*3.4)
    }
  }
  dispose(){for(const p of this.pool){p.mesh.removeFromParent();p.map.dispose();p.mesh.material.dispose()}}
}
