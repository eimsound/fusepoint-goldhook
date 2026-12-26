// Act five. The lowest scorer becomes the nian; everyone else feeds the firework
// battery and gangs up. Fallen villagers keep playing as lantern ghosts.
//
// Public state in s.act (sent to every client, so keep it small):
//   beast id · hp,max · morph 0..1 · move,mt,ml what the beast is doing and for how
//   long · dir its locked aim · combo · ring,ringTo,cx,cz · load,need,fuse,super · lobs,
//   burn,waves hazards · lamps fallen villagers · broken and worn scenery ids · lives · over
//   phase, loot, lure, pay
import {TUNE,clamp,flat,unit} from '../core.js'

const TAU=Math.PI*2
export const NIAN={
  size:3.5,mass:60,morph:2.2,speed:.95,
  brace:.52,charge:.72,chargeSpeed:17.5,chargeCd:3.4,
  inhale:.74,roarRange:7.6,roarDot:.3,roarCore:2.2,roarCd:1.9,spit:.36,lobTime:.95,lobSize:2.3,
  leap:14.6,poundCd:4.2,wave:6.4,waveSpeed:13,core:2.7,waveBack:.3,waveFront:.2,coverDistance:3.2,
  hearts:4,revive:1.6,rescue:2,burn:1.35,burnTime:2.4,load:3.9,feed:8,rage:20,combo:2.7,outro:4,
  // Health gates. 66% climbs the gate, 33% steals parts, 25% (or 20s) is rage.
  gate:.66,steal:.33,fury:.25,perch:7.2,perchCd:.7,lure:5.4,coverHits:2,
  // By number of villagers, tuned by simulation: damage needed, whole-village
  // rescues, and how much sleepier the beast is so it never farms one lone friend.
  health:[1,100,250,435,650,1070,1380,1900,2220,2420],lives:[0,5,4,2,1,1,1,0,0,0],calm:[1,1.8,1.3,1.12,1,.96,.92,.92,.92,.92],
  // Fireworks and dunks take a share of the whole bar, a smaller one from a crowd.
  share:[1,1,.93,.92,.86,.75,.70,.73,.68,.64],
  rings:[24.5,19.5,15,11.5],ringAt:[20,44,68],ringMove:7,ringRage:9,
  dests:[[0,0],[0,-2],[2,1.4],[-2,1.4]]
}
export const COVER=new Set(['drum','lion','pillar','tower','censer','stall','jars','crates','snowman','battery','post'])
export const PARTS=['fuse','powder','tube']
export const roarRadius=a=>NIAN.roarRange*(a.rage?1.2:1)
export const waveRadius=a=>NIAN.wave*(a.rage?1.25:1)
export const coverIntact=(o,a)=>COVER.has(o.kind)&&o.h>=1.05&&!a.worn?.includes(o.id)&&!a.broken?.includes(o.id)
export const chargeReach=(b,p)=>TUNE.radius*(b.size+p.size)+TUNE.dashMargin
export function inRoar(b,q,range){
  const d=flat(b,q),dot=((q.x-b.x)*Math.cos(b.a)+(q.z-b.z)*Math.sin(b.a))/(d||1)
  return d<range&&(dot>NIAN.roarDot||d<NIAN.roarCore)
}
const SKILL={easy:{see:.35,fire:.05,wit:.6},normal:{see:.55,fire:.085,wit:.8},hard:{see:.75,fire:.13,wit:1}}

// The comeback role. Only the lowest total plays the beast. Ties go to a human.
export function pickBeast(players,rng){
  const low=Math.min(...players.map(p=>p.points)),pool=players.filter(p=>p.points===low)
  const people=pool.filter(p=>!p.bot)
  const pick=people.length?people:pool
  return pick[Math.floor(rng()*pick.length)]
}
const beastOf=s=>s.players.find(p=>p.id===s.act.beast)
export const RECOVER_HEIGHT=3.8
export function canRecover(s,p){
  const a=s.act
  return p?.id===a.beast&&a.move==='air'&&!a.recover&&!a.over&&a.jump<=0&&!p.ground&&p.vy<0&&p.y<=RECOVER_HEIGHT
}
export function canStuff(s,p){
  const a=s.act
  if(!p?.stack?.length||p.down||p.tumble>0||a.over||a.move!=='inhale'||a.snack||p.id===a.beast)return false
  const b=beastOf(s)
  if(!b)return false
  const x=p.x-b.x,z=p.z-b.z,d=Math.hypot(x,z)
  return d<roarRadius(a)&&d>0&&(x*Math.cos(a.dir)+z*Math.sin(a.dir))>NIAN.roarDot*d&&
    !(s.level?coverBetween(s.level,a,b.x,b.z,p.x,p.z):a.shielded?.includes(p.id))
}
const villagers=s=>s.players.filter(p=>p.id!==s.act.beast)
const standing=s=>villagers(s).filter(p=>!p.down)
const go=(a,h,move,ml=0)=>{delete a.snack;delete a.recover;a.move=move;a.mt=0;a.ml=ml;h.threat++}
const soloHunt=(s,b)=>!b.bot&&s.players.every(p=>p===b||p.bot)
const ringAt=a=>({x:a.cx||0,z:a.cz||0})
const ringDist=(p,a)=>Math.hypot(p.x-(a.cx||0),p.z-(a.cz||0))

function solidLayout(rng){
  const solids=[],add=(kind,x,z,w,h,d,extra)=>solids.push({id:solids.length,kind,x,y:0,z,w,h,d,...extra})
  add('dais',0,0,7.4,.3,7.4);add('battery',0,0,2.7,1.9,2.7);solids[1].y=.3
  for(const x of [-9.2,-3.7,3.7,9.2])add('pillar',x,-20,1.2,7.2,1.2)
  for(const x of [-1,1]){
    add('tower',x*18.4,-14.6,5,7.4,5)
    add('lion',x*6.4,-15.6,2,2.9,2.4);add('lion',x*8,17.4,2,2.9,2.4)
    // Drums sit inside the last ring, so the square is never empty cover.
    add('drum',x*4.6,-4.6,1.5,1.15,1.5);add('drum',x*4.6,4.6,1.5,1.15,1.5)
    // Villager-width alleys. The beast cannot follow.
    add('post',x*4.1,7.6,1.05,2.3,1.05);add('post',x*6.45,7.6,1.05,2.3,1.05)
    add('post',x*8.3,-3.2,1.05,2.3,1.05);add('post',x*8.3,-5.5,1.05,2.3,1.05)
  }
  add('censer',0,10.6,1.9,1.9,1.9)
  // Everything below breaks when the beast touches it, and hides parts.
  const spots=[]
  for(const [kind,n,r0,r1] of [['stall',6,13,20],['jars',5,9,19],['crates',6,8.6,21],['snowman',4,9,18]])for(let i=0;i<n;i++){
    const [w,h,d]={stall:[3.1,2.7,2],jars:[1.7,1.2,1.5],crates:[1.9,1.9,1.7],snowman:[1.3,2,1.3]}[kind]
    for(let tries=0;tries<40;tries++){
      const t=(i+rng()*.8)/n*TAU+(kind==='jars'?.5:0),r=r0+rng()*(r1-r0),x=Math.cos(t)*r,z=Math.sin(t)*r
      if(Math.hypot(x,z+11)<9.5||solids.some(o=>Math.abs(o.x-x)<(o.w+w)/2+1.7&&Math.abs(o.z-z)<(o.d+d)/2+1.7))continue
      add(kind,x,z,w,h,d,{brk:1});spots.push(t);break
    }
  }
  return solids
}

