// The seven original party rules in 3D. Input rules live here, pictures in view.js,
// words and buttons in hud.js.
import {BaseBattle} from '../play/base.js'
import {createGame,step,snapshot,MODES} from '../sim.js'
import {ClassicView} from './view.js'
import {Hud} from './hud.js'
import {PartyAudio} from './audio.js'
import {icon} from '../icons.js'
const $=id=>document.getElementById(id)
const query=new URLSearchParams(globalThis.location?.search||''),LEVEL=['low','medium','high']
import {showPress} from '../play/press.js'
import {instructions,playSeconds} from './rules.js'
export const classicGuide=(touch,mode,s,p)=>s?instructions(s,p,touch):touch?'左手移动，右侧两个按钮随关卡变化':'WASD 移动，左右键或 J 和 K 使用本关动作，V 切换全景'
export const defaultWide=(mode,w,h,phase)=>phase==='intro'&&['ball','zone'].includes(mode)&&w>=h*1.25&&h>=520
export class ClassicBattle extends BaseBattle{
  constructor(svc){super(svc,{create:createGame,step,snapshot});this.freeLook=false;this.hud=new Hud();this.audio=new PartyAudio(svc.sound);if(query.has('debug'))globalThis.party=this}
  // ?mode=boss plays one game only, ?q=high pins the picture quality.
  practice(me,roster,settings){const m=query.get('mode');super.practice(me,roster,MODES[m]?{...settings,modes:[m]}:settings)}
  reset(){
    super.reset();this.pointer=this.mouse=this.drag=this.releaseAim=null;this.hold=0;this.assist=this.primaryKey=this.secondaryKey=false
    // Blur releases held buttons. Keep an explicit name click until the next
    // input frame even if focus changes before the room receives the vote.
    if(!this.state?.voteTime)this.accuse=null
  }
  teardown(){
    this.accuse=null;this.tock=null;this.view?.sweep()
    this.hud.style.media='not all'
    const hud=$('hud');if(hud)delete hud.dataset.arena
    $('mobile')?.classList.remove('rhythm')
  }
  pads(){this.hud.pads(this.state,this.person)}
  board(open){if(this.state&&this.phase==='play')this.hud.board(open,this.state,this.person)}
  choose(i){if(this.phase==='draft'&&i<this.person.offers.length){this.choice=i;this.sinceSend=1;this.hud.picked(i)}}
  build(s,p){
    this.hud.style.media='all'
    const want=[query.get('q'),this.prefs?.quality].find(q=>LEVEL.includes(q))
    if(!this.view)this.view=new ClassicView(this.glCanvas,this.canvas,want,s.mode)
    else if(want!==this.want)this.view.stage.configure(want)
    if(s.phase==='intro'||s.phase==='play'){
      this.view.full=defaultWide(s.mode,innerWidth,innerHeight,s.phase)
      this.lensChanged=false
    }
    this.want=want
    this.scoresOpen=false;this.lastSec=null;this.nextDing=0
    if(s.phase==='intro')this.hud.intro(s,p,this.touchMode)
    if(s.phase==='play'){this.hud.play(s,p,this.touchMode);this.updateLens();this.audio.play('dong')}
    if(s.phase==='draft'){this.hud.draft(s,p,this.touchMode);this.audio.play('cheer')}
  }
  incoming(){this.view?.fresh()}
  update(s,p){
    const sec=s.phase==='play'?playSeconds(s):Math.ceil(s.left)
    if(sec!==this.lastSec){this.lastSec=sec;const e=$('count');if(e)e.textContent=s.phase==='intro'?Math.min(3,sec):sec;if(s.phase==='intro'&&sec<=3||s.phase==='play'&&!s.reveal&&sec<=5&&sec>0)this.audio.play('tok',s.phase==='play'?1.2:1)}
    if(s.phase==='draft')this.hud.picked(p.choice>=0?p.choice:this.choice)
    if(s.phase==='play'){this.hud.tick(s,p,this.previewAim(p));this.sound.urgent?.(sec<=10&&!s.reveal&&s.mode!=='rhythm')}
    // The tune shares the drum's clock, one bar per downbeat.
    if(s.phase==='play'&&s.beat&&!s.beat.finished)this.sound.sync?.(s.beat.n*s.beat.duration-s.beat.time,240/s.beat.duration)
  }
  event(e,s,p){
    // A late room packet can still update the score. Never replay its strike.
    if(e.t!=null&&s.phase==='play'&&s.t-e.t>.32)return
    this.view?.event(e,s,this.me)
    const own=e.pid===this.me,far=Math.hypot(e.x-p.x,e.y-p.y),near=own?1:Math.max(.16,.62-far/1500)
    this.hud.event(e,s,p)
    if(own&&this.touchMode){
      if(e.type==='judge'&&e.text==='完美')this.buzz?.(16)
      else if(e.type==='kick'||e.type==='hit'||e.type==='shield'||e.type==='burst')this.buzz?.(24)
    }
    switch(e.type){
      case 'fire':this.audio.play('fire',own?1:.85,near);break
      case 'kick':this.audio.play('kick',1.3-.45*(e.power||0),near*(.55+.45*(e.power||0)));break
      case 'dash':this.audio.play('whoosh',1,near);break
      case 'hit':this.audio.play('bonk',own?.85:1.1,near);break
      case 'shield':this.audio.play('dong',1.8,near);break
      case 'burst':this.audio.play('boom',1,Math.max(.4,near));break
      case 'pickup':if(own)this.audio.play('ding',1.25);break
      case 'score':if(own&&(!this.nextDing||s.t>=this.nextDing)){this.audio.play('ding');this.nextDing=s.t+.38}break
      case 'notice':if(/进球|乌龙|金球|占领|揪出|存入|打败|逃走|击败|逃脱/.test(e.text))this.audio.play('cheer');break
    }
  }
  // Aim against the image the player just saw. A simulation tick can happen
  // after a click but before the next draw, even for a press already released.
  mouseAim(p){
    if(!this.pointer||!p||!this.view)return null
    const g=this.view.ground(...this.pointer)
    if(!g)return null
    const x=g[0]-p.x,y=g[1]-p.y,n=Math.hypot(x,y)
    if(n>6){this.mouse??=[0,0];this.mouse[0]=x/n;this.mouse[1]=y/n}
    return this.mouse
  }
  previewAim(p){
    const m=this.assist||this.keys.has('KeyK')||this.padFire||this.padDash?null:this.touchMode?this.manual&&this.drag:this.mouseAim(p)
    return m?Math.atan2(m[1],m[0]):undefined
  }
  input(){
    const k=super.input(),p=this.person,q=this.accuse&&this.state.players.find(o=>o.id===this.accuse.id);k.jump=false
    if(this.phase==='play'){
      // Number keys share the same hold semantics as J/K and both pads.
      if(this.state.mode==='zone'){
        if(this.keys.has('Digit1'))k.fire=true
        if(this.keys.has('Digit2'))k.dash=true
      }
      showPress($(this.touchMode?'fireKey':'kFire'),k.fire||k.deploy===1)
      showPress($(this.touchMode?'dashKey':'kDash'),k.dash||k.deploy===2)
    }
    if(q&&this.state.voteTime&&p.vote!==q.id&&this.accuse.left>0){
      // Send the selected seat too. Two players can stand on the same bearing.
      this.accuse.left-=1/30;const x=q.x-p.x,y=q.y-p.y,d=Math.hypot(x,y)||1
      k.ax=x/d;k.ay=y/d;k.fire=true;k.accuse=this.state.players.indexOf(q)
      return k
    }
    this.accuse=null
    // A keyboard shot uses goal assist all the way through key-up. A mouse
    // resting elsewhere must not change the shot on the release tick.
    if(k.fire)this.assist=this.primaryKey||this.keys.has('KeyJ')||this.padFire
    const auto=!this.touchMode&&this.assist||this.secondaryKey||this.keys.has('KeyK')||this.padDash
    const directional=['ball','loot','bomb'].includes(this.state.mode)||this.state.voteTime
    const act=k.fire||k.dash
    this.hold=act?.35:Math.max(0,this.hold-1/30)
    const m=!directional||auto?null:this.touchMode?this.manual&&this.drag||this.releaseAim:
      (this.hold>0||!(k.x||k.y))&&this.mouseAim(p)
    k.ax=m?m[0]:0;k.ay=m?m[1]:0
    if(!k.fire){this.assist=false;this.releaseAim=null}
    this.primaryKey=this.secondaryKey=false
    return k
  }
  draw(s,dt){
    const p=this.person;if(!this.view||!p)return
    if(!this.lensChanged&&this.view.stage.w&&(this.view.stage.w!==innerWidth||this.view.stage.h!==innerHeight)){
      this.view.full=defaultWide(s.mode,innerWidth,innerHeight,s.phase);this.updateLens()
    }
    const aim=this.previewAim(p)
    this.view.render(s,this.me,dt,{aim,aimLine:!!((s.mode==='ball'||s.mode==='bomb'||s.mode==='loot')&&aim!=null&&(this.touchMode||this.fire||this.mouseFire)),podium:s.phase==='draft',age:this.driven?this.elapsed:undefined,steady:this.prefs?.steady!==false})
    this.sound.idleVoice?.(s.phase==='play'?this.view.actors.heroes.get(this.me):null)
    if(s.mode==='rhythm'&&s.phase==='play'&&!s.beat.finished)this.pulse(s)
  }
  // Wood blocks count in, the big drum lands on the downbeat.
  pulse(s){const u=s.beat.time-Math.min(.12,this.view.actors.age),k=s.beat.n*8+Math.ceil(u/.5);if(k===this.tock)return;this.tock=k;if(u<=0)this.audio.play('don');else if(u<1.99)this.audio.play('tok',u<.51?1.35:1,.8)}
  updateLens(toggle=false){
    const b=$('pLens')
    if(!this.view||!b)return
    if(toggle){this.view.full=!this.view.full;this.lensChanged=true}
    b.innerHTML=icon(this.view.full?'eye':'full')
    const name=this.view.full?'切换到跟随视角':'切换到全景视角'
    b.setAttribute('aria-label',name);b.title=name+(this.touchMode?'':' (V)')
  }
  // Remember a flick that starts and ends between two 30 Hz samples.
  onAimRelease(){this.releaseAim=this.drag}
  bind(){
    super.bind();const el=$('battle')
    el.addEventListener('click',e=>{if(e.target.closest('#pLens'))this.updateLens(true)})
    addEventListener('keydown',e=>{
      if(!this.active||this.paused||!$('overlay').hidden||this.phase!=='play'||e.repeat)return
      if(e.code==='KeyV')this.updateLens(true)
      if(e.code==='KeyJ')this.primaryKey=true
      if(e.code==='KeyK'||e.code==='ShiftLeft'||e.code==='ShiftRight')this.secondaryKey=true
    })
    const point=e=>{
      if(this.touchMode||this.phase!=='play'||this.paused||!$('overlay').hidden)return
      if(!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return
      this.pointer??=[0,0];this.pointer[0]=e.clientX;this.pointer[1]=e.clientY
    }
    el.addEventListener('pointerdown',e=>{
      if(e.pointerType==='mouse'&&(e.button===0||e.button===2)&&!e.target.closest('[data-act],#pLens'))point(e)
      if(this.holds.get(e.pointerId)?.kind==='fire')this.releaseAim=this.drag=null
    })
    // mousedown also covers the second button of a left/right chord.
    el.addEventListener('mousedown',e=>{if((e.button===0||e.button===2)&&!e.target.closest('[data-act],#pLens'))point(e)})
    el.addEventListener('pointermove',e=>{
      if(e.pointerType==='mouse'&&!this.holds.has(e.pointerId))return point(e)
      const h=this.holds.get(e.pointerId);if(h?.kind!=='fire'||this.state?.mode!=='ball')return
      const x=e.clientX-h.ox,y=e.clientY-h.oy,n=Math.hypot(x,y);if(n>16||this.manual){this.manual=true;if(n>4)this.drag=[x/n,y/n]}
      $('fireKey')?.classList.toggle('aim',this.manual)
    })
    const clearAim=()=>{if(this.active&&!this.manual)$('fireKey')?.classList.remove('aim')}
    for(const type of ['pointerup','pointercancel','lostpointercapture']){
      el.addEventListener(type,clearAim)
      addEventListener(type,clearAim)
    }
    el.addEventListener('click',e=>{
      const b=e.target.closest('[data-act^="vote:"]')
      if(!b||!this.active||!this.state?.voteTime||this.state.reveal)return
      this.accuse={id:b.dataset.act.slice(5),left:4}
      this.inputChanged=true
    })
  }
}
