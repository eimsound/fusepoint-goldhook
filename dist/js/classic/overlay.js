// Text and pointers drawn on the flat canvas above the 3D scene: names, score
// pops, comic shouts, health bars and arrows to things outside the view.
import * as THREE from '../../vendor/three.js'
const FONT='"PingFang SC","Microsoft YaHei","Noto Sans SC",system-ui,sans-serif'
const TAU=Math.PI*2
export class Overlay{
  constructor(canvas,stage){this.canvas=canvas;this.stage=stage;this.c=canvas.getContext('2d');this.pops=[];this.cache=new Map();this.v=new THREE.Vector3()}
  begin(){
    const w=this.stage.w,h=this.stage.h,k=Math.min(2,globalThis.devicePixelRatio||1),W=Math.round(w*k),H=Math.round(h*k)
    if(this.canvas.width!==W||this.canvas.height!==H){this.canvas.width=W;this.canvas.height=H;this.cache.clear()}
    this.w=w;this.h=h;this.k=k;this.unit=Math.max(.8,Math.min(1.25,Math.min(w,h*1.2)/620))
    this.c.setTransform(1,0,0,1,0,0);this.c.clearRect(0,0,W,H);this.c.setTransform(k,0,0,k,0,0)
  }
  at(x,y,z){const v=this.v.set(x,y,z).project(this.stage.camera);return {x:(v.x*.5+.5)*this.w,y:(.5-v.y*.5)*this.h,out:v.z>1}}
  // Outlined text is costly to rasterise, so each string is drawn once and reused.
  text(str,x,y,{size=13,color='#fff',line='#2a0a0add',weight=800,scale=1,alpha=1,turn=0,chip}={}){
    const px=Math.round(size*this.unit),key=str+'|'+px+color+line+weight+(chip||'')
    let s=this.cache.get(key)
    if(!s){
      if(this.cache.size>=260)this.cache.delete(this.cache.keys().next().value)
      const cv=document.createElement('canvas'),c=cv.getContext('2d'),font=`${weight} ${px}px ${FONT}`;c.font=font
      const w=Math.ceil(c.measureText(str).width)+px*(chip?1.1:.7),h=Math.ceil(px*1.62);cv.width=w*this.k;cv.height=h*this.k
      c.scale(this.k,this.k);c.font=font;c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
      if(chip){c.fillStyle=chip;c.beginPath();c.roundRect(0,px*.06,w,h-px*.12,h/2);c.fill()}
      if(line){c.strokeStyle=line;c.lineWidth=Math.max(2.4,px*.24);c.strokeText(str,w/2,h/2)}
      c.fillStyle=color;c.fillText(str,w/2,h/2);s={cv,w,h};this.cache.set(key,s)
    }
    const c=this.c;c.save();c.globalAlpha=alpha;c.translate(x,y);if(turn)c.rotate(turn);if(scale!==1)c.scale(scale,scale)
    c.drawImage(s.cv,-s.w/2,-s.h/2,s.w,s.h);c.restore();return s
  }
  pop(str,x,y,z,o={}){if(this.pops.length>26)this.pops.shift();this.pops.push({str,x,y,z,age:0,life:o.life||1,rise:o.rise??46,turn:o.turn||0,size:o.size||17,color:o.color||'#ffe08a',line:o.line||'#5a0d08'})}
  bar(x,y,w,f,color){const c=this.c,h=5*this.unit;c.fillStyle='#160608c8';c.beginPath();c.roundRect(x-w/2-1.5,y-1.5,w+3,h+3,h);c.fill();c.fillStyle=color;c.beginPath();c.roundRect(x-w/2,y,Math.max(h*.6,w*f),h,h);c.fill()}
  // Pointer pinned to the rim of the screen. Skipped while the target is in view.
  arrow(t,pad){
    const s=this.at(t.x,t.y??.5,t.z),left=pad.left,right=this.w-pad.right,top=pad.top,bottom=this.h-pad.bottom
    if(!s.out&&s.x>left-14&&s.x<right+14&&s.y>top-20&&s.y<bottom+30)return
    const cx=this.w/2,cy=(top+bottom)/2;let dx=s.x-cx,dy=s.y-cy;if(s.out){dx=-dx;dy=-dy}
    const f=Math.min((dx>0?right-cx:cx-left)/Math.max(1,Math.abs(dx)),(dy>0?bottom-cy:cy-top)/Math.max(1,Math.abs(dy)))
    const x=cx+dx*f,y=cy+dy*f,a=Math.atan2(dy,dx),c=this.c,r=15*this.unit*(t.big?1.25:1),beat=1+.08*Math.sin(performance.now()/130)*(t.hot?2:1)
    c.save();c.translate(x,y);c.scale(beat,beat);c.fillStyle=t.color||'#ffc65a';c.strokeStyle='#2a0a0ae0';c.lineWidth=2.5
    c.beginPath();c.arc(0,0,r,a+.62,a-.62+TAU);c.lineTo(Math.cos(a)*r*1.65,Math.sin(a)*r*1.65);c.closePath();c.stroke();c.fill();c.restore()
    this.text(t.label||'',x,y,{size:t.label?.length>1?11:14,color:t.ink||'#3a0f0a',line:null,weight:900})
  }
  finish(dt){
    this.pops=this.pops.filter(p=>(p.age+=dt)<p.life)
    for(const p of this.pops){
      const s=this.at(p.x,p.y,p.z),f=p.age/p.life;if(s.out)continue
      const grow=f<.14?.4+f/.14*.85:1.25-.25*Math.min(1,(f-.14)/.14)
      this.text(p.str,s.x,s.y-p.rise*(1-(1-f)*(1-f)),{size:p.size,color:p.color,line:p.line,scale:grow,alpha:Math.min(1,(1-f)*3.2),turn:p.turn,weight:900})
    }
  }
  clear(){this.pops.length=0;this.c.setTransform(1,0,0,1,0,0);this.c.clearRect(0,0,this.canvas.width,this.canvas.height)}
}