function smash(s,api,o,by){
  const list=s._.level.solids,i=list.indexOf(o)
  if(i<0)return
  list.splice(i,1);s.act.broken.push(o.id)
  api.fx('smash',{x:o.x,y:o.h*.4,z:o.z},{n:o.id,kind:o.kind})
  for(let j=0;j<2;j++){const t=api.rng()*TAU;api.item(api.pick(PARTS),o.x,1,o.z,{x:Math.cos(t)*4,y:7,z:Math.sin(t)*4})}
  if(by)points(s,api,by,1)
}
function smashNear(s,api,x,z,r,by){
  for(const o of s._.level.solids.filter(o=>o.brk))if(Math.hypot(x-clamp(x,o.x-o.w/2,o.x+o.w/2),z-clamp(z,o.z-o.d/2,o.z+o.d/2))<r)smash(s,api,o,by)
}
// First solid along a ground ray. Cover only counts while it still stands.
function rayBox(ax,az,bx,bz,o){
  const dx=bx-ax,dz=bz-az
  let t0=0,t1=1
  for(const [p,d,min,max] of [[ax,dx,o.x-o.w/2,o.x+o.w/2],[az,dz,o.z-o.d/2,o.z+o.d/2]]){
    if(Math.abs(d)<1e-8){if(p<min||p>max)return null;continue}
    const u=(min-p)/d,v=(max-p)/d,lo=Math.min(u,v),hi=Math.max(u,v)
    t0=Math.max(t0,lo);t1=Math.min(t1,hi);if(t0>t1)return null
  }
  return t0>0.02&&t0<0.98?t0:null
}
// Can be queried from a filtered snapshot as well as the live arena.
export function coverBetween(level,a,ax,az,bx,bz,by=-Infinity){
  const len=Math.hypot(bx-ax,bz-az)
  if(len<1.1)return null
  let hit=null,best=1
  for(const o of level?.solids||[]){
    if(!coverIntact(o,a))continue
    // A beast standing on the battery or a tower is exposed. The very
    // same prop still shields a target standing on its far side.
    if(by>=o.y+o.h-1e-6&&Math.abs(bx-o.x)<=o.w/2&&Math.abs(bz-o.z)<=o.d/2)continue
    const t=rayBox(ax,az,bx,bz,o)
    if(t!=null&&t<best){best=t;hit=o}
  }
  return hit
}
const shelter=(s,ax,az,bx,bz)=>coverBetween(s._.level,s.act,ax,az,bx,bz)
function chip(s,api,o){
  if(!o)return
  const a=s.act,h=s._.act
  h.chips[o.id]=(h.chips[o.id]||0)+1
  if(h.chips[o.id]<NIAN.coverHits){api.fx('crack',{x:o.x,y:o.h*.5,z:o.z},{n:o.id});return}
  if(o.brk)smash(s,api,o,null)
  else if(!a.worn.includes(o.id)){a.worn.push(o.id);api.fx('crack',{x:o.x,y:o.h*.5,z:o.z},{n:o.id,spent:1})}
}
// One attack wears each prop once, after every sheltered villager has been judged.
function wear(s,api,walls){
  const seen=new Set()
  for(const o of walls)if(o&&!seen.has(o.id)){seen.add(o.id);chip(s,api,o)}
}
function hideSpot(s,p,b){
  let best=null,score=Infinity
  for(const o of s._.level.solids){
    if(!COVER.has(o.kind)||(s.act.worn||[]).includes(o.id))continue
    const [dx,dz]=unit(o.x-b.x,o.z-b.z,p.a),x=o.x+dx*(o.w/2+.7),z=o.z+dz*(o.d/2+.7)
    const k=Math.hypot(p.x-x,p.z-z)+Math.hypot(o.x-b.x,o.z-b.z)*.15
    if(k<score){score=k;best={x,z}}
  }
  return best
}
// Same table the feast session awards: win 16, otherwise 6 to 10 from time only.
export function beastPay(s,now=s.t){
  if(s.act.over==='beast')return 16
  const span=s._?.def?.seconds||110
  return 6+Math.round(4*Math.min(1,Math.max(0,now)/span))
}
// Scores trickle in fractions; they are shown in readable lumps.
function points(s,api,p,n,why){
  const m=p._;m.owed=(m.owed||0)+n
  if(why||m.owed>=4){const k=Math.floor(m.owed);m.owed-=k;api.score(p,k,why)}
}
function shove(p,dx,dz,force,lift,tumble){
  const k=1/Math.sqrt(p._.mods.weight)
  Object.assign(p,{vx:dx*force*k,vz:dz*force*k,vy:lift,ground:false,dash:0,tumble})
}

// ── The beast hurting villagers ──
function hurt(s,api,v,n,dx,dz,{force=11,lift=7,tumble=.75,by=true}={}){
  const a=s.act,h=s._.act,m=v._
  if(v.down||v.inv>0||a.over)return false
  m.hits=s.t-(m.hitAt??-9)<4&&by?(m.hits||0)+1:1;m.hitAt=s.t
  v.hp=Math.max(0,v.hp-n)
  const b=beastOf(s)
  if(by){points(s,api,b,.8*n);api.stat(b,'slams');api.stat(v,'bullied')}
  if(m.hits>=3&&v.hp>0){
    // Third quick hit: sky high, and a pound finishes it before they land.
    m.hits=0;m.hung=true;shove(v,dx,dz,3,17,1.3);v.inv=0
    api.fx('juggle',v,{who:v.id});api.say(v.name+' 被连中三下，上天了',v)
  }else{shove(v,dx,dz,force,lift,tumble);v.inv=tumble+.5}
  api.spill(v,by?3:1);m.noPick=.8
  api.fx('ouch',{x:v.x,y:v.y+1,z:v.z},{who:v.id,n})
  if(v.hp<=0)fall(s,api,v,by&&b)
  return true
}
function fall(s,api,v,b){
  const a=s.act,h=s._.act
  api.spill(v)
  Object.assign(v,{down:true,hp:0,tumble:0,dash:0,inv:0,vy:7,dashCd:0,fireCd:0})
  v._.hung=false
  const spot=clear(s,v.x,v.z)
  a.lamps.push({id:v.id,x:spot.x,z:spot.z,k:0})
  if(b){points(s,api,b,1+5/Math.sqrt(s.players.length-1),'放倒');h.downs++}
  api.fx('down',{x:v.x,y:v.y+1,z:v.z},{who:v.id})
  api.say(v.name+' 变成灯笼鬼了',v)
}
// Nearest point a villager can actually stand at.
function clear(s,x,z){
  const a=s.act,c=ringAt(a),max=Math.min(a.ring,a.ringTo)-1.6,dx=x-c.x,dz=z-c.z,r=Math.hypot(dx,dz)
  if(r>max){x=c.x+dx*max/r;z=c.z+dz*max/r}
  for(let i=0;i<4;i++)for(const o of s._.level.solids){
    if(o.h<=TUNE.step||Math.abs(x-o.x)>=o.w/2+.8||Math.abs(z-o.z)>=o.d/2+.8)continue
    const px=o.w/2+.8-Math.abs(x-o.x),pz=o.d/2+.8-Math.abs(z-o.z)
    if(px<pz)x+=(Math.sign(x-o.x)||1)*px;else z+=(Math.sign(z-o.z)||1)*pz
  }
  return {x,z}
}
function rise(s,api,v,hp,by){
  const a=s.act,lamp=a.lamps.find(l=>l.id===v.id)
  a.lamps=a.lamps.filter(l=>l!==lamp)
  Object.assign(v,{down:false,hp,x:lamp?.x??v.x,z:lamp?.z??v.z,y:.4,vx:0,vz:0,vy:9,tumble:0,inv:2.2})
  api.fx('revive',v,{who:v.id})
  if(by){points(s,api,by,8,'救人');api.say(by.name+' 把 '+v.name+' 捞回来了',v)}
}

// ── Villagers hurting the beast ──
function wound(s,api,n,who,why){
  const a=s.act,h=s._.act
  if(a.over||a.morph<1)return 0
  // Ghost light makes the hide shine, and everything hurts a little more.
  n=Math.min(a.hp,n*(1+.06*Math.min(4,h.haunt)))
  a.hp=Math.max(0,a.hp-n)
  const list=[].concat(who||[]),sum=list.reduce((k,w)=>k+(w.n||1),0)
  for(const w of list){const p=w.p||w;points(s,api,p,n/a.max*80*Math.max(1,(s.players.length-1)/3)*(w.n||1)/sum,why)}
  if(a.loot>0)dropLoot(s,api,beastOf(s),1)
  if(a.hp<=1e-6){a.hp=0;finish(s,api,'village')}
  else turnPhase(s,api)
  return n
}
function dropLoot(s,api,b,n){
  const a=s.act
  n=Math.min(n,a.loot||0);if(!n||!b)return
  a.loot-=n
  for(let i=0;i<n;i++){const t=api.rng()*TAU;api.item(api.pick(PARTS),b.x,2.2,b.z,{x:Math.cos(t)*5,y:7,z:Math.sin(t)*5})}
  api.fx('lost',{x:b.x,y:2,z:b.z},{n})
}
function pickPerch(s,b){
  const a=s.act,spots=[{x:0,z:-18.2,y:NIAN.perch},{x:-18.4,z:-14.6,y:7.4},{x:18.4,z:-14.6,y:7.4},{x:0,z:0,y:2.2}]
  return spots.find(p=>ringDist(p,a)<a.ring-1.2)||spots[3]
}
function turnPhase(s,api){
  const a=s.act,h=s._.act,b=beastOf(s)
  if(a.over||a.morph<1||['air','dunk','stun','leap','perch'].includes(a.move))return
  if(a.phase<1&&a.hp<=a.max*NIAN.gate){
    a.phase=1;h.perch=pickPerch(s,b);h.lure=0
    go(a,h,'howl',.85);b.inv=Math.max(b.inv,1.1);b.dash=0
    api.fx('rage',b);api.say('年兽跳上门楼喷火了，去底下把它引下来',b)
  }else if(a.phase<2&&a.hp<=a.max*NIAN.steal){
    a.phase=2;a.loot=Math.min(6,Math.max(3,a.load||3));a.load=Math.max(0,a.load-a.loot);a.fuse=0
    go(a,h,'howl',.7);b.inv=Math.max(b.inv,.9)
    api.say('年兽抢走了炮台零件，追上它打下来',b)
    api.fx('lost',{x:0,y:2,z:0},{n:a.loot})
  }
}
function perchTick(s,api,b,dt){
  const a=s.act,h=s._.act,p=h.perch
  if(!p)return
  Object.assign(b,{x:p.x,z:p.z,y:p.y,vx:0,vz:0,vy:0,ground:true,dash:0})
  a.dir=b.a
  const near=standing(s).filter(v=>flat(v,p)<NIAN.lure)
  h.lure=clamp((h.lure||0)+dt*(near.length?1.1:-.35),0,1)
  a.lure=+h.lure.toFixed(2)
  if(h.lure>=1||a.mt>=a.ml){
    h.lure=0;a.lure=0;b.y=0;b.vy=0
    const c=ringAt(a),drop={x:p.x+(c.x-p.x)*.18,z:p.z+(c.z-p.z)*.18}
    api.place(b,{x:drop.x,y:0,z:drop.z,a:Math.atan2(c.z-drop.z,c.x-drop.x)})
    stun(s,api,b,.85,near.length?'年兽被引下来了，快上':'门楼上待不住了')
    turnPhase(s,api)
  }
}
function stun(s,api,b,time,text){
  const a=s.act;go(a,s._.act,'stun',time);b.dash=0;b.tumble=time;b.vx*=.2;b.vz*=.2
  api.fx('stun',{x:b.x,y:b.y+4,z:b.z});if(text)api.say(text,b)
}
// After a flight the beast shakes off combos for a while, longer against a crowd.
const rest=s=>6+s.players.length*.55
function toss(s,api,b,vy){
  const a=s.act,h=s._.act
  go(a,h,'air');a.combo=0;h.comboT=0;b.dash=0;b.tumble=3;b.vy=vy;b.vx*=.3;b.vz*=.3;b.ground=false
  api.fx('toss',b)
}

