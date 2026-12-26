import {GUNS} from './fuse-arms.js'
import {clear,mapFor} from './fuse-map.js'
import {LOUD,eyes,ACTION_RANGE} from './fuse-round.js'
import {EYES} from './fuse-terrain.js'
import {report,timbre,pitchOf,gesture,blast} from './port-foley.js'

// Rubber on concrete: a heel, then the sole rolling off.
function stepBuffer(ctx){
  const rate=ctx.sampleRate,b=ctx.createBuffer(1,Math.floor(rate*.13),rate),data=b.getChannelData(0)
  let low=0,mid=0
  for(let i=0;i<data.length;i++){
    const t=i/rate,r=Math.random()*2-1
    mid+=(r-mid)*.3;low+=(mid-low)*.09
    const heel=Math.sin(620*t+9*(1-Math.exp(-70*t)))*Math.exp(-t*62)
    const sole=(mid-low)*Math.exp(-Math.abs(t-.042)*85)
    data[i]=Math.tanh(heel*.8+low*3.4*Math.exp(-t*48)+sole*1.5)*Math.min(i/24,1,(data.length-i)/200)
  }
  return b
}
// What the shooter hears when a round lands: a dry tick, a bright ping for a
// head, and a falling thump under two rising notes for a takedown.
const MARKS={tick:[.06,[[1900,.5,70]],.55],dink:[.42,[[2637,.42,13],[3951,.3,17],[5274,.16,24]],.4],down:[.6,[[1175,.34,11],[1760,.4,8,.075]],.7]}
function markBuffer(ctx,name){
  const [len,notes,snap]=MARKS[name],rate=ctx.sampleRate,b=ctx.createBuffer(1,Math.floor(rate*len),rate),data=b.getChannelData(0)
  for(let i=0;i<data.length;i++){
    const t=i/rate;let v=(Math.random()*2-1)*Math.exp(-t*420)*snap
    for(const [hz,level,fade,at=0] of notes)if(t>at)v+=Math.sin(Math.PI*2*hz*(t-at))*level*Math.exp(-(t-at)*fade)*Math.min(1,(t-at)*900)
    if(name==='down')v+=Math.sin(Math.PI*2*(62*t+5*(1-Math.exp(-28*t))))*.75*Math.exp(-t*15)
    data[i]=Math.tanh(v)*Math.min(1,(data.length-i)/200)
  }
  return b
}
// Reserve room in the same effects bus for the player's trigger and
// hit feedback even when an entire squad is firing. Audio that arrives
// while muted is consumed and never queued for later playback.
function ready(sound,key,gap,limit=13){
  const c=sound?.ctx
  if(!sound?.sfx||!sound.fx||!sound.bank||sound.mode==='silent'||c?.state!=='running'||sound.voices?.size>=limit)return false
  const since=c.currentTime-(sound.last[key]??-Infinity)
  if(since>=0&&since<gap)return false
  sound.last[key]=c.currentTime
  return true
}
function play(sound,buffer,level,speed=1,x=0,z=0,yaw=0,d=0,cut=Infinity){
  const c=sound.ctx,src=c.createBufferSource(),gain=c.createGain()
  src.buffer=buffer.reel||buffer;src.playbackRate.value=speed;gain.gain.value=level
  src.connect(gain)
  let node=gain,filter,pan
  if(cut<12000&&c.createBiquadFilter){
    filter=c.createBiquadFilter();filter.type='lowpass'
    filter.frequency.value=Math.min(cut,c.sampleRate*.45)
    node.connect(filter);node=filter
  }
  if(d>1&&c.createStereoPanner){
    pan=c.createStereoPanner();pan.pan.value=(-Math.sin(yaw)*x+Math.cos(yaw)*z)/d*.85
    node.connect(pan);node=pan
  }
  node.connect(sound.fx)
  sound.voices?.add(src)
  src.onended=()=>{
    sound.voices?.delete(src)
    src.disconnect?.();gain.disconnect?.();filter?.disconnect?.();pan?.disconnect?.()
  }
  if(buffer.reel)src.start(c.currentTime,buffer.offset,buffer.length)
  else src.start(c.currentTime)
}
export function markFx(sound,name){
  if(!ready(sound,name==='down'?'down':'mark',.045,16))return
  const buffer=sound.bank['mark-'+name]??=markBuffer(sound.ctx,name)
  play(sound,buffer,{tick:.3,dink:.34,down:.46}[name])
}
// Once the core is armed, the round clock can mirror the fuse. Use just
// one clock so the last three seconds never stack two different warnings.
export function roundClock(sound,s,previous){
  const raid=s.phase==='play'&&s.mode==='fuse'?s.raid:null
  if(raid?.winner>=0)return null
  const armed=raid?.planted>=0,sec=Math.ceil(armed?raid.fuse:s.left)
  const key=armed?'core-'+sec:sec
  if(sec<=0||key===previous||sound.mode==='silent'||sound.sfx===false)return key
  if(armed){
    const urgent=sec<=3
    if(!sound.recordings?.cue(urgent?'coreAlert':'coreTick'))sound.play(urgent?'alert':'count')
  }else if(sec<=3)sound.play('count')
  return key
}
// Things people do with their hands: keys on the core, wire cutters, a door, glass.
const NOISES={
  key:[.09,(t,r)=>Math.sin(2*Math.PI*2310*t)*Math.exp(-t*46)*.62+r*Math.exp(-t*520)*.5,.3],
  armed:[.5,(t,r)=>[0,.13,.26].reduce((v,at,i)=>t<at?v:v+Math.sin(2*Math.PI*(1760+i*440)*(t-at))*Math.exp(-(t-at)*20)*.5,0),.4],
  snip:[.11,(t,r)=>r*Math.exp(-t*170)*.8+Math.sin(2*Math.PI*3400*t)*Math.exp(-t*90)*.35+r*Math.exp(-Math.abs(t-.055)*300)*.5,.34],
  door:[.62,(t,r)=>(Math.sin(2*Math.PI*(96*t+7*Math.sin(t*19)))*.4+r*.16)*Math.exp(-t*3.4)*Math.min(1,t*30)+r*Math.exp(-Math.abs(t-.5)*70)*.55,.55],
  glass:[.8,(t,r)=>r*Math.exp(-t*26)*.8+[2900,3770,4610,5480,6350].reduce((v,f,i)=>v+Math.sin(2*Math.PI*f*t)*Math.exp(-Math.max(0,t-i*.045)*17)*(t>i*.045?.17:0),0),.6],
  panel:[.45,(t,r)=>r*Math.exp(-t*30)*.6+[173,311,467].reduce((v,f)=>v+Math.sin(2*Math.PI*f*t)*Math.exp(-t*9)*.3,0),.6]
}
export function noise(sound,name,q,ear,yaw,walls,own=false){
  const x=q.x-ear.x,z=q.y-ear.y,d=own?0:Math.hypot(x,z,(q.elev||0)-(ear.elev||0))
  if(d>ACTION_RANGE||!ready(sound,'noise-'+name,.05))return
  const c=sound.ctx,[length,wave,level]=NOISES[name]
  let b=(name==='glass'&&sound.recordings?.segment('pane'))||sound.bank['noise-'+name]
  if(!b){
    const rate=c.sampleRate,n=Math.floor(rate*length);b=sound.bank['noise-'+name]=c.createBuffer(1,n,rate);const data=b.getChannelData(0)
    for(let i=0;i<n;i++)data[i]=Math.tanh(wave(i/rate,Math.random()*2-1))*Math.min(1,i/20,(n-i)/300)
  }
  const open=own||!walls||clear(ear,{x:q.x,y:q.y,elev:q.elev},0,walls)
  play(sound,b,level*(1-(d/ACTION_RANGE)**2)*(open?1:.6),.97+Math.random()*.06,x,z,yaw,d,open?15000:1600)
}
// Whoever runs can be heard. Walking, crouching and jumping make no footfall,
// by the same rule the computer players listen with.
const HEARD=400,STRIDE=46
export class Footsteps{
  constructor(){this.at=new Map()}
  clear(){this.at.clear()}
  update(sound,s,ear,yaw){
    for(const q of s.players){
      const k=this.at.get(q.id)
      if(!Number.isFinite(q.x)||q.dead){this.at.delete(q.id);continue}
      if(!k){this.at.set(q.id,{x:q.x,y:q.y,n:0,t:s.t});continue}
      if(s.t===k.t)continue
      const moved=Math.hypot(q.x-k.x,q.y-k.y);k.x=q.x;k.y=q.y;k.t=s.t
      if(moved>90||q.walk||q.crouch>.5||q.air||q.dashing>0||Math.hypot(q.vx,q.vy)<LOUD){k.n=Math.min(k.n,STRIDE*.6);continue}
      if((k.n+=moved)<STRIDE)continue
      k.n-=STRIDE;k.left=!k.left;this.play(sound,s,q,ear,yaw,k.left)
    }
  }
  play(sound,s,q,ear,yaw,left){
    const own=q.id===ear.id,x=q.x-ear.x,z=q.y-ear.y,rise=(q.elev||0)-(ear.elev||0),d=Math.hypot(x,z,rise)
    if(d>HEARD||!ready(sound,own?'step':'step-'+q.id,.16))return
    const open=own||clear(ear,q,0,mapFor(s.map).walls)
    const b=sound.recordings?.segment(left?'leftSole':'rightSole')||(sound.bank.step??=stepBuffer(sound.ctx))
    const speed=(own?1:.9)*(.93+Math.random()*.14)/Math.sqrt(q.giant||1)
    const gain=own?.1:(q.team===ear.team?.17:.48)*(1-(d/HEARD)**2)*(open?1:.8)
    play(sound,b,gain,speed,x,z,yaw,own?0:d,open?5200:1150)
  }
}

