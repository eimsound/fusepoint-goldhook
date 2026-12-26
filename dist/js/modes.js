// One set of round rules powers practice, rooms and the bot tournament tests.
// All distances are world pixels. Clocks are simulation seconds.
import {SPECIAL,SPECIAL_MODES} from './expansion.js'
import {FESTIVAL,STEAL,beatName,canCut,rivalBall,stealTower,guardTower,repairTower,handTarget,stolen,deposit,REACH,MAGNET,BANK,expressRange,PARRY,canParry,passPossible,SPRINT,canSprint,RIBBON,TOWER,BOSS_CONTACT,VOTE_TIME,REVEAL_TIME,canRibbon,CORRECTION,returning,passTarget,pitchBounds,shotTarget,strikePoint,inspectTarget,squadGoal} from './classic/rules.js'
export const MODES = {
  ...SPECIAL_MODES,
  loot: {name:'年货夺金',duration:38,desc:FESTIVAL.loot.desc},
  bomb: {name:'烫手鞭炮',duration:38,desc:FESTIVAL.bomb.desc},
  ball: {name:'元宵足球',duration:40,desc:FESTIVAL.ball.desc},
  boss: {name:'年兽疑云',duration:42,desc:FESTIVAL.boss.desc},
  zone: {name:'炮塔争夺',duration:38,desc:FESTIVAL.zone.desc},
  race: {name:'花灯竞速',duration:36,desc:FESTIVAL.race.desc},
  rhythm: {name:'节拍擂台',duration:37,desc:FESTIVAL.rhythm.desc}
};

const TAU = 2 * Math.PI;
const min = Math.min, max = Math.max;
const clamp = (n,a,b) => max(a, min(b,n));
const dist = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);
const center = {x:600,y:360};
const teamName = ['红','蓝'];
const field = (x,y) => ({x:clamp(x,45,1155),y:clamp(y,45,675)});
const zone = (type,x,y,r,extra) => ({type,x,y,r,...extra});
const getPlayer = (s,id) => s.players.find(p=>p.id===id);
const inside = (p,z) => dist(p,z)<=z.r;
const at = (p,z) => ({ x:z.x, y:z.y, aimX:p.x, aimY:p.y });
const norm = (x,y) => {
  const d = Math.hypot(x,y)||1;
  return [x/d,y/d];
};
function move(p,x,y) {
  Object.assign(p,{x,y,vx:0,vy:0});
}
function nearest(arr,p,cost=q=>dist(q,p)) {
  let best=Infinity, chosen;
  for (const q of arr) {
    const c=cost(q);
    if(c<best) { best=c; chosen=q; }
  }
  return chosen;
}
function shuffled(array,api) {
  const a=array.slice();
  for(let i=a.length-1;i>0;i--) {
    const k=Math.floor(api.rng()*(i+1));
    [a[i],a[k]]=[a[k],a[i]];
  }
  return a;
}
// WeakMap keeps bot decisions and timers off the wire, especially spy deductions.
const privateState = new WeakMap();
function data(s) { return privateState.get(s); }
function local(s,p) { return data(s).personal.get(p); }
function danger(s,x,y,r,ttl) {
  s.zones.push(zone('warning',x,y,r,{time:ttl,duration:ttl,progress:0}));
}
function warnings(s,api,dt,power) {
  for(let i=s.zones.length-1;i>=0;i--){
    const z=s.zones[i];
    if(z.type!=='warning') continue;
    z.time-=dt;
    z.progress=clamp(1-z.time/z.duration,0,1);
    if(z.time>0) continue;
    Object.assign(api.fx('burst',z.x,z.y),{r:z.r,caller:z.caller});
    if(z.caller){
      const p=getPlayer(s,z.caller)
      if(p&&s.boss?.hp>0&&dist(s.boss,z)<s.boss.r+z.r){
        const m=data(s),duet=m.lastCaller!==p.id&&s.t-m.lastStrike<.55
        const dealt=hurtBoss(s,p,duet?4:3)
        m.lastCaller=p.id;m.lastStrike=s.t
        api.fx('score',z.x,z.y,p,(duet?'合奏 −':'雷中 −')+dealt)
      }
      s.zones.splice(i,1)
      continue
    }
    for(const p of s.players) if(inside(p,z) && !p.hop) {
      api.hit(null,p,'hazard',p.x-z.x,p.y-z.y,power);
    }
    s.zones.splice(i,1);
  }
}
function lineUp(s,p) {
  const {index:i,teamSize:n}=local(s,p),x=245+(i%2)*70;
  move(p,p.team?1200-x:x,360+(i-(n-1)/2)*104);
  p.angle=p.team?Math.PI:0;
}
function seatDuty(s,p) {
  const mates=s.players.filter(q=>q.team===p.team);
  return mates.find(q=>q.bot)||mates[0];
}
function makeTeams(s,api) {
  // Pair the players with similar match totals, alternating which team picks first.
  const order=shuffled(s.players,api).sort((a,b)=>b.points-a.points);
  const first=api.rng()<.5?0:1;
  const sizes=[0,0];
  order.forEach((p,i)=>{
    p.team=first ^ ((i+Math.floor(i/2))&1);
    sizes[p.team]++;
  });
  s.teams=[0,0];
  const m=data(s);
  m.minority=sizes[0]===sizes[1]?null:sizes[0]<sizes[1]?0:1;
  m.size=min(...sizes);
  const counts=[0,0];
  for(const p of s.players) {
    const i=counts[p.team]++;
    local(s,p).index=i;
    local(s,p).teamSize=sizes[p.team];
    lineUp(s,p);
    if (sizes[p.team]<sizes[1-p.team]) p.mult=m.size===1 && s.mode==='zone'?1.26:1.1;
  }
}

// Red envelopes. Depositing at five or ten units rewards a riskier route.
function scatter(s,api,rich=false) {
  // Keep the visible choices separate. A later magnet may still sweep
  // several packets together, but a fresh drop never hides another one.
  for(let i=0;i<32;i++) {
    const q=api.point()
    if(dist(q,s.zones[0])<=160||s.players.some(p=>dist(p,q)<=70)||s.items.some(o=>dist(o,q)<42))continue
    api.item(q.x,q.y,'coin',rich || api.rng()<.105?3:1,22)
    return
  }
}
function startLoot(s,api) {
  const m=data(s);
  m.side=api.rng()<.5?-1:1;
  m.offset=api.rng()*TAU;
  m.nextDrop=.4;
  m.bonus=7;
  s.zones.push(zone('bank',600,360,90));
  for(const p of s.players){p.bag=0;p.magnet=0}
  for(let i=0;i<9+3*s.players.length;i++) scatter(s,api);
}
const bankAt=(side,t)=>({x:600+Math.sin(t*.39)*222*side,y:360+Math.sin(t*.76)*125})
function tickLoot(s,api,dt) {
  const m=data(s),z=s.zones[0];
  Object.assign(z,bankAt(m.side,s.t))
  z.next=bankAt(m.side,s.t+BANK.lead)
  // Pick one magnet from the original positions before moving a packet.
  // Equal pulls cancel, so a contested item never favours the last seat.
  const magnets=s.players.filter(p=>p.magnet>0)
  for(const p of magnets)p.magnet=max(0,p.magnet-dt)
  if(magnets.length)for(const q of s.items){
    let winner,best=Infinity
    for(const p of magnets){
      const d=dist(p,q)
      if(d<best){best=d;winner=p}
      else if(d===best)winner=null
    }
    if(!winner||best>MAGNET.reach||best<1)continue
    const f=min(1,dt*540/best)
    q.x+=(winner.x-q.x)*f;q.y+=(winner.y-q.y)*f
  }
  for(const p of s.players) if(p.bag>0) {
    const direct=inside(p,z)
    if(!direct&&!(p.magnet>MAGNET.unguarded&&expressRange(p,z)))continue
    const n=p.bag,paid=deposit(n)
    api.score(p,paid)
    // A packet pickup changes the bag only. This is the single receipt
    // for a deposit and its bundle bonus, even if a player crossed two thresholds.
    p.receipt={n,paid,extra:paid-2*n,remote:!direct,until:s.t+1.25}
    Object.assign(s.events.at(-1),{bank:true,remote:!direct})
    if(n>=10) api.event(p.name+' 存入 '+n+' 个红包',p);
    p.bag=0;
    local(s,p).deposit=false;
  }
  if(s.t>=m.nextDrop) {
    m.nextDrop=s.t+1/(1+s.players.length*.56);
    if(s.items.length<20+s.players.length*4) scatter(s,api);
  }
  if(s.t>=m.bonus) {
    m.bonus+=9;
    const n=3+Math.floor(s.players.length/3);
    const a=m.offset+=1.7;
    for(let i=0;i<n;i++) {
      const q=field(600+Math.cos(a+TAU*i/n)*452,360+Math.sin(a+TAU*i/n)*271);
      api.item(q.x,q.y,'coin',3,9);
    }
    api.event('金元宝落在外圈');
  }
}
function hitLoot(s,api,a,v,type) {
  if(!v.bag) return;
  if(type==='dash') {
    const n=local(s,v).loss??stolen(v.bag);
    v.bag-=n; a.bag+=n;
    const take=api.fx('score',a.x,a.y,a,'抢到 '+n)
    take.from=v.id;take.duel='从 '+v.name+' 那儿掏到 '+n+' 包'
    api.fx('score',v.x,v.y,v,'丢了 '+n+' 包').duel=a.name+' 掏走了 '+n+' 包'
  } else if(type==='fire') {
    const angle=api.rng()*TAU;
    const q=field(v.x+Math.cos(angle)*76,v.y+Math.sin(angle)*76);
    api.item(q.x,q.y,'coin',1,12);
    v.bag--;
  }
}
// All pockets still contain their starting amounts when these hands meet.
// A packet just taken from a third player can't be stolen again this tick.
function grabBags(s,api,hands){
  const bids=[]
  for(const [p,q] of hands){
    if(hands.some(([a,b])=>a===q&&b===p)){
      api.fx('score',p.x,p.y,p,'两手空空')
    }else if(!q.bag){
      p.dashCd=.6;api.fx('score',p.x,p.y,p,'空口袋！')
    }else if(q.magnet>MAGNET.unguarded){
      api.fx('shield',q.x,q.y,q,'护住了！').duel='挡住了 '+p.name+' 的掏包'
      api.fx('score',p.x,p.y,p,'扑空！').duel=q.name+' 护住了红包'
    }else bids.push({p,q,d:dist(p,q),n:stolen(q.bag)})
  }
  for(const {p,q,d,n} of bids){
    if(bids.some(b=>b.p!==p&&b.q===q&&b.d<=d+.001)){
      p.dashCd=.6;api.fx('score',p.x,p.y,p,'扑空！')
      continue
    }
    local(s,q).loss=n
    api.hit(p,q,'dash',q.x-p.x,q.y-p.y,55)
    delete local(s,q).loss
  }
}
function lootTarget(s,api,p) {
  const u=local(s,p);
  const z=s.zones[0], role=u.style%3;
  if (p.bag>=5+u.style%3 || (p.bag>=2 && dist(z,p)<130) || s.left<3.7) u.deposit=true;
  if(!p.bag) u.deposit=false;
  const scoop=s.items.some(q=>dist(q,p)<158)
  if(u.deposit){
    const to=dist(z,p)>165&&z.next?z.next:z
    return {x:to.x,y:to.y,fire:expressRange(p,z)||p.bag<5&&scoop}
  }
  const coin=nearest(s.items,p,q=>q.type==='coin'?dist(q,p)/(q.value**.58):Infinity);
  const rich=nearest(s.players,p,q=>q!==p && q.bag>=10?dist(q,p)-q.bag*4:Infinity);
  const foe=nearest(s.players,p,q=>q!==p && q.bag>1?dist(q,p)-(role===1?q.bag*6:0):Infinity);
  if(role===2 && rich && dist(rich,p)<210 && p.dashCd<.25) return {...at(rich,rich),dash:true};
  if (foe && dist(foe,p)<140 && p.dashCd<.25 && (role!==0 || !coin || foe.bag>=8)) {
    return {...at(foe,foe),dash:true};
  }
  return coin?{x:coin.x,y:coin.y,fire:scoop}:z;
}

