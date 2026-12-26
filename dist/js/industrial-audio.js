import {Recordings,trackFor} from './recordings.js'
const common={click:'click',back:'back',card:'paper',ready:'toggle',join:'clack',win:'cheer',lose:'zither',count:'stick',start:'bronze'}
const mining={...common,fire:'chain',pickup:'clack',bank:'change',steal:'coin',pluck:'qin',bell:'bell',score:'glass',miss:'block'}
// Industrial ambience and foley. The two independent stereo beds loop at
// different periods. All synthesis runs once per sample, outside the audio
// graph. Gameplay only schedules cached buffers on the audio context clock.
const TAU=2*Math.PI
const {sin,exp,min,max,sqrt}=Math
const noise=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)|0)/2147483648)
const cooldown={
  click:.045,back:.045,join:.1,ready:.1,card:.1,fire:.12,hit:.08,dash:.17,reload:.3,
  pickup:.115,bank:.24,boom:.3,score:.14,alert:.35,count:.32,critical:.19,shield:.18,
  lightning:.18,missiles:.22,steal:.26,start:.5,go:.45,win:.75,lose:.75,
  pluck:.2,bell:.12
}
const volume={menu:.69,lobby:.58,play:1,result:.49,silent:0}

// Generate extra material before each loop and fold it into the last half
// second with an equal-power fade. The join is contiguous even at low bass.
function bed(ctx,mine,detail){
  const rate=12000,n=detail?160051:112717,over=rate/2
  const b=ctx.createBuffer(2,n,rate)
  const raw=new Float32Array(n+over)
  for(let channel=0;channel<2;channel++){
    const rand=noise(613+channel*53+(detail?249:0))
    const out=b.getChannelData(channel)
    let bass=0,body=0,air=0,grain=0,gust=0,target=0,drift=0,pressure=0,fan=0,slope=0
    for(let i=0;i<n+over;i++){
      if(i%3600===0)target=rand()
      gust+=(target-gust)*.00019
      const x=rand()
      air+=(x-air)*.48
      body+=(air-body)*(mine?.092:.123)
      bass+=(body-bass)*.041
      drift+=(bass-drift)*.013
      pressure+=(body-pressure)*.0051
      if(detail){
        if(mine){
          // Ventilation rumble through a long tunnel, with a slightly worn fan.
          if(!(i&3)){
            const t=(i+4)/rate,shaft=t*TAU*50+.26*sin(1.78*t)+.08*channel
            const value=.011*sin(shaft)+.004*sin(2.037*shaft)+.002*sin(4.71*shaft)
            slope=(value-fan)*.25
          }
          fan+=slope
          raw[i]=(bass-drift)*.13+(body-pressure)*.023+fan*(.66+gust*.32)
        }else{
          // Rain on sheet metal: a diffuse bed and scattered closer impacts.
          grain=rand()>.988?.45+rand()*.41:grain*.949
          raw[i]=((x-air)*.012+(air-body)*.024)*(1+.24*gust)+grain*(air-bass)*.048
        }
      }else{
        raw[i]=((bass-drift)*.195+(body-bass)*.049+(air-body)*.007)*(.83+gust*.55)
      }
    }
    if(detail){
      // Sparse drops in the mine, lighter taps against freight containers outside.
      const count=mine?7:63
      for(let k=0;k<count;k++){
        const index=Math.floor((rand()+1)*.5*(raw.length-rate))
        const hz=mine?930+rand()*345:1530+rand()*740
        const strength=mine?.031+rand()*.012:.018+rand()*.011
        const end=mine?4200:470
        for(let j=0;j<end;j++){
          const t=j/rate
          const v=sin(TAU*t*hz*(1+(mine?2.15:.41)*t))
          const q=strength*(v*.52+rand()*.47)*min(j/12,1)*exp(-t*(mine?48:180))
          raw[index+j]+=q
          if(mine){
            raw[index+j+1250]+=q*.30
            raw[index+j+2970]+=q*.15
          }
        }
      }
    }
    out.set(raw.subarray(over))
    for(let i=0;i<over;i++){
      const f=i/over
      out[n-over+i]=out[n-over+i]*sqrt(1-f)+raw[i]*sqrt(f)
    }
  }
  return b
}

