// Festival flare match. This is the authoritative simulation for both clients
// running practice games and multiplayer servers. No rendering dependencies.
import {W,H,R,mapFor,raycast,clear} from './fuse-map.js'

export const EFFECTS={
  power:'基础枪伤提升 20%。',
  swift:'攻速提升 60%。',
  home:'跑速翻倍，受到伤害后失效 6 秒。',
  shadow:'冲刺后 1.5 秒内跑速提高 60%。',
  leg:'每秒多跑 50，开镜与受击减速效果减半。',
  scope:'射程增加 75，基础射程 600。',
  hex:'命中时闪电连锁最多 3 人，造成 15 伤害并减速，冷却 2 秒。',
  typhoon:'射击时向另一名目标补射 55% 伤害弹，附带攻击特效。',
  inferno:'命中时炸开火圈，附近敌人受 22 伤害，冷却 2.5 秒。',
  far:'射程七成以外追加物理伤害，最远处多 24 点。',
  light:'每第四枪追加 4 发追踪弹，携带攻击特效。',
  haste:'获得 60 技能急速，缩短射击和冲刺冷却。',
  beat:'施放后强化下一枪，增加攻速、7 点伤害和衰减移速。',
  bracelet:'射击可暴击，暴击率提高 25%。',
  scope2:'射程增加 150，基础射程 600。',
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
  agile:'冲刺获得 175 技能急速。',
  double:'暴击率提高 25%，暴击额外触发一次攻击特效。',
  dance:'攻击叠跑速，每层 5%，最多 8 层。额外跑速也会增加攻速。',
  multi:'每命中 12 发主弹，永久多射一发追踪弹，最多额外 4 发。',
  triple:'射击时同步攻击前方另外两个目标。',
  earth:'冲刺留下火线，0.75 秒后爆炸，造成 46 伤害。'
}

const memory=new WeakMap()
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n))
const axis=n=>Number.isFinite(n)?clamp(n,-1,1):0
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const has=(p,key)=>p.augments?.includes(key)
const side=team=>team===0?'一':'二'
const BLAST=8
const IN_RANGE=(p,q)=>!p.dead&&p.dashing<=0&&dist(p,q)<=q.r

