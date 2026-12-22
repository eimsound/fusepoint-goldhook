// Everything that glows, smokes, warns or flies apart in the nian act.
// Particles live entirely on the GPU: the CPU only writes their birth.
import * as THREE from '../../../../vendor/three.js'
import {NOISE,material} from '../../../kit/materials.js'
import {Parts} from './sculpt.js'

const TAU=Math.PI*2,rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a)
const hues=new Map(),hue=c=>{if(!hues.has(c))hues.set(c,new THREE.Color(c));return hues.get(c)}
export class Cloud{
  constructor(scene,max,soft){
    this.max=max;this.i=0;this.time=0;this.from=-1;this.count=0
    const g=this.geo=new THREE.BufferGeometry()
    this.a={};for(const [k,n] of [['position',3],['vel',3],['tint',3],['life',4],['more',2]]){const a=new THREE.BufferAttribute(new Float32Array(max*n),n);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a);this.a[k]=a}
    this.a.life.array.fill(-99)
    this.mesh=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:soft?THREE.NormalBlending:THREE.AdditiveBlending,uniforms:{time:{value:0},h:{value:700},lit:{value:new THREE.Color('#5a6690')}},
      vertexShader:`attribute vec3 vel,tint;attribute vec4 life;attribute vec2 more;uniform float time,h;varying vec3 c;varying float k,seed;
        void main(){float a=time-life.x;k=a/life.y;seed=fract(life.x*7.31+position.x*3.7+vel.z);c=tint;
          if(k<0.||k>1.){gl_Position=vec4(3.,3.,3.,1.);gl_PointSize=0.;return;}
          float d=more.x;vec3 p=position+vel*(1.-exp(-d*a))/d;p.y-=.5*life.w*a*a/(1.+d*a*.5);p.y=max(p.y,.05);
          ${soft?'p.x+=sin(a*1.3+seed*20.)*.12*a;':''}
          vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;
          gl_PointSize=min(${soft?'340.':'150.'},life.z*(1.+more.y*k)*h/max(.4,-m.z));}`,
      fragmentShader:soft?`varying vec3 c;varying float k,seed;uniform vec3 lit;${NOISE}
        void main(){vec2 q=gl_PointCoord*2.-1.;float d=length(q),n=fbm(vec3(q*1.7,seed*37.+k*1.2));
          float a=smoothstep(1.,.25,d+n*.75-.2)*smoothstep(0.,.1,k)*(1.-k)*(1.-k);if(a<.01)discard;
          float light=.55+.6*n-q.y*.35;gl_FragColor=vec4(c*light,a*.72);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`:`varying vec3 c;varying float k,seed;
        void main(){float d=length(gl_PointCoord-.5)*2.;float core=smoothstep(.5,0.,d),f=1.-k;
          float spark=smoothstep(1.,0.,d)*.55+core*1.3;gl_FragColor=vec4(mix(c,vec3(dot(c,vec3(.4))),core*.35*f)*spark*f*(.75+.25*sin(seed*90.+k*60.)),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`}))
    this.mesh.frustumCulled=false;this.mesh.renderOrder=soft?4:5;scene.add(this.mesh)
  }
  // delay lets one call describe a whole sequence.
  emit(x,y,z,vx,vy,vz,color,power,life,size,{gravity=0,drag=1.2,grow=0,delay=0}={}){
    const i=this.i,a=this.a,c=typeof color==='string'?hue(color):color;this.i=(i+1)%this.max
    a.position.setXYZ(i,x,y,z);a.vel.setXYZ(i,vx,vy,vz);a.tint.setXYZ(i,c.r*power,c.g*power,c.b*power);a.life.setXYZW(i,this.time+delay,life,size,gravity);a.more.setXY(i,drag,grow)
    if(this.from<0)this.from=i
    this.count++
  }
  update(dt,h){
    this.time+=dt;this.mesh.material.uniforms.time.value=this.time;this.mesh.material.uniforms.h.value=h
    if(!this.count)return
    for(const a of Object.values(this.a)){
      a.clearUpdateRanges()
      if(this.count<this.max){const end=this.from+this.count;a.addUpdateRange(this.from*a.itemSize,(Math.min(end,this.max)-this.from)*a.itemSize);if(end>this.max)a.addUpdateRange(0,(end-this.max)*a.itemSize)}
      a.needsUpdate=true
    }
    this.count=0;this.from=-1
  }
  dispose(){this.geo.dispose();this.mesh.material.dispose();this.mesh.removeFromParent()}
}

