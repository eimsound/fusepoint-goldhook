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
    this.vec=new THREE.Vector3()
    this.order=[];this.paint=[];this.occupied=[]
  }
  begin(touch){
    const {w,h}=this.stage,k=Math.min(2,globalThis.devicePixelRatio||1)
    const x=Math.round(w*k),y=Math.round(h*k)
    if(this.canvas.width!==x||this.canvas.height!==y){
      this.canvas.width=x;this.canvas.height=y
    }
    this.touch=touch;this.w=w;this.h=h;this.c.setTransform(k,0,0,k,0,0)
    this.unit=clamp(Math.min(w*.00165,h*.0021),.84,1.26)
    this.c.clearRect(0,0,w,h)
    this.order.length=this.paint.length=this.occupied.length=0
    this.ceiling=h<490?65:w<610?91:87
    this.foot=h<490?14:22
  }
  project(q){
    const p=this.vec.set(q.x*(this.xScale||1),q.y||0,q.z).project(this.stage.camera)
    return {x:(.5+.5*p.x)*this.w,y:(.5-.5*p.y)*this.h,behind:p.z>1||p.z< -1}
  }
  label(pt,text,options={}){
    if(text!==''&&text!=null)this.order.push({pt,text:String(text),options})
  }
  block(x,y,w,h){this.occupied.push({x,y,w,h})}
  free(x,y,w,h){
    return !this.occupied.some(q=>Math.abs(x-q.x)<(w+q.w)*.5+2&&Math.abs(y-q.y)<(h+q.h)*.5+3)
  }
  draw(v){
    const {c,w,h}=this,u=this.unit
    for(const cb of this.paint){c.save();cb(c,this);c.restore()}
    const ceiling=this.ceiling,top=h<490?53:64
    this.block(w/2,ceiling/2,Math.min(w-20,h<490?220:365),ceiling)
    this.block(64,top/2,128,top);this.block(w-45,top/2,90,top)
    if(this.touch){
      const dy=h<490?72:85
      this.block(64,h-dy,132,dy*1.7)
      this.block(w-91,h-dy,185,dy*1.7)
    }else this.block(w/2,h-28,Math.min(438,w*.66),62)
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
      c.font=(o.weight||700)+' '+font+'px '+FONT
      const bw=Math.ceil(c.measureText(text).width)+font*1.22,bh=font*(o.bar==null?1.75:2.07)
      const left=9+bw/2,right=w-left,lower=h-this.foot-bh*.5
      const upper=(Math.abs(x-w/2)<Math.min(182,w/2-10)?ceiling:top)+bh*.5
      const out=projected.behind||x<left||x>right||y<upper-11||y>lower+8
      if(out&&!edge)continue
      const a=Math.atan2(y-h*.5,x-w*.5)+(projected.behind?Math.PI:0)
      const off=out&&edge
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
      if(!pick&&priority>=5){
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
      c.save()
      if(!off&&!o.fixed&&Math.hypot(tx-x,ty-y)>bh*.72&&o.leader!==false){
        stroke(c,[[tx,ty],[x,y]],'#11202f9c',2.5*u)
        dot(c,x,y,2.8*u,bg)
      }
      c.translate(Math.round(tx),Math.round(ty))
      if(off){
        c.save();c.rotate(a)
        c.translate(1/Math.max(Math.abs(Math.cos(a))/(bw*.47),Math.abs(Math.sin(a))/(bh*.46)),0)
        c.fillStyle=bg;c.beginPath();c.moveTo(-5*u,-7*u);c.lineTo(8*u,0);c.lineTo(-5*u,7*u);c.fill();c.restore()
      }
      box(c,-bw/2,-bh/2,bw,bh,bh*.41,bg)
      c.textAlign='center';c.textBaseline='middle';c.fillStyle=fg
      c.fillText(text,0,(o.bar==null?.05:-.13)*font)
      if(o.bar!=null){
        const width=bw-font*.94
        box(c,-width/2,bh*.23,width,3*u,1.5*u,'#ffffff47')
        box(c,-width/2,bh*.23,width*clamp(o.bar),3*u,1.5*u,o.color||AMBER)
      }
      c.restore()
    }
  }
}
