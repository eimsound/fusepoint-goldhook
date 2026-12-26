// Festival flare match. This is the authoritative simulation for both clients
// running practice games and multiplayer servers. No rendering dependencies.
import {W,H,R,mapFor,raycast,clear} from './fuse-map.js'
import {district,reach,moveOn,walkOn,onSite,spawnAim,wayPoint,areaOf,pathOf,watchPosts,EYES,arrange,fresh,swingDoors,doorAt,crossings} from './fuse-terrain.js'
import {calm,cone,kickOff,afterWall,WALL_REACH} from './fuse-guns.js'
import {UNIT,JUMP,GRAVITY,TUCK,drive,fallDamage,jumpIntent} from './fuse-motion.js'
import {GUNS,GRENADES,equip,storeGun,tactical,balance,payRound,damageAt,halfStart,nextGun,MATCH} from './fuse-arms.js'
import {holds} from './fuse-posts.js'
import {beginKit,order,loseKit,recoverBomb,reloadGun,resumeGun,updateGun,prime,smokeBetween,throwNade,aimThrow,utility,eyes,nearestGun,shatter,useDoor,LOUD,AREA,TRAIL_TIME,canReachCharge,coreAction,knowsWork} from './fuse-round.js'

export const EFFECTS={
  power:'基础枪伤提升 20%。',
  swift:'攻速提升 60%。',
  home:'跑速翻倍，受到伤害后失效 6 秒。',
  shadow:'解锁 K 冲刺。冲刺后 1.5 秒内跑速提高 60%。',
  leg:'每秒多跑 50，开镜与受击减速效果减半。',
  scope:'射程增加 3.75 米。解锁 F 声呐或反侦，每轮一次。',
  hex:'命中时闪电连锁最多 3 人，造成 15 伤害并减速，冷却 2 秒。',
  typhoon:'射击时向另一名目标补射 55% 伤害弹，附带攻击特效。',
  inferno:'命中时炸开火圈，附近敌人受 22 伤害，冷却 2.5 秒。',
  far:'射程七成以外追加物理伤害，最远处多 24 点。',
  light:'每第四枪追加 4 发追踪弹，携带攻击特效。',
  haste:'获得 60 技能急速，缩短射击和冲刺冷却。',
  beat:'施放后强化下一枪，增加攻速、7 点伤害和衰减移速。',
  bracelet:'射击可暴击，暴击率提高 25%。',
  scope2:'射程增加 7.5 米。解锁 F 声呐或反侦，每轮一次。',
  bread:'射击获得 100 技能急速，基础间隔减半。',
  sniper:'命中射程七成以外的目标，返还 80% 射击冷却。',
  magic:'技能命中追加 3 发真伤弹，距离越远、目标生命上限越高越痛。',
  tempo:'暴击率提高 25%，暴击叠加攻速，每层 10%，最多 8 层。',
  excite:'参与击倒后 4 秒内，攻速与跑速均提高 60%。',
  crit:'暴击率提高 50%。',
  oil:'命中附加 2 秒灼烧，每层每半秒造成 2 点伤害，不限层数。',
  glove:'技能可暴击，暴击率提高 25%，包括闪电与冲刺爆炸。',
  giant:'体型放大 25%，生命上限提高 35%，基础枪伤提高 15%。',
  infinite:'获得 60 技能急速，每次击倒或助攻再加 3。',
  punch:'附带攻击特效的命中返还 1.25 秒射击与冲刺冷却。',
  twin:'攻速提高 10%，每枪补射一发半伤弹，附带半效攻击特效。',
  agile:'解锁 K 冲刺，冲刺获得 175 技能急速。',
  double:'暴击率提高 25%，暴击额外触发一次攻击特效。',
  dance:'攻击叠跑速，每层 5%，最多 8 层。额外跑速也会增加攻速。',
  multi:'每命中 12 发主弹，永久多射一发追踪弹，最多额外 4 发。',
  triple:'射击时同步攻击前方另外两个目标。',
  earth:'解锁 K 冲刺，沿途留下火线，0.75 秒后爆炸，造成 46 伤害。'
}

const memory=new WeakMap()
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n))
const axis=n=>Number.isFinite(n)?clamp(n,-1,1):0
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const has=(p,key)=>p.augments?.includes(key)
const rank=(p,key)=>p.augments?.reduce((n,k)=>n+(k===key),0)||0
const side=team=>team===0?'一':'二'
export const SONAR={radius:370,duration:2.6}
export function roundClock(s){
  return tactical(s)?{limit:MATCH.limit,blast:MATCH.blast}:{limit:30,blast:8}
}
const IN_RANGE=(p,q)=>!p.dead&&p.dashing<=0&&onSite(p,q)

// Players are squares for collision; rounded visual hitboxes are tested by ray.
// Hold constant contact while sliding along an axis, even during dash.
function move(s,p,dx,dy){
  const {walls}=mapFor(s.map)
  if(walls.solid)return moveOn(walls,p,dx,dy)
  const r=R*p.giant
  p.x=clamp(p.x+dx,r,W-r)
  for(const w of walls){
    if(p.y<=w.y-r||p.y>=w.y+w.h+r||p.x<=w.x-r||p.x>=w.x+w.w+r)continue
    p.x=dx>0?w.x-r:w.x+w.w+r
  }
  p.y=clamp(p.y+dy,r,H-r)
  for(const w of walls){
    if(p.x<=w.x-r||p.x>=w.x+w.w+r||p.y<=w.y-r||p.y>=w.y+w.h+r)continue
    p.y=dy>0?w.y-r:w.y+w.h+r
  }
}
// Legs in a match with weapons. Speed builds up and bleeds off, a jump keeps the
// momentum it started with and keys in the air only nudge it.
function travel(s,p,u,key,wx,wy,dt,api){
  const {walls}=mapFor(s.map),t=walls.solid?walls:null
  // Hands on the core keep the feet still.
  const busy=p.use&&!p.air&&!!coreAction(s,p)
  if(busy)wx=wy=0
  // Arming and disarming both happen on one knee.
  const duck=!!key.crouch||busy
  const jump=jumpIntent(u,key.jump,!p.air||u.rail,busy,dt),brake=p.bot||busy?3:1.23
  // A hard landing briefly opens the cone. Stairs and small steps do not.
  u.landing=u.vel?Math.max(0,(u.landing||0)-dt*4):0
  if(t){
    const hard=walkOn(t,p,u,{wx,wz:wy,speed:u.speed,jump,duck,brake,pitch:p.pitch,ahead:wx*Math.cos(p.angle)+wy*Math.sin(p.angle)},dt)
    if(hard>0){
      u.landing=clamp((hard-3.5)/8,0,1)
      tumble(s,p,fallDamage(hard),api)
    }
    return
  }
  const before=p.crouch
  p.crouch=clamp(p.crouch+(duck?1:-1)*dt*6.4,0,1)
  const v=u.vel||={x:0,y:0,z:0}
  drive(v,wx,wy,u.speed/UNIT,!p.air&&!jump,dt,brake)
  if(jump)v.y=JUMP
  if(jump||p.air){
    const tuck=p.air?(p.crouch-before)*TUCK:0,vy=v.y-GRAVITY*dt*.5
    p.air=Math.max(0,p.air+(tuck+vy*dt)*UNIT);v.y-=GRAVITY*dt
    if(!p.air){u.landing=clamp((-vy-3.5)/8,0,1);v.y=0}
  }
  const x=p.x,y=p.y
  move(s,p,v.x*dt*UNIT,v.z*dt*UNIT)
  v.x=(p.x-x)/dt/UNIT;v.z=(p.y-y)/dt/UNIT
}
// Harm without an opponent: a long drop or the blast of the core.
function tumble(s,p,amount,api,source='fall'){
  const loss=Math.min(p.hp,Math.round(amount))
  if(loss<1||p.dead||p.inv>0)return
  p.hp-=loss
  api.fx('hit',p.x,p.y,p,'−'+loss)
  if(p.hp>0)return
  p.dead=2.55;p.survived=false;p.deaths++;p.vx=p.vy=p.dashing=p.burn=0
  loseKit(s,p)
  s.raid.feed.unshift({k:p.id,v:p.id,gun:source,head:false,at:s.t});s.raid.feed.length=Math.min(5,s.raid.feed.length)
  api.fx('burst',p.x,p.y,p)
}
// The core flattens its site. Whoever saves a rifle has to run for it.
function detonate(s,api){
  const c=s.raid.charge
  if(c)for(const p of s.players)if(!p.dead){
    const d=Math.hypot(p.x-c.x,p.y-c.y,(p.elev||0)+(p.air||0)-c.elev)/UNIT
    tumble(s,p,500*Math.exp(-d*d/(2*14.8*14.8))*(p.armor?.5:1)-2,api,'core')
  }
}
function separate(s,players){
  for(let i=0;i<players.length;i++){
    const a=players[i]
    if(a.dead||a.dashing) continue
    for(let j=0;j<i;j++){
      const b=players[j]
      if(b.dead||b.dashing)continue
      const d=dist(a,b)
      if(Math.abs((a.elev||0)+(a.air||0)-(b.elev||0)-(b.air||0))>36)continue
      const radius=(a.elev==null?R:7)*(a.giant+b.giant)
      if(d>=radius)continue
      const amount=(radius-d)*.5
      const dx=d?(a.x-b.x)*amount/d:amount, dy=d?(a.y-b.y)*amount/d:0
      // Keep an active teammate on the keypad. Running into them should
      // slide the runner aside, especially right at the plant boundary.
      if(a.team===b.team&&s.hex){
        const operator=s.raid.planted>=0?s.raid.channeler:s.raid.sites.find(z=>z.channeler!=null)?.channeler
        if(a.id===operator&&a.use&&!a.air){move(s,b,-2*dx,-2*dy);continue}
        if(b.id===operator&&b.use&&!b.air){move(s,a,2*dx,2*dy);continue}
      }
      move(s,a,dx,dy);move(s,b,-dx,-dy)
    }
  }
}

