// Fire, smoke, light and signals. Everything is animated on the GPU and
// each effect is one draw call.
import * as THREE from '../../../../vendor/three.js'
import {CUT} from './surface.js'
const NOISE=`float mh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float mn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mh(i),mh(i+vec2(1,0)),f.x),mix(mh(i+vec2(0,1)),mh(i+vec2(1,1)),f.x),f.y);}`
const OUT='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'
const shader=(uniforms,vertexShader,fragmentShader,extra={})=>new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,...extra})
const add={blending:THREE.AdditiveBlending}
// Grade the full colour first and fade afterwards: the grade lifts black, which
// would show every additive card as a pale rectangle.
const glow=(color,fade)=>`gl_FragColor=vec4(${color},1.);${OUT}gl_FragColor.rgb*=clamp(${fade},0.,1.);`
export {glow}
// A quad repeated `list.length` times; `list` holds [x,y,z,size,...extra].
function cards(list,material,extra=0,geometry=new THREE.PlaneGeometry(1,1)){
  const g=new THREE.InstancedBufferGeometry();g.index=geometry.index;for(const k of ['position','uv'])g.setAttribute(k,geometry.attributes[k])
  g.setAttribute('spot',new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(o=>o.slice(0,4))),4))
  if(extra)g.setAttribute('more',new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(o=>o.slice(4,8))),4))
  g.instanceCount=list.length;const m=new THREE.Mesh(g,material);m.frustumCulled=false;return m
}
export function flames(fires,time){
  const m=shader({uTime:time},`attribute vec4 spot;uniform float uTime;varying vec2 u;varying float s;void main(){u=uv;s=spot.w*7.+spot.x;
      vec3 c=vec3(spot.x,spot.y,spot.z);vec4 v=viewMatrix*vec4(c,1.);vec3 up=(viewMatrix*vec4(0.,1.,0.,0.)).xyz;v.xyz+=vec3(1.,0.,0.)*position.x*spot.w*1.25+up*(position.y+.5)*spot.w*2.;v.z+=.35;gl_Position=projectionMatrix*v;}`,
    `uniform float uTime;varying vec2 u;varying float s;${NOISE}
      void main(){vec2 p=vec2(u.x-.5,u.y);float t=uTime*1.7+s;p.x+=(mn(vec2(u.y*3.2-t*1.9,s))-.5)*.42*u.y;
      float n=mn(vec2(p.x*6.,u.y*4.-t*3.2))*.6+mn(vec2(p.x*13.,u.y*9.-t*5.))*.4;
      float w=mix(.40,.03,pow(max(0.,u.y),.8));float b=1.-smoothstep(w*.35,w,abs(p.x));float f=b*smoothstep(0.,.06,u.y)*(1.15-u.y)-n*(.25+u.y*.75);
      f=clamp(f*2.4,0.,1.);vec3 c=mix(vec3(.9,.10,.01),vec3(1.,.52,.08),smoothstep(.1,.5,f));c=mix(c,vec3(1.,.80,.36),smoothstep(.55,1.,f));
      ${glow('c*1.35','f')}}`,add)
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
    `varying vec2 u;varying float a;void main(){float d=length(u-.5)*2.;float f=pow(max(0.,1.-d),2.4);${glow('vec3(1.,.36,.12)','f*a*.42')}}`,add)
  return cards(list,m)
}
// Signal pillars: home, fire, tricycle and whatever grandma just asked for.
export class Beacons{
  constructor(time,max=24){
    const g=new THREE.CylinderGeometry(1,1,1,20,1,true);g.translate(0,.5,0)
    this.mesh=new THREE.InstancedMesh(g,shader({uTime:time},`varying vec2 u;varying vec3 c;varying float e;void main(){u=uv;c=instanceColor;vec4 w=instanceMatrix*vec4(position,1.);vec3 n=normalize(vec3(position.x,0.,position.z));vec2 q=cameraPosition.xz-instanceMatrix[3].xz;e=abs(dot(n,normalize(vec3(q.x,0.,q.y))));e*=e;c*=smoothstep(2.,7.,length(q));gl_Position=projectionMatrix*viewMatrix*w;}`,
      `uniform float uTime;varying vec2 u;varying vec3 c;varying float e;void main(){float a=pow(max(0.,1.-u.y),2.1)*e;a*=.72+.28*sin(u.y*26.-uTime*5.);a+=smoothstep(.05,.0,u.y)*.5*e;float k=max(c.r,max(c.g,c.b));${glow('c/max(k,.001)','a*k*.8')}}`,{...add,side:THREE.DoubleSide}),max)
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
    this.mesh=new THREE.InstancedMesh(g,shader({uTime:time},'uniform float uTime;attribute vec2 kind;varying vec2 u,k;varying vec3 c;void main(){u=uv-.5;k=kind;c=instanceColor;if(k.x>2.5&&k.x<3.5){k.y=1.-(uTime-kind.y)/14.;if(k.y<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}}gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      `uniform float uTime;varying vec2 u,k;varying vec3 c;void main(){float r=length(u)*2.,a=0.;vec3 o=c;
        if(k.x<.5){a=(smoothstep(1.,.96,r)*smoothstep(.86,.9,r)+smoothstep(1.,.0,r)*.22+step(abs(r-.74),.018)*.6)*(.62+.38*k.y*sin(uTime*6.));o*=1.+k.y*.8;}
        else if(k.x<1.5){a=pow(max(0.,1.-r),1.6)*.75+smoothstep(.12,.0,abs(r-.62-.1*sin(uTime*3.)))*.35;a*=k.y;}
        else if(k.x<2.5){vec2 p=u*2.;float w=0.;for(int i=0;i<3;i++){float x=p.x+.62-float(i)*.52;float d=abs(x+abs(p.y)*.62-.3);w=max(w,smoothstep(.13,.07,d)*step(abs(p.y),.62)*(.45+.55*sin(uTime*7.-float(i)*1.3)));}a=w*k.y;}
        else if(k.x>3.5){
          float rim=1.-smoothstep(.045,.09,abs(r-.91));
          float sight=step(min(abs(u.x),abs(u.y)),.018)*step(.26,r)*step(r,.71);
          a=(.29+.68*max(rim,sight))*step(r,1.);
          o=mix(o,vec3(1.),sight*.85);
        }
        else{vec2 p=u*2.;float d=min(length((p-vec2(.22,0.))/vec2(.5,.42)),length((p+vec2(.42,0.))/vec2(.32,.36)));a=smoothstep(1.,.7,d)*k.y*.5;}
        if(a<.004)discard;gl_FragColor=vec4(o,min(1.,a));${OUT}}`,{polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),max)
    this.mesh.setColorAt(0,new THREE.Color());this.mesh.frustumCulled=false;this.mesh.renderOrder=1
    this.matrix=new THREE.Matrix4();this.colors=new Map();this.n=0;this.max=max
    this.tracks=0;this.cursor=0;this.capacity=Math.min(180,Math.floor(max/2));this.dirty=0
    this.buffers=[this.mesh.instanceMatrix,this.mesh.instanceColor,this.kind]
    for(const a of this.buffers)a.setUsage(THREE.DynamicDrawUsage)
    // Keep new tracks dirty if the renderer is still warming up.
    this.mesh.instanceMatrix.onUpload(()=>{this.dirty=this.max})
  }
  begin(){this.n=this.tracks}
  // Footprints occupy a stable prefix. Append them before writing moving
  // marks, then let the vertex shader fade them from their creation time.
  footprint(x,z,turn,born){
    if(!this.capacity)return
    const i=this.cursor
    this.write(i,3,x,.022,z,.36,turn,'#3d4d7a',born)
    this.cursor=(i+1)%this.capacity
    this.tracks=Math.max(this.tracks,i+1);this.n=this.tracks
    this.dirty=Math.min(this.dirty,i)
  }
  // kind: 0 rug, 1 glow, 2 arrow, 3 footprint, 4 bench impact
  put(kind,x,y,z,size,turn,color,power=1){
    if(this.n<this.max)this.write(this.n++,kind,x,y,z,size,turn,color,power)
  }
  write(i,kind,x,y,z,size,turn,color,power){
    const c=Math.cos(turn)*size,s=Math.sin(turn)*size
    this.mesh.setMatrixAt(i,this.matrix.set(c,0,-s,x,0,size,0,y,s,0,c,z,0,0,0,1))
    let tint=this.colors.get(color)
    if(!tint){tint=new THREE.Color(color);this.colors.set(color,tint)}
    this.mesh.setColorAt(i,tint);this.kind.setXY(i,kind,power)
  }
  end(){
    this.mesh.count=this.n
    const start=Math.min(this.tracks,this.dirty)
    if(start>=this.n)return
    for(const a of this.buffers){
      a.clearUpdateRanges();a.addUpdateRange(start*a.itemSize,(this.n-start)*a.itemSize);a.needsUpdate=true
    }
  }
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
    `uniform float uTime;varying vec3 n,w,l;${NOISE}void main(){vec3 v=normalize(cameraPosition-w),m=normalize(n);float f=pow(max(0.,1.-abs(dot(m,v))),2.2);
      float a=mn(l.xy*5.+l.z*3.),b=mn(l.zy*11.+4.),crack=smoothstep(.045,.0,abs(mn(l.xy*2.6+l.zx*2.2)-.5))*.8;float spec=pow(max(0.,dot(reflect(-v,m),normalize(vec3(-.5,.8,-.4)))),26.);
      vec3 c=mix(vec3(.18,.45,.72),vec3(.72,.92,1.),f+a*.35)+spec*.8+crack*.35;gl_FragColor=vec4(c,clamp(.34+f*.55+b*.12+crack*.3+spec,0.,.95));${OUT}}`)
}
