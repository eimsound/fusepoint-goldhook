// Everything that exists in every mode: relatives, rockets, turrets, shields,
// knock-out stars and floor marks. Field pixels become metres here.
import * as THREE from '../../vendor/three.js'
import {Hero} from '../kit/character.js'
import {CAST} from '../cast.js'
import {Sculpt,uber,place,commit,clock,ball,rod,cone,box,soft,ring,lathe} from './sculpt.js'
import {Marks,TEAM} from './decals.js'
export const S=1/40,mx=x=>(x-600)*S,mz=y=>(y-360)*S
export const mix=(a,b,f)=>a+(b-a)*f,near=(k,dt)=>1-Math.exp(-dt*k),clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
export const swing=(a,b,f)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*f
const OUCH=['哎哟！','duang～','啪！','嗷！','走你！','疼疼疼','我飞了','妈呀！'],SELF='#ffd23f'
const pick=a=>a[Math.random()*a.length|0]
export const coat=p=>CAST[p.skin]?.coat||'#e24a34'

// Camera-facing tapered ribbons: rocket trails, dash streaks and vote lines.
export class Streaks{
  constructor(parent,max=110){
    this.max=max;this.n=0
    const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,-1,0,1,-1,0,0,1,0,1,1,0],3));g.setIndex([0,1,2,2,1,3])
    const at=(k,n)=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(max*n),n);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a);return a}
    this.a=at('aAt',3);this.d=at('aDir',3);this.c=at('aCol',4);this.w=at('aWide',2);this.g=g;this.tmp=new THREE.Color()
    this.mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,side:THREE.DoubleSide,uniforms:{T:clock},
      vertexShader:`attribute vec3 aAt,aDir;attribute vec4 aCol;attribute vec2 aWide;varying vec2 q;varying vec4 c;varying float m;
        void main(){q=position.xy;c=aCol;m=aWide.y;vec3 w=aAt+aDir*q.x;vec3 s=normalize(cross(aDir,cameraPosition-w))*aWide.x*(m>.5?1.:1.-q.x*.85);gl_Position=projectionMatrix*viewMatrix*vec4(w+s*q.y,1.);}`,
      fragmentShader:`varying vec2 q;varying vec4 c;varying float m;uniform float T;void main(){float a=(1.-q.y*q.y);if(m>.5)a*=.45+.55*step(.45,fract(q.x*9.-T*2.));else a*=pow(1.-q.x,1.6);gl_FragColor=vec4(c.rgb*a,a*c.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`}))
    this.mesh.frustumCulled=false;this.mesh.renderOrder=7;parent.add(this.mesh)
  }
  begin(){this.n=0}
  put(x,y,z,dx,dy,dz,width,color,power=1,{solid=0,line=0}={}){
    if(this.n>=this.max)return
    const i=this.n++;this.a.setXYZ(i,x,y,z);this.d.setXYZ(i,dx,dy,dz);this.tmp.set(color).multiplyScalar(power);this.c.setXYZW(i,this.tmp.r,this.tmp.g,this.tmp.b,solid);this.w.setXY(i,width,line)
  }
  end(){this.g.instanceCount=this.n;this.mesh.visible=this.n>0;for(const k of ['a','d','c','w'])this[k].needsUpdate=true}
  free(){this.g.dispose();this.mesh.material.dispose();this.mesh.removeFromParent()}
}
function models(mat){
  const rocket=new Sculpt()
  rocket.add(rod(.085,.085,.42,10),'red',0,0,0,{rz:-Math.PI/2,tint:1,c:'#ffffff'}).add(cone(.13,.24,10),'gold',.32,0,0,{rz:-Math.PI/2}).add(rod(.09,.09,.05,10),'gold',.1,0,0,{rz:-Math.PI/2}).add(rod(.09,.09,.05,10),'gold',-.14,0,0,{rz:-Math.PI/2})
  rocket.add(box(.16,.02,.3),'gold',-.2,0,0).add(box(.16,.3,.02),'gold',-.2,0,0).add(rod(.012,.012,.6,4),'bamboo',-.5,-.05,0,{rz:-Math.PI/2}).add(ball(.075,8),'light',-.26,0,0,{glow:4,c:'#ffb347'})
  const nut=new Sculpt();nut.add(ball(.13,10),'light',0,0,0,{glow:1.6,c:'#ff9c3a'}).add(ball(.09,8),'light',-.09,0,0,{glow:4,c:'#fff0b0'})
  // The rice-cake gun: a smug square of nian gao behind a pocket cannon.
  const cake=new Sculpt();cake.add(soft(.62,.62,.66,.13),'dough',0,.46,0).add(soft(.64,.13,.68,.05),'paper',0,.62,0,{tint:1,c:'#ffffff'}).add(ball(.05,7),'dark',.31,.53,-.13).add(ball(.05,7),'dark',.31,.53,.13).add(box(.05,.05,.15),'dark',.31,.4,0)
    .add(rod(.1,.14,.5,10),'iron',.42,.84,0,{rz:-1.35}).add(ring(.12,.03,12,6),'gold',.64,.89,0,{ry:Math.PI/2}).add(ball(.17,10),'gold',.16,.8,0)
  for(const k of [-1,1])cake.add(rod(.2,.2,.08,12),'wood',.02,.2,k*.36,{rx:Math.PI/2}).add(ball(.06,6),'gold',.02,.2,k*.41)
  const star=new Sculpt();for(let i=0;i<5;i++)star.add(cone(.05,.16,4),'light',Math.sin(i*1.2566)*.07,Math.cos(i*1.2566)*.07,0,{rz:-i*1.2566,glow:1.5,c:'#ffd94a'});star.add(ball(.075,6),'light',0,0,0,{glow:1.5,c:'#ffd94a',s:[1,1,.6]})
  return {rocket:rocket.instanced(mat,90,{receive:false}),nut:nut.instanced(mat,70,{receive:false}),cake:cake.instanced(mat,12),star:star.instanced(mat,48,{cast:false})}
}
export class Actors{
  constructor(stage,fx,overlay){
    this.stage=stage;this.fx=fx;this.over=overlay;this.root=new THREE.Group();stage.scene.add(this.root)
    this.heroes=new Map();this.mat=uber();this.m=models(this.mat);this.root.add(...Object.values(this.m))
    this.marks=new Marks(this.root);this.streaks=new Streaks(this.root);this.age=0;this.turrets=new Map()
    const bell=lathe([[.98,0],[.93,.12],[.86,.5],[.84,1.2],[.72,1.7],[.4,1.98],[.001,2.06]],24)
    this.bell=new THREE.InstancedMesh(bell,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:{T:clock},
      vertexShader:'varying vec3 n,e;varying vec2 q;void main(){q=uv;vec4 m=modelViewMatrix*instanceMatrix*vec4(position,1.);n=normalMatrix*mat3(instanceMatrix)*normal;e=-m.xyz;gl_Position=projectionMatrix*m;}',
      fragmentShader:`varying vec3 n,e;varying vec2 q;uniform float T;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(e))),2.2);float g=smoothstep(.93,1.,sin(q.y*34.))+smoothstep(.96,1.,sin(q.x*50.))*step(q.y,.6);
        gl_FragColor=vec4(vec3(1.,.72,.25)*(f*.95+g*.16+.05+.12*pow(max(0.,sin(q.y*7.-T*3.)),12.)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`}),10)
    this.bell.frustumCulled=false;this.bell.renderOrder=5;this.root.add(this.bell)
  }
  pos(id){return this.heroes.get(id)?.at}
  event(e,s,me){
    const x=mx(e.x),z=mz(e.y),h=this.heroes.get(e.pid),p=s.players.find(q=>q.id===e.pid)
    if(e.type==='fire')this.fx.burst('spark',x+Math.cos(p?.angle||0)*.7,1,z+Math.sin(p?.angle||0)*.7,.55)
    else if(e.type==='dash')this.fx.burst('dust',x,.2,z,1.1)
    else if(e.type==='hit'){
      this.fx.burst('star',x,1.1,z,.8);if(h)h.flinch=.22
      if(e.pid===me)this.stage.kick(.42)
    }else if(e.type==='shield'){this.fx.burst('gold',x,1.1,z,1.5);this.over.pop('铛！',x,2.3,z,{color:'#ffe9a0',size:19})}
    else if(e.type==='burst'){this.fx.burst('boom',x,.5,z,1.35);this.fx.burst('dust',x,.3,z,2);const n=this.pos(me);if(n)this.stage.kick(clamp(.8-Math.hypot(n.x-x,n.z-z)*.05,.15,.8))}
    else if(e.type==='pickup')this.fx.burst('gold',x,.7,z,.55)
    else if(e.type==='score'&&e.text){const own=e.pid===me||e.pid==null;this.over.pop(e.text,h?h.at.x:x,2.5,h?h.at.z:z,{color:own?'#ffe27a':'#fff6e6',size:own?20:15,life:own?1.15:.9})}
  }
  // `age` is the time since the last snapshot, so rockets stay smooth online.
  update(s,me,dt,arena){
    const t=clock.value,k=near(17,dt),seen=new Set(),{marks,streaks}=this;marks.begin();streaks.begin()
    let bells=0,stars=0
    for(const p of s.players){
      seen.add(p.id);let h=this.heroes.get(p.id)
      const x=mx(p.x),z=mz(p.y),vx=p.vx*S,vz=p.vy*S,speed=Math.hypot(vx,vz)
      if(!h){h=new Hero(p.skin);h.at={x,z,y:0,a:p.angle,vx:0,vz:0};h.tum=0;h.flinch=0;this.heroes.set(p.id,h);this.root.add(h.group)}
      const a=h.at,far=Math.hypot(x-a.x,z-a.z)>6
      if(speed>17.5&&!(p.dashing>0)&&h.tum<=0&&s.phase==='play'){
        h.tum=h.tumFor=.7;h.throwA=Math.atan2(vz,vx);if(Math.random()<.6||p.id===me)this.over.pop(pick(OUCH),x,2.2,z,{color:'#fff',line:'#b3261a',size:18,turn:(Math.random()-.5)*.5})
        this.fx.burst('dust',x,.3,z,1.3)
      }
      const was=h.tum;h.tum=Math.max(0,h.tum-dt);if(was>0&&!h.tum)this.fx.burst('dust',a.x,.1,a.z,1.2)
      h.flinch=Math.max(0,h.flinch-dt)
      a.x=far?x:mix(a.x,x+vx*.03,k);a.z=far?z:mix(a.z,z+vz*.03,k);a.a=far?p.angle:swing(a.a,p.angle,near(15,dt))
      const lift=arena?.height?.(p,a)||0;h.base=mix(h.base||0,lift,near(14,dt))
      a.y=h.base+(h.tum>0?Math.sin(Math.PI*(1-h.tum/h.tumFor))*1.25:0)
      const run=h.tum>0?6:Math.min(speed,p.dashing>0?9:7),d=speed>.2?1/speed:0
      a.vx=h.tum>0?Math.cos(h.throwA)*run:vx*d*run;a.vz=h.tum>0?Math.sin(h.throwA)*run:vz*d*run
      h.update({...a,skin:p.skin,ground:true,dash:p.dashing,tumble:h.tum,inv:p.inv>0&&!(p.stun>0)?p.inv:0,stack:arena?.stack?.(p)||[],size:1+(h.flinch>0?Math.sin(h.flinch*30)*.12:0)},dt,t)
      arena?.dress?.(p,h,dt,t)
      const own=p.id===me,by=h.base+.025
      marks.put(0,a.x,a.z,.92,{y:by-.01,alpha:h.tum>0?.55:1})
      if(p.team!=null&&s.teams)marks.put(1,a.x,a.z,own?1.32:.94,{c:TEAM[p.team],y:by})
      if(own){
        marks.put(2,a.x,a.z,1.12,{c:p.team!=null&&s.teams?'#fff2c0':SELF,a:1-clamp(p.dashCd/(p.dashMax||2)),b:1-clamp(p.fireCd/(p.fireMax||.5)),y:by+.004})
        const g=this.aim??p.angle;marks.put(5,a.x,a.z,1.62,{c:SELF,turn:Math.atan2(-Math.cos(g),-Math.sin(g)),y:by+.006,alpha:.95})
        if(this.aimLine)streaks.put(a.x+Math.cos(g)*1.5,.25,a.z+Math.sin(g)*1.5,Math.cos(g)*9,0,Math.sin(g)*9,.09,SELF,1.3,{line:1})
      }
      if(p.shield)place(this.bell,bells++,a.x,h.base,a.z,{ry:t*.5,s:.98+.02*Math.sin(t*4)})
      if(p.stun>0||h.tum>0)for(let i=0;i<3;i++){const g=t*7+i*2.094;place(this.m.star,stars++,a.x+Math.cos(g)*.46,a.y+2.05+Math.sin(g*2)*.05,a.z+Math.sin(g)*.46,{ry:g,s:1.3})}
      if(p.dashing>0)for(const off of [-.3,0,.3])streaks.put(a.x-Math.sin(a.a)*off,.8+Math.abs(off),a.z+Math.cos(a.a)*off,-vx*.09,0,-vz*.09,.26,coat(p),2.2)
    }
    for(const [id,h] of this.heroes)if(!seen.has(id)){h.dispose();this.heroes.delete(id)}
    commit(this.bell,bells);commit(this.m.star,stars)
    let r=0,n=0;const age=Math.min(this.age,.09)
    for(const o of s.shots){
      const x=mx(o.x+o.vx*age),z=mz(o.y+o.vy*age),v=Math.hypot(o.vx,o.vy)||1,cx=o.vx/v,cz=o.vy/v,q=s.players.find(p=>p.id===o.owner),pet=o.type==='pet'
      const c=q?s.teams?TEAM[q.team]:coat(q):'#ff8a3a',fade=clamp(o.ttl*6)
      if(pet&&n<70)place(this.m.nut,n++,x,.95,z,{ry:-Math.atan2(cz,cx),s:fade})
      else if(!pet&&r<90)place(this.m.rocket,r++,x,1.02,z,{ry:-Math.atan2(cz,cx),rx:t*14,s:1.15*fade,c})
      streaks.put(x-cx*.25,1.02,z-cz*.25,-cx*(pet?1.1:2.1),.05,-cz*(pet?1.1:2.1),pet?.13:.2,pet?'#ff9c3a':'#ffc05a',pet?1.6:2.4)
      marks.put(4,x,z,pet?.5:.75,{c,alpha:.6})
    }
    commit(this.m.rocket,r);commit(this.m.nut,n)
    let i=0;const owners=new Set()
    for(const o of s.turrets){
      const x=mx(o.x),z=mz(o.y),q=s.players.find(p=>p.id===o.owner);owners.add(o.owner)
      let u=this.turrets.get(o.owner);if(!u||Math.abs(u.x-x)+Math.abs(u.z-z)>.2){u={x,z,a:0,pop:1};this.turrets.set(o.owner,u);this.fx.burst('dust',x,.2,z,1)}
      let foe=s.boss||null;if(!foe)for(const p of s.players)if(p.id!==o.owner&&!(q&&p.team!=null&&p.team===q.team)&&(!foe||Math.hypot(p.x-o.x,p.y-o.y)<Math.hypot(foe.x-o.x,foe.y-o.y)))foe=p
      if(foe)u.a=swing(u.a,Math.atan2(foe.y-o.y,foe.x-o.x),near(8,dt))
      if(o.cd>(u.cd??0)+.4)u.pop=1;u.cd=o.cd;u.pop=Math.max(0,u.pop-dt*3.5)
      const sq=1+Math.sin(u.pop*9)*.22*u.pop,tone=q?(s.teams?TEAM[q.team]:coat(q)):'#fff'
      if(i<12)place(this.m.cake,i++,x,0,z,{ry:-u.a,s:[1.15*(2-sq),1.15*sq,1.15*(2-sq)],c:tone})
      marks.put(0,x,z,.7);marks.put(3,x,z,.78,{c:tone,a:clamp(o.ttl/6)})
    }
    for(const id of this.turrets.keys())if(!owners.has(id))this.turrets.delete(id)
    commit(this.m.cake,i)
  }
  finish(){this.marks.end();this.streaks.end()}
  names(s,me,arena){
    const o=this.over,c=o.c
    for(const p of s.players){
      const h=this.heroes.get(p.id);if(!h)continue
      const a=h.at,extra=arena?.crown?.(p)||0,q=o.at(a.x,a.y+2.12+extra,a.z);if(q.out||q.x<-40||q.x>o.w+40)continue
      const own=p.id===me,team=p.team!=null&&s.teams
      if(own){
        const y=q.y-19*o.unit+Math.sin(clock.value*5)*3,r=8.5*o.unit;c.save();c.translate(q.x,y-9*o.unit);c.beginPath();c.moveTo(-r,-r*.7);c.lineTo(r,-r*.7);c.lineTo(0,r*.72);c.closePath();c.lineJoin='round';c.lineWidth=4;c.strokeStyle='#4a1508';c.stroke();c.fillStyle='#ffd23f';c.fill();c.restore()
        o.text('你',q.x,q.y-6*o.unit,{size:14,color:'#ffe27a'})
      }else o.text(p.name,q.x,q.y-4*o.unit,{size:11.5,color:team?(p.team?'#a9cbff':'#ffb9a8'):'#fff4e2',weight:700})
      arena?.badge?.(p,q.x,q.y-(own?34:19)*o.unit,o,me)
    }
  }
  sweep(){for(const h of this.heroes.values())h.dispose();this.heroes.clear();this.turrets.clear();for(const m of [...Object.values(this.m),this.bell])commit(m,0);this.marks.begin();this.streaks.begin();this.finish()}
}
