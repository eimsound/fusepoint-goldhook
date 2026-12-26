import {at,fx,go,near,place,pose,range,rowOf,shuffle,ticked,walk} from '../rules.js'
import {hideSeat} from './minds.js'
export const STALLS=[at(-5.7,-.25),at(0,-.25),at(5.7,-.25)]
export const stallAt=p=>STALLS.indexOf(near(STALLS,p,2.5))
export function tallyStalls(s){
  const counts=[[0,0,0],[0,0,0]]
  for(const p of s.players){
    const j=s.field.seat[p.i]
    if(j>=0)counts[p.team][j]++
  }
  return counts
}
export function goodsScore(counts,value){
  const scores=[0,0]
  value.forEach((v,i)=>{
    const d=counts[0][i]-counts[1][i]
    if(d)scores[+(d<0)]+=v
  })
  return scores
}
export const stalls={
  start(s){
    const f=s.field,n=s.players.length
    f.value=shuffle(s,[1,2,3])
    f.seat=range(n,()=>-1)
    f.flex=range(2,t=>s.players.filter(p=>p.team===t)[(s.part-1)%(n/2)].i)
    f.changed=[false,false];f.counts=null;f.totals=null
    let row=[0,0]
    for(const p of s.players)place(p,at(rowOf(row[p.team]++,n/2,Math.min(2.84,12/(n/2))),3.7),-Math.PI/2)
  },
  tick(s,keys,dt){
    const f=s.field
    if(f.totals)return
    for(const p of s.players){
      const i=p.i,t=p.team,c=keys[i]
      const signup=f.seat[i]<0&&!f.counts
      const move=f.counts&&f.seat[i]>=0&&i===f.flex[t]&&!f.changed[t]
      if(!signup&&!move)continue
      walk(p,c,dt,[-8,8,-4.5,4.5],7.65)
      const place=stallAt(p)
      if(place<0)continue
      if(signup&&c.j){f.seat[i]=place;pose(p,'raise')}
      else if(move&&c.k&&place!==f.seat[i]){
        f.seat[i]=place;f.changed[t]=true;pose(p,'wave')
      }
    }
    if(ticked(s.time,dt,9)){
      f.counts=tallyStalls(s);fx(s,'turn',at(0,0))
    }
    if(ticked(s.time,dt,13)){
      f.totals=tallyStalls(s)
      const paid=f.paid=goodsScore(f.totals,f.value)
      s.scores=s.scores.map((v,i)=>v+paid[i])
      fx(s,'stamp',at(0,0))
    }
  },
  end(s){s.lastStalls=s.field.totals},
  view(s,me,v){
    if(v.field.totals)return
    v.field.seat=s.field.seat.map((seat,i)=>s.players[i].team===me?.team?seat:-1)
    v.field.changed=s.field.changed.map((t,i)=>i===me?.team?t:null)
    for(const p of v.players)if(p.team!==me?.team)hideSeat(p)
  },
  bot(s,p,b){
    const f=s.field,t=p.team,j=f.seat[p.i]
    if(f.totals)return {}
    if(!f.counts){
      if(j>=0||s.time<.85+.18*p.i)return {}
      const rank=f.value.map((v,i)=>({i,v:v+(s.lastStalls?.[1-t][i]||0)*.32})).sort((a,b)=>b.v-a.v)
      const seat=s.players.filter(q=>q.team===t).indexOf(p)
      const q=rank[(seat+s.part+t)%3===0?1:0]
      return go(p,at(STALLS[q.i].x+rowOf(seat,s.players.length/2,.68),STALLS[q.i].z+(t?-.72:.72)),.44,{fire:true})
    }
    if(j<0||f.flex[t]!==p.i||f.changed[t])return {}
    // Evaluate only the two public counts at the bell. The other team's
    // intended move remains sealed until both totals are revealed.
    const gain=i=>{
      const votes=f.counts.map(v=>v.slice())
      if(j!==-1)votes[t][j]--
      votes[t][i]++
      const points=goodsScore(votes,f.value)
      return points[t]-points[1-t]
    }
    const winner=[0,1,2].sort((a,b)=>gain(b)-gain(a)||Number(b===j)-Number(a===j))[0]
    if(winner===j)return {}
    return go(p,STALLS[winner],1.12,{dash:true})
  }
}