// The action phase has already advanced s.t, but tickBomb still has to
// burn this frame of fuse. Decide once per lock, before the room rounds
// the three timers independently for each client.
function lockPass(s,delay,elapsed=0){
  s.passLock=data(s).passAfter=s.t+delay
  s.canHandoff=s.fuse-elapsed+1e-6>=delay
}
// A countdown makes early handoffs safe, late ones powerful. No one sits out.
function lightFuse(s,api,previous) {
  const m=data(s);
  let pool=s.players.filter(p=>p.id!==previous && !(m.splash||[]).includes(p.id));
  if(!pool.length) pool=s.players.filter(p=>p.id!==previous);
  if(!pool.length) pool=s.players;
  // Two-player rounds hand the next cracker back to the person who just blew up,
  // so a clean last-second pass cannot farm the same rival forever.
  // An opening tie is a draw from the whole roster, not always seat zero.
  const high=max(...pool.map(p=>p.score))
  const top=pool.filter(p=>p.score===high)
  const next=s.players.length===2&&previous?getPlayer(s,previous)||api.pick(pool)
    :api.pick(api.rng()<.55?top:pool)
  s.sprintUsed=false
  s.holder=next.id;
  const remaining=s.phase==='intro'?MODES.bomb.duration:s.left;
  s.fuse=min(remaining-.15,3+api.rng()*4);
  lockPass(s,.35)
  m.thrower=null;
  m.splash=null;
  s.thrower=null;
  next.mult=1.12;
}
function startBomb(s,api) {
  data(s).reward=1;
  data(s).wind=api.rng()*TAU;
  s.zones.push(zone('safe',600,360,384));
  for(const p of s.players){p.parry=0;p.sprint=0}
  lightFuse(s,api);
}
function hitBomb(s,api,a,v,type,elapsed=0) {
  const m=data(s);
  if(a.id!==s.holder||type==='pet'||!passPossible(s)||s.t<m.passAfter)return
  if(s.players.length>=3 && m.thrower===v.id) return;
  if(v.parry>0){
    v.parry=0;lockPass(s,.48,elapsed)
    api.fx('shield',v.x,v.y,v).parried=true;api.score(v,2)
    api.event(v.name+' 把鞭炮拍回去了！',v)
    return
  }
  m.thrower=a.id;s.thrower=a.id;lockPass(s,.62,elapsed)
  m.latePass=s.fuse<1.5;
  a.mult=1;a.sprint=0;v.mult=1.12;
  s.holder=v.id;
  api.fx('score',v.x,v.y,v,'接棒');
}
function tickBomb(s,api,dt) {
  const z=s.zones[0], m=data(s), f=clamp(s.t/MODES.bomb.duration,0,1);
  for(const p of s.players){
    p.parry=max(0,p.parry-dt);p.sprint=max(0,p.sprint-dt)
    if(s.holder===p.id)p.mult=p.sprint>0?SPRINT.speed:1.12
  }
  z.r=388-233*f;
  z.x=600+Math.sin(s.t*.33+m.wind)*174*f;
  z.y=360+Math.sin(s.t*.53+m.wind)*114*f;
  s.passLock=m.passAfter; s.thrower=m.thrower;
  // Pay the safe circle at its actual one-second boundaries. Relighting
  // must not defer the previous second's award to a new group of players.
  if(s.t+1e-6>=m.reward){
    m.reward++
    for(const p of s.players)if(inside(p,z)&&p.id!==s.holder)p.score++
  }
  if(!s.holder){
    if(m.relight&&s.t>=m.relight&&s.left>1.2)lightFuse(s,api,m.boom)
    return
  }
  s.fuse=max(0,s.fuse-dt);
  if(s.fuse>0) return;
  const carrier=getPlayer(s,s.holder);
  const passer=getPlayer(s,m.thrower);
  if(!carrier) return;
  const victims=[];
  for (const p of s.players) {
    if(dist(carrier,p)<=REACH.blast) {
      victims.push(p);
      api.hit(null,p,'hazard',p.x-carrier.x,p.y-carrier.y,186);
      api.score(p,p===carrier?-6:-3);
    } else if(inside(p,z)) api.score(p,4);
  }
  if(passer && !victims.includes(passer)) api.score(passer,m.latePass?6:3);
  api.fx('burst',carrier.x,carrier.y).r=REACH.blast;
  api.event(carrier.name+' 引爆鞭炮'+(victims.length>1?' · 波及 '+(victims.length-1)+' 人':''),carrier);
  carrier.mult=1;carrier.sprint=0;
  m.splash=victims.map(p=>p.id); m.boom=carrier.id; m.relight=s.t+1.2; m.latePass=false;
  s.holder=null;s.canHandoff=false;s.thrower=m.thrower=null;s.passLock=m.passAfter=0;
}
function bombTarget(s,api,p) {
  const z=s.zones[0], carrier=getPlayer(s,s.holder), state=data(s);
  if(!carrier) return z;
  if(carrier===p) {
    const q=nearest(s.players,p,o=>o===p||(s.players.length>=3&&o.id===state.thrower)?Infinity:dist(p,o));
    if(!q) return z;
    return {...at(q,q),fire:dist(q,p)<160,dash:canSprint(s,p)&&dist(q,p)>REACH.bomb};
  }
  const m=local(s,p), a=m.style*2.4+Math.cos(s.t*.5+m.style)*.52;
  let x=z.x+Math.cos(a)*z.r*.65;
  let y=z.y+Math.sin(a)*min(215,z.r*.65);
  const d=dist(p,carrier);
  if(d<212) {
    const [nx,ny]=norm(p.x-carrier.x,p.y-carrier.y);
    x=p.x+nx*242; y=p.y+ny*242;
    const len=dist({x,y},z);
    if(len>z.r && s.fuse>1.4) {
      x=z.x+(x-z.x)*z.r*.88/len;
      y=z.y+(y-z.y)*z.r*.88/len;
    }
  }
  return { ...field(x,y),aimX:carrier.x,aimY:carrier.y,dash:d<175&&api.rng()<(s.difficulty==='hard'?.55:.26) };
}

