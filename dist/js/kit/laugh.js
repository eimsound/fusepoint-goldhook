// The MP3 includes the pauses of one eight-second idle. Its offsets are pose
// time, so late decoding, seeking and resuming never queue an extra laugh.
async function loadLaugh(ctx){
  if(typeof NAIWA_LAUGH==='string'){
    const data=Uint8Array.from(atob(NAIWA_LAUGH),c=>c.charCodeAt(0))
    return ctx.decodeAudioData(data.buffer)
  }
  const response=await fetch('audio/naiwa-laugh.mp3')
  if(!response.ok)throw Error('Laugh audio: '+response.status)
  return ctx.decodeAudioData(await response.arrayBuffer())
}

export class LaughTrack{
  prepare(ctx){
    if(!ctx?.decodeAudioData||this.ctx===ctx)return
    this.stop()
    this.ctx=ctx
    this.clip=null
    loadLaugh(ctx).then(clip=>{
      if(this.ctx===ctx)this.clip=clip
    }).catch(err=>console.warn('奶娃笑声音轨加载失败',err))
  }
  play(ctx,out,seconds,level){
    if(!ctx||ctx.state!=='running'||!out||globalThis.document?.hidden)return this.stop()
    this.prepare(ctx)
    // A slow renderer clamps its frame delta. Follow the running audio clock
    // instead of constantly restarting a syllable at the clamped pose time.
    if(this.source)return this.clock
    if(!this.clip||seconds>=this.clip.duration-.05)return
    const now=ctx.currentTime
    const source=ctx.createBufferSource(),gain=ctx.createGain()
    source.buffer=this.clip
    gain.gain.setValueAtTime(0,now)
    gain.gain.linearRampToValueAtTime(level,now+.012)
    source.connect(gain)
    gain.connect(out)
    source.onended=()=>{
      source.disconnect();gain.disconnect()
      if(this.source===source)this.source=null
    }
    this.clock=()=>this.source===source?ctx.currentTime-now+seconds:undefined
    this.source=source
    this.gain=gain
    source.start(now,seconds)
    return this.clock
  }
  stop(){
    if(!this.source)return
    const now=this.ctx.currentTime
    this.gain.gain.cancelScheduledValues(now)
    this.gain.gain.setTargetAtTime(0,now,.005)
    this.source.stop(now+.025)
    this.source=null
  }
}
