// The physical material handles the ore and props. Each vertex says what it is
// made of, so a miner with cart, or the entire timber set, is one draw call.
// Detail comes from a tiling noise sheet that the GPU bakes once at start-up.
import * as THREE from '../../vendor/three.js'
export const PLAIN=0,ROCK=1,WOOD=2,CLOTH=3,PAINT=4,STEEL=5,GOLD=6,GLOW=7,SKIN=8

const SHEET=`varying vec2 vUv;
float H(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float N(vec2 p,float s,float k){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(H(mod(i,s)+k),H(mod(i+vec2(1,0),s)+k),f.x),mix(H(mod(i+vec2(0,1),s)+k),H(mod(i+vec2(1,1),s)+k),f.x),f.y);}
float F(vec2 p,float s,float k){float a=.5,r=0.;for(int i=0;i<5;i++){r+=a*N(p*s,s,k);s*=2.;k+=17.;a*=.5;}return r*1.03;}
vec3 V(vec2 p,float s,float k){p*=s;vec2 i=floor(p),f=fract(p);float a=9.,b=9.,h=0.;
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),c=mod(i+g,s)+k,o=.1+.8*vec2(H(c),H(c+31.7)),d=g+o-f;float l=dot(d,d);
    if(l<a){b=a;a=l;h=H(c+7.)+dot(d,vec2(H(c+3.),H(c+5.))-.5)*1.3;}else if(l<b)b=l;}
  return vec3(sqrt(a),sqrt(b)-sqrt(a),h);}
void main(){vec2 u=vUv,w=u+.045*vec2(F(u,5.,2.)-.5,F(u,5.,9.)-.5);
  vec3 a=V(w,5.,1.),b=V(w+.02*F(u,9.,4.),13.,40.);float f=F(u,6.,70.);
  float crack=min(smoothstep(0.,.07,a.y),.35+.65*smoothstep(0.,.1,b.y));
  gl_FragColor=vec4((a.z*.42+b.z*.24+f*.5)*mix(.72,1.,crack),crack,F(u,40.,90.),F(u,3.,120.));}`

