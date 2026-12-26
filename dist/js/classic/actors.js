// Everything that exists in every mode: relatives, rockets, turrets, shields,
// and floor marks. Field pixels become metres here.
import * as THREE from '../../vendor/three.js'
import {uploadUsed} from '../kit/buffer.js'
import {lightHero} from '../play/portrait.js'
import {Hero} from '../kit/character.js'
import {CAST} from '../cast.js'
import {geometry,batch,place,commit,clock,TONE} from './sculpt.js'
import {Marks,TEAM} from './decals.js'
import {MAGNET,PARRY} from './rules.js'
export const S=1/40,mx=x=>(x-600)*S,mz=y=>(y-360)*S
export const mix=(a,b,f)=>a+(b-a)*f,near=(k,dt)=>1-Math.exp(-dt*k),clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
export const swing=(a,b,f)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*f
const SELF='#71ffdb'
const SIZE=1.16
const EMPTY=[]
// Between 30 Hz snapshots carry the previous velocity forward, then damp the
// correction. Constant speed has no frame-rate-dependent chase lag. Stops and
// impulses ease in without extrapolating more than one simulation tick.
export function followActor(a,x,z,vx,vz,age,dt,follow,snap){
  const lead=Math.min(age,1/30),advance=Math.min(dt,1/30)
  const tx=x+vx*lead,tz=z+vz*lead
  if(snap){a.x=x;a.z=z}
  else{
    const across=age>1/30?Math.max(0,advance-(age-1/30)):advance
    a.x=mix(a.x+(a.dx||0)*across,tx,follow)
    a.z=mix(a.z+(a.dz||0)*across,tz,follow)
  }
  // Same 85 px corners and 24 px body as the movement solver. Between
  // snapshots a dash cannot slide past a rail while waiting for the bounce.
  const cx=clamp(a.x,-12.875,12.875),cz=clamp(a.z,-6.875,6.875)
  const dx=a.x-cx,dz=a.z-cz,limit=(85-24)*S
  const length2=dx*dx+dz*dz
  if(length2>limit*limit){
    const scale=limit/Math.sqrt(length2)
    a.x=cx+dx*scale;a.z=cz+dz*scale
  }
  a.dx=vx;a.dz=vz
}
// Seconds a leg needs to swing through the ball.
export const KICK=.34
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
      fragmentShader:`varying vec2 q;varying vec4 c;varying float m;uniform float T;void main(){float a=(1.-q.y*q.y);if(m>.5)a*=.45+.55*step(.45,fract(q.x*9.-T*2.));else a*=pow(1.-q.x,1.6);gl_FragColor=vec4(c.rgb*a,a*c.a);${TONE}}`}))
    this.mesh.material.forceSinglePass=true;this.mesh.frustumCulled=false;this.mesh.renderOrder=7;parent.add(this.mesh)
  }
  begin(){this.n=0}
  put(x,y,z,dx,dy,dz,width,color,power=1,{solid=0,line=0}={}){
    if(this.n>=this.max)return
    const i=this.n++;this.a.setXYZ(i,x,y,z);this.d.setXYZ(i,dx,dy,dz);this.tmp.set(color).multiplyScalar(power);this.c.setXYZW(i,this.tmp.r,this.tmp.g,this.tmp.b,solid);this.w.setXY(i,width,line)
  }
  end(){this.g.instanceCount=this.n;this.mesh.visible=this.n>0;for(const k of ['a','d','c','w'])uploadUsed(this[k],this.n)}
  free(){this.g.dispose();this.mesh.material.dispose();this.mesh.removeFromParent()}
}
export class Actors{
  constructor(stage,fx,overlay){
    this.stage=stage;this.fx=fx;this.over=overlay;this.root=new THREE.Group();stage.scene.add(this.root)
    this.byId=new Map();this.owners=new Set()
    this.heroes=new Map();this.m={rocket:batch('pao',90),nut:batch('nut',70),cake:batch('cake',12)};this.root.add(...Object.values(this.m))
    this.marks=new Marks(this.root);this.streaks=new Streaks(this.root);this.age=0;this.turrets=new Map()
    const bell=geometry('ward')
    this.bell=new THREE.InstancedMesh(bell,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:{T:clock},
      vertexShader:'varying vec3 n,e;varying vec2 q;void main(){q=uv;vec4 m=modelViewMatrix*instanceMatrix*vec4(position,1.);n=normalMatrix*mat3(instanceMatrix)*normal;e=-m.xyz;gl_Position=projectionMatrix*m;}',
      fragmentShader:`varying vec3 n,e;varying vec2 q;uniform float T;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(e))),2.2);float g=smoothstep(.93,1.,sin(q.y*34.))+smoothstep(.96,1.,sin(q.x*50.))*step(q.y,.6);
        gl_FragColor=vec4(vec3(1.,.72,.25)*(f*.95+g*.16+.05+.12*pow(max(0.,sin(q.y*7.-T*3.)),12.)),1.);${TONE}}`}),10)
    this.bell.material.forceSinglePass=true;this.bell.frustumCulled=false;this.bell.renderOrder=5;this.root.add(this.bell)
  }
  pos(id){return this.heroes.get(id)?.at}
  event(e,s,me){
    const x=mx(e.x),z=mz(e.y),h=this.heroes.get(e.pid),p=s.players.find(q=>q.id===e.pid)
    if(e.type==='fire')this.fx.burst('spark',x+Math.cos(p?.angle||0)*.7,1,z+Math.sin(p?.angle||0)*.7,.55)
    else if(e.type==='dash')this.fx.burst('dust',x,.2,z,1.1)
    else if(e.type==='hit'){
      this.fx.burst('star',x,1.1,z,.8);if(h){h.flinch=.22;h.strike(e.by==null?.05:.07,.06)}
      const by=this.heroes.get(e.by)
      if(by&&h&&Math.hypot(by.at.x-h.at.x,by.at.z-h.at.z)<3.8)by.strike(.05)
      if(e.pid===me)this.stage.kick(.42)
    }else if(e.type==='shield'){this.fx.burst('gold',x,1.1,z,.68)}
    else if(e.type==='burst'){
      const n=this.pos(me),dist=n?Math.hypot(n.x-x,n.z-z):Infinity
      if(!e.caller||e.caller===me)this.fx.burst(e.r?'spark':'gold',x,.5,z,e.r?.62:.85,e.caller?'#ffdf85':undefined)
      if(!e.caller&&dist<5)this.stage.kick(.38*(1-dist/5))
    }
    else if(e.type==='kick'){
      const own=e.pid===me,power=e.power||0;if(h){h.kick=KICK;if(power>.35)h.strike(.02+.04*power)}
      this.fx.burst('dust',x,.25,z,.7+power)
      if(own)this.stage.kick(.1+.3*power)
    }
    else if(e.type==='pickup')this.fx.burst('gold',x,.7,z,.55)
  }
  // `age` is the time since the last snapshot, so rockets stay smooth online.
  update(s,me,dt,arena){
    const t=clock.value,k=near(17,dt),{byId,owners,marks,streaks}=this;marks.begin();streaks.begin()
    byId.clear();owners.clear()
    for(const p of s.players)byId.set(p.id,p)
    const local=byId.get(me),sun=this.stage.mood.sunAt
    const sx=-sun[0]/sun[1],sz=-sun[2]/sun[1]
    let bells=0
    for(const p of s.players){
      let h=this.heroes.get(p.id)
      const x=mx(p.x),z=mz(p.y),vx=p.vx*S,vz=p.vy*S,speed=Math.hypot(vx,vz)
      if(!h){h=new Hero(p.skin);h.at={x,z,y:0,a:p.angle,vx:0,vz:0};h.tum=0;h.flinch=0;this.heroes.set(p.id,h);this.root.add(h.group)}
      const a=h.at,far=Math.hypot(x-a.x,z-a.z)>6
      if(speed>17.5&&!(p.dashing>0)&&h.tum<=0&&s.phase==='play'){
        h.tum=h.tumFor=.7;h.throwA=Math.atan2(vz,vx)
        this.fx.burst('dust',x,.3,z,1.3)
      }
      const was=h.tum;h.tum=Math.max(0,h.tum-dt);if(was>0&&!h.tum)this.fx.burst('dust',a.x,.1,a.z,1.2)
      h.flinch=Math.max(0,h.flinch-dt)
      const self=p.id===me,follow=self?near(44,dt):k
      followActor(a,x,z,vx,vz,this.age,dt,follow,far||h.at.dx==null)
      const facing=arena?.turn?.(p)??p.angle
      a.a=far?facing:swing(a.a,facing,near(self?36:15,dt))
      const lift=arena?.height?.(p,a)||0
      h.base=s.mode==='rhythm'&&lift>0?lift:mix(h.base||0,lift,near(14,dt))
      a.y=h.base+(p.hop>0?Math.sin(Math.PI*Math.max(0,p.hop-Math.min(this.age,1/30))/.62)*2:0)+(h.tum>0?Math.sin(Math.PI*(1-h.tum/h.tumFor))*1.25:0)
      const run=h.tum>0?6:Math.min(speed,p.dashing>0?9:7),d=speed>.2?1/speed:0
      a.vx=h.tum>0?Math.cos(h.throwA)*run:vx*d*run;a.vz=h.tum>0?Math.sin(h.throwA)*run:vz*d*run
      if(p.stun>0&&!h.tum)h.dazed=Math.max(h.dazed,.3)
      h.local=self
      lightHero(h,this.stage,s.mode,self,p)
      // Keep a narrow patch of separation where remote costumes overlap the
      // local player. Preserve team feet, attack ranges and the actual root.
      if(!self&&local){
        const overlap=clamp((112-Math.hypot(local.x-p.x,local.y-p.y))/70)
        h.occlusion=mix(h.occlusion||0,overlap,near(12,dt))
        h.visualScale*=1-.093*h.occlusion
        h.portrait.w*=1-.21*h.occlusion
      }
      arena?.act?.(p,h,t,dt)
      // A dash spins the body into a seat-first slam. Riders keep their own pose.
      const body=h.motion??={vy:0,fireCd:0}
      body.x=a.x;body.y=a.y;body.z=a.z;body.a=a.a;body.vx=a.vx;body.vz=a.vz
      body.ground=!h.tum&&!(p.hop>0);body.dash=h.pose?0:p.tailwind||0;body.tumble=h.tum
      body.sway=arena?.sway?.(p)||0;body.inv=p.inv>0&&!(p.stun>0)?p.inv:0
      body.stack=arena?.stack?.(p)||EMPTY;body.size=SIZE*(1+(h.flinch>0?Math.sin(h.flinch*30)*.12:0))
      h.update(body,dt,t)
      arena?.dress?.(p,h,dt,t)
      const own=self,by=h.base+.025,height=Math.max(0,a.y-h.base)
      // The foot contact belongs on the current platform, including the
      // rising drum. Batch it with all other marks instead of doubling blobs.
      h.blob.visible=false
      marks.put(5,a.x,a.z,(own?1.18:1.05)*(1+height*.09),{a:sx,b:sz,y:by,alpha:(own?1:.88)/(1+.62*height)})
      if(p.team!=null&&s.teams)marks.put(1,a.x,a.z,own?1.34:.94,{c:TEAM[p.team],a:p.team,y:by+.002,alpha:own?.69:.67})
      if(own)marks.put(1,a.x,a.z,1.04,{c:SELF,alpha:.69,y:by+.004})
      if(p.shield)place(this.bell,bells++,a.x,h.base,a.z,{ry:t*.5,s:1.08+.02*Math.sin(t*4)})
      if(p.parry>0||p.magnet>MAGNET.unguarded&&!own||p.charge>0){
        const r=p.parry>0?1.5:1.35
        marks.put(3,a.x,a.z,r,{a:p.parry/PARRY||p.magnet/MAGNET.span||p.charge,b:.8,alpha:p.magnet>0?(own?.32:.4):.8,c:p.parry>0||p.magnet>MAGNET.unguarded?'#73fffc':'#ffcc34',y:by+.009})
      }
      if(p.tailwind>0)for(const off of [-.24,.24])streaks.put(a.x-Math.sin(a.a)*off,.8+Math.abs(off),a.z+Math.cos(a.a)*off,-vx*.09,0,-vz*.09,.26,coat(p),.84)
    }
    for(const [id,h] of this.heroes)if(!byId.has(id)){h.dispose();this.heroes.delete(id)}
    commit(this.bell,bells)
    let r=0,n=0;const age=Math.min(this.age,1/30)
    for(const o of s.shots){
      const x=mx(o.x+o.vx*age),z=mz(o.y+o.vy*age),v=Math.hypot(o.vx,o.vy)||1,cx=o.vx/v,cz=o.vy/v,q=byId.get(o.owner),pet=o.type==='pet'
      const c=q?s.teams?TEAM[q.team]:coat(q):'#ff8a3a',fade=clamp(o.ttl*6)
      if(pet&&n<70)place(this.m.nut,n++,x,.95,z,{ry:-Math.atan2(cz,cx),s:fade})
      else if(!pet&&r<90)place(this.m.rocket,r++,x,1.02,z,{ry:-Math.atan2(cz,cx),rx:t*14,s:1.15*fade,c})
      const hostile=!q||q.id!==me&&(!s.teams||q.team!==local?.team)
      const length=hostile?1.95:1.18
      streaks.put(x,1.02,z,-cx*length,.02,-cz*length,hostile?.19:.12,hostile?'#ff8247':'#82c8dc',hostile?1.38:.87)
      if(hostile)arena.cues.arrow({x:x-cx*1.62,z:z-cz*1.62},{x,z},{color:'#ff9357',width:.26})
      else marks.put(4,x,z,.5,{c,alpha:.32})
    }
    commit(this.m.rocket,r);commit(this.m.nut,n)
    let i=0
    for(const o of s.turrets){
      const x=mx(o.x),z=mz(o.y),q=byId.get(o.owner);owners.add(o.owner)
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
    if(!arena.badge&&s.mode!=='ball')return
    const o=this.over,visible=[]
    const self=this.pos(me)
    const selected=s.reveal?s.spy:s.voteTime?this.byId.get(me)?.vote:null
    if(self)visible.push(o.at(self.x,self.y+2.4,self.z))
    // Identify suspects or a protected ball carrier. The last kicker can be
    // across the pitch, and a cracker needs only the remaining fuse time.
    for(const p of s.players){
      if(s.mode==='ball'&&(p.id===me||p.id!==s.ball.last||!(s.t<s.ball.trapUntil||p.charge>.2)))continue
      if(s.mode==='loot'&&(p.id===me||p.bag<5))continue
      if(s.mode==='bomb'&&p.id!==s.holder)continue
      const a=this.pos(p.id);if(!a)continue
      const q=o.at(a.x,a.y+2.32+(arena.crown?.(p)||0),a.z)
      if(q.out||q.x<0||q.x>o.w)continue
      if(s.mode==='loot'){
        const badgeY=q.y-6*o.unit
        if(visible.some(d=>Math.abs(d.x-q.x)<49*o.unit&&Math.abs(d.y-badgeY)<25*o.unit))continue
        visible.push({x:q.x,y:badgeY})
      }
      const identify=p.id!==me&&(s.mode==='ball'||s.mode==='boss'&&!s.reveal&&(s.voteTime?p.id===selected:p.suspect>0))
      if(identify&&!visible.some(d=>Math.abs(d.x-q.x)<72*o.unit&&Math.abs(d.y-q.y)<24*o.unit)){
        visible.push(q)
        o.text(p.name,q.x,q.y-4*o.unit,{size:12,color:'#fff',chip:'#111921db',line:null,weight:600})
      }
      if(p.id!==me||s.mode==='boss'||s.mode==='bomb')arena.badge?.(p,q.x,q.y-18*o.unit,o,me)
    }
  }
  sweep(){for(const h of this.heroes.values())h.dispose();this.heroes.clear();this.turrets.clear();for(const m of [...Object.values(this.m),this.bell])commit(m,0);this.marks.begin();this.streaks.begin();this.finish()}
}
