// Score pops and shouts. Plain text above the canvas stays sharp at any size
// and costs no textures.
const FONT='900 1em "DIN Alternate","PingFang SC","Microsoft YaHei",sans-serif'
const TONE={score:['#ffe08a','#5a2406'],gold:['#ffd257','#5a1a06'],hot:['#ff8a3a','#4a0c06'],sad:['#9fd4ff','#0d2140'],name:['#f6efe0','#1d120c'],me:['#ffd257','#3a1606']}
export class Labels{
  constructor(canvas){
    const doc=canvas.ownerDocument;this.root=doc.createElement('div');this.root.style.cssText='position:absolute;inset:0;overflow:hidden;pointer-events:none;contain:strict';this.root.setAttribute('aria-hidden','true');canvas.after(this.root);this.list=[];this.tags=new Map();this.free=[]
  }
  node(text,tone,size){
    const e=this.free.pop()||this.root.ownerDocument.createElement('div'),[c,s]=TONE[tone]
    e.style.cssText=`position:absolute;left:0;top:0;white-space:nowrap;font:${FONT};font-size:${size}px;line-height:1;color:${c};-webkit-text-stroke:${Math.max(2.5,size*.2)}px ${s};paint-order:stroke fill;will-change:transform,opacity`
    e.textContent=text;this.root.append(e);return e
  }
  show(text,x,y,{tone='gold',life=.8,size=18,rise=28,follow}={}){
    if(this.list.length>=4)this.drop(this.list.shift());const o={e:this.node(text,tone,size),x,y,life,rise,follow,age:0,tilt:0};this.list.push(o);return o
  }
  score(n,x,y){
    if(!Number.isFinite(n))return
    const old=this.list.find(o=>o.sum!==undefined&&o.age<.24);if(old){old.sum+=n;old.e.textContent='+'+old.sum;old.w=null;old.age=Math.min(old.age,.06);return}
    this.show('+'+n,x+42,y,{tone:'score',size:n>=29?23:n>9?20:17,life:.68,rise:27}).sum=n
  }
  names(list,alpha=1){
    const keep=new Set();for(const p of list||[]){keep.add(p.id);let o=this.tags.get(p.id);if(!o){o={e:this.node(p.name,p.own?'me':'name',12)};this.tags.set(p.id,o)}Object.assign(o,{x:p.x,alpha})}
    for(const [id,o] of this.tags)if(!keep.has(id)){this.drop(o);this.tags.delete(id)}
  }
  drop(o){o.e.remove();this.free.push(o.e)}
  update(dt,screen,view,reticle){
    this.list=this.list.filter(o=>{
      o.age+=dt;const f=o.age/o.life;if(f>=1){this.drop(o);return false}
      const [x,y]=screen(o.follow?.()??o.x,o.y),pop=o.age<.12?.4+o.age/.12*.85:1+.25*Math.max(0,1-(o.age-.12)/.1),w=(o.w??=o.e.offsetWidth)/2,cx=Math.min(view.w-w-6,Math.max(w+6,x))
      let cy=Math.max(12,y-o.rise*(1-(1-f)*(1-f)))
      // A label born at the claw must not sit across the quick-reel notch.
      if(reticle&&Math.abs(cx-reticle.x)<reticle.r+w*pop&&Math.abs(cy-reticle.y)<reticle.r+14)
        cy=reticle.y-reticle.r-17
      o.e.style.transform=`translate(${cx}px,${cy}px) translate(-50%,-50%) rotate(${o.tilt*(1-f)}deg) scale(${pop})`;o.e.style.opacity=Math.min(1,(1-f)*3);return true
    })
    // Neighbours stand close together, so alternate the height of their names.
    let i=0;for(const o of [...this.tags.values()].sort((a,b)=>a.x-b.x)){const [x,y]=screen(o.x,4);o.e.style.transform=`translate(${x}px,${y-8-(i++%2)*(view.scale<.9?15:0)}px) translate(-50%,-100%)`;o.e.style.opacity=o.alpha}
  }
  clear(){for(const o of this.list)this.drop(o);this.list.length=0;this.names(null)}
  dispose(){this.root.remove()}
}
