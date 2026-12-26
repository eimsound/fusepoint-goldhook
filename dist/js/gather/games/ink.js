import {at,count,distance,fx,go,grid,mod,place,pose,range,rowOf,shuffle,slot,walk} from '../rules.js'
export const INK={lock:5,wash:.68,radius:2.3,guard:3}
export const brick=n=>grid(n,3,3,5.45,4.15)
export const petalPosition=(n,i)=>{
  const q=brick(n)
  return at(q.x+Math.sin(i*Math.PI/2)*1.38,q.z-Math.cos(i*Math.PI/2)*1.38)
}
export function petalAt(p){
  const n=slot(p,3,3,5.45,4.15),q=brick(n),d=distance(p,q)
  const a=d<.34?p.a:Math.atan2(p.z-q.z,p.x-q.x)
  return {n,j:mod(Math.round(a/(Math.PI/2))+1,4),near:d<=INK.radius}
}
export function mayPaint(s,p,n,j){
  const q=s.field.bricks[n]
  return q.owner<0&&q.petals[j]<0&&count(q.petals,i=>i===p.i)<2
}
export function mayWash(s,p,n,j){
  const f=s.field,q=f.bricks[n]
  return f.cool[p.i]<=s.time&&q.owner<0&&s.players[q.petals[j]]?.team===1-p.team&&
    !f.spray.some(w=>w.n===n&&w.j===j)
}
export function guardable(s,p,n,j){
  const f=s.field,q=f.bricks[n]
  if(q.owner>=0||f.guard[p.i]>s.time||s.players[q.petals[j]]?.team!==p.team)return
  return f.spray.find(w=>w.n===n&&w.j===j&&!w.blocked&&w.at>=s.time&&s.time>w.at-INK.wash+1e-6)
}
export const ink={
  pace:.695,
  start(s){
    const f=s.field
    f.bricks=range(9,()=>({petals:[-1,-1,-1,-1],owner:-1,expires:0}))
    f.cool=s.players.map(()=>0);f.guard=f.cool.slice();f.spray=[]
    s._.secret.stroke=s.players.map(()=>-1)
    s._.secret.gold=shuffle(s,range(9))
    f.gold=s._.secret.gold[0]
    const teams=[0,0]
    for(const p of s.players)place(p,at(p.team?7.7:-7.7,rowOf(teams[p.team]++,s.players.length/2,2)),p.team?Math.PI:0)
  },
  tick(s,keys,dt){
    const f=s.field,strokes=[]
    for(const tile of f.bricks)if(tile.owner>=0&&tile.expires<=s.time){
      tile.owner=-1;tile.petals.fill(-1);delete tile.lastHand
    }
    for(const p of s.players){
      const c=keys[p.i]
      walk(p,c,dt,[-8.1,8.1,-6,6],6.8)
      const {n,j,near}=petalAt(p)
      // A held stroke can follow the painter's own water brush. Staying
      // on a painted spot never defends or reverses an opponent's wash.
      const last=s._.secret.stroke[p.i],now=4*n+j
      s._.secret.stroke[p.i]=near&&c.J?now:-1
      if(!near)continue
      const q=f.bricks[n]
      if(q.owner>=0)continue
      const defend=c.j&&guardable(s,p,n,j)
      if(defend){
        defend.blocked=true;f.guard[p.i]=s.time+INK.guard
        pose(p,'raise');fx(s,'shield',petalPosition(n,j),p.team,p.i)
      }else if(c.J&&last!==now&&mayPaint(s,p,n,j)){
        const point=petalPosition(n,j)
        strokes.push({p,n,j,q,point,d:distance(p,point)})
      }else if(c.k&&mayWash(s,p,n,j)){
        f.spray.push({n,j,who:p.i,erase:q.petals[j],at:s.time+INK.wash})
        f.cool[p.i]=s.time+3;pose(p,'shovel')
      }
      if(c.J&&f.spray.some(w=>w.n===n&&w.j===j&&w.who===p.i))s._.secret.stroke[p.i]=-1
    }
    // All washes check the petals visible at the start of the tick. The
    // closest brush wins a contested petal, with seeded lots for exact ties.
    const order=strokes.length>1?shuffle(s,strokes).sort((a,b)=>a.d-b.d):strokes
    for(const {p,n,j,q,point} of order){
      if(q.petals[j]>=0)continue
      pose(p,'paint');q.petals[j]=p.i
      if(!p.auto)q.lastHand=s.time
      fx(s,'paint',point,p.team,p.i)
      if(q.petals.every(k=>s.players[k]?.team===p.team)){
        q.owner=p.team;q.expires=s.time+INK.lock
        const value=n===f.gold?2:1;s.scores[p.team]+=value
        fx(s,'stamp',brick(n),value,p.i)
      }
    }
    f.spray=f.spray.filter(w=>{
      const q=f.bricks[w.n]
      if(w.blocked||q.owner>=0||q.petals[w.j]!==w.erase)return false
      if(s.time+dt<w.at-1e-6)return true
      q.petals[w.j]=-1;fx(s,'splash',petalPosition(w.n,w.j),0,w.who)
      return false
    })
    f.gold=s._.secret.gold[Math.min(4,Math.floor((s.time+dt+1e-6)/15))]
  },
  bot(s,p,b){
    const f=s.field,group=s.players.filter(q=>q.team===p.team),i=group.indexOf(p)
    if(s.time<1.85+.23*(i%4))return {}
    const here=petalAt(p)
    if(here.near&&guardable(s,p,here.n,here.j))return {fire:true,goal:petalPosition(here.n,here.j)}
    const options=range(4,j=>(j+i*2)%4)
    // Do not keep choosing a high-scoring brick after using both strokes.
    const playable=n=>options.some(j=>mayPaint(s,p,n,j)||mayWash(s,p,n,j))
    const support=range(9).filter(n=>{
      const tile=f.bricks[n]
      return tile.owner<0&&tile.petals.some(k=>k>=0&&s.players[k].team===p.team&&!s.players[k].bot)&&playable(n)
    }).sort((a,b)=>(f.bricks[b].lastHand||0)-(f.bricks[a].lastHand||0))[0]??-1
    const rank=n=>{
      const q=f.bricks[n],ours=count(q.petals,k=>s.players[k]?.team===p.team)
      const start=mod((p.team?8:0)+Math.floor(i/2)*3+Math.floor(s.time/6),9)
      const crowd=count(s.players,a=>a!==p&&a.team===p.team&&distance(a,brick(n))<2.66)
      return (n===support?5.5:0)+ours*2+(n===f.gold?1.45:0)+(n===start?3.6:0)-distance(p,brick(n))*.09-Math.max(0,crowd-1)*4
    }
    if(b.n==null||f.bricks[b.n].owner>=0||s.time>b.until||support>=0&&support!==b.n&&i<2){
      const pick=range(9).filter(playable).sort((a,b)=>rank(b)-rank(a))[0]
      b.n=pick;b.until=s.time+4.25
    }
    if(b.n==null)return {}
    const paint=options.find(j=>mayPaint(s,p,b.n,j))
    const wash=options.find(j=>mayWash(s,p,b.n,j))
    const j=paint??wash
    if(j==null){b.n=null;return {}}
    const goal=petalPosition(b.n,j)
    return go(p,goal,.48,{fire:paint!=null,dash:paint==null&&f.cool[p.i]<=s.time})
  }
}