// One steal every few seconds and a protected touch leave room for a shot.
// Full rooms aim at wider bowls, or ten defenders would seal the goal line.
export const BALL={cut:STEAL,guard:1.1,receive:.48,extra:12,bowl:[109,109,109,109,104,118,122,130,138,146,152]}
// Giant tangyuan football. A kick has a minimum impulse for mobile players.
// Last two different touches award a scorer and an assist, excluding own goals.
function startBall(s,api) {
  makeTeams(s,api);
  const m=data(s);
  // For odd rooms, shrink the short-handed goal and increase its target.
  const bias=m.minority===null?0:m.size===2?37:m.size===1?26:14;
  const wide=BALL.bowl[Math.min(BALL.bowl.length-1,s.players.length)]
  const radius=team=>wide+(team===m.minority?-bias:bias);
  s.zones.push(zone('goal',68,360,radius(0),{team:0}),zone('goal',1132,360,radius(1),{team:1}));
  s.ball={...center,r:34,vx:0,vy:0,last:null};
  data(s).kickoff=0;
  for(const p of s.players)p.charge=p.cut=0
}
function clearPass(s){
  data(s).pass=null
  delete s.ball.passTo;delete s.ball.receiveBy
}
function restartBall(s,delay){
  const m=data(s),b=s.ball
  m.assist=b.last=null;m.kickoff=s.t+delay;b.restartAt=m.kickoff
  clearPass(s);delete b.trapUntil;b.vx=b.vy=0
  for(const p of s.players){
    lineUp(s,p)
    p.vx=p.vy=p.charge=p._.mx=p._.my=0
    local(s,p).touch=0
  }
}
const kickFactor=(m,p)=>(p.cards.includes('power')?1.12:1)*(p.team===m.minority&&m.size===2?1.23:1)
// On a rail, roll the ball around the player's foot to the nearest legal
// side. Merely clamping the centre embeds the ball inside a player's body.
function trap(b,p,dx=b.x-p.x,dy=b.y-p.y){
  const angle=dx||dy?Math.atan2(dy,dx):p.angle
  const turn=dx*p.vy-dy*p.vx<0?-1:1
  for(let i=0;i<=24;i++){
    const a=angle+turn*(i%2?1:-1)*Math.ceil(i/2)*Math.PI/12
    b.x=p.x+Math.cos(a)*55;b.y=p.y+Math.sin(a)*55
    if(!pitchBounds(b,b.r)||dist(b,p)>=53)break
  }
}
function kick(s,api,p,x,y,force) {
  const b=s.ball, m=data(s);
  if(s.t<m.kickoff) return;
  const [nx,ny]=norm(x,y);
  const factor=kickFactor(m,p)
  b.vx=b.vx*.32+nx*force*factor;
  b.vy=b.vy*.32+ny*force*factor;
  if(p.id!==b.last) {
    const from=getPlayer(s,b.last)
    if(m.pass===b.last&&from?.team===p.team&&s.t<m.passUntil){
      api.score(from,2);api.score(p,1);api.fx('score',p.x,p.y,p,'好传！')
    }
    clearPass(s);m.assist=b.last; b.last=p.id;
  }
  const u=local(s,p);
  if(s.t>=(u.dribble||0)) {
    p.score++; u.dribble=s.t+1.8;
  }
}
// Settle the last tick first: a buzzer beater wins, a late equalizer earns overtime.
function tickBall(s,api,dt) {
  rollBall(s,api,dt);
  const b=s.ball
  if(!s.golden&&s.left<=1e-6&&s.teams[0]===s.teams[1]){
    s.golden=true;s.left=BALL.extra
    move(b,600,360);restartBall(s,1.1)
    api.event('平局！金球决胜，先进先赢')
  }
}
function receiveBall(s,api,p){
  const b=s.ball
  kick(s,api,p,0,0,0)
  b.vx=b.vy=0;b.trapUntil=s.t+BALL.receive
  local(s,p).touch=0
}
function deflectBall(s,api,p,nx,ny){
  const b=s.ball,incoming=-(b.vx*nx+b.vy*ny)
  const intention=clamp((p.vx*nx+p.vy*ny)/205,0,1)
  if(dist(p,b)<53)trap(b,p,nx,ny)
  if(incoming>450&&getPlayer(s,b.last)?.team!==p.team)api.fx('shield',b.x,b.y,p)
  // A fast shot must leave the blocking foot, even when the keeper is
  // still. At least a quarter of its normal speed rebounds into play.
  kick(s,api,p,nx,ny,max(298+intention*167,incoming*.57/kickFactor(data(s),p)))
  local(s,p).touch=s.t+.22
}
// A full-power shot travels over a body radius per frame. Resolve the
// first contact along its path, including on the frame it was kicked.
function fastContact(s,b,dt){
  const dx=b.vx*dt,dy=b.vy*dt,length=dx*dx+dy*dy
  let time=Infinity,hit
  const test=(q,r)=>{
    const x=b.x-q.x,y=b.y-q.y,c=x*x+y*y-r*r,d=x*dx+y*dy
    if(d>=0&&!(c<=0&&(q.type==='goal'||q.id===b.passTo)))return
    const delta=d*d-length*c
    if(delta<0)return
    const t=max(0,(-d-Math.sqrt(delta))/length)
    if(t<=1&&t<time){time=t;hit=q}
  }
  for(const g of s.zones)test(g,g.r)
  for(const p of s.players)if(!(s.t<local(s,p).touch))test(p,p.id===b.passTo?70:b.r+24)
  if(hit){b.x+=dx*time;b.y+=dy*time}
  return hit
}
function travelBall(s,api,dt){
  const b=s.ball,m=data(s)
  if(b.passTo!=null&&(s.t>b.receiveBy||m.pass!==b.last||!getPlayer(s,b.passTo)))clearPass(s)
  const drag=Math.pow(.52,dt)
  b.vx*=drag;b.vy*=drag
  if(!(s.t<b.trapUntil)&&Math.hypot(b.vx,b.vy)>=450){
    const hit=fastContact(s,b,dt)
    if(hit){
      if(hit.type==='goal')return hit
      if(hit.id===b.passTo){receiveBall(s,api,hit);trap(b,hit)}
      else{
        const [nx,ny]=norm(b.x-hit.x,b.y-hit.y)
        deflectBall(s,api,hit,nx,ny)
      }
      pitchBounds(b,b.r,true)
      return
    }
  }
  b.x+=b.vx*dt; b.y+=b.vy*dt;
  pitchBounds(b,b.r,true)
  // A real pass is caught at the receiver's feet, not immediately
  // rebounded in a random direction by the passive collision below.
  if(b.passTo!=null){
    const q=getPlayer(s,b.passTo)
    if(dist(q,b)<70&&!s.players.some(r=>r.team!==q.team&&dist(r,b)<min(dist(q,b),b.r+24)))receiveBall(s,api,q)
  }
  for(const p of s.players) {
    if(m.boot===s.t)break
    const d=dist(p,b), u=local(s,p), guard=s.t<b.trapUntil;
    // A body check must not shake the ball loose from a guarded thief.
    if(d>=(guard?107:b.r+24) || s.t<(u.touch||0)||guard&&b.last!==p.id) continue;
    // Soft contact while both bodies are nearly still is a trap. Without it,
    // the minimum running impulse can kick the ball away before a tap arrives.
    const speed=Math.hypot(b.vx,b.vy)
    if(!guard&&!p.charge&&speed<75&&Math.hypot(p.vx,p.vy)<75){
      b.vx=b.vy=0
      continue
    }
    if(guard||p.charge>0&&speed<450){
      trap(b,p);b.vx=p.vx;b.vy=p.vy
      continue
    }
    const [nx,ny]=norm(b.x-p.x,b.y-p.y);
    if((b.vx-p.vx)*nx+(b.vy-p.vy)*ny>50) continue;
    deflectBall(s,api,p,nx,ny)
  }
}
function rollBall(s,api,dt) {
  const b=s.ball, m=data(s);
  if(s.t<m.kickoff) return;
  const net=travelBall(s,api,dt)||s.zones.find(g=>inside(b,g));
  if(net) {
    const winning=1-net.team;
    const scorer=getPlayer(s,b.last),assist=scorer?.team===winning?getPlayer(s,m.assist):null
    if(scorer?.team===winning) api.goal?.(scorer);
    s.teams[winning]++;
    for(const p of s.players) if(p.team===winning) {
      api.score(p,18+(p===scorer?5:p===assist?3:0));
    }
    api.fx('burst',b.x,b.y);
    api.event(scorer&&scorer.team!==winning?scorer.name+' 乌龙！ '+s.teams.join(' : '):(scorer?.team===winning?scorer.name:teamName[winning]+'队')+' 进球！ '+s.teams.join(' : '));
    move(b,600,360+(api.rng()-.5)*172);
    restartBall(s,.78);
    s.shots.length=0;
    // The golden goal is the last kick. Leave a breath for the cheer.
    if(s.golden){m.kickoff=Infinity;delete b.restartAt;s.left=min(s.left,1.5)}
  }
}
function ballTarget(s,api,p) {
  const b=s.ball, goal=s.zones[1-p.team], u=local(s,p);
  const dir=p.team?-1:1, d=dist(p,b);
  const [nx,ny]=norm(goal.x-b.x,goal.y-b.y);
  const aligned=(b.x-p.x)*nx+(b.y-p.y)*ny>max(.6*d,0);
  const goalie=(u.teamSize>=3 || (s.players.length===5 && u.teamSize===2)) && seatDuty(s,p)===p;
  const offside=(b.x-p.x)*dir<-15;
  const defend=goalie && (b.x-600)*dir>-70;
  // In a full team one or two strikers contest the ball. Everyone else
  // offers a passing lane instead of forming a stationary scrum.
  if(!goalie&&u.teamSize>=3&&p.id!==b.passTo&&!(p.id===b.last&&s.t<b.trapUntil)){
    const keeper=seatDuty(s,p)
    const closer=s.players.filter(q=>q.team===p.team&&q!==keeper&&q!==p&&dist(q,b)<d-8).length
    const wing=closer-(u.teamSize===5?1:0)
    if(wing>0){
      const side=wing===1?-1:1
      const where=field(b.x+dir*(wing===1?209:165),360+side*179+(b.y-360)*.35)
      return {...where,aimX:b.x,aimY:b.y}
    }
  }
  let target;
  if(defend) {
    target={x:p.team?978:222,y:360+(b.y-360)*.55};
  } else if(offside && d<209) {
    const side=Math.sign(p.y-b.y)||1;
    target=field(b.x-135*dir,b.y+side*104);
  } else if(d>150 || !aligned) {
    const wing=u.index%3-1;
    target=field(b.x+b.vx*.16-nx*103,b.y+b.vy*.16-ny*103+wing*min(65,d*.13));
  } else {
    target=field(b.x+nx*85,b.y+ny*85);
  }
  const pass=aligned&&d<90&&s.players.some(q=>q!==p&&q.team===p.team&&(q.x-p.x)*dir>145)&&api.rng()<.26
  const cut=canCut(s,p)&&p.dashCd<=0&&(goalie||api.rng()<.36)
  const aim=d<140&&aligned?shotTarget(s,p):goal
  return {...target,aimX:aim.x,aimY:aim.y,fire:!cut&&!pass&&aligned&&d<110&&p.charge<(s.t<b.trapUntil?.85:.5),dash:pass||cut};
}

// The monster is a public target. A traitor can secretly trade damage for healing.
// Medicine can rub off on a bystander. A single flash is inconclusive.
function startBoss(s,api) {
  const n=s.players.length, m=data(s);
  s.spy=n>=4?api.pick(s.players).id:null;
  const fighters=n-(s.spy?1:0);
  // Account for previously drafted damage cards without cancelling their advantage.
  const gear=s.players.reduce((n,p)=>n+(p.cards.includes('rapid')?12:0),0);
  const challenge=s.spy?(s.difficulty==='easy'?55:s.difficulty==='hard'?86:78)
    :(s.difficulty==='easy'?34:s.difficulty==='hard'?48:41);
  const hp=(s.spy?challenge:challenge+6)*fighters+gear;
  m.gearBonus=Math.round(.74*gear/fighters);
  m.telegraph=1.4; m.phase=api.rng()*TAU;
  s.boss={x:600,y:360+126*Math.sin(m.phase),r:73,hp,maxHp:hp};
  s.voteTime=false; s.reveal=false;
  for (const p of s.players) {
    p.vote=null; p.suspect=0;
    Object.assign(local(s,p),{clues:new Map(),notes:[]})
  }
}
function hurtBoss(s,p,amount) {
  const b=s.boss;
  if(!b || b.hp<=0 || !p || s.voteTime)return 0
  const dealt=min(b.hp,amount)
  b.hp-=dealt;p.score+=dealt
  return dealt
}
function hitBoss(s,api,a,v,type) {
  if(type==='pet' || s.reveal) return;
  if(s.voteTime) {
    if(a.vote!==v.id) {
      a.vote=v.id;
      api.fx('score',a.x,a.y,a,'投票');
    }
    return;
  }
  const b=s.boss;
  if(!b || b.hp<=0) return;
  const u=local(s,a)
  if(a.id!==s.spy||b.hp>=b.maxHp||s.t<(u.nextFriendly||0))return
  u.nextFriendly=s.t+.42
  const heal=min(b.maxHp-b.hp,type==='dash'?4:2)
  b.hp+=heal
  u.sabotage=(u.sabotage||0)+1
  a.score+=min(u.sabotage%3===0?1:2,heal)
  api.fx('score',b.x,b.y-65,undefined,'回血 +'+heal)
  // The endpoints have no public direction. Both the spy and the cover
  // contact are mixed with at least one bystander. A closer approach in
  // a crowded room broadens the cloud, making position a real decision.
  const middle={x:(a.x+v.x)/2,y:(a.y+v.y)/2}
  const nearby=s.players.filter(p=>p!==a&&p!==v).sort((p,q)=>dist(p,middle)-dist(q,middle))
  const cover=dist(a,v)<115&&s.players.length>=6?2:1
  const group=s.players.filter(p=>p===a||p===v||nearby.indexOf(p)<cover)
  const cloud={names:group.map(q=>q.id)}
  for(const q of group){
    q.suspect=1.8;local(s,q).cloud=cloud
    for(const observer of s.players)if(observer.bot&&observer!==q&&dist(observer,q)<192){
      const seen=local(s,observer).clues
      seen.set(q.id,(seen.get(q.id)||0)+1)
    }
  }
  u.notice='偷补 +'+heal
  u.noticeUntil=s.t+1.3
}

function inspectMist(s,p,fresh){
  const u=local(s,p),q=inspectTarget(s,p)
  const cloud=q?.suspect>0?local(s,q).cloud:null
  if(!cloud||u.notes.at(-1)===cloud){
    if(!fresh)return
    u.notice=cloud?'已查过':'无药雾'
    u.noticeUntil=s.t+.72;p.dashCd=.45
    return
  }
  // The notebook lives per viewer. A receipt is worth points only once.
  p.dashCd=p.dashMax;p.score+=3
  u.notes.push(cloud)
  if(u.notes.length>2)u.notes.shift()
  for(const id of cloud.names)if(id!==p.id)u.clues.set(id,(u.clues.get(id)||0)+2)
  u.notice='照妖 +3'
  u.noticeUntil=s.t+1.3
}