// A decoy stays at its world position, including for the owner. Ignore
// secondary pellets and skill traces so one trigger yields one report.
const CARRY=2600
const reports={pistol:'nine',large:'bigShot',smg:'shortAuto',rifle:'rifleShot',
  stamped:'woodShot',sniper:'scopeShot',shotgun:'buckshot',heavy:'heavyShot'}
export function shotFx(sound,e,p,yaw,walls){
  if(['arc','magic','fork','pellet'].includes(e.kind))return
  const decoy=e.kind==='decoy',local=!decoy&&e.pid===p.id
  const blade=e.kind==='blade'||e.gun==='knife'
  const w=Object.hasOwn(GUNS,e.gun)?GUNS[e.gun]:null
  const x=e.x-p.x,z=e.y-p.y,source=decoy&&Number.isFinite(e.tz)?e.tz:(e.fromZ??e.elev??eyes(p))+EYES
  const d=local?0:Math.hypot(x,z,source-eyes(p)-EYES)
  const range=blade?300:w?.quiet?930:w?.group==='gear'?390:CARRY
  if(!Number.isFinite(d)||d>=range)return
  // A global throttle would silence a second opponent on the other side.
  const key=local?'mineShot':(decoy?'decoy:':'shot:')+e.pid
  if(!ready(sound,key,local?.026:.05,local?15:d>500?7:10))return
  const kind=timbre(w,e,local)
  const buffer=sound.recordings?.segment(reports[kind])||(sound.bank['report-'+kind]??=report(sound.ctx,kind))
  const open=local||!walls||clear(p,{x:e.x,y:e.y,z:source},0,walls)
  const volume=blade?.56:w?.quiet?.48:1
  const level=local?.58:(.31/(1+d*d/68000)+.039)*(1-d/range)*(open?1:.38)
  const air=1+d/445
  const cut=local?Infinity:Math.max(420,(open?(w?.quiet?7900:14800):2010)/air)
  const speed=pitchOf(w)*(.987+Math.random()*.026)*(local?1:1-.068*d/range)
  play(sound,buffer,level*volume,speed,x,z,yaw,d,cut)
}

