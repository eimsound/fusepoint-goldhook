import {ORE,RAIL,REACH,trace,parking,buildField,advanceScout,advanceDrift,refill,seam,castSpeed,stormMine,rubyRock,mineRounds,lastMine} from './mine-field.js'
import {equipped} from './mine-shop.js'
export {ORE,RAIL} from './mine-field.js'
export const WINCH={enter:.72,exit:.28,buffer:.08}
export const BRAKE={seconds:1.6,rate:.27,recharge:.7}
export const BLAST={trail:62,delay:.75,inferno:132}
export function trailHits(trail,q){
  const dx=trail.ex-trail.x,dy=trail.ey-trail.y
  const f=clamp(((q.x-trail.x)*dx+(q.y-trail.y)*dy)/(dx*dx+dy*dy||1),0,1)
  return hypot(trail.x+dx*f-q.x,trail.y+dy*f-q.y)<=BLAST.trail+q.r
}
// Swinging hook arena. Combat-style abilities use ore value as damage, a
// successful retrieval as a takedown and the cart's recall lever as mobility.
export const EFFECTS={
  power:'抓回宝物的基础分数提高 20%。',
  swift:'出钩、回收及再攻击速度提高 45%。',
  home:'矿车移速翻倍，移动中入库多得 10%。空钩或被抢后停用 6 秒。',
  shadow:'主动召回后，矿车加速 70%，持续 2 秒，并缩短下次下钩。',
  leg:'矿车移速增加 50，重物减速减半。移动中入库多得 8%。',
  scope:'金钩最大距离增加 75，深处宝物多得 18%。',
  hex:'每 3 秒勾中时电击附近三件宝物，赚取额外分并减速勘探器。',
  typhoon:'出钩向附近宝物再发一钩，计 28% 分并触发命中效果。',
  inferno:'每 3 秒在命中处引爆，附近宝物额外贡献 38% 分数。',
  far:'远处宝物的得分随射程提高，最远处多得 65%。',
  light:'每四次出钩额外发射四枚副钩，各计 26% 分并触发命中。',
  haste:'获得 60 技能急速，下钩和召回的冷却时间缩短。',
  beat:'下钩使下次攻击加速并多得 5 分，矿车获得衰减加速。',
  bracelet:'暴击率增加 25%，主钩暴击时获得双倍基础分。',
  scope2:'金钩最大距离增加 150，深处宝物多得 28%。',
  bread:'下钩获得 100 技能急速，缩短再次下钩的间隔。',
  sniper:'勾中 350 距离外的宝物，多得 8 分并返还 80% 下钩冷却。',
  magic:'命中后追加三枚魔法飞弹，宝物越重、距离越远得分越多。',
  tempo:'暴击率增加 25%，每次暴击叠加 8% 攻速，最多八层。',
  excite:'每次成功入库后的 4 秒内，移速与攻速提高 35%。',
  crit:'暴击率增加 50%，普通暴击获得 1.75 倍基础分。',
  oil:'每次命中附加两秒灼烧，每秒得 2 分，可无限叠加。',
  glove:'暴击率增加 25%，副钩和技能的额外得分也能暴击。',
  giant:'矿车变大，钩爪和防抢时间增加 35%，基础得分增加 15%。',
  infinite:'获得 60 技能急速，每成功入库一件宝物再增加 3。',
  punch:'每次命中都减少 1.25 秒下钩与召回冷却。',
  twin:'攻速增加 10%，每次出钩追加一支计 32% 分的副钩。',
  agile:'召回获得 175 技能急速，可更频繁地丢弃重物。',
  double:'暴击率增加 25%，暴击会再触发一次命中效果。',
  dance:'命中叠加移速，额外移速也会提升攻速。',
  multi:'每完成一档命中任务永久多发一支副钩，各计 32% 分。',
  triple:'朝正前方另外两件宝物发射副钩，各计 28% 分。',
  earth:'召回留下爆裂轨迹，0.75 秒后引爆沿途矿石赚分。'
}