// Navigation visibility graph. Corners shared by all rooms are built lazily.
// Cost-to-go is precomputed for each fixed objective, so path queries only
// need a few visibility checks; bots never fire through an unseen wall.
const graphs=new WeakMap()
function navigation(walls,radius){
  // A giant can see over the same corners, but cannot fit through the same
  // alleys. The whole route must allow for its footprint, not just step one.
  if(!graphs.has(walls))graphs.set(walls,new Map())
  const sizes=graphs.get(walls)
  if(sizes.has(radius))return sizes.get(radius)
  const nodes=[]
  // Prefer wide turns, but keep a closer corner when only a narrow
  // passage fits, such as the top edge behind the gate in Flower Town.
  for(const b of walls)for(const dx of [-1,1])for(const dy of [-1,1]){
    for(const pad of [radius+8,radius+1]){
      const x=dx<0?b.x-pad:b.x+b.w+pad,y=dy<0?b.y-pad:b.y+b.h+pad
      if(x<=radius||x>=W-radius||y<=radius||y>=H-radius||!clear({x,y},{x,y},radius,walls))continue
      nodes.push({x,y});break
    }
  }
  const edges=nodes.map(a=>nodes.map(b=>clear(a,b,radius,walls)?dist(a,b):Infinity))
  for(let k=0;k<nodes.length;k++)for(let i=0;i<nodes.length;i++)for(let j=0;j<nodes.length;j++){
    const via=edges[i][k]+edges[k][j]
    if(via<edges[i][j])edges[i][j]=via
  }
  const graph={nodes,edges,waypoints:new Map()}
  sizes.set(radius,graph)
  return graph
}
function pathTo(s,x,y,giant=1) {
  const {walls}=mapFor(s.map),radius=R*giant
  const {nodes,edges,waypoints}=navigation(walls,radius)
  const key=x+','+y
  if(waypoints.has(key))return waypoints.get(key)
  // The core can fall flush against a crate. Approach from a clear point
  // within pickup reach instead of walking into the wall around it.
  const target={x,y},room=p=>clear(p,p,radius-.1,walls)
  let end=target
  if(!room(end)){
    outer:for(let d=6;d<=30;d+=6)for(let i=0;i<16;i++){
      const a=i*Math.PI/8,q={x:x+d*Math.cos(a),y:y+d*Math.sin(a)}
      if(q.x<radius||q.x>W-radius||q.y<radius||q.y>H-radius||!room(q)||!clear(q,target,0,walls))continue
      end=q;break outer
    }
  }
  const last=nodes.map(a=>clear(a,end,radius-.1,walls)?dist(a,end):Infinity)
  const prices=nodes.map((_,i)=>Math.min(...edges[i].map((cost,j)=>cost+last[j])))
  const goal={end,prices,nodes,walls}
  if(waypoints.size>=96)waypoints.delete(waypoints.keys().next().value)
  waypoints.set(key,goal)
  return goal
}
function nextPoint(p,goal){
  const {nodes,walls}=goal
  const pad=R*(p.giant||1)-.1
  if(clear(p,goal.end,pad,walls))return goal.end
  let price=Infinity,step=goal.end
  for(let i=0;i<nodes.length;i++){
    const node=nodes[i],d=dist(node,p),cost=goal.prices[i]+d
    if(cost<price&&d>1&&clear(p,node,pad,walls)) {price=cost;step=node}
  }
  return step
}
// Only use public geography, the active objective and the player's own side.
// A route never follows the enemy carrier or a hidden, dropped core.
function corners(s,p,to){
  const goal=pathTo(s,to.x,to.y,p.giant),line=[]
  let from=p
  for(let i=0;i<=goal.nodes.length;i++){
    const next=nextPoint(from,goal)
    if(line.includes(next)||!clear(from,next,R*(p.giant||1)-.1,goal.walls))break
    line.push(next)
    if(next===goal.end)break
    from={...next,giant:p.giant}
  }
  return line
}
export function closestLane(s,p){
  const t=district(s.map)
  const cost=s.raid.sites.map(z=>{
    if(t)return reach(t,p,z.area)
    const steps=corners(s,p,z)
    return steps.length?steps.reduce((n,q,i)=>n+dist(q,steps[i-1]||p),0):Infinity
  })
  return +(cost[1]<cost[0])
}
export function siteRoute(s,p,lane){
  const a=s.raid
  if(!a||!p||p.dead||a.winner>=0||!s.hex)return null
  const dropped=a.bomb&&a.attacker===p.team?a.bomb:null
  const site=a.planted>=0?a.planted:lane===0||lane===1?lane:closestLane(s,p)
  const to=dropped||a.charge||a.sites[site],t=district(s.map)
  const arrived=dropped?dist(p,to)<30&&Math.abs((p.elev||0)-(to.elev||0))<25&&clear(p,to,0,mapFor(s.map).walls):
    a.charge?canReachCharge(p,to,mapFor(s.map).walls):onSite(p,to)
  const prompt={site,name:dropped?'晶核':a.sites[site].name,forced:!!dropped||a.planted>=0,arrived,points:[]}
  if(arrived)return prompt
  if(t){
    const goal=to.area??areaOf(t,to).i
    const areas=pathOf(t,p,goal)
    if(areas.at(-1).i!==goal)return prompt
    const turn=wayPoint(t,p,to)
    const line=prompt.points
    // The first turn uses the same corner-cutting rules as a running player.
    // The rest of the line follows the actual shared doorways on the mesh.
    let nearest=dist(p,turn),start=0
    for(let i=0;i<areas.length-1&&line.length<96;i++){
      const next=areas[i+1],link=areas[i].links.find(e=>e.to===next.i)
      const knot={x:10*(link.a[0]+link.b[0]),y:10*(link.a[1]+link.b[1]),elev:20*next.y}
      const d=dist(knot,turn)
      if(i<16&&d<nearest){nearest=d;start=i+1}
      line.push(knot)
    }
    if(areas.length<=97)line.push(to)
    if(dist(turn,to)<.1)line.length=0
    line.splice(0,start,turn)
  }else prompt.points=corners(s,p,to)
  return prompt
}
function identityFor(s,api){
  const players=[...s.players]
  for(let i=players.length-1;i>0;i--){
    const j=Math.floor(api.rng()*(i+1))
    ;[players[i],players[j]]=[players[j],players[i]]
  }
  players.sort((a,b)=>b.points-a.points)
  const first=api.rng()<.5?0:1
  const sizes=[0,0],users=new Map()
  const preference=p=>s.hex&&[0,1].includes(s._.teams[p.id])?s._.teams[p.id]:null
  players.sort((a,b)=>Number(preference(b)!=null)-Number(preference(a)!=null))
  players.forEach((p,i)=>{
    const want=preference(p)??(sizes[0]===sizes[1]?first^(i>>1&1):+(sizes[0]>sizes[1]))
    p.team=sizes[want]>=Math.ceil(players.length/2)?1-want:want
    p.deaths=p.headshots=0
    p.kills=p.assists=p.plants=p.defuses=p.mission=p.multishot=0
    users.set(p,{index:sizes[p.team]++,shots:0})
  })
  return {users,sizes,attempt:0}
}
function stats(p,u){
  const w=GUNS[p.gun]
  const haste=rank(p,'haste')*60+rank(p,'infinite')*(60+3*(p.kills+p.assists))
  let bonus=0
  if(has(p,'home')&&u.home<=0)bonus+=1
  if(u.shadow>0)bonus+=.60
  if(u.excite>0)bonus+=.60
  if(u.beatSpeed>0)bonus+=.24*u.beatSpeed/1.3
  bonus+=rank(p,'leg')*50/193
  if(has(p,'dance'))bonus+=p.dance*.05
  const resist=has(p,'leg') ? .5 : 1
  const slow=(1-(p.slow>0 ? .3 : 0)*resist)*(1-(p.ads ? .28 : 0)*resist)
  p.rush=bonus>0
  const base=p.guns?(p.elev!=null?127:142)*(w?.move??.92)*(1-.66*p.crouch)*(p.walk?.52:1):193
  u.speed=base*(1+bonus)*u.speedBonus*slow
  const rate=1+rank(p,'swift')*.6+rank(p,'twin')*.1
    +(u.excite>0 ? .6 : 0)+(u.beat>0 ? .3 : 0)+p.tempo*.1+(has(p,'dance')?bonus:0)
  p.fireMax=Math.max(1/30,(w?60/w.rpm:.20)/rate*100/(100+haste+rank(p,'bread')*100))
  p.dashMax=2.7*100/(100+haste+rank(p,'agile')*175)
  p.crit=Math.min(1,rank(p,'crit')*.5+
    ['bracelet','glove','tempo','double'].reduce((n,k)=>n+rank(p,k),0)*.25)
}
function spawn(s,p,api,returning=false){
  const m=memory.get(s),u=m.users.get(p)
  const attacking=p.team===s.raid.attacker
  const index=u.index,size=m.sizes[p.team]
  const retake=returning&&s.raid.planted>=0
  const terrain=district(s.map),seat=terrain?.spawns[attacking?0:1][index]
  const x=seat?.x??(attacking?(retake?315:86):W-86)
  let y=H*(index+1)/(size+1)
  if(seat){y=seat.y;p.elev=seat.elev}
  if(retake)y=.53*y+.47*s.raid.sites[s.raid.planted].y
  const start={x,y,elev:seat?.elev,giant:has(p,'giant')?1.25:1}
  const lane=retake?s.raid.planted:s.hex&&!p.bot?closestLane(s,start):(index+m.attempt)%2
  const target=s.raid.sites[lane]
  const first=!seat&&s.hex&&!p.bot?corners(s,start,target)[0]||target:target
  const angle=seat?spawnAim(terrain,seat,target):Math.atan2(first.y-y,first.x-x)
  const shortage=!s.hex&&size<m.sizes[1-p.team]?1/size:0
  const bonus=Math.round((size>2?75:126)*shortage)
  p.lift=0;p.roundKills=0;u.chain=0;u.fragTime=-Infinity
  p.giant=has(p,'giant')?1.25:1
  p.maxHp=Math.round((100+bonus)*(has(p,'giant')?1.35:1))
  p.mag=10;p.reloadMax=1.15;p.weapon='锦鳞'
  p.range=(seat?1800:600)+(has(p,'scope')?75:0)+(has(p,'scope2')?150:0)
  Object.assign(p,{x,y,angle,ads:false,pitch:0,ammo:p.mag,hp:p.maxHp,vx:0,vy:0,dead:0,dashCd:0,
    fireCd:0,reload:0,dashing:0,inv:returning ? .75 : 0,shield:false,aimLock:null,
    burn:0,slow:0,dance:0,tempo:0,air:0,crouch:0})
  delete p.echoUntil
  Object.assign(u,{echoes:[],ping:false,pressed:false,think:0,dx:0,dy:0,power:1+.18*shortage,speedBonus:1+.06*shortage,assist:new Map(),
    sight:null,seen:null,shotBy:null,step:0,rest:0,keys:{},spray:0,pull:false,interrupted:0,oil:[],nextBurn:0,shadow:0,home:0,
    beat:0,beatSpeed:0,excite:0,hex:0,inferno:0,trail:null,dance:0,tempo:0,vel:null,rail:false,off:0,leap:0,tired:0,safe:null,lost:0,screenUntil:0,jam:0,detour:0,careful:0,steps:null,hop:null,punch:calm()})
  if(s.hex){
    p.rangeBonus=75*rank(p,'scope')+150*rank(p,'scope2')
    beginKit(s,p,u)
  }
  stats(p,u)
  if(returning)api.fx('shield',p.x,p.y,p)
}
function reset(s,api){
  const m=memory.get(s),a=s.raid
  m.attempt++;m.calls=null;m.next=api.rng()<.5?0:1
  Object.assign(a,fresh(district(s.map)));arrange(district(s.map),a)
  Object.assign(a,{trails:[],planted:-1,fuse:0,defuse:0,reset:0,winner:-1,overtime:false})
  if(s.hex)Object.assign(a,{loot:[],grenades:[],clouds:[],carrier:null,bomb:null,charge:null,halfStart:halfStart(s),feed:[]})
  delete a.channeler;delete a.service
  for(const z of a.sites){z.plant=0;delete z.channeler}
  for(const p of s.players){
    spawn(s,p,api)
    p.canDash=!s.hex||['shadow','agile','earth'].some(k=>has(p,k))
    p.canScan=!s.hex||has(p,'scope')||has(p,'scope2')
    p.scan=p.canScan;delete p.pulse
  }
  if(tactical(s)){
    const squad=s.players.filter(p=>p.team===a.attacker)
    a.carrier=(squad[(s.stage-1)%squad.length]||{}).id
  }
}
export function freeze(s,api,inputs){
  const m=memory.get(s)
  for(const p of s.players){
    order(s,p,m.users.get(p),inputs[p.id],api)
    stats(p,m.users.get(p))
  }
  if(s.players.every(p=>p.ready||p.bot))s.left=Math.min(s.left,.65)
}
export function start(s,api){
  if(s.stage===1||!memory.has(s)){
    memory.set(s,identityFor(s,api))
    s.raid={teams:[0,0],history:[],...roundClock(s)}
  }
  const m=memory.get(s)
  m.attempt=0;m.halfWins=[0,0]
  delete s.raid.reason;delete s.raid.result;delete s.raid.halfWins
  s.raid.attacker=s.half===1?0:1
  s.raid.sites=mapFor(s.map).sites.map(q=>({...q,plant:0}))
  reset(s,api)
}

