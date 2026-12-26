// Eighteen cooked dishes in one draw call. A uniform per dish shrinks the food to
// nothing while bones, tails and sauce stains grow on the plate.
import {Bin,THREE,NOISE,stageNoise} from './build.js'
import {prop} from '../../../kit/lantern.js'

const FOOD=['koiDinner','jiaozi','roast','broth','shrimp','shank','baoTray','fruit','rolls']
const ORDER=[3,0,6,2,8,5,1,7,4,1,5,7,4,0,3,6,2,8]
const HOT=new Set([0,1,2,3,5,6])
export class Dishes{
  constructor(level,y,fine){
    const bin=new Bin();this.full=level.dishes.map(()=>1);this.want=[...this.full];this.lure=0
    level.dishes.forEach(([x,z],i)=>{
      const dish=FOOD[ORDER[i%ORDER.length]]
      for(const [role,key] of ['porcelain',dish,'crumbs'].entries()){
        bin.put('food',prop(key),'#fff',x,y,z,{ry:i*2.399,extra:[x,z,i,role]})
      }
    })
    this.uniforms={full:{value:this.full},lure:{value:0},rest:{value:y+.05}}
    const m=fine?new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.36,clearcoat:.55,clearcoatRoughness:.25}):new THREE.MeshStandardMaterial({vertexColors:true,roughness:.3})
    m.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,this.uniforms);stageNoise(sh.uniforms)
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 extra;uniform float full[18];uniform float rest;varying vec3 vAt;varying float vFood;')
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          { float f=full[int(extra.z+.5)],k=extra.w<.5?1.:extra.w<1.5?f:1.-f;vec3 base=vec3(extra.x,rest,extra.y);
            transformed=base+(transformed-base)*(extra.w<.5?1.:k*(1.+.35*sin(k*3.1416)));vAt=position;vFood=extra.w>.5&&extra.w<1.5?f:0.; }`)
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vAt;varying float vFood;uniform float lure;\n'+NOISE)
        .replace('#include <color_fragment>','#include <color_fragment>\nfloat gN=fbm(vAt*13.);diffuseColor.rgb*=.78+.45*gN;')
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(gN-.5)*.5,.08,1.);')
        .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vFood*lure;')
    }
    this.mesh=bin.mesh('food',m)
    const hot=level.dishes.map((d,i)=>[...d,i]).filter(d=>HOT.has(ORDER[d[2]])),n=hot.length*7,at=new Float32Array(n*4),seed=new Float32Array(n)
    for(let i=0;i<n;i++){const d=hot[i%hot.length];at.set([d[0]+(Math.random()-.5)*.3,y+.35,d[1],d[2]],i*4);seed[i]=Math.random()}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));g.setAttribute('spot',new THREE.BufferAttribute(at,4));g.setAttribute('seed',new THREE.BufferAttribute(seed,1))
    this.steam=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{full:{value:this.full},time:{value:0},h:{value:700},light:{value:1}},
      vertexShader:`attribute vec4 spot;attribute float seed;uniform float full[18];uniform float time,h;varying float a;
        void main(){float k=fract(time*.32+seed);vec3 p=spot.xyz+vec3(sin(time*.9+seed*20.)*.16*k,k*1.15,cos(time*.7+seed*31.)*.12*k);
          a=sin(k*3.1416)*full[int(spot.w+.5)];vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=(.35+k*.75)*h/-m.z;}`,
      fragmentShader:`varying float a;uniform float light;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.,.93,.84)*light,a*.17*smoothstep(1.,.0,d));
        #include <colorspace_fragment>
      }`}))
    this.steam.frustumCulled=false
  }
  // The serving table stays equally inviting to everyone.
  update(mask,dt,t,height,light,dark){
    if(mask){
      const fill=1-Math.exp(-dt*5),empty=1-Math.exp(-dt*9)
      for(let i=0;i<this.full.length;i++){const to=mask[i]==='1'?1:0;this.full[i]+=(to-this.full[i])*(to?fill:empty)}
    }
    this.lure+=((dark?1:0)-this.lure)*(1-Math.exp(-dt*5))
    this.uniforms.lure.value=this.lure*(.55+.3*Math.sin(t*7))
    Object.assign(this.steam.material.uniforms.time,{value:t});this.steam.material.uniforms.h.value=height;this.steam.material.uniforms.light.value=light
  }
}