const SWING=1.135
const {hypot,min,max,sin,cos,abs,round}=Math
const clamp=(x,a,b)=>min(b,max(a,x))
const zone=x=>clamp(Math.floor((x-65)/214),0,4)
function richestSeat(ores,taken){
  const wealth=[0,0,0,0,0]
  for(const o of ores)wealth[zone(o.x)]+=ORE[o.k].value
  const rich=wealth.indexOf(Math.max(...wealth))
  const want=clamp(round(65+(rich+.5)*214),65,1135)
  const gapAt=x=>taken.length?Math.min(...taken.map(q=>abs(q-x))):999
  if(gapAt(want)>=48)return want
  const lo=clamp(65+rich*214,65,1135),hi=clamp(rich===4?1135:65+(rich+1)*214-1,65,1135)
  let best=want,score=-Infinity
  for(let x=lo;x<=hi;x++){
    const gap=gapAt(x)
    const merit=gap*1000-abs(x-want)
    if(gap>0&&merit>score){score=merit;best=x}
  }
  return best
}
const perk=(p,k)=>p.augments?.includes(k)
const dist=(a,b)=>hypot(a.x-b.x,a.y-b.y)
const stashes=new WeakMap()
// Send only the counters needed for equipped abilities. Timers use tenths
// of a second so the HUD reads the same on reconnect and during a pause.
const timers={hex:'hex',inferno:'inferno',home:'hitLock',shadow:'shadow',excite:'excited',beat:'beat'}
function updatePerks(p,u){
  for(const id of p.augments){
    const clock=timers[id]
    if(clock)p.perkState[id]=Math.ceil(u[clock]*10-1e-6)
    else if(id==='tempo'||id==='dance')p.perkState[id]=u[id]
    else if(id==='oil')p.perkState.oil=u.oil.length
  }
}

const reach=p=>REACH+(perk(p,'scope')?75:0)+(perk(p,'scope2')?150:0)
const crit=p=>min(1,(perk(p,'crit')?.5:0)+['tempo','bracelet','glove','double'].filter(k=>perk(p,k)).length*.25)
const cartSpeed=(p,u)=>{
  const base=300+(perk(p,'leg')?50:0)+(equipped(p,'boots')?40:0)
  return base*(1+(perk(p,'home')&&u.hitLock<=0?1:0)+u.shadow*.35+u.beat*.4+(u.excited>0?.35:0)+u.dance*.025)
}
function attackSpeed(p,u){
  return 1+(perk(p,'swift')?.45:0)+(perk(p,'twin')?.1:0)+(u.excited>0?.35:0)+(u.beat>0?.24:0)+u.tempo*.08+
    (perk(p,'dance')?max(0,cartSpeed(p,u)-300)/420:0)
}
function cooldowns(p,u){
  const haste=(perk(p,'haste')?60:0)+(perk(p,'infinite')?60+p.hauled*3:0)
  p.fireMax=1.50/(1+(haste+(perk(p,'bread')?100:0))/100)/attackSpeed(p,u)
  p.dashMax=2.60/(1+(haste+(perk(p,'agile')?175:0))/100)
}
function extra(api,type,x,y,p,text,meta){
  const event=api.fx(type,x,y,p,text)
  if(event&&typeof event==='object')Object.assign(event,meta)
}
const bias=x=>clamp((600-x)/550,-1,1)*.39
function sway(p,b,t){
  const center=bias(p.x)
  p.angle=center+(SWING-abs(center))*sin(max(0,t-.14-b.lag)*1.85+b.offset)
}

export function start(s,api){
  const track={crew:new Map(),nextKoi:s.stage===4&&mineRounds(s)!==3?1.4:3.2,nextSpawn:2.65,turn:0,holes:[],extra:0}
  stashes.set(s,track)
  buildField(s,api.rng)
  const homes=s.players.map((_,i)=>parking(s.players.length,s.half===2?s.players.length-i-1:i))
  for(const [i,p] of s.players.entries()){
    const spot=s.half===2?s.players.length-i-1:i
    const seated=p.prize==='seat'
    p.x=seated?richestSeat(s.mine.ores,homes.filter((_,j)=>j!==i)):homes[i]
    if(seated)homes[i]=p.x
    if(p.prize==='bounty')p.mark=p.contract||seam(s).orders[0]
    else delete p.mark
    delete p.prize;delete p.contract
    if(seated&&s.mine.ores[spot])s.mine.ores[spot].x=p.x
    const home=s.mine.ores[spot],center=bias(p.x)
    const a=Math.atan2(home.x-p.x,home.y-RAIL)
    const offset=Math.asin((a-center)/(SWING-abs(center)))
    const u={lag:0,offset:api.rng()<.5?offset:Math.PI-offset,dash:false,home:p.x,think:.12+api.rng()*.48,
      decision:.26+api.rng()*.55,turn:0,wait:0,shadow:0,beat:0,excited:0,hitLock:0,tempo:0,
      dance:0,hex:0,inferno:0,oil:[],crit:crit(p)}
    track.crew.set(p,u)
    p.y=RAIL;p.vx=p.vy=0;p.hooks=[];p.fireCd=p.dashCd=0
    p.brake=BRAKE.seconds;p.steady=false
    delete p.jobPaid
    p.streak=0;p.casts=0;p.reach=reach(p);p.speed=1;p.perkState={}
    const first=(s.stage||s.half)===1
    for(const key of ['hauled','snatches','missions','progress'])p[key]=first?0:(p[key]||0)
    p.haulStart=p.hauled;p.roundBase=p.score
    cooldowns(p,u);sway(p,u,0)
  }
  if(s.stage===5&&mineRounds(s)!==3){
    // Pair both ends of the leaderboard. With an odd count the final team
    // has three miners and a proportionate goal, never an orphaned seat.
    const line=[...s.players].sort((a,b)=>b.score-a.score)
    s.mine.jobs=[]
    while(line.length){
      const team=line.length<=3?line.splice(0):[line.shift(),line.pop()]
      s.mine.jobs.push({ids:team.map(p=>p.id),goal:14*team.length,total:0})
    }
  }
}

