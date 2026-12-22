// One set of round rules powers practice, rooms and the bot tournament tests.
// All distances are world pixels. Clocks are simulation seconds.
import {SPECIAL,SPECIAL_MODES} from './expansion.js'
export const MODES = {
  ...SPECIAL_MODES,
  loot:   { name:'年货夺金', duration:38, desc:'捡红包，进金圈翻倍存分。一次交 5 个额外得 3 分，冲撞能抢走别人的红包。' },
  bomb:   { name:'烫手鞭炮', duration:38, desc:'躲在安全圈里得分。拿到鞭炮就击中别人传出去，爆炸前离它远点。' },
  ball:   { name:'元宵足球', duration:40, desc:'把元宵送进对方球门。跑动、冲刺、烟花都能击球。少人方守小门。' },
  boss:   { name:'年兽疑云', duration:42, desc:'躲开红圈，合力击败年兽。4 人起有内鬼，能打队友给年兽回血。最后击中嫌疑人投票。' },
  zone:   { name:'炮塔争夺', duration:38, desc:'站圈占塔，每秒得分。派护卫挡弹守近塔，或派快攻抢新塔。每 7 秒可换兵。' },
  race:   { name:'花灯竞速', duration:36, desc:'按顺序穿过亮起的花灯。过门能缩短冲刺冷却，跑得最远的人赢。' },
  rhythm: { name:'节拍擂台', duration:37, desc:'光圈合拢时站在鼓面上得分。踩点发射或冲刺有额外奖励，连击再加分。' }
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
    for(const p of s.players) if(inside(p,z) && !p.dashing) {
      api.hit(null,p,'hazard',p.x-z.x,p.y-z.y,power);
    }
    s.zones.splice(i,1);
  }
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
    const y=360+(i-(sizes[p.team]-1)/2)*104;
    const x=245+(i%2)*70;
    move(p,p.team?1200-x:x,y);
    p.angle=p.team?Math.PI:0;
    local(s,p).index=i;
    local(s,p).teamSize=sizes[p.team];
    if (sizes[p.team]<sizes[1-p.team]) p.mult=m.size===1 && s.mode==='zone'?1.26:1.1;
  }
}

// Red envelopes. Depositing at five or ten units rewards a riskier route.
function cashValue(n) { return 2*n+Math.floor(n/5)*3; }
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
  for(const p of s.players) p.bag=0;
  for(let i=0;i<9+3*s.players.length;i++) scatter(s,api);
}
function tickLoot(s,api,dt) {
  const m=data(s),z=s.zones[0];
  z.x=600+Math.sin(s.t*.39)*222*m.side;
  z.y=360+Math.sin(s.t*.76)*125;
  for(const p of s.players) if(p.bag>0 && inside(p,z)) {
    const n=p.bag;
    api.score(p,cashValue(n));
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
    const n=min(2,v.bag);
    v.bag-=n; a.bag+=n;
    api.fx('score',a.x,a.y,a,'抢到 '+n);
  } else if(type==='fire') {
    const angle=api.rng()*TAU;
    const q=field(v.x+Math.cos(angle)*76,v.y+Math.sin(angle)*76);
    api.item(q.x,q.y,'coin',1,12);
    v.bag--;
  }
}
function lootTarget(s,api,p) {
  const u=local(s,p);
  const z=s.zones[0];
  if (p.bag>=5+u.style%3 || (p.bag>=2 && dist(z,p)<130) || s.left<3.7) u.deposit=true;
  if(!p.bag) u.deposit=false;
  if(u.deposit) return {x:z.x,y:z.y,dash:dist(p,z)>202};
  const coin=nearest(s.items,p,q=>q.type==='coin'?dist(q,p)/(q.value**.58):Infinity);
  const foe=nearest(s.players,p,q=>q!==p && q.bag>1?dist(q,p):Infinity);
  if (foe && dist(foe,p)<180 && p.dashCd<.25 && (u.style%2 || !coin)) {
    return {...at(foe,foe),dash:true};
  }
  return coin?{x:coin.x,y:coin.y,dash:dist(p,coin)>235}:z;
}