// ── The beast's four controls ──
function aimAt(s,b,range,cone,angle=b.a){
  let best=Infinity,found=null
  for(const q of s.players){
    if(q===b)continue
    const d=flat(b,q),dot=((q.x-b.x)*Math.cos(angle)+(q.z-b.z)*Math.sin(angle))/(d||1)
    if(d<range&&dot>cone&&(q.down?d+4:d)<best){best=q.down?d+4:d;found=q}
  }
  return found
}
export const aimedRoar=(s,b,angle=b.a)=>aimAt(s,b,NIAN.roarRange-.8,.25,angle)
export function spitTargets(s,b,angle=b.a){
  const a=s.act,n=a.rage?3:1,mark=aimAt(s,b,19,.35,angle),targets=[]
  for(let i=0;i<n;i++){
    const spread=(i-(n-1)/2)*.42,t=angle+spread,d=mark&&!mark.down?clamp(flat(b,mark),4,19):11
    let x=b.x+Math.cos(t)*d,z=b.z+Math.sin(t)*d
    if(mark&&!mark.down&&i===(n-1)/2){
      x=mark.x+mark.vx*.45;z=mark.z+mark.vz*.45
    }
    const c=ringAt(a),r=Math.hypot(x-c.x,z-c.z),max=a.ring+2
    if(r>max){x=c.x+(x-c.x)*max/r;z=c.z+(z-c.z)*max/r}
    targets.push({x,z})
  }
  return targets
}
function spit(s,api,b){
  const a=s.act
  for(const {x,z} of spitTargets(s,b)){
    a.lobs.push({id:++s._.seq,x,z,fx:b.x+Math.cos(b.a)*2.6,fz:b.z+Math.sin(b.a)*2.6,t:0,T:NIAN.lobTime})
  }
  api.fx('spit',{x:b.x,y:3,z:b.z})
}
// One ingredient per breath. Resolve after all controllers have moved so
// the closest cook spends the part even if two people press together.
function feedBeast(s,api,b){
  const a=s.act
  const p=api.near(b,s.players,q=>q._.offer===s.t&&canStuff(s,q))
  if(!p)return
  p.stack.pop();delete p.feedUntil
  a.snack=p.id;a.ml=a.mt+.62
  api.fx('trick',b,{by:p.id,pid:b.id,move:'stuff'})
}
function choke(s,api,b){
  const a=s.act,h=s._.act,p=s.players.find(v=>v.id===a.snack)
  if(h.want.key==='dash'&&b.dashCd<=.045){
    h.want.key='';b.dashCd=b.dashMax
    // A stolen ingredient fuels the beast. A last-second spit can buy
    // enough health to survive the next firework.
    a.hp=Math.min(a.max,a.hp+a.max*.015)
    a.lobs.push({id:++s._.seq,x:p.x,z:p.z,fx:b.x+Math.cos(a.dir)*2.6,fz:b.z+Math.sin(a.dir)*2.6,t:0,T:.75})
    api.fx('spit',b);api.fx('trick',p,{by:b.id,pid:p.id,move:'spit'})
    go(a,h,'puff',.28)
  }else if(a.mt>=a.ml){
    api.fx('trick',b,{by:p.id,pid:b.id,move:'burp'})
    stun(s,api,b,1.05)
    shove(b,-Math.cos(a.dir),-Math.sin(a.dir),8,6,1.05)
    wound(s,api,Math.min(14,a.max*.025),p,'打嗝')
    api.stat(p,'burps')
  }
}
function roar(s,api,b){
  const a=s.act,range=roarRadius(a)
  api.fx('roar',{x:b.x+Math.cos(b.a)*2,y:3,z:b.z+Math.sin(b.a)*2},{a:b.a,r:range,at:s.t})
  const inside=q=>inRoar(b,q,range)
  const walls=[]
  for(const q of s.players){
    if(q===b||!inside(q))continue
    const wall=shelter(s,b.x,b.z,q.x,q.z)
    if(wall){walls.push(wall);continue}
    const [dx,dz]=unit(q.x-b.x,q.z-b.z,b.a)
    if(q.down){q.vx=dx*24;q.vz=dz*24;q._.blown=.7;continue}
    hurt(s,api,q,1,dx,dz,{force:15,lift:6.5,tumble:.85})
  }
  wear(s,api,walls)
  for(const k of s.shots)if(inside(k)&&k.owner!==b.id)k._.ttl=0
}
function pound(s,api,b){
  const a=s.act,h=s._.act
  a.waves.push({id:++s._.seq,x:b.x,z:b.z,r:1.2,R:waveRadius(a)})
  api.fx('pound',b,{at:s.t});smashNear(s,api,b.x,b.z,4.2,b)
  for(const v of standing(s)){
    const d=flat(b,v),[dx,dz]=unit(v.x-b.x,v.z-b.z,b.a)
    if(v._.hung&&d<6){v.inv=0;api.fx('spike',v,{who:v.id});hurt(s,api,v,NIAN.hearts,dx,dz)}
    else if(d<NIAN.core)hurt(s,api,v,2,dx,dz,{force:12,lift:11})
  }
  if(Math.hypot(b.x,b.z)<4.6)rob(s,api,2)
  go(a,h,'land',.32)
}
// A bump into the battery scatters parts and snuffs a burning fuse.
function rob(s,api,n){
  const a=s.act
  if(!a.load)return
  if(a.fuse>0){a.fuse=0;api.say('引线被年兽踩灭了',{x:0,z:0})}
  n=Math.min(n,a.load);a.load-=n
  for(let i=0;i<n;i++){const t=api.rng()*TAU;api.item(api.pick(PARTS),Math.cos(t)*2,2,Math.sin(t)*2,{x:Math.cos(t)*6,y:8,z:Math.sin(t)*6})}
  api.fx('lost',{x:0,y:2,z:0},{n})
}
function brain(s,api,b,dt){
  const a=s.act,h=s._.act,m=b._,k=m.input||{},vs=standing(s)
  a.mt+=dt;a.fall=0
  const cool=(a.rage?.7:1)*h.calm
  // The shared dash and jump stay locked; the beast has its own versions.
  const pressed=key=>{const on=!!k[key];if(on&&!h.keys[key])h.want={key,t:.3};h.keys[key]=on}
  pressed('dash');pressed('jump');m.coyote=0
  if((h.want.t-=dt)<0)h.want.key=''
  h.poundCd=Math.max(0,h.poundCd-dt);a.jump=+(h.poundCd/(h.poundMax||NIAN.poundCd)).toFixed(2)
  if(a.smother<=s.t)delete a.smother
  h.lock=Math.max(0,h.lock-dt)
  if((h.comboT-=dt)<=0)a.combo=0
  h.dazzle=Math.max(0,h.dazzle-dt)
  a.lit=h.haunt+(h.dazzle>0?2:0)
  let slow=NIAN.speed*(a.rage?1.13:1)*(1-.07*Math.min(4,h.haunt))*(h.dazzle>0?.62:1)
  const heading=()=>!b.bot&&Math.hypot(k.ax||0,k.ay||0)>.1?Math.atan2(k.ay||0,k.ax||0):Math.hypot(k.x||0,k.y||0)>.1?Math.atan2(k.y||0,k.x||0):b.a
  if(a.move==='perch'){
    perchTick(s,api,b,dt);slow=0
  }else if(a.move==='charge'){
    if(b.dash<=.001)go(a,h,'skid',.3)
    else{
      const turn=Math.atan2(Math.sin(heading()-a.dir),Math.cos(heading()-a.dir))
      a.dir+=clamp(turn,-1.25*dt,1.25*dt);m.dx=Math.cos(a.dir);m.dz=Math.sin(a.dir);b.a=a.dir
      smashNear(s,api,b.x+m.dx*.8,b.z+m.dz*.8,1.9,b)
      const moved=Math.hypot(b.x-h.px,b.z-h.pz)
      if(a.mt>.1&&moved<NIAN.chargeSpeed*dt*.45){
        const nose={x:b.x+m.dx*2.2,z:b.z+m.dz*2.2}
        const battery=Math.hypot(nose.x,nose.z)<2.9,intercept=battery&&a.fuse>0
        if(battery)rob(s,api,3+Math.ceil(vs.length/2))
        api.fx('crunch',{x:nose.x,y:2,z:nose.z});b.vx=-m.dx*5;b.vz=-m.dz*5
        if(intercept){
          // A well-timed intercept avoids the stun from an ordinary wall.
          b.dash=0;b.inv=Math.max(b.inv,.45);go(a,h,'skid',.28)
          a.smother=s.t+1.05;api.stat(b,'snuffed')
        }else stun(s,api,b,1,'年兽一头撞晕了，快上')
      }
    }
  }else if(a.move==='brace'){
    slow=.12;if(a.mt<a.ml*.7)a.dir=heading()
    b.a=a.dir
    if(a.mt>=a.ml){
      go(a,h,'charge',NIAN.charge);b.dash=NIAN.charge;m.dx=Math.cos(a.dir);m.dz=Math.sin(a.dir);m.met.clear()
      api.fx('charge',b)
    }
  }else if(a.move==='inhale'){
    slow=.35
    if(!a.snack&&a.mt<a.ml*.6)a.dir=b.a;else b.a=a.dir
    if(!a.snack)feedBeast(s,api,b)
    if(a.snack)choke(s,api,b)
    else if(a.mt>=a.ml){roar(s,api,b);go(a,h,'roar',.5)}
  }else if(a.move==='spit'){
    slow=.5;if(a.mt>=a.ml){spit(s,api,b);go(a,h,'puff',.22)}
  }else if(a.move==='crouch'){
    slow=.25
    if(a.mt>=a.ml){go(a,h,'leap');b.vy=NIAN.leap*Math.min(1.12,m.mods.jump);b.ground=false;h.vy=b.vy;api.fx('leap',b)}
  }else if(a.move==='leap'){
    // Slow to rise, quick to fall, and steerable in the air.
    slow=1.25;if(b.vy<0)b.vy-=TUNE.gravity*.9*dt
    b.vx+=((k.x||0)*8.5-b.vx)*dt*3;b.vz+=((k.y||0)*8.5-b.vz)*dt*3
    if(a.mt>.15&&(b.ground||h.vy<-2&&b.vy>=0))pound(s,api,b)
    else if(b.y<3)a.fall=b.vy<0?1:0
  }else if(a.move==='air'){
    b.tumble=1;b.vy+=TUNE.gravity*.46*dt
    // Spend the next stomp to break a fall. A villager who has already
    // landed a dunk wins the exchange before this window is evaluated.
    if(h.want.key==='jump'&&h.poundCd<=0&&canRecover(s,b)){
      h.want.key='';a.recover=true
      h.poundMax=h.poundCd=NIAN.poundCd*cool*.75;a.jump=1
    }
    if(a.mt>.2&&(b.ground||h.vy<-2&&b.vy>=0)){
      b.vy=0;h.lock=rest(s);api.fx('thud',b)
      if(a.recover){
        b.tumble=0;b.inv=Math.max(b.inv,.4)
        go(a,h,'land',.22)
        api.fx('trick',b,{move:'recover',pid:b.id});api.stat(b,'recoveries')
      }else stun(s,api,b,.6)
    }
  }else if(a.move==='dunk')dunk(s,api,b,dt)
  else if(a.move==='stun'){if(b.tumble<=0)go(a,h,'')}
  else if(a.move==='howl'){
    slow=.1
    if(a.mt>=a.ml){
      if(a.phase===1&&h.perch&&!h.perched){
        h.perched=true;go(a,h,'perch',8.5);b.fireCd=NIAN.perchCd;api.fx('leap',b)
      }
      else go(a,h,'')
    }
  }
  else{
    if(a.move&&a.mt>=a.ml)go(a,h,'')
    if(h.want.key==='dash'&&b.dashCd<=.045){
      h.want.key='';a.dir=heading();go(a,h,'brace',NIAN.brace*(a.rage?.85:1))
      b.dashMax=b.dashCd=NIAN.chargeCd*Math.min(1,m.mods.cool)*cool;api.fx('brace',b)
    }else if(h.want.key==='jump'&&h.poundCd<=0&&b.ground){
      h.want.key='';h.poundMax=h.poundCd=NIAN.poundCd*cool;go(a,h,'crouch',.2)
    }
  }
  h.vy=b.vy;h.px=b.x;h.pz=b.z
  m.slow=slow;b.dashCd=Math.max(b.dashCd,.04)
  b.fireMax=a.move==='perch'?NIAN.perchCd:m.normalFire
  // Bodies this big may never pin a relative: they pop out sideways.
  for(const v of vs){
    const near=flat(b,v)<TUNE.radius*(v.size+b.size)+.06&&Math.abs(v.y-b.y)<3
    v._.jam=near&&v.tumble<=0?(v._.jam||0)+dt:0
    if(v._.jam<.4)continue
    const [nx,nz]=unit(v.x-b.x,v.z-b.z,b.a),side=(-nz*v.x+nx*v.z)>0?-1:1
    shove(v,-nz*side,nx*side,8.5,9,0);v._.jam=0;v.inv=Math.max(v.inv,.35);api.fx('slip',v)
  }
  if(!['air','dunk','leap','stun'].includes(a.move))smashNear(s,api,b.x,b.z,TUNE.radius*b.size+.12,b)
}
// The hit everyone shouts about: hang for a beat, then drive it into the ground.
function dunk(s,api,b,dt){
  const a=s.act,h=s._.act,p=s.players.find(q=>q.id===a.dunker),hang=.5
  b.tumble=1
  if(!p||p.down){go(a,h,'air');return}
  p.tumble=0;p.dash=0;p.inv=1;p.vx=p.vz=b.vx=b.vz=0;p.a+=dt*14
  if(a.mt<hang){
    const f=1-Math.exp(-dt*13)
    b.vy=TUNE.gravity*dt+(4.4-b.y)*3
    p.x+=(b.x-p.x)*f;p.z+=(b.z-p.z)*f;p.y+=(b.y+5.6-p.y)*f;p.vy=TUNE.gravity*dt
    h.vy=0;return
  }
  if(!h.spiked){h.spiked=true;b.vy=-34;api.fx('spiked',b,{who:p.id})}
  p.x=b.x;p.z=b.z;p.y=b.y+4.9;p.vy=b.vy
  if(b.ground||h.vy<-5&&b.vy>=0||b.y<.05){
    h.spiked=false;h.lock=rest(s);b.vy=0;a.dunker=''
    api.fx('crash',b,{who:p.id});api.say(p.name+' 一屁股坐扁了年兽！',p)
    const t=api.rng()*TAU;Object.assign(p,{vx:Math.cos(t)*7,vz:Math.sin(t)*7,vy:11,ground:false,inv:1.2})
    smashNear(s,api,b.x,b.z,4,null);for(const v of standing(s))if(v!==p&&flat(v,b)<9&&v.ground){v.vy=6;v.ground=false}
    stun(s,api,b,1.25);wound(s,api,a.max*h.share*(.035+.065/Math.sqrt(s.players.length-1)),p,'下砸');api.stat(p,'slams')
  }
}
function tryDunk(s,api,b){
  const a=s.act
  if(a.move!=='air'||b.y<.6)return
  for(const p of standing(s))if(p.dash>0&&!p.ground&&p.y>.35&&flat(p,b)<5){
    a.dunker=p.id;go(a,s._.act,'dunk',.5);api.fx('dunk',p,{who:p.id});return
  }
}

