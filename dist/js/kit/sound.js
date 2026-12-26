// Party music uses pre-recorded audio files. Short action effects retain
// lightweight local fallbacks if the effects reel has not decoded yet.
import {Recordings,trackFor} from '../recordings.js'
import {CUES} from '../recording-cues.js'
import {LaughTrack} from './laugh.js'
const RATE=24000,TAU=Math.PI*2
const {sin,exp,min,max,pow,floor,random,abs}=Math
const noise=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)|0)/2147483648)
function pad(seconds,seed=7){
  const d=new Float32Array(Math.ceil(seconds*RATE)),rng=noise(seed)
  const o={d,rng,
    // Swept sine with optional second partial and vibrato.
    tone(at,len,f0,f1,level,{curve=1,vib=0,rate=6,attack=.004,decay=4,shape=0}={}){
      const s=floor(at*RATE),n=min(d.length-s,floor(len*RATE));if(n<=0)return o
      const invN=1/n,invR=1/RATE,tauR=TAU*invR,invAtk=1/(attack*RATE),ratio=f1/f0,lin=curve===1,same=f0===f1
      const fStep=lin&&!same?pow(ratio,invN):1,decayStep=exp(-decay*invN),vibK=TAU*rate*invR,shapeK=1+shape*4
      let ph=0,f=f0,env=1
      for(let i=0;i<n;i++){
        if(!same)f=lin?(i?f*fStep:f0):f0*pow(ratio,pow(i*invN,curve))
        const freq=vib?f*(1+vib*sin(vibK*i)):f;ph+=tauR*freq
        const w=shape?Math.tanh(sin(ph)*shapeK)*.8:sin(ph)
        const atk=i*invAtk<1?i*invAtk:1,tail=n-i<90?(n-i)/90:1
        d[s+i]+=w*level*atk*env*tail;env*=decayStep
      }
      return o
    },
    // Filtered noise whose band slides from f0 to f1.
    hiss(at,len,f0,f1,level,{q=1.2,attack=.003,decay=4}={}){
      const s=floor(at*RATE),n=min(d.length-s,floor(len*RATE));if(n<=0)return o
      const damp=1/q,invN=1/n,invAtk=1/(attack*RATE),fStep=f0===f1?1:pow(f1/f0,invN),decayStep=exp(-decay*invN),piR=Math.PI/RATE,lim=.45*RATE
      let ic1=0,ic2=0,f=f0,env=1
      for(let i=0;i<n;i++){
        const g=Math.tan((f<lim?f:lim)*piR)
        const band=(ic1+g*(rng()-ic2))/(1+g*(g+damp)),lo=ic2+g*band;ic1=2*band-ic1;ic2=2*lo-ic2
        const atk=i*invAtk<1?i*invAtk:1,tail=n-i<90?(n-i)/90:1
        d[s+i]+=band*level*atk*env*tail;f*=fStep;env*=decayStep
      }
      return o
    },
    metal(at,len,base,ratios,level,{glide=1,decay=4.5}={}){
      ratios.forEach((r,i)=>o.tone(at,len*(1-.5*i/ratios.length),base*r,base*r*glide,level/(1+i*.55),{decay:decay+i*.6,curve:.45}))
      return o
    },
    // A sung vowel: buzzy pulse through three resonators. mouth is [f1,f2] pairs over time.
    sing(at,len,f0,f1,level,mouth,{growl=0,rate=5.5,vib=.012,decay=1.2,attack=.04,air=.05,scoop=0}={}){
      const s=floor(at*RATE),n=min(d.length-s,floor(len*RATE));if(n<=0)return o
      const invN=1/n,invR=1/RATE,invAtk=1/(attack*RATE),fStep=f0===f1?1:pow(f1/f0,invN),decayStep=exp(-decay*invN),scoopStep=exp(-24*invR)
      const vibK=TAU*rate*invR,tauR=TAU*invR,mLen=mouth.length-1,mMax=mLen-.001
      const r0=.978,r1=.985,r2=.985,r02=r0*r0,r12=r1*r1,r22=r2*r2,c2=2*r2*Math.cos(tauR*2900)
      let z0=0,z1=0,z2=0,z3=0,z4=0,z5=0,ph=0,f=f0,env=1,sc=scoop,c0=0,c1=0
      for(let i=0;i<n;i++){
        if((i&15)===0){
          const m=min(mMax,i*invN*mLen),mi=m|0,a=mouth[mi],b=mouth[mi+1]||a,k=m-mi
          c0=2*r0*Math.cos(tauR*(a[0]+(b[0]-a[0])*k));c1=2*r1*Math.cos(tauR*(a[1]+(b[1]-a[1])*k))
        }
        const t=i*invR,freq=f*(vib?1+vib*sin(vibK*i):1)*(scoop?1-sc:1);ph+=freq*invR;if(ph>=1)ph-=ph|0
        const src=(1-2*ph)*.6+(ph<.16?.7:0)+rng()*air
        const y0=src*(1-r0)+c0*z0-r02*z1;z1=z0;z0=y0
        const y1=src*(1-r1)+c1*z2-r12*z3;z3=z2;z2=y1
        const y2=src*(1-r2)+c2*z4-r22*z5;z5=z4;z4=y2
        const atk=i*invAtk<1?i*invAtk:1,tail=n-i<600?(n-i)/600:1
        const gr=growl?1-growl*.5*(1+sin(TAU*(27+9*sin(t*7))*t)):1
        d[s+i]+=(y0+y1+y2*.35)*level*atk*env*tail*gr
        f*=fStep;env*=decayStep;sc*=scoopStep
      }
      return o
    },
    echo(...list){const src=d.slice();for(const [at,g] of list){const s=floor(at*RATE);for(let i=0;i+s<d.length;i++)d[i+s]+=src[i]*g}return o}
  }
  return o
}
const AH=[800,1250],OH=[480,850],EH=[560,1900],EE=[320,2300],OO=[340,700],CHEER=[AH,AH,EH]
const CYM=[1,1.34,1.79,2.13,2.61,3.17],GONG=[1,1.47,2.09,2.56,3.1]
function crowd(len,make,count=11,seed=31){
  const p=pad(len,seed)
  for(let i=0;i<count;i++)make(p,i,(p.rng()+1)/2)
  return p.echo([.031,.22],[.067,.14])
}
const RECIPE={
  // Percussion
  drum:()=>pad(.7).tone(0,.62,168,58,1,{curve:.35,decay:5}).hiss(0,.05,900,400,.7).tone(0,.09,330,180,.35),
  tap:()=>pad(.24).tone(0,.2,310,205,.75,{curve:.4,decay:6}).hiss(0,.06,2200,1400,.6),
  rim:()=>pad(.12).tone(0,.09,1180,1120,.7,{decay:7}).tone(0,.05,1960,1900,.35,{decay:7}).hiss(0,.012,3500,3000,.5),
  temple:()=>pad(.22).tone(0,.2,620,560,.8,{decay:6}).tone(0,.1,1270,1200,.28,{decay:7}),
  clap:()=>pad(.2,19).hiss(0,.02,1700,1500,.8).hiss(.012,.02,1800,1500,.8).hiss(.025,.15,1700,1100,.9,{decay:6}),
  cymbal:()=>pad(.9,11).hiss(0,.85,5200,4300,.55,{q:.7,decay:6}).metal(0,.7,910,CYM,.17,{glide:.985}),
  choke:()=>pad(.16,12).hiss(0,.14,5200,3900,.6,{q:.7,decay:7}).metal(0,.12,960,CYM,.16),
  // The big gong falls, the small one rises: the two jokes of the opera pit.
  gong:()=>pad(2.3,13).metal(0,2.2,196,GONG,.5,{glide:.82,decay:4}).hiss(0,.35,1500,600,.3,{decay:5}).metal(.004,.6,640,CYM,.07),
  bell:()=>pad(.8,14).metal(0,.75,690,GONG,.42,{glide:1.17,decay:5}).hiss(0,.03,3200,2600,.35),
  // Slapstick
  slam:()=>pad(.75,41).tone(0,.22,190,48,1,{curve:.4,decay:4}).hiss(0,.06,1500,700,1.1).hiss(.004,.13,500,260,.8).tone(.05,.6,150,330,.42,{vib:.3,rate:15,decay:4.4,shape:.3}),
  poke:()=>pad(.34,42).hiss(0,.05,2600,900,1).tone(0,.07,420,160,.6).tone(.05,.22,760,1240,.24,{vib:.05,rate:24}),
  bonk:()=>pad(.9,43).tone(0,.11,540,470,.9,{decay:6}).metal(.002,.6,760,CYM,.22,{glide:.97,decay:5}).tone(.12,.65,980,760,.13,{vib:.09,rate:9,decay:3}),
  dash:()=>pad(.36,44).hiss(0,.34,420,1900,.75,{attack:.06,decay:2.4}).tone(.015,.17,96,74,.34,{shape:1,vib:.22,rate:31,decay:2.2}),
  jump:()=>pad(.26,45).tone(0,.24,230,620,.62,{curve:.7,decay:3,shape:.15,vib:.06,rate:26}),
  land:()=>pad(.18,46).tone(0,.15,130,58,.75,{decay:5}).hiss(0,.08,700,300,.55),
  fire:()=>pad(.42,47).hiss(0,.4,1500,4200,.42,{attack:.02,decay:2.6}).tone(0,.34,820,2700,.3,{curve:.75,decay:2.4,vib:.03,rate:34}),
  pop:()=>pad(.12,48).hiss(0,.07,2400,900,1).tone(0,.05,520,170,.5),
  boom:()=>{const p=pad(1.15,49).tone(0,.5,125,34,1,{curve:.35,decay:4}).hiss(0,.6,800,160,1.2,{decay:5});for(let i=0;i<9;i++)p.hiss(.08+i*.075+p.rng()*.03,.035,3300,1700,.75-.05*i);return p.echo([.06,.2])},
  cannon:()=>pad(1.9,50).tone(0,.6,105,28,1.2,{curve:.3,decay:4}).hiss(0,.7,620,110,1.5,{decay:4.6}).tone(.16,1.65,1900,420,.24,{curve:1.3,vib:.02,rate:8,decay:1.6,attack:.2}),
  spill:()=>{const p=pad(1.05,51);for(let i=0;i<11;i++){const t=i*.055+abs(p.rng())*.05;p.tone(t,.11,1150-i*62+p.rng()*150,880-i*52,.34,{decay:6}).hiss(t,.018,2700,2000,.35)}return p.tone(0,.75,1250,230,.2,{curve:1.2,vib:.025,rate:11,decay:1.6})},
  freeze:()=>{const p=pad(1.1,52);[2093,2637,3136,3951,4699].forEach((f,i)=>p.tone(i*.045,.75,f,f*.995,.2,{decay:5}));for(let i=0;i<8;i++)p.hiss(.05+i*.06+p.rng()*.02,.016,5200,4100,.5);return p},
  roar:()=>pad(1.7,53).sing(0,1.65,78,58,4,[OO,OH,AH,AH,OH],{growl:.85,vib:.05,rate:7,decay:.7,attack:.12,air:.35}).sing(.02,1.6,117,86,2,[OO,AH,AH,OH],{growl:.6,vib:.06,decay:.9,attack:.16,air:.3}).hiss(.05,1.4,260,170,.5,{attack:.2,decay:1.6}),
  horn:()=>pad(1.35,54).tone(0,1.3,311,308,.3,{shape:1,attack:.05,decay:.8}).tone(0,1.3,370,366,.26,{shape:1,attack:.05,decay:.8}).tone(0,1.3,466,461,.18,{shape:1,attack:.05,decay:.8}).hiss(0,1.2,1900,1700,.12,{attack:.06,decay:1}),
  // People
  cheer:()=>crowd(1.5,(p,i,r)=>p.sing(i*.016+r*.09,.95+r*.4,190+i*34+r*40,240+i*36,.5,CHEER,{vib:.02,decay:1.5,air:.18})),
  aww:()=>crowd(1.3,(p,i,r)=>p.sing(r*.07,1.05,300+i*24,150+i*13,.55,[AH,OH,OO],{decay:1.1,air:.1}),9,33),
  gasp:()=>crowd(.75,(p,i,r)=>p.sing(r*.04,.4,230+i*40,340+i*50,.42,[OH,AH],{decay:2.4,air:.4}),9,35),
  laugh:()=>crowd(1.5,(p,i,r)=>{for(let k=0;k<6;k++)p.sing(r*.12+k*(.15+r*.03),.12,(250+i*46)*(1.12-k*.045),(215+i*40)*(1-k*.045),.8,[AH,AH],{decay:2.2,attack:.012,air:.25})},7,37),
  // Interface
  click:()=>pad(.09,61).tone(0,.07,1180,1000,.5,{decay:7}).hiss(0,.01,3300,2800,.4),
  back:()=>pad(.12,62).tone(0,.1,760,540,.5,{decay:6}),
  card:()=>pad(.17,63).hiss(0,.13,2600,4200,.5,{attack:.03}).hiss(.06,.1,1100,1600,.34),
  join:()=>pad(.22,64).metal(.002,.21,900,GONG,.36,{decay:6}),
  count:()=>pad(.16,65).tone(0,.13,880,860,.6,{decay:6}).tone(0,.05,1760,1700,.25),
  alert:()=>pad(.8,66).metal(0,.75,740,GONG,.4,{glide:1.12}).metal(.13,.6,830,GONG,.34,{glide:1.12}),
  score:()=>pad(.55,67).metal(0,.5,1568,[1,2.01,3.9],.34,{decay:5}).metal(.06,.45,2093,[1,2.01,3.9],.3,{decay:5}),
  bank:()=>{const p=pad(1.05,68).metal(.02,.9,2093,[1,2.4,3.9],.34,{decay:5});for(let i=0;i<7;i++)p.tone(.05+i*.045,.12,1700+i*180,1650+i*180,.22,{decay:6});return p.tone(0,.09,170,80,.8)},
  start:()=>pad(1.7,73).metal(0,1.6,220,GONG,.5,{glide:.88}).tone(0,.4,168,58,.9,{curve:.35}).hiss(0,.6,5200,4300,.4,{q:.7,decay:6}),
  roll:()=>{const p=pad(1.7,74);for(let i=0;i<26;i++)p.tone(i*.055,.13,250+p.rng()*14,180,.12+i*.017,{decay:5}).hiss(i*.055,.03,1900,1300,.1+i*.014);return p.metal(1.45,.25,900,CYM,.2)}
}
const MINE_FX={fire:'chain',pickup:'clack',bank:'change',steal:'coin',pluck:'qin',bell:'bell',score:'glass',miss:'block'}
const FALLBACK={pick:'tap',pluck:'tap',win:'cheer',lose:'aww',camera:'click',parade:'start'}
const TRACK_FX={
  click:'click',back:'back',card:'paper',join:'toggle',pick:'coin',bank:'change',score:'bell',
  win:'cheer',lose:'zither',cheer:'cheer',gong:'gong',bell:'bell',roll:'roll',count:'stick',
  tap:'block',drum:'drum',rim:'stick',clap:'stamp',temple:'block',horn:'train',start:'bronze',
  freeze:'glass',pluck:'qin',steal:'change'
}
const ALIAS={go:'start',hit:'slam',pickup:'pick',steal:'spill',shoot:'fire',rocket:'fire',inferno:'boom',burst:'boom',goal:'cheer',critical:'slam',shield:'bell',lightning:'boom',missiles:'fire',reload:'rim',ready:'card',clash:'cymbal',explode:'boom',firework:'boom',train:'horn',bus:'horn',ghost:'aww',drumroll:'roll',vote:'gong',serve:'bank',merge:'card'}
const COOL={pick:.03,slam:.09,poke:.05,pop:.05,fire:.06,boom:.12,jump:.07,land:.09,dash:.08,spill:.2,score:.07,bank:.2,bonk:.12,cheer:.9,aww:.9,gasp:.8,laugh:1.1,roar:.9,horn:1,freeze:.3,count:.3,alert:.3,win:1,lose:1,start:.6,gong:.4,roll:1.2,cannon:.5}
const LEVEL={slam:.62,poke:.4,bonk:.5,dash:.34,jump:.2,land:.26,fire:.24,pop:.22,boom:.6,cannon:.8,spill:.5,freeze:.42,roar:.8,horn:.42,cheer:.5,aww:.46,gasp:.4,laugh:.5,click:.3,back:.3,card:.42,join:.42,count:.36,alert:.42,score:.26,bank:.4,win:.62,lose:.58,start:.6,roll:.46,gong:.6,cymbal:.3,bell:.36,rim:.35,clap:.4,pick:.42,drum:.6,temple:.4,tap:.4}
const DUCK={slam:.72,boom:.6,cannon:.35,roar:.4,win:.25,lose:.3,start:.5,horn:.55,roll:.5,laugh:.65,cheer:.7,gong:.6}