// Noise transients excite inharmonic metal modes. Offsets distinguish a
// release, a closing jaw and a magazine snapping into its receiver.
function foley(ctx,name,mine){
  const rate=24000
  const rng=noise(842+name.length*17+(mine?37:0))
  const samples=new Float32Array(rate*1.6)
  let end=0
  function burst(at,life,level,tone){
    const start=Math.round(at*rate),n=Math.ceil(life*rate)
    const decay=exp(-5/n),attack=1/max(8,min(190,.068*n))
    let d=level,low=0,deep=0,mid=0
    for(let j=0;j<n;j++){
      const v=rng()
      mid+=(v-mid)*.54;low+=(mid-low)*.109;deep+=(low-deep)*.039
      const filtered=tone===0?4.1*deep:tone===1?2.1*(low-deep):tone===2?mid-low:v-mid
      samples[start+j]+=d*filtered*min(1,j*attack)
      d*=decay
    }
    end=max(end,start+n)
  }
  function ring(at,hz,life,level,bend=0){
    const start=Math.round(at*rate),n=Math.ceil(life*rate)
    let amp=level,phase=0,shift=bend
    const decay=exp(-5.7/n),step=TAU*hz/rate
    for(let j=0;j<n;j++){
      phase+=step*(1+shift);shift*=.9975
      samples[start+j]+=amp*sin(phase)*min(1,j/11)
      amp*=decay
    }
    end=max(end,start+n)
  }
  function steel(at,power,pitch){
    burst(at,.029,.49*power,3)
    burst(at,.051,.44*power,2)
    ring(at,523*pitch,.107,.19*power,.045)
    ring(at,1261*pitch,.172,.129*power)
    ring(at,2427*pitch,.134,.095*power)
    ring(at,3917*pitch,.072,.086*power)
  }
  function impact(at,power){
    burst(at,.15,.59*power,1)
    burst(at,.22,.36*power,0)
    ring(at,91,.184,.34*power,.96)
  }
  function links(at,count,speed,strength){
    for(let i=0;i<count;i++){
      const p=strength*(1-.54*i/count)*(.9+.26*rng())
      steel(at,p,1.2+.23*rng())
      burst(at+.008,.048,p*.48,2)
      at+=speed*(1+.2*rng()+i*.052)
    }
  }
  switch(name){
    case 'fire':
      // The port carbine has its own spatialized source in port-sound.js.
      impact(0,.49);steel(.004,.77,.58);burst(.018,.38,.42,1)
      links(.036,9,.033,.39)
      break
    case 'pickup':
      impact(0,.47);steel(.002,.85,.94)
      links(.052,6,.045,.27);burst(.04,.46,.22,1)
      break
    case 'score':
      steel(0,.54,1.31);steel(.031,.29,.89)
      if(mine)burst(.015,.09,.28,1)
      break
    case 'bank':case 'steal':
      impact(.017,.65);steel(0,.56,.58);links(.045,4,.031,.4)
      break
    case 'reload':
      burst(.001,.093,.58,2);steel(.002,.38,1.22)
      burst(.032,.088,.46,1);steel(.068,.86,.69)
      impact(.071,.59);steel(.099,.48,1.26)
      break
    case 'hit':
      impact(.004,.88);burst(.001,.066,.79,2)
      burst(.012,.11,.33,3);steel(.015,.33,.72)
      break
    case 'critical':case 'shield':case 'lightning':
      steel(0,.69,1.24);burst(.01,.19,.26,3);steel(.042,.25,.85)
      break
    case 'dash':case 'missiles':
      burst(.015,.27,.61,1);burst(.035,.18,.20,3);impact(.084,.25)
      break
    case 'boom':
      impact(0,1.21);burst(0,.096,.84,3);burst(.005,.67,1.19,0)
      burst(.026,.55,.52,1);ring(.013,53,.43,.37,1.67)
      for(let i=0;i<8;i++)burst(.09+.39*(rng()+1)*.5,.055,.24,2)
      if(mine)links(.032,4,.043,.26)
      break
    case 'count':case 'alert':
      steel(0,.28,.84);ring(.003,984,.09,.156)
      if(name==='alert'){steel(.116,.26,.84);ring(.119,984,.096,.178)}
      break
    case 'win':case 'lose':case 'go':case 'start':
      burst(.012,.54,.41,1);impact(.017,.87)
      if(name!=='lose'){steel(.035,.64,.58);steel(.142,.33,1.15)}
      break
    case 'pluck':
      // The taut cable sings once as the cargo enters the green zone.
      burst(0,.018,.3,3);ring(0,587,.34,.3,.012);ring(.004,1174,.2,.13);ring(.055,880,.4,.24)
      break
    case 'bell':
      // Two rising strikes for a clean pull, clear of the metal foley.
      steel(0,.24,1.5);ring(0,1175,.5,.3);ring(.075,1760,.62,.28);ring(.078,3520,.24,.07)
      break
    case 'ready':case 'join':case 'card':
      burst(0,.094,.28,2);steel(0,.29,.74);steel(.057,.35,1.12)
      break
    default:
      burst(0,.036,.26,2);steel(.003,.22,name==='back'?.6:1.03)
  }
  // Sparse early reflections and diffuse, low-passed late energy are folded
  // into mine samples. No live convolver or feedback paths on mobile.
  if(mine&&!['click','back','count'].includes(name)){
    const last=end
    for(const delay of [1157,1901,3203,4679,7201]){
      const wet=.21*exp(-delay/3400)
      let dull=0
      for(let j=0;j<last;j++){
        dull+=(samples[j]-dull)*.29
        samples[j+delay]+=dull*wet
      }
      end=last+delay
    }
  }
  const b=ctx.createBuffer(1,end,rate),output=b.getChannelData(0)
  for(let i=0;i<end;i++)output[i]=Math.tanh(samples[i])*min(1,(end-i)/120)
  return b
}

