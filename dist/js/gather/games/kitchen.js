import {at,ahead,distance,fx,go,near,place,pose,rowOf,shuffle,walk} from '../rules.js'
export const STOVE=at(0,-3.6),WARMER=at(0,.85)
export const OUTLETS=[at(6,2.2),at(-5.8,-1.8),at(2.4,4.4)]
export const MEALS=['清蒸鱼','小笼包','白灼虾']
export const ovenTime=[3.15,2.6,2.15]
export function pantry(s){
  if(s.players.length>2)return at(-6,2.25)
  const q=OUTLETS[s.field.door]
  return at(q.x>0?q.x-2.85:q.x+2.85,q.z)
}
export const carrying=(f,i)=>f.dishes.find(d=>d.where==='hand'&&d.who===i)
export const plateReady=d=>d.heat>=ovenTime[d.food]
export function relayTarget(s,p){
  const f=s.field
  const waiting=f.dishes.some(d=>d.where==='warm'||d.where==='slide'&&d.to<0)
  const free=s.players.filter(q=>q!==p&&!carrying(f,q.i)&&!f.dishes.some(d=>d.where==='slide'&&d.to===q.i))
  const candidates=free.map(q=>({x:q.x,z:q.z,i:q.i}))
  if(!waiting)candidates.push({...WARMER,i:-1})
  let target=null,best=Infinity
  for(const q of candidates){
    const cost=distance(p,q)-ahead(p,q)*5+(q.i<0?1.9:0)
    if(cost<best){best=cost;target=q}
  }
  return target
}
function serveTable(s){
  const f=s.field
  f.dishes=shuffle(s,[0,1,2]).map(food=>({food,where:'rack',who:-1,heat:0,seal:false}))
  f.table++;f.called=s.time
}
function grab(d,p){
  if(d.who>=0&&d.who!==p.i)d.seal=true
  d.where='hand';d.who=p.i
  pose(p,'bend',.28)
}
export function station(s,p){
  const f=s.field
  const stops=[{...STOVE,key:'pot'},{...WARMER,key:'warm'},{...OUTLETS[f.door],key:'door'},{...pantry(s),key:'rack'}]
  return near(stops,p,1.93)?.key
}
// The same priority drives the contextual buttons, the highlighted
// station and what the cook picks up on a press.
export function atCounter(f,spot){
  if(!spot||spot==='door')return
  return f.dishes.filter(d=>d.where===spot&&(spot!=='pot'||plateReady(d)))
    .sort((a,b)=>(b.heat-ovenTime[b.food])-(a.heat-ovenTime[a.food]))[0]
}
export function orderFor(s,p){
  const f=s.field,d=carrying(f,p.i)
  if(d)return !plateReady(d)?'pot':d.seal?'door':'pass'
  if(f.dishes.some(d=>d.where==='slide'&&d.to===p.i))return 'catch'
  if(atCounter(f,'pot'))return 'pot'
  if(atCounter(f,'warm'))return 'warm'
  if(atCounter(f,'rack'))return 'rack'
  if(f.dishes.some(d=>d.where==='pot'))return 'watch'
  return 'wait'
}
export const kitchen={
  pace:.77,
  start(s){
    const f=s.field,n=s.players.length
    s.goal=n+4;f.door=0;f.table=0
    serveTable(s)
    for(const p of s.players)place(p,at(rowOf(p.i,n,Math.min(2.7,12/n)),2.2),-Math.PI/2)
  },
  critical:(s,p)=>!!carrying(s.field,p.i)||s.players.length===2,
  tick(s,keys,dt){
    const f=s.field,door=Math.floor(s.time/30)%3
    if(door!==f.door){f.door=door;fx(s,'turn',OUTLETS[door])}
    for(const d of f.dishes){
      if(d.where==='pot'){
        d.heat+=dt
        if(d.heat>=ovenTime[d.food]+4.25){
          d.heat=0;fx(s,'smoke',STOVE,d.food)
        }
      }else if(d.where==='slide'&&d.until<=s.time){
        if(d.to<0)d.where='warm'
        else grab(d,s.players[d.to])
      }
    }
    for(const p of s.players){
      const i=p.i,c=keys[i]
      walk(p,c,dt,[-8,8,-5,5.35],6.9)
      const d=carrying(f,i),spot=station(s,p)
      if(c.k&&d){
        const q=relayTarget(s,p)
        if(q){
          d.to=q.i;d.where='slide';d.from=at(p.x,p.z);d.until=s.time+.5
          pose(p,'push');fx(s,'throw',p,q.i,i)
        }
      }else if(c.j&&d){
        if(spot==='pot'&&!plateReady(d)){
          d.where='pot';d.heat=0;fx(s,'splash',STOVE,d.food,i);pose(p,'shovel')
        }else if(spot==='door'&&d.seal&&plateReady(d)){
          d.where='done';s.progress++;fx(s,'serve',OUTLETS[f.door],s.progress,i);pose(p,'cheer',.6)
        }else if(spot==='warm'&&!f.dishes.some(v=>v.where==='warm'||v.where==='slide'&&v.to<0)){
          d.where='warm';pose(p,'bend')
        }else if(spot==='door')fx(s,'mismatch',p,d.seal?1:0,i)
      }else if(c.j&&!f.dishes.some(d=>d.where==='slide'&&d.to===i)){
        const dish=atCounter(f,spot)
        if(dish){grab(dish,p);fx(s,'pick',p,dish.food,i)}
      }
    }
    if(f.dishes.every(d=>d.where==='done'))serveTable(s)
    if(s.progress>=s.goal)s._.skip=true
  },
  bot(s,p){
    const f=s.field,d=carrying(f,p.i)
    if(d){
      if(!plateReady(d))return go(p,STOVE,.8,{fire:true})
      if(d.seal)return go(p,OUTLETS[f.door],.75,{fire:true})
      const target=relayTarget(s,p)
      return target?{dash:true,goal:target}:go(p,WARMER,.5)
    }
    const human=s.players.find(a=>!a.auto&&!carrying(f,a.i))
    if(human&&s.time-f.called<1.17)return {}
    const idle=s.players.filter(q=>q.auto&&!carrying(f,q.i)&&!f.dishes.some(d=>d.where==='slide'&&d.to===q.i))
    const work=f.dishes.filter((d,i)=>['warm','pot','rack'].includes(d.where)&&
      !(d.where==='rack'&&i===0&&s.time-f.called<(s.players.length>2?4.1:1.8)))
    const reserved=human&&work.find(d=>d.where===station(s,human)&&
      (d.where==='pot'?d.heat<ovenTime[d.food]+1.4:s.time-f.called<3.36))
    const jobs=work.filter(d=>d!==reserved).sort((a,b)=>+plateReady(b)-+plateReady(a)||(a.where==='rack'?-1:0)-(b.where==='rack'?-1:0))
    for(const dish of jobs){
      if(!idle.length)break
      const goal=dish.where==='pot'?STOVE:dish.where==='rack'?pantry(s):WARMER
      const worker=near(idle,goal,Infinity,q=>q.i!==dish.who)||near(idle,goal)
      if(worker?.i===p.i)return go(p,goal,.86,{fire:dish.where!=='pot'||plateReady(dish)})
      idle.splice(idle.indexOf(worker),1)
    }
    // Keep an aisle open for the person sliding a plate. Spare hands go
    // to the pass or the sides of the station, never a queue across it.
    const slot=[[-2.9,.3],[2.81,.22],[-3.39,3.87],[3.54,4.13],[-3.46,-2.48],
      [3.64,-2.22],[-6.65,-1.54],[6.85,-1.41],[-1.43,4.41],[.61,4.35]][p.i]
    return go(p,at(...slot),.54)
  }
}
