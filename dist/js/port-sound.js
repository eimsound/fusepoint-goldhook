import {GUNS} from './fuse-arms.js'
import {clear,mapFor} from './fuse-map.js'
import {LOUD} from './fuse-round.js'
// Short procedural transients. Stereo placement follows the listener.
function shotBuffer(ctx){
  const b=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.38),ctx.sampleRate)
  const data=b.getChannelData(0)
  let x=0,sub=0,z=0
  for(let i=0;i<data.length;i++){
    const t=i/ctx.sampleRate,r=Math.random()*2-1
    x+=(r-x)*.41;sub+=(x-sub)*.045
    const snap=(r-x)*Math.exp(-t*94)
    const body=Math.sin(t*530+17*(1-Math.exp(-90*t)))*Math.exp(-t*23)
    const casing=Math.sin(17260*t)*Math.sin(2970*t)*Math.exp(-Math.abs(t-.065)*98)
    z+=(r-z)*.12
    data[i]=Math.tanh(snap*1.9+body*.85+sub*2.4*Math.exp(-t*9)+x*.86*Math.exp(-t*32)+casing*.127+z*.55*Math.exp(-Math.abs(.112-t)*23))*Math.min(i/18,1,(data.length-i)/300)
  }
  return b
}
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
const ready=(sound,key,gap)=>{
  const c=sound.ctx
  if(!sound.sfx||!c||c.state!=='running'||c.currentTime-(sound.last[key]??-1)<gap)return false
  sound.last[key]=c.currentTime;return true
}
// Direction for the ears, plus the air and the walls in between.
function route(sound,node,x,z,yaw,d,cut){
  const c=sound.ctx
  if(cut<12000&&c.createBiquadFilter){const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=cut;node.connect(f);node=f}
  if(d>1&&c.createStereoPanner){
    const pan=c.createStereoPanner();pan.pan.value=(-Math.sin(yaw)*x+Math.cos(yaw)*z)/d*.85
    node.connect(pan);node=pan
  }
  node.connect(sound.fx)
}
export function markFx(sound,name){
  if(!ready(sound,name==='down'?'down':'mark',.045))return
  const c=sound.ctx,src=c.createBufferSource(),gain=c.createGain()
  src.buffer=sound.bank['mark-'+name]??=markBuffer(c,name)
  gain.gain.value={tick:.3,dink:.34,down:.46}[name]
  src.connect(gain);gain.connect(sound.fx);src.start(c.currentTime)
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
  if(!ready(sound,'noise-'+name,.05))return
  const c=sound.ctx,[length,wave,level]=NOISES[name],x=q.x-ear.x,z=q.y-ear.y,d=own?0:Math.hypot(x,z,(q.elev||0)-(ear.elev||0))
  if(d>700)return
  let b=sound.bank['noise-'+name]
  if(!b){
    const rate=c.sampleRate,n=Math.floor(rate*length);b=sound.bank['noise-'+name]=c.createBuffer(1,n,rate);const data=b.getChannelData(0)
    for(let i=0;i<n;i++)data[i]=Math.tanh(wave(i/rate,Math.random()*2-1))*Math.min(1,i/20,(n-i)/300)
  }
  const src=c.createBufferSource(),gain=c.createGain(),open=own||!walls||clear(ear,{x:q.x,y:q.y,elev:q.elev},0,walls)
  src.buffer=b;src.playbackRate.value=.97+Math.random()*.06;gain.gain.value=level*(1-(d/700)**2)*(open?1:.6)
  src.connect(gain);route(sound,gain,x,z,yaw,d,open?15000:1600);src.start(c.currentTime)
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
      k.n-=STRIDE;this.play(sound,s,q,ear,yaw)
    }
  }
  play(sound,s,q,ear,yaw){
    const own=q.id===ear.id,x=q.x-ear.x,z=q.y-ear.y,rise=(q.elev||0)-(ear.elev||0),d=Math.hypot(x,z,rise)
    if(d>HEARD||!ready(sound,own?'step':'step-'+q.id,.16))return
    const c=sound.ctx,src=c.createBufferSource(),gain=c.createGain(),open=own||clear(ear,q,0,mapFor(s.map).walls)
    src.buffer=sound.bank.step??=stepBuffer(c)
    src.playbackRate.value=(own?1:.9)*(.93+Math.random()*.14)/Math.sqrt(q.giant||1)
    // Rivals carry further than friends, because they are the ones worth hearing.
    gain.gain.value=own?.1:(q.team===ear.team?.17:.48)*(1-(d/HEARD)**2)*(open?1:.8)
    src.connect(gain);route(sound,gain,x,z,yaw,own?0:d,open?5200:1150);src.start(c.currentTime)
  }
}
const CARRY=2600
export function shotFx(sound,e,p,yaw,walls){
  const c=sound.ctx
  if(!sound.sfx||!c||c.state!=='running'||['arc','magic','fork','pellet'].includes(e.kind))return
  const local=e.pid===p.id,x=e.x-p.x,z=e.y-p.y,d=Math.hypot(x,z)
  const now=c.currentTime,key=local?'mineShot':'farShot'
  if(d>CARRY||e.kind==='blade'&&d>300||now-(sound.last[key]??-1)<(local?.043:.056))return
  sound.last[key]=now
  const src=c.createBufferSource(),gain=c.createGain()
  src.buffer=sound.bank.carbine??=shotBuffer(c)
  const w=GUNS[e.gun],tone={sniper:.63,shotgun:.69,heavy:.8,rifle:.95,pistol:1.27,smg:1.19,melee:2.6,gear:1.8}[w?.group]||1
  src.playbackRate.value=tone*(local?1.02:.88)*(1+Math.random()*.054-(w?.damage||0)*.001)
  gain.gain.value=(local?.58:(.3/(1+d*d/60000)+.035)*(1-d/CARRY))*(w?.quiet||e.kind==='blade'?.34:1)
  // A far shot loses its crack first. A wall takes most of what is left.
  const open=local||!walls||clear(p,{x:e.x,y:e.y,elev:e.elev},0,walls)
  src.connect(gain);route(sound,gain,x,z,yaw,local?0:d,local?20000:(open?14000:4200)/(1+d/520))
  src.start(now)
}
