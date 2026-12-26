// Tactical overlay drawn above the harbour.
// Coordinates are CSS pixels. The caller owns device scaling and camera setup.
import {W,H,mapFor,clear} from './fuse-map.js'
import {aimTarget,SONAR} from './fuse.js'
import {badge} from './fuse-calls.js'
import {onSite} from './fuse-terrain.js'
import {GUNS,GRENADES} from './fuse-arms.js'
import {smokeBetween,canReachCharge,arcPreview,POWER} from './fuse-round.js'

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
  const line=hud.route?.points
  if(line?.length){
    c.save();c.beginPath();c.moveTo(me.x*k,me.y*k)
    for(const q of line)c.lineTo(q.x*k,q.y*k)
    paint(c,null,'#081d25da',4.2);paint(c,null,'#6fe7e6',1.9)
    const turn=line[0]
    oval(c,turn.x*k,turn.y*k,3.3,3.3,'#ffe4a4',INK,1.25)
    c.restore()
  }
  for(const q of s.players)if(q.team===me.team&&q.pulse){
    const {x,y,dots,until}=q.pulse
    const age=SONAR.duration-until+s.t
    if(age<.48&&!q.pulse.back){
      c.save();c.globalAlpha=clamp(1-age/.48,0,1)
      oval(c,x*k,y*k,SONAR.radius*k,SONAR.radius*k,null,'#82f6e5',1.4)
      c.restore()
    }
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
  const cargo=s.raid.charge||(me.team===s.raid.attacker&&s.raid.bomb)||s.players.find(p=>p.team===me.team&&p.id===s.raid.carrier)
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
function bars(c,me,w,h,touch,small,port,dock=0,range=false,guide=0){
  const hp=clamp(me.hp/me.maxHp,0,1)
  const health=hp<.33?ALERT:CHALK,ammo=me.ammo<=2?ALERT:CHALK
  const k=small?.75:port?.78:clamp(w/1290,.83,1.15)
  // Sit on top of the touch buttons, wherever this screen puts them.
  const base=dock?dock+7:touch&&port?clamp(h*.22,127,176):small?10:21
  const y=touch&&port?h-base-38:h-base-48*k
  const mobile=touch&&!port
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
  text(c,me.reload>0?'换弹':me.guns?me.slot===3?'近战':me.slot===4?'投掷':me.burst?'三连发':'弹药':'锦鳞',14,20,13,'#c7d3e1',null,'left')
  text(c,String(me.ammo).padStart(2,'0'),96,19,25,ammo,null,'right')
  text(c,'/ '+(me.reserve??me.mag),137,22,13,'#bdc4c4',null,'right')
  const count=me.mag||10,d=121/count
  if(me.reload>0){
    fill(c,14,34,121,7,'#495251')
    fill(c,14,34,121*clamp(1-me.reload/me.reloadMax,0,1),7,AQUA)
  }else if(count>40){fill(c,14,37,121,3,'#495251');fill(c,14,37,121*me.ammo/count,3,ammo)}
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
  if(!guide||range||touch||small||w<760)return
  const powers=(me.canDash?'    K 冲刺':'')+(me.scan?'    F 声呐':'')
  const help=me.guns?me.slot===4?'左键远投    右键近抛    双键中投    V 切换    切枪取消':
    (w>1100?'WASD 移动    1–5 切枪    R 换弹    E 互动    B 购买    空格跳':'R 换弹    E 互动    B 购买')+powers+'    Tab 战况':
    'WASD 移动    左键开火    右键开镜    空格冲刺    R 换弹    F 声呐'
  c.save();c.globalAlpha*=guide;c.shadowColor=INK;c.shadowBlur=4
  text(c,help,w/2,h-29,w>1150?13:12,'#e1e4e2',INK)
  c.restore()
}
function progress(c,content,progress,x,y,color,span=186){
  fill(c,x-span/2,y-14,span,33,BG)
  text(c,content,x,y,14,color)
  const width=span-18
  fill(c,x-width/2,y+12,width,2,'#474c49')
  fill(c,x-width/2,y+12,clamp(progress,0,1)*width,2,color)
}
// One reading per received volley. Preserve the angle at impact rather
// than following a shooter around the map or revealing them on a burn tick.
export function combatFeedback(hud,s,me){
  const directions=hud.directions??=[]
  for(let i=directions.length-1;i>=0;i--)if(hud.time-directions[i].time>=.39)directions.splice(i,1)
  let fresh=false
  for(const e of s.events||[]){
    if(e.id<=hud.last)continue
    hud.last=e.id
    const age=e.t==null?0:max(0,s.t-e.t),time=hud.time-age
    if(age>.39)continue
    if(e.type==='fire'&&e.pid===me.id&&!['arc','fork','pellet','decoy'].includes(e.kind))hud.fire=time
    if(e.type!=='hit')continue
    if(e.owner===me.id){
      if(!fresh){hud.amount=0;hud.head=hud.critical=false;fresh=true}
      hud.hit=time
      hud.amount+=e.amount??(Number(String(e.text||'').replace(/[^0-9]/g,''))||0)
      hud.head||=!!e.head;hud.critical||=!!e.critical
      if(e.fatal)hud.kill=time
    }
    if(e.pid!==me.id)continue
    hud.hurt=time
    if(e.bearing==null)continue
    const old=directions.find(q=>cos(e.bearing-q.angle)>.92)
    if(old){old.time=time;old.angle=e.bearing;continue}
    if(directions.length>=3)directions.shift()
    directions.push({time,angle:e.bearing})
  }
}
function objectives(c,s,me,w,h,angle,top,f,cy,pitch){
  const r=s.raid,active=r.planted
  const pos=[],compact=h<530||w<h
  const loose=r.bomb&&me.team===r.attacker
  if(loose){
    const a=atan2(r.bomb.y-me.y,r.bomb.x-me.x)-angle
    const delta=atan2(sin(a),cos(a)),d=round(hypot(r.bomb.x-me.x,r.bomb.y-me.y)/20)
    hudLabel(c,(delta<-1?'◀ ':'')+'晶核 '+d+' m'+(delta>1?' ▶':''),clamp(w/2+delta*f,57,w-57),max(top+18,h*.26),ALERT,12)
  }
  for(const [i,site] of r.sites.entries()){
    if(active>=0&&i!==active)continue
    const z=active===i&&r.charge?{...site,...r.charge}:site
    const a=atan2(z.y-me.y,z.x-me.x)-angle
    const dist=hypot(z.x-me.x,z.y-me.y)
    if(active>=0&&r.charge?canReachCharge(me,r.charge,mapFor(s.map).walls):onSite(me,z))continue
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
  const y=top+18,span=w<h?min(186,w-146):186
  const x=w<h?w-span/2-15:w/2
  if(active<0&&z)progress(c,z.name+' 区  正在安装',z.plant,x,y,GOLD,span)
  else if(active>=0&&r.defuse>0)progress(c,r.sites[active].name+' 区  正在拆除',r.defuse,x,y,AQUA,span)
  else if(active>=0&&r.winner<0)hudLabel(c,r.sites[active].name+' 区    '+r.fuse.toFixed(1)+' s',x,y,ALERT,compact?12:16)
}
// A short dotted throwing guide in local practice. In a room, only the
// selected throw and ring progress are displayed.
function showArc(c,s,p,hud,w,h,f,angle,pitch,cy,practice){
  if(practice){
    if(!hud.arc||hud.arc.until<=s.t||hud.arc.power!==p.throwPower){
      hud.arc={until:s.t+.05,power:p.throwPower,points:arcPreview(s,{...p,angle,pitch})}
    }
    const eye=32+(p.elev||0)+(p.air||0)-(p.crouch||0)*10
    const {points}=hud.arc
    for(let i=0;i<points.length;i++){
      const q=points[i],x=q.x-p.x,y=q.y-p.y,z=q.z-eye
      const ahead=x*cos(angle)+y*sin(angle),d=ahead*cos(pitch)+z*sin(pitch)
      if(d<14)continue
      const u=w/2+(y*cos(angle)-x*sin(angle))*f/d,v=cy-(z*cos(pitch)-ahead*sin(pitch))*f/d
      if(u<0||u>w||v<0||v>h)continue
      const r=i===points.length-1?5:clamp(3.3-i*.08,1.65,3.3)
      oval(c,u,v,r,r,i===points.length-1?'#ffd286':AQUA,INK,1)
    }
  }
  const y=cy+clamp(h*.1,34,64)
  hudLabel(c,POWER[p.throwPower].label+(p.pin>=1?'  松手投出':'  拉环'),w/2,y,CHALK,12)
  fill(c,w/2-41,y+14,82,3,INK);fill(c,w/2-41,y+14,82*p.pin,3,p.pin>=1?'#ffd286':AQUA)
}
// The targets use the regular camera basis. Never show a label across a
// wall or smoke. The small group plot replaces the bomb-site radar.
function rangeOverlay(c,s,me,w,h,angle,f,cy,pitch,touch){
  if(me.flash>.25)return
  const r=s.range,compact=w<690||h<530,cut=compact?11:12
  for(const q of s.players){
    if(q===me||!clear(me,q,0,mapFor(s.map).walls)||smokeBetween(s,me,q))continue
    const dx=q.x-me.x,dy=q.y-me.y,d=hypot(dx,dy),rise=18-me.air+me.crouch*10
    const forward=dx*cos(angle)+dy*sin(angle),depth=forward*cos(pitch)+rise*sin(pitch)
    if(depth<30)continue
    const x=w/2+f*(dy*cos(angle)-dx*sin(angle))/depth
    const y=cy-f*(rise*cos(pitch)-forward*sin(pitch))/depth-11
    if(x<25||x>w-25||y<42||y>h-16)continue
    const name=q.dead?'复位中':round(d/20)+' m'
    const color=q.dead?'#9aa8b6':q.armor?AQUA:ALERT
    fill(c,x-24,y-10,48,21,BG)
    text(c,name,x,y-1,cut,CHALK)
    fill(c,x-22,y+7,44,2,'#4b5869')
    fill(c,x-22,y+7,44*q.hp/q.maxHp,2,color)
  }
  if(!r.marks.length||me.slot===4)return
  const small=w<700||h<530,size=small?68:104
  const y=w<691?153:touch&&w<830?104:small?61:78
  if(h<y+size+140)return
  c.save();c.translate(14+size/2,y+size/2)
  const half=size/2
  fill(c,-half,-half,size,size,BG)
  for(const radius of [.17,.32,.44])oval(c,0,0,radius*size,radius*size,null,'#a7c5e638',1)
  fill(c,-half,0,size,1,'#b8d7e744');fill(c,0,-half,1,size,'#b8d7e744')
  for(const [i,mark] of r.marks.entries()){
    const recent=i===r.marks.length-1,ratio=min(1.75, .46/max(.01,hypot(mark.x,mark.y)))
    oval(c,mark.x*size*ratio,-mark.y*size*ratio,recent?3.2:2,recent?3.2:2,mark.hit?AQUA:ALERT,recent?CHALK:null,1)
  }
  fill(c,-half,half,size,20,BG)
  text(c,'弹着 '+r.marks.length,0,half+10,11,AQUA)
  c.restore()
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
  hud.lastT=s.t;hud.time+=dt;combatFeedback(hud,s,me)
  const small=h<530,port=w<h
  const cx=w/2,cy=options.cy??h/2,f=options.f??h*.79,top=port?124:small?55:88
  const pitch=options.pitch??me.pitch??0
  const hit=.2-(hud.time-hud.hit),hurt=.36-(hud.time-hud.hurt)
  const kick=clamp(1-(hud.time-hud.fire)/.15,0,1)
  c.save();c.lineJoin=c.lineCap='round'
  if(hurt>0||me.hp/me.maxHp<.27){
    const strength=hurt>0?.13+hurt*.72:.145
    const g=c.createRadialGradient(cx,cy,h*.2,cx,cy,hypot(w,h)*.52)
    g.addColorStop(0,'#8e211600');g.addColorStop(1,'rgba(139,36,18,'+strength+')')
    fill(c,0,0,w,h,g)
    const r=min(w,h)*.143
    for(const q of hud.directions){
      c.save();c.translate(cx,cy);c.rotate(q.angle-angle)
      c.globalAlpha=clamp((.39-hud.time+q.time)*4,0,1)
      c.beginPath();c.arc(0,0,r,-1.86,-1.28);paint(c,null,INK,5.5);paint(c,null,'#ff9166',3)
      poly(c,'#ffe3ac',INK,1.1,-5,-r-3,0,-r-10,5,-r-3)
      c.restore()
    }
  }
  hud.route=options.watching?null:options.route
  const mw=small?100:port?109:clamp(w*.149,123,196)
  if(!s.range)minimap(c,s,me,angle,small?13:port?10:24,top,mw,Math.atan2(cx,f),hud,options.dpi||1)
  if(!me.dead&&r.winner<0){
    if(me.scan&&me.echoUntil>s.t){
      const barW=small?97:118,x=small?13:port?10:24
      fill(c,x,top-3,barW,4,BG)
      fill(c,x,top-3,barW*clamp((me.echoUntil-s.t)/1.25,0,1),4,'#ff7848')
    }
    if(s.range)rangeOverlay(c,s,me,w,h,angle,f,cy,pitch,touch)
    else objectives(c,s,me,w,h,angle,top,f,cy,pitch)
    if(me.slot===4&&me.pin)showArc(c,s,me,hud,w,h,f,angle,pitch,cy,options.practice)
    // The camera carries 45% of the kick. Show the remaining displacement
    // of the bore, without moving the world or the player's mouse twice.
    const sights=options.sights??me.ads
    const follow=options.follow&&s.hex&&!sights&&me.slot!==4
    const dx=follow?(me.recoilX||0)*.55:0,dy=follow?(me.recoilY||0)*.55:0
    const lock=me.slot!==4&&aimTarget(s,me,angle+dx,pitch+dy)
    c.save()
    if(follow)c.translate(f*Math.tan(dx)*cos(pitch+dy),-f*Math.tan(dy))
    const color=lock?ALERT:CHALK
    // The gap of the crosshair is the cone the next shot is drawn from.
    const want=s.hex&&me.cone!=null?clamp(3+me.cone*f,4,58):6+min(1,hypot(me.vx,me.vy)/180)*2
    hud.open=want
    const radius=hud.open+(s.hex?0:kick*4.2)
    for(const outline of [true,false]){
      if(!sights)for(let i=0;i<4;i++){
        const x=cos(i*PI/2),y=sin(i*PI/2)
        poly(c,null,outline?'#090e10c9':color,outline?3.3:1.4,cx+x*radius,cy+y*radius,cx+x*(radius+6),cy+y*(radius+6))
      }
      oval(c,cx,cy,outline?2.2:1.45,outline?2.2:1.45,outline?INK:sights?'#ec582a':color)
    }
    // One clean beat. A head hit has an upper notch, a critical hit a
    // diamond. A takedown opens this marker instead of adding another X.
    const down=clamp(1-(hud.time-hud.kill)/.29,0,1)
    if(hit>0||down>0){
      const tint=down?ALERT:hud.head?'#ffe4a3':hud.critical?ALERT:CHALK
      const far=7+(down?11*(1-down):0),span=down?7:4.5
      c.save();c.globalAlpha=clamp(max(hit*9,down*1.8),0,1)
      for(const outline of [true,false]){
        const ink=outline?INK:tint
        for(const dx of [-1,1])for(const dy of [-1,1])
          poly(c,null,ink,outline?4.4:down?2.7:2,cx+dx*far,cy+dy*far,cx+dx*(far+span),cy+dy*(far+span))
        if(hud.head)poly(c,null,ink,outline?4.2:2,cx-5,cy-far-6,cx,cy-far-10,cx+5,cy-far-6)
        else if(hud.critical)poly(c,ink,null,0,cx,cy-far-10,cx+3,cy-far-7,cx,cy-far-4,cx-3,cy-far-7)
      }
      if(hud.amount&&hit>0)text(c,'−'+hud.amount,cx+26,cy-18-(.2-hit)*28,13,tint,INK,'left')
      c.restore()
    }
    c.restore()
    if(me.dashCd>.001){
      const full=me.dashMax||2.7
      c.beginPath();c.arc(cx,cy,22,.2*PI,(.2+.6*(1-me.dashCd/full))*PI);paint(c,null,AQUA,1.6)
    }
  }
  const guide=me.dead||s.stage>1||hud.fire>=0?0:clamp((4-s.t)*2,0,1)
  bars(c,me,w,h,touch,small,port,options.dock,!!s.range,guide)
  if(s.hex){
    let row=0
    for(const e of r.feed||[]){
      if(e.at<s.t-3||row>=(small||port?1:2))continue
      const killer=s.players.find(p=>p.id===e.k),victim=s.players.find(p=>p.id===e.v)
      if(!killer||!victim)continue
      // Falls and the blast of the core have a victim but no rival behind them.
      const label=killer===victim?victim.name+'  意外出局':killer.name+'  '+(GUNS[e.gun]?.name||GRENADES[e.gun]?.name||'技能')+(e.wall?' · 穿墙':'')+(e.head?' · 爆头  ':'  ')+victim.name
      const y=top+row++*24+(port&&(r.planted>=0||r.sites.some(z=>z.plant>0))?39:
        !touch&&!port?(small?30:12):0)
      const line=port||small?killer===victim?label:killer.name+'  '+(e.head?'◇':'›')+'  '+victim.name:label
      c.font='650 11px '+family
      const span=min(c.measureText(line).width+18,port?w-148:256)
      if(span<80)continue
      fill(c,w-16-span,y,span,21,BG)
      c.fillStyle=killer.team===me.team?AQUA:ALERT;c.textAlign='right';c.textBaseline='middle'
      c.fillText(line,w-25,y+10.5,span-15)
    }
    if(me.flash>0)fill(c,0,0,w,h,'rgba(205,215,224,'+min(.97,me.flash*1.8)+')')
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
    if(port||small)hudLabel(c,status.slice(0,2).join('  /  '),w-73,top+(port?83:38),GOLD,11)
    else hudLabel(c,status.join('   /   '),cx,h-69,GOLD,13)
  }
  if(r.winner>=0||me.dead){
    const win=r.winner===me.team
    fill(c,0,0,w,h,r.winner>=0?'#0b0f121c':'#0b0f123c')
    const line=r.winner>=0?(win?'胜利 · ':'失利 · ')+(r.reason||'回合结束'):s.hex?'已出局 · 等待晶核结算':me.dead.toFixed(1)+' 秒后返场'
    hudLabel(c,line,cx,cy,r.winner<0?CHALK:win?AQUA:ALERT,small?21:27)
    if(r.winner>=0)hudLabel(c,'一队 '+r.teams[0]+'   /   '+r.teams[1]+' 二队',cx,cy+48,CHALK,16)
  }
  if(s.hex&&!options.watching&&!(me.flash>.25))badge(c,s,options.localId??me.id,w,h,options.steady)
  c.restore()
}
