// One live instruction and at most one destination. Use only the same public
// snapshot the viewer receives in a room, including their own dance card.
import {STOVES,POTS,POT,PLATES,FLY,unpack,SWEEP} from '../acts/dumpling.js'
import {NIAN,PARTS} from '../acts/nian.js'
import {middle,FINISH,LAST,turnAt,landingFor,pivotPass,HILL_GAP,DOOR_GAP,SLUMP} from '../acts/rush.js'
import {flat} from '../core.js'
import {nightHint} from '../acts/dance-night.js'
import {canStuff} from '../actions.js'
const nearest=(p,list)=>list.reduce((a,q)=>!a||flat(p,q)<flat(p,a)?q:a,null)
const goal=(q,label,icon='star')=>({key:'objective',x:q.x,y:(q.y||0)+2,z:q.z,label,icon})
const cue=(key,hint,marker,progress)=>({key,hint,marker,progress})

function kitchen(s,p){
  const a=s.act
  if(a.win>=0||!a.st||p.hotDish||a.ev?.k==='chop'&&flat(p,a.ev)<4.5)return
  const home=POTS[p.team],pot=POTS[1-p.team],i=s.players.indexOf(p)
  const units=a.u.map(unpack)
  const ready=units.filter(u=>u.o===i&&u.k<3&&u.st<FLY&&flat(u,p)<3.6).length
  const stove=nearest(p,STOVES.filter((_,j)=>a.st[j][0]!==p.team))
  if(stove&&flat(p,stove)<3.5&&p.y<2){
    const heat=a.st[STOVES.indexOf(stove)][1]*(p.team?1:-1)/20
    return cue('',heat<0?'正在熄敌灶，留在圈内':'占灶 '+Math.round(heat*100)+'%，守住灶圈',null,heat<0?1+heat:heat)
  }
  if(flat(p,pot)<POT.r+2.5&&p.y<POT.h)return cue('dash','颠勺砸锅，带兵越多越痛')
  if(a.gold){
    const q={x:a.gold[0],z:a.gold[1],y:a.gold[2]}
    return cue(flat(q,p)<4.8?'fire':'move','打金饺子，全队加兵',goal(q,'金饺子'))
  }
  if(units.filter(u=>u.t!==p.team&&flat(u,home)<9).length>=3)return cue('move','回去护锅，颠勺扫开敌兵',goal(home,'护锅'))
  if(s.players.some(q=>q.team!==p.team&&flat(q,p)<=SWEEP&&Math.abs(q.y-p.y)<=2)&&!p.dashCd)return cue('dash','朝对手颠勺，把人扫开')
  if(p.rally>s.t)return ready&&!p.dashCd?cue('dash','已归队，颠勺反攻',goal(pot,'敌锅')):cue('move','小兵正在集结')
  if(p.voucher&&!p.fireCd&&!p.full)return cue('fire','占灶免单，招一只兵')
  if(a.fl[p.team]>=3&&!p.fireCd&&!p.full&&units.filter(u=>u.o===i&&u.k<3).length<5){
    const plate=nearest(p,PLATES)
    return cue('fire',flat(plate,p)<6?'点招兵花 3 面粉，踩盘可选馅':'点招兵补队，三只同馅合体')
  }
  if(ready&&flat(p,pot)<13&&!p.dashCd)return cue('dash','朝敌锅颠勺，可抛 '+Math.min(3,ready)+' 只',goal(pot,'敌锅'))
  if(!ready&&!p.fireCd&&(p.full||a.fl[p.team]<3)&&units.some(u=>u.o===i&&u.k<3&&u.st<FLY))return cue('fire','按集结，叫回远处小兵')
  if(stove&&!a.rush&&a.st.filter(g=>g[0]===p.team).length<3)
    return cue('move','进灶圈占灶，持续赚面粉',goal(stove,'占灶'))
  return cue('move','带兵进攻'+(p.team?'左':'右')+'边的锅',goal(pot,'敌锅'))
}