const aiParams={
  easy:[.29,.24,.72,.48],
  normal:[.17,.155,.9,.75],
  hard:[.105,.092,1,.93]
}
// How a computer player shoots in a one-life round: seconds from first sight to
// first shot, aim error on a fresh and on a settled target, then the pause
// between bursts. A newcomer must be able to win a fair duel on normal.
const DUEL={
  easy:{react:.88,wild:.23,sure:.095,rest:.95},
  normal:{react:.48,wild:.14,sure:.046,rest:.5},
  hard:{react:.28,wild:.085,sure:.026,rest:.28}
}
const EARSHOT=230,SNEAK=310
// Nobody sprays a pistol across the whole harbour.
const REACH={pistol:340,smg:360,shotgun:230,rifle:500,heavy:460,sniper:720}
function visible(s,p,angle,half=3.15,reach=Infinity){
  let target=null,best=reach
  const c=Math.cos(angle),d=Math.sin(angle),limit=Math.cos(Math.min(half,Math.PI))
  for(const q of s.players){
    if(q.team===p.team||q.dead||q.inv>0)continue
    const range=dist(p,q)
    if(range>best||range>p.range||range<.001||p.flash>.35||smokeBetween(s,p,q))continue
    if(range*limit>(q.x-p.x)*c+(q.y-p.y)*d||!clear(p,q,0,mapFor(s.map).walls))continue
    target=q;best=range
  }
  return target
}
// Bots look where they face. Anyone who just shot them, or stands within arm's
// reach, is noticed all the same, so sneaking up from behind works.
function spot(s,p,u){
  const reach=REACH[GUNS[p.gun]?.group]*(p.elev==null?1:2.2),ahead=visible(s,p,p.angle,1.2,reach)
  if(ahead)return ahead
  const any=visible(s,p,p.angle,3.15,reach)
  return any&&(dist(p,any)<70||u.shotBy===any.id&&s.t-u.shotAt<1.2)?any:null
}
// Running feet carry through walls. Walking and crouching are silent.
function hear(s,p,u){
  if(u.shotBy&&s.t-u.shotAt<1){const q=s.players.find(q=>q.id===u.shotBy);if(q&&!q.dead)return q}
  let best=EARSHOT,out=null
  for(const q of s.players){
    if(q.team===p.team||q.dead||q.walk||q.air||q.crouch>.5||Math.hypot(q.vx,q.vy)<LOUD||Math.abs((q.elev||0)-(p.elev||0))>60)continue
    const d=dist(p,q);if(d<best){best=d;out=q}
  }
  return out
}
function guard(s,p,z,site){
  const terrain=district(s.map),side=p.team===s.raid.attacker?0:1,list=terrain?watchPosts(terrain,site,side):holds(s.map,site,side),m=memory.get(s),sentries=s.players.filter(q=>q.team===p.team&&(s.raid.planted>=0||(m.attempt+m.users.get(q).index)%2===site))
  return list[Math.max(0,sentries.indexOf(p))%list.length]
}
// Defenders call out whom they see and where that attacker is heading. Two of them
// bring one mate over, three or the core bring everybody but the last at home.
function rotation(s,p,m,home){
  if(!m.calls?.size)return home
  const at=[0,0];for(const [id,c] of m.calls){if(s.t-c.t>7||s.players.find(q=>q.id===id)?.dead)m.calls.delete(id);else at[c.site]+=id===s.raid.carrier?3:1}
  const away=1-home;if(at[away]<2||at[home]>=at[away])return home
  const mates=s.players.filter(q=>q.team===p.team&&!q.dead&&(m.attempt+m.users.get(q).index)%2===home),turn=mates.indexOf(p)
  return turn<(at[away]>2?Math.max(1,mates.length-1):1)?away:home
}
function call(s,m,terrain,enemy){
  const cost=s.raid.sites.map(z=>reach(terrain,enemy,z.area))
  ;(m.calls||=new Map()).set(enemy.id,{site:cost[0]<cost[1]?0:1,t:s.t})
}
// A retake goes in together: whoever is close waits for the others, as long as the
// clock leaves room for the walk and a defuse.
function gathers(s,p,d){
  if(s.raid.fuse<(p.kit?19:24)||d<200||d>460)return false
  const mates=s.players.filter(q=>q!==p&&q.team===p.team&&!q.dead)
  return mates.length>0&&mates.some(q=>dist(q,s.raid.charge)>520)&&!mates.some(q=>dist(q,s.raid.charge)<200)
}
// Send the closest available runner back for a dropped core, leaving
// teammates who already made it to the site in place. Re-evaluate after
// a casualty or a detour. The pickup itself remains open to everyone.
function fetches(s,p,m,terrain){
  const to=s.raid.bomb,known=m.fetch
  if(known?.to===to&&known.until>s.t&&!known.who.dead&&known.who.bot)return known.who===p
  let who=p,best=Infinity
  const goal=terrain&&areaOf(terrain,to).i
  for(const q of s.players){
    if(!q.bot||q.dead||q.team!==p.team)continue
    const path=terrain?null:corners(s,q,to)
    const cost=terrain?reach(terrain,q,goal)*UNIT+dist(q,to)*.1:
      path.length?path.reduce((d,v,i)=>d+dist(path[i-1]||q,v),0):Infinity
    if(cost<best){best=cost;who=q}
  }
  m.fetch={who,to,until:s.t+1}
  return who===p
}
// The carrier lets the teammates bound for the same site open the door. Smoke on
// the site is the signal to go, and nobody waits out the clock.
function waits(s,p,z,d,u){
  if(s.t>(z.district?45:14)||onSite(p,z)||s.raid.clouds.some(c=>c.kind==='smoke'&&dist(c,z)<170))return false
  const m=memory.get(s),lane=q=>m.users.get(q).index%3===2,mates=s.players.filter(q=>q.team===p.team&&q!==p&&!q.dead&&lane(q)===lane(p))
  // Give the point player a head start. A late or inactive teammate
  // must not leave the carrier frozen at spawn until the mid-round cutoff.
  if(!u.screenUntil)u.screenUntil=s.t+(z.district?3:1.5)
  return s.t<u.screenUntil&&mates.length>0&&mates.every(q=>dist(q,z)>d-80)
}
// Computer players open doors in their way and kick in vents and windows.
function clearWay(s,p,api,t,angle){
  const S=t.solid,eye={...p,angle}
  if(t.doors.length){const n=doorAt(t,eye,0),q=s.raid.doors[n];if(q&&!q.f&&!q.to)useDoor(s,eye,api)}
  if(t.things.length)for(const h of [.5,1.4]){
    S.ray(p.x/UNIT,((p.elev||0)+(p.air||0))/UNIT+h,p.y/UNIT,Math.cos(angle),0,Math.sin(angle),1.1,1)
    if(S.face>=0&&S.piece)shatter(s,api,S.piece,p)
  }
}
function bot(s,p,api,u,dt){
  // Use the same draw, pin, release and recovery as a human. Stay on
  // the chosen line even if the target moves out of sight during the windup.
  if(p.throwing){u.toss=null;return {}}
  if(u.toss){
    const {kind,ax,ay,pitch,power}=u.toss
    if(p.slot===4&&p.nade===kind&&p.bag[kind]){
      const hold=p.pin<1
      return {ax,ay,pitch,fire:hold,ads:hold&&power==='medium'}
    }
    u.toss=null
  }
  u.think-=dt
  // A jump is decided once. Legs up in the air, then on to the landing.
  if(u.hop){
    if(s.t<u.hop.until&&(p.air||s.t<u.hop.until-.95)){
      const dx=u.hop.x-p.x,dy=u.hop.y-p.y,d=Math.max(1,Math.hypot(dx,dy))
      return {...u.keys,x:dx/d,y:dy/d,jump:!p.air&&!(p.crouch>.05),crouch:p.air>0,fire:false,use:false}
    }
    u.hop=null;u.think=0
  }
  if(u.think>0)return u.keys
  const a=s.raid,m=memory.get(s),attacking=p.team===a.attacker
  const [delay,noise,speed,resolve]=aiParams[s.difficulty]||aiParams.normal
  // Slower bots need extra covering fire to interrupt the defuse.
  const clutch=attacking&&a.planted>=0
  const clutchRate=s.difficulty==='hard' ? .60 : s.difficulty==='easy'?1.46:.95
  const tempo=clutch?clutchRate:1
  u.think=delay*(.8+api.rng()*.4)
  // Commit to an opening lane, then rotate if the other alarm goes off.
  let site=a.planted
  if(site<0){
    if(attacking)site=m.next ^ (u.index%3===2?1:0)
    else {
      const alert=a.sites.findIndex(z=>z.plant>.1&&knowsWork(s,p,z.channeler))
      if(alert>=0)site=alert
      else site=rotation(s,p,m,(m.attempt+u.index)%2)
    }
  }
  // Attackers fetch a dropped core, and run back when someone starts to defuse it.
  const terrain=district(s.map)
  const contested=a.defuse>.04&&knowsWork(s,p,a.channeler)&&(a.charge||a.sites[a.planted])
  const cover=!attacking&&a.defuse>0&&a.channeler!==p.id
  const pick=attacking&&(a.bomb&&fetches(s,p,m,terrain)?a.bomb:contested),defusing=!attacking&&!cover&&a.charge
  const z=pick||defusing||a.sites[site], stand=!cover&&attacking===(a.planted<0)
  const retreat=attacking&&a.planted>=0
  const d=dist(p,z)
  const hold=stand&&(defusing?canReachCharge(p,z,mapFor(s.map).walls):
    pick?d<18&&Math.abs((p.elev||0)-z.elev)<28:terrain?onSite(p,z):d<z.r-7)
  const flank=attacking?1:-1
  // Whoever guards a site takes a corner of their own beside it.
  const post=s.hex&&!stand&&!pick&&!defusing&&guard(s,p,z,site)
  const route=(x,y)=>pathTo(s,x,y,p.giant)
  const station=terrain?{end:post||z}:post?route(post.x,post.y):pick||defusing?route(z.x,z.y):stand?route(z.x+((u.index%3)-1)*23,z.y-15+u.index*8)
    :retreat?route(z.x-65,z.y+(site?56:-56))
    :route(z.x+35,z.y+(site?59:-59))
  const next=terrain?wayPoint(terrain,p,station.end,u.index+s.stage+(u.detour||0),u.careful>s.t?u.steps:null):nextPoint(p,station)
  // With nobody to trade a kill, the last attacker sneaks in and then watches the core.
  const alone=s.hex&&attacking&&!s.players.some(q=>q!==p&&q.team===p.team&&!q.dead)
  const enemy=s.hex?spot(s,p,u):visible(s,p,p.angle)
  if(enemy&&terrain&&!attacking&&a.planted<0)call(s,m,terrain,enemy)
  let dx=next.x-p.x,dy=next.y-p.y
  if(next.jump&&next.over&&!p.air)u.hop={...next.over,until:s.t+1.1}
  const near=dist(p,next),direct=terrain?dist(p,station.end)<24&&Math.abs((p.elev||0)-(station.end.elev||0))<30:next===station.end
  let dash=p.canDash&&!hold&&d>175&&near>130&&p.dashCd===0&&api.rng()<(attacking ? .34 : .19)
  // A post allows some slack. At a live objective even a step short can
  // leave the carrier outside the plant zone (notably beside A on Dust II).
  if(hold||!stand&&direct&&near<20) {
    if(enemy && dist(p,z)<48){
      dx=(api.rng()-.5)*44;dy=(api.rng()-.5)*44
    }else dx=dy=0
  }
  const interact=tactical(s)&&hold&&!pick&&(defusing||p.id===a.carrier)&&(!enemy||(defusing?a.fuse<11||a.defuse>.6:a.sites[site].plant>.45))
  if(s.hex&&!interact){
    if(enemy){
      // Plant the feet for most of a duel and side-step now and then.
      if(api.rng()<.3)u.step=api.rng()<.55?0:api.rng()<.5?-1:1
      const ex=enemy.x-p.x,ey=enemy.y-p.y,k=(u.step||0)*30/Math.max(1,Math.hypot(ex,ey))
      dx=-ey*k;dy=ex*k;dash=false
    }else if(p.id===a.carrier&&waits(s,p,z,d,u)||terrain&&defusing&&gathers(s,p,d))dx=dy=0
    // Save the sprint for the rotation, opening at a run only trades spawns.
    if(a.planted<0&&!pick)dash=false
  }
  const len=Math.max(terrain?1:36,Math.hypot(dx,dy))
  // Snagged on a doorway or a crate: hop and slide off it.
  const moving=terrain&&Math.hypot(dx,dy)>1&&!interact
  u.jam=moving&&Math.hypot(p.vx,p.vy)<18?(u.jam||0)+u.think:Math.max(0,(u.jam||0)-u.think*2)
  if(u.jam>.45&&!(u.careful>s.t)){u.careful=s.t+4;u.steps={i:-1,leg:0}}
  else if(u.jam>.8&&u.steps&&!u.steps.strict){u.careful=s.t+4;u.steps={i:-1,leg:0,strict:true}}
  if(u.jam>2.6){u.jam=0;u.detour=(u.detour||0)+1;u.careful=0}
  if(moving)clearWay(s,p,api,terrain,Math.atan2(dy,dx))
  const free=u.jam>1.6
  if(free){const q=u.jam%1.4>.7?1:-1,x=dx;dx-=dy*.8*q;dy+=x*.8*q}
  let fire=false,angle=Math.atan2(dy,dx)
  if(enemy&&s.hex){
    const duel=DUEL[s.difficulty]||DUEL.normal,range=dist(p,enemy)
    if(enemy.id!==u.sight){
      const again=enemy.id===u.seen&&s.t-u.seenAt<2
      u.spray=s.t+duel.react*(again?.5:1)*(.7+api.rng()*.6)+range/1800
      u.sightAt=s.t;u.sight=enemy.id;u.rest=0
    }
    u.seen=enemy.id;u.seenAt=s.t
    const error=duel.sure+(duel.wild-duel.sure)*Math.exp(-(s.t-u.sightAt)/.6)
    angle=Math.atan2(enemy.y-p.y,enemy.x-p.x)+(api.rng()*2-1)*error
    fire=s.t>=u.spray
    if(fire){
      if(!u.rest)u.rest=s.t+.22+api.rng()*.4
      else if(s.t>=u.rest){u.rest=0;u.spray=s.t+duel.rest*(.6+api.rng()*.8);fire=false}
    }
  }else if(enemy){
    if(enemy.id!==u.sight){
      u.spray=s.t+delay*(.6+api.rng())
      u.sight=enemy.id
    }
    angle=Math.atan2(enemy.y-p.y,enemy.x-p.x)+(api.rng()*2-1)*noise*(s.hex?.43:1)
    fire=s.t>=u.spray&&api.rng()<resolve*tempo
  }else{
    u.sight=null
    if(terrain?direct:near<20)angle=post?alone&&attacking?Math.atan2(z.y-p.y,z.x-p.x):post.look:flank===1?0:Math.PI
    const noise=s.hex&&hear(s,p,u)
    if(noise)angle=Math.atan2(noise.y-p.y,noise.x-p.x)
    // A footstep can distract a sentry, but cannot cause a blind shot
    // or override a plant/defuse. A forged print works exactly like a real one.
    const pulse=s.players.find(q=>q.team===p.team&&q.pulse?.dots.length&&q.pulse.until-s.t>1.05)?.pulse
    if(pulse){
      const [x,y]=pulse.dots[0]
      const range=Math.hypot(x-p.x,y-p.y)
      if(range<400)angle=Math.atan2(y-p.y,x-p.x)
      if(!hold&&a.planted<0&&!pick&&range>50&&range<245&&pulse.until-s.t>1.85&&
        clear(p,{x,y},R,mapFor(s.map).walls)){
        // Investigate for less than a second. Never sprint off a bomb site.
        dx=Math.cos(angle)*len*.72;dy=Math.sin(angle)*len*.72;dash=false
      }
    }
  }
  const pitch=enemy&&(terrain||enemy.air||enemy.crouch||p.air||p.crouch)?chest(p,enemy):0
  if(s.hex&&p.ammo===0&&!p.reserve&&p.slot!==3)equip(p,p.slot!==2&&p.guns[2]?.ammo?2:3)
  if(interact){dx=dy=0;dash=fire=false}
  if(s.hex&&!interact&&!fire&&!p.air&&!p.dashing&&!p.reload&&!p.draw&&!p.burstLeft&&
    (a.planted<0||a.fuse>11)&&!(u.retryThrow>s.t)){
    const he=enemy&&p.bag.he&&dist(p,enemy)>200&&dist(p,enemy)<390
    const smoke=!enemy&&attacking&&a.planted<0&&!pick&&p.bag.smoke&&d>210&&d<390&&
      !a.clouds.some(c=>c.kind==='smoke'&&dist(c,z)<150)&&!a.grenades.some(g=>g.kind==='smoke')&&
      !s.players.some(q=>!q.dead&&q.team===p.team&&m.users.get(q).toss?.kind==='smoke')&&clear(p,z,0,mapFor(s.map).walls)
    if(he||smoke){
      const kind=he?'he':'smoke'
      u.toss=aimThrow(s,p,kind,he?enemy:z)
      u.retryThrow=s.t+.65
      if(u.toss){
        const {ax,ay,pitch}=u.toss
        const cycles=1+Object.keys(p.bag).filter(k=>p.bag[k]).indexOf(kind)
        u.keys={};u.think=0;u.hop=null;p.want=false
        return {ax,ay,pitch,deal:s.deal,ops:Array(cycles).fill('slot:4')}
      }
    }
  }
  p.want=moving&&!enemy
  u.keys={x:dx/len*speed,y:dy/len*speed,ax:Math.cos(angle),ay:Math.sin(angle),pitch,dash,fire,use:!!interact,walk:alone&&a.planted<0&&!enemy&&d<SNEAK,ads:!!enemy&&!!GUNS[p.gun]?.zoom,
    jump:!!terrain&&free&&u.jam>1.9&&!enemy,crouch:!!next.duck,
    deploy:p.scan&&p.echoUntil>s.t&&p.echoUntil-s.t<.91&&api.rng()<resolve?2:!enemy&&p.ammo<=p.mag*.36?1:p.scan&&!p.echoUntil&&d<310&&s.t>3+u.index*1.4&&!s.players.some(q=>q.team===p.team&&q.pulse)?2:0}
  return u.keys
}

