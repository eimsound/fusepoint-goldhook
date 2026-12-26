// These are action slots on the wire. Each event interprets its own buttons.
// For example a tap, a release after charging and an alternating drum pattern
// have different rules even on clients using the same pair of mouse buttons.
export const FESTIVAL={
  loot:{title:'存一笔，别把大包背太久',desc:'聚宝起手护包，攒满五包还可在金圈外沿隔空存钱。每五包多得三分。贴身掏四成，至少两包，互掏都扑空。',left:'聚宝',right:'掏包',icons:['loot','star'],cd:[2.4,2.1]},
  bomb:{title:'压秒甩锅，反手拍回',desc:'圈内空手得分。点一下甩锅，三人以上不能甩回上家。空手反拍。引线剩两秒时，持炮者可抢跑一次追人。',left:'甩锅',right:'反拍',icons:['bomb','shield'],cd:[.38,2.6]},
  ball:{title:'传出空位，蓄力射门',desc:'按住蓄力，松开射门。右键指向队友传球，接球短暂护球。对方带球时可抢断，断下后护球一秒。打平就踢金球，先进先赢。全是真人时留个人守碗。',left:'蓄力踢',right:'传球',icons:['ball','forward'],cd:[.38,.65]},
  boss:{title:'引雷劈年兽，找出内鬼',desc:'满 4 人有内鬼。按住引雷，金圈连响能合击。偷补会让一群人染上药味。靠近他们照妖，投票时对照两份记录。',left:'引雷',right:'照妖',icons:['dash','scope'],cd:[1.35,3.2]},
  zone:{title:'偷换炮口，提防埋伏',desc:'自家塔开局就归自己。站圈占塔，派兵守塔或快攻。进敌圈按快攻偷换炮口，倒戈期间不能占领也不产分。驻守能当场抓贼，错过后进圈按住抢修夺回炮口。',left:'驻守',right:'快攻',icons:['shield','race'],cd:[2.2,2.2]},
  race:{title:'跟车攒风，松手出弯',desc:'按顺序过门，落后两门会借风。加速时不能再攒风。脚下风圈变绿时松手甩带。跳过彩带会提速，踩中减速。漏门时朝正确的门折返能借风。',left:'压弯',right:'腾跳',icons:['race','forward'],cd:[.12,1.7]},
  rhythm:{title:'看鼓色，听重拍',desc:'站上鼓面，光圈合拢时按对应颜色，金鼓双按。虚线圈预告下一鼓。完美拍能连击并加速转场，合拍再加一分。只站在鼓面上能得基础分。',left:'红鼓',right:'蓝鼓',icons:['rhythm','rhythm'],cd:[.14,.14]}
}
// Seconds before the same player may steal the football again.
export const STEAL=3
export const beatName=(note,touch)=>note===3?'金鼓 · 双按':note===2?(touch?'蓝鼓':'蓝鼓 · 右'):(touch?'红鼓':'红鼓 · 左')
// The defender sees the same opportunity that the room will adjudicate.
export function rivalBall(s,p){
  const b=s.ball
  if(!b||!p||s.t<b.trapUntil||Math.hypot(p.x-b.x,p.y-b.y)>=REACH.ball)return false
  const foe=s.players.find(q=>q.id===b.last)
  return !!(foe&&foe.team!==p.team&&(Math.hypot(b.vx,b.vy)>110||Math.hypot(foe.x-b.x,foe.y-b.y)<REACH.ball))
    ||s.players.some(q=>q.team!==p.team&&q.charge>0&&Math.hypot(q.x-b.x,q.y-b.y)<REACH.ball)
}
export const canCut=(s,p)=>!(p?.cut>0)&&rivalBall(s,p)&&s.players.some(q=>q.id!==p.id&&q.team===p.team)
export const guardTower=(s,p)=>s.zones.find(z=>z.raider&&z.team===p.team&&Math.hypot(p.x-z.x,p.y-z.y)<=TOWER.guard)
export const repairTower=(s,p)=>s.zones.find(z=>z.gunner&&z.team===p.team&&s.t<z.restore&&distance(p,z)<=z.r)
export const stealTower=(s,p)=>s.zones.find(z=>z.team===1-p.team&&!z.raider&&!z.gunner&&!(z.sealed>s.t)&&Math.hypot(p.x-z.x,p.y-z.y)<=z.r)
export function actionsFor(s,p){
  const rule=FESTIVAL[s.mode]
  if(s.mode==='zone'&&p&&s.zones?.length)return [guardTower(s,p)?'抓贼':repairTower(s,p)?'抢修':'驻守',stealTower(s,p)?'偷炮':'快攻']
  if(s.mode==='ball'&&p&&!s.players.some(q=>q.id!==p.id&&q.team===p.team))return ['蓄力踢','停球']
  if(s.mode==='ball'&&rivalBall(s,p))return ['蓄力踢','抢断']
  if(s.mode==='bomb'&&s.phase==='play')return s.holder===p.id?[passPossible(s)?'甩锅':'',canSprint(s,p)?'抢跑':'']:['',passPossible(s)&&!(s.players.length>=3&&p.id===s.thrower)?'反拍':'']
  if(s.mode==='boss'){
    if(s.players.length<4)return ['引雷','消灾']
    if(s.voteTime||s.reveal)return ['指认','']
    if(p&&s.spy===p.id)return ['引雷','偷补']
  }
  return [rule.left,rule.right]
}
export function briefing(s,p){
  const [,right]=actionsFor(s,p)
  if(right==='停球')return {title:'先停球，再找角度',desc:'靠近元宵，停球阻断对方射门。按住蓄力，松手朝瞄准方向射门。'}
  if(right==='消灾')return {title:'躲开红圈，合力引雷',desc:'金圈落雷，连响加伤。靠近危险红圈，用消灾提前清掉它，加两分。'}
  return FESTIVAL[s.mode]
}
export function instructions(s,p,touch){
  const [a,b]=actionsFor(s,p),rule=briefing(s,p)
  if(s.mode==='boss'&&s.voteTime)return '点名字投票，也可以指向嫌疑人后按指认'
  if(s.mode==='ball'){
    const kick=touch?'摇杆移动，按住蓄力踢并拖动定方向，松手射门。':'WASD 移动，按住左键用鼠标瞄准，或按住 J 自动瞄门，松手射门。'
    if(b==='停球')return kick+'单人队可停球。'
    const pass=touch?'点传球自动找空位。':'鼠标指向队友按右键传球，按 K 自动找空位。'
    return kick+pass+'接球短暂护球，对手靠近时能抢断。'
  }
  if(s.mode==='bomb')return touch?'持炮点甩锅，剩两秒可抢跑。空手进圈得分，按反拍挡回。':'持炮时左键或 J 甩锅。右键或 K 空手反拍，持炮时最后两秒可抢跑一次。'
  if(s.mode==='zone'&&!touch)return 'WASD 移动　左键、J 或 1 '+a+'　右键、K 或 2 '+b+'。'+rule.desc
  const actions=touch?'左侧移动，右侧'+a+'或'+b:'WASD 移动　左键/J '+a+'　右键/K '+b
  return actions+'。'+rule.desc
}