export function routeCue(s,p,course){
  const a=s.act,u=-p.z
  if(!course||p.rider||p.hitch||a.done.includes(p.id))return
  const v=Math.max(5,-p.vz),doors=a.doors||course.doors
  if(u>350){
    const door={x:course.train.x,z:-368.7}
    const late=s.t>=doors[1]-LAST.call
    const inLine=Math.abs(course.train.x-p.x)<course.train.half+(late?LAST.reach:.4)
    const jump=p.ground&&u>=DOOR_GAP.call&&u<DOOR_GAP.to&&inLine
    return cue(jump?'jump':'move',jump?'跳过站台缝隙！':'对准车门，还有 '+Math.max(0,Math.ceil(FINISH-u))+' 米',goal(door,'车门'))
  }
  if(!p.ground){
    if(p.crossTo!=null)return cue('fire','转弯跳 · 按住滑翔',goal(landingFor(course,p.crossTo),'落点'))
    if(u>39&&u<50)return cue('fire','滑翔对准月台',goal(landingFor(course,0),'落点'))
    if(p.glide)return cue('fire','滑翔中，松手落地')
    if(p.y>.5)return cue('fire','按住滑翔，落点对准月台')
    return
  }
  if(u>=HILL_GAP.call&&u<=HILL_GAP.from+.25){
    const x=Math.max(-4.6,Math.min(4.6,p.x))
    return cue('jump','跳过断坡再上山',goal({x,z:-HILL_GAP.land},'断坡'))
  }
  // Use the live mirrored course, including moving luggage and closing gates.
  for(const lane of course.lanes){
    const edge=lane.u-lane.d/2-u
    const prep=lane===course.lanes[0]||lane===course.lanes[1]
    const reach=prep?2.72:Math.max(2.2,Math.min(3.9,v*.32))
    if(edge>=-.35&&edge<reach){
      const end=lane.u+lane.d/2
      const next=course.cps.find(q=>q.u>=end&&q.u-end<5)
      const u=next?.u??end+1.5,x=next?.x??middle(course,u)
      return cue('jump','跳过轨道，按住滑翔',goal({x,z:-u},'落点'),Math.min(1,1-edge/reach))
    }
  }
  const turn=turnAt(u)
  if(turn===1||turn===2){
    const q=landingFor(course,turn)
    return cue('jump',q.x>p.x?'前推起跳，向右换台':'前推起跳，向左换台',goal(q,'转弯跳'))
  }
  if(u>=31&&u<42){
    const dest=landingFor(course,0)
    if(Math.abs(dest.x-p.x)>1.5)return cue('move',p.x<dest.x?'先靠右，等起跳信号':'先靠左，等起跳信号',goal(dest,'月台'))
  }
  const pass=pivotPass(course,p)
  if(pass)return cue('move',pass.x>p.x?'从右边绕立柱':'从左边绕立柱',goal(pass,'绕柱'))
  const sweep=course.sweeps.find(q=>p.z-q.z>=-.8&&p.z-q.z<q.len+2&&Math.abs(p.x-q.x)<q.len+.6)
  if(sweep)return p.dashCd>.06?cue('jump','旋杆来了，跳过去'):cue('dash','滑铲钻过旋杆')
  if(course.boxes.some(q=>p.z-q.z>0&&p.z-q.z<4.5&&Math.abs(p.x-q.x)<1.45))return cue('jump','行李挡路，跳过去')
  if(u>=88&&u<115){
    const hole=course.tiles.find(q=>Math.abs(q.x-p.x)<2.3&&q.drop>SLUMP-.17&&p.z-q.z>0&&p.z-q.z<4.8)
    if(hole)return cue('jump','跳过塌陷的踏板',goal({x:hole.x,z:hole.z-4},'踏板'))
    return cue('move','踏板会塌，别停下')
  }
  if(u>155&&u<181&&course.gates.some(row=>row.doors.some(q=>q.rise&&p.z-q.z>0&&p.z-q.z<6&&Math.abs(q.x-p.x)<q.w*.5+.5)))return cue('jump','闸门升起，起跳越过')
  if(u>186&&u<202)return cue('fire','对准跳板，飞起后按住滑翔')
  if(u>247&&u<284)return cue('jump','看准滚来的汤圆，跳过它')
  if(u>57&&u<59.3||u>66&&u<71.3){
    const next=landingFor(course,u<60?1:2),x=next.x>0?-2:2
    return cue('move',next.x>0?'靠右准备转弯跳':'靠左准备转弯跳',goal({x,z:u<60?-60:-72},'起跳点'))
  }
  const ahead=Math.min(365,u+Math.max(6,v*.86))
  const x=middle(course,ahead)
  if(Math.abs(p.x-x)>2.9&&u>40&&!(u>116&&u<151&&Math.abs(p.x)<3))
    return cue('move',x>p.x?'靠右接下一段月台':'靠左接下一段月台',goal({x,z:-ahead},'月台'))
  if(u<12)return cue('move','向前冲，跳过行李箱')
  if(u<40&&u>=12)return cue('move',u<26?'走两侧顺向传送带':'下一段走中间传送带')
}

