// Side-on underground extraction. The machinery and mineral meshes are
// rasterized into a shared cache; moving cables and light stay in world space.
import {RAIL} from './mine.js'
import {sprite,seeded} from './mine-models.js'

const {max,min,sin,cos,hypot,abs,PI}=Math
const clamp=(v,lo,hi)=>min(hi,max(v,lo))
const AMBER='#ffc266'
let plate
function backdrop(){
  if(globalThis.mineBackdrop)return globalThis.mineBackdrop
  if(!plate&&typeof Image!=='undefined'){
    plate=new Image()
    plate.src='assets/rockface.jpg'
  }
  return plate?.complete&&plate.naturalWidth?plate:null
}
function move(c,x,y,r=0,z=1){
  c.save();c.translate(x,y)
  if(r)c.rotate(r)
  if(z!==1)c.scale(z,z)
}
function gradient(g,...stops){
  for(let j=0;j<stops.length;j++)g.addColorStop(j/(stops.length-1),stops[j])
  return g
}
function fill(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function line(c,x,y,u,v,w,col){
  c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
function halo(c,x,y,r,color,falloff=1){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color)
  if(falloff<1)g.addColorStop(falloff,color.slice(0,7)+'1e')
  g.addColorStop(1,color.slice(0,7)+'00')
  fill(c,x-r,y-r,2*r,2*r,g)
}
function object(c,key,index,x=0,y=0){
  const s=sprite(key,index)
  c.drawImage(s.canvas,x-s.width*.5,y-s.height*.5,s.width,s.height)
}
function surface(w,h,d){
  const cv=document.createElement('canvas')
  cv.width=Math.ceil(w*d);cv.height=Math.ceil(h*d)
  const c=cv.getContext('2d')
  c.scale(d,d)
  return {cv,c}
}
function beam(c,x,y,angle,reach,width,opacity,hot){
  move(c,x,y,angle)
  c.globalAlpha*=opacity
  const g=gradient(c.createLinearGradient(0,0,0,reach),hot?'#ffd596b0':'#fff4d6b5',hot?'#f3b76a28':'#eadfc92a','#efd6b000')
  // Narrow bulbs produce several overlapping penumbras, brightest at centre.
  for(let i=0;i<4;i++){
    const extent=width*(1.13-.14*i)
    c.fillStyle=g;c.beginPath();c.moveTo(-6,0);c.lineTo(-extent,reach)
    c.lineTo(extent,reach);c.lineTo(6,0);c.closePath();c.fill()
  }
  c.restore()
}
function pit(c,img,left,top,width,height){
  const random=seeded(7195)
  fill(c,left,top,width,height,'#151618')
  if(img){
    const d=max(width/img.width,height/img.height)
    const w=img.width*d,h=img.height*d
    c.drawImage(img,left+(width-w)*.5,top+(height-h)*.5,w,h)
  }
  const shade=gradient(c.createLinearGradient(0,top,0,top+height),'#040509ba','#05090e4d','#0d0f143c','#10101330','#0506096e','#000002c6')
  fill(c,left,top,width,height,shade)
  // Conduits and an I-beam gantry. Background details stay away from targets.
  for(let x=600-160*Math.ceil(width/320);x<left+width+80;x+=160){
    for(let j=0;j<3;j++){
      const y=11+j*3
      const low=y+26+random()*54
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+80,low,x+161,y)
      c.lineWidth=j===0?4:2;c.strokeStyle='#080909e4';c.stroke()
      c.lineWidth=.75;c.strokeStyle='#98847066';c.stroke()
    }
    fill(c,x-2,top,4,23-top,'#0a0a0a')
  }
  const shade2=gradient(c.createLinearGradient(0,89,0,191),'#03060800','#0305088c','#080909ae','#090a0900')
  fill(c,left,89,width,102,shade2)
  for(let x=600-160*Math.ceil(width/320);x<left+width+80;x+=160){
    object(c,'rail',0,x+80,114)
  }
  for(const x of [26,415,785,1174]){
    const angle=(x<600?-1:1)*(abs(x-600)>300?.30:.095)
    beam(c,x,139,angle,536,170,.085,true)
    halo(c,x,146,135,'#f2b05739')
    move(c,x,134,angle*.48,.63)
    object(c,'lamp',0)
    halo(c,0,3,59,'#ffca7770')
    c.restore()
  }
  fill(c,left,657,width,max(0,top+height-657),gradient(c.createLinearGradient(0,657,0,808),'#04040500','#060708ab','#050507e3'))
}
function cable(c,x,y,u,v,weight,local,t,returning){
  const d=hypot(u-x,v-y)
  if(d<2)return
  move(c,x,y,-Math.atan2(u-x,v-y))
  const r=weight*(local?3.25:2.4)
  const steel=gradient(c.createLinearGradient(-r,0,r,0),'#171a1b','#8a816d',local?'#ffe7ad':'#adb1b3','#625a50','#1c1c1f')
  fill(c,-r-1,0,r*2+2,d,'#0a0b0caa')
  fill(c,-r,0,r*2,d,steel)
  if(local){
    c.setLineDash([1,3.4])
    c.lineDashOffset=t*(returning?39:-23)
    line(c,0,0,0,d,2*r,'#12151777')
  }
  c.restore()
}
function outline(c,p,scale){
  const dx=sin(p.angle),dy=cos(p.angle)
  const end=min(p.reach,(dx>0?1178-p.x:p.x-22)/max(.001,abs(dx)),(691-RAIL)/dy)
  if(end<71)return
  move(c,p.x,RAIL,-p.angle)
  c.globalAlpha*=p.fireCd>.08?.32:.87
  const guide=gradient(c.createLinearGradient(0,60,0,end),'#ffcc77e6','#f6c97eaf','#fff0b989')
  c.setLineDash([6*scale,10*scale])
  line(c,0,65,0,end,2.1*scale,guide)
  c.setLineDash([])
  line(c,-7,end,7,end,1.5*scale,'#fae2acaf')
  c.restore()
}
function hoist(c,p,local,t,scale){
  const size=scale*(p.augments?.includes('giant')?1.19:1)*(local?1:.80)
  move(c,p.x,RAIL-43*size-4,sin(t*37)*min(.009,abs(p.vx)/35000),size)
  halo(c,2,12,61,'#060708d6')
  object(c,'winch',local?0:1)
  if(local){
    halo(c,-30,-31,17,'#faa832ac')
    for(const x of [-40,34])halo(c,x,-9,12,'#fff1bd7e')
    // Just the local rig carries the amber locator.
    c.fillStyle=AMBER;c.beginPath();c.moveTo(-8,-50);c.lineTo(8,-50);c.lineTo(0,-42);c.closePath();c.fill()
    if(p.fireCd>0&&!p.hooks.length){
      fill(c,-27,43,54,3,'#090a0d')
      fill(c,-27,43,54*clamp(1-p.fireCd/p.fireMax,0,1),3,AMBER)
    }
  }
  c.restore()
}
function fixture(c,x,y,angle,size,caught){
  move(c,x,y,-angle,size)
  object(c,'claw',caught?1:0)
  c.restore()
}
// Contact shadows are attached only to specimens that are still in the wall.
const embedded=new Map()
function specimen(c,o,variant){
  const key=o.k+variant
  let tile=embedded.get(key)
  if(!tile){
    const r=o.r*1.56
    const {cv,c:world}=surface(2*r,2*r,1.9)
    world.translate(r,r)
    halo(world,3,7,o.r*1.4,'#040506de')
    halo(world,0,1,o.r*1.19,'#0a0a0be6')
    object(world,o.k,variant)
    tile={r,cv}
    embedded.set(key,tile)
  }
  c.drawImage(tile.cv,-tile.r,-tile.r,2*tile.r,2*tile.r)
}
function ore(c,o,t,scale,lifted=false){
  const id=o.id||0,isDrone=o.k==='koi'
  const angle=isDrone?.075*sin(t*6):(id*1.921%1-.5)*.70
  move(c,o.x,o.y,angle,scale)
  if(isDrone){
    beam(c,0,5,.45*sin(t*3),105,33,.21,true)
    object(c,o.k,0)
    halo(c,-3,2,50,'#ffc86e78',.58)
  }else{
    if(lifted)object(c,o.k,id%3)
    else specimen(c,o,id%3)
    // A brief reflection where the overhead floodlight meets a mineral edge.
    const sparkle=sin(t*1.8+id*4.296)
    if(o.k!=='rock'&&sparkle>.865){
      c.globalAlpha*=clamp((sparkle-.865)*6,0,1)
      const x=sin(id)*o.r*.39,y=-o.r*.45
      halo(c,x,y,13,'#ffdf9677')
      halo(c,x,y,3,'#fff5ddc5')
    }
  }
  c.restore()
}
function suspended(c,p,h,local,t,weight,magnify){
  const angle=Math.atan2(h.x-p.x,h.y-RAIL)
  const size=weight*(local?1.03:.82)*(h.ratio<1?.82:1)
  const gap=h.cargo?h.cargo.r*magnify*.86:0
  const x=h.x-sin(angle)*gap,y=h.y-cos(angle)*gap
  cable(c,p.x,RAIL-21,x,y,size,local,t,h.mode==='reel')
  if(h.cargo)ore(c,{...h.cargo,x:h.x,y:h.y},t,magnify,true)
  fixture(c,x,y,angle,size,!!h.cargo)
}
function recoil(c,x,y,t,seed,weight,count){
  for(let j=0;j<count;j++){
    const a=seed*1.73+j*2.39
    const dx=cos(a),dy=sin(a),d=t*weight*(52+j*17)
    const px=x+dx*d,py=y+dy*d+t*t*240
    line(c,px,py,px-dx*6,py-dy*6,1.1+j%2,j%2?'#ffdb92':'#bc6b26')
  }
}
function readout(c,str,x,y,size,color){
  c.save()
  c.font='600 '+size+'px "DIN Alternate","PingFang SC","Microsoft YaHei",sans-serif'
  c.textAlign='center';c.textBaseline='middle'
  c.fillStyle=color;c.shadowColor='#000';c.shadowBlur=4;c.shadowOffsetY=2
  c.fillText(str,x,y)
  c.restore()
}
const durations={score:.77,steal:.7,hit:.6,pickup:.27,boom:.43,shield:.47,critical:.46,inferno:.47,missiles:.33,lightning:.3}
function transient(c,e,weight){
  const f=e.age/e.life
  c.save();c.globalAlpha=clamp(1.6-1.6*f,0,1)
  if(e.type==='score'){
    readout(c,e.text,e.x+58,e.y-44-41*f,23*weight,'#ffe5ae')
  }else if(e.type==='lightning'){
    let x=e.x,y=e.y
    for(const [u,v] of e.arcs||[]){
      const mx=(x+u)*.5,my=(y+v)*.5
      for(const [col,n] of [['#debd7364',6],['#fff7d7',1.5]]){
        c.beginPath();c.moveTo(x,y);c.lineTo(mx-9,my+12);c.lineTo(mx+7,my-4);c.lineTo(u,v)
        c.strokeStyle=col;c.lineWidth=n;c.stroke()
      }
      halo(c,u,v,19,'#fff5d98b')
      x=u;y=v
    }
  }else if(e.type==='missiles'){
    for(const k of [-1,0,1]){
      const px=e.ex+(e.x-e.ex)*f+sin(f*PI)*k*64,py=RAIL+(e.y-RAIL)*f
      halo(c,px,py,16,'#ffb445df')
      halo(c,px,py,5,'#fff9e2')
    }
  }else if(e.type==='hit'||e.type==='steal'||e.type==='critical'||e.type==='shield'){
    readout(c,e.text,e.x,e.y-12-46*f,18*weight,'#ffcf7c')
  }else{
    if(e.type!=='pickup'){
      halo(c,e.x,e.y,40+112*f,'#ff963e99',.72)
      halo(c,e.x,e.y,5+35*f,'#ffdb89af')
    }
    recoil(c,e.x,e.y,e.age,e.id,e.type==='pickup'?.6:1,e.type==='pickup'?6:14)
  }
  c.restore()
}