function sheet(renderer,size){
  const ext=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
  const target=new THREE.WebGLRenderTarget(size,size,{type:ext?THREE.HalfFloatType:THREE.UnsignedByteType,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,
    minFilter:THREE.LinearMipmapLinearFilter,generateMipmaps:true,depthBuffer:false,anisotropy:4})
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({depthTest:false,toneMapped:false,fragmentShader:SHEET,vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}'}))
  const scene=new THREE.Scene(),before=renderer.getRenderTarget();scene.add(quad)
  renderer.setRenderTarget(target);renderer.render(scene,new THREE.Camera());renderer.setRenderTarget(before)
  quad.geometry.dispose();quad.material.dispose()
  return target
}
// Reflections of a lantern-lit cavern: warm lamps, a cold shaft, black rock.
function cavern(renderer){
  const s=new THREE.Scene(),stuff=[],add=(w,h,x,y,z,color,power)=>{
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(color).multiplyScalar(power),side:THREE.DoubleSide}))
    m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m);stuff.push(m)
  }
  const shell=new THREE.Mesh(new THREE.SphereGeometry(20,24,16),new THREE.ShaderMaterial({side:THREE.BackSide,vertexShader:'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec3 v;void main(){float y=v.y*.5+.5;vec3 c=mix(vec3(.05,.035,.03),vec3(.11,.12,.17),smoothstep(.2,.9,y));c+=vec3(.16,.08,.03)*pow(max(0.,-v.y),2.);gl_FragColor=vec4(c,1.);}'}))
  s.add(shell);stuff.push(shell)
  add(7,3,-7,8,7,'#ffd9a0',7);add(2,7,9,3,6,'#ffb060',5);add(3,2.4,3,9,-3,'#bcd6ff',6);add(1.4,1.4,-9,0,5,'#ff9c48',7);add(1,1,6,-6,8,'#ffc070',5);add(9,.8,0,-1,11,'#6d7fa8',2.4)
  const p=new THREE.PMREMGenerator(renderer),map=p.fromScene(s,.02);p.dispose()
  for(const o of stuff){o.geometry.dispose();o.material.dispose()}
  return map
}
// Rock colour by depth. Quiet and dark on purpose, so the ore stays the star.
function strata(){
  const bands=['#4a3b31','#5b4636','#3a3432','#6a4d37','#443a38','#2f3036','#52453d','#77573c','#3b383b','#33363f','#4b4541','#2b2e38','#5a4a42','#393c47','#2c313d','#453f42']
  const n=256,data=new Uint8Array(n*4),c=new THREE.Color(),d=new THREE.Color()
  for(let i=0;i<n;i++){
    const f=i/n*bands.length,k=Math.floor(f),e=Math.min(1,(f-k)*3.2);c.set(bands[k]);d.set(bands[(k+bands.length-1)%bands.length]);c.lerp(d,1-e)
    data.set([c.r*255*1.6,c.g*255*1.6,c.b*255*1.6,255].map(v=>Math.min(255,v)),i*4)
  }
  const t=new THREE.DataTexture(data,n,1);t.wrapS=THREE.RepeatWrapping;t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true
  return t
}
const HEAD=`
uniform sampler2D tSheet,tStrata;uniform float uTime;uniform vec3 uRim;uniform vec2 uWorkLight;
varying vec3 vLoc,vWorld;varying vec4 vSurf;
float gRough,gMetal;vec3 gGlow;vec2 gD;
vec3 dent(vec3 p,vec3 n,vec2 d){vec3 a=dFdx(p),b=dFdy(p),r=cross(b,n),q=cross(n,a);float t=dot(a,r)*(gl_FrontFacing?1.:-1.);return normalize(abs(t)*n-sign(t)*(d.x*r+d.y*q));}
`
const BODY=`
int kind=int(vSurf.w*255.+.5);
vec3 lx=dFdx(vLoc),ly=dFdy(vLoc),fn=abs(cross(lx,ly));vec2 uv,ux,uy;
if(fn.z>=max(fn.x,fn.y)){uv=vLoc.xy;ux=lx.xy;uy=ly.xy;}else if(fn.x>=fn.y){uv=vLoc.zy;ux=lx.zy;uy=ly.zy;}else{uv=vLoc.xz;ux=lx.xz;uy=ly.xz;}
vec2 st=kind==1?vec2(.42):kind==2?vec2(1.7,.13):kind==3?vec2(1.3):kind==5?vec2(.35,1.3):kind==4?vec2(.8):vec2(.9);
uv*=st;ux*=st;uy*=st;
vec4 T=textureGrad(tSheet,uv,ux,uy),W=vec4(0.);float amp=0.;
gRough=vSurf.x;gMetal=vSurf.y;gGlow=vec3(0.);vec3 base=diffuseColor.rgb;
if(kind==1){
  W=vec4(.7,.12,.16,0.);amp=.092;
  #ifdef STRATA
  vec4 B=texture2D(tSheet,vWorld.xy*vec2(.028,.05));
  float band=vWorld.y*.047+vWorld.x*.004+(B.a-.5)*.2+(B.r-.5)*.045;
  base*=texture2D(tStrata,vec2(band,.5)).rgb*.71;
  base=mix(base,vec3(dot(base,vec3(.3,.55,.15)))*vec3(.75,.89,1.2),.48);
  float wet=smoothstep(.43,.72,B.a*.72+T.r*.28)*vSurf.y;
  gMetal=0.;gRough=mix(gRough,.17,wet);base*=mix(1.,.76,wet);
  float vein=1.-smoothstep(0.,.045,abs(B.r-.53+(T.b-.5)*.05));base=mix(base,vec3(.36,.25,.12),vein*.3*smoothstep(.5,.62,B.a));
  #endif

  #ifdef STRATA
  base*=mix(.78,1.12,smoothstep(.22,.8,T.r))*mix(.8,1.,T.g);
  #else
  base*=mix(.5,1.35,smoothstep(.22,.8,T.r))*mix(.5,1.,T.g);
  #endif
  gRough=clamp(gRough+(T.b-.5)*.3,.08,1.);
}else if(kind==2){
  W=vec4(.3,.2,.55,0.);amp=.045;base*=mix(.45,1.3,smoothstep(.25,.75,T.b*.6+T.r*.4))*mix(.55,1.,T.g);gRough=.78+(T.b-.5)*.3;
}else if(kind==3){
  vec2 k=uv*110.;float knit=sin(k.x)*sin(k.y+sin(k.x*.5));float fade=smoothstep(1.4,.3,length(ux)*110.);
  W=vec4(.1,0.,.5,0.);amp=.02;base*=1.+knit*.1*fade+(T.b-.5)*.35;gRough=.95;
}else if(kind==4){
  W=vec4(.2,.1,.2,0.);amp=.02;float chip=smoothstep(.67,.72,T.b*.5+T.a*.55),dirt=smoothstep(.42,.7,T.a);
  base=mix(base*mix(1.,.66,dirt),vec3(.16,.12,.1),chip);gMetal=mix(gMetal,.75,chip);gRough=mix(gRough+dirt*.25,.55,chip);
}else if(kind==5){
  W=vec4(.15,.1,.6,0.);amp=.02;float rust=smoothstep(.5,.68,T.a+(T.b-.5)*.3);
  base=mix(base*(.72+.5*T.b),vec3(.2,.082,.034)*(.6+T.r),rust*.85);gMetal=mix(gMetal,.15,rust);gRough=clamp(gRough+(T.b-.5)*.35+rust*.4,.12,1.);
}else if(kind==6){
  W=vec4(.5,0.,.12,0.);amp=.022;base*=mix(.7,1.08,smoothstep(.25,.7,T.r));gRough=clamp(gRough+.06+(T.b-.4)*.22,.23,1.);
}else if(kind==7){
  gGlow=base*vSurf.z*8.;base*=.2;
}else if(kind==8){W=vec4(0.,0.,.3,0.);amp=.006;gGlow=base*vec3(.10,.045,.03);}
#ifdef DENT
float gH=dot(T,W);gD=vec2(dFdx(gH),dFdy(gH))*amp;
#endif
diffuseColor.rgb=base;`

