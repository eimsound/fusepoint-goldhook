import {at,count,fx,go,grid,place,pose,range,slot,walk} from '../rules.js'
import {hideSeat} from './minds.js'
import {soloPlayer} from './solo.js'

export const PLANK={w:2.55,d:2.6,night:9,opening:3}
export const boardPos=i=>grid(i,5,3,PLANK.w,PLANK.d)
export const selected=p=>slot(p,5,3,PLANK.w,PLANK.d)
export function adjacent(i){
  return [i%5!==4?i+1:-1,i<10?i+5:-1,i%5?i-1:-1,i>=5?i-5:-1].filter(k=>k>=0)
}
export function reachBridge(board){
  const open=[0,5,10].filter(i=>board[i]),seen=new Set(open)
  let furthest=0
  for(const i of open){
    furthest=Math.max(furthest,1+i%5)
    for(const j of adjacent(i))if(board[j]&&!seen.has(j)){seen.add(j);open.push(j)}
  }
  return {seen,furthest}
}
export function buildable(board,i,remove=-1){
  if(board[i]||i<0||i>=board.length)return false
  const before=reachBridge(board),base=board.slice()
  if(remove>=0)base[remove]=0
  const rooted=remove>=0?reachBridge(base):before
  if(i%5!==0&&!adjacent(i).some(j=>rooted.seen.has(j)))return false
  if(remove<0)return true
  // Moving one's plank cannot strand the rest of a connected bridge.
  base[i]=1
  const after=reachBridge(base)
  for(const j of before.seen)if(j!==remove&&!after.seen.has(j))return false
  return true
}
export function loadBearing(board,i){
  if(!board[i]||reachBridge(board).furthest<5)return false
  const test=board.slice()
  test[i]=0
  return reachBridge(test).furthest<5
}
export const saboteur=(s,p)=>s.field.captains[p.team]===p.i
export function protection(s,team){
  const f=s.field,n=range(15,()=>0)
  for(const p of s.players)if(p.team===team&&!saboteur(s,p)&&f.vote[p.i]>=0)n[f.vote[p.i]]++
  return range(15).filter(i=>n[i]>0&&f.board[team][i]).sort((a,b)=>n[b]-n[a]||b%5-a%5||a-b)[0]??-1
}
function found(f,team,row){
  f.board[team][5*row]=f.board[team][5*row+1]=1
  f.begun[team]=true
}
export const bridge={
  start(s){
    const f=s.field
    f.board=s.river??=range(2,()=>range(15,()=>0))
    f.vote=s.players.map(()=>-1);f.placed=f.vote.slice()
    f.captains=range(2,j=>s.players.filter(p=>p.team===j)[(s.part-1)%(s.players.length/2)].i)
    f.night=false;f.begun=[s.part>1,s.part>1]
    for(const p of s.players)place(p,boardPos(s.part===1?5:7))
  },
  critical:(s,p)=>!soloPlayer(s)&&s.field.night&&saboteur(s,p)&&s.field.vote[p.i]<0,
  tick(s,keys,dt){
    const f=s.field
    if(!f.night&&s.time>=PLANK.night-1e-6){
      f.night=true
      for(const p of s.players)place(p,boardPos(7))
      fx(s,'turn',at(0,0))
    }
    for(const p of s.players){
      const i=p.i,c=keys[i],team=p.team,own=f.board[team]
      if(c.cell!=null&&c.cell<15)place(p,boardPos(c.cell))
      else walk(p,c,dt,[-5.9,5.9,-3.5,3.5],7.65)
      const tile=selected(p)
      if(!f.begun[team]){
        if(c.j||s.time>=PLANK.opening-1e-6)found(f,team,Math.floor(tile/5))
        continue
      }
      if(!f.night){
        const prev=f.placed[i]
        if((prev<0&&c.j||prev>=0&&c.k)&&buildable(own,tile,prev)){
          if(prev>=0)own[prev]=0
          f.placed[i]=tile;own[tile]=1
          fx(s,'build',boardPos(tile),tile,i);pose(p,'bend')
        }
      }else{
        const aim=saboteur(s,p)?1-team:team
        if((c.j&&f.vote[i]<0||c.k&&f.vote[i]>=0)&&f.board[aim][tile])f.vote[i]=tile
      }
    }
  },
  end(s){
    const f=s.field,defence=range(2,i=>protection(s,i))
    const struck=range(2,i=>f.vote[f.captains[1-i]])
    const passed=range(2,i=>{
      const j=struck[i]
      if(j!==-1&&j!==defence[i])f.board[i][j]=0
      const ok=reachBridge(f.board[i]).furthest===5
      if(ok)s.scores[i]++
      return ok
    })
    s.reveal={defence,struck,passed}
  },
  tiebreak:s=>Math.sign(reachBridge(s.river[0]).furthest-reachBridge(s.river[1]).furthest),
  view(s,me,v){
    v.field.vote=s.field.vote.map((value,i)=>s.players[i].team===me?.team?value:-1)
    for(const p of v.players){
      if(!me||p.team!==me.team)hideSeat(p)
    }
  },
  bot(s,p){
    const f=s.field,t=p.team
    const team=s.players.filter(q=>q.team===t),j=team.indexOf(p)
    if(!f.begun[t]){
      if(team.some(q=>!q.bot))return {}
      return go(p,boardPos([5,0][t]),.4,{fire:true})
    }
    if(!f.night){
      if(s.part===1&&s.time<PLANK.opening+.2+j*.32)return {}
      if(f.placed[p.i]>=0)return go(p,boardPos(f.placed[p.i]),.38)
      const b=f.board[t],todo=range(15).filter(i=>buildable(b,i))
      const score=i=>{
        const test=b.slice();test[i]=1
        return reachBridge(test).furthest*8+count(adjacent(i),k=>b[k])*2+i%5
      }
      const ordered=todo.sort((a,b)=>score(b)-score(a)||a-b)
      const nth=(j+s.part+p.i)%5===0&&team.length>2?1:0
      const i=ordered[nth]??ordered[0]
      if(i==null)return {}
      if(s.time<1.15+j*.73)return {}
      return go(p,boardPos(i),.58,{fire:true})
    }
    if(f.vote[p.i]>=0||s.time<9.55+j*.24)return {}
    const demolish=saboteur(s,p),board=f.board[demolish?1-t:t]
    const options=range(15).filter(i=>board[i])
    const rank=i=>{
      const test=board.slice();test[i]=0
      const end=reachBridge(test).furthest
      return end*3+(demolish?(i*5+s.part+p.i)%9:(i+s.part+j)%3)
    }
    const cell=options.sort((a,b)=>rank(a)-rank(b)||b%5-a%5||a-b)[0]
    if(cell==null)return {}
    return go(p,boardPos(cell),.6,{fire:true})
  }
}