// Players are squares for collision; rounded visual hitboxes are tested by ray.
// Hold constant contact while sliding along an axis, even during dash.
function move(s,p,dx,dy){
  const {walls}=mapFor(s.map)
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
function separate(s,players){
  for(let i=0;i<players.length;i++){
    const a=players[i]
    if(a.dead||a.dashing) continue
    for(let j=0;j<i;j++){
      const b=players[j]
      if(b.dead||b.dashing)continue
      const d=dist(a,b)
      const radius=R*(a.giant+b.giant)
      if(d>=radius)continue
      const amount=(radius-d)*.5
      const dx=d?(a.x-b.x)*amount/d:amount, dy=d?(a.y-b.y)*amount/d:0
      move(s,a,dx,dy);move(s,b,-dx,-dy)
    }
  }
}

// Navigation visibility graph. Corners shared by all rooms are built lazily.
// Cost-to-go is precomputed for each fixed objective, so path queries only
// need a few visibility checks; bots never fire through an unseen wall.
const graphs=new WeakMap()
function navigation(walls){
  if(graphs.has(walls))return graphs.get(walls)
  const nodes=[]
  const pad=R+8
  for(const b of walls)for(const x of [b.x-pad,b.x+b.w+pad])for(const y of [b.y-pad,b.y+b.h+pad]){
    if(x>R&&x<W-R&&y>R&&y<H-R&&clear({x,y},{x,y},R,walls))nodes.push({x,y})
  }
  const edges=nodes.map(a=>nodes.map(b=>clear(a,b,R,walls)?dist(a,b):Infinity))
  for(let k=0;k<nodes.length;k++)for(let i=0;i<nodes.length;i++)for(let j=0;j<nodes.length;j++){
    const via=edges[i][k]+edges[k][j]
    if(via<edges[i][j])edges[i][j]=via
  }
  const graph={nodes,edges,waypoints:new Map()}
  graphs.set(walls,graph)
  return graph
}
function pathTo(s,x,y) {
  const {walls}=mapFor(s.map)
  const {nodes,edges,waypoints}=navigation(walls)
  const key=x+','+y
  if(waypoints.has(key))return waypoints.get(key)
  const end={x,y}
  const last=nodes.map(a=>clear(a,end,R,walls)?dist(a,end):Infinity)
  const prices=nodes.map((_,i)=>Math.min(...edges[i].map((cost,j)=>cost+last[j])))
  const goal={end,prices,nodes,walls}
  waypoints.set(key,goal)
  return goal
}
function nextPoint(p,goal){
  const {nodes,walls}=goal
  if(clear(p,goal.end,R*p.giant-.1,walls))return goal.end
  let price=Infinity,step=goal.end
  for(let i=0;i<nodes.length;i++){
    const node=nodes[i],d=dist(node,p),cost=goal.prices[i]+d
    if(cost<price&&d>7&&clear(p,node,R*p.giant-.1,walls)) {price=cost;step=node}
  }
  return step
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
  players.forEach((p,i)=>{
    p.team=first ^ ((i+(i>>1))&1)
    p.kills=p.assists=p.plants=p.defuses=p.mission=p.multishot=0
    users.set(p,{index:sizes[p.team]++,shots:0})
  })
  return {users,sizes,attempt:0}
}
function stats(p,u){
  const haste=(has(p,'haste')?60:0)+(has(p,'infinite')?60+3*(p.kills+p.assists):0)
  let bonus=0
  if(has(p,'home')&&u.home<=0)bonus+=1
  if(u.shadow>0)bonus+=.60
  if(u.excite>0)bonus+=.60
  if(u.beatSpeed>0)bonus+=.24*u.beatSpeed/1.3
  if(has(p,'leg'))bonus+=50/193
  if(has(p,'dance'))bonus+=p.dance*.05
  const resist=has(p,'leg') ? .5 : 1
  const slow=(1-(p.slow>0 ? .3 : 0)*resist)*(1-(p.ads ? .28 : 0)*resist)
  p.rush=bonus>0
  u.speed=193*(1+bonus)*u.speedBonus*slow
  const rate=1+(has(p,'swift') ? .6 : 0)+(has(p,'twin') ? .1 : 0)
    +(u.excite>0 ? .6 : 0)+(u.beat>0 ? .3 : 0)+p.tempo*.1+(has(p,'dance')?bonus:0)
  p.fireMax=Math.max(1/30,.20/rate*100/(100+haste+(has(p,'bread')?100:0)))
  p.dashMax=2.7*100/(100+haste+(has(p,'agile')?175:0))
  p.crit=Math.min(1,(has(p,'crit') ? .5 : 0)+
    ['bracelet','glove','tempo','double'].filter(k=>has(p,k)).length*.25)
}
function spawn(s,p,api,returning=false){
  const m=memory.get(s),u=m.users.get(p)
  const attacking=p.team===s.raid.attacker
  const index=u.index,size=m.sizes[p.team]
  const retake=returning&&s.raid.planted>=0
  const x=attacking?(retake?315:86):W-86
  let y=H*(index+1)/(size+1)
  if(retake)y=.53*y+.47*s.raid.sites[s.raid.planted].y
  const target=s.raid.sites[retake?s.raid.planted:(index+m.attempt)%2]
  const angle=Math.atan2(target.y-y,target.x-x)
  const shortage=size<m.sizes[1-p.team]?1/size:0
  const bonus=Math.round((size>2?75:126)*shortage)
  p.giant=has(p,'giant')?1.25:1
  p.maxHp=Math.round((100+bonus)*(has(p,'giant')?1.35:1))
  p.mag=10;p.reloadMax=1.15;p.weapon='锦鳞'
  p.range=600+(has(p,'scope')?75:0)+(has(p,'scope2')?150:0)
  Object.assign(p,{x,y,angle,ads:false,pitch:0,ammo:p.mag,hp:p.maxHp,vx:0,vy:0,dead:0,dashCd:0,
    fireCd:0,reload:0,dashing:0,inv:returning ? .75 : 0,shield:false,aimLock:null,
    burn:0,slow:0,dance:0,tempo:0})
  Object.assign(u,{think:0,dx:0,dy:0,power:1+.18*shortage,speedBonus:1+.06*shortage,assist:new Map(),
    sight:null,keys:{},spray:0,pull:false,interrupted:0,oil:[],nextBurn:0,shadow:0,home:0,
    beat:0,beatSpeed:0,excite:0,hex:0,inferno:0,trail:null,dance:0,tempo:0})
  stats(p,u)
  if(returning)api.fx('shield',p.x,p.y,p)
}
function reset(s,api){
  const m=memory.get(s),a=s.raid
  m.attempt++;m.next=api.rng()<.5?0:1
  Object.assign(a,{trails:[],planted:-1,fuse:0,defuse:0,reset:0,winner:-1,overtime:false})
  for(const z of a.sites)z.plant=0
  for(const p of s.players)spawn(s,p,api)
}
export function start(s,api){
  if(s.stage===1||!memory.has(s)){
    memory.set(s,identityFor(s,api))
    s.raid={teams:[0,0]}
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
function visible(s,p,angle,half=3.15){
  let target=null,best=Infinity
  const c=Math.cos(angle),d=Math.sin(angle),limit=Math.cos(Math.min(half,Math.PI))
  for(const q of s.players){
    if(q.team===p.team||q.dead||q.inv>0)continue
    const range=dist(p,q)
    if(range>best||range>p.range||range<.001)continue
    if(range*limit>(q.x-p.x)*c+(q.y-p.y)*d||!clear(p,q,0,mapFor(s.map).walls))continue
    target=q;best=range
  }
  return target
}
function bot(s,p,api,u,dt){
  u.think-=dt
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
      const alert=a.sites.findIndex(z=>z.plant>.1)
      if(alert>=0)site=alert
      else site=(m.attempt+u.index)%2
    }
  }
  const z=a.sites[site], stand=attacking===(a.planted<0)
  const retreat=attacking&&a.planted>=0
  const d=dist(p,z)
  const hold=stand&&d<z.r-7
  const flank=attacking?1:-1
  const station=stand?pathTo(s,z.x+((u.index%3)-1)*23,z.y-15+u.index*8)
    :retreat?pathTo(s,z.x-65,z.y+(site?56:-56))
    :pathTo(s,z.x+35,z.y+(site?59:-59))
  const next=nextPoint(p,station)
  const enemy=visible(s,p,p.angle)
  let dx=next.x-p.x,dy=next.y-p.y
  const direct=next===station.end,near=dist(p,next)
  let dash=!hold&&d>175&&near>130&&p.dashCd===0&&api.rng()<(attacking ? .34 : .19)
  if(hold||direct&&near<20) {
    if(enemy && dist(p,z)<48){
      dx=(api.rng()-.5)*44;dy=(api.rng()-.5)*44
    }else dx=dy=0
  }
  const len=Math.max(36,Math.hypot(dx,dy))
  let fire=false,angle=Math.atan2(dy,dx)
  if(enemy){
    if(enemy.id!==u.sight){
      u.spray=s.t+delay*(.6+api.rng())
      u.sight=enemy.id
    }
    angle=Math.atan2(enemy.y-p.y,enemy.x-p.x)+(api.rng()*2-1)*noise
    fire=s.t>=u.spray&&api.rng()<resolve*tempo
  }else{
    u.sight=null
    if(near<20)angle=flank===1?0:Math.PI
  }
  u.keys={x:dx/len*speed,y:dy/len*speed,ax:Math.cos(angle),ay:Math.sin(angle),dash,fire,
    deploy:!enemy&&p.ammo<=p.mag*.36?1:0}
  return u.keys
}

// A small aim cone helps horizontal swipe aiming. The artwork uses exactly
// the same overlap test to show the locked reticle.
function traceHit(s,p,angle,assist=true,pitch=p.pitch||0){
  const dx=Math.cos(angle),dy=Math.sin(angle),hits=[]
  const slope=Math.tan(clamp(pitch,-1.15,1.15))
  const wall=raycast(p.x,p.y,dx,dy,slope,mapFor(s.map).walls)
  let range=wall.d
  if(slope<0)range=Math.min(range,-32/slope)
  if(slope>0)range=Math.min(range,160/slope)
  const cap=p.range||600
  range=Math.min(range,cap*Math.cos(pitch))
  for(const q of s.players){
    if(q.team===p.team||q.dead||q.inv>0)continue
    const x=q.x-p.x,y=q.y-p.y
    const along=dx*x+dy*y,side=Math.abs(dy*x-dx*y)
    const z=32+slope*along
    if(z<0||z>42*(q.giant||1)||along<0||along>range+.001||side>18*(q.giant||1)+(assist?along*.055:0))continue
    if(!clear(p,q,0,mapFor(s.map).walls))continue
    hits.push({q,along,z,head:z>33.2*(q.giant||1)})
  }
  hits.sort((a,b)=>a.along-b.along)
  return {hits,range,dx,dy,z:Math.max(0,32+range*slope)}
}
export function aimTarget(s,p,angle=p.angle,pitch=p.pitch||0){
  return traceHit(s,p,angle,true,pitch).hits[0]?.q||null
}

function load(p){p.ammo=p.mag;p.reload=0}
function takedown(s,p){
  if(has(p,'excite'))memory.get(s).users.get(p).excite=4
}
function hurt(s,p,q,amount,api,head=false,critical=false){
  if(q.inv>0||q.dead||p.team===q.team)return false
  const m=memory.get(s),u=m.users.get(q)
  const damage=Math.min(q.hp,Math.max(1,Math.round(amount)))
  q.hp-=damage
  const hit=api.fx('hit',q.x,q.y,q,'−'+damage)
  if(hit)Object.assign(hit,{owner:p.id,head,critical})
  if(p._?.stats)p._.stats.hit++
  if(q._?.stats)q._.stats.tank++
  u.assist.set(p,s.t);u.home=6;u.interrupted=s.t+.42
  if(q.hp>0)return true
  q.dead=(q.team===s.raid.attacker?2:2.55)*(m.sizes[q.team]<m.sizes[p.team] ? .63 : 1)
  q.vx=q.vy=q.dashing=q.burn=0
  p.kills++;takedown(s,p)
  api.score(p,3)
  for(const [helper,t] of u.assist)if(helper!==p&&t>s.t-3){
    helper.assists++;api.score(helper,1);takedown(s,helper)
  }
  api.fx('burst',q.x,q.y,q)
  api.quip?.(p.name+' 击倒 '+q.name,p)
  return true
}
function tracer(api,p,a,b,kind,tz=32){
  const e=api.fx('fire',a.x,a.y,p)
  if(e)Object.assign(e,{tx:b.x,ty:b.y,tz,kind})
}
function targets(s,p,range,angle,origin=p,skip=[]){
  const c=Math.cos(p.angle),d=Math.sin(p.angle),limit=Math.cos(angle)
  return s.players.filter(q=>{
    if(q.team===p.team||q.dead||q.inv>0||skip.includes(q))return false
    const r=dist(origin,q)
    if(r>range||!clear(origin,q,0,mapFor(s.map).walls))return false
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
function skillDamage(s,p,q,api,amount){
  const crit=has(p,'glove')&&rollCrit(s,p,api)
  return hurt(s,p,q,amount*(crit?1.65:1),api,false,crit)
}
// Secondary bolts are marked as effects, not new attacks. They cannot recurse
// into another group of bolts or manufacture additional mission progress.
function onHit(s,p,q,api,scale,range){
  const m=memory.get(s),u=m.users.get(p),v=m.users.get(q)
  if(has(p,'punch')){
    p.dashCd=Math.max(0,p.dashCd-1.25*scale)
    p.fireCd=Math.max(0,p.fireCd-1.25*scale)
  }
  if(has(p,'oil')&&!q.dead){
    if(!v.oil.length)v.nextBurn=s.t+.5
    v.oil.push({owner:p,amount:2*scale,remaining:4})
    q.burn=v.oil.length
  }
  if(has(p,'far')&&range>=p.range*.7)hurt(s,p,q,24*scale*(range/p.range-.7)/.30,api)
  if(has(p,'hex')&&u.hex<=0){
    u.hex=2
    const seen=[]
    let from=p,to=q
    for(let i=0;i<3&&to;i++){
      tracer(api,p,from,to,'arc')
      to.slow=1.35;skillDamage(s,p,to,api,15*scale)
      seen.push(to);from=to;to=targets(s,p,235,Math.PI,from,seen)[0]
    }
  }
  if(has(p,'inferno')&&u.inferno<=0){
    u.inferno=2.5
    api.fx('burst',q.x,q.y,p)
    for(const target of targets(s,p,118,Math.PI,q))skillDamage(s,p,target,api,22*scale)
  }
}
function strike(s,p,q,api,amount,{head=false,scale=1,skill=false}={}){
  if(q.dead||q.inv>0)return
  const critical=rollCrit(s,p,api),range=dist(p,q)
  const damage=amount*(critical?1.65:1)*(head?1.6:1)
  if(!hurt(s,p,q,damage,api,head,critical))return
  onHit(s,p,q,api,scale,range)
  if(critical&&has(p,'double'))onHit(s,p,q,api,scale,range)
  if(!skill)return
  if(has(p,'magic')){
    const extra=q.maxHp*(.006+.012*Math.min(1,range/p.range))
    for(const h of [14,25,36]){
      if(q.dead)break
      tracer(api,p,p,q,'arc',h)
      hurt(s,p,q,extra,api)
    }
  }
  if(has(p,'sniper')&&range>=p.range*.7)p.fireCd*=.2
}
function shoot(s,p,api,aim){
  const m=memory.get(s),u=m.users.get(p)
  p.ammo--;p.fireCd=p.fireMax;u.shots++
  if(!p.ads&&!p.bot&&!p.aimLock)aim+=(api.rng()*2-1)*Math.min(1,Math.hypot(p.vx,p.vy)/180)*.022
  const {hits,range,dx,dy,z}=traceHit(s,p,aim,!p.bot)
  const first=hits[0]?.q
  const impact=first||{x:p.x+dx*(range-.05),y:p.y+dy*(range-.05)}
  const power=22*(1+(has(p,'power') ? .20 : 0)+(has(p,'giant') ? .15 : 0))*u.power
  const extra=u.beat>0?7:0
  const bonus=p.multishot
  tracer(api,p,p,impact,has(p,'far')?'lance':'normal',hits[0]?.z??z)
  if(first){
    strike(s,p,first,api,power+extra,{head:hits[0].head,skill:true})
    if(has(p,'multi')){
      p.mission++
      if(p.mission%12===0&&p.multishot<4){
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
  if(has(p,'triple'))for(const q of targets(s,p,p.range,Math.PI*.30,p,[first]).slice(0,2))bolt(q,power,1,true)
  if(has(p,'twin'))bolt(first,power*.5,.5)
  const fourth=has(p,'light')&&u.shots%4===0
  const missiles=bonus+(fourth?4:0)
  if(missiles){
    const nearby=targets(s,p,p.range,Math.PI*.5)
    for(let i=0;i<missiles&&nearby.length;i++){
      const q=nearby[i%nearby.length]
      bolt(q,power*(i<bonus ? .55 : .42))
    }
  }
  if(!p.ammo)p.reload=p.reloadMax
}
function burn(s,p,u,api){
  if(!u.oil.length||u.nextBurn>s.t+1e-6)return
  u.nextBurn+=.5
  const amount=new Map()
  for(const stack of u.oil){
    amount.set(stack.owner,(amount.get(stack.owner)||0)+stack.amount)
    stack.remaining--
  }
  for(const [owner,power] of amount)hurt(s,owner,p,power,api)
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
      const source={x:t.x+f*x,y:t.y+f*y}
      if(dist(q,source)<82&&clear(source,q,0,mapFor(s.map).walls))skillDamage(s,p,q,api,46)
    }
    for(const k of [0,.5,1])api.fx('burst',t.x+x*k,t.y+y*k,p)
    trails.splice(i,1)
  }
}
function control(s,p,api,u,key,dt){
  for(const k of ['fireCd','dashCd','inv','slow'])p[k]=Math.max(0,p[k]-dt)
  for(const k of ['home','shadow','excite','beat','beatSpeed','tempo','dance','hex','inferno'])u[k]=Math.max(0,u[k]-dt)
  if(u.tempo<=0)p.tempo=0
  if(u.dance<=0)p.dance=0
  p.shield=p.inv>0
  if(p.reload>0){
    p.reload=Math.max(0,p.reload-dt)
    if(p.reload<1e-6)load(p)
  }
  const ax=axis(key.ax),ay=axis(key.ay),x=axis(key.x),y=axis(key.y)
  let angle=p.angle
  p.aimLock=null
  if(Math.hypot(ax,ay)>.01)angle=Math.atan2(ay,ax)
  else if(key.fire){
    const q=visible(s,p,angle,Math.PI*5/12)
    if(q){angle=Math.atan2(q.y-p.y,q.x-p.x);p.aimLock=q.id}
  }
  p.angle=angle
  p.pitch=!p.aimLock&&Number.isFinite(key.pitch)?clamp(key.pitch,-1.15,1.15):0
  p.ads=!!key.ads
  const n=Math.hypot(x,y),norm=Math.max(1,n)
  if(key.deploy===1&&p.reload===0&&p.ammo<p.mag)p.reload=p.reloadMax
  if(key.dash&&p.dashCd<=1e-6){
    p.dashCd=p.dashMax;p.dashing=.15
    u.dx=n>.01?x/n:Math.cos(angle)
    u.dy=n>.01?y/n:Math.sin(angle)
    if(has(p,'shadow'))u.shadow=1.5
    if(has(p,'beat'))u.beat=2
    if(has(p,'earth')){
      u.trail={x:p.x,y:p.y,tx:p.x,ty:p.y,owner:p.id,ttl:.75,team:p.team}
      s.raid.trails.push(u.trail)
    }
    if(p._?.stats)p._.stats.dash++
    api.fx('dash',p.x,p.y,p)
  }
  stats(p,u)
  const speed=u.speed
  const dash=Math.min(p.dashing,dt)
  const x0=p.x,y0=p.y
  move(s,p,(dt-dash)*x*speed/norm+u.dx*dash*864,(dt-dash)*y*speed/norm+u.dy*dash*864)
  p.vx=(p.x-x0)/dt;p.vy=(p.y-y0)/dt
  p.dashing=Math.max(0,p.dashing-dt)
  if(dash>0&&u.trail){
    u.trail.tx=p.x;u.trail.ty=p.y
    if(!p.dashing)u.trail=null
  }
  u.pull=key.fire&&p.ammo>0&&p.fireCd<=1e-6&&p.reload===0
}

// Light both sites independently, but only the first complete channel arms.
// Channels lose progress gradually so teammates can relay a plant.
// Extra players provide a modest capped bonus so numbers alone cannot blitz.
function channel(s,z,team,api,dt,plant){
  const a=s.raid,m=memory.get(s)
  const helpers=s.players.filter(p=>p.team===team&&IN_RANGE(p,z)&&(plant||m.users.get(p).interrupted<=s.t))
  const leader=helpers[0]
  const minority=m.sizes[team]<m.sizes[1-team]
  const gain=leader?(minority?1.25:1)*(1+.12*Math.min(2,helpers.length-1)):-.84
  const holder=plant?z:a,key=plant?'plant':'defuse'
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
  for(const p of s.players)if(p.team===team)api.score(p,26)
  api.event(side(team)+'队'+reason+'！',s.players.find(q=>q.team===team))
  const z=a.sites[a.planted]
  if(z)api.fx(team===a.attacker?'burst':'shield',z.x,z.y)
  for(const p of s.players)p.vx=p.vy=0
  // If the next play cannot reasonably reach either site, let the half end.
  a.reset=1.4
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
      const leader=channel(s,z,a.attacker,api,dt,true)
      if(!leader)continue
      a.planted=i;a.fuse=BLAST;a.sites[1-i].plant=0
      a.overtime=s.left<BLAST
      if(s.hex||a.overtime)s.left=BLAST
      api.fx('alert',z.x,z.y,leader)
      api.event(leader.name+' 安装晶核于 '+z.name+' 区，守住 8 秒',leader)
      break
    }
    if(a.planted<0&&s.left<1e-6)award(s,api,1-a.attacker,'守住阵地')
  }else{
    const z=a.sites[a.planted]
    a.fuse=Math.max(0,a.fuse-dt)
    if(channel(s,z,1-a.attacker,api,dt,false)){
      award(s,api,1-a.attacker,'拆除成功')
    }else if(a.fuse<1e-6){
      award(s,api,a.attacker,'引爆成功')
    }
  }
}

export function tick(s,api,inputs,dt){
  const a=s.raid,m=memory.get(s)
  if(a.reset>0){
    a.reset=Math.max(0,a.reset-dt)
    if(!s.hex&&a.reset<1e-6&&s.left>1e-6)reset(s,api)
    return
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
    control(s,p,api,u,p.bot?bot(s,p,api,u,dt):inputs[p.id]||{},dt)
  }
  separate(s,s.players)
  earth(s,api,dt)
  // Rotate the first shooter on each simultaneous volley to avoid seat bias.
  const offset=Math.floor(s.t*30)%s.players.length
  for(let i=0;i<s.players.length;i++){
    const p=s.players[(i+offset)%s.players.length]
    if(!p.dead&&m.users.get(p).pull)shoot(s,p,api,p.angle)
  }
  objective(s,api,dt)
}

export function end(s,api){
  const a=s.raid,m=memory.get(s)
  if(a.winner<0&&a.planted<0)award(s,api,1-a.attacker,'守住阵地')
  const half=m.halfWins
  a.result=half[0]===half[1]?'平局':side(half[0]>half[1]?0:1)+'队胜'
  a.halfWins=half.slice()
}
export function hint(s,p){
  const a=s.raid
  if(!a||!p)return '站圈点燃或拆除'
  if(a.winner>=0)return side(a.winner)+'队'+a.reason
  const attack=p.team===a.attacker
  const who=side(p.team)+'队'
  const order=a.planted<0?attack?'进 A 或 B 下包':'拦截攻方，守住 A、B'
    :(a.overtime?'加时 ':'')+(attack?'护住 ':'拆除 ')+a.sites[a.planted].name+' '+a.fuse.toFixed(1)+'s'
  return who+' · '+order
}
export function summary(s,p){
  const a=s.raid
  return (a?.result||'攻防结束')+' · '+p.kills+' 击倒'
}
