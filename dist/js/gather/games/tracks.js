import {at,clamp,fx,go,mix,near,pick,place,pose,range,walk} from '../rules.js'

export const TOWNS=['梅村','松村','竹村','兰村']
export const FORKS=[at(0,1.35),at(-3.85,-1.65),at(3.85,-1.65)]
export const STATIONS=[-6.1,-1.85,1.85,6.1].map(x=>at(x,-4.95))
export const START=at(0,5.75)
export const CROSS=[1.98,3.67,5.24]
const pathPoint=(a,b,t)=>at(mix(a.x,b.x,t),mix(a.z,b.z,t))
export const trackFor=(s,p)=>s.field.lanes[Math.floor(p.i/2)]
export function departure(lane,box){
  const dir=box.route[0]??lane.switches[0]
  return dir*2+(box.route[1]??lane.switches[dir+1])
}
export function returnLine(dest){
  const x=dest<2?-8:8
  return [STATIONS[dest],at(x,-4.95),at(x,START.z),START]
}
export function packageAt(lane,b){
  const z=b.age,dest=departure(lane,b),second=FORKS[1+Math.floor(dest/2)]
  if(z<=CROSS[0])return pathPoint(START,FORKS[0],clamp(z/CROSS[0]))
  if(z<=CROSS[1])return pathPoint(FORKS[0],second,(z-CROSS[0])/(CROSS[1]-CROSS[0]))
  if(z<=CROSS[2])return pathPoint(second,STATIONS[dest],(z-CROSS[1])/(CROSS[2]-CROSS[1]))
  const t=clamp((z-CROSS[2])/1.04),path=returnLine(dest)
  if(t<.25)return pathPoint(path[0],path[1],t*4)
  if(t<.75)return pathPoint(path[1],path[2],t*2-.5)
  return pathPoint(path[2],path[3],(t-.75)*4)
}
export function segment(b){return b.route.length?b.route.length===2?-1:1+b.route[0]:0}
export function approaching(lane,j){
  return lane.boxes.filter(b=>!b.done&&segment(b)===j).sort((a,b)=>b.age-a.age)[0]
}
export function forkAt(p){return FORKS.indexOf(near(FORKS,p,1.96))}
function loadShipment(s,i,n,part){
  const first=pick(s,[0,1,2,3])
  return range(Math.min(2,n-i*2),j=>j?(part>3?3-first:pick(s,[0,1,2,3])):first)
}
export const tracks={
  sameDuty:true,
  start(s){
    const f=s.field,n=s.players.length
    s.goal=n*5
    f.lanes=range(Math.ceil(n/2),i=>{
      const towns=s._.loading?.[i]||loadShipment(s,i,n,s.part)
      return {switches:s._.rails?.[i]||[0,0,1],brakes:[0,0,0],boxes:towns.map((town,j)=>({
        town,age:j?-1.42:0,route:[],lap:0,done:0,lag:0
      }))}
    })
    s._.loading=s.part<s.parts?f.lanes.map((_,i)=>loadShipment(s,i,n,s.part+1)):null
    f.cool=s._.brakeDelay||s.players.map(()=>0)
    for(const p of s.players)place(p,s._.station?.[p.i]||at(p.i%2?1.5:-1.5,.6),-Math.PI/2)
  },
  end(s){
    s._.rails=s.field.lanes.map(q=>q.switches)
    s._.brakeDelay=s.field.cool
    s._.station=s.players.map(p=>at(p.x,p.z))
  },
  critical:(s,p)=>!trackFor(s,p).boxes.every(b=>b.done),
  tick(s,keys,dt){
    const f=s.field
    for(const p of s.players){
      const k=keys[p.i],lane=trackFor(s,p)
      f.cool[p.i]=Math.max(0,f.cool[p.i]-dt)
      walk(p,k,dt,[-7.3,7.3,-4.4,5.6],8.4)
      const j=forkAt(p)
      if(j<0)continue
      if(k.j){lane.switches[j]^=1;fx(s,'switch',FORKS[j],j,p.i);pose(p,'shovel')}
      if(k.k&&f.cool[p.i]===0&&lane.brakes[j]<=s.time&&approaching(lane,j)){
        lane.brakes[j]=s.time+2;f.cool[p.i]=6;pose(p,'push');fx(s,'hold',FORKS[j],j,p.i)
      }
    }
    f.lanes.forEach((lane,i)=>{
      for(const b of lane.boxes){
        if(b.done)continue
        const seg=segment(b)
        // Last start is 1.42s, total journey 5.24+1.04+5.24 plus 2s
        // maximum waiting. A repeat brake cannot strand a parcel at shift end.
        if(b.age>=0&&seg>=0&&lane.brakes[seg]>s.time&&b.lag<2-1e-6){b.lag+=dt;continue}
        b.age+=dt
        if(b.route.length===0&&b.age>=CROSS[0])b.route.push(lane.switches[0])
        if(b.route.length===1&&b.age>=CROSS[1])b.route.push(lane.switches[1+b.route[0]])
        if(b.age<CROSS[2])continue
        const last=departure(lane,b)
        if(last===b.town||b.lap===1){
          b.done=last===b.town?1:-1
          if(b.done>0)s.progress++
          fx(s,b.done>0?'serve':'miss',STATIONS[last],last,i*2)
        }else if(b.age>=CROSS[2]+1.04){
          b.age-=CROSS[2]+1.04;b.route=[];b.lap=1
          fx(s,'return',START,b.town,i*2)
        }
      }
      if(!lane.next&&s._.loading&&lane.boxes.every(q=>q.done))lane.next=s._.loading[i]
    })
  },
  view(s,me,v){
    const lane=me?Math.floor(me.i/2):-1
    for(const q of v.players)if(Math.floor(q.i/2)!==lane)q.hidden=true
    v.field.lanes=v.field.lanes.map((l,i)=>i===lane?l:null)
    v.events=v.events.filter(e=>e.who<0||Math.floor(e.who/2)===lane)
  },
  bot(s,p){
    const lane=trackFor(s,p),two=lane.boxes.length===2
    const tasks=[]
    if(lane.next){
      const first=lane.next[0],dir=Math.floor(first/2),job=p.i%2||!two&&dir===lane.switches[0]?dir+1:0
      const change=lane.switches[job]!==(!job?dir:first%2)
      if(!two&&dir===lane.switches[0]&&lane.switches[job]===first%2)return go(p,FORKS[0],1.34)
      return go(p,FORKS[job],1.42,{fire:change&&s.time>12.54})
    }
    for(const [j,q] of FORKS.entries()){
      const b=approaching(lane,j)
      if(!b)continue
      const want=j===0?Math.floor(b.town/2):b.town%2
      if(want!==lane.switches[j])tasks.push({j,q,t:(j?CROSS[1]:CROSS[0])-b.age})
    }
    tasks.sort((a,b)=>a.t-b.t)
    const job=tasks.find(q=>two?Number(q.j!==0)===p.i%2:true)
    if(!job)return go(p,p.i%2?at(0,-1.7):at(0,1.27),.5)
    return go(p,job.q,1.42,{fire:true})
  }
}
