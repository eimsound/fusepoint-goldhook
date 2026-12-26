// Everything that glows, smokes, warns or flies apart in the nian act.
// Particles live entirely on the GPU: the CPU only writes their birth.
import * as THREE from '../../../../vendor/three.js'
import {ensureKitNoise,KIT,material} from '../../../kit/materials.js'
import {Parts} from './sculpt.js'
import {commitInstances,uploadUsed} from '../../../kit/buffer.js'

const NOISE=`uniform highp sampler3D emberNoise;
float fbm(vec3 p){return texture(emberNoise,p*.16).r;}
float vnoise(vec3 p){return texture(emberNoise,p*.16).g;}`
const TAU=Math.PI*2,rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a)
const hues=new Map(),hue=c=>{if(!hues.has(c))hues.set(c,new THREE.Color(c));return hues.get(c)}
// Light that is added must stay black where it is black. The shared film curve
// lifts shadows, so without post-processing glow gets its own shoulder.
export const GLOW=`
#ifdef TONE_MAPPING
gl_FragColor.rgb=1.-exp(-gl_FragColor.rgb*.75);
#endif
`
export class Cloud{
  constructor(scene,max,soft){
    ensureKitNoise();this.until=0;this.max=max;this.i=0;this.time=0;this.from=-1;this.count=0
    const g=this.geo=new THREE.BufferGeometry()
    this.a={};for(const [k,n] of [['position',3],['vel',3],['tint',3],['life',4],['more',2]]){const a=new THREE.BufferAttribute(new Float32Array(max*n),n);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a);this.a[k]=a}
    this.a.life.array.fill(-99);g.setDrawRange(0,0)
    this.mesh=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:soft?THREE.NormalBlending:THREE.AdditiveBlending,uniforms:{emberNoise:KIT.noise,time:{value:0},h:{value:700},lit:{value:new THREE.Color('#5a6690')}},
      vertexShader:`attribute vec3 vel,tint;attribute vec4 life;attribute vec2 more;uniform float time,h;varying vec3 c;varying float k,seed;
        void main(){float a=time-life.x;k=a/life.y;seed=fract(life.x*7.31+position.x*3.7+vel.z);c=tint;
          if(k<0.||k>1.){gl_Position=vec4(3.,3.,3.,1.);gl_PointSize=0.;return;}
          float d=more.x;vec3 p=position+vel*(1.-exp(-d*a))/d;p.y-=.5*life.w*a*a/(1.+d*a*.5);p.y=max(p.y,.05);
          ${soft?'p.x+=sin(a*1.3+seed*20.)*.12*a;':''}
          vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;
          gl_PointSize=min(${soft?'340.':'150.'},life.z*(1.+more.y*k)*h/max(.4,-m.z));}`,
      fragmentShader:soft?`varying vec3 c;varying float k,seed;uniform vec3 lit;${NOISE}
        void main(){vec2 q=gl_PointCoord*2.-1.;float d=length(q),n=fbm(vec3(q*1.7,seed*37.+k*1.2));
          float a=(1.-smoothstep(.25,1.,d+n*.75-.2))*smoothstep(0.,.1,k)*(1.-k)*(1.-k);if(a<.01)discard;
          float light=.55+.6*n-q.y*.35;gl_FragColor=vec4(c*light,a*.51);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`:`varying vec3 c;varying float k,seed;
        void main(){float d=length(gl_PointCoord-.5)*2.;float core=smoothstep(.5,0.,d),f=1.-k;
          float spark=smoothstep(1.,0.,d)*.55+core*1.3;gl_FragColor=vec4(mix(c,vec3(dot(c,vec3(.4))),core*.35*f)*spark*f*(.78+.12*sin(seed*90.+k*12.)),1.);
          ${GLOW}
          #include <colorspace_fragment>
        }`}))
    this.mesh.frustumCulled=false;this.mesh.renderOrder=soft?4:5;scene.add(this.mesh)
  }
  // delay lets one call describe a whole sequence.
  emit(x,y,z,vx,vy,vz,color,power,life,size,{gravity=0,drag=1.2,grow=0,delay=0}={}){
    const i=this.i,a=this.a,c=typeof color==='string'?hue(color):color;this.i=(i+1)%this.max
    a.position.setXYZ(i,x,y,z);a.vel.setXYZ(i,vx,vy,vz);a.tint.setXYZ(i,c.r*power,c.g*power,c.b*power);a.life.setXYZW(i,this.time+delay,life,size,gravity);a.more.setXY(i,drag,grow)
    this.geo.drawRange.count=Math.max(i+1,this.geo.drawRange.count)
    this.until=Math.max(this.until,this.time+delay+life)
    if(this.from<0)this.from=i
    this.count++
  }
  update(dt,h){
    this.time+=dt;this.mesh.material.uniforms.time.value=this.time;this.mesh.material.uniforms.h.value=h
    this.mesh.visible=this.time<=this.until
    if(!this.mesh.visible){this.i=0;this.geo.setDrawRange(0,0)}
    if(!this.count)return
    for(const a of Object.values(this.a)){
      // Ranges pile up until the renderer uploads them, also when it skips frames.
      if(this.count>=this.max||a.updateRanges.length>24){a.clearUpdateRanges();a.addUpdateRange(0,a.array.length)}
      else{const end=this.from+this.count;a.addUpdateRange(this.from*a.itemSize,(Math.min(end,this.max)-this.from)*a.itemSize);if(end>this.max)a.addUpdateRange(0,(end-this.max)*a.itemSize)}
      a.needsUpdate=true
    }
    this.count=0;this.from=-1
  }
  dispose(){this.geo.dispose();this.mesh.material.dispose();this.mesh.removeFromParent()}
}