// Up or down to the upper body of a rival on another level.
const chest=(p,q)=>Math.atan2((q.elev||0)+(q.air||0)+26-(q.crouch||0)*8-EYES-eyes(p),Math.max(12,dist(p,q)))
// A small aim cone helps horizontal swipe aiming. The artwork uses exactly
// the same overlap test to show the locked reticle.
// With a gun in w the shot may carry on behind thin walls.
function traceHit(s,p,angle,assist=true,pitch=p.pitch||0,w=null){
  const dx=Math.cos(angle),dy=Math.sin(angle),hits=[]
  const slope=Math.tan(clamp(pitch,-1.15,1.15))
  const eye=eyes(p),{walls}=mapFor(s.map),smash=[]
  const list=w&&walls.solid?crossings(walls,p.x,p.y,eye+32,dx,dy,slope,p.range||600,WALL_REACH,smash):null
  let range=Infinity,left=1
  if(list){
    for(const c of list){
      const full=damageAt(w,c.d),rest=c.thick===null?0:afterWall(w,full*left,c.thick,c.front,c.back)
      c.before=left;c.after=rest/full
      if(rest<1){range=c.d;break}
      left=c.after
    }
  }else range=raycast(p.x,p.y,dx,dy,slope,walls,eye).d
  if(slope<0&&p.elev==null)range=Math.min(range,-(32+eye)/slope)
  if(slope>0&&p.elev==null)range=Math.min(range,160/slope)
  const cap=p.range||600
  range=Math.min(range,cap*Math.cos(pitch))
  for(const q of s.players){
    if(q.team===p.team||q.dead||q.inv>0)continue
    const x=q.x-p.x,y=q.y-p.y
    const along=dx*x+dy*y,side=Math.abs(dy*x-dx*y)
    const scale=1-(q.crouch||0)*.24,feet=(q.elev||0)+(q.air||0)
    const z=32+slope*along+eye-feet,size=(q.giant||1)*scale
    if(z<0||z>42*size||along<0||along>range+.001||side>(s.hex?12:18)*(q.giant||1)+(assist?along*.055:0))continue
    if(p.elev==null&&!clear(p,q,0,mapFor(s.map).walls)||assist&&smokeBetween(s,p,q))continue
    let share=1,wall=false
    if(list)for(const c of list)if(c.d<along){share=c.after;wall||=c.front!==11}
    hits.push({q,along,z:z+feet,head:z>33.2*size,leg:z<12*size,share,wall})
  }
  hits.sort((a,b)=>a.along-b.along)
  return {hits,range,dx,dy,slope,eye,list,smash,z:Math.max(0,32+range*slope+eye)}
}
export function aimTarget(s,p,angle=p.angle,pitch=p.pitch||0){
  const q=traceHit(s,p,angle,!s.hex||p.slot===3,pitch).hits[0]?.q
  return q&&!smokeBetween(s,p,q)?q:null
}

