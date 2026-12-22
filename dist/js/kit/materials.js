// Procedural surface library. Every material is a physically based base plus
// GLSL noise in object space. No image is ever loaded.
import * as THREE from '../../vendor/three.js'

export const NOISE=`
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vnoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float r=0.,a=.5;for(int i=0;i<4;i++){r+=a*vnoise(p);p=p*2.03+7.1;a*=.5;}return r;}`

// base colour, wear colour, roughness, metalness, noise scale, wear amount, bump
const LOOK={
  lacquer:{color:'#a81f1c',wear:'#4b0d0f',rough:.28,scale:3,amount:.35,bump:.12},
  gold:{color:'#e8b04a',wear:'#8a5418',rough:.26,metal:1,scale:6,amount:.3,bump:.15},
  wood:{color:'#7a4a2a',wear:'#3b2114',rough:.72,scale:4,amount:.7,bump:.5,grain:1},
  brick:{color:'#6f6660',wear:'#3d3936',rough:.88,scale:5,amount:.6,bump:.7},
  tile:{color:'#34424a',wear:'#1c2529',rough:.5,scale:5,amount:.5,bump:.4},
  plaster:{color:'#e2d6c0',wear:'#a28f77',rough:.93,scale:2.4,amount:.5,bump:.35},
  snow:{color:'#eef4fb',wear:'#a9c0dc',rough:.82,scale:1.4,amount:.45,bump:.5},
  stone:{color:'#77787a',wear:'#43474c',rough:.84,scale:2.2,amount:.65,bump:.8},
  cloth:{color:'#c93a32',wear:'#8c1f22',rough:.92,scale:22,amount:.25,bump:.35},
  skin:{color:'#f0bf98',wear:'#dd9a78',rough:.6,scale:3,amount:.2,bump:.02},
  porcelain:{color:'#f4f6f3',wear:'#cfd9dd',rough:.12,scale:3,amount:.15,bump:.01},
  steel:{color:'#8d959a',wear:'#4d4742',rough:.38,metal:.9,scale:7,amount:.5,bump:.25},
  rubber:{color:'#22252a',wear:'#3a3d42',rough:.9,scale:12,amount:.4,bump:.3},
  dough:{color:'#f6ead2',wear:'#dcc29a',rough:.68,scale:5,amount:.35,bump:.18},
  paper:{color:'#f0c27a',wear:'#d98f43',rough:.95,scale:9,amount:.3,bump:.1}
}
const cache=new Map()
export function material(name,options={}){
  const key=name+JSON.stringify(options)
  if(cache.has(key))return cache.get(key)
  const k={...LOOK[name]||LOOK.plaster,...options}
  const m=new THREE.MeshStandardMaterial({color:k.color,roughness:k.rough,metalness:k.metal||0,
    vertexColors:!!k.vertexColors,flatShading:!!k.flat,side:k.double?THREE.DoubleSide:THREE.FrontSide})
  if(k.glow){m.emissive=new THREE.Color(k.glow);m.emissiveIntensity=k.power??1.6}
  const wear=new THREE.Color(k.wear)
  m.onBeforeCompile=sh=>{
    sh.uniforms.uWear={value:wear}
    sh.uniforms.uK={value:new THREE.Vector4(k.scale,k.amount,k.bump,k.snow||0)}
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vObj;varying vec3 vUp;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vObj=position;vUp=normal;
        #ifdef USE_INSTANCING
        vObj+=instanceMatrix[3].xyz*.37;vUp=mat3(instanceMatrix)*vUp;
        #endif
        vUp=normalize(mat3(modelMatrix)*vUp);`)
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vObj;varying vec3 vUp;uniform vec3 uWear;uniform vec4 uK;float gN,gS;\n'+NOISE)
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 q=vObj*uK.x${k.grain?'*vec3(1.,.18,1.)':''};
        gN=fbm(q);
        diffuseColor.rgb=mix(diffuseColor.rgb,uWear,smoothstep(.42,.78,gN)*uK.y);
        gS=uK.w*smoothstep(.45,.75,normalize(vUp).y+.35*(gN-.5));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.9,.95,1.),gS);`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(gN-.45)*.35*uK.y+gS*.3,.04,1.);')
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        { vec3 px=dFdx(vViewPosition),py=dFdy(vViewPosition);float hx=dFdx(gN),hy=dFdy(gN);
          vec3 r1=cross(py,normal),r2=cross(normal,px);float det=dot(px,r1);
          normal=normalize(abs(det)*normal-sign(det)*(hx*r1+hy*r2)*uK.z*.12);}`)
  }
  m.customProgramCacheKey=()=>'kit'+(k.grain?1:0)
  m.userData.shared=true
  cache.set(key,m)
  return m
}
export function glow(color,power=2){
  const key='glow'+color+power
  if(!cache.has(key)){
    const m=new THREE.MeshBasicMaterial({color:new THREE.Color(color).multiplyScalar(power)})
    m.userData.shared=true;cache.set(key,m)
  }
  return cache.get(key)
}