const FESTIVE=[['#ff4a3a','#ffd27a'],['#ffc23d','#fff0c0'],['#5ad1ff','#e6fbff'],['#ff6fb8','#ffe0f0'],['#7dff8a','#f3ffd0'],['#c58bff','#ffd9ff']]
export class Effects{
  constructor(scene,quality){
    this.k={high:.64,medium:.43,low:.22}[quality]??.43;this.fire=new Cloud(scene,Math.round(5200*this.k),false);this.smoke=new Cloud(scene,Math.round(620*this.k),true)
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
    this.spark(x,y,z,70*s,9*s,['#ffe9a8','#ff9a3a','#ff4a24'],{up:3,life:.52,size:.105+.074*s,power:2.3});this.spark(x,y,z,8,2*s,['#fff3cc','#ff8a34'],{life:.16,size:1.1*s,power:1.5,gravity:0})
    this.puff(x,y,z,9*s,3.4*s,'#4a3a44',{up:2.6*s,life:.8,size:.99*s,grow:1.22});this.light('#ffb060',.5*s)
  }
  light(color,n){this.flash=Math.min(1.6,Math.max(this.flash,n));this.flashColor.copy(hue(color))}
  // Sky fireworks: a climbing tail, then a flower. kind picks the silhouette.
  firework(x,z,h,{kind=['ball','willow','ring','double'][Math.floor(rnd(4))],size=1,delay=0,from=[x,2,z],colors}={}){
    const pair=colors||FESTIVE[Math.floor(rnd(FESTIVE.length))],climb=rnd(.7,1)
    for(let i=0;i<this.n(26);i++){const t=i/this.n(26),q=1-(1-t)*(1-t);this.fire.emit(from[0]+(x-from[0])*q+rnd(-.1,.1),from[1]+(h-from[1])*q,from[2]+(z-from[2])*q+rnd(-.1,.1),rnd(-.4,.4),rnd(-1,.2),rnd(-.4,.4),'#ffcf80',2,rnd(.4,.8),.24*size,{gravity:2,delay:delay+t*climb})}
    this.shells.push({t:delay+climb,x,z,h,kind,size,pair})
  }
  bloom({x,z,h,kind,size,pair}){
    const n=this.n(kind==='willow'?120:kind==='ring'?64:130),tilt=rnd(-.5,.5)
    for(let i=0;i<n;i++){
      const g=i*2.39996,e=Math.acos(1-2*(i+.5)/n),inner=kind==='double'&&i%3===0,s=(inner?6:12.5)*size*rnd(.93,1.05);let vx=Math.sin(e)*Math.cos(g)*s,vy=Math.cos(e)*s,vz=Math.sin(e)*Math.sin(g)*s
      if(kind==='ring'){const a=i/n*TAU;vx=Math.cos(a)*13*size;vz=Math.sin(a)*13*size;vy=Math.sin(a+tilt)*5*size}
      // Every star drags two fainter ones along, which reads as a streak.
      const life=(kind==='willow'?2.7:1.7)*rnd(.75,1.15);for(let j=0;j<3;j++){const q=1-j*.075;this.fire.emit(x,h,z,vx*q,vy*q,vz*q,inner?pair[1]:kind==='willow'?'#ffc466':pair[i%5?0:1],(kind==='willow'?2.4:3.2)*(1-j*.28),life*(1-j*.12),(kind==='willow'?.27:.34)*size*(1-j*.22),{gravity:kind==='willow'?5:2.6,drag:kind==='willow'?1.5:1.9})}
    }
    this.fire.emit(x,h,z,0,0,0,pair[1],2.4,.26,6*size,{});this.light(pair[0],.32*size)
  }
  update(dt,h){
    if(this.shells.length)this.shells=this.shells.filter(s=>{if((s.t-=dt)>0)return true;this.bloom(s);this.onBloom?.(s);return false})
    this.flash=Math.max(0,this.flash-dt*2.2);this.fire.update(dt,h);this.smoke.update(dt,h)
  }
  dispose(){this.fire.dispose();this.smoke.dispose()}
}

