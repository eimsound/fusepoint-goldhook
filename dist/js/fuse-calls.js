// One personal citation at a time. The match records the facts on the server.
// Captions, chimes and callouts use the same record even after a dropped frame.
const TITLES=['拔得头筹','干净利落','正中靶心','双响炮','三连响','四喜临门','一桌全包','隔墙点名',
  '特快专递','贴脸拜年','独挑大梁','百步穿杨','电光一闪','压秒拆除','拆除成功','稳稳装好']
export function citation(s,id){
  const a=s.raid
  if(!s.hex||!a)return null
  const e=a.feed?.find(x=>x.k===id&&x.k!==x.v)
  const z=a.service?.by===id?a.service:null
  if(z&&(!e||z.at>e.at)){
    const slot=z.plant?15:z.close?13:14
    return {slot,title:TITLES[slot],stamp:s.stage+'-site-'+slot,at:z.at,extra:s.raid.sites[a.planted]?.name+' 区　+$300',level:1}
  }
  if(!e)return null
  const n=e.chain||1
  const slot=e.ace?6:n>=4?5:n===3?4:n===2?3:e.clutch?10:e.wall?7:e.gun==='knife'?9:e.gun==='he'||e.gun==='fire'?8:
    e.gun==='zeus'?12:e.head?2:e.far?11:e.first?0:1
  const tags=[e.head?'爆头':'',e.wall?'穿透':'',e.first?'首杀':''].filter(Boolean)
  const name=s.players.find(q=>q.id===e.v)?.name||''
  return {slot,at:e.at,title:TITLES[slot],level:e.ace?5:Math.min(n,4),head:e.head,
    stamp:s.stage+'-'+e.v+(s.range?'-'+e.serial:''),extra:(tags.length?tags.join(' · ')+'　':'')+name}
}
const banks=new WeakMap()
async function load(c){
  if(typeof PORT_CALLS==='string'){
    const bytes=Uint8Array.from(atob(PORT_CALLS),s=>s.charCodeAt(0))
    return c.decodeAudioData(bytes.buffer)
  }
  const file=await fetch(new URL('../audio/port-calls.mp3',import.meta.url))
  if(!file.ok)throw Error('播报暂不可用')
  return c.decodeAudioData(await file.arrayBuffer())
}
// Decode before the first duel. Never delay a live call for network I/O.
export function warmCalls(sound){
  const c=sound?.ctx
  if(!c?.decodeAudioData||banks.has(c))return
  const state={}
  banks.set(c,state)
  load(c).then(audio=>{state.audio=audio}).catch(()=>{state.failed=true})
}
export function silenceCalls(sound){
  const b=banks.get(sound?.ctx)
  if(!b?.playing)return
  const {src,gain}=b.playing,t=sound.ctx.currentTime
  b.playing=null;gain.gain.setTargetAtTime(0,t,.008);src.stop(t+.04)
}
export function announce(b,s,me){
  const sound=b.sound,c=sound?.ctx
  if(!c||!sound.fx)return
  const cue=citation(s,me.id)
  if(!sound.sfx||b.prefs?.announcer===false){silenceCalls(sound);b.spoken=cue?.stamp;return}
  if(!banks.has(c))warmCalls(sound)
  if(!cue||cue.stamp===b.spoken)return
  if(s.t-cue.at>.55||typeof document!=='undefined'&&document.hidden){b.spoken=cue.stamp;return}
  const bank=banks.get(c)
  if(!bank?.audio||c.state!=='running')return
  b.spoken=cue.stamp
  silenceCalls(sound)
  const src=c.createBufferSource(),gain=c.createGain(),at=c.currentTime+.012
  src.buffer=bank.audio
  gain.gain.value=0
  gain.gain.linearRampToValueAtTime(.53,at+.012)
  src.connect(gain);gain.connect(sound.fx)
  bank.playing={src,gain}
  src.onended=()=>{if(bank.playing?.src===src)bank.playing=null;src.disconnect();gain.disconnect()}
  src.start(at,cue.slot*1.4,1.38)
}
const clamp=n=>Math.max(0,Math.min(1,n))
function polygon(c,fill,stroke,width,...xy){
  c.beginPath()
  for(let j=0;j<xy.length;j+=2)c.lineTo(xy[j],xy[j+1])
  c.closePath()
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
function hex(c,r,fill,stroke,line=1){
  const x=r*.866,y=r*.5
  polygon(c,fill,stroke,line,0,-r,x,-y,x,y,0,r,-x,y,-x,-y)
}
// A folded firework seal. Nested fins grow with successive eliminations.
// Keep the reticle and the horizon clear for the next engagement.
export function badge(c,s,id,w,h,steady){
  const cue=citation(s,id)
  if(!cue)return
  const age=s.t-cue.at
  if(age<-.05||age>1.64)return
  const port=w<h,mini=h<500,end=s.raid.winner>=0
  const k=Math.min(mini?.73:port?.82:1.1,Math.max(.64,h/720),w/390)
  const finish=clamp((1.64-age)/.36),inset=clamp(age/.18)
  const power=cue.level,rare=power>=3,hot=power>1||cue.head||cue.slot===0
  const ink='#0c1622',edge=rare?'#ffe096':hot?'#ff9973':'#8be6ee',white='#fff9e6'
  const x=w/2,y=end?Math.min(h-77*k,h*.5+112*k):h*(port?.62:.685)
  const spread=steady?1:1-(1-inset)**3
  c.save();c.translate(x,y);c.scale(k,k)
  c.globalAlpha=finish*(.36+.64*clamp(age/.065))
  c.lineJoin='round'
  const bloom=c.createRadialGradient(0,0,3,0,0,83)
  bloom.addColorStop(0,edge+'75');bloom.addColorStop(1,edge+'00')
  c.fillStyle=bloom;c.fillRect(-86,-86,172,172)
  if(!steady&&age<.54)for(let j=0;j<16;j++){
    const angle=j*Math.PI/8+age*.27,d=34+clamp(age/.54)*(19+j%4*11)
    c.save();c.rotate(angle);c.globalAlpha*=clamp(1-age/.54)
    polygon(c,j%2?edge:white,null,0,-1,-d,0,-d-10,1,-d,0,-d+3);c.restore()
  }
  c.save();c.scale(1+.12*Math.sin(inset*Math.PI)*(steady?0:1),1+.12*Math.sin(inset*Math.PI)*(steady?0:1))
  for(const f of [-1,1]){
    c.save();c.scale(f,1)
    for(let i=0;i<Math.min(4,power+1);i++){
      const d=(72-10*i)*spread,s=-17+i*9
      polygon(c,ink,edge,1.1,12,s+4,23,s,d,s-8,d-12,s+3,19,s+12)
      polygon(c,i===0?white:edge,null,0,22,s+3,d-5,s-6,d-14,s,19,s+8)
    }
    c.restore()
  }
  hex(c,32,ink,ink,4);hex(c,31,edge,white,1)
  hex(c,27,ink,edge);hex(c,23,'#182a39',edge,.8)
  if(power>1){
    c.fillStyle=white;c.textAlign='center';c.textBaseline='middle';c.font='italic 900 31px system-ui'
    c.fillText(power===5?'A':String(power),-1,1)
  }else{
    for(let j=0;j<4;j++){
      polygon(c,j%2?edge:white,null,0,-4,-5,0,-20,4,-5,0,-8)
      c.rotate(Math.PI/2)
    }
    if(cue.head){c.beginPath();c.arc(0,0,12,0,Math.PI*2);c.strokeStyle=edge;c.lineWidth=1.7;c.stroke()}
    polygon(c,edge,null,0,0,-5,5,0,0,5,-5,0)
  }
  c.restore()
  polygon(c,'#0c1622ed',edge,1,-80,27,80,27,69,51,-69,51)
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=white;c.font='900 17px system-ui'
  c.fillText(cue.title,0,39)
  c.font='650 12px system-ui';c.lineWidth=3;c.strokeStyle=ink;c.fillStyle='#fff4da'
  c.strokeText(cue.extra,0,64,190);c.fillText(cue.extra,0,64,190)
  c.restore()
}
