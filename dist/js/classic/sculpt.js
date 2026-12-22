// Scenery builder. Every piece writes colour, metalness, roughness, glow, snow
// and a surface pattern into vertex attributes, so a whole arena is one mesh
// with one material: one draw call, plus one for its shadow.
import * as THREE from '../../vendor/three.js'
import {NOISE} from '../kit/materials.js'

export const clock={value:0}
// Ending for premultiplied glow shaders. The kit's film curve lifts pure black, which
// would draw a faint square around every glow, so that lift is taken off again.
export const TONE=`
#ifdef TONE_MAPPING
gl_FragColor.rgb=max(vec3(0.),toneMapping(gl_FragColor.rgb*.66)-toneMapping(vec3(0.)));
#endif
#include <colorspace_fragment>
`
// colour, metalness, roughness, pattern, wear
// patterns: 0 plain, 1 grain along y, 2 grain along x, 3 brick, 4 cloth, 5 fur, 6 scales, 7 lattice
const LOOK={
  red:['#b3211c',0,.36,0,.45],crimson:['#7d1416',0,.5,0,.5],gold:['#eab54e',1,.3,0,.4],brass:['#c98f3c',1,.42,0,.6],
  wood:['#76482a',0,.74,1,.8],beam:['#6b3f25',0,.74,2,.8],plank:['#8a5a34',0,.7,2,.7],bark:['#4a3a33',0,.95,1,.9],
  brick:['#77777c',0,.9,3,.6],stone:['#8b8c8c',0,.86,0,.75],jade:['#dfe5e2',0,.4,0,.35],plaster:['#d9cbb4',0,.93,0,.5],
  tile:['#43515c',0,.5,0,.6],snow:['#edf3fb',0,.86,0,.12],ice:['#a9cbe6',0,.12,0,.2],
  cloth:['#c2302a',0,.95,4,.3],fur:['#c2302a',0,.96,5,.5],scale:['#c2302a',0,.42,6,.4],paper:['#e2341f',0,.9,0,.25],
  skin:['#f2c29c',0,.62,0,.1],dough:['#f7ecd8',0,.5,0,.2],china:['#f3f6f6',0,.12,0,.08],dark:['#1d1a1c',0,.7,0,.3],
  leaf:['#2f5a3c',0,.85,5,.6],iron:['#4b4f55',.85,.45,0,.6],bamboo:['#7f9a45',0,.45,1,.35],light:['#ffcf7a',0,.8,0,0],window:['#ffb95a',0,.8,7,0]
}
const PATCH_V=`attribute vec4 aM;attribute vec3 aK;varying vec4 vM;varying vec3 vK,vP,vN,vW,vU;uniform float uTime;
#ifdef CROWD
uniform float uHop;
#endif
`
const PATCH_F=`varying vec4 vM;varying vec3 vK,vP,vN,vW,vU;uniform float uTime,uAo,uFlash;uniform vec3 uRim;float gH,gN;
${NOISE}`
export function uber({ao=0,crowd=false,rim='#6f8fd8',side=THREE.FrontSide}={}){
  const m=new THREE.MeshStandardMaterial({vertexColors:true,side})
  const u=m.userData.u={uTime:clock,uAo:{value:ao},uFlash:{value:0},uRim:{value:new THREE.Color(rim)},uHop:{value:.05}}
  if(crowd)m.defines={...m.defines,CROWD:1}
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,u)
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\n'+PATCH_V)
      .replace('#include <color_vertex>',`#include <color_vertex>
        #ifdef USE_INSTANCING_COLOR
        vColor.rgb=mix(color.rgb,color.rgb*instanceColor.rgb,aK.z);
        #endif`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vM=aM;vK=aK;vP=position;vN=normal;
        #ifdef CROWD
        {float ph=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*437.5)*6.28;
         float hop=abs(sin(uTime*(3.4+ph*.25)+ph))*uHop;transformed.y+=hop*(.4+position.y);transformed.x+=sin(uTime*2.1+ph)*position.y*uHop*.4;}
        #endif
        vec4 wp=vec4(transformed,1.);vec3 wn=normal;
        #ifdef USE_INSTANCING
        wp=instanceMatrix*wp;wn=mat3(instanceMatrix)*wn;
        #endif
        vW=(modelMatrix*wp).xyz;vU=normalize(mat3(modelMatrix)*wn);`)
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+PATCH_F)
      .replace('#include <color_fragment>',`#include <color_fragment>
        {vec3 an=abs(vN);vec2 q=an.y>.62?vP.xz:an.x>an.z?vP.zy:vP.xy;float k=vK.x;
        gN=fbm(vP*2.9+3.);gH=gN*vK.y;
        if(k>.5&&k<2.5){vec2 g=k<1.5?q:q.yx;float w=fbm(vec3(g.x*15.,g.y*1.3,4.));gH=w*1.3;diffuseColor.rgb*=.62+.75*w;}
        else if(k>2.5&&k<3.5){float row=q.y/.17;vec2 b=vec2(q.x/.38+.5*mod(floor(row),2.),row);vec2 f=fract(b);
          float e=min(min(f.x,1.-f.x)*2.2,min(f.y,1.-f.y));float j=smoothstep(.03,.12,e);
          diffuseColor.rgb*=mix(.42,.72+.5*h31(vec3(floor(b),7.)),j);gH=j*1.5+gN*.6;}
        else if(k>3.5&&k<4.5){float w=sin(q.x*70.)*sin(q.y*70.);gH=gN*.8+w*.05;diffuseColor.rgb*=.86+.3*gN;}
        else if(k>4.5&&k<5.5){float w=fbm(vec3(q.x*13.,q.y*4.+gN*3.,2.));gH=w*2.4;diffuseColor.rgb*=.5+1.05*w;}
        else if(k>5.5&&k<6.5){vec2 b=q*vec2(3.4,4.2);b.x+=.5*mod(floor(b.y),2.);vec2 f=fract(b)-vec2(.5,.95);float d=length(f*vec2(1.,.92));
          float e=smoothstep(.62,.5,d);gH=(1.-d)*2.;diffuseColor.rgb=mix(diffuseColor.rgb*.45,diffuseColor.rgb*(.8+.5*(1.-d)),e);}
        else if(k>6.5){vec2 f=abs(fract(q/vec2(.3,.3))-.5);float bar=step(.4,max(f.x,f.y));vec2 d=abs(fract(q/.3+.5)-.5);bar=max(bar,step(d.x+d.y,.16));
          diffuseColor.rgb*=mix(1.,.05,bar);}
        diffuseColor.rgb*=1.-smoothstep(.46,.82,gN)*vK.y*.62;
        diffuseColor.rgb*=mix(1.,mix(.42,1.,smoothstep(-.1,1.15,vW.y)),uAo*(1.-min(1.,vM.z)));}
        float gS=vM.w*smoothstep(.38,.72,vU.y+.45*(gN-.5));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.83,.9,1.)*(.86+.2*gN),gS);`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(vM.y+(gN-.46)*.42*vK.y+gS*.4,.05,1.);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=vM.x*(1.-gS)*(1.-.5*smoothstep(.5,.8,gN)*vK.y);')
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        {vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);float hx=dFdx(gH),hy=dFdy(gH);
        vec3 r1=cross(py,normal),r2=cross(normal,px);float det=dot(px,r1);
        normal=normalize(abs(det)*normal-sign(det)*(hx*r1+hy*r2)*.022);}`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        {float f=.9+.1*sin(uTime*2.7+vW.x*3.1+vW.z*2.3)*sin(uTime*5.3+vW.z*4.);
        totalEmissiveRadiance+=vColor.rgb*vM.z*f*(vK.x>6.5?diffuseColor.rgb/max(vColor.rgb,vec3(.05)):vec3(1.));
        float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        totalEmissiveRadiance+=uRim*rim*.2*(.4+.6*vU.y)+vec3(1.,.72,.4)*uFlash;}`)
  }
  m.customProgramCacheKey=()=>'classic-uber'+(crowd?1:0)
  return m
}
const _m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_e=new THREE.Euler(),_v=new THREE.Vector3(),_s=new THREE.Vector3(),_n=new THREE.Matrix3(),_c=new THREE.Color()
const turn=(o,x,y,z)=>{
  _e.set(o.rx||0,o.ry||0,o.rz||0,o.order||'YXZ');const s=o.s??1
  return new THREE.Matrix4().compose(_v.set(x,y,z),_q.setFromEuler(_e),Array.isArray(s)?_s.set(...s):_s.setScalar(s))
}
export class Sculpt{
  constructor(){this.p=[];this.n=[];this.c=[];this.m=[];this.k=[];this.i=[];this.frame=new THREE.Matrix4();this.lights=[]}
  // Pieces added inside fn are placed relative to this frame.
  at(x,y,z,o,fn){
    const keep=this.frame;this.frame=keep.clone().multiply(turn(o||{},x,y,z));fn(this);this.frame=keep;return this
  }
  add(g,look,x=0,y=0,z=0,o={}){
    const L=LOOK[look]||LOOK.stone,M=_m.copy(this.frame).multiply(turn(o,x,y,z)),base=this.p.length/3
    const flip=M.determinant()<0,P=g.attributes.position,N=g.attributes.normal,col=new THREE.Color(o.c||L[0]),v=new THREE.Vector3()
    _n.getNormalMatrix(M)
    for(let i=0;i<P.count;i++){
      const lx=P.getX(i),ly=P.getY(i),lz=P.getZ(i)
      v.set(lx,ly,lz).applyMatrix4(M);this.p.push(v.x,v.y,v.z)
      v.set(N.getX(i),N.getY(i),N.getZ(i)).applyMatrix3(_n).normalize();this.n.push(v.x,v.y,v.z)
      _c.copy(col);if(o.shade)o.shade(_c,lx,ly,lz);this.c.push(_c.r,_c.g,_c.b)
      this.m.push(o.metal??L[1],o.rough??L[2],o.glow||0,o.snow||0);this.k.push(o.kind??L[3],o.wear??L[4],o.tint||0)
    }
    const I=g.index,n=I?I.count:P.count
    for(let i=0;i<n;i+=3){const a=I?I.getX(i):i,b=I?I.getX(i+1):i+1,c=I?I.getX(i+2):i+2;this.i.push(base+a,base+(flip?c:b),base+(flip?b:c))}
    return this
  }
  geometry(){
    const g=new THREE.BufferGeometry(),set=(k,a,n)=>g.setAttribute(k,new THREE.Float32BufferAttribute(a,n))
    set('position',this.p,3);set('normal',this.n,3);set('color',this.c,3);set('aM',this.m,4);set('aK',this.k,3)
    g.setIndex(this.i);g.computeBoundingSphere();return g
  }
  mesh(mat,{cast=true,receive=true}={}){const o=new THREE.Mesh(this.geometry(),mat);o.castShadow=cast;o.receiveShadow=receive;return o}
  instanced(mat,count,{cast=true,receive=true}={}){
    const o=new THREE.InstancedMesh(this.geometry(),mat,count);o.castShadow=cast;o.receiveShadow=receive;o.frustumCulled=false;o.count=0
    o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);o.setColorAt(0,_c.set('#fff'));return o
  }
  // A world position that should warm the ground beneath it. The ground bake reads these.
  light(x,z,r=3.4,power=1){const v=new THREE.Vector3(x,0,z).applyMatrix4(this.frame);this.lights.push([v.x,v.z,r,power]);return this}
}
// Shape helpers. Sizes in metres.
export const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d)
export const soft=(w,h,d,r=.05)=>new THREE.RoundedBoxGeometry(w,h,d,1,Math.min(r,w*.49,h*.49,d*.49))
export const ball=(r,n=12,m)=>new THREE.SphereGeometry(r,n,m||Math.max(6,Math.round(n*.7)))
export const dome=(r,n=12)=>new THREE.SphereGeometry(r,n,Math.max(4,Math.round(n*.4)),0,6.2832,0,1.5708)
export const rod=(a,b,h,n=10,open=false)=>new THREE.CylinderGeometry(a,b,h,n,1,open)
export const cone=(r,h,n=10)=>new THREE.ConeGeometry(r,h,n)
export const ring=(r,t,n=24,m=6,arc=6.2832)=>new THREE.TorusGeometry(r,t,m,n,arc)
export const pill=(r,h,n=10)=>new THREE.CapsuleGeometry(r,h,4,n)
export const plane=(w,h)=>new THREE.PlaneGeometry(w,h)
export const lathe=(points,n=16)=>new THREE.LatheGeometry(points.map(p=>new THREE.Vector2(...p)),n)
export const tube=(points,r,n=12,m=5,closed=false)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),closed),n,r,m,closed)
export const seeded=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
// Writes one transform into an instanced mesh.
const dummy=new THREE.Object3D()
export function place(mesh,i,x,y,z,{rx=0,ry=0,rz=0,s=1,c}={}){
  dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz,'YXZ');Array.isArray(s)?dummy.scale.set(...s):dummy.scale.setScalar(s)
  dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);if(c)mesh.setColorAt(i,c.isColor?c:_c.set(c))
}
export function commit(mesh,n){mesh.count=n;mesh.visible=n>0;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true}
