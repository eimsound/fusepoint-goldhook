import {at,clamp,distance,mix,TAU} from '../rules.js'
import {AMBER,MINT,ROSE,PANEL,LIGHT,high,atY} from './overlay.js'
import {DOORS,TEA,WALLS,SERVE,WAY,TABLE,endOf,nextWaypoint} from '../games/carry.js'
import {POLES,jumpTo,strength} from '../games/lion.js'
import {VENTS,currentHoop,flightPreview,gust} from '../games/kite.js'
import {riverDistance,waveTime,crest} from '../games/boat.js'
import {BASE,ARCHES,DRIFTS,radius} from '../games/snowball.js'
const PI=Math.PI
const SIDES=[-1,1]

export function carry(v){
  const {f,p,s}=v,q=f.tables[p.pair]
  for(const w of WALLS){
    const axis=w.d>w.w,span=axis?w.d:w.w,n=Math.ceil(span/2.65)
    for(let j=0;j<n;j++){
      const d=(j+.5)*span/n-span*.5
      v.prop('t/garden',w.x+(axis?0:d),0,w.z+(axis?d:0),[span/n/4.1,.72,1],axis?PI/2:0)
    }
  }
  for(const [i,g] of DOORS.entries()){
    const turn=i===2
    for(const side of SIDES){
      const x=g.x+(turn?0:1.79*side),z=g.z+(turn?1.79*side:0)
      v.prop('p/pole',x,.03,z,[.97,.39,.97])
      v.prop('t/lantern',x,2.38,z,.826)
    }
    v.pad(g,turn?.47:1.73,q.gates>i?MINT:i===q.gates?AMBER:LIGHT,
      {rect:true,depth:turn?1.73:.47,dash:i===q.gates?0:12,fill:.28})
    if(q.gates===i)v.tag(high(at(g.x+(turn?0:2.1),g.z+(turn?1.82:0)),1.22),'第 '+(i+1)+' 门',{edge:true,priority:6,bg:AMBER,fg:PANEL})
  }
  for(const [i,spot] of TEA.entries()){
    v.pad(spot,1.16,MINT,{alpha:.65,dash:10,progress:q.tea?q.tea/2:1})
    if(i===0)v.prop('teaStand',-2.41,0,.1,.77,PI/2)
    else v.prop('teaStand',2.72,0,-9.95,.83)
    if(q.soups<3&&!(q.used&(1<<i)))v.tag(high(spot,.1),'补汤',{bar:q.tea/2})
  }
  for(const [i,[x,z]] of WAY.entries())if(i&&i!==4){
    const [a,b]=WAY[i-1]
    v.link(at(a,b),at(x,z),'#f7d48d',{width:.041,dash:true})
  }
  v.pad(SERVE,1.56,'#ffd574',{rect:true,depth:1.7,fill:.21})
  if(!q.served){
    const [x,z,a]=WAY[nextWaypoint(q)]
    for(const hand of s.players.filter(a=>!a.hidden)){
      const goal=endOf({x,z,a},hand.side)
      if(distance(hand,goal)>1.05){
        const own=hand===p
        v.pad(goal,.625,own?MINT:AMBER,{alpha:.77,dash:7})
        v.link(hand,goal,own?MINT:'#e9d392',{arch:.061,dash:true,width:own?.044:.023})
      }
    }
  }
  if(q.gates===3&&!q.served)v.tag(high(SERVE,.32),'上席',{edge:true,bg:AMBER,fg:PANEL})
  v.prop('carryTable',q.x,.09,q.z,1,-q.a,undefined,q.tilt*.11*Math.cos(v.t*3.4),q.press*.09)
  v.shade(q.x,.01,q.z,1.53,1.47)
  for(let i=0;i<q.soups;i++){
    const d=(i-1)*.912,x=q.x+Math.cos(q.a)*d,z=q.z+Math.sin(q.a)*d
    v.prop('bowl',x,1.14,z,1.05)
    v.prop('soup',x,1.43,z,1,-q.a,undefined,.4*q.tilt*Math.sin(v.t*6),.36*q.tilt*Math.cos(v.t*5))
  }
  if(q.press>.02)v.tag(high(q,2.35),'快洒了',{bar:q.press,color:ROSE,priority:6})
  for(const a of s.players){
    if(a.hidden)continue
    const pos=v.at(a)
    pos.pose=q.served?'cheer':'hold';pos.a=q.served?PI/2:q.a+(a.side?0:PI)
    if((a.side===1&&q.pivot===2)||(a.side===0&&q.pivot===1)){
      v.pad(pos,1.23,AMBER,{dash:12,alpha:1})
      const origin=endOf(q,a.side)
      let last=null
      for(let i=-10;i<=10;i++){
        const r=q.a+(a.side?0:PI)+i*.095
        const target=at(origin.x+Math.cos(r)*TABLE.reach*2,origin.z+Math.sin(r)*TABLE.reach*2)
        if(last&&i%2===0)v.link(last,target,AMBER)
        last=target
      }
    }
  }
}
export function lion(v){
  const {p,f,t}=v,q=f.lions[p.pair],next=jumpTo(q)
  for(const [j,spot] of POLES.entries()){
    const on=j===next&&q.state!=='finish'
    v.prop('plumPost',spot.x,0,spot.z,j===q.pole&&q.state!=='finish'?[1.24,1,1.11]:1)
    if(on||j===q.pole||j===q.pole+1||j===q.pole+2){
      const color=on?q.marked?MINT:AMBER:LIGHT
      v.pad(atY(spot,1),1.03,color,{alpha:on?.94:.44,dash:on&&!q.marked?10:0,fill:on?.25:.063})
      if(j!==q.pole&&q.state!=='air')v.tag(high(spot,1.42),(on?(q.far?'远桩 ':'近桩 '):'')+(j+1),{size:13,bg:on?color:PANEL,fg:on?PANEL:LIGHT,priority:on?6:2,edge:on})
    }
    if(j===7&&q.state!=='finish')v.prop('greens',spot.x,1.36+.18*Math.sin(3*t),spot.z,1.24,t)
  }
  if(q.state==='finish'){
    // The dancers step out from under the lion and lift their prize.
    for(const dancer of v.s.players){
      if(dancer.hidden)continue
      const a=v.at(dancer),dir=dancer.side?1:-1
      a.x=q.x+dir*1.86;a.z=q.z+.19;a.y=1;a.a=PI/2;a.pose='cheer'
      v.prop('plumPost',a.x,0,a.z,1)
    }
    v.prop('lionHead',q.x,2.33,q.z,1.16,0,undefined,-.04)
    v.prop('lionJaw',q.x,1.88,q.z+.18,1.1,0,undefined,.32)
    v.prop('greens',q.x,1.95,q.z+1.08,1.24,.29)
    return
  }
  const a=POLES[q.pole],b=POLES[next]
  if(q.state==='ready')v.link(high(a,1.19),high(b,1.15),q.marked?MINT:AMBER,{arch:q.far?2.9:2.2,dash:true,steps:20,width:.041})
  // Keep the two dancers on opposite halves of the pole. Their actual
  // shoulders carry the two ends of the hide through takeoff and handoff.
  const spinning=q.state==='turn',angle=spinning?PI*(1-clamp(q.age/.95)):0
  const dx=.68*Math.cos(angle)-.24*Math.sin(angle),dz=.24*Math.cos(angle)+.68*Math.sin(angle)
  const frontSpot={x:q.x-dx,z:q.z-dz},backSpot={x:q.x+dx,z:q.z+dz}
  const dip=q.charge*.57
  const lean=q.state==='air'?.26*Math.cos(q.age*3.5):q.state==='edge'?.38:.057*Math.sin(t*4)
  const y=q.y+3.58-dip
  const look=angle+(q.marked?clamp((b.x-a.x)*.19,-.71,.71):.317+.16*Math.sin(t*2))
  v.prop('lionHead',frontSpot.x,y+.148,frontSpot.z,.768,look,undefined,lean-.064)
  v.prop('lionJaw',frontSpot.x+.161*Math.sin(look),y-.156,frontSpot.z+.17*Math.cos(look),
    .789,look,undefined,lean+.32+.18*Math.cos(v.t*9))
  v.prop('lionTail',backSpot.x,y-.324,backSpot.z,[.884,.814,1.18],PI/2-angle,undefined,.145*Math.sin(t*6))
  v.link(high(backSpot,y-.36),high(frontSpot,y-.18),ROSE,{width:.395,arch:.075,light:false,steps:3})
  for(const hero of v.s.players){
    if(hero.hidden)continue
    const front=q.head===hero.side,a=v.at(hero),mark=front?frontSpot:backSpot
    a.x=mark.x;a.z=mark.z
    a.size=hero===p?(v.tall?1.035:.93):.823
    a.pose=q.charge?'low':'raise'
    a.floor=q.state==='air'?-1.24:1
    a.a=PI/2+angle+(front?.18:-.19)
    a.noPin=true
    if(hero.i===p.i&&v.s.watching==null)v.tag(high(a,.88),front?'我 · 狮头':'我 · 狮尾',
      {bg:MINT,fg:PANEL,priority:10,dx:(front?-1:1)*(v.tall?57:64),dy:7})
  }
  if(q.state==='ready'&&q.marked){
    v.paint((c,o)=>{
      const pt=o.project(high(q,.94)),w=116*o.unit,x=pt.x-w*.5,y=clamp(pt.y+19*o.unit,o.ceiling+14,o.h-(v.tall?199:o.touch?68:86))
      c.fillStyle=PANEL;c.beginPath();c.roundRect(x-5,y-5,w+10,20,9);c.fill()
      c.fillStyle='#67727c';c.fillRect(x,y,w,10)
      const eps=q.far?.092:.155
      c.fillStyle=MINT;c.fillRect(x+(strength(q)-eps)*w,y,eps*2*w,10)
      c.fillStyle=LIGHT;c.fillRect(x+q.charge*w-2,y-3,4,16)
      o.block(pt.x,y,w+10,25)
    })
  }
  if(q.state==='edge'||q.state==='caught')v.tag(high(q,2.6),q.state==='edge'?'咬住桩沿':'翻上来',{priority:7,bg:ROSE,fg:PANEL,bar:1-q.age/(q.state==='edge'?1:2.25)})
}
export function kite(v){
  const {s,p,f}=v,k=f.kite,active=currentHoop(f),pilot=v.at(f.pilot)
  pilot.pose='hold'
  const anchor=high(pilot,1.28),q={x:k.x,y:k.h,z:-4}
  v.link(anchor,q,'#ffebb0',{arch:-.53,width:.021})
  if(!active){
    for(let i=0;i<8;i++){
      const pos={x:q.x+.29*Math.sin(v.t*4.67-i*.57),y:q.y-i*.193-.48,z:q.z+.14*i}
      v.prop('point',pos.x,pos.y,pos.z,.094-i*.006,0,i%2?AMBER:ROSE)
    }
  }
  v.prop('swallow',q.x,q.y,q.z,.79,.1*Math.sin(2.5*v.t),undefined,-.13,.17*Math.sin(3*v.t)+.09*gust(s))
  v.shade(q.x,0,-4,1.12,.58,.55)
  for(const [i,h] of f.rings.entries()){
    if(h.hit)continue
    const target=atY(at(h.x,-4.51),h.h),on=active===h
    v.prop('band',h.x,h.h,-4.51,1.48,0,on?AMBER:'#ccd8db')
    v.tag(high(target,1.74),i===0?'借风':'横风',{bg:on?AMBER:PANEL,fg:on?PANEL:LIGHT,edge:on,priority:on?6:0})
    for(const d of SIDES)v.prop('p/banner',h.x+1.44*d/v.layout.x,h.h-.49,-4.51,[.24,1.07,.56],.14)
    if(on){
      for(let j=0;j<6;j++){
        const a=j*PI/3+v.t*.23
        v.prop('point',h.x+1.48*Math.cos(a)/v.layout.x,h.h+1.48*Math.sin(a),-4.51,.085,0,'#fff5ce')
      }
    }
  }
  if(active&&!f.caught){
    for(const guess of flightPreview(s))v.prop('point',guess.x,guess.h,-4,.065,0,AMBER)
  }
  if(f.rings[0].hit&&!f.rings[1].hit&&gust(s)){
    for(let j=0;j<3;j++){
      const b=Math.sign(gust(s)),x=b*((v.t*7+j*.6)%8-4),h=3.6+j*.26
      v.link({x,y:h,z:-3.5},{x:x+b*(1.15+j*.35),y:h,z:-3.5},'#b6edfc',{width:.029})
    }
  }
  if(f.caught)v.tag(high(q,1.56),'扇风解开',{edge:true,priority:8,bg:ROSE,fg:PANEL})
  if(p.i!==f.pilot)v.tag(high(pilot,2.55),'牵线',{size:12})
  VENTS.forEach((a,i)=>{
    const on=f.fans[i]>0
    v.prop('windmill',a.x,.055,a.z,1.22,v.t*(on?6:.62))
    v.pad(a,1.55,on?MINT:AMBER,{dash:8,alpha:.68,fill:.14})
    if(on)for(let j=0;j<5;j++){
      const t=(v.t*1.4+j*.2)%1
      const target={x:mix(a.x,k.x,t)+Math.sin(6*t)*.23,y:k.h*t,z:mix(a.z,-4,t)}
      v.prop('point',target.x,target.y,target.z,.077,0,'#f7ffff')
    }
    if(f.screens[i]>0)v.prop('reedScreen',a.x,0,a.z-.66,1.08,0)
  })
}
export function boat(v){
  const {s,f}=v,i=f.next,drift=v.now*2.55
  v.land.offset.value=drift
  const wakeX=f.speed*.22
  for(const d of SIDES){
    let prev
    for(let j=0;j<11;j++){
      const z=1.6+j*.85,side=d*(2.46+.18*j+.087*Math.sin(j+v.t*4))
      const point={x:side-wakeX*j*.095,z,y:-.53+.068*Math.sin(v.t*5+j)}
      if(prev&&j%3!==0)v.rod(prev,point,.062-j*.004,'#9fddd6',true)
      prev=point
    }
  }
  v.prop('ferry',0,-.027,0,1,0,undefined,.009*Math.sin(v.t*3),.009*f.speed)
  v.prop('p/drum',0,.632,-4.65,.57)
  for(const a of s.players){
    const q=v.at(a),left=a.x<0,side=left?-1:1
    if(f.oars[a.i]>0){
      const t=f.oars[a.i]/.42
      v.prop('paddle',q.x,.96,q.z,1.21,left?PI:0,undefined,0,-.52+.27*Math.cos(TAU*t))
      q.a=-PI/2+side*.43
    }
    if(f.crouch[a.i])q.pose='low'
  }
  for(const side of SIDES){
    for(let j=0;j<8;j++){
      const z=(j*5.65+drift)%45.2-25,x=side*10.25-f.x
      v.prop('p/deck',x,-.29,z,[1.05,1.13,1.46])
      v.prop(j%3?'l/cypress':'l/lampPost',x,.03,z,.68)
      v.prop('t/home',x+side*3.76,-.56,z,.751,-side*PI/2)
    }
    for(let j=0;j<5;j++){
      const z=(j*2.48+v.t*3.8)%12.4-5
      v.pad(atY(at(side*(2.21+.09*Math.max(z,0)),z),-.615),.2,'#c1f1e9',{depth:.76,alpha:.56,fill:.4})
    }
  }
  for(let j=i;j<Math.min(i+2,8);j++){
    const z=-riverDistance(j,v.now),x=f.course[j]-f.x
    if(z< -24)continue
    for(const side of SIDES)v.prop('markerBuoy',x+side*2.16,-.53,z,1.16,side<0?PI:0,j===i?AMBER:LIGHT)
    const q=atY(at(x,z),-.61)
    v.pad(q,2.45,AMBER,{rect:true,depth:.47,fill:.22})
    v.link(atY(at(0,-4.91),-.45),q,'#fcebb8',{dash:true,width:.056})
    if(j===i)v.tag(high(q,1.48),'水门 '+(j+1),{priority:5,edge:true,bg:AMBER,fg:PANEL})
  }
  const wave=waveTime(i)-s.time
  if(i<8&&i%2===1&&wave<3.52&&wave>-.56){
    const d=crest(i),x=d*(2.35+Math.max(wave,0)*1.52)
    for(let j=-9;j<=9;j++){
      const z=j*.53,h=.77+.19*Math.cos(v.t*5+j*.52),u=x+.15*Math.cos(j)
      v.prop('point',u,-.34,z,[.74,h+.31,.675],0,'#3b99b1')
      v.prop('point',u-.23*d,h-.164,z,[.31,.19,.48],0,'#cdf4ff')
    }
    v.tag(atY(at(d*2.55,0),1.74),f.protect?'已压住':'这侧压船',{priority:7,bg:f.protect?MINT:ROSE,fg:PANEL,bar:wave/3.52})
  }
}
export function snowball(v){
  const {s,p,f}=v,b=f.ball,r=radius(b.size)
  if(f.done){
    // Lift the delivered snowball onto its base. The scarf, eyes and nose
    // are visible from both the overhead camera and the team portrait.
    const k=clamp((3.6-s.left)*1.74),top=2.35*k
    v.prop('snow',0,.88,BASE.z,1.905)
    v.prop('snow',0,top,BASE.z,1.42)
    v.prop('snow',0,top+1.95,BASE.z,1.08)
    v.prop('band',0,top+1.22,BASE.z,1.01,0,ROSE,PI/2)
    v.prop('plate',.47,top+.87,BASE.z+1.03,[.34,.96,.1],0,'#b7322a',0,.31)
    v.rod({x:0,y:top+1.94,z:BASE.z+1},{x:.09,y:top+1.88,z:BASE.z+1.41},.143,'#fe8b2e',true)
    for(const d of SIDES){
      v.prop('point',d*.39,top+2.24,BASE.z+.95,.123,0,'#163449')
      v.rod({x:d*1.2,y:top+.4,z:BASE.z},{x:d*2.26,y:top+1.05,z:BASE.z},.072,'#623d2c')
    }
    for(const j of [-1,0,1])v.prop('point',j*.175,top+1.651+j*j*.058,BASE.z+.997,.062,0,'#45213a')
    for(const a of s.players){
      const pos=v.at(a),theta=Math.PI*.5+(a.i-(s.players.length-1)*.5)*Math.min(.74,3.97/s.players.length)
      pos.x=4.91*Math.cos(theta);pos.z=BASE.z+4.56*Math.sin(theta);pos.a=PI/2
    }
    return
  }
  for(const [i,z] of DRIFTS.entries()){
    if((f.used||0)&(1<<i))continue
    v.pad(at(0,z),7.4,'#f3faff',{rect:true,depth:.61,dash:36,fill:.65,alpha:.84})
    v.tag(at(3.59,z),'雪带 +1',{bg:'#2e6a90',size:12})
  }
  ARCHES.forEach((g,i)=>{
    const wide=radius(g.max)+1.37,hot=f.caught===i
    for(const d of SIDES){
      const a=g.x+wide*d,far=7.2*d
      v.prop('p/pole',a,0,g.z,[1.2,.48,1.2])
      v.prop('wayflag',a,2.14,g.z,.64,d<0?PI:0,hot?ROSE:AMBER)
      v.prop('t/garden',(a+far)/2,0,g.z,[Math.abs(far-a)/4.1,.7,.85])
    }
    v.tag(high(g,2.45),'限 '+g.max+' 格',{bg:hot?ROSE:PANEL,fg:hot?PANEL:LIGHT,edge:f.gate===i,priority:5})
    v.pad(g,wide,hot?ROSE:MINT,{rect:true,depth:.48,dash:14})
  })
  v.prop('snow',b.x,r,b.z,r,v.t*.03,undefined,b.roll)
  v.shade(b.x,.016,b.z,1.27*r,r*1.27)
  v.tag(high(b,r*2+.43),b.size+' 格',{bg:b.size===5?MINT:AMBER,fg:PANEL,priority:6,edge:true})
  const target=ARCHES[f.gate]||BASE
  if(distance(p,b)>r+1.34){
    const contact=at(b.x-Math.cos(Math.atan2(target.z-b.z,target.x-b.x))*(r+.68),b.z-Math.sin(Math.atan2(target.z-b.z,target.x-b.x))*(r+.68))
    v.pad(contact,.76,'#28557a',{dash:10,alpha:.86})
    v.link(p,contact,'#37688a',{dash:true,width:.04})
  }
  v.link(b,target,'#d08639',{dash:true,width:.038})
  for(const q of f.chips)v.prop('snow',q.x,.26,q.z,.28)
  for(const a of s.players)if(f.carrying[a.i]){
    const q=v.at(a)
    v.prop('snow',q.x,2.36,q.z,.31)
  }
  const q=v.at(p)
  v.prop('shovel',q.x+.77,.62,q.z,.76,-q.a,undefined,0,q.pose==='shovel'?1.5:-.38)
  v.pad(BASE,2.5,'#317da0',{dash:15,fill:.31})
  v.prop('t/snowman',BASE.x,0,BASE.z-2.76,1.22)
  if(!ARCHES[f.gate])v.tag(high(BASE,.5),'正好五格',{edge:true,priority:6})
}
