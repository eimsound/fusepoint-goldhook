import {at,clamp,count,distance,fx,go,mix,near,pick,place,pose,range,rowOf,separate,shuffle,tap,ticked,walk} from '../rules.js'

export const PHOTO_BOX=[-9,9,-5.4,5.3]
export function assignFrames(players,frames){
  const edges=[]
  for(const p of players)for(const [i,q] of frames.entries()){
    const d=distance(p,q)
    if(d<1.15)edges.push({seat:p.i,i,d})
  }
  // A footprint cannot count twice, even on the exact seam of two frames.
  const owners=frames.map(()=>-1)
  for(const {seat,i} of edges.sort((a,b)=>a.d-b.d)){
    if(owners[i]<0&&!owners.includes(seat))owners[i]=seat
  }
  return owners
}
export const correctFrames=(f)=>count(f.frames,(q,i)=>f.owners[i]>=0&&f.crouch[f.owners[i]]===q.low)
function targets(s){
  const f=s.field,open=f.frames.map((q,i)=>({...q,i})).filter(q=>f.owners[q.i]<0)
  const seats=s.players.filter(p=>!f.owners.includes(p.i)),answer=[]
  // Reserve distinct slots for helpers. Humans have priority as soon as
  // they step inside a silhouette.
  for(const p of seats.filter(p=>p.auto)){
    const q=near(open,p)
    if(q){answer[p.i]=q;open.splice(open.indexOf(q),1)}
  }
  return answer
}
export const album={
  pace:.65,
  start(s){
    const f=s.field,n=s.players.length,top=n<=4?n:Math.ceil(n/2)
    s.album??=[]
    f.need=Math.ceil(n*.8)
    const spots=shuffle(s,range(n))
    f.frames=range(n,i=>{
      const j=spots[i],back=j<top,k=back?top:n-top
      const home=rowOf(back?j:j-top,k,Math.min(4.2,12.8/Math.max(1,k-1)))
      return {x:home,home,z:n<=4?-.4:back?-2.1:1.85,low:pick(s,[true,false]),slide:0}
    })
    f.frames[0].low=false;f.frames[n-1].low=true
    const order=[...f.frames].sort((a,b)=>a.x-b.x||a.z-b.z)
    order[0].slide=-1.8;order[n-1].slide=1.8
    f.crouch=range(n,()=>false)
    if(s.part===1)s.players.forEach((p,i)=>place(p,at(rowOf(i,n,Math.min(2.5,15/n)),4.45),-Math.PI/2))
    f.owners=assignFrames(s.players,f.frames)
    f.wave=null
    if(s.part===5)f.photographer={x:0,z:7.5,target:n<=4?2.24:-.2}
  },
  tick(s,cmds,dt){
    const f=s.field,t=s.time+dt,k=clamp((t-9)/1.1)
    for(const q of f.frames)q.x=q.home+q.slide*k*k*(3-2*k)
    if(f.photographer){
      const u=clamp((t-8)/2.5)
      f.photographer.x=Math.sin(u*Math.PI)*1.3
      f.photographer.z=mix(7.5,f.photographer.target,u)
    }
    for(const p of s.players){
      const c=cmds[p.i]
      walk(p,c,dt,PHOTO_BOX,6.6)
      if(c.j){
        f.crouch[p.i]=!f.crouch[p.i]
        fx(s,'step',p,Number(f.crouch[p.i]),p.i)
      }
      if(c.k){
        const q=near(f.frames,p,Infinity,q=>f.owners[f.frames.indexOf(q)]<0)
        if(q){f.wave={index:f.frames.indexOf(q),until:t+1.5};fx(s,'call',q,0,p.i)}
        pose(p,'wave')
      }
      if(!c.move)p.a=Math.PI/2
      if(f.photographer&&distance(p,f.photographer)<1.25){
        const d=Math.max(.05,distance(p,f.photographer))
        p.x=clamp(p.x+(p.x-f.photographer.x||.2)*dt*7/d,-9,9)
        p.z=clamp(p.z+(p.z-f.photographer.z)*dt*7/d,-5.4,5.3)
      }
    }
    separate(s.players,.88,PHOTO_BOX,.28)
    f.owners=assignFrames(s.players,f.frames)
    if(f.wave?.until<t)f.wave=null
    if(ticked(s.time,dt,9))fx(s,'slide',f.frames.find(q=>q.slide>0))
  },
  end(s){
    const f=s.field,n=correctFrames(f),ok=n>=f.need
    const seated=s.players.map(p=>[+p.x.toFixed(1),+p.z.toFixed(1),+f.crouch[p.i],+p.a.toFixed(1)])
    s.album.push({n,ok,seated})
    return ok
  },
  bot(s,p,b){
    const f=s.field,i=f.owners.indexOf(p.i),q=i<0?targets(s)[p.i]:f.frames[i]
    if(!q||s.time<.82+.135*p.i)return {}
    const group=s.players.filter(a=>a.auto)
    const missing=Math.max(0,group.length-f.need+1)
    // One or two shy relatives wait for the wave in a bot-heavy session.
    // The threshold must never require the caller to wave at two at once.
    const shy=group.length<s.players.length&&s.part!==1&&
      ((group.indexOf(p)+s.part)%group.length)<missing
    if(f.wave?.index===f.frames.findIndex(a=>a.home===q.home&&a.z===q.z))b.called=true
    if(shy&&!b.called){
      // The shy relative walks to the apron first, so a late wave can
      // actually save the photograph. Reserve one empty pose for a guest.
      const wait=s.part%2===0?11.53:8.45
      if(s.time<wait)return go(p,at(q.x,q.z+(q.z<0?-1.72:1.72)),.39)
    }
    return go(p,q,.25,q.low!==f.crouch[p.i]?tap(q):{})
  }
}
