import {at,fx,go,near,pick,place,pose,rowOf,ticked,walk} from '../rules.js'
export const TOWERS=[at(-5.75,-1),at(0,-1),at(5.75,-1)]
export const towerAt=p=>TOWERS.indexOf(near(TOWERS,p,2.48))
export function quota(s,j){
  const values=s.field.quota
  return values[j]??s.players.length*2-values[0]-values[1]
}
export const windows={
  pace:.72,
  start(s){
    const f=s.field,n=s.players.length
    s.lastLights??=s.players.map(()=>-1)
    const quota=[1,1,1]
    for(let i=0;i<2*n-3;i++)quota[pick(s,[0,1,2])]++
    s._.secret.quota=quota
    f.quota=quota.slice()
    if(s.part===5)f.quota[2]=null
    f.light=[0,0,0];f.sent=s.players.map(()=>[])
    f.lock=false
    for(const p of s.players)place(p,at(rowOf(p.i,n,Math.min(2.75,13.2/n)),3.65),-Math.PI/2)
  },
  critical:(s,p)=>s.field.sent[p.i].length<2&&s.time>=7,
  tick(s,keys,dt){
    const f=s.field
    if(s.part===5&&ticked(s.time,dt,8))f.quota[2]=s._.secret.quota[2]
    if(s.time>=10-1e-6)f.lock=true
    for(const p of s.players){
      const i=p.i,c=keys[i],sent=f.sent[i]
      walk(p,c,dt,[-8.2,8.2,-3.55,4.5],7.3)
      const j=towerAt(p)
      if(c.k&&sent.length&&!f.lock){
        const n=sent.pop();f.light[n]--;pose(p,'wave');fx(s,'return',TOWERS[n],n,i)
      }else if(c.j&&j>=0&&sent.length<2){
        sent.push(j);f.light[j]++;pose(p,'raise');fx(s,'light',TOWERS[j],j,i)
      }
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
      // Leave the offering circle open for the final lights.
      const n=s.players.length
      return go(p,at(rowOf(p.i,n,Math.min(2.33,14/n)),2.19+(p.i%2)*1.14),.49)
    }
    if(s.time<.88+p.i*.26)return {}
    // Reserve outstanding places in seat order, excluding the players
    // who are not currently asking the helpers to act for them.
    const remaining=[]
    for(let j=0;j<3;j++)for(let k=f.light[j];k<quota(s,j);k++)remaining.push(j)
    const offset=s.players.filter(q=>q.i<p.i&&q.auto&&f.sent[q.i].length<2).length
    const target=remaining[offset%remaining.length]
    if(target==null)return {}
    const q=TOWERS[target]
    return go(p,at(q.x+rowOf(p.i%3,3,.86),q.z+rowOf(Math.floor(p.i/3),4,.75)),.6,{fire:true})
  }
}
