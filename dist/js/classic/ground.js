// Ground surfaces are painted once on the GPU by a GLSL function per arena, then
// sampled as two textures. That allows rich detail at the cost of a plain floor.
import * as THREE from '../../vendor/three.js'
import {NOISE} from '../kit/materials.js'
import {clock,surface} from './sculpt.js'

const LIB=`${NOISE}
struct S{vec3 c;float r,h,m,l;};
float h2(vec2 p){return h31(vec3(p,3.7));}
float n2(vec2 p){return vnoise(vec3(p,.5));}
float f2(vec2 p){return fbm(vec3(p,1.7));}
float rr(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float field(vec2 p){return rr(p,vec2(15.,9.),2.125);}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
// Staggered stones: x distance to the joint, y and z random per stone.
vec3 slab(vec2 p,vec2 z,float off){vec2 q=p/z;q.x+=off*mod(floor(q.y),2.);vec2 i=floor(q),f=fract(q);f=min(f,1.-f)*z;return vec3(min(f.x,f.y),h2(i),h2(i+31.));}
vec3 cobble(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;vec2 id=i;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=vec2(h2(i+g),h2(i+g+17.));float d=length(g+o*.75+.12-f);if(d<a){b=a;a=d;id=i+g;}else b=min(b,d);}
  return vec3(b-a,h2(id+5.),a);}
void snow(inout S s,vec2 p,float k){float n=f2(p*.8)*.75+f2(p*3.1)*.25,a=smoothstep(.48,.62,n+k-.5);
  float d=smoothstep(.45,.9,n+k-.5);s.c=mix(s.c,vec3(.80,.87,.97)*(.88+.2*n2(p*5.)),a);s.r=mix(s.r,.88,a);s.m*=1.-a;s.h=mix(s.h,.03+d*.12+f2(p*2.2)*.09+n2(p*14.)*.006,a);}
void puddle(inout S s,vec2 p,float k){float a=smoothstep(.55,.63,f2(p*.42+9.)+k-.5);s.c*=mix(1.,.34,a);s.r=mix(s.r,.05,a);s.h=mix(s.h,-.004,a);}
// Torn firecracker paper. k is density from 0 to 1.
void litter(inout S s,vec2 p,float k,vec3 c){for(int i=0;i<3;i++){float z=.245+.08*float(i);vec2 q=p/z+float(i)*7.3,id=floor(q);float r=h2(id+float(i)*13.);
  if(r<k*(.44+.48*smoothstep(-3.,.05,field(p)))){vec2 f=(fract(q)-.5-(vec2(h2(id+3.),h2(id+9.))-.5)*.5)*rot(r*40.);float d=max(abs(f.x)-.24,abs(f.y)-.1-.08*h2(id+4.));float a=smoothstep(.03,0.,d);
  s.c=mix(s.c,c*(.55+.7*h2(id+6.)),a*.78);s.r=mix(s.r,.75,a);s.h+=a*.004;s.m*=1.-a;}}}
void ink(inout S s,vec3 c,float a){s.c=mix(s.c,c,a);}
void inlay(inout S s,vec3 c,float a){s.c=mix(s.c,c,a);s.r=mix(s.r,.34,a);s.m=mix(s.m,.85,a);s.h+=a*.006;}
`
const VERT='varying vec2 vP;uniform vec2 uSize;uniform float uOff;void main(){vP=uv-.5;vP.y=-vP.y;vP*=uSize;vP.y+=uOff;gl_Position=vec4(position.xy,0.,1.);}'
const FRAG=glsl=>`precision highp float;varying vec2 vP;uniform vec2 uSize;uniform vec4 uLights[24];uniform int uCount;uniform float uSeed,uTexel;
layout(location=0) out vec4 A;layout(location=1) out vec4 B;
${LIB}
${glsl}
S at(vec2 p){S s;s.c=vec3(.3);s.r=.9;s.h=0.;s.m=0.;s.l=0.;surface(p,s);return s;}
// Each pixel quad already evaluated the neighbouring heights. Texture Y runs
// opposite to world Z, so its screen derivative has the opposite sign.
void main(){vec2 p=vP;S s=at(p);
  vec3 n=normalize(vec3(-dFdx(s.h),uTexel,dFdy(s.h)));float l=s.l;
  for(int i=0;i<uCount;i++){vec4 q=uLights[i];float d=length(p-q.xy)/q.z;l+=q.w*exp(-d*d*2.4);}
  float cavity=clamp(1.+s.h*3.,.72,1.1);
  A=vec4(sqrt(clamp(s.c*cavity,0.,1.)),s.r);B=vec4(n.x*.5+.5,n.z*.5+.5,s.m,clamp(l*.5,0.,1.));}`
