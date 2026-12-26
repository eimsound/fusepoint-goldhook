import {teammatePlaying,noteHands} from './ice-help.js'
import {soloPlayer} from './solo.js'
import {at,clamp,count,distance,fx,go,mix,near,pick,place,pose,range,rowOf,separate,shuffle,tap,ticked,walk} from '../rules.js'

export const PHOTO_REACH=1.15,PHOTOGRAPHER=1.25
export const PHOTO_BOX=[-9,9,-5.4,5.3]
export function assignFrames(players,frames,previous=[]){
  const edges=[]
  for(const p of players)for(const [i,q] of frames.entries()){
    const d=distance(p,q)
    if(d<PHOTO_REACH)edges.push({seat:p.i,i,d,helper:!!(p.bot||p.auto),owner:previous[i]===p.i})
  }
  // A footprint cannot count twice, even on the exact seam of two frames.
  const owners=frames.map(()=>-1)
  for(const {seat,i} of edges.sort((a,b)=>a.helper-b.helper||b.owner-a.owner||a.d-b.d)){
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
// In solo practice everyone waits on the apron for the photographer's
// example. The usual 80 percent shutter rule stays the same for all tables.
export const HOLD_STILL=.35
export const album={
  pace:.65,
  critical(s,p){
    const f=s.field,frame=f.frames[f.owners.indexOf(p.i)]
    return teammatePlaying(s,p)&&(p.auto||!frame||frame.low!==f.crouch[p.i])
  },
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
    f.lead=soloPlayer(s)?.i??-1
    const helpers=count(s.players,p=>p.bot)
    f.waiting=helpers>=f.need&&helpers<n&&f.lead<0
    f.ready=0
    if(s.part===1||helpers&&helpers<n)s.players.forEach((p,i)=>place(p,at(rowOf(i,n,Math.min(2.5,15/n)),4.45),-Math.PI/2))
    f.owners=assignFrames(s.players,f.frames)
    f.wave=null;f.waves=[]
    if(s.part===5)f.photographer={x:0,z:7.5,target:n<=4?2.24:-.2}
  },
  tick(s,cmds,dt){
    noteHands(s,cmds)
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
      if(!c.move)p.a=Math.PI/2
      if(f.photographer&&distance(p,f.photographer)<PHOTOGRAPHER){
        const d=Math.max(.05,distance(p,f.photographer))
        p.x=clamp(p.x+(p.x-f.photographer.x||.2)*dt*7/d,-9,9)
        p.z=clamp(p.z+(p.z-f.photographer.z)*dt*7/d,-5.4,5.3)
      }
    }
    // Helpers crossing the set should yield to a posed guest. Between
    // guests a frame stays claimed until its owner actually steps out.
    separate(s.players.filter(p=>!p.auto),.88,PHOTO_BOX,.28)
    separate(s.players.filter(p=>p.auto),.88,PHOTO_BOX,.28)
    f.owners=assignFrames(s.players,f.frames,f.owners)
    if(f.waiting&&(!s.players.some(p=>!p.bot)||s.players.some(p=>!p.auto&&(f.owners.includes(p.i)||cmds[p.i].k))))f.waiting=false
    // Resolve calls after everyone has moved, including a caller stepping
    // into a frame on the very tick they signal for help.
    if(f.waves.length)f.waves=f.waves.filter(w=>w.until>=t&&f.owners[w.index]<0)
    if(f.lead>=0){
      const i=f.lead,frame=f.frames[f.owners.indexOf(i)]
      const right=frame&&frame.low===f.crouch[i]
      f.ready=right?Math.min(1,f.ready+dt/HOLD_STILL):0
      if(f.ready>=1||right&&cmds[i].k||soloPlayer(s)?.i!==i){
        f.lead=-1;f.ready=0
        fx(s,'call',s.players[i],0,i)
      }
    }else for(const p of s.players){
      if(!cmds[p.i].k)continue
      const q=near(f.frames,p,Infinity,q=>f.owners[f.frames.indexOf(q)]<0)
      if(!q)continue
      const index=f.frames.indexOf(q),wave=f.waves.find(w=>w.index===index)
      if(wave)wave.until=t+1.5
      else {
        f.waves.push({index,until:t+1.5})
        fx(s,'call',q,0,p.i)
      }
      pose(p,'wave')
    }
    f.wave=f.waves.at(-1)??null
    if(ticked(s.time,dt,9))fx(s,'slide',f.frames.find(q=>q.slide>0))
  },
  end(s){
    const f=s.field,n=correctFrames(f),ok=n>=f.need
    const seated=s.players.map(p=>[+p.x.toFixed(1),+p.z.toFixed(1),+f.crouch[p.i],+p.a.toFixed(1)])
    s.album.push({n,ok,seated})
    return ok
  },
  bot(s,p,b){
    const f=s.field
    if(f.lead>=0||f.waiting)return {}
    const i=f.owners.indexOf(p.i),q=i<0?targets(s)[p.i]:f.frames[i]
    if(!q||s.time<.82+.135*p.i)return {}
    const group=s.players.filter(a=>a.auto)
    const missing=Math.max(0,group.length-f.need+1)
    // One or two shy relatives wait for the wave in a bot-heavy session.
    // The threshold must never require the caller to wave at two at once.
    const shy=!soloPlayer(s)&&p.bot&&group.length<s.players.length&&s.part!==1&&
      ((group.indexOf(p)+s.part)%group.length)<missing
    if(f.waves.some(w=>f.frames[w.index].home===q.home&&f.frames[w.index].z===q.z))b.called=true
    if(shy&&!b.called){
      // The shy relative walks to the apron first, so a late wave can
      // actually save the photograph. Reserve one empty pose for a guest.
      const wait=s.part%2===0?11.53:8.45
      if(s.time<wait)return go(p,at(q.x,q.z+(q.z<0?-1.72:1.72)),.39)
    }
    return go(p,q,.25,q.low!==f.crouch[p.i]?tap(q):{})
  }
}