// ── Village business ──
function battery(s,api,dt){
  const a=s.act,h=s._.act
  for(const p of s.players)if(p.feedUntil&&(p.feedUntil<=s.t||p.down||p.tumble||!p.stack.length||a.fuse||Math.hypot(p.x,p.z)>NIAN.feed))delete p.feedUntil
  if(h.shell){
    if((h.shell.t-=dt)>0)return
    const {big,crew}=h.shell,b=beastOf(s);h.shell=null
    api.fx('strike',{x:b.x,y:b.y+2,z:b.z},{big})
    if(a.move!=='dunk')toss(s,api,b,big?16:13.5)
    wound(s,api,a.max*h.share*(big?.27:.065+.035/Math.sqrt(s.players.length-1)),crew,big?'超级烟花':'大烟花')
    if(big&&!a.over)api.say('年兽被炸得只剩裤衩了，补刀',b)
    return
  }
  if(a.fuse>0){
    if((a.fuse-=dt)>0)return
    const crew=[...h.crew].map(([id,n])=>({p:s.players.find(q=>q.id===id),n})).filter(c=>c.p)
    h.shell={t:.75,big:a.super,crew};h.crew.clear();a.load=0;a.fuse=0
    api.fx(a.super?'finale':'salvo',{x:0,y:2.4,z:0});a.shots++
    if(a.super){a.super=false;a.spent=true}
    return
  }
  h.loadT-=dt
  if(h.loadT>0||a.load>=a.need)return
  // A deliberate throw gets a turn before passive loading. Among helpers
  // who arrived together rotate after every part, independent of seat order.
  const throwing=p=>p.feedUntil>s.t
  const line=standing(s).filter(p=>p.stack.length&&!p.tumble&&Math.hypot(p.x,p.z)<=(throwing(p)?NIAN.feed:NIAN.load))
  if(line.length){
    line.sort((p,q)=>+throwing(q)-+throwing(p)||(p._.loadedAt||0)-(q._.loadedAt||0)||
      Math.hypot(p.x,p.z)-Math.hypot(q.x,q.z)||String(p.id).localeCompare(String(q.id)))
    const p=line[0]
    delete p.feedUntil;p._.loadedAt=s.t
    p.stack.pop();a.load++;h.loadT=.09;h.crew.set(p.id,(h.crew.get(p.id)||0)+1)
    points(s,api,p,2,'装弹');api.fx('load',{x:0,y:2.2,z:0},{who:p.id,n:a.load,fx:p.x,fz:p.z})
    if(a.load>=a.need){
      const firstLesson=s.difficulty==='easy'&&!a.shots&&soloHunt(s,beastOf(s))
      a.fuse=a.super?2.2:firstLesson?2.4:1.5
      api.fx('fuse',{x:0,y:2.4,z:0});api.say(a.super?'超级烟花点着了，全都趴下！':'装满了，点火！',{x:0,z:0})
    }
  }
}
function hazards(s,api,dt){
  const a=s.act,b=beastOf(s),vs=standing(s)
  a.lobs=a.lobs.filter(l=>{
    l.t+=dt;if(l.t<l.T)return true
    api.fx('blast',{x:l.x,y:.6,z:l.z},{at:s.t});smashNear(s,api,l.x,l.z,1.8,b)
    const walls=[]
    for(const v of vs){const d=flat(v,l);if(d<NIAN.lobSize&&v.y<2.6){const wall=shelter(s,l.x,l.z,v.x,v.z);if(wall){walls.push(wall);continue}const [dx,dz]=unit(v.x-l.x,v.z-l.z,s.t);hurt(s,api,v,1,dx,dz,{force:9,lift:8})}}
    wear(s,api,walls)
    if(a.burn.length<7)a.burn.push({id:l.id,x:l.x,z:l.z,t:NIAN.burnTime})
    return false
  })
  a.burn=a.burn.filter(f=>{
    for(const v of vs)if(flat(v,f)<NIAN.burn&&v.y<.7){const [dx,dz]=unit(v.x-f.x,v.z-f.z,v.a);hurt(s,api,v,1,dx,dz,{force:7,lift:9,tumble:.4})}
    return (f.t-=dt)>0
  })
  a.waves=a.waves.filter(w=>{
    const from=w.r;w.from=from;w.r+=NIAN.waveSpeed*dt
    const h=s._.act,mem=h.waves[w.id]??={seen:[],walls:[]}
    // The wave hugs the ground, so a well-timed hop clears it.
    // Judge every villager against the cover as it stood for this wave, then wear it once when the wave ends.
    for(const v of vs){const d=flat(v,w);if(d>=from-NIAN.waveBack&&d<w.r+NIAN.waveFront&&v.ground&&v.y<1){
      if(mem.seen.includes(v.id))continue
      mem.seen.push(v.id)
      const wall=shelter(s,w.x,w.z,v.x,v.z)
      if(wall&&flat(v,wall)<NIAN.coverDistance){if(!mem.walls.includes(wall.id))mem.walls.push(wall.id);continue}
      const [dx,dz]=unit(v.x-w.x,v.z-w.z);hurt(s,api,v,1,dx,dz,{force:9,lift:10})
    }}
    if(w.r<w.R)return true
    wear(s,api,mem.walls.map(id=>s._.level.solids.find(o=>o.id===id)).filter(Boolean))
    delete h.waves[w.id]
    return false
  })
}
function circle(s,api,dt){
  const a=s.act,h=s._.act,c=ringAt(a),step=NIAN.ringAt.findLastIndex(t=>s.t>=t-5)
  const to=a.rage?NIAN.ringRage:NIAN.rings[step+1]
  if(to<a.ringTo){a.ringTo=to;h.from=a.ring;api.fx('tighten',{x:c.x,z:c.z});if(!a.rage)api.say('鞭炮圈要缩了，往里跑',{x:c.x,z:c.z})}
  if(a.ring>a.ringTo&&(a.rage||s.t>=NIAN.ringAt[step]))a.ring=Math.max(a.ringTo,a.ring-(h.from-a.ringTo)/NIAN.ringMove*dt)
  for(const v of standing(s)){
    const r=ringDist(v,a)
    if(r<a.ring||v.inv>0||v.tumble>0)continue
    // Trousers on fire: it hurts, but it also throws you back into the game.
    if(hurt(s,api,v,1,-(v.x-c.x)/r,-(v.z-c.z)/r,{force:12,lift:11.5,tumble:.45,by:false}))api.fx('singe',v,{who:v.id})
  }
  const b=beastOf(s),r=ringDist(b,a)
  if(r>a.ring+.6&&(h.scorch-=dt)<=0){h.scorch=.5;wound(s,api,a.max*.008);api.fx('singe',{x:b.x,y:1,z:b.z})}
  for(const l of a.lamps){const d=Math.hypot(l.x-c.x,l.z-c.z),max=Math.min(a.ring,a.ringTo)-1.6;if(d>max){l.x=c.x+(l.x-c.x)*(1-dt*(d-max>3?1.4:.6));l.z=c.z+(l.z-c.z)*(1-dt*(d-max>3?1.4:.6))}}
}
function supplies(s,api,dt){
  const a=s.act,h=s._.act
  if((h.supply-=dt)>0)return
  h.supply=(a.super?9:17)/(5+villagers(s).length*2)
  s.items=s.items.filter(o=>ringDist(o,a)<a.ring+2)
  if(s.items.length>=6+villagers(s).length)return
  for(let i=0;i<8;i++){
    const t=api.rng()*TAU,r=5.4+api.rng()*(Math.min(a.ring,a.ringTo)-7),x=Math.cos(t)*r,z=Math.sin(t)*r
    if(s._.level.solids.some(o=>Math.abs(o.x-x)<o.w/2+.7&&Math.abs(o.z-z)<o.d/2+.7))continue
    api.item(api.pick(PARTS),x,s.t<1?0:10,z,s.t<1?null:{x:0,y:-1,z:0});break
  }
}
// Ghosts float with their own steering; the shared body treats them as downed.
function haunt(s,api,g,b,dt){
  const a=s.act,h=s._.act,m=g._,k=m.input||{},n=Math.max(1,Math.hypot(k.x||0,k.y||0))
  m.blown=Math.max(0,(m.blown||0)-dt)
  if(!m.blown){
    const f=1-Math.exp(-dt*6),v=8.6*m.mods.speed
    g.vx+=((k.x||0)/n*v-g.vx)*f;g.vz+=((k.y||0)/n*v-g.vz)*f
  }
  if(Math.hypot(k.x||0,k.y||0)>.1){const t=Math.atan2(k.y||0,k.x||0);g.a+=Math.atan2(Math.sin(t-g.a),Math.cos(t-g.a))*(1-Math.exp(-dt*12))}
  const hover=1.15+(k.jump?2.6:0)+Math.sin(s.t*2.6+g.skin)*.16
  g.vy=TUNE.gravity*dt+clamp((hover-g.y)*5,-7,8)
  const d=flat(g,b)
  if(k.dash&&!m.gd&&g.dashCd<=0){
    const [dx,dz]=d<9?unit(b.x-g.x,b.z-g.z):unit(k.x||0,k.y||0,g.a)
    g.vx=dx*22;g.vz=dz*22;g.dashCd=g.dashMax=1.8;m.blown=.22;api.fx('swoop',g)
  }
  if(k.fire&&g.fireCd<=0){
    g.fireCd=g.fireMax=2.4;const hit=d<6.5&&!a.over
    api.fx('flash',{x:g.x,y:g.y+.6,z:g.z},{who:g.id,hit})
    if(hit){h.dazzle=1.3;points(s,api,g,1.5);if(!m.told){m.told=true;api.say(g.name+' 拿灯晃年兽的眼',g)}}
  }
  m.gd=!!k.dash
  if(d<5&&!a.over){h.haunt++;points(s,api,g,dt*.45)}
}
function lamps(s,api,dt){
  const a=s.act
  for(const l of [...a.lamps]){
    let helpers=standing(s).filter(p=>p.tumble<=0&&flat(p,l)<NIAN.rescue)
    l.k=helpers.length?l.k+dt/NIAN.revive*(1+.5*(helpers.length-1)):Math.max(0,l.k-dt*.2)
    if(l.k>=1)rise(s,api,s.players.find(p=>p.id===l.id),2,helpers[0])
  }
}
// A bump from a friend is a lift, not an insult: use it to reach a tossed beast.
function boosts(s,api){
  for(const p of standing(s)){
    if(p.dash<=0){p._.lifted=null;continue}
    for(const id of p._.met){
      const q=s.players.find(v=>v.id===id)
      if(!q||q.down||q.id===s.act.beast||p._.lifted===id||q.tumble>0)continue
      p._.lifted=id;p.dash=0;p.vx*=-.3;p.vz*=-.3
      Object.assign(q,{vx:p._.dx*6,vz:p._.dz*6,vy:13,ground:false});api.fx('boing',q)
    }
  }
}
function finish(s,api,side){
  const a=s.act,h=s._.act,b=beastOf(s)
  if(a.over)return
  a.over=side;a.fuse=0;a.lobs=[];a.waves=[];h.shell=null;b.dash=0
  s.left=Math.min(s.left>0?s.left:Infinity,NIAN.outro)
  if(s.left<NIAN.outro)s.left=NIAN.outro
  if(side==='village'){
    go(a,h,'dead');b.tumble=9;b.vy=11;b.ground=false
    for(const v of villagers(s)){points(s,api,v,12,'年兽跑了');if(v.down)rise(s,api,v,1)}
  }else{go(a,h,'boast');points(s,api,b,60,'年兽称王')}
  api.fx('over',b,{side});api.say(side==='village'?'村民赢了！年兽被炸回原形':'年兽赢了！今年它坐主桌',b)
}

