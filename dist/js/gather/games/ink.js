import {at,count,distance,fx,go,grid,mod,place,pose,range,rowOf,shuffle,slot,walk} from '../rules.js'
export const brick=n=>grid(n,3,3,5.45,4.15)
export const petalPosition=(n,i)=>{
  const q=brick(n)
  return at(q.x+Math.sin(i*Math.PI/2)*1.38,q.z-Math.cos(i*Math.PI/2)*1.38)
}
export function petalAt(p){
  const n=slot(p,3,3,5.45,4.15),q=brick(n),d=distance(p,q)
  const a=d<.34?p.a:Math.atan2(p.z-q.z,p.x-q.x)
  return {n,j:mod(Math.round(a/(Math.PI/2))+1,4),near:d<=2.3}
}
export function mayPaint(s,p,n,j){
  const q=s.field.bricks[n]
  return q.owner<0&&q.petals[j]<0&&count(q.petals,i=>i===p.i)<2
}
export const ink={
  pace:.695,
  start(s){
    const f=s.field
    f.bricks=range(9,()=>({petals:[-1,-1,-1,-1],owner:-1,expires:0}))
    f.cool=s.players.map(()=>0);f.spray=[]
    s._.secret.gold=shuffle(s,range(9))
    f.gold=s._.secret.gold[0]
    const teams=[0,0]
    for(const p of s.players)place(p,at(p.team?7.7:-7.7,rowOf(teams[p.team]++,s.players.length/2,2)),p.team?Math.PI:0)
  },
  tick(s,keys,dt){
    const f=s.field
    f.gold=s._.secret.gold[Math.min(4,Math.floor(s.time/15))]
    for(const tile of f.bricks)if(tile.owner>=0&&tile.expires<=s.time){
      tile.owner=-1;tile.petals.fill(-1)
    }
    for(const p of s.players){
      const c=keys[p.i]
      walk(p,c,dt,[-8.1,8.1,-6,6],6.8)
      const {n,j,near}=petalAt(p)
      if(!near)continue
      const q=f.bricks[n]
      if(q.owner>=0)continue
      if(c.j&&mayPaint(s,p,n,j)){
        pose(p,'paint');q.petals[j]=p.i;fx(s,'paint',petalPosition(n,j),p.team,p.i)
        if(q.petals.every(k=>s.players[k]?.team===p.team)){
          q.owner=p.team;q.expires=s.time+5
          const value=n===f.gold?2:1;s.scores[p.team]+=value
          fx(s,'stamp',brick(n),value,p.i)
        }
      }else if(c.k&&f.cool[p.i]<=s.time&&q.petals[j]>=0&&s.players[q.petals[j]].team!==p.team){
        f.spray.push({n,j,who:p.i,erase:q.petals[j],at:s.time+.43})
        f.cool[p.i]=s.time+3;pose(p,'shovel')
      }
    }
    f.spray=f.spray.filter(w=>{
      if(s.time<w.at)return true
      const q=f.bricks[w.n]
      if(q.owner<0&&q.petals[w.j]===w.erase){
        q.petals[w.j]=-1;fx(s,'splash',petalPosition(w.n,w.j),0,w.who)
      }
      return false
    })
  },
  bot(s,p,b){
    const f=s.field,group=s.players.filter(q=>q.team===p.team),i=group.indexOf(p)
    if(s.time<.55+.165*(i%4))return {}
    const support=f.bricks.findIndex(tile=>tile.owner<0&&tile.petals.some(k=>k>=0&&s.players[k].team===p.team&&!s.players[k].bot)&&
      count(tile.petals,k=>k===p.i)<2)
    const rank=n=>{
      const q=f.bricks[n],ours=count(q.petals,k=>s.players[k]?.team===p.team)
      const start=mod((p.team?8:0)+Math.floor(i/2)*3+Math.floor(s.time/6),9)
      const crowd=count(s.players,a=>a!==p&&a.team===p.team&&distance(a,brick(n))<2.66)
      return (n===support?5.5:0)+ours*2+(n===f.gold?1.45:0)+(n===start?3.6:0)-distance(p,brick(n))*.09-Math.max(0,crowd-1)*4
    }
    if(b.n==null||f.bricks[b.n].owner>=0||s.time>b.until||support>=0&&support!==b.n&&i<2){
      const pick=range(9).filter(n=>f.bricks[n].owner<0).sort((a,b)=>rank(b)-rank(a))[0]
      b.n=pick;b.until=s.time+4.25
    }
    if(b.n==null)return {}
    const q=f.bricks[b.n],options=range(4,j=>(j+i*2)%4)
    const paint=options.find(j=>mayPaint(s,p,b.n,j))
    const wash=options.find(j=>q.petals[j]>=0&&s.players[q.petals[j]].team!==p.team)
    const j=paint??wash
    if(j==null){b.n=null;return {}}
    const goal=petalPosition(b.n,j)
    return go(p,goal,.48,{fire:paint!=null,dash:paint==null&&f.cool[p.i]<=s.time})
  }
}
