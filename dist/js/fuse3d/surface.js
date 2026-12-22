// Surface scans painted by the GPU at start-up, and the one weathered material
// that dresses steel, concrete, cloth, rubber and skin. No image files.
import * as THREE from '../../vendor/three.js'
import {mapFor} from '../fuse-map.js'

export const U=.05                       // world units to metres
export const SUN=new THREE.Vector3(.8,.47,-.37).normalize()
const LAMP_AREA=[-14,-14,88,64]          // x, z, width, depth covered by the lamp map

export const HASH=`
float hs(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hs2(vec2 p){return vec2(hs(p),hs(p+71.7));}`
const TILE=HASH+`
float vn(vec2 p,float w,float s){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  #define H(o) hs(mod(i+o,w)+s*17.3)
  return mix(mix(H(vec2(0)),H(vec2(1,0)),f.x),mix(H(vec2(0,1)),H(vec2(1)),f.x),f.y);}
float fb(vec2 uv,float w,float s){float r=0.,a=.5;for(int i=0;i<6;i++){r+=a*vn(uv*w,w,s+float(i));w*=2.;a*=.5;}return r;}
vec3 cell(vec2 uv,float w,float s){vec2 p=uv*w,i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y),c=mod(i+o,w)+s*9.1;float d=length(o+hs2(c)-f);
    if(d<a){b=a;a=d;id=hs(c+3.3);}else b=min(b,d);}
  return vec3(a,b,id);}`
const VERT='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
// R tone, G height, B pits and cracks, A aggregate.
const GRIT=`varying vec2 v;${TILE}
void main(){
  float tone=.55*fb(v,5.,1.)+.45*fb(v,41.,2.);
  vec2 w=v+.035*vec2(fb(v,9.,3.),fb(v,9.,4.))-.0175;
  vec3 c=cell(w,3.,5.);float crack=(1.-smoothstep(.0,.028,c.y-c.x))*smoothstep(.46,.6,fb(v,4.,6.));
  vec3 p=cell(v,46.,7.);float pit=(1.-smoothstep(.1,.26,p.x))*step(.72,p.z);
  vec3 g=cell(v,120.,8.);float agg=g.z*(1.-smoothstep(.3,.62,g.x));
  float h=.62*tone+.16*agg-.5*pit-.45*crack+.2;
  gl_FragColor=vec4(tone,h,max(pit,crack),agg);
}`
// RGB oxide colour, A chip field that wear is thresholded against.
const RUST=`varying vec2 v;${TILE}
void main(){
  float a=fb(v,6.,11.),b=fb(v,31.,12.),c=fb(v,90.,13.);
  vec3 k=mix(vec3(.028,.012,.008),vec3(.17,.05,.017),smoothstep(.3,.56,a*.6+b*.4));
  k=mix(k,vec3(.42,.155,.045),smoothstep(.47,.68,b*.6+c*.4));k=mix(k,vec3(.55,.3,.13),.55*smoothstep(.6,.8,c));
  float field=.5*fb(v,4.,14.)+.32*fb(v,19.,15.)+.18*fb(v,83.,16.);
  gl_FragColor=vec4(sqrt(k),clamp((field-.26)*2.05,0.,1.));
}`
const CLOUD=`varying vec2 v;${TILE}
void main(){
  float r=fb(v,3.,21.),g=fb(v,8.,22.),a=fb(v,29.,23.);
  vec2 s=vec2(v.x*2.,v.y*96.);float l=vn(vec2(s.x*3.,s.y),96.,24.)*vn(vec2(s.y*.5+3.,s.x*4.),96.,25.);
  gl_FragColor=vec4(r,g,smoothstep(.5,.86,l),a);
}`
const BUMP=`varying vec2 v;uniform sampler2D a,b;uniform float px;
float A(vec2 o){return texture2D(a,v+o*px).g;}float B(vec2 o){float f=texture2D(b,v+o*px).a;return smoothstep(.5,.56,f)*.35+f*.5;}
void main(){
  vec2 n=vec2(A(vec2(1,0))-A(vec2(-1,0)),A(vec2(0,1))-A(vec2(0,-1))),m=vec2(B(vec2(1,0))-B(vec2(-1,0)),B(vec2(0,1))-B(vec2(0,-1)));
  gl_FragColor=vec4(n,m)*1.6+.5;
}`