const FESTIVE=[['#ff4a3a','#ffd27a'],['#ffc23d','#fff0c0'],['#5ad1ff','#e6fbff'],['#ff6fb8','#ffe0f0'],['#7dff8a','#f3ffd0'],['#c58bff','#ffd9ff']]
export class Effects{
  constructor(scene,quality){
    this.k={high:1,medium:.6,low:.35}[quality];this.fire=new Cloud(scene,Math.round(5200*this.k),false);this.smoke=new Cloud(scene,Math.round(620*this.k),true)
    this.flash=0;this.flashColor=new THREE.Color('#ffd9a0');this.shells=[]
  }
  n(n){return Math.max(1,Math.round(n*this.k))}
  spark(x,y,z,n,speed,colors,{up=0,life=.6,size=.2,power=2.4,gravity=9,drag=1.4,spread=.2}={}){
    for(let i=this.n(n);i--;){const a=rnd(TAU),e=Math.acos(rnd(-1,1)),s=speed*rnd(.35,1);this.fire.emit(x+rnd(-spread,spread),y+rnd(-spread,spread),z+rnd(-spread,spread),Math.sin(e)*Math.cos(a)*s,Math.cos(e)*s+up,Math.sin(e)*Math.sin(a)*s,colors[i%colors.length],power,life*rnd(.5,1.2),size*rnd(.5,1.3),{gravity,drag})}
  }
  puff(x,y,z,n,speed,color,{up=1,life=1.2,size=1,grow=1.6,spread=.4,drag=1.8,delay=0}={}){
    for(let i=this.n(n);i--;){const a=rnd(TAU),s=speed*rnd(.4,1);this.smoke.emit(x+rnd(-spread,spread),y+rnd(0,spread),z+rnd(-spread,spread),Math.cos(a)*s,up*rnd(.4,1.2),Math.sin(a)*s,color,1,life*rnd(.7,1.3),size*rnd(.7,1.3),{drag,grow,delay})}
  }
  // A ring of dust racing outwards, used for pounds and landings.
  skirt(x,z,r,speed,n,color='#c9d6ec',size=1.1){for(let i=this.n(n);i--;){const a=i/this.n(n)*TAU+rnd(.2);this.smoke.emit(x+Math.cos(a)*r,.25,z+Math.sin(a)*r,Math.cos(a)*speed,rnd(.6,2.2),Math.sin(a)*speed,color,1,rnd(.6,1.1),size*rnd(.7,1.3),{drag:2.6,grow:1.5})}}
  confetti(x,y,z,n,speed){for(let i=this.n(n);i--;){const a=rnd(TAU);this.fire.emit(x,y,z,Math.cos(a)*rnd(speed),rnd(2,speed),Math.sin(a)*rnd(speed),i%4?'#ff2a20':'#ffc64a',.75,rnd(1,2.2),.09,{gravity:3.5,drag:2.4})}}
  blast(x,y,z,s=1){
    this.spark(x,y,z,70*s,13*s,['#ffe9a8','#ff9a3a','#ff4a24'],{up:3,life:.7,size:.28*s,power:3});this.spark(x,y,z,10,2*s,['#fff3cc'],{life:.22,size:2.1*s,power:2.2,gravity:0})
    this.puff(x,y,z,9*s,3.4*s,'#4a3a44',{up:2.6*s,life:1.4,size:1.3*s,grow:1.7});this.light('#ffb060',.5*s)
  }
  light(color,n){this.flash=Math.min(1.6,Math.max(this.flash,n));this.flashColor.copy(hue(color))}
  // Sky fireworks: a climbing tail, then a flower. kind picks the silhouette.
  firework(x,z,h,{kind=['ball','willow','ring','double'][Math.floor(rnd(4))],size=1,delay=0,from=[x,2,z],colors}={}){
    const pair=colors||FESTIVE[Math.floor(rnd(FESTIVE.length))],climb=rnd(.7,1)
    for(let i=0;i<this.n(26);i++){const t=i/this.n(26),q=1-(1-t)*(1-t);this.fire.emit(from[0]+(x-from[0])*q+rnd(-.1,.1),from[1]+(h-from[1])*q,from[2]+(z-from[2])*q+rnd(-.1,.1),rnd(-.4,.4),rnd(-1,.2),rnd(-.4,.4),'#ffcf80',2,rnd(.4,.8),.42*size,{gravity:2,delay:delay+t*climb})}
    this.shells.push({t:delay+climb,x,z,h,kind,size,pair})
  }
  bloom({x,z,h,kind,size,pair}){
    const n=this.n(kind==='willow'?170:kind==='ring'?90:210),tilt=rnd(-.5,.5)
    for(let i=0;i<n;i++){
      const g=i*2.39996,e=Math.acos(1-2*(i+.5)/n),inner=kind==='double'&&i%3===0,s=(inner?6:12.5)*size*rnd(.93,1.05);let vx=Math.sin(e)*Math.cos(g)*s,vy=Math.cos(e)*s,vz=Math.sin(e)*Math.sin(g)*s
      if(kind==='ring'){const a=i/n*TAU;vx=Math.cos(a)*13*size;vz=Math.sin(a)*13*size;vy=Math.sin(a+tilt)*5*size}
      this.fire.emit(x,h,z,vx,vy,vz,inner?pair[1]:kind==='willow'?'#ffc466':pair[i%5?0:1],kind==='willow'?2.1:2.8,(kind==='willow'?2.7:1.7)*rnd(.75,1.15),(kind==='willow'?.4:.58)*size,{gravity:kind==='willow'?5:2.6,drag:kind==='willow'?1.5:1.9})
    }
    this.fire.emit(x,h,z,0,0,0,pair[1],3,.3,9*size,{});this.light(pair[0],.75*size)
  }
  update(dt,h){
    this.shells=this.shells.filter(s=>{if((s.t-=dt)>0)return true;this.bloom(s);this.onBloom?.(s);return false})
    this.flash=Math.max(0,this.flash-dt*2.2);this.fire.update(dt,h);this.smoke.update(dt,h)
  }
  dispose(){this.fire.dispose();this.smoke.dispose()}
}

