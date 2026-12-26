// A public snapshot may nominate one destination. Geometry in the game
// shows where to go. Only an imminent action interrupts it.
import {STOVES,POTS,POT,REACH,unpack,SWEEP} from '../acts/dumpling.js'
import {NIAN,PARTS,coverBetween,inRoar,roarRadius,chargeReach} from '../acts/nian.js'
import {middle,boardingWindow,turnAt,landingFor,pivotPass,HILL_GAP,DOOR_GAP,SLUMP,BAR,ROLL,rollReach,rolling,barAngle,barStart,barEnd,barWidth} from '../acts/rush.js'
import {flat,TUNE} from '../core.js'
import {canStuff} from '../actions.js'

const nearest=(p,list)=>list.reduce((a,q)=>!a||flat(p,q)<flat(p,a)?q:a,null)
const goal=(q,label,icon='star')=>({key:'objective',x:q.x,y:(q.y||0)+2,z:q.z,label,icon})
const cue=(key,hint,marker,progress)=>({key,hint,marker,progress})

function kitchen(s,p){
  const a=s.act
  if(a.win>=0||!a.st||p.hotDish||a.ev?.k==='chop'&&flat(p,a.ev)<4.5)return
  const home=POTS[p.team],pot=POTS[1-p.team]
  const stove=nearest(p,STOVES.filter((_,j)=>a.st[j][0]!==p.team))
  if(stove&&flat(p,stove)<REACH&&p.y<2){
    const heat=a.st[STOVES.indexOf(stove)][1]*(p.team?1:-1)/20
    return cue('',heat<0?'熄灶':'占灶',null,heat<0?1+heat:heat)
  }
  if(flat(p,pot)<POT.r+2.5&&p.y<POT.h)return cue('dash','砸锅')
  if(a.gold){
    const q={x:a.gold[0],z:a.gold[1],y:a.gold[2]}
    return cue(flat(q,p)<4.8?'fire':'move','金饺子',goal(q,'金饺子'))
  }
  if(a.u.map(unpack).filter(u=>u.t!==p.team&&flat(u,home)<9).length>=3)
    return cue('move','护锅',goal(home,'护锅','shield'))
  if(!p.dashCd&&s.players.some(q=>q.team!==p.team&&flat(q,p)<=SWEEP&&Math.abs(q.y-p.y)<=2))return cue('dash','颠勺')
  if(p.rally>s.t)return cue('move','集结')
  if(stove&&!a.rush&&a.st.filter(g=>g[0]===p.team).length<3)
    return cue('move','占灶',goal(stove,'占灶','fire'))
  return cue('move','敌锅',goal(pot,'敌锅'))
}