// A cool bounce from the water keeps the deep seam readable. One broad
// moving light pool belongs to the local cart. It has no targeting edge.
const WALL=`
  float deep=smoothstep(-2.6,6.2,-vWorld.y);
  vec2 lamp=vWorld.xy-uWorkLight.xy;
  float pool=exp2(-dot(lamp,lamp)*.25);
  float shine=max(0.,dot(normal,normalize(vec3(-.32,.52,1.))));
  shine*=shine;shine*=shine;shine*=shine;
  vec3 bounce=vec3(.009,.016,.031)*(.32+deep)*(.52+.48*normal.z);
  outgoingLight+=bounce+vec3(.042,.025,.009)*pool+vec3(.014,.026,.039)*shine*(1.-gRough);
`
const MINERALS=`
  float deep=smoothstep(-2.5,4.6,-vWorld.y);
  float edge=1.-max(0.,dot(normal,normalize(vViewPosition)));
  float rim=edge*edge*(.54+.46*normal.y);
  if(kind==1){
    // The socket and the raw stone share the same grit, but the exposed
    // stone catches the sky. Gaps in the seam never glint like a catch.
    if(vSurf.z>.9)outgoingLight=outgoingLight*.58+vec3(.006,.007,.011);
    else outgoingLight+=vec3(.015,.023,.035)*(.5+deep+2.5*rim);
  }else{
    vec3 hue=kind==6?vec3(1.,.54,.074):vec3(.55,.8,1.);
    outgoingLight+=hue*(.012+.043*deep+.105*rim)+vColor.rgb*(.063+.095*deep);
  }
`