export function bossView(s,viewerId,state){
  const masked=!!s.spy&&!s.reveal
  if(masked&&viewerId!==s.spy)state.spy=null
  state.players=s.players.map(p=>{
    const visible={...p}
    delete visible.clue
    if(masked&&p.id!==viewerId){
      // A score tick or the one fresh cooldown would identify the healer.
      visible.score=0;visible.dashCd=0;visible.vote=null
      if(s.voteTime)visible.angle=Math.PI/2
    }
    return visible
  })
  if(!masked)return
  state.events=s.events.filter(e=>e.pid===viewerId||e.type!=='score'||!e.pid||!(/^(?:[+]\d+|投票)$/.test(e.text)))
  const player=getPlayer(s,viewerId)
  if(!player)return
  const u=local(s,player)
  state.samples=u.notes.map(c=>c.names)
  if(!s.voteTime&&s.t<u.noticeUntil)state.finding=u.notice
}
function revealVote(s,api) {
  if(s.reveal) return;
  s.reveal=true; s.voteTime=false;
  const totals=new Map(s.players.map(p=>[p.id,0]));
  for(const p of s.players) if(totals.has(p.vote)) totals.set(p.vote,totals.get(p.vote)+1);
  const best=max(...totals.values());
  const top=s.players.filter(p=>totals.get(p.id)===best);
  s.caught=top.length===1 && top[0].id===s.spy;
  const spy=getPlayer(s,s.spy);
  for(const p of s.players) {
    if (p===spy) {
      if(!s.caught&&local(s,p).sabotage)api.score(p,22+min(6,local(s,p).sabotage||0)*8);
    } else {
      const bonus=(s.caught?10:0)+(p.vote===s.spy?6:0);
      if(bonus) api.score(p,bonus);
    }
  }
  api.event('内鬼 '+spy.name+(s.caught?' 被揪出':' 成功逃脱'),spy);
}
function tickBoss(s,api,dt) {
  const b=s.boss,m=data(s);
  for(const p of s.players) p.suspect=max(0,p.suspect-dt);
  if(s.reveal) return;
  if(s.voteTime) {
    if(s.left<REVEAL_TIME) revealVote(s,api);
    return;
  }
  if(!b) return;
  const deadline=s.left<=(s.spy?VOTE_TIME:0)+1e-6
  // A bolt reaching the floor on the last combat frame still counts.
  // Resolve it before clearing the arena, and never start another windup.
  if(b.hp>0){
    b.x=600+205*Math.sin(s.t*.66)
    b.y=360+126*Math.sin(s.t*1.03+m.phase)
    warnings(s,api,dt,170)
  }
  if(b.hp<=0||deadline) {
    const won=b.hp<=0;
    s.bossWon=won;
    s.zones.length=0; s.shots.length=0;
    s.boss=null;
    if(won) {
      api.fx('burst',b.x,b.y);
      // Delay the victory award until ballots are public.
      m.teamBonus=14;
    } else if(s.spy) {
      // Don't mark the traitor with an identifying score popup.
      m.spyBonus=16;
    }
    if(s.spy) {
      s.voteTime=true; s.left=min(s.left,VOTE_TIME);
      for(const p of s.players){p.fireCd=0;p._.brain.think=0}
      api.event((won?'年兽已击败':'年兽逃脱')+' · 点名字投票');
    } else {
      s.left=min(s.left,1);
      api.event(won?'年兽已击败':'年兽逃脱');
    }
    return;
  }
  const phase=b.hp/b.maxHp<.45;
  for(const p of s.players) {
    const u=local(s,p);
    if(dist(p,b)>b.r+BOSS_CONTACT) continue;
    if(s.t>=(u.bounce||0)) {
      api.hit(null,p,'hazard',p.x-b.x,p.y-b.y,103); u.bounce=s.t+.75;
    }
  }
  if(s.t>=m.telegraph) {
    const targets=shuffled(s.players,api).slice(0,max(1,Math.ceil(s.players.length*.45)));
    for(const p of targets) danger(s,p.x,p.y,phase?118:104,phase ? .94 : 1.21);
    m.telegraph+=phase?1.96:2.62;
  }
}
function bossTarget(s,api,p) {
  const b=s.boss, u=local(s,p);
  if(s.reveal || (!b && !s.voteTime)) return {...center,fire:false,dash:false};
  if(s.voteTime) {
    if(!u.accuse) {
      const rivals=s.players.filter(q=>q!==p);
      const noise=s.difficulty==='easy'?14:s.difficulty==='hard'?6:10;
      u.accuse=nearest(rivals,p,q=>-(u.clues.get(q.id)||0)+api.rng()*noise);
    }
    const q=u.accuse;
    return {...at(q,p),fire:p.vote!==q.id,dash:false,accuse:s.players.indexOf(q)};
  }
  const angle=u.style*2.4+s.t*.33;
  let target=field(b.x+Math.cos(angle)*254,b.y+Math.sin(angle)*220);
  const threat=nearest(s.zones,p,z=>z.caller?Infinity:dist(p,z)-z.r);
  if(threat && dist(p,threat)<threat.r+12) {
    const dx=p.x-threat.x,dy=p.y-threat.y;
    const [nx,ny]=norm(dx||Math.cos(angle),dy||Math.sin(angle));
    target=field(threat.x+nx*(threat.r+81),threat.y+ny*(threat.r+81));
  }
  if(p.id===s.spy && b.hp<b.maxHp-3 && api.rng()<.78) {
    const q=nearest(s.players,p,q=>q===p?Infinity:dist(p,q));
    if(q)return {...at(q,q),fire:s.t%3>1,dash:dist(p,q)<112||dist(p,q)<185&&s.t%4<.5};
  }
  return {...at(b,target),fire:true,dash:s.players.length<4?!!threat&&dist(p,threat)<175:s.players.some(q=>q.suspect>0&&dist(p,q)<195)};
}

