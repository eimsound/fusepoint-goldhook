// Gemini instrumentals and short recorded effects. See docs/audio-sources.md.
// Neither the hosted games nor the offline builds use an external media CDN.
import {CUES} from './recording-cues.js'

export const TRACKS={
  festival:'灯笼开席',briefing:'零点集结',lanterns:'金钩夜市',gallop:'末班快跑',
  mischief:'谁动了筷子',beat:'鼓楼开跳',chase:'年兽出巷',daybreak:'桥边春风',
  kitchen:'热锅开张',finale:'满堂彩'
}
// The relay can host both standalone games. The page alone cannot select
// the track, especially when an FPS round must be silent.
export const PLAY_MUSIC={
  market:'lanterns',dumpling:'kitchen',rush:'gallop',dance:'beat',nian:'chase',
  loot:'lanterns',bomb:'mischief',ball:'gallop',boss:'chase',zone:'briefing',race:'gallop',rhythm:'beat',
  fuse:null,mine:'lanterns',
  album:'daybreak',minds:'mischief',mime:'mischief',thread:'lanterns',seats:'kitchen',
  carry:'kitchen',lion:'gallop',kite:'daybreak',boat:'festival',snowball:'gallop',
  fog:'mischief',couplet:'daybreak',shadow:'lanterns',weigh:'mischief',print:'daybreak',
  kitchen:'kitchen',leaks:'chase',tracks:'gallop',lids:'kitchen',lamps:'daybreak',
  ink:'festival',volley:'gallop',curling:'lanterns',bridge:'mischief',dragon:'chase',
  auction:'mischief',harvest:'mischief',gifts:'festival',stalls:'kitchen',windows:'daybreak'
}
export function trackFor(page,mode,act=page){
  if(mode==='silent')return null
  if(mode==='result')return 'finale'
  if(mode==='play'&&Object.hasOwn(PLAY_MUSIC,act))return PLAY_MUSIC[act]
  const game=mode==='menu'?page:act||page
  return game==='fuse'?'briefing':game==='mine'?'mischief':'festival'
}
// The menu's preview list is also the offline pack manifest. Keep the
// default menu track first, regardless of which games the page hosts.
export function playlistFor(page){
  if(page==='party')return Object.keys(TRACKS)
  const acts=page==='feast'?['market','dumpling','rush','dance','nian']:[page]
  return [...new Set([trackFor(page,'menu'),...acts.map(id=>PLAY_MUSIC[id]),'finale'].filter(Boolean))]
}

const loopSeconds={beat:64}
// The quiet plucked interlude of the same finale, before the brass returns.
const retry={offset:6.974,length:5.25,fade:.35}
const stages={dark:.16,lit:0,vote:.44,tally:0,load:0,fly:.12,cheer:.82}
const levels={click:.33,back:.26,toggle:.22,glass:.22,drop:.29,paper:.36,stamp:.4,change:.43,
  pot:.22,latch:.55,clack:.48,ring:.51,cloth:.44,block:.34,stick:.27,tom:.37,drum:.5,
  bronze:.18,gong:.22,roll:.32,coin:.37,cheer:.3,camera:.52,splash:.31,water:.28,
  crack:.38,train:.16,chain:.49,bell:.20,qin:.26,zither:.25,parade:.24,coreTick:.39,coreAlert:.52}
const gaps={parade:6,train:1.5,cheer:1.6,gong:.55,roll:.7,pot:.16,bell:.21,bronze:.32,water:.18,splash:.12,coin:.075}
const wrap=(n,span)=>((n%span)+span)%span
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))

async function readClip(id,signal){
  if(typeof GAME_AUDIO!=='undefined'){
    const data=GAME_AUDIO[id]
    if(!data)throw Error('缺少内置录音 '+id)
    if(Uint8Array.fromBase64)return Uint8Array.fromBase64(data).buffer
    const bin=atob(data),bytes=new Uint8Array(bin.length)
    for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i)
    return bytes.buffer
  }
  const res=await fetch('audio/recordings/'+id+'.mp3',{signal})
  if(!res.ok)throw Error('读取录音 '+id+' 失败 '+res.status)
  return res.arrayBuffer()
}
export async function decodeClip(ctx,id,signal){
  const bytes=await readClip(id,signal)
  if(signal.aborted)return
  return ctx.decodeAudioData(bytes)
}

