// Act five on screen. Rules state goes in, spectacle comes out: this file only
// decides what is where and when; the models live in views/nian/.
import * as THREE from '../../../vendor/three.js'
import {NIAN} from '../acts/nian.js'
import {Arena} from './nian/arena.js'
import {Beast} from './nian/beast.js'
import {Actors} from './nian/actors.js'
import {Effects,Marks,MARK,Ring,Debris,Bolts} from './nian/effects.js'
import {NianHud} from './nian/hud.js'
import {NianSound} from './nian/sound.js'
import {clearSeat,giantSeat} from './nian/sight.js'

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=t=>t*t*(3-2*t),rnd=(a,b)=>a+Math.random()*(b-a)
const NIGHT={top:'#060b22',mid:'#1b2856',low:'#8a4638',fog:'#1f2a52',near:30,far:125,sun:'#a7c1ff',sunPower:1.75,sunAt:[-15,27,13],sky:'#7d95dc',ground:'#6a3a2c',fill:.82,exposure:1.12,rim:'#8fb0ff',rimPower:.8,stars:1,cloud:.45,hills:'#141f42',env:.5,weather:{snow:.85,wind:1.1}}
const SPLINTER={stall:['#8a5530','#c3231f','#f3e6cf','#5e2c1b'],jars:['#6d3a28','#8a4a34','#c4201d'],crates:['#93602f','#7a4a22','#5e2c1b'],snowman:['#eef4fb','#dbe6f5','#f0791f']}
export default class NianView{
  constructor({stage,level,quality,view}){
    Object.assign(this,{stage,view,quality});this.mood={...NIGHT};stage.setMood(this.mood)
    const scene=stage.scene;this.fx=new Effects(scene,quality);this.arena=new Arena(stage,level,quality);this.beast=new Beast(scene,quality);this.beast.group.visible=false;this.actors=new Actors(scene,quality,this.fx)
    this.marks=new Marks(scene);this.ring=new Ring(scene,this.fx);this.debris=new Debris(scene);this.bolts=new Bolts(scene);this.sound=new NianSound(view);this.hud=new NianHud(stage.canvas)
    this.battery=new THREE.PointLight('#ff9540',22,17,1.7);this.battery.position.set(0,4,0);this.glow=new THREE.PointLight('#ff7a35',0,15,1.7);scene.add(this.battery,this.glow)
    this.cracks=[];this.singed=new Map();this.fx.onBloom=s=>this.sound.play('bloom',s.x,s.z);this.move='';this.mt=0;this.t=0;this.hold=0;this.punch=0;this.gust=0;this.flash=new Map();this.sky=2;this.shown=0;this.solids=level.solids.filter(o=>['tower','pillar'].includes(o.kind))
    this.hemi=new THREE.Color(NIGHT.sky)
  }
  // Read once by the HUD so everybody starts out facing the action.
  takeYaw(){const y=this.yaw;this.yaw=null;return y}
  body(id){return this.view.heroes.get(id)}
  update(s,me,dt){
    const a=s.act;if(!a?.beast)return
    this.t+=dt;const t=this.t,first=this.s!==s;this.s=s;this.me=me;this.age=first?0:Math.min(.12,(this.age||0)+dt)
    if(a.move!==this.move){this.move=a.move;this.mt=a.mt}else{this.mt+=dt;if(Math.abs(this.mt-a.mt)>.25)this.mt=a.mt}
    // Hit stop belongs to the picture only; the rules never pause.
    this.hold=Math.max(0,this.hold-dt);this.punch=Math.max(0,this.punch-dt*2.6);const slow=this.hold>0?dt*.08:dt
    const own=me===a.beast,bh=this.body(a.beast),b=bh?.at;if(!b)return
    const mine=this.body(me)?.at||b;this.sound.ear=mine
    this.catchUp(a);this.actors.begin(t);this.marks.begin(t,own)
    this.transform(s,a,bh,b,dt)
    const prey=this.prey(s,b),act={...a,mt:this.mt};if(this.beast.group.visible){
      this.beast.update(b,act,slow,t,prey);if(this.beast.landed&&s.phase==='play'){const f=this.beast.landed;this.sound.play('stomp',b.x,b.z);this.fx.puff(f.at.x,.15,f.at.z,2,1.6,'#b9c6de',{size:.7,life:.6,up:.5});this.arena.scar(f.at.x,f.at.z,.75,70);if(own||Math.hypot(mine.x-b.x,mine.z-b.z)<9)this.stage.kick(a.move==='charge'?.16:.055)}
      this.breath(a,b,dt)
    }
    this.folk(s,a,b,me,dt);this.warn(s,a,b,own)
    this.actors.borrow(this.view,s,dt);for(const l of a.lobs)this.actors.lob({...l,t:l.t+this.age});this.actors.battery(a,dt,{x:b.x,y:b.y,z:b.z})
    this.actors.end();this.marks.end()
    const closing=a.ring>a.ringTo+.05;this.ring.update(a.ring,a.ringTo,t,dt,a.rage?1:closing?.8:0,(x,z)=>{if(s.phase==='play')this.sound.crackle(x,z)},a.cx||0,a.cz||0)
    this.atmosphere(s,a,b,dt)
    const h=this.stage.h*this.stage.renderer.getPixelRatio();this.fx.update(slow,h);this.debris.update(slow);this.bolts.update(dt);this.arena.update(t,a.rage?1:.2)
    this.arena.cutaway(this.stage.camera.position.z<-17.6)
    const p=s.players.find(q=>q.id===me);this.hud.me=mine;this.hud.update(s,me,this.stage.camera,this.stage.w,this.stage.h,b,p&&!own&&!p.down&&!a.over&&Math.hypot(p.x-(a.cx||0),p.z-(a.cz||0))>a.ring-.6)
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
    if(show&&!this.beast.group.visible)this.reveal(b)
    this.beast.group.visible=show;hero.group.visible=!show
    if(show){this.shown=Math.min(1,this.shown+dt*2.1);const q=this.shown,k=q>=1?1:1-Math.exp(-5.2*q)*Math.cos(q*11)*(1-q*.4);this.beast.group.scale.setScalar(clamp(k,.12,1.22))}
    else this.shown=0
    if(!show&&morph<.47&&a.over===''&&omen>0){
      const f=omen*.35+morph/.46*.65,g=hero.group;g.position.y+=f*1.6+Math.sin(this.t*30)*.03*f;g.rotation.y=this.t*f*9;g.scale.setScalar((b.size>1?1:b.size)*(1+Math.sin(this.t*24)*.1*f))
      for(let i=0;i<2+f*5;i++){const an=this.t*5+i*1.3,r=(1-(i%5)/5)*2.6*(1.2-f*.5);this.fx.fire.emit(b.x+Math.cos(an)*r,.2+i*.5*f,b.z+Math.sin(an)*r,-Math.sin(an)*3,2.5+f*3,Math.cos(an)*3,i%2?'#ff5a1f':'#ffb84a',2.3,.6,.34,{gravity:-3})}
      if(Math.random()<.5)this.fx.puff(b.x,.3,b.z,2,2.2,'#4b1a2c',{size:1.5,up:2.6,life:1.1});if(f>.3&&Math.random()<dt*(3+f*9)){this.bolts.strike(b.x,b.y+1.6,b.z,3);this.fx.light('#ff8a6a',.7);this.stage.kick(.22)}
    }
  }
  reveal(b){
    this.fx.blast(b.x,2,b.z,1.7);this.fx.puff(b.x,1,b.z,26,8,'#5b2038',{size:2.2,up:4,life:1.5});this.fx.skirt(b.x,b.z,1,13,42);this.bolts.strike(b.x,3,b.z,5);this.stage.kick(1);this.punch=1;this.hold=.09;this.arena.scar(b.x,b.z,4.4,210);this.cracks.push({x:b.x,z:b.z,r:5,t:0});this.sound.play('boom',b.x,b.z)
  }
  // Smoke, embers and light around the beast.
  breath(a,b,dt){
    const m=this.beast.mouth,c=Math.cos(b.a),s=Math.sin(b.a),f=this.fx
    if(a.move==='brace'){if(Math.random()<dt*34)for(const k of [-.35,.35])this.fx.smoke.emit(m.x+c*.6-s*k,m.y+.7,m.z+s*.6+c*k,c*4.2-s*k*4,-.4,s*4.2+c*k*4,'#d8dfee',1,.6,.55,{grow:2.2,drag:2.6});if(Math.random()<dt*24)f.puff(b.x-c*1.2,.2,b.z-s*1.2,1,2,'#c8d3e8',{size:1})}
    if(a.move==='charge'){f.puff(b.x-c*1.8,.3,b.z-s*1.8,3,2.2,'#cbd7ec',{size:1.7,up:1.5,life:.9});f.spark(b.x,.2,b.z,4,6,['#ffb04a','#fff0b8'],{size:.2,life:.4});this.arena.scar(b.x,b.z,1.7,26)}
    if(a.move==='roar'){for(let i=0;i<5;i++){const w=b.a+rnd(-1.1,1.1),v=rnd(12,24);f.smoke.emit(m.x,m.y,m.z,Math.cos(w)*v,rnd(-3.4,1.5),Math.sin(w)*v,'#c9d3ea',1,.5,1,{grow:3,drag:2.4})}if(a.rage)f.spark(m.x,m.y,m.z,8,10,['#ff7a2a','#ffd27a'],{size:.4,life:.5});this.stage.kick(.09)}
    if(a.move==='stun'||a.move==='air')for(let i=0;i<4;i++){const an=this.t*4+i*1.571;this.actors.badge(2,b.x+c*1.2+Math.cos(an)*1.25,b.y+(a.move==='stun'?4.5:4.1)+Math.sin(an*2)*.12,b.z+s*1.2+Math.sin(an)*1.25,.42,1)}
    if(a.combo>0&&!a.over)this.actors.badge(1,b.x,b.y+5.35,b.z,2.1,a.combo)
    if(a.rage&&!a.over){for(let i=0;i<2;i++)f.fire.emit(b.x+rnd(-1.8,1.8),b.y+rnd(.6,3.6),b.z+rnd(-1.4,1.4),rnd(-.5,.5),rnd(1.5,3.4),rnd(-.5,.5),i?'#ff5a1c':'#ffbe55',2.2,rnd(.5,1.1),.24,{gravity:-2.5})}
    if(a.lit>0&&Math.random()<.4)f.fire.emit(b.x+rnd(-1.6,1.6),b.y+rnd(1,4),b.z+rnd(-1.4,1.4),0,.6,0,'#86e6ff',1.6,.7,.24,{})
    const hot=['spit','puff','roar'].includes(a.move)?1:a.rage?.65:a.move==='brace'||a.move==='charge'?.3:.12;this.glow.position.set(m.x+c*.8,m.y+.2,m.z+s*.8);this.glow.intensity+=((26*hot)*(.85+Math.random()*.3)-this.glow.intensity)*Math.min(1,dt*12)
  }
  folk(s,a,b,me,dt){
    for(const p of s.players){
      if(p.id===a.beast)continue
      const h=this.body(p.id);if(!h)continue
      if(p.id===a.dunker)h.group.visible=true
      const lamp=a.lamps.find(l=>l.id===p.id);h.group.visible&&=!p.down
      const f=Math.max(0,(this.flash.get(p.id)||0)-dt*3);this.flash.set(p.id,f)
      if(p.down){this.actors.ghost(h.at,p,f);if(lamp){this.actors.lamp(lamp,p.skin);this.marks.add(MARK.revive,lamp.x,lamp.z,4,4,{k:lamp.k})}}
      else if(!a.over&&a.morph>=1&&s.phase==='play')this.actors.badge(0,h.at.x,h.at.y+(p.id===me?2.35:3)*(p.size||1)+Math.min(2.6,p.stack.length*.3),h.at.z,p.id===me?1.5:1.15,p.hp,NIAN.hearts,f)
      const hot=this.singed.get(p.id)||0;if(hot>0){this.singed.set(p.id,hot-dt);for(let i=0;i<2;i++)this.fx.fire.emit(h.at.x+rnd(-.2,.2),h.at.y+rnd(.4,.9),h.at.z+rnd(-.2,.2),rnd(-.6,.6),rnd(.6,2),rnd(-.6,.6),i?'#ff6a1c':'#ffc04a',2.3,.45,.36,{gravity:-3});if(Math.random()<.4)this.fx.puff(h.at.x,h.at.y+.7,h.at.z,1,.4,'#3a3038',{size:.6,life:.9})}
    }
  }
  // Every beast attack paints the ground before it lands.
  warn(s,a,b,own){
    const M=this.marks,k=clamp(this.mt/(a.ml||1),0,1),c=Math.cos(a.dir),n=Math.sin(a.dir)
    for(const q of this.cracks)M.add(MARK.crack,q.x,q.z,q.r*2,q.r*2,{k:Math.min(1,q.t/7)})
    if(a.over||s.phase!=='play')return
    if(!own){const p=s.players.find(q=>q.id===this.me);if(p&&!p.down&&(p.stack.length||a.super))M.add(MARK.zone,0,0,7.9,7.9,{alpha:p.stack.length?1:.55})}
    const L=NIAN.charge*NIAN.chargeSpeed+2
    if(a.move==='brace')M.add(MARK.lane,b.x+c*L/2,b.z+n*L/2,L,4.1,{turn:a.dir,k})
    if(a.move==='charge')M.add(MARK.lane,b.x+c*3.4,b.z+n*3.4,6.8,4.1,{turn:a.dir,k:1,alpha:.7})
    const R=NIAN.roarRange*(a.rage?1.2:1);if(a.move==='inhale')M.add(MARK.cone,b.x,b.z,R*2,R*2,{turn:b.a,k})
    // The roar itself: three arcs of sound racing out of the mouth.
    if(a.move==='roar'&&this.mt<.42)for(let i=0;i<3;i++){const q=this.mt/.3-i*.22;if(q>0&&q<1)M.add(MARK.cone,b.x,b.z,R*2*q,R*2*q,{turn:b.a,k:0,alpha:1.5*(1-q*.6)})}
    if(a.move==='crouch'||a.move==='leap'){const r=NIAN.wave*(a.rage?1.25:1),x=b.x+(b.vx||0)*.12,z=b.z+(b.vz||0)*.12;M.add(MARK.circle,x,z,NIAN.core*2,NIAN.core*2,{k:a.move==='leap'?clamp(this.mt/1,0,1):0});M.add(MARK.circle,x,z,r*2,r*2,{k:0,alpha:.42})}
    if(b.y>1)M.add(MARK.shade,b.x,b.z,5,4.4)
    for(const l of a.lobs)M.add(MARK.circle,l.x,l.z,NIAN.lobSize*2,NIAN.lobSize*2,{k:clamp((l.t+this.age)/l.T,0,1)})
    for(const f of a.burn){M.add(MARK.burn,f.x,f.z,3.7,3.7,{k:Math.min(1,f.t*1.6)});if(Math.random()<.6)this.fx.fire.emit(f.x+rnd(-1,1),.15,f.z+rnd(-1,1),0,rnd(1,2.6),0,Math.random()<.5?'#ff6a20':'#ffb84a',2.2,.6,.5,{gravity:-2})}
    for(const w of a.waves){const r=w.r+this.age*NIAN.waveSpeed;M.add(MARK.wave,w.x,w.z,r*2.27,r*2.27,{k:clamp(1.5-w.r/w.R,0,1)});this.fx.skirt(w.x,w.z,r,3,9,'#dbe6f8',.9)}
  }
  atmosphere(s,a,b,dt){
    for(const q of this.cracks)q.t+=dt;this.cracks=this.cracks.filter(q=>q.t<7)
    const f=this.fx.flash,st=this.stage;this.mood.fill=NIGHT.fill*(1+f*1.5);st.hemi.color.copy(this.hemi).lerp(this.fx.flashColor,Math.min(.75,f))
    const load=a.fuse>0?1.6:a.load/a.need;this.battery.intensity=(16+load*22)*(.9+Math.sin(this.t*9)*.05+Math.random()*.06);this.arena.glowU.value[6].z=.7+load*1.1;this.arena.glowU.value[7].set(b.x,b.z,a.rage&&!a.over?1.1:0,4.6)
    if(Math.random()<dt*5)this.fx.smoke.emit(rnd(-.4,.4),1.6,10.6+rnd(-.4,.4),rnd(-.2,.4),1.1,0,'#8f96ab',1,3,.7,{grow:3,drag:.4})
    // Distant villages let off fireworks all night. Victory fills the sky.
    const party=a.over==='village';this.sky-=dt*(party?5:1);if(this.sky<0){this.sky=party?rnd(.7,1.9):rnd(3,6.5);const an=party?rnd(0,6.283):rnd(-2.7,-.45),d=party?rnd(6,30):rnd(42,64);this.fx.firework(Math.cos(an)*d,Math.sin(an)*d,party?rnd(13,24):rnd(21,33),{size:party?1.15:1.7,from:[Math.cos(an)*d,1,Math.sin(an)*d]});if(party)this.sound.play('whistle')}
    if(a.rage&&!a.over&&s.phase==='play'&&(this.beat=(this.beat||0)-dt)<0){this.beat=s.left<8?.24:.4;this.sound.play('drum')}
  }
  boom(x,y,z,s,kick){this.fx.blast(x,y,z,s);this.stage.kick(kick*clamp(1.3-Math.hypot(x-this.sound.ear.x,z-this.sound.ear.z)/26,.25,1))}
  event(e,me){
    const S=this.sound,F=this.fx,a=this.s?.act||{},b=this.body(a.beast)?.at||e,near=d=>clamp(1.25-Math.hypot(e.x-S.ear.x,e.z-S.ear.z)/d,0,1),mine=me===a.beast
    switch(e.type){
      case 'clang':S.play('sting',e.x,e.z);F.spark(e.x,e.y+1,e.z,16,6,['#fff3a1','#fcd057'],{size:.18});break
      case 'pop':if(this.beast.group.visible&&Math.hypot(e.x-b.x,e.z-b.z)<3.4){this.beast.hurt(.22);F.spark(e.x,e.y,e.z,14,6,['#fff0b8','#ff8a3a'],{size:.24});S.play('sting',e.x,e.z)}break
      case 'born':case 'rage':S.play('howl',e.x,e.z);F.skirt(b.x,b.z,2,17,44);this.stage.kick(.9);this.hud.call(e.type==='rage'?'年兽暴怒！':mine?'你是年兽！':'年兽来了！',1.6);if(e.type==='rage'){F.light('#ff4a20',1.2);this.bolts.strike(b.x,4,b.z,5)}break
      case 'trick':
        if(e.move==='burp'){
          this.beast.hurt(.85);this.boom(b.x,b.y+3,b.z,.75,.54)
          S.play('stomp',b.x,b.z);this.hud.call('嗝——！',.9)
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
      case 'butt':S.play('butt',e.x,e.z);this.beast.hurt(.6);F.spark(e.x,e.y,e.z,22,8,['#fff6cf','#ffd45a'],{size:.34});F.spark(e.x,e.y,e.z,3,1,['#fff8df'],{size:1.6,life:.16,gravity:0});if(e.who===me)this.stage.kick(.4);if(e.n===1||e.n===2)this.hud.call(['一连！','二连！'][e.n-1],.7);break
      case 'toss':S.play('toss',e.x,e.z);F.skirt(e.x,e.z,1.5,12,36);F.spark(e.x,1,e.z,40,9,['#ffe49a','#ff8a3a'],{up:10,size:.3});this.stage.kick(.7*near(30));this.hud.call('上天了！',1.1);break
      case 'dunk':S.play('whistle',e.x,e.z);this.hold=.05;break
      case 'spiked':F.spark(b.x,b.y+3,b.z,30,10,['#fff6cf','#ffd45a'],{size:.4});F.spark(b.x,b.y+3.4,b.z,2,0,['#fff4d0'],{size:4,life:.18,gravity:0});S.play('butt',e.x,e.z);this.hold=.13;this.stage.kick(.5);break
      case 'crash':S.play('crash',e.x,e.z);this.boom(e.x,.6,e.z,1.9,1);F.skirt(e.x,e.z,2,22,70,'#d5e0f4',1.6);F.confetti(e.x,1,e.z,60,13);this.debris.burst(e.x,.4,e.z,24,['#6c6f7a','#8b8d96','#4f525c'],11);this.cracks.push({x:e.x,z:e.z,r:6.4,t:0});this.arena.scar(e.x,e.z,5.4,240);this.beast.hurt(1);this.stage.kick(1);this.hold=.16;this.punch=1;this.hud.call('一屁股坐扁！',1.5);break
      case 'fuse':S.play('fuse',0,0);break
      case 'salvo':S.play('whistle',0,0);S.play('boom',0,0);this.actors.salvo(b,false);F.puff(0,2.6,0,16,3,'#a39bab',{size:1.8,up:3});F.light('#ffc36a',1);this.stage.kick(.5);break
      case 'finale':S.play('whistle');S.play('whistle',0,0);this.actors.salvo(b,true);F.puff(0,1,0,30,8,'#a89fb0',{size:2.4,up:2});F.light('#ffd98a',1.4);this.stage.kick(.8);this.hud.call('超级烟花！',1.6);break
      case 'strike':
        this.boom(e.x,e.y,e.z,e.big?3:1.8,1);S.play(e.big?'finale':'boom',e.x,e.z);this.beast.hurt(1);this.hold=e.big?.2:.1;this.punch=1
        for(let i=0;i<(e.big?16:5);i++){const t=rnd(0,6.283),d=rnd(1,e.big?16:6);F.firework(e.x+Math.cos(t)*d,e.z+Math.sin(t)*d,e.y+rnd(6,e.big?20:10),{delay:rnd(0,e.big?1.4:.4),size:e.big?1.25:.8,from:[e.x,e.y,e.z]})}this.arena.scar(e.x,e.z,e.big?7:4,230);break
      case 'load':S.play('load',0,0);F.spark(0,2.6,0,7,3,['#ffe08a','#fff6d0'],{up:3,size:.2});break
      case 'lost':S.play('smash',0,0);F.puff(0,2,0,8,4,'#6b5a5c',{size:1.2});this.stage.kick(.4*near(26));this.hud.call(mine?'拆得好！':'零件被撞飞了！',1);break
      case 'ouch':S.play('yelp',e.x,e.z);this.flash.set(e.who,1);F.spark(e.x,e.y,e.z,16,7,['#ff5a4a','#ffd0b0'],{size:.26});if(e.who===me){this.stage.kick(.75);this.hold=.05}break
      case 'juggle':S.play('boing',e.x,e.z);F.skirt(e.x,e.z,.6,7,18);if(mine)this.hud.call('接住！砸它！',.9);break
      case 'spike':F.spark(e.x,e.y+1,e.z,30,9,['#ffe9a8','#ff5a3a'],{size:.4});S.play('butt',e.x,e.z);break
      case 'down':S.play('ghost',e.x,e.z);F.puff(e.x,e.y,e.z,9,2,'#7fb8d8',{size:1.1,up:2.4});F.spark(e.x,e.y,e.z,26,5,['#8ae6ff','#fff0c0'],{up:3,gravity:-1,life:1.1,size:.24});if(mine)this.hud.call('吃掉一个！',.9);else if(e.who===me)this.hud.call('变成灯笼鬼！',1.3);break
      case 'revive':S.play('revive',e.x,e.z);F.spark(e.x,e.y+1,e.z,34,6,['#ffe89a','#ffffff'],{up:5,gravity:2,life:1,size:.26});break
      case 'bless':S.play('bless');F.light('#ffe9a0',1.5);F.spark(0,3,0,110,16,['#ffe89a','#fff8dc'],{up:5,gravity:1,life:1.5,size:.4});F.skirt(0,0,2,20,60,'#ffe9b8',1.5);this.stage.kick(.6);this.hud.call('土地公显灵！',1.5);break
      case 'flash':S.play('flash',e.x,e.z);this.flash.set(e.who,1);F.spark(e.x,e.y,e.z,1,0,['#dff6ff'],{size:5,life:.22,gravity:0,power:2.6});F.light('#a6e8ff',.28);break
      case 'singe':this.singed.set(e.who,1.1);F.spark(e.x,.8,e.z,12,5,['#ff7a2a','#ffd27a'],{size:.26});break
      case 'boing':S.play('boing',e.x,e.z);F.skirt(e.x,e.z,.4,4,8,'#cfd9ec',.7);break
      case 'slip':F.puff(e.x,.6,e.z,4,2,'#cfd9ec',{size:.6});break
      case 'crack':S.play('smash',e.x,e.z);F.spark(e.x,e.y,e.z,12,5,['#ffe2a0','#c9b8a0'],{size:.2});if(e.spent)this.arena.wear(e.n);break
      case 'tighten':this.stage.kick(.2);S.play('fuse');break
      case 'unmask':this.boom(e.x,1.5,e.z,2,1);S.play('boom',e.x,e.z);S.play('boing',e.x,e.z);F.confetti(e.x,2,e.z,120,16);F.puff(e.x,1,e.z,24,6,'#b9a7c4',{size:2.2,up:3});this.hud.call('炸回原形！',1.6);break
      case 'over':S.play((e.side==='beast')===mine?'win':'lose');if(e.side==='beast'){S.play('howl',e.x,e.z);this.hud.call(mine?'你称王了！':'年兽称王！',2.4)}else{for(let i=0;i<10;i++)F.firework(rnd(-20,20),rnd(-24,6),rnd(13,24),{delay:i*.17,size:1.2});this.hud.call('村民赢了！',1.6)}break
    }
  }
  // ── Camera ──
  camera(p,{yaw,pitch}){
    const s=this.s,a=s?.act;if(!a?.beast)return null
    const b=this.body(a.beast)?.at||p,portrait=this.stage.w<this.stage.h,V=(x,y,z)=>new THREE.Vector3(x,y,z),fov=(portrait?70:58)-(this.stage.steady?0:this.punch*5),own=this.me===a.beast
    // Everyone watches the transformation from the same low, close seat.
    if(s.phase==='intro'||a.morph<.93){
      const grow=s.phase==='intro'?0:ease(clamp((a.morph-.4)/.35,0,1)),w=this.t*.07+.62,d=(portrait?6.4:4.6)+grow*(portrait?9.5:7);this.pending=true
      return {eye:V(b.x+Math.cos(w)*d,1.3+grow*.9,b.z+Math.sin(w)*d),look:V(b.x,b.y+(portrait&&s.phase==='intro'?.1:1.5)+grow*1.1,b.z),fov:portrait?64:52}
    }
    if(this.pending){this.pending=false;this.yaw=own?Math.PI/2:Math.atan2(b.z-p.z,b.x-p.x);yaw=this.yaw;if(own){this.view.snap=true;this.arena.cutaway(true)}} // the beast's seat is behind it, so cut instead of flying through its head
    // A dunk is the best moment of the night: everybody close by sees it side on.
    if(a.move==='dunk'){this.star={id:a.dunker,t:this.t,side:this.star&&this.t-this.star.t<1?this.star.side:Math.atan2(this.stage.camera.position.z-b.z,this.stage.camera.position.x-b.x)}}
    if(!this.stage.steady&&this.star&&this.t-this.star.t<.85&&(own||this.star.id===this.me||Math.hypot(b.x-p.x,b.z-p.z)<13)){
      const d=portrait?19:14.5,w=this.star.side,look=V(b.x,Math.max(2.6,b.y+3.4),b.z);return {eye:this.clear(giantSeat,V(clamp(b.x+Math.cos(w)*d,-25,25),3.2,clamp(b.z+Math.sin(w)*d,-17,25)),look),look,fov}
    }
    if(a.over||s.phase==='tally'){
      const w=this.t*.22,d=portrait?19:14.5,up=clamp(b.y*.55,0,9);return {eye:V(clamp(b.x*.75+Math.cos(w)*d,-28,28),6.4+up*.6,clamp(b.z*.75+Math.sin(w)*d,-17,28)),look:V(b.x,b.y*.8+2.2,b.z),fov}
    }
    if(own){
      const d=portrait?17.5:13.4,q=clamp(pitch+.1,.12,1.1),h=Math.sin(q)*d+2.4,r=Math.cos(q)*d,look=V(b.x+Math.cos(yaw)*3.4,b.y*.55+2.2,b.z+Math.sin(yaw)*3.4)
      return {eye:this.clear(giantSeat,V(clamp(b.x-Math.cos(yaw)*r,-29,29),h+b.y*.5,clamp(b.z-Math.sin(yaw)*r,-29,29)),look),look,fov,direct:true}
    }
    if(this.view.first&&!a.lamps.some(l=>l.id===this.me))return null
    // Villagers get the shared follow camera, lifted while the giant is close.
    const d=portrait?11.4:8.8,close=clamp(1-Math.hypot(b.x-p.x,b.z-p.z)/11,0,1),q=clamp(pitch,-.3,1.15),h=Math.sin(q)*d+1.7+close*.7,r=Math.cos(q)*d+close*1.6,look=V(p.x+Math.cos(yaw)*2,p.y+1.35+close*.7,p.z+Math.sin(yaw)*2)
    const eye=this.clear(clearSeat,V(p.x-Math.cos(yaw)*r,Math.max(.6,p.y+h),p.z-Math.sin(yaw)*r),look)
    return {eye,look,fov,direct:true}
  }
  clear(seat,eye,look){return new THREE.Vector3(...seat(this.solids,eye,look))}
  dispose(){for(const k of ['fx','arena','beast','actors','marks','ring','debris','bolts','sound','hud'])this[k].dispose();this.battery.removeFromParent();this.glow.removeFromParent();this.battery.dispose();this.glow.dispose()}
}