function load(p){p.ammo=p.mag;p.reload=0}
function takedown(s,p){
  if(has(p,'excite'))memory.get(s).users.get(p).excite=4
}
function hurt(s,p,q,amount,api,head=false,critical=false,source=p.gun,wall=false,origin=p){
  if(q.inv>0||q.dead||p.team===q.team)return false
  const m=memory.get(s),u=m.users.get(q)
  const damage=Math.min(q.hp,Math.max(1,Math.round(amount)))
  q.hp-=damage
  const hit=api.fx('hit',q.x,q.y,q,'−'+damage)
  if(hit){
    // Capture direction on the hit tick. A thrower may be behind the
    // victim while the actual blast is in front. Burn ticks have no bearing.
    const bearing=origin&&dist(q,origin)>.01?Math.atan2(origin.y-q.y,origin.x-q.x):null
    Object.assign(hit,{owner:p.id,head,critical,bearing,source,amount:damage,elev:eyes(q),fatal:q.hp===0})
  }
  if(p._?.stats)p._.stats.hit++
  if(q._?.stats)q._.stats.tank++
  u.assist.set(p,s.t);u.home=6;u.interrupted=s.t+.42;u.shotBy=p.id;u.shotAt=s.t
  if(q.hp>0)return true
  q.dead=(q.team===s.raid.attacker?2:2.55)*(m.sizes[q.team]<m.sizes[p.team] ? .63 : 1)
  q.vx=q.vy=q.dashing=q.burn=0
  if(s.hex){
    q.deaths++;if(head)p.headshots++
    loseKit(s,q);balance(p,GUNS[source]?.reward??300)
    const scorer=m.users.get(p)
    scorer.chain=s.t-scorer.fragTime<=7?scorer.chain+1:1
    scorer.fragTime=s.t
    p.roundKills++
    const first=s.players.every(r=>r===p||!r.roundKills)&&p.roundKills===1
    const ace=m.sizes[q.team]>=3&&p.roundKills===m.sizes[q.team]
    const clutch=m.sizes[p.team]>1&&!p.dead&&!s.players.some(r=>r!==p&&!r.dead)&&
      (s.raid.planted<0||p.team===s.raid.attacker)
    s.raid.feed.unshift({k:p.id,v:q.id,gun:source,head,wall,at:s.t,first,ace,clutch,
      far:dist(p,q)>560,chain:scorer.chain})
    s.raid.feed.length=Math.min(5,s.raid.feed.length)
  }
  p.kills++;takedown(s,p)
  api.score(p,3)
  for(const [helper,t] of u.assist)if(helper!==p&&t>s.t-3){
    helper.assists++;api.score(helper,1);takedown(s,helper)
  }
  api.fx('burst',q.x,q.y,q)
  api.quip?.(p.name+' 击倒 '+q.name,p)
  return true
}
function tracer(api,p,a,b,kind,tz=32,body=true,heavy=false){
  const e=api.fx('fire',a.x,a.y,p)
  if(!e)return
  Object.assign(e,{tx:b.x,ty:b.y,tz:tz+(['arc','fork'].includes(kind)?b.elev||0:0),kind,gun:p.gun,body,fromZ:eyes(a)})
  if(kind==='blade')e.heavy=heavy
}
function targets(s,p,range,angle,origin=p,skip=[]){
  const c=Math.cos(p.angle),d=Math.sin(p.angle),limit=Math.cos(angle)
  return s.players.filter(q=>{
    if(q.team===p.team||q.dead||q.inv>0||skip.includes(q))return false
    const r=dist(origin,q)
    if(r>range||!clear(origin,q,0,mapFor(s.map).walls)||smokeBetween(s,origin,q))return false
    return angle>=Math.PI||(q.x-origin.x)*c+(q.y-origin.y)*d>=r*limit
  }).sort((a,b)=>dist(origin,a)-dist(origin,b))
}
function rollCrit(s,p,api){
  const hit=p.crit>0&&api.rng()<p.crit
  if(hit&&has(p,'tempo')){
    p.tempo=Math.min(8,p.tempo+1)
    memory.get(s).users.get(p).tempo=3
  }
  return hit
}
function skillDamage(s,p,q,api,amount,origin=p){
  const crit=has(p,'glove')&&rollCrit(s,p,api)
  return hurt(s,p,q,amount*(crit?1.65:1),api,false,crit,'skill',false,origin)
}
// Secondary bolts are marked as effects, not new attacks. They cannot recurse
// into another group of bolts or manufacture additional mission progress.
function onHit(s,p,q,api,scale,range){
  const m=memory.get(s),u=m.users.get(p),v=m.users.get(q)
  if(has(p,'punch')){
    const refund=1.25*scale*rank(p,'punch')
    p.dashCd=Math.max(0,p.dashCd-refund)
    p.fireCd=Math.max(0,p.fireCd-refund)
  }
  if(has(p,'oil')&&!q.dead){
    if(!v.oil.length)v.nextBurn=s.t+.5
    v.oil.push({owner:p,amount:2*scale*rank(p,'oil'),remaining:4})
    q.burn=v.oil.length
  }
  if(has(p,'far')&&range>=p.range*.7)hurt(s,p,q,24*scale*rank(p,'far')*(range/p.range-.7)/.30,api)
  if(has(p,'hex')&&u.hex<=0){
    u.hex=2
    const seen=[]
    let from=p,to=q
    for(let i=0;i<3&&to;i++){
      tracer(api,p,from,to,'arc')
      to.slow=1.35;skillDamage(s,p,to,api,15*scale*rank(p,'hex'),from)
      seen.push(to);from=to;to=targets(s,p,235,Math.PI,from,seen)[0]
    }
  }
  if(has(p,'inferno')&&u.inferno<=0){
    u.inferno=2.5
    const hit=api.fx('burst',q.x,q.y,p)
    if(hit)Object.assign(hit,{kind:'inferno',elev:q.elev||0})
    for(const target of targets(s,p,AREA.inferno,Math.PI,q))skillDamage(s,p,target,api,22*scale*rank(p,'inferno'),q)
  }
}
function strike(s,p,q,api,amount,{head=false,scale=1,skill=false,leg=false,w=null,wall=false}={}){
  if(q.dead||q.inv>0)return
  const critical=rollCrit(s,p,api),range=dist(p,q)
  let damage=amount*(critical?1.65:1)*(head?w?.head??1.6:leg?.75:1)
  if(w&&q.armor>0&&!leg&&(!head||q.helmet)){
    const absorbed=Math.min(damage*(1-w.penetration),q.armor*2)
    q.armor=Math.max(0,q.armor-Math.ceil(absorbed*.5))
    damage-=absorbed
  }
  if(!hurt(s,p,q,damage,api,head,critical,p.gun,wall))return
  if(!scale)return
  onHit(s,p,q,api,scale,range)
  if(critical&&has(p,'double'))onHit(s,p,q,api,scale,range)
  if(!skill)return
  if(has(p,'magic')){
    const extra=rank(p,'magic')*q.maxHp*(.006+.012*Math.min(1,range/p.range))
    for(const h of [14,25,36]){
      if(q.dead)break
      tracer(api,p,p,q,'arc',h)
      hurt(s,p,q,extra,api)
    }
  }
  if(has(p,'sniper')&&range>=p.range*.7)p.fireCd*=.2
}
// Both rule sets start with the same stance, motion and recovery curve.
function openness(p,u,w){
  const top=(p.elev!=null?127:142)*(w.move||1),pace=Math.hypot(p.vx,p.vy)/top
  return cone(p,u.punch,w,{pace,rise:(u.vel?.y||0)/.0254,rail:u.rail,landing:u.landing})
}
function volley(s,p,api,w,aim,power,extra,u){
  if(w.id!=='knife')p.ammo--
  if(p.burst){
    if(!p.burstLeft)p.burstLeft=3
    p.burstLeft=Math.min(--p.burstLeft,p.ammo)
    p.fireCd=p.burstLeft?(w.id==='glock'?.05:.075):.4
  }
  const {spread,miss}=openness(p,u,w),steady=p.aimLock?.3:1,heavy=w.id==='knife'&&u.heavy
  // Helped thumbs and computer players counter part of the spray.
  const pull=p.aimLock?.25:p.bot?({easy:.6,normal:.42,hard:.22})[s.difficulty]??.42:1
  const angle=aim+p.recoilX*pull,tilt=p.pitch+p.recoilY*pull
  // One draw for the hands, one more for every pellet.
  const a0=api.rng()*Math.PI*2,r0=api.rng()*miss*steady,broken=new Set()
  if(heavy)p.fireCd*=2.1
  let first=null
  for(let i=0;i<w.pellets;i++){
    const theta=api.rng()*Math.PI*2,r=api.rng()*spread*steady
    const shot=traceHit(s,p,angle+Math.cos(a0)*r0+Math.cos(theta)*r,!!p.aimLock||w.id==='knife',tilt+Math.sin(a0)*r0+Math.sin(theta)*r,w)
    const hit=shot.hits[0],d=hit?.along??shot.range
    if(!i||hit)tracer(api,p,p,{x:p.x+shot.dx*(d-.05),y:p.y+shot.dy*(d-.05)},i?'pellet':w.id==='knife'?'blade':has(p,'far')?'lance':'normal',hit?.z??shot.z,!!hit,heavy)
    for(const [piece,n] of shot.smash)if(shot.list[n].d<=d+.01)broken.add(piece)
    // Marks where the bullet went in and came out again.
    if(!i&&shot.list)for(const c of shot.list)if(c.d<d-2&&c.thick!==null&&!c.piece){const e=api.fx('pierce',p.x+shot.dx*c.d,p.y+shot.dy*c.d,p);if(e)Object.assign(e,{elev:32+shot.eye+shot.slope*c.d,deep:+(c.thick*20/Math.hypot(1,shot.slope)).toFixed(1),angle:Math.atan2(shot.dy,shot.dx),slope:shot.slope})}
    if(!hit)continue
    // Judge the attacker's position relative to the victim, even if
    // they catch the edge of a swing while turning.
    const q=hit.q,backstab=w.id==='knife'&&
      (q.x-p.x)*Math.cos(q.angle)+(q.y-p.y)*Math.sin(q.angle)>dist(p,q)*.55
    const dmg=damageAt(w,d)*hit.share*power/w.damage*((backstab?3:1)+(heavy?.75:0))
    strike(s,p,hit.q,api,dmg+(first?0:extra),{head:hit.head,leg:hit.leg,scale:first?0:1,skill:!first,w,wall:hit.wall})
    first??=hit.q
  }
  for(const piece of broken)shatter(s,api,piece,p)
  kickOff(p,u.punch,w);u.shotTime=s.t
  storeGun(p)
  if(w.id==='zeus'){p.guns[5].at=s.t+60/w.rpm;nextGun(p);resumeGun(s,p,.35)}
  else if(!p.ammo)reloadGun(p)
  return first
}
function shoot(s,p,api,aim){
  const m=memory.get(s),u=m.users.get(p)
  if(p.slot===4)return throwNade(s,p,p.nade,api)
  const w=GUNS[p.gun]
  p.fireCd=p.fireMax;u.shots++
  const power=(w?.damage||22)*(1+rank(p,'power')*.2+rank(p,'giant')*.15)*u.power
  const extra=u.beat>0?7*rank(p,'beat'):0
  const bonus=p.multishot
  let first
  if(w)first=volley(s,p,api,w,aim,power,extra,u)
  else{
    p.ammo--
    if(!p.ads&&!p.bot&&!p.aimLock)aim+=(api.rng()*2-1)*Math.min(1,Math.hypot(p.vx,p.vy)/180)*.022
    const {hits,range,dx,dy,z}=traceHit(s,p,aim,!p.bot)
    first=hits[0]?.q
    const impact=first||{x:p.x+dx*(range-.05),y:p.y+dy*(range-.05)}
    tracer(api,p,p,impact,has(p,'far')?'lance':'normal',hits[0]?.z??z,!!first)
    if(first)strike(s,p,first,api,power+extra,{head:hits[0].head,skill:true})
  }
  if(first){
    if(has(p,'multi')){
      p.mission++
      if(p.mission%12===0&&p.multishot<4*rank(p,'multi')){
        p.multishot++
        api.event(p.name+' · 多重射击 '+p.multishot+' 级',p)
      }
    }
  }
  if(has(p,'beat')){
    if(u.beat>0)u.beatSpeed=1.3
    u.beat=2
  }
  if(has(p,'dance')){
    p.dance=Math.min(8,p.dance+1)
    u.dance=2.5
  }
  const bolt=(q,amt,scale=1,skill=false)=>{
    if(!q||q.dead)return
    tracer(api,p,p,q,'fork')
    strike(s,p,q,api,amt,{scale,skill})
  }
  if(has(p,'typhoon'))bolt(targets(s,p,p.range,Math.PI*.55,p,[first])[0],power*.55)
  if(has(p,'triple'))for(const q of targets(s,p,p.range,Math.PI*.30,p,[first]).slice(0,2))bolt(q,power*rank(p,'triple'),1,true)
  for(let i=rank(p,'twin');i>0;i--)bolt(first,power*.5,.5)
  const fourth=has(p,'light')&&u.shots%4===0
  const missiles=bonus+(fourth?4*rank(p,'light'):0)
  if(missiles){
    const nearby=targets(s,p,p.range,Math.PI*.5)
    for(let i=0;i<missiles&&nearby.length;i++){
      const q=nearby[i%nearby.length]
      bolt(q,power*(i<bonus ? .55 : .42))
    }
  }
  if(!w&&!p.ammo)p.reload=p.reloadMax
}
function burn(s,p,u,api){
  if(!u.oil.length||u.nextBurn>s.t+1e-6)return
  u.nextBurn+=.5
  const amount=new Map()
  for(const stack of u.oil){
    amount.set(stack.owner,(amount.get(stack.owner)||0)+stack.amount)
    stack.remaining--
  }
  for(const [owner,power] of amount)hurt(s,owner,p,power,api,false,false,'skill',false,null)
  u.oil=u.oil.filter(st=>st.remaining>0)
  p.burn=p.dead?0:u.oil.length
}
function earth(s,api,dt){
  const trails=s.raid.trails
  for(let i=trails.length-1;i>=0;i--){
    const t=trails[i]
    t.ttl-=dt
    if(t.ttl>0)continue
    const p=s.players.find(p=>p.id===t.owner),x=t.tx-t.x,y=t.ty-t.y
    for(const q of s.players){
      if(q.team===p.team||q.dead)continue
      const f=clamp(((q.x-t.x)*x+(q.y-t.y)*y)/(x*x+y*y||1),0,1)
      const source={x:t.x+f*x,y:t.y+f*y,elev:t.elev}
      if(dist(q,source)<AREA.earth&&clear(source,q,0,mapFor(s.map).walls))skillDamage(s,p,q,api,46*rank(p,'earth'),source)
    }
    const hit=api.fx('burst',t.x,t.y,p)
    if(hit)Object.assign(hit,{kind:'earth',tx:t.tx,ty:t.ty,elev:t.elev||0})
    trails.splice(i,1)
  }
}
function control(s,p,api,u,key,dt){
  if(s.hex){
    // One network tick can span several physics steps. Only the first
    // sees the latched taps, later steps see the actual held buttons.
    if(key.pending&&Number.isFinite(key.at)){
      if(u.packetAt===key.at)key={...key,fire:key.heldFire,ads:key.heldAds,jump:key.heldJump,dash:key.heldDash,deploy:0}
      u.packetAt=key.at
    }
    // Even a weapon with no zoom can have the secondary button held.
    // Remember physical buttons independently of their weapon's action.
    const carryTrigger=p.slot!==4&&(u.heldFire&&key.fire||u.heldAds&&key.ads)
    u.heldFire=!!(key.heldFire??key.fire);u.heldAds=!!(key.heldAds??key.ads)
    order(s,p,u,key,api)
    if(p.slot===4&&!p.bag[p.nade]&&!p.throwing)nextGun(p)
    // Releasing the previous weapon's trigger must not throw a grenade.
    if(p.slot===4&&carryTrigger)u.disarm=true
    if(u.disarm){
      if(!key.fire&&!key.ads)u.disarm=false
      else key={...key,fire:false,ads:false}
    }
    // Core work owns both hands. A plant waits for an existing reload,
    // while an urgent defuse interrupts it. Do not bank rounds for later.
    const work=key.use&&!p.air&&!p.dashing&&coreAction(s,p)
    if(work){
      u.tap=p.burstLeft=p.charge=0
      if(work==='defuse')p.reload=0
      key={...key,fire:false,ads:false,deploy:0}
    }
    updateGun(p,u,s,key,dt)
    if(p.slot===4)prime(p,u,key,dt,api,s)
  }
  u.overshoot=p.fireCd>0?Math.max(0,dt-p.fireCd):0
  for(const k of ['fireCd','dashCd','inv','slow'])p[k]=Math.max(0,p[k]-dt)
  for(const k of ['home','shadow','excite','beat','beatSpeed','tempo','dance','hex','inferno'])u[k]=Math.max(0,u[k]-dt)
  if(u.tempo<=0)p.tempo=0
  if(u.dance<=0)p.dance=0
  p.shield=p.inv>0
  if(!s.hex&&p.reload>0){
    p.reload=Math.max(0,p.reload-dt)
    if(p.reload<1e-6)load(p)
  }
  const ax=axis(key.ax),ay=axis(key.ay),x=axis(key.x),y=axis(key.y)
  let angle=p.angle
  p.aimLock=null
  if(Math.hypot(ax,ay)>.01)angle=Math.atan2(ay,ax)
  else if(!s.hex&&key.fire){
    const q=visible(s,p,angle,Math.PI*5/12)
    if(q){angle=Math.atan2(q.y-p.y,q.x-p.x);p.aimLock=q.id}
  }
  p.angle=angle
  p.pitch=!p.aimLock&&Number.isFinite(key.pitch)?clamp(key.pitch,-1.15,1.15):0
  if(p.aimLock&&p.elev!=null){
    const target=s.players.find(q=>q.id===p.aimLock)
    p.pitch=chest(p,target)
  }
  // A knife stab is an alternate attack, not a zoom or a movement penalty.
  p.ads=!!key.ads&&(!s.hex||!!GUNS[p.gun]?.zoom&&p.draw<1e-6&&!p.reload)
  const n=Math.hypot(x,y),norm=Math.max(1,n)
  u.ping=key.deploy===2&&p.scan
  if(!s.hex&&key.deploy===1&&p.reload===0&&p.ammo<p.mag)p.reload=p.reloadMax
  if(key.dash&&p.canDash&&p.dashCd<=1e-6&&!p.use&&!p.pin&&!p.throwing){
    p.dashCd=p.dashMax;p.dashing=.15
    u.dx=n>.01?x/n:Math.cos(angle)
    u.dy=n>.01?y/n:Math.sin(angle)
    if(has(p,'shadow'))u.shadow=1.5
    if(has(p,'beat'))u.beat=2
    if(has(p,'earth')){
      u.trail={x:p.x,y:p.y,tx:p.x,ty:p.y,owner:p.id,ttl:TRAIL_TIME,team:p.team,elev:p.elev}
      s.raid.trails.push(u.trail)
    }
    if(p._?.stats)p._.stats.dash++
    api.fx('dash',p.x,p.y,p)
  }
  stats(p,u)
  const speed=u.speed
  const dash=Math.min(p.dashing,dt)
  const x0=p.x,y0=p.y,h0=p.air+(p.elev||0)
  if(s.hex){
    if(dash<dt||p.air)travel(s,p,u,key,dash?0:x/norm,dash?0:y/norm,dt,api)
    else jumpIntent(u,key.jump,false,false,dt)
    if(dash){move(s,p,u.dx*dash*864,u.dy*dash*864);if(u.vel){u.vel.x=u.dx*speed/UNIT;u.vel.z=u.dy*speed/UNIT}}
    if(p.dead)return
  }else move(s,p,(dt-dash)*x*speed/norm+u.dx*dash*864,(dt-dash)*y*speed/norm+u.dy*dash*864)
  // The floor can drop away under a level jump. Its height change is
  // not an upwards impulse for a grenade released on that frame.
  if(s.hex)p.lift=p.air?(p.air+(p.elev||0)-h0)/dt:0
  p.vx=(p.x-x0)/dt;p.vy=(p.y-y0)/dt
  // Display the cone used by this tick’s shot, including a jump or sudden stop.
  if(s.hex&&!p.bot){const w=GUNS[p.gun],c=w?openness(p,u,w):null;p.cone=c?+(c.spread+c.miss).toFixed(4):0}
  p.dashing=Math.max(0,p.dashing-dt)
  if(dash>0&&u.trail){
    u.trail.tx=p.x;u.trail.ty=p.y
    if(!p.dashing)u.trail=null
  }
  if(!s.hex)u.pull=key.fire&&p.ammo>0&&p.fireCd<=1e-6&&p.reload===0
  else if(tactical(s)&&p.use&&coreAction(s,p))u.pull=false
}

