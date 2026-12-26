// 年兽疑云: the temple square, one towering nian, and a traitor among relatives.
import {Arena,Signs,mood,mx,mz,near,mix,clamp} from './arena.js'
import {prop,clock} from './sculpt.js'
import {lightGiant} from '../play/portrait.js'
import {Beast} from './beast.js'
import {HAZARD,ACTION} from '../play/telegraph.js'
import {BOSS_CONTACT} from './rules.js'
// Only the next allied strike can establish the next duet window. Other
// pending strikes become visible in turn. Danger never competes for this slot.
export function lightningCues(c,zones,me){
  let own,next
  for(const z of zones)if(z.caller){
    if(z.caller===me)own=z
    else if(!next||z.time<next.time)next=z
  }
  const bolt=(z,alpha)=>c.disc({x:mx(z.x),z:mz(z.y)},z.r/40,{style:'charge',color:ACTION,progress:z.progress,alpha})
  if(next)bolt(next,.46)
  if(own)bolt(own,1)
  for(const z of zones)if(z.type==='warning'&&!z.caller){
    c.disc({x:mx(z.x),z:mz(z.y)},z.r/40,{style:'warn',color:HAZARD,progress:z.progress})
  }
}

export default class Boss extends Arena{
  static mood=mood({top:'#120a26',mid:'#43264f',low:'#b04a3a',fog:'#35234a',near:54,far:90,hills:'#3a2140',sun:'#ffdea3',sunAt:[-10,22,14],sunPower:2.06,sky:'#7fabe2',ground:'#564a61',fill:.87,exposure:1.05,weather:{snow:.3}})
  static ground=`void surface(vec2 p,inout S s){
    float d=field(p),r=length(p),t=atan(p.y,p.x);vec3 a=slab(p,vec2(1.45,1.45),0.);float j=smoothstep(.012,.05,a.x);
    s.c=mix(vec3(.065,.073,.095),mix(vec3(.094,.143,.213),vec3(.153,.184,.234),a.y)*(.88+.21*f2(p*1.9+a.z*8.)),j);s.r=mix(.95,.55+.3*a.z,j);s.h=j*.035+a.z*.012;
    if(r<7.05){ // A great bronze and stone wheel: trigrams around a yin and yang of clouds.
      float ringId=r<2.1?0.:r<4.?1.:r<6.4?2.:3.;float g=min(min(abs(r-2.1),abs(r-4.)),min(abs(r-6.4),abs(r-7.)));float n=ringId<1.5?8.:ringId<2.5?16.:32.;float sp=ringId<.5?1.:abs(fract(t/6.2832*n)-.5);sp=(.5-sp)*6.2832/n*r;if(ringId<.5)sp=1.;
      j=smoothstep(.01,.05,min(g,sp));vec3 base=ringId<.5?vec3(.22,.095,.063):ringId<1.5?vec3(.107,.151,.17):ringId<2.5?vec3(.139,.136,.111):vec3(.123,.175,.184);
      s.c=mix(vec3(.05,.04,.04),base*(.82+.22*f2(p*2.6)),j);s.h=j*.035;s.r=.5;
      float gold=smoothstep(.03,0.,min(abs(r-2.1),abs(r-6.4))-.055);
      vec2 q=p;float s1=length(q-vec2(0.,.95)),s2=length(q+vec2(0.,.95));float yy=step(0.,q.x);yy=s1<.95?0.:s2<.95?1.:yy;if(r<1.9){s.c=mix(s.c,mix(vec3(.62,.55,.44),vec3(.06,.05,.06),yy),.85);float e=min(s1,s2);if(e<.28)s.c=mix(vec3(.06,.05,.06),vec3(.62,.55,.44),s1<s2?0.:1.);}
      if(r>4.4&&r<6.){float sec=floor(t/6.2832*8.+.5),lt=(t-sec*6.2832/8.)*r;float row=floor((r-4.55)/.46);float bar=step(0.,row)*step(row,2.)*smoothstep(.02,.0,abs(fract((r-4.55)/.46)-.42)*.46-.1)*smoothstep(.02,0.,abs(lt)-.95);float br=step(.5,h2(vec2(sec+9.,row)));bar*=1.-br*smoothstep(.16,.13,abs(lt));gold=max(gold,bar);}
      // Recess the bronze engravings so that they read as the floor even
      // when several danger discs cross the same section of the wheel.
      s.h-=gold*.017;
      inlay(s,vec3(.52,.37,.173),gold*.36);}
    // Claw marks and burnt cracks.
    for(int i=0;i<6;i++){vec2 c=vec2(sin(float(i)*4.1)*10.,cos(float(i)*2.3)*6.);vec2 q=(p-c)*rot(float(i)*1.9);for(int k=0;k<3;k++){float l=abs(q.y-.32*float(k)+.12*sin(q.x*2.))-.055*(1.-abs(q.x)/1.4);float m=smoothstep(.03,0.,l)*step(abs(q.x),1.4);s.h-=m*.05;s.c*=1.-.65*m;}}
    if(abs(p.x)<1.9&&p.y<-7.4){float f=smoothstep(1.9,1.86,abs(p.x));s.c=mix(s.c,vec3(.46,.035,.03)*(.8+.3*n2(p*vec2(30.,8.))),f);s.r=.95;float g=smoothstep(.03,0.,abs(abs(p.x)-1.62)-.05);inlay(s,vec3(.75,.5,.2),g);}
    puddle(s,p,.33);litter(s,p,.07,vec3(.62,.05,.03));snow(s,p,mix(.1,.84,smoothstep(-1.4,1.3,d)));}`
  build(s){
    this.s=s;this.lightProfile={...this.constructor.mood}
    this.beast=new Beast(this.live);lightGiant(this.beast.lion,this.stage,false);this.b=null;this.dim=1;this.show=0
    this.under=this.decal(6.4,`
      if(d>R*1.49)discard;
      vec2 q=p/R-vec2(.135,-.17);
      float penumbra=max(0.,1.-dot(q,q)*.67);
      put(o,paint(vec3(.012,.001,.008),penumbra*penumbra*.78));
      put(o,paint(vec3(.024,.007,.011),band(d-R,.081)*.88));
      vec3 ember=mix(vec3(.95,.62,.23),vec3(1.,.135,.043),k);
      o+=glow(ember*(.78+k*.28*sin(T*8.)),band(d-R,.044));`,{order:0})
    this.cage=prop('cage');this.cage.visible=false;this.live.add(this.cage)
    this.spots=[];const sg=new Signs(['年兽庙']);sg.put('年兽庙',0,5.35,-12.95,2.9,{rx:.14});this.root.add(sg.mesh(1.6))
  }
  update(s,p,dt,me){
    this.s=s;const t=clock.value,o=s.boss,k=near(9,dt);this.boss=o
    if(o){
      const x=mx(o.x),z=mz(o.y);this.b??={x,z}
      const speedScale=dt>0?k/dt:0,vx=(x-this.b.x)*speedScale,vz=(z-this.b.z)*speedScale;this.b.x=mix(this.b.x,x,k);this.b.z=mix(this.b.z,z,k)
      const foe=s.players.reduce((a,q)=>!a||Math.hypot(q.x-o.x,q.y-o.y)<Math.hypot(a.x-o.x,a.y-o.y)?q:a,null),angry=o.hp/o.maxHp<.45
      if(angry&&!this.angry&&s.phase==='play'){this.beast.roar=1.2;this.stage.kick(.8);}
      this.angry=angry;let hazards=0
      for(const z of s.zones)if(!z.caller)hazards++
      if(hazards>(this.count||0)){this.beast.roar=1;this.fx.burst('dust',this.b.x,.2,this.b.z,1.25)}
      this.count=hazards
      if(this.hp!=null&&o.hp<this.hp)this.beast.hurt=Math.min(1,this.beast.hurt+.5);if(this.hp!=null&&o.hp>this.hp){this.fx.burst('star',this.b.x,3.4,this.b.z,1.4)}this.hp=o.hp
      this.beast.update({x:this.b.x,z:this.b.z,face:s.phase==='intro'?Math.atan2(16-z,(s.round%2?13:-13)-x):foe?Math.atan2(foe.y-o.y,foe.x-o.x):Math.PI/2,speed:Math.hypot(vx,vz),angry},dt,t)
      if(angry&&(this.steam=(this.steam||0)-dt)<0){this.steam=.45;const a=this.beast.a;this.fx.burst('spark',this.b.x+Math.cos(a)*2.9,2.7,this.b.z+Math.sin(a)*2.9,.45)}
      this.under.at(x,z,(o.r+BOSS_CONTACT)/40,angry?1:0)
    }else{this.under.hide();if(this.b){if(!this.beast.away){this.fx.burst(s.bossWon?'boom':'dust',this.b.x,2,this.b.z,3);this.fx.burst('gold',this.b.x,3,this.b.z,3);this.stage.kick(1);this.cheer=2}this.beast.leave(dt,s.bossWon)}}
    lightningCues(this.cues,s.zones,me)
    // The square dims for the vote, leaving everyone in a pool of light.
    this.dim=mix(this.dim,s.voteTime?.28:s.reveal?.5:1,near(3,dt))
    const m=this.constructor.mood
    this.stage.sun.intensity=m.sunPower*this.dim
    this.lightProfile.fill=m.fill*(.3+.7*this.dim);this.stage.mood=this.lightProfile
    this.stage.scene.environmentIntensity=(m.env??.5)*this.dim
    this.ground.level.value=.35+.65*this.dim
    for(const q of s.players){
      const a=this.actors.pos(q.id);if(!a)continue
      if(s.voteTime||s.reveal){
        const subject=s.reveal?q.id===s.spy:q.id===p.vote
        const c=subject?s.reveal?'#ff4a2a':'#ffa752':q.id===me?'#7fd9ef':'#ffd9a0'
        const power=subject?.92:q.id===me?.46:.16
        this.actors.marks.put(6,a.x,a.z,subject?1.83:1.44,{c,y:.02,a:subject?1:0,alpha:power})
      }
      if(o&&q.suspect>0)this.actors.marks.put(1,a.x,a.z,1.5,{c:'#ff2a3a',alpha:clamp(q.suspect*2),y:.05})
      if(q.vote&&s.voteTime){
        const g=this.actors.pos(q.vote),own=q.id===me
        if(g&&Math.hypot(g.x-a.x,g.z-a.z)>(own?.33:1.75)){
          this.actors.streaks.put(a.x,.13,a.z,g.x-a.x,0,g.z-a.z,own?.1:.044,own?'#ffce50':'#ff926f',own?1.2:.36,{line:1})
        }
      }
    }
    if(s.reveal){
      const a=this.actors.pos(s.spy);this.show+=dt
      if(a){this.cage.visible=!!s.caught;const y=Math.max(a.y,9-this.show*this.show*26);this.cage.position.set(a.x,y,a.z);this.cage.rotation.y+=dt*(y>a.y?4:.5);if(s.caught&&y<=a.y&&!this.slam){this.slam=true;this.stage.kick(1);this.fx.burst('dust',a.x,.2,a.z,2.4);}
        if(!s.caught&&!this.slam){this.slam=true;this.fx.burst('boom',a.x,1.5,a.z,1.8);}}
    }
  }
  event(e,s,me){
    if(e.type!=='burst'||!e.caller||e.caller===me||s.phase!=='play')return
    // A chord of simultaneous allied bolts has one short accent.
    const at=e.t??s.t
    if(at<this.chordEnd)return
    this.chordEnd=at+.13
    this.cues.impact({x:mx(e.x),z:mz(e.y)},e.r/40,{color:ACTION,alpha:.46,life:.13,age:s.t-at})
  }
  // Voters point at their suspect. At the reveal the traitor sulks or gloats.
  act(p,h){
    const s=this.s,spy=s.reveal&&p.id===s.spy;h.pose=s.reveal?spy?s.caught?'sad':'hips':s.caught?'cheer':'panic':s.voteTime&&p.vote&&Math.hypot(p.vx,p.vy)<30?'accuse':null;h.mood=s.boss&&this.angry&&Math.hypot(p.x-s.boss.x,p.y-s.boss.y)<200?'scared':null
  }
  turn(p){if(!(this.s?.voteTime&&p.vote))return this.s?.reveal?Math.PI/2:null;const a=this.actors.pos(p.id),b=this.actors.pos(p.vote);return a&&b?Math.atan2(b.z-a.z,b.x-a.x):null}
  // The traitor goes up in the air, clear of the crowd, caged or gloating.
  height(p){const s=this.s;return s?.reveal&&this.slam&&p.id===s.spy?1.9:0}
  badge(p,x,y,o){if(this.boss&&p.suspect>0)o.text('！',x,y-4*o.unit,{size:18,color:'#fff',line:null,chip:'#a23a29'})}
  targets(s,p){
    if(s.voteTime&&p.vote){const a=this.actors.pos(p.vote);return a?[{x:a.x,z:a.z,label:'票',color:'#ff8a3a'}]:[]}
    return this.b&&s.boss?[{x:this.b.x,z:this.b.z,y:2,label:'兽',color:'#ff5a3a',ink:'#fff',big:true}]:[]
  }
  dispose(){this.beast.dispose();super.dispose()}
}