export class Ground{
  constructor(stage,glsl,lights=[],{seed=1,warm='#ff9a45',drop=.03}={}){
    this.stage=stage;this.group=new THREE.Group();this.parts=[];this.warm=new THREE.Color(warm);this.level={value:1}
    const k={low:.5,medium:.75,high:1}[stage.quality]||1
    const scene=new THREE.Scene(),cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1)
    const near=[...lights].sort((a,b)=>Math.hypot(a[0],a[1])-Math.hypot(b[0],b[1])).slice(0,24),pack=near.map(l=>new THREE.Vector4(...l));while(pack.length<24)pack.push(new THREE.Vector4(0,0,1,0))
    const mat=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:VERT,fragmentShader:FRAG(glsl),depthTest:false,depthWrite:false,
      uniforms:{uSize:{value:new THREE.Vector2()},uLights:{value:pack},uCount:{value:near.length},uSeed:{value:seed},uTexel:{value:.02},uOff:{value:0}}})
    const quad=new THREE.Mesh(surface('slate',2,2),mat);quad.frustumCulled=false;scene.add(quad)
    // Bake at texel scale. The two flat surfaces have separate UVs and elevations.
    for(const [w,d,px,y,z] of [[34,22,768,0,0],[120,100,576,-drop,-14]]){
      const W=Math.round(px*k),H=Math.round(W*d/w)
      const rt=new THREE.WebGLRenderTarget(W,H,{count:2,depthBuffer:false,generateMipmaps:false,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter})
      for(const t of rt.textures){t.anisotropy=1;t.generateMipmaps=false}
      mat.uniforms.uSize.value.set(w,d);mat.uniforms.uTexel.value=w/W;mat.uniforms.uOff.value=z
      const keep=stage.renderer.getRenderTarget(),tone=stage.renderer.toneMapping
      stage.renderer.toneMapping=THREE.NoToneMapping;stage.renderer.setRenderTarget(rt);stage.renderer.render(scene,cam);stage.renderer.setRenderTarget(keep);stage.renderer.toneMapping=tone
      const m=new THREE.Mesh(surface('pitch',w,d),this.material(rt.textures));m.rotation.x=-Math.PI/2;m.position.set(0,y,z);m.receiveShadow=true;m.renderOrder=-2
      this.group.add(m);this.parts.push({rt,m})
    }
    quad.geometry.dispose();mat.dispose()
  }
  material([a,b]){
    const m=new THREE.MeshStandardMaterial({color:'#fff'})
    m.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,{tA:{value:a},tB:{value:b},uWarm:{value:this.warm},uLevel:this.level,uTime:clock})
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vQ;varying vec3 vW;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=uv;vW=(modelMatrix*vec4(position,1.)).xyz;')
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vQ;varying vec3 vW;uniform sampler2D tA,tB;uniform vec3 uWarm;uniform float uLevel,uTime;vec4 gA,gB;float gh(vec2 p){p=fract(p*vec2(.1031,.1137));p+=dot(p,p.yx+31.32);return fract((p.x+p.y)*p.x);}')
        .replace('#include <map_fragment>','gA=texture2D(tA,vQ);gB=texture2D(tB,vQ);diffuseColor.rgb=gA.rgb*gA.rgb;')
        .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(gA.a,.05,1.);')
        .replace('#include <metalnessmap_fragment>','float metalnessFactor=gB.b;')
        .replace('#include <normal_fragment_maps>','{vec2 g=gB.rg*2.-1.;normal=normalize((viewMatrix*vec4(g.x,sqrt(max(.05,1.-dot(g,g))),g.y,0.)).xyz);}')
        .replace('#include <emissivemap_fragment>',`{float f=.93+.07*sin(uTime*3.1+vW.x*.7)*sin(uTime*4.7+vW.z*.6);totalEmissiveRadiance+=diffuseColor.rgb*uWarm*gB.a*2.2*uLevel*f;
          float snowy=smoothstep(.45,.6,diffuseColor.g)*step(.7,gA.a);vec2 c=floor(vW.xz*38.);float tw=gh(c);totalEmissiveRadiance+=snowy*step(.9955,tw)*vec3(.7,.85,1.)*pow(.5+.5*sin(uTime*1.7+tw*900.),4.)*.9;}`)
    }
    m.customProgramCacheKey=()=>'classic-ground'
    return m
  }
  dispose(){for(const {rt,m} of this.parts){rt.dispose();m.geometry.dispose();m.material.dispose()}this.group.removeFromParent()}
}
