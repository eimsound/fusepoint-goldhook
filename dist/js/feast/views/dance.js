// 谁偷吃了: the square on New Year's Eve. This file turns the public act state into
// light, camera and motion. All secrets arrive in s.act.mine and concern only `me`.
import * as THREE from '../../../vendor/three.js'
import {release} from '../../kit/engine.js'
import {KIT} from '../../kit/materials.js'
import {CANNON,DIR,TABLE,PERFECT,WINDOW,voteAssist} from '../acts/dance.js'
import {SEATS,SEAT,DUCK,PAY} from '../acts/dance-night.js'
import {HAZARD,READY,ACTION} from '../../play/telegraph.js'
import {pulse as beatAt} from './tempo.js'
import {SceneClip} from './clip.js'
import {buildSet,CHAN} from './dance/set.js'
import {Dishes} from './dance/dishes.js'
import {Beams,Confetti,Fireworks,NightProps,Snow,Strangers,Threads,TINTS} from './dance/effects.js'
import {act,caught,dancer,point,rest,stuffed} from './dance/moves.js'
import {COLOR,Prompts} from './dance/hud.js'

const MOOD={top:'#070d26',mid:'#1d2b5e',low:'#5a3a66',fog:'#1c2750',near:30,far:95,sun:'#ffe8be',sunPower:1.56,sunAt:[-11,20,12],sky:'#849cd4',ground:'#503343',fill:.54,exposure:1.04,rim:'#8fa6ff',rimPower:.7,env:.5}
const FILL=MOOD.fill
const mix=(a,b,k)=>a+(b-a)*k,clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const V=(x,y,z)=>new THREE.Vector3(x,y,z)
const bad=new THREE.Color('#ff2a1a'),good=new THREE.Color('#ffd76a'),fair=new THREE.Color('#5dff9a')
export default class DanceView{
  batchesItems=true
  // The stage is always seen from the front, so left on the screen is left on the pad.
  constructor({stage,level,quality,fx,view}){
    Object.assign(this,{stage,level,quality,fx,view});stage.resize();MOOD.fill=FILL;stage.setMood(MOOD);stage.sky.material.uniforms.stars.value=1
    this.env=stage.scene.environmentIntensity;this.rim=KIT.rim.value.clone()
    this.set=buildSet({level,T:TABLE,cannonAt:CANNON,quality});this.root=this.set.root
    this.dishes=new Dishes(level,TABLE.h+.03,quality==='high');this.beams=new Beams(quality==='low'?4:6);this.snow=new Snow(quality==='low'?260:520);this.fire=new Fireworks();this.confetti=new Confetti(quality==='low'?130:260)
    this.strangers=new Strangers();this.threads=new Threads()
    this.night=new NightProps(this.root,this.strangers)
    this.root.add(this.dishes.mesh,this.dishes.steam,this.beams.mesh,this.snow.mesh,this.fire.mesh,this.confetti.mesh,this.strangers.body,this.strangers.eyes,this.threads.mesh)
    this.moon=this.makeMoon();this.root.add(this.moon)
    // Fixed number of lights: changing it would recompile every material mid-dance.
    this.warm=new THREE.PointLight('#ff9a4a',60,17,1.7);this.warm.position.set(0,3.4,-8.6)
    this.left=new THREE.PointLight('#ff3f8f',60,17,1.6);this.right=new THREE.PointLight('#2fc6ff',60,17,1.6);this.left.position.set(-7.4,5.4,2);this.right.position.set(7.4,5.4,2)
    this.spot=new THREE.PointLight('#ffd9a0',0,7,1.5);this.root.add(this.warm,this.left,this.right,this.spot);stage.scene.add(this.root)
    this.hud=new Prompts();this.now=null;this.light=1;this.boom=0;this.cheer=0;this.step='';this.res='';this.heads=new Map();this.o=new THREE.Object3D()
    this.clip=new SceneClip();this.clip.instances(this.set.people,.76);this.clip.instances(this.set.lights,.17)
    this.nextShell=0
  }
  makeMoon(){
    const m=new THREE.Mesh(new THREE.PlaneGeometry(26,26),new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:false,blending:THREE.AdditiveBlending,
      vertexShader:'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 u;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){float r=length(u),d=smoothstep(.262,.25,r),c=.72+.28*smoothstep(.3,.7,n(u*13.)*.6+n(u*29.)*.4);gl_FragColor=vec4(vec3(1.,.93,.76)*d*c*1.05+vec3(.42,.5,.9)*exp(-r*4.2)*.42*(1.-smoothstep(.7,1.,r)),1.);
        #include <colorspace_fragment>
      }`}))
    m.position.set(-17,27,-58);return m
  }
  // Song time on this screen. It follows the newest snapshot and only ever drifts
  // back slowly, so an unlucky late packet cannot make the lane stutter.
  time(s,dt){
    const at=s.phase==='intro'?-s.left:s.phase==='play'?s.t:this.now??0
    if(this.now==null||Math.abs(at-this.now)>.45)this.now=at
    else{this.now+=dt;if(at>this.now)this.now=at;else if(s.t!==this.lastT)this.now-=Math.min(.004,(this.now-at)*.04)}
    this.now=Math.min(this.now,at+1/15);this.lastT=s.t;return this.now
  }
  event(e,me){
    if(e.type==='bump'){this.fx.burst('star',e.x,e.y,e.z,.7)}
    if(e.type==='cannon'){
      this.boom=1;this.stage.kick(1);for(let i=0;i<3;i++)this.fx.burst('boom',CANNON.x-.4-i*.3,CANNON.y+.2+i*.4,CANNON.z,1.5);this.fx.burst('dust',CANNON.x,CANNON.y,CANNON.z,2.6)
    }
    if(e.type==='truth'){this.told=true;for(let i=0;i<4;i++)this.fire.burst(e.x+(i-1.5)*3.6,e.y+(i%2)*2.6-.6,e.z-3-i,TINTS[i],i?1:1.5);this.confetti.pop(0,1.2,.5)}
    if(e.type==='splat'){this.fx.burst('dust',e.x,.3,e.z,2.4);this.fx.burst('star',e.x,.6,e.z,1.6);this.stage.kick(.8)}
    if(e.type==='cheer')this.fx.burst('gold',e.x,e.y,e.z,.8)
  }
  update(s,me,dt){
    const a=s.act,now=this.time(s,dt),t=this.stage.clock,mine=a.mine||{},self=s.players.find(p=>p.id===me)
    if(!a.beat)return
    const beat=(now-a.beat.at)*a.beat.bpm/60,pulse=Math.pow(1-(beat-Math.floor(beat)),2.2),dark=a.step==='dark'&&s.phase==='play',step=s.phase==='tally'?'cheer':a.step
    const changed=step!==this.step;this.step=step;if(changed)this.enter(step)
    this.s=s;this.age=now-(a.from||0)
    if(!this.reach||this.seats!==a.d){
      this.seats=a.d;this.reach=2
      if(this.seats)for(const id in this.seats)this.reach=Math.max(this.reach,Math.abs(this.seats[id][0]))
    }
    this.lights(dt,t,beat,pulse,dark,step,s,self)
    this.people(s,me,dt,t,beat,dark,step,changed)
    this.floor(s,a,mine,now,beat,dt,me)
    this.privateCues(s,self,mine)
    this.dishes.update(a.dish,dt,t,this.pixels(),mix(.12,1,this.light),dark)
    this.stageShow(s,a,step,dt,t,beat)
    this.night.update(this.stage,s,t,dark)
    this.words(s,a,mine,me,now,step,dt)
  }
  pixels(){return this.stage.h*this.stage.renderer.getPixelRatio()}
  enter(step){
    if(step==='ready'){this.told=false;this.res='';this.hud.banner.hidden=true;this.hud.bannerT=0}
    if(step==='tally'||step==='load')this.told=false
  }
  lights(dt,t,beat,pulse,dark,step,s,self){
    // Fade once on a phase change. The beat lane is the timing reference.
    const want=dark?0:1
    this.light+=(want-this.light)*(1-Math.exp(-dt*(dark?15:10)))
    const k=this.light,{stage,set}=this,show=step==='load'||step==='tally'?.55:1,w=set.lamp.dim.value
    stage.sun.intensity=mix(.05,MOOD.sunPower*(step==='vote'?1.15:1)*mix(.75,1,show),k);MOOD.fill=mix(.16,FILL,k);KIT.rim.value.copy(this.rim).multiplyScalar(mix(.22,1,k));stage.scene.environmentIntensity=mix(.05,this.env,k)
    w[CHAN.hall]=mix(.13,1,k);w[CHAN.lantern]=mix(.06,.92+.16*pulse,k);w[CHAN.ledA]=k*(.32+.12*pulse)*show;w[CHAN.ledB]=k*(.32+.12*pulse)*show;w[CHAN.bulb]=k;w[CHAN.far]=mix(.3,.9,k);set.lamp.beat.value=beat
    this.warm.intensity=mix(5,24+2*pulse,k);this.left.intensity=k*(14+3*pulse)*show;this.right.intensity=k*(14+3*(1-pulse)*.8)*show
    const hue=Math.max(0,Math.floor(beat/4));this.left.color.set(TINTS[hue%TINTS.length]);this.right.color.set(TINTS[(hue+2)%TINTS.length])
    if(dark&&self){
      this.spot.position.set(self.x,(self.y||0)+2.1,self.z+.7)
      this.spot.color.set('#9fb8ff');this.spot.intensity=9
    }else if(self&&(step==='ready'||step==='dance')){
      const at=this.view.heroes.get(self.id)?.at||self
      this.spot.position.set(at.x-.56,(at.y||0)+3.65,at.z+1.45)
      this.spot.color.set('#ffdaa1');this.spot.intensity=k*(6.2+pulse*.56)
    }else this.spot.intensity=0
    set.floor.beat.value=beat;set.floor.power.value=k*(step==='vote'?.8:step==='load'||step==='tally'?.45:1);set.floor.hue.value=(s.act.loop===2?.45:0)+hue*.11;set.floor.time.value=t
    this.beams.update(beat,t,k*(step==='vote'?.25:.34),step==='load'||step==='fly'?[CANNON.x,1.5,CANNON.z]:step==='lit'?[(self?.x||0)*.2,0,TABLE.z+1.4]:null)
    const joy=step==='fly'&&this.told||step==='cheer'?1:0;this.cheer+=(joy-this.cheer)*(1-Math.exp(-dt*4))
    set.crowd.beat.value=beat;set.crowd.power.value=k;set.crowd.joy.value=this.cheer
    const snow=this.snow.mesh.material.uniforms
    snow.time.value=t;snow.h.value=this.pixels();snow.light.value=mix(.3,1,k)
    this.fire.mesh.visible=t<=this.fire.until
    this.confetti.mesh.visible=t-this.confetti.u.start.value<4.85
    this.fire.u.time.value=this.confetti.u.time.value=t;this.fire.u.h.value=this.pixels();this.confetti.u.light.value=k
    // Cones breathe with the kick drum. The steamer lid never stops turning.
    const o=this.o;set.cones.forEach((c,i)=>{const r=c.r*(1+.045*pulse*k),push=.05+.1*pulse*k*(c.k?.6:1);o.position.set(c.x+Math.sin(c.ry)*push,c.y,c.z+Math.cos(c.ry)*push);o.rotation.set(0,c.ry,0);o.scale.set(r,r,r*(1+.5*pulse));o.updateMatrix();set.cone.setMatrixAt(i,o.matrix)});set.cone.instanceMatrix.needsUpdate=true
    set.ball.userData.ball.rotation.y=t*.55;set.ball.position.y=4.95+.05*pulse;set.lamp.swayTime.value=t
  }
  people(s,me,dt,t,beat,dark,step,changed){
    const a=s.act,out=a.out?.id
    this.heads.clear()
    for(const p of s.players){
      const h=this.view.heroes.get(p.id);if(!h)continue
      const hide=dark&&p.id!==me
      // Cut straight to the whole formation before restoring name tags.
      if(changed&&(step==='lit'||dark)){Object.assign(h.at,{x:p.x,y:p.y,z:p.z,a:p.a});h.group.position.set(p.x,p.y,p.z)}
      if(hide)h.group.visible=false
      h.group.rotation.set(0,0,0);this.heads.set(p.id,h.at)
      if(hide){rest(h);continue}
      // The fixed camera makes first person meaningless here, so keep my own body.
      if(p.id===me&&this.view.first)h.group.visible=true
      const d=a.d?.[p.id]||[],still=step==='ready'||step==='dance'||step==='cheer'||step==='tally'
      if(p.id===out&&(step==='load'||step==='fly')){this.victim(h,p,step,t,dt);continue}
      if(p.tumble>0){rest(h);continue}
      if(step==='lit'){caught(h,Math.PI/2,p.skin,dt);continue}
      if(dark){
        if(a.mine?.progress>0)act(h,a.mine.role==='thief'?'eat':'sneak',beat)
        else rest(h)
        continue
      }
      if(step==='vote'){rest(h);continue}
      if((step==='tally'||step==='load')&&a.out){
        const to=s.players.find(o=>o.id===a.out.v[p.id]);if(p.id===out)act(h,'panic',beat);else if(to&&to.id!==p.id)point(h,Math.atan2(to.z-p.z,to.x-p.x),dt);else rest(h);continue
      }
      if(step==='cheer'&&a.out?.guilty!=null){const bad=a.out.thieves?.includes(p.id);act(h,bad!==!!(a.out.guilty||a.out.safe)?'cheer':'sad',beat);continue}
      const speed=Math.hypot(h.at.vx||0,h.at.vz||0),away=a.d?.[p.id]?Math.hypot(p.x-d[0],p.z-d[1]):0
      h.walk=mix(h.walk||0,still&&(away>1.7||step!=='dance'&&step!=='ready'&&speed>1.5)?1:0,1-Math.exp(-dt*9))
      if(h.walk>.5)rest(h);else dancer(h,{beat,facing:Math.PI/2,code:d[2],age:this.now-(d[3]||-9),style:p.skin,dt})
    }
  }
  victim(h,p,step,t,dt){
    this.fly=h.at
    const {barrel}=this.set.gun.userData
    if(step==='load'&&this.age/this.span>.7){
      const c=Math.cos(barrel.rotation.z),n=Math.sin(barrel.rotation.z),g=this.set.gun.position
      stuffed(h,{x:g.x-c*1.55-n*.0,y:g.y+.98+n*1.55,z:g.z},Math.PI/2+barrel.rotation.z+Math.PI);const up=h.group
      up.rotation.set(0,0,Math.PI/2-barrel.rotation.z+Math.PI);h.at={...h.at,a:0};up.position.set(g.x-c*2.95,g.y+.98+n*2.95,g.z);this.heads.set(p.id,{x:g.x-c*2.6,y:g.y+n*2.6,z:g.z});return
    }
    if(step==='load')act(h,'panic',0);else rest(h)
    if(step==='fly'&&p.y>1&&beatAt(t,dt,27))this.fx.burst('spark',h.at.x,h.at.y+.6,h.at.z,.5)
  }
  privateCues(s,p,mine){
    this.assist=null
    if(!p||s.phase!=='play')return
    const a=s.act,c=this.view.cues
    if(a.step==='dark'){
      SEATS.forEach((seat,i)=>{
        const done=mine.watch===i||mine.seat===i,here=mine.zone===i,got=mine.packets&(1<<i)
        c.box(seat,SEAT.halfWidth,SEAT.halfDepth,{style:here||!got?'charge':'range',color:done?READY:ACTION,alpha:here||!got?1:.65})
        if(here)c.box(seat,SEAT.halfWidth-.08,SEAT.halfDepth-.08,{style:'target',color:READY})
      })
      if(mine.duck)c.disc(p,1.13,{style:'warn',color:HAZARD,progress:1-(mine.until-s.t)/DUCK})
      else if(mine.progress>0)c.disc(p,.95,{style:'charge',color:READY,progress:mine.progress})
    }else if(a.step==='vote'){
      const vote=s.players.find(q=>q.id===mine.vote)
      if(vote)c.disc(vote,.92,{style:'charge',color:ACTION})
      const target=this.view.facingAim!=null&&!p.dash&&p.dashCd<=0&&voteAssist(a.runoff?s.players.filter(q=>a.runoff.includes(q.id)):s.players,p,this.view.facingAim)
      this.assist=target?.id
      if(target&&target!==vote)c.disc(target,.95,{style:'target',color:READY})
    }
  }
  floor(s,a,mine,now,beat,dt,me){
    const u=this.set.floor,d=a.d?.[me],on=(a.step==='ready'||a.step==='dance')&&s.phase!=='tally'
    u.home.value.set(d?.[0]??0,d?.[1]??0,0,on&&d?1:0)
    const i=(mine.res||'').length,call=on&&a.moves[i],left=call?call[0]-now+(mine.lag||0):9
    if(call&&left<.9&&left>=-WINDOW){
      const [dx,dz]=DIR[call[1]]||[0,0]
      u.goal.value.set(d[0]+dx*this.level.tile,d[1]+dz*this.level.tile,clamp((left-WINDOW)/(.9-WINDOW),0,1),Math.min(1,(.9-left)*7))
      u.goalTint.value.set(COLOR[call[1]]);u.arrow.value.set(dx,dz)
      u.symbol.value=({J:1,S:2,F:3})[call[1]]||0
      u.accent.value=Math.abs(left)<=PERFECT?1:Math.abs(left)<=WINDOW?.61:0
    }else u.goal.value.w=0
    u.flash.value.multiplyScalar(Math.exp(-dt*6))
    if(mine.res!=null&&mine.res!==this.res){
      if(mine.res.length>this.res.length&&a.moves[i-1]&&now-a.moves[i-1][0]<WINDOW+.31){
        const [dx,dz]=DIR[a.moves[i-1][1]]||[0,0]
        const at={x:d[0]+dx*this.level.tile,z:d[1]+dz*this.level.tile}
        this.view.cues.impact(at,.55,{depth:.55,color:mine.res.at(-1)==='0'?HAZARD:READY,life:.16})
        const q=mine.res.at(-1);this.hud.judged(q,mine.streak,mine.judge);u.flash.value.copy(q==='2'?good:q==='1'?fair:bad).multiplyScalar(.62)
        const h=this.view.heroes.get(me);if(h&&q==='2')this.fx.burst('gold',h.at.x,.9,h.at.z,.32+Math.min(8,mine.streak)*.035)
      }
      this.res=mine.res
    }
  }
  stageShow(s,a,step,dt,t,beat){
    this.span=Math.max(.1,(a.until||0)-(a.from||0));const {gun}=this.set,{barrel}=gun.userData,k=this.age/this.span
    this.boom=Math.max(0,this.boom-dt*1.6)
    const aim=step==='load'?mix(.9,.12,Math.sin(Math.min(1,k*1.4)*Math.PI)):step==='fly'?.95:.72+.05*Math.sin(beat*Math.PI)
    barrel.rotation.z=mix(barrel.rotation.z,aim,1-Math.exp(-dt*9));barrel.position.x=-this.boom*.5;gun.position.x=gun.userData.rest.x+this.boom*.45;barrel.scale.set(1-this.boom*.16,1+this.boom*.13,1+this.boom*.13)
    for(const w of gun.userData.wheels)w.rotation.z=-this.boom*.7
    if(step==='load'&&k>.55&&Math.random()<dt*30)this.fx.burst('spark',gun.position.x+.35,gun.position.y+1.9,gun.position.z,.45)
    if((step==='fly'&&this.told||step==='cheer')&&t>this.nextShell){this.nextShell=t+.32+Math.random()*.4;this.fire.burst((Math.random()-.5)*24,9+Math.random()*7,-9-Math.random()*9,TINTS[Math.floor(Math.random()*6)],1+Math.random()*.7)}
    const votes=a.out&&step==='tally'?Object.entries(a.out.v):null
    this.threads.update(votes,this.heads,step==='tally'?this.age:9,t)
    this.strangers.update(step==='dark'?a.eyes||[]:null,dt,t,this.view.eye)
  }
  project(p){const v=p.isVector3?p.clone():V(p.x,p.y,p.z),c=this.stage.camera;v.project(c);return [(v.x*.5+.5)*this.stage.w,(-v.y*.5+.5)*this.stage.h,v.z]}
  words(s,a,mine,me,now,step,dt){
    const {hud}=this,name=id=>s.players.find(p=>p.id===id)?.name||'',intro=s.phase==='intro',dancing=(step==='ready'||step==='dance')&&s.phase==='play'
    const opening=a.loop===2&&step==='ready'&&Math.abs((a.from||0)-(a.beat.at||0))<.05
    const reading=intro||opening&&this.age<1.35&&now<a.beat.at+3
    if(mine.role)hud.identity(mine.role,mine.mates?.map(name).join('、')||'',reading,intro,a.thiefCount)
    if(intro||s.phase==='tally'){hud.role.hidden=true;hud.card.hidden=true}
    const hot=hud.beats(a.moves||[],now,mine.res||'',dancing&&!reading,mine.lag||0)
    if(!dancing)hud.keys(hot,false,step==='dark'||step==='vote'?step:'',mine)
    hud.stations(step==='dark',mine,p=>this.project(p))
    if(step==='dark')for(const jar of s.items){
      const [x,y]=this.project({x:jar.x,y:1.55,z:jar.z})
      hud.tag('jar'+jar.id,x,y,'油罐')
    }
    const out=a.out
    if(changedTo(this,'tally'))hud.shout(out?.id?'开票':out?.tie?'平票，无人出局':'无人投票','','#ffe9b8',1.3)
    if(changedTo(this,'load')&&out)hud.shout(name(out.id),'请进大炮','#ffb27a',1.3)
    if(out?.guilty!=null&&this.said!==a.loop){
      this.said=a.loop
      const real=out.thieves.map(id=>name(id)+' '+out.ate[id]+' 盘').join('、')
      const prank=Object.entries(out.smears||{}).map(([id,by])=>name(by)+'给'+name(id)+'抹油')
      const title=out.safe?'一盘没少！':out.guilty?'抓对了！':out.id?'冤枉啊！':'偷吃鬼溜了'
      const personal=mine.role==='thief'?(mine.ate?out.id===me?'被抓了，夹菜分清零':'保住了 '+mine.ate+' 盘':'你没动筷'):
        out.safe?'守住了年夜饭 +'+PAY.safe:mine.vote?('你投给了 '+name(mine.vote)+(out.thieves.includes(mine.vote)?' · 猜中 +'+PAY.vote:' · 猜错了')):mine.firstVote?'首投 '+name(mine.firstVote)+' · 未复投':'你没投票'
      hud.shout(title,(real?'偷吃 · '+real+'\n':'')+personal+(prank.length?'\n'+prank.join('、'):''),out.guilty||out.safe?'#8dffbc':'#ffb285',4)
    }
    // Names matter most when people start pointing fingers.
    const tally={};if(out&&step==='tally'){let n=0;for(const v of Object.values(out.v))if(this.age>(n++)*.09+.4)tally[v]=(tally[v]||0)+1}
    const c=this.stage.camera;c.updateMatrixWorld()
    for(const p of s.players){
      const h=this.heads.get(p.id);if(!h||h.y==null||intro||p.id===me||step==='dance'||step==='ready')continue
      if(step==='dark'||step==='fly'&&p.id!==out?.id)continue
      const lift=1.98*(p.size||1)
      const [x,y,z]=this.project({x:h.x,y:h.y+lift,z:h.z});if(z>1||step==='load'&&p.id!==out?.id||x<-20||x>this.stage.w+20)continue
      const mark=step==='vote'&&this.assist===p.id
      const stagger=step==='vote'?(s.players.indexOf(p)%2)*14:0
      hud.tag(p.id,clamp(x,26,this.stage.w-26),y-stagger,p.name,{me:p.id===me,big:step==='vote'||step==='lit'||step==='tally',votes:tally[p.id]||0,hot:!!mark})
    }
    hud.root.classList.toggle('sky',step==='fly');hud.root.classList.toggle('gun',step==='load'||step==='tally');hud.sweepTags();hud.tick(dt);this.was=step
  }
  camera(p){
    const {w,h}=this.stage,aspect=w/h||1.6,portrait=aspect<.8,a=this.step,k=this.age/(this.span||1),sway=this.stage.steady?0:Math.sin(this.stage.clock*.23)*.35
    if(a==='load')return portrait?{eye:V(4.4,5.2,6.4),look:V(7.1,2,-2.6),fov:52}:{eye:V(4.2,4.7,4.6),look:V(6.8,1.9,-2.6),fov:44}
    if(a==='fly'&&k<.86){const up=clamp(k*2.2,0,1);return {eye:V(p.x*.2-1.5+(portrait?1:0),2.2+up*3.2,12.5),look:V(this.fly?.x??5,(this.fly?.y??3)*.93+.4,this.fly?.z??-2),fov:portrait?58:46}}
    // Fit the full width of the stage on tall screens and the full depth on wide ones.
    const small=a==='dance'||a==='ready'||a==='lit'
    const fov=portrait?44:37,tan=Math.tan(fov*Math.PI/360)
    // Keep the formation still while dancing. During a blackout or vote the
    // player can roam, so follow a little and leave the table in view.
    const home=this.s?.act?.d?.[p.id],rhythm=home&&(a==='ready'||a==='dance'),close=portrait&&rhythm
    // Anchor the tall-screen rhythm shot to the assigned tile, never to a
    // moving dancer. Reopen it for the blackout, reveal and vote.
    const half=close?Math.min(4.14,this.reach+1.46):portrait?(small?Math.min(4.95,this.reach+1.7):a==='dark'?5.85:5.35):6.5
    const need=Math.max(half/(tan*aspect),small?14.25:17.3),tilt=close?.59:small?.55:.77
    const x=close?home[0]*.64:rhythm&&aspect<1.55?home[0]*.18:portrait&&a!=='dark'?clamp((small?(home?.[0]??p.x)*.24:p.x)*.4,-1.7,1.7):0
    const z=close?.42+clamp((home[1]-.9)*.52,-.78,1.3):rhythm?.24+Math.max(0,home[1]-1.44)*.62:small?.24:clamp(p.z*.2,-.85,.85)
    const look=V(x,1.06,z),eye=V(rhythm?x:sway+x,look.y+Math.sin(tilt)*need,z+Math.cos(tilt)*need)
    return {eye,look,fov}
  }
  dispose(){
    this.hud.dispose();for(const h of this.view.heroes.values()){h.group.rotation.set(0,0,0);rest(h)}
    this.stage.scene.environmentIntensity=this.env;release(this.root);MOOD.fill=FILL
  }
}
const changedTo=(v,step)=>v.step===step&&v.was!==step
