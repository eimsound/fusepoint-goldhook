import {at,ahead,clamp,distance,fx,go,mix,near,place,pose,rowOf,walk} from '../rules.js'
import {soloPlayer} from './solo.js'

export const COURTS=[[-8.55,-.58,-5,5],[.58,8.55,-5,5]]
export const ROOF={top:1.05,slope:.105,save:7.27,edge:8.84,z:5.35,reach:2.28,delay:.37,height:3.7,buffer:.32,jump:.54}
export const roofHeight=x=>ROOF.top-Math.abs(x)*ROOF.slope
export const leap=(f,i,time)=>Math.sin(Math.PI*clamp((f.jump[i]-time)/ROOF.jump))*1.18
export const spikeDrift=boost=>boost?.84:1
export const outside=q=>Math.abs(q.x)>ROOF.edge||Math.abs(q.z)>ROOF.z
export const signFor=team=>team?1:-1
export function landing(b){
  return at(b.to.x+signFor(b.side)*b.slide,b.to.z)
}
export function ballAt(b,t){
  const k=clamp((t-b.start)/b.duration)
  const x=mix(b.from.x,b.to.x,k)+signFor(b.side)*b.slide*k*k
  return {x,z:mix(b.from.z,b.to.z,k),h:mix(b.height,roofHeight(x)+.38,k)+Math.sin(k*Math.PI)*b.arc}
}
export function playable(s,p,point){
  const b=s.field.ball
  if(!b||b.side!==p.team)return false
  const q=point??ballAt(b,s.time)
  const lift=s.field.buffer[p.i]?.spike?leap(s.field,p.i,s.time):0
  return s.time>b.start+b.duration*ROOF.delay&&q.h-roofHeight(p.x)<ROOF.height+lift
}
export function eligible(s,p,point){
  const b=s.field.ball
  if(!b||b.side!==p.team)return false
  const q=point??ballAt(b,s.time)
  return playable(s,p,q)&&distance(p,q)<ROOF.reach
}
export function hitter(s,team){
  const f=s.field,idx=f.opener[team]++%(s.players.length/2)
  return s.players.filter(q=>q.team===team)[idx]
}
function serve(s,team){
  const f=s.field,player=hitter(s,team)
  f.last=-1;f.touches=0;f.saves=[1,1];f.rally=0;f.serve=team;f.point=null
  f.ball={from:at(signFor(team)*8.22,0),to:at(-signFor(team)*4.9,(s._.rng()-.5)*6.4),
    slide:.7,height:3.35,start:s.time,duration:s.time<.01?2.65:2.1,arc:2.9,side:1-team}
  pose(player,'raise');fx(s,'throw',f.ball.from,team,player.i)
}
function award(s,failed,reason){
  const f=s.field
  s.scores[1-failed]++
  fx(s,'point',landing(f.ball),1-failed)
  f.serve=failed;f.ball=null;f.next=s.time+1.03
  f.point={team:1-failed,reason};f.last=-1;f.touches=0
  f.buffer.fill(null)
}
export function teammate(s,p){
  const solo=soloPlayer(s)
  if(p.bot&&solo?.team===p.team)return solo
  return s.players.filter(q=>q!==p&&q.team===p.team)
    .sort((a,b)=>ahead(p,b)-ahead(p,a)||distance(p,a)-distance(p,b))[0]
}
// Aim the *landing* at the teammate. Counting the tile drift twice would
// turn a safe set to someone on the back line into a point for the rivals.
export function setTarget(s,p){
  const buddy=teammate(s,p),court=COURTS[p.team]
  return at(clamp(buddy.x+buddy.vx*.11,court[0],court[1]),clamp(buddy.z+buddy.vz*.11,-5,5))
}
export function smash(p,fast){
  const dir=-signFor(p.team),along=clamp(Math.sin(p.a),-1,1)
  return at(dir*(4.7+Math.abs(Math.cos(p.a))*1.85+(fast?.35:0)),clamp(p.z*.37+along*4.25,-5.35,5.35))
}
function hit(s,p,spike){
  const f=s.field,b=f.ball,from=ballAt(b,s.time),boost=f.touches>0
  if(f.last===p.i||f.touches>=3){award(s,p.team,f.last===p.i?'repeat':'limit');return}
  f.rally++
  // The third touch must cross. A controlled bump sends a high, slower
  // return while a spike still rewards a set with a fast attack.
  const across=spike||f.touches===2,fast=spike&&boost
  const to=across?smash(p,fast):setTarget(s,p)
  const slide=across?spikeDrift(fast):.4
  if(!across)to.x-=signFor(p.team)*slide
  f.ball={from:at(from.x,from.z),to,slide,start:s.time,
    height:Math.max(2.3,from.h),duration:across?(fast?1.25:1.72):1.42,arc:across?(fast?1.96:3.66):2.25,
    side:across?1-p.team:p.team,fast,by:p.team}
  f.last=across?-1:p.i;f.touches=across?0:f.touches+1
  f.buffer.fill(null);pose(p,spike?'spike':'raise')
  fx(s,spike?'smash':'bounce',p,+boost,p.i)
}
export const volley={
  start(s){
    const f=s.field,seq=[0,0],n=s.players.length/2
    f.buffer=s.players.map(()=>null);f.opener=[0,0];f.jump=s.players.map(()=>0)
    for(const p of s.players){
      const i=seq[p.team]++
      place(p,at(signFor(p.team)*(i%2?6:3.3),rowOf(i,n,Math.min(3,8.8/n))),p.team?Math.PI:0)
      p.y=roofHeight(p.x)
    }
    serve(s,Math.floor(s._.rng()*2))
  },
  tick(s,keys,dt){
    const f=s.field,b=f.ball
    for(const p of s.players){
      const c=keys[p.i]
      walk(p,c,dt,COURTS[p.team],7.7)
      // A fresh hold or an approach arms this flight. Stopping on the
      // landing spot should not cancel it. Every new flight clears buffers.
      const queued=f.buffer[p.i]
      const fresh=b&&(c.move||s.time-c.hj>=b.start-.48||queued?.spike===false)
      const held=fresh&&!p.auto&&c.J&&f.last!==p.i&&!(queued?.spike&&queued.until>=s.time)
      if(c.k&&s.time>=f.jump[p.i])f.jump[p.i]=s.time+ROOF.jump
      if(b&&b.side===p.team&&(c.j||c.k||held)){
        f.buffer[p.i]={spike:c.k,until:c.k?Math.max(f.jump[p.i],s.time+ROOF.buffer):s.time+ROOF.buffer}
      }
      p.y=roofHeight(p.x)+leap(f,p.i,s.time)
    }
    if(!b){if(s.time>=f.next&&s.time<75)serve(s,f.serve);return}
    const current=ballAt(b,s.time)
    const ready=q=>f.buffer[q.i]?.until>=s.time&&eligible(s,q,current)
    const p=near(s.players,current,ROOF.reach,q=>!q.auto&&q.i!==f.last&&ready(q))||
      near(s.players,current,ROOF.reach,q=>q.i!==f.last&&ready(q))||near(s.players,current,ROOF.reach,ready)
    if(p){
      hit(s,p,f.buffer[p.i].spike)
      return
    }
    if(s.time+dt<b.start+b.duration)return
    const q=landing(b)
    if(outside(q)){award(s,b.by??1-b.side,'out');return}
    if(f.saves[b.side]&&Math.abs(q.x)>ROOF.save){
      f.saves[b.side]=0
      f.buffer.fill(null)
      f.ball={from:q,to:at(signFor(b.side)*4.7,q.z*.5),slide:.3,start:s.time,height:1.34,duration:1.25,arc:2.25,side:b.side}
      fx(s,'save',q,b.side);return
    }
    award(s,b.side,'drop')
  },
  extend:s=>!!s.field.ball,
  bot(s,p){
    const f=s.field,b=f.ball
    const team=s.players.filter(q=>q.team===p.team),ix=team.indexOf(p)
    const home=at(signFor(p.team)*(ix%2?6.47:3.25),rowOf(ix,team.length,Math.min(3.4,8.83/team.length)))
    if(!b||b.side!==p.team)return go(p,home,.57)
    if(p.i===f.last)return {}
    const goal=landing(b),others=team.filter(q=>q.i!==f.last)
    // A teammate who is on the way should get the first touch. Cover
    // the back court when they stand still or already used their contact.
    const active=near(others,goal,3.4,q=>!q.auto&&Math.hypot(q.vx,q.vz)>.15)
    const readyPlayer=near(others,goal,1.45,q=>!q.auto&&(f.touches>0||f.buffer[q.i]?.until>=s.time))
    const assigned=active||readyPlayer||near(others,goal,Infinity,q=>q.auto)
    if(p!==assigned)return go(p,home,.93)
    const t=s.time-b.start
    // Late reactions after a long rally leave a chance for a well-placed
    // spike. No player is ordered to miss by their seat number.
    const fatigue=clamp((f.rally-4)/10)
    if(t<.18+(ix%3)*.04+fatigue*.48)return {}
    const spike=f.touches>=1||soloPlayer(s)?.team!==p.team&&(ix+f.rally)%4===1
    const ready=t>b.duration*(.49+fatigue*(.4+.1*Math.sin(b.start*2.3+ix)))
    return {...go(p,goal,.36),goal,fire:!spike&&ready,dash:spike&&ready}
  }
}
