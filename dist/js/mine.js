// Swinging hook arena. Combat-style abilities use ore value as damage, a
// successful retrieval as a takedown and the cart's recall lever as mobility.
export const EFFECTS={
  power:'抓回宝物的基础分数提高 20%。',
  swift:'出钩、回收及再攻击速度提高 60%。',
  home:'矿车移速翻倍，空钩或被抢后停用 6 秒。',
  shadow:'主动召回后，矿车加速 70%，持续 2 秒。',
  leg:'矿车移速增加 50，重物造成的减速减半。',
  scope:'金钩最大距离增加 75。',
  hex:'每 3 秒勾中时电击附近三件宝物，赚取额外分并减速勘探器。',
  typhoon:'出钩向附近宝物再发一钩，半额计分并触发命中效果。',
  inferno:'每 3 秒在命中处引爆，附近宝物额外贡献 45% 分数。',
  far:'远处宝物的得分随射程提高，最远处多得 65%。',
  light:'每四次出钩额外发射四枚副钩，各计 45% 分并触发命中。',
  haste:'获得 60 技能急速，下钩和召回的冷却时间缩短。',
  beat:'下钩使下次攻击加速并多得 5 分，矿车获得衰减加速。',
  bracelet:'暴击率增加 25%，主钩暴击时获得双倍基础分。',
  scope2:'金钩最大距离增加 150。',
  bread:'下钩获得 100 技能急速，缩短再次下钩的间隔。',
  sniper:'勾中 350 距离外的宝物，返还 80% 下钩冷却。',
  magic:'命中后追加三枚魔法飞弹，宝物越重、距离越远得分越多。',
  tempo:'暴击率增加 25%，每次暴击叠加 8% 攻速，最多八层。',
  excite:'每次成功入库后的 4 秒内，移速与攻速提高 35%。',
  crit:'暴击率增加 50%，普通暴击获得 1.75 倍基础分。',
  oil:'每次命中附加两秒灼烧，每秒得 2 分，可无限叠加。',
  glove:'暴击率增加 25%，副钩和技能的额外得分也能暴击。',
  giant:'矿车变大，钩爪和防抢时间增加 35%，基础得分增加 15%。',
  infinite:'获得 60 技能急速，每成功入库一件宝物再增加 3。',
  punch:'每次命中都减少 1.25 秒下钩与召回冷却。',
  twin:'攻速增加 10%，每次出钩追加一支计 60% 分的副钩。',
  agile:'召回获得 175 技能急速，可更频繁地丢弃重物。',
  double:'暴击率增加 25%，暴击会再触发一次命中效果。',
  dance:'命中叠加移速，额外移速也会提升攻速。',
  multi:'每完成一档命中任务永久多发一支副钩，需求逐级递增。',
  triple:'朝正前方另外两件宝物发射副钩，各计 55% 分。',
  earth:'召回留下爆裂轨迹，0.75 秒后引爆沿途矿石赚分。'
}

export const ORE={
  gold: {r:28,value:11,speed:355,name:'金块'},
  ruby: {r:22,value:19,speed:465,name:'红宝石'},
  rock: {r:33,value:2,speed:176,name:'废石'},
  crown:{r:39,value:29,speed:250,name:'铂金矿'},
  koi:  {r:30,value:44,speed:435,name:'勘探器'}
}
export const RAIL=127
const LEFT=22, RIGHT=1178, BOTTOM=691, SWING=1.135
const {hypot,min,max,sin,cos,abs,round}=Math
const clamp=(x,a,b)=>min(b,max(a,x))
const perk=(p,k)=>p.augments?.includes(k)
const dist=(a,b)=>hypot(a.x-b.x,a.y-b.y)
const stashes=new WeakMap()