// A countdown makes early handoffs safe, late ones powerful. No one sits out.
function lightFuse(s,api,previous) {
  const m=data(s);
  const pool=s.players.filter(p=>p.id!==previous);
  const next=api.pick(pool.length?pool:s.players);
  s.holder=next.id;
  const remaining=s.phase==='intro'?MODES.bomb.duration:s.left;
  s.fuse=min(remaining-.15,s.t<15?5.5:s.t<29?4.5:3.5);
  m.passAfter=s.t+.35;
  m.thrower=null;
  next.mult=1.12;
}
function startBomb(s,api) {
  data(s).reward=1;
  data(s).wind=api.rng()*TAU;
  s.zones.push(zone('safe',600,360,384));
  lightFuse(s,api);
}
function hitBomb(s,api,a,v,type) {
  const m=data(s);
  if(a.id!==s.holder || type==='pet' || s.t<m.passAfter) return;
  m.thrower=a.id; m.passAfter=s.t+.62;
  a.mult=1; v.mult=1.12;
  s.holder=v.id;
  api.fx('score',v.x,v.y,v,'接棒');
}
function tickBomb(s,api,dt) {
  const z=s.zones[0], m=data(s), f=clamp(s.t/MODES.bomb.duration,0,1);
  z.r=388-233*f;
  z.x=600+Math.sin(s.t*.33+m.wind)*174*f;
  z.y=360+Math.sin(s.t*.53+m.wind)*114*f;
  s.fuse=max(0,s.fuse-dt);
  if (s.t>=m.reward) {
    m.reward++;
    for(const p of s.players) if(inside(p,z)) p.score++;
  }
  if(s.fuse>0 || !s.holder) return;
  const carrier=getPlayer(s,s.holder);
  const passer=getPlayer(s,m.thrower);
  if(!carrier) return;
  const victims=[];
  for (const p of s.players) {
    if(dist(carrier,p)<=125) {
      victims.push(p);
      api.hit(null,p,'hazard',p.x-carrier.x,p.y-carrier.y,186);
    } else if(inside(p,z)) api.score(p,4);
  }
  if(passer && !victims.includes(passer)) api.score(passer,3);
  api.fx('burst',carrier.x,carrier.y);
  api.event(carrier.name+' 引爆鞭炮'+(victims.length>1?' · 波及 '+(victims.length-1)+' 人':''),carrier);
  carrier.mult=1;
  if(s.left>1.2) lightFuse(s,api,carrier.id);
  else s.holder=null;
}
function bombTarget(s,api,p) {
  const z=s.zones[0], carrier=getPlayer(s,s.holder);
  if(!carrier) return z;
  if(carrier===p) {
    const q=nearest(s.players,p,o=>o===p?Infinity:dist(p,o));
    if(!q) return z;
    return {...at(q,q),fire:true,dash:dist(q,p)<211 && dist(q,p)>62};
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
  return { ...field(x,y),aimX:carrier.x,aimY:carrier.y,dash:d<137 && s.fuse<1.6 };
}

// Giant tangyuan football. A kick has a minimum impulse for mobile players.
// Last two different touches award a scorer and an assist, excluding own goals.
function startBall(s,api) {
  makeTeams(s,api);
  const m=data(s);
  // For odd rooms, shrink the short-handed goal and increase its target.
  const bias=m.minority===null?0:m.size===2?37:m.size===1?26:14;
  const radius=team=>109+(team===m.minority?-bias:bias);
  s.zones.push(zone('goal',68,360,radius(0),{team:0}),zone('goal',1132,360,radius(1),{team:1}));
  s.ball={...center,r:34,vx:0,vy:0,last:null};
  data(s).kickoff=0;
}
function kick(s,p,x,y,force) {
  const b=s.ball, m=data(s);
  if(s.t<m.kickoff) return;
  const [nx,ny]=norm(x,y);
  const factor=(p.cards.includes('power')?1.12:1)*(p.team===m.minority && m.size===2 ? 1.23 : 1);
  b.vx=b.vx*.32+nx*force*factor;
  b.vy=b.vy*.32+ny*force*factor;
  if(p.id!==b.last) {
    m.assist=b.last; b.last=p.id;
  }
  const u=local(s,p);
  if(s.t>=(u.dribble||0)) {
    p.score++; u.dribble=s.t+1.8;
  }
}
function tickBall(s,api,dt) {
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
    const d=dist(p,b), u=local(s,p);
    if(d>=b.r+24 || s.t<(u.touch||0)) continue;
    const [nx,ny]=norm(b.x-p.x,b.y-p.y);
    if(!p.dashing && (b.vx-p.vx)*nx+(b.vy-p.vy)*ny>50) continue;
    const intention=clamp((p.vx*nx+p.vy*ny)/205,0,1);
    kick(s,p,nx,ny,p.dashing?800:298+intention*167);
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
    api.event((scorer?.team===winning?scorer.name:teamName[winning]+'队')+' 进球！ '+s.teams.join(' : '));
    move(b,600,360+(api.rng()-.5)*172);
    m.assist=b.last=null; m.kickoff=s.t+.55;
    s.shots.length=0;
  }
}
function ballTarget(s,api,p) {
  const b=s.ball, goal=s.zones[1-p.team], u=local(s,p);
  const dir=p.team?-1:1, d=dist(p,b);
  const [nx,ny]=norm(goal.x-b.x,goal.y-b.y);
  const aligned=(b.x-p.x)*nx+(b.y-p.y)*ny>max(.6*d,0);
  const goalie=(u.teamSize>=3 || (s.players.length===5 && u.teamSize===2)) && u.index===0;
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
  const lead=clamp(d/635,0,.62);
  return {...target,aimX:b.x+b.vx*lead*.62,aimY:b.y+b.vy*lead*.62,
    fire:aligned && d<570, dash:!defend && aligned && d>74 && d<221};
}

