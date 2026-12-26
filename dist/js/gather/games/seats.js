import {teammatePlaying,noteHands} from './ice-help.js'
import {soloPlayer} from './solo.js'
import {circle,fx,mod,pick,place,pose,range,shuffle} from '../rules.js'

export const CHANGE={notice:6.25,switch:7.5,request:2}
export function seating(i,n){return circle(i,n,n<6?4.2:5.65,n<6?3.3:4.05)}
export function inversions(f){
  const a=f.order
  return a.slice(0,-1).flatMap((i,j)=>f.number[i]>f.number[a[j+1]]?[[i,a[j+1]]]:[])
}
function transpose(a,i,j){[a[i],a[j]]=[a[j],a[i]]}
export function chair(f,i,dir){return f.order[mod(f.order.indexOf(i)+dir,f.order.length)]}
export const seats={
  start(s){
    const f=s.field,n=s.players.length
    f.number=shuffle(s,range(n,i=>i+1))
    f.order=range(n,i=>f.number.indexOf(i+1))
    for(let i=0;i<Math.min(3,s.part+1);i++){
      const first=Math.floor(s._.rng()*2)
      for(let j=first;j<n-1;j+=2)if(s._.rng()<.8)transpose(f.order,j,j+1)
    }
    if(!inversions(f).length){
      // Undoing the last matching is always a legal one-round shuffle.
      const a=Math.floor(s._.rng()*(n-1))
      transpose(f.order,a,a+1)
    }
    // The initial shuffle should leave a real decision even at a table
    // with just a few people. Keep the exact permutation and swap count.
    const player=soloPlayer(s)
    f.host=player?.i??-1
    const pairs=inversions(f),needed=new Set(pairs.flat())
    const available=[...needed].filter(i=>s.players[i].bot)
    if(available.length){
      const guests=shuffle(s,s.players.filter(p=>!p.bot&&!needed.has(p.i)))
      for(const guest of guests){
        if(!available.length)break
        const partner=player?pick(s,pick(s,pairs)):pick(s,available)
        available.splice(available.indexOf(partner),1)
        transpose(f.number,guest.i,partner)
        transpose(f.order,f.order.indexOf(guest.i),f.order.indexOf(partner))
      }
    }
    f.order.forEach((id,j)=>{
      const q=seating(j,n)
      place(s.players[id],q,Math.atan2(-q.z,-q.x))
    })
    f.request=range(n,()=>null);f.chef=null;f.switched=s.part<3;f.turnAt=CHANGE.switch
    f.hint=null;s._.secret.since=0;s._.secret.myTurn=0;s._.secret.relief=new Set()
  },
  // The hint resets after each swap. An absent diner who needs to move
  // three places cannot wait another five seconds between each of them.
  critical:(s,p)=>teammatePlaying(s,p)&&(s.field.hint?.includes(p.i)||
    s._.secret.relief.has(p.i)&&inversions(s.field).some(pair=>pair.includes(p.i))),
  tick(s,keys,dt){
    noteHands(s,keys)
    const f=s.field,n=s.players.length,t=s.time+dt
    if(soloPlayer(s)?.i!==f.host)f.host=-1
    if(!f.switched&&f.sorted&&!f.chef&&t>=1.5)f.turnAt=Math.min(f.turnAt,t+CHANGE.switch-CHANGE.notice)
    if(!f.switched&&t>=f.turnAt-(CHANGE.switch-CHANGE.notice)-1e-6&&!f.chef){
      const a=pick(s,range(n-1,i=>i+1))
      f.chef=[f.number.indexOf(a),f.number.indexOf(a+1)]
    }
    let switched
    if(f.chef&&t>=f.turnAt-1e-6){
      switched=f.chef
      const [a,b]=f.chef
      transpose(f.number,a,b);f.chef=null;f.switched=true
      fx(s,'turn',s.players[a],a,b)
      f.request.forEach((request,i)=>{
        if(i===a||i===b||request?.to===a||request?.to===b)f.request[i]=null
      })
      s._.secret.since=t
      if(switched.includes(f.host))s._.secret.myTurn=t
    }
    for(const p of s.players){
      const i=p.i,k=keys[i]
      if(p.auto&&!p.bot)s._.secret.relief.add(i)
      else if(k.J||k.K||k.move)s._.secret.relief.delete(i)
      if(f.request[i]?.until<t-1e-6)f.request[i]=null
      if(k.j!==k.k){
        const to=chair(f,i,k.j?-1:1)
        // These presses were made against the old menu. Other diners
        // can still complete a disjoint swap on this very tick.
        if(switched&&(switched.includes(i)||switched.includes(to)))continue
        // Renew a repeated request without restarting the neighbour's
        // reaction time. Changing direction starts a fresh request.
        if(f.request[i]?.to===to)f.request[i].until=t+CHANGE.request
        else f.request[i]={to,since:t,until:t+CHANGE.request}
        pose(p,'wave')
      }
    }
    const done=new Set()
    for(let a=0;a<n;a++){
      const b=f.request[a]?.to
      if(b==null||f.request[b]?.to!==a||done.has(a)||done.has(b))continue
      if(chair(f,a,1)!==b&&chair(f,a,-1)!==b)continue
      transpose(f.order,f.order.indexOf(a),f.order.indexOf(b))
      done.add(a);done.add(b)
      fx(s,'swap',s.players[a],b,a)
      s._.secret.since=t
    }
    if(done.size){
      if(done.has(f.host))s._.secret.myTurn=t
      f.request.forEach((r,i)=>{if(done.has(i)||done.has(r?.to))f.request[i]=null})
      f.order.forEach((id,j)=>{const q=seating(j,n);place(s.players[id],q,Math.atan2(-q.z,-q.x))})
    }
    const pairs=inversions(f)
    const mine=pairs.find(pair=>pair.includes(f.host))
    // A swap at the other end of the table cannot restart the solo
    // player's hint clock and leave less than one response at the bell.
    const due=mine?s._.secret.myTurn+2.5:s._.secret.since+5
    f.hint=pairs.length&&t>=due-1e-6?mine||pairs[0]:null
    f.sorted=!pairs.length
    if(f.sorted&&f.switched&&t>1.5)s._.skip=true
  },
  end:s=>!inversions(s.field).length,
  bot(s,p){
    const f=s.field
    if(s.time<.65||f.chef?.includes(p.i))return {}
    // A solo neighbour agrees to the player's decision, even when it
    // makes the seating worse. Do not fish for a correct key on their behalf.
    const lead=f.request[f.host]
    if(lead?.to===p.i){
      if(f.request[p.i]?.to===f.host)return {}
      if(s.time-lead.since<.35)return {}
      const left=chair(f,p.i,-1)===f.host
      return {fire:left,dash:!left,goal:s.players[f.host]}
    }
    // Disjoint swaps proceed in parallel. If two neighbours ask for the
    // same seat, honour a waiting human before starting a new move.
    const pairs=inversions(f).filter(pair=>!pair.includes(f.host)&&!pair.includes(lead?.to))
    const waiting=pairs.filter(pair=>pair.includes(p.i)&&pair.some(j=>f.request[j]?.to===p.i))
    const ask=waiting.find(pair=>pair.some(j=>!s.players[j].auto))||waiting[0]
    if(f.request[p.i]&&(!ask||ask.includes(f.request[p.i].to)))return {}
    let pair=ask
    if(!pair){
      const used=new Set()
      for(const [a,b] of pairs){
        if(used.has(a)||used.has(b))continue
        used.add(a);used.add(b)
        if(a===p.i||b===p.i){pair=[a,b];break}
      }
    }
    if(!pair)return {}
    const left=pair[1]===p.i
    return {fire:left,dash:!left,goal:s.players[pair[+!left]]}
  }
}
