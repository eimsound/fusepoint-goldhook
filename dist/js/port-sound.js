import {GUNS} from './fuse-arms.js'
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
export function shotFx(sound,e,p,yaw){
  const c=sound.ctx
  if(!sound.sfx||!c||c.state!=='running'||['arc','magic','fork','pellet'].includes(e.kind))return
  const local=e.pid===p.id,x=e.x-p.x,z=e.y-p.y,d=Math.hypot(x,z)
  const now=c.currentTime,key=local?'mineShot':'farShot'
  if(d>660||now-(sound.last[key]??-1)<(local?.043:.056))return
  sound.last[key]=now
  const src=c.createBufferSource(),gain=c.createGain()
  src.buffer=sound.bank.carbine??=shotBuffer(c)
  const w=GUNS[e.gun],tone={sniper:.63,shotgun:.69,heavy:.8,rifle:.95,pistol:1.27,smg:1.19,melee:2.6,gear:1.8}[w?.group]||1
  src.playbackRate.value=tone*(local?1.02:.88)*(1+Math.random()*.054-(w?.damage||0)*.001)
  src.connect(gain);gain.gain.value=(local?.58:.29/(1+d*d/40500))*(w?.quiet||e.kind==='blade'?.34:1)
  if(!local&&c.createStereoPanner){
    const pan=c.createStereoPanner()
    pan.pan.value=(-Math.sin(yaw)*x+Math.cos(yaw)*z)/Math.max(d,1)
    gain.connect(pan);pan.connect(sound.fx)
  }else gain.connect(sound.fx)
  src.start(now)
}
