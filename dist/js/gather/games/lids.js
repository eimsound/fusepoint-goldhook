import {at,clamp,distance,fx,go,mix,near,place,pose,range,rowOf,walk} from '../rules.js'
export const BOWL=at(8.2,0),POT=at(-8.25,0),BOUNCE=8.4
export const bank=p=>p.i%2
export const LIDS=[[-7.6,-1.1,-5.3,5.3],[1.1,7.6,-5.3,5.3]]
export function reach(s,p){
  const f=s.field
  const wide=s.players.length===2||f.up[p.i]===1&&
    s.players.some(q=>bank(q)!==bank(p))&&
    s.players.some(q=>bank(q)===bank(p)&&q!==p&&f.up[q.i]===1&&distance(q,p)<2.15)
  return wide?2.38:1.36
}
export function airborne(b,t){
  const v=clamp((t-b.start)/b.flight)
  return {x:mix(b.from.x,b.to.x,v),z:mix(b.from.z,b.to.z,v),h:.97+4*Math.sin(Math.PI*v)}
}
export function sendTo(s,p,b){
  const aim=at(p.x+Math.cos(p.a)*BOUNCE,p.z+Math.sin(p.a)*BOUNCE)
  const d=distance(p,BOWL),facing=((BOWL.x-p.x)*Math.cos(p.a)+(BOWL.z-p.z)*Math.sin(p.a))/d
  if(b.relay&&d<=BOUNCE&&facing>.72)return {...BOWL}
  // If a teammate is already covering the other bank, a well-directed
  // bounce shortens to their position. It can never travel past half-court.
  const team=near(s.players,aim,4,q=>bank(q)!==bank(p)&&distance(p,q)<=BOUNCE)
  if(team)return at(team.x,team.z)
  return at(clamp(aim.x,-9,9),clamp(aim.z,-6,6))
}
function bounce(s,p,b){
  const q=sendTo(s,p,b)
  b.start=s.time;b.from=at(p.x,p.z);b.to=q;b.flight=b.relay&&distance(q,BOWL)<.82?1.27:2.02
  b.scoring=b.relay&&distance(q,BOWL)<.82&&distance(p,BOWL)<=BOUNCE
  b.last=p.i;b.relay=true;b.holder=-1;b.side=+!bank(p)
  fx(s,'bounce',p,0,p.i);pose(p,'raise')
}
export const lids={
  sameDuty:true,
  start(s){
    const f=s.field,n=s.players.length,balls=Math.floor(n/2)
    s.goal=Math.ceil(9*balls*2/3)
    f.up=s.players.map(()=>0);f.smudge=s.players.map(()=>0)
    f.balls=range(balls,i=>({
      from:POT,to:at(-4.9+s._.rng()*1.95,rowOf(i,balls,1.88)+s._.rng()-.5),last:-1,relay:false,
      start:0,flight:2.45,holder:-1,side:0,done:0
    }))
    for(const p of s.players)place(p,at(bank(p)?3.65:-4,rowOf(Math.floor(p.i/2),balls,1.88)),0)
  },
  critical:(s,p)=>s.players.length===2,
  tick(s,keys,dt){
    const f=s.field
    for(const p of s.players){
      const c=keys[p.i]
      walk(p,c,dt,LIDS[bank(p)],7.4)
      f.up[p.i]=c.K?2:c.J?1:0
      if(c.J||c.K)pose(p,c.K?'hold':'raise',.16)
    }
    const busy=new Set(f.balls.filter(b=>b.holder>=0).map(b=>b.holder))
    for(const b of f.balls){
      if(b.done)continue
      if(b.holder>=0){
        const p=s.players[b.holder]
        b.to=at(p.x,p.z)
        if(!keys[b.holder].K||s.time>=b.until)bounce(s,p,b)
        continue
      }
      if(s.time+dt<b.start+b.flight)continue
      if(b.scoring){b.done=1;s.progress++;fx(s,'serve',BOWL,1,b.last);continue}
      const p=near(s.players,b.to,3,q=>bank(q)===b.side&&!busy.has(q.i)&&f.up[q.i]&&b.last!==q.i&&distance(b.to,q)<reach(s,q))
      if(!p){
        b.done=-1
        const missed=near(s.players,b.to,2.6,q=>bank(q)===b.side)
        if(missed){f.smudge[missed.i]=s.time+.95;pose(missed,'panic',.46)}
        fx(s,'splat',b.to,0,missed?.i??-1)
        continue
      }
      busy.add(p.i)
      if(keys[p.i].K){
        b.holder=p.i;b.until=s.time+2
        fx(s,'hold',p,0,p.i)
      }else bounce(s,p,b)
    }
  },
  bot(s,p){
    const f=s.field,n=f.balls.length,j=Math.floor(p.i/2)%n
    const b=f.balls[j]
    if(b.done||b.scoring||b.side!==bank(p))return go(p,at(bank(p)?3.5:-4.35,rowOf(j,n,1.88)),.44)
    const dir=bank(p)?BOWL:s.players[1+j*2],q=b.to
    if(b.start+b.flight-s.time>.36)return {...go(p,q,.32),fire:distance(p,q)<1.3,hold:true}
    const len=Math.max(1,distance(p,dir))
    return {x:(dir.x-p.x)*.105/len,y:(dir.z-p.z)*.105/len,fire:true,hold:true,goal:q}
  }
}