// Sample the swept arms during a slide, instead of asking for a slide
// whenever a runner merely passes the same section of the platform.
function sweepThreat(q,p,t){
  if(p.dash>0||p.inv>0||p.y>BAR.y+BAR.r||flat(q,p)>q.len+5)return false
  for(let dt=0;dt<=.3;dt+=.05){
    const dx=p.x+p.vx*dt-q.x,dz=p.z+p.vz*dt-q.z
    if(Math.hypot(dx,dz)>q.len+.5)continue
    for(let i=0;i<q.arms;i++){
      const g=barAngle(q,t+dt)+i*2*Math.PI/q.arms,c=Math.cos(g),n=Math.sin(g),along=dx*c+dz*n
      if(along>=barStart&&along<=barEnd(q)&&Math.abs(dz*c-dx*n)<=barWidth(p))return true
    }
  }
  return false
}
export function routeCue(s,p,course){
  const a=s.act,u=-p.z
  if(!course||p.rider||p.hitch||a.done.includes(p.id))return
  const v=Math.max(5,-p.vz),doors=a.doors||course.doors,t=a.poseAt??s.t
  if(u>350){
    const gate=boardingWindow(course.train,doors,s.t)
    const door={x:course.train.x,z:-gate.line}
    const inLine=Math.abs(course.train.x-p.x)<gate.half
    const jump=p.ground&&u>=Math.min(DOOR_GAP.call,gate.line)&&u<DOOR_GAP.to&&inLine
    return cue(jump?'jump':'move',jump?'跳上车':'车门',goal(door,'车门','race'))
  }
  if(!p.ground){
    if(p.crossTo!=null)return cue('fire','按住滑翔',goal(landingFor(course,p.crossTo),'落点'))
    if(u>39&&u<50)return cue('fire','按住滑翔',goal(landingFor(course,0),'落点'))
    if(p.y>.5||p.glide)return cue('fire','滑翔')
    return
  }
  if(u>=HILL_GAP.call&&u<=HILL_GAP.from+.25){
    const x=Math.max(-4.6,Math.min(4.6,p.x))
    return cue('jump','跳过断坡',goal({x,z:-HILL_GAP.land},'断坡'))
  }
  const turn=turnAt(u)
  if(turn===1||turn===2){
    const q=landingFor(course,turn)
    return cue('jump',q.x>p.x?'右跳':'左跳',goal(q,'转弯跳'))
  }
  for(const lane of course.lanes){
    const edge=lane.u-lane.d/2-u
    const prep=lane===course.lanes[0]||lane===course.lanes[1]
    const reach=prep?2.72:Math.max(2.2,Math.min(3.9,v*.32))
    if(edge>=-.35&&edge<reach){
      const end=lane.u+lane.d/2
      const next=course.cps.find(q=>q.u>=end&&q.u-end<5)
      const u=next?.u??end+1.5,x=next?.x??middle(course,u)
      return cue('jump','跳过轨道',goal({x,z:-u},'落点'),Math.min(1,1-edge/reach))
    }
  }
  const pass=pivotPass(course,p)
  if(pass)return cue('move',pass.x>p.x?'向右绕立柱':'向左绕立柱',goal(pass,'绕柱'))
  if(course.sweeps.some(q=>sweepThreat(q,p,t)))return p.dashCd>.06?cue('jump','跳过旋杆'):cue('dash','滑铲')
  if(course.boxes.some(q=>q.y+q.h>TUNE.step&&p.z-q.z>0&&p.z-q.z<4.5&&Math.abs(p.x-q.x)<q.w/2+TUNE.radius*p.size))
    return cue('jump','跳过行李')
  if(u>=31&&u<42){
    const dest=landingFor(course,0)
    if(Math.abs(dest.x-p.x)>1.5)return cue('move','月台',goal(dest,'月台'))
  }
  if(u>=88&&u<115){
    const hole=course.tiles.find(q=>Math.abs(q.x-p.x)<2.3&&q.drop>SLUMP-.17&&p.z-q.z>0&&p.z-q.z<4.8)
    if(hole)return cue('jump','跳过缺口')
  }
  if(u>155&&u<181&&course.gates.some(row=>row.doors.some(q=>(q.rise||q.y+q.h>TUNE.step)&&p.z-q.z>0&&p.z-q.z<4.5&&Math.abs(q.x-p.x)<q.w*.5+TUNE.radius*p.size)))return cue('jump','越过闸门')
  if(u>247&&u<284&&!p.inv&&rolling(course,t).some(q=>{
    const ahead=p.z-q.z
    return ahead>0&&ahead<(v+ROLL.speed)*.38&&Math.abs(p.x-q.x)<rollReach(p)&&q.y<p.y+1.2
  }))return cue('jump','跳过汤圆')
  if(u>57&&u<59.3||u>66&&u<71.3){
    const next=landingFor(course,u<60?1:2),x=next.x>0?-2:2
    return cue('move','起跳点',goal({x,z:u<60?-60:-72},'起跳点'))
  }
  const ahead=Math.min(365,u+Math.max(6,v*.86)),x=middle(course,ahead)
  if(Math.abs(p.x-x)>2.9&&u>40&&!(u>116&&u<151&&Math.abs(p.x)<3))
    return cue('move','月台',goal({x,z:-ahead},'月台'))
}

