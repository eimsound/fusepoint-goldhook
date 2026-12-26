import {at,clamp,fx,place,pose,range,rowOf,shuffle,ticked} from '../rules.js'
import {readTaps} from '../decision-input.js'
export const SEAL_AT=10,PURSE=12
export const LOTS=['招财猫','锦鲤灯','如意锁','聚宝盆','平安扣']
export const VALUES=[2,4,3,5,2]
export function middle(s,team){
  const order=s.players.filter(q=>q.team===team).map(p=>p.i).sort((a,b)=>s.field.bids[a]-s.field.bids[b]||a-b)
  const hi=Math.floor(order.length/2),lo=Math.floor((order.length-1)/2)
  const i=order[lo],j=order[hi]
  return {seats:lo===hi?[i]:[i,j],value:Math.floor((s.field.bids[i]+s.field.bids[j])/2)}
}
export function caller(s,team){
  const people=s.players.filter(q=>q.team===team&&!q.bot)
  return people.length===1?people[0]:null
}
export function seal(s){
  const f=s.field
  if(f.sealed)return
  f.sealed=range(2,t=>middle(s,t).value)
  const [a,b]=f.sealed,winner=f.winner=a===b?-1:+(b>a)
  if(winner>=0){
    s.bank[winner]-=f.sealed[winner]
    s.scores[winner]+=f.value
    s.pot=0
  }else if(s.part===5){
    s.scores=s.scores.map(n=>n+f.value/2)
    s.pot=0
  }else s.pot=f.value
  s.sales.push({price:f.sealed,value:f.value,winner})
  fx(s,winner<0?'hold':'stamp',at(0,0),f.value)
}
// Keep single taps precise. A long press reaches the whole purse within
// two seconds; holding through the reveal never spends on the next lot.
const repeats=t=>t<.38-1e-6?0:1+Math.floor((t-.38+1e-6)/.135)
function amount(s,p,c,dt){
  const prior=s.field.bids[p.i],max=s.bank[p.team],repeat=s._.secret.repeat
  if(c.taps){
    // Exact prices and increment/decrement taps share the same sequence.
    // Clamp each step: a minus at zero cannot cancel the next plus.
    let value=prior
    for(const key of c.taps)value=clamp(key==='j'?value+1:key==='k'?value-1:Number(key),0,max)
    // Choosing a number supersedes an earlier held adjustment.
    repeat[p.i]=c.taps.at(-1)
    return value
  }
  if(c.J===c.K)return prior
  const held=c.J?c.hj:c.hk,key=c.J?'j':'k'
  if(c.j||c.k)repeat[p.i]=key
  if(repeat[p.i]!==key)return prior
  const step=c.j||c.k?1:repeats(held)-repeats(held-dt)
  return clamp(prior+(c.J?step:-step),0,max)
}
export const auction={
  start(s){
    const f=s.field
    if(!s.lots){
      s.lots=range(5)
      if(s._.repeat){
        s.lots=shuffle(s,s.lots)
        if(s.lots.every((v,i)=>v===i))s.lots.push(s.lots.shift())
      }
      s.bank=[PURSE,PURSE];s.pot=0;s.sales=[]
    }
    f.value=VALUES[s.lots[s.part-1]]+s.pot
    f.bids=s.players.map(()=>0);f.sealed=null
    s._.secret.repeat=[]
    s._.secret.called=[]
    // Both teams plan from the public list. Their appetite for this
    // particular lot varies, and the opposing team never sees it.
    f.appetite=range(2,()=>s._.rng()*1.8-.9)
    const index=[0,0]
    for(const p of s.players){
      const i=index[p.team]++,x=rowOf(i,s.players.length/2,Math.min(2.8,11.5/(s.players.length/2)))
      place(p,at(x,p.team?-3.75:3.75),p.team?Math.PI/2:-Math.PI/2)
    }
  },
  input:readTaps,
  tick(s,keys,dt){
    const f=s.field
    if(f.sealed)return
    const leads=[caller(s,0),caller(s,1)]
    const {called}=s._.secret
    for(const p of s.players){
      if(p.bot&&leads[p.team])continue
      const c=keys[p.i],value=amount(s,p,c,dt)
      if(!p.bot&&(c.j||c.k||c.taps?.length))called[p.i]=true
      if(value!==f.bids[p.i])pose(p,value>f.bids[p.i]?'raise':'bend')
      f.bids[p.i]=value
    }
    // Helpers follow an explicit unanimous call even at the bell. A
    // default zero from somebody who has not bid yet is not a vote to
    // withdraw. Disagreement still leaves every seat in the median.
    for(const team of [0,1])if(!leads[team]){
      const seats=s.players.filter(q=>q.team===team&&!q.bot)
      if(seats.length&&seats.every(p=>called[p.i]&&f.bids[p.i]===f.bids[seats[0].i]))leads[team]=seats[0]
    }
    for(const p of s.players)if(p.bot&&leads[p.team])f.bids[p.i]=f.bids[leads[p.team].i]
    if(ticked(s.time,dt,SEAL_AT))seal(s)
  },
  view(s,me,v){
    v.field.appetite=s.field.appetite.map((n,t)=>me?.bot&&me.team===t?n:null)
    if(s.field.sealed)return
    for(const q of v.players)if(q.team!==me?.team){
      v.field.bids=v.field.bids===s.field.bids?v.field.bids.slice():v.field.bids
      v.field.bids[q.i]=null
      delete q.intent;q.pose='';q.anim=0
    }
  },
  bot(s,p){
    const f=s.field
    if(f.sealed||s.time<.55+.13*p.i||caller(s,p.team))return {}
    const wallet=s.bank[p.team],left=s.lots.slice(s.part).reduce((n,i)=>n+VALUES[i],0)
    const proportion=wallet*f.value/(f.value+left)
    let want=clamp(Math.round(proportion+f.appetite[p.team]+((p.i+s.part*3)%4-1.5)*.53),0,wallet)
    if(s.part===5)want=Math.min(wallet,s.bank[1-p.team]+1)
    else if(s.time>6){
      const people=s.players.filter(q=>q.team===p.team&&!q.bot)
      if(people.length)want=Math.round(.4*want+.6*people.reduce((v,q)=>v+f.bids[q.i],0)/people.length)
    }
    return {fire:f.bids[p.i]<want,dash:f.bids[p.i]>want,goal:p}
  }
}