export function blastFx(sound,e,p,yaw,walls){
  if(e.kind!=='he'&&e.kind!=='flash')return
  const flash=e.kind==='flash',x=e.x-p.x,z=e.y-p.y,ear=eyes(p)+EYES
  const d=Math.hypot(x,z,(e.elev??ear)-ear),range=flash?1140:2300
  if(!Number.isFinite(d)||d>=range||!ready(sound,'blast:'+e.kind,.087,12))return
  const open=!walls||clear(p,{x:e.x,y:e.y,z:e.elev},0,walls)
  const b=(!flash&&sound.recordings?.segment('burstFar'))||(sound.bank['blast-'+e.kind]??=blast(sound.ctx,e.kind))
  const level=(flash?.39:.57)*(1-d/range)/(1+d/375)*(open?1:.42)
  play(sound,b,level,.979+.042*Math.random(),x,z,yaw,d,Math.max(455,(open?12900:2070)/(1+d/480)))
}

const hardware={pin:'ring',release:'magOut',seat:'magIn',shell:'casing',ready:'cloth',switch:'latch',
  rack:'bolt',dry:'hammer',land:'landing'}
function action(sound,name,gain,speed=1){
  if(!ready(sound,'hands:'+name,.067,12))return
  const b=sound.recordings?.segment(hardware[name])||(sound.bank['hands-'+name]??=gesture(sound.ctx,name))
  play(sound,b,gain,speed*(.978+Math.random()*.044))
}