export function startMode(s,api) {
  for(const k of ['squads','teams','ball','golden','holder','fuse','boss','spy','voteTime','reveal','caught','bossWon','beat','thrower','passLock','canHandoff','sprintUsed']) delete s[k];
  s.zones=[];
  privateState.set(s,{personal:new Map(s.players.map((p,i)=>[p,{style:i}]))});
  switch(s.mode) {
    case 'loot': return startLoot(s,api);
    case 'bomb': return startBomb(s,api);
    case 'ball': return startBall(s,api);
    case 'boss': return startBoss(s,api);
    case 'zone': return startZone(s,api);
    case 'race': return startRace(s,api);
    case 'rhythm': return startRhythm(s,api);
  }
}
// Settle a contested ball before either striker can release. The closest
// defender gets one short protected touch, then normal ball physics resume.
function cutBall(s,api,commands){
  const b=s.ball,m=data(s)
  if(s.t<m.kickoff||s.t<b.trapUntil)return
  const eligible=s.players.filter(p=>commands.get(p).dash&&!local(s,p).right&&p.stun<=0&&
    p.dashCd<=1e-6&&canCut(s,p))
  const p=nearest(eligible,b)
  if(!p)return
  const from=nearest(s.players,b,q=>q.team!==p.team&&q.charge>0&&dist(q,b)<107?dist(q,b):Infinity)||getPlayer(s,b.last)
  for(const q of s.players)if(q!==p&&q.team!==p.team&&dist(q,b)<107){
    q.charge=0;local(s,q).touch=s.t+.32
  }
  const [nx,ny]=norm(s.zones[1-p.team].x-p.x,360-p.y)
  trap(b,p,nx,ny);b.vx=b.vy=0
  clearPass(s);b.last=p.id;b.trapUntil=s.t+BALL.guard;m.assist=null
  p.cut=BALL.cut;p.dashCd=.32;p.charge=0;p.fireCd=0
  api.fx('shield',p.x,p.y,p,'断球！').duel='抢断成功，快反击！'
  if(from&&from.team!==p.team)api.fx('score',from.x,from.y,from,'被断了').duel=p.name+' 断走了球'
}
// Estimate flight time from the same drag as rollBall. Longer lanes need
// more pace to reach the receiving radius before the pass expires. Lead
// follows the receiver's current run only, so either team can still turn.
function leadPass(m,p,b,to){
  let x=to.x,y=to.y,force=620
  const drag=-Math.log(.52),factor=kickFactor(m,p)
  for(let i=0;i<4;i++){
    const d=Math.hypot(x-b.x,y-b.y)
    force=clamp(d*1.05,620,1050)
    const time=min(1.7,-Math.log(max(.01,1-d*drag/(force*factor)))/drag)
    x=clamp(to.x+to.vx*time,24,1176)
    y=clamp(to.y+to.vy*time,24,696)
  }
  return {x:x-b.x,y:y-b.y,force}
}
// A contested release must not make two successive shots in roster order.
// An interception has already taken priority. For a true dead heat the
// two legs cancel instead of handing the ball to an arbitrary last seat.
function releaseBall(s,api,feet){
  const m=data(s),b=s.ball
  const [{p,d,pass,to,charge,dir},second]=feet.sort((a,b)=>a.d-b.d||b.charge-a.charge||String(a.p.id).localeCompare(String(b.p.id)))
  m.boot=s.t
  if(second&&second.p.team!==p.team&&Math.abs(second.d-d)<.001&&Math.abs(second.charge-charge)<.001){
    b.vx=b.vy=0;m.assist=b.last=null;clearPass(s);delete b.trapUntil
    api.fx('clash',b.x,b.y,undefined,'对脚！')
    return
  }
  const u=local(s,p)
  if(pass&&!to){
    trap(b,p)
    // A solo stop owns the same short protected touch as a received pass.
    // Without ownership, the next passive collision could undo the stop.
    b.vx=b.vy=0;u.touch=0;clearPass(s)
    b.last=p.id;b.trapUntil=s.t+BALL.receive;m.assist=null
    p.dashCd=p.dashMax
    api.fx('score',p.x,p.y,p,'稳稳接住！')
    return
  }
  if(p.id===b.last)clearPass(s)
  if(to){
    const {x,y,force}=leadPass(m,p,b,to)
    b.vx=b.vy=0
    kick(s,api,p,x,y,force)
  }else{
    const goal=dir?null:shotTarget(s,p)
    kick(s,api,p,dir?dir[0]:goal.x-b.x,dir?dir[1]:goal.y-b.y,490+560*charge)
  }
  delete b.trapUntil
  u.touch=s.t+.26;p.fireCd=p.fireMax
  if(to){
    p.dashCd=p.dashMax
    m.pass=p.id;m.passUntil=s.t+1.7
    b.passTo=to.id;b.receiveBy=m.passUntil
  }
  api.fx('kick',b.x,b.y,p,to?'传！':charge>.65?'大力抽射！':'推射').power=to?.5:charge
}
// Resolve non-projectile actions after everyone has supplied their input.
export function modeActions(s,api,commands,dt){
  const m=data(s),mode=s.mode
  const hands=[],feet=[],inspectors=[]
  let sprint
  if(mode==='ball'){
    for(const p of s.players)p.cut=max(0,p.cut-dt)
    cutBall(s,api,commands)
  }
  // Choose from the defences visible before this tick. A simultaneous
  // parry or magnet should still work, irrespective of the defender's seat.
  if(mode==='loot'||mode==='bomb')for(const p of s.players){
    const k=commands.get(p),u=local(s,p)
    if(mode==='loot'?k.dash&&p.dashCd<=.100001&&(!u.right||p.bot):p.id===s.holder&&(k.fire||u.pass)){
      const aim=u.pass||k
      u.target=handTarget(s,p,aim.ax,aim.ay)
    }
  }
  for(const p of s.players){
    const k=commands.get(p),u=local(s,p)
    const left=!!k.fire,right=!!k.dash,tap=left&&!u.left,alt=right&&!u.right
    const release=u.left&&!left
    u.left=left;u.right=right
    const cool=FESTIVAL[mode].cd
    p.fireMax=cool[0]*(p.cards.includes('rapid')?.7:1)
    p.dashMax=cool[1]*(p.cards.includes('charge')?.68:1)
    const ready=p.stun<=0
    const primary=left&&ready&&p.fireCd<=1e-6
    const secondary=right&&ready&&p.dashCd<=1e-6
    const dx=Math.cos(p.angle),dy=Math.sin(p.angle)
    const rival=(range,aim=false)=>nearest(s.players,p,q=>{
      const d=dist(q,p)
      if(q===p||d>range)return Infinity
      return aim?1-((q.x-p.x)*dx+(q.y-p.y)*dy)/(d||1)+d*.000001:d
    })
    switch(mode){
      case 'loot':{
        if(primary){
          p.fireCd=p.fireMax;p.magnet=MAGNET.span
          api.fx('score',p.x,p.y,p,'财来！')
        }
        // Remember the selected pocket during the last 100 ms of recovery.
        // A crossing bystander cannot become the target of that old tap.
        if(alt)u.grab=null
        if(alt&&!p.bot&&ready&&p.dashCd<=.100001&&p.dashCd>1e-6&&u.target?.bag){
          u.grab={target:u.target,until:s.t+.11}
        }
        if(u.grab&&(!ready||u.grab.until<s.t||!u.grab.target.bag||dist(p,u.grab.target)>REACH.loot))u.grab=null
        if((secondary&&(alt||p.bot))||(u.grab&&p.dashCd<=1e-6)){
          const target=u.grab?.target||u.target
          u.grab=null
          p.dashCd=p.dashMax
          if(target)hands.push([p,target])
          else{p.dashCd=.45;api.fx('score',p.x,p.y,p,'靠近再掏！')}
        }
        break
      }
      case 'bomb':{
        if(alt&&ready&&canSprint(s,p))sprint=p
        if(!passPossible(s)){u.pass=u.parry=null;break}
        if(alt&&ready&&canParry(s,p)&&p.dashCd<=.100001)u.parry={holder:s.holder,until:s.t+.11}
        if(u.parry&&(!ready||!canParry(s,p)||u.parry.holder!==s.holder||u.parry.until<s.t))u.parry=null
        if(u.parry&&p.dashCd<=1e-6){
          u.parry=null;p.parry=PARRY;p.dashCd=p.dashMax
          api.fx('shield',p.x,p.y,p)
        }
        // A fresh press in the final 100 ms of a handoff survives the lock.
        // Possession changes and expiry cancel it. A hold never chains passes.
        if(p.id!==s.holder||u.pass?.until<s.t)u.pass=null
        if(tap&&p.id===s.holder&&m.passAfter>s.t&&m.passAfter-s.t<=.100001)u.pass={until:m.passAfter+.04,ax:k.ax,ay:k.ay}
        if(ready&&(p.bot?primary:tap||u.pass)&&p.id===s.holder&&s.t>=m.passAfter){
          const q=u.target
          u.pass=null
          if(q){p.fireCd=p.fireMax;hands.push([p,q])}
          else api.fx('score',p.x,p.y,p,s.players.length>=3&&m.thrower?'刚甩过，换个人！':'够不着！')
        }else if(tap&&!p.bot&&!u.pass&&p.id===s.holder&&s.t<m.passAfter){
          api.fx('score',p.x,p.y,p,'还烫手，稍等！')
        }
        break
      }
      case 'ball':{
        const b=s.ball,d=dist(p,b)
        if(!ready||s.t<m.kickoff||s.t<b.trapUntil&&b.last!==p.id){p.charge=0;break}
        // A pass must not work as a second steal while the first one recharges.
        const pass=secondary&&alt&&!(p.cut>0&&rivalBall(s,p))
        if(primary){
          p.charge=min(1,p.charge+dt/.76)
          u.aim=k.ax||k.ay?[dx,dy]:null
        }
        if((pass||release&&p.charge>0)&&d<REACH.ball){
          feet.push({p,d,pass,to:pass?passTarget(s,p,k.ax,k.ay):null,charge:p.charge,dir:k.ax||k.ay?[dx,dy]:u.aim})
          p.charge=0
        }else if(release||alt){
          if(!p.bot&&d>=REACH.ball&&(p.charge||secondary))api.fx('score',p.x,p.y,p,'再靠近球')
          if(release)p.charge=0
        }
        break
      }
      case 'boss':{
        if(s.voteTime){
          // A long lightning press that spans the phase change isn't a ballot.
          const selected=Number.isInteger(k.accuse)&&s.players[k.accuse]
          if(left&&selected&&selected!==p)hitBoss(s,api,p,selected,'vote')
          else if(tap||p.bot&&left){
            const q=rival(Infinity,true)
            if(q)hitBoss(s,api,p,q,'vote')
          }
          break
        }
        if(!s.boss||s.reveal)break
        if(primary){
          p.fireCd=p.fireMax
          const {x,y,inRange}=strikePoint(p,s.boss)
          s.zones.push(zone('warning',x,y,REACH.bolt,{caller:p.id,time:.68,duration:.68,progress:0}))
          if(!inRange&&!p.bot)api.fx('score',p.x,p.y,p,'靠近再引雷')
        }
        if(secondary){
          if(s.players.length<4){
            const red=inspectTarget(s,p)
            if(red){
              s.zones.splice(s.zones.indexOf(red),1);p.dashCd=p.dashMax
              api.fx('shield',red.x,red.y,p);api.score(p,2)
            }
            break
          }
          if(p.id===s.spy){
            const q=inspectTarget(s,p)
            if(!q||s.boss.hp>=s.boss.maxHp){
              if(alt){u.notice=q?'年兽满血':'无人掩护';u.noticeUntil=s.t+.7}
              break
            }
            p.dashCd=p.dashMax
            hitBoss(s,api,p,q,'dash')
          }else inspectors.push({p,fresh:alt})
        }
        break
      }
      case 'zone':{
        const order=k.deploy||((tap||alt)?(alt?2:1):0)
        if(!ready||order!==1&&order!==2||p.bot)break
        u.trickOrder=order
        // Reserve the command now. A thief on a later seat may start a
        // takeover on this exact tick, giving a defender first refusal.
        u.used=order===1?!!(guardTower(s,p)||repairTower(s,p)):!!stealTower(s,p)
        break
      }
      case 'race':{
        p.hop=max(0,(p.hop||0)-dt)
        p.tailwind=max(0,(p.tailwind||0)-dt)
        // Steering continues to push into a wall or a stopped pack. Only
        // the part of that motion actually travelled can build wind.
        const dx=p.x-u.lastX,dy=p.y-u.lastY
        if(dx*dx+dy*dy<(p.vx*p.vx+p.vy*p.vy)*dt*dt){
          p.vx=dx/dt;p.vy=dy/dt
        }
        u.lastX=p.x;u.lastY=p.y
        const moving=Math.hypot(p.vx,p.vy)>80
        // A gate can refresh the jump on this very tick. Buffer the edge,
        // then recheck after the gate credit, never on a continued hold.
        if(alt&&ready)u.jumpUntil=s.t+.11
        if(!ready)u.jumpUntil=0
        jump(s,api,p,u)
        if(primary&&moving&&!(p.tailwind>0)&&!returning(s,p,k.x,k.y)){
          const slip=s.players.some(q=>q!==p&&dist(q,p)<155&&(q.x-p.x)*p.vx+(q.y-p.y)*p.vy>1)
          p.wind=min(1,p.wind+dt*(slip?1.9:.98))
          if(slip&&!p.draft)api.fx('score',p.x,p.y,p,'借个风！')
          p.draft=slip
        }else p.draft=false
        if(release&&p.wind<=.05)p.wind=0
        if(release&&p.wind>.05){
          if(canRibbon(s,p)){
            p.ribbonReadyAt=s.t+3.4
            const [nx,ny]=norm(p.vx,p.vy)
            const {x,y}=field(p.x-nx*25,p.y-ny*25)
            s.zones.push(zone('ribbon',x,y,48,{owner:p.id,angle:Math.atan2(ny,nx),start:s.t}))
          }
          p.tailwind=max(p.tailwind,p.wind*1.12);p.fireCd=p.fireMax
          api.fx('score',p.x,p.y,p,p.wind>.8?'一骑绝尘！':'顺风！')
          p.wind=0
        }
        break
      }
      case 'rhythm':{
        if(!ready)break
        if(tap){p.fireCd=p.fireMax;onAction(s,api,p,'fire')}
        if(alt){p.dashCd=p.dashMax;onAction(s,api,p,'dash')}
        break
      }
    }
  }
  // Read a fresh cloud after every attempted heal, including the last
  // seat. An inspection never lights up a single body for other viewers.
  for(const {p,fresh} of inspectors)inspectMist(s,p,fresh)
  if(feet.length)releaseBall(s,api,feet)
  if(mode==='loot'&&hands.length)grabBags(s,api,hands)
  if(mode==='bomb')for(const [p,q] of hands){
    hitBomb(s,api,p,q,'pass',dt)
    if(s.holder===q.id){
      p._.stats.pass++
      if(s.fuse<1)api.event(p.name+' 压秒甩锅！',p)
    }
  }
  // A simultaneous successful throw leaves the shared sprint unused.
  if(sprint&&canSprint(s,sprint)){
    sprint.sprint=SPRINT.duration;s.sprintUsed=true
    api.fx('dash',sprint.x,sprint.y,sprint,'抢跑！')
  }

}

