// Small moving things of the nian act, each kind drawn as one instanced batch:
// firework parts, rockets, fireballs, lantern ghosts, their lamps and the badges.
import * as THREE from '../../../../vendor/three.js'
import {NOISE,material} from '../../../kit/materials.js'
import {CAST} from '../../../cast.js'
import {Parts} from './sculpt.js'

const TAU=Math.PI*2,cyl=(a,b,h,n=12)=>new THREE.CylinderGeometry(a,b,h,n),ball=(r,n=12)=>new THREE.SphereGeometry(r,n,Math.ceil(n*.7)),GOLD='#f3b642'
const WHITE=new THREE.Color(1,1,1)
// A batch that is refilled every frame. `tint` compiles it with a colour per copy.
class Batch{
  constructor(scene,geo,mat,max,{shadow=false,info=0,order=0,tint=false}={}){
    this.mesh=new THREE.InstancedMesh(geo,mat,max);this.max=max;this.n=0;this.mesh.count=0;this.mesh.frustumCulled=false;this.mesh.castShadow=shadow;this.mesh.renderOrder=order;this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    if(info){this.info=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4);this.info.setUsage(THREE.DynamicDrawUsage);geo.setAttribute('info',this.info)}
    if(tint)this.mesh.setColorAt(0,WHITE);scene.add(this.mesh)
  }
  begin(){this.n=0}
  add(matrix,color,info){if(this.n>=this.max)return;this.mesh.setMatrixAt(this.n,matrix);if(color)this.mesh.setColorAt(this.n,color);if(info)this.info.setXYZW(this.n,...info);this.n++}
  end(){this.mesh.count=this.n;if(!this.n)return;this.mesh.instanceMatrix.needsUpdate=true;if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;if(this.info)this.info.needsUpdate=true}
  dispose(){this.mesh.geometry.dispose();if(!this.mesh.material.userData.shared)this.mesh.material.dispose();this.mesh.dispose();this.mesh.removeFromParent()}
}
const PART={
  fuse(){const p=new Parts();p.add(new THREE.TorusGeometry(.2,.055,7,18),'#d9c59b',{at:[0,.13,0],turn:[Math.PI/2,0,0]}).add(new THREE.TorusGeometry(.17,.05,7,18),'#e8d6ae',{at:[0,.22,0],turn:[Math.PI/2,0,0]}).add(cyl(.03,.03,.3,6),'#e8d6ae',{at:[.16,.36,0],turn:[0,0,-.5]}).add(ball(.075,8),'#ff8a2a',{at:[.24,.5,0],tone:()=>2.6}).add(new THREE.TorusGeometry(.21,.03,5,18,2.4),'#c9201c',{at:[0,.2,0],turn:[Math.PI/2,0,0]});return p.build()},
  powder(){const p=new Parts();p.add(new THREE.LatheGeometry([[0,0],[.2,0],[.25,.2],[.2,.42],[0,.42]].map(q=>new THREE.Vector2(...q)),14),'#8a5a33').add(new THREE.TorusGeometry(.225,.026,5,18),GOLD,{at:[0,.1,0],turn:[Math.PI/2,0,0]}).add(new THREE.TorusGeometry(.225,.026,5,18),GOLD,{at:[0,.32,0],turn:[Math.PI/2,0,0]}).add(new THREE.RoundedBoxGeometry(.05,.2,.2,1,.02),'#cf2019',{at:[.235,.21,0],turn:[.785,0,0]}).add(cyl(.15,.15,.03,12),'#241a1c',{at:[0,.425,0]});return p.build()},
  tube(){const p=new Parts();p.add(cyl(.15,.15,.46),'#d0211a',{at:[0,.25,0]}).add(cyl(.165,.165,.07),GOLD,{at:[0,.05,0]}).add(cyl(.165,.165,.07),GOLD,{at:[0,.4,0]}).add(new THREE.ConeGeometry(.19,.24,12),'#f7c14d',{at:[0,.59,0]}).add(cyl(.02,.02,.5,5),'#caa777',{at:[-.17,.12,0]});return p.build()}
}
const LANTERN=new Float32Array([0,-.42,.16,-.42,.2,-.36,.38,-.24,.46,-.02,.45,.14,.34,.32,.18,.4,.15,.48,.0,.48])

