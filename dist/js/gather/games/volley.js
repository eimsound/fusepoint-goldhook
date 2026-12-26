import {at,ahead,clamp,distance,fx,go,mix,near,place,pose,rowOf,walk} from '../rules.js'

export const COURTS=[[-8.55,-.58,-5,5],[.58,8.55,-5,5]]
export const roofHeight=x=>1.05-Math.abs(x)*.105
export const signFor=team=>team?1:-1
export function landing(b){
  return at(b.to.x+signFor(b.side)*b.slide,b.to.z)
}
export function ballAt(b,t){
  const k=clamp((t-b.start)/b.duration)
  const x=mix(b.from.x,b.to.x,k)+signFor(b.side)*b.slide*k*k
  return {x,z:mix(b.from.z,b.to.z,k),h:mix(b.height,roofHeight(x)+.38,k)+Math.sin(k*Math.PI)*b.arc}
}
export function eligible(s,p){
  const b=s.field.ball
  if(!b||b.side!==p.team)return false
  const q=ballAt(b,s.time)
  return s.time>b.start+b.duration*.37&&q.h-roofHeight(p.x)<3.7&&distance(p,q)<2.28
}
export function hitter(s,team){
  const f=s.field,idx=f.opener[team]++%(s.players.length/2)
  return s.players.filter(q=>q.team===team)[idx]
}
function serve(s,team){
  const f=s.field,player=hitter(s,team)
  f.last=-1;f.touches=0;f.saves=[1,1];f.rally=0;f.serve=team
  f.ball={from:at(signFor(team)*8.22,0),to:at(-signFor(team)*4.9,(s._.rng()-.5)*6.4),
    slide:.7,height:3.35,start:s.time,duration:2.1,arc:2.9,side:1-team}
  pose(player,'raise');fx(s,'throw',f.ball.from,team,player.i)
}
function award(s,failed){
  const f=s.field
  s.scores[1-failed]++
  fx(s,'point',landing(f.ball),1-failed)
  f.serve=failed;f.ball=null;f.next=s.time+1.03
  f.buffer.fill(null)
}
export function teammate(s,p){
  return s.players.filter(q=>q!==p&&q.team===p.team)
    .sort((a,b)=>ahead(p,b)-ahead(p,a)||distance(p,a)-distance(p,b))[0]
}
export function smash(p,fast){
  const dir=-signFor(p.team),along=clamp(Math.sin(p.a),-1,1)
  return at(dir*(4.7+Math.abs(Math.cos(p.a))*1.85+(fast?.35:0)),clamp(p.z*.37+along*4.25,-5.35,5.35))
}
function hit(s,p,spike){
  const f=s.field,b=f.ball,from=ballAt(b,s.time),boost=f.touches>0
  if(f.last===p.i||f.touches>=3){award(s,p.team);return}
  f.rally++
  const buddy=teammate(s,p)
  const to=spike?smash(p,boost):at(buddy.x+buddy.vx*.11,buddy.z+buddy.vz*.11)
  f.ball={from:at(from.x,from.z),to,slide:spike?(boost?.84:1):.4,start:s.time,
    height:Math.max(2.3,from.h),duration:spike?(boost?1.08:1.72):1.32,arc:spike?(boost?1.96:3.66):2.25,
    side:spike?1-p.team:p.team,fast:spike&&boost,by:p.team}
  f.last=spike?-1:p.i;f.touches=spike?0:f.touches+1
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
      if((c.j||c.k)&&b&&b.side===p.team)f.buffer[p.i]={spike:c.k,until:s.time+.32}
      if(c.k&&s.time>=f.jump[p.i])f.jump[p.i]=s.time+.54
      const jump=clamp((f.jump[p.i]-s.time)/.54)
      p.y=roofHeight(p.x)+Math.sin(Math.PI*jump)*1.18
    }
    if(!b){if(s.time>=f.next&&s.time<75)serve(s,f.serve);return}
    const current=ballAt(b,s.time)
    const p=near(s.players,current,2.28,q=>eligible(s,q)&&f.buffer[q.i]?.until>=s.time)
    if(p){
      hit(s,p,f.buffer[p.i].spike)
      return
    }
    if(s.time+dt<b.start+b.duration)return
    const q=landing(b)
    if(Math.abs(q.x)>8.84||Math.abs(q.z)>5.35){award(s,b.by??1-b.side);return}
    if(f.saves[b.side]&&Math.abs(q.x)>7.27){
      f.saves[b.side]=0
      f.ball={from:q,to:at(signFor(b.side)*4.7,q.z*.5),slide:.3,start:s.time,height:1.34,duration:1.25,arc:2.25,side:b.side}
      fx(s,'save',q,b.side);return
    }
    award(s,b.side)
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
    const readyPlayer=near(others,goal,1.45,q=>!q.auto)
    const assigned=active||readyPlayer||near(others,goal,Infinity,q=>q.auto)
    if(p!==assigned)return go(p,home,.93)
    const t=s.time-b.start
    // Late reactions after a long rally leave a chance for a well-placed spike.
    if(t<.15+(p.i%3)*.04||f.rally>5&&(p.i+f.rally+s.scores[0])%4===0)return {}
    const spike=f.touches>=1||((p.i+f.rally)%4===1)
    const ready=t>b.duration*.49
    return {...go(p,goal,.36),goal,fire:!spike&&ready,dash:spike&&ready}
  }
}
