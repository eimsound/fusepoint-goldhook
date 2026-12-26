import {count,fx,go,grid,place,pose,range,shuffle,slot,walk} from '../rules.js'
import {hideSeat} from './minds.js'
export const motifNames=['锦鲤','门神','灯笼','寿桃','折扇','喜鹊','铜钱','兔子','福字']
export const tile=i=>grid(i,3,3,4.35,3.25)
export const aimTile=p=>slot(p,3,3,4.35,3.25)
export const sideAt=(s,p)=>(p.i+s.part)%2
export const print={
  pace:.68,
  start(s){
    const f=s.field
    const a=shuffle(s,range(9)).map(i=>i*2+Number(s._.rng()<.5))
    const b=a.slice(),indices=shuffle(s,range(9)).slice(0,3)
    for(const j of indices)b[j]^=1
    s._.secret={panels:[a,b],ink:[[],[]]}
    f.found=range(9,()=>false);f.visited=f.found.slice()
    f.stain=range(9,()=>0)
    for(const p of s.players)place(p,tile((4+Math.floor(p.i/2)*2)%9))
  },
  critical:(s,p)=>s.players.length<=3&&s.players.filter(q=>sideAt(s,q)===sideAt(s,p)).length===1,
  tick(s,keys,dt){
    const f=s.field,{panels,ink}=s._.secret
    for(const p of s.players){
      const c=keys[p.i],side=sideAt(s,p)
      if(c.cell!=null&&c.cell<9)place(p,tile(c.cell))
      else walk(p,c,dt,[-5.95,5.95,-4.65,4.65],7.7)
      const j=aimTile(p)
      if(f.found[j]||f.stain[j]>s.time)continue
      if(c.j){
        ink[1-side][j]={value:panels[side][j],end:s.time+4};f.visited[j]=true;pose(p,'raise')
      }
      if(c.k&&ink[side][j]?.end>s.time){
        if(ink[side][j].value!==panels[side][j]){
          f.found[j]=true;s.progress++
          fx(s,'join',tile(j),j,p.i)
        }else{
          f.stain[j]=s.time+2;fx(s,'ink',tile(j),j,p.i)
        }
        ink[0][j]=ink[1][j]=null;pose(p,'point')
      }
    }
    if(count(f.found,Boolean)===3)s._.skip=true
  },
  view(s,me,v){
    if(!me){for(const p of v.players)hideSeat(p);return}
    const side=sideAt(s,me)
    v.field.sheet=s._.secret.panels[side]
    v.field.stamps=range(9,i=>{
      const q=s._.secret.ink[side][i]
      return q?.end>s.time?q:null
    })
    for(const p of v.players)if(sideAt(s,p)!==side)hideSeat(p)
  },
  bot(s,p,b){
    const f=s.field
    if(s.time<2.1+p.i*.47)return {}
    const ix=range(9).filter(i=>!f.found[i]&&f.stain[i]<=s.time)
    const others=s.players.filter(q=>!q.hidden&&q.auto)
    const seat=others.indexOf(p)
    const check=ix.filter(i=>f.stamps[i]&&f.stamps[i].value!==f.sheet[i])
    const j=check[seat]
    if(j!=null)return go(p,tile(j),.85,{dash:true})
    if(!ix.length)return {}
    b.last??=range(9,()=>-5)
    const at=aimTile(p)
    if(p.pose==='raise')b.last[at]=s.time
    const order=ix.filter(i=>b.last[i]<s.time-3.1).sort((i,j)=>Number(f.visited[i])-Number(f.visited[j])||b.last[i]-b.last[j])
    // A human already comparing this tile should get a moment to react.
    const humans=s.players.filter(a=>!a.hidden&&!a.auto)
    const k=order.filter(i=>!humans.some(q=>aimTile(q)===i)||s.time>13)[seat]
    if(k==null)return {}
    return go(p,tile(k),.66,{fire:true})
  }
}