// ── Ground warnings: one instanced quad, one draw call ──
export const MARK={circle:0,lane:1,cone:2,wave:3,burn:4,revive:5,shade:6,zone:7,crack:8}
const MARKS=30
export class Marks{
  constructor(scene){
    const g=new THREE.PlaneGeometry(1,1,18,18);g.rotateX(-Math.PI/2);this.data=new THREE.InstancedBufferAttribute(new Float32Array(MARKS*4),4);this.data.setUsage(THREE.DynamicDrawUsage);g.setAttribute('info',this.data)
    this.mesh=new THREE.InstancedMesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{time:{value:0},own:{value:0}},polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
      vertexShader:`attribute vec4 info;varying vec4 f;varying vec2 q;varying vec2 s;
        void main(){f=info;q=vec2(position.x,-position.z)*2.;vec4 w=instanceMatrix*vec4(position,1.);s=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz))*.5;
          w.y+=.06+step(max(abs(w.x),abs(w.z)),3.78)*.31;gl_Position=projectionMatrix*viewMatrix*modelMatrix*w;}`,
      fragmentShader:`varying vec4 f;varying vec2 q,s;uniform float time,own;${NOISE}
        void main(){float d=length(q),a=0.,k=f.y,add=1.;vec3 c=mix(vec3(1.,.13,.05),vec3(1.,.66,.16),own);int type=int(f.x+.5);float an=atan(q.y,q.x);
          if(d>1.&&type!=1&&type!=7)discard;
          if(type==0){float edge=smoothstep(.09/s.x*3.,0.,abs(d-.96))*1.5,fill=smoothstep(k+.02,k-.02,d)*.42;a=edge+fill+.14+.25*step(.5,fract(an*2.546+time*.6))*smoothstep(.84,.86,d)*smoothstep(.93,.91,d);}
          else if(type==1){float x=q.x*.5+.5,m=x*s.x*2.;float side=smoothstep(.12,0.,(1.-abs(q.y))*s.y)*1.2;float arrow=step(.5,fract(m*.42-abs(q.y)*s.y*.42-time*2.6));
            a=(side+arrow*.4+.13+step(x,k)*.3)*smoothstep(1.,.82,x)*smoothstep(.02,.1,x);}
          else if(type==2){float in_=smoothstep(1.265,1.235,abs(an));float w=step(.6,fract(d*4.-time*3.4));a=in_*(smoothstep(.05,0.,abs(d-.97))+.16+w*.24+step(d,k)*.26)+smoothstep(.05,.0,abs(abs(an)-1.24))*.6*step(.1,d);}
          else if(type==3){float w=smoothstep(.16,.0,abs(d-.88)),n=vnoise(vec3(q*9.,time*5.));a=w*(1.1+n)*k;c=mix(vec3(1.,.5,.15),vec3(1.,.95,.75),w);}
          else if(type==4){float n=fbm(vec3(q*3.2,time*1.7)),e=1.-d+n*.5-.28;a=smoothstep(0.,.35,e)*k;c=mix(vec3(1.,.16,.02),vec3(1.,.8,.25),smoothstep(.2,.7,e))*1.5;}
          else if(type==5){float ring=smoothstep(.09,.05,abs(d-.86)),arc=step(fract(an/6.2832+.75),k);c=mix(vec3(.3,.75,1.),vec3(1.,.86,.4),arc);a=ring*(.45+arc*1.1)+smoothstep(1.,.1,d)*.2*(.7+.3*sin(time*4.));}
          else if(type==6){gl_FragColor=vec4(0.,0.,0.,smoothstep(1.,.2,d)*.55*f.w);return;}
          else if(type==7){float b=max(abs(q.x),abs(q.y));c=vec3(1.,.72,.25);a=smoothstep(.05,.02,abs(b-.95))*step(.35,fract((abs(q.x)>abs(q.y)?q.y:q.x)*5.+time*.8))*.9+smoothstep(.5,1.,b)*step(b,.95)*.16;}
          else{float n=abs(sin(an*5.5+vnoise(vec3(q*3.,2.))*7.)),cr=smoothstep(.16*(1.-d)+.02,.0,n*d*.42)*smoothstep(1.,.55,d+vnoise(vec3(an*3.,1.,1.))*.3);
            float heat=max(0.,1.-k*1.6);gl_FragColor=vec4(vec3(1.,.32,.06)*cr*heat*2.2,(cr*.85+smoothstep(1.,.0,d)*.38)*(1.-k)*f.w);return;}
          a*=f.w;gl_FragColor=vec4(c*a*1.15,min(.62,a*.5));}`}),MARKS)
    this.mesh.frustumCulled=false;this.mesh.renderOrder=2;scene.add(this.mesh);this.m=new THREE.Object3D();this.n=0
  }
  begin(time,own){this.n=0;this.mesh.material.uniforms.time.value=time;this.mesh.material.uniforms.own.value=own?1:0}
  add(type,x,z,w,d,{turn=0,k=0,alpha=1}={}){
    if(this.n>=MARKS)return
    const o=this.m;o.position.set(x,0,z);o.rotation.y=-turn;o.scale.set(w,1,d);o.updateMatrix();this.mesh.setMatrixAt(this.n,o.matrix);this.data.setXYZW(this.n++,type,k,0,alpha)
  }
  end(){this.mesh.count=this.n;this.mesh.instanceMatrix.needsUpdate=this.data.needsUpdate=true}
  dispose(){this.mesh.geometry.dispose();this.mesh.material.dispose();this.mesh.dispose();this.mesh.removeFromParent()}
}

