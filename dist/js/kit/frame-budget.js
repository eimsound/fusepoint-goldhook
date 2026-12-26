// Refresh is observed from displayed frame intervals. Never change the 30 Hz
// simulation or quantise an input to a particular display refresh rate.
export const SCALES=[1,1,.88,.75,.63,.52]
export class FrameBudget{
  constructor(){
    this.hz=60
    this.reset()
  }
  reset(){
    this.slow=this.fast=this.candidate=this.confirmed=this.level=0
    this.span=this.frames=this.short=this.ninety=this.sixty=0
  }
  sample(dt,auto){
    if(!(dt>0)||dt>.25||globalThis.document?.hidden)return this.level
    // A short callback after a long GC pause is not a new display clock.
    this.frames++
    this.span+=dt
    if(dt<.0098)this.short++
    if(Math.abs(dt-1/90)<.0026)this.ninety++
    if(Math.abs(dt-1/60)<.003)this.sixty++
    if(this.frames===12){
      const mean=this.span/12
      const next=this.short>=7?120:this.ninety>=10&&Math.abs(mean-1/90)<.00084?90:
        this.sixty>=10&&Math.abs(mean-1/60)<.0013?60:0
      // A sustained 120→90/60 Hz transition (battery saver, monitor change)
      // needs a lower target, not a smaller framebuffer. Require several
      // coherent windows; mixed short and dropped intervals still count.
      if(next&&next<this.hz){
        this.confirmed=this.candidate===next?this.confirmed+1:1
        this.candidate=next
      }else this.candidate=this.confirmed=0
      if(next>this.hz||this.confirmed>=4){
        this.hz=next
        this.fast=this.slow=this.candidate=this.confirmed=0
      }
      this.span=this.frames=this.short=this.ninety=this.sixty=0
    }
    if(!auto||this.candidate)return this.level
    const load=dt*this.hz,high=this.hz>60
    dt=Math.min(dt,.08)
    this.slow=Math.max(0,this.slow+(load>1.25?dt:-dt*(high?.21:.65)))
    this.fast=load<1.17?this.fast+dt:Math.max(0,this.fast-dt*4)
    // A short run of misses can shed decoration while preserving native
    // pixels. Require longer pressure before reallocating any buffers.
    const threshold=high?(this.level===0?.24:.55):1.2
    if(this.slow>threshold&&this.level<SCALES.length-1)this.level++
    else if(this.fast>7&&this.level>0)this.level--
    else return this.level
    this.slow=this.fast=0
    return this.level
  }
}