const SCENE={menu:.54,lobby:.36,play:.38,result:.48,silent:0}
const WARM=Object.keys(RECIPE).filter(k=>!TRACK_FX[k])

// Workers send normalized PCM, leaving the main thread only the short copy
// into an AudioBuffer. A sound requested before it is ready uses the same mix.
export function sampleData(name){
  const make=RECIPE[name];if(!make)return null
  const {d}=make();let peak=.001
  for(let i=0;i<d.length;i++)peak=max(peak,abs(d[i]))
  const k=.92/peak
  for(let i=0;i<d.length;i++)d[i]*=k
  return d
}
export class Sound{
  constructor(){
    this.laugh=new LaughTrack()
    this.ctx=null;this.mode='menu';this.act='';this.music=this.sfx=true;this.hot=false;this.section='';this.verse=1
    this.bank=Object.create(null);this.last=Object.create(null);this.voices=new Set();this.musicVolume=this.fxVolume=1
    this._visibility=()=>{
      const c=this.ctx;if(!c||c.state==='closed')return
      if(document.hidden)c.suspend().catch(()=>{});else c.resume().catch(()=>{})
    }
  }
  unlock(){
    if(this.ctx?.state==='closed')this.destroy()
    // iOS leaves the context "interrupted" after a call, so ask again on any gesture.
    if(this.ctx){if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{});return}
    const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC)return
    try{
      const c=this.ctx=new AC({latencyHint:'interactive'});c.resume().catch(()=>{})
      const master=this.master=c.createDynamicsCompressor()
      for(const [k,v] of Object.entries({threshold:-13,ratio:5,knee:10,attack:.004,release:.16}))master[k].value=v
      master.connect(c.destination)
      const gain=(to,v=0)=>{const g=c.createGain();g.gain.value=v;g.connect(to);return g}
      this.duck=gain(master,1);this.song=gain(this.duck);this.fx=gain(master,this.sfx?this.fxVolume:0)
      this.recordings=new Recordings(c,this.song,this.fx)
      const first=c.createBufferSource();first.buffer=c.createBuffer(1,1,c.sampleRate);first.connect(master);first.start()
      globalThis.document?.addEventListener?.('visibilitychange',this._visibility)
      this._mix();this._warm([...WARM])
    }catch{this.destroy()}
  }
  _warm(list){
    const ctx=this.ctx
    if(globalThis.Worker)try{
      // The downloadable game carries its own copy of the worker.
      if(typeof SOUND_BANK_WORKER==='string')this.workerUrl=URL.createObjectURL(new Blob([SOUND_BANK_WORKER],{type:'text/javascript'}))
      const worker=this.worker=new Worker(this.workerUrl||'./js/kit/sound-worker.js',{type:'module'})
      worker.onmessage=({data})=>{
        if(this.worker!==worker)return
        if(!data){this._stopWarm();return}
        this._sample(data.name,data.pcm)
      }
      worker.onerror=()=>{
        if(this.worker!==worker)return
        this._stopWarm();this._warmIdle(list,ctx)
      }
      worker.postMessage(list)
      return
    }catch{this._stopWarm()}
    this._warmIdle(list,ctx)
  }
  _stopWarm(){
    this.worker?.terminate();this.worker=null
    if(this.workerUrl){URL.revokeObjectURL(this.workerUrl);this.workerUrl=null}
  }
  _warmIdle(list,ctx){
    const idle=globalThis.requestIdleCallback||(f=>setTimeout(f,60))
    const next=()=>{if(this.ctx!==ctx||!list.length)return;this._sample(list.shift());idle(next)}
    idle(next)
  }
  _sample(name,pcm){
    if(this.bank[name])return this.bank[name]
    if(!this.ctx)return null
    const d=pcm||sampleData(name);if(!d)return null
    const b=this.ctx.createBuffer(1,d.length,RATE)
    b.getChannelData(0).set(d)
    return this.bank[name]=b
  }
  _mix(){
    if(!this.ctx)return
    const id=this.mode==='menu'&&this.preview||trackFor('party',this.mode,this.act)
    const on=this.music&&this.musicVolume>0
    this.song.gain.setTargetAtTime(on?this.musicVolume:0,this.ctx.currentTime,.022)
    this.recordings.mix(on?id:null,SCENE[this.mode]??.38,this.section,this.hot)
  }
  setMusic(on,volume=this.musicVolume){this.music=!!on;this.musicVolume=volume;this._mix()}
  setSfx(on,volume=this.fxVolume){
    this.sfx=!!on;this.fxVolume=volume
    if(!on||!volume){this.laugh.stop();this.recordings?.silence()}
    if(this.ctx)this.fx.gain.setTargetAtTime(on?volume:0,this.ctx.currentTime,.01)
  }
  scene(name,section=''){
    if(this.mode===name)return
    this.laugh.stop();this.mode=name;this.hot=false
    if(name==='silent')this.recordings?.silence()
    if(name!=='silent'&&name!=='play'){this.section=section;this.verse=1}
    this._mix()
  }
  // One voice for the local actor. Other guests and spectators stay silent.
  idleVoice(hero){
    if(!this.sfx||this.mode==='silent'||hero?.cast?.id!=='naiwa'||hero.idleMix<.9)return this.laugh.stop()
    hero.idleClock=this.laugh.play(this.ctx,this.fx,hero.idleTime,.54)
  }
  theme(id){
    if(this.act===id)return
    this.act=id;this.section='';this.verse=1;this.hot=false
    this._mix()
  }
  prepareMusic(){
    if(this.music&&this.musicVolume)this.recordings?.prime(trackFor('party','play',this.act))
  }
  urgent(on){if(this.hot!==!!on){this.hot=!!on;this._mix()}}
  part(name,verse=1){
    if(this.section===name&&this.verse===verse)return
    this.section=name;this.verse=verse;this._mix()
  }
  sync(t,bpm=DANCE_BPM){this.recordings?.sync(t,bpm)}
  play(name,{pan=0,far=0,pitch=1,gain=1}={}){
    const c=this.ctx,local=this.act==='mine'&&MINE_FX[name]
    name=ALIAS[name]||name
    if(!this.sfx||!c||c.state==='closed'||this.voices.size>=14||far>=1)return
    const now=c.currentTime,quiet=now-(this.last[name]??-9)
    if(quiet<(COOL[name]??.05))return
    const cue=local||TRACK_FX[name]||name,level=gain*(1-far)*(1-far*.4)
    const played=this.recordings?.cue(cue,level,pan,pitch)
    const sample=FALLBACK[name]||name
    if(!played&&!RECIPE[sample])return
    this.last[name]=now
    const dip=DUCK[name]
    const duration=played?CUES[cue][1]:this._sample(sample).duration
    if(dip&&far<.5){const d=this.duck.gain;d.cancelScheduledValues(now);d.setTargetAtTime(dip,now,.015);d.setTargetAtTime(1,now+min(1.3,duration*.55),.22)}
    if(played)return
    const src=c.createBufferSource(),g=c.createGain();src.buffer=this._sample(sample)
    src.playbackRate.value=pitch*(['click','count'].includes(name)?1:.94+random()*.12)
    g.gain.value=(LEVEL[name]??.4)*level;src.connect(g)
    let out=g
    if(pan&&c.createStereoPanner){out=c.createStereoPanner();out.pan.value=max(-.85,min(.85,pan));g.connect(out)}
    out.connect(this.fx);this.voices.add(src)
    src.onended=()=>{this.voices.delete(src);src.disconnect();g.disconnect();if(out!==g)out.disconnect()}
    src.start(now)
  }
  destroy(){
    this.laugh.stop()
    this._stopWarm()
    globalThis.document?.removeEventListener?.('visibilitychange',this._visibility)
    this.recordings?.destroy();this.recordings=null
    if(this.ctx&&this.ctx.state!=='closed')this.ctx.close().catch(()=>{})
    this.ctx=this.fx=this.song=this.duck=null;this.voices.clear()
    this.bank=Object.create(null);this.last=Object.create(null)
  }
}
export const SOUNDS=new Set([...Object.keys(RECIPE),...Object.keys(ALIAS),...Object.keys(TRACK_FX),...Object.keys(CUES)])
export const DANCE_BPM=118
export {RECIPE}