// ── Computer players ──
function escape(s,p,m){
  const a=s.act,h=s._.act,b=beastOf(s),d=flat(p,b)
  if(m.seen!==h.threat){m.seen=h.threat;m.alert=s._.api.rng()<SKILL[s.difficulty].see;m.ready=s.t+.12+s._.api.rng()*.25}
  for(const f of a.burn)if(flat(p,f)<2.2)return unit(p.x-f.x,p.z-f.z,p.a)
  if(!m.alert||s.t<m.ready)return null
  for(const l of a.lobs)if(l.T-l.t<.8&&flat(p,l)<NIAN.lobSize+.6)return unit(p.x-l.x,p.z-l.z,p.a)
  const cx=Math.cos(a.dir),cz=Math.sin(a.dir),along=(p.x-b.x)*cx+(p.z-b.z)*cz,side=-(p.x-b.x)*cz+(p.z-b.z)*cx
  if((a.move==='brace'||a.move==='charge')&&along>-1.5&&along<14&&Math.abs(side)<3){const k=side<0?-1:1;return [-cz*k,cx*k]}
  if(a.move==='inhale'&&d<NIAN.roarRange+1.5&&along>0){
    const hide=hideSpot(s,p,b)
    if(hide)return unit(hide.x-p.x,hide.z-p.z,p.a)
    return unit(p.x-b.x-cx*2,p.z-b.z-cz*2,p.a)
  }
  if((a.move==='crouch'||a.move==='leap')&&d<6.5)return unit(p.x-b.x,p.z-b.z,p.a)
  return null
}
function villagerBot(s,api,p){
  const a=s.act,m=p._.brain,b=beastOf(s),rng=api.rng,solo=soloHunt(s,b)
  const skill=SKILL[s.difficulty==='easy'&&!solo?'normal':s.difficulty],d=flat(p,b),[bx,bz]=unit(b.x-p.x,b.z-p.z)
  if(solo&&s.difficulty!=='hard'&&s.t<NIAN.morph+(s.difficulty==='easy'?1.1:.25)+p.skin%4*.2)return {}
  const wave=a.waves.find(w=>{const g=flat(p,w)-w.r;return g>0&&g<1.9}),hop=!!wave&&m.alert&&p.ground
  if(a.over){m.party=(m.party||rng()*9)+.05;return {x:Math.cos(m.party),y:Math.sin(m.party),jump:rng()<.06,fire:rng()<.03}}
  const c=ringAt(a),r=ringDist(p,a)
  if(r>Math.min(a.ring-1,a.ringTo+.5))return api.steer(p,c,{jump:hop})
  if(a.mt>.2&&!p._.fire&&canStuff(s,p)&&rng()<.05*skill.wit)return {fire:true,ax:bx,ay:bz}
  const run=a.morph>=1&&escape(s,p,m)
  if(run){const out=r>a.ring-2.5;return {x:run[0]-(out?(p.x-c.x)/r:0),y:run[1]-(out?(p.z-c.z)/r:0),jump:hop}}
  const fire=!canStuff(s,p)&&(p.stack.length>0&&Math.hypot(p.x,p.z)<8||a.morph>=1&&d<9&&b.y<9&&rng()<skill.fire)
  if(a.move==='perch')return api.steer(p,{x:b.x,z:b.z+(b.z<0?3.2:-3.2)},{fire:d<9,ax:bx,ay:bz})
  if(a.loot>0)return api.steer(p,b,{fire:d<9,ax:bx,ay:bz,dash:d<6&&p.dashCd<=0})
  if(a.move==='air'&&d<10){
    if(m.air!==s._.act.threat){m.air=s._.act.threat;m.brave=rng()<.3*skill.wit}
    if(m.brave)return {x:bx,y:bz,ax:bx,ay:bz,jump:p.ground&&d<8,dash:!p.ground&&p.vy<5&&d<8&&rng()<.4}
  }
  if(s.t>=(m.think||0)){
    m.think=s.t+.3+rng()*.35;m.goal=null
    const role=(p.skin+s.players.indexOf(p))%3,left=a.need-a.load
    const lamp=api.near(p,a.lamps,l=>flat(l,b)>5&&!standing(s).some(q=>q!==p&&flat(q,l)<flat(p,l)-1),role===1?18:10)
    if(lamp)m.goal={...lamp,stay:.8}
    else if(p.stack.length>=2+role||p.stack.length&&(p.stack.length>=left||Math.hypot(p.x,p.z)<7))m.goal={x:p.x/(Math.hypot(p.x,p.z)||1)*2.6,z:p.z/(Math.hypot(p.x,p.z)||1)*2.6,stay:0}
    else{const o=api.near(p,s.items,o=>ringDist(o,a)<a.ring-1&&flat(o,b)>4,role===2&&!a.super?6:15);if(o)m.goal={x:o.x,z:o.z,stay:0}}
  }
  // A stationary beast gives the front line time to close in. Keep a
  // supply crew working and leave rescues and active warnings in charge.
  const press=s.players.length>=5&&!a.move&&a.mt>1.6&&Math.hypot(b.vx,b.vz)<1.6&&!p.stack.length&&!a.lamps.length&&
    d<15&&(s.players.indexOf(p)%3===0||!m.goal)
  if(press){
    const wall=coverBetween(s._.level,a,p.x,p.z,b.x,b.z,b.y)
    if(wall){
      const side=(p.x-wall.x)*bz-(p.z-wall.z)*bx>=0?1:-1
      const offset=(Math.hypot(wall.w,wall.d)/2+1)*side
      const route={x:wall.x+bz*offset,z:wall.z-bx*offset}
      if(ringDist(route,a)<a.ring-.6)return api.steer(p,route,{jump:hop})
    }
    if(d>5.2)return api.steer(p,b,{fire,ax:bx,ay:bz,jump:hop})
  }
  const chance=a.move==='stun'?.12:press?.09:a.combo>0?.05:.007
  if(p.dashCd<=0&&d<6&&b.y<1&&a.morph>=1&&rng()<chance*skill.wit)return {x:bx,y:bz,ax:bx,ay:bz,dash:true}
  if(m.goal){
    if(flat(p,m.goal)<m.goal.stay)return {x:0,y:0,ax:bx,ay:bz,fire,jump:hop}
    const k=api.steer(p,m.goal,{fire});k.jump=k.jump||hop;if(fire){k.ax=bx;k.ay=bz}
    return k
  }
  m.spin??=rng()<.5?-1:1;if(rng()<.006)m.spin*=-1
  const pull=clamp((d-9)*.35,-1,1),jitter=(rng()-.5)*.22
  return api.steer(p,{x:p.x+(bx*pull-bz*m.spin)*4-p.x*.05,z:p.z+(bz*pull+bx*m.spin)*4-p.z*.05},{fire,ax:bx-bz*jitter,ay:bz+bx*jitter,jump:hop})
}
function beastBot(s,api,b){
  const a=s.act,m=b._.brain,rng=api.rng,wit=SKILL[s.difficulty].wit,out={x:0,y:0}
  if(a.over||a.morph<1)return out
  if(a.move==='perch')return {ax:Math.cos(b.a),ay:Math.sin(b.a),fire:true}
  if(a.loot>0){
    const prey=standing(s).sort((p,q)=>flat(b,p)-flat(b,q))[0]
    if(!prey)return out
    const [x,z]=unit(b.x-prey.x,b.z-prey.z,b.a),k=api.steer(b,{x:b.x+x*6,z:b.z+z*6})
    k.ax=-x;k.ay=-z;k.fire=rng()<.08*wit;return k
  }
  if(a.snack&&a.ml-a.mt<.37&&b.dashCd<=.045&&!s._.act.keys.dash&&rng()<.08*wit)return {dash:true}
  if(s.t>=(m.think||0)||!m.prey||m.prey.down){
    m.think=s.t+.5+rng()*.5
    let best=Infinity;m.prey=null
    for(const v of standing(s)){const k=flat(b,v)+v.hp*1.2+(v._.hung?-9:0)+rng()*4;if(k<best){best=k;m.prey=v}}
    m.raid=a.load>=a.need*.7&&rng()<.55*wit
  }
  const to=m.raid?{x:0,z:0,vx:0,vz:0}:m.prey
  if(!to)return out
  const d=flat(b,to),[x,z]=unit(to.x+to.vx*.3-b.x,to.z+to.vz*.3-b.z),facing=x*Math.cos(b.a)+z*Math.sin(b.a)
  const near=standing(s).filter(v=>flat(b,v)<5.5).length,r=Math.hypot(b.x,b.z)
  const k=ringDist(b,a)>a.ring-1?api.steer(b,ringAt(a)):d<2.6?{x:x*.2,y:z*.2}:api.steer(b,to)
  k.jump=false;k.ax=x;k.ay=z
  if(facing>.8&&d<18&&rng()<(d>7.5?.13:.07)*wit)k.fire=true
  if(facing>.9&&d>3.5&&d<12.5&&rng()<(m.raid?.16:.05)*wit)k.dash=true
  if((near>1||near&&rng()<.4||m.prey?._.hung&&d<8)&&rng()<.055*wit)k.jump=true
  return k
}
function ghostBot(s,api,p){
  const a=s.act,m=p._.brain,b=beastOf(s),d=flat(p,b),rng=api.rng
  m.orbit=(m.orbit??p.skin)+.02
  const to={x:b.x+Math.cos(m.orbit)*3.4,z:b.z+Math.sin(m.orbit)*3.4},[x,z]=unit(to.x-p.x,to.z-p.z)
  return {x,y:z,fire:d<6&&rng()<.03,dash:d>6&&rng()<.03,jump:Math.sin(s.t*1.7+p.skin*2)>.6}
}

