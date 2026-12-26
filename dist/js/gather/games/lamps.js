import {at,distance,fx,go,near,place,pose,range,rowOf,walk} from '../rules.js'

// Each section has N+1 spans of four steps, with one step of spare cable.
// A switchback remains solvable even for a single human and a partner.
export function lampRoute(n,stage){
  const unit=Math.min(1,4.25/(n+1)),limit=unit*4,step=limit-unit/(n+1)
  const turn=[0,0,1,-1,1,-1][stage],k=turn?Math.ceil((n+1)*.54):0
  const dz=(n+1-k)*step,dx=k*step,dir=turn||1
  const direction=stage===0?.435:stage===1?-.61:0
  const posts=range(n+2,i=>{
    let x=dir*(Math.min(i,k)*step-dx/2),z=dz/2-Math.max(0,i-k)*step
    if(direction){
      const a=x*Math.cos(direction)-z*Math.sin(direction)
      z=x*Math.sin(direction)+z*Math.cos(direction);x=a
    }
    return at(x,z)
  })
  const wall=turn?{x:dir*(dx/2-.55*unit),z:dz/2-.55*unit,dir,
    left:stage===5?-dx/2-1.9:-12,top:stage===5?-dz/2-2.15:-12}:null
  const detour=stage===5?[
    at(dir*(wall.left-.49),dz/2),at(dir*(wall.left-.49),wall.top-.45),
    at(dir*dx/2,wall.top-.45)]:null
  return {source:posts[0],target:posts.at(-1),wall,detour,posts:posts.slice(1,-1),limit,unit}
}
export function blocked(f,p,q){
  const w=f.wall
  if(!w)return false
  // Clip a cable against the footprint of the shop. The last shop has
  // a second route around its far side, longer than all the wire combined.
  let lo=0,hi=1
  for(const [a,b,min,max] of [[p.x*w.dir,q.x*w.dir,w.left,w.x*w.dir],[p.z,q.z,w.top,w.z]]){
    if(Math.abs(a-b)<1e-6){if(a<=min||a>=max)return false;continue}
    const t=(min-a)/(b-a),u=(max-a)/(b-a)
    lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u))
    if(lo>=hi)return false
  }
  return true
}
export const connected=(f,a,b)=>distance(a,b)<=f.limit+.001&&!blocked(f,a,b)
export function wireOrder(f){
  const chain=[]
  let node=f.up.indexOf(-2)
  while(node>=0&&chain.length<f.up.length){chain.push(node);node=f.up.indexOf(node)}
  return chain
}
export function ownPost(s,p){
  const f=s.field,order=wireOrder(f),j=order.indexOf(p.i)
  if(j>=0)return f.posts[j]
  return f.up[p.i]===-1?f.posts[Math.min(order.length,f.posts.length-1)]:null
}
export function canPull(s,p,post=ownPost(s,p)){
  const f=s.field,up=f.up[p.i]
  if(up===-1||!post||blocked(f,p,post))return false
  // The length limit is measured from the upstream socket. A player
  // standing just behind it can still pull forward along the lit cable.
  const socket=up===-2?f.source:s.players[up]
  return distance(p,post)<f.limit||f.on[p.i]&&connected(f,socket,post)
}
export function energize(s){
  const f=s.field;f.on.fill(false)
  let node=-2,source=f.source
  for(let depth=0;depth<s.players.length;depth++){
    const j=f.up.indexOf(node)
    if(j<0||!connected(f,source,s.players[j]))break
    f.on[j]=true;node=j;source=s.players[j]
  }
  f.tail=node
  return node>=0&&connected(f,source,f.target)
}
export function upstream(s,i){
  const f=s.field
  if(f.up[i]!==-1)return null
  const available=s.players.filter(p=>p.i!==i&&f.on[p.i]&&!f.up.includes(p.i))
  if(!f.up.includes(-2))available.push({...f.source,i:-2})
  return near(available,s.players[i],f.limit+.001,q=>!blocked(f,s.players[i],q))
}
function section(s){
  const f=s.field,n=s.players.length
  Object.assign(f,lampRoute(n,s.progress),{up:range(n,()=>-1),on:range(n,()=>false),
    tail:-2,held:0,gap:0,closed:false,armed:range(n,()=>0)})
  for(const p of s.players){
    const cols=Math.min(n,5),q=at(f.source.x+rowOf(p.i%cols,cols,1.09),f.source.z+.73+Math.floor(p.i/cols)*1.04)
    place(p,q,-Math.PI/2)
  }
}
export const lamps={
  start:section,
  critical:(s,p)=>!s.field.closed,
  tick(s,keys,dt){
    const f=s.field
    for(const p of s.players){
      const c=keys[p.i],x=p.x,z=p.z
      // Keep a tap made just before a moving partner comes into range.
      // Holding after a join tightens my span, never starts the next one.
      const i=p.i,anchor=f.up[i]!==-1&&c.J&&!c.move&&ownPost(s,p)
      if(c.j&&f.up[i]===-1)f.armed[i]=s.time+.7
      if(c.k)f.armed[i]=0
      const pull=anchor&&canPull(s,p,anchor)
      const d=pull?Math.max(.12,distance(anchor,p)):1
      const move=pull?{x:(anchor.x-x)/d,z:(anchor.z-z)/d,move:true}:c
      walk(p,move,dt,[-10,10,-9.6,10.5],pull?3.85:6.95)
      if(f.wall&&blocked(f,at(x,z),p)){
        if(!blocked(f,at(x,z),at(x,p.z)))p.x=x
        else if(!blocked(f,at(x,z),at(p.x,z)))p.z=z
        else{p.x=x;p.z=z}
      }
      // Catch the source as well as each post. At ten seats, stopping even
      // 4 cm behind the source can put the first pull just out of range.
      if(!c.move){
        const notch=pull?near([anchor],p,.39):near(f.posts,p,.39)||near([f.source],p,.39)
        if(notch){p.x=notch.x;p.z=notch.z}
      }
      if(c.k&&f.up[p.i]!==-1){f.up[p.i]=-1;pose(p,'bend');fx(s,'cut',p,0,p.i)}
    }
    energize(s)
    const attended=s.players.some(q=>!q.bot)
    const joining=s.players.filter(p=>f.armed[p.i]>s.time)
    joining.sort((a,b)=>Number(a.auto)-Number(b.auto))
    for(const p of joining){
      if(attended&&p.auto&&!f.up.includes(-2))continue
      const q=upstream(s,p.i)
      if(q){
        f.armed[p.i]=0
        f.up[p.i]=q.i;pose(p,'raise');fx(s,'join',p,0,p.i)
        energize(s)
      }
    }
    f.closed=energize(s)
    if(f.closed){f.gap=0;f.held+=dt}
    else if(f.held){
      f.gap+=dt
      if(f.gap>.2)f.held=Math.max(0,f.held-dt*1.6)
    }
    if(f.held>=2-1e-6){
      s.progress++;fx(s,'gate',f.target,s.progress)
      if(s.progress>=6){s._.skip=true;return}
      section(s)
    }
  },
  bot(s,p,b){
    const f=s.field,n=s.players.length
    const order=wireOrder(f)
    if(!order.length&&s.players.some(q=>!q.bot)){
      // Wait one post ahead while a person makes the first connection.
      // A vacant human slot can line up, but does not press for its owner.
      return go(p,p.bot?f.posts[Math.min(p.i,n-1)]:f.posts[0],.06)
    }
    const j=order.indexOf(p.i)
    if(j>=0){
      b.idle=0
      return go(p,f.posts[j],.06)
    }
    if(f.up[p.i]!==-1){
      b.idle=(b.idle||0)+1/30
      return {dash:b.idle>1.35,goal:p}
    }
    const slot=s.players.filter(q=>q.i<p.i&&q.auto&&f.up[q.i]===-1).length+order.length
    const goal=f.posts[Math.min(slot,n-1)]
    const dest=go(p,goal,.065)
    if(slot===order.length&&upstream(s,p.i))dest.fire=true
    return dest
  }
}