// Light both sites independently, but only the first complete channel arms.
// Channels lose progress gradually so teammates can relay a plant.
// Extra players provide a modest capped bonus so numbers alone cannot blitz.
function channel(s,z,team,api,dt,plant){
  const a=s.raid,m=memory.get(s)
  if(tactical(s)){
    const ready=s.players.filter(p=>p.team===team&&!p.dead&&p.use&&!p.dashing&&!p.air&&!p.throwing&&
      Math.hypot(p.vx,p.vy)<16&&(plant?p.id===a.carrier&&onSite(p,z)&&!p.reload:
        canReachCharge(p,a.charge,mapFor(s.map).walls)))
    const holder=plant?z:a,key=plant?'plant':'defuse'
    // A teammate arriving mid-action cannot reset a wire in progress.
    // Prefer an equipped defuser when two people start at the same instant.
    const user=ready.find(p=>p.id===holder.channeler)||ready.find(p=>p.kit)||ready[0]
    if(!user||user.id!==holder.channeler)holder[key]=0
    holder.channeler=user?.id
    if(!user)return null
    user.work=plant?1:2
    const time=plant?MATCH.plant:user.kit?MATCH.kit:MATCH.defuse
    holder[key]=Math.min(1,holder[key]+dt/time);user.done=+holder[key].toFixed(3)
    // The network rounds progress to hundredths. Transmit the remaining
    // seconds directly, so a 10 s cut does not drift by a tenth on the HUD.
    user.workLeft=+((1-holder[key])*time).toFixed(2)
    if(holder[key]<1-1e-9)return null
    api.score(user,5);balance(user,300)
    a.service={by:user.id,at:s.t,plant,close:!plant&&a.fuse<=1}
    if(plant)user.plants++
    else user.defuses++
    return user
  }
  const helpers=s.players.filter(p=>p.team===team&&IN_RANGE(p,z)&&(plant||m.users.get(p).interrupted<=s.t))
  const holder=plant?z:a,key=plant?'plant':'defuse'
  const leader=helpers.find(q=>q.id===holder.channeler)||helpers[0]
  holder.channeler=leader?.id
  const minority=m.sizes[team]<m.sizes[1-team]
  const gain=leader?(minority?1.25:1)*(1+.12*Math.min(2,helpers.length-1)):-.84
  const duration=plant?1.55:2.5+.10*Math.max(0,s.players.length-5)
  holder[key]=clamp(holder[key]+dt*gain/duration,0,1)
  if(!leader||holder[key]<.999999)return null
  for(const q of helpers)api.score(q,q===leader?5:2)
  if(plant)leader.plants++
  else leader.defuses++
  return leader
}
function award(s,api,team,reason){
  const a=s.raid,m=memory.get(s)
  a.reason=reason
  a.winner=team;a.teams[team]++;m.halfWins[team]++
  if(s.hex)payRound(s,team,reason)
  for(const p of s.players)if(p.team===team)api.score(p,26)
  api.event(side(team)+'队'+reason+'！',s.players.find(q=>q.team===team))
  const z=a.sites[a.planted]
  if(z)api.fx(team===a.attacker?'burst':'shield',z.x,z.y)
  for(const p of s.players)p.vx=p.vy=0
  // If the next play cannot reasonably reach either site, let the half end.
  a.reset=tactical(s)?3:1.4
  if(s.hex)s.left=a.reset
  else if(s.left<10)s.left=Math.min(s.left,a.reset)
}
function objective(s,api,dt){
  const a=s.raid
  if(s.hex){
    // After planting, even a last-player trade leaves a live charge to defuse.
    const alive=team=>s.players.some(p=>p.team===team&&!p.dead)
    if(!alive(1-a.attacker))return award(s,api,a.attacker,'清场获胜')
    if(a.planted<0&&!alive(a.attacker))return award(s,api,1-a.attacker,'全歼攻方')
  }
  if(a.planted<0){
    for(let i=0;i<2;i++){
      const z=a.sites[i]
      const remaining=s.hex?clamp(a.limit-s.t+dt,0,dt):dt
      const leader=channel(s,z,a.attacker,api,remaining,true)
      if(!leader)continue
      a.planted=i;a.fuse=a.blast;a.sites[1-i].plant=0
      if(tactical(s)){a.charge={x:leader.x,y:leader.y,elev:leader.elev||0};a.carrier=null}
      else if(s.hex)balance(leader,300)
      a.overtime=s.left<a.fuse
      if(s.hex||a.overtime)s.left=a.fuse
      api.fx('alert',z.x,z.y,leader)
      api.event(leader.name+' 安装晶核于 '+z.name+' 区，守住 '+a.fuse+' 秒',leader)
      break
    }
    if(a.planted<0&&s.left<1e-6)award(s,api,1-a.attacker,'守住阵地')
  }else{
    const z=a.sites[a.planted]
    const remaining=Math.min(dt,a.fuse)
    a.fuse=Math.max(0,a.fuse-dt)
    if(channel(s,z,1-a.attacker,api,remaining,false)){
      award(s,api,1-a.attacker,'拆除成功')
    }else if(a.fuse<1e-6){
      if(tactical(s))detonate(s,api)
      award(s,api,a.attacker,'引爆成功')
    }
  }
}