function launch(s,api,p,u){
  p.casts++
  const m=s.mine
  const primed=perk(p,'beat')&&p.casts>1
  if(primed)u.beat=1.5
  const shot=(a,ratio=1)=>{
    p.hooks.push({id:m.seq++,x:p.x,y:RAIL,ux:sin(a),uy:cos(a),mode:'cast',cargo:null,
      ratio,d:0,boost:primed})
  }
  shot(p.angle)
  const echo=equipped(p,'echo')&&p.casts%2===0,storm=stormMine(s)&&p.casts%3===0
  if(echo||storm||perk(p,'typhoon')||perk(p,'triple')||perk(p,'twin')){
    const others=[],primary=trace(s,p).ore
    for(const o of m.ores){
      if(o.k==='rock'||o===primary||dist(p,o)>p.reach+o.r+10)continue
      const a=Math.atan2(o.x-p.x,o.y-RAIL)
      const gap=abs(a-p.angle)
      if(gap>.16&&gap<.92&&trace(s,p,null,Infinity,a).ore===o)others.push({a,gap})
    }
    others.sort((a,b)=>a.gap-b.gap)
    let direction=p.angle>0?-1:1
    const assist=ratio=>{
      const q=others.shift()
      const n=p.hooks.length
      shot(q?.a??clamp(p.angle+.22*direction*Math.ceil(n/2),-1.28,1.28),ratio)
      direction*=-1
    }
    if(perk(p,'typhoon'))assist(.28)
    if(perk(p,'twin'))assist(.32)
    if(perk(p,'triple')){assist(.28);assist(.28)}
    if(echo)assist(.5)
    if(storm){assist(.55);assist(.55);api.fx('shield',p.x,RAIL,p,'三钩风暴')}
  }
  const missiles=perk(p,'light')&&p.casts%4===0?4:0
  const count=missiles+(perk(p,'multi')?p.missions:0)
  for(let i=0;i<count;i++){
    const a=p.angle+(i%2?1:-1)*(.22+.23*Math.floor(i/2))
    shot(clamp(a,-1.29,1.29),perk(p,'multi')&&i>=missiles?.32:.26)
  }
  cooldowns(p,u);p.fireCd=p.fireMax
  api.fx('fire',p.x,RAIL,p)
}

function lose(u,p){
  u.hitLock=6;p.streak=0
}
function area(s,api,p,x,y,r,ratio,canCrit){
  const targets=s.mine.ores.filter(o=>dist(o,{x,y})<r+o.r)
  const gain=targets.reduce((total,q)=>total+ORE[q.k].value*ratio,0)
  if(gain)api.score(p,max(1,round(gain*(canCrit?1.75:1))))
}
function drop(s,api,p,u){
  const h=p.hooks[0]
  if(perk(p,'earth'))s.mine.trails.push({id:muid(s),x:p.x,y:RAIL,ex:h.x,ey:h.y,time:BLAST.delay,owner:p.id})
  if(perk(p,'shadow')){u.shadow=2;p.fireCd=max(0,p.fireCd-.35)}
  api.fx('boom',h.x,h.y,p)
  p.streak=0;p.dashCd=p.dashMax;p.fireCd=min(.13,p.fireCd);p.hooks.length=0
}
function muid(s){return s.mine.seq++}
function explode(s,api){
  for(const trail of s.mine.trails){
    if(trail.time>0)continue
    const p=s.players.find(player=>player.id===trail.owner)
    if(!p)continue
    const critical=perk(p,'glove')&&api.rng()<crit(p)
    let score=0
    for(const q of s.mine.ores){
      if(!trailHits(trail,q))continue
      score+=ORE[q.k].value
      api.fx('hit',q.x,q.y,p,'震爆')
    }
    if(score)api.score(p,round(score*.84*(critical?1.75:1)))
    extra(api,'boom',trail.ex,trail.ey,p,null,{trail:[trail.x,trail.y]})
  }
  s.mine.trails=s.mine.trails.filter(q=>q.time>0)
}