// Every material in the scene shares these uniforms by reference.
export function createShared(){
  return {uTime:{value:0},uGrit:{value:null},uRust:{value:null},uNoise:{value:null},uBump:{value:null},uLamp:{value:null},
    uArea:{value:new THREE.Vector4(...LAMP_AREA)},uSun:{value:SUN.clone()},uWet:{value:1},uLampPower:{value:1},
    uAlarm:{value:new THREE.Vector4(0,0,0,0)},uBlast:{value:new THREE.Vector4(0,1,0,0)}}
}
export const SKY=`
vec3 haze(vec3 d){float s=max(0.,dot(normalize(d.xz+vec2(1e-4)),normalize(uSun.xz)));
  return mix(vec3(.066,.112,.155),vec3(.74,.33,.13),pow(s,5.)*.66+.05*s);}
vec3 dusk(vec3 d,float detail){
  float y=max(d.y,0.),s=dot(normalize(d.xz+vec2(1e-4)),normalize(uSun.xz))*.5+.5,near=max(0.,dot(d,uSun));
  vec3 c=mix(vec3(.075,.13,.185),vec3(.014,.03,.058),pow(y,.5));
  c+=vec3(1.25,.5,.15)*exp(-y*5.6)*pow(s,7.)*1.05+vec3(.55,.12,.16)*exp(-y*9.)*pow(s,2.)*.28;
  c+=vec3(2.4,1.25,.5)*pow(near,34.)*.55+vec3(5.,3.,1.5)*pow(near,420.);
  if(detail>.5){
    vec2 p=d.xz/(y+.16);
    float a=texture2D(uNoise,p*.062+vec2(uTime*.0016,0.)).r,b=texture2D(uNoise,p*.17+vec2(uTime*.0034,.3)).g,k=texture2D(uNoise,p*.52+.6).a;
    float n=a*.62+b*.3+k*.12;
    vec2 to=normalize(uSun.xz)*.05;
    float m=texture2D(uNoise,(p+to*3.)*.062+vec2(uTime*.0016,0.)).r*.62+texture2D(uNoise,(p+to)*.17+vec2(uTime*.0034,.3)).g*.3+k*.12;
    float body=smoothstep(.42,.66,n),lit=clamp((n-m)*9.+.24,0.,1.);
    vec3 cloud=mix(vec3(.028,.043,.062),vec3(.075,.108,.142),smoothstep(.75,.45,n));
    cloud+=(vec3(1.35,.5,.15)*pow(s,5.)+vec3(.06,.09,.13))*lit*(1.-.55*y)*smoothstep(.72,.46,n+.05);
    c=mix(c,cloud,body*smoothstep(0.,.13,y+.035));
  }
  return c;}`