// The monster is a public target. A traitor can secretly trade damage for healing.
// Players see a short suspicious flash on all friendly hits, including accidents.
function startBoss(s,api) {
  const n=s.players.length, m=data(s);
  s.spy=n>=4?api.pick(s.players).id:null;
  const fighters=n-(s.spy?1:0);
  // Account for previously drafted damage cards without cancelling their advantage.
  const gear=s.players.reduce((n,p)=>n+(p.cards.includes('rapid')?10:0)
    +(p.cards.includes('barrage')?26:0)+(p.cards.includes('turret')?4:0),0);
  const challenge=s.difficulty==='easy'?38:s.difficulty==='hard'?49:45;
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
  a.suspect=.75;
  // An observer can only remember suspicious shots they were near enough to see.
  // There is no privileged access to the spy identity in the voting AI.
  for(const observer of s.players) if(observer.bot && observer!==a && dist(observer,a)<314) {
    const seen=local(s,observer).clues;
    seen.set(a.id,(seen.get(a.id)||0)+1);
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
      if(!s.caught) api.score(p,26);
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
      api.event((won?'年兽已击败':'年兽逃脱')+' · 击中嫌疑人投票');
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
    if(p.dashing && s.t>=(u.ram||0)) {
      hurtBoss(s,api,p,3); u.ram=s.t+.42;
    } else if(!p.dashing && s.t>=(u.bounce||0)) {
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
      const noise=s.difficulty==='easy'?23:s.difficulty==='hard'?8:15;
      u.accuse=nearest(rivals,p,q=>-(u.clues.get(q.id)||0)+api.rng()*noise);
    }
    const q=u.accuse;
    return {...at(q,q),fire:p.vote!==q.id,dash:false};
  }
  const angle=u.style*2.4+s.t*.33;
  let target=field(b.x+Math.cos(angle)*254,b.y+Math.sin(angle)*220);
  const threat=nearest(s.zones,p,z=>dist(p,z)-z.r);
  if(threat && dist(p,threat)<threat.r+12) {
    const dx=p.x-threat.x,dy=p.y-threat.y;
    const [nx,ny]=norm(dx||Math.cos(angle),dy||Math.sin(angle));
    target=field(threat.x+nx*(threat.r+81),threat.y+ny*(threat.r+81));
  }
  if(p.id===s.spy && b.hp<b.maxHp-3 && api.rng()<.8) {
    const q=nearest(s.players,p,q=>q===p?Infinity:dist(p,q));
    if(q) return {...at(q,target),fire:true,dash:dist(p,q)<165 && api.rng()<.2};
  }
  return {...at(b,target),fire:true,dash:!!threat && inside(p,threat) && threat.time<.52};
}

