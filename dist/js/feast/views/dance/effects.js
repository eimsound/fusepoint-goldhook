// Everything made of light: moving heads, snow, fireworks, confetti, the eyes in the
// dark and the red threads that show who accused whom. One draw call each.
import {Bin,THREE,NOISE,orb,stageNoise} from './build.js'
import {geometry,halo} from '../../../kit/props.js'
import {uploadUsed} from '../../../kit/buffer.js'

// Added light skips the kit's colour grade: its lifted blacks would show as blue panels.
const GLOW='\n#include <colorspace_fragment>\n'
const OUT='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'
const up=new THREE.Vector3(0,-1,0),v=new THREE.Vector3(),q=new THREE.Quaternion(),m4=new THREE.Matrix4(),s3=new THREE.Vector3()
export const TINTS=['#ff3f8f','#ffb63d','#2fd6ff','#7dff8a','#b06bff','#ff5a3c']

export class Beams{
  constructor(n=6){
    const g=new THREE.CylinderGeometry(.05,1,1,22,1,true);g.translate(0,-.5,0)
    this.mesh=new THREE.InstancedMesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:{power:{value:1},time:{value:0}},
      vertexShader:`varying float h;varying vec3 n,e,c,w;void main(){h=-position.y;c=instanceColor;vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);w=p.xyz;n=normalize(normalMatrix*mat3(instanceMatrix)*normal);vec4 m=viewMatrix*p;e=normalize(-m.xyz);gl_Position=projectionMatrix*m;}`,
      fragmentShader:`varying float h;varying vec3 n,e,c,w;uniform float power,time;${NOISE}
        void main(){float f=pow(abs(dot(normalize(n),e)),2.4),a=f*pow(1.-h,1.6)*(.55+.7*vnoise(w*.9+vec3(time*.25,0.,time*.1)));gl_FragColor=vec4(c*a*power*.2,1.);${GLOW}}`}),n)
    stageNoise(this.mesh.material.uniforms);this.mesh.material.forceSinglePass=true
    this.n=n;for(let i=0;i<n;i++)this.mesh.setColorAt(i,new THREE.Color(TINTS[i%TINTS.length]));this.mesh.frustumCulled=false
  }
  update(beat,t,power,target){
    this.mesh.visible=power>.012;if(!this.mesh.visible)return
    const u=this.mesh.material.uniforms;u.power.value=power;u.time.value=t
    for(let i=0;i<this.n;i++){
      const x=(i-(this.n-1)/2)*2.5,sw=Math.floor(beat/4)%2?1:-1,a=beat*.7854+i*1.05
      if(target)v.set(target[0]-x,target[1]-6,target[2]+3.7)
      else v.set(-x*.45+Math.sin(a)*3.4*sw,-6,5.2+Math.cos(a*.8+i)*3.6)
      const d=v.length();q.setFromUnitVectors(up,v.normalize())
      this.mesh.setMatrixAt(i,m4.compose(v.set(x,6,-3.7),q,s3.set(target?1:1.25,d*1.04,target?1:1.25)))
    }
    this.mesh.instanceMatrix.needsUpdate=true
  }
}
export class Snow{
  constructor(n){
    const p=new Float32Array(n*3);for(let i=0;i<n*3;i++)p[i]=Math.random()
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3))
    this.mesh=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0},h:{value:700},light:{value:1}},
      vertexShader:`uniform float time,h;varying float a;void main(){vec3 p=position*vec3(34.,15.,30.);p.y=mod(p.y-time*(.7+position.x*.7),15.);p.x+=sin(time*.6+position.z*30.)*.5-17.;p.z-=17.;p.y-=.5;
        vec4 m=modelViewMatrix*vec4(p,1.);a=smoothstep(2.,6.,-m.z);gl_Position=projectionMatrix*m;gl_PointSize=(.045+.05*position.z)*h/max(1.,-m.z);}`,
      fragmentShader:`varying float a;uniform float light;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.85,.92,1.)*light,a*.75*smoothstep(1.,.2,d));${OUT}}`}))
    this.mesh.frustumCulled=false
  }
}
const SHELLS=7,SPARKS=260
export class Fireworks{
  constructor(){
    const n=SHELLS*SPARKS,dir=new Float32Array(n*3),info=new Float32Array(n*3)
    for(let i=0;i<n;i++){
      const j=i%SPARKS,y=1-2*(j+.5)/SPARKS,a=j*2.39996,r=Math.sqrt(1-y*y),k=j%5?1:.55
      dir.set([Math.cos(a)*r*k,y*k,Math.sin(a)*r*k],i*3);info.set([Math.floor(i/SPARKS),Math.random(),j%5?0:1],i*3)
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(dir,3));g.setAttribute('info',new THREE.BufferAttribute(info,3))
    this.shell=Array.from({length:SHELLS},()=>new THREE.Vector4(0,-99,0,-99));this.tint=Array.from({length:SHELLS},()=>new THREE.Color());this.power=Array(SHELLS).fill(1);this.i=0
    this.u={shell:{value:this.shell},tint:{value:this.tint},power:{value:this.power},time:{value:0},h:{value:700}}
    this.mesh=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:this.u,
      vertexShader:`attribute vec3 info;uniform vec4 shell[${SHELLS}];uniform vec3 tint[${SHELLS}];uniform float power[${SHELLS}];uniform float time,h;varying vec3 c;
        void main(){int k=int(info.x+.5);vec4 s=shell[k];float t=time-s.w,life=1.5+info.y*.7,f=clamp(1.-t/life,0.,1.);
          vec3 p=s.xyz+position*power[k]*9.*(1.-exp(-2.3*t))/2.3*(.86+.25*info.y);p.y-=1.5*t*t;
          c=mix(tint[k],vec3(1.,.95,.8),info.z*.8+smoothstep(.12,.0,t))*f*f*(.55+.45*sin(time*34.+info.y*60.))*4.6;
          vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=t<0.||f<=0.?vec4(2.,2.,2.,1.):projectionMatrix*m;gl_PointSize=(.27+.2*info.z)*h/max(1.,-m.z)*(.5+.5*f);}`,
      fragmentShader:`varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*pow(max(0.,1.-d),1.6),1.);${GLOW}}`}))
    this.mesh.frustumCulled=false;this.mesh.visible=false;this.until=-1
  }
  burst(x,y,z,color,power=1){this.mesh.visible=true;this.until=this.u.time.value+2.2;const i=this.i=(this.i+1)%SHELLS;this.shell[i].set(x,y,z,this.u.time.value);this.tint[i].set(color);this.power[i]=power}
}
export class Confetti{
  constructor(n=260){
    const g=new THREE.InstancedBufferGeometry(),p=new THREE.PlaneGeometry(.13,.2);g.index=p.index;g.setAttribute('position',p.attributes.position)
    const seed=new Float32Array(n*4);for(let i=0;i<n*4;i++)seed[i]=Math.random();g.setAttribute('seed',new THREE.InstancedBufferAttribute(seed,4));g.instanceCount=n
    this.u={start:{value:-99},time:{value:0},at:{value:new THREE.Vector3()},light:{value:1}}
    this.mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:this.u,
      vertexShader:`attribute vec4 seed;uniform float start,time;uniform vec3 at;varying vec3 c;varying float l;
        void main(){float t=time-start-seed.w*.25,life=4.6;float a=time*(3.+seed.x*5.)+seed.y*40.,b=time*(2.+seed.z*4.)+seed.x*30.;
          vec3 p=position;p.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.yz;p.xz=mat2(cos(b),sin(b),-sin(b),cos(b))*p.xz;
          float w=6.2832*seed.x,r=(2.+7.*seed.y)*(1.-exp(-1.8*t));vec3 o=at+vec3(cos(w)*r,(3.+8.*seed.z)*(1.-exp(-2.4*t))-1.5*t,sin(w)*r*.8);o.x+=sin(t*2.+seed.z*9.)*.3;o.y=max(o.y,.02+seed.x*.02);
          l=.55+.45*abs(sin(a));c=.5+.5*cos(6.2832*(seed.x+vec3(0.,.33,.67)));c=mix(vec3(1.,.72,.2),mix(vec3(.95,.12,.1),c,step(.55,seed.y)),step(.3,seed.z));
          gl_Position=t<0.||t>life+3.?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(p*min(1.,life+3.-t)+o,1.);}`,
      fragmentShader:`varying vec3 c;varying float l;uniform float light;void main(){gl_FragColor=vec4(c*l*1.1*light,1.);${OUT}}`}))
    this.mesh.frustumCulled=false;this.mesh.visible=false
  }
  pop(x,y,z){this.mesh.visible=true;this.u.at.value.set(x,y,z);this.u.start.value=this.u.time.value}
}
// Both rounds use the same two oil jars. Build them before Stage.warm so the
// first blackout never has to generate the mesh, draw its glyph or link a new
// shader. These instances belong to this scene only, not Stage's shared pool.
export class NightProps{
  constructor(root,strangers){
    const glow=halo('#ffc14a',.86,.38),material=new THREE.MeshStandardMaterial({
      vertexColors:true,emissive:'#ffb43a',emissiveIntensity:.18
    })
    this.jars=new THREE.InstancedMesh(geometry('jar'),material,2)
    this.jars.receiveShadow=true
    this.halos=new THREE.InstancedMesh(glow.geometry,glow.material,2)
    this.halos.renderOrder=glow.renderOrder
    for(let i=0;i<2;i++)this.halos.setColorAt(i,glow.userData.tint)
    for(const mesh of [this.jars,this.halos]){
      mesh.frustumCulled=false;mesh.count=0;mesh.visible=false
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);root.add(mesh)
    }
    this.pose=new THREE.Object3D();this.pose.scale.setScalar(1.55)
    this.glowScale=1.55*glow.scale.x
    this.prime=[this.jars,this.halos,strangers.body,strangers.eyes]
  }
  update(stage,s,t,dark){
    // Stage can defer the one-pixel pass while its first frame is pending.
    // No private positions are used here. A late join skips the warm-up.
    if(this.prime){
      const opening=s.phase==='intro'||s.phase==='play'&&s.act.step==='ready'&&!s.act.night
      if(!opening||stage.primeHidden(this.prime))this.prime=null
    }
    let n=0
    if(dark)for(const item of s.items){
      if(item.kind!=='jar'||n>=2)continue
      const {x,z,id}=item,y=item.y+Math.sin(t*3+id)*.05+.05
      this.pose.position.set(x,y,z);this.pose.rotation.y=t+id;this.pose.updateMatrix()
      this.jars.setMatrixAt(n,this.pose.matrix)
      this.halos.setMatrixAt(n,m4.makeScale(this.glowScale,this.glowScale,this.glowScale).setPosition(x,y,z))
      n++
    }
    this.jars.visible=this.halos.visible=n>0
    this.jars.count=this.halos.count=n
    if(n){uploadUsed(this.jars.instanceMatrix,n);uploadUsed(this.halos.instanceMatrix,n)}
  }
}

