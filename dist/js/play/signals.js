// The HUD has one place for attention requests. Fast-changing measurements
// belong to the scoreboard, the player marker or the action itself. Nothing
// queues behind a warning: once its source is gone it must never replay.
const label={danger:'应对',task:'限时',event:'事件'}
const clamp=x=>Math.max(0,Math.min(1,x))
export const danger=(id,text,time,ratio)=>({id,kind:'danger',text,time,ratio})
export const task=(id,text,time,ratio)=>({id,kind:'task',text,time,ratio})
export const special=(id,text)=>({id,kind:'event',text})

export class SignalPolicy{
  constructor(){this.clear()}
  clear(){
    this.visible=null;this.since=-Infinity;this.lastSeen=-Infinity
    this.notice=null;this.nextNotice=0
  }
  announce(t,event){
    if(!event||t<this.nextNotice||this.visible&&this.visible.kind!=='event')return
    this.notice={event,until:t+2.3}
    this.nextNotice=t+6
  }
  read(t,live){
    const old=this.visible
    if(live)this.notice=null
    const incoming=live||(t<this.notice?.until?this.notice.event:null)
    if(!incoming){
      // Only debounce proximity warnings. Do not extend a real deadline.
      if(old?.kind==='danger'&&old.time==null&&old.ratio==null&&t-this.lastSeen<.18)return old
      this.visible=null
      return null
    }
    if(old?.id!==incoming.id){
      if(old&&incoming.kind==='event'&&old.kind===incoming.kind&&t-this.since<.65)return old
      this.since=t
    }
    this.lastSeen=t
    this.visible=incoming
    return incoming
  }
}

export class SignalRail extends SignalPolicy{
  constructor(root){
    super()
    const el=this.el=document.createElement('div')
    el.className='signal';el.hidden=true
    el.innerHTML='<b></b><strong></strong><time></time><i hidden></i>'
    this.parts=el.children
    root.append(el)
  }
  paint(t,live){
    const item=this.read(t,live),el=this.el
    el.hidden=!item
    if(!item)return
    const [tag,name,clock,bar]=this.parts
    if(el.dataset.kind!==item.kind){el.dataset.kind=item.kind;tag.textContent=label[item.kind]}
    if(name.textContent!==item.text)name.textContent=item.text
    const time=item.time==null?'':item.time
    if(clock.textContent!==time)clock.textContent=time
    clock.hidden=!time
    bar.hidden=item.ratio==null
    if(!bar.hidden)bar.style.transform='scaleX('+clamp(item.ratio).toFixed(3)+')'
  }
}

// Lime's small progress meter, adapted to the DOM and a batched frame loop.
export function meter(el,fraction,color){
  const active=Number.isFinite(fraction)
  el.hidden=!active
  if(!active)return
  const share=clamp(fraction)
  const fill=el.firstElementChild
  fill.style.transform='scaleX('+share.toFixed(3)+')'
  el.style.setProperty('--k',color)
  el.setAttribute('aria-valuenow',String(Math.round(share*100)))
}
