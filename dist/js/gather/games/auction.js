import {at,clamp,fx,place,pose,range,rowOf,shuffle,ticked} from '../rules.js'
export const LOTS=['招财猫','锦鲤灯','如意锁','聚宝盆','平安扣']
export const VALUES=[2,4,3,5,2]
export function middle(s,team){
  const order=s.players.filter(q=>q.team===team).map(p=>p.i).sort((a,b)=>s.field.bids[a]-s.field.bids[b]||a-b)
  const hi=Math.floor(order.length/2),lo=Math.floor((order.length-1)/2)
  const i=order[lo],j=order[hi]
  return {seats:lo===hi?[i]:[i,j],value:Math.floor((s.field.bids[i]+s.field.bids[j])/2)}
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
  fx(s,winner<0?'hold':'stamp',at(0,0),f.value)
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
      s.bank=[12,12];s.pot=0
    }
    f.value=VALUES[s.lots[s.part-1]]+s.pot
    f.bids=s.players.map(()=>0);f.sealed=null
    const index=[0,0]
    for(const p of s.players){
      const i=index[p.team]++,x=rowOf(i,s.players.length/2,Math.min(2.8,11.5/(s.players.length/2)))
      place(p,at(x,p.team?-3.75:3.75),p.team?Math.PI/2:-Math.PI/2)
    }
  },
  tick(s,keys,dt){
    const f=s.field
    if(f.sealed)return
    for(const p of s.players){
      const i=p.i,c=keys[i]
      if(c.j||c.k){
        f.bids[i]=clamp(f.bids[i]+(+c.j)-(+c.k),0,s.bank[p.team])
        pose(p,c.j?'raise':'bend')
      }
    }
    if(ticked(s.time,dt,10))seal(s)
  },
  view(s,me,v){
    if(s.field.sealed)return
    for(const q of v.players)if(q.team!==me?.team){
      v.field.bids=v.field.bids===s.field.bids?v.field.bids.slice():v.field.bids
      v.field.bids[q.i]=null
      delete q.intent;q.pose='';q.anim=0
    }
  },
  bot(s,p,b){
    const f=s.field
    if(f.sealed||s.time<.55+.13*p.i)return {}
    const wallet=s.bank[p.team],left=s.lots.slice(s.part).reduce((n,i)=>n+VALUES[i],0)
    const proportion=wallet*f.value/(f.value+left)
    let want=clamp(Math.round(proportion+(p.i+s.part*3)%4-1.45),0,wallet)
    if(s.part===5)want=Math.min(wallet,s.bank[1-p.team]+1)
    if(s.time>6&&s.part!==5){
      const team=s.players.filter(q=>q.team===p.team&&!q.auto)
      if(team.length)want=Math.round(mixBid(want,team.reduce((v,q)=>v+f.bids[q.i],0)/team.length))
    }
    return {fire:f.bids[p.i]<want,dash:f.bids[p.i]>want,goal:p}
  }
}
const mixBid=(own,team)=>.58*own+.42*team