// Nameless people in the dark: one shared silhouette and one shared pair of eyes, so
// nothing about a figure tells you who it is. Tracks only smooth the 15 Hz positions.
export class Strangers{
  constructor(){
    const b=new Bin();b.put('b',orb(.5,18),'#ffffff',0,.72,0,{sy:.92});b.put('b',orb(.37,18),'#ffffff',0,1.38,0);b.put('b',orb(.13,10),'#ffffff',0,1.78,0)
    for(const s of [-1,1]){
      b.put('b',new THREE.CapsuleGeometry(.12,.26,4,8),'#ffffff',s*.53,.78,.06,{rz:s*.75});b.put('b',orb(.17,10),'#ffffff',s*.2,.14,.05,{sy:.8})
      b.put('e',orb(.115,14),'#ffe9a8',s*.145,1.42,.29,{sy:1.12,sz:.4});b.put('e',orb(.048,10),'#000000',s*.125,1.41,.345,{sz:.4})
    }
    this.body=new THREE.InstancedMesh(b.geometry('b'),new THREE.ShaderMaterial({transparent:true,uniforms:{show:{value:0}},
      vertexShader:'varying vec3 n,e;varying float y;void main(){y=position.y;n=normalize(normalMatrix*mat3(instanceMatrix)*normal);vec4 m=viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);e=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
      fragmentShader:`varying vec3 n,e;varying float y;uniform float show;void main(){float r=pow(1.-max(0.,dot(normalize(n),e)),3.);gl_FragColor=vec4(vec3(.006,.008,.016)+vec3(.16,.24,.5)*r*.55*smoothstep(-.2,1.,n.y+.4),show*.93);${OUT}}`}),10)
    this.eyes=new THREE.InstancedMesh(b.geometry('e'),new THREE.MeshBasicMaterial({color:new THREE.Color('#ffffff').multiplyScalar(1.5),vertexColors:true,fog:false}),10)
    this.body.frustumCulled=this.eyes.frustumCulled=false;this.tracks=[]
    this.body.count=this.eyes.count=0;this.body.visible=this.eyes.visible=false
  }
  update(list,dt,t,camera){
    const free=new Set(this.tracks)
    if(list){
      const fresh=[]
      for(const [x,z,y] of list){
        let best=null,d=1.6;for(const k of free){const n=Math.hypot(k.tx-x,k.tz-z);if(n<d){d=n;best=k}}
        if(best){free.delete(best);Object.assign(best,{tx:x,tz:z,ty:y||0})}else fresh.push({x,z,y:y||0,tx:x,tz:z,ty:y||0,k:Math.random()*9,show:0})
      }
      for(const k of free)this.tracks.splice(this.tracks.indexOf(k),1);this.tracks.push(...fresh)
    }else this.tracks.length=0
    this.body.material.uniforms.show.value=1;let i=0
    const near=1-Math.exp(-dt*13)
    for(const k of this.tracks.slice(0,10)){
      const speed=Math.hypot(k.tx-k.x,k.tz-k.z);k.x+=(k.tx-k.x)*near;k.z+=(k.tz-k.z)*near;k.y+=(k.ty-k.y)*near
      q.setFromAxisAngle(v.set(0,1,0),Math.atan2(camera.x-k.x,camera.z-k.z)+Math.sin(t*1.3+k.k)*.35)
      const hop=Math.abs(Math.sin(t*11+k.k))*Math.min(.12,speed*.5),blink=Math.pow(Math.abs(Math.sin(t*.9+k.k*3)),.12)*(Math.sin(t*2.1+k.k*7)>.965?.08:1)
      this.body.setMatrixAt(i,m4.compose(v.set(k.x,k.y+hop,k.z),q,s3.set(1,1,1)))
      this.eyes.setMatrixAt(i,m4.compose(v.set(k.x,k.y+hop+1.42*(1-blink),k.z),q,s3.set(1,blink,1)));i++
    }
    this.body.count=this.eyes.count=i;this.body.visible=this.eyes.visible=i>0
    this.body.instanceMatrix.needsUpdate=this.eyes.instanceMatrix.needsUpdate=true
  }
}
export class Threads{
  constructor(){
    const g=new THREE.InstancedBufferGeometry(),n=26,p=[],index=[]
    for(let i=0;i<=n;i++)for(const s of [-1,1])p.push(i/n,s,0)
    for(let i=0;i<n;i++)index.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2)
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(index)
    this.a=new THREE.InstancedBufferAttribute(new Float32Array(40),4);this.b=new THREE.InstancedBufferAttribute(new Float32Array(40),4);g.setAttribute('from',this.a);g.setAttribute('to',this.b);g.instanceCount=0
    this.u={time:{value:0}}
    this.mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,side:THREE.DoubleSide,uniforms:this.u,
      vertexShader:`attribute vec4 from,to;varying vec2 k;varying float grow;
        vec3 at(float u){vec3 p=mix(from.xyz,to.xyz,u);p.y+=4.*u*(1.-u)*(.8+.14*distance(from.xyz,to.xyz));return p;}
        void main(){float u=position.x*min(1.,from.w);vec4 a=viewMatrix*vec4(at(u),1.),b=viewMatrix*vec4(at(u+.02),1.);vec2 d=normalize(b.xy-a.xy+vec2(1e-4));
          float tip=smoothstep(1.,.86,position.x);a.xy+=vec2(-d.y,d.x)*position.y*(position.x>.86?.24*tip/ .86:.055);k=vec2(position.x,position.y);grow=to.w;gl_Position=projectionMatrix*a;}`,
      fragmentShader:`varying vec2 k;varying float grow;uniform float time;void main(){float d=k.x>.86?1.:.62+.38*step(.35,fract(k.x*9.-time*2.4));vec3 c=mix(vec3(1.,.2,.14),vec3(.35,1.,.5),grow);gl_FragColor=vec4(c*(1.5+.5*d)*(1.-.35*k.y*k.y),d*.95);${OUT}}`}))
    this.mesh.frustumCulled=false;this.mesh.renderOrder=5
  }
  update(votes,heads,age,t,good){
    this.u.time.value=t;let i=0
    for(const [id,to] of votes||[]){
      const p=heads.get(id),w=heads.get(to);if(!p||!w||i>9)continue
      const k=Math.max(0,Math.min(1,(age-i*.09)*2.6));if(!k)continue
      this.a.setXYZW(i,p.x,p.y+1.5,p.z,k);this.b.setXYZW(i,w.x,w.y+2,w.z,good?.has(to)?1:0);i++
    }
    this.mesh.geometry.instanceCount=i;this.mesh.visible=i>0;this.a.needsUpdate=this.b.needsUpdate=true
  }
}
