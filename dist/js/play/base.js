// Shared input, touch controls and frame loop for the 3D party games. It has the
// same outer interface as Battle in duel.js, so launch.js can host either one.
const $=id=>document.getElementById(id)
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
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
    this.keys=new Set();this.holds=new Map();this.move={x:0,y:0}
    this.fire=this.dash=this.jump=false;this.tapFire=this.tapDash=this.tapJump=false
    this.deploy=0;this.choice=-1;this.manual=false
    if($('stick'))$('stick').style.transform=''
    if(document.pointerLockElement===this.canvas)document.exitPointerLock?.()
  }
  stop(){
    cancelAnimationFrame(this.raf);this.reset()
    this.game=this.state=null;this.active=this.paused=false;this.phase='';this.lastEvent=0;this.scoresOpen=false
    this.glCanvas.hidden=true;this.teardown?.()
    for(const id of ['phase','hud','mobile']){$(id).hidden=true;$(id).innerHTML=''}
  }
  pause(on){if(this.game){this.paused=on;this.sound.scene(on?'silent':this.phase==='play'?'play':'lobby')}this.reset()}
  online(me,settings){
    this.stop();this.me=me;this.settings=settings;this.touchMode=this.touch()||isTouch()
    this.active=true;this.elapsed=0;this.sinceSend=0;this.prev=performance.now()
    this.raf=requestAnimationFrame(t=>this.frame(t))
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
    const p=this.person;if(!p)return
    const key=s.phase+':'+s.round+':'+s.mode
    if(key!==this.key||s.phase!==this.phase){
      this.key=key;const before=this.phase;this.phase=s.phase
      if(before!=='play'||s.phase!=='play')this.reset()
      const playing=s.phase==='play'
      $('phase').className=s.phase;$('phase').hidden=playing;$('hud').hidden=!playing;$('mobile').hidden=!playing||!this.touchMode
      this.sound.scene(playing?'play':s.phase==='result'?'result':'lobby')
      this.onPhase(s)
      if(s.phase==='result'){this.results(s);return}
      this.glCanvas.hidden=false
      this.build(s,p)
      if(playing&&this.touchMode)this.pads()
    }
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
    const sx=clamp(this.move.x+k('KeyD','ArrowRight')-k('KeyA','ArrowLeft'),-1,1),sy=clamp(this.move.y+k('KeyS','ArrowDown')-k('KeyW','ArrowUp'),-1,1)
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw)
    const assisted=this.touchMode?!this.manual:!!k('KeyJ')
    return {x:-s*sx-c*sy,y:c*sx-s*sy,ax:assisted?0:c,ay:assisted?0:s,pitch:0,ads:false,
      fire:!!(this.fire||this.tapFire||k('KeyJ')),dash:!!(this.dash||this.tapDash||k('ShiftLeft','KeyK')),
      jump:!!(this.jump||this.tapJump||k('Space')),deploy:this.deploy,choice:this.choice,reroll:-1,deal:this.state.deal}
  }
  spent(){this.tapFire=this.tapDash=this.tapJump=false;this.deploy=0}
  frame(now){
    if(!this.active)return
    this.raf=requestAnimationFrame(t=>this.frame(t))
    const real=(now-this.prev)/1000,dt=clamp(real,.001,.18);this.prev=now
    if(!this.state||this.paused||this.phase==='result')return
    if(this.game){
      this.elapsed+=dt
      let moved=false
      while(this.elapsed>=1/30&&this.game.phase!=='result'){
        this.sim.step(this.game,{[this.me]:this.input()},1/30);this.spent();this.elapsed-=1/30;moved=true
      }
      if(moved)this.accept(structuredClone(this.sim.snapshot(this.game,this.me)))
    }else{
      this.sinceSend+=dt
      if(this.sinceSend>=.036||this.tapFire||this.tapDash||this.tapJump||this.deploy){this.send(this.input());this.spent();this.sinceSend=0}
    }
    if(this.active&&this.phase!=='result')this.draw(this.state,dt)
  }
  bind(){
    const enabled=()=>this.active&&!this.paused&&$('overlay').hidden
    const playing=()=>enabled()&&this.phase==='play'
    addEventListener('keydown',e=>{
      if(!enabled()||e.target.tagName==='INPUT')return
      if(this.phase==='draft'&&/^Digit[123]$/.test(e.code)&&!e.repeat)this.choose(+e.code[5]-1)
      if(!playing())return
      if(e.code==='Tab'){e.preventDefault();this.leaderboard(true);return}
      if(!/^(Key[WASDJKV]|Digit[123]|Arrow(Up|Right|Down|Left)|Space|ShiftLeft)$/.test(e.code))return
      e.preventDefault();if(e.repeat)return
      this.keys.add(e.code)
      if(e.code==='KeyJ')this.tapFire=true
      if(e.code==='Space')this.tapJump=true
      if(e.code==='ShiftLeft'||e.code==='KeyK')this.tapDash=true
      if(e.code==='KeyV')this.toggleView?.()
      if(/^Digit[12]$/.test(e.code))this.deploy=+e.code[5]
    })
    addEventListener('keyup',e=>{this.keys.delete(e.code);if(e.code==='Tab'&&this.active)this.leaderboard(false)})
    addEventListener('blur',()=>this.reset())
    const el=$('battle')
    el.addEventListener('contextmenu',e=>e.preventDefault())
    el.addEventListener('pointerdown',e=>{
      if(!playing()||e.target.closest('[data-act]'))return
      if(e.pointerType==='mouse'){
        if(this.freeLook&&!document.pointerLockElement)try{this.canvas.requestPointerLock()?.catch?.(()=>{})}catch{}
        return
      }
      e.preventDefault()
      const pad=e.target.closest('[data-pad]'),kind=pad?.dataset.pad||(e.clientX<innerWidth*.45?'move':'look')
      const p={kind,x:e.clientX,y:e.clientY,ox:e.clientX,oy:e.clientY};this.holds.set(e.pointerId,p)
      try{el.setPointerCapture(e.pointerId)}catch{}
      if(kind==='move'&&pad){const r=$('joystick').getBoundingClientRect();p.ox=r.left+r.width/2;p.oy=r.top+r.height/2}
      if(kind==='fire'){this.fire=this.tapFire=true;this.manual=false}
      if(kind==='dash')this.dash=this.tapDash=true
      if(kind==='jump')this.jump=this.tapJump=true
      if(kind.startsWith('deploy'))this.deploy=+kind.slice(6)
    })
    el.addEventListener('pointermove',e=>{
      if(!playing())return
      if(e.pointerType==='mouse'){
        if(this.freeLook&&(document.pointerLockElement||e.buttons))this.look(e.movementX||0,e.movementY||0,.0028)
        return
      }
      const p=this.holds.get(e.pointerId);if(!p)return
      if(p.kind==='move'){
        const x=e.clientX-p.ox,y=e.clientY-p.oy,n=Math.max(38,Math.hypot(x,y));this.move={x:x/n,y:y/n}
        if($('stick'))$('stick').style.transform=`translate(${x/n*27}px,${y/n*27}px)`
      }else if((p.kind==='look'||p.kind==='fire')&&this.freeLook){
        if(p.kind==='fire'&&Math.hypot(e.clientX-p.ox,e.clientY-p.oy)>9)this.manual=true
        this.look(e.clientX-p.x,e.clientY-p.y,.0062);p.x=e.clientX;p.y=e.clientY
      }
    })
    const release=e=>{
      const p=this.holds.get(e.pointerId);if(!p)return
      this.holds.delete(e.pointerId)
      if(p.kind==='move'){this.move={x:0,y:0};if($('stick'))$('stick').style.transform=''}
      if(p.kind==='fire'){this.fire=false;this.manual=false}
      if(p.kind==='dash')this.dash=false
      if(p.kind==='jump')this.jump=false
    }
    for(const t of ['pointerup','pointercancel','lostpointercapture'])addEventListener(t,release)
    el.addEventListener('mousedown',e=>{
      if(!playing()||e.target.closest('[data-act]'))return
      if(e.button===0)this.fire=this.tapFire=true
      if(e.button===2)this.dash=this.tapDash=true
    })
    addEventListener('mouseup',e=>{if(e.button===0)this.fire=false;if(e.button===2)this.dash=false})
  }
  look(dx,dy,gain){this.yaw+=clamp(dx,-140,140)*gain;this.camPitch=clamp(this.camPitch+clamp(dy,-100,100)*gain*.7,-.35,1.15)}
}
