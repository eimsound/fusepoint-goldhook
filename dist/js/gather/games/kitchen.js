import {at,ahead,distance,fx,go,near,place,pose,rowOf,shuffle,walk} from '../rules.js'
export const STOVE=at(0,-3.6),WARMER=at(0,.85)
export const OUTLETS=[at(6,2.2),at(-5.8,-1.8),at(2.4,4.4)]
export const MEALS=['清蒸鱼','小笼包','白灼虾']
export const KITCHEN={reach:1.93,burn:4.25,slide:.5,move:30,hot:6,boost:2,reheat:1.2}
export const ovenTime=[3.15,2.6,2.15]
export function pantry(s){
  if(s.players.length>2)return at(-6,2.25)
  const q=OUTLETS[s.field.door]
  return at(q.x>0?q.x-2.85:q.x+2.85,q.z)
}
export const carrying=(f,i)=>f.dishes.find(d=>d.where==='hand'&&d.who===i)
export const plateReady=d=>d.heat>=ovenTime[d.food]
// Each table has one human cook, not one per player. Anyone can help at
// any stage. If the party is disconnected the remaining crew can finish.
export function waitingForCook(s){
  const f=s.field
  return f.cook<0&&s.players.some(p=>!p.bot)&&
    (s.progress+1>=s.goal||f.dishes.filter(d=>d.where!=='done').length===1)
}
export const warmFree=f=>!f.dishes.some(d=>d.where==='warm'||d.where==='slide'&&d.to<0)
const canReceive=(f,i)=>i<0?warmFree(f):!carrying(f,i)&&!f.dishes.some(d=>d.where==='slide'&&d.to===i)
const assist=(f,p)=>{if(!p.bot&&!p.auto&&f.cook<0)f.cook=p.i}
export function relayTarget(s,p){
  const f=s.field,d=carrying(f,p.i)
  const free=s.players.filter(q=>q.i!==p.i&&canReceive(f,q.i))
  const candidates=free.map(q=>({x:q.x,z:q.z,i:q.i}))
  // A hot dish without a stamp needs a different pair of hands. Sliding
  // it straight back onto the warmer after pickup only burns transit time.
  // Keep the direct set-down and a distant fallback when all hands are busy.
  const pass=d&&!d.seal&&plateReady(d)
  if(warmFree(f)&&(!pass||!free.length&&station(s,p)!=='warm'))candidates.push({...WARMER,i:-1})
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
  f.table++;f.called=s.time;f.cook=-1
}
function grab(d,p){
  if(d.who>=0&&d.who!==p.i){
    d.seal=true
    // Only the first change of hands can extend a hot trip. Slides and
    // return passes cannot manufacture infinite time.
    if(d.hot!=null&&!d.extended){d.hot+=KITCHEN.boost;d.extended=true}
  }
  if(plateReady(d)&&d.hot==null){d.hot=KITCHEN.hot;d.cold=false}
  d.where='hand';d.who=p.i
  pose(p,'bend',.28)
}
export function station(s,p){
  const f=s.field
  const stops=[{...STOVE,key:'pot'},{...WARMER,key:'warm'},{...OUTLETS[f.door],key:'door'},{...pantry(s),key:'rack'}]
  return near(stops,p,KITCHEN.reach)?.key
}
// The same priority drives the contextual buttons, the highlighted
// station and what the cook picks up on a press.
export function atCounter(f,spot){
  if(!spot||spot==='door')return
  if(spot!=='pot')return f.dishes.find(d=>d.where===spot)
  return f.dishes.filter(d=>d.where==='pot'&&plateReady(d))
    .sort((a,b)=>(b.heat-ovenTime[b.food])-(a.heat-ovenTime[a.food]))[0]
}
export function orderFor(s,p){
  const f=s.field,d=carrying(f,p.i)
  if(d)return !plateReady(d)?'pot':d.seal?'door':'pass'
  if(f.dishes.some(d=>d.where==='slide'&&d.to===p.i))return 'catch'
  if(waitingForCook(s)&&atCounter(f,'warm'))return 'warm'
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
    const f=s.field,prior=f.dishes.map(d=>d.where)
    // A simultaneous press by a player at the counter takes precedence
    // over the helper who is about to pick that same plate.
    for(const p of s.players)walk(p,keys[p.i],dt,[-8,8,-5,5.35],6.9)
    // Lock the highlighted recipient before resolving simultaneous passes.
    // If two cooks aim for one pair of hands, the other keeps their dish.
    const actions=s.players.filter(p=>keys[p.i].j||keys[p.i].k).map(p=>{
      const d=carrying(f,p.i),spot=station(s,p),c=keys[p.i]
      return {p,c,d,spot,q:c.k&&d&&relayTarget(s,p),dish:!d&&c.j&&atCounter(f,spot)}
    })
    actions.sort((a,b)=>Number(a.p.auto)-Number(b.p.auto))
    for(const {p,c,d,spot,q,dish} of actions){
      const i=p.i
      if(c.k&&d){
        if(q&&canReceive(f,q.i)){
          assist(f,p)
          d.to=q.i;d.where='slide';d.from=at(p.x,p.z);d.until=s.time+KITCHEN.slide
          pose(p,'push');fx(s,'throw',p,q.i,i)
        }
      }else if(c.j&&d){
        if(spot==='pot'&&!plateReady(d)){
          assist(f,p)
          d.where='pot';d.heat=d.cold?ovenTime[d.food]-KITCHEN.reheat:0
          d.cold=false;d.extended=false;d.hot=null;fx(s,'splash',STOVE,d.food,i);pose(p,'shovel')
        }else if(spot==='door'&&d.seal&&plateReady(d)){
          if(p.auto&&waitingForCook(s))continue
          assist(f,p)
          d.where='done';s.progress++;fx(s,'serve',OUTLETS[f.door],s.progress,i);pose(p,'cheer',.6)
          if(s.progress>=s.goal){s._.skip=true;return}
        }else if(spot==='warm'&&warmFree(f)){
          assist(f,p)
          d.where='warm';pose(p,'bend')
        }else if(spot==='door')fx(s,'mismatch',p,d.seal?1:0,i)
      }else if(dish&&dish.where===spot&&canReceive(f,i)){
        if(!(p.auto&&spot==='warm'&&waitingForCook(s))){
          assist(f,p);grab(dish,p);fx(s,'pick',p,dish.food,i)
        }
      }
    }
    // Act on the counter and heat the player saw. A last-frame serving
    // beats cooling, and a catch cannot trigger a second, unseen action.
    for(const [j,d] of f.dishes.entries()){
      if((prior[j]==='hand'||prior[j]==='slide')&&(d.where==='hand'||d.where==='slide')&&d.hot!=null){
        d.hot=Math.max(0,d.hot-dt)
        if(d.hot<=1e-6){
          d.heat=0;d.cold=true;d.hot=null
          fx(s,'miss',s.players[d.who],d.food,d.who)
        }
      }
      if(d.where==='pot'&&prior[j]==='pot'){
        d.heat+=dt
        if(d.heat>=ovenTime[d.food]+KITCHEN.burn-1e-6){
          d.heat=0;fx(s,'smoke',STOVE,d.food)
        }
      }else if(d.where==='slide'&&d.until<=s.time+dt+1e-6){
        if(d.to<0)d.where='warm'
        else grab(d,s.players[d.to])
      }
    }
    const door=Math.min(OUTLETS.length-1,Math.floor((s.time+dt+1e-6)/KITCHEN.move))
    if(door!==f.door){f.door=door;fx(s,'turn',OUTLETS[door])}
    if(f.dishes.every(d=>d.where==='done'))serveTable(s)
  },
  bot(s,p){
    const f=s.field,d=carrying(f,p.i)
    if(d){
      if(!plateReady(d))return go(p,STOVE,.8,{fire:true})
      if(waitingForCook(s)){
        if(warmFree(f))return go(p,WARMER,.6,{fire:true})
        return go(p,at(2,.6))
      }
      if(d.seal)return go(p,OUTLETS[f.door],.75,{fire:true})
      const target=relayTarget(s,p)
      return target?{dash:true,goal:target}:go(p,WARMER,.5,{fire:warmFree(f)})
    }
    const cooks=s.players.filter(a=>!a.auto&&canReceive(f,a.i))
    if(cooks.length&&s.time-f.called<1.17)return {}
    const idle=s.players.filter(q=>q.auto&&canReceive(f,q.i))
    // A counter offers its front tray to everyone. Reserving just one
    // dish let a helper sent for the second tray take the first instead.
    const reserved=new Set()
    for(const cook of cooks){
      const spot=station(s,cook),dish=atCounter(f,spot)
      if(dish&&(spot==='pot'?dish.heat<ovenTime[dish.food]+1.4:s.time-f.called<3.36))reserved.add(spot)
    }
    const work=f.dishes.filter(d=>['warm','pot','rack'].includes(d.where)&&!reserved.has(d.where)&&
      !(d.where==='warm'&&waitingForCook(s)))
    const jobs=work.sort((a,b)=>+plateReady(b)-+plateReady(a)||(a.where==='rack'?-1:0)-(b.where==='rack'?-1:0))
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