export class Actors{
  constructor(scene,quality,fx){
    this.scene=scene;this.fx=fx;this.o=new THREE.Object3D();this.m=new THREE.Matrix4();this.v=new THREE.Vector3();this.c=new THREE.Color();this.last=new Map();this.time={value:0}
    const bright=this.bright=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.1});bright.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.42+max(vec3(0.),vColor.rgb-1.)*1.5;')};bright.userData.shared=true
    this.parts=Object.fromEntries(Object.entries(PART).map(([k,f])=>[k,new Batch(scene,f(),bright,70,{shadow:true})]))
    const r=new Parts();r.add(cyl(.085,.085,.42,10),'#dd2a1f',{turn:[0,0,-Math.PI/2]}).add(new THREE.ConeGeometry(.12,.22,10),GOLD,{at:[.3,0,0],turn:[0,0,-Math.PI/2]}).add(cyl(.018,.018,.7,5),'#caa777',{at:[-.32,-.09,0],turn:[0,0,-Math.PI/2]}).add(ball(.12,8),'#ffb347',{at:[-.27,0,0],tone:()=>3});this.rockets=new Batch(scene,r.build(),bright,60)
    this.balls=new Batch(scene,new THREE.IcosahedronGeometry(.62,3),new THREE.ShaderMaterial({uniforms:{time:this.time},vertexShader:`varying vec3 p;uniform float time;${NOISE}void main(){p=position*2.;vec3 q=position*(1.+.35*(vnoise(position*4.+time*6.)-.4));gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(q,1.);}`,
      fragmentShader:`varying vec3 p;uniform float time;${NOISE}void main(){float n=fbm(p*2.2+vec3(-time*4.,time,0.));gl_FragColor=vec4(mix(vec3(1.,.13,.01)*1.6,vec3(1.,.82,.3)*3.,smoothstep(.35,.68,n)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}),10)
    this.ghosts=new Batch(scene,this.ghostShape(),this.ghostSkin(),10,{info:1,order:3,tint:true})
    const lamp=new Parts();lamp.add(cyl(.04,.05,1.5,7),'#5a2a1c',{at:[-.42,.75,0]}).add(cyl(.03,.03,.5,6),'#5a2a1c',{at:[-.2,1.47,0],turn:[0,0,Math.PI/2]}).add(ball(.3,14),'#ff9a3c',{at:[0,1.05,0],scale:[1,.86,1],tone:(p,i)=>1.3+.7*Math.abs(Math.cos(Math.atan2(p.getZ(i),p.getX(i))*4))}).add(cyl(.13,.13,.07,10),GOLD,{at:[0,1.31,0]}).add(cyl(.13,.13,.07,10),GOLD,{at:[0,.79,0]}).add(cyl(.22,.3,.12,10),'#7d808a',{at:[-.42,.05,0]});this.lamps=new Batch(scene,lamp.build(),bright,10,{shadow:true})
    const beam=cyl(.32,.62,7,14);beam.translate(0,3.5,0);this.beams=new Batch(scene,beam,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:{time:this.time},vertexShader:'varying float h;varying vec3 c;void main(){h=position.y/7.;c=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',fragmentShader:'varying float h;varying vec3 c;uniform float time;void main(){gl_FragColor=vec4(c*pow(1.-h,2.)*(.3+.06*sin(time*3.+h*9.)),1.);}'}),10,{order:3,tint:true})
    this.badges=new Batch(scene,new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,uniforms:{time:this.time},
      vertexShader:'attribute vec4 info;varying vec4 f;varying vec2 q;void main(){f=info;q=position.xy*2.;vec4 c=viewMatrix*vec4(instanceMatrix[3].xyz,1.);float s=length(instanceMatrix[0].xyz);float a=f.x<.5?.27:f.x<1.5?.34:1.;c.xy+=position.xy*vec2(s,s*a)*clamp(-c.z/11.,.7,1.7);gl_Position=projectionMatrix*c;}',
      fragmentShader:`varying vec4 f;varying vec2 q;uniform float time;
        float sdHeart(vec2 p){p.x=abs(p.x);if(p.y+p.x>1.)return sqrt(dot(p-vec2(.25,.75),p-vec2(.25,.75)))-.3535;return sqrt(min(dot(p-vec2(0.,1.),p-vec2(0.,1.)),dot(p-.5*max(p.x+p.y,0.),p-.5*max(p.x+p.y,0.))))*sign(p.x-p.y);}
        void main(){vec4 o=vec4(0.);
          if(f.x<.5){float n=f.z,x=(q.x*.5+.5)*n,i=floor(x);vec2 p=vec2(fract(x)-.5,q.y*.5)*1.36;p.y+=.52;float d=sdHeart(p),on=step(i+.5,f.y);vec3 c=mix(vec3(.13,.07,.1),mix(vec3(1.,.16,.2),vec3(1.,.95,.9),f.w),on);c+=on*.35*smoothstep(.16,.0,length(p-vec2(-.2,.78)));float a=smoothstep(.03,.0,d);o=vec4(mix(vec3(.05,.01,.02),c,smoothstep(-.03,-.07,d)),smoothstep(.09,.05,d));o.a*=mix(.75,1.,on);}
          else if(f.x<1.5){float x=(q.x*.5+.5)*3.,i=floor(x);vec2 p=vec2(fract(x)*2.-1.,q.y);float d=length(p),on=step(i+.5,f.y),st=cos(atan(p.y,p.x)*5.)*.14+.62;o=vec4(mix(vec3(.12,.06,.05),vec3(1.,.8,.2)*(1.4+.4*sin(time*18.)),on),smoothstep(.06,.0,d-st)*mix(.55,1.,on));}
          else{float d=length(q),a=atan(q.y,q.x);float st=cos(a*4.+time*5.)*.3+.6;o=vec4(vec3(1.,.9,.5)*1.5,smoothstep(.1,.0,d-st)*.9);}
          if(o.a<.01)discard;gl_FragColor=o;
          #include <colorspace_fragment>
        }`}),26,{info:1,order:7})
    // The mortar tubes on the battery, the shells inside, and the grand rocket.
    const tube=cyl(.17,.19,.5,10);this.tubes=new Batch(scene,new Parts().add(tube,'#2c2226').add(new THREE.TorusGeometry(.17,.028,5,14),GOLD,{at:[0,.25,0],turn:[Math.PI/2,0,0]}).build(),material('lacquer',{color:'#ffffff',wear:'#120808',vertexColors:true,rough:.4}),25)
    this.shells=new Batch(scene,new Parts().add(cyl(.12,.12,.3,10),'#dd241c').add(new THREE.ConeGeometry(.15,.3,10),GOLD,{at:[0,.3,0]}).build(),bright,25)
    this.tubes.begin();this.grid=[];for(let i=0;i<25;i++){const x=(i%5-2)*.46,z=(Math.floor(i/5)-2)*.46;this.grid.push([x,z]);this.o.position.set(x,2.06,z);this.o.rotation.set(z*.12,0,-x*.12);this.o.updateMatrix();this.tubes.add(this.o.matrix)}this.tubes.end();this.grid.sort((a,b)=>Math.hypot(...a)-Math.hypot(...b))
    const g=new Parts();g.add(cyl(.52,.56,2.5,20),'#c41a14',{at:[0,1.7,0]}).add(new THREE.ConeGeometry(.78,1.15,20),GOLD,{at:[0,3.5,0]}).add(new THREE.TorusGeometry(.56,.075,8,26),GOLD,{at:[0,.6,0],turn:[Math.PI/2,0,0]}).add(new THREE.TorusGeometry(.54,.075,8,26),GOLD,{at:[0,2.8,0],turn:[Math.PI/2,0,0]}).add(new THREE.LatheGeometry([[.22,0],[.42,.0],[.36,.22],[.5,.5]].map(q=>new THREE.Vector2(...q)),18),'#3b2a2c').add(ball(.2,12),'#fff0b0',{at:[0,4.12,0],tone:()=>1.8});for(let i=0;i<4;i++){const t=i/4*TAU;g.add(new THREE.RoundedBoxGeometry(.75,1,.08,1,.03),GOLD,{at:[Math.cos(t)*.72,.62,Math.sin(t)*.72],turn:[0,-t,0]}).add(new THREE.RoundedBoxGeometry(.06,.5,.5,1,.02),'#ffd561',{at:[Math.cos(t+.785)*.54,1.75,Math.sin(t+.785)*.54],turn:[.785,-t-.785,0],tone:()=>1.05})}
    this.grand=new THREE.Mesh(g.build(),bright);this.grand.castShadow=true;this.grand.visible=false;scene.add(this.grand);this.rise=0;this.missiles=[]
    this.batches=[...Object.values(this.parts),this.rockets,this.balls,this.ghosts,this.lamps,this.beams,this.badges,this.shells]
  }
  ghostShape(){
    const pts=[];for(let i=0;i<LANTERN.length;i+=2)pts.push(new THREE.Vector2(LANTERN[i],LANTERN[i+1]));const body=new THREE.LatheGeometry(pts,22),tail=new THREE.CylinderGeometry(.26,.02,1.05,16,8,true);tail.translate(0,-.88,0)
    const list=[body,tail].map((g,i)=>{const q=g.toNonIndexed(),part=new Float32Array(q.attributes.position.count).fill(i);q.setAttribute('part',new THREE.BufferAttribute(part,1));q.deleteAttribute('uv');g.dispose();return q}),out=THREE.BufferGeometryUtils.mergeGeometries(list);list.forEach(g=>g.dispose());return out
  }
  ghostSkin(){return new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{time:this.time},
    vertexShader:`attribute vec4 info;attribute float part;varying vec3 p,n,vw,c;varying float tail,fl;uniform float time;
      void main(){p=position;tail=part;c=instanceColor;fl=info.y;vec3 q=position;float k=part*smoothstep(-.3,-1.4,position.y);q.x+=k*(sin(time*5.+position.y*4.+info.x*9.)*.2-info.z*.09);q.z+=k*cos(time*4.1+position.y*5.+info.x*7.)*.17;
        vec4 m=modelViewMatrix*instanceMatrix*vec4(q,1.);n=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*normal);vw=normalize(-m.xyz);gl_Position=projectionMatrix*m;}`,
    fragmentShader:`varying vec3 p,n,vw,c;varying float tail,fl;uniform float time;
      void main(){float f=pow(1.-abs(dot(normalize(n),vw)),1.7);vec3 cold=vec3(.42,.86,1.),o;float a;
        if(tail>.5){float h=smoothstep(-1.4,-.4,p.y);o=mix(cold,c*1.4,.45)*(.25+f*.9)*h;a=.28*h;}
        else{float rib=.7+.3*pow(abs(cos(atan(p.z,p.x)*6.)),.4);vec3 warm=mix(vec3(1.,.5,.14),c,.58);o=warm*(.5+.75*smoothstep(.5,.0,length(p.yz)))*rib+cold*f*1.15;a=.62;
          if(p.x>.05){vec2 e=vec2(abs(p.z)-.15,p.y-.07);float blink=step(.04,fract(time*.31+c.r*3.));float eye=smoothstep(.02,.0,length(e*vec2(1.,mix(5.,.78,blink)))-.075);float glint=smoothstep(.012,.0,length(e-vec2(-.02,.035))-.02);float mouth=smoothstep(.015,.0,length(vec2(p.z,p.y+.15)*vec2(1.,.7+.2*sin(time*6.)))-.055);float tongue=smoothstep(.01,.0,length(vec2(p.z,p.y+.19)*vec2(1.,.8))-.035);
            o=mix(o,vec3(.05,.01,.06),max(eye,mouth));o=mix(o,vec3(1.),glint);o=mix(o,vec3(1.,.35,.45),tongue);a=mix(a,.95,max(eye,mouth));}
          if(abs(p.y)>.37){o=vec3(1.,.72,.25)*(.55+f);a=.9;}}
        o*=.5+fl*.7;gl_FragColor=vec4(o,min(1.,a*1.25));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`})}
  tint(skin){return this.c.set((CAST[skin]||CAST[0]).coat)}
  salvo(b,big){
    if(big){this.flight={t:0};return}
    for(let i=0;i<16;i++){const [x,z]=this.grid[i%25];this.missiles.push({t:-i*.018,T:.75-i*.012,x,z,a:Math.random()*TAU,h:8+Math.random()*7,w:2+Math.random()*4})}
  }
  begin(t){this.time.value=t;for(const b of this.batches)b.begin()}
  end(){for(const b of this.batches)b.end()}
  // Shared goods and rockets come from the kit; here they are drawn in batches.
  borrow(view,state,dt){
    const o=this.o,eye=view.eye;for(const it of state.items){const g=view.items.get(it.id);if(!g)continue;g.visible=false;if(Math.hypot(it.x-eye.x,it.y-eye.y,it.z-eye.z)<3)continue;const k=.95+Math.sin(this.time.value*3+it.id)*.06;o.position.set(it.x,it.y+.12+Math.sin(this.time.value*2.6+it.id)*.08,it.z);o.rotation.set(.18,this.time.value*1.4+it.id,0);o.scale.setScalar(1.25*k);o.updateMatrix();this.parts[it.kind]?.add(o.matrix);if(it.y>.6)this.fx.fire.emit(it.x,it.y+.7,it.z,0,.5,0,'#ffd27a',1.6,.5,.16,{});else if(Math.random()<dt*.9)this.fx.fire.emit(it.x+Math.random()*.4-.2,it.y+.6,it.z+Math.random()*.4-.2,0,.7,0,'#fff0b0',2.2,.5,.2,{})}
    for(const p of state.players){const h=view.heroes.get(p.id);if(!h)continue;h.pile.forEach((g,i)=>{if(!g.isObject3D)return;g.visible=false;g.updateWorldMatrix(true,false);if(h.group.visible)this.parts[p.stack[i]]?.add(g.matrixWorld)})}
    const seen=new Set();for(const s of state.shots){
      const g=view.shots.get(s.id);if(!g)continue;g.visible=false;seen.add(s.id);const was=this.last.get(s.id),q=was||{x:s.x-Math.cos(s.a),y:s.y,z:s.z-Math.sin(s.a),p:0};const dx=s.x-q.x,dy=s.y-q.y,dz=s.z-q.z,flatly=Math.hypot(dx,dz);if(flatly>.01)q.p=Math.atan2(dy,flatly)
      o.position.set(s.x,s.y,s.z);o.rotation.set(0,-s.a,q.p,'YXZ');o.scale.setScalar(1.15);o.updateMatrix();o.rotation.order='XYZ';this.rockets.add(o.matrix)
      for(let i=0;i<3;i++){const f=i/3;this.fx.fire.emit(q.x+dx*f,q.y+dy*f,q.z+dz*f,-Math.cos(s.a)*2+Math.random()-.5,Math.random()-.5,-Math.sin(s.a)*2+Math.random()-.5,i%2?'#ffd27a':'#ff7a2e',2.2,.3,.2,{gravity:2})}
      this.last.set(s.id,{x:s.x,y:s.y,z:s.z,p:q.p})
    }
    for(const id of this.last.keys())if(!seen.has(id))this.last.delete(id)
  }
  lob(l){const k=Math.min(1,l.t/l.T),x=l.fx+(l.x-l.fx)*k,z=l.fz+(l.z-l.fz)*k,y=2.9*(1-k)+Math.sin(k*Math.PI)*4.2+.3*k;this.o.position.set(x,y,z);this.o.rotation.set(l.t*7,l.t*5,0);this.o.scale.setScalar(1);this.o.updateMatrix();this.balls.add(this.o.matrix);for(let i=0;i<4;i++)this.fx.fire.emit(x+Math.random()*.6-.3,y+Math.random()*.6-.3,z+Math.random()*.6-.3,Math.random()*2-1,1.4,Math.random()*2-1,i%2?'#ffb54a':'#ff5320',2,.5,.5,{gravity:-1});if(Math.random()<.5)this.fx.puff(x,y,z,1,.3,'#3c2f38',{size:.8,life:.8,up:.5})}
  ghost(at,p,flash){const o=this.o;o.position.set(at.x,at.y+.55,at.z);o.rotation.set(0,-at.a,Math.sin(this.time.value*3+p.skin)*.12-Math.min(.5,Math.hypot(at.vx||0,at.vz||0)*.03));o.scale.setScalar(1.18);o.updateMatrix();this.ghosts.add(o.matrix,this.tint(p.skin),[p.skin*.37,flash,Math.hypot(at.vx||0,at.vz||0),0]);if(Math.random()<.35)this.fx.fire.emit(at.x,at.y+.1,at.z,Math.random()-.5,-.3,Math.random()-.5,Math.random()<.5?'#7fe3ff':'#ffb866',1.3,.8,.2,{})}
  lamp(l,skin){const o=this.o;o.position.set(l.x,0,l.z);o.rotation.set(0,1,0);o.scale.setScalar(1);o.updateMatrix();this.lamps.add(o.matrix);this.beams.add(o.matrix,this.tint(skin).lerp(new THREE.Color('#ffd58a'),.45))}
  badge(type,x,y,z,size,value,max=0,flash=0){this.m.makeScale(size,size,size).setPosition(x,y,z);this.badges.add(this.m,null,[type,value,max,flash])}
  battery(act,dt,target){
    const o=this.o,full=act.super?0:Math.round(25*Math.min(1,act.load/act.need));for(let i=0;i<full;i++){const [x,z]=this.grid[i];o.position.set(x,2.3+(act.fuse>0?Math.sin(this.time.value*60+i)*.02:0),z);o.rotation.set(z*.12,0,-x*.12);o.scale.setScalar(1);o.updateMatrix();this.shells.add(o.matrix)}
    const want=act.super?.12+.88*act.load/act.need:0;this.rise+=(want-this.rise)*(1-Math.exp(-dt*5));const g=this.grand
    if(this.flight){
      const f=this.flight;f.t+=dt;const k=Math.min(1,f.t/.75),up=k<.5?k*2:1,down=Math.max(0,k*2-1),y=2+up*15-(down*down)*14.5;g.visible=k<1;g.position.set(target.x*down,y,target.z*down);g.rotation.z=down>0?-Math.PI*Math.min(1,down*3):0;for(let i=0;i<14;i++)this.fx.fire.emit(g.position.x+Math.random()-.5,y+(down>0?3:0),g.position.z+Math.random()-.5,Math.random()*4-2,down>0?4:-6,Math.random()*4-2,i%2?'#ffe08a':'#ff6a2a',2.6,.7,.7,{});this.fx.puff(g.position.x,y,g.position.z,1,1,'#8b8494',{size:1.6,life:1.6});if(k>=1){this.flight=null;this.rise=0}
    }else{g.visible=this.rise>.03;g.rotation.z=0;g.position.set(act.fuse>0?Math.sin(this.time.value*70)*.05:0,-2.55+this.rise*4.5,0);g.rotation.y=this.time.value*.5}
    if(act.fuse>0)for(let i=0;i<5;i++){const a=Math.random()*TAU;this.fx.fire.emit(Math.cos(a)*.9,2.3,Math.sin(a)*.9,Math.cos(a)*4,5+Math.random()*4,Math.sin(a)*4,i%2?'#fff0b0':'#ffa23a',2.6,.55,.24,{gravity:12})}
    this.missiles=this.missiles.filter(m=>{
      m.t+=dt;if(m.t<0)return true;const k=Math.min(1,m.t/m.T),cx=Math.cos(m.a)*m.w+target.x*.4,cz=Math.sin(m.a)*m.w+target.z*.4,ty=(target.y||0)+2;for(let i=0;i<5;i++){const s=Math.max(0,k-i*.018),r=1-s;this.fx.fire.emit(r*r*m.x+2*r*s*cx+s*s*target.x,r*r*2.3+2*r*s*m.h*1.6+s*s*ty,r*r*m.z+2*r*s*cz+s*s*target.z,Math.random()-.5,Math.random()-.5,Math.random()-.5,i%2?'#ffe3a0':'#ff8a3a',2.6,.42,.36,{})}
      return k<1
    })
  }
  dispose(){for(const b of [...this.batches,this.tubes])b.dispose();this.grand.geometry.dispose();this.grand.removeFromParent();this.bright.dispose()}
}