// Only scorch, contact shadow and cracked stone use the decorative pass.
export const MARK={burn:4,shade:6,crack:8}
const MARKS=30
export class Marks{
  constructor(scene){
    ensureKitNoise()
    const g=new THREE.PlaneGeometry(1,1,10,10);g.rotateX(-Math.PI/2);this.data=new THREE.InstancedBufferAttribute(new Float32Array(MARKS*4),4);this.data.setUsage(THREE.DynamicDrawUsage);g.setAttribute('info',this.data)
    this.mesh=new THREE.InstancedMesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{emberNoise:KIT.noise,time:{value:0}},polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
      vertexShader:`attribute vec4 info;varying vec4 f;varying vec2 q;
        void main(){f=info;q=vec2(position.x,-position.z)*2.;vec4 w=instanceMatrix*vec4(position,1.);
          w.y+=.06+step(max(abs(w.x),abs(w.z)),3.78)*.31;gl_Position=projectionMatrix*viewMatrix*modelMatrix*w;}`,
      fragmentShader:`varying vec4 f;varying vec2 q;uniform float time;${NOISE}
        void main(){float d=length(q),a=0.,k=f.y;vec3 c=vec3(0.);int type=int(f.x+.5);float an=atan(q.y,q.x);
          if(d>1.)discard;
          if(type==4){float n=fbm(vec3(q*3.2,time*1.3)),e=1.-d+n*.4-.24;a=smoothstep(0.,.35,e)*k*.61;c=mix(vec3(1.,.12,.02),vec3(1.,.62,.11),smoothstep(.2,.7,e));}
          else if(type==6){gl_FragColor=vec4(0.,0.,0.,smoothstep(1.,.2,d)*.55*f.w);return;}
          else{float w=(vnoise(vec3(q*4.,2.))-.5)*2.4+(vnoise(vec3(q*13.,5.))-.5)*1.3,n=abs(sin(an*3.5+w))*d/3.5,rim=abs(d-.38-w*.07);
            float cr=smoothstep(.022*(1.-d)+.006,.0,n)*smoothstep(1.,.6,d+vnoise(vec3(an*3.,1.,1.))*.35);cr=max(cr,smoothstep(.016,.0,rim)*step(.45,vnoise(vec3(q*6.,9.))));
            float heat=max(0.,1.-k*1.6);gl_FragColor=vec4(vec3(1.,.32,.06)*cr*heat*2.2,(cr*.85+smoothstep(1.,.0,d)*.38)*(1.-k)*f.w);return;}
          a*=f.w;gl_FragColor=vec4(c*a*1.05,min(.82,a*.95));}`}),MARKS)
    this.mesh.frustumCulled=false;this.mesh.renderOrder=2;scene.add(this.mesh);this.m=new THREE.Object3D();this.n=0
  }
  begin(time){this.n=0;this.mesh.material.uniforms.time.value=time}
  add(type,x,z,w,d,{turn=0,k=0,alpha=1}={}){
    if(this.n>=MARKS)return
    const o=this.m;o.position.set(x,0,z);o.rotation.y=-turn;o.scale.set(w,1,d);o.updateMatrix();this.mesh.setMatrixAt(this.n,o.matrix);this.data.setXYZW(this.n++,type,k,0,alpha)
  }
  end(){commitInstances(this.mesh,this.n);uploadUsed(this.data,this.n)}
  dispose(){this.mesh.geometry.dispose();this.mesh.material.dispose();this.mesh.dispose();this.mesh.removeFromParent()}
}