const VARY='varying vec3 vP;varying vec3 vO;varying vec4 vT;varying vec4 vS;varying vec3 vW;varying vec3 vN;\n'
// The kinds are listed in build.js. Numbers here must match it.
const DRESS=`
  vec3 an=abs(vO);bool flatTop=an.y>max(an.x,an.z)*1.02;
  vec2 uvS=(flatTop?vP.xz:an.x>an.z?vP.zy:vP.xy)*uFreq;
  int K=int(vS.w*15.94+.5);
  vec3 wn=normalize(vN);
  vec4 grit=texture2D(uGrit,uvS*.37),rust=texture2D(uRust,uvS*.5),mist=texture2D(uNoise,uvS*.083);
  vec4 bp=texture2D(uBump,uvS*(K==2?.37:.5))*2.-1.;
  vec3 base=vT.rgb*vT.rgb;float rgh=vS.x,met=vS.y,wear=vS.z,bump=0.;vec2 slope=bp.zw;vec3 lit=vec3(0.);
  float drip=texture2D(uNoise,vec2(uvS.x*.42,uvS.y*.021+.3)).a;
  float up=smoothstep(.45,.9,wn.y);
  if(K==0||K==1){
    float field=rust.a+.22*(drip-.5)*(flatTop?0.:1.);
    float cut=1.17-wear*.7-.16*(mist.g-.5),chip=smoothstep(cut,cut+.035,field),halo=smoothstep(cut-.16,cut,field);
    base*=.72+.5*mist.r+.16*(grit.r-.5);
    if(K==0){
      base=mix(base,base*.55+vec3(.02,.012,.008),halo*.5);
      float streak=(flatTop?0.:1.)*smoothstep(.55,.74,drip)*wear*smoothstep(.3,.62,mist.g);
      base=mix(base,rust.rgb*rust.rgb*.8,streak*.62);rgh=mix(rgh,.72,streak);
      float bare=smoothstep(cut-.03,cut,field)*(1.-smoothstep(cut+.02,cut+.07,field));
      base=mix(base,vec3(.36),bare*.5);met=max(met,bare*.55);
    }else base*=.86+.3*texture2D(uNoise,uvS*vec2(.9,.05)).a;
    vec3 ox=rust.rgb*rust.rgb;base=mix(base,mix(ox,base*.7+vec3(.2,.195,.185),uClean),chip);rgh=mix(rgh,mix(.9,.34,uClean),chip);met=mix(met,mix(.12,.9,uClean),chip);
    float scratch=texture2D(uNoise,uvS.yx*.23).b*wear;base=mix(base,base*1.5+.04,scratch*.35*(1.-chip));
    bump=mix(.1+chip*.8,.05,uClean);
  }else if(K==2){
    float stain=smoothstep(.5,.78,drip)*(flatTop?0.:1.);
    base*=.52+.8*grit.r+.14*(grit.a-.4);base*=1.-.62*grit.b;base*=1.-.42*stain;
    base=mix(base,base*vec3(.75,.86,.72),smoothstep(.55,.7,mist.g)*.5);
    rgh=.94-.12*grit.a;slope=bp.xy;bump=1.15;
  }else if(K==3||K==10){
    vec2 w=uvS*430.;float fade=clamp(1.-length(fwidth(w))*.35,0.,1.);
    float weave=sin(w.x)*sin(w.y);base*=.8+.3*grit.r+.16*weave*fade;
    // Creases, lit as if from above.
    vec2 fq=uvS*1.15;float fold=texture2D(uNoise,fq).r-texture2D(uNoise,fq+vec2(.014,.024)).r;base*=clamp(1.+fold*4.2,.55,1.5);
    if(wear>.27&&wear<.36){float c=(wear<.32?vP.x:vP.y)/.052,e=fwidth(c)*1.2+.03,s=abs(fract(c)-.5);base=mix(base,vec3(.62,.58,.48),smoothstep(.31-e,.31+e,s));}
    else if(wear>.36&&wear<.41){vec2 c=vec2(uvS.x+uvS.y,uvS.x-uvS.y)*5.2;vec2 s=.5-abs(fract(c)-.5);base*=.6+.62*smoothstep(0.,.3,min(s.x,s.y));}
    else if(wear>.41&&wear<.46){vec2 c=uvS*5.4,i=floor(c);float h=hs(i);vec2 f=fract(c)-.5-(hs2(i+3.)-.5)*.3;float r=length(f),p=.27+.075*cos(atan(f.y,f.x)*5.+h*6.3);
      vec3 petal=h>.66?vec3(.72,.62,.42):vec3(.62,.13,.27);if(h>.2){base=mix(base,petal*(.7+r*1.4),1.-smoothstep(p-.05,p,r));base=mix(base,vec3(.8,.5,.08),1.-smoothstep(.06,.09,r));}else base=mix(base,vec3(.1,.32,.2),1.-smoothstep(.1,.14,abs(f.x)+abs(f.y)*.45));}
    if(wear>.5){float c=texture2D(uNoise,uvS*1.05).r+.35*texture2D(uNoise,uvS*2.9+.4).g;base*=c<.6?.58:c<.74?1.:1.42;}
    slope=bp.xy;bump=.22;
  }else if(K==4||K==5){
    if(K==5){float g=texture2D(uNoise,uvS*vec2(.09,1.9)).a+.5*texture2D(uNoise,uvS*vec2(.3,6.)).r;base*=.36+.86*g;base*=1.-.5*grit.b;slope=vec2(0.,bp.y);bump=.8;}
    else{base*=.78+.44*grit.a;bump=.16;}
  }else if(K==6){lit=base*(rgh*12.);base*=.1;rgh=.4;}
  else if(K==7){rgh=.05+.12*grit.r;}
  else if(K==8){base*=.9+.2*grit.r;slope=bp.xy;bump=.1;}
  else if(K==9){lit=uTeam*(1.15+.5*sin(uTime*2.2+vP.y*3.));base=uTeam*.2;}
  else if(K==11){
    vec2 c=vP.y*vec2(0.)+vec2(flatTop?0.:an.x>an.z?vP.z:vP.x,vP.y)/vec2(3.1,3.4),id=floor(c),f=fract(c);
    float on=step(1.-wear*.7,hs(id+floor(vT.a*97.))),pane=step(.16,f.x)*step(f.x,.84)*step(.22,f.y)*step(f.y,.78);
    vec3 tone=mix(vec3(1.,.62,.26),vec3(.6,.82,1.),step(.76,hs(id+7.7)));
    float dist=length(vViewPosition),soft=smoothstep(480.,1100.,dist);
    lit=flatTop?vec3(0.):mix(tone*on*pane*(.3+1.2*hs(id+2.2)),vec3(.8,.6,.4)*wear*.22,soft)*1.7;rgh=.35;
  }else if(K==12){base*=.8+.4*mist.g;bump=.2;}
  if(K==10)base*=uTeam*.6+.02;
  float soak=uWet*(K==8?.25:1.);
  float film=soak*up*smoothstep(.34,.6,mist.r+.25*grit.g);
  base*=1.-soak*(met>.5?.12:.3)*(.45+.55*up);
  if(K!=3&&K!=10)rgh=mix(rgh*(1.-.24*soak),.07,film*.85);else rgh=mix(rgh,.62,soak*.5);
  if(!flatTop&&K<3){
    float run=texture2D(uNoise,vec2(uvS.x*1.7,uvS.y*.13+uTime*.045)).b*soak;
    rgh=mix(rgh,.12,smoothstep(.2,.8,run)*.7);
  }
  #ifdef USE_MAP
    base*=sampledDiffuseColor.rgb;lit*=sampledDiffuseColor.rgb;met=0.;
    diffuseColor.a=sampledDiffuseColor.a*(K==6?1.:1.-.9*smoothstep(1.16-wear*.66,1.2-wear*.66,rust.a+.2*(grit.a-.4)));
  #endif
  diffuseColor.rgb=base;totalEmissiveRadiance+=lit;`