// One soundtrack and one small shared effect reel per AudioContext. WebAudio's
// sample clock drives loops even when rendering stutters. The clocked tracks
// have a precise loop end independent of MP3 encoder padding.
export class Recordings{
  constructor(ctx,bus,fx,load=decodeClip){
    this.ctx=ctx;this.bus=bus;this.fx=fx;this.load=load
    this.voices=new Set();this.last=new Map();this.positions=new Map()
    this.level=0;this.rate=1;this.id=null;this.active=null;this.dead=false
    this.loadEffects()
  }
  async get(id,signal){
    try{return await this.load(this.ctx,id,signal)}
    catch(e){if(!signal.aborted)console.warn('录音加载失败',id,e)}
  }
  loadEffects(){
    const request=this.effectsRequest=new AbortController()
    this.get('cues',request.signal).then(buffer=>{
      if(this.dead)return
      this.reel=buffer;this.effectsRequest=null
      this.retryAt=this.ctx.currentTime+10
    })
  }
  // Decode under the intro poster so the first drum lands on the first
  // playable frame. An unfinished decode can be adopted by mix().
  prime(id){
    if(!id||this.dead||id===this.id||this.spare?.id===id)return
    this.spare?.request?.abort()
    const request=new AbortController(),ready=this.get(id,request.signal)
    const entry=this.spare={id,request,ready}
    ready.then(buffer=>{
      if(this.spare===entry)this.spare=buffer?{id,buffer}:null
    })
  }
  mix(id,level,section='',hot=false){
    if(this.dead)return
    const c=this.ctx,now=c.currentTime
    const factor=id==='beat'?(stages[section]??1):hot?1.11:1
    this.level=level*factor
    if(id===this.id){
      this.active?.gain.gain.setTargetAtTime(this.level,now,section==='lit'?.014:.07)
      return
    }
    this.pending?.abort();this.pending=null
    const outgoing=this.active,next=this.spare?.id===id?this.spare:null
    this.fade(id ? .19 : .055)
    this.id=id;this.origin=null;this.rate=1
    this.shortEnding=id==='finale'&&section==='retry'
    if(outgoing||next||!id){
      if(!next)this.spare?.request?.abort()
      this.spare=outgoing?{id:outgoing.id,buffer:outgoing.src.buffer}:null
    }
    if(!id)return
    const request=this.pending=next?.request||new AbortController()
    const start=buffer=>{
      if(request.signal.aborted||this.dead)return
      this.pending=null
      if(!buffer){this.id=null;return}
      this.start(buffer)
    }
    // A single spare buffer saves repeated decodes between rounds. Drop the
    // previous one before decoding a third piece, especially on phones.
    if(next?.buffer)start(next.buffer)
    else (next?.ready||this.get(id,request.signal)).then(start)
  }
  start(buffer,correcting=false){
    const c=this.ctx,id=this.id,src=c.createBufferSource(),gain=c.createGain()
    src.buffer=buffer
    const duration=loopSeconds[id]||buffer.duration
    src.loop=id!=='finale'
    if(src.loop)src.loopEnd=duration
    src.playbackRate.value=this.rate
    const at=c.currentTime+.012
    const offset=this.shortEnding?retry.offset:this.origin!=null?wrap((at-this.origin)*this.rate,duration):
      loopSeconds[id]||!src.loop?0:this.positions.get(id)||0
    gain.gain.setValueAtTime(0,at)
    const rise=this.shortEnding?.045:correcting?.035:loopSeconds[id]?.012:.24
    gain.gain.linearRampToValueAtTime(this.level,at+rise)
    src.connect(gain);gain.connect(this.bus)
    const voice=this.active={id,src,gain,at,offset,duration,rate:this.rate}
    src.onended=()=>{
      src.disconnect();gain.disconnect()
      if(this.active===voice)this.active=null
    }
    if(this.shortEnding){
      gain.gain.setValueAtTime(this.level,at+retry.length-retry.fade)
      gain.gain.linearRampToValueAtTime(0,at+retry.length)
      src.start(at,offset,retry.length)
    }else src.start(at,offset)
  }
  fade(seconds,keep=true){
    const v=this.active
    if(!v)return
    this.active=null
    const now=this.ctx.currentTime,g=v.gain.gain
    if(keep){
      this.positions.set(v.id,wrap(v.offset+Math.max(0,now-v.at)*v.rate,v.duration))
    }
    if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(now)
    else g.cancelScheduledValues(now)
    g.setTargetAtTime(0,now,seconds/5)
    v.src.stop(now+seconds)
  }
  sync(t,bpm){
    const v=this.active,c=this.ctx
    if(!loopSeconds[this.id]||!Number.isFinite(t)||!(bpm>0))return
    // Estimate the source time heard at the current game frame. Ignore
    // normal snapshot jitter. Seek on a tempo change, pause or large stall.
    const observed=c.currentTime-t-(c.outputLatency||0),rate=bpm/120
    const reset=this.origin==null||rate!==this.rate||Math.abs(observed-this.origin)>.16
    this.origin=reset?observed:this.origin+(observed-this.origin)*(observed<this.origin?.38:.015)
    this.rate=rate
    if(!v)return
    const err=wrap((v.at-this.origin)*rate-v.offset+v.duration/2,v.duration)-v.duration/2
    if(v.rate===rate&&Math.abs(err)<.082)return
    this.fade(.035,false)
    this.start(v.src.buffer,true)
  }
  // Spatial sounds have their own distance filters and per-player limits.
  // Let them read a slice without duplicating PCM or applying a global gate.
  segment(name){
    if(this.dead||!this.reel||!Object.hasOwn(CUES,name))return null
    const [offset,length]=CUES[name]
    return {reel:this.reel,offset,length}
  }
  cue(name,gain=1,pan=0,speed=1){
    if(this.dead||!Object.hasOwn(CUES,name))return false
    const c=this.ctx,now=c.currentTime
    if(!this.reel){
      if(!this.effectsRequest&&now>=this.retryAt)this.loadEffects()
      return false
    }
    if(gain<=0||c.state!=='running'||this.voices.size>=14||now-(this.last.get(name)??-99)<(gaps[name]??.045))return true
    this.last.set(name,now)
    const [offset,length]=CUES[name],src=c.createBufferSource(),g=c.createGain()
    src.buffer=this.reel;src.playbackRate.value=clamp(speed,.7,1.35)
    g.gain.value=(levels[name]??.35)*clamp(gain,0,1.65)
    src.connect(g)
    let out=g
    if(pan&&c.createStereoPanner){out=c.createStereoPanner();out.pan.value=clamp(pan,-.9,.9);g.connect(out)}
    out.connect(this.fx)
    this.voices.add(src)
    src.onended=()=>{this.voices.delete(src);src.disconnect();g.disconnect();if(out!==g)out.disconnect()}
    src.start(now,offset,length)
    return true
  }
  silence(){
    for(const src of this.voices)src.stop()
    this.voices.clear();this.last.clear()
  }
  destroy(){
    this.dead=true;this.pending?.abort();this.effectsRequest?.abort();this.spare?.request?.abort()
    this.fade(.02,false);this.silence();this.reel=this.spare=null
  }
}