// ── The shrinking firecracker ring ──
const POSTS=26,CRACKERS=330
export class Ring{
  constructor(scene,fx){
    ensureKitNoise()
    this.fx=fx;this.group=new THREE.Group();scene.add(this.group);this.o=new THREE.Object3D();this.r=-1
    this.bounds=new THREE.Sphere();this.sectors=[];this.mask=-1;this.drawn=-1
    const post=new Parts().add(new THREE.CylinderGeometry(.055,.075,1.95,7),'#6e1714',{at:[0,.97,0]}).add(new THREE.SphereGeometry(.11,9,7),'#f0b340',{at:[0,2,0]}).add(new THREE.CylinderGeometry(.2,.26,.16,8),'#6b6d78',{at:[0,.08,0]}).add(new THREE.ConeGeometry(.17,.62,3,1),'#d8231c',{at:[.2,1.78,0],turn:[0,0,-1.57],scale:[1,1,.2]}).build()
    const one=new Parts();for(const k of [1,-1])one.add(new THREE.CylinderGeometry(.055,.055,.3,6),'#e0201c',{at:[0,-.16,.08*k],turn:[.5*k,0,0]}).add(new THREE.CylinderGeometry(.058,.058,.05,6,1,true),'#f3bd4b',{at:[0,-.05,.022*k],turn:[.5*k,0,0]})
    const mat=material('lacquer',{color:'#ffffff',wear:'#3b0a0a',vertexColors:true,rough:.45,snow:.25})
    this.posts=new THREE.InstancedMesh(post,mat,POSTS);this.crackers=new THREE.InstancedMesh(one.build(),mat,CRACKERS);for(const m of [this.posts,this.crackers]){m.castShadow=m===this.posts;m.frustumCulled=false;m.count=0;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.group.add(m)}
    this.band=new THREE.Mesh(new THREE.PlaneGeometry(120,120),new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{emberNoise:KIT.noise,time:{value:0},r:{value:24},to:{value:24},hot:{value:0}},
      vertexShader:'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 q;uniform float time,r,to,hot;${NOISE}
        void main(){
          float d=length(q),e=d-r;vec3 c=vec3(0.);float o=0.;
          if(d>48.||d<min(r-2.5,to-.2))discard;
          if(e>-.1){
            float veil=smoothstep(-.1,3.5,e)*(1.-smoothstep(30.,48.,d));
            float ember=smoothstep(.53,.7,fbm(vec3(q*.55,time*.5)));
            c+=vec3(1.,.13,.04)*veil*(.13+ember*.55);o+=veil*.3;
          }
          if(abs(e)<2.5){
            float line=exp(-abs(e)*2.6)*(.75+.6*vnoise(vec3(q*2.4,time*4.)));
            c+=vec3(1.,.38,.08)*line*(.9+hot*.8);
          }
          if(r-to>.3){
            if(abs(d-to)<.16){
              float a=atan(q.y,q.x),w=(1.-smoothstep(.05,.16,abs(d-to)))*step(.4,fract(a*to*.32+time*.4));
              c+=vec3(1.,.93,.6)*w*1.1;
            }
            c+=vec3(1.,.2,.05)*step(to,d)*step(d,r)*.075*(1.+sin(time*7.));
          }
          gl_FragColor=vec4(c,o);}`}))
    this.band.rotation.x=-Math.PI/2;this.band.position.y=.045;this.band.renderOrder=1;this.group.add(this.band)
  }
  at(i,f){const a=(i+f)/POSTS*TAU;return [Math.cos(a)*this.r,1.86-Math.sin(f*Math.PI)*.62,Math.sin(a)*this.r,a]}
  // Cache each sector's orientation and unit-radius positions. The radius
  // changes continuously, but the number of crackers per span changes rarely.
  layout(per){
    this.per=per;this.sectors.length=0
    const o=this.o
    for(let i=0;i<POSTS;i++){
      const angle=i/POSTS*TAU,mid=(i+.5)/POSTS*TAU
      o.position.set(Math.cos(angle),0,Math.sin(angle));o.rotation.set(0,-angle,0);o.scale.setScalar(1);o.updateMatrix()
      const sector={x:Math.cos(mid),z:Math.sin(mid),post:o.matrix.elements.slice(),line:[]}
      for(let j=0;j<per;j++){
        const n=i*per+j,f=(j+.5)/per,a=(i+f)/POSTS*TAU
        o.position.set(Math.cos(a),1.86-Math.sin(f*Math.PI)*.62,Math.sin(a))
        o.rotation.set(Math.sin(n*7)*.3,-a+Math.sin(n*3)*.5,Math.cos(n*5)*.25)
        o.scale.setScalar(1.12);o.updateMatrix();sector.line.push(o.matrix.elements.slice())
      }
      this.sectors.push(sector)
    }
  }
  submit(clip){
    const r=this.r;if(r<0)return
    const per=Math.max(5,Math.min(Math.floor(CRACKERS/POSTS),Math.round(TAU*r/POSTS/.36)))
    const fresh=per!==this.per
    if(fresh)this.layout(per)
    const bounds=this.bounds,{x,z}=this.group.position
    bounds.radius=1.65+r*Math.sin(Math.PI/POSTS)
    let mask=0
    for(let i=0;i<POSTS;i++){
      const q=this.sectors[i];bounds.center.set(x+r*q.x,1,z+r*q.z)
      if(clip.intersectsSphere(bounds))mask|=1<<i
    }
    if(!fresh&&mask===this.mask&&Math.abs(this.drawn-r)<=.004)return
    this.mask=mask;this.drawn=r
    const post=this.posts.instanceMatrix.array,chain=this.crackers.instanceMatrix.array
    let n=0,m=0
    for(let i=0;i<POSTS;i++)if(mask&(1<<i)){
      const q=this.sectors[i]
      post.set(q.post,n);post[n+12]*=r;post[n+14]*=r;n+=16
      for(const matrix of q.line){chain.set(matrix,m);chain[m+12]*=r;chain[m+14]*=r;m+=16}
    }
    commitInstances(this.posts,n/16);commitInstances(this.crackers,m/16)
  }
  update(r,to,time,dt,hot,loud,cx=0,cz=0){
    this.group.position.set(cx,0,cz)
    const u=this.band.material.uniforms;u.time.value=time;u.r.value=r;u.to.value=to;u.hot.value=hot
    this.r=r
    // Crackers pop all the way round; the crackle gets denser while it closes in.
    this.pop=(this.pop||0)+dt*(9+hot*16)
    while(this.pop>1){
      this.pop--;const [x,y,z]=this.at(Math.floor(rnd(POSTS)),rnd());this.fx.spark(x+cx,y-.2,z+cz,7,4.5,['#fff1b8','#ffb648'],{life:.28,size:.26,power:3.2});this.fx.fire.emit(x+cx,y-.2,z+cz,0,0,0,'#ffe2a0',2.6,.09,1.5,{})
      if(Math.random()<.5)this.fx.puff(x+cx,y,z+cz,1,.4,'#7d7f92',{up:.7,life:1.7,size:.75});this.fx.confetti(x+cx,y,z+cz,3,2.6);loud?.(x+cx,z+cz)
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
    this.list=[];this.i=0;this.mesh.visible=false;scene.add(this.mesh)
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
    this.mesh.visible=any
    if(any){this.mesh.count=this.list.length;uploadUsed(this.mesh.instanceMatrix,this.mesh.count)}
  }
  dispose(){this.mesh.geometry.dispose();this.mesh.dispose();this.mesh.removeFromParent()}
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