// Private actions use the actual local player, never the current spectator
// camera or a list of enemies. Store numbers, not mutable player references:
// local practice updates the same player object in place every tick.
export class WeaponActions{
  constructor(){this.clear()}
  clear(){this.previous=null;this.held=false;this.cycle=0;this.height=0}
  trigger(sound,p,fire){
    const pressed=!!fire&&!this.held
    this.held=!!fire
    if(!pressed||!p||!this.previous||this.previous.id!==p.id||p.dead||p.work||p.draw>0||p.reload>0||p.ammo!==0)return
    if(p.slot===1||p.slot===2)action(sound,'dry',.24,p.slot===2?1.13:.92)
  }
  update(sound,s,p){
    if(!p||p.dead||s.phase!=='play'||s.raid?.winner>=0){this.clear();return}
    const prev=this.previous,air=p.air||0,feet=(p.elev||0)+air
    if(prev&&prev.t===s.t&&prev.id===p.id&&prev.stage===s.stage)return
    const load=p.reload>0&&p.reloadMax>0?1-p.reload/p.reloadMax:0
    this.previous={id:p.id,stage:s.stage,t:s.t,home:s.range?.home,gun:p.gun,air,feet,load,reload:p.reload,
      ammo:p.ammo,pin:p.pin,throwing:p.throwing,ads:p.ads,burst:p.burst}
    if(!prev||p.id!==prev.id||prev.stage!==s.stage||prev.home!==s.range?.home||s.t<prev.t||s.t-prev.t>.38){
      this.cycle=this.height=0
      return
    }
    if(air>.01){
      if(!prev.air&&feet>prev.feet+.5)action(sound,'up',.16)
      this.height=Math.max(this.height,air)
    }else if(prev.air){
      if(this.height>3)action(sound,'land',((p.crouch||p.walk)?.13:.21)*Math.min(1.45,.54+this.height/29))
      this.height=0
    }
    if(p.work){this.cycle=0;return}
    const w=GUNS[p.gun],small=w?.slot===2
    if(prev.gun!==p.gun){
      this.cycle=0
      if(!prev.throwing)action(sound,'ready',.18,small?1.23:w?.group==='heavy'?.8:1)
      return
    }
    if(p.slot===4){
      if(p.throwing>0&&!prev.throwing)action(sound,'throw',.23,p.throwPower==='short'?1.14:.95)
      else if(p.pin>0&&!prev.pin)action(sound,'pin',.22)
      return
    }
    if(p.ads&&!prev.ads&&w?.zoom)action(sound,'switch',.095,.82)
    if(!!p.burst!==!!prev.burst&&w?.burst)action(sound,'switch',.165)
    // When a slow snapshot jumps over the insertion and into the next
    // shell, the ammunition increase still proves that contact happened.
    if(w?.tube&&prev.reload>0&&prev.load<.7&&p.ammo>prev.ammo)action(sound,'shell',.235)
    if(!p.reload){
      if(prev.ammo>p.ammo&&(w?.mode==='pump'||w?.mode==='bolt'))
        this.cycle=s.t+(w.mode==='pump'?.168:.227)
      if(this.cycle&&s.t>=this.cycle){
        action(sound,'rack',.17,w.mode==='pump'?.76:.91)
        this.cycle=0
      }
      return
    }
    this.cycle=0
    const last=prev.reload>0&&p.reload<=prev.reload?prev.load:0
    const crossed=t=>last<t&&load>=t
    const pitch=small?1.16:w?.group==='heavy'?.78:1
    // Match the contact points in first-actions.js. Single-shell reloads
    // restart the same timer; a cancel does not imply a new magazine.
    if(w?.tube){
      if(crossed(.7))action(sound,'shell',.235)
    }else if(p.gun==='r8'){
      if(crossed(.16))action(sound,'release',.215)
      else if(crossed(.38))action(sound,'drum',.205)
      else if(crossed(.859))action(sound,'seat',.24)
    }else if(p.gun==='dual'){
      if(crossed(.143)||crossed(.333))action(sound,'release',.168,1.16)
      else if(crossed(.487)||crossed(.679))action(sound,'seat',.19,1.14)
    }else{
      if(crossed(.16))action(sound,'release',.205,pitch)
      else if(crossed(.607))action(sound,'seat',.25,pitch)
      else if(!p.ammo&&crossed(.81))action(sound,'rack',.215,pitch)
    }
  }
}