export function tickMode(s,api,dt) {
  switch(s.mode) {
    case 'loot': return tickLoot(s,api,dt);
    case 'bomb': return tickBomb(s,api,dt);
    case 'ball': return tickBall(s,api,dt);
    case 'boss': return tickBoss(s,api,dt);
    case 'zone': return tickZone(s,api,dt);
    case 'race': return tickRace(s,api,dt);
    case 'rhythm': return tickRhythm(s,api,dt);
  }
}
export function onHit(s,api,a,v,type) {
  switch(s.mode) {
    case 'loot': return hitLoot(s,api,a,v,type);
    case 'bomb': return hitBomb(s,api,a,v,type);
    case 'boss': return hitBoss(s,api,a,v,type);
  }
}
export function onShot(s,api,q) {
  if(!q.owner) return false;
  if(s.squads) return intercept(s,api,q);
  if(s.ball && dist(q,s.ball)<=s.ball.r+12) {
    const p=getPlayer(s,q.owner);
    if(p) kick(s,api,p,q.vx,q.vy,q.type==='pet'?335:566);
    return true;
  }
  if(s.boss && dist(q,s.boss)<=s.boss.r+12) {
    hurtBoss(s,getPlayer(s,q.owner),1);
    return true;
  }
  return false;
}
export function onPickup(s,api,p,item) {
  if(s.mode==='loot' && item.type==='coin') {
    p.bag+=item.value;
    api.fx('score',p.x,p.y,p,'捡到 '+item.value+' 包');
  }
}
export function onAction(s,api,p,type) {
  if(s.mode!=='rhythm'||!s.beat||s.beat.finished)return
  const u=local(s,p),b=s.beat
  const left=b.n*b.duration-s.t
  const feedback=text=>{
    if(p.bot)return
    // Both buttons can arrive on one tick. Keep just the final judgement.
    if(u.pendingJudge?.at===s.t)u.pendingJudge.event.text=text
    else u.pendingJudge={at:s.t,event:api.fx('judge',p.x,p.y,p,text)}
    u.pendingJudge.event.beat=b.n
  }
  const hand=type==='fire'?1:2
  if(u.miss||u.taps&hand)return
  if(left>b.perfect&&b.n>1&&left>b.duration-.48)return feedback('慢了')
  if(!inside(p,s.zones[0]))return feedback('先上鼓')
  // At either edge a two-handed chord may span two room samples. At
  // least one hand must land inside the window, on the current drum.
  const slop=1/30+1e-6
  if(left>b.perfect+1e-6){
    if(b.note===3&&left<=b.perfect+slop&&!u.early){
      u.early={hand,until:s.t+slop}
      return
    }
    u.early=null
    return feedback('早了')
  }
  const closing=b.note===3&&u.taps===3-hand&&left>=-b.perfect-slop
  if(left< -b.perfect-1e-6&&!closing)return feedback('慢了')
  if(u.early?.until>=s.t)u.taps=u.early.hand
  u.early=null
  u.taps=(u.taps||0)|hand
  u.miss=!!(u.taps&~b.note)
  u.perfect=u.taps===b.note
  feedback(u.miss?'敲错鼓':u.perfect?'完美':type==='fire'?'补蓝鼓':'补红鼓')
}
export function botTarget(s,api,p) {
  switch(s.mode) {
    case 'loot': return lootTarget(s,api,p);
    case 'bomb': return bombTarget(s,api,p);
    case 'ball': return ballTarget(s,api,p);
    case 'boss': return bossTarget(s,api,p);
    case 'zone': return zoneTarget(s,api,p);
    case 'race': return raceTarget(s,api,p);
    case 'rhythm': return rhythmTarget(s,api,p);
    default: return center;
  }
}
export function endMode(s,api) {
  if(s.mode==='loot') for(const p of s.players) p.score+=p.bag;
  // The finish director already breaks exact racing ties by remaining
  // distance. Keep the gate score integral on every client.
  if(s.mode==='boss' && s.spy) {
    if(!s.reveal) revealVote(s,api);
    const spy=getPlayer(s,s.spy);
    // Later drafts raise the damage budget per combatant. Keep sabotage a
    // competitive path, without rewarding a traitor who never takes action.
    const activity=min(1,(local(s,spy).sabotage||0)/8);
    if(activity)spy.score+=(data(s).spyBonus||0)+Math.round(activity*data(s).gearBonus);
  }
  if(s.mode==='boss' && data(s).teamBonus) {
    for(const p of s.players) if(p.id!==s.spy) p.score+=data(s).teamBonus;
  }
  if(s.teams && s.teams[0]!==s.teams[1]) {
    for(const p of s.players) if(s.teams[p.team]>s.teams[1-p.team]) p.score+=25;
  }
}
export function modeHint(s,p) {
  if(!p) return MODES[s.mode]?.name || '';
  if(SPECIAL[s.mode]){
    // A caller requesting help always gets context. The live overlay uses
    // the shorter action cue directly and can stay empty between actions.
    if(s.phase==='augment')return '选择强化'
    if(s.phase==='mineShop')return '矿道商店'
    const cue=SPECIAL[s.mode].hint(s,p)
    if(cue)return cue
    if(s.mode==='fuse'&&s.raid)return p.team===s.raid.attacker?'进攻 A / B':'防守 A / B'
    return MODES[s.mode].name
  }
  switch(s.mode) {
    case 'loot': return p.bag?'携带 '+p.bag+' · 进金圈存 '+deposit(p.bag)+' 分 · 背太多会被掏走四成':'拾取红包 · 进金圈存分 · 别把大包背太久';
    case 'bomb': return s.holder===p.id?'你拿着鞭炮！靠近后点一下甩锅':'留在圈里，远离鞭炮。带炮的人圈里不加分';
    case 'ball': return teamName[p.team]+'队 · 红 '+s.teams[0]+' : '+s.teams[1]+' 蓝 · 攻'+(p.team?'左':'右')+'门';
    case 'boss': {
      if(s.reveal) return '内鬼 '+getPlayer(s,s.spy)?.name+(s.caught?' 被揪出':' 逃脱');
      if(s.voteTime) return p.vote?'已投 '+getPlayer(s,p.vote)?.name+' · 可改票':'点你怀疑的人投票';
      return p.id===s.spy?'你是内鬼 · 靠近亲戚偷补':s.players.length>=4?'引雷劈年兽，靠近照妖。满 4 人才有内鬼':'人不够 4 个，这局没有内鬼，集火年兽';
    }
    case 'zone': return teamName[p.team]+'队 · 红 '+s.teams[0]+' : '+s.teams[1]+' 蓝 · '+(p.deployCd>0?'站圈占塔':'派兵占塔');
    case 'race': return p.returnUntil>s.t?'折返借风，回到 '+p.next+' 号门':'第 '+p.lap+' 圈 · 前往 '+p.next+' 号花灯';
    case 'rhythm': return s.beat.finished?'收鼓啦':'连击 '+p.streak+' · '+beatName(s.beat.note);
    default: return '';
  }
}

// A guard holds the nearest point even after capture. A runner keeps moving
// upfield. Replacing a living unit costs the same cooldown as summoning one.
export function onDeploy(s,api,p,type) {
  if(s.mode!=='zone' || s.phase!=='play' || (type!==1 && type!==2) || p.deployCd>1e-6) return false;
  const guard=type===1;
  const goal=squadGoal(s,p,guard);
  const [nx,ny]=norm(goal.x-p.x,goal.y-p.y);
  const pos=field(p.x+nx*43,p.y+ny*43);
  const hp=guard?7:3;
  s.squads=s.squads.filter(q=>q.owner!==p.id);
  s.squads.push({...pos,owner:p.id,team:p.team,type,vx:0,vy:0,r:guard?19:15,hp,maxHp:hp,
    ttl:13,attack:0,targetX:goal.x,targetY:goal.y});
  const u=local(s,p);
  u.base=goal;u.hold=guard;u.rally=0;u.swing=s.t+.22;
  p.deployCd=p.deployMax;
  return true;
}
function intercept(s,api,q) {
  const shooter=getPlayer(s,q.owner);
  if(!shooter) return false;
  for(const unit of s.squads) {
    if(unit.hp<=0 || unit.team===shooter.team || dist(q,unit)>unit.r+(unit.type===1?26:12)) continue;
    unit.hp--;
    api.fx(unit.type===1?'shield':'hit',unit.x,unit.y);
    return true;
  }
  return false;
}
function rally(s,api,p,guard){
  const unit=s.squads.find(q=>q.owner===p.id)
  if(!unit||unit.hp<=0||unit.ttl<=0||p.stun>0)return
  const u=local(s,p)
  u.base=squadGoal(s,p,guard);u.rally=s.t+1.3;u.hold=guard
  unit.hp=min(unit.maxHp,unit.hp+(guard?2:1))
  unit.targetX=u.base.x;unit.targetY=u.base.y
  p.dashCd=p.fireCd=guard?p.fireMax:p.dashMax
  if(!p.bot)api.fx('score',unit.x,unit.y,p,guard?'回防！':'抢塔！')
}
function tickSquads(s,api,dt) {
  for(const p of s.players) {
    p.deployCd=max(0,p.deployCd-dt);
    const u=local(s,p);
    if(p.stun>0)continue
    if(p.bot&&p.deployCd>1&&p.fireCd<=0&&s.t>=u.nextRally){
      const unit=s.squads.find(q=>q.owner===p.id)
      if(unit)rally(s,api,p,unit.hp<unit.maxHp&&unit.type===1)
      u.nextRally=s.t+3.4
    }
    if(p.bot && !p.deployCd && s.t>=u.orderAt) {
      const z=nearest(s.zones,p);
      const hold=dist(p,z)<155 && (z.team!==p.team || z.progress>0);
      onDeploy(s,api,p,api.rng()<(hold ? .64 : .28)?1:2);
      u.orderAt=s.t+p.deployMax+api.rng()*1.3;u.nextRally=s.t+2.6;
    }
  }
  const strikes=[];
  for(const q of s.squads) {
    const owner=getPlayer(s,q.owner), guard=q.type===1;
    q.ttl-=dt;
    q.attack=max(0,q.attack-dt);
    if(!owner || q.hp<=0 || q.ttl<=0) continue;
    const u=local(s,owner);
    if(!u.hold && u.base.team===q.team) u.base=squadGoal(s,q,false);
    if(!q.attack){q.targetX=u.base.x;q.targetY=u.base.y}
    const z=u.base;
    const enemy=nearest(s.squads,q,v=>v.team!==q.team && v.hp>0?dist(v,q):Infinity);
    const duel=enemy && dist(q,enemy)<(guard?125:84);
    const angle=TAU*u.index/u.teamSize+(q.team?Math.PI:0);
    const target=duel?enemy:{x:z.x+Math.cos(angle)*65,y:z.y+Math.sin(angle)*65};
    const [nx,ny]=norm(target.x-q.x,target.y-q.y);
    const speed=clamp((dist(q,target)-(duel?35:0))/dt,0,(guard?106:242)*(u.rally>s.t?1.75:1));
    q.vx=nx*speed;q.vy=ny*speed;
    q.x+=q.vx*dt;q.y+=q.vy*dt;
    const opponent=duel?enemy:nearest(s.players,q,v=>v.team!==q.team?dist(q,v):Infinity);
    if(opponent && dist(q,opponent)<63 && s.t>=u.swing) {
      q.targetX=opponent.x; q.targetY=opponent.y; q.attack=.24;
      u.swing=s.t+(guard?1.02:.78);
      if(duel) strikes.push(opponent);
      else api.hit(owner,opponent,'pet',opponent.x-q.x,opponent.y-q.y,guard?62:41);
    }
  }
  // Keep allied silhouettes apart while several units converge on a defender.
  for(let i=0;i<s.squads.length;i++) for(let j=0;j<i;j++) {
    const a=s.squads[i],b=s.squads[j], d=dist(a,b);
    if(d>51) continue;
    const spacing=a.team===b.team?51:39;
    const shift=max(0,spacing-d)*.5;
    const [nx,ny]=d>0?norm(a.x-b.x,a.y-b.y):[1,0];
    Object.assign(a,field(a.x+nx*shift,a.y+ny*shift));
    Object.assign(b,field(b.x-nx*shift,b.y-ny*shift));
  }
  // Concurrent duels resolve together, independent of roster order.
  for(const target of strikes) target.hp--;
  s.squads=s.squads.filter(q=>q.hp>0 && q.ttl>0);
}

