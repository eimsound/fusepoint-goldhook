// Count completed draws only. A loading frame, a held shader warm-up and a
// callback in a hidden tab do not present new game art.
export class FrameMeter{
  constructor(){
    this.samples=new Float32Array(256)
    this.owner=globalThis.document
    this.onVisibility=()=>this.reset()
    this.owner?.addEventListener?.('visibilitychange',this.onVisibility)
    this.reset()
  }
  reset(){
    this.before=this.prev=undefined;this.start=this.n=0
    if(this.el)this.el.hidden=true
  }
  record(now,painted){
    if(this.owner?.hidden){this.reset();return false}
    if(!(painted>0)||painted===this.before)return false
    this.before=painted
    if(now===this.prev)return false
    if(this.prev==null||now<this.prev){this.n=0;this.start=this.prev=now;return false}
    const dt=now-this.prev
    this.prev=now
    this.samples[this.n++]=dt
    const span=now-this.start
    if(span<1000&&this.n<this.samples.length)return false
    this.fps=Math.round(this.n*1000/span)
    const view=this.samples.subarray(0,this.n)
    view.sort()
    this.p95=view[Math.ceil(this.n*.95)-1]
    this.start=now;this.n=0
    return true
  }
  show(){
    if(!this.el){
      const el=this.el=document.createElement('div')
      el.id='fpsMeter'
      this.rate=document.createTextNode('')
      this.timing=document.createElement('span')
      el.append(this.rate,this.timing)
      el.setAttribute('aria-hidden','true')
      document.getElementById('battle').append(el)
    }
    this.el.hidden=false
    const rate=`${this.fps} FPS`,timing=` · P95 ${this.p95.toFixed(1)} ms`
    if(this.rate.data!==rate)this.rate.data=rate
    if(this.timing.textContent!==timing)this.timing.textContent=timing
  }
  dispose(){
    this.owner?.removeEventListener?.('visibilitychange',this.onVisibility)
    this.el?.remove();this.el=null
  }
}
export function dropMeter(battle){
  battle.frameMeter?.dispose()
  battle.frameMeter=null
}
export function drawn(battle,stage,now){
  if(!battle.prefs?.fps||battle.phase!=='play'||!battle.active||battle.paused||!stage){
    if(battle.frameMeter)dropMeter(battle)
    return
  }
  const meter=battle.frameMeter??=new FrameMeter()
  if(meter.record(now??performance.now(),stage.painted))meter.show()
}
