// Eighteen cooked dishes in one draw call. A uniform per dish shrinks the food to
// nothing while bones, tails and sauce stains grow on the plate.
import {Bin,THREE,NOISE,box,orb,pipe,ring,rod,soft,turned} from './build.js'

const PLATE=[[0,.02],[.3,.02],[.34,.035],[.52,.1],[.54,.115],[.53,.13],[.36,.065],[.3,.05],[0,.05]]
const BOWL=[[0,.02],[.18,.02],[.2,.06],[.36,.18],[.44,.32],[.46,.34],[.43,.34],[.34,.2],[0,.14]]
const around=(n,r,f)=>{for(let i=0;i<n;i++){const a=i/n*6.2832;f(Math.cos(a)*r,Math.sin(a)*r,a,i)}}

function plate(put,rim='#2f62b5'){
  put(0,turned(PLATE,30),'#f3f1ea');put(0,ring(.5,.012,34,5),rim,0,.112,0,{rx:Math.PI/2});put(0,ring(.36,.008,30,5),rim,0,.066,0,{rx:Math.PI/2})
}
const greens=(put,n,r,y)=>around(n,r,(x,z,a)=>put(1,orb(.09,8),'#3d8a34',x,y,z,{ry:-a,sx:1.5,sy:.35,sz:.8,to:'#79c04c'}))
const stain=(put,color='#7a2f14')=>put(2,orb(.3,14),color,0,.055,0,{sx:1,sy:.03,sz:.8})
const FOOD=[
  function fish(put){
    plate(put);put(1,orb(.24,20),'#b8381a',0,.2,0,{sx:1.75,sy:.62,sz:.82,to:'#f08a3c'})
    put(1,rod(.02,.17,.2,4),'#d8642a',-.47,.21,0,{rz:-Math.PI/2,sy:1,sz:.35});put(1,rod(.01,.13,.16,4),'#d8642a',-.05,.36,0,{sz:.25})
    put(1,orb(.035,8),'#fff',.33,.25,.12);put(1,orb(.02,8),'#111',.345,.255,.143)
    for(let i=0;i<4;i++)put(1,box(.02,.03,.3),'#6e1c0c',-.18+i*.13,.335,0,{rx:.1,ry:.35})
    for(let i=0;i<9;i++)put(1,rod(.012,.012,.26,5),i%3?'#6cb548':'#e23b22',-.25+i*.065,.36,((i*37)%7-3)*.02,{rz:1.35,ry:i*1.3})
    stain(put);put(2,pipe([[-.42,.1,0],[-.1,.13,.02],[.3,.1,0]],.014,12,5),'#f5ead2');for(let i=0;i<7;i++)put(2,rod(.008,.008,.18,4),'#f5ead2',-.3+i*.085,.12,0,{rx:Math.PI/2})
    put(2,orb(.1,10),'#e07a3a',.4,.12,0,{sy:.8})
  },
  function dumplings(put){
    plate(put,'#c23a2a')
    const one=(x,y,z,r)=>{put(1,orb(.12,12),'#efdcb4',x,y,z,{ry:r,sx:1.25,sy:.72,sz:.8,to:'#fffaf0'});put(1,ring(.105,.022,12,5,3.1416),'#e9d3a6',x,y+.03,z,{ry:r,sx:1.1})}
    around(8,.31,(x,z,a)=>one(x,.15,z,a));around(5,.17,(x,z,a)=>one(x,.27,z,a+.6));one(0,.39,0,.4)
    put(2,orb(.13,10),'#b5b0a4',.1,.075,.05,{sy:.12});put(2,orb(.05,8),'#e9d3a6',-.15,.08,.1,{sy:.5})
  },
  function duck(put){
    plate(put,'#c9973a');greens(put,10,.4,.12)
    put(1,orb(.27,20),'#7d2c0c',0,.29,0,{sx:1.3,sy:.86,sz:.95,to:'#d9742a'});put(1,orb(.15,14),'#8f3710',.27,.27,0,{sx:1.1,to:'#d9742a'})
    for(const s of [-1,1]){put(1,orb(.11,12),'#8a320d',-.13,.27,s*.25,{sx:1.5,to:'#e08434'});put(1,rod(.026,.034,.2,8),'#f1e2c4',-.33,.3,s*.25,{rz:1.2});put(1,orb(.045,8),'#fff6e2',-.42,.335,s*.25);put(1,orb(.09,10),'#8a320d',.07,.34,s*.25,{sx:1.5,sy:.5,rz:.2})}
    put(1,pipe([[.35,.32,0],[.5,.42,.03],[.46,.56,.06]],.045,10,8),'#a4461a');put(1,orb(.07,10),'#a4461a',.47,.59,.07);put(1,rod(.01,.04,.1,6),'#e6a63a',.54,.59,.09,{rz:-1.5})
    stain(put);for(const s of [-1,1])put(2,rod(.03,.03,.32,7),'#f3e6cb',s*.1,.09,s*.06,{rz:Math.PI/2,ry:s*.8});put(2,orb(.05,8),'#f3e6cb',.24,.1,.12)
  },
  function hotpot(put){
    put(0,turned([[0,.02],[.24,.02],[.2,.12],[.42,.2],[.5,.36],[.52,.38],[.46,.38],[.4,.26],[0,.22]],28),'#b8742c');for(const s of [-1,1])put(0,ring(.08,.02,14,6),'#e8b04a',s*.54,.3,0,{ry:Math.PI/2})
    put(1,rod(.45,.45,.03,28),'#c01f12',0,.33,0);put(1,new THREE.CylinderGeometry(.452,.452,.034,16,1,false,0,Math.PI),'#f0dcae',0,.332,0)
    put(0,rod(.1,.15,.36,14),'#c98a35',0,.44,0);put(0,ring(.1,.022,16,6),'#e8b04a',0,.62,0,{rx:Math.PI/2})
    around(11,.29,(x,z,a,i)=>put(1,i%3===0?ring(.05,.022,10,5):orb(.055,8),['#f4a27a','#f7efe0','#4b9a3a','#d9482a'][i%4],x,.36,z,{rx:i%3?0:1.2,ry:a,sy:.75}))
    put(2,rod(.4,.4,.02,24),'#5a1a0e',0,.27,0)
  },
  function prawns(put){
    plate(put);greens(put,8,.2,.12)
    around(10,.33,(x,z,a)=>{put(1,ring(.105,.05,12,7,3.9),'#e8501f',x,.19,z,{ry:-a,rx:.25,to:'#ff9d5e'});put(1,rod(.005,.05,.1,5),'#ff7a3a',x*1.32,.13,z*1.32,{rz:1.4,ry:-a})})
    put(1,turned([[0,0],[.1,0],[.15,.14],[.13,.14],[0,.05]],14),'#fff',0,.1,0);put(1,rod(.125,.125,.02,14),'#a5261a',0,.225,0)
    stain(put,'#b9501f');around(6,.24,(x,z,a)=>put(2,ring(.06,.016,8,4,2.4),'#ff9d6a',x,.075,z,{rx:Math.PI/2,ry:a}))
  },
  function elbow(put){
    plate(put,'#c9973a');greens(put,12,.38,.11)
    put(1,orb(.31,22),'#4a0f08',0,.24,0,{sy:.88,to:'#b2351c'});put(1,rod(.05,.065,.22,10),'#f4e8cf',.05,.52,0,{rz:-.25});put(1,orb(.075,10),'#fff5e0',.08,.63,.03);put(1,orb(.06,10),'#fff5e0',.085,.63,-.05)
    around(14,.24,(x,z,a,i)=>put(1,orb(.017,6),i%2?'#fff3cf':'#8ed05a',x*.9,.42+.03*Math.sin(i*5),z*.9))
    stain(put,'#4a130a');put(2,rod(.04,.05,.34,9),'#f4e8cf',0,.1,0,{rz:Math.PI/2,ry:.7});put(2,orb(.07,9),'#fff5e0',.14,.1,-.12);put(2,orb(.065,9),'#fff5e0',-.14,.1,.12)
  },
  function buns(put){
    put(0,rod(.5,.5,.22,30,true),'#c79a5a',0,.12,0);put(0,rod(.485,.485,.02,28),'#a87a3e',0,.12,0);for(const y of [.03,.21])put(0,ring(.5,.02,32,5),'#8a5a2a',0,y,0,{rx:Math.PI/2})
    const one=(x,y,z)=>{put(1,orb(.155,14),'#efe2c8',x,y,z,{sy:.78,to:'#ffffff'});around(6,.035,(a,b)=>put(1,orb(.025,6),'#f6ead2',x+a,y+.105,z+b));put(1,orb(.018,6),'#e23b2a',x,y+.125,z)}
    around(6,.31,(x,z)=>one(x,.22,z));one(0,.24,0);around(3,.14,(x,z)=>one(x,.4,z));one(0,.54,0)
    around(5,.25,(x,z)=>put(2,orb(.03,6),'#f6ead2',x,.14,z))
  },
  function oranges(put){
    put(0,turned([[0,.02],[.2,.02],[.1,.08],[.08,.14],[.3,.2],[.44,.27],[.43,.29],[0,.23]],26),'#e4ece6')
    const one=(x,y,z,i)=>{put(1,orb(.125,14),'#e2670e',x,y,z,{to:'#ffab3a'});put(1,orb(.022,6),'#3f7a2a',x+.02,y+.118,z)}
    around(7,.25,(x,z,a,i)=>one(x,.36,z,i));one(0,.38,0);around(4,.13,(x,z,a,i)=>one(x,.55,z,i));one(0,.74,0);put(1,orb(.05,6),'#4f9a35',.06,.87,0,{sx:1.6,sy:.4,rz:.5})
    around(4,.18,(x,z,a)=>put(2,orb(.06,7),'#f0973a',x,.27,z,{sy:.25,ry:a}))
  },
  function rolls(put){
    plate(put,'#c23a2a')
    const one=(x,y,z,ry)=>put(1,new THREE.CapsuleGeometry(.062,.34,5,10),'#b9661f',x,y,z,{rx:Math.PI/2,ry:0,rz:ry,to:'#eab35c'})
    for(let i=0;i<5;i++)one(-.27+i*.135,.14,0,0);for(let i=0;i<4;i++)one(-.2+i*.135,.255,0,0);for(let i=0;i<3;i++)one(-.135+i*.135,.37,0,0);one(-.067,.485,0,0);one(.067,.485,0,0)
    put(1,orb(.06,8),'#e2382a',0,.6,0);greens(put,4,.42,.12);stain(put,'#c08a4a');for(let i=0;i<8;i++)put(2,box(.05,.012,.03),'#d99a4a',Math.cos(i*2.4)*.25,.08,Math.sin(i*2.4)*.22,{ry:i})
  }
]
const ORDER=[3,0,6,2,8,5,1,7,4,1,5,7,4,0,3,6,2,8]
const HOT=new Set([0,1,2,3,5,6])
export class Dishes{
  constructor(level,y,fine){
    const bin=new Bin();this.full=level.dishes.map(()=>1);this.want=[...this.full];this.lure=0
    level.dishes.forEach(([x,z],i)=>FOOD[ORDER[i%ORDER.length]]((role,g,color,px=0,py=0,pz=0,o={})=>bin.put('food',g,color,x+px,y+py,z+pz,{...o,extra:[x,z,i,role]})))
    this.uniforms={full:{value:this.full},lure:{value:0},rest:{value:y+.05}}
    const m=fine?new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.36,clearcoat:.55,clearcoatRoughness:.25}):new THREE.MeshStandardMaterial({vertexColors:true,roughness:.3})
    m.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,this.uniforms)
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 extra;uniform float full[18];uniform float rest;varying vec3 vAt;varying float vFood;')
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          { float f=full[int(extra.z+.5)],k=extra.w<.5?1.:extra.w<1.5?f:1.-f;vec3 base=vec3(extra.x,rest,extra.y);
            transformed=base+(transformed-base)*(extra.w<.5?1.:k*(1.+.35*sin(k*3.1416)));vAt=position;vFood=extra.w>.5&&extra.w<1.5?f:0.; }`)
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vAt;varying float vFood;uniform float lure;\n'+NOISE)
        .replace('#include <color_fragment>','#include <color_fragment>\nfloat gN=fbm(vAt*13.);diffuseColor.rgb*=.78+.45*gN;')
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(gN-.5)*.5,.08,1.);')
        .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vFood*lure;')
    }
    this.mesh=bin.mesh('food',m);this.mesh.frustumCulled=false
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
  // `greedy` is only ever true on the thief's own screen.
  update(mask,dt,t,height,light,greedy){
    if(mask)for(let i=0;i<this.full.length;i++){const to=mask[i]==='1'?1:0;this.full[i]+=(to-this.full[i])*(1-Math.exp(-dt*(to?5:9)))}
    this.lure+=((greedy?1:0)-this.lure)*(1-Math.exp(-dt*5))
    this.uniforms.lure.value=this.lure*(.55+.3*Math.sin(t*7))
    Object.assign(this.steam.material.uniforms.time,{value:t});this.steam.material.uniforms.h.value=height;this.steam.material.uniforms.light.value=light
  }
}