// Three control points. Capturers can rotate once secured, or defend a lane.
function startZone(s,api) {
  makeTeams(s,api);
  const m=data(s);
  m.income=1;
  s.squads=[];
  for(const p of s.players) {
    p.deployCd=0; p.deployMax=7;
    local(s,p).orderAt=.6+api.rng()*1.8;
  }
  const reverse=api.rng()<.5;
  for(const [x,y] of [[266,443],[600,199],[934,443]]) {
    s.zones.push(zone('tower',x,reverse?720-y:y,111,{
      team:-1,capturing:-1,progress:0,owner:null
    }));
  }
  // Home towers start owned, so the opening seconds are a real fight for the middle.
  s.zones[0].team=0;s.zones[2].team=1;
  s.zones[0].owner=s.players.find(p=>p.team===0)?.id;
  s.zones[2].owner=s.players.find(p=>p.team===1)?.id;
  for(const p of s.players){
    const home=s.zones[p.team?2:0];
    move(p,home.x+(p.team?-36:36),home.y+(home.y>360?-78:78)+(local(s,p).index-(local(s,p).teamSize-1)/2)*50);
  }
  m.guns=s.zones.map(()=>0);
}
// A turned gun blocks both income and capture. Returning to the circle
// and holding defense repairs it early, without spending a second unit.
function sabotage(s,api,z,i,dt){
  const m=data(s)
  const order=p=>local(s,p).trickOrder
  if(z.gunner){
    const worker=nearest(s.players,z,p=>{
      if(p.team!==z.team||!inside(p,z)||p.stun>0)return Infinity
      const repairing=p.bot?s.t>z.restore-TOWER.restore+1.25:local(s,p).left||order(p)===1
      return repairing?dist(p,z):Infinity
    })
    z.repair=worker?min(1,(z.repair||0)+dt/TOWER.repair):0
    if(s.t<z.restore&&z.repair<1)return
    if(z.repair>=1&&worker){
      api.score(worker,2)
      api.fx('shield',z.x,z.y,worker,'修好了！')
      z.sealed=s.t+1.4
    }
    delete z.gunner;delete z.repair;delete z.restore
    m.guns[i]=s.t+.35
    return
  }
  if(!z.raider&&!z.gunner&&!(z.sealed>s.t)){
    const thief=nearest(s.players,z,p=>{
      if(p.stun>0||stealTower(s,p)!==z)return Infinity
      if(p.bot?api.rng()>1-(1-.043)**(dt*30):order(p)!==2)return Infinity
      return dist(z,p)
    })
    if(thief){
      z.raider=thief.id;z.trigger=s.t+TOWER.turn
      api.fx('score',z.x,z.y,thief,'偷炮中').duel='留在塔圈里，等炮口转向！'
    }
  }
  if(!z.raider)return
  const p=getPlayer(s,z.raider)
  const guard=nearest(s.players,z,q=>{
    if(q.stun>0||q.team!==z.team||dist(q,z)>TOWER.guard)return Infinity
    if(q.bot?(s.t<z.trigger-.65||api.rng()>1-(1-(s.difficulty==='easy'?.018:s.difficulty==='hard'?.09:.041))**(dt*30)):order(q)!==1)return Infinity
    return dist(q,z)
  })
  if(!p||!inside(p,z)){
    if(p)api.fx('score',z.x,z.y,p,'断开').duel='离开了塔圈，偷炮失败'
    z.sealed=s.t+.85
  }else if(guard){
    local(s,guard).used=true
    const [dx,dy]=norm(p.x-z.x,p.y-z.y)
    const away=dx||dy?dx:guard.team?-1:1
    const hit=api.hit(guard,p,'pet',away,dy,167)
    api.fx('shield',z.x,z.y,guard,'抓贼！').duel='抓到 '+p.name+'！炮口保住了'
    api.fx('score',p.x,p.y,p,'被逮住').duel=guard.name+(hit?' 把你弹出了塔圈':' 拆穿了你的把戏')
    z.sealed=s.t+3
    api.score(guard,2)
  }else if(s.t>=z.trigger){
    z.gunner=p.id;z.restore=s.t+TOWER.restore;z.sealed=z.restore+1.4
    m.guns[i]=s.t
    api.fx('burst',z.x,z.y,p,'炮口掉头！').duel='炮口掉头！让他们吃自己的炮'
    api.score(p,2)
    for(const q of s.players)if(q.team===z.team&&dist(q,z)<TOWER.range)api.fx('score',q.x,q.y,q,'当心！').duel=p.name+' 偷换了炮口！'
  }else return
  delete z.raider;delete z.trigger
}
function tickZone(s,api,dt) {
  for(const [i,z] of s.zones.entries())if(z.team!==-1)sabotage(s,api,z,i,dt)
  for(const p of s.players){
    const u=local(s,p)
    // A fresh command supersedes a buffered one, including an emergency
    // repair or catch. Do not replace a unit after the commander is hit.
    if(u.trickOrder||p.stun>0){u.pendingRally=null;u.deploy=0}
    if(u.trickOrder&&!u.used&&p.stun<=0){
      if(p.deployCd<=.100001)u.deploy=u.trickOrder
      else if(p.fireCd<=0)rally(s,api,p,u.trickOrder===1)
      else if(p.fireCd<=.100001){
        const unit=s.squads.find(q=>q.owner===p.id)
        if(unit)u.pendingRally={unit,guard:u.trickOrder===1,until:s.t+.11}
      }
    }
    const order=u.pendingRally
    if(order){
      if(s.t>order.until||!s.squads.includes(order.unit)||p.deployCd<=0)u.pendingRally=null
      else if(p.fireCd<=1e-6){rally(s,api,p,order.guard);u.pendingRally=null}
    }
    if(u.deploy&&!p.bot&&p.deployCd<=1e-6){
      onDeploy(s,api,p,u.deploy);u.deploy=0
    }
    u.used=false;u.trickOrder=0
  }
  tickSquads(s,api,dt);
  const m=data(s);
  const payout=s.t+1e-6>=m.income;
  if(payout) m.income++;
  for(const [i,z] of s.zones.entries()) {
    const occupants=s.players.filter(p=>inside(p,z));
    const units=s.squads.filter(q=>inside(q,z));
    const present=occupants.length+units.length;
    if(!z.gunner){
    // Equal headcount favors the short-handed side. A lone unit can occupy
    // an empty point, but a player beats a single unit in a contested circle.
    const weight=1+.99/(m.size||1);
    const players=occupants.reduce((n,p)=>n+(p.team===0?1:-1)*(p.team===m.minority?weight:1),0);
    const support=units.reduce((n,q)=>n+(q.team===0?1:-1)*(q.type===1?6:5)*(q.team===m.minority?weight:1),0)/10;
    const advantage=players+support;
    const leader=advantage>0?0:1;
    if(advantage && z.team!==leader) {
      const help=m.minority===leader?(m.size===1?2:m.size===2?1.87:1.14):1;
      const assistedOnly=!occupants.some(p=>p.team===leader);
      const amount=dt*min(1.8,help*(.56+.16*max(0,Math.abs(advantage)-1)))*(assistedOnly ? .78 : 1);
      if(z.capturing!==leader) {
        z.progress=max(0,z.progress-amount);
        if(z.progress===0) z.capturing=leader;
      } else z.progress+=amount;
      if(z.progress>=1) {
        z.team=leader; z.capturing=-1; z.progress=0;
        delete z.raider;delete z.trigger;delete z.gunner;delete z.sealed;delete z.restore
        const winners=new Set(occupants.filter(p=>p.team===leader));
        for(const unit of units) if(unit.team===leader) winners.add(getPlayer(s,unit.owner));
        z.owner=winners.values().next().value?.id;
        for(const p of winners) if(p) api.score(p,3);
        api.fx('score',z.x,z.y,undefined,teamName[leader]+'队占领');
        m.guns[i]=s.t+.55;
      }
    } else if(!present || (advantage && leader===z.team)) {
      z.progress=max(0,z.progress-dt*(present ? .75 : .18));
      if(z.progress===0) z.capturing=-1;
    }
    }
    if(z.team===-1) continue;
    if(payout && !z.gunner) {
      s.teams[z.team]++;
      for(const p of s.players) if(p.team===z.team) p.score++;
    }
    if(!z.raider&&s.t>=m.guns[i]) {
      const owner=getPlayer(s,z.gunner||z.owner);
      const q=nearest(s.players.concat(s.squads),z,p=>p.team===owner?.team?Infinity:dist(z,p));
      if(q && owner && dist(z,q)<TOWER.range) {
        api.shot(owner,z.x,z.y,q.x-z.x+q.vx*.15,q.y-z.y+q.vy*.15);
        m.guns[i]=s.t+(z.gunner?.8:m.minority===z.team && m.size<3 ? .85 : 1.55);
      }
    }
  }
}
function zoneTarget(s,api,p) {
  const u=local(s,p);
  if(!u.tower || s.t>u.rethink || (u.tower.team===p.team && !u.tower.progress && !u.guard)) {
    u.guard=u.teamSize>=3 && seatDuty(s,p)===p && s.t<23;
    u.tower=nearest(s.zones,p,z=>{
      let cost=dist(p,z);
      if(z.team===p.team) cost+=z.progress? -280:690;
      else if(z.team===1-p.team) cost-=139;
      if(u.index%3===1 && z.x===600) cost-=335;
      if(u.index%3===2 && z.x===(p.team?266:934)) cost-=410;
      if(u.guard && z.x===(p.team?934:266)) cost-=835;
      return cost+api.rng()*40;
    });
    u.rethink=s.t+2+api.rng();
  }
  const z=u.tower, d=dist(p,z);
  const foe=nearest(s.players,z,q=>q.team===p.team?Infinity:dist(q,z));
  if(foe && d<95 && dist(z,foe)<119 && dist(p,foe)>45 && api.rng()<.34)
    return {...at(foe,foe),dash:true};
  const a=u.style*2.4+s.t;
  return {x:z.x+Math.cos(a)*41,y:z.y+Math.sin(a)*41,dash:d>243};
}

