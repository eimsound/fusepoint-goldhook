import * as THREE from '../../../vendor/three.js'
import {clamp} from '../rules.js'
import {FONT,box,stroke,dot} from './sheets.js'

export const AMBER='#ffcf72',MINT='#88ead6',LIGHT='#fff4dc',PANEL='#142030eb',ROSE='#ff9a80'
export const TEAM=['#ff7058','#60b6ff'],SIDES=['朱雀','青鸟']
export const atY=(q,y)=>({x:q.x,z:q.z,y})
export const high=(q,y)=>atY(q,y+(q.y||0))

// A few instructions belong to the object, not to the scoreboard. Sort them
// once per frame, then avoid the local face, status clock, action buttons,
// joystick and existing labels. Perspective and pointer rays share a camera.
export class Overlay{
  constructor(canvas,stage){
    this.canvas=canvas;this.stage=stage;this.c=canvas.getContext('2d')
    this.vec=new THREE.Vector3();this.xScale=1
    this.order=[];this.paint=[];this.occupied=[];this.reserved=[]
    this.widths=new Map();this.commands=[];this.used=0
  }
  begin(touch,bounds){
    const {w,h}=this.stage,k=Math.min(2,globalThis.devicePixelRatio||1)
    const x=Math.round(w*k),y=Math.round(h*k)
    if(this.canvas.width!==x||this.canvas.height!==y||this.pixelRatio!==k){
      this.canvas.width=x;this.canvas.height=y;this.pixelRatio=k
      this.c.setTransform(k,0,0,k,0,0)
      this.invalid=true
    }
    this.touch=touch;this.w=w;this.h=h
    this.unit=clamp(Math.min(w*.00165,h*.0021),.84,1.26)
    this.order.length=this.paint.length=this.occupied.length=this.reserved.length=0
    this.ceiling=h<490?65:w<610?91:87
    this.foot=h<490?14:22
    this.measured=!!bounds?.length
    if(this.measured){
      this.ceiling=10
      for(const rect of bounds){
        this.occupied.push(rect)
        if(rect.y<h/2&&Math.abs(rect.x-w/2)<=rect.w/2)this.ceiling=Math.max(this.ceiling,rect.y+rect.h/2+4)
      }
    }
  }
  clear(force=false){
    if(force||this.used||this.dynamic)this.c.clearRect(0,0,this.w??this.canvas.width,this.h??this.canvas.height)
    this.used=0;this.dynamic=false
    if(force){
      this.pixelRatio=0;this.widths.clear()
      this.commands.length=this.order.length=this.paint.length=this.reserved.length=0
    }
  }
  project(q){
    const p=this.vec.set(q.x*(this.xScale||1),q.y||0,q.z).project(this.stage.camera)
    return {x:(.5+.5*p.x)*this.w,y:(.5-.5*p.y)*this.h,behind:p.z>1||p.z< -1}
  }
  label(pt,text,options={}){
    if(text!==''&&text!=null)this.order.push({pt,text:String(text),options})
  }
  pin(pt,dx=0,dy=-10){
    this.label(pt,'▾',{size:14,priority:9,leader:false,marker:true,dx,dy})
  }
  reserve(pt,r,height=r){this.reserved.push({pt,r,height})}
  block(x,y,w,h){this.occupied.push({x,y,w,h})}
  free(x,y,w,h){
    for(const q of this.occupied)if(Math.abs(x-q.x)<(w+q.w)*.5+2&&Math.abs(y-q.y)<(h+q.h)*.5+3)return false
    return true
  }
  draw(v){
    const {c,w,h}=this,u=this.unit
    const dynamic=this.paint.length>0
    let changed=this.invalid||dynamic||this.dynamic,count=0
    if(dynamic)c.clearRect(0,0,w,h)
    for(const cb of this.paint){c.save();cb(c,this);c.restore()}
    const ceiling=this.ceiling,top=this.measured?9:h<490?53:64
    if(!this.measured){
      this.block(w/2,ceiling/2,Math.min(w-20,h<490?220:365),ceiling)
      this.block(64,top/2,128,top);this.block(w-45,top/2,90,top)
      if(this.touch){
        const dy=h<490?72:85
        this.block(64,h-dy,132,dy*1.7)
        this.block(w-91,h-dy,185,dy*1.7)
      }else this.block(w/2,h-28,Math.min(210,w*.66),62)
    }
    // Keep the ball or kite itself clear even when it crosses the self tag.
    for(const {pt,r,height} of this.reserved){
      const pos=this.project(pt)
      if(pos.behind)continue
      const right=this.project({x:pt.x+r/this.xScale,y:pt.y,z:pt.z})
      const d=Math.abs(right.x-pos.x)*2
      this.block(pos.x,pos.y,d,d*height/r)
    }
    const actor=v.actors.get(v.p.id)
    if(v.s.phase==='play'&&actor?.group.visible&&!actor.hidePin){
      const pos=actor.at
      const q=this.project(high(pos,actor.height*.67)),feet=this.project(pos)
      if(!q.behind){
        const r=clamp(Math.abs(feet.y-q.y)*.8,14,56)
        this.block(q.x,(q.y+feet.y)*.5-r*.29,1.5*r,1.72*r)
      }
    }
    this.order.sort((a,b)=>(b.options.priority||0)-(a.options.priority||0))
    for(const {pt,text,options:o} of this.order){
      const projected=this.project(pt)
      const {edge,priority=0}=o
      let x=projected.x+(o.dx||0)*u,y=projected.y+(o.dy||0)*u
      const font=Math.round((o.size||13)*u)
      const face=(o.weight||700)+' '+font+'px ',key=face+text
      let bw=o.marker?font*1.2:this.widths.get(key)
      if(bw==null){
        c.font=face+FONT
        bw=Math.ceil(c.measureText(text).width)+font*1.22
        if(this.widths.size>=384)this.widths.clear()
        this.widths.set(key,bw)
      }
      const bh=font*(o.marker?1:o.bar==null?1.75:2.07)
      const left=9+bw/2,right=w-left,lower=h-this.foot-bh*.5
      const upper=(!this.measured&&Math.abs(x-w/2)<Math.min(182,w/2-10)?ceiling:top)+bh*.5
      const out=projected.behind||x<left||x>right||y<upper-11||y>lower+8
      if(out&&!edge)continue
      const off=out&&edge
      const a=off?Math.atan2(y-h*.5,x-w*.5)+(projected.behind?Math.PI:0):null
      if(off){
        const cx=w/2,cy=(upper+lower)/2
        const r=Math.min((cx-left)/Math.max(.001,Math.abs(Math.cos(a))),(cy-upper)/Math.max(.001,Math.abs(Math.sin(a))))
        x=cx+r*Math.cos(a);y=cy+r*Math.sin(a)
      }
      x=clamp(x,left,right);y=clamp(y,upper,lower)
      const shift=bh+4
      const trials=o.fixed?[[0,0]]:off?[[0,0],[0,-shift],[0,shift],[0,-shift*2],[-bw-2,0],[bw+2,0]]:
        [[0,0],[0,-shift],[0,shift],[-bw*.72,0],[bw*.72,0],[0,-shift*2],[0,shift*2]]
      let pick=null
      for(const [dx,dy] of trials){
        const tx=x+dx,ty=y+dy
        if(tx<left||tx>right||ty<top+bh/2||ty>lower)continue
        if(this.free(tx,ty,bw,bh)){pick=[tx,ty];break}
      }
      if(!pick&&!o.marker&&priority>=5){
        // Route important labels around the character and touch pads. A
        // single leader is preferable to stacking several labels on a face.
        const step=Math.max(15,bw*.56)
        for(let j=2;j<=4&&!pick;j++)for(let m=-j;m<=j&&!pick;m++){
          for(const sign of [-1,1]){
            const tx=clamp(x+step*m,left,right),ty=clamp(y+sign*(j-Math.abs(m))*shift,upper,lower)
            if(this.free(tx,ty,bw,bh)){pick=[tx,ty];break}
          }
        }
      }
      if(!pick&&!o.fixed&&priority<10)continue
      const [tx,ty]=pick||[x,y]
      this.block(tx,ty,bw,bh)
      const bg=o.bg||PANEL,fg=o.fg||LIGHT
      const lead=!off&&!o.fixed&&o.leader!==false&&Math.hypot(tx-x,ty-y)>bh*.72
      const lx=lead?Math.round(x):null,ly=lead?Math.round(y):null
      const px=Math.round(tx),py=Math.round(ty)
      const color=o.color||AMBER,bar=o.bar==null?null:Math.round((bw-font*.94)*clamp(o.bar)*this.pixelRatio)/this.pixelRatio
      const row=this.commands[count++]??={}
      const marker=!!o.marker
      if(row.text!==text||row.marker!==marker||row.face!==face||row.bg!==bg||row.fg!==fg||row.a!==a||
        row.px!==px||row.py!==py||row.lx!==lx||row.ly!==ly||row.bar!==bar||row.color!==color){
        Object.assign(row,{text,marker,face,bg,fg,a,px,py,lx,ly,bar,color,bw,bh,font})
        changed=true
      }
    }
    // Canvas display lists are expensive at device-pixel resolution. A static
    // board often keeps the very same visible pixels for hundreds of frames.
    // Project every frame, but only repaint if a displayed detail changed.
    if(!changed&&this.used===count)return
    this.dynamic=dynamic;this.invalid=false;this.used=count
    if(!dynamic)c.clearRect(0,0,w,h)
    for(let i=0;i<count;i++){
      const {text,marker,face,bg,fg,a,px,py,lx,ly,bar,color,bw,bh,font}=this.commands[i]
      c.save()
      if(marker){
        c.translate(px,py)
        c.beginPath();c.moveTo(-7*u,-4*u);c.lineTo(7*u,-4*u);c.lineTo(0,5*u);c.closePath()
        c.lineJoin='round';c.lineWidth=3*u;c.strokeStyle='#0e302e';c.stroke()
        c.fillStyle=MINT;c.fill();c.restore()
        continue
      }
      if(lx!=null){
        stroke(c,[[px,py],[lx,ly]],'#11202f9c',2.5*u)
        dot(c,lx,ly,2.8*u,bg)
      }
      c.translate(px,py)
      if(a!=null){
        c.save();c.rotate(a)
        c.translate(1/Math.max(Math.abs(Math.cos(a))/(bw*.47),Math.abs(Math.sin(a))/(bh*.46)),0)
        c.fillStyle=bg;c.beginPath();c.moveTo(-5*u,-7*u);c.lineTo(8*u,0);c.lineTo(-5*u,7*u);c.fill();c.restore()
      }
      box(c,-bw/2,-bh/2,bw,bh,bh*.41,bg)
      c.strokeStyle='#12192654';c.lineWidth=.83*u;c.stroke()
      c.font=face+FONT;c.textAlign='center';c.textBaseline='middle';c.fillStyle=fg
      c.fillText(text,0,(bar==null?.05:-.13)*font)
      if(bar!=null){
        const width=bw-font*.94
        box(c,-width/2,bh*.23,width,3*u,1.5*u,'#ffffff47')
        box(c,-width/2,bh*.23,bar,3*u,1.5*u,color)
      }
      c.restore()
    }
  }
}
