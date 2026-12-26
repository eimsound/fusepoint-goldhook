// Ground surfaces are painted once on the GPU by a GLSL function per arena, then
// sampled as two textures. That allows rich detail at the cost of a plain floor.
import * as THREE from '../../vendor/three.js'
import {keyLight,surface,seeded} from './sculpt.js'

// The ground samples a fixed slice of noise. Reuse a small, tileable table
// instead of expanding eight 3D hashes per octave at every call site.
let grain
function noiseGrid(){
  if(grain)return grain
  const r=seeded(493),data=new Uint8Array(256*256*2)
  for(let i=0;i<data.length;i+=2){
    data[i]=Math.round((r()+r())*127.5)
    data[i+1]=Math.round((.8*r()+.2*r())*255)
  }
  grain=new THREE.DataTexture(data,256,256,THREE.RGFormat)
  grain.magFilter=grain.minFilter=THREE.LinearFilter
  grain.wrapS=grain.wrapT=THREE.RepeatWrapping;grain.needsUpdate=true
  return grain
}
const LIB=`uniform sampler2D uGrain;
struct S{vec3 c;float r,h,m,l;};
float h2(vec2 p){vec3 q=fract(vec3(p,3.7)*.1031);q+=dot(q,q.zyx+31.32);return fract((q.x+q.y)*q.z);}
vec2 grainAt(vec2 p){vec2 f=fract(p);return textureLod(uGrain,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.).rg;}
float n2(vec2 p){return grainAt(p).r;}
float f2(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*grainAt(p).g;p=p*2.03+7.1;a*=.5;}return v;}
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
  if(r<k*(.12+.78*smoothstep(-2.,.12,field(p)))){vec2 f=(fract(q)-.5-(vec2(h2(id+3.),h2(id+9.))-.5)*.5)*rot(r*40.);float d=max(abs(f.x)-.24,abs(f.y)-.1-.08*h2(id+4.));float a=smoothstep(.03,0.,d);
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
  // Bake the bounce from the sky, contact darkening below the rail, and
  // long pools of lantern light into the maps. Moving shadows stay separate.
  float rim=field(p);
  float cavity=clamp(.96+s.h*2.5,.72,1.08)*(1.-.32*exp(-abs(rim-.4)*2.2));
  s.c*=mix(vec3(.73,.81,.93),vec3(1.04,1.03,1.),1.-smoothstep(-3.,1.8,rim));
  s.c*=.95+.07*smoothstep(-.65,.84,sin(p.x*.44+p.y*.25)+.36*sin(p.y*.74));
  l+=.11*smoothstep(-5.,.3,rim)*(1.-smoothstep(1.,6.,rim));

  A=vec4(sqrt(clamp(s.c*cavity,0.,1.)),s.r);B=vec4(n.x*.5+.5,n.z*.5+.5,s.m,clamp(l*.5,0.,1.));}`
