import {createRelay,stepRelay,snapshotRelay} from './relay.js'
// One simulation for the room server and local practice. Times are seconds.
import {SPECIAL,dealAugments,selectAugments} from './expansion.js'
import {MAPS,mapChoice} from './fuse-map.js'
import * as modes from './modes.js';
import { sanitizeCourse } from './course.js';
import {createFeast,stepFeast,snapshotFeast,isPrivateFeast} from './feast/index.js';

const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const axis = x => Number.isFinite(x) ? clamp(x, -1, 1) : 0;

function unit(x, y, angle = 0) {
  const mag = Math.hypot(x, y);
  return mag > .001 ? [x / mag, y / mag] : [Math.cos(angle), Math.sin(angle)];
}

// Per-room randomness makes full matches reproducible in tests.
function randomSequence(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function shuffle(values, rng) {
  const copy = values.slice();
  for (let i = copy.length - 1; i > 0; --i) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const MODES = modes.MODES;
export const CARDS = {
  turret:  {name:'炮台年糕', desc:'冲刺起点留下炮台，自动射击 6 秒。只能放一个。'},
  barrage: {name:'三响礼花', desc:'一炮三发，两侧小炮射程稍短。'},
  shield:  {name:'金钟罩', desc:'挡下一次攻击，每 7 秒重新套盾。'},
  charge:  {name:'风火轮', desc:'冲刺冷却从 2 秒减到 1.35 秒。'},
  rapid:   {name:'连珠炮', desc:'连发速度提升 50%，每秒三炮。'},
  boots:   {name:'脚底抹油', desc:'跑速提升 20%，走位更灵活。'},
  power:   {name:'大力出奇迹', desc:'击退距离增加 55%，把对手撞出圈。'},
  bounce:  {name:'回马炮', desc:'烟花能弹墙两次，射程翻倍。'},
  armor:   {name:'稳如老狗', desc:'被击退距离和眩晕时间减半。'},
};

const W = 1200, H = 720, R = 24, CORNER = 85, SPEED = 205, SHOT_SPEED = 635;
const has = (p, id) => p.cards.includes(id);
const stateOf = (obj, value) => Object.defineProperty(obj, '_', {value, writable: true});
const byId = (s,id) => s.players.find(p => p.id === id);
const sameTeam = (a,b) => a?.team != null && a.team === b.team;

// Clamp the centre of a disc, including at the four rounded corners.
// Return its outward contact normal so shots can ricochet.
function constrain(p, r) {
  const cx = clamp(p.x,CORNER,W-CORNER), cy = clamp(p.y,CORNER,H-CORNER);
  const dx = p.x-cx, dy = p.y-cy, mag = Math.hypot(dx,dy);
  if (mag <= CORNER-r) return null;
  const nx=dx/mag, ny=dy/mag;
  p.x = cx+nx*(CORNER-r);
  p.y = cy+ny*(CORNER-r);
  return [nx,ny];
}

function makeApi(s, rng) {
  function fx(type,x,y,p,text) {
    const event = {id:++s._.seq,type,x,y};
    if (p != null) event.pid = p.id ?? p;
    if (text != null) event.text = String(text);
    // Keep short bursts around long enough for lower-rate snapshots.
    stateOf(event,{ttl:.65});
    s.events.push(event);
    if (s.events.length > 44) s.events.shift();
    return event;
  }
  function event(text,p) {
    s._.nextQuip=s.t+4.5;
    return fx('notice',p?.x??W/2,p?.y??H/2,p,text);
  }
  function quip(text,p) {
    if(s.t>=s._.nextQuip && s.left>1.7) event(text,p);
  }
  function score(p,n) {
    if (!Number.isFinite(n) || n===0) return;
    p.score+=n;
    fx('score',p.x,p.y,p,n>0?'+'+n:String(n));
  }
  function point(margin=48) {
    const m=clamp(margin,0,H/2);
    const p={x:m+rng()*(W-2*m),y:m+rng()*(H-2*m)};
    if(m<CORNER) constrain(p,m);
    return p;
  }
  function item(x,y,type,value=1,ttl=30) {
    const obj = {id:++s._.seq,x,y,type,value,ttl};
    s.items.push(obj);
    return obj;
  }
  function shot(owner,x,y,dirX,dirY,type='pet') {
    const [nx,ny] = unit(dirX,dirY);
    const bounces = owner && type==='fire' && has(owner,'bounce') ? 2 : 0;
    const projectile = {id:++s._.seq,x,y,vx:nx*SHOT_SPEED,vy:ny*SHOT_SPEED,
      type,owner:owner?.id??null,ttl:bounces ? 2 : 1};
    stateOf(projectile,{bounces,met:new Set()});
    s.shots.push(projectile);
    return projectile;
  }
  function hit(attacker,victim,type,dx,dy,power) {
    if (!victim || attacker===victim || sameTeam(attacker,victim)) return false;
    if (s.mode==='boss' && attacker) {
      modes.onHit(s,api,attacker,victim,type);
      return true;
    }
    if (victim.inv>0) return false;
    if (victim.dashing>0 && type!=='dash' && attacker) {
      victim._.stats.dodge++;
      return false;
    }
    if (victim.shield) {
      victim._.stats.block++;
      victim.shield=false;
      victim._.shieldWait=7;
      victim.inv=.4;
      fx('shield',victim.x,victim.y,victim);
      return false;
    }
    const ram = type==='dash';
    const factor = has(victim,'armor')?.5:1;
    let force = (power??(ram?140:type==='pet'?39:63)) * factor;
    if(attacker && has(attacker,'power')) force*=1.55;
    const [nx,ny] = unit(dx,dy);
    victim._.kx=nx*force; victim._.ky=ny*force;
    victim.dashing=0;
    victim.stun=Math.max(victim.stun,(ram?.21:.085)*factor);
    victim.inv=ram?.58:.38;
    fx('hit',victim.x,victim.y,victim);
    if (attacker) {
      victim._.stats.tank++;
      const stats=attacker._.stats;
      if(ram) {
        stats.ram++;
        attacker._.chain++;
        if(attacker._.chain===2) quip(attacker.name+' 一头撞翻两位亲戚',attacker);
      }
      else if(type==='pet') stats.turret++;
      else stats.hit++;
      const before=s.holder, bag=victim.bag;
      modes.onHit(s,api,attacker,victim,type);
      if(before===attacker.id && s.holder===victim.id) {
        stats.pass++;
        if(s.fuse<.85) quip(attacker.name+' 压秒甩锅！',attacker);
      }
      if(ram && bag>=5 && victim.bag<bag) quip(attacker.name+' 给自己撞了个年终奖',attacker);
    }
    return true;
  }
  const api={rng,pick:a=>a[Math.floor(rng()*a.length)],dist,point,score,item,hit,event,quip,fx,shot,
    goal:p=>{p._.stats.goals++;}};
  return api;
}

function spawnPlayer(identity,i,count,rng,angleOffset) {
  const angle=angleOffset+i*TAU/count;
  const p={
    id:identity.id, name:identity.name, skin:identity.skin, bot:!!identity.bot,
    x:W/2+Math.cos(angle)*365, y:H/2+Math.sin(angle)*218, vx:0, vy:0,
    score:0,points:identity.points??0,offers:[],choice:-1,cards:identity.cards?.slice()??[],
    angle:angle+Math.PI,dashCd:0,fireCd:0,dashing:0,stun:0,inv:0,mult:1
  };
  p.shield=has(p,'shield');
  p.fireMax=has(p,'rapid') ? 1/3 : .5;
  p.dashMax=has(p,'charge')?1.35:2;
  stateOf(p,{
    stats:identity._?.stats??{
      hit:0,ram:0,turret:0,dodge:0,clash:0,tank:0,block:0,pass:0,pick:0,
      lap:0,streak:0,escape:0,catch:0,dash:0,goals:0
    },
    shieldWait:0, chain:0, kx:0, ky:0, mx:0, my:0, dx:0, dy:0,
    met:new Set(), brain:{think:.15+rng()*.4,keys:{}}, fire:false,dash:false
  });
  return p;
}

function beginRound(s,roster) {
  const {api,playlist} = s._;
  s.round++;
  s.mode=playlist[s.round-1];
  s.phase='intro'; s.t=0; s.left=3.5;
  if(s.mode==='fuse'&&s._.map){
    const id=mapChoice(s._.map)
    s.map=id==='random'?api.pick(Object.keys(MAPS)):id
    s.hex=true
  }else{delete s.map;delete s.hex}
  s._.nextQuip=2.5;
  s.items=[]; s.shots=[]; s.turrets=[]; s.events=[];
  const angle=api.rng()*TAU;
  s.players=roster.map((entry,i)=>spawnPlayer(entry,i,roster.length,api.rng,angle));
  for(const key of ['mine','raid','half','deal','stage','level','tier'])delete s[key]
  modes.startMode(s,api);
  if(SPECIAL[s.mode])dealAugments(s,1)
}

export function createGame(roster, settings={}) {
  if (!Array.isArray(roster) || !roster.length || roster.length>10) throw new RangeError('每局支持 1 到 10 位玩家');
  if (settings.modes?.[0]==='relay')return createRelay(roster,settings,randomSequence(settings.seed??Math.random()*4294967296),createGame)
  if (settings.modes?.[0]==='feast') return createFeast(roster,settings);
  let playlist = Array.isArray(settings.modes) ? settings.modes.filter(k=>Object.hasOwn(MODES,k)).slice(0,9) : [];
  if (!playlist.length) playlist=['loot','bomb','ball'];
  const difficulty=['easy','normal','hard'].includes(settings.difficulty)?settings.difficulty:'normal';
  const rng=randomSequence(settings.seed??Math.random()*4294967296);
  const s={round:0,total:playlist.length,difficulty,lastModeResult:[]};
  stateOf(s,{playlist,map:settings.map,seq:0,course:sanitizeCourse(settings.course)});
  s._.api=makeApi(s,rng);
  beginRound(s,roster);
  return s;
}

// Prefer a distinctive achievement, then use the player's strongest remaining
// category. A trophy always quotes that player's actual total, even in a tie.
const TROPHIES=[
  ['snatches',n=>'截宝高手·'+n+'次'],
  ['kills',n=>'烟花神射·'+n+'次'],
  ['hauled',n=>'金钩达人·'+n+'件'],
  ['escape',()=> '内鬼成功逃脱'],
  ['catch',n=>'揪出内鬼'+n+'次'],
  ['goals',n=>'黄金右脚·进'+n+'球'],
  ['streak',n=>'鼓王·连击'+n+'拍'],
  ['pass',n=>'鞭炮快递·传'+n+'次'],
  ['ram',n=>'肉弹战车·撞'+n+'次'],
  ['pick',n=>'拾荒高手·捡'+n+'包'],
  ['turret',n=>'援军命中'+n+'次'],
  ['lap',n=>'风驰电掣·跑'+n+'圈'],
  ['dodge',n=>'闪过烟花'+n+'次'],
  ['clash',n=>'顶牛对撞'+n+'次'],
  ['block',n=>'金钟罩·挡'+n+'次'],
  ['hit',n=>'烟花命中'+n+'次'],
  ['dash',n=>'冲刺'+n+'次'],
  ['tank',n=>'扛下'+n+'次攻击']
];
function awardTitles(players) {
  const assigned=new Set();
  for(const [stat,describe] of TROPHIES){
    let best=null,n=0;
    for(const p of players){
      if(!assigned.has(p) && p._.stats[stat]>n){ best=p; n=p._.stats[stat]; }
    }
    if(best){
      best.title=describe(n);
      assigned.add(best);
    }
  }
  for(const p of players) if(!assigned.has(p)){
    p.title=p._.stats.hit?'烟花命中'+p._.stats.hit+'次':'年夜饭·收获'+p.points+'分';
  }
}

function finishRound(s) {
  const {api}=s._;
  if(!SPECIAL[s.mode])modes.endMode(s,api)
  s.finishedMode=s.mode
  for(const p of s.players){
    const stats=p._.stats
    if(s.mode==='mine'){stats.hauled=(stats.hauled||0)+(p.hauled||0);stats.snatches=(stats.snatches||0)+(p.snatches||0)}
    if(s.mode==='fuse')stats.kills=(stats.kills||0)+(p.kills||0)
  }
  for(const p of s.players) {
    const a=p._.stats;
    if(s.mode==='race') a.lap+=p.lap-1;
    if(s.mode==='boss' && s.spy){
      if(p.id===s.spy && !s.caught) a.escape++;
      if(p.id!==s.spy && s.caught && p.vote===s.spy) a.catch++;
    }
  }
  const sorted=[...s.players].sort((a,b)=>b.score-a.score);
  s.lastModeResult=sorted.map(p=>{
    const rank=sorted.findIndex(q=>q.score===p.score)+1;
    const gain=Math.round(10-7*(rank-1)/Math.max(sorted.length-1,1));
    p.points+=gain;
    return {id:p.id,score:p.score,rank,gain};
  });
  s.t=0;
  if(s.round>=s.total){ awardTitles(s.players); s.phase='result'; s.left=0; return; }
  if(SPECIAL[s._.playlist[s.round]]){beginRound(s,s.players);return}
  s.phase='draft'; s.left=8;
  for(const p of s.players){
    const pool=Object.keys(CARDS).filter(id=>!has(p,id));
    p.offers=shuffle(pool,api.rng).slice(0,3);
    p.choice=-1;
    p._.pickAt=1+api.rng()*4;
  }
}

const TACTICS={
  loot:['boots','charge','armor'], bomb:['barrage','shield','rapid'],
  ball:['power','barrage','boots'], boss:['barrage','rapid','turret'],
  zone:['turret','armor','power'], race:['charge','boots','shield'],
  rhythm:['boots','armor','shield']
};
function botChoice(s,p) {
  const {api,playlist}=s._;
  if(s.difficulty==='easy') return api.pick([0,1,2]);
  const upcoming=TACTICS[playlist[s.round]];
  let best=-1, index=0;
  for(const [i,id] of p.offers.entries()) {
    let value=api.rng()*(s.difficulty==='normal'?1.65:.84);
    if(upcoming?.includes(id)) value+=1;
    if(['barrage','rapid','bounce'].includes(id)) {
      value+=p.cards.filter(c=>['barrage','rapid','bounce'].includes(c)).length*.32;
    }
    if(has(p,'turret') && id==='power') value+=.35;
    if(value>best){ best=value; index=i; }
  }
  return index;
}

function draft(s,inputs) {
  for(const p of s.players){
    const choice=inputs[p.id]?.choice;
    if (p.bot && p.choice<0 && s.t>=p._.pickAt) p.choice=botChoice(s,p);
    if (!p.bot && Number.isInteger(choice) && choice>=0 && choice<p.offers.length) p.choice=choice;
  }
  if (s.left>1e-6) return;
  for(const p of s.players){
    const id=p.offers[p.choice]??p.offers[0];
    if(id) p.cards.push(id);
  }
  beginRound(s,s.players);
}

// Match-private internals live on non-enumerable properties. The only viewer-
// specific public fields are hidden roles and votes during the boss encounter.
// Hidden choices and roles must reach only the player who owns them.
export const isPrivate = s => s.mode==='relay' ? (s._.game?isPrivate(s._.game):s.phase==='intermission') : s.mode==='feast' ? isPrivateFeast(s) : s.phase==='augment' || s.mode==='boss' && !s.reveal;
export function snapshot(s,viewerId) {
  if(s.mode==='relay')return snapshotRelay(s,viewerId,snapshot)
  if(s.mode==='feast') return snapshotFeast(s,viewerId);
  const state={...s};
  if(s.phase==='augment'){
    delete state.mine
    delete state.raid
    state.players=s.players.map(p=>p.id===viewerId?p:{
      name:p.name,id:p.id,skin:p.skin,score:p.score,team:p.team,bot:p.bot,
      augments:p.augments,choice:p.choice<0?-1:0,offers:[]
    })
  }
  if (s.mode==='boss') {
    if (!s.reveal && viewerId!==s.spy) state.spy=null;
    state.players=s.players.map(p=>{
      const visible={...p};
      delete visible.clue;
      if (!s.reveal && p.id!==viewerId) visible.vote=null;
      return visible;
    });
  }
  return state;
}

function target(s,p) {
  if(s.mode==='ball' && s.ball) return s.ball;
  if(s.mode==='boss' && !s.voteTime && s.boss && p.id!==s.spy) return s.boss;
  let best=Infinity, result;
  for(const q of s.players) {
    if(q===p || sameTeam(p,q)) continue;
    let d=dist(p,q);
    if(s.mode==='boss' && s.voteTime && q.suspect>0) d*=.65;
    if(d<best) { best=d; result=q; }
  }
  return result;
}

// Aim at where a moving rival is likely to be when a firework reaches them.
// The bot and touch auto-aim share the same predictor.
function aim(p,q,lead=.68) {
  const t=Math.min(.65,dist(p,q)/SHOT_SPEED)*lead;
  return unit(q.x-p.x+t*clamp(q.vx||0,-265,265),q.y-p.y+t*clamp(q.vy||0,-265,265),p.angle);
}

const BOT_SKILL={
  easy:   {delay:.36,noise:.315,move:.73,shot:.25,dash:.15,lead:.2},
  normal: {delay:.2,noise:.135,move:.94,shot:.62,dash:.27,lead:.58},
  hard:   {delay:.115,noise:.045,move:1,shot:.86,dash:.42,lead:.9},
};

function botInput(s,p,dt) {
  const {api}=s._, {rng}=api, brain=p._.brain;
  const skill=BOT_SKILL[s.difficulty];
  const rhythm=s.mode==='rhythm';
  brain.think-=dt;
  if(brain.think<=0 || rhythm) {
    // Beginner opponents hesitate now and then, leaving a window to intercept.
    if(!rhythm && s.difficulty==='easy' && s.mode!=='boss' && rng()<.16){
      brain.think=.32;
      brain.goal=null;
      return {};
    }
    const goal=modes.botTarget(s,api,p)??{};
    const q=target(s,p);
    const range=q?dist(p,q):Infinity;
    const explicit=Number.isFinite(goal.aimX)&&Number.isFinite(goal.aimY);
    const [tx,ty]=explicit ? unit(goal.aimX-p.x,goal.aimY-p.y,p.angle)
      : q ? aim(p,q,skill.lead) : unit(0,0,p.angle);
    const angle=Math.atan2(ty,tx)+(rng()*2-1)*skill.noise;
    const x=goal.x??q?.x??W/2, y=goal.y??q?.y??H/2;
    const destination=Math.atan2(y-p.y,x-p.x);
    const aligned=Math.cos(angle-destination)>.83;
    const dash=goal.dash??(!rhythm&&aligned&&range<225&&rng()<skill.dash);
    const fire=goal.fire??(!rhythm&&range<595&&rng()<skill.shot);
    brain.keys={ax:Math.cos(angle),ay:Math.sin(angle),fire,dash};
    brain.goal={x,y};
    brain.think=skill.delay*(.72+rng()*.75);
  }
  if(!brain.goal) return {};
  const {x,y}=brain.goal;
  const dx=x-p.x,dy=y-p.y;
  const scale=skill.move/Math.max(20,Math.hypot(dx,dy));
  return {...brain.keys,x:dx*scale,y:dy*scale};
}

function placeTurret(s,p) {
  const old=s.turrets.findIndex(t=>t.owner===p.id);
  if(old>=0) s.turrets.splice(old,1);
  s.turrets.push({owner:p.id,x:p.x,y:p.y,ttl:6,cd:.23});
}

function fireVolley(s,p,ax,ay) {
  const {api}=s._;
  const spread=has(p,'barrage');
  const angle=Math.atan2(ay,ax);
  for(const delta of spread ? [0,-.275,.275] : [0]){
    const nx=Math.cos(angle+delta),ny=Math.sin(angle+delta);
    const shot=api.shot(p,p.x+nx*17,p.y+ny*17,nx,ny,'fire');
    if(delta) shot.ttl*=.73;
  }
  api.fx('fire',p.x,p.y,p);
}

function updatePlayer(s,p,k,dt) {
  const m=p._, {api}=s._;
  for(const key of ['stun','inv','fireCd','dashCd']) p[key]=Math.max(0,p[key]-dt);
  if(!p.shield && has(p,'shield')){
    m.shieldWait-=dt;
    if(m.shieldWait<=0) p.shield=true;
  }
  const x=axis(k.x),y=axis(k.y),len=Math.hypot(x,y);
  const nx=x/Math.max(1,len),ny=y/Math.max(1,len);
  const ax=axis(k.ax),ay=axis(k.ay),manual=Math.hypot(ax,ay)>.05;
  const fire=!!k.fire, dash=!!k.dash;
  if(s.mode==='zone') {
    // The HUD accepts taps in the final tenth of a second. Remember that
    // intention without shortening the authoritative cooldown.
    if(p.bot) m.deploy=0;
    else if((k.deploy===1 || k.deploy===2) && p.deployCd<=.100001) m.deploy=k.deploy;
    if(m.deploy && p.deployCd<=1e-6) {
      modes.onDeploy(s,api,p,m.deploy);
      m.deploy=0;
    }
  }
  if(fire&&!m.fire) modes.onAction?.(s,api,p,'fire');
  if(dash&&!m.dash) modes.onAction?.(s,api,p,'dash');
  m.fire=fire; m.dash=dash;
  const canFire=fire && p.fireCd<1e-6 && p.stun<=0;
  const canDash=dash && p.dashCd<1e-6 && p.stun<=0;
  const auto=!manual && (canFire || (canDash&&len<.08)) ? target(s,p) : null;
  const [aimX,aimY]=manual ? unit(ax,ay) : auto ? aim(p,auto) : unit(nx,ny,p.angle);
  if(manual || len>.08 || canFire) p.angle=Math.atan2(aimY,aimX);
  if(canDash) {
    m.stats.dash++;
    m.chain=0;
    if(has(p,'turret')) placeTurret(s,p);
    [m.dx,m.dy]=len>.08 ? unit(nx,ny) : [aimX,aimY];
    p.dashing=.18;
    p.dashCd=p.dashMax;
    m.met.clear();
    api.fx('dash',p.x,p.y,p);
  }
  if(canFire) {
    fireVolley(s,p,aimX,aimY);
    p.fireCd=p.fireMax;
  }

  const speed=p.stun>0 ? 0 : SPEED*p.mult*(has(p,'boots')?1.2:1);
  const chase=1-Math.exp(-dt*23);
  m.mx+=(nx*speed-m.mx)*chase;
  m.my+=(ny*speed-m.my)*chase;
  const dashTime=Math.min(dt,p.dashing);
  const decay=1-Math.exp(-dt*10);
  const dashTravel=220*dashTime/.18;
  p.vx=(m.mx*(dt-dashTime)+m.dx*dashTravel+m.kx*decay)/dt;
  p.vy=(m.my*(dt-dashTime)+m.dy*dashTravel+m.ky*decay)/dt;
  m.kx*=1-decay; m.ky*=1-decay;
  p.x+=p.vx*dt; p.y+=p.vy*dt;
  constrain(p,R);
}

function collide(s,dt) {
  const {api}=s._;
  const ps=s.players;
  for(let i=0;i<ps.length;++i) for(let j=0;j<i;++j){
    const p=ps[i],q=ps[j];
    const d=dist(p,q);
    if(d>2*R+5) continue;
    const [nx,ny]=unit(q.x-p.x,q.y-p.y);
    const separate=Math.max(0,(2*R-d)*.5);
    p.x-=nx*separate; p.y-=ny*separate;
    q.x+=nx*separate; q.y+=ny*separate;
    if(p.dashing>0 && q.dashing>0 && s.mode!=='boss' && !sameTeam(p,q)){
      // Two simultaneous charges clash. Neither player gets first-hit priority.
      p._.stats.clash++; q._.stats.clash++;
      api.quip(p.name+' 和 '+q.name+' 拜年磕到了一起',p);
      p.dashing=q.dashing=0;
      api.hit(null,p,'dash',-nx,-ny,120);
      api.hit(null,q,'dash',nx,ny,120);
    }
    for(const [a,b] of [[p,q],[q,p]]){
      if(a.dashing<=0 || a._.met.has(b.id)) continue;
      a._.met.add(b.id);
      api.hit(a,b,'dash',a._.dx,a._.dy);
    }
  }
  for(const p of ps) {
    constrain(p,R);
    p.dashing=Math.max(0,p.dashing-dt);
  }
}

function updateTurrets(s,dt) {
  s.turrets=s.turrets.filter(t=>{
    t.ttl-=dt;
    if(t.ttl<=0) return false;
    t.cd-=dt;
    if(t.cd>0 || s.voteTime) return true;
    const owner=byId(s,t.owner);
    let q=s.mode==='boss'?s.boss:null;
    if(!q) for(const other of s.players){
      if(other===owner || sameTeam(owner,other)) continue;
      if(!q || dist(t,other)<dist(t,q)) q=other;
    }
    if(q && dist(t,q)<530){
      const [nx,ny]=aim(t,q,.52);
      s._.api.shot(owner,t.x,t.y,nx,ny);
      t.cd=1.25;
    }
    return true;
  });
}

function updateShots(s,dt) {
  const {api}=s._;
  // Use a separate accumulator so onShot may emit secondary projectiles.
  const active=s.shots;
  s.shots=[];
  for(const b of active) {
    b.ttl-=dt;
    if(b.ttl<=0) continue;
    b.x+=b.vx*dt; b.y+=b.vy*dt;
    const normal=constrain(b,12);
    if(normal) {
      if(!b._ || b._.bounces--<=0) continue;
      const [nx,ny]=normal;
      const v=2*(nx*b.vx+ny*b.vy);
      b.vx-=v*nx; b.vy-=v*ny;
    }
    if(modes.onShot?.(s,api,b)) continue;
    const owner=byId(s,b.owner);
    let used=false;
    for(const p of s.players) {
      if (p===owner || sameTeam(owner,p) || dist(b,p)>R+12 || b._?.met.has(p.id)) continue;
      b._?.met.add(p.id);
      api.hit(owner,p,b.type,b.vx,b.vy);
      if(s.mode==='boss' && !s.voteTime && b.owner!==s.spy) continue;
      used=true;
      break;
    }
    if(!used) s.shots.push(b);
  }
}

function updateItems(s,dt) {
  const {api}=s._;
  for(let i=s.items.length-1;i>=0;i--) {
    const item=s.items[i];
    item.ttl-=dt;
    if(item.ttl<=0){ s.items.splice(i,1); continue; }
    let best=R+18, receiver;
    for(const p of s.players) {
      const d=dist(item,p);
      if(d<best){ best=d; receiver=p; }
    }
    if(receiver && modes.onPickup?.(s,api,receiver,item)!==false){
      receiver._.stats.pick++;
      api.fx('pickup',item.x,item.y,receiver);
      s.items.splice(i,1);
    }
  }
}

function tick(s,inputs,dt) {
  const {api}=s._;
  s.t+=dt; s.left=Math.max(0,s.left-dt);
  s.events=s.events.filter(e=>(e._.ttl-=dt)>0);
  if(s.phase==='augment'){ selectAugments(s,inputs);return }
  if(s.phase==='intro') {
    if(s.left<1e-6){
      s.phase='play';s.t=0;s.left=MODES[s.mode].halfTime||MODES[s.mode].duration;
    }
    return;
  }
  if(s.phase==='draft') { draft(s,inputs); return; }
  if(SPECIAL[s.mode]){
    const rules=SPECIAL[s.mode]
    rules.tick(s,api,inputs,dt)
    if(s.left<=1e-6){
      rules.end(s,api)
      if(s.stage<4)dealAugments(s,s.stage+1)
      else finishRound(s)
    }
    return
  }
  for(const p of s.players){
    const keys=p.bot ? botInput(s,p,dt) : inputs[p.id]??{};
    updatePlayer(s,p,keys,dt);
  }
  collide(s,dt);
  updateTurrets(s,dt);
  updateShots(s,dt);
  updateItems(s,dt);
  modes.tickMode(s,api,dt);
  if(s.mode==='rhythm') for(const p of s.players) p._.stats.streak=Math.max(p._.stats.streak,p.streak);
  if(s.left<1e-6) finishRound(s);
}

export function step(game,inputs={},dt=1/30) {
  if(game.mode==='feast') return stepFeast(game,inputs,dt);
  if(!Number.isFinite(dt)||dt<=0||game.phase==='result') return game;
  // Fixed upper bound prevents fast dashes from tunneling through opponents.
  const n=Math.ceil(dt*30);
  for(let i=0;i<n&&game.phase!=='result';++i){
    if(game.mode==='relay')stepRelay(game,inputs,dt/n,step)
    else tick(game,inputs,dt/n)
  }
  return game;
}