export function startMode(s,api) {
  for(const k of ['squads','teams','ball','holder','fuse','boss','spy','voteTime','reveal','caught','bossWon','beat']) delete s[k];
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
    if(p) kick(s,p,q.vx,q.vy,q.type==='pet'?335:566);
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
  if(s.mode==='rhythm' && s.beat && Math.abs(s.beat.time)<=s.beat.perfect && s.zones.some(z=>inside(p,z))) {
    local(s,p).perfect=true;
  }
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
    case 'loot': return p.bag?'携带 '+p.bag+' · 进金圈存 '+cashValue(p.bag)+' 分':'拾取红包 · 进金圈存分';
    case 'bomb': return s.holder===p.id?'你拿着鞭炮！击中别人传走':'留在圈里，远离鞭炮';
    case 'ball': return teamName[p.team]+'队 · 红 '+s.teams[0]+' : '+s.teams[1]+' 蓝 · 攻'+(p.team?'左':'右')+'门';
    case 'boss': {
      if(s.reveal) return '内鬼 '+getPlayer(s,s.spy)?.name+(s.caught?' 被揪出':' 逃脱');
      if(s.voteTime) return p.vote?'已投 '+getPlayer(s,p.vote)?.name+' · 可改票':'击中你怀疑的人投票';
      return p.id===s.spy?'你是内鬼 · 打队友给年兽回血':s.players.length>=4?'打年兽 · 留意谁在攻击队友':'集火年兽，躲开红圈';
    }
    case 'zone': return teamName[p.team]+'队 · 红 '+s.teams[0]+' : '+s.teams[1]+' 蓝 · '+(p.deployCd>0?'站圈占塔':'派兵占塔');
    case 'race': return '第 '+p.lap+' 圈 · 前往 '+p.next+' 号花灯';
    case 'rhythm': return '连击 '+p.streak+' · 光圈合拢时开火';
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
  u.base=goal; u.swing=s.t+.22; u.rammed=new Map();
  p.deployCd=p.deployMax;
  return true;
}
function squadGoal(s,p,guard) {
  const frontline=guard?[]:s.zones.filter(z=>z.team!==p.team);
  return nearest(frontline.length?frontline:s.zones,p);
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
function tickSquads(s,api,dt) {
  for(const p of s.players) {
    p.deployCd=max(0,p.deployCd-dt);
    const u=local(s,p);
    if(p.bot && !p.deployCd && s.t>=u.orderAt) {
      const z=nearest(s.zones,p);
      const hold=dist(p,z)<155 && (z.team!==p.team || z.progress>0);
      onDeploy(s,api,p,api.rng()<(hold ? .64 : .28)?1:2);
      u.orderAt=s.t+p.deployMax+api.rng()*1.3;
    }
  }
  const strikes=[];
  for(const q of s.squads) {
    const owner=getPlayer(s,q.owner), guard=q.type===1;
    q.ttl-=dt;
    q.attack=max(0,q.attack-dt);
    if(!owner || q.hp<=0 || q.ttl<=0) continue;
    const u=local(s,owner);
    for(const p of s.players) {
      if(p.team===q.team || !p.dashing || dist(p,q)>24+q.r || s.t<(u.rammed.get(p.id)||0)) continue;
      q.hp-=2; u.rammed.set(p.id,s.t+.32);
      api.fx('hit',q.x,q.y);
    }
    if(q.hp<=0) continue;
    if(!guard && u.base.team===q.team) u.base=squadGoal(s,q,false);
    const z=u.base;
    const enemy=nearest(s.squads,q,v=>v.team!==q.team && v.hp>0?dist(v,q):Infinity);
    const duel=enemy && dist(q,enemy)<(guard?125:84);
    const angle=TAU*u.index/u.teamSize+(q.team?Math.PI:0);
    const target=duel?enemy:{x:z.x+Math.cos(angle)*65,y:z.y+Math.sin(angle)*65};
    const [nx,ny]=norm(target.x-q.x,target.y-q.y);
    const speed=clamp((dist(q,target)-(duel?35:0))/dt,0,guard?106:242);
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
  m.guns=s.zones.map(()=>0);
}
function tickZone(s,api,dt) {
  tickSquads(s,api,dt);
  const m=data(s);
  const payout=s.t+1e-6>=m.income;
  if(payout) m.income++;
  for(const [i,z] of s.zones.entries()) {
    const occupants=s.players.filter(p=>inside(p,z));
    const units=s.squads.filter(q=>inside(q,z));
    const present=occupants.length+units.length;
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
        const winners=new Set(occupants.filter(p=>p.team===leader));
        for(const unit of units) if(unit.team===leader) winners.add(getPlayer(s,unit.owner));
        z.owner=winners.values().next().value.id;
        for(const p of winners) api.score(p,3);
        api.fx('score',z.x,z.y,undefined,teamName[leader]+'队占领');
        m.guns[i]=s.t+.55;
      }
    } else if(!present || (advantage && leader===z.team)) {
      z.progress=max(0,z.progress-dt*(present ? .75 : .18));
      if(z.progress===0) z.capturing=-1;
    }
    if(z.team===-1) continue;
    if(payout) {
      s.teams[z.team]++;
      for(const p of s.players) if(p.team===z.team) p.score++;
    }
    if(s.t>=m.guns[i]) {
      const q=nearest(s.players.concat(s.squads),z,p=>p.team===z.team?Infinity:dist(z,p));
      const owner=getPlayer(s,z.owner);
      if(q && owner && dist(z,q)<328) {
        api.shot(owner,z.x,z.y,q.x-z.x+q.vx*.15,q.y-z.y+q.vy*.15);
        m.guns[i]=s.t+(m.minority===z.team && m.size<3 ? .85 : 1.55);
      }
    }
  }
}
function zoneTarget(s,api,p) {
  const u=local(s,p);
  if(!u.tower || s.t>u.rethink || (u.tower.team===p.team && !u.tower.progress && !u.guard)) {
    u.guard=u.index===0 && u.teamSize>=3 && s.t<23;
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
// part of the dash, so chaining a racing line matters more than farming hits.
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
    p.angle=Math.atan2(ny,nx); p.next=p.lap=1;
  }
  data(s).hazard=4.5;
}
function tickRace(s,api,dt) {
  for(const p of s.players) {
    const gate=s.zones[p.next-1];
    if(inside(p,gate)) {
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
  const cutting=s.difficulty==='hard'?43:s.difficulty==='easy'?4:24;
  const d=dist(p,z);
  return {x:z.x+nx*cutting,y:z.y+ny*cutting,dash:d>195 && (s.difficulty!=='easy' || api.rng()<.28)};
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
  s.beat.n++;
  for(const p of s.players) {
    const u=local(s,p);
    u.perfect=u.onPad=false;
    u.tap=api.rng()<(s.difficulty==='easy' ? .25 : s.difficulty==='hard' ? .88 : .57);
  }
}
function startRhythm(s,api) {
  s.beat={duration:2,perfect:.22,time:2,n:1};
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
  for(const p of s.players) {
    const u=local(s,p);
    if(u.onPad || u.perfect) {
      p.streak++;
      const bonus=2+min(3,Math.floor(p.streak/3))+(u.perfect?3:0);
      p.score+=bonus;
      api.fx('score',p.x,p.y,p,(u.perfect?'完美 ':'')+'+'+bonus);
    } else p.streak=0;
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
    dash:dist(p,z)>264 && s.beat.time<1.46,fire};
}
