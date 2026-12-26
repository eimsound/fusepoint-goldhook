import {at,count,fx,go,near,pick,place,pose,range,rowOf,walk} from '../rules.js'

export const PANS=[at(-3.8,-2.2),at(3.8,-2.2)]
export const sackSpot=i=>at(rowOf(i,6,2.65),3.1)
export const panAt=p=>PANS.indexOf(near(PANS,p,2.15))
export function bagAt(p){return near(range(6,i=>({...sackSpot(i),i})),p,1.75)?.i??-1}
export function onPan(f,side){return range(6).filter(j=>f.bags[j]===side)}
export function balanced(f){
  const n=count(f.bags,k=>k===0)
  return n>0&&n===count(f.bags,k=>k===1)
}
export function candidates(history){
  return range(6).filter(j=>history.every(r=>(r.left.includes(j)?-1:r.right.includes(j)?1:0)===r.side))
}
export function tied(f){
  const n=range(6,i=>count(f.vote,q=>q===i)),top=Math.max(...n)
  return top===0?[]:range(6).filter(i=>n[i]===top)
}
function weigh(s){
  const f=s.field,j=s._.secret.heavy
  if(f.logs.length>=2||!balanced(f))return
  const left=onPan(f,0),right=onPan(f,1)
  f.logs.push({left,right,side:left.includes(j)?-1:right.includes(j)?1:0})
  f.bags.fill(-1);f.proposal=-1;f.until=s.time+1.35
  fx(s,'weigh',at(0,-2),f.logs.at(-1).side)
}
export const weighBags={
  start(s){
    const f=s.field,n=s.players.length
    f.bags=range(6,()=>-1) // -1 on its hook, 0/1 on a pan, 2+i in hand
    f.logs=[];f.proposal=-1;f.vote=range(n,()=>-1);f.until=0;f.voting=false
    f.shop=(s.part-1)%n
    s._.secret.heavy=pick(s,range(6))
    for(const p of s.players)place(p,at(rowOf(p.i,n,Math.min(2,13/n)),.5))
  },
  critical:(s,p)=>s.players.length===2||s.field.voting&&p.i===s.field.shop&&tied(s.field).length>1,
  tick(s,keys,dt){
    const f=s.field
    if(!f.voting&&(s.time>=19-1e-6||f.logs.length===2&&s.time>=f.until)){
      f.voting=true;f.since=s.time;f.bags.fill(-1);f.proposal=-1
    }
    for(const p of s.players){
      const i=p.i,c=keys[i]
      walk(p,c,dt,[-8,8,-4.4,4.6],8.15)
      if(s.time<f.until&&!f.voting)continue
      const j=bagAt(p),side=panAt(p)
      if(f.voting){
        if(j>=0&&(c.j&&f.vote[i]<0||c.k)){
          f.vote[i]=j;fx(s,'vote',sackSpot(j),j,i);pose(p,'point')
        }
        continue
      }
      if(c.j){
        const hold=f.bags.indexOf(i+2)
        let changed=true
        if(hold!==-1){f.bags[hold]=side}
        else if(j>=0&&f.bags[j]===-1){f.bags[j]=i+2}
        else if(side>=0&&onPan(f,side).length)f.bags[onPan(f,side).at(-1)]=i+2
        else changed=false
        if(changed){f.proposal=-1;fx(s,'pick',p,hold,i);pose(p,'bend')}
      }
      if(c.k&&balanced(f)){
        if(f.proposal>=0&&f.proposal!==i){weigh(s);break}
        if(f.proposal<0){f.proposal=i;pose(p,'wave');fx(s,'call',p,0,i)}
      }
    }
  },
  end(s){
    const f=s.field,leaders=tied(f),n=f.vote[f.shop],heavy=s._.secret.heavy
    const answer=leaders.includes(n)?n:near(leaders.map(j=>({...sackSpot(j),j})),s.players[f.shop])?.j??-1
    s.reveal={heavy,answer}
    return answer===heavy
  },
  bot(s,p){
    const f=s.field
    if(s.time<.42||s.time<f.until&&!f.voting)return {}
    const remaining=candidates(f.logs)
    if(f.voting){
      const leaders=tied(f)
      const options=remaining.filter(i=>leaders.includes(i))
      const goal=p.i===f.shop&&leaders.length>1&&s.time>23?options[0]??leaders[0]:remaining[0]
      if(f.vote[p.i]===goal)return go(p,at(rowOf(p.i,s.players.length,1.32),.66),.47)
      if(s.time<f.since+1.62+.231*p.i)return {}
      return go(p,sackSpot(goal),.65,{fire:f.vote[p.i]<0,dash:f.vote[p.i]>=0})
    }
    const pairs=f.logs.length?1:2
    const plan=remaining.length===1?[remaining[0],(remaining[0]+1)%6]:remaining.slice(0,pairs*2)
    if(f.logs.length===2)return {}
    const hold=f.bags.indexOf(p.i+2)
    if(hold>=0){
      let side=plan.indexOf(hold)%2
      if(side<0)side=onPan(f,0).length>onPan(f,1).length?1:0
      return go(p,PANS[side],.95,{fire:true})
    }
    if(balanced(f)&&(f.proposal>=0||onPan(f,0).length>=pairs||s.time>14)){
      if(f.proposal!==p.i)return {dash:true,goal:at(0,-2)}
      return {}
    }
    const unplaced=plan.filter(j=>f.bags[j]===-1)
    const idle=s.players.filter(q=>!f.bags.includes(2+q.i)&&q.auto)
    const job=unplaced[idle.indexOf(p)]
    if(job!=null)return go(p,sackSpot(job),.62,{fire:true})
    if(!unplaced.length&&!balanced(f)&&!f.bags.some(b=>b>=2)&&p===idle[0]){
      const side=onPan(f,0).length>onPan(f,1).length?0:1
      return go(p,PANS[side],.8,{fire:true})
    }
    return go(p,at(rowOf(p.i,s.players.length,1.39),.63),.25)
  }
}
export {weighBags as weigh}
