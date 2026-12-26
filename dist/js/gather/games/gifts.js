import {circle,distance,fx,go,near,place,pose,range,separate,shuffle,walk} from '../rules.js'
export const GIFTS=['鲤鱼','橘子','饺子','灯笼','春扇','灯塔','绣球','雪人','铜钱','桃子']
export const giftTarget=(s,p)=>near(s.players,p,2.4,q=>q.i!==p.i&&!s.field.packed[q.i]&&s.field.offer[q.i]<0)
export function usefulTrade(f,around=null,people=null){
  for(const [i,id] of f.wish.entries()){
    const j=f.box.indexOf(id)
    if(i===j||id<0||j<0||f.packed[i]||f.packed[j])continue
    if(!around||distance(people[i],around)+distance(people[j],around)<8.5)return [i,j]
  }
}
function withdraw(f,i){
  const j=f.offer[i]
  if(j<0)return
  f.offer[i]=f.offer[j]=-1;f.from[i]=f.from[j]=false
}
function exchange(s,a,b){
  const f=s.field
  ;[f.box[a],f.box[b]]=[f.box[b],f.box[a]]
  withdraw(f,a)
  for(const i of [a,b]){
    f.packed[i]=f.wish[i]===f.box[i]
    f.ask[i]=0
    pose(s.players[i],f.packed[i]?'cheer':'wave')
  }
  fx(s,'swap',s.players[a],b,a)
}
function deal(f,ids){
  ids.forEach((i,j)=>{f.box[i]=f.wish[ids[(j+1)%ids.length]]})
}
export const gifts={
  pace:.61,
  start(s){
    const f=s.field,n=s.players.length
    f.wish=shuffle(s,range(n))
    f.box=[];f.packed=range(n,()=>false);f.offer=range(n,()=>-1);f.from=f.packed.slice()
    f.until=range(n,()=>0);f.ask=f.until.slice();f.hint=null
    const all=shuffle(s,range(n))
    if(s.part===3||n<4)deal(f,all)
    else{
      const k=s.part===1?2:Math.floor(n/2)
      while(all.length>=k+2)deal(f,all.splice(0,k))
      deal(f,all)
    }
    for(const p of s.players){
      const q=circle(p.i,n,6.25,4.1)
      place(p,q,Math.atan2(-q.z,-q.x))
    }
  },
  critical:(s,p)=>s.field.offer[p.i]>=0&&!s.field.from[p.i],
  tick(s,keys,dt){
    const f=s.field
    for(const p of s.players)walk(p,keys[p.i],dt,undefined,6.95)
    separate(s.players,1.08)
    for(const p of s.players){
      const i=p.i,k=keys[i],j=f.offer[i]
      if(j>=0){
        if(k.k||s.time>=f.until[i])withdraw(f,i)
        else if(k.j&&!f.from[i])exchange(s,i,j)
        continue
      }
      if(f.packed[i]){
        if(k.j){
          const pair=usefulTrade(f,p,s.players)
          if(pair){f.hint=pair;f.hintTime=s.time+2.65;pose(p,'point')}
        }
        continue
      }
      if(k.k){f.ask[i]=s.time+3.35;pose(p,'raise',1.45)}
      if(k.j){
        const q=giftTarget(s,p)
        if(q){
          f.offer[i]=q.i;f.offer[q.i]=i;f.from[i]=true;f.until[i]=f.until[q.i]=s.time+4
          pose(p,'point')
        }
      }
    }
    if(f.hintTime<s.time||f.hint?.some(i=>f.packed[i]))f.hint=null
    if(s.time>=19)f.hint=usefulTrade(f)||null
    if(f.packed.every(Boolean))s._.skip=true
  },
  end:s=>s.field.packed.every(Boolean),
  view(s,me,v){
    const f=s.field
    v.field.link=f.ask.map((end,i)=>end>s.time?f.box.indexOf(f.wish[i]):-1)
    v.field.wish=f.wish.map((gift,i)=>me?.i===i||f.packed[i]||f.ask[i]>s.time?gift:-1)
    v.field.box=f.box.map((gift,i)=>me&&(s.part===1||f.packed[i]||distance(s.players[i],me)<3.25||f.offer[i]===me.i)?gift:-1)
  },
  bot(s,p,b){
    const f=s.field,i=p.i,j=f.offer[i]
    if(f.packed[i]){
      const q=circle(i,s.players.length,7.13,4.69)
      return go(p,q,.79)
    }
    if(s.time<1.81+.236*i)return {}
    if(j>=0){
      if(f.from[i]||f.until[i]-s.time>2.92)return {}
      const want=f.box[j]===f.wish[i]||f.wish[j]===f.box[i]||f.wish[j]<0
      return {goal:s.players[j],fire:want,dash:!want}
    }
    const k=f.link[i]>=0?f.link[i]:f.box.indexOf(f.wish[i])
    if(k<0)return {goal:p,dash:f.ask[i]<=s.time}
    const q=s.players[k]
    if(!q||f.offer[k]>=0)return {}
    return go(p,q,1.55,{fire:giftTarget(s,p)===q})
  }
}
