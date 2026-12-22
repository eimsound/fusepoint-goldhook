import {ORE} from '../mine-field.js'
import {activeHook,winch,appraisal} from '../mine.js'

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
    node.hidden=false
    node.style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px) translate(-50%,-50%)'
    if(r)node.style.width=node.style.height=Math.round(r*2)+'px'
    else node.style.width=node.style.height=''
    return node
  }
  clear(){for(let i=this.used;i<this.pool.length;i++)this.pool[i].hidden=true}
  draw(scene,state,me,hit){
    this.used=0
    if(state.phase!=='play'){this.clear();return}
    const {scale,w}=scene.view,{mine}=state
    const point=o=>scene.screen(o.x,o.y)
    const [cartX,top]=scene.screen(me.x,0)
    const tag=this.pin('oreSelf',cartX,Math.max(top-4,scene.view.portrait?129:scene.view.h<530?48:84))
    if(!tag.textContent)tag.textContent='我'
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
      const n=this.pin('oreWake '+o.k,x,y,o.r*scale*(.48+.52*f))
      n.style.opacity=.45+.55*f
    }
    if(!mine.rush)for(const o of mine.ores){
      if(o.k!==mine.order||hit?.ore===o)continue
      const [x,y]=point(o),r=o.r*scale
      if(x>=0&&x<=w)this.pin('oreStar',x+.78*r,y-.75*r)
    }
    const h=activeHook(me.raw),timing=winch(me.raw,h)
    if(timing){
      const draw=me.hooks.find(q=>q.id===h.id)
      const [x,y]=point(draw)
      const ring=this.pin('orePull'+(timing.ready?' ready':''),x,y,Math.max(20,ORE[h.cargo.k].r*scale+7))
      ring.style.setProperty('--reel',360*(1-Math.max(0,Math.min(1,timing.remaining)))+'deg')
    }else if(hit?.ore){
      const o=hit.ore,price=appraisal(me.raw,hit),rock=price.k==='rock',steal=!!hit.holder
      const [x,y]=point(hit.lead||hit.holder?.f||o),r=Math.max(16,o.r*scale+5)
      const tone=rock?' stone':steal||hit.lead?' steal':''
      const ring=this.pin('oreLock'+tone,x,y,r)
      const label=this.pin('oreTag'+tone,Math.max(42,Math.min(w-42,x)),y+r+10)
      const value=rock?'原石 · 可敲':(steal?'截胡 ':hit.lead?'拦截 ':o.k==='rock'?'碎岩 ':'')+price.value+' 分'
      const text=x<0?'‹ '+value:x>w?value+' ›':value
      if(label.textContent!==text)label.textContent=text
      ring.style.opacity=label.style.opacity=me.fireCd>.08?.45:1
    }
    this.clear()
  }
}
