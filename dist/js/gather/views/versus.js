import {at,clamp,distance,mix,TAU} from '../rules.js'
import {AMBER,MINT,LIGHT,PANEL,ROSE,TEAM,SIDES,atY,high} from './overlay.js'
import {giveSpace} from './performers.js'
import {box,dot} from './sheets.js'
import {brick,petalPosition,petalAt} from '../games/ink.js'
import {ballAt,landing,roofHeight,eligible,teammate,smash} from '../games/volley.js'
import {TEE,HOUSE,suggestAt,stopAt,RING} from '../games/curling.js'
import {selected,boardPos,buildable,reachBridge,saboteur,protection} from '../games/bridge.js'
import {flags,bitePoint,canBite} from '../games/dragon.js'

const PI=Math.PI
export function ink(v){
  const {s,p,f}=v,sel=petalAt(p)
  giveSpace(v,1.21,.7)
  for(const [i,tile] of f.bricks.entries()){
    const q=brick(i),sealed=tile.owner>=0
    const tint=sealed?TEAM[tile.owner]:i===f.gold?'#ffce51':'#d9d7bb'
    v.prop('stoneTile',q.x,-.063,q.z,1,0,tint)
    if(sealed||i===f.gold)v.pad(q,2.21,sealed?TEAM[tile.owner]:AMBER,{rect:true,alpha:.9,progress:sealed?(tile.expires-s.time)/5:1,fill:0})
    for(const [j,k] of tile.petals.entries()){
      const owner=s.players[k]
      v.prop('petal',q.x,.115,q.z,[.77,1.02,1.02],-j*PI/2,owner?TEAM[owner.team]:i===f.gold?'#9b6d34':'#94877a',0,PI/2)
      if(owner&&!sealed){
        const petal=petalPosition(i,j)
        v.pad(atY(petal,.302),.41,TEAM[owner.team],{rect:owner.team===1,fill:.64,alpha:.95})
      }
      if(!sealed&&k===p.i)v.pad(atY(petalPosition(i,j),.2),.168,MINT,{fill:1,thick:.16})
    }
    if(sealed){
      const age=5-tile.expires+s.time
      v.prop('seal',q.x,.222+Math.max(0,1-age*4)**2*1.6,q.z,1.02)
      if(age<.66)v.pad(high(q,.325),age*3.45,LIGHT,{alpha:clamp(1-age*1.61),thick:.065,fill:.036})
      v.tag(high(q,1.35),SIDES[tile.owner],{size:11,bg:TEAM[tile.owner],fg:PANEL})
    }else if(i===f.gold)v.tag(high(q,.66),'双分',{size:12,bg:AMBER,fg:PANEL,edge:true,priority:4})
  }
  for(const w of f.spray){
    const q=petalPosition(w.n,w.j),r=clamp((w.at-s.time)/.43)
    v.pad(atY(q,.345),.81,'#54ceff',{progress:r,fill:.4})
    for(let i=0;i<5;i++){
      const angle=i*TAU/5
      v.prop('point',q.x+r*.72*Math.cos(angle),.48+Math.sin(r*PI)*.26,q.z+r*.72*Math.sin(angle),.088,0,'#9af4ff')
    }
  }
  if(sel.near){
    const q=petalPosition(sel.n,sel.j),tile=f.bricks[sel.n]
    const opponent=s.players[tile.petals[sel.j]]?.team===1-p.team&&tile.owner<0
    v.pad(atY(q,.365),.762,opponent?'#91efff':MINT,{fill:.12,thick:.063,dash:opponent?8:0})
    v.link(v.at(p),q,MINT,{y:.29,width:.033})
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
    if(f.saves[+(d>0)])v.link({x:d*8.49,y:.26,z:-5.27},{x:d*8.49,y:.26,z:5.27},d>0?'#bae9ff':'#ffb191',{width:.074})
  }
  for(let j=-8;j<=8;j++)v.rod({x:0,y:1.22,z:j*.65},{x:0,y:3.08,z:j*.65},.021,'#8d826e')
  for(let j=0;j<4;j++)v.rod({x:0,y:1.21+j*.62,z:-5.44},{x:0,y:1.21+j*.62,z:5.44},j===3?.068:.017,j===3?'#f9e5bc':'#aa8a76')
  for(const a of s.players){
    const q=v.at(a)
    q.floor=roofHeight(q.x)
    q.y=Math.max(q.y,q.floor)
    if(q.y>q.floor+.08)q.pose='spike'
    if(f.last===a.i&&a.team===p.team)v.tag(high(q,2.64),'已触球',{size:11})
  }
  if(!b)return
  const point=ballAt(b,v.now),to=landing(b),r=clamp(1-(v.now-b.start)/b.duration)
  v.prop('silkBall',point.x,point.h,point.z,1.09,v.t*4,undefined,v.t*3,1.21)
  v.shade(point.x,roofHeight(point.x)+.046,point.z,.89,.81,.7)
  const floor=roofHeight(to.x),tint=b.side===p.team?AMBER:TEAM[b.side]
  for(let i=1;i<=5;i++){
    const a=ballAt(b,v.now-.035*i)
    v.prop('point',a.x,a.h,a.z,.145-.021*i,0,b.fast?AMBER:'#eff6df')
  }
  v.pad(atY(to,floor+.14),1.34,tint,{fill:.24,progress:r,thick:.088})
  v.pad(atY(to,floor+.14),.17+1.17*r,tint,{fill:.09,thick:.029})
  if(b.side===p.team)v.tag(high(to,1.65),b.fast?'快球':'落点',{size:12,edge:true,priority:6,bg:AMBER,fg:PANEL})
  else v.tag(high(point,.72),'绣球',{size:11,edge:true,priority:3})
  if(eligible(s,p)&&f.last!==p.i&&f.touches<3){
    const mate=v.at(teammate(s,p)),to=smash(p,f.touches>0)
    v.link(high(v.at(p),1.52),high(mate,1.44),MINT,{arch:1.01,dash:true})
    v.pad(atY(to,roofHeight(to.x)+.13),.776,AMBER,{dash:12,fill:.07})
  }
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
    const to=stopAt(f.angle,f.charging?f.power:.5)
    const risky=to.z< -9.4||Math.abs(to.x)>4.55
    const onIce=at(clamp(to.x,-4.55,4.55),Math.max(-9.4,to.z))
    v.link(TEE,onIce,'#214e6d',{dash:true,width:.047})
    v.pad(onIce,.72,risky?ROSE:color,{fill:.26,dash:11,alpha:1})
    if(mine){
      v.pad(TEE,1.14,'#16405e',{fill:.04,thick:.085,progress:f.power,alpha:.92})
      if(risky)v.tag(high(onIce,.78),'出界',{bg:ROSE,fg:PANEL,size:12})
    }
    if(mine&&f.charging)actor.pose='low'
    if(!mine)v.tag(high(actor,2.49),'推手',{size:12,bg:color,fg:PANEL})
  }
  if(f.team!==p.team&&f.mode!=='measure'){
    const at=suggestAt(p)
    v.pad(at,.642,'#132c49',{fill:.09,dash:7,thick:.077})
    v.pad(at,.162,'#132c49',{fill:.82})
  }
  const order=f.stones.filter(q=>!q.out).sort((a,b)=>distance(a,HOUSE)-distance(b,HOUSE))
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
    const ahead=at(current.x+current.vx*.15,current.z+current.vz*.15)
    v.pad(ahead,1.46,'#ffe6af',{dash:13,fill:.24})
    v.tag(high(current,.9),'壶',{bg:color,fg:PANEL,edge:true,size:11})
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
  const board=f.board[side],mark=selected(p),seen=reachBridge(board).seen
  const night=clamp(f.night?(s.time-9)*2.8:0)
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
  v.tag(high(at(-4.91,-6.13),.34),attack?'我方进度':'对岸进度',{size:11})
  for(const [i,b] of board.entries()){
    const q=boardPos(i)
    const can=!f.night&&(f.begun[p.team]?buildable(board,i,f.placed[p.i]):i%5<2&&Math.floor(mark/5)===Math.floor(i/5))
    if(b)v.prop('plank',q.x,0,q.z,[1.12,1.1,1.291])
    const edge=mark===i?MINT:b?TEAM[side]:can?AMBER:'#abd4d7'
    v.pad(atY(q,b?.151:-.375),1.31,edge,{rect:true,alpha:mark===i?1:can||b?.74:.37,dash:b?0:12,fill:b&&seen.has(i)?.23:.102,thick:mark===i?.084:.036})
    if(i===prot&&f.night&&!attack)v.prop('guardSigil',q.x,.837,q.z,.79,0,undefined,-.48)
    if(s.reveal?.struck[side]===i&&s.time<2){
      const guarded=s.reveal.defence[side]===i
      v.pad(high(q,.24),1.33,guarded?MINT:ROSE,{rect:true,fill:.19,dash:9,alpha:clamp(2-s.time)})
      v.tag(high(q,2.29),guarded?'守住了':'被拆',{size:12,bg:guarded?MINT:ROSE,fg:PANEL})
    }
    if(f.night&&f.vote[p.i]===i)v.tag(high(q,1.919),attack?'拆':'守',{priority:6,bg:attack?ROSE:MINT,fg:PANEL})
    if(!f.night&&i===f.placed[p.i])v.tag(high(q,.33),'我的板',{size:11})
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
  const fly=s.reveal?.passed[side]&&s.time<2
  const x=fly?mix(-7.4,7.4,s.time*.5):-7.4
  const y=fly?3.19+Math.sin(PI*s.time*.5):2.33
  v.prop('magpie',x,y,0,1.65,1.57)
  for(const d of [-1,1])v.prop('wing',x,y,0,1.65,d===1?1.57:-1.57,undefined,0,d*(fly?.92*Math.sin(v.t*16):.21))
  v.tag(atY(at(7.52,0),1.84),'彼岸',{edge:true})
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
    const lead=s.players[order[0]],own=lead===p,target=bitePoint(head)
    const lean=f.miss[lead.i]>s.time,stretch=lean?1.16:.76
    v.prop('dragonMask',head.x+Math.cos(head.a)*stretch,1.451,head.z+Math.sin(head.a)*stretch,.739,PI*.5-head.a,col,lean?.56:0)
    if(own){
      const hit=canBite(s,p)
      v.pad(target,1.29,hit?MINT:lean?ROSE:AMBER,{alpha:.77,fill:.11,dash:hit?0:10,thick:hit?.086:.044})
      if(!lean)v.link(high(head,.1),high(target,.12),hit?MINT:AMBER,{width:.058})
    }
    else v.tag(high(head,2.58),'龙头',{size:11,bg:col,fg:PANEL,edge:team===p.team})
    for(const [j,q] of flags(s,team).entries()){
      v.link(high(tail,.704),high(q,.863),col,{width:.079})
      v.prop('pennant',q.x,.836,q.z,j?1.11:.82,-.35,col,0,.13*Math.sin(4*t+j))
      if(!j&&p.team!==team)v.tag(high(q,2.89),'尾旗',{edge:true,bg:AMBER,fg:PANEL,priority:5})
    }
    if(s.time<f.safe)v.pad(tail,1.63,MINT,{dash:14,progress:(f.safe-s.time)*.5})
  }
}
