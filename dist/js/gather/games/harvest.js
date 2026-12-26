import {at,circle,count,fx,place,pose,range,shuffle,ticked} from '../rules.js'
import {soloPlayer} from './solo.js'
import {readTaps} from '../decision-input.js'
export const POLL={seconds:3,hold:.72,reveal:1.55}
function close(s,bust){
  const f=s.field
  if(!bust)s.progress+=f.plates
  // Include plates protected on earlier draws of this same hand. That
  // money is already in the safe and must never be paid a second time.
  f.saved=f.protected+(bust?0:f.plates)
  f.closed=true;f.bust=bust;f.leave=s.time+POLL.reveal
  fx(s,bust?'spill':'serve',at(0,0),f.saved)
}
// Only these requests can be funded. The visible shield and the actual
// payout must agree when more hands reach for insurance than plates remain.
export function insuredSeats(s){
  const f=s.field,n=s.players.length
  return range(n,j=>(s.part-1+f.poll+j)%n).filter(i=>f.requests[i]&&!s.used[i]).slice(0,f.plates)
}
export function resolveDraw(s,dt=0){
  const f=s.field
  if(f.closed)return
  for(const i of insuredSeats(s)){
    s.used[i]=true;f.plates--;s.progress++;s.insured++;f.protected++
    fx(s,'safe',s.players[i],1,i)
  }
  f.poll++
  const humans=s.players.filter(p=>!p.bot)
  // With people at the table, helpers cannot force a risky draw.
  // Only a choice in this poll counts at the bell. Stick movement or a
  // button held through the last flip cannot silently count as a veto.
  const fullPoll=s.time+dt>=f.poll*POLL.seconds-1e-6
  const voters=humans.length?humans.filter(p=>f.vote[p.i]||!fullPoll):s.players
  const yes=count(voters,p=>f.vote[p.i]===1)
  f.last=count(f.vote,v=>v===1);f.vote.fill(0);f.requests.fill(false);f.hold.fill(0)
  if(yes<=voters.length/2)return close(s,false)
  const more=s._.secret.deck.pop()
  f.cards--;f.flipped=s.time+dt
  if(!more)return close(s,true)
  f.plates+=2;f.wins++
  fx(s,'flip',at(0,0),2)
  if(f.wins===4)close(s,false)
}
export const harvest={
  input:readTaps,
  start(s){
    s.used??=s.players.map(()=>false)
    s.insured??=0
    const f=s.field
    Object.assign(f,{plates:2,protected:0,wins:0,cards:5,closed:false,poll:0,
      hold:s.players.map(()=>0),vote:s.players.map(()=>0),requests:s.players.map(()=>false)})
    s._.secret.deck=shuffle(s,[true,true,true,true,false])
    for(const p of s.players){
      const q=circle(p.i,s.players.length,6.55,4.3)
      place(p,q,Math.atan2(-q.z,-q.x))
    }
  },
  tick(s,keys,dt){
    const f=s.field
    if(f.closed){if(s.time+dt>=f.leave)s._.skip=true;return}
    for(const p of s.players){
      const i=p.i,c=keys[i]
      if(c.j||c.k){
        const draw=c.taps?c.taps.at(-1)==='j':c.j
        f.vote[i]=draw?1:-1;pose(p,draw?'raise':'bend')
      }
      // Insurance and a vote are different choices. After protecting a
      // plate, tap J to risk the rest. Holding through a poll is not a tap.
      f.hold[i]=c.K&&f.vote[i]===-1&&!s.used[i]&&!f.requests[i]?Math.min(1,c.hk/POLL.hold):0
      if(f.hold[i]===1){f.requests[i]=true;pose(p,'hold',.5)}
    }
    if(ticked(s.time,dt,(f.poll+1)*POLL.seconds))resolveDraw(s,dt)
  },
  bot(s,p){
    const f=s.field,i=p.i
    if(f.closed||f.vote[i]||s.time-f.poll*POLL.seconds<.35+.065*i)return {}
    if(soloPlayer(s)){
      // Split the helpers exactly at the majority threshold. Both choices
      // remain possible all the way to the bell, including at a two-seat table.
      const bots=s.players.filter(q=>q.bot)
      const yes=(bots.indexOf(p)+s.part+f.poll)%bots.length<Math.floor(s.players.length/2)
      return {fire:yes,dash:!yes}
    }
    if(s.players.some(q=>!q.bot))return {}
    const reserve=s.progress+f.plates>=s.goal
    const greedy=s.progress+f.plates+(s.parts-s.part)*4<s.goal||f.wins===1&&(i+s.part)%4===0
    const yes=!reserve&&(f.wins===0||greedy&&f.wins<3)
    return {fire:yes,dash:!yes,goal:at(0,0)}
  }
}