const reach=p=>460+(perk(p,'scope')?75:0)+(perk(p,'scope2')?150:0)
const grab=(p,q)=>(q.r+10)*(perk(p,'giant')?1.35:1)
const crit=p=>min(1,(perk(p,'crit')?.5:0)+['tempo','bracelet','glove','double'].filter(k=>perk(p,k)).length*.25)
const cartSpeed=(p,u)=>{
  const base=300+(perk(p,'leg')?50:0)
  return base*(1+(perk(p,'home')&&u.hitLock<=0?1:0)+u.shadow*.35+u.beat*.4+(u.excited>0?.35:0)+u.dance*.025)
}
function attackSpeed(p,u){
  return 1+(perk(p,'swift')?.6:0)+(perk(p,'twin')?.1:0)+(u.excited>0?.35:0)+(u.beat>0?.24:0)+u.tempo*.08+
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
function spawn(s,api,kind){
  const m=s.mine,list=m.ores,{rng}=api
  const r=ORE[kind].r
  let x,y
  for(let trial=0;trial<70;trial++){
    x=LEFT+r+18+rng()*(RIGHT-LEFT-r*2-36)
    y=RAIL+96+r+rng()*(BOTTOM-RAIL-118-2*r)
    if(kind==='crown')y=418+rng()*189
    if(kind==='rock')y=225+rng()*325
    y=min(y,RAIL+445+r)
    if(list.every(o=>hypot(o.x-x,o.y-y)>o.r+r+17-trial*.17)
       &&s.players.every(p=>p.hooks.every(h=>hypot(h.x-x,h.y-y)>r+47))){
      list.push({id:m.seq++,k:kind,x:round(x),y:round(y),r})
      return true
    }
  }
  return false
}
function addOre(s,api){
  const m=s.mine,n=m.count
  const count=k=>m.ores.filter(o=>o.k===k).length
  if(count('rock')<Math.floor(n*.20))return spawn(s,api,'rock')
  if(count('crown')<Math.floor(n*.14))return spawn(s,api,'crown')
  if(count('ruby')<Math.floor(n*(s.half===2?.34:.24)))return spawn(s,api,'ruby')
  return spawn(s,api,'gold')
}
function sway(p,b,t){
  const center=clamp((600-p.x)/550,-1,1)*.39
  p.angle=center+(SWING-abs(center))*sin(t*2.10+b.offset)
}

export function start(s,api){
  const track={crew:new Map(),nextKoi:s.half===2?1.5:3.5,nextSpawn:.22,turn:0}
  stashes.set(s,track)
  s.mine={ores:[],trails:[],seq:1,count:23+s.players.length*2}
  for(const [i,p] of s.players.entries()){
    const u={offset:api.rng()*Math.PI*2,dash:false,home:0,think:.12+api.rng()*.48,
      decision:.26+api.rng()*.55,turn:0,wait:0,shadow:0,beat:0,excited:0,hitLock:0,tempo:0,
      dance:0,hex:0,inferno:0,oil:[],crit:crit(p)}
    track.crew.set(p,u)
    const spot=s.half===2?s.players.length-i-1:i
    p.x=600+(spot-(s.players.length-1)/2)*min(111,880/max(1,s.players.length-1))
    u.home=p.x
    p.y=RAIL;p.vx=p.vy=0;p.hooks=[];p.fireCd=p.dashCd=0
    p.streak=0;p.casts=0;p.reach=reach(p);p.speed=1
    const first=(s.stage||s.half)===1
    for(const key of ['hauled','snatches','missions','progress'])p[key]=first?0:(p[key]||0)
    cooldowns(p,u);sway(p,u,0)
  }
  for(let i=0;i<s.mine.count;i++)addOre(s,api)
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
  if(perk(p,'typhoon')||perk(p,'triple')||perk(p,'twin')){
    const others=[]
    for(const o of m.ores){
      if(o.k==='rock'||dist(p,o)>p.reach+o.r)continue
      const a=Math.atan2(o.x-p.x,o.y-RAIL)
      const gap=abs(a-p.angle)
      if(gap>.16&&gap<.92)others.push({a,gap})
    }
    others.sort((a,b)=>a.gap-b.gap)
    let direction=p.angle>0?-1:1
    const assist=ratio=>{
      const q=others.shift()
      const n=p.hooks.length
      shot(q?.a??clamp(p.angle+.22*direction*Math.ceil(n/2),-1.28,1.28),ratio)
      direction*=-1
    }
    if(perk(p,'typhoon'))assist(.5)
    if(perk(p,'twin'))assist(.6)
    if(perk(p,'triple')){assist(.55);assist(.55)}
  }
  const missiles=perk(p,'light')&&p.casts%4===0?4:0
  const count=missiles+(perk(p,'multi')?p.missions:0)
  for(let i=0;i<count;i++){
    const a=p.angle+(i%2?1:-1)*(.22+.23*Math.floor(i/2))
    shot(clamp(a,-1.29,1.29),.45)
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
  if(perk(p,'earth'))s.mine.trails.push({id:muid(s),x:p.x,y:RAIL,ex:h.x,ey:h.y,time:.75,owner:p.id})
  if(perk(p,'shadow'))u.shadow=2
  api.fx('boom',h.x,h.y,p)
  p.streak=0;p.dashCd=p.dashMax;p.fireCd=min(.13,p.fireCd);p.hooks.length=0
}
function muid(s){return s.mine.seq++}
function explode(s,api){
  for(const trail of s.mine.trails){
    if(trail.time>0)continue
    const p=s.players.find(player=>player.id===trail.owner)
    if(!p)continue
    const dx=trail.ex-trail.x,dy=trail.ey-trail.y
    const length=dx*dx+dy*dy||1
    const critical=perk(p,'glove')&&api.rng()<crit(p)
    let score=0
    for(const q of s.mine.ores){
      const f=clamp(((q.x-trail.x)*dx+(q.y-trail.y)*dy)/length,0,1)
      if(hypot(trail.x+dx*f-q.x,trail.y+dy*f-q.y)>62+q.r)continue
      score+=ORE[q.k].value
      api.fx('hit',q.x,q.y,p,'震爆')
    }
    if(score)api.score(p,round(score*.62*(critical?1.75:1)))
    api.fx('boom',trail.ex,trail.ey,p)
  }
  s.mine.trails=s.mine.trails.filter(q=>q.time>0)
}

function collect(s,api,p,u,h){
  const o=h.cargo
  if(!o)return
  const rock=o.k==='rock'
  if(rock)p.streak=0
  else{
    p.hauled++;p.streak=min(5,p.streak+1)
    if(perk(p,'excite'))u.excited=4
  }
  const bonus=rock?0:(p.streak-1)*2
  const value=max(1,round((h.value+bonus)*h.ratio))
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
    area(s,api,p,h.x,h.y,132,.45*h.ratio,canCrit)
    api.fx('inferno',h.x,h.y,p)
  }
}
function catchOre(s,api,p,u,h,o){
  h.cargo=o;h.mode='reel';h.secure=perk(p,'giant')?.27:.2
  const critical=(h.ratio===1||perk(p,'glove'))&&api.rng()<u.crit
  const power=1+(perk(p,'power')?.20:0)+(perk(p,'giant')?.15:0)
  const ranged=perk(p,'far')?1+.65*clamp((h.d/p.reach-.30)/.64,0,1):1
  h.value=ORE[o.k].value*power*ranged*(critical?(perk(p,'bracelet')?2:1.75):1)+(h.boost?5:0)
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
function tryIntercept(s,api,p,u,h){
  let best=null
  for(const q of s.players){
    if(q===p)continue
    for(const f of q.hooks){
      if(!f.cargo||f.cargo.stolen||f.secure>0||f.y<RAIL+100||f.cargo.k==='rock')continue
      const d=dist(h,f)
      if(d<grab(p,f.cargo)&&(!best||best.d>d))best={q,f,d}
    }
  }
  if(!best)return false
  const {q,f}=best,cargo=f.cargo
  cargo.stolen=true;f.cargo=null;p.snatches++
  lose(stashes.get(s).crew.get(q),q)
  api.fx('hit',f.x,f.y,q,'被截胡')
  api.fx('steal',h.x,h.y,p,'截胡！')
  catchOre(s,api,p,u,h,cargo)
  return true
}
function cast(s,api,p,u,h,dt){
  const step=min(p.reach-h.d,708*Math.sqrt(p.speed)*dt)
  h.d+=step;h.x+=h.ux*step;h.y+=h.uy*step
  const edge=h.x<=LEFT||h.x>=RIGHT||h.y>=BOTTOM||h.d>=p.reach-.001
  if(edge){h.x=clamp(h.x,LEFT,RIGHT);h.y=min(h.y,BOTTOM)}
  if(tryIntercept(s,api,p,u,h))return
  const list=s.mine.ores
  let nearest=Infinity,k=-1
  for(let i=0;i<list.length;i++){
    const q=list[i],d=dist(h,q)
    if(d<=grab(p,q)&&d<nearest){nearest=d;k=i}
  }
  if(k>=0)catchOre(s,api,p,u,h,list.splice(k,1)[0])
  else if(edge)h.mode='reel'
}
function reel(s,api,p,u,h,dt){
  h.secure=max(0,(h.secure||0)-dt)
  const o=h.cargo,dx=p.x-h.x,dy=RAIL-h.y
  let speed=o?ORE[o.k].speed:1040
  if(o&&perk(p,'leg'))speed=(speed+465)/2
  const d=hypot(dx,dy)
  const amount=(speed*p.speed+max(0,dx/d*p.vx||0))*dt
  if(d<=amount+2){
    if(o)collect(s,api,p,u,h)
    else if(h.ratio===1)lose(u,p)
    h.done=true
  }else{h.x+=dx/d*amount;h.y+=dy/d*amount}
}

// Bots anticipate their next parking spot but still have to time a swing.
function bot(s,api,p,u,dt){
  const hard=s.difficulty==='hard',easy=s.difficulty==='easy'
  const m=s.mine
  u.think-=dt;u.decision-=dt;u.wait+=dt
  if(u.think<0){
    const occupied=x=>s.players.reduce((v,q)=>v+(q!==p&&abs(q.x-x)<100?1:0),0)
    let best=-Infinity,goal=u.home
    for(const q of m.ores){
      if(q.k==='rock')continue
      const v=ORE[q.k].value-dist(p,q)*.021-occupied(q.x)*4+api.rng()*8
      if(v>best){best=v;goal=q.x}
    }
    u.turn=clamp((goal*.71+u.home*.29-p.x)/160,-1,1)
    u.think=.38+api.rng()*.52
  }
  const controls={x:u.turn*(hard?.83:.65)}
  if(p.hooks.length){
    u.wait=0
    controls.dash=!p.dashCd&&p.hooks.every(h=>h.cargo&&h.cargo.k==='rock')&&api.rng()<(easy?.05:.32)
    return controls
  }
  if(u.decision>0)return controls
  u.decision=easy?.24:hard?.065:.135
  const a=p.angle+(api.rng()-.5)*(hard?.11:easy?.55:.28)
  const dx=sin(a),dy=cos(a)
  let minDepth=p.reach,chosen
  for(const q of m.ores){
    const x=q.x-p.x,y=q.y-RAIL,t=x*dx+y*dy
    if(t<=0||t>=minDepth||abs(x*dy-y*dx)>grab(p,q))continue
    minDepth=t;chosen=q
  }
  const desired=chosen&&chosen.k!=='rock'
  controls.fire=u.wait>(hard?.75:1.12)||(desired&&api.rng()<(hard?.97:easy?.50:.78))
  return controls
}
function refresh(s,api,dt){
  const priv=stashes.get(s),m=s.mine
  if(s.t>=priv.nextSpawn){
    priv.nextSpawn+=.22
    for(let j=0;j<4&&m.ores.length<m.count;j++)addOre(s,api)
  }
  if(s.t>=priv.nextKoi){
    priv.nextKoi+=s.half===2?5:7
    const dir=api.rng()<.5?1:-1,y=342+api.rng()*152
    m.ores.push({id:m.seq++,k:'koi',r:ORE.koi.r,x:dir>0?25:1175,y,base:y,dir})
    api.event('勘探器经过 · 价值 44 分')
  }
  for(let i=m.ores.length-1;i>=0;i--){
    const q=m.ores[i]
    if(q.k!=='koi')continue
    q.slow=max(0,(q.slow||0)-dt)
    q.x+=q.dir*(s.half===2?208:172)*dt*(q.slow?.5:1)
    q.y=q.base+sin((q.x+q.id)*.012)*72
    if(q.x<0||q.x>1200)m.ores.splice(i,1)
  }
  for(const trail of m.trails)trail.time-=dt
  explode(s,api)
}
export function tick(s,api,inputs,dt){
  const priv=stashes.get(s)
  refresh(s,api,dt)
  for(let i=0;i<s.players.length;i++){
    const p=s.players[(i+priv.turn)%s.players.length],u=priv.crew.get(p)
    const keys=p.bot?bot(s,api,p,u,dt):inputs[p.id]||{}
    for(const key of ['beat','shadow','excited','hitLock','hex','inferno'])u[key]=max(0,u[key]-dt)
    for(const burn of u.oil){
      burn.next-=dt
      if(burn.next<=1e-7){burn.left--;burn.next+=1;api.score(p,burn.points)}
    }
    if(u.oil.length)u.oil=u.oil.filter(b=>b.left>0)
    p.fireCd=max(0,p.fireCd-dt);p.dashCd=max(0,p.dashCd-dt)
    p.speed=attackSpeed(p,u);cooldowns(p,u)
    p.vx=clamp(Number.isFinite(keys.x)?keys.x:0,-1,1)*cartSpeed(p,u)
    p.x=clamp(p.x+p.vx*dt,65,1135)
    sway(p,u,s.t)
    if(keys.dash&&!u.dash&&p.hooks.length&&!p.dashCd)drop(s,api,p,u)
    else if(keys.fire&&!p.hooks.length&&!p.fireCd)launch(s,api,p,u)
    u.dash=!!keys.dash
    for(const h of p.hooks){
      if(h.mode==='cast')cast(s,api,p,u,h,dt)
      else reel(s,api,p,u,h,dt)
    }
    if(p.hooks.length)p.hooks=p.hooks.filter(h=>!h.done)
  }
  priv.turn++
}
export function hint(s,p){
  if(!p||!s.mine)return '左右移车 · 看准下钩'
  const hook=p.hooks?.find(h=>h.cargo)
  if(hook){
    const o=hook.cargo
    if(o.k==='rock')return p.dashCd>0?'废石 · 拖回得分':'废石很重 · 召回丢弃'
    return (o.stolen?'截胡成功':'吊起'+ORE[o.k].name)+' · '+max(1,round(hook.value*hook.ratio))+' 分'
  }
  if(perk(p,'multi')&&!p.hooks.length)return '副钩 +'+p.missions+' · 任务 '+p.progress+'/'+(4+3*p.missions)
  if(perk(p,'light')&&p.casts%4===3&&!p.hooks.length)return '下次出钩 · 追加四钩'
  if(p.streak>=2)return '连击 ×'+p.streak+' · 继续抓宝'
  if(p.hooks?.length)return '甩钩中 · 可召回'
  return '左右移车 · 看准下钩'
}
export function end(s,api){
  for(const p of s.players){p.hooks=[];p.vx=0}
}
export function summary(s,p) {
  return '入库 '+(p?.hauled||0)+' 件 · 截胡 '+(p?.snatches||0)+' 次'
}
