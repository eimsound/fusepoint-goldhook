// Sky, snow, steam and speed. Each effect is one draw call animated on the GPU.
import * as THREE from '../../../../vendor/three.js'
import {NOISE} from '../../../kit/materials.js'

const shader=(uniforms,vertexShader,fragmentShader,o={})=>new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,...o})
const OUT='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'

// Two moonlit ranges that travel with the camera, and a huge low moon ahead.
export class Backdrop{
  constructor(root,far,low){
    this.group=new THREE.Group();root.add(this.group);const R=far*1.45
    const moon=new THREE.Mesh(new THREE.PlaneGeometry(R*.62,R*.62),shader({},'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      `varying vec2 u;${NOISE}void main(){float d=length(u),disc=smoothstep(.335,.325,d),n=fbm(vec3(u*7.,2.));
        vec3 c=mix(vec3(1.,.95,.82),vec3(.78,.8,.86),smoothstep(.45,.7,n)*.7)*.86*disc;float halo=pow(max(0.,1.-d),3.)*.42;
        c+=vec3(.5,.62,1.)*halo*(1.-disc);gl_FragColor=vec4(c,1.);${OUT}}`,{transparent:true,depthWrite:false,fog:false,blending:THREE.AdditiveBlending}))
    moon.position.set(-R*.27,R*.23,-R);moon.renderOrder=-3;this.group.add(moon)
    const pos=[],inf=[],idx=[],N=low?120:220
    const hash=k=>{const v=Math.sin(k*127.1)*43758.5453;return v-Math.floor(v)},noise=v=>{const i=Math.floor(v),f=v-i,k=f*f*(3-2*f);return hash(i)*(1-k)+hash(i+1)*k}
    for(const [layer,dist,amp,base] of [[0,1.02,.3,.05],[1,.86,.17,.02]]){
      const from=pos.length/3
      for(let i=0;i<=N;i++){
        const a=i/N*Math.PI*2,k=i/N*26+layer*40;let h=noise(k)*.62+noise(k*2.7)*.26+noise(k*7.3)*.12;h=Math.pow(h,1.35)*amp+base
        if(layer===0&&Math.sin(a)<-.5)h*=.78
        for(const v of [0,1]){pos.push(Math.cos(a)*R*dist,v?h*R:-R*.1,Math.sin(a)*R*dist);inf.push(a*9,v,layer,h)}
      }
      for(let i=0;i<N;i++){const p=from+i*2;idx.push(p,p+1,p+2,p+1,p+3,p+2)}
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('info',new THREE.Float32BufferAttribute(inf,4));g.setIndex(idx)
    const range=new THREE.Mesh(g,shader({fogC:{value:new THREE.Color('#1c2b58')}},'attribute vec4 info;varying vec4 q;void main(){q=info;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      `varying vec4 q;uniform vec3 fogC;${NOISE}void main(){float y=q.y*q.w*30.;float a=fbm(vec3(q.x*3.2+y*.75,y*1.1,q.z*9.)),b=fbm(vec3(q.x*3.2-y*.75,y*1.1,q.z*9.+4.));
        float lit=smoothstep(-.09,.1,a-b),rock=smoothstep(.5,.62,fbm(vec3(q.x*7.,y*2.4,3.+q.z)));
        vec3 snow=mix(vec3(.06,.11,.27),vec3(.5,.62,.88),lit*(.55+.45*q.y));vec3 c=mix(snow,mix(vec3(.02,.035,.09),vec3(.09,.12,.22),lit),rock*(1.-.45*q.y));
        c=mix(fogC,c,smoothstep(.05,.75,q.y)*mix(.72,.9,q.z));gl_FragColor=vec4(c,1.);${OUT}}`,{side:THREE.DoubleSide,fog:false,depthWrite:false}))
    range.renderOrder=-2;range.frustumCulled=moon.frustumCulled=false;this.group.add(range)
  }
  update(cam){this.group.position.set(cam.x*.9,cam.y*.8-2,cam.z)}
}

export class Snowfall{
  constructor(root,count){
    const p=new Float32Array(count*3).map(()=>Math.random()),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3))
    this.u={t:{value:0},cam:{value:new THREE.Vector3()},h:{value:700},rush:{value:0}}
    const o=new THREE.Points(g,shader(this.u,`uniform float t,h,rush;uniform vec3 cam;varying float a;void main(){vec3 box=vec3(44.,24.,52.),p=position*box;float k=position.x*7.+position.z*31.;
        p+=vec3(t*3.4+sin(t*1.3+k)*.9,-t*(2.6+position.y*1.6),t*1.6+cos(t+k)*.7);p=mod(p-cam,box)-box*.5+cam;p.z-=12.;
        vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float d=-m.z;a=smoothstep(1.2,4.,d)*(1.-smoothstep(26.,40.,d))*.8;gl_PointSize=(.05+.07*fract(k))*h/max(.6,d);}`,
      `varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.86,.93,1.),smoothstep(1.,.25,d)*a);${OUT}}`,{transparent:true,depthWrite:false,fog:false}))
    o.frustumCulled=false;o.renderOrder=8;root.add(o)
  }
  update(t,cam,height){this.u.t.value=t;this.u.cam.value.copy(cam);this.u.h.value=height}
}

// Puffs loop for ever from fixed vents: buns, hotpots, locomotives.
export class Steam{
  constructor(root,vents,density=1){
    const at=[],rnd=[],tone=[],g=new THREE.InstancedBufferGeometry(),q=new THREE.PlaneGeometry(1,1);g.index=q.index;g.setAttribute('position',q.attributes.position);g.setAttribute('uv',q.attributes.uv)
    for(const v of vents)for(let i=0,n=Math.max(3,Math.round((v.n||7)*density));i<n;i++){
      at.push(v.x+(Math.random()-.5)*(v.w||.5),v.y,v.z+(Math.random()-.5)*(v.w||.5),v.drift||0);rnd.push((i+Math.random()*.6)/n,(v.life||2.6)*(.8+Math.random()*.4),(v.size||1.6)*(.7+Math.random()*.6),v.rise||2.4);tone.push(...new THREE.Color(v.color||'#c8d6f2').toArray())
    }
    g.instanceCount=at.length/4;g.setAttribute('at',new THREE.InstancedBufferAttribute(new Float32Array(at),4));g.setAttribute('rnd',new THREE.InstancedBufferAttribute(new Float32Array(rnd),4));g.setAttribute('tone',new THREE.InstancedBufferAttribute(new Float32Array(tone),3))
    this.u={t:{value:0},fogNear:{value:30},shift:{value:0}}
    this.mesh=new THREE.Mesh(g,shader(this.u,`attribute vec4 at,rnd;attribute vec3 tone;uniform float t,shift;varying vec2 u;varying float a,s;varying vec3 c;void main(){float k=fract(t/rnd.y+rnd.x);u=uv;c=tone;s=rnd.x*9.;
        vec3 p=at.xyz+vec3(at.w*k+k*k*1.4+sin(t+rnd.x*20.)*.18*k,rnd.w*k*(1.4-.4*k),k*.8);if(at.w!=0.)p.x+=shift;vec4 m=modelViewMatrix*vec4(p,1.);float z=rnd.z*(.35+k*1.25),g=rnd.x*20.+k*1.4;
        m.xy+=mat2(cos(g),sin(g),-sin(g),cos(g))*position.xy*z;gl_Position=projectionMatrix*m;a=smoothstep(0.,.14,k)*pow(1.-k,1.5)*.55*smoothstep(1.5,5.,-m.z)*(1.-smoothstep(90.,130.,-m.z));}`,
      `varying vec2 u;varying float a,s;varying vec3 c;${NOISE}void main(){vec2 p=u*2.-1.;float d=length(p),n=vnoise(vec3(p*1.7+s,s))*.65+vnoise(vec3(p*4.+s,s))*.35;float v=smoothstep(1.,.15,d+n*.55-.2);gl_FragColor=vec4(c*(.75+.45*n),v*a);${OUT}}`,{transparent:true,depthWrite:false,fog:false}))
    this.mesh.frustumCulled=false;this.mesh.renderOrder=6;root.add(this.mesh)
  }
  update(t,shift=0){this.u.t.value=t;this.u.shift.value=shift}
}

export class Streaks{
  constructor(root){
    this.u={t:{value:0},k:{value:0},aspect:{value:1},hot:{value:0}};this.k=0
    this.mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),shader(this.u,'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=vec4(position.xy,0.,1.);}',
      `varying vec2 u;uniform float t,k,aspect,hot;${NOISE}void main(){vec2 p=(u-vec2(0.,.18))*vec2(aspect,1.);float r=length(p)/max(1.,aspect*.8),a=atan(p.y,p.x);
        float n=vnoise(vec3(a*19.,r*1.6-t*7.,3.)),m=vnoise(vec3(a*47.,r*2.4-t*11.,8.));float s=smoothstep(.62,.95,n)*.7+smoothstep(.72,1.,m)*.6;s*=smoothstep(.42,1.15,r)*k;
        gl_FragColor=vec4(mix(vec3(.75,.88,1.),vec3(1.,.66,.3),hot)*s,s);}`,{transparent:true,depthWrite:false,depthTest:false,fog:false,blending:THREE.AdditiveBlending}))
    this.mesh.frustumCulled=false;this.mesh.renderOrder=15;root.add(this.mesh)
  }
  update(dt,t,want,hot,aspect){
    this.k+=(want-this.k)*(1-Math.exp(-dt*7));this.mesh.visible=this.k>.03
    this.u.t.value=t%60;this.u.k.value=this.k;this.u.hot.value+=(hot-this.u.hot.value)*Math.min(1,dt*6);this.u.aspect.value=aspect
  }
}