// An arc gives everybody the same run to gate one. Rotate the whole grid
// in from a rail instead of squeezing several riders onto the same spot.
function startingArc(first,last,n,radius){
  const heading=Math.atan2(last.y-first.y,last.x-first.x)
  const gap=2*Math.asin(25/radius)
  for(let turn=0;turn<=360;turn++){
    const angle=heading+(turn%2?1:-1)*Math.ceil(turn/2)*Math.PI/180
    const row=[]
    for(let i=0;i<n;i++){
      const a=angle+(i-(n-1)/2)*gap
      const x=first.x+Math.cos(a)*radius,y=first.y+Math.sin(a)*radius
      if(x<45||x>1155||y<45||y>675)break
      row.push({x,y})
    }
    if(row.length===n)return row
  }
}
// Short alternating circuits. The next gate is personal; crossing it refreshes
// part of the jump cooldown so racers can clear the danger ahead.
function startRace(s,api) {
  const nodes=[[160,385],[395,134],[820,117],[1040,356],[780,596],[407,571]];
  const start=Math.floor(api.rng()*nodes.length);
  const route=nodes.slice(start).concat(nodes.slice(0,start));
  if(api.rng()<.5) route.reverse();
  route.forEach(([x,y],i)=>{
    const shift=api.rng()-.5;
    s.zones.push(zone('gate',x+56*shift,y+96*shift,79,{n:i+1}));
  });
  const custom=s._.course;
  if(custom) s.zones=custom.map(({x,y},i)=>zone('gate',x,y,79,{n:i+1}));
  const [first]=s.zones, last=s.zones[5];
  const order=shuffled(s.players,api), n=order.length;
  // Preserve the custom start line if it fits. A 215 px fan also fits
  // all ten riders at the tightest legal editor corner (110, 100).
  const grid=custom&&startingArc(first,last,n,dist(first,last))||startingArc(first,last,n,215)
  for(const [i,p] of order.entries()) {
    const q=grid[i]
    move(p,q.x,q.y);
    p.angle=Math.atan2(first.y-p.y,first.x-p.x);p.next=p.lap=1;p.wind=p.tailwind=p.hop=0
    Object.assign(local(s,p),{closest:dist(p,first),legStart:0,lastX:p.x,lastY:p.y})
  }
  data(s).hazard=4.5;
}
function jump(s,api,p,u){
  if(!(u.jumpUntil>=s.t)||p.dashCd>1e-6)return
  u.jumpUntil=0;p.hop=.62;p.dashCd=p.dashMax;api.fx('score',p.x,p.y,p,'起！')
}
// A fast rider can skim the rim and be outside at both sample points.
function crossed(p,z,dt){
  const dx=p.x-z.x,dy=p.y-z.y
  const back=clamp((dx*p.vx+dy*p.vy)/(p.vx*p.vx+p.vy*p.vy||1),0,dt)
  return (dx-p.vx*back)**2+(dy-p.vy*back)**2<=z.r*z.r
}
// A streamer stays across the road for one pursuer. A clean jump turns the
// leader's trap into a slingshot. Brief grace covers a pile-up at one gate.
function ribbons(s,api,dt){
  for(let i=s.zones.length-1;i>=6;i--){
    const z=s.zones[i]
    if(z.type!=='ribbon')continue
    const age=s.t-z.start
    if(age>RIBBON.life){s.zones.splice(i,1);continue}
    if(age<RIBBON.arm)continue
    const active=min(dt,age-RIBBON.arm)
    const p=nearest(s.players,z,q=>q.id===z.owner||q.clearUntil>s.t||!crossed(q,z,active)?Infinity:dist(q,z))
    if(!p)continue
    const maker=getPlayer(s,z.owner)
    p.clearUntil=s.t+1.25
    if(p.hop>0){
      p.tailwind=max(p.tailwind,1.02);p.dashCd=max(0,p.dashCd-.65)
      api.fx('shield',p.x,p.y,p,'越带借风！').duel='跳过 '+maker.name+' 的彩带，借风反超！'
      api.fx('score',maker.x,maker.y,maker,'被借风了')
    }else{
      p.tailwind=0;p.snag=.54
      api.fx('hit',p.x,p.y,p,'绊住啦！').duel=maker.name+' 绊了你一下，腾跳能借风'
      api.fx('score',maker.x,maker.y,maker,'绊到 '+p.name)
    }
    s.zones.splice(i,1)
  }
}
function tickRace(s,api,dt) {
  const front=max(...s.players.map(p=>p.lap*6+p.next))
  for(const p of s.players) {
    if(p.snag>0)p.snag=max(0,p.snag-dt)
    const gate=s.zones[p.next-1],u=local(s,p)
    const d=dist(p,gate)
    u.closest=min(u.closest,d)
    if(p.returnUntil<=s.t)delete p.returnUntil
    if(!u.helped&&s.t-u.legStart>CORRECTION.late&&d>u.closest+49){
      // Lost time, not progress, is recoverable. This can trigger only
      // once for a leg and only steering back toward the gate adds speed.
      u.helped=true;p.returnUntil=s.t+CORRECTION.grace
    }
    if(crossed(p,gate,dt)) {
      // A missed gate still needs to be taken in order. Give a distant
      // chaser a gust on the way out, without awarding any free gates.
      if(front-(p.lap*6+p.next)>=2){
        p.tailwind=max(p.tailwind,.67)
        api.fx('score',p.x,p.y,p,'过门借风！')
      }
      const lap=p.next===6;
      p.next=lap?1:p.next+1;
      if(lap) p.lap++;
      delete p.returnUntil
      Object.assign(u,{helped:false,legStart:s.t,closest:dist(p,s.zones[p.next-1])})
      p.dashCd=max(0,p.dashCd-.76);
      jump(s,api,p,u)
      api.score(p,lap?8:5);
      if(lap) api.fx('score',p.x,p.y-36,p,'第 '+p.lap+' 圈');
    }
  }
  ribbons(s,api,dt)
  const m=data(s);
  if(s.t>=m.hazard) {
    const lead=nearest(s.players,center,p=>-p.score+dist(p,s.zones[p.next-1])/1000);
    const z=s.zones[lead.next-1];
    danger(s,z.x,z.y,115,1.22);
    m.hazard+=3.4;
  }
  warnings(s,api,dt,134);
}
function raceTarget(s,api,p) {
  const z=s.zones[p.next-1], nxt=s.zones[p.next%6];
  const [nx,ny]=norm(nxt.x-z.x,nxt.y-z.y);
  const cutting=s.difficulty==='hard'?43:s.difficulty==='easy'?18:22;
  const d=dist(p,z);
  const warning=s.zones.some(q=>q.type==='warning'&&q.time<.45&&dist(q,p)<150||
    q.type==='ribbon'&&q.owner!==p.id&&s.t-q.start>.1&&dist(q,p)<130&&
    (q.x-p.x)*p.vx+(q.y-p.y)*p.vy>0&&api.rng()<(s.difficulty==='hard'?.9:s.difficulty==='easy'?.18:.42))
  const windCap=s.difficulty==='easy'?.72:s.difficulty==='hard'?.86:.68;
  return {x:z.x+nx*cutting,y:z.y+ny*cutting,fire:d<(s.difficulty==='easy'?270:235)&&!p.tailwind&&p.wind<windCap,dash:warning};
}

// At 120 BPM a bar lasts two seconds. A small late window absorbs ordinary
// input delay. Being on the pad at the downbeat always counts, even if hit away.
function planPad(z,n,api){
  // There is time for a player leaving the far rim to get to the next
  // drum. No overlapping circles, even in the most crowded room.
  let x,y
  for(let i=0;i<20;i++){
    const a=api.rng()*TAU,d=276+api.rng()*54
    x=z.x+d*Math.cos(a);y=z.y+d*Math.sin(a)
    if(x>=140&&x<=1060&&y>=145&&y<=575)break
    x=z.x+(z.x<=600?300:-300);y=z.y
  }
  return {x,y,note:n%4===0?3:api.rng()<.5?1:2}
}
function newPad(s,api) {
  const z=s.zones[0],b=s.beat
  z.x=b.next.x;z.y=b.next.y;z.progress=0
  b.time+=b.duration;b.n++;b.note=b.next.note
  b.next=(b.n+1)*b.duration<=s.t+s.left+1e-6?planPad(z,b.n+1,api):null
  b.landed=false
  for(const p of s.players) {
    const u=local(s,p);
    u.perfect=u.onPad=u.miss=false;u.taps=0;u.early=null
    u.tap=api.rng()<(s.difficulty==='easy' ? .25 : s.difficulty==='hard' ? .88 : .57);
  }
}
function startRhythm(s,api) {
  s.beat={duration:2,perfect:.22,time:2,n:1,note:1};
  s.zones.push(zone('drum',600,360,105+min(10,s.players.length)*3,{progress:0}));
  s.beat.next=planPad(s.zones[0],2,api)
  for(const p of s.players) {
    p.streak=0;
    local(s,p).tap=api.rng()<.46;
  }
}
function tickRhythm(s,api,dt) {
  const b=s.beat,z=s.zones[0];
  if(b.finished)return
  b.time=b.n*b.duration-s.t;
  z.progress=clamp(1-b.time/b.duration,0,1);
  if(b.note===3)for(const p of s.players){
    const u=local(s,p)
    if(s.t>u.early?.until){
      u.early=null
      if(!p.bot)api.fx('judge',p.x,p.y,p,'早了').beat=b.n
    }
  }
  if(b.time<=1e-6&&!b.landed){
    b.landed=true
    for(const p of s.players)if(inside(p,z))local(s,p).onPad=true
  }
  if(b.time>=-b.perfect-1e-6)return
  // Wait out the late window. One shared pulse regardless of player count,
  // so the first tap can never push a second player off before judging them.
  const leaders=s.players.filter(p=>local(s,p).perfect)
  for(const p of s.players) {
    const u=local(s,p);
    if(!u.miss&&(u.onPad||u.perfect)) {
      p.streak=u.perfect?p.streak+1:0
      if(u.perfect)p.recover=s.t+.38
      const duet=u.perfect&&leaders.length>1
      const bonus=2+min(3,Math.floor(p.streak/3))+(u.perfect?3:0)+(duet?1:0)
      p.score+=bonus
      api.fx('score',p.x,p.y,p,(duet?'合拍 ':u.perfect?'完美 ':'')+'+'+bonus)
    } else p.streak=0;
    if(!leaders.length||u.perfect||!u.onPad&&!inside(p,z))continue
    const nearestHit=nearest(leaders,p)
    if(api.hit(null,p,'hazard',p.x-nearestHit.x,p.y-nearestHit.y,b.note===3?105:61)){
      api.fx('score',p.x,p.y,p,b.note===3?'金鼓震飞！':'被震开了！')
      // Allow a clean recovery before the next downbeat.
      p.recover=s.t+.82
    }
  }
  if(b.next&&s.left>1)newPad(s,api)
  else b.finished=true
}
function rhythmTarget(s,api,p) {
  const z=s.zones[0];
  if(!z) return {...center,dash:false,fire:false};
  const u=local(s,p), a=u.style*2.4;
  const fire=u.tap && s.beat.time<=.075 && s.beat.time>-.1;
  return {x:z.x+Math.cos(a)*54,y:z.y+Math.sin(a)*54,
    dash:fire&&!!(s.beat.note&2),fire:fire&&!!(s.beat.note&1)};
}