export default {
  id:'nian',name:'年兽来了',line:'投料装炮，三撞抛飞年兽。吸气时用炮料塞嘴，年兽能吐回去',seconds:110,
  level(rng,count){
    const dest=NIAN.dests[Math.floor(rng()*NIAN.dests.length)],[cx,cz]=dest
    const spawns=Array.from({length:Math.max(10,count)},(_,i)=>{const t=Math.PI*(.06+.88*i/9),r=i%2?10.4:8.4;return {x:cx+Math.cos(t)*r,y:0,z:cz+Math.sin(t)*r,a:-Math.PI/2}})
    return {w:52,d:52,floor:0,solids:solidLayout(rng),spawns,cx,cz}
  },
  start(s,api){
    const practice=s._.villagerPractice&&s.players.length>1&&s.players.filter(p=>!p.bot).length===1
    const b=pickBeast(practice?s.players.filter(p=>p.bot):s.players,api.rng),n=s.players.length-1,a=s.act
    const cx=s._.level.cx||0,cz=s._.level.cz||0
    Object.assign(a,{beast:b.id,max:NIAN.health[n],hp:NIAN.health[n],morph:0,move:'morph',mt:0,ml:NIAN.morph,dir:Math.PI/2,combo:0,jump:0,lit:0,fall:0,
      ring:NIAN.rings[0],ringTo:NIAN.rings[0],cx,cz,load:0,need:5+n*2,fuse:0,shots:0,super:false,spent:false,rage:false,phase:0,loot:0,lure:0,
      lobs:[],burn:[],waves:[],lamps:[],broken:[],worn:[],pay:6,lives:NIAN.lives[n],dunker:'',over:''})
    Object.assign(s._.act,{keys:{},want:{key:'',t:0},threat:1,poundCd:0,lock:0,comboT:0,dazzle:0,haunt:0,downs:0,vy:0,px:0,pz:0,lived:0,chips:{},perch:null,perched:false,lure:0,
      calm:NIAN.calm[n],share:NIAN.share[n],crew:new Map(),loadT:0,supply:0,scorch:0,shell:null,from:NIAN.rings[0],waves:{}})
    for(const p of s.players){p.team=p===b?1:0;p.hp=p===b?0:NIAN.hearts}
    api.place(b,{x:0,y:0,z:-11,a:Math.PI/2});b.inv=NIAN.morph+8
    b._.mass=NIAN.mass
    const mods=b._.mods
    Object.assign(mods,{cool:mods.dashCd,dash:NIAN.chargeSpeed/TUNE.dashSpeed,weight:1,speed:Math.min(1.15,mods.speed)})
    b.fireMax=b._.normalFire=NIAN.roarCd*Math.max(.7,mods.fireCd)*NIAN.calm[n];b.dashMax=NIAN.chargeCd;b.dashCd=.04
    for(let i=0;i<8+n;i++){s._.act.supply=0;supplies(s,api,0)}
  },
  tick(s,api,dt){
    const a=s.act,h=s._.act,b=beastOf(s)
    if(!a.over){supplies(s,api,dt);circle(s,api,dt);boosts(s,api)}
    if(a.morph<1){
      a.morph=Math.min(1,s.t/NIAN.morph);a.mt+=dt;b._.slow=0;b._.coyote=0;b.dashCd=.04;b.inv=1;b.vx=b.vz=0;b.a=Math.PI/2
      const old=b.size;b.size=1+(NIAN.size-1)*clamp((a.morph-.45)/.45,0,1)
      if(b.size>old)for(const v of standing(s))if(flat(v,b)<TUNE.radius*(b.size+v.size)+1.4){const [x,z]=unit(v.x-b.x,v.z-b.z,Math.PI/2);shove(v,x,z,9,6,0)}
      if(a.morph>=1){
        b.inv=0;b.size=NIAN.size;go(a,h,'howl',.7);api.fx('born',b)
        for(const v of standing(s))if(flat(v,b)<11){const [x,z]=unit(v.x-b.x,v.z-b.z);shove(v,x,z,12,7,.5)}
        api.say(b.name+' 变成年兽了，快跑',b)
      }
      return
    }
    if(a.over){
      a.mt+=dt;b._.slow=0;b.dashCd=.04;b._.coyote=0
      a.pay=beastPay(s)
      if(a.over==='village'){
        b.tumble=1
        if(a.mt>1.7&&b.size>1){b.size=1;b._.mass=1;b.y+=1;b.vy=19;b.vx=api.rng()*6-3;b.vz=api.rng()*6-3;b.ground=false;api.fx('unmask',b)}
      }
      for(const g of s.players)if(g.down)haunt(s,api,g,b,dt)
      return
    }
    h.lived=s.t;a.pay=beastPay(s)
    if(!a.rage&&(s.left<=NIAN.rage||a.hp<=a.max*NIAN.fury)){
      a.rage=true
      if(!['air','dunk','stun','leap','perch'].includes(a.move)){b.dash=0;go(a,h,'howl',.9)}
      a.super=true;a.fuse=0;a.need=4+villagers(s).length;a.load=Math.min(a.load,Math.floor(a.need*.35))
      api.fx('rage',b);api.say('年兽暴怒！快装超级烟花',b)
    }
    h.haunt=0
    for(const g of s.players)if(g.down)haunt(s,api,g,b,dt)
    turnPhase(s,api)
    tryDunk(s,api,b);brain(s,api,b,dt)
    if(!a.over){hazards(s,api,dt);battery(s,api,dt);lamps(s,api,dt)}
    for(const v of standing(s))if(v._.hung&&v.ground&&v.tumble<=.2)v._.hung=false
    const list=villagers(s)
    if(!a.over&&list.length&&!standing(s).length){
      if(a.lives>0){
        a.lives--;for(const v of list)rise(s,api,v,3)
        const [x,z]=unit(b.x,b.z,b.a);b.dash=0;stun(s,api,b,1.1);b.vx=x*13;b.vz=z*13
        api.fx('bless',{x:0,y:2,z:0});api.say('土地公显灵，全村再来'+(a.lives?'，还能救 '+a.lives+' 次':'，最后一次'),{x:0,z:0})
      }else finish(s,api,'beast')
    }
    if(!a.over&&s.left<=1e-6)finish(s,api,'beast')
  },
  onHit(s,api,p,v,kind,power){
    const a=s.act
    if(a.over||a.morph<1)return false
    if(p&&p.id===a.beast){
      const [nx,nz]=unit(v.x-p.x,v.z-p.z,p.a),[dx,dz]=unit(nx+Math.cos(a.dir)*.9,nz+Math.sin(a.dir)*.9)
      if(kind==='slam')hurt(s,api,v,1+(a.rage?1:0),dx,dz,{force:16,lift:10,tumble:1})
      return false
    }
    if(v.id===a.beast){
      if(!p){stun(s,api,v,.8,'头铁！年兽被顶住了');return false}
      if(kind==='shot'){wound(s,api,power*Math.sqrt(p._.mods.knock),p);api.stat(p,'shots');return false}
      if(a.move==='air'||a.move==='dunk')return false
      const [x,z]=unit(v.x-p.x,v.z-p.z)
      p.dash=0;Object.assign(p,{vx:-x*8,vz:-z*8,vy:6.5,ground:false,inv:Math.max(p.inv,.3)})
      v.vx+=x*3;v.vz+=z*3
      if(s._.act.lock<=0){a.combo++;s._.act.comboT=NIAN.combo}
      api.fx('butt',{x:p.x+x,y:p.y+1.2,z:p.z+z},{who:p.id,n:a.combo});api.stat(p,'slams')
      wound(s,api,3.2*Math.sqrt(p._.mods.knock),p)
      if(!a.over&&a.combo>=3){toss(s,api,v,13);api.say('三连！年兽上天了，跳起来冲撞下砸',v)}
      return false
    }
    // Clash with the beast: a stubborn head stops the charge at a price.
    if(!p&&kind==='slam'){const b=beastOf(s),[x,z]=unit(v.x-b.x,v.z-b.z);hurt(s,api,v,1,x,z,{force:14,lift:9});return false}
    return false
  },
  canPick(s,p){return p.id!==s.act.beast&&!s.act.over&&p.stack.length<TUNE.stack+p._.mods.stack},
  view(state,id,s){
    // A compact update may not carry the arena. Keep the same counter
    // available to a reconnecting villager as to a local player.
    if(!state.level&&s.act.move==='inhale'&&!s.act.snack){
      const b=beastOf(s)
      const shielded=standing(s).filter(p=>p.stack.length&&shelter(s,b.x,b.z,p.x,p.z)).map(p=>p.id)
      if(shielded.length)state.act={...s.act,shielded}
    }
    return state
  },
  canDash(s,p){
    return p.down||p.id===s.act.beast||flat(p,beastOf(s))<8
  },
  prepare(s,api,p,k){
    // Commit the aimed bearing before deciding between a roar and a lob.
    if(p.id===s.act.beast&&!p.bot&&k.fire&&p.fireCd<=0&&Math.hypot(k.ax||0,k.ay||0)>.1&&
      (!s.act.move||['puff','skid','land','roar','perch'].includes(s.act.move)))p.a=Math.atan2(k.ay||0,k.ax||0)
    // A held gong is not consent to spend a part. A new tap can answer
    // the inhale even while the normal gong is cooling down.
    if(k.fire&&!p._.fire&&s.act.mt>0&&canStuff(s,p)){
      p._.offer=s.t
      p.fireCd=Math.max(p.fireCd,.42)
    }
  },
  onFire(s,api,p,dir){
    const a=s.act,h=s._.act,b=beastOf(s)
    if(p===b){
      if(a.move==='perch'&&!a.over){spit(s,api,b);return true}
      if(a.morph<1||a.over||a.move&&!['puff','skid','land','roar'].includes(a.move)){p.fireCd=.06;return true}
      const near=aimedRoar(s,b)
      if(near){
        a.dir=b.a
        go(a,h,'inhale',Math.max(a.rage?.65:.74,NIAN.inhale*(a.rage?.88:1)))
        api.fx('inhale',b)
      }
      else{go(a,h,'spit',NIAN.spit);p.fireCd*=.85}
      if(a.rage)p.fireCd*=.7
      return true
    }
    p.fireMax=1.25*p._.mods.fireCd
    if(p.stack.length&&Math.hypot(p.x,p.z)<=NIAN.feed&&a.load<a.need&&!a.fuse){
      // One tap survives an outgoing shell and one full loading rotation.
      // Leaving the circle or getting hit cancels the pending throw.
      p.feedUntil=s.t+(h.shell?.t||0)+Math.max(.6,s.players.length*.1);p.fireCd=.42
      return true
    }
    // A second villager can answer a gong while its echo is still audible.
    const echo=h.gong&&h.gong.id!==p.id&&s.t-h.gong.t<.8
    p.fireCd=p.fireMax
    const inReach=flat(p,b)<9&&b.y<9,wall=inReach&&coverBetween(s._.level,a,p.x,p.z,b.x,b.z,b.y)
    api.fx('clang',p,{pid:p.id,...(!p.bot&&(!inReach||wall)?{blocked:wall?'cover':'far'}:{})})
    if(inReach&&!wall){
      h.gong={id:p.id,t:s.t}
      wound(s,api,(echo?2.8:1.55)*Math.sqrt(p._.mods.knock),p,echo?'合奏':'敲锣')
      if(a.move==='perch'&&standing(s).filter(v=>flat(v,s._.act.perch||b)<NIAN.lure+1).length)s._.act.lure=Math.min(1,(s._.act.lure||0)+.34)
      if(echo)api.fx('butt',b,{who:p.id,n:2})
    }
    return true
  },
  bot(s,api,p){return p.id===s.act.beast?beastBot(s,api,p):p.down?ghostBot(s,api,p):villagerBot(s,api,p)},
  end(s,api){for(const p of s.players){const n=Math.round(p._.owed||0);p._.owed=0;if(n)api.score(p,n)}},
  award(s){
    const beastId=s.act.beast,village=s.players.filter(p=>p.id!==beastId)
    const order=[...village].sort((a,b)=>b.score-a.score)
    const rows=order.map(p=>{
      const rank=order.findIndex(q=>q.score===p.score)+1
      const gain=order.length?Math.round(10-7*(rank-1)/Math.max(1,order.length-1)):10
      return {id:p.id,score:p.score,rank,gain}
    })
    let pay=beastPay(s,s._.act.lived||s.t)
    if(s.act.over==='beast'&&rows.length){
      const lead=[...rows].sort((a,b)=>{
        const pa=s.players.find(p=>p.id===a.id),pb=s.players.find(p=>p.id===b.id)
        return (pb.points+b.gain)-(pa.points+a.gain)||b.score-a.score
      })[0]
      const steal=Math.min(3,Math.max(0,s.players.find(p=>p.id===lead.id).points+lead.gain))
      lead.gain-=steal;pay+=steal
    }
    const beast=s.players.find(p=>p.id===beastId)
    if(beast)rows.push({id:beast.id,score:beast.score,rank:s.act.over==='beast'?1:rows.length+1,gain:pay})
    rows.sort((a,b)=>b.gain-a.gain||b.score-a.score)
    return rows
  },
  hint(s,p){
    const a=s.act
    if(!a.beast)return ''
    if(a.over)return a.over==='village'?'年兽被炸回原形了':'年兽称王了'
    if(a.snack&&p.id===a.beast)return p.dashCd>.05?'冲撞没好，要打嗝了！':'按吐回，把炮料喷回去！'
    if(a.snack===p.id)return '塞进去了，快跑开防它吐回来！'
    if(canStuff(s,p))return '它吸气了！点塞嘴喂它一份炮料'
    if(p.id===a.beast&&a.move==='inhale')return '提防塞嘴！留着冲撞能吐回去'
    if(canRecover(s,p))return '落地前按受身，免去眩晕'
    if(p.id===a.beast)return a.morph<1?'你正变成年兽，留意炮台':a.move==='perch'?'喷火，别让他们靠近':a.loot>0?'带着零件跑，别被追上':a.move==='stun'||a.move==='air'?'晕了，等一下':a.fuse>0?'快去踩灭炮台引线':a.rage?'暴怒！拆了超级烟花':a.load>a.need*.6?'炮台快满了，去撞它':'近吼远喷，冲撞碾人'
    if(p.down)return '你是灯笼鬼，靠近年兽晃眼'
    if(a.morph<1)return '年兽要现身了，捡零件装炮'
    if(ringDist(p,a)>a.ring-1||a.ringTo<a.ring&&ringDist(p,a)>a.ringTo)return '快进鞭炮圈'
    if(a.move==='perch')return '站到年兽底下，把它引下来'
    if(a.loot>0)return '追上它，把零件打下来'
    if(a.move==='inhale')return '躲到鼓或柱子后面'
    if(a.move==='air')return '跳起来，再冲撞下砸'
    if(a.fuse>0)return '点火了，护住炮台'
    if(p.stack.length&&Math.hypot(p.x,p.z)<=8)return '按投料，隔空把零件送进炮台'
    if(p.stack.length>=3||p.stack.length&&p.stack.length>=a.need-a.load)return '送去中间炮台'
    if(a.move==='stun')return '它晕了，用屁股撞'
    if(a.lamps.length&&a.lamps.some(l=>flat(l,p)<9))return '站到灯笼旁边救人'
    if(!p.down&&p.id!==a.beast&&flat(p,beastOf(s))>=8)return '靠近年兽才能顶撞'
    return a.super?'捡零件，装超级烟花':'捡零件 '+a.load+'/'+a.need+'，近身敲锣合奏'
  }
}
