import {ahead,at,clamp,distance,mix,near,TAU} from '../rules.js'
import {AMBER,MINT,ROSE,PANEL,LIGHT,high,atY} from './overlay.js'
import {DOORS,TEA,WALLS,SERVE,WAY,TABLE,endOf,carryTarget,pivotTarget} from '../games/carry.js'
import {POLES,jumpTo,jumpSeconds,strength,landingZ,tolerance,reachLedge} from '../games/lion.js'
import {VENTS,HOOP,currentHoop,fanPlace,flightPreview,gust} from '../games/kite.js'
import {riverDistance,waveTime,gateTime,crest,landingX,RIVER} from '../games/boat.js'
import {breaker} from './breaker.js'
import {BASE,ARCHES,DRIFTS,radius,canPack,canPush,snowReach,centreLimit,SNOW_BASE} from '../games/snowball.js'
const PI=Math.PI
const SIDES=[-1,1]

export function carry(v){
  const {f,p,s}=v,q=f.tables[p.pair]
  for(const w of WALLS){
    const axis=w.d>w.w,span=axis?w.d:w.w,n=Math.ceil(span/2.65)
    // Retain the collision line; lower the roof as the table passes it.
    const height=axis?.72:mix(.16,.72,clamp((q.z+1.64-w.z)/1.76))
    for(let j=0;j<n;j++){
      const d=(j+.5)*span/n-span*.5
      v.prop('t/garden',w.x+(axis?0:d),0,w.z+(axis?d:0),[span/n/4.1,height,1],axis?PI/2:0)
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
  }
  for(const [i,spot] of TEA.entries()){
    const active=q.gates>i&&q.soups<3&&!(q.used&(1<<i))
    const filling=active&&distance(spot,q)<TABLE.tea&&q.tea>0
    if(active)v.cues.disc(spot,TABLE.tea,{style:filling?'charge':'range',color:MINT,progress:filling?q.tea/2:1})
    if(i===0)v.prop('teaStand',-2.41,0,.1,.77,PI/2)
    else v.prop('teaStand',2.72,0,-9.95,.83)
    if(active&&!filling)v.tag(high(spot,.1),'补汤')
  }
  for(const [i,[x,z]] of WAY.entries())if(i&&i!==4){
    const [a,b]=WAY[i-1]
    v.link(at(a,b),at(x,z),'#f7d48d',{width:.041,dash:true})
  }
  v.cues.disc(SERVE,TABLE.serve,{style:q.gates===3?'charge':'range',color:q.soups>=2?AMBER:ROSE,alpha:q.gates===3?1:.43})
  if(q.press>0||q.pivot)v.cues.box(q,TABLE.half+TABLE.handle,TABLE.width,{
    angle:q.a,style:q.press?'warn':'range',color:q.press?ROSE:AMBER,progress:q.press||0})
  if(v.cache.soups>q.soups)v.cues.impact(q,TABLE.half+TABLE.handle,{depth:TABLE.width,angle:q.a,color:ROSE})
  if(v.cache.gates<q.gates)v.cues.impact(DOORS[q.gates-1],1.38,{color:MINT})
  v.cache.soups=q.soups;v.cache.gates=q.gates
  if(!q.served){
    const [x,z,a]=carryTarget(q)
    for(const hand of s.players.filter(a=>!a.hidden)){
      if(q.pivot&(1<<hand.side))continue
      // The free hand travels around the held handle, not the centre.
      const goal=q.pivot?pivotTarget(q,hand.side):endOf({x,z,a},hand.side)
      if(distance(hand,goal)>1.05){
        const own=hand===p
        v.cues.disc(goal,.62,{style:'target',color:own?MINT:AMBER,alpha:own?.92:.42})
        if(own)v.cues.arrow(hand,goal,{style:'route',width:.24,color:MINT})
      }
    }
  }
  if(q.gates===3&&!q.served)v.tag(high(SERVE,.32),q.soups<2?'补汤':'上席',{edge:true,bg:AMBER,fg:PANEL,bar:q.tea>0?q.tea/2:undefined})
  v.prop('carryTable',q.x,.09,q.z,1,-q.a,undefined,q.tilt*.11*Math.cos(v.t*3.4),q.press*.09)
  for(let i=0;i<q.soups;i++){
    const d=(i-1)*.912,x=q.x+Math.cos(q.a)*d,z=q.z+Math.sin(q.a)*d
    v.prop('bowl',x,1.14,z,1.05)
    v.prop('soup',x,1.43,z,1,-q.a,undefined,.4*q.tilt*Math.sin(v.t*6),.36*q.tilt*Math.cos(v.t*5))
  }
  if(q.press>.44)v.tag(high(q,2.35),'将洒',{bg:ROSE,fg:PANEL,priority:6})
  for(const a of s.players){
    if(a.hidden)continue
    const pos=v.at(a)
    pos.pose=q.served?'cheer':'hold';pos.a=q.served?PI/2:q.a+(a.side?0:PI)
    if(q.pivot&(1<<a.side)){
      v.pad(pos,1.23,AMBER,{dash:12,alpha:1})
      if(q.pivot===3)continue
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
      if(on)v.cues.disc(spot,.949,{y:1.045,style:q.marked?'charge':'target',color})
      if(on&&q.state==='ready')v.tag(high(spot,1.42),q.far?'远桩':'近桩',{size:13,bg:color,fg:PANEL,priority:6,edge:true})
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
  if(q.state==='ready'||q.state==='air'){
    const charging=q.state==='ready'&&q.marked&&q.charge>0
    const error=charging?q.charge-strength(q):q.state==='air'?q.error:0
    const goal=at(b.x,landingZ(q,error)),good=Math.abs(error)<=tolerance(q)
    const color=good?q.marked?MINT:AMBER:ROSE
    v.link(high(a,1.13),high(goal,1.12),color,{arch:q.far?2.9:2.2,dash:true,steps:18,width:.04})
    if(charging||q.state==='air'){
      const depth=b.z-landingZ(q,tolerance(q))
      v.cues.box(b,.48,depth,{style:'target',color:MINT,y:1.075})
      v.cues.box(goal,.51,.044,{style:'charge',color,y:1.115})
    }
  }
  if(v.cache.pole<q.pole)v.cues.impact(a,.93,{y:1.09,color:MINT})
  v.cache.pole=q.pole
  // Keep the two dancers on opposite halves of the pole. Their actual
  // shoulders carry the two ends of the hide through takeoff and handoff.
  const age=q.age+v.lag
  let x=q.x,z=q.z,lift=q.y
  if(q.state==='air'){
    const u=clamp(age/jumpSeconds(q))
    x=mix(a.x,b.x,u);z=mix(a.z,landingZ(q,q.error),u)
    lift=Math.sin(PI*u)*(q.far?2.9:2.2)
  }
  const angle=q.state==='turn'?PI*(1-clamp(age/.95)):0
  const dx=.68*Math.cos(angle)-.24*Math.sin(angle),dz=.24*Math.cos(angle)+.68*Math.sin(angle)
  const frontSpot={x:x-dx,z:z-dz},backSpot={x:x+dx,z:z+dz}
  const dip=q.state==='ready'?q.charge*.57:0
  const lean=q.state==='air'?.26*Math.cos(age*3.5):q.state==='edge'?.38:.057*Math.sin(t*4)
  const y=lift+3.58-dip
  const look=angle+(q.marked?clamp((b.x-a.x)*.19,-.71,.71):.317+.16*Math.sin(t*2))
  v.prop('lionHead',frontSpot.x,y+.148,frontSpot.z,.768,look,undefined,lean-.064)
  v.prop('lionJaw',frontSpot.x+.161*Math.sin(look),y-.156,frontSpot.z+.17*Math.cos(look),
    .789,look,undefined,lean+.32+.18*Math.cos(v.t*9))
  v.prop('lionTail',backSpot.x,y-.324,backSpot.z,[.884,.814,1.18],PI/2-angle,undefined,.145*Math.sin(t*6))
  v.link(high(backSpot,y-.36),high(frontSpot,y-.18),ROSE,{width:.395,arch:.075,light:false,steps:3})
  for(const hero of v.s.players){
    if(hero.hidden)continue
    const front=q.head===hero.side,a=v.at(hero),mark=front?frontSpot:backSpot
    a.x=mark.x;a.z=mark.z;a.y=lift+1
    a.size=hero===p?(v.tall?1.035:.93):.823
    a.pose=dip||q.state==='edge'?'low':'raise'
    a.floor=q.state==='air'?-1.24:1
    a.a=PI/2+angle+(front?.18:-.19)
    a.noPin=true
    if(hero.i===p.i&&v.s.watching==null)v.layer?.pin(high(a,1.53),(front?-1:1)*22)
  }
  if(q.state==='ready'&&q.marked&&!q.cancel){
    v.paint((c,o)=>{
      const pt=o.project(high(q,.94)),w=116*o.unit,x=pt.x-w*.5,y=clamp(pt.y+19*o.unit,o.ceiling+14,o.h-(v.tall?199:o.touch?68:86))
      c.fillStyle=PANEL;c.beginPath();c.roundRect(x-5,y-5,w+10,20,9);c.fill()
      c.fillStyle='#67727c';c.fillRect(x,y,w,10)
      const eps=tolerance(q)
      c.fillStyle=MINT;c.fillRect(x+(strength(q)-eps)*w,y,eps*2*w,10)
      c.fillStyle=PANEL
      for(const side of SIDES)c.fillRect(x+(strength(q)+eps*side)*w-1,y-2,2,14)
      c.fillStyle=LIGHT;c.fillRect(x+q.charge*w-2,y-3,4,16)
      if(q.charge>0){
        const dir=q.draining?-1:1,tip=x+q.charge*w+dir*9
        c.beginPath();c.moveTo(tip,y+5);c.lineTo(tip-dir*5,y+1);c.lineTo(tip-dir*5,y+9);c.fill()
      }
      o.block(pt.x,y,w+10,25)
    })
  }
  if(reachLedge(q)&&q.head===p.side)v.cues.disc(b,1.14,{style:'warn',y:1.07,color:ROSE,progress:1-(jumpSeconds(q)-age)/.28})
  if(q.state==='air'&&q.grip)v.cues.disc(b,1.14,{style:'charge',y:1.07,color:q.lift?MINT:AMBER})
  if(q.state==='edge'||q.state==='caught'){
    const edge=q.state==='edge',progress=clamp(age/(edge?1:2.25))
    v.cues.disc(b,1.14,{style:'warn',y:1.07,color:edge?ROSE:AMBER,progress})
  }
}
export function kite(v){
  const {s,p,f}=v,k=f.kite,active=currentHoop(f),pilot=v.at(f.pilot)
  if(f.rearm&(1<<p.i))v.tag(high(v.at(p),2.68),'松开再按',{bg:AMBER,fg:PANEL,priority:7})
  pilot.pose='hold'
  const anchor=high(pilot,1.28),q={x:k.x,y:k.h,z:-4}
  v.link(anchor,q,'#ffebb0',{arch:-.53,width:.021})
  if(!active){
    for(let i=0;i<8;i++){
      const pos={x:q.x+.29*Math.sin(v.t*4.67-i*.57),y:q.y-i*.193-.48,z:q.z+.14*i}
      v.prop('point',pos.x,pos.y,pos.z,.094-i*.006,0,i%2?AMBER:ROSE)
    }
  }
  v.layer?.reserve(q,1.16)
  v.prop('swallow',q.x,q.y,q.z,.79,.1*Math.sin(2.5*v.t),undefined,-.13,.17*Math.sin(3*v.t)+.09*gust(s))
  v.shade(q.x,0,-4,1.12,.58,.55)
  for(const [i,h] of f.rings.entries()){
    if(h.hit)continue
    const target=atY(at(h.x,-4),h.h),on=active===h
    v.prop('band',h.x,h.h,-4.03,[HOOP.scrape*v.layout.x,HOOP.scrape,1],0,on?AMBER:'#a9babc')
    if(on){
      // Leave the opening itself free for the kite and the trajectory.
      v.layer?.reserve(target,HOOP.scrape*v.layout.x,HOOP.scrape)
      const tag=atY(at(h.x-Math.sign(h.x)*(v.tall?2.91:2.44),-4),h.h)
      if(!f.caught)v.tag(tag,i===0?'风力':f.screen?'风屏':'横风',{bg:AMBER,fg:PANEL,edge:true,priority:6,leader:false,
        bar:i===0?f.wind:f.screen?f.screen/4:null,color:PANEL})
      v.cues.disc(target,HOOP.pass,{upright:true,y:h.h,style:'range',color:LIGHT})
      if(f.scrape>0||f.caught)v.cues.band(target,HOOP.pass,HOOP.scrape,{upright:true,y:h.h,style:'warn',color:ROSE,progress:f.scrape/HOOP.time})
    }
    for(const d of SIDES)v.prop('p/banner',h.x+HOOP.scrape*d,h.h-.49,-4.03,[.24,1.07,.56],.14)
  }
  if(v.cache.passed<s.progress){
    const last=f.rings.filter(h=>h.hit).at(-1)
    if(last)v.cues.impact(at(last.x,-4),HOOP.pass,{upright:true,y:last.h,color:MINT})
  }
  v.cache.passed=s.progress
  if(active&&!f.caught){
    if(v.cache.flight!==f||v.cache.forecastTime!==s.t){
      v.cache.flight=f;v.cache.forecastTime=s.t;v.cache.path=flightPreview(s)
    }
    const path=v.cache.path
    for(const [i,guess] of path.entries())v.prop('point',guess.x,guess.h,-4,.058+i*.009,0,i===path.length-1?LIGHT:AMBER)
  }
  if(f.rings[0].hit&&!f.rings[1].hit&&gust(s)){
    for(let j=0;j<3;j++){
      const b=Math.sign(gust(s)),x=b*((v.t*7+j*.6)%8-4),h=3.6+j*.26
      v.link({x,y:h,z:-3.5},{x:x+b*(1.15+j*.35),y:h,z:-3.5},'#b6edfc',{width:.029})
    }
  }
  if(f.caught)v.tag(high(q,1.56),'挂线',{edge:true,priority:8,bg:ROSE,fg:PANEL})
  if(active&&p.i!==f.pilot){
    const vent=near(VENTS,p),focus=fanPlace(f)
    if(!f.caught&&distance(p,vent)>=HOOP.wind)v.cues.arrow(p,vent,{style:'route',width:.22,color:AMBER})
    else if((f.caught||!f.rings[0].hit)&&ahead(p,focus)<=(f.caught?.25:0)){
      const u=Math.min(1,2.24/distance(p,focus))
      v.cues.arrow(p,at(mix(p.x,focus.x,u),mix(p.z,focus.z,u)),{width:.25,color:AMBER})
    }
  }
  VENTS.forEach((a,i)=>{
    const on=f.fans[i]>0
    v.prop('windmill',a.x,.055,a.z,1.22,v.t*(on?6:.62))
    if(active)v.cues.disc(a,HOOP.wind,{style:on?'charge':'range',color:on?MINT:AMBER,
      progress:on?f.fans[i]/HOOP.fan:1,alpha:p.i===f.pilot&&!on?.39:.78})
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
    const q=v.at(a),left=(f.oars[a.i]?f.sides[a.i]:a.x)<0,side=left?-1:1
    if(f.oars[a.i]>0){
      const t=f.oars[a.i]/RIVER.tap
      v.prop('paddle',q.x,.96,q.z,1.21,left?PI:0,undefined,0,-.52+.27*Math.cos(TAU*t))
      q.a=-PI/2+side*.43
    }
    if(f.crouch[a.i])q.pose='low'
  }
  const decks=v.tall?11:8
  for(const side of SIDES){
    for(let j=0;j<decks;j++){
      // Keep the near bank phase when rotating to a taller, longer view.
      const z=(j*5.65+drift)%(decks*5.65)-25-(decks-8)*5.65,x=side*10.25-f.x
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
    const z=-4.91-Math.max(0,riverDistance(j,v.now)),x=f.course[j]-f.x
    if(z< -24)continue
    for(const side of SIDES)v.prop('markerBuoy',x+side*RIVER.gate,-.53,z,1.16,side<0?PI:0,j===i?AMBER:LIGHT)
    const q=atY(at(x,z),-.61)
    const aligned=Math.abs(x)<=RIVER.gate
    v.cues.box(q,RIVER.gate,.14,{style:'charge',color:aligned?MINT:AMBER,y:-.54})
    if(j===i){
      const projected=landingX(f)-f.x,coast=Math.abs(x-projected)<=RIVER.gate
      if(Math.abs(projected)>.36)v.cues.disc(at(projected,z),.35,{style:'target',color:coast?MINT:ROSE,y:-.41})
      if(!aligned&&!coast)v.cues.arrow(at(0,-4.91),q,{style:'route',width:.33,color:AMBER,y:-.43})
    }
    if(j===i)v.tag(high(q,1.48),'水门 '+Math.max(1,Math.ceil(gateTime(j)-s.time))+'s',{priority:5,edge:true,bg:aligned?MINT:AMBER,fg:PANEL})
  }
  if(v.cache.gate<i)v.cues.impact(at(0,-4.91),RIVER.gate,{depth:.19,color:f.passed[i-1]?MINT:ROSE,y:.6})
  v.cache.gate=i
  if(Math.abs(f.speed)>.36)v.cues.arrow(at(0,-4.03),at(f.speed*.42,-4.03),{width:.22,color:LIGHT,y:.65})
  const wave=waveTime(i)-s.time
  const d=i<8&&i%2===1&&wave<3.52&&wave>-.56?crest(i):0
  breaker(v,d,wave-v.lag)
  if(d&&wave>0){
    const reach=(1.86-RIVER.cover)/2,centre=at(d*(RIVER.cover+reach),0)
    v.cues.box(centre,reach,3.46,{style:f.protect?'charge':'warn',progress:1-wave/3.52,color:f.protect?MINT:ROSE,y:.12})
    v.cues.arrow(at(d*(2.24+Math.min(2,wave)),0),at(d*1.25,0),{color:LIGHT,y:.64,width:.36})
    if(!f.protect)v.tag(atY(at(d*2.55,0),1.74),'压船',{priority:7,bg:ROSE,fg:PANEL})
  }else if(i<8){
    const delta=f.course[i]-landingX(f)
    if(Math.abs(delta)>RIVER.gate*.62&&Math.sign(delta)*v.p.x>=-RIVER.oar){
      const goal=at(-Math.sign(delta)*1.31,v.p.z)
      v.cues.arrow(v.p,goal,{style:'route',color:MINT,width:.2,y:.23})
    }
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
    if(Math.abs(b.z-z)<4.7&&!f.lock)v.tag(at(3.59,z),'雪带 +1',{bg:'#2e6a90',size:12})
  }
  ARCHES.forEach((g,i)=>{
    const wide=radius(g.max)+1.37,hot=f.caught===i
    for(const d of SIDES){
      const a=g.x+wide*d,far=7.2*d
      v.prop('p/pole',a,0,g.z,[1.2,.48,1.2])
      v.prop('wayflag',a,2.14,g.z,.64,d<0?PI:0,hot?ROSE:AMBER)
      v.prop('t/garden',(a+far)/2,0,g.z,[Math.abs(far-a)/4.1,.7,.85])
    }
    if(f.gate===i)v.tag(high(g,2.45),'≤ '+g.max+' 格',{bg:hot?ROSE:PANEL,fg:hot?PANEL:LIGHT,edge:true,priority:5})
    if(f.gate===i){
      const span=centreLimit(g,b.size)
      if(span)v.cues.box(at(g.x,g.z-.15),span,.095,{style:'charge',color:Math.abs(b.x-g.x)<=span?MINT:AMBER})
      else v.cues.box(at(g.x,g.z+r),wide,.16,{style:'live',color:ROSE})
    }
  })
  v.layer?.reserve(atY(b,r),r*.88)
  v.prop('snow',b.x,r,b.z,r,v.t*.03,undefined,b.roll)
  v.shade(b.x,.016,b.z,1.27*r,r*1.27)
  v.tag(high(b,r*2+.43),b.size+' 格',{bg:b.size===5?MINT:AMBER,fg:PANEL,priority:6,edge:true})
  const target=ARCHES[f.gate]||BASE
  if(v.cache.size!==undefined&&v.cache.size!==b.size)v.cues.impact(b,r,{color:v.cache.size<b.size?MINT:AMBER})
  v.cache.size=b.size
  if(!canPush(p,b)){
    const contact=at(b.x-Math.cos(Math.atan2(target.z-b.z,target.x-b.x))*(r+.68),b.z-Math.sin(Math.atan2(target.z-b.z,target.x-b.x))*(r+.68))
    const k=Math.min(1,2.8/Math.max(.01,distance(p,contact)))
    v.cues.arrow(p,at(mix(p.x,contact.x,k),mix(p.z,contact.z,k)),{width:.31,color:'#275882'})
  }else if(canPack(f,p)){
    v.cues.arrow(p,b,{style:'route',width:.24,color:MINT})
  }else{
    const push=Math.atan2(b.z-p.z,b.x-p.x)
    v.cues.arrow(b,at(b.x+Math.cos(push)*(r+1.21),b.z+Math.sin(push)*(r+1.21)),{color:AMBER,width:.29})
  }
  v.cues.disc(b,snowReach(b),{style:f.lock>0?'charge':'range',color:'#29537b',progress:1-f.lock,alpha:.73})
  if(Math.hypot(b.vx,b.vz)>.65)v.cues.arrow(b,at(b.x+b.vx*.73,b.z+b.vz*.73),{style:'route',color:'#386a88',width:.22})
  for(const q of f.chips)v.prop('snow',q.x,.26,q.z,.28)
  for(const a of s.players)if(f.carrying[a.i]){
    const q=v.at(a)
    v.prop('snow',q.x,2.36,q.z,.31)
  }
  const q=v.at(p)
  v.prop('shovel',q.x+.77,.62,q.z,.76,-q.a,undefined,0,q.pose==='shovel'?1.5:-.38)
  v.cues.disc(BASE,SNOW_BASE,{style:b.size===5?'charge':'target',color:b.size===5?MINT:'#35678c'})
  v.prop('t/snowman',BASE.x,0,BASE.z-2.76,1.22)
  if(!ARCHES[f.gate])v.tag(high(BASE,.5),'底座 5 格',{edge:true,priority:6})
}