function basePoints(p,k,d,critical,boost){
  const power=1+(perk(p,'power')?.20:0)+(perk(p,'giant')?.15:0)
  const ranged=perk(p,'far')?1+.65*clamp((d/p.reach-.30)/.64,0,1):1
  const deep=1+((perk(p,'scope')?.18:0)+(perk(p,'scope2')?.28:0))*clamp((d-260)/220,0,1)
  const farshot=perk(p,'sniper')&&d>=350?8:0
  return ORE[k].value*power*ranged*deep*(critical?(perk(p,'bracelet')?2:1.75):1)+(boost?5:0)+farshot
}
function bankPoints(p,ore,value,ratio,homeActive=!p.perkState?.home){
  const ride=abs(p.vx||0)>40?1+(perk(p,'leg')?.08:0)+(homeActive&&perk(p,'home')?.10:0):1
  const k=ore.k
  const gear=k==='gold'&&equipped(p,'gold')?5:k==='ruby'&&equipped(p,'lens')?8:0
  const lamp=equipped(p,'lantern')&&(k==='crown'||ore.y>=418)?4:0
  const marked=p.mark===k?8:0
  const bonus=k==='rock'?0:min(p.streak,4)*2+gear+lamp+marked
  return max(1,round((value*ride+bonus)*ratio))
}
// Current main-hook value before an optional quick pull or random critical.
export function appraisal(p,hit){
  const k=hit.ore.k==='rock'&&equipped(p,'hammer')?'ruby':hit.ore.k
  const amount=basePoints(p,k,hit.d,false,perk(p,'beat')&&p.casts>0)
  return {k,value:bankPoints(p,{...hit.ore,k},amount,1)}
}
function collect(s,api,p,u,h){
  const o=h.cargo
  if(!o)return
  const rock=o.k==='rock',value=bankPoints(p,o,h.value,h.ratio,u.hitLock<=0)
  if(rock)p.streak=0
  else{
    p.hauled++;p.streak=min(5,p.streak+1)
    if(perk(p,'excite'))u.excited=4
  }
  const job=s.mine.jobs?.find(v=>v.ids.includes(p.id))
  if(!rock&&job){
    job.total=min(job.goal,job.total+1)
    // A partner can finish the quota. Your own share still needs a delivery.
    if(job.total===job.goal)for(const q of s.players)if(job.ids.includes(q.id)&&roundHaul(q)>0&&!q.jobPaid){
      q.jobPaid=true
      api.score(q,35);api.fx('shield',q.x,RAIL,q,'合伙订单 +35')
    }
  }
  api.score(p,value)
  if(value>=29)api.fx('bank',p.x,RAIL,p)
  h.cargo=null
}
function onHit(s,api,p,u,h,o,canCrit){
  const factor=h.ratio*(canCrit?1.75:1)
  if(perk(p,'dance'))u.dance=min(24,u.dance+1)
  if(perk(p,'punch')){
    p.dashCd=max(0,p.dashCd-1.25)
    p.fireCd=max(0,p.fireCd-1.25)
  }
  if(perk(p,'sniper')&&h.d>=350)p.fireCd=max(0,p.fireCd-.8*p.fireMax)
  if(perk(p,'multi')&&++p.progress>=4+3*p.missions){
    p.progress=0;p.missions++
    api.fx('shield',p.x,RAIL,p,'任务 +1')
  }
  if(perk(p,'oil'))u.oil.push({left:2,next:1,points:max(1,round(factor*2))})
  if(perk(p,'magic')){
    const points=3*max(1,round((1+h.d/200+o.r/36)*factor))
    api.score(p,points)
    extra(api,'missiles',h.x,h.y,p,null,{ex:p.x})
  }
  if(perk(p,'hex')&&!u.hex){
    const targets=s.mine.ores.filter(q=>dist(q,h)<272).sort((a,b)=>dist(a,h)-dist(b,h)).slice(0,3)
    if(targets.length){
      u.hex=3
      for(const q of targets)if(q.k==='koi')q.slow=1.7
      const bonus=targets.reduce((total,q)=>total+ORE[q.k].value,0)
      api.score(p,max(1,round(bonus*.44*factor)))
      extra(api,'lightning',h.x,h.y,p,null,{arcs:targets.map(q=>[q.x,q.y])})
    }
  }
  if(perk(p,'inferno')&&!u.inferno){
    u.inferno=3
    area(s,api,p,h.x,h.y,BLAST.inferno,.38*h.ratio,canCrit)
    api.fx('inferno',h.x,h.y,p)
  }
}
function catchOre(s,api,p,u,h,o){
  if(o.k==='rock'&&equipped(p,'hammer')){
    o={...o,k:'ruby',r:ORE.ruby.r}
    api.fx('winch',h.x,h.y,p,'碎岩取宝')
  }
  h.haul=Math.max(1,hypot(h.x-p.x,h.y-RAIL))
  h.bounty=o.k===s.mine.order||s.mine.rush===true
  h.cargo=o;h.mode='reel';h.secure=equipped(p,'guard')?.7:perk(p,'giant')?.27:.2
  const critical=(h.ratio===1||perk(p,'glove'))&&api.rng()<u.crit
  h.value=basePoints(p,o.k,h.d,critical,h.boost)
  api.fx('pickup',h.x,h.y,p,ORE[o.k].name)
  if(critical){
    api.fx('critical',h.x,h.y,p,'暴击')
    if(perk(p,'tempo'))u.tempo=min(8,u.tempo+1)
  }
  onHit(s,api,p,u,h,o,critical&&perk(p,'glove'))
  if(critical&&perk(p,'double')){
    h.value+=ORE[o.k].value*.30
    onHit(s,api,p,u,h,o,perk(p,'glove'))
  }
}
function cast(s,api,p,u,h,dt){
  const hit=trace(s,p,h,castSpeed(p)*dt)
  h.d+=hit.d;h.x+=h.ux*hit.d;h.y+=h.uy*hit.d
  if(!hit.ore){
    for(const o of s.mine.ores){
      if(hypot(o.x-h.x,o.y-h.y)<o.r+34)h.near=true
    }
    if(hit.edge)h.mode='reel'
    return
  }
  if(hit.holder){
    const {other,f}=hit.holder
    hit.ore.stolen=true;f.cargo=null;f.stripped=true;p.snatches++
    lose(stashes.get(s).crew.get(other),other)
    api.fx('hit',f.x,f.y,other,p.name+' 截走了矿！')
    api.fx('steal',h.x,h.y,p,'截胡 '+other.name+'！')
  }else{
    const o=hit.ore
    s.mine.ores.splice(s.mine.ores.indexOf(o),1)
    if(o.k!=='koi')stashes.get(s).holes.push({x:o.x,y:o.y,at:s.t})
  }
  catchOre(s,api,p,u,h,hit.ore)
}
// One attempt per catch. Keep HUD, bots and input on the same hook.
export function winch(p,h){
  if(!h?.haul||!h.cargo||h.pull)return null
  const remaining=hypot(h.x-p.x,h.y-RAIL)/h.haul
  return {remaining,ready:remaining<=WINCH.enter&&remaining>=WINCH.exit}
}
export function activeHook(p){
  return p.hooks.find(h=>winch(p,h)?.ready)||p.hooks.find(h=>winch(p,h)?.remaining>WINCH.enter)||p.hooks.find(h=>winch(p,h))
}
const bonusFor=(s,p,h)=>((h.bounty??(s.mine.rush||h.cargo.k===s.mine.order))?12:5)+(equipped(p,'tempo')?5:0)
function pull(s,api,p,h){
  const w=winch(p,h)
  // A press just ahead of the green slice waits on this particular
  // load. It confers no protection until the pointer actually enters.
  if(w.remaining>WINCH.enter&&w.remaining<=WINCH.enter+WINCH.buffer){
    h.queued=true;return
  }
  delete h.queued
  if(!w.ready){
    h.pull=-1;api.fx('miss',h.x,h.y,p,w.remaining>WINCH.enter?'太早了':'错过绿区')
    return
  }
  const split=h.cargo.k==='rock'
  if(split){
    const k=rubyRock(s)?'ruby':'gold'
    h.cargo={...h.cargo,k,r:ORE[k].r}
    h.pull=ORE[k].value-ORE.rock.value+(equipped(p,'tempo')?5:0)
  }else h.pull=bonusFor(s,p,h)
  h.value+=h.pull
  p.fireCd=max(0,p.fireCd-.55)
  api.fx('winch',h.x,h.y,p,split?'敲出'+ORE[h.cargo.k].name:'快收 +'+max(1,round(h.pull*h.ratio)))
  if(split)api.fx('boom',h.x,h.y,p)
}
function reel(s,api,p,u,h,dt){
  h.secure=max(0,(h.secure||0)-dt)
  const o=h.cargo,dx=p.x-h.x,dy=RAIL-h.y
  let speed=o?ORE[o.k].speed:1040
  if(o&&perk(p,'leg'))speed=(speed+465)/2
  if(o&&equipped(p,'motor'))speed*=1.45
  if(h.pull>0)speed*=1.85
  const d=hypot(dx,dy)
  // Leave a readable green window even for a shallow catch with speed perks.
  const window=max(.51,.74/Math.sqrt(p.speed))
  const rate=o&&!h.pull&&h.haul&&d>h.haul*WINCH.exit?min(speed*p.speed,h.haul/window):speed*p.speed
  const amount=(rate+max(0,dx/d*p.vx||0))*dt
  if(d<=amount+2){
    if(o)collect(s,api,p,u,h)
    else if(h.stripped&&h.ratio===1){
      // Theft already broke the streak and took the ore. Return an
      // immediately usable hook instead of adding a second miss penalty.
      p.fireCd=min(.18,p.fireCd)
      api.fx('shield',p.x,RAIL,p,'矿被截走 · 可再出钩')
    }else if(h.ratio===1){
      lose(u,p)
      const close=!!h.near
      p.fireCd=max(p.fireCd,0)+(close?.45:1)
      api.fx('miss',p.x,RAIL,p,close?'差一点':'空钩')
      if(close)p.fireCd=max(0,p.fireCd-.35)
    }
    h.done=true
  }else{h.x+=dx/d*amount;h.y+=dy/d*amount}
}