const LAMP=`
vec3 lampAt(vec3 w,vec3 n,out float open){
  vec2 u=(w.xz+n.xz*.95-uArea.xy)/uArea.zw;vec4 t=texture2D(uLamp,u);
  float in01=step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.);
  float h=max(w.y,0.);open=mix(1.,mix(t.a,1.,smoothstep(.2,4.2,h)),in01);
  float tall=1.+.35*smoothstep(0.,3.,h)-.7*smoothstep(5.,13.,h);
  return t.rgb*4.*in01*max(tall,.12)*(.78+.22*n.y)*uLampPower;}`
// Extra light, haze and wetness shared by the ground and every built surface.
export const LIGHTS=`#include <lights_fragment_begin>
  {float open;vec3 wnP=transformNormalByInverseViewMatrix(normal,viewMatrix);vec3 lamp=lampAt(vW,wnP,open);
   irradiance=(irradiance*open+lamp*2.4);
   vec3 toB=uBlast.xyz-vW;float bd=dot(toB,toB);irradiance+=vec3(1.,.55,.22)*uBlast.w*22./(2.6+bd*1.05)*max(.25,dot(wnP,normalize(toB)));
   vec3 toA=uAlarm.xyz-vW;irradiance+=vec3(1.,.1,.04)*uAlarm.w*30./(3.+dot(toA,toA)*.7);
   openS=open;}`
