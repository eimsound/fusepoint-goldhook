// Snowfall and distant fireworks. Both are animated entirely in the vertex shader:
// one draw call each and no per-frame buffer uploads.
import * as THREE from '../../vendor/three.js'

const quad=n=>{
  const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3])
  g.instanceCount=n;return g
}
export class Snowfall{
  // `area` is the size of the box that follows the camera.
  constructor(scene,{count=900,area=34,height=17,wind=.9,size=.04}={}){
    const g=quad(count),seed=new Float32Array(count*4);for(let i=0;i<seed.length;i++)seed[i]=Math.random()
    g.setAttribute('seed',new THREE.InstancedBufferAttribute(seed,4))
    this.mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,
      uniforms:{time:{value:0},eye:{value:new THREE.Vector3()},box:{value:new THREE.Vector3(area,height,area)},wind:{value:wind},size:{value:size},amount:{value:1},tone:{value:new THREE.Color('#dfe9ff')}},
      vertexShader:`attribute vec4 seed;uniform float time,wind,size,amount;uniform vec3 eye,box;varying vec2 q;varying float a;
        void main(){q=position.xy;float fall=1.1+seed.w*1.3;
          vec3 p=seed.xyz*box;p.y-=time*fall;p.x+=time*wind*(.5+seed.w)+sin(time*1.3+seed.w*40.)*.35;p.z+=cos(time*1.1+seed.x*40.)*.35;
          p=mod(p-eye+box*.5,box)-box*.5+eye;
          vec4 m=viewMatrix*vec4(p,1.);float d=-m.z;
          float s=size*(.55+seed.w*.9);s=max(s,d*.0011);
          a=step(seed.y,amount)*smoothstep(2.,5.5,d)*(1.-smoothstep(box.x*.36,box.x*.5,d))*(.55+.45*seed.w);
          m.xy+=position.xy*s;gl_Position=projectionMatrix*m;}`,
      fragmentShader:`varying vec2 q;varying float a;uniform vec3 tone;void main(){float d=dot(q,q);gl_FragColor=vec4(tone,a*smoothstep(1.,.1,d));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}))
    this.mesh.frustumCulled=false;this.mesh.renderOrder=20;scene.add(this.mesh)
  }
  set amount(v){this.mesh.material.uniforms.amount.value=v}
  set wind(v){this.mesh.material.uniforms.wind.value=v}
  update(dt,camera){const u=this.mesh.material.uniforms;u.time.value+=dt;camera.getWorldDirection(u.eye.value).multiplyScalar(u.box.value.x*.42).add(camera.position)}
  dispose(){this.mesh.geometry.dispose();this.mesh.material.dispose();this.mesh.removeFromParent()}
}

const SHELLS=6,EACH=150,GRAVITY=2.4
const PALETTE=[['#ff5a3c','#ffd27a'],['#ffcf4a','#fff3c4'],['#ff6fb0','#ffd6ea'],['#54e0b0','#d9fff0'],['#6fb4ff','#e0f0ff'],['#c78bff','#ffe0ff']]
export class Fireworks{
  // `rate` is shells per second. `launch` fires one by hand at a world position.
  constructor(scene,{rate=.5,radius=60,height=[22,36],arc=null}={}){
    Object.assign(this,{rate,radius,height,arc,next:.6,i:0,time:0})
    const g=quad(SHELLS*EACH),dir=new Float32Array(SHELLS*EACH*4),id=new Float32Array(SHELLS*EACH*2)
    for(let i=0;i<SHELLS*EACH;i++){
      const k=i%EACH,y=1-2*(k+.5)/EACH,r=Math.sqrt(1-y*y),a=k*2.39996
      dir.set([Math.cos(a)*r,y,Math.sin(a)*r,Math.random()],i*4);id.set([Math.floor(i/EACH),k%3===0?1:0],i*2)
    }
    g.setAttribute('dir',new THREE.InstancedBufferAttribute(dir,4));g.setAttribute('id',new THREE.InstancedBufferAttribute(id,2))
    this.shell=Array.from({length:SHELLS},()=>new THREE.Vector4(0,0,0,-99));this.look=Array.from({length:SHELLS},()=>new THREE.Vector4(1,0,0,0))
    this.tone=Array.from({length:SHELLS*2},()=>new THREE.Color())
    this.mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      uniforms:{time:{value:0},shell:{value:this.shell},look:{value:this.look},tone:{value:this.tone}},
      vertexShader:`attribute vec4 dir;attribute vec2 id;uniform float time;uniform vec4 shell[${SHELLS}];uniform vec4 look[${SHELLS}];uniform vec3 tone[${SHELLS*2}];varying vec2 q;varying vec3 c;
        void main(){int i=int(id.x);vec4 s=shell[i],k=look[i];float t=time-s.w;q=position.xy;c=vec3(0.);
          vec3 d=dir.xyz;if(k.y>.5&&k.y<1.5)d=normalize(d*vec3(1.,.08,1.));if(k.y>1.5){float a=atan(d.y,d.x);d=vec3(cos(a),sin(a),d.z*.15)*(.72+.28*cos(a*5.));}
          float life=1.5+dir.w*.9+k.z,rise=.9;vec3 p,v;float w;
          if(t<0.||t>life+rise){gl_Position=vec4(2.,2.,2.,1.);return;}
          if(t<rise){float r=t/rise;p=s.xyz-vec3(0.,(1.-r)*(1.-r)*s.y*.8,0.)-vec3(0.,dir.w*2.2*(1.-r),0.);v=vec3(0.,1.,0.);w=.09*(1.-dir.w*.6);c=vec3(2.4,1.5,.7)*(1.-dir.w)*.6*step(.5,id.y);}
          else{float b=t-rise,e=1.-exp(-b*2.6);p=s.xyz+d*k.x*e*(.86+.14*dir.w)-vec3(0.,${GRAVITY.toFixed(1)}*b*b*(.5+k.z*.35),0.);v=d*exp(-b*2.6)*k.x*2.6-vec3(0.,${(GRAVITY*2).toFixed(1)}*b*.6,0.);
            float f=1.-b/life;w=.17*(.4+.6*f);float tw=b>life*.45?.35+.65*step(.45,fract(sin(dir.w*91.+floor(time*14.))*437.)):1.;
            c=mix(tone[i*2],tone[i*2+1],id.y)*f*f*3.4*tw+vec3(3.,2.8,2.4)*exp(-b*9.);}
          vec4 m=viewMatrix*vec4(p,1.),n=viewMatrix*vec4(v,0.);vec2 u=length(n.xy)>.001?normalize(n.xy):vec2(0.,1.);float L=min(length(n.xy)*.055,1.4);
          float z=max(1.,-m.z*.02);m.xy+=(u*position.y*(w*z+L)+vec2(u.y,-u.x)*position.x*w*z);gl_Position=projectionMatrix*m;}`,
      fragmentShader:`varying vec2 q;varying vec3 c;void main(){float d=1.-smoothstep(0.,1.,length(q));gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb*=d*d*min(1.,max(c.r,max(c.g,c.b))*6.);
      }`}))
    this.mesh.frustumCulled=false;this.mesh.renderOrder=21;scene.add(this.mesh)
    this.flash=0;this.flashColor=new THREE.Color()
  }
  launch(x,y,z,scale=1,style=Math.floor(Math.random()*3),color=Math.floor(Math.random()*PALETTE.length)){
    const i=this.i++%SHELLS;this.shell[i].set(x,y,z,this.time);this.look[i].set((6+Math.random()*4)*scale,style,style===0&&Math.random()<.3?1.1:0,0)
    PALETTE[color%PALETTE.length].forEach((c,k)=>this.tone[i*2+k].set(c))
    this.pending=[...(this.pending||[]),[this.time+.9,i*2]]
  }
  update(dt,camera){
    this.time+=dt;this.mesh.material.uniforms.time.value=this.time;this.flash=Math.max(0,this.flash-dt*2.2)
    for(const p of this.pending||[])if(this.time>=p[0]){this.flash=1;this.flashColor.copy(this.tone[p[1]]);p.done=true}
    if(this.pending)this.pending=this.pending.filter(p=>!p.done)
    if(!this.rate||(this.next-=dt)>0)return
    this.next=(.5+Math.random())/this.rate
    const base=this.arc??Math.atan2(-camera.matrixWorld.elements[10],-camera.matrixWorld.elements[8]),a=base+(Math.random()-.5)*1.5,r=this.radius*(.8+Math.random()*.5)
    this.launch(camera.position.x+Math.cos(a)*r,this.height[0]+Math.random()*(this.height[1]-this.height[0]),camera.position.z+Math.sin(a)*r,1.1)
  }
  dispose(){this.mesh.geometry.dispose();this.mesh.material.dispose();this.mesh.removeFromParent()}
}