// Send the false echo down a real, walkable lane. Start at the old print,
// never the defender's new location. Look down a lane to choose the fake.
function fakePrint(s,p,origin){
  let best=origin
  for(const turn of [0,Math.PI/2,-Math.PI/2,Math.PI]){
    const probe={...origin,giant:p.giant}
    for(let i=0;i<16;i++)move(s,probe,8*Math.cos(p.angle+turn),8*Math.sin(p.angle+turn))
    if(dist(probe,origin)>dist(best,origin))best=probe
    if(dist(best,origin)>90)break
  }
  return [Math.round(best.x),Math.round(best.y)]
}
function sonar(s,api,m){
  const orders=[]
  for(const p of s.players){
    const u=m.users.get(p)
    if(p.pulse&&s.t>=p.pulse.until)delete p.pulse
    if(p.echoUntil&&s.t>=p.echoUntil){delete p.echoUntil;u.echoes=[]}
    if(!u.ping)continue
    u.ping=false
    if(p.dead||!p.scan)continue
    p.scan=false
    delete p.echoUntil
    orders.push(p)
  }
  // Take the spend decisions before recording new echoes, so simultaneous
  // scans are two ordinary scans regardless of the seating order.
  for(const p of orders){
    const u=m.users.get(p),dots=[]
    for(const {source,index,at,origin} of u.echoes){
      if(at<=s.t||!source.pulse||source.pulse.back)continue
      const pulse=source.pulse
      pulse.dots[index]=fakePrint(s,p,origin)
      dots.push([Math.round(pulse.x),Math.round(pulse.y)])
    }
    u.echoes=[]
    const back=dots.length>0
    if(!back)for(const q of s.players){
      if(q.dead||q.team===p.team||dist(p,q)>=SONAR.radius)continue
      if((q.ads||q.walk)&&Math.hypot(q.vx,q.vy)<=(q.walk?90:12)&&q.fireCd<=0)continue
      if(q.scan){
        q.echoUntil=s.t+1.25
        m.users.get(q).echoes.push({source:p,index:dots.length,at:q.echoUntil,origin:{x:q.x,y:q.y,elev:q.elev}})
      }
      dots.push([Math.round(q.x),Math.round(q.y)])
    }
    p.pulse={x:p.x,y:p.y,until:s.t+SONAR.duration,dots,back}
    api.fx('shield',p.x,p.y,p)
  }
}

