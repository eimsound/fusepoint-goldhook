import {circle,fx,mod,pick,place,pose,range,shuffle} from '../rules.js'

export function seating(i,n){return circle(i,n,n<6?4.2:5.65,n<6?3.3:4.05)}
export function inversions(f){
  const a=f.order
  return a.slice(0,-1).flatMap((i,j)=>f.number[i]>f.number[a[j+1]]?[[i,a[j+1]]]:[])
}
function transpose(a,i,j){[a[i],a[j]]=[a[j],a[i]]}
export function chair(f,i,dir){return f.order[mod(f.order.indexOf(i)+dir,f.order.length)]}
export const seats={
  start(s){
    const f=s.field,n=s.players.length
    f.number=shuffle(s,range(n,i=>i+1))
    f.order=range(n,i=>f.number.indexOf(i+1))
    for(let i=0;i<Math.min(3,s.part+1);i++){
      const first=Math.floor(s._.rng()*2)
      for(let j=first;j<n-1;j+=2)if(s._.rng()<.8)transpose(f.order,j,j+1)
    }
    if(!inversions(f).length){
      // Undoing the last matching is always a legal one-round shuffle.
      const a=Math.floor(s._.rng()*(n-1))
      transpose(f.order,a,a+1)
    }
    f.order.forEach((id,j)=>{
      const q=seating(j,n)
      place(s.players[id],q,Math.atan2(-q.z,-q.x))
    })
    f.request=range(n,()=>null);f.chef=null;f.switched=s.part<3
    f.hint=null;s._.secret.since=0
  },
  critical:(s,p)=>s.field.hint?.includes(p.i),
  tick(s,keys,dt){
    const f=s.field,n=s.players.length,t=s.time+dt
    if(!f.switched&&t>=6.25&&!f.chef){
      const a=pick(s,range(n-1,i=>i+1))
      f.chef=[f.number.indexOf(a),f.number.indexOf(a+1)]
    }
    if(f.chef&&t>=7.5){
      const [a,b]=f.chef
      transpose(f.number,a,b);f.chef=null;f.switched=true
      fx(s,'turn',s.players[a],a,b)
      f.request.fill(null);s._.secret.since=t
    }
    for(const p of s.players){
      const i=p.i,k=keys[i]
      if(f.request[i]?.until<t)f.request[i]=null
      if(k.j||k.k){f.request[i]={to:chair(f,i,k.j?-1:1),until:t+2};pose(p,'wave')}
    }
    const done=new Set()
    for(let a=0;a<n;a++){
      const b=f.request[a]?.to
      if(b==null||f.request[b]?.to!==a||done.has(a)||done.has(b))continue
      if(chair(f,a,1)!==b&&chair(f,a,-1)!==b)continue
      transpose(f.order,f.order.indexOf(a),f.order.indexOf(b))
      done.add(a);done.add(b)
      fx(s,'swap',s.players[a],b,a)
      s._.secret.since=t
    }
    if(done.size){
      f.request.forEach((r,i)=>{if(done.has(i)||done.has(r?.to))f.request[i]=null})
      f.order.forEach((id,j)=>{const q=seating(j,n);place(s.players[id],q,Math.atan2(-q.z,-q.x))})
    }
    const pairs=inversions(f)
    f.hint=pairs.length&&t-s._.secret.since>=5?pairs[0]:null
    f.sorted=!pairs.length
    if(f.sorted&&f.switched&&t>1.5)s._.skip=true
  },
  end:s=>!inversions(s.field).length,
  bot(s,p){
    const f=s.field
    if(f.request[p.i]||s.time<.65||f.chef?.includes(p.i))return {}
    // Disjoint swaps proceed in parallel. If two neighbours ask for the
    // same seat, honour a waiting human before starting a new move.
    const pairs=inversions(f)
    const ask=pairs.find(pair=>pair.includes(p.i)&&pair.some(j=>f.request[j]?.to===p.i))
    let pair=ask
    if(!pair){
      const used=new Set()
      for(const [a,b] of pairs){
        if(used.has(a)||used.has(b))continue
        used.add(a);used.add(b)
        if(a===p.i||b===p.i){pair=[a,b];break}
      }
    }
    if(!pair)return {}
    const left=pair[1]===p.i
    return {fire:left,dash:!left,goal:s.players[pair[+!left]]}
  }
}
