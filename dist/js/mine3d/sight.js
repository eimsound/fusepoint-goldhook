import {ORE,grabRadius} from '../mine-field.js'
import {activeHook,winch,appraisal,WINCH,TAP_WINDOW} from '../mine.js'
import {hookPoint} from './space.js'

// Small screen-space markers stay sharp on the low graphics preset. Pool by
// role, not by ore id, so even a long playlist bounds the number of nodes.
export class Sight{
  constructor(root){
    this.root=root
    this.pool=[]
    this.used=0
  }
  pin(kind,x,y,r){
    let node=this.pool[this.used++]
    if(!node){
      node=this.root.ownerDocument.createElement('div')
      this.root.prepend(node)
      this.pool.push(node)
    }
    if(node.className!==kind){node.className=kind;node.textContent='';node.style.opacity=''}
    if(node.hidden)node.hidden=false
    // Most pips do not move between snapshots. Keep the pin's compositor
    // transform until a real subpixel movement or a camera pan changes it.
    const px=Math.round(x*8)/8,py=Math.round(y*8)/8,size=r?Math.round(r*2):0
    if(node.oreX!==px||node.oreY!==py){
      node.style.transform='translate('+px+'px,'+py+'px) translate(-50%,-50%)'
      node.oreX=px;node.oreY=py
    }
    if(node.oreSize!==size){
      node.style.width=node.style.height=size?size+'px':''
      node.oreSize=size
    }
    return node
  }
  clear(){for(let i=this.used;i<this.pool.length;i++)if(!this.pool[i].hidden)this.pool[i].hidden=true}
  draw(scene,state,me,hit){
    this.used=0;this.reticle=null
    if(state.phase!=='play'){this.clear();return}
    const {scale,w}=scene.view,{mine}=state
    const point=o=>scene.screen(o.x,o.y)
    const [cartX,top]=scene.screen(me.x,0)
    const tag=this.pin('oreSelf',cartX,Math.max(top-4,scene.view.portrait?129:scene.view.h<530?48:84))
    const self=me.raw.steady?'稳钩':'我'
    if(tag.textContent!==self)tag.textContent=self
    const scout=mine.ores.find(o=>o.k==='koi')
    if(scout&&hit?.ore!==scout){
      const [x,y]=point(scout),dir=scout.dir
      const price=this.pin('oreScout',x+dir*(scout.r*scale+16),y)
      const label=dir===1?'44 ›':'‹ 44'
      if(price.textContent!==label)price.textContent=label
    }
    for(const o of mine.pending||[]){
      const [x,y]=point(o)
      if(x<-40||x>w+40)continue
      const f=Math.max(0,Math.min(1,1+state.t-o.at))
      // A cast can postpone this spawn. It stays hollow until an ore
      // actually enters mine.ores, even after the nominal due time.
      const n=this.pin('oreWake '+o.k,x,y,o.r*scale)
      n.style.opacity=.27+.32*f
    }
    if(!mine.rush)for(const o of mine.ores){
      if(o.k!==mine.order||hit?.ore===o)continue
      const [x,y]=point(o),r=o.r*scale
      if(x>=0&&x<=w)this.pin('oreStar',x+.78*r,y-.75*r)
    }
    const h=activeHook(me.raw),timing=winch(me.raw,h)
    if(timing){
      const draw=me.hooks.find(q=>q.id===h.id)
      const [x,y]=point(hookPoint(me,draw))
      const radius=Math.max(19,ORE[h.cargo.k].r*scale+7)
      this.reticle={x,y,r:radius+7}
      const ring=this.pin('orePull'+(timing.ready?' ready':timing.remaining<WINCH.exit?' late':''),x,y,radius)
      if(!ring.winch){
        ring.style.setProperty('--enter',100*(1-WINCH.enter)+'%')
        ring.style.setProperty('--exit',100*(1-WINCH.exit)+'%')
        ring.winch=true
      }
      if(ring.remaining!==timing.remaining){
        ring.style.setProperty('--reel',360*(1-Math.max(0,Math.min(1,timing.remaining)))+'deg')
        ring.remaining=timing.remaining
      }
    }else if(hit?.ore){
      const o=hit.ore,price=appraisal(me.raw,hit),rock=price.k==='rock',steal=!!hit.holder
      const [x,y]=point(hit.lead||hit.holder?.f||o),r=grabRadius(me.raw,o)*scale
      const tone=rock?' stone':steal?' steal':hit.lead?' lead':''
      this.reticle={x,y,r:r+4}
      const steady=me.raw.steady&&me.fireCd<=TAP_WINDOW
      const ring=this.pin('oreLock'+tone+(steady?' braked':''),x,y,r)
      const label=this.pin('oreTag'+tone,Math.max(42,Math.min(w-42,x)),y+r+14>scene.view.h-19?y-r-14:y+r+14)
      const value=rock?'原石 · 可敲':(steal?'截胡 ':hit.lead?'拦截 ':o.k==='rock'?'碎岩 ':me.raw.mark===o.k?'专属 ':'')+price.value+' 分'
      const text=x<0?'‹ '+value:x>w?value+' ›':value
      if(label.textContent!==text)label.textContent=text
      ring.style.opacity=label.style.opacity=me.fireCd>TAP_WINDOW?.42:1
    }
    this.clear()
  }
}