export class Surfaces{
  constructor(renderer,low=false){
    this.low=low;this.sheet=sheet(renderer,low?256:512);this.env=cavern(renderer);this.strata=strata();this.time={value:0};this.workLight={value:new THREE.Vector2()};this.all=[]
  }
  hook(m,key,{rim='#000',strata=false,jaw=false,vertex='',extra='',tail=''}={}){
    const uniforms={tSheet:{value:this.sheet.texture},tStrata:{value:this.strata},uTime:this.time,uWorkLight:this.workLight,uRim:{value:new THREE.Color(rim)}}
    m.userData.uniforms=uniforms;m.defines={...m.defines,...(strata?{STRATA:''}:{}),...(jaw?{JAW:''}:{}),...(this.low?{}:{DENT:''})}
    m.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,uniforms)
      sh.vertexShader=sh.vertexShader.replace('#include <common>',`#include <common>
        attribute vec3 loc;attribute vec4 surf;varying vec3 vLoc,vWorld;varying vec4 vSurf;
        #ifdef JAW
        attribute float jaw;attribute vec4 tint;varying vec4 vTint;
        mat2 swing(){float a=tint.w*jaw;return mat2(cos(a),sin(a),-sin(a),cos(a));}
        #endif`)
        .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        #ifdef JAW
        if(jaw!=0.)objectNormal.xy=swing()*objectNormal.xy;
        #endif`)
        .replace('#include <begin_vertex>',`#include <begin_vertex>
        vLoc=loc;vSurf=surf;
        #ifdef JAW
        vTint=tint;if(jaw!=0.){vec2 pivot=vec2(sign(jaw)*.1,.24);transformed.xy=pivot+swing()*(transformed.xy-pivot);}
        #endif
        ${vertex}`)
        .replace('#include <project_vertex>',`#include <project_vertex>
        { vec4 w=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        w=instanceMatrix*w;
        #endif
        vWorld=(modelMatrix*w).xyz; }`)
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n#ifdef JAW\nvarying vec4 vTint;\n#endif\n'+HEAD)
        .replace('#include <color_fragment>','#include <color_fragment>\n#ifdef JAW\nif(int(vSurf.w*255.+.5)==4)diffuseColor.rgb*=vTint.rgb;\n#endif\n'+BODY)
        .replace('#include <roughnessmap_fragment>','float roughnessFactor=gRough;')
        .replace('#include <metalnessmap_fragment>','float metalnessFactor=gMetal;')
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        #ifdef DENT
        normal=dent(-vViewPosition,normal,gD);
        #endif`)
        .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=gGlow;\n'+extra)
        .replace('#include <opaque_fragment>',`{float e=1.-saturate(dot(normal,normalize(vViewPosition)));outgoingLight+=uRim*e*e*e*(.35+.65*saturate(normal.y+.35));
        // Mirror-like facets facing a lamp would bloom into a white blot and hide the ore.
        outgoingLight*=min(1.,2.3/max(1e-3,max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b))));}
        ${tail}
        #include <opaque_fragment>`)
    }
    m.customProgramCacheKey=()=>'mine-'+key+(this.low?'-low':'')
    this.all.push(m);return m
  }
  // Drops surface detail when the stage steps down to low quality mid-match.
  cheapen(){this.low=true;for(const m of this.all){delete m.defines.DENT;m.needsUpdate=true}}
  solid(options={}){
    if(options.strata){
      // The large matte backdrop has no metallic lobes. The ore still uses
      // the captured environment and the same physical shader at every tier.
      return this.hook(new THREE.MeshLambertMaterial({vertexColors:true}),'wall',{...options,tail:WALL})
    }
    const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:1,side:options.double?THREE.DoubleSide:THREE.FrontSide})
    if(options.mineral)return this.hook(m,'mineral',{tail:MINERALS})
    return this.hook(m,'solid'+['strata','jaw'].filter(k=>options[k]).join(''),options)
  }
  // Cut stones. The inside is a stack of planes seen through the bent view ray,
  // which gives moving, coloured facets without a transmission pass.
  gem(){
    const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:1,flatShading:true,envMapIntensity:1.6})
    return this.hook(m,'gem',{rim:'#bd466e',extra:`
      vec3 eye=normalize(vViewPosition),bent=refract(-eye,normal,.6);float face=saturate(dot(eye,normal));
      vec3 q=vLoc*6.5+bent*1.5,fire;
      for(int i=0;i<3;i++){vec3 s=q+float(i)*bent*.11;
        vec3 c=floor(vec3(dot(s,vec3(.82,.31,.48)),dot(s,vec3(-.52,.77,.37)),dot(s,vec3(.11,-.55,.83)))*1.25);
        float h=fract(sin(dot(c,vec3(12.98,78.23,37.72)))*4375.85);fire[i]=h*h;}
      vec3 deep=vColor.rgb*vColor.rgb*.5;
      totalEmissiveRadiance+=deep*.51+vColor.rgb*fire*(.21+1.03*face*face)+vColor.rgb*pow(1.-face,2.)*.49;
      totalEmissiveRadiance+=vec3(.041,.003,.013)*smoothstep(-1.,5.,-vWorld.y);
      diffuseColor.rgb*=.35;`})
  }
  dispose(){this.sheet.dispose();this.env.dispose();this.strata.dispose();for(const m of this.all)m.dispose()}
}
