// Recorded percussion uses the shared effects mix. Keep the short local
// fallbacks for the first interaction and for game-specific effects.
const TAU=Math.PI*2
const gap={fire:.07,bonk:.07,don:.12,tok:.09,ding:.05,dong:.2,whoosh:.12,boom:.2,cheer:.6,roar:.8,kick:.06}
const level={fire:.2,bonk:.5,don:.8,tok:.34,ding:.22,dong:.5,whoosh:.26,boom:.6,cheer:.34,roar:.55,kick:.7}
const RECIPES={
  // A rocket leaves with a rising whistle.
  fire:[.2,(t,n)=>Math.sin(TAU*(620*t+1900*t*t))*Math.exp(-t*13)*.5+n*Math.exp(-t*42)*.7],
  // Wok lid against winter hat.
  bonk:[.3,(t,n)=>Math.sin(TAU*(190*t-150*t*t))*Math.exp(-t*17)+Math.sin(TAU*517*t)*Math.exp(-t*22)*.35+n*Math.exp(-t*90)*.5],
  // A boot sinks into sticky rice: a slap on top of a falling thump.
  kick:[.24,(t,n)=>Math.sin(TAU*(64*t+2.6*(1-Math.exp(-t*38))))*Math.exp(-t*17)+n*Math.exp(-t*95)*.7+Math.sin(TAU*310*t)*Math.exp(-t*60)*.35],
  don:[.7,(t,n)=>Math.sin(TAU*(58*t+3.2*(1-Math.exp(-t*24))))*Math.exp(-t*6.5)+n*Math.exp(-t*70)*.35],
  tok:[.12,(t,n)=>Math.sin(TAU*880*t)*Math.exp(-t*52)+Math.sin(TAU*1420*t)*Math.exp(-t*70)*.4+n*Math.exp(-t*220)*.3],
  ding:[.4,t=>(Math.sin(TAU*1568*t)+.6*Math.sin(TAU*2349*Math.max(0,t-.06))*(t>.06))*Math.exp(-t*9)*.6],
  dong:[1.5,t=>(Math.sin(TAU*147*t+1.4*Math.sin(TAU*203*t)*Math.exp(-t*3))+.5*Math.sin(TAU*391*t))*Math.exp(-t*2.6)*Math.min(1,t*60)*.7],
  whoosh:[.28,(t,n,m)=>m*Math.sin(Math.PI*Math.min(1,t/.28))*2.4],
  boom:[.9,(t,n,m)=>Math.sin(TAU*(46*t+4*(1-Math.exp(-t*18))))*Math.exp(-t*5)+m*Math.exp(-t*4.5)*2.6+n*Math.exp(-t*30)*.6],
  cheer:[1.1,(t,n,m)=>m*(1.1+.5*Math.sin(TAU*6*t))*Math.sin(Math.PI*Math.min(1,t/1.1))*1.5+Math.sin(TAU*(420+60*Math.sin(TAU*5*t))*t)*Math.sin(Math.PI*Math.min(1,t/1.1))*.09],
  roar:[1.1,(t,n,m)=>Math.tanh((Math.sin(TAU*(74+20*Math.sin(TAU*1.1*t))*t)+.7*Math.sin(TAU*111*t+3*m)+m*1.4)*2)*Math.sin(Math.PI*Math.min(1,t/1.1))*.7]
}
const live={don:'drum',tok:'stick',dong:'bronze',cheer:'cheer',ding:'glass',kick:'tom'}
export class PartyAudio{
  constructor(sound){this.sound=sound;this.bank={};this.last={}}
  play(name,rate=1,gain=1){
    const {sound}=this,c=sound.ctx;if(!sound.sfx||!c||c.state!=='running'||!sound.fx||!RECIPES[name])return
    if(this.ctx!==c){this.ctx=c;this.bank={};this.last={}}
    const now=c.currentTime;if(now-(this.last[name]??-9)<gap[name])return;this.last[name]=now
    if(live[name]&&sound.recordings?.cue(live[name],gain,0,rate))return
    const s=c.createBufferSource(),g=c.createGain();s.buffer=this.bank[name]??=this.make(c,name);s.playbackRate.value=rate*(.97+Math.random()*.06);g.gain.value=level[name]*gain
    s.connect(g);g.connect(sound.fx);s.onended=()=>{s.disconnect();g.disconnect()};s.start()
  }
  make(c,name){
    const rate=24000,[life,fn]=RECIPES[name],n=Math.round(life*rate),b=c.createBuffer(1,n,rate),d=b.getChannelData(0);let low=0
    for(let i=0;i<n;i++){const x=Math.random()*2-1;low+=(x-low)*.12;d[i]=Math.tanh(fn(i/rate,x,low))*Math.min(1,(n-i)/200)}
    return b
  }
}