export function tick(s,api,inputs,dt){
  const a=s.raid,m=memory.get(s),range=s._.range
  if(range)inputs=range.before(inputs,m)
  if(a.reset>0){
    a.reset=Math.max(0,a.reset-dt)
    if(!s.hex&&a.reset<1e-6&&s.left>1e-6)reset(s,api)
    return
  }
  if(s.hex){
    const terrain=district(s.map)
    for(const p of s.players)p.work=p.done=p.workLeft=0
    if(terrain){swingDoors(terrain,a,s.players,dt);arrange(terrain,a)}
    utility(s,api,dt,hurt)
    recoverBomb(s,api)
  }
  for(const p of s.players){
    const u=m.users.get(p)
    if(p.dead){
      if(s.hex)continue
      p.dead=Math.max(0,p.dead-dt)
      if(p.dead<=1e-6)spawn(s,p,api,true)
      continue
    }
    burn(s,p,u,api)
    if(p.dead)continue
    // No packet is not a release. On loss of control the pin goes back
    // in, and a stand-in starts with a weapon instead of throwing for us.
    const takeover=!!p.bot!==!!u.toss
    if(s.hex&&p.slot===4&&!p.throwing&&(takeover||(p.pin||u.primeWait)&&u.netPin&&!inputs[p.id])){
      p.pin=0;u.primeWait=u.release=u.netPin=u.pull=false;u.disarm=!p.bot
      if(takeover){nextGun(p);u.toss=null;u.retryThrow=s.t+1;u.think=0}
    }
    control(s,p,api,u,p.bot?bot(s,p,api,u,dt):inputs[p.id]||{},dt)
  }
  sonar(s,api,m)
  separate(s,s.players)
  earth(s,api,dt)
  // Rotate the first shooter on each simultaneous volley to avoid seat bias.
  const offset=Math.floor(s.t*30)%s.players.length
  for(let i=0;i<s.players.length;i++){
    const p=s.players[(i+offset)%s.players.length]
    if(!p.dead&&m.users.get(p).pull){
      shoot(s,p,api,p.angle)
      if(s.hex)p.fireCd=Math.max(0,p.fireCd-m.users.get(p).overshoot)
    }
  }
  if(range)range.after()
  else objective(s,api,dt)
}

export function end(s,api){
  const a=s.raid,m=memory.get(s)
  if(a.winner<0&&a.planted<0)award(s,api,1-a.attacker,'守住阵地')
  const half=s.hex?a.teams:m.halfWins
  a.result=half[0]===half[1]?'平局':side(half[0]>half[1]?0:1)+'队胜'
  a.halfWins=half.slice()
}
// Only show an action when it can be used. The radar, site markers and
// clock already give the destination, side, route and time remaining.
export function hint(s,p,touch=false){
  const a=s.raid
  if(!a||!p||a.winner>=0||p.dead||p.work||p.throwing)return ''
  const use=touch?'':'E · ',hold=touch?'长按':'按住 E '
  const action=!p.air&&!p.dashing&&coreAction(s,p)
  if(action==='plant')return p.reload?'换弹中':hold+'安装'
  if(action==='defuse'){
    if(a.channeler&&a.channeler!==p.id)return ''
    return hold+'拆除 '+(p.kit?5:10)+'s'
  }
  if(p.slot===4)return ''
  if(p.echoUntil>s.t)return touch?'反侦':'F · 反侦'
  if(p.pulse?.back&&p.pulse.until-s.t>1.2)return '反侦成功'
  if(s.hex){
    const item=nearestGun(s,p)
    if(item)return use+'拾取 '+GUNS[item.gun.id].name
    const t=district(s.map)
    if(t?.doors.length){
      arrange(t,a)
      const n=doorAt(t,p)
      if(n>=0)return use+(a.doors[n]?.to?'关门':'开门')
    }
  }
  if(a.planted>=0)return a.overtime?'加时':''
  if(a.carrier===p.id)return '◆ 携带晶核'
  return ''
}
export function summary(s,p){
  const a=s.raid
  return (a?.result||'攻防结束')+' · '+p.kills+' 击倒'
}
