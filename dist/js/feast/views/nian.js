// Act five on screen. Rules state goes in, spectacle comes out: this file only
// decides what is where and when; the models live in views/nian/.
import * as THREE from '../../../vendor/three.js'
import {lightGiant} from '../../play/portrait.js'
import {NIAN,roarRadius,waveRadius,chargeReach,coverIntact,aimedRoar,spitTargets} from '../acts/nian.js'
import {canStuff} from '../actions.js'
import {TUNE} from '../core.js'
import {ACTION,AIM,HAZARD,READY} from '../../play/telegraph.js'
import {SceneClip} from './clip.js'
import {pulse} from './tempo.js'
import {Arena} from './nian/arena.js'
import {Beast} from './nian/beast.js'
import {Actors} from './nian/actors.js'
import {Effects,Marks,MARK,Ring,Debris,Bolts} from './nian/effects.js'
import {NianHud} from './nian/hud.js'
import {NianSound} from './nian/sound.js'
import {giantSeat} from './nian/sight.js'

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),rnd=(a,b)=>a+Math.random()*(b-a)
const NIGHT={top:'#060b22',mid:'#1b2856',low:'#8a4638',fog:'#1f2a52',near:24,far:72,sun:'#badcff',sunPower:1.87,sunAt:[-21,24,10],sky:'#809fd1',ground:'#684740',fill:.72,exposure:1.055,rim:'#8fb0ff',rimPower:.8,stars:1,cloud:.45,hills:'#141f42',env:.5,weather:{snow:.85,wind:1.1}}
const SPLINTER={stall:['#8a5530','#c3231f','#f3e6cf','#5e2c1b'],jars:['#6d3a28','#8a4a34','#c4201d'],crates:['#93602f','#7a4a22','#5e2c1b'],snowman:['#eef4fb','#dbe6f5','#f0791f']}
const ROAR_HALF=Math.acos(NIAN.roarDot)
// Straight-line preview up to the first unbreakable wall. The route and
// attack disc are recalculated after steering and on every remaining tick.
export function chargeTip(level,b,angle,duration){
  const r=TUNE.radius*b.size,step=NIAN.chargeSpeed/30
  const q={x:b.x,z:b.z},dx=Math.cos(angle)*step,dz=Math.sin(angle)*step
  const ticks=Math.ceil(duration*30-1e-6)
  for(let i=0;i<ticks;i++){
    const x=q.x+dx,z=q.z+dz
    if(Math.abs(x)>level.w/2-r||Math.abs(z)>level.d/2-r)break
    if(level.solids.some(o=>!o.brk&&o.h>TUNE.step&&Math.hypot(
      Math.max(0,Math.abs(x-o.x)-o.w/2),Math.max(0,Math.abs(z-o.z)-o.d/2))<r))break
    q.x=x;q.z=z
  }
  return q
}
export default class NianView{
  // The instanced props supply the actual models. Piles only need attachment
  // transforms. Creating another invisible village of props duplicated work.
  batchesItems=true
  batchesShots=true
  goods(){return new THREE.Object3D()}
  static terrain(level){
    const dais=level.solids.find(o=>o.kind==='dais')
    return {max:level.solids.length,platform:new THREE.Vector2(dais.w/2,dais.h)}
  }
  constructor({stage,level,quality,view}){
    Object.assign(this,{stage,view,quality});this.mood={...NIGHT};stage.setMood(this.mood)
    const clip=this.clip=new SceneClip()
    const scene=stage.scene;this.fx=new Effects(scene,quality);this.arena=new Arena(stage,level,quality,clip);this.beast=new Beast(scene,quality);this.beast.group.visible=false;this.actors=new Actors(scene,quality,this.fx)
    this.marks=new Marks(scene);this.ring=new Ring(scene,this.fx);this.debris=new Debris(scene);this.bolts=new Bolts(scene);this.sound=new NianSound(view);this.hud=new NianHud(stage.canvas)
    this.battery=new THREE.PointLight('#ff9540',22,17,1.7);this.battery.position.set(0,4,0);this.glow=new THREE.PointLight('#ff7a35',0,15,1.7);scene.add(this.battery,this.glow)
    this.cracks=[];this.singed=new Map();this.fx.onBloom=s=>this.sound.play('bloom',s.x,s.z);this.mt=0;this.t=0;this.hold=0;this.punch=0;this.gust=0;this.flash=new Map();this.sky=2;this.shown=0;this.solids=level.solids.filter(o=>['tower','pillar'].includes(o.kind))
    this.hemi=new THREE.Color(NIGHT.sky)
    clip.draw.push((frustum,camera)=>{
      this.arena.cutaway(camera.position.z<-17.6)
      this.ring.submit(frustum)
    })
  }
  body(id){return this.view.heroes.get(id)}
  update(s,me,dt){
    const a=s.act;if(!a?.beast)return
    this.t+=dt;this.dt=dt;const t=this.t,first=this.s!==s;this.s=s;this.me=me;this.age=first?0:Math.min(.12,(this.age||0)+dt)
    this.mt=a.mt+this.age
    // Hit stop belongs to the picture only; the rules never pause.
    this.hold=Math.max(0,this.hold-dt);this.punch=Math.max(0,this.punch-dt*2.6);const slow=this.hold>0?dt*.08:dt
    const own=me===a.beast,bh=this.body(a.beast),b=bh?.at;if(!b)return
    const mine=this.body(me)?.at||b;this.sound.ear=mine
    this.catchUp(a);this.actors.begin(t,dt,this.stage.pressure);this.marks.begin(t)
    lightGiant(this.beast,this.stage,own)
    this.transform(s,a,bh,b,dt)
    const prey=this.prey(s,b),act={...a,mt:this.mt};if(this.beast.group.visible){
      this.beast.update(b,act,slow,t,prey);if(this.beast.landed&&s.phase==='play'){const f=this.beast.landed;this.sound.play('stomp',b.x,b.z);this.fx.puff(f.at.x,.15,f.at.z,2,1.6,'#b9c6de',{size:.7,life:.6,up:.5});this.arena.scar(f.at.x,f.at.z,.75,70);if(own||Math.hypot(mine.x-b.x,mine.z-b.z)<9)this.stage.kick(a.move==='charge'?.16:.055)}
      this.breath(a,b,dt)
    }
    this.spirit=THREE.MathUtils.damp(this.spirit||0,mine.down?1:0,6,dt)
    this.folk(s,a,b,me,dt);this.warn(s,a,b,own)
    this.actors.borrow(this.view,s,dt);for(const l of a.lobs)this.actors.lob(l,this.age);this.actors.battery(a,dt,{x:b.x,y:b.y,z:b.z})
    this.actors.end();this.marks.end()
    const closing=a.ring>a.ringTo+.05;this.ring.update(a.ring,a.ringTo,t,dt,a.rage?1:closing?.8:0,(x,z)=>{if(s.phase==='play')this.sound.crackle(x,z)},a.cx||0,a.cz||0)
    this.atmosphere(s,a,b,dt)
    const h=this.stage.h*this.stage.renderer.getPixelRatio();this.fx.update(slow,h);this.debris.update(slow);this.bolts.update(dt);this.arena.update(t,a.rage?1:.2)
    const p=s.players.find(q=>q.id===me);this.hud.update(s,me,p&&!own&&!p.down&&!a.over&&Math.hypot(p.x-(a.cx||0),p.z-(a.cz||0))>a.ring-.6)
  }
  // Late joiners and lost packets: scenery follows the list, not the events.
  catchUp(a){
    for(const id of a.broken||[])if(this.arena.props.has(id)){const o=this.arena.break(id);if(o)this.shatter(o)}
    for(const id of a.worn||[])this.arena.wear(id)
  }
  shatter(o){
    this.debris.burst(o.x,o.h*.5,o.z,o.kind==='stall'?16:11,SPLINTER[o.kind],8);this.fx.puff(o.x,.6,o.z,7,3,o.kind==='snowman'?'#dfe9f7':'#8d7a70',{size:1.2,up:1.6});this.fx.spark(o.x,1,o.z,16,6,['#ffd98a','#ff9a4a'],{size:.16})
    this.arena.scar(o.x,o.z,1.5,90);this.sound.play('smash',o.x,o.z)
  }
  prey(s,b){let best=99,q=null;for(const p of s.players)if(p.id!==s.act.beast&&!p.down){const d=Math.hypot(p.x-b.x,p.z-b.z);if(d<best){best=d;q=p}}return q}
  // ── Relative becomes monster, and back again ──
  transform(s,a,hero,b,dt){
    const morph=s.phase==='intro'?0:a.morph,omen=s.phase==='intro'?clamp(1-s.left/2.2,0,1):1,back=a.over==='village'&&this.mt>1.7,show=morph>.46&&!back
    if(show&&!this.beast.group.visible&&a.morph<1)this.reveal(b)
    this.beast.group.visible=show;hero.group.visible=!show
    if(show){this.shown=a.morph>=1&&s.t>NIAN.morph+.7?1:Math.min(1,this.shown+dt*2.1);const q=this.shown,k=q>=1?1:1-Math.exp(-5.2*q)*Math.cos(q*11)*(1-q*.4);this.beast.group.scale.setScalar(clamp(k,.12,1.22))}
    else this.shown=0
    if(!show&&morph<.47&&a.over===''&&omen>0){
      const f=omen*.35+morph/.46*.65,g=hero.group;g.position.y+=f*1.6+Math.sin(this.t*30)*.03*f;g.rotation.y=this.t*f*9;g.scale.setScalar((b.size>1?1:b.size)*(1+Math.sin(this.t*24)*.1*f))
      if(pulse(this.t-dt,dt,this.stage.pressure?18:30))for(let i=0;i<2+f*5;i++){const an=this.t*5+i*1.3,r=(1-(i%5)/5)*2.6*(1.2-f*.5);this.fx.fire.emit(b.x+Math.cos(an)*r,.2+i*.5*f,b.z+Math.sin(an)*r,-Math.sin(an)*3,2.5+f*3,Math.cos(an)*3,i%2?'#ff5a1f':'#ffb84a',2.3,.6,.34,{gravity:-3})}
      if(pulse(this.t-dt,dt,14))this.fx.puff(b.x,.3,b.z,2,2.2,'#4b1a2c',{size:1.5,up:2.6,life:1.1});if(f>.3&&Math.random()<dt*(3+f*9)){this.bolts.strike(b.x,b.y+1.6,b.z,3);this.fx.light('#ff8a6a',.7);this.stage.kick(.22)}
    }
  }
  reveal(b){
    this.fx.blast(b.x,2,b.z,1);this.fx.puff(b.x,1,b.z,12,6,'#5b2038',{size:2.2,up:4,life:1.5});this.fx.skirt(b.x,b.z,1,13,42);this.bolts.strike(b.x,3,b.z,5);this.stage.kick(1);this.punch=1;this.hold=.09;this.arena.scar(b.x,b.z,4.4,210);this.cracks.push({x:b.x,z:b.z,r:5,t:0});this.sound.play('boom',b.x,b.z)
  }
  // Smoke, embers and light around the beast.
  breath(a,b,dt){
    const m=this.beast.mouth,c=Math.cos(b.a),s=Math.sin(b.a),f=this.fx
    const sparse=this.stage.pressure>0||this.quality==='low'
    const step=pulse(this.t-dt,dt,sparse?18:30),first=this.lastBreath!==a.move
    this.lastBreath=a.move
    if(a.move==='brace'){if(Math.random()<dt*34)for(const k of [-.35,.35])this.fx.smoke.emit(m.x+c*.6-s*k,m.y+.7,m.z+s*.6+c*k,c*4.2-s*k*4,-.4,s*4.2+c*k*4,'#d8dfee',1,.6,.55,{grow:2.2,drag:2.6});if(Math.random()<dt*24)f.puff(b.x-c*1.2,.2,b.z-s*1.2,1,2,'#c8d3e8',{size:1})}
    if(a.move==='charge'&&(step||first)){f.puff(b.x-c*1.8,.3,b.z-s*1.8,3,2.2,'#cbd7ec',{size:1.7,up:1.5,life:.9});f.spark(b.x,.2,b.z,4,6,['#ffb04a','#fff0b8'],{size:.2,life:.4});this.arena.scar(b.x,b.z,1.7,sparse?64:42)}
    if(a.move==='roar'&&(step||first)){for(let i=0;i<(this.quality==='low'?1:2);i++){const w=b.a+rnd(-1.1,1.1),v=rnd(12,24);f.smoke.emit(m.x,m.y,m.z,Math.cos(w)*v,rnd(-3.4,1.5),Math.sin(w)*v,'#c9d3ea',1,.32,.7,{grow:1.5,drag:2.4})}if(a.rage)f.spark(m.x,m.y,m.z,8,10,['#ff7a2a','#ffd27a'],{size:.4,life:.5});this.stage.kick(.09)}
    if(a.move==='stun'||a.move==='air')for(let i=0;i<4;i++){const an=this.t*4+i*1.571;this.actors.badge(2,b.x+c*1.2+Math.cos(an)*1.25,b.y+(a.move==='stun'?4.5:4.1)+Math.sin(an*2)*.12,b.z+s*1.2+Math.sin(an)*1.25,.42,1)}
    if(a.combo>0&&!a.over)this.actors.badge(1,b.x,b.y+5.35,b.z,2.1,a.combo)
    if(a.rage&&!a.over&&step){for(let i=0;i<2;i++)f.fire.emit(b.x+rnd(-1.8,1.8),b.y+rnd(.6,3.6),b.z+rnd(-1.4,1.4),rnd(-.5,.5),rnd(1.5,3.4),rnd(-.5,.5),i?'#ff5a1c':'#ffbe55',2.2,rnd(.5,1.1),.24,{gravity:-2.5})}
    if(a.lit>0&&pulse(this.t-dt,dt,sparse?10:18))f.fire.emit(b.x+rnd(-1.6,1.6),b.y+rnd(1,4),b.z+rnd(-1.4,1.4),0,.6,0,'#86e6ff',1.6,.7,.24,{})
    const hot=['spit','puff','roar'].includes(a.move)?1:a.rage?.65:a.move==='brace'||a.move==='charge'?.3:.12;this.glow.position.set(m.x+c*.8,m.y+.2,m.z+s*.8);this.glow.intensity+=((26*hot)*(1+.096*Math.sin(21*this.t)+.047*Math.sin(32*this.t))-this.glow.intensity)*Math.min(1,dt*12)
  }
  folk(s,a,b,me,dt){
    for(const p of s.players){
      if(p.id===a.beast)continue
      const h=this.body(p.id);if(!h)continue
      if(p.id===a.dunker)h.group.visible=true
      const lamp=a.lamps.find(l=>l.id===p.id);h.group.visible&&=!p.down
      const f=Math.max(0,(this.flash.get(p.id)||0)-dt*3);this.flash.set(p.id,f)
      if(p.down){this.actors.ghost(h.at,p,f,p.id===me)
        if(p.id===me){
          this.localGhost??={mesh:this.actors.ghosts.mesh,matrix:new THREE.Matrix4()}
          this.localGhost.matrix.copy(this.actors.o.matrix)
        }
        if(lamp){this.actors.lamp(lamp,p.skin);this.view.cues.disc(lamp,NIAN.rescue,{style:'charge',color:READY,progress:lamp.k})}}
      else if(p.id!==me&&p.hp<=1&&!a.over&&a.morph>=1&&s.phase==='play')this.actors.badge(0,h.at.x,h.at.y+(p.id===me?2.35:3)*(p.size||1)+Math.min(2.6,p.stack.length*.3),h.at.z,p.id===me?1.5:1.15,p.hp,NIAN.hearts,f)
      const hot=this.singed.get(p.id)||0;if(hot>0){this.singed.set(p.id,hot-dt);if(!pulse(this.t-dt,dt,this.stage.pressure?12:23,p.skin*.1))continue;for(let i=0;i<2;i++)this.fx.fire.emit(h.at.x+rnd(-.2,.2),h.at.y+rnd(.4,.9),h.at.z+rnd(-.2,.2),rnd(-.6,.6),rnd(.6,2),rnd(-.6,.6),i?'#ff6a1c':'#ffc04a',2.3,.45,.36,{gravity:-3});if(Math.random()<.4)this.fx.puff(h.at.x,h.at.y+.7,h.at.z,1,.4,'#3a3038',{size:.6,life:.9})}
    }
  }
  warn(s,a,at,own){
    const M=this.marks,c=this.view.cues,b=s.players.find(p=>p.id===a.beast)
    for(const q of this.cracks)M.add(MARK.crack,q.x,q.z,q.r*2,q.r*2,{k:Math.min(1,q.t/7)})
    if(a.over||s.phase!=='play')return
    const p=s.players.find(q=>q.id===this.me),color=own?ACTION:HAZARD
    const k=clamp(a.mt/(a.ml||1),0,1)
    c.cover(this.arena.level.solids,o=>coverIntact(o,a))
    // Spit follows the live bearing through windup. The same lead and
    // ring clamp are applied once more when the projectiles leave the mouth.
    if(own&&a.morph>=1&&(a.move==='spit'||(!a.move||a.move==='perch')&&b.fireCd<=0)){
      const angle=a.move==='spit'?b.a:this.view.facingAim??b.a
      if(!a.move&&aimedRoar(s,b,angle)){
        c.sector(b,roarRadius(a),angle,ROAR_HALF,{color:AIM,alpha:.76,cover:1,core:NIAN.roarCore})
      }else{
        for(const q of spitTargets(s,b,angle))c.disc(q,NIAN.lobSize,{style:'target',color:ACTION,alpha:.82})
      }
    }
    if(!own&&!p.down&&p.stack.length&&a.load<a.need&&!a.fuse){
      const dist=Math.hypot(p.x,p.z),centre={x:0,z:0}
      c.disc(centre,NIAN.load,{style:'charge',color:ACTION,progress:a.load/a.need,alpha:.92})
      if(dist>NIAN.load&&dist<NIAN.feed+2)c.disc(centre,NIAN.feed,{color:dist<=NIAN.feed?READY:AIM,alpha:.75})
    }
    if(a.move==='brace'||a.move==='charge'){
      const live=a.move==='charge',r=chargeReach(b,own?{size:1}:p)
      const tip=chargeTip(this.arena.level,b,a.dir,live?b.dash:NIAN.charge)
      // Steering remains possible. Only the current body is dangerous now.
      if(!live)c.lane(b,tip,r,{style:'warn',color,progress:k,alpha:.85})
      else if(b.dash>0)c.disc(b,r,{style:'live',color})
      if(!live||b.dash>0)c.arrow(b,tip,{style:live?'route':'arrow',color:AIM,width:.52,alpha:.93})
    }
    if(a.move==='inhale'&&!a.snack){
      c.sector(b,roarRadius(a),a.dir,ROAR_HALF,{style:'warn',color,progress:k,cover:1,core:NIAN.roarCore})
      if(canStuff(s,p))c.arrow(p,b,{color:READY,width:.32})
    }
    if(a.snack&&(own||a.snack===this.me)){
      c.disc(b,2.52,{style:'charge',color:own?READY:ACTION,progress:clamp((a.ml-a.mt)/.62,0,1)})
    }
    if(a.move==='crouch'||a.move==='leap'){
      // The landing point is steerable. Follow its ground projection; a
      // broken outer line shows how far the following wave can travel.
      const progress=a.move==='crouch'?k*.17:b.vy>0?.17+.28*(1-clamp(b.vy/NIAN.leap,0,1)):.45+.55*(1-clamp(b.y/4,0,1))
      c.disc(b,waveRadius(a),{color,alpha:.72})
      c.disc(b,NIAN.core,{style:'warn',color,progress})
    }
    if(at.y>1)M.add(MARK.shade,at.x,at.z,5,4.4)
    for(const l of a.lobs)c.disc(l,NIAN.lobSize,{style:'warn',color,progress:l.t/l.T,cover:1})
    for(const f of a.burn){
      M.add(MARK.burn,f.x,f.z,NIAN.burn*2,NIAN.burn*2,{k:Math.min(1,f.t*2)})
      c.disc(f,NIAN.burn,{style:'live',color,progress:f.t/NIAN.burnTime,alpha:own?.63:.92})
      if(Math.random()<this.dt*6)this.fx.fire.emit(f.x+rnd(-.8,.8),.15,f.z+rnd(-.8,.8),0,rnd(1,2.6),0,'#ff9d3e',1.6,.36,.36,{gravity:-2})
    }
    for(const w of a.waves){
      const from=w.from??w.r-NIAN.waveSpeed/30
      c.band(w,from-NIAN.waveBack,w.r+NIAN.waveFront,{style:'live',color,cover:NIAN.coverDistance})
      if(this.quality!=='low'&&this.t>=(this.spray||0)){
        this.fx.skirt(w.x,w.z,w.r,1.2,7,'#dbe6f8',.5);this.spray=this.t+.09
      }
    }
  }
  atmosphere(s,a,b,dt){
    for(let i=this.cracks.length-1;i>=0;i--)if((this.cracks[i].t+=dt)>=7)this.cracks.splice(i,1)
    const f=this.fx.flash*(a.over?.2:.065),st=this.stage;this.mood.fill=NIGHT.fill*(1+f*1.5);st.hemi.color.copy(this.hemi).lerp(this.fx.flashColor,Math.min(.75,f))
    const load=a.fuse>0?1.6:a.load/a.need;this.battery.intensity=(16+load*22)*(.93+Math.sin(this.t*9)*.05+Math.sin(this.t*18.5)*.028);this.arena.glowU.value[0].z=.7+load*1.1;this.arena.glowU.value[1].set(b.x,b.z,a.rage&&!a.over?1.1:0,4.6)
    if(Math.random()<dt*5)this.fx.smoke.emit(rnd(-.4,.4),1.6,10.6+rnd(-.4,.4),rnd(-.2,.4),1.1,0,'#8f96ab',1,3,.7,{grow:3,drag:.4})
    // Distant villages let off fireworks all night. Victory fills the sky.
    const party=a.over==='village';this.sky-=dt*(party?5:1);if(this.sky<0){this.sky=party?rnd(1.5,3):rnd(10,16);const an=party?rnd(0,6.283):rnd(-2.7,-.45),d=party?rnd(6,30):rnd(42,64);this.fx.firework(Math.cos(an)*d,Math.sin(an)*d,party?rnd(13,24):rnd(21,33),{size:party?1.15:1.7,from:[Math.cos(an)*d,1,Math.sin(an)*d]});if(party)this.sound.play('whistle')}
    if(a.rage&&!a.over&&s.phase==='play'&&(this.beat=(this.beat||0)-dt)<0){this.beat=s.left<8?.24:.4;this.sound.play('drum')}
  }
  boom(x,y,z,s,kick){this.fx.blast(x,y,z,s);this.stage.kick(kick*clamp(1.3-Math.hypot(x-this.sound.ear.x,z-this.sound.ear.z)/26,.25,1))}
  event(e,me,age=0){
    const S=this.sound,F=this.fx,a=this.s?.act||{},b=this.body(a.beast)?.at||e,near=d=>clamp(1.25-Math.hypot(e.x-S.ear.x,e.z-S.ear.z)/d,0,1),mine=me===a.beast
    const color=mine?ACTION:HAZARD,c=this.view.cues
    if(e.type==='roar')c.impact({x:e.x-2*Math.cos(e.a),z:e.z-2*Math.sin(e.a)},e.r,{age,color,angle:e.a,halfAngle:ROAR_HALF,core:NIAN.roarCore,cover:1})
    if(e.type==='blast')c.impact(e,NIAN.lobSize,{age,color,cover:1})
    if(e.type==='pound')c.impact(e,NIAN.core,{age,color})
    if(e.type==='revive')c.impact(e,NIAN.rescue,{age,color:READY})
    switch(e.type){
      case 'clang':S.play('sting',e.x,e.z);F.spark(e.x,e.y+1,e.z,16,6,['#fff3a1','#fcd057'],{size:.18});break
      case 'pop':if(this.beast.group.visible&&Math.hypot(e.x-b.x,e.z-b.z)<3.4){this.beast.hurt(.22);F.spark(e.x,e.y,e.z,14,6,['#fff0b8','#ff8a3a'],{size:.24});S.play('sting',e.x,e.z)}break
      case 'born':case 'rage':S.play('howl',e.x,e.z);F.skirt(b.x,b.z,2,17,44);this.stage.kick(.9);if(e.type==='rage'){F.light('#ff4a20',.42);this.bolts.strike(b.x,4,b.z,5)}break
      case 'trick':
        if(e.move==='recover'){
          c.impact(e,1.8,{age,color:READY});F.spark(e.x,e.y+.4,e.z,10,4,['#76f2cf','#fff1be'],{size:.14})
        }else if(e.move==='burp'){
          this.beast.hurt(.85);this.boom(b.x,b.y+3,b.z,.75,.54)
          S.play('stomp',b.x,b.z);
        }else if(e.move==='stuff'){
          F.spark(b.x,b.y+3,b.z,24,7,['#ffb22e','#ffea87'],{size:.32});S.play('sting',b.x,b.z)
        }
        break
      case 'inhale':S.play('inhale',e.x,e.z);break
      case 'roar':S.play('roar',e.x,e.z);this.stage.kick(.75*near(24));this.punch=Math.max(this.punch,.4);break
      case 'spit':S.play('spit',e.x,e.z);break
      case 'brace':S.play('brace',e.x,e.z);break
      case 'charge':S.play('charge',e.x,e.z);F.skirt(b.x,b.z,1,8,20);break
      case 'leap':S.play('spit',e.x,e.z);F.skirt(b.x,b.z,1.4,7,22);break
      case 'pound':S.play('pound',e.x,e.z);F.skirt(e.x,e.z,1.6,16,52);F.spark(e.x,.4,e.z,34,12,['#ffd98a','#ff7a3a'],{up:5,size:.26});this.stage.kick(1*near(30));this.cracks.push({x:e.x,z:e.z,r:3.6,t:0});this.arena.scar(e.x,e.z,3.8,200);if(near(12))this.hold=.05;break
      case 'thud':S.play('stomp',e.x,e.z);F.skirt(e.x,e.z,1.6,10,34);this.stage.kick(.5*near(26));this.arena.scar(e.x,e.z,2.4,120);break
      case 'crunch':S.play('smash',e.x,e.z);F.spark(e.x,e.y,e.z,30,9,['#fff3c0','#ffc04a'],{size:.3});F.puff(e.x,e.y,e.z,10,4,'#aeb6c8',{size:1.4});this.stage.kick(.7*near(28));this.beast.hurt(.6);break
      case 'stun':S.play('stun',e.x,e.z);break
      case 'blast':this.boom(e.x,e.y,e.z,1,.6);S.play('boom',e.x,e.z);this.arena.scar(e.x,e.z,2.5,170);break
      case 'butt':S.play('butt',e.x,e.z);this.beast.hurt(.6);F.spark(e.x,e.y,e.z,8,6,['#fff6cf','#ffd45a'],{size:.34});F.spark(e.x,e.y,e.z,3,1,['#fff8df'],{size:1.6,life:.16,gravity:0});if(e.who===me)this.stage.kick(.4);break
      case 'toss':S.play('toss',e.x,e.z);F.skirt(e.x,e.z,1.5,12,36);F.spark(e.x,1,e.z,40,9,['#ffe49a','#ff8a3a'],{up:10,size:.3});this.stage.kick(.7*near(30));break
      case 'dunk':S.play('whistle',e.x,e.z);this.hold=.05;break
      case 'spiked':F.spark(b.x,b.y+3,b.z,30,10,['#fff6cf','#ffd45a'],{size:.4});F.spark(b.x,b.y+3.4,b.z,2,0,['#fff4d0'],{size:4,life:.18,gravity:0});S.play('butt',e.x,e.z);this.hold=.13;this.stage.kick(.5);break
      case 'crash':S.play('crash',e.x,e.z);this.boom(e.x,.6,e.z,1.9,1);F.skirt(e.x,e.z,2,22,70,'#d5e0f4',1.6);F.confetti(e.x,1,e.z,60,13);this.debris.burst(e.x,.4,e.z,24,['#6c6f7a','#8b8d96','#4f525c'],11);this.cracks.push({x:e.x,z:e.z,r:6.4,t:0});this.arena.scar(e.x,e.z,5.4,240);this.beast.hurt(1);this.stage.kick(1);this.hold=.16;this.punch=1;break
      case 'fuse':S.play('fuse',0,0);break
      case 'salvo':S.play('whistle',0,0);S.play('boom',0,0);this.actors.salvo(b,false);F.puff(0,2.6,0,16,3,'#a39bab',{size:1.8,up:3});F.light('#ffc36a',1);this.stage.kick(.5);break
      case 'finale':S.play('whistle');S.play('whistle',0,0);this.actors.salvo(b,true);F.puff(0,1,0,30,8,'#a89fb0',{size:2.4,up:2});F.light('#ffd98a',1.4);this.stage.kick(.8);break
      case 'strike':
        this.boom(e.x,e.y,e.z,e.big?3:1.8,1);S.play(e.big?'finale':'boom',e.x,e.z);this.beast.hurt(1);this.hold=e.big?.2:.1;this.punch=1
        for(let i=0;i<(e.big?6:2);i++){const t=rnd(0,6.283),d=rnd(1,e.big?16:6);F.firework(e.x+Math.cos(t)*d,e.z+Math.sin(t)*d,e.y+rnd(6,e.big?20:10),{delay:rnd(0,e.big?1.4:.4),size:e.big?1.25:.8,from:[e.x,e.y,e.z]})}this.arena.scar(e.x,e.z,e.big?7:4,230);break
      case 'load':S.play('load',0,0);F.spark(0,2.6,0,7,3,['#ffe08a','#fff6d0'],{up:3,size:.2});break
      case 'lost':S.play('smash',0,0);F.puff(0,2,0,8,4,'#6b5a5c',{size:1.2});this.stage.kick(.4*near(26));break
      case 'ouch':S.play('yelp',e.x,e.z);this.flash.set(e.who,1);F.spark(e.x,e.y,e.z,16,7,['#ff5a4a','#ffd0b0'],{size:.26});if(e.who===me){this.stage.kick(.75);this.hold=.05}break
      case 'juggle':S.play('boing',e.x,e.z);F.skirt(e.x,e.z,.6,7,18);break
      case 'spike':F.spark(e.x,e.y+1,e.z,30,9,['#ffe9a8','#ff5a3a'],{size:.4});S.play('butt',e.x,e.z);break
      case 'down':S.play('ghost',e.x,e.z);F.puff(e.x,e.y,e.z,9,2,'#7fb8d8',{size:1.1,up:2.4});F.spark(e.x,e.y,e.z,26,5,['#8ae6ff','#fff0c0'],{up:3,gravity:-1,life:1.1,size:.24});break
      case 'revive':S.play('revive',e.x,e.z);F.spark(e.x,e.y+1,e.z,34,6,['#ffe89a','#ffffff'],{up:5,gravity:2,life:1,size:.26});break
      case 'bless':S.play('bless');F.light('#ffe9a0',1.5);F.spark(0,3,0,110,16,['#ffe89a','#fff8dc'],{up:5,gravity:1,life:1.5,size:.4});F.skirt(0,0,2,20,60,'#ffe9b8',1.5);this.stage.kick(.6);break
      case 'flash':S.play('flash',e.x,e.z);this.flash.set(e.who,1);F.spark(e.x,e.y,e.z,1,0,['#dff6ff'],{size:5,life:.22,gravity:0,power:2.6});F.light('#a6e8ff',.28);break
      case 'singe':this.singed.set(e.who,1.1);F.spark(e.x,.8,e.z,12,5,['#ff7a2a','#ffd27a'],{size:.26});break
      case 'boing':S.play('boing',e.x,e.z);F.skirt(e.x,e.z,.4,4,8,'#cfd9ec',.7);break
      case 'slip':F.puff(e.x,.6,e.z,4,2,'#cfd9ec',{size:.6});break
      case 'crack':S.play('smash',e.x,e.z);F.spark(e.x,e.y,e.z,12,5,['#ffe2a0','#c9b8a0'],{size:.2});if(e.spent)this.arena.wear(e.n);break
      case 'tighten':this.stage.kick(.2);S.play('fuse');break
      case 'unmask':this.boom(e.x,1.5,e.z,2,1);S.play('boom',e.x,e.z);S.play('boing',e.x,e.z);F.confetti(e.x,2,e.z,120,16);F.puff(e.x,1,e.z,24,6,'#b9a7c4',{size:2.2,up:3});break
      case 'over':S.play((e.side==='beast')===mine?'win':'lose');if(e.side==='beast'){S.play('howl',e.x,e.z);}else{for(let i=0;i<10;i++)F.firework(rnd(-20,20),rnd(-24,6),rnd(13,24),{delay:i*.17,size:1.2});}break
    }
  }
  // ── Camera ──
  camera(p,{yaw,pitch}){
    const s=this.s,a=s?.act;if(!a?.beast)return null
    const b=this.body(a.beast)?.at||p,portrait=this.stage.w<this.stage.h,V=(x,y,z)=>new THREE.Vector3(x,y,z),fov=(portrait?61:53)-(this.stage.steady?0:this.punch*5),own=this.me===a.beast
    // The villagers can already move during the transformation. Only use a
    // cinematic while control is locked, keeping their avatar in view at GO.
    if(s.phase==='intro'&&!this.stage.steady&&s.left>.8){
      const w=this.t*.07+.62,d=portrait?12:9
      return {eye:V(b.x+Math.cos(w)*d,4,b.z+Math.sin(w)*d),look:V(b.x,b.y+1.55,b.z),fov:portrait?64:52}
    }
    if(a.over||s.phase==='tally'){
      const w=this.t*.22,d=portrait?19:14.5,up=clamp(b.y*.55,0,9);return {eye:V(clamp(b.x*.75+Math.cos(w)*d,-28,28),6.4+up*.6,clamp(b.z*.75+Math.sin(w)*d,-17,28)),look:V(b.x,b.y*.8+2.2,b.z),fov}
    }
    // North stays up for both sides. Bias toward the monster without pulling
    // the player off screen. A leaping beast needs extra headroom, not a turn.
    const air=clamp(b.y*.42,0,4)
    const dx=clamp((b.x-p.x)*.34,portrait?-2.2:-4.2,portrait?2.2:4.2)
    const flat=this.stage.h<490&&!portrait
    // The village spawns on the opposite bank of the battery. Show that
    // whole first encounter, then ease into shoulder range without a cut.
    const open=own?1-THREE.MathUtils.smoothstep(s.phase==='intro'?0:s.t??9,4.5,9):0
    const dz=own?clamp(-p.z*.18,-1.85,flat?.27:1.03):clamp((b.z-p.z)*.32,-2.45,flat?1.05:1.85)
    const x=p.x+dx,z=p.z+dz+open*clamp(-p.z*.96+1.5,-8,11.5),y=own?2.1+air:1.15+clamp(p.y*.28,0,1.5)
    // A villager needs the eight-metre action radius. A giant needs space
    // for a full charge. Keep the horizon independent of steering.
    const close=1-(this.spirit||0)*.12
    const r=own?(portrait?14.4:12.2)+open*(portrait?8.7:6.4):(portrait?10.2:8.45)*close
    const h=(own?(portrait?15.8:13.7)+open*(portrait?15:12.2):(portrait?12.3:10.75)*close)+air*.42
    const look=V(x,y,z),eye=V(x-Math.cos(yaw)*r,y+h,z-Math.sin(yaw)*r)
    return {eye:this.clear(giantSeat,eye,look),look,fov,direct:true}
  }
  clear(seat,eye,look){return new THREE.Vector3(...seat(this.solids,eye,look))}
  dispose(){for(const k of ['fx','arena','beast','actors','marks','ring','debris','bolts','sound','hud'])this[k].dispose();this.battery.removeFromParent();this.glow.removeFromParent();this.battery.dispose();this.glow.dispose()}
}