// Shared by the simulation and the local previews. Coordinates are field pixels.
// Never include a hidden role or a bot's private knowledge in these selectors.
export const REACH={loot:145,bomb:176,blast:125,ball:107,lightning:225,bolt:96,inspect:200,cleanse:210}
export const WIND=.85
export const canRibbon=(s,p)=>p.wind>=WIND&&!(p.ribbonReadyAt>s.t)&&!(p.stun>0)&&Math.hypot(p.vx,p.vy)>80
export const CORRECTION={grace:3.2,speed:1.46,late:1.15}
export function returning(s,p,x,y){
  if(!(p.returnUntil>s.t)||p.tailwind>0||p.snag>0)return false
  const z=s.zones[p.next-1],d=distance(p,z),len=Math.hypot(x,y)
  return len>.08&&(z.x-p.x)*x+(z.y-p.y)*y>d*len*.61
}
export const PREVIEW=.92
export const nextDrum=beat=>beat&&!beat.finished&&beat.time<=PREVIEW?beat.next:null
export const MAGNET={reach:210,span:.84,unguarded:.48}
export const guardedBag=q=>q.magnet>MAGNET.unguarded||q.inv>0||q.shield
export const BANK={minimum:5,extra:56,lead:.8}
export const expressRange=(p,bank)=>p.bag>=BANK.minimum&&distance(p,bank)<=bank.r+BANK.extra
export const PARRY=.52
// The lock can outlast the fuse on a last-second handoff.
export const passPossible=s=>!!s.holder&&(s.canHandoff??(s.t+(s.fuse??Infinity)>=s.passLock))
export const canParry=(s,p)=>passPossible(s)&&p.id!==s.holder&&!(s.players.length>=3&&p.id===s.thrower)&&s.t+PARRY>s.passLock
export const SPRINT={window:2,duration:.47,speed:1.76}
export const canSprint=(s,p)=>s.holder===p.id&&!s.sprintUsed&&s.fuse<=SPRINT.window&&s.fuse>0
export const RIBBON={arm:.23,life:3.25}
export const TOWER={guard:216,range:328,turn:1.05,restore:3.2,repair:.86}
export const BOSS_CONTACT=23
export const VOTE_TIME=9
export const REVEAL_TIME=1.75
export const playSeconds=s=>{
  const reserved=s.voteTime?REVEAL_TIME:s.mode==='boss'&&s.boss&&s.players.length>=4?VOTE_TIME:0
  return Math.max(0,Math.ceil(s.left-reserved-1e-6))
}
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const stolen=n=>Math.min(n,Math.max(2,Math.floor(n*.4)))
export const deposit=n=>2*n+Math.floor(n/5)*3
export function handTarget(s,p,ax=0,ay=0){
  const bomb=s.mode==='bomb',len=Math.hypot(ax,ay)
  let best=Infinity,target
  for(const q of s.players){
    if(q.id===p.id||bomb&&s.players.length>=3&&q.id===s.thrower)continue
    const d=distance(q,p)
    if(d>REACH[s.mode])continue
    const angle=len>.05?1-((q.x-p.x)*ax+(q.y-p.y)*ay)/((d||1)*len)+d*.000001:d
    // Never redirect a deliberate challenge. An untargeted tap favours
    // an open hand, then a guarded one, then an empty pocket.
    const blocked=bomb?q.parry>0:guardedBag(q)
    const cost=angle+(!bomb&&!q.bag?400:len<=.05&&blocked?200:0)
    if(cost<best){target=q;best=cost}
  }
  return target
}
// A deliberate pointer pass follows the chosen lane. The automatic pass
// weighs forward progress against a defender standing in the passing lane.
export function passTarget(s,p,ax=0,ay=0){
  const goal=s.zones[1-p.team],len=Math.hypot(ax,ay)
  let best=Infinity,target,angle=Infinity
  for(const q of s.players)if(q.team===p.team&&q.id!==p.id){
    const dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy)||1
    const aiming=len>.05?1-(dx*ax+dy*ay)/(d*len):0
    if(aiming>angle+1e-6)continue
    let risk=0
    for(const r of s.players)if(r.team!==p.team){
      const t=Math.min(1,((r.x-p.x)*dx+(r.y-p.y)*dy)/(d*d))
      if(t<.08)continue
      const clear=Math.hypot(r.x-p.x-t*dx,r.y-p.y-t*dy)
      risk=Math.max(risk,Math.max(0,103-clear)*2.3)
    }
    const cost=d*.32+distance(q,goal)*.55+risk
    if(aiming<angle-1e-6||cost<best){target=q;best=cost;angle=aiming}
  }
  return target
}
// A keeper standing on the centre line can block a straight assisted
// shot forever. Aim inside the same goal, favouring the middle until a
// defender closes that lane. Manual shots retain their exact bearing.
export function shotTarget(s,p){
  const b=s.ball,g=s.zones[1-p.team],dx=g.x-b.x
  const side=b.y>g.y?1:-1
  let target=g,best=Infinity
  for(const offset of [0,.5,-.5,.72,-.72,.87,-.87]){
    const y=g.y+offset*side*g.r,dy=y-b.y
    let risk=0
    for(const q of s.players){
      if(q.team===p.team||Math.abs(q.x-g.x)>g.r+135)continue
      const t=((q.x-b.x)*dx+(q.y-b.y)*dy)/(dx*dx+dy*dy||1)
      if(t<=0||t>1)continue
      const gap=Math.hypot(q.x-b.x-t*dx,q.y-b.y-t*dy)
      risk=Math.max(risk,b.r+36-gap)
    }
    if(offset===0&&!risk)return g
    const cost=risk*10+Math.abs(offset)*g.r*.32
    if(cost<best){best=cost;target={x:g.x,y}}
  }
  return target
}
// Same rounded pitch as the players. Apply the limit to held touches and
// interpolated frames too, but reflect only outward free-ball velocity.
export function pitchBounds(b,r,rolling=false){
  const cx=Math.max(85,Math.min(1115,b.x)),cy=Math.max(85,Math.min(635,b.y))
  const dx=b.x-cx,dy=b.y-cy,d=Math.hypot(dx,dy)
  if(d<=85-r)return false
  const nx=dx/d,ny=dy/d
  b.x=cx+nx*(85-r);b.y=cy+ny*(85-r)
  if(rolling){
    const speed=Math.max(0,b.vx*nx+b.vy*ny)*(1.76+.04*ny*ny)
    b.vx-=nx*speed;b.vy-=ny*speed
  }
  return true
}
export function strikePoint(p,b){
  const d=distance(p,b),k=Math.min(1,REACH.lightning/Math.max(1,d))
  return {x:p.x+(b.x-p.x)*k,y:p.y+(b.y-p.y)*k,inRange:d<REACH.lightning+REACH.bolt+b.r}
}
export function inspectTarget(s,p){
  const small=s.players.length<4
  let best=Infinity,target
  for(const q of small?s.zones:s.players){
    if(small?(q.caller||q.type!=='warning'):q.id===p.id)continue
    const d=distance(p,q)
    // Only the viewer can be identified as the spy in a private snapshot.
    // In co-op, clear the earliest incoming hit before a nearby empty circle.
    const cost=small&&d<=q.r?(q.time||0)-REACH.cleanse:!small&&p.id!==s.spy&&q.suspect>0?d-REACH.inspect:d
    if((small?d<REACH.cleanse:d<=REACH.inspect)&&cost<best){target=q;best=cost}
  }
  return target
}
export function inspectReady(s,p){
  if(!s.boss||p.dashCd>0||p.stun>0)return
  const q=inspectTarget(s,p)
  if(q&&(s.players.length<4||(s.spy===p.id?s.boss.hp<s.boss.maxHp:q.suspect>0)))return q
}
export function squadGoal(s,p,guard){
  let nearest,enemy,near=Infinity,far=Infinity
  for(const z of s.zones){
    const d=distance(p,z)
    if(d<near){nearest=z;near=d}
    if(z.team!==p.team&&d<far){enemy=z;far=d}
  }
  return guard?nearest:enemy||nearest
}
export function jumpThreat(s,p){
  if(p.hop>0)return
  // Give a rider time to react to a ribbon ahead, not one behind them.
  return s.zones.find(z=>{
    if(z.type==='warning')return z.time<=.55&&Math.hypot(z.x-p.x-(p.vx||0)*z.time,z.y-p.y-(p.vy||0)*z.time)<z.r+16
    if(z.type!=='ribbon'||z.owner===p.id||p.clearUntil>s.t)return false
    const from=Math.max(0,z.start+RIBBON.arm-s.t),until=Math.min(.52,z.start+RIBBON.life-s.t)
    if(from>until)return false
    const vx=p.vx||0,vy=p.vy||0,dt=((z.x-p.x)*vx+(z.y-p.y)*vy)/(vx*vx+vy*vy||1)
    const t=Math.max(from,Math.min(until,dt)),gap=Math.hypot(z.x-p.x-vx*t,z.y-p.y-vy*t)
    return gap<=z.r||dt>0&&dt>=from&&dt<=until&&gap<z.r+22
  })
}
