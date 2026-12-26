import {at,fx,go,near,pick,place,pose,range,rowOf,shuffle,ticked,walk} from '../rules.js'
import {hideSeat} from './minds.js'
import {soloPlayer} from './solo.js'
import {readTaps} from '../decision-input.js'
export const STALL={reach:2.5,show:9,close:13}
export const STALLS=[at(-5.7,-.25),at(0,-.25),at(5.7,-.25)]
export const STALL_NAMES=['鱼档','包子铺','烧味档']
export const stallAt=p=>STALLS.indexOf(near(STALLS,p,STALL.reach))
export const nearbyStall=(p,skip=-1)=>STALLS.indexOf(near(STALLS,p,Infinity,q=>q!==STALLS[skip]))
// Each number is a value rank, not a stall index. Shuffle the party
// across a formation, and vary the actual head counts from bell to bell.
const formations={
  2:[[0,1],[0,0],[0,2],[1,2]],
  3:[[0,0,1],[0,1,2],[0,1,1],[0,0,2]],
  4:[[0,0,1,2],[0,1,1,2],[0,0,1,1],[0,0,0,2]],
  5:[[0,0,1,1,2],[0,0,0,1,2],[0,0,1,2,2],[0,0,0,1,1],[0,1,1,1,2]]
}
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
// The forecast uses only the bell counts, never the rival's pending move.
export function forecast(f,p,to){
  const from=f.seat[p.i]
  if(!f.counts||from<0||to<0||to>=STALLS.length)return null
  const votes=f.counts.map(v=>v.slice())
  votes[p.team][from]--;votes[p.team][to]++
  return goodsScore(votes,f.value)
}
export const stalls={
  input:readTaps,
  start(s){
    const f=s.field,n=s.players.length,human=soloPlayer(s)
    f.value=shuffle(s,[1,2,3])
    f.seat=range(n,()=>-1)
    f.flex=range(2,t=>human?.team===t?human.i:s.players.filter(p=>p.team===t)[(s.part-1)%(n/2)].i)
    f.changed=[false,false];f.counts=null;f.totals=null
    // Seat order should not make the two teams play the same opening.
    s._.secret.plan=range(2,()=>shuffle(s,pick(s,formations[n/2])))
    s._.secret.rearm=s._.input.map(c=>!!c.J)
    const row=[0,0]
    for(const p of s.players)place(p,at(rowOf(row[p.team]++,n/2,Math.min(2.84,12/(n/2))),3.7),-Math.PI/2)
  },
  tick(s,keys,dt){
    const f=s.field
    if(f.totals)return
    for(const p of s.players){
      const i=p.i,t=p.team,c=keys[i]
      const rearm=s._.secret.rearm
      if(!c.J||c.j)rearm[i]=false
      const signup=f.seat[i]<0&&!f.counts
      const move=f.counts&&f.seat[i]>=0&&i===f.flex[t]&&!f.changed[t]
      // Confirm the mat that was lit when the key was pressed. Holding
      // from outside still signs in on the first step into a mat.
      const selected=stallAt(p)
      const commit=selected>=0&&(signup&&c.j||move&&c.k&&selected!==f.seat[i])
      if((signup||move)&&!commit)walk(p,c,dt,[-8,8,-4.5,4.5],7.65)
      const j=commit?selected:stallAt(p)
      if(!f.counts){
        // A short tap may already be released, and a second tap may undo
        // it in this same packet. A continuous hold still signs in on entry.
        for(const key of c.taps??(c.k?'k':c.J&&!c.K&&!rearm[i]?'j':'')){
          if(key==='k'&&f.seat[i]>=0){
            f.seat[i]=-1;rearm[i]=c.J;pose(p,'bend')
          }else if(key==='j'&&j>=0&&f.seat[i]<0){
            f.seat[i]=j;rearm[i]=false;pose(p,'raise')
          }
        }
      }else if(move&&c.k&&j>=0&&j!==f.seat[i]){
        f.seat[i]=j;f.changed[t]=true;pose(p,'wave')
      }
    }
    if(ticked(s.time,dt,STALL.show)){
      f.counts=tallyStalls(s);fx(s,'turn',at(0,0))
    }
    if(ticked(s.time,dt,STALL.close)){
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
    v.field.rearm=!!me&&s._.secret.rearm[me.i]
    if(me?.bot)v.field.plan=s._.secret.plan[me.team]
    for(const p of v.players)if(p.team!==me?.team)hideSeat(p)
  },
  bot(s,p){
    const f=s.field,t=p.team,j=f.seat[p.i]
    if(f.totals)return {}
    if(!f.counts){
      if(j>=0||s.time<.85+.18*p.i)return {}
      const rank=f.value.map((v,i)=>({i,v:v+(s.lastStalls?.[1-t][i]||0)*.32})).sort((a,b)=>b.v-a.v)
      const seat=s.players.filter(q=>q.team===t).indexOf(p)
      const q=rank[f.plan[seat]]
      return go(p,at(STALLS[q.i].x+rowOf(seat,s.players.length/2,.68),STALLS[q.i].z+(t?-.72:.72)),.44,{fire:true})
    }
    if(j<0||f.flex[t]!==p.i||f.changed[t])return {}
    const gain=i=>{
      const points=forecast(f,p,i)
      return points[t]-points[1-t]
    }
    const winner=[0,1,2].sort((a,b)=>gain(b)-gain(a)||Number(b===j)-Number(a===j))[0]
    if(winner===j)return {}
    return go(p,STALLS[winner],1.12,{dash:true})
  }
}