export class MineView{
  constructor(canvas){
    this.canvas=canvas
    this.c=canvas.getContext('2d')
    this.clock=0;this.seen=0;this.effects=[];this.cache=new Map()
    this.dust=[]
    const random=seeded(2481)
    for(let i=0;i<168;i++)this.dust.push({x:random()*1800-300,y:random()*695,r:.34+random()*1.3,v:3+random()*22})
  }
  aim(){return {x:0,y:0}}
  resize(){
    const cv=this.canvas,img=backdrop()
    const w=cv.clientWidth||window.innerWidth,h=cv.clientHeight||window.innerHeight
    const ratio=min(2,window.devicePixelRatio||1,2450/max(w,h))
    const cw=Math.round(w*ratio),ch=Math.round(h*ratio)
    if(this.W===w&&this.H===h&&this.ratio===ratio&&this.img===img&&cv.width===cw&&cv.height===ch)return
    this.focus=undefined
    this.W=w;this.H=h;this.ratio=ratio;this.img=img
    cv.width=cw;cv.height=ch
    const portrait=h>w,short=h<530
    const top=portrait?112:short?56:85,bottom=portrait?152:short?14:56
    const room=max(160,h-top-bottom)
    this.scale=portrait?min(room/720,w/528):min(room/720,w/734)
    this.y=top+max(0,(room-720*this.scale)*.46)
    this.bw=max(w/this.scale,1232)+2
    this.bh=h/this.scale+2
    this.bx=600-this.bw/2;this.by=-this.y/this.scale-1
    const {cv:bg,c}=surface(this.bw,this.bh,min(this.scale*ratio,2200/this.bw,1900/this.bh))
    c.translate(-this.bx,-this.by)
    pit(c,img,this.bx,this.by,this.bw,this.bh)
    this.bg=bg
  }
  render(state,id,dt=1/60){
    if(!state?.mine||!state.players.length)return
    const changed=this.stage!==state.stage||this.round!==state.round||this.phase!=='intro'&&state.phase==='intro'
    if(changed){this.seen=0;this.effects=[];this.cache.clear();this.focus=undefined}
    this.phase=state.phase;this.round=state.round;this.stage=state.stage
    this.resize()
    dt=clamp(dt,.001,.1);this.clock+=dt
    const t=this.clock
    const {c,scale,ratio,W}=this
    const next=new Map(),toward=(p,key,speed=32)=>{
      const last=this.cache.get(key)
      const f=last&&hypot(p.x-last.x,p.y-last.y)<155?1-Math.exp(-dt*speed):1
      const q={...p,x:p.x*f+(last?.x||0)*(1-f),y:p.y*f+(last?.y||0)*(1-f)}
      next.set(key,q)
      return q
    }
    const players=state.players.map(p=>({
      ...toward(p,'c'+p.id),hooks:(p.hooks||[]).map(h=>toward(h,'h'+h.id,44))
    }))
    const player=players.find(p=>p.id===id)||players[0]
    const others=players.filter(p=>p!==player)
    const width=W/scale
    const hookX=player.hooks.reduce((n,h)=>n+h.x,0)/(player.hooks.length||1)
    const target=player.hooks.length?clamp((player.x+hookX)*.5,player.x-width*.35,player.x+width*.35):player.x
    const center=width>1200?600:clamp(target,width/2-14,1214-width/2)
    if(this.focus===undefined)this.focus=center
    this.focus+=(center-this.focus)*(1-Math.exp(-dt*13))
    const x=W*.5-this.focus*scale
    c.setTransform(ratio,0,0,ratio,0,0)
    c.lineJoin=c.lineCap='round'
    move(c,x,this.y,0,scale)
    c.drawImage(this.bg,this.bx,this.by,this.bw,this.bh)
    const weight=clamp(.70/scale,1,1.42),magnify=clamp(.62/scale,1,1.13)
    for(const mote of this.dust){
      const px=mote.x+19*sin(t*.39+mote.y),py=(mote.y+t*mote.v)%695
      if(abs(px-this.focus)>width*.5)continue
      const d=mote.r
      fill(c,px,py,d,d,mote.v>15?'#ffecb849':'#c8c1ae42')
    }
    for(const o of state.mine.ores){
      const obj=o.k==='koi'?toward(o,'k'+o.id,24):o
      if(abs(obj.x-this.focus)>width/2+64)continue
      ore(c,obj,t,magnify)
    }
    for(const trail of state.mine.trails||[]){
      c.save();c.globalAlpha=trail.owner===id?.76:.32
      line(c,trail.x,trail.y,trail.ex,trail.ey,30,'#ff97342a')
      c.setLineDash([10,10]);c.lineDashOffset=trail.time*50
      line(c,trail.x,trail.y,trail.ex,trail.ey,4,'#ffc356')
      c.restore()
    }
    const active=p=>{
      const local=p===player
      if(!p.hooks.length){
        const x=p.x+sin(p.angle)*51,y=RAIL+cos(p.angle)*51
        if(local)outline(c,p,weight)
        cable(c,p.x,RAIL-20,x,y,local?weight:weight*.74,local,t,false)
        fixture(c,x,y,p.angle,weight*(local?1:.73),false)
      }
      for(const h of p.hooks){
        c.save()
        if(h.ratio<1)c.globalAlpha*=local?.84:.64
        suspended(c,p,h,local,t,weight,magnify)
        c.restore()
      }
    }
    for(const p of others){
      c.save();c.globalAlpha=p.hooks.length?.74:.54
      active(p);c.restore()
    }
    active(player)
    const seen=[]
    for(const p of others){
      if(abs(p.x-this.focus)>width/2+60||seen.some(x=>abs(x-p.x)<23))continue
      seen.push(p.x)
      c.save();c.globalAlpha=abs(player.x-p.x)<78?.51:.86
      hoist(c,p,false,t,1);c.restore()
    }
    hoist(c,player,true,t,1)
    for(const e of state.events||[]){
      if(e.id<=this.seen)continue
      this.seen=e.id
      if(!durations[e.type]||e.pid!==id)continue
      const prior=e.type==='score'&&this.effects.find(f=>f.type==='score'&&f.age<.2)
      if(prior){prior.text='+'+(Number(prior.text)+Number(e.text));continue}
      this.effects.push({...e,age:0,life:durations[e.type]})
    }
    this.effects=this.effects.filter(e=>(e.age+=dt)<e.life)
    for(const e of this.effects)transient(c,e,weight)
    c.restore();this.cache=next
  }
}