// Bots anticipate their next parking spot but still have to time a swing.
function bot(s,api,p,u,dt){
  const hard=s.difficulty==='hard',easy=s.difficulty==='easy'
  const m=s.mine
  u.think-=dt;u.decision-=dt;u.wait+=dt
  if(u.think<0){
    const occupied=x=>s.players.reduce((v,q)=>v+(q!==p?max(0,1-abs(q.x-x)/115):0),0)
    const duel=s.players.length<=3
    let best=-Infinity,goal=u.home
    for(const q of m.ores){
      if(q.k==='rock')continue
      const contract=m.order===q.k&&!m.rush?6:0
      const v=ORE[q.k].value+contract-dist(p,q)*.018-abs(u.home-q.x)*(duel?.009:.032)-occupied(q.x)*(duel?4:13)+api.rng()*7
      if(v>best){best=v;goal=q.x}
    }
    const roam=duel?.84:.58
    u.turn=clamp((goal*roam+u.home*(1-roam)-p.x)/140,-1,1)
    u.think=.33+api.rng()*.42
  }
  let space=0
  for(const q of s.players)if(q!==p&&abs(p.x-q.x)<92){
    const side=Math.sign(p.x-q.x)||Math.sign(u.home-q.x)
    space+=side*(1-abs(p.x-q.x)/92)
  }
  const controls={x:clamp(u.turn*(hard?.81:.65)+space*1.45,-1,1)}
  if(p.hooks.length){
    u.wait=0
    controls.fire=p.hooks.some(h=>winch(p,h)?.ready)&&api.rng()<(hard?.43:easy?.035:.12)
    controls.dash=!p.dashCd&&p.hooks.every(h=>h.cargo?.k==='rock'&&(h.pull||easy))&&api.rng()<.15
    return controls
  }
  // Leave the guaranteed opening and a little room to line up the
  // next swing for a beginner. The timer runs only while the hook is free.
  if(u.decision>0||easy&&u.wait<(p.casts?.58:1.3))return controls
  u.decision=easy?.28:hard?.065:.135
  const a=p.angle+(api.rng()-.5)*(hard?.11:easy?.55:.28)
  const chosen=trace(s,p,null,Infinity,a).ore
  const desired=chosen&&chosen.k!=='rock'
  controls.fire=u.wait>(hard?.75:easy?1.85:1.12)||(desired&&api.rng()<(hard?.97:easy?.50:.78))
  return controls
}
function refresh(s,api,dt){
  const priv=stashes.get(s),m=s.mine
  const profile=seam(s)
  if(s.t>=priv.nextKoi&&s.left>1.5&&!m.ores.some(o=>o.k==='koi')){
    priv.nextKoi=s.t+profile.interval
    const dir=api.rng()<.5?1:-1,x=dir>0?25:1175
    m.ores.push({id:m.seq++,k:'koi',r:ORE.koi.r,x,dir})
    api.event('勘探器经过 · 价值 44 分')
  }
  for(let i=m.ores.length-1;i>=0;i--){
    const q=m.ores[i]
    if(q.k==='koi'){
      advanceScout(m,q,profile.scout,dt)
      if(q.x<0||q.x>1200)m.ores.splice(i,1)
    }else if(q.pace)advanceDrift(m,q,dt)
  }
  for(const trail of m.trails)trail.time-=dt
  explode(s,api)
}
export function tick(s,api,inputs,dt){
  const priv=stashes.get(s)
  refresh(s,api,dt)
  const closing=s.left<=1e-6
  if(closing)priv.extra+=dt
  const m=s.mine,orders=seam(s).orders
  m.rush=s.left<=5+1e-6
  const turn=Math.floor((s.t+1e-6)/8)%orders.length
  if(!m.rush&&(turn!==priv.order||!m.ores.some(o=>o.k===m.order))){
    m.order=[...orders.slice(turn),...orders.slice(0,turn)].find(k=>m.ores.some(o=>o.k===k))||orders[turn]
    priv.order=turn
  }
  // A green pull locks the cargo before any incoming hook is advanced.
  // Do this for both seats first, including when the server rotates priority.
  const recall=(keys,u)=>keys.dash&&!u.dash||keys.jump&&!u.jump
  const moves=new Map()
  for(const p of s.players){
    const u=priv.crew.get(p)
    const keys=p.bot?bot(s,api,p,u,dt):inputs[p.id]||{}
    moves.set(p,keys)
    if(!closing&&recall(keys,u)&&p.dashCd<=dt)continue
    for(const h of p.hooks)if(h.queued&&h.cargo&&winch(p,h).remaining<=WINCH.enter)pull(s,api,p,h)
    if(!keys.fire||u.fire)continue
    const h=activeHook(p)
    if(h)pull(s,api,p,h)
  }
  for(let i=0;i<s.players.length;i++){
    const p=s.players[(i+priv.turn)%s.players.length],u=priv.crew.get(p)
    const keys=moves.get(p)
    for(const key of ['beat','shadow','excited','hitLock','hex','inferno'])u[key]=max(0,u[key]-dt)
    for(const burn of u.oil){
      burn.next-=dt
      if(burn.next<=1e-7){burn.left--;burn.next+=1;api.score(p,burn.points)}
    }
    if(u.oil.length)u.oil=u.oil.filter(b=>b.left>0)
    p.fireCd=max(0,p.fireCd-dt);p.dashCd=max(0,p.dashCd-dt)
    p.speed=attackSpeed(p,u);cooldowns(p,u)
    // The shot starts on the sight the player just saw, before the next swing.
    const free=!p.hooks.length
    // One press, one cast. Buffer an early tap only while the claw is
    // already back. A quick-pull or held mouse cannot start the next cast.
    if(!closing&&free&&keys.fire&&(!u.fire||p.bot))u.castTap=.16
    const firing=!closing&&free&&!p.fireCd&&u.castTap>0
    u.castTap=firing||!free?0:max(0,(u.castTap||0)-dt)
    if(firing)launch(s,api,p,u)
    else if(!closing&&recall(keys,u)&&p.hooks.length&&!p.dashCd)drop(s,api,p,u)
    p.vx=closing?0:clamp(Number.isFinite(keys.x)?keys.x:0,-1,1)*cartSpeed(p,u)
    const target=p.x+p.vx*dt,where=clamp(target,65,1135)
    if(where!==target)p.vx=dt?(where-p.x)/dt:0
    p.x=where
    // One secondary button has two jobs. A held brake never becomes
    // a recall when the primary fires. Releasing resumes the same swing.
    p.steady=free&&!!keys.dash&&!closing&&!p.hooks.length&&p.brake>1e-6
    if(p.steady){
      const used=min(dt,p.brake)
      u.lag+=min(used,max(0,s.t-.14))*(1-BRAKE.rate)
      p.brake=max(0,p.brake-used)
    }else if(!keys.dash||p.hooks.length)p.brake=min(BRAKE.seconds,p.brake+dt*BRAKE.recharge)
    sway(p,u,s.t)
    u.fire=!!keys.fire
    u.dash=!!keys.dash;u.jump=!!keys.jump
    for(const h of p.hooks){
      if(h.mode==='cast')cast(s,api,p,u,h,dt)
      else reel(s,api,p,u,h,dt*(priv.extra>.95?3:1))
    }
    if(p.hooks.length)p.hooks=p.hooks.filter(h=>!h.done)
  }
  // Include casts started on this very frame in the placement veto.
  for(const p of s.players)updatePerks(p,priv.crew.get(p))
  refill(s,api.rng,priv)
  priv.turn++
}
// Only an already launched hook or delayed seismic charge can extend a round.
export function settling(s){
  return stashes.get(s).extra<3&&(s.mine.trails.length||s.players.some(p=>p.hooks.length))
}
export function hint(s,p){
  if(!p||!s.mine)return '左右移车 · 看准下钩'
  const hook=activeHook(p)||p.hooks.find(h=>h.cargo)
  if(hook){
    const o=hook.cargo,w=winch(p,hook)
    if(hook.queued)return '已预按 · 进绿区自动快收'
    if(o.k==='rock')return w?.ready?'现在按下 · 敲开原石！':w&&w.remaining>WINCH.enter?'绿区敲石 · 或召回':'原石很重 · 可召回'
    if(hook.pull>0)return ORE[o.k].name+' · 快收锁矿'
    if(w)return w.ready?'再按锁矿！ + '+max(1,round(bonusFor(s,p,hook)*hook.ratio)):w.remaining>WINCH.enter?'进绿区快收，防截胡':'已过绿区 · 等待入库'
    return (o.stolen?'截胡成功':'吊起'+ORE[o.k].name)+' · '+bankPoints(p,o,hook.value,hook.ratio)+' 分'
  }
  if(s.left<=1e-6)return '最后一钩 · 等待入库'
  if(p.steady)return '稳钩中 · '+p.brake.toFixed(1)+' 秒'
  if(!p.hooks.length&&p.brake<.01)return '松开稳钩，恢复手感'
  if(p.hooks.length)return p.hooks.some(h=>h.mode==='cast')?'出钩中 · 可召回':'空钩回收中'
  if(p.fireCd>.2)return '再等 '+p.fireCd.toFixed(1)+' 秒可下钩'
  if(stormMine(s)&&p.casts%3===2&&!p.hooks.length)return '下一钩 · 三钩风暴'
  const job=s.mine.jobs?.find(v=>v.ids.includes(p.id))
  if(job&&job.total===job.goal&&!p.jobPaid)return '订单已满 · 入库一件领 35 分'
  if(job&&job.total<job.goal)return '合伙订单 '+job.total+' / '+job.goal
  if(perk(p,'multi')&&!p.hooks.length)return '副钩 +'+p.missions+' · 任务 '+p.progress+'/'+(4+3*p.missions)
  if(perk(p,'light')&&p.casts%4===3&&!p.hooks.length)return '下次出钩 · 追加四钩'
  if(p.mark)return '专属 '+ORE[p.mark].name+' · 每件 +8'
  if(p.streak>=2)return '连击 ×'+p.streak+' · 继续抓宝'
  return (s.mine.rush?'最后冲刺':'菱形标记')+' · 快收 +'+(equipped(p,'tempo')?17:12)
}
// Keep scores from previous rounds out of the current depth race.
// Identical hauls at the same ore value share a place, independent of IDs.
export const roundOre=p=>p.score-(p.roundBase||0)
export const roundHaul=p=>p.hauled-(p.haulStart||0)
export const mineOrder=(a,b)=>roundOre(b)-roundOre(a)||roundHaul(b)-roundHaul(a)
export const minePlace=(s,p)=>1+s.players.filter(q=>mineOrder(q,p)<0).length
export function end(s,api){
  const n=s.players.length,final=lastMine(s),mult=final?2:1
  // Freeze every rank before replacing any player's raw score.
  for(const p of s.players){
    p.lastHaul=roundHaul(p);p.lastOre=roundOre(p)
    p.lastPlace=p.lastOre>0?minePlace(s,p):0
    p.hooks=[];p.vx=0;delete p.mark
  }
  for(const p of s.players){
    p.lastIncome=p.lastPlace?(n+1-p.lastPlace)*12*mult:0
    p.cashout=final&&p.hauled?min(10,Math.floor((p.tickets||0)/2)):0
    if(p.cashout)p.tickets-=p.cashout*2
    p.score=p.roundBase+p.lastIncome+p.cashout
    api.fx('shield',p.x,RAIL,p,p.lastPlace?'第 '+p.lastPlace+' · +'+p.lastIncome:'本轮未得分')
  }
}
export function summary(s,p) {
  return '入库 '+(p?.hauled||0)+' 件 · 截胡 '+(p?.snatches||0)+' 次'
}
