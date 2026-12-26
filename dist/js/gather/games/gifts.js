import {soloPlayer} from './solo.js'
import {allowHelp,canHelp,readTaps} from '../decision-input.js'
import {circle,distance,fx,go,near,place,pose,range,separate,shuffle,walk} from '../rules.js'
export const SWAP={reach:2.4,offer:4,wish:3.35}
export const GIFTS=['鲤鱼','橘子','饺子','灯笼','春扇','灯塔','绣球','雪人','铜钱','桃子']
export function giftTarget(s,p){
  const f=s.field,i=p.i
  const eligible=q=>q.i!==i&&!f.packed[q.i]&&f.offer[q.i]<0
  // A raised wish names the exact box. Walking through a crowd on the
  // way to it must not accidentally invite the nearest unrelated guest.
  if(f.ask[i]>s.time){
    const j=f.link?.[i]??f.box.indexOf(f.wish[i]),target=s.players[j]
    return target&&eligible(target)&&distance(target,p)<SWAP.reach?target:null
  }
  return near(s.players,p,SWAP.reach,eligible)
}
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
  input:readTaps,
  start(s){
    const f=s.field,n=s.players.length
    f.host=soloPlayer(s)?.i??-1
    f.wish=shuffle(s,range(n))
    f.box=[];f.packed=range(n,()=>false);f.offer=range(n,()=>-1);f.from=f.packed.slice()
    f.until=range(n,()=>0);f.ask=f.until.slice();f.hint=null
    f.reply=range(n,()=>null)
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
  critical:(s,p)=>!s.field.packed[p.i]&&canHelp(s,p),
  tick(s,keys,dt){
    const f=s.field
    if(f.completed!=null){
      if(s.time+dt>=f.completed+.73)s._.skip=true
      return
    }
    allowHelp(s,keys)
    if(f.host>=0&&soloPlayer(s)?.i!==f.host)f.host=-1
    // Hold the partner highlighted when the button went down. Movement
    // later in this frame may put a different person one step closer.
    const focus=s.players.map(p=>keys[p.i].j?giftTarget(s,p):null)
    for(const p of s.players)walk(p,keys[p.i],dt,undefined,6.95)
    separate(s.players,1.08)
    const busy=new Set(),offers=[]
    for(const p of s.players){
      const i=p.i,j=f.offer[i]
      if(j<0||!f.from[i])continue
      busy.add(i);busy.add(j)
      // Process only invitations that existed at the start of this frame.
      // A withdrawal or rejection beats an acceptance, in either seat order.
      if(keys[i].k||keys[j].k||s.time>=f.until[i]){
        const why=keys[i].k?'已撤回':keys[j].k?'已拒绝':'提议过期'
        f.reply[i]=f.reply[j]={text:why,until:s.time+1.05}
        withdraw(f,i)
      }else if(keys[j].j)exchange(s,i,j)
    }
    for(const p of s.players){
      const i=p.i,k=keys[i]
      if(busy.has(i)||f.offer[i]>=0)continue
      if(f.packed[i]){
        if(k.j){
          const pair=usefulTrade(f,p,s.players)
          if(pair){f.hint=pair;f.hintTime=s.time+2.65;pose(p,'point')}
        }
        continue
      }
      let target=null,locked=focus[i]
      for(const key of k.taps??((k.k?'k':'')+(k.j?'j':''))){
        if(key==='k'&&target){
          target=null;f.reply[i]={text:'已撤回',until:s.time+1.05}
        }else if(key==='k'){
          f.ask[i]=s.time+SWAP.wish;pose(p,'raise',1.45)
          locked=null
        }else if(!target)target=locked||giftTarget(s,p)
      }
      if(target&&!busy.has(target.i))offers.push([p,target])
    }
    // Freeze everyone's intended partner before accepting any proposal.
    // An occupied target must never silently redirect the tap to a bystander.
    const chosen=new Map(offers)
    offers.sort(([a,b],[c,d])=>Number(a.auto)-Number(c.auto)||
      Number(chosen.get(d)===c)-Number(chosen.get(b)===a)||distance(a,b)-distance(c,d))
    for(const [p,q] of offers){
      const i=p.i,j=q.i
      if(f.offer[i]>=0||f.offer[j]>=0)continue
      f.offer[i]=j;f.offer[j]=i;f.from[i]=true;f.until[i]=f.until[j]=s.time+SWAP.offer
      f.reply[i]=f.reply[j]=null
      pose(p,'point')
    }
    if(f.hintTime<s.time||f.hint?.some(i=>f.packed[i]))f.hint=null
    if(s.time>=19)f.hint=usefulTrade(f)||null
    if(f.packed.every(Boolean))f.completed=s.time
  },
  end:s=>s.field.packed.every(Boolean),
  view(s,me,v){
    const f=s.field
    v.field.reply=f.reply.map((q,i)=>me?.i===i&&q?.until>s.time?q:null)
    v.field.link=f.ask.map((end,i)=>{
      if(!me||end<=s.time)return -1
      const holder=f.box.indexOf(f.wish[i])
      return me.i===i||me.i===holder?holder:-1
    })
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
    const suggestion=f.hint?.[0]===i?f.hint[1]:-1
    const k=suggestion>=0?suggestion:f.link[i]>=0?f.link[i]:f.box.indexOf(f.wish[i])
    if(k<0)return {goal:p,dash:f.ask[i]<=s.time}
    const q=s.players[k]
    if(!q||f.offer[k]>=0)return {}
    // In solo play wait within sight of the owner, outside exchange range.
    // They must approach and initiate a useful trade, not just tap accept.
    if(k===f.host)return go(p,q,3.12,{dash:f.ask[i]<=s.time})
    const clear=giftTarget(s,p)===q
    return go(p,q,1.55,{fire:clear,dash:!clear&&f.ask[i]<=s.time})
  }
}
