import {at,count,fx,go,near,pick,place,pose,range,rowOf,walk} from '../rules.js'
import {hideSeat} from './minds.js'
import {noteHands,teammatePlaying} from './ice-help.js'
import {soloPlayer} from './solo.js'

export const SCALE={pan:2.15,bag:1.75,settle:1.35}
export const PANS=[at(-3.8,-2.2),at(3.8,-2.2)]
export const sackSpot=i=>at(rowOf(i,6,2.65),3.1)
export const panAt=p=>PANS.indexOf(near(PANS,p,SCALE.pan))
export function bagAt(p){return near(range(6,i=>({...sackSpot(i),i})),p,SCALE.bag)?.i??-1}
export function onPan(f,side){return range(6).filter(j=>f.bags[j]===side)}
export function balanced(f){
  const n=count(f.bags,k=>k===0)
  return n>0&&n===count(f.bags,k=>k===1)&&!f.bags.some(k=>k>=2)
}
export function candidates(history){
  return range(6).filter(j=>history.every(r=>(r.left.includes(j)?-1:r.right.includes(j)?1:0)===r.side))
}
export function tied(f){
  const n=range(6,i=>count(f.vote,q=>q===i)),top=Math.max(...n)
  return top===0?[]:range(6).filter(i=>n[i]===top)
}
function ballot(s){
  const f=s.field
  // A relief clerk's tie-break is not an extra vote. A later human edit
  // can remove a candidate or resolve the tie altogether.
  return s._.secret.tieBreak?tied({vote:f.vote.filter((_,i)=>i!==f.shop)}):tied(f)
}
function weigh(s){
  const f=s.field,j=s._.secret.heavy
  if(f.logs.length>=2||!balanced(f))return
  const left=onPan(f,0),right=onPan(f,1)
  f.logs.push({left,right,side:left.includes(j)?-1:right.includes(j)?1:0})
  f.bags.fill(-1);f.proposal=-1;f.until=s.time+SCALE.settle
  fx(s,'weigh',at(0,-2),f.logs.at(-1).side)
}
function sample(s,keys){
  const f=s.field
  let moved=false
  // Grab the sack visible on the hook or on top of the pan. Reaching for
  // an empty pan cannot pick up a bag another player just put there.
  const moves=s.players.filter(p=>keys[p.i].j).map(p=>{
    const hold=f.bags.indexOf(p.i+2),side=panAt(p)
    const bag=hold>=0?hold:side>=0?onPan(f,side).at(-1):bagAt(p)
    return {p,hold,side,bag}
  }).filter(({hold,side,bag})=>hold>=0||f.bags[bag]===side)
  moves.sort((a,b)=>Number(a.p.auto)-Number(b.p.auto))
  for(const {p,hold,side,bag} of moves){
    if(hold<0&&f.bags[bag]!==side)continue
    f.bags[bag]=hold>=0?side:p.i+2
    moved=true;f.proposal=-1;fx(s,'pick',p,bag,p.i);pose(p,'bend')
  }
  // Every hand gets to move before consent is resolved. Changing the
  // sample cancels a pending confirmation regardless of seating order.
  if(moved||!balanced(f))return
  const callers=s.players.filter(p=>keys[p.i].k&&p.i!==f.proposal)
  const caller=callers.find(p=>!p.auto)||callers[0]
  if(!caller)return
  if(f.proposal>=0){
    if(!caller.auto||s._.secret.consent||s.players.every(p=>p.bot))weigh(s)
  }else{
    s._.secret.consent=!caller.auto
    f.proposal=caller.i;pose(caller,'wave');fx(s,'call',caller,0,caller.i)
  }
}
// In practice the shopkeeper chooses the sample. One assistant mirrors
// a placement on the other pan, never taking another bag while one is held.
function assist(s,p){
  const f=s.field,hold=f.bags.indexOf(p.i+2)
  const delta=onPan(f,0).length-onPan(f,1).length
  const side=delta>0?1:0
  if(hold>=0)return go(p,delta?PANS[side]:sackSpot(hold),.75,{fire:true})
  if(f.bags.some(k=>k>=2)||!delta)return {}
  const waiting=s.players.filter(q=>q.bot)
  if(p.i!==waiting[f.logs.length%waiting.length].i)return {}
  const bag=[...candidates(f.logs),...range(6)].find(j=>f.bags[j]===-1)
  return bag!=null?go(p,sackSpot(bag),.6,{fire:true}):{}
}
export const weighBags={
  start(s){
    const f=s.field,n=s.players.length
    f.bags=range(6,()=>-1) // -1 on its hook, 0/1 on a pan, 2+i in hand
    f.logs=[];f.proposal=-1;f.vote=range(n,()=>-1);f.until=0;f.voting=false
    f.shop=soloPlayer(s)?.i??(s.part-1)%n
    s._.secret.heavy=pick(s,range(6))
    for(const p of s.players)place(p,at(rowOf(p.i,n,Math.min(2,13/n)),.5))
  },
  critical(s,p){
    if(!teammatePlaying(s,p))return false
    const f=s.field
    if(f.voting)return p.i===f.shop&&(f.vote[p.i]<0||s._.secret.tieBreak)&&ballot(s).length>1
    if(f.bags.includes(p.i+2))return true
    // One missing counter-signature blocks the entire table, however
    // many empty seats there are. Reserve a single relief clerk for it.
    const idle=s.players.filter(q=>!q.bot&&s._.idle[q.i]>=3-1e-6)
    return idle.length===s.players.length-1&&idle[0]===p
  },
  tick(s,keys,dt){
    noteHands(s,keys)
    const f=s.field
    for(const p of s.players)walk(p,keys[p.i],dt,[-8,8,-4.4,4.6],8.15)
    if(!f.voting){
      // Resolve the last visible scale frame before opening the ballot.
      // A confirmation still counts and a grab cannot become a vote.
      if(s.time>=f.until&&s.time<19-1e-6)sample(s,keys)
      const decided=f.logs.length===2||f.logs.length===1&&candidates(f.logs).length===1
      if(s.time+dt>=19-1e-6||decided&&s.time+dt>=f.until){
        f.voting=true;f.since=s.time+dt;f.bags.fill(-1);f.proposal=-1
      }
      return
    }
    const people=s.players.filter(p=>!p.bot)
    if(!s._.secret.active.size&&people.length)return
    for(const p of s.players){
      const i=p.i,c=keys[i]
      if(f.vote[i]<0?!c.j:!c.k)continue
      const j=bagAt(p)
      if(j>=0&&f.vote[i]!==j){
        if(i===f.shop)s._.secret.tieBreak=p.auto&&people.length>0
        f.vote[i]=j;fx(s,'vote',sackSpot(j),j,i);pose(p,'point')
      }
    }
    if((people.length?people:s.players).every(p=>f.vote[p.i]>=0))f.closeAt??=Math.min(s.span,s.time+2.5)
    if(f.closeAt!=null&&s.time+dt>=f.closeAt)s._.skip=true
  },
  end(s){
    const f=s.field,leaders=ballot(s),n=f.vote[f.shop],heavy=s._.secret.heavy
    const answer=leaders.length===1?leaders[0]:leaders.includes(n)?n:-1
    if(leaders.length>1&&answer<0){s.reveal={heavy,answer,tie:true};return false}
    s.reveal={heavy,answer}
    return answer===heavy
  },
  view(s,me,v){
    const f=s.field
    if(!f.voting||s.phase==='recap'||s.phase==='result')return
    // The queue, animations and vote effects all used to identify the
    // bots' choice well before a player had weighed up the evidence.
    v.field.vote=f.vote.map((value,i)=>i===me?.i?value:-1)
    v.events=v.events.filter(e=>e.type!=='vote'||e.who===me?.i)
    for(const p of v.players)if(p.i!==me?.i)hideSeat(p)
    if(me?.i===f.shop&&(f.closeAt!=null||s.time>=s.span-2.5)){
      const leaders=ballot(s)
      if(leaders.length>1)v.field.leaders=leaders
    }
  },
  bot(s,p){
    const f=s.field
    if(s.time<.42||s.time<f.until&&!f.voting)return {}
    const remaining=candidates(f.logs)
    const solo=soloPlayer(s)
    if(f.voting){
      const leaders=f.leaders||[]
      // An assistant cannot outvote the people at the table. Only an
      // unattended shopkeeper can break an actual tie at closing time.
      const attended=s.players.some(q=>!q.bot)
      if(attended&&leaders.length<2)return {}
      const options=remaining.filter(i=>leaders.includes(i))
      const goal=leaders.length>1?options[0]??leaders[0]:remaining[0]
      if(f.vote[p.i]===goal)return go(p,at(rowOf(p.i,s.players.length,1.32),.66),.47)
      if(!attended&&s.time<f.since+1.62+.231*p.i)return {}
      return go(p,sackSpot(goal),.65,{fire:f.vote[p.i]<0,dash:f.vote[p.i]>=0})
    }
    if(f.logs.length===2||remaining.length===1)return {}
    if(balanced(f)&&f.proposal>=0){
      // A human can call for a weighing or confirm a bot's proposal.
      // Two computers should not spend both attempts on their own.
      if(f.proposal===p.i||s.players[f.proposal].bot&&s.players.some(q=>!q.auto))return {}
      return {dash:true,goal:at(0,-2)}
    }
    if(solo)return balanced(f)?{dash:true,goal:at(0,-2)}:assist(s,p)
    const pairs=f.logs.length?1:2
    const plan=remaining.slice(0,pairs*2)
    const hold=f.bags.indexOf(p.i+2)
    if(hold>=0){
      let side=plan.indexOf(hold)%2
      if(side<0)side=onPan(f,0).length>onPan(f,1).length?1:0
      return go(p,PANS[side],.95,{fire:true})
    }
    if(balanced(f)&&(f.proposal>=0||onPan(f,0).length>=pairs||s.time>14)){
      if(f.proposal!==p.i)return {dash:true,goal:at(0,-2)}
      return {}
    }
    const unplaced=plan.filter(j=>f.bags[j]===-1)
    const idle=s.players.filter(q=>!f.bags.includes(2+q.i)&&q.auto)
    const job=unplaced[idle.indexOf(p)]
    if(job!=null)return go(p,sackSpot(job),.62,{fire:true})
    if(!unplaced.length&&!balanced(f)&&!f.bags.some(b=>b>=2)&&p===idle[0]){
      const side=onPan(f,0).length>onPan(f,1).length?0:1
      return go(p,PANS[side],.8,{fire:true})
    }
    return go(p,at(rowOf(p.i,s.players.length,1.39),.63),.25)
  }
}
export {weighBags as weigh}