function village(s,p){
  const a=s.act,b=s.players.find(q=>q.id===a.beast)
  if(!b||a.over||a.snack||canStuff(s,p))return
  const battery=goal({x:0,z:0},'炮台','fire')
  if(b.id===p.id){
    if(a.morph<1||a.move)return
    if(a.fuse>0||a.load>=Math.ceil(a.need*.7)){
      if(Math.hypot(p.x,p.z)<4.6&&a.jump<=0)return cue('jump','压顶',battery)
      return cue(p.dashCd<=.045?'dash':'move','冲撞',battery)
    }
    const prey=nearest(p,s.players.filter(q=>q.id!==p.id&&!q.down))
    if(prey)return cue(flat(prey,p)<NIAN.core?'jump':'move','村民',{...goal(prey,'村民'),edge:true})
    return
  }
  const dist=flat(p,b),beast={...goal(b,'年兽'),edge:true}
  if(p.down)return cue(dist<6.5?'fire':'dash','年兽',beast)
  const warn=(id,key,hint,marker)=>({...cue(key,hint,marker),threat:id})
  if(Math.hypot(p.x-a.cx,p.z-a.cz)>Math.min(a.ring-1,a.ringTo))
    return warn('ring','move','回圈',goal({x:a.cx,z:a.cz},'安全区','shield'))
  const cover=q=>coverBetween(s.level,a,q.x,q.z,p.x,p.z)
  if(a.lobs.some(q=>q.T-q.t<.7&&flat(p,q)<NIAN.lobSize+.5&&!cover(q)))return warn('lob','move','躲火球')
  if(p.ground&&p.y<1&&a.waves.some(w=>{
    const d=flat(p,w)
    if(d<=w.r||d-w.r>=NIAN.waveSpeed*.43||d>=w.R)return false
    const wall=cover(w)
    return !wall||flat(p,wall)>=NIAN.coverDistance
  }))return warn('wave','jump','跳过冲击波')
  if(a.move==='charge'||a.move==='brace'){
    const x=p.x-b.x,z=p.z-b.z,c=Math.cos(a.dir),n=Math.sin(a.dir),along=x*c+z*n
    const reach=chargeReach(b,p)
    if(along>0&&along<NIAN.chargeSpeed*(a.move==='brace'?NIAN.charge:b.dash)+reach&&Math.abs(x*n-z*c)<reach)
      return warn('lane','move','侧移避撞')
  }
  if(a.move==='inhale'&&inRoar(b,p,roarRadius(a))&&!cover(b))return warn('roar','move','找掩体')
  if(a.move==='air'&&dist<8&&!p.dashCd)return cue(p.ground?'jump':'dash',p.ground?'起跳':'顶撞')
  const lamp=nearest(p,a.lamps)
  if(lamp&&flat(p,lamp)<NIAN.rescue)return cue('','救援',null,lamp.k)
  if(lamp&&flat(p,lamp)<8)return cue('move','救人',goal(lamp,'救人','add'))
  if(a.fuse>0)return cue('move','炮台',battery)
  if(a.move==='perch'||a.loot>0)return cue('move','年兽',beast)
  if(p.stack.length&&a.load<a.need){
    const d=Math.hypot(p.x,p.z)
    if(d<=NIAN.load)return cue('','装填')
    if(p.feedUntil>s.t)return
    if(d<=NIAN.feed)return cue('fire','投料')
    return cue('move','投料',battery)
  }
  if(dist<8&&a.morph>=1)return cue(p.dashCd>0?'fire':'dash','年兽',beast)
  const part=nearest(p,s.items.filter(q=>PARTS.includes(q.kind)))
  if(part)return cue('move','零件',goal(part,'零件','loot'))
  return cue('move','年兽',beast)
}

export function guidance(s,p,course){
  if(p.tumble>0&&!p.down&&s.act.beast!==p.id)return
  if(s.actId==='dumpling')return kitchen(s,p)
  if(s.actId==='rush')return routeCue(s,p,course)
  if(s.actId==='nian')return village(s,p)
}
