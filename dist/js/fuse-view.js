// Tactical overlay drawn above the harbour.
// Coordinates are CSS pixels. The caller owns device scaling and camera setup.
import {W,H,mapFor,clear} from './fuse-map.js'
import {aimTarget} from './fuse.js'
import {onSite} from './fuse-terrain.js'
import {GUNS,GRENADES} from './fuse-arms.js'
import {smokeBetween} from './fuse-round.js'

const {sin,cos,PI,abs,hypot,max,min,round,atan2}=Math
const TAU=PI*2,INK='#0b1119',GOLD='#aed4e0',SITE=['#edf6ff','#8ad2df']
const CHALK='#eff5fc',AQUA='#9edee8',ALERT='#ff9079',BG='#0d141ee6'
const hudCache=new WeakMap(),SPAN=74
const clamp=(n,a,b)=>min(b,max(a,n))
const family='"PingFang SC","Microsoft YaHei",system-ui,sans-serif'
function paint(c,f,s,w=1){
  if(f){c.fillStyle=f;c.fill()}
  if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke()}
}
function poly(c,f,s,w,...points){
  c.beginPath()
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  if(f)c.closePath()
  paint(c,f,s,w)
}
function oval(c,x,y,rx,ry,f,s,w){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);paint(c,f,s,w)
}
function fill(c,x,y,w,h,f){c.fillStyle=f;c.fillRect(x,y,w,h)}
function text(c,t,x,y,size,col=CHALK,stroke,align='center'){
  c.font='650 '+size+'px '+family;c.textAlign=align;c.textBaseline='middle'
  if(stroke){c.strokeStyle=stroke;c.lineWidth=3;c.strokeText(t,x,y)}
  c.fillStyle=col;c.fillText(t,x,y)
}

