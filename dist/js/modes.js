// One set of round rules powers practice, rooms and the bot tournament tests.
// All distances are world pixels. Clocks are simulation seconds.
import {SPECIAL,SPECIAL_MODES} from './expansion.js'
import {FESTIVAL,STEAL,beatName,canCut,rivalBall,stealTower,guardTower,handTarget,stolen,deposit,REACH,WIND,passTarget,strikePoint,inspectTarget,squadGoal} from './classic/rules.js'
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
    api.fx('burst',z.x,z.y);
    if(z.caller){
      const p=getPlayer(s,z.caller)
      if(p&&s.boss&&dist(s.boss,z)<s.boss.r+z.r){
        const m=data(s),duet=m.lastCaller!==p.id&&s.t-m.lastStrike<.55
        hurtBoss(s,api,p,duet?4:3)
        m.lastCaller=p.id;m.lastStrike=s.t
        api.fx('score',z.x,z.y,p,duet?'合奏 −4':'雷中 −3')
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
  let q;
  for(let i=0;i<8;i++) {
    q=api.point();
    if(dist(q,s.zones[0])>160 && s.players.every(p=>dist(p,q)>70)) break;
  }
  api.item(q.x,q.y,'coin',rich || api.rng()<.105?3:1,22);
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
function tickLoot(s,api,dt) {
  const m=data(s),z=s.zones[0];
  z.x=600+Math.sin(s.t*.39)*222*m.side;
  z.y=360+Math.sin(s.t*.76)*125;
  for(const p of s.players)if(p.magnet>0){
    p.magnet=max(0,p.magnet-dt)
    for(const q of s.items){
      const d=dist(q,p)
      if(d>210||d<1)continue
      const f=min(1,dt*540/d)
      q.x+=(p.x-q.x)*f;q.y+=(p.y-q.y)*f
    }
  }
  for(const p of s.players) if(p.bag>0 && inside(p,z)) {
    const n=p.bag;
    api.score(p,deposit(n));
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
    const n=stolen(v.bag);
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
function lootTarget(s,api,p) {
  const u=local(s,p);
  const z=s.zones[0], role=u.style%3;
  if (p.bag>=5+u.style%3 || (p.bag>=2 && dist(z,p)<130) || s.left<3.7) u.deposit=true;
  if(!p.bag) u.deposit=false;
  const scoop=s.items.some(q=>dist(q,p)<158)
  if(u.deposit) return {x:z.x,y:z.y,fire:scoop};
  const coin=nearest(s.items,p,q=>q.type==='coin'?dist(q,p)/(q.value**.58):Infinity);
  const rich=nearest(s.players,p,q=>q!==p && q.bag>=10?dist(q,p)-q.bag*4:Infinity);
  const foe=nearest(s.players,p,q=>q!==p && q.bag>1?dist(q,p)-(role===1?q.bag*6:0):Infinity);
  if(role===2 && rich && dist(rich,p)<210 && p.dashCd<.25) return {...at(rich,rich),dash:true};
  if (foe && dist(foe,p)<140 && p.dashCd<.25 && (role!==0 || !coin || foe.bag>=8)) {
    return {...at(foe,foe),dash:true};
  }
  return coin?{x:coin.x,y:coin.y,fire:scoop}:z;
}

// A countdown makes early handoffs safe, late ones powerful. No one sits out.
function lightFuse(s,api,previous) {
  const m=data(s);
  let pool=s.players.filter(p=>p.id!==previous && !(m.splash||[]).includes(p.id));
  if(!pool.length) pool=s.players.filter(p=>p.id!==previous);
  if(!pool.length) pool=s.players;
  // Two-player rounds hand the next cracker back to the person who just blew up,
  // so a clean last-second pass cannot farm the same rival forever.
  const lead=nearest(pool,center,p=>-p.score);
  const next=s.players.length===2 && previous?getPlayer(s,previous)||api.pick(pool)
    :api.rng()<.55&&lead?lead:api.pick(pool);
  s.holder=next.id;
  const remaining=s.phase==='intro'?MODES.bomb.duration:s.left;
  s.fuse=min(remaining-.15,3+api.rng()*4);
  m.passAfter=s.t+.35;
  m.thrower=null;
  m.splash=null;
  s.thrower=null;
  s.passLock=m.passAfter;
  next.mult=1.12;
}
function startBomb(s,api) {
  data(s).reward=1;
  data(s).wind=api.rng()*TAU;
  s.zones.push(zone('safe',600,360,384));
  for(const p of s.players)p.parry=0
  lightFuse(s,api);
}
function hitBomb(s,api,a,v,type) {
  const m=data(s);
  if(a.id!==s.holder || type==='pet' || s.t<m.passAfter) return;
  if(s.players.length>=3 && m.thrower===v.id) return;
  if(v.parry>0){
    v.parry=0;m.passAfter=s.t+.48;s.passLock=m.passAfter
    api.fx('shield',v.x,v.y,v);api.score(v,2)
    api.event(v.name+' 把鞭炮拍回去了！',v)
    return
  }
  m.thrower=a.id; m.passAfter=s.t+.62; s.thrower=a.id; s.passLock=m.passAfter;
  m.latePass=s.fuse<1.5;
  a.mult=1; v.mult=1.12;
  s.holder=v.id;
  api.fx('score',v.x,v.y,v,'接棒');
}
function tickBomb(s,api,dt) {
  const z=s.zones[0], m=data(s), f=clamp(s.t/MODES.bomb.duration,0,1);
  for(const p of s.players)p.parry=max(0,p.parry-dt)
  z.r=388-233*f;
  z.x=600+Math.sin(s.t*.33+m.wind)*174*f;
  z.y=360+Math.sin(s.t*.53+m.wind)*114*f;
  s.passLock=m.passAfter; s.thrower=m.thrower;
  if(!s.holder){
    if(m.relight && s.t>=m.relight && s.left>1.2) lightFuse(s,api,m.boom);
    return;
  }
  s.fuse=max(0,s.fuse-dt);
  if (s.t>=m.reward) {
    m.reward++;
    for(const p of s.players) if(inside(p,z) && p.id!==s.holder) p.score++;
  }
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
  api.fx('burst',carrier.x,carrier.y);
  api.event(carrier.name+' 引爆鞭炮'+(victims.length>1?' · 波及 '+(victims.length-1)+' 人':''),carrier);
  carrier.mult=1;
  m.splash=victims.map(p=>p.id); m.boom=carrier.id; m.relight=s.t+1.2; m.latePass=false;
  s.holder=null; s.thrower=null;
}
function bombTarget(s,api,p) {
  const z=s.zones[0], carrier=getPlayer(s,s.holder), state=data(s);
  if(!carrier) return z;
  if(carrier===p) {
    const q=nearest(s.players,p,o=>o===p||(s.players.length>=3&&o.id===state.thrower)?Infinity:dist(p,o));
    if(!q) return z;
    return {...at(q,q),fire:dist(q,p)<160};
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
export const BALL={cut:STEAL,guard:1.1,extra:12,bowl:[109,109,109,109,104,118,122,130,138,146,152]}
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
function kick(s,api,p,x,y,force) {
  const b=s.ball, m=data(s);
  if(s.t<m.kickoff) return;
  const [nx,ny]=norm(x,y);
  const factor=(p.cards.includes('power')?1.12:1)*(p.team===m.minority && m.size===2 ? 1.23 : 1);
  b.vx=b.vx*.32+nx*force*factor;
  b.vy=b.vy*.32+ny*force*factor;
  if(p.id!==b.last) {
    const from=getPlayer(s,b.last)
    if(m.pass===b.last&&from?.team===p.team&&s.t<m.passUntil){
      api.score(from,2);api.score(p,1);api.fx('score',p.x,p.y,p,'好传！')
    }
    m.pass=null;m.assist=b.last; b.last=p.id;
  }
  const u=local(s,p);
  if(s.t>=(u.dribble||0)) {
    p.score++; u.dribble=s.t+1.8;
  }
}
// Settle the last tick first: a buzzer beater wins, a late equalizer earns overtime.
function tickBall(s,api,dt) {
  rollBall(s,api,dt);
  const b=s.ball, m=data(s);
  if(!s.golden&&s.left<=1e-6&&s.teams[0]===s.teams[1]){
    s.golden=true;s.left=BALL.extra;m.kickoff=s.t+1.1;m.assist=m.pass=b.last=null
    move(b,600,360);b.vx=b.vy=0;delete b.trapUntil
    for(const p of s.players){lineUp(s,p);p.vx=p.vy=p.charge=0}
    api.event('平局！金球决胜，先进先赢')
  }
}
function rollBall(s,api,dt) {
  const b=s.ball, m=data(s);
  if(s.t<m.kickoff) return;
  const drag=Math.pow(.52,dt);
  b.vx*=drag; b.vy*=drag;
  b.x+=b.vx*dt; b.y+=b.vy*dt;
  if(b.x<b.r || b.x>1200-b.r) {
    b.x=clamp(b.x,b.r,1200-b.r); b.vx*=-.76;
  }
  if(b.y<b.r || b.y>720-b.r) {
    b.y=clamp(b.y,b.r,720-b.r); b.vy*=-.8;
  }
  for(const p of s.players) {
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
      const [dx,dy]=norm(b.x-p.x,b.y-p.y)
      b.x=p.x+dx*55;b.y=p.y+dy*55;b.vx=p.vx;b.vy=p.vy
      continue
    }
    const [nx,ny]=norm(b.x-p.x,b.y-p.y);
    if((b.vx-p.vx)*nx+(b.vy-p.vy)*ny>50) continue;
    const intention=clamp((p.vx*nx+p.vy*ny)/205,0,1);
    kick(s,api,p,nx,ny,298+intention*167);
    u.touch=s.t+.22;
  }
  const net=s.zones.find(g=>inside(b,g));
  if(net) {
    const winning=1-net.team;
    const scorer=getPlayer(s,b.last), assist=getPlayer(s,m.assist);
    if(scorer?.team===winning) api.goal?.(scorer);
    s.teams[winning]++;
    for(const p of s.players) if(p.team===winning) {
      api.score(p,18+(p===scorer?5:p===assist?3:0));
    }
    api.fx('burst',b.x,b.y);
    api.event(scorer&&scorer.team!==winning?scorer.name+' 乌龙！ '+s.teams.join(' : '):(scorer?.team===winning?scorer.name:teamName[winning]+'队')+' 进球！ '+s.teams.join(' : '));
    move(b,600,360+(api.rng()-.5)*172);
    m.assist=b.last=null; m.kickoff=s.t+.55;delete b.trapUntil;
    s.shots.length=0;
    // The golden goal is the last kick. Leave a breath for the cheer.
    if(s.golden){m.kickoff=Infinity;s.left=min(s.left,1.5)}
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
  return {...target,aimX:goal.x,aimY:goal.y,fire:!cut&&!pass&&aligned&&d<110&&p.charge<(s.t<b.trapUntil?.85:.5),dash:pass||cut};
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
  s.boss={...center,r:73,hp,maxHp:hp};
  s.voteTime=false; s.reveal=false;
  m.telegraph=1.4; m.phase=api.rng()*TAU;
  for (const p of s.players) {
    p.vote=null; p.suspect=0;
    local(s,p).clues=new Map();
  }
}
function hurtBoss(s,api,p,amount) {
  const b=s.boss;
  if(!b || b.hp<=0 || !p || s.voteTime) return;
  b.hp=max(0,b.hp-amount);
  p.score+=amount;
  if(s.t>(data(s).hitNotice||0)) {
    api.fx('score',b.x,b.y-33,p,'−'+amount);
    data(s).hitNotice=s.t+.46;
  }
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
  const u=local(s,a);
  if(s.t<(u.nextFriendly||0)) return;
  // The medicine splashes on both neighbours. Repeated contact is evidence.
  const pair=dist(a,v)<115?[a,v]:[a]
  for(const q of pair){
    q.suspect=.86
    local(s,q).scentUntil=s.t+1.8
    for(const observer of s.players)if(observer.bot&&observer!==q&&dist(observer,q)<192){
      const seen=local(s,observer).clues
      seen.set(q.id,(seen.get(q.id)||0)+1)
    }
  }
  u.nextFriendly=s.t+.42;
  if(a.id===s.spy && b.hp<b.maxHp) {
    const heal=min(b.maxHp-b.hp,type==='dash'?4:2);
    b.hp+=heal;
    u.sabotage=(u.sabotage||0)+1;
    a.score+=min(u.sabotage%3===0?1:2,heal);
    // Healing is visible, but the source of the heal stays secret.
    api.fx('score',b.x,b.y-65,undefined,'回血 +'+heal);
  }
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
      if(!s.caught)api.score(p,22+min(6,local(s,p).sabotage||0)*8);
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
    if(s.left<1.75) revealVote(s,api);
    return;
  }
  if(!b) return;
  if(b.hp<=0 || s.left<=(s.spy?9:.12)) {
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
      s.voteTime=true; s.left=min(s.left,9);
      for(const p of s.players){p.fireCd=0;p._.brain.think=0}
      api.event((won?'年兽已击败':'年兽逃脱')+' · 点名字投票');
    } else {
      s.left=min(s.left,1);
      api.event(won?'年兽已击败':'年兽逃脱');
    }
    return;
  }
  const phase=b.hp/b.maxHp<.45;
  b.x=600+205*Math.sin(s.t*.66);
  b.y=360+126*Math.sin(s.t*1.03+m.phase);
  for(const p of s.players) {
    const u=local(s,p);
    if(dist(p,b)>b.r+23) continue;
    if(s.t>=(u.bounce||0)) {
      api.hit(null,p,'hazard',p.x-b.x,p.y-b.y,103); u.bounce=s.t+.75;
    }
  }
  if(s.t>=m.telegraph) {
    const targets=shuffled(s.players,api).slice(0,max(1,Math.ceil(s.players.length*.45)));
    for(const p of targets) danger(s,p.x,p.y,phase?118:104,phase ? .94 : 1.21);
    m.telegraph+=phase?1.96:2.62;
  }
  warnings(s,api,dt,170);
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
    return {...at(q,q),fire:p.vote!==q.id,dash:false};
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
  for(const k of ['squads','teams','ball','golden','holder','fuse','boss','spy','voteTime','reveal','caught','bossWon','beat','thrower','passLock']) delete s[k];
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
    p.dashCd<=1e-6&&s.players.some(q=>q!==p&&q.team===p.team)&&canCut(s,p))
  const p=nearest(eligible,b)
  if(!p)return
  const from=nearest(s.players,b,q=>q.team!==p.team&&q.charge>0&&dist(q,b)<107?dist(q,b):Infinity)||getPlayer(s,b.last)
  for(const q of s.players)if(q!==p&&q.team!==p.team&&dist(q,b)<107){
    q.charge=0;local(s,q).touch=s.t+.32
  }
  const [nx,ny]=norm(s.zones[1-p.team].x-p.x,360-p.y)
  move(b,clamp(p.x+nx*54,b.r,1200-b.r),clamp(p.y+ny*54,b.r,720-b.r))
  b.last=p.id;b.trapUntil=s.t+BALL.guard;m.assist=m.pass=null
  p.cut=BALL.cut;p.dashCd=.32;p.charge=0;p.fireCd=0
  api.fx('shield',p.x,p.y,p,'断球！').duel='抢断成功，快反击！'
  if(from&&from.team!==p.team)api.fx('score',from.x,from.y,from,'被断了').duel=p.name+' 断走了球'
}
// Resolve non-projectile actions after everyone has supplied their input.
export function modeActions(s,api,commands,dt){
  const m=data(s),mode=s.mode
  const hands=[]
  if(mode==='ball'){
    for(const p of s.players)p.cut=max(0,p.cut-dt)
    cutBall(s,api,commands)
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
          p.fireCd=p.fireMax;p.magnet=.84
          api.fx('score',p.x,p.y,p,'财来！')
        }
        if(secondary&&(alt||p.bot)){
          p.dashCd=p.dashMax
          const other=handTarget(s,p,k.ax,k.ay)
          if(other){
            hands.push([p,other])
            if(!other.bag)p.dashCd=.6
          }else{p.dashCd=.45;api.fx('score',p.x,p.y,p,'靠近再掏！')}
        }
        break
      }
      case 'bomb':{
        if(secondary&&alt&&s.holder&&p.id!==s.holder){
          p.parry=.52;p.dashCd=p.dashMax
          api.fx('shield',p.x,p.y,p)
        }
        // A fresh press in the final 100 ms of a handoff survives the lock.
        // Possession changes and expiry cancel it. A hold never chains passes.
        if(p.id!==s.holder||u.pass?.until<s.t)u.pass=null
        if(tap&&p.id===s.holder&&m.passAfter>s.t&&m.passAfter-s.t<=.100001)u.pass={until:m.passAfter+.04,ax:k.ax,ay:k.ay}
        if((p.bot?primary:tap||u.pass)&&p.id===s.holder&&s.t>=m.passAfter){
          const aim=u.pass||k,q=handTarget(s,p,aim.ax,aim.ay)
          u.pass=null
          if(q){p.fireCd=p.fireMax;hands.push([p,q])}
          else api.fx('score',p.x,p.y,p,s.players.length>=3&&m.thrower?'刚甩过，换个人！':'够不着！')
        }else if(tap&&!u.pass&&p.id===s.holder&&s.t<m.passAfter){
          api.fx('score',p.x,p.y,p,'还烫手，稍等！')
        }
        break
      }
      case 'ball':{
        const b=s.ball,d=dist(p,b),goal=s.zones[1-p.team]
        if(!ready||s.t<m.kickoff||s.t<b.trapUntil&&b.last!==p.id){p.charge=0;break}
        // A pass must not work as a second steal while the first one recharges.
        if(secondary&&alt&&p.cut>0&&rivalBall(s,p))break
        if(primary){
          p.charge=min(1,p.charge+dt/.76)
          u.aim=k.ax||k.ay?[dx,dy]:null
        }
        if((secondary&&alt||release&&p.charge>0)&&d<REACH.ball){
          const to=secondary&&alt?passTarget(s,p):null
          if(secondary&&alt&&!to){
            const [nx,ny]=norm(b.x-p.x,b.y-p.y)
            b.x=p.x+nx*55;b.y=p.y+ny*55
            b.vx=b.vy=0;u.touch=s.t+.48;m.pass=null
            p.dashCd=p.dashMax;p.charge=0
            api.fx('score',p.x,p.y,p,'稳稳接住！')
            break
          }
          const dir=k.ax||k.ay?[dx,dy]:u.aim
          const x=to?to.x+to.vx*.16-b.x:dir?dir[0]:goal.x-b.x
          const y=to?to.y+to.vy*.16-b.y:dir?dir[1]:goal.y-b.y
          kick(s,api,p,x,y,to?620:490+560*p.charge)
          delete b.trapUntil
          u.touch=s.t+.26;p.fireCd=p.fireMax
          if(secondary)p.dashCd=p.dashMax
          if(to){m.pass=p.id;m.passUntil=s.t+1.7}
          api.fx('kick',b.x,b.y,p,to?'传！':p.charge>.65?'大力抽射！':'推射').power=to?.5:p.charge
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
          const q=inspectTarget(s,p)
          if(!q)break
          p.dashCd=p.dashMax
          if(p.id===s.spy){
            hitBoss(s,api,p,q,'dash')
          }else{
            const clue=s.t<local(s,q).scentUntil
            if(clue){
              q.suspect=1.5;api.score(p,3);api.event(q.name+' 身上有药味！',q)
              for(const observer of s.players)if(observer.bot&&dist(q,observer)<192){
                const seen=local(s,observer).clues
                seen.set(q.id,(seen.get(q.id)||0)+2)
              }
            }else api.fx('score',q.x,q.y,q,'没闻到药味')
          }
        }
        break
      }
      case 'zone':{
        const order=k.deploy||((tap||alt)?(alt?2:1):0)
        if(order!==1&&order!==2||p.bot)break
        u.trickOrder=order
        // A special command must not also replace the troop on the same press.
        if(order===1&&guardTower(s,p)||order===2&&stealTower(s,p))break
        if(p.deployCd<=.100001)u.deploy=order
        else if(p.fireCd<=0)rally(s,api,p,order===1)
        break
      }
      case 'race':{
        p.hop=max(0,(p.hop||0)-dt)
        p.tailwind=max(0,(p.tailwind||0)-dt)
        const moving=Math.hypot(p.vx,p.vy)>80
        if(alt&&ready&&p.dashCd<=.100001)u.jumpUntil=s.t+.11
        if(!ready)u.jumpUntil=0
        if(u.jumpUntil>=s.t&&p.dashCd<=1e-6){
          u.jumpUntil=0;p.hop=.62;p.dashCd=p.dashMax;api.fx('score',p.x,p.y,p,'起！')
        }
        if(primary&&moving&&!(p.tailwind>0)){
          const slip=s.players.some(q=>q!==p&&dist(q,p)<155&&(q.x-p.x)*p.vx+(q.y-p.y)*p.vy>1)
          p.wind=min(1,p.wind+dt*(slip?1.9:.98))
          if(slip&&!p.draft)api.fx('score',p.x,p.y,p,'借个风！')
          p.draft=slip
        }else p.draft=false
        if(release&&p.wind<=.05)p.wind=0
        if(release&&p.wind>.05){
          if(p.wind>=WIND&&ready&&moving&&!(p.ribbonReadyAt>s.t)){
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
  for(const [p,q] of hands){
    if(mode==='bomb'){
      hitBomb(s,api,p,q,'pass')
      if(s.holder===q.id){
        p._.stats.pass++
        if(s.fuse<1)api.event(p.name+' 压秒甩锅！',p)
      }
    }else if(hands.some(([a,b])=>a===q&&b===p)){
      api.fx('score',p.x,p.y,p,'两手空空')
    }else if(q.bag&&q.magnet>.48){
      api.fx('shield',q.x,q.y,q,'护住了！').duel='挡住了 '+p.name+' 的掏包'
      api.fx('score',p.x,p.y,p,'扑空！').duel=q.name+' 护住了红包'
    }else if(q.bag){
      api.hit(p,q,'dash',q.x-p.x,q.y-p.y,55)
    }else api.fx('score',p.x,p.y,p,'空口袋！')
  }
  if(mode==='zone')for(const p of s.players){
    const u=local(s,p)
    if(u.deploy&&!p.bot&&p.deployCd<=1e-6){
      onDeploy(s,api,p,u.deploy);u.deploy=0
    }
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
    hurtBoss(s,api,getPlayer(s,q.owner),1);
    return true;
  }
  return false;
}
export function onPickup(s,api,p,item) {
  if(s.mode==='loot' && item.type==='coin') {
    p.bag+=item.value;
    api.fx('score',p.x,p.y,p,'+'+item.value);
  }
}
export function onAction(s,api,p,type) {
  if(s.mode!=='rhythm'||!s.beat)return
  const u=local(s,p),b=s.beat
  const left=b.n*b.duration-s.t
  const feedback=text=>{
    if(p.bot)return
    // Both buttons can arrive on one tick. Keep just the final judgement.
    if(u.pendingJudge?.at===s.t)u.pendingJudge.event.text=text
    else u.pendingJudge={at:s.t,event:api.fx('judge',p.x,p.y,p,text)}
  }
  if(u.miss)return
  if(left>b.perfect&&b.n>1&&left>b.duration-.48)return feedback('慢了')
  if(!inside(p,s.zones[0]))return feedback('先上鼓')
  if(left>b.perfect)return feedback('早了')
  if(left< -b.perfect)return feedback('慢了')
  u.taps=(u.taps||0)|(type==='fire'?1:2)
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
  if(s.mode==='race') for(const p of s.players){
    const gate=s.zones[p.next-1];
    if(gate) p.score+=(1-clamp(dist(p,gate)/900,0,1))*.9;
  }
  if(s.mode==='boss' && s.spy) {
    if(!s.reveal) revealVote(s,api);
    const spy=getPlayer(s,s.spy);
    // Later drafts raise the damage budget per combatant. Keep sabotage a
    // competitive path, without rewarding a traitor who never takes action.
    const activity=min(1,(local(s,spy).sabotage||0)/8);
    spy.score+=(data(s).spyBonus||0)+Math.round(activity*data(s).gearBonus);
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
  if(SPECIAL[s.mode]) return s.phase==='augment'?'选择你的专属强化':SPECIAL[s.mode].hint(s,p);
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
    case 'race': return '第 '+p.lap+' 圈 · 前往 '+p.next+' 号花灯';
    case 'rhythm': return '连击 '+p.streak+' · '+beatName(s.beat.note);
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
  if(!unit)return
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
    move(p,home.x+(p.team?-36:36),home.y+(home.y>360?-78:78)+(local(s,p).index-(local(s,p).teamSize-1)/2)*46);
  }
  m.guns=s.zones.map(()=>0);
}
// The flag still pays the occupying side while the hijacked gun fires
// for the other. Read all taps together, including a same-tick defense.
function sabotage(s,api,z,i){
  const m=data(s)
  const order=p=>local(s,p).trickOrder
  if(z.gunner&&s.t>=z.restore)delete z.gunner
  if(!z.raider&&!z.gunner&&!(z.sealed>s.t)){
    const thief=nearest(s.players,z,p=>{
      if(stealTower(s,p)!==z)return Infinity
      if(p.bot?api.rng()>.043:order(p)!==2)return Infinity
      return dist(z,p)
    })
    if(thief){
      z.raider=thief.id;z.trigger=s.t+1.05
      api.fx('score',z.x,z.y,thief,'偷炮中').duel='留在塔圈里，等炮口转向！'
    }
  }
  if(!z.raider)return
  const p=getPlayer(s,z.raider)
  const guard=nearest(s.players,z,q=>{
    if(q.team!==z.team||dist(q,z)>216)return Infinity
    if(q.bot?(s.t<z.trigger-.65||api.rng()>(s.difficulty==='easy'?.018:s.difficulty==='hard'?.09:.041)):order(q)!==1)return Infinity
    return dist(q,z)
  })
  if(!p||!inside(p,z)){
    if(p)api.fx('score',z.x,z.y,p,'断开').duel='离开了塔圈，偷炮失败'
    z.sealed=s.t+.85
  }else if(guard){
    const [dx,dy]=norm(p.x-z.x,p.y-z.y)
    const away=dx||dy?dx:guard.team?-1:1
    const hit=api.hit(guard,p,'pet',away,dy,167)
    api.fx('shield',z.x,z.y,guard,'抓贼！').duel='抓到 '+p.name+'！炮口保住了'
    api.fx('score',p.x,p.y,p,'被逮住').duel=guard.name+(hit?' 把你弹出了塔圈':' 拆穿了你的把戏')
    z.sealed=s.t+3
    api.score(guard,2)
  }else if(s.t>=z.trigger){
    z.gunner=p.id;z.restore=s.t+3.2;z.sealed=z.restore+1.4
    m.guns[i]=s.t
    api.fx('burst',z.x,z.y,p,'炮口掉头！').duel='炮口掉头！让他们吃自己的炮'
    api.score(p,2)
    for(const q of s.players)if(q.team===z.team&&dist(q,z)<328)api.fx('score',q.x,q.y,q,'当心！').duel=p.name+' 偷换了炮口！'
  }else return
  delete z.raider;delete z.trigger
}
function tickZone(s,api,dt) {
  tickSquads(s,api,dt);
  const m=data(s);
  const payout=s.t+1e-6>=m.income;
  if(payout) m.income++;
  for(const [i,z] of s.zones.entries()) {
    if(z.team!==-1)sabotage(s,api,z,i)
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
      if(q && owner && dist(z,q)<328) {
        api.shot(owner,z.x,z.y,q.x-z.x+q.vx*.15,q.y-z.y+q.vy*.15);
        m.guns[i]=s.t+(z.gunner?.8:m.minority===z.team && m.size<3 ? .85 : 1.55);
      }
    }
  }
  for(const p of s.players)local(s,p).trickOrder=0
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
  const [nx,ny]=norm(first.x-last.x,first.y-last.y);
  // Two staggered lanes on the straight. Outside a gate, start from equal range.
  const order=shuffled(s.players,api), n=order.length;
  for(const [i,p] of order.entries()) {
    const lane=(i%5-(min(n,5)-1)/2)*47;
    const back=(custom?dist(first,last):215)+Math.floor(i/5)*48;
    const q=field(first.x-nx*back-ny*lane,first.y-ny*back+nx*lane);
    move(p,q.x,q.y);
    p.angle=Math.atan2(ny,nx);p.next=p.lap=1;p.wind=p.tailwind=p.hop=0;
  }
  data(s).hazard=4.5;
}
// A streamer stays across the road for one pursuer. A clean jump turns the
// leader's trap into a slingshot. Brief grace covers a pile-up at one gate.
function ribbons(s,api){
  for(let i=s.zones.length-1;i>=6;i--){
    const z=s.zones[i]
    if(z.type!=='ribbon')continue
    const age=s.t-z.start
    if(age>3.25){s.zones.splice(i,1);continue}
    if(age<.23)continue
    const p=nearest(s.players,z,q=>q.id===z.owner||local(s,q).clear>s.t||!inside(q,z)?Infinity:dist(q,z))
    if(!p)continue
    const maker=getPlayer(s,z.owner)
    local(s,p).clear=s.t+1.25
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
  ribbons(s,api)
  const front=max(...s.players.map(p=>p.lap*6+p.next))
  for(const p of s.players) {
    if(p.snag>0)p.snag=max(0,p.snag-dt)
    const gate=s.zones[p.next-1];
    if(inside(p,gate)) {
      // A missed gate still needs to be taken in order. Give a distant
      // chaser a gust on the way out, without awarding any free gates.
      if(front-(p.lap*6+p.next)>=2){
        p.tailwind=max(p.tailwind,.67)
        api.fx('score',p.x,p.y,p,'过门借风！')
      }
      const lap=p.next===6;
      p.next=lap?1:p.next+1;
      if(lap) p.lap++;
      p.dashCd=max(0,p.dashCd-.76);
      api.score(p,lap?8:5);
      if(lap) api.fx('score',p.x,p.y-36,p,'第 '+p.lap+' 圈');
    }
  }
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
function newPad(s,api) {
  const z=s.zones[0];
  let q;
  for(let i=0;i<20;i++) {
    const a=api.rng()*TAU, r=265+api.rng()*108;
    q={x:z.x+r*Math.cos(a),y:z.y+r*Math.sin(a)};
    if(q.x>134 && q.x<1066 && q.y>144 && q.y<576) break;
  }
  z.x=clamp(q.x,134,1066); z.y=clamp(q.y,144,576); z.progress=0;
  s.beat.time+=s.beat.duration;
  s.beat.n++;s.beat.note=s.beat.n%4===0?3:api.rng()<.5?1:2;
  for(const p of s.players) {
    const u=local(s,p);
    u.perfect=u.onPad=u.miss=false;u.taps=0;
    u.tap=api.rng()<(s.difficulty==='easy' ? .25 : s.difficulty==='hard' ? .88 : .57);
  }
}
function startRhythm(s,api) {
  s.beat={duration:2,perfect:.22,time:2,n:1,note:1};
  s.zones.push(zone('drum',600,360,105+min(10,s.players.length)*3,{progress:0}));
  for(const p of s.players) {
    p.streak=0;
    local(s,p).tap=api.rng()<.46;
  }
}
function tickRhythm(s,api,dt) {
  const b=s.beat,z=s.zones[0];
  b.time=b.n*b.duration-s.t;
  z.progress=clamp(1-b.time/b.duration,0,1);
  if(b.time<=1e-6) {
    for(const p of s.players) if(inside(p,z)) local(s,p).onPad=true;
  }
  if(b.time>-b.perfect) return;
  // Wait out the late window. One shared pulse regardless of player count,
  // so the first tap can never push a second player off before judging them.
  const leaders=s.players.filter(p=>local(s,p).perfect)
  for(const p of s.players) {
    const u=local(s,p);
    if(!u.miss&&(u.onPad||u.perfect)) {
      p.streak++;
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
  if(s.left>1) newPad(s,api);
  else {s.beat.n++;s.beat.time=s.beat.duration;}
}
function rhythmTarget(s,api,p) {
  const z=s.zones[0];
  if(!z) return {...center,dash:false,fire:false};
  const u=local(s,p), a=u.style*2.4;
  const fire=u.tap && s.beat.time<=.075 && s.beat.time>-.1;
  return {x:z.x+Math.cos(a)*54,y:z.y+Math.sin(a)*54,
    dash:fire&&!!(s.beat.note&2),fire:fire&&!!(s.beat.note&1)};
}