export const AFTER=`
  {vec3 vd=vW-cameraPosition;float dist=length(vd);vd/=dist;
   float f=1.-exp(-dist*.0052-dist*dist*.0000028);f*=1.-.55*smoothstep(8.,60.,vW.y)*(1.-smoothstep(150.,420.,dist));
   gl_FragColor.rgb=mix(gl_FragColor.rgb,haze(vd),clamp(f*uFog,0.,.93));}`
export function dress(m,shared,{freq=1,fog=1,team='#3fd0c6',rim=0,droplets=false,clean=0}={}){
  const own={uFreq:{value:freq},uFog:{value:fog},uTeam:{value:new THREE.Color(team)},uRim:{value:rim},uFade:{value:0},uClean:{value:clean}}
  m.userData.u=own
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,shared,own)
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 tint,surf;'+VARY)
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;vO=normal;vT=tint;vS=surf;')
      .replace('#include <fog_vertex>',`#include <fog_vertex>
        vec4 wq=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        wq=instanceMatrix*wq;
        #endif
        vW=(modelMatrix*wq).xyz;vN=transformNormalByInverseViewMatrix(transformedNormal,viewMatrix);`)
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
      ${VARY}uniform sampler2D uGrit,uRust,uNoise,uBump,uLamp;uniform vec3 uSun,uTeam;uniform vec4 uArea,uAlarm,uBlast;uniform float uTime,uWet,uFreq,uFog,uRim,uFade,uClean,uLampPower;float openS=1.;
      ${HASH}${SKY}${LAMP}`)
      .replace('#include <color_fragment>',`${DRESS}
        if(uFade>0.){float k=texture2D(uNoise,uvS*1.4+vP.y*.2).a;if(k<uFade)discard;totalEmissiveRadiance+=vec3(3.,1.1,.25)*smoothstep(.07,0.,k-uFade);}`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(rgh,.04,1.);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=met;')
      .replace('#include <normal_fragment_maps>',`
        {vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(uvS),s1=dFdy(uvS);
         vec3 a=cross(q1,normal),b=cross(normal,q0),T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y;float det=max(dot(T,T),dot(B,B));
         float k=det==0.?0.:inversesqrt(det);vec2 sl=slope;
         ${droplets?`vec2 dq=uvS*62.;vec2 di=floor(dq),df=fract(dq)-.5;float dh=hs(di);vec2 dc=(hs2(di+4.)-.5)*.5;float dr=.06+.15*fract(dh*7.);float dd=length(df-dc);
           if(dh>.72&&dd<dr&&K<3&&fwidth(dq.x)+fwidth(dq.y)<.9){sl+=(df-dc)/dr*1.7;roughnessFactor=.05;}`:''}
         normal=normalize(normal-(T*sl.x+B*sl.y)*k*bump);}`)
      .replace('#include <lights_fragment_begin>',LIGHTS)
      .replace('#include <opaque_fragment>',`
        outgoingLight-=reflectedLight.indirectSpecular*(1.-openS)*.75;
        {float fr=pow(1.-saturate(dot(normalize(vNormal),normalize(vViewPosition))),3.2);outgoingLight+=uTeam*fr*uRim*mix(.35,1.5,smoothstep(3.,24.,length(vViewPosition)));}
        #include <opaque_fragment>
        ${AFTER}`)
  }
  m.customProgramCacheKey=()=>'harbour'+(droplets?1:0)
  return m
}
export const built=(shared,options)=>dress(new THREE.MeshStandardMaterial({color:'#fff',roughness:1,metalness:1}),shared,options)

// Renders one full-screen shader into a texture.
export class Press{
  constructor(renderer){
    this.r=renderer;this.scene=new THREE.Scene();this.cam=new THREE.Camera()
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3))
    g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array([0,0,2,0,0,2]),2))
    this.mesh=new THREE.Mesh(g);this.mesh.frustumCulled=false;this.scene.add(this.mesh)
  }
  run(material,target){
    const old=this.r.getRenderTarget(),auto=this.r.shadowMap.autoUpdate
    this.r.shadowMap.autoUpdate=false;this.mesh.material=material;this.r.setRenderTarget(target);this.r.render(this.scene,this.cam)
    this.r.setRenderTarget(old);this.r.shadowMap.autoUpdate=auto
  }
  dispose(){this.mesh.geometry.dispose()}
}
function sheet(size,h=size,options={}){
  return new THREE.WebGLRenderTarget(size,h,{depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,
    wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,anisotropy:4,...options})
}
// Lamps: {x,y,z,color,power,range}. Occlusion is traced against the real collision boxes.
export function bake(renderer,shared,lamps,size=1024){
  const WALLS=mapFor(shared.mapId?.value).walls
  const press=new Press(renderer),pass=(src,target,uniforms={})=>{
    const m=new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:src,uniforms,depthTest:false,depthWrite:false});press.run(m,target);m.dispose()}
  const list=[sheet(size),sheet(size),sheet(size>>1),sheet(size)],[grit,rust,noise,bump]=list
  pass(GRIT,grit);pass(RUST,rust);pass(CLOUD,noise)
  pass(BUMP,bump,{a:{value:grit.texture},b:{value:rust.texture},px:{value:1/size}})
  const n=lamps.length,lamp=sheet(size>>2,size>>2,{generateMipmaps:false,minFilter:THREE.LinearFilter,wrapS:THREE.ClampToEdgeWrapping,wrapT:THREE.ClampToEdgeWrapping,type:THREE.HalfFloatType})
  pass(`varying vec2 v;uniform vec4 area,boxes[${WALLS.length}];uniform float tall[${WALLS.length}];uniform vec4 at[${n}],hue[${n}];${HASH}
    float open(vec3 a,vec3 b){vec3 d=b-a;float k=1.;
      for(int i=0;i<${WALLS.length};i++){vec3 lo=vec3(boxes[i].x,0.,boxes[i].y),hi=vec3(boxes[i].z,tall[i],boxes[i].w);
        vec3 t0=(lo-a)/d,t1=(hi-a)/d,mn=min(t0,t1),mx=max(t0,t1);float s=max(max(mn.x,mn.y),mn.z),e=min(min(mx.x,mx.y),mx.z);
        if(e>max(s,.02)&&s<1.)k=0.;}
      return k;}
    void main(){vec2 p=area.xy+v*area.zw;vec3 w=vec3(p.x,.55,p.y),c=vec3(0.);
      for(int i=0;i<${n};i++){float s=0.;
        for(int j=0;j<6;j++){vec2 o=(hs2(p*37.+float(j)*3.7+float(i))-.5)*.9;s+=open(w,at[i].xyz+vec3(o.x,0.,o.y));}
        vec3 d=at[i].xyz-w;float r=dot(d,d),k=at[i].w;c+=hue[i].rgb*hue[i].w*(s/6.)*max(.12,normalize(d).y)/(1.+r*.055)*smoothstep(k*k,k*k*.12,r);}
      float ao=1.;for(int i=0;i<${WALLS.length};i++){vec2 b=max(boxes[i].xy-p,p-boxes[i].zw);float d=length(max(b,0.));ao*=1.-.5*exp(-d*.85)*min(1.,tall[i]*.3);}
      vec2 e=min(p,vec2(60.,36.)-p);ao*=1.-.36*exp(-max(0.,min(e.x,e.y))*.8);
      gl_FragColor=vec4(c*.25,ao);}`,lamp,{
    area:{value:shared.uArea.value},boxes:{value:WALLS.map(b=>new THREE.Vector4(b.x*U,b.y*U,(b.x+b.w)*U,(b.y+b.h)*U))},tall:{value:WALLS.map(b=>b.height*U)},
    at:{value:lamps.map(l=>new THREE.Vector4(l.x,l.y,l.z,l.range||18))},hue:{value:lamps.map(l=>{const c=new THREE.Color(l.color);return new THREE.Vector4(c.r,c.g,c.b,l.power)})}})
  shared.uGrit.value=grit.texture;shared.uRust.value=rust.texture;shared.uNoise.value=noise.texture;shared.uBump.value=bump.texture;shared.uLamp.value=lamp.texture
  return {press,dispose(){for(const t of [...list,lamp])t.dispose();press.dispose()}}
}