function hudLabel(c,str,x,y,color=CHALK,size=15){
  c.font='650 '+size+'px '+family
  const w=c.measureText(str).width+24
  fill(c,x-w/2,y-size*.93,w,size*1.86,BG)
  fill(c,x-w/2,y-size*.93,2,size*1.86,color)
  text(c,str,x,y,size,color)
}
// Which storey of the radar a height belongs to. Three maps have a lower one.
const below=(walls,q)=>walls.split!=null&&(q.elev||0)/20<walls.split-.3
function mapBase(c,s,w,h,walls,low=false){
  const k=w/(walls.w*20||W)
  if(!walls.solid){
    for(let i=1;i<10;i++)fill(c,i*w/10,0,1,h,'#e9e6de10')
    for(let i=1;i<6;i++)fill(c,0,i*w/10,w,1,'#e9e6de10')
  }
  const chart=low&&walls.cellar||walls.picture
  if(chart){
    // The radar image of the original map, lifted a little for small screens.
    const [x,y,size]=walls.radar.map(v=>v*20*k)
    c.save();c.filter='brightness(1.55)';c.drawImage(chart,x,y,size,size);c.restore()
  }else if(walls.solid){
    for(const a of walls.areas){
      if(walls.split!=null&&low!==a.y<walls.split-.3)continue
      c.beginPath();for(const p of a.corners)c.lineTo(p[0]*20*k,p[2]*20*k)
      paint(c,'#6f8b93','#6f8b93',.6)
    }
  }else for(const b of walls){
    fill(c,b.x*k,b.y*k,b.w*k,b.h*k,b.kind==='crate'?'#92787e':'#e5b593')
    fill(c,b.x*k,b.y*k,b.w*k,1,'#d9ddd380')
  }
  for(const [i,z] of s.raid.sites.entries()){
    const armed=s.raid.planted===i,color=armed?ALERT:SITE[i]
    const size=max(6,k*z.r)
    if(walls.split!=null&&below(walls,z)!==low){text(c,z.name+(low?' ▲':' ▼'),z.x*k,z.y*k,max(9,size*.8),color,INK);continue}
    oval(c,z.x*k,z.y*k,size,size,color+(armed?'7a':'2b'),color,1)
    text(c,z.name,z.x*k,z.y*k,max(9,size*1.16),CHALK,INK)
  }
}
function minimap(c,s,me,angle,x,y,w,halfFov,hud,dpi){
  const {walls}=mapFor(s.map),big=!!walls.solid,span=big?min(walls.w,walls.h,SPAN):0
  // Big maps show the streets around the player, small ones fit as a whole.
  const low=big&&below(walls,me)
  const k=big?w/(span*20):w/W,h=big?w:H*k,fw=big?walls.w*20*k:w,fh=big?walls.h*20*k:h
  const ox=big?clamp(me.x*k-w/2,0,max(0,fw-w)):0,oy=big?clamp(me.y*k-h/2,0,max(0,fh-h)):0
  c.save();c.translate(x,y)
  poly(c,'#101416d9','#bcc2bf5a',1,0,0,w-9,0,w,9,w,h,9,h,0,h-9)
  c.clip();c.translate(-ox,-oy)
  // Only the cone and live markers follow the mouse. Draw the lettering and
  // walls at HUD resolution once, or when arming a site changes its colour.
  if(c.canvas?.ownerDocument){
    const base=hud.base??=c.canvas.ownerDocument.createElement('canvas')
    const width=Math.ceil(fw*dpi),height=Math.ceil(fh*dpi)
    if(hud.map!==walls||hud.planted!==s.raid.planted||hud.picture!==walls.picture||hud.low!==low||base.width!==width||base.height!==height){
      base.width=width;base.height=height
      const g=base.getContext('2d');g.scale(width/fw,height/fh);g.lineJoin=g.lineCap='round'
      mapBase(g,s,fw,fh,walls,low)
      hud.map=walls;hud.low=low;hud.planted=s.raid.planted;hud.picture=walls.picture
    }
    c.drawImage(base,0,0,fw,fh)
  }else mapBase(c,s,fw,fh,walls,low)
  for(const q of s.players)if(q.team===me.team&&q.pulse){
    const {x,y,dots,until}=q.pulse
    const age=2.6-until+s.t
    if(age<.72)oval(c,x*k,y*k,370*k*max(0,age/.72),370*k*max(0,age/.72),null,'#82f6e5',1.4)
    for(const [tx,ty] of dots){
      if(q.pulse.back){
        const d=5+Math.sin(age*8)
        poly(c,'#ff5a3955','#ffbb9b',1.8,tx*k,ty*k-d,tx*k+d,ty*k,tx*k,ty*k+d,tx*k-d,ty*k)
        continue
      }
      const r=4+Math.sin(age*11)
      oval(c,tx*k,ty*k,r,r,'#ffbc4455','#ffd766',1.8)
    }
  }
  const cargo=s.raid.charge||s.raid.bomb||s.players.find(p=>p.team===me.team&&p.id===s.raid.carrier)
  if(cargo){
    const a=cargo.x*k,b=cargo.y*k
    fill(c,a-5,b-5,10,10,INK);fill(c,a-3,b-3,6,6,ALERT)
    if(big&&abs((cargo.elev||0)-me.elev)>50)text(c,cargo.elev>me.elev?'▲':'▼',a,b-9,8,ALERT,INK)
  }
  const mx=me.x*k,my=me.y*k
  c.beginPath();c.moveTo(mx,my);c.arc(mx,my,w*.44,angle-halfFov,angle+halfFov);c.closePath()
  const cone=c.createRadialGradient(mx,my,1,mx,my,w*.44)
  cone.addColorStop(0,'#e9eddb40');cone.addColorStop(1,'#dce2cf05')
  paint(c,cone,'#d8e0ce38',.7)
  for(const p of s.players){
    if(p.id===me.id||p.dead)continue
    if(p.team!==me.team){
      if(smokeBetween(s,me,p)||!clear(me,p,0,walls)||(p.x-me.x)*cos(angle)+(p.y-me.y)*sin(angle)<hypot(p.x-me.x,p.y-me.y)*cos(halfFov))continue
      const a=p.x*k,b=p.y*k
      poly(c,ALERT,INK,1,a,b-4,a+4,b,a,b+4,a-4,b)
    }else{
      oval(c,p.x*k,p.y*k,2.75,2.75,AQUA,INK,1)
      if(abs(p.elev-me.elev)>50)text(c,p.elev>me.elev?'▲':'▼',p.x*k,p.y*k-7,8,AQUA,INK)
    }
  }
  c.translate(mx,my);c.rotate(angle)
  poly(c,CHALK,INK,1.4,8,0,-5,-5,-2,0,-5,5)
  c.restore()
}
function bars(c,me,w,h,touch,small,port,dock=0,classic=false){
  const hp=clamp(me.hp/me.maxHp,0,1)
  const health=hp<.33?ALERT:CHALK,ammo=me.ammo<=2?ALERT:CHALK
  const k=small?.75:port?.78:clamp(w/1290,.83,1.15)
  // Sit on top of the touch buttons, wherever this screen puts them.
  const base=dock?dock+7:touch&&port?clamp(h*.22,127,176):small?10:21
  const y=touch&&port?h-base-38:h-base-48*k
  const mobile=touch&&small
  const x=mobile?w/2-139*k:port?13:23,x2=mobile?w/2+4:w-(port?13:23)-147*k
  c.save();c.translate(x,y);c.scale(k,k)
  poly(c,BG,GOLD,1.35,0,0,123,0,134,11,134,48,0,48)
  fill(c,13,19,15,3,health);fill(c,19,13,3,15,health)
  text(c,String(round(me.hp)),37,19,25,health,null,'left')
  text(c,me.shield?'护盾':'/ '+me.maxHp,121,22,12,'#bdc4c4',null,'right')
  fill(c,13,37,108,3,'#475051')
  fill(c,13,37,108*hp,3,health)
  for(let i=1;i<4;i++)fill(c,13+i*27,37,1.4,3,'#23282b')
  c.restore()
  c.save();c.translate(x2,y);c.scale(k,k)
  poly(c,BG,GOLD,1.35,10,0,147,0,147,48,0,48,0,10)
  text(c,me.guns?me.slot===3?'近战':me.slot===4?'投掷':me.burst?'三连发':'弹药':'锦鳞',14,20,13,'#c7d3e1',null,'left')
  text(c,String(me.ammo).padStart(2,'0'),96,19,25,ammo,null,'right')
  text(c,'/ '+(me.reserve??me.mag),137,22,13,'#bdc4c4',null,'right')
  const count=me.mag||10,d=121/count
  if(count>40){fill(c,14,37,121,3,'#495251');fill(c,14,37,121*me.ammo/count,3,ammo)}
  else for(let i=0;i<count;i++)fill(c,14+i*d,37,d-Math.min(1.5,d*.33),3,i<me.ammo?ammo:'#495251')
  c.restore()
  if(me.guns){
    c.save();c.translate(x,y);c.scale(k,k)
    fill(c,0,-29,134,25,BG)
    text(c,'$'+me.money,8,-16,13,AQUA,null,'left')
    text(c,(me.helmet?'盔':'甲')+' '+me.armor+(me.kit?'  +':''),126,-16,12,CHALK,null,'right')
    c.restore()
    c.save();c.translate(x2,y);c.scale(k,k);fill(c,0,-29,147,25,BG)
    text(c,me.slot+'  '+me.weapon,73,-16,13,AQUA)
    if(!touch&&!port&&!small){
      const ord=Object.entries(me.bag).filter(([,n])=>n).map(([id,n])=>GRENADES[id].name.slice(0,2)+(n>1?'×'+n:'')).join(' ')
      let row=0
      for(const slot of [5,4,3,2,1]){
        const name=slot===4?ord:GUNS[me.guns[slot]?.id]?.name
        if(!name||slot===me.slot)continue
        fill(c,-12,-31-++row*22,159,21,'#0d141eba')
        text(c,slot+'   '+name,139,-20-row*22,12,'#d7e3f0',null,'right')
      }
    }
    c.restore()
  }
  if(touch||small||w<760)return
  const help=me.guns?(w>1100?'WASD 移动    '+(classic?'右键开镜':'右键瞄准')+'    1–5 切枪    R 换弹    E 互动'+(classic?'    B 购买    空格跳    Ctrl 蹲':'    F 声呐 / 反侦    K 冲刺')+'    Tab 战况':'1–5 切枪    R 换弹    E 互动'+(classic?'':'    K 冲刺')+'    Tab 战况'):w>1030?'WASD 移动    鼠标转向    左键开火    右键开镜    J 辅助射击    空格冲刺    R 换弹    F 声呐':'WASD 移动    左键开火    右键开镜    空格冲刺    R 换弹    F 声呐'
  c.save();c.shadowColor=INK;c.shadowBlur=4
  text(c,help,w/2,h-29,w>1150?13:12,'#e1e4e2',INK)
  c.restore()
}
function progress(c,content,progress,x,y,color){
  fill(c,x-93,y-14,186,33,BG)
  text(c,content,x,y,14,color)
  fill(c,x-84,y+12,168,2,'#474c49')
  fill(c,x-84,y+12,clamp(progress,0,1)*168,2,color)
}
function events(hud,s,me){
  for(const e of s.events||[]){
    if(e.id<=hud.last)continue
    hud.last=e.id
    if(e.type==='fire'&&e.pid===me.id&&e.kind!=='arc'&&e.kind!=='fork')hud.fire=hud.time
    if(e.type==='hit'&&e.owner===me.id){
      // Combine all secondary projectiles from the same volley.
      if(hud.time!==hud.hit){hud.amount=0;hud.head=hud.critical=false}
      hud.hit=hud.time
      hud.amount+=Number(String(e.text||'').replace(/[^0-9]/g,''))||0
      hud.head||=e.head;hud.critical||=e.critical
      const victim=s.players.find(p=>p.id===e.pid)
      if(victim?.dead){hud.kill=hud.time;hud.name=victim.name}
    }
    if(e.type==='hit'&&e.pid===me.id){
      hud.hurt=hud.time
      const shooter=s.players.find(p=>p.id===e.owner)
      hud.direction=shooter?atan2(shooter.y-me.y,shooter.x-me.x):null
    }
  }
}
function objectives(c,s,me,w,h,angle,top,f,cy,pitch){
  const r=s.raid,active=r.planted
  const pos=[],compact=h<530||w<h
  const loose=r.bomb&&me.team===r.attacker
  if(loose){
    const a=atan2(r.bomb.y-me.y,r.bomb.x-me.x)-angle
    const delta=atan2(sin(a),cos(a)),d=round(hypot(r.bomb.x-me.x,r.bomb.y-me.y)/20)
    hudLabel(c,(delta<-1?'◀ ':'')+'晶核 '+d+' m'+(delta>1?' ▶':''),clamp(w/2+delta*f,57,w-57),h*.47,ALERT,12)
  }
  for(const [i,site] of r.sites.entries()){
    if(active>=0&&i!==active)continue
    const z=active===i&&r.charge?{...site,...r.charge}:site
    const a=atan2(z.y-me.y,z.x-me.x)-angle
    const dist=hypot(z.x-me.x,z.y-me.y)
    if(active>=0&&r.charge?dist<44&&abs((me.elev||0)-z.elev)<30:onSite(me,z))continue
    const rise=47+(z.elev||0)-(me.elev||0)
    const dx=sin(a),forward=dist*cos(a),depth=cos(pitch)*forward+sin(pitch)*rise
    const offset=depth<=0?(dx<0?-w:w):dx*dist/depth*f
    const clamped=abs(offset)>w*.5-32
    const x=clamp(w/2+offset,26,w-26)
    let y=clamp(cy-f*(rise*cos(pitch)-forward*sin(pitch))/max(60,depth),max(top+16,h*.245),h*.40)
    if(x<w*.25||x>w*.75)y=max(y,h*.385)
    if(clamped)y=h*.4
    if(pos.some(p=>abs(p.x-x)<46&&abs(p.y-y)<50))y+=compact?32:41
    pos.push({x,y})
    const color=active===i?ALERT:SITE[i],size=compact?11:13
    c.save();c.translate(x,y)
    poly(c,BG,color,1,0,-size,size,0,0,size,-size,0)
    text(c,z.name,0,.5,size,color)
    if(z.district)text(c,(abs(rise-47)>50?(rise>47?'↑ ':'↓ '):'')+round(dist/20)+' m',0,size+9,10,color,INK)
    if(clamped){
      const d=dx<0?-1:1
      poly(c,null,color,1.8,d*(size+2),-4,d*(size+6),0,d*(size+2),4)
    }
    c.restore()
  }
  const z=r.sites.find(q=>q.plant>0&&q.plant<1)
  const y=cy+min(76,h*.18)
  if(active<0&&z)progress(c,z.name+' 区  正在安装',z.plant,w/2,y,GOLD)
  else if(active>=0&&r.defuse>0)progress(c,r.sites[active].name+' 区  正在拆除',r.defuse,w/2,y,AQUA)
  else if(active>=0&&r.winner<0)hudLabel(c,r.sites[active].name+' 区    '+r.fuse.toFixed(1)+' s',w/2,y,ALERT,compact?12:16)
}
export function renderHUD(c,state,id,w,h,angle,touch=false,dt=1/60,options={}){
  const s=state,r=s.raid,me=s.players.find(p=>p.id===id)||s.players[0]
  if(!me||!r)return
  const key=me.id+':'+s.round+':'+s.stage+':'+s.half
  let hud=hudCache.get(c)
  if(!hud||hud.key!==key||hud.lastT>s.t+.3){
    hud={time:0,key,last:-1,hit:-10,kill:-10,hurt:-10,fire:-10}
    hudCache.set(c,hud)
  }
  hud.lastT=s.t;hud.time+=dt;events(hud,s,me)
  const small=h<530,port=w<h
  const cx=w/2,cy=options.cy??h/2,f=options.f??h*.79,top=small?55:port?114:88
  const pitch=options.pitch??me.pitch??0
  const hit=.2-(hud.time-hud.hit),hurt=.36-(hud.time-hud.hurt)
  const kick=clamp(1-(hud.time-hud.fire)/.15,0,1)
  c.save();c.lineJoin=c.lineCap='round'
  if(hurt>0||me.hp/me.maxHp<.27){
    const strength=hurt>0?hurt*1.55:.19+.06*sin(hud.time*6)
    const g=c.createRadialGradient(cx,cy,h*.2,cx,cy,hypot(w,h)*.52)
    g.addColorStop(0,'#8e211600');g.addColorStop(1,'rgba(139,36,18,'+strength+')')
    fill(c,0,0,w,h,g)
    if(hurt>0&&hud.direction!==null){
      c.save();c.translate(cx,cy);c.rotate(hud.direction-angle)
      c.beginPath();c.arc(0,0,min(w,h)*.13,-1.9,-1.24);paint(c,null,'#eb8755',4)
      c.restore()
    }
  }
  const mw=small?100:port?109:clamp(w*.149,123,196)
  minimap(c,s,me,angle,small?13:port?10:24,top,mw,Math.atan2(cx,f),hud,options.dpi||1)
  if(!me.dead&&r.winner<0){
    if(me.scan&&me.echoUntil>s.t){
      const barW=small?97:118,x=small?13:port?10:24
      fill(c,x,top-3,barW,4,BG)
      fill(c,x,top-3,barW*clamp((me.echoUntil-s.t)/1.25,0,1),4,'#ff7848')
    }
    objectives(c,s,me,w,h,angle,top,f,cy,pitch)
    const lock=aimTarget(s,me,angle,pitch)
    const color=lock?ALERT:CHALK
    // The gap of the crosshair is the cone the next shot is drawn from.
    const want=s.hex&&me.cone!=null?clamp(3+me.cone*f,4,58):6+min(1,hypot(me.vx,me.vy)/180)*2
    hud.open=hud.open==null?want:hud.open+(want-hud.open)*(1-Math.exp(-dt*26))
    const radius=hud.open+(s.hex?0:kick*4.2)
    for(const outline of [true,false]){
      if(!me.ads)for(let i=0;i<4;i++){
        const x=cos(i*PI/2),y=sin(i*PI/2)
        poly(c,null,outline?'#090e10c9':color,outline?3.3:1.4,cx+x*radius,cy+y*radius,cx+x*(radius+6),cy+y*(radius+6))
      }
      oval(c,cx,cy,outline?2.2:1.45,outline?2.2:1.45,outline?INK:me.ads?'#ec582a':color)
    }
    // A takedown throws the marker outwards once, so it reads without looking.
    const down=(hud.time-hud.kill)/.34
    if(down<1){
      const far=9+down*(2-down)*17,size=9*(1-down*.5)
      c.save();c.globalAlpha=1-down*down
      for(const outline of [true,false])for(const dx of [-1,1])for(const dy of [-1,1])
        poly(c,null,outline?'#090e10c9':ALERT,outline?5.4:3,cx+dx*far,cy+dy*far,cx+dx*(far+size),cy+dy*(far+size))
      c.restore()
    }
    if(hit>0){
      const tint=hud.head?GOLD:hud.critical?ALERT:CHALK
      for(const dx of [-1,1])for(const dy of [-1,1])poly(c,null,tint,2,cx+dx*6,cy+dy*6,cx+dx*11,cy+dy*11)
      const label=(hud.head?'爆头 ':hud.critical?'暴击 ':'')+(hud.amount?'−'+hud.amount:'')
      text(c,label,cx+22,cy-16-(.2-hit)*38,14,tint,INK,'left')
    }
    if(hud.time-hud.kill<.83)hudLabel(c,'击倒  '+hud.name,cx,cy-min(h*.135,69),GOLD,14)
    if(me.reload>0)progress(c,'换弹中',1-me.reload/me.reloadMax,cx,cy+(options.dock&&small?h*.1:min(118,h*.298)),CHALK)
    if(me.dashCd>.001){
      const full=me.dashMax||2.7
      c.beginPath();c.arc(cx,cy,22,.2*PI,(.2+.6*(1-me.dashCd/full))*PI);paint(c,null,AQUA,1.6)
    }
  }
  bars(c,me,w,h,touch,small,port,options.dock,s.classic)
  if(s.hex){
    let row=0
    for(const e of r.feed||[]){
      if(e.at<s.t-5||row>=(small?2:4))continue
      const killer=s.players.find(p=>p.id===e.k),victim=s.players.find(p=>p.id===e.v)
      if(!killer||!victim)continue
      // Falls and the blast of the core have a victim but no rival behind them.
      const label=killer===victim?victim.name+'  意外出局':killer.name+'  '+(GUNS[e.gun]?.name||GRENADES[e.gun]?.name||'技能')+(e.wall?' · 穿墙':'')+(e.head?' · 爆头  ':'  ')+victim.name
      const y=top+row++*24
      fill(c,w-267,y,249,22,BG)
      text(c,label,w-25,y+11,11,killer.team===me.team?AQUA:ALERT,null,'right')
    }
    if(me.flash>0)fill(c,0,0,w,h,'rgba(235,243,249,'+min(.97,me.flash*1.8)+')')
  }
  const status=[]
  if(me.singe>0)status.push('燃烧')
  if(me.walk)status.push('静步')
  if(me.crouch>.5)status.push('蹲伏')
  if(me.burn>0)status.push('灼烧 ×'+me.burn)
  if(me.slow>0)status.push('减速')
  if(me.rush>0)status.push('加速')
  if(me.multishot>0)status.push('多重 '+me.multishot)
  if(me.tempo>0)status.push('节奏 ×'+me.tempo)
  if(me.dance>0)status.push('舞步 ×'+me.dance)
  if(status.length){
    if(port||small)hudLabel(c,status.slice(0,2).join('  /  '),w-73,top+13,GOLD,11)
    else hudLabel(c,status.join('   /   '),cx,h-69,GOLD,13)
  }
  if(r.winner>=0||me.dead){
    const win=r.winner===me.team
    fill(c,0,0,w,h,r.winner>=0?'#0b0f121c':'#0b0f123c')
    const line=r.winner>=0?(win?'胜利 · ':'失利 · ')+(r.reason||'回合结束'):s.hex?'已出局 · 等待晶核结算':me.dead.toFixed(1)+' 秒后返场'
    hudLabel(c,line,cx,cy,r.winner<0?CHALK:win?AQUA:ALERT,small?21:27)
    if(r.winner>=0)hudLabel(c,'一队 '+r.teams[0]+'   /   '+r.teams[1]+' 二队',cx,cy+48,CHALK,16)
  }
  c.restore()
}