export class Sound {
  constructor(){
    this.ctx=null
    this.mode='menu'
    this.mine=globalThis.document?.body?.dataset?.game==='mine'
    this.music=this.sfx=true;this.musicVolume=this.fxVolume=1
    this.bank=Object.create(null)
    this.last=Object.create(null)
    this.voices=new Set()
    this._visibility=()=>{
      const c=this.ctx
      if(!c||c.state==='closed')return
      if(document.hidden)c.suspend().catch(()=>{})
      else c.resume().catch(()=>{})
    }
  }
  unlock(){
    if(this.ctx?.state==='closed')this.destroy()
    if(this.ctx&&this.ctx.state!=='closed'){
      if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{})
      return
    }
    const AC=globalThis.AudioContext||globalThis.webkitAudioContext
    if(!AC)return
    try{
      const c=this.ctx=new AC({latencyHint:'interactive'})
      c.resume().catch(()=>{})
      const master=c.createDynamicsCompressor()
      master.threshold.value=-10;master.ratio.value=4;master.knee.value=8
      master.attack.value=.003;master.release.value=.14
      master.connect(c.destination)
      this.song=c.createGain()
      this.song.gain.value=0
      this.fx=c.createGain()
      this.fx.gain.value=this.sfx?this.fxVolume:0
      this.fx.connect(master);this.song.connect(master)
      this.recordings=new Recordings(c,master,this.fx)
      // iOS expects the first source to start during the activating gesture.
      const init=c.createBufferSource()
      init.buffer=c.createBuffer(1,1,c.sampleRate)
      init.connect(master);init.start()
      this.mine=globalThis.document?.body?.dataset?.game==='mine'
      globalThis.document?.addEventListener?.('visibilitychange',this._visibility)
      this._ambient()
    }catch{this.destroy()}
  }
  _ambient(){
    const c=this.ctx
    if(!c||c.state==='closed')return
    // The yard goes quieter during a round, because footsteps carry information.
    const page=this.mine?'mine':'fuse',id=this.mode==='menu'&&this.preview||trackFor(page,this.mode,page)
    const on=this.music&&this.musicVolume>0
    const weight=this.mode==='play'?.34:this.mode==='lobby'?.33:.5
    this.recordings?.mix(on?id:null,weight*this.musicVolume,this.section)
    const level=on?this.musicVolume*(this.mode==='play'&&!this.mine?.6:(volume[this.mode]??.62)*.53):0
    if(level&&!this.beds){
      this.beds=[false,true].map(detail=>{
        const src=c.createBufferSource()
        src.buffer=bed(c,this.mine,detail)
        src.loop=true
        src.connect(this.song);src.start()
        return src
      })
    }
    this.song.gain.setTargetAtTime(level,c.currentTime,level?.21:.032)
  }
  setMusic(on,volume=this.musicVolume){this.music=!!on;this.musicVolume=volume;this._ambient()}
  setSfx(on,volume=this.fxVolume){
    this.sfx=!!on;this.fxVolume=volume
    if(!on||!volume)this.recordings?.silence()
    if(this.ctx)this.fx.gain.setTargetAtTime(on?volume:0,this.ctx.currentTime,.008)
  }
  scene(name,section=''){
    if(this.mode===name)return
    if(name==='silent')this.recordings?.silence()
    this.mode=name;this.section=section;this._ambient()
  }
  play(name){
    const c=this.ctx
    if(!this.sfx||!c||c.state==='closed'||this.voices.size>=16)return
    if(name==='shoot')name='fire'
    if(name==='fire'&&!this.mine)return
    if(name==='inferno'||name==='burst')name='boom'
    if(name==='goal')name='win'
    if(name==='throw')name='dash'
    if(!Object.hasOwn(cooldown,name))return
    const now=c.currentTime
    if(now-(this.last[name]??-Infinity)<cooldown[name])return
    this.last[name]=now
    const cue=(this.mine?mining:common)[name]
    if(cue&&this.recordings?.cue(cue))return
    const src=c.createBufferSource(),gain=c.createGain()
    src.buffer=this.bank[name]??=foley(c,name,this.mine)
    src.playbackRate.value=.965+Math.random()*.07
    gain.gain.value=name==='boom'?.43:name==='hit'?.48:name==='score'?.32:.41
    src.connect(gain);gain.connect(this.fx)
    this.voices.add(src)
    src.onended=()=>{this.voices.delete(src);src.disconnect();gain.disconnect()}
    src.start(now)
  }
  destroy(){
    this.recordings?.destroy();this.recordings=null
    globalThis.document?.removeEventListener?.('visibilitychange',this._visibility)
    if(this.ctx&&this.ctx.state!=='closed')this.ctx.close().catch(()=>{})
    this.ctx=null;this.fx=null;this.song=null;this.beds=null
    this.voices.clear()
    this.bank=Object.create(null);this.last=Object.create(null)
  }
}