export class Ground{
  constructor(stage,glsl,lights=[],{seed=1,warm='#ff9a45',drop=.03,uniforms}={}){
    this.stage=stage;this.group=new THREE.Group();this.parts=[]
    this.warm=new THREE.Color(warm)
    // All seven arenas display the baked maps with the same shader. Keep the
    // two display materials alive across a ballot, but release each map's pixels.
    const cache=stage.groundMaterials??=[]
    this.level=cache[0]?.uniforms.uLevel??{value:1};this.level.value=1
    const [play,back]=({low:[544,288],medium:[884,382],high:[1156,476]})[stage.quality]||[884,382]
    const scene=new THREE.Scene(),cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1)
    const near=[...lights].sort((a,b)=>Math.hypot(a[0],a[1])-Math.hypot(b[0],b[1])).slice(0,24),pack=near.map(l=>new THREE.Vector4(...l));while(pack.length<24)pack.push(new THREE.Vector4(0,0,1,0))
    const mat=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:VERT,fragmentShader:FRAG(glsl),depthTest:false,depthWrite:false,
      uniforms:{...uniforms,uGrain:{value:noiseGrid()},uSize:{value:new THREE.Vector2()},uLights:{value:pack},uCount:{value:near.length},uSeed:{value:seed},uTexel:{value:.02},uOff:{value:0}}})
    const quad=new THREE.Mesh(surface('slate',2,2),mat);quad.frustumCulled=false;scene.add(quad)
    // Bake at texel scale. The two flat surfaces have separate UVs and elevations.
    for(const [w,d,W,y,z] of [[34,22,play,0,0],[120,100,back,-drop,-14]]){
      const H=Math.round(W*d/w)
      const rt=new THREE.WebGLRenderTarget(W,H,{count:2,depthBuffer:false,generateMipmaps:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter})
      for(const t of rt.textures){t.anisotropy=1;t.generateMipmaps=false}
      const m=new THREE.Mesh(surface('pitch',w,d),this.material(rt.textures));m.rotation.x=-Math.PI/2;m.position.set(0,y,z);m.receiveShadow=true;m.renderOrder=this.parts.length+2
      this.group.add(m);this.parts.push({rt,m,w,d,z})
    }
    // Link against the actual offscreen target. Compiling the display variant
    // instead would trigger a second, blocking compile on the first bake.
    const r=stage.renderer,work=fn=>{
      const keep=r.getRenderTarget(),tone=r.toneMapping
      try{r.toneMapping=THREE.NoToneMapping;return fn()}
      finally{r.setRenderTarget(keep);r.toneMapping=tone}
    }
    const bake=()=>{
      if(this.disposed||stage.lost)return
      work(()=>{
        for(const {rt,w,d,z} of this.parts){
          mat.uniforms.uSize.value.set(w,d);mat.uniforms.uTexel.value=w/rt.width;mat.uniforms.uOff.value=z
          r.setRenderTarget(rt);r.render(scene,cam)
        }
      })
    }
    const free=()=>{quad.geometry.dispose();mat.dispose()}
    if(r.compileAsync&&r.extensions?.has('KHR_parallel_shader_compile')){
      const job=work(()=>{r.setRenderTarget(this.parts[0].rt);return r.compileAsync(scene,cam)})
      this.pending=stage.groundReady=job.then(bake,bake).then(()=>this.finishBake()).catch(error=>{this.error=error}).finally(free)
    }else{
      try{bake()}finally{free()}
    }
  }
  // The driver may still be drawing the two maps after link completion.
  // Poll without blocking the UI before the main scene first samples them.
  async finishBake(){
    if(this.disposed||this.stage.lost)return
    const gl=this.stage.renderer.getContext?.()
    if(!gl?.fenceSync)return
    const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    if(!fence)return
    try{
      gl.flush()
      const limit=performance.now()+1200
      while(!this.disposed&&!this.stage.lost&&performance.now()<limit){
        await new Promise(resolve=>requestAnimationFrame(resolve))
        if(gl.clientWaitSync(fence,0,0)!==gl.TIMEOUT_EXPIRED)break
      }
    }finally{gl.deleteSync(fence)}
  }
  material([a,b]){
    const cache=this.stage.groundMaterials,index=this.parts.length
    const existing=cache[index]
    if(existing){
      const {tA,tB,uWarm}=existing.uniforms
      tA.value=a;tB.value=b;uWarm.value=this.warm
      return existing.material
    }
    // Both layers are opaque. Draw the near deck before the distant one,
    // after the characters, so the depth buffer rejects covered pixels.
    const m=new THREE.MeshLambertMaterial({color:'#fff'})
    const uniforms={tA:{value:a},tB:{value:b},uWarm:{value:this.warm},uLevel:this.level,uKey:keyLight,uFoot:{value:this.stage.focus||new THREE.Vector3()}}
    cache[index]={material:m,uniforms}
    m.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,uniforms)
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vQ;varying vec3 vW;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=uv;vW=(modelMatrix*vec4(position,1.)).xyz;')
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
        varying vec2 vQ;varying vec3 vW;
        uniform sampler2D tA,tB;uniform vec3 uWarm,uFoot,uKey;uniform float uLevel;
        vec4 gA,gB;vec3 relief;`)
        .replace('#include <map_fragment>','gA=texture2D(tA,vQ);gB=texture2D(tB,vQ);diffuseColor.rgb=gA.rgb*gA.rgb;')
        .replace('#include <normal_fragment_maps>',`vec2 g=gB.rg*2.-1.;
          relief=vec3(g.x,sqrt(max(.01,1.-dot(g,g))),g.y);
          normal=mat3(viewMatrix)*relief;`)
        .replace('#include <emissivemap_fragment>',`{
          vec2 offset=(vW.xz-uFoot.xz)*vec2(.85,1.);
          float pool=exp2(-dot(offset,offset)*.128);
          float dark=1.-smoothstep(.04,.19,diffuseColor.g);
          // A broad brushed reflection follows the lens on the ice and the
          // stage. The stone paving keeps a much wider, fainter highlight.
          vec3 eye=normalize(cameraPosition-vW);
          vec3 glint=normalize(eye+vec3(uKey.x,uKey.y,-uKey.z));
          float contact=clamp(dot(relief,glint),0.,1.);
          float glossy=1.-gA.a,band=contact*contact;
          band*=band;band*=band;
          float spec=mix(band,band*band*band*band,glossy);
          vec3 tinted=mix(vec3(.67,.8,1.),vec3(1.,.71,.32),gB.b);
          vec3 bounce=diffuseColor.rgb*(vec3(.177,.198,.23)+uWarm*gB.a*1.34);
          bounce+=tinted*spec*(.012+.061*glossy*glossy+.18*gB.b);
          bounce+=mix(vec3(.03,.04,.049),vec3(.136,.094,.065),dark)*pool;
          totalEmissiveRadiance+=bounce*uLevel;
        }`)
    }
    m.customProgramCacheKey=()=>'classic-lit-ground'
    return m
  }
  dispose(){
    this.disposed=true
    if(this.stage.groundReady===this.pending)this.stage.groundReady=null
    for(const [i,{rt,m}] of this.parts.entries()){
      const {tA,tB}=this.stage.groundMaterials[i].uniforms
      if(tA.value===rt.textures[0])tA.value=tB.value=null
      rt.dispose();m.geometry.dispose()
    }
    this.group.removeFromParent()
  }
}
