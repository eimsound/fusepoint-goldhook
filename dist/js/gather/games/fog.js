import {at,count,fx,go,grid,near,pick,place,pose,range,slot,walk} from '../rules.js'
import {hideSeat} from './minds.js'
import {noteHands,teammatePlaying} from './ice-help.js'
import {soloPlayer} from './solo.js'

export const MAZE={w:9,h:7,step:1.9}
export const cellPos=n=>grid(n,9,7,MAZE.step,MAZE.step)
export const cellOf=p=>slot(p,9,7,MAZE.step,MAZE.step)
export const sight=s=>s.left<=5+1e-6||s.time>=20?3:2
export const tilesAway=(a,b)=>Math.max(Math.abs(a%9-b%9),Math.abs(Math.floor(a/9)-Math.floor(b/9)))
export function flagReach(s,n){
  const f=s.field
  return !f.guided||s.players.some(p=>p.i!==f.guide&&!f.arrived[p.i]&&tilesAway(cellOf(p),n)<=sight(s))
}
export function neighbours(i){
  return [i+1,i-9,i-1,i+9].filter(j=>j>=0&&j<63&&tilesAway(i,j)===1)
}
// Alternating bends guarantee an open route. A cross-street around each
// corner is optional. At least one tempting shortcut contains a pit.
export function makeMap(s){
  const tiles=range(63,()=>1),flip=s._.rng()<.5,turn=s._.rng()<.5
  const idx=(x,z)=>(flip?6-z:z)*9+(turn?8-x:x)
  const carve=(x,z)=>tiles[idx(x,z)]=0
  const street=pick(s,[2,3,4])
  const start=idx(0,street),exit=idx(8,street)
  for(let i=0;i<9;i++)carve(i,street)
  for(const [lo,hi,dz] of [[0,4,-1],[4,8,1]]){
    const a=lo+pick(s,[0,1]),b=hi-pick(s,[0,1]),z=street+dz*2
    for(let i=a;i<=b;i++)carve(i,z)
    carve(a,z-dz);carve(b,z-dz)
    for(let j=0;j<5;j++)carve(pick(s,[lo,lo+1,hi-1,hi]),pick(s,[0,6,street-dz]))
    tiles[idx(lo+2,street)]=2
  }
  tiles[exit]=3
  return {tiles,start,exit}
}
export function path(tiles,from,to){
  if(from===to)return [from]
  const parent=new Map([[from,-1]]),pending=[from]
  for(const u of pending){
    for(const v of neighbours(u)){
      if(parent.has(v)||tiles[v]!==0&&tiles[v]!==3)continue
      parent.set(v,u)
      if(v===to){
        const out=[v]
        while(out[0]!==from)out.unshift(parent.get(out[0]))
        return out
      }
      pending.push(v)
    }
  }
  return []
}
const safe=tile=>tile===0||tile===3
export function flagPit(s,p){
  const i=cellOf(p)
  return near(s.field.tiles.map((v,j)=>v===2&&!s.field.danger.includes(j)&&tilesAway(i,j)<=sight(s)?{...cellPos(j),n:j}:null),p)
}
const box=[-8,8,-6.1,6.1]
function move(p,c,tiles,dt){
  const free=(x,z)=>[-.27,.27].every(a=>[-.27,.27].every(b=>tiles[cellOf(at(x+a,z+b))]!==1))
  const {x,z}=p
  walk(p,c,dt,box,6.7)
  if(!free(p.x,z))p.x=x
  if(!free(p.x,p.z))p.z=z
}
export const fog={
  start(s){
    const f=s.field,n=s.players.length,solo=soloPlayer(s)
    f.guide=solo&&s.part%2?solo.i:solo?s.players.find(p=>p!==solo).i:(s.part-1)%n
    f.guided=solo?.i===f.guide
    f.need=Math.ceil((n-1)*.8)
    f.revision=0;f.flags=[];f.danger=[];f.arrived=range(n,()=>false);f.calls=[]
    const map=makeMap(s);s._.secret=map
    s._.secret.stun=range(n,()=>0)
    // A safe flag becomes a checkpoint only after a scout has approached it.
    // A guide cannot plant a flag at the exit as a teleport out of a pit.
    s._.secret.scouted=new Set([map.start,...neighbours(map.start)])
    f.checkpoints=[];f.lastCall=null
    s.players.forEach(p=>place(p,cellPos(map.start)))
  },
  critical:(s,p)=>!s.field.arrived[p.i]&&teammatePlaying(s,p),
  tick(s,keys,dt){
    noteHands(s,keys)
    const f=s.field,{tiles,start,stun,scouted}=s._.secret
    const operators=s.players.filter(q=>!q.bot&&!q.auto)
    const waiting=!s._.secret.departed&&s.players.some(q=>!q.bot)
    // A tower with no other active operator still has to lead the walk.
    // A room of empty scout seats should work like solo practice.
    f.guided=operators.length===1&&operators[0].i===f.guide
    f.escort=operators.length===1&&!f.guided?operators[0].i:-1
    f.calls=f.calls.filter(q=>q.until>s.time)
    for(const p of s.players){
      const i=p.i,c=keys[i]
      if(i===f.guide){
        // A guide moves a cursor, not a walking pawn.
        if(c.cell!=null&&c.cell<63)place(p,cellPos(c.cell))
        else walk(p,c,dt,box,11)
        const n=cellOf(p)
        if(c.j&&tiles[n]!==1&&!f.danger.includes(n)&&flagReach(s,n)){
          if(!p.auto&&n!==start)s._.secret.departed=true
          f.flags=f.flags.filter(j=>j!==n);f.flags.push(n)
          if(f.flags.length>4)f.flags.shift()
          f.revision++
          fx(s,'flag',cellPos(n),n,i)
        }
        if(c.k&&f.flags.length){f.flags.pop();f.revision++}
        continue
      }
      if(stun[i]>s.time)continue
      if(c.j){
        const q=flagPit({...s,field:{...f,tiles}},p)
        if(q){
          if(!p.auto)s._.secret.departed=true
          f.danger.push(q.n);fx(s,'warn',q,q.n,i);pose(p,'point')
          if(f.flags.includes(q.n)){f.flags=f.flags.filter(n=>n!==q.n);f.revision++}
        }
      }
      if(c.k){
        if(!p.auto)s._.secret.departed=true
        f.calls=f.calls.filter(q=>q.i!==i)
        f.calls.push({i,n:cellOf(p),until:s.time+2.3});pose(p,'wave')
      }
      // At a large table the helpers alone can make up the arrival quota.
      // They can warn about pits while the crew is choosing its first move.
      if(f.arrived[i]||waiting&&p.auto)continue
      move(p,c,tiles,dt)
      const n=cellOf(p)
      if(!p.auto&&n!==start)s._.secret.departed=true
      if(tiles[n]===2){
        // An unreported pit never appears on the tower map. A flag on it
        // cannot become a checkpoint, even if the guide guessed wrong.
        const checkpoint=near(f.flags.filter(j=>scouted.has(j)&&safe(tiles[j])).map(cellPos),p)
        place(p,checkpoint||cellPos(start))
        stun[i]=s.time+.55;pose(p,'dizzy',.55)
      }else{
        scouted.add(n)
        for(const j of neighbours(n))scouted.add(j)
        if(tiles[n]===3){
          f.arrived[i]=true;pose(p,'cheer',2)
        }
      }
    }
    // Show proximity, not the safety of an unexamined tile. A sign is
    // the only way a scout can reveal an unseen pit to the tower.
    f.checkpoints=f.flags.filter(n=>scouted.has(n))
    const arrived=count(f.arrived,Boolean)
    if(arrived>=f.need)f.lastCall??=s.time+2
    if(arrived===s.players.length-1||f.lastCall!=null&&s.time>=f.lastCall)s._.skip=true
  },
  end:s=>count(s.field.arrived,Boolean)>=s.field.need,
  view(s,me,v){
    const guide=me&&me.i===s.field.guide,center=me?cellOf(me):-100,reach=sight(s)
    v.field.tiles=s._.secret.tiles.map((n,i)=>guide?(n===2&&!s.field.danger.includes(i)?0:n):
      me&&tilesAway(center,i)<=reach?n:-1)
    for(const p of v.players){
      if(p.i===me?.i)continue
      if(!guide&&(p.i===s.field.guide||!me||tilesAway(cellOf(p),center)>reach))hideSeat(p)
      else delete p.intent
    }
  },
  bot(s,p,b){
    const f=s.field,cell=cellOf(p)
    if(p.i===f.guide){
      const exit=f.tiles.indexOf(3)
      const routes=s.players.filter(q=>q!==p&&!f.arrived[q.i]).map(q=>path(f.tiles,cellOf(q),exit))
      const route=routes.sort((a,b)=>b.length-a.length)[0]
      if(!route?.length)return {}
      const bend=route.findIndex((k,i)=>i>0&&i<route.length-1&&route[i+1]-k!==k-route[i-1])
      if(b.revision!==f.revision){b.to=null;b.revision=f.revision}
      // The walking view only spans two cells until the fog lifts. Keep
      // each instruction inside it and replan after a reported shortcut.
      if(!route.includes(b.to))b.to=route[Math.min(sight(s),bend>0?bend:route.length-1)]
      if(b.to===f.flags.at(-1)){b.to=null;return {}}
      return go(p,cellPos(b.to),.38,{fire:true})
    }
    if(f.arrived[p.i])return {}
    const pit=flagPit(s,p)
    if(pit)return {goal:pit,fire:true}
    // Explore only seen tiles. A new flag re-routes the walkers, even if
    // it sends them back to a previously visited intersection.
    b.tiles??=range(63,()=>-1);b.visits??=range(63,()=>0)
    f.tiles.forEach((v,i)=>{if(v>=0)b.tiles[i]=v})
    b.visits[cell]++
    const target=b.tiles.indexOf(3)
    if(cell===f.flags.at(-1))b.passed=f.revision
    const flag=b.passed===f.revision?null:f.flags.at(-1)
    const solo=f.escort>=0?s.players[f.escort]:soloPlayer(s)
    // Scouts can navigate lighted streets. Without a guide's next signal
    // they report a pit and wait instead of solving an unexplored map.
    if(f.guided&&target<0&&flag==null)return go(p,cellPos(cell))
    const caller=f.calls.findLast(c=>c.i!==p.i)
    // Stay at a live rendezvous. A zero-length route means we got there,
    // not that the caller is unreachable and exploration should resume.
    if(target<0&&caller?.n===cell)return go(p,cellPos(cell))
    let route=path(b.tiles,cell,target>=0?target:caller?.n??flag)
    if(route.length<2&&flag!=null)route=path(b.tiles,cell,flag)
    let to=route[1]
    if(f.guided&&to==null)return {}
    if(to==null){
      const frontier=range(63).filter(j=>safe(b.tiles[j])&&neighbours(j).some(k=>b.tiles[k]<0))
      let best=Infinity
      for(const j of frontier){
        const route=path(b.tiles,cell,j)
        if(route.length<2)continue
        const v=route.length+(flag!=null?tilesAway(j,flag)*1.8:0)+b.visits[j]*.6
        if(v<best){best=v;to=route[1]}
      }
    }
    if(to==null)return {}
    const center=cellPos(cell),goal=cellPos(to)
    if(solo&&solo.i!==f.guide&&!f.arrived[solo.i]&&(solo.hidden||tilesAway(to,cellOf(solo))>2))return {}
    if(Math.abs(goal.x-p.x)>.72&&Math.abs(goal.z-p.z)>.72)return go(p,center)
    return go(p,goal)
  }
}
