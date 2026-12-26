import {at,clamp,distance,mix,TAU} from '../rules.js'
import {AMBER,MINT,LIGHT,PANEL,ROSE,TEAM,SIDES,atY,high} from './overlay.js'
import {giveSpace} from './performers.js'
import {box,dot} from './sheets.js'
import {INK,brick,petalPosition,petalAt,mayPaint,mayWash,guardable} from '../games/ink.js'
import {ROOF,ballAt,landing,roofHeight,leap,eligible,playable,setTarget,smash,spikeDrift,outside} from '../games/volley.js'
import {TEE,HOUSE,suggestAt,shotPreview,RING,STONE,ICE,eligibleBrush,releasePower} from '../games/curling.js'
import {PLANK,selected,boardPos,buildable,reachBridge,saboteur,protection,afterStrike} from '../games/bridge.js'
import {BITE,flags,bitePoint,biteTarget,bodyScreen} from '../games/dragon.js'

const PI=Math.PI
export function ink(v){
  const {s,p,f}=v,sel=petalAt(p)
  giveSpace(v,1.21,.7)
  const petals=v.cache.petals??=[]
  for(const [i,tile] of f.bricks.entries()){
    const q=brick(i),sealed=tile.owner>=0
    const tint=sealed?TEAM[tile.owner]:i===f.gold?'#ffce51':'#d9d7bb'
    v.prop('stoneTile',q.x,-.063,q.z,1,0,tint)
    if(sealed||i===f.gold)v.cues.box(q,1.92,1.78,{style:sealed?'charge':'target',color:sealed?TEAM[tile.owner]:AMBER,
      y:.188,alpha:.94,progress:sealed?(tile.expires-s.time)/INK.lock:1})
    for(const [j,k] of tile.petals.entries()){
      const owner=s.players[k]
      v.prop('petal',q.x,.115,q.z,[.77,1.02,1.02],-j*PI/2,owner?TEAM[owner.team]:i===f.gold?'#9b6d34':'#94877a',0,PI/2)
      if(owner&&!sealed){
        const petal=petalPosition(i,j)
        v.pad(atY(petal,.302),.41,TEAM[owner.team],{rect:owner.team===1,fill:.64,alpha:.95})
      }
      const index=i*4+j
      if(!sealed&&k===p.i){
        const point=petalPosition(i,j)
        v.pad(atY(point,.342),.168,MINT,{fill:1,thick:.16})
        if(petals[index]===-1)v.cues.impact(point,.64,{y:.37,color:MINT,life:.22})
      }
      petals[index]=k
    }
    if(sealed){
      const age=INK.lock-tile.expires+s.time
      v.prop('seal',q.x,.222+Math.max(0,1-age*4)**2*1.6,q.z,1.02)
      // Echo the team's foot shape on the seal even when its name is hidden.
      v.pad(high(q,.196),.94,LIGHT,{rect:tile.owner===1,alpha:.91,fill:0,thick:.049})
      if(age<.24)v.cues.box(q,1.92,1.78,{y:.2,style:'impact',progress:age/.24,alpha:1-age/.24,color:TEAM[tile.owner]})
      if(i===sel.n||age<.45)v.tag(high(q,1.35),SIDES[tile.owner],{size:11,bg:TEAM[tile.owner],fg:PANEL})
    }else if(i===f.gold)v.tag(high(q,.66),'双分',{size:12,bg:AMBER,fg:PANEL,edge:true,priority:4})
  }
  for(const e of s.events)if(e.type==='shield'&&s.t-e.t<.52){
    const age=clamp((s.t-e.t)/.52)
    v.prop('guardSigil',e.x,.4+.71*age,e.z,.68*(1-age**3),0,undefined,-.63)
    v.cues.disc(e,.67,{style:'charge',y:.37,alpha:1-age,color:MINT})
  }
  for(const w of f.spray){
    const tile=f.bricks[w.n]
    if(tile.owner>=0||tile.petals[w.j]!==w.erase)continue
    const q=petalPosition(w.n,w.j),r=clamp((w.at-s.time)/INK.wash)
    const hostile=s.players[w.erase]?.team===p.team
    v.cues.disc(q,.64,{y:.356,style:hostile?'warn':'charge',color:hostile?ROSE:'#8fe6ff',progress:1-r})
    for(let i=0;i<5;i++){
      const angle=i*TAU/5
      v.prop('point',q.x+r*.72*Math.cos(angle),.48+Math.sin(r*PI)*.26,q.z+r*.72*Math.sin(angle),.088,0,'#9af4ff')
    }
  }
  if(sel.near){
    const q=petalPosition(sel.n,sel.j),tile=f.bricks[sel.n]
    const opponent=s.players[tile.petals[sel.j]]?.team===1-p.team&&tile.owner<0
    const defend=guardable(s,p,sel.n,sel.j)
    const usable=opponent?mayWash(s,p,sel.n,sel.j):mayPaint(s,p,sel.n,sel.j)||defend
    if(usable){
      const color=opponent?'#91efff':MINT
      v.cues.disc(q,.67,{style:'target',color,y:.37})
      v.cues.arrow(v.at(p),q,{color,width:.214,y:.365})
    }
  }
  for(const player of s.players){
    const q=v.at(player),swing=q.pose==='paint'
    q.y=.13
    v.prop('brush',q.x+.56,q.y+(swing?.18:.54),q.z+.28,.83,-q.a,undefined,.09,swing?.41*Math.sin(v.t*18):.43)
  }
}
export function volley(v){
  const {s,p,f}=v,b=f.ball
  giveSpace(v,1.34,.62)
  for(const d of [-1,1]){
    v.prop('netPole',0,1,d*5.47,1)
    if(f.saves[+(d>0)]){
      const x=d*ROOF.save,y=roofHeight(x)+.042
      v.link({x,y,z:-ROOF.z},{x,y,z:ROOF.z},d>0?'#bae9ff':'#ffb191',{width:.053})
    }
  }
  for(let j=-8;j<=8;j++)v.rod({x:0,y:1.22,z:j*.65},{x:0,y:3.08,z:j*.65},.021,'#8d826e')
  for(let j=0;j<4;j++)v.rod({x:0,y:1.21+j*.62,z:-5.44},{x:0,y:1.21+j*.62,z:5.44},j===3?.068:.017,j===3?'#f9e5bc':'#aa8a76')
  for(const a of s.players){
    const q=v.at(a)
    q.floor=roofHeight(q.x)
    q.y=q.floor+leap(f,a.i,v.now)
    if(q.y>q.floor+.08)q.pose='spike'
    if(f.last===a.i&&a.team===p.team&&a!==p)v.tag(high(q,2.64),'已触球',{size:11})
  }
  if(!b)return
  // Only the flying mesh and its trail advance between snapshots. Contact
  // eligibility and the playable disc stay on the referee's actual tick.
  const point=ballAt(b,s.time),shown=ballAt(b,v.now),to=landing(b),r=clamp((s.time-b.start)/b.duration)
  v.layer?.reserve(atY(shown,shown.h),.69)
  v.prop('silkBall',shown.x,shown.h,shown.z,1.09,v.t*4,undefined,v.t*3,1.21)
  v.shade(shown.x,roofHeight(shown.x)+.046,shown.z,.89,.81,.7)
  const floor=roofHeight(to.x),tint=b.side===p.team?AMBER:TEAM[b.side]
  for(let i=1;i<=5;i++){
    const a=ballAt(b,v.now-.035*i)
    v.prop('point',a.x,a.h,a.z,.145-.021*i,0,b.fast?AMBER:'#eff6df')
  }
  const own=b.side===p.team,can=eligible(s,p,point)&&f.last!==p.i&&f.touches<3
  const off=outside(to),save=!off&&f.saves[b.side]&&Math.abs(to.x)>ROOF.save
  const color=can?MINT:off?ROSE:tint
  v.cues.disc(to,.66,{style:'charge',y:floor+.066,progress:r,color,alpha:own?.98:.57})
  if(own){
    // A landing point and the area in which the ball can be played now
    // are different. The latter follows the flying ball, not its shadow's end.
    if(playable(s,p,point)&&f.last!==p.i&&f.touches<3)v.cues.disc(point,ROOF.reach,{style:can?'charge':'range',color:can?MINT:AMBER,y:roofHeight(point.x)+.07})
    if(!can&&(off||save||b.fast))v.tag(high(to,1.65),off?'出界':save?'护檐':'快球',{size:12,edge:true,priority:6,bg:color,fg:PANEL})
    const armed=f.buffer[p.i]
    if(armed?.until>s.time)v.cues.disc(p,1.06,{style:'charge',color:armed.spike?AMBER:LIGHT,y:roofHeight(p.x)+.093,progress:(armed.until-s.time)/(armed.spike?ROOF.jump:ROOF.buffer)})
  }
  // Show the intended pass while the receiver can still turn. A held
  // reception resolves immediately on entering reach, before another frame.
  if(own&&f.last!==p.i&&f.touches<3&&(can||r>ROOF.delay&&distance(p,to)<ROOF.reach)){
    const boost=f.touches>0
    const aim=landing({to:smash(p,boost),side:1-p.team,slide:spikeDrift(boost)})
    if(f.touches<2){
      const mate=setTarget(s,p)
      v.link(high(v.at(p),1.52),atY(mate,roofHeight(mate.x)+1.44),MINT,{arch:1.01,dash:true})
    }
    v.cues.disc(aim,.63,{style:'target',color:AMBER,y:roofHeight(aim.x)+.08})
  }
}
// A shot preview may integrate 120 fixed physics steps. Poses and the
// release clock can keep changing while the ice and aim are identical.
function aimPoint(f,cache){
  const power=releasePower(f),previous=cache.ice??=[]
  let changed=cache.angle!==f.angle||cache.power!==power||previous.length!==f.stones.length
  previous.length=f.stones.length
  for(let i=0;i<previous.length;i++){
    const b=f.stones[i],q=previous[i]??={}
    if(b.x!==q.x||b.z!==q.z||b.vx!==q.vx||b.vz!==q.vz||b.out!==q.out){
      q.x=b.x;q.z=b.z;q.vx=b.vx;q.vz=b.vz;q.out=b.out
      changed=true
    }
  }
  if(changed){
    cache.angle=f.angle;cache.power=power
    cache.preview=shotPreview(f,power)
  }
  return cache.preview
}
export function curling(v){
  const {s,p,f}=v
  if(f.mode==='measure'){
    const members=[0,0]
    for(const player of s.players){
      const a=v.at(player),index=members[player.team]++
      a.x=player.team?5.49:-5.49
      a.z=HOUSE.z+1.7*(index-(s.players.length/2-1)*.5)
      a.a=player.team?PI:0
      a.pose=f.tally[player.team]?'cheer':'clap'
    }
  }else giveSpace(v,1.15,.51)
  for(const d of [-1,1]){
    for(let z=-9;z<=7;z+=2)v.prop('p/rail',d*4.691,-.2,z,[1,.67,.88],1.571)
    for(let j=0;j<2;j++)v.prop('curlingStone',d*(5.35+j*1.1),.06,7.53,1,0,TEAM[+(d>0)])
  }
  const color=TEAM[f.team],actor=v.at(f.thrower),mine=p.i===f.thrower
  if(f.mode==='aim'){
    v.prop('curlingStone',TEE.x,.016,TEE.z,1,0,color)
    if(f.team===p.team){
      const onIce=aimPoint(f,v.cache),risky=onIce.out
      v.cues.arrow(TEE,onIce,{style:'route',width:.25,color:'#214e6d'})
      v.cues.disc(onIce,STONE,{style:onIce.hit?'target':'range',color:risky?ROSE:onIce.hit?AMBER:color})
      if(onIce.hit){
        for(const {from,end} of [{from:onIce,end:onIce.rest},onIce.struck]){
          if(distance(from,end)<STONE*.55)continue
          const tint=end.out?ROSE:TEAM[end.team]
          v.link(from,end,tint,{dash:true,width:.044,y:.08})
          v.pad(end,STONE,tint,{dash:7,alpha:.92,fill:.13,thick:.11})
        }
      }
      if(mine&&risky)v.tag(high(onIce,.78),'出界',{bg:ROSE,fg:PANEL,size:12})
    }
    if(mine){
      v.pad(TEE,1.14,'#16405e',{fill:.04,thick:.085,progress:f.power,alpha:.92})
    }
    if(mine&&f.charging)actor.pose='low'
    if(!mine)v.tag(high(actor,2.49),'推手',{size:12,bg:color,fg:PANEL})
  }
  if(f.team!==p.team&&f.mode!=='measure'){
    const at=suggestAt(p)
    v.pad(at,.642,'#132c49',{fill:.09,dash:7,thick:.077})
    v.pad(at,.162,'#132c49',{fill:.82})
  }
  const order=f.mode==='measure'&&f.stones.filter(q=>!q.out).sort((a,b)=>distance(a,HOUSE)-distance(b,HOUSE))
  for(const b of f.stones){
    if(b.out)continue
    v.prop('curlingStone',b.x,.021,b.z,1,b.spin,TEAM[b.team]);v.shade(b.x,.014,b.z,.73)
    if(f.mode==='measure'){
      const d=distance(b,HOUSE),counted=order.indexOf(b)<f.tally[b.team]
      if(counted){
        v.link(b,HOUSE,TEAM[b.team],{dash:true,width:.056})
        v.pad(b,.81,AMBER,{alpha:.85,thick:.105,fill:.1})
      }
      if(d<=RING)v.tag(high(b,.97),d.toFixed(2)+' 米',{bg:TEAM[b.team],fg:PANEL,size:12,priority:counted?6:3})
    }
  }
  const current=f.stones.at(-1)
  if(f.mode==='slide'&&!current.out){
    const speed=Math.hypot(current.vx,current.vz)
    if(speed>.06)v.cues.arrow(at(current.x-current.vx*.23,current.z-current.vz*.23),current,{width:.25,color,alpha:.83})
    if(!mine&&p.team===f.team){
      const active=eligibleBrush(f,p),angle=Math.atan2(current.vz,current.vx)
      v.cues.cap(current,ICE.brush,angle,-ICE.slack/Math.max(.001,speed),{style:active?'charge':'range',color:active?MINT:'#205875',alpha:.86})
    }
    v.layer?.reserve(high(current,.35),STONE)
    if(s.players.some(q=>distance(q,current)<1.43))v.cues.disc(current,.76,{style:'target',color,y:.16})
  }
  for(const a of s.players){
    const q=v.at(a),broom=f.mode!=='measure'&&a.i!==f.thrower&&a.team===f.team
    if(broom){
      const sweep=f.sweeper===a.i
      v.prop('broom',q.x+(sweep?.91*Math.sin(12*v.t):.59),.09,q.z-.499,.945,-q.a,undefined,0,sweep?.72:.36)
      if(sweep)v.pad(q,.86,MINT,{alpha:.89,dash:10})
    }
    if(f.mode!=='measure'&&f.markers[a.i]&&a.team===p.team){
      const aim=f.markers[a.i]
      v.pad(aim,.538,TEAM[a.team],{dash:7,thick:.1})
      v.prop('wayflag',aim.x,.015,aim.z,.54,0,TEAM[a.team])
    }
  }
}
function opposite(c,w,h,board,color,tip){
  box(c,0,0,w,h,16,PANEL)
  const step=w/5,dy=h/3
  board.forEach((b,i)=>{
    box(c,i%5*step+6,Math.floor(i/5)*dy+5,step-12,dy-10,6,b?color:'#45536a')
    if(tip===i)dot(c,(i%5+.5)*step,(Math.floor(i/5)+.5)*dy,8,MINT)
  })
}
export function bridge(v){
  const {s,p,f}=v,attack=f.night&&saboteur(s,p),side=attack?1-p.team:p.team
  const board=f.board[side],mark=selected(p),{seen,furthest}=reachBridge(board)
  const preview=f.night&&board[mark]?afterStrike(board,mark):null
  const night=clamp(f.night?(s.time-PLANK.night)*2.8:0)
  v.stage.sun.intensity=v.config.mood.sunPower*(1-.49*night)
  v.stage.sun.color.set(night>.5?'#80acfe':v.config.mood.sun)
  v.stage.hemi.intensity=v.config.mood.fill*(1-.24*night)
  v.land.offset.value=night
  if(f.night)for(const d of [-1,1]){
    v.glow(7.52*d,2.26,0,2.76,'#ffae41',.41)
    v.prop('paperLamp',7.29*d,.11,2.74,.946)
  }
  const rival=f.board[1-side],prot=protection(s,side)
  v.sheet('farBoard',{x:0,y:.33,z:-6.48},6.17,2.48,rival.join('')+side,(c,w,h)=>opposite(c,w,h,rival,TEAM[1-side]),{angle:-.88,res:320})
  v.paint((c,o)=>{
    const left=o.project(atY(at(-3.09,-6.48),.33)),right=o.project(atY(at(3.09,-6.48),.33))
    const width=Math.abs(right.x-left.x)
    o.block((left.x+right.x)/2,left.y,width,width*.4)
  })
  v.tag(high(at(-4.91,-6.13),.34),SIDES[1-side],{size:11,bg:TEAM[1-side],fg:PANEL,leader:false})
  for(const [i,b] of board.entries()){
    const q=boardPos(i)
    const can=!f.night&&(f.begun[p.team]?buildable(board,i,f.placed[p.i]):i%5<2&&Math.floor(mark/5)===Math.floor(i/5))
    if(b)v.prop('plank',q.x,0,q.z,[1.12,1.1,1.291])
    const y=b?.182:-.346,x=PLANK.w/2,z=PLANK.d/2
    const valid=f.night?b:!f.begun[p.team]||can
    if(b&&seen.has(i)){
      const cut=preview&&mark!==i&&!preview.seen.has(i)
      v.pad(atY(q,.151),1.29,cut?ROSE:TEAM[side],{rect:true,alpha:cut?.94:.65,fill:cut?.31:.17,thick:cut?.061:.019,dash:cut?8:0})
    }
    if(can||mark===i||f.night&&f.vote[p.i]===i){
      const locked=f.night&&f.vote[p.i]===i
      const color=locked?attack?ROSE:MINT:mark===i?valid?MINT:ROSE:AMBER
      v.cues.box(q,x,z,{y,color,style:locked?'charge':mark===i?'target':'range',alpha:mark===i||locked?1:.68})
      if(locked&&v.cache.vote!==i)v.cues.impact(q,x,{depth:z,color,y:y+.01})
    }
    if(b&&v.cache.board&&!v.cache.board[i]&&v.cache.night===f.night)v.cues.impact(q,x,{depth:z,color:AMBER,y:y+.024})
    if(i===prot&&f.night&&!attack)v.prop('guardSigil',q.x,.837,q.z,.79,0,undefined,-.48)
    if(s.reveal?.struck[side]===i&&s.time<2){
      const guarded=s.reveal.defence[side]===i
      v.pad(high(q,.24),1.33,guarded?MINT:ROSE,{rect:true,fill:.19,dash:9,alpha:clamp(2-s.time)})
      v.tag(high(q,2.29),guarded?'守住了':'被拆',{size:12,bg:guarded?MINT:ROSE,fg:PANEL})
    }
    if(mark===i&&furthest===5&&preview?.furthest<5&&f.vote[p.i]!==i)v.tag(high(q,1.77),'关键板',{priority:6,bg:AMBER,fg:PANEL})
    if(f.night&&f.vote[p.i]===i)v.tag(high(q,1.919),attack?'拆':'守',{priority:6,bg:attack?ROSE:MINT,fg:PANEL})
    if(!f.night&&i===f.placed[p.i])v.cues.box(q,x-.12,z-.12,{y:.2,color:MINT,style:'charge'})
  }
  for(const a of s.players){
    if(a.hidden)continue
    const q=v.at(a)
    if(f.night&&attack!==saboteur(s,a)){q.hide=true;continue}
    const same=s.players.filter(other=>!other.hidden&&selected(other)===selected(a)&&(!f.night||saboteur(s,other)===attack))
    const first=same.includes(p)?p:same[0]
    if(a!==first){q.hide=true;continue}
    if(same.length>1&&a!==p)v.tag(high(q,2.03),'×'+same.length,{size:11})
    q.size*=a===p?(v.tall?.91:1.04):.76
    q.y=.2
    if(!board[selected(a)])v.prop('p/lily',q.x,-.249,q.z,.59)
    if(a!==p&&f.night&&f.vote[a.i]>=0)v.pad(high(boardPos(f.vote[a.i]),.17),.52,AMBER,{dash:7})
  }
  v.cache.night=f.night;v.cache.board=board.slice();v.cache.vote=f.vote[p.i]
  const fly=s.reveal?.passed[side]&&s.time<2
  const x=fly?mix(-7.4,7.4,s.time*.5):-7.4
  const y=fly?3.19+Math.sin(PI*s.time*.5):2.33
  v.prop('magpie',x,y,0,1.65,1.57)
  for(const d of [-1,1])v.prop('wing',x,y,0,1.65,d===1?1.57:-1.57,undefined,0,d*(fly?.92*Math.sin(v.t*16):.21))
  if(!f.night)v.cues.arrow(at(6.37,0),at(7.73,0),{width:.23,color:MINT,y:.32})
}
export function dragon(v){
  const {s,f,p,t}=v
  for(const [team,order] of f.chains.entries()){
    const col=TEAM[team],head=v.at(order[0]),tail=v.at(order.at(-1))
    for(let j=1;j<order.length;j++){
      const a=v.at(order[j-1]),b=v.at(order[j])
      const mid={x:(a.x+b.x)/2,y:.844+.094*Math.sin(t*8+j),z:(a.z+b.z)/2}
      const len=distance(a,b)
      v.prop('dragonScale',mid.x,mid.y,mid.z,[.75,.75,len*.743],Math.atan2(a.x-b.x,a.z-b.z),col)
      v.link(high(a,.836),high(b,.836),col,{arch:.24,width:.077})
    }
    const lead=s.players[order[0]],own=lead===p,target=bitePoint(lead)
    const lean=f.miss[lead.i]>s.time,stretch=lean?1.16:.76
    v.prop('dragonMask',head.x+Math.cos(head.a)*stretch,1.451,head.z+Math.sin(head.a)*stretch,.739,PI*.5-head.a,col,lean?.56:0)
    const flag=biteTarget(s,lead),safe=s.time<f.safe
    if(own&&lean)v.cues.disc(lead,1.15,{style:'charge',progress:1-(f.miss[lead.i]-s.time)/BITE.miss,color:ROSE})
    if(own&&!safe&&!lean){
      v.cues.disc(target,BITE.reach,{style:flag?'charge':'range',color:flag?MINT:AMBER})
      v.cues.arrow(lead,target,{width:.24,color:flag?MINT:AMBER})
      if(flag)v.cues.disc(flag,.58,{style:'target',color:MINT})
    }
    if(own&&f.turn[lead.i]>s.time){
      v.pad(lead,1.06,AMBER,{progress:clamp(1-(f.turn[lead.i]-s.time)/BITE.turn),alpha:.82,thick:.078})
    }
    if(team!==p.team&&!safe&&!lean&&distance(p,target)<4.2){
      v.cues.disc(target,BITE.reach,{style:flag?'live':'range',color:ROSE,alpha:flag?1:.61})
    }
    for(const [j,q] of flags(s,team).entries()){
      v.link(high(tail,.704),high(q,.863),col,{width:.079})
      v.prop('pennant',q.x,.836,q.z,j?1.11:.82,-.35,col,0,.13*Math.sin(4*t+j))
      if(!j&&p.team!==team&&f.chains[p.team][0]===p.i)v.tag(high(q,2.89),'尾旗',{edge:true,bg:AMBER,fg:PANEL,priority:5})
    }
    if(safe)v.cues.disc(tail,1.35,{style:'charge',color:MINT,progress:(f.safe-s.time)/(f.last==null?BITE.opening:BITE.shield)})
    for(const i of order.slice(1,-1))if(f.length[i]<1.58)v.cues.disc(s.players[i],bodyScreen(f,i),{style:'charge',color:col,alpha:.78})
    if(team===p.team&&f.rotate>s.time&&f.rotate-s.time<1.6)v.cues.disc(tail,1.25,{style:'charge',color:AMBER,progress:1-(f.rotate-s.time)/1.6})
  }
}
