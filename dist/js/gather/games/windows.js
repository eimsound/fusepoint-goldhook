import {at,fx,go,near,pick,place,pose,rowOf,ticked,walk} from '../rules.js'
import {allowHelp,canHelp,readTaps} from '../decision-input.js'
export const STREET={reach:2.48,reveal:8,lock:10}
export const TOWERS=[at(-5.75,-1),at(0,-1),at(5.75,-1)]
export const STREETS=['东街','中街','西街']
export const towerAt=p=>TOWERS.indexOf(near(TOWERS,p,STREET.reach))
export function quota(s,j){
  const values=s.field.quota
  return values[j]??s.players.length*2-values[0]-values[1]
}
function takeBack(s,i,slot){
  const f=s.field,[j]=f.sent[i].splice(slot,1)
  f.light[j]--;pose(s.players[i],'wave');fx(s,'return',TOWERS[j],j,i)
}
// If a simultaneous delivery overfilled a street, only the excess comes
// back. Return helpers' embers first. This never lights another tower.
function lock(s){
  const f=s.field
  f.lock=true
  const order=[...s.players].sort((a,b)=>Number(b.bot)-Number(a.bot)||Number(b.auto)-Number(a.auto)||
    (a.i+s.part)%s.players.length-(b.i+s.part)%s.players.length)
  for(const p of order){
    const sent=f.sent[p.i]
    for(let k=sent.length-1;k>=0;k--){
      const j=sent[k]
      if(f.light[j]<=quota(s,j))continue
      takeBack(s,p.i,k)
      f.refund[p.i]=s.time+1.6
    }
  }
}
export const windows={
  pace:.72,
  input:readTaps,
  start(s){
    const f=s.field,n=s.players.length
    s.lastLights??=s.players.map(()=>-1)
    const quota=[1,1,1]
    for(let i=0;i<2*n-3;i++)quota[pick(s,[0,1,2])]++
    s._.secret.quota=quota
    f.quota=quota.slice()
    if(s.part===5)f.quota[2]=null
    f.light=[0,0,0];f.sent=s.players.map(()=>[]);f.refund=s.players.map(()=>0)
    f.lock=false;f.litAt=null
    for(const p of s.players)place(p,at(rowOf(p.i,n,Math.min(2.75,13.2/n)),3.65),-Math.PI/2)
  },
  critical:(s,p)=>canHelp(s,p)&&s.field.sent[p.i].length<2&&s.time>=7,
  tick(s,keys,dt){
    const f=s.field
    allowHelp(s,keys)
    if(s.part===5&&ticked(s.time,dt,STREET.reveal))f.quota[2]=s._.secret.quota[2]
    if(!f.lock&&s.time>=STREET.lock-1e-6)lock(s)
    // A helper may have set off before a person filled the last space.
    // Recheck its destination without preventing people from overfilling.
    const order=[...s.players].sort((a,b)=>Number(a.auto)-Number(b.auto))
    for(const p of order){
      const i=p.i,c=keys[i],sent=f.sent[i]
      const selected=c.j?towerAt(p):-1
      walk(p,c,dt,[-8.2,8.2,-3.55,4.5],7.3)
      const j=selected>=0?selected:towerAt(p)
      for(const key of c.taps??(c.k?'k':c.j?'j':'')){
        if(key==='k'&&sent.length&&!f.lock){
          takeBack(s,i,sent.length-1)
        }else if(key==='j'&&j>=0&&sent.length<2&&(!f.lock&&!p.auto||f.light[j]<quota(s,j))){
          sent.push(j);f.light[j]++;pose(p,'raise');fx(s,'light',TOWERS[j],j,i)
        }
      }
    }
    if(!f.lock&&ticked(s.time,dt,STREET.lock))lock(s)
    if(f.lock&&f.light.every((n,j)=>n===quota(s,j))){
      f.litAt??=s.time
      if(s.time-f.litAt>1.05)s._.skip=true
    }
  },
  end(s){
    const f=s.field
    f.sent.forEach((v,i)=>{if(v.length)s.lastLights[i]=v.at(-1)})
    return f.light.every((n,i)=>n===s._.secret.quota[i])
  },
  bot(s,p){
    const f=s.field,a=f.sent[p.i]
    if(!f.lock&&a.some(j=>f.light[j]>quota(s,j)))return {dash:true,goal:p}
    if(a.length===2){
      const n=s.players.length
      return go(p,at(rowOf(p.i,n,Math.min(2.33,14/n)),2.19+(p.i%2)*1.14),.49)
    }
    if(s.time<.88+p.i*.26)return {}
    const remaining=[]
    for(let j=0;j<3;j++)for(let k=f.light[j];k<quota(s,j);k++)remaining.push(j)
    const offset=s.players.filter(q=>q.i<p.i&&q.auto&&f.sent[q.i].length<2).length
    const target=remaining[offset%remaining.length]
    if(target==null)return {}
    const q=TOWERS[target]
    return go(p,at(q.x+rowOf(p.i%3,3,.86),q.z+rowOf(Math.floor(p.i/3),4,.75)),.6,{fire:true})
  }
}
