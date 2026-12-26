// Shared input, touch controls and frame loop for the 3D party games. It has the
// same outer interface as Battle in duel.js, so launch.js can host either one.
import {drawn,dropMeter} from './frame-meter.js'
import {claimPad,openingDirection,resetForPhase,stick} from './intent.js'
import {createMouseControl,onSuppressedEvent,releaseMouse} from './mouse.js'
const $=id=>document.getElementById(id)
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const THROW=46,IDLE={x:0,y:0,fire:false}
export const isTouch=()=>navigator.maxTouchPoints>0&&matchMedia('(pointer:coarse)').matches
export class BaseBattle{
  // Subclasses provide sim {create,step,snapshot}, build, update, draw and guide.
  constructor(svc,sim){
    Object.assign(this,svc);this.sim=sim
    this.canvas=$('field');this.glCanvas=$('port')
    this.yaw=-Math.PI/2;this.camPitch=.42;this.freeLook=true
    this.reset();this.bind()
  }
  reset(){
    if(this.scoresOpen)this.leaderboard(false)
    this.keys=new Set();this.openingKeys=null;this.holds=new Map();this.move={x:0,y:0}
    this.fire=this.dash=this.jump=false;this.tapFire=this.tapDash=this.tapJump=false
    this.padTapFire=this.padTapDash=false
    this.deploy=0;this.choice=this.reroll=-1;this.manual=false;this.looked=0;this.pad=IDLE;this.restStick()
    this.mouseFire=this.mouseDash=false;this.inputChanged=true
    this.mouseCtrl?.clear()
    releaseMouse(this.canvas)
  }
  restStick(){
    const base=$('joystick'),stick=$('stick');if(base){base.style.transform='';base.classList.remove('held')}if(stick)stick.style.transform=''
  }
  stop(){
    dropMeter(this);cancelAnimationFrame(this.raf);this.reset()
    this.game=this.state=null;this.active=this.paused=false;this.phase='';this.lastEvent=0;this.scoresOpen=false
    this.glCanvas.hidden=true;this.teardown?.()
    for(const id of ['phase','hud','mobile']){$(id).hidden=true;$(id).innerHTML=''}
  }
  pause(on){if(on)dropMeter(this);if(this.game){this.paused=on;this.sound.scene(on?'silent':this.phase==='play'?'play':'lobby')}this.reset()}
  online(me,settings,driven=false){
    this.stop();this.me=me;this.settings=settings;this.touchMode=this.touch()||isTouch()
    this.active=true;this.elapsed=0;this.sinceSend=0;this.prev=performance.now()
    this.driven=driven
    if(!driven)this.raf=requestAnimationFrame(t=>this.frame(t))
  }
  practice(me,roster,settings){
    this.online(me,settings);this.game=this.sim.create(roster,settings)
    this.accept(structuredClone(this.sim.snapshot(this.game,me)))
  }
  get person(){return this.state?.players.find(p=>p.id===this.me)}
  choose(i){if(this.phase==='draft'&&this.person.choice<0){this.choice=i;this.sinceSend=1}}
  refresh(){}
  leaderboard(open=true){this.scoresOpen=open;this.board?.(open)}
  accept(s){
    if(!this.active||!s)return
    this.incoming?.(s);this.state=s
    const p=this.person
    const key=s.phase+':'+s.round+':'+s.mode
    if(key!==this.key||s.phase!==this.phase){
      this.key=key;const before=this.phase;this.phase=s.phase
      if(before!=='play'||s.phase!=='play')resetForPhase(this,before,s.phase)
      const playing=s.phase==='play'
      $('phase').className=s.phase;$('phase').hidden=playing;$('hud').hidden=!playing;$('mobile').hidden=!playing||!this.touchMode
      this.onPhase(s)
      if(s.phase==='result'){this.results(s);return}
      this.sound.theme?.(s.actId||s.mode)
      this.sound.scene(playing?'play':'lobby')
      if(s.phase==='intro')this.sound.prepareMusic?.()
      if(!p)return
      this.glCanvas.hidden=false
      this.build(s,p)
      if(playing&&this.touchMode)this.pads()
    }
    if(!p)return
    if(s.phase==='result')return
    for(const e of s.events)if(e.id>this.lastEvent){this.lastEvent=e.id;this.event?.(e,s,p)}
    this.update(s,p)
  }
  pads(){
    $('mobile').innerHTML=`<div id="joystick" data-pad="move"><span id="stick"></span></div>
      <button data-pad="fire" id="fireKey">开火</button><button data-pad="dash" id="dashKey">冲撞</button><button data-pad="jump" id="jumpKey">跳</button>`
  }
  input(){
    const k=(...codes)=>Number(codes.some(c=>this.keys.has(c)))
    const g=this.pad,sx=clamp(this.move.x+g.x+k('KeyD','ArrowRight')-k('KeyA','ArrowLeft'),-1,1),sy=clamp(this.move.y+g.y+k('KeyS','ArrowDown')-k('KeyW','ArrowUp'),-1,1)
    // Normalize before rotating, otherwise clamping each world axis bends
    // diagonal movement as the player turns.
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw),length=Math.max(1,Math.hypot(sx,sy))
    const assisted=this.touchMode?!this.manual:!!k('KeyJ')
    return {x:(-s*sx-c*sy)/length,y:(c*sx-s*sy)/length,ax:assisted?0:c,ay:assisted?0:s,pitch:0,ads:false,
      fire:!!(this.fire||this.mouseFire||this.tapFire||g.fire||k('KeyJ')),dash:!!(this.dash||this.mouseDash||this.tapDash||g.dash||k('ShiftLeft','ShiftRight','KeyK')),
      jump:!!(this.jump||this.tapJump||g.jump||k('Space')),deploy:this.deploy,choice:this.choice,reroll:this.reroll,deal:this.state.deal}
  }
  // During a draft the choice stays, in play it is a phrase to shout once.
  spent(){this.tapFire=this.tapDash=this.tapJump=false;this.padTapFire=this.padTapDash=false;this.deploy=0;if(this.phase==='play')this.choice=this.reroll=-1}
  frame(now){
    if(!this.active)return
    this.raf=requestAnimationFrame(t=>this.frame(t))
    const real=(now-this.prev)/1000,dt=clamp(real,.001,.18);this.prev=now
    if(!this.state||this.paused)return
    if(this.phase==='result')return this.guard(()=>this.finale?.(dt))
    if(this.phase==='play'&&$('overlay').hidden)this.steer(dt)
    if(this.game){
      this.elapsed+=dt
      let moved=false
      while(this.elapsed>=1/30&&this.game.phase!=='result'){
        this.sim.step(this.game,{[this.me]:this.input()},1/30);this.spent();this.elapsed-=1/30;moved=true
      }
      if(moved)this.accept(structuredClone(this.sim.snapshot(this.game,this.me,this.state?.levelId)))
    }else{
      this.sinceSend+=dt
      // Send button edges on the next frame. Keep fractional time so a 60 Hz
      // display doesn't round the room's 30 Hz cadence down to 20 Hz.
      if(this.sinceSend>=1/30||this.inputChanged||this.tapFire||this.tapDash||this.tapJump||this.deploy||this.phase==='play'&&this.choice>=0){
        this.send(this.input());this.spent();this.inputChanged=false
        this.sinceSend=this.sinceSend>=1/30?this.sinceSend%(1/30):0
      }
    }
    this.paint(dt,now)
  }
  paint(dt,now){
    if(this.active&&this.phase!=='result')this.guard(()=>this.draw(this.state,dt))
    drawn(this,this.view?.stage,now)
  }
  // A frame that cannot be drawn ends in a friendly reload prompt, not a frozen picture.
  guard(paint){
    try{paint()}catch(err){
      console.warn(err);this.active=false;cancelAnimationFrame(this.raf)
      this.onCrash?.(this.glCanvas.getContext('webgl2')?.isContextLost()?'lost':'draw')
    }
  }
  steer(dt){
    if(!this.freeLook)return this.poll(dt)
    const turn=this.keys.has('KeyE')-this.keys.has('KeyQ');this.yaw+=turn*dt*2.6
    // Thumbs are busy, so on phones the camera drifts to where the player walks.
    // Looking around by hand switches that off for a moment.
    this.looked=Math.max(0,(this.looked||0)-dt)
    if(this.touchMode&&!this.looked&&this.follows?.())this.yaw+=this.move.x*Math.abs(this.move.x)*dt*1.5
    this.poll(dt)
  }
  // Keep the source of a short tap until the input sample consumes it.
  // Otherwise a resting mouse can redirect a tap after a second poll.
  get padFire(){return this.pad.fire||this.padTapFire}
  get padDash(){return this.pad.dash||this.padTapDash}
  // A standard gamepad works without any setup: sticks, A jumps, X or RT fires, B or RB dashes.
  poll(dt){
    let g
    // A pad may already have connected in the main menu or another game.
    if(!this.padBlocked&&globalThis.navigator?.getGamepads)try{
      g=Array.from(navigator.getGamepads()).find(p=>p?.connected!==false&&p?.mapping==='standard')
    }catch{this.padBlocked=true}
    if(!g){
      if(this.pad!==IDLE)this.inputChanged=true
      this.pad=IDLE;return
    }
    const on=(...n)=>n.some(i=>g.buttons[i]?.pressed)
    const tool=this.state?.actId==='market'&&on(3)
    if(tool&&!this.pad.tool)this.useTool?.()
    const fire=on(2,7),dash=on(1,5),jump=on(0)
    if(fire&&!this.pad.fire){this.padTapFire=this.tapFire=true;this.onActionTap?.('j')}
    if(dash&&!this.pad.dash){this.padTapDash=this.tapDash=true;this.onActionTap?.('k')}
    if(jump&&!this.pad.jump)this.tapJump=true
    if(fire!==!!this.pad.fire||dash!==!!this.pad.dash||jump!==!!this.pad.jump)this.inputChanged=true
    this.pad={...stick(g.axes),fire,dash,jump,tool}
    const {x,y}=stick(g.axes,2)
    if(this.freeLook&&(x||y))this.look(x*dt*900,y*dt*700,.0034)
  }
  bind(){
    const enabled=()=>this.active&&!this.paused&&$('overlay').hidden
    const playing=()=>enabled()&&this.phase==='play'
    addEventListener('keydown',e=>{
      if(!enabled()||e.target.tagName==='INPUT')return
      if(openingDirection(this,e))return
      if(this.phase==='draft'&&/^Digit[1234]$/.test(e.code)&&!e.repeat)this.choose(+e.code[5]-1)
      if(!playing())return
      if(e.code==='KeyF'&&!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&this.useTool?.()){e.preventDefault();return}
      if(e.code==='Tab'){e.preventDefault();if(!e.repeat&&!this.scoresOpen)this.leaderboard(true);return}
      if(!/^(Key[WASDJKVQE]|Digit[1-6]|Arrow(Up|Right|Down|Left)|Space|ShiftLeft|ShiftRight)$/.test(e.code))return
      e.preventDefault();if(e.repeat)return
      this.keys.add(e.code);this.inputChanged=true
      if(e.code==='KeyJ'){this.tapFire=true;this.onActionTap?.('j')}
      if(e.code==='Space')this.tapJump=true
      if(e.code==='ShiftLeft'||e.code==='ShiftRight'||e.code==='KeyK'){this.tapDash=true;this.onActionTap?.('k')}
      if(e.code==='KeyV')this.toggleView?.()
      if(/^Digit/.test(e.code)){if(this.emote)this.emote(+e.code[5]-1);else if(+e.code[5]<3)this.deploy=+e.code[5]}
    })
    addEventListener('keyup',e=>{this.openingKeys?.delete(e.code);if(this.keys.delete(e.code))this.inputChanged=true;if(e.code==='Tab'&&this.active)this.leaderboard(false)})
    addEventListener('blur',()=>this.reset())
    addEventListener('gamepadconnected',()=>{this.padBlocked=false})
    this.glCanvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(this.active){this.active=false;cancelAnimationFrame(this.raf);this.onCrash?.('lost')}})
    const el=$('battle')
    const touchPad=target=>this.touchMode&&target?.closest?.('[data-pad]')
    const ignoreMouse=target=>!!target?.closest?.('[data-act],#pLens')||!!touchPad(target)
    this.mouseCtrl=createMouseControl({
      el,canvas:this.canvas,playing,wantsLock:()=>this.freeLook,ignore:ignoreMouse,
      onButton:(button,down)=>{
        if(button===0){
          this.mouseFire=down
          if(down){this.tapFire=true;this.onActionTap?.('j')}
        }else if(button===2){
          this.mouseDash=down
          if(down){this.tapDash=true;this.onActionTap?.('k')}
        }
        this.inputChanged=true
      },
      onMove:(e,locked)=>{
        if(!this.freeLook)return
        if(locked||(e.buttons&3))this.look(e.movementX,e.movementY,.0028)
      }
    })
    document.addEventListener('pointerlockchange',()=>{
      if(!this.active)return
      if(document.pointerLockElement===this.canvas){
        if(!playing()||!this.freeLook){releaseMouse(this.canvas);return}
        this.mouseCtrl.onPointerLockChange()
        return
      }
      this.mouseCtrl.onPointerLockChange()
      if(playing()&&this.freeLook&&!this.scoresOpen)this.onToast?.('点一下画面，继续用鼠标转视角',1500)
    })
    this.canvas.addEventListener('mousemove',e=>this.mouseCtrl.onLockedMouseMove(e))
    el.addEventListener('pointerdown',e=>{
      if(!playing()||e.target.closest('[data-act],#pLens'))return
      if(e.pointerType==='mouse'&&!touchPad(e.target)){
        // Drag suppression may cancel the compatibility mousedown. Latch a
        // middle click here too, using the same one-tick deploy input.
        if(e.button===1&&this.useTool?.()){e.preventDefault();return}
        this.mouseCtrl.onPointerDown(e);return
      }
      e.preventDefault()
      const pad=e.target.closest('[data-pad]'),kind=pad?.dataset.pad||(e.clientX<innerWidth*.45?'move':'look')
      if(kind==='tool'&&this.useTool?.())return
      const p={kind,x:e.clientX,y:e.clientY,ox:e.clientX,oy:e.clientY}
      if(!claimPad(this.holds,e.pointerId,p))return
      this.inputChanged=true
      try{el.setPointerCapture(e.pointerId)}catch{}
      if(kind==='move'){this.restStick();const base=$('joystick');if(base){const r=base.getBoundingClientRect();p.hx=r.left+r.width/2;p.hy=r.top+r.height/2;base.classList.add('held');this.tow(p,e)}}
      if(kind==='fire'){this.fire=this.tapFire=true;this.manual=false;this.onActionTap?.('j')}
      if(kind==='dash'){this.dash=this.tapDash=true;this.onActionTap?.('k')}
      if(kind==='jump')this.jump=this.tapJump=true
      if(kind.startsWith('deploy'))this.deploy=+kind.slice(6)
    })
    el.addEventListener('pointermove',e=>{
      if(!playing())return
      if(e.pointerType==='mouse'&&!this.holds.has(e.pointerId)){this.mouseCtrl.onPointerMove(e);return}
      const p=this.holds.get(e.pointerId);if(!p)return
      if(p.kind==='move'){
        this.tow(p,e)
      }else if((p.kind==='look'||p.kind==='fire')&&this.freeLook){
        if(p.kind==='fire'&&Math.hypot(e.clientX-p.ox,e.clientY-p.oy)>9)this.manual=true
        this.looked=1.6
        this.look(e.clientX-p.x,e.clientY-p.y,.0062);p.x=e.clientX;p.y=e.clientY
      }
    })
    const seen=new WeakSet()
    const release=e=>{
      if(seen.has(e))return
      seen.add(e)
      if(e.pointerType==='mouse'){
        if(e.type==='pointerup')this.mouseCtrl.onPointerUp(e)
        else if(e.type==='pointercancel')this.mouseCtrl.onPointerCancel(e)
        else if(e.type==='lostpointercapture')this.mouseCtrl.onLostPointerCapture(e)
      }
      const p=this.holds.get(e.pointerId);if(!p)return
      this.holds.delete(e.pointerId);this.inputChanged=true
      if(p.kind==='move'){this.move={x:0,y:0};this.restStick()}
      if(p.kind==='fire'){
        if(e.type==='pointerup'&&this.manual)this.onAimRelease?.()
        this.fire=false;this.manual=false
      }
      if(p.kind==='dash')this.dash=false
      if(p.kind==='jump')this.jump=false
    }
    const mouseUp=e=>{
      if(seen.has(e))return
      seen.add(e)
      this.mouseCtrl.onMouseUp(e)
    }
    for(const t of ['pointerup','pointercancel','lostpointercapture']){
      el.addEventListener(t,release)
      addEventListener(t,release)
    }
    el.addEventListener('mousedown',e=>{
      if(e.button===1&&playing()&&!ignoreMouse(e.target)&&this.useTool?.())return
      this.mouseCtrl.onMouseDown(e)
    })
    el.addEventListener('mouseup',mouseUp)
    addEventListener('mouseup',mouseUp)
    onSuppressedEvent(document,e=>{
      if(seen.has(e))return
      if(e.type==='mouseup'||(e.pointerType==='mouse'&&(e.type==='pointerup'||e.type==='pointermove'))){
        seen.add(e)
        this.mouseCtrl.onExternalRelease(e)
      }
    })
  }
  // The stick appears under the thumb and is towed along when the thumb slides too far.
  tow(p,e){
    let x=e.clientX-p.ox,y=e.clientY-p.oy;const d=Math.hypot(x,y)
    if(d>THROW*1.35){const k=(d-THROW*1.35)/d;p.ox+=x*k;p.oy+=y*k;x-=x*k;y-=y*k}
    const n=Math.max(THROW,Math.hypot(x,y)),live=Math.hypot(x,y)>5;this.move=live?{x:x/n,y:y/n}:{x:0,y:0}
    if($('joystick'))$('joystick').style.transform=`translate(${p.ox-p.hx}px,${p.oy-p.hy}px)`
    if($('stick'))$('stick').style.transform=`translate(${x/n*30}px,${y/n*30}px)`
  }
  look(dx,dy,gain){
    const k=gain*(this.prefs?.look||1),up=this.prefs?.invert?-1:1
    // A browser may coalesce many high-rate samples into a single event.
    if(Number.isFinite(dx))this.yaw+=dx*k
    if(Number.isFinite(dy))this.camPitch=clamp(this.camPitch+dy*k*.7*up,-.35,1.15)
  }
}
