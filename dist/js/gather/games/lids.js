import {at,clamp,distance,fx,go,mix,near,place,pose,range,rowOf,walk} from '../rules.js'
import {soloPlayer} from './solo.js'
import {noteHands} from './ice-help.js'
export const BOWL=at(8.2,0),POT=at(-8.25,0),BOUNCE=8.4
export const LID={hold:2,bowl:.82,small:1.36,wide:2.38,follow:1.65}
export const bank=p=>p.i%2
const assignment=(f,p)=>Math.floor(p.i/2)%f.balls.length
export const LIDS=[[-7.6,-1.1,-5.3,5.3],[1.1,7.6,-5.3,5.3]]
// Red dumplings need a hand on the controls somewhere in their relay.
// A bot can feed them across the river but cannot finish both halves.
export function manualCatch(s,b){
  return b.lead&&!b.played&&!b.scoring&&s.players.some(q=>!q.bot&&bank(q)===b.side)
}
// With players on both banks, offer the first catch to the pot side but
// allow a helper's feed. The bowl side then needs to return it by hand.
const needsHand=(s,b)=>manualCatch(s,b)&&(b.relay||!s.players.some(q=>!q.bot&&bank(q)!==b.side))
export function nextCatch(s,p){
  const jobs=s.field.balls.filter(b=>!b.done&&!b.scoring&&b.holder<0&&b.side===bank(p))
  const cost=b=>Math.max(0,distance(b.to,p)-reach(s,p))*.24+b.start+b.flight-s.time
  return jobs.sort((a,b)=>Number(manualCatch(s,b))-Number(manualCatch(s,a))||cost(a)-cost(b))[0]
}
export function reach(s,p){
  const f=s.field
  const wide=s.players.length===2||f.up[p.i]===1&&
    s.players.some(q=>bank(q)!==bank(p))&&
    s.players.some(q=>bank(q)===bank(p)&&q!==p&&f.up[q.i]===1&&distance(q,p)<2.15)
  return wide?LID.wide:LID.small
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
  const team=near(s.players,aim,4,q=>bank(q)!==bank(p)&&distance(p,q)<=BOUNCE&&
    !s.field.balls.some(ball=>ball.holder===q.i))
  if(team)return at(team.x,team.z)
  return at(clamp(aim.x,-9,9),clamp(aim.z,-6,6))
}
export const reachesBowl=(p,b,q)=>b.relay&&distance(q,BOWL)<LID.bowl&&distance(p,BOWL)<=BOUNCE
function bounce(s,p,b){
  const q=sendTo(s,p,b)
  b.scoring=reachesBowl(p,b,q)
  b.start=s.time;b.from=at(p.x,p.z);b.to=q;b.flight=b.scoring?1.27:2.02
  b.last=p.i;b.relay=true;b.holder=-1;b.side=+!bank(p)
  fx(s,'bounce',p,0,p.i);pose(p,'raise')
}
export const lids={
  sameDuty:true,
  start(s){
    const f=s.field,n=s.players.length,balls=Math.floor(n/2)
    s.goal=Math.ceil(9*balls*2/3)
    f.up=s.players.map(()=>0);f.smudge=s.players.map(()=>0)
    const solo=soloPlayer(s),first=solo?Math.floor(solo.i/2)%balls:(s.part-1)%balls
    const second=balls>=3?(first+(s.part%2?1:balls-1))%balls:-1
    f.balls=range(balls,i=>{
      const lead=i===first||i===second
      // Later waves move away from the starting row. A second red
      // dumpling arrives after the first, leaving time to cross lanes.
      const z=rowOf(i,balls,1.88),wind=lead&&s.part>=3?(s.part%2?1:-1)*1.65:0
      // At the outer rail the gust sends the catch back infield. Clamping
      // it against the wall left consecutive waves on the same footprint.
      const shift=Math.abs(z+wind)>4.68?-wind:wind
      return {from:POT,to:at(-4.9+s._.rng()*1.95,clamp(z+s._.rng()-.5+shift,-4.68,4.68)),last:-1,relay:false,
        start:0,flight:2.45+(i===second?LID.follow:0),lead,holder:-1,side:0,done:0}
    })
    // After the opening toss, face the incoming throw before aiming the
    // return. A lid left raised at spawn cannot send every wave home.
    for(const p of s.players)place(p,at(bank(p)?3.65:-4,rowOf(Math.floor(p.i/2),balls,1.88)),s.part>1?Math.PI:0)
  },
  critical:(s,p)=>s.players.length===2||s.field.balls.some(b=>!b.done&&!b.scoring&&b.side===bank(p)),
  extend:s=>s.field.balls.some(b=>!b.done&&b.scoring),
  tick(s,keys,dt){
    noteHands(s,keys)
    const f=s.field
    for(const p of s.players){
      const c=keys[p.i]
      walk(p,c,dt,LIDS[bank(p)],7.4)
      f.up[p.i]=c.K?2:c.J?1:0
      if(c.J||c.K)pose(p,c.K?'hold':'raise',.16)
    }
    const busy=new Set(f.balls.filter(b=>b.holder>=0).map(b=>b.holder))
    for(const b of [...f.balls].sort((a,b)=>Number(b.lead)-Number(a.lead))){
      if(b.done)continue
      // Extra time belongs only to shots already travelling to the bowl
      // at the buzzer. Other throws cannot start another scoring arc.
      if(s.time>=s.span-1e-6&&!b.scoring){b.holder=-1;b.done=-1;continue}
      if(b.holder>=0){
        const p=s.players[b.holder]
        b.to=at(p.x,p.z)
        if(!keys[b.holder].K||s.time>=b.until-1e-6)bounce(s,p,b)
        continue
      }
      if(s.time+dt<b.start+b.flight-1e-6)continue
      if(b.scoring){b.done=1;s.progress++;fx(s,'serve',BOWL,1,b.last);continue}
      const eligible=q=>bank(q)===b.side&&!busy.has(q.i)&&f.up[q.i]&&b.last!==q.i&&distance(b.to,q)<reach(s,q)
      // Give a player the catch first, then the helper aiming this relay.
      // A nearby helper widening a different lid is a last resort.
      const p=near(s.players,b.to,3,q=>!q.auto&&eligible(q))||(!needsHand(s,b)&&(
        near(s.players,b.to,3,q=>f.balls[assignment(f,q)]===b&&eligible(q))||near(s.players,b.to,3,eligible)))
      if(!p){
        b.done=-1
        const missed=near(s.players,b.to,2.6,q=>bank(q)===b.side)
        if(missed){f.smudge[missed.i]=s.time+.95;pose(missed,'panic',.46)}
        fx(s,'splat',b.to,0,missed?.i??-1)
        continue
      }
      busy.add(p.i)
      if(!p.auto)b.played=true
      if(keys[p.i].K){
        b.holder=p.i;b.until=s.time+LID.hold
        fx(s,'hold',p,0,p.i)
      }else bounce(s,p,b)
    }
    // Leave the result visible for a beat. A crew that tried the catch
    // can start again without waiting for the ten-second wave to expire.
    if(f.balls.every(b=>b.done)&&(s._.secret.active.size||f.balls.every(b=>b.done===1))){
      f.cleared??=s.time
      if(s.time-f.cleared>=1.25)s._.skip=true
    }
  },
  bot(s,p){
    const f=s.field,n=f.balls.length,j=assignment(f,p)
    const b=f.balls[j],left=b.start+b.flight-s.time
    if(b.done||b.scoring||b.side!==bank(p))return go(p,at(bank(p)?3.5:-4.35,rowOf(j,n,1.88)),.44)
    if(needsHand(s,b)){
      // The helper can move a vacated seat into position. The last
      // catch remains a real decision, even in a two-person practice.
      if(!p.bot)return go(p,b.to,.22)
      return go(p,at(b.to.x+1.04,b.to.z),.23,{fire:left<.64,hold:true})
    }
    const dir=bank(p)?BOWL:s.players[1+j*2],q=b.to
    // A helper setting up for the later red dumpling may cross a partner's
    // landing circle. Keep the lid down until their own catch is imminent.
    if(left>.36)return {...go(p,q,.32),fire:left<.64&&distance(p,q)<1.3,hold:true}
    const len=distance(p,dir)||1
    return {x:(dir.x-p.x)*.105/len,y:(dir.z-p.z)*.105/len,fire:true,hold:true,goal:q}
  }
}