// ── The shrinking firecracker ring ──
const POSTS=26,CRACKERS=330
export class Ring{
  constructor(scene,fx){
    this.fx=fx;this.group=new THREE.Group();scene.add(this.group);this.o=new THREE.Object3D();this.r=-1
    const post=new Parts().add(new THREE.CylinderGeometry(.055,.075,1.95,7),'#6e1714',{at:[0,.97,0]}).add(new THREE.SphereGeometry(.11,9,7),'#f0b340',{at:[0,2,0]}).add(new THREE.CylinderGeometry(.2,.26,.16,8),'#6b6d78',{at:[0,.08,0]}).add(new THREE.ConeGeometry(.17,.62,3,1),'#d8231c',{at:[.2,1.78,0],turn:[0,0,-1.57],scale:[1,1,.2]}).build()
    const one=new Parts();for(const k of [1,-1])one.add(new THREE.CylinderGeometry(.055,.055,.3,6),'#e0201c',{at:[0,-.16,.08*k],turn:[.5*k,0,0]}).add(new THREE.CylinderGeometry(.058,.058,.05,6),'#f3bd4b',{at:[0,-.05,.022*k],turn:[.5*k,0,0]})
    const mat=material('lacquer',{color:'#ffffff',wear:'#3b0a0a',vertexColors:true,rough:.45,snow:.25})
    this.posts=new THREE.InstancedMesh(post,mat,POSTS);this.crackers=new THREE.InstancedMesh(one.build(),mat,CRACKERS);for(const m of [this.posts,this.crackers]){m.castShadow=m===this.posts;m.frustumCulled=false;this.group.add(m)}
    this.band=new THREE.Mesh(new THREE.PlaneGeometry(120,120),new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{time:{value:0},r:{value:24},to:{value:24},hot:{value:0}},
      vertexShader:'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 q;uniform float time,r,to,hot;${NOISE}
        void main(){float d=length(q),a=atan(q.y,q.x);float n=fbm(vec3(q*.55,time*.5)),e=d-r;vec3 c=vec3(0.);float o=0.;
          if(e>-.4){float veil=smoothstep(-.1,3.5,e)*smoothstep(48.,30.,d),ember=smoothstep(.56,.72,n);c+=vec3(1.,.13,.04)*veil*(.13+ember*.55);o+=veil*.3;}
          float line=exp(-abs(e)*2.6)*(.75+.6*vnoise(vec3(q*2.4,time*4.)));c+=vec3(1.,.38,.08)*line*(.9+hot*.8);
          if(r-to>.3){float w=smoothstep(.16,.05,abs(d-to))*step(.4,fract(a*to*.32+time*.4));c+=vec3(1.,.93,.6)*w*1.1;c+=vec3(1.,.2,.05)*step(to,d)*step(d,r)*.075*(1.+sin(time*7.));}
          gl_FragColor=vec4(c,o);}`}))
    this.band.rotation.x=-Math.PI/2;this.band.position.y=.045;this.band.renderOrder=1;this.group.add(this.band)
  }
  at(i,f){const a=(i+f)/POSTS*TAU;return [Math.cos(a)*this.r,1.86-Math.sin(f*Math.PI)*.62,Math.sin(a)*this.r,a]}
  update(r,to,time,dt,hot,loud){
    const u=this.band.material.uniforms;u.time.value=time;u.r.value=r;u.to.value=to;u.hot.value=hot
    if(Math.abs(r-this.r)>.004){
      this.r=r;const o=this.o
      for(let i=0;i<POSTS;i++){const a=i/POSTS*TAU;o.position.set(Math.cos(a)*r,0,Math.sin(a)*r);o.rotation.set(0,-a,0);o.scale.setScalar(1);o.updateMatrix();this.posts.setMatrixAt(i,o.matrix)}
      const per=Math.max(5,Math.min(Math.floor(CRACKERS/POSTS),Math.round(TAU*r/POSTS/.36)));this.n=per*POSTS
      for(let i=0;i<this.n;i++){const f=(i%per+.5)/per,[x,y,z,a]=this.at(Math.floor(i/per),f);o.position.set(x,y,z);o.rotation.set(Math.sin(i*7)*.3,-a+Math.sin(i*3)*.5,Math.cos(i*5)*.25);o.scale.setScalar(1.12);o.updateMatrix();this.crackers.setMatrixAt(i,o.matrix)}
      this.crackers.count=this.n;this.posts.instanceMatrix.needsUpdate=this.crackers.instanceMatrix.needsUpdate=true
    }
    // Crackers pop all the way round; the crackle gets denser while it closes in.
    this.pop=(this.pop||0)+dt*(9+hot*16)
    while(this.pop>1){
      this.pop--;const [x,y,z]=this.at(Math.floor(rnd(POSTS)),rnd());this.fx.spark(x,y-.2,z,7,4.5,['#fff1b8','#ffb648'],{life:.28,size:.26,power:3.2});this.fx.fire.emit(x,y-.2,z,0,0,0,'#ffe2a0',2.6,.09,1.5,{})
      if(Math.random()<.5)this.fx.puff(x,y,z,1,.4,'#7d7f92',{up:.7,life:1.7,size:.75});this.fx.confetti(x,y,z,3,2.6);loud?.(x,z)
    }
  }
  dispose(){for(const m of [this.posts,this.crackers]){m.geometry.dispose();m.dispose()}this.band.geometry.dispose();this.band.material.dispose();this.group.removeFromParent()}
}

// ── Splinters: a pooled set of tumbling chunks ──
const CHIPS=90
export class Debris{
  constructor(scene){
    this.mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),material('wood',{color:'#ffffff',wear:'#2a1510',scale:6}),CHIPS);this.mesh.castShadow=true;this.mesh.frustumCulled=false;this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.o=new THREE.Object3D();this.o.scale.setScalar(0);this.o.updateMatrix();for(let i=0;i<CHIPS;i++){this.mesh.setMatrixAt(i,this.o.matrix);this.mesh.setColorAt(i,hue('#ffffff'))}
    this.list=[];this.i=0;scene.add(this.mesh)
  }
  burst(x,y,z,n,colors,force=8){
    for(let i=0;i<n;i++){const a=rnd(TAU),s=rnd(.3,1)*force;this.list[this.i]={x:x+rnd(-.8,.8),y:y+rnd(-.4,.9),z:z+rnd(-.8,.8),vx:Math.cos(a)*s,vy:rnd(4,11),vz:Math.sin(a)*s,rx:rnd(6),ry:rnd(6),w:rnd(-11,11),q:rnd(-11,11),t:0,life:rnd(1.5,2.6),s:[rnd(.1,.7),rnd(.06,.16),rnd(.08,.3)]};this.mesh.setColorAt(this.i,hue(colors[i%colors.length]));this.i=(this.i+1)%CHIPS}
    this.mesh.instanceColor.needsUpdate=true
  }
  update(dt){
    let any=false
    this.list.forEach((p,i)=>{
      if(!p)return
      any=true;p.t+=dt;p.vy-=24*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt
      if(p.y<.08){p.y=.08;if(p.vy<-3){p.vy*=-.35;p.w*=.5}else{p.vy=0;p.w=p.q=0}p.vx*=.6;p.vz*=.6}
      p.rx+=p.w*dt;p.ry+=p.q*dt;const k=Math.min(1,(p.life-p.t)*3);this.o.position.set(p.x,p.y,p.z);this.o.rotation.set(p.rx,p.ry,0);this.o.scale.set(p.s[0],p.s[1],p.s[2]).multiplyScalar(Math.max(0,k));this.o.updateMatrix();this.mesh.setMatrixAt(i,this.o.matrix)
      if(k<=0)this.list[i]=null
    })
    if(any)this.mesh.instanceMatrix.needsUpdate=true
  }
  dispose(){this.mesh.geometry.dispose();this.mesh.dispose();this.mesh.removeFromParent()}
}

// ── Snowfall that follows the camera ──
export class Snow{
  constructor(scene,quality){
    const n={high:1500,medium:800,low:350}[quality],p=new Float32Array(n*3);for(let i=0;i<p.length;i++)p[i]=Math.random()
    this.geo=new THREE.BufferGeometry();this.geo.setAttribute('position',new THREE.BufferAttribute(p,3))
    this.mesh=new THREE.Points(this.geo,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0},h:{value:700},eye:{value:new THREE.Vector3()},gust:{value:0}},
      vertexShader:`uniform float time,h,gust;uniform vec3 eye;varying float a;void main(){vec3 box=vec3(44.,20.,44.);vec3 v=vec3(.9+gust,-1.6-position.x*1.3,.35);
        vec3 p=position*box+v*time+vec3(sin(time*.8+position.y*40.),0.,cos(time*.6+position.x*40.))*.5;p=mod(p-eye,box)-box*.5+eye;p.y=mod(p.y,box.y);
        vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(14.,(.05+position.z*.06)*h/max(.5,-m.z));a=smoothstep(26.,8.,-m.z)*smoothstep(.6,2.,-m.z);}`,
      fragmentShader:'varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.86,.92,1.),smoothstep(1.,.2,d)*a*.8);}'}))
    this.mesh.frustumCulled=false;this.mesh.renderOrder=6;scene.add(this.mesh)
  }
  update(time,h,eye,gust){const u=this.mesh.material.uniforms;u.time.value=time;u.h.value=h;u.eye.value.copy(eye);u.gust.value=gust}
  dispose(){this.geo.dispose();this.mesh.material.dispose();this.mesh.removeFromParent()}
}

// ── Lightning for the transformation ──
export class Bolts{
  constructor(scene){
    this.geo=new THREE.BufferGeometry();this.pos=new THREE.BufferAttribute(new Float32Array(3*6*16*5),3);this.pos.setUsage(THREE.DynamicDrawUsage);this.geo.setAttribute('position',this.pos)
    this.mesh=new THREE.Mesh(this.geo,new THREE.MeshBasicMaterial({color:new THREE.Color('#ff8a5a').multiplyScalar(4),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));this.mesh.frustumCulled=false;this.mesh.visible=false;scene.add(this.mesh);this.t=0
  }
  strike(x,y,z,n=4){
    let i=0;const put=(a,b,w)=>{for(const [p,s] of [[a,-1],[a,1],[b,1],[a,-1],[b,1],[b,-1]])this.pos.setXYZ(i++,p[0]+w*s,p[1],p[2]+w*s*.6)}
    for(let k=0;k<n;k++){const a=rnd(TAU),far=rnd(2,7);let p=[x+Math.cos(a)*far,rnd(11,17),z+Math.sin(a)*far];const steps=15;for(let j=1;j<=steps;j++){const t=j/steps,q=[p[0]+(x-p[0])*t*.45+rnd(-.7,.7)*(1-t),p[1]+(y-p[1])*(j===steps?1:t*.38),p[2]+(z-p[2])*t*.45+rnd(-.7,.7)*(1-t)];put(p,q,.05+.05*(1-t));p=q}}
    this.geo.setDrawRange(0,i);this.pos.needsUpdate=true;this.t=.16;this.mesh.visible=true
  }
  update(dt){if(this.t>0){this.t-=dt;this.mesh.material.opacity=Math.random()*.6+.4;this.mesh.visible=this.t>0}}
  dispose(){this.geo.dispose();this.mesh.material.dispose();this.mesh.removeFromParent()}
}