function village(s,p){
  const a=s.act,b=s.players.find(q=>q.id===a.beast)
  if(!b||a.over||a.snack||canStuff(s,p))return
  if(b.id===p.id){
    if(a.morph<1)return cue('','变身中，准备追击村民',null,a.morph)
    if(a.move==='brace')return cue('move',a.mt<a.ml*.7?'冲撞蓄力，调整方向':'方向锁定，即将冲出',null,a.mt/a.ml)
    if(a.move==='charge')return cue('move','控制冲撞方向，小心撞墙')
    if(a.move==='inhale'||a.move==='perch'||a.move==='stun'||a.move==='air')return
    if(a.fuse>0||a.load>=Math.ceil(a.need*.7)){
      const d=Math.hypot(p.x,p.z)
      if(d<5.8&&a.jump<=0)return cue('jump','往炮台压顶，踩灭引线',goal({x:0,z:0},'炮台'))
      return cue(p.dashCd<=.05?'dash':'move','冲向炮台，撞散零件',goal({x:0,z:0},'炮台'))
    }
    if(!a.move&&s.players.some(q=>q.id!==p.id&&!q.down&&flat(q,p)<NIAN.core))return cue('jump','村民在脚下，压顶震开')
    return
  }
  const dist=flat(p,b)
  if(p.down)return dist<6.5?cue('fire','晃眼命中可减慢年兽'):cue('dash','扑向年兽，靠近再晃眼')
  if(Math.hypot(p.x-a.cx,p.z-a.cz)>Math.min(a.ring-1,a.ringTo))
    return cue('move','回到鞭炮圈内',goal({x:a.cx,z:a.cz},'安全区'))
  if(a.lobs.some(q=>q.T-q.t<.7&&flat(p,q)<NIAN.lobSize+.5))return cue('move','火球要落下了，跑出红圈！')
  if(a.waves.some(w=>w.r<flat(p,w)&&flat(p,w)-w.r<NIAN.waveSpeed*.43&&flat(p,w)<w.R))return cue('jump','跳过地上的冲击波！')
  if(a.move==='charge'||a.move==='brace'){
    const x=p.x-b.x,z=p.z-b.z,c=Math.cos(a.dir),n=Math.sin(a.dir),along=x*c+z*n
    if(along>0&&along<15&&Math.abs(x*n-z*c)<2.6)return cue('move','侧移，离开冲撞路线！')
  }
  if(a.move==='inhale'||a.move==='air'||a.move==='perch'||a.loot>0)return
  const lamp=nearest(p,a.lamps)
  if(lamp&&flat(p,lamp)<2)return cue('','救援中，留在灯笼旁',null,lamp.k)
  if(lamp&&flat(p,lamp)<8)return cue('move','贴近灯笼救人',goal(lamp,'救人'))
  if(a.fuse>0)return
  if(p.stack.length&&a.load<a.need){
    const d=Math.hypot(p.x,p.z)
    if(d<=3.9)return cue('','炮台自动装填中')
    if(d<=8)return cue('fire','点投料，送入一个零件')
    return cue('move','带零件靠近中央炮台',goal({x:0,z:0},'投料'))
  }
  if(dist<8&&a.morph>=1)return cue(p.dashCd>0?'fire':'dash',p.dashCd>0?'近身敲锣，和队友合奏':'顶撞年兽，三撞挑飞')
  const part=nearest(p,s.items.filter(q=>PARTS.includes(q.kind)))
  if(part)return cue('move','捡零件，运到中央炮台',goal(part,'零件'))
}

export function guidance(s,p,course){
  if(p.tumble>0&&!p.down&&s.act.beast!==p.id)return
  if(s.actId==='dumpling')return kitchen(s,p)
  if(s.actId==='rush')return routeCue(s,p,course)
  if(s.actId==='nian')return village(s,p)
  if(s.actId==='dance'){
    const a=s.act,m=a.mine
    if(!m)return
    if(a.step==='vote'&&!m.vote)return cue('dash','点名字或撞人投票')
    if(a.step==='dark'&&!m.duck){
      const done=m.watch>=0||m.bites>=2
      return cue(done&&m.oil?'jump':done||m.zone<0?'move':'fire',nightHint(m),null,m.progress||null)
    }
  }
}
