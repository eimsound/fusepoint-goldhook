import {count,fx,go,grid,place,pose,range,shuffle,slot,walk} from '../rules.js'
import {hideSeat} from './minds.js'
import {noteHands} from './ice-help.js'
import {coverRole} from './puzzle-help.js'
import {soloPlayer} from './solo.js'
export const motifNames=['锦鲤','门神','灯笼','寿桃','折扇','喜鹊','铜钱','兔子','福字']
export const PRINT={w:4.35,d:3.25,stamp:4,block:2,review:3}
export const tile=i=>grid(i,3,3,PRINT.w,PRINT.d)
export const aimTile=p=>slot(p,3,3,PRINT.w,PRINT.d)
export const sideAt=(s,p)=>s.field.sides?.[p.i]??(p.i+s.part)%2
export const print={
  pace:.68,
  start(s){
    const f=s.field
    const solo=soloPlayer(s)
    f.sides=s.players.map(p=>solo?(s.part+Number(p!==solo))%2:(s.part+p.i)%2)
    const a=shuffle(s,range(9)).map(i=>i*2+Number(s._.rng()<.5))
    const b=a.slice(),indices=shuffle(s,range(9)).slice(0,3)
    for(const j of indices)b[j]^=1
    s._.secret={panels:[a,b],ink:[[],[]],retry:range(s.players.length,()=>0)}
    f.found=range(9,()=>false);f.visited=f.found.slice()
    f.stain=range(9,()=>0)
    for(const p of s.players)place(p,tile((4+Math.floor(p.i/2)*2)%9))
  },
  critical:(s,p)=>coverRole(s,p,q=>sideAt(s,q)===sideAt(s,p)),
  tick(s,keys,dt){
    noteHands(s,keys)
    const f=s.field,{panels,ink,retry}=s._.secret,attended=s.players.some(q=>!q.bot)
    const send=[],reports=new Map()
    for(const p of s.players){
      const c=keys[p.i],side=sideAt(s,p)
      if(c.cell!=null&&c.cell<9)place(p,tile(c.cell))
      else walk(p,c,dt,[-5.95,5.95,-4.65,4.65],7.7)
      const j=aimTile(p)
      if(f.found[j]||f.stain[j]>s.time)continue
      if(c.j)send.push({p,side,j})
      if(c.k&&(!p.auto||!attended)&&retry[p.i]<=s.time&&ink[side][j]?.end>s.time){
        if(!reports.has(j))reports.set(j,[])
        reports.get(j).push(p)
      }
    }
    // A shared find counts once. An incorrect report holds only the
    // people who made it, even when both workshops call on the same tick.
    for(const [j,callers] of reports){
      const side=sideAt(s,callers[0]),found=ink[side][j].value!==panels[side][j]
      if(found){f.found[j]=true;s.progress++}
      else f.stain[j]=s.time+PRINT.block
      for(const p of callers){
        if(!found)retry[p.i]=s.time+PRINT.review
        pose(p,'point')
      }
      fx(s,found?'join':'ink',tile(j),j,callers[0].i)
      ink[0][j]=ink[1][j]=null
    }
    // Everyone judges the rubbings visible at the start of this frame.
    // A simultaneous delivery cannot trigger an unseen hit or a penalty.
    for(const {p,side,j} of send){
      if(f.found[j]||f.stain[j]>s.time)continue
      ink[1-side][j]={value:panels[side][j],end:s.time+PRINT.stamp}
      f.visited[j]=true;pose(p,'raise')
    }
    if(count(f.found,Boolean)===3)s._.skip=true
  },
  view(s,me,v){
    if(!me){for(const p of v.players)hideSeat(p);return}
    const side=sideAt(s,me)
    v.field.retry=s._.secret.retry[me.i]
    v.field.sheet=s._.secret.panels[side]
    v.field.stamps=range(9,i=>{
      const q=s._.secret.ink[side][i]
      return q?.end>s.time?q:null
    })
    v.field.sent=range(9,i=>{
      const q=s._.secret.ink[1-side][i]
      return q?.end>s.time?q.end:0
    })
    for(const p of v.players)if(sideAt(s,p)!==side)hideSeat(p)
  },
  bot(s,p,b){
    const f=s.field
    if(s.time<2.1+p.i*.47)return {}
    const ix=range(9).filter(i=>!f.found[i]&&f.stain[i]<=s.time)
    const others=s.players.filter(q=>!q.hidden&&q.auto)
    const seat=others.indexOf(p)
    if(s.players.some(q=>!q.bot)){
      // Return a requested rubbing even when it matches. The people
      // looking at the drawings decide what to report.
      b.last??=range(9,()=>0)
      for(const i of ix)if(f.sent[i])b.last[i]=f.sent[i]
      const queue=ix.filter(i=>!f.sent[i]).sort((i,j)=>Number(!!f.stamps[j])-Number(!!f.stamps[i])||b.last[i]-b.last[j])
      const job=queue[seat]
      return job!=null?go(p,tile(job),.85,{fire:true}):{}
    }
    const check=ix.filter(i=>f.stamps[i]&&f.stamps[i].value!==f.sheet[i])
    const j=check[seat]
    if(j!=null)return go(p,tile(j),.85,{dash:true})
    if(!ix.length)return {}
    b.last??=range(9,()=>-5)
    const at=aimTile(p)
    if(p.pose==='raise')b.last[at]=s.time
    const order=ix.filter(i=>b.last[i]<s.time-3.1).sort((i,j)=>Number(f.visited[i])-Number(f.visited[j])||b.last[i]-b.last[j])
    const k=order[seat]
    if(k==null)return {}
    return go(p,tile(k),.66,{fire:true})
  }
}
