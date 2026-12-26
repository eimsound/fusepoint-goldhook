import {at,ahead,bearing,clamp,distance,fx,go,mix,near,place,pose,range,walk} from '../rules.js'
import {soloPlayer} from './solo.js'

const box=[-9.5,9.5,-6.3,6.3]
export const headOf=(s,t)=>s.players[s.field.chains[t][0]]
export const tailOf=(s,t)=>s.players[s.field.chains[t].at(-1)]
// A pennant dragged against the fence trails along it. In a corner turn
// it back into the yard, keeping its length and both late flags distinct.
function pennant(tail,angle,len){
  let dx=len*Math.cos(angle),dz=len*Math.sin(angle)
  const x=clamp(dx,box[0]-tail.x,box[1]-tail.x),z=clamp(dz,box[2]-tail.z,box[3]-tail.z)
  if(x===dx&&z===dz)return at(tail.x+dx,tail.z+dz)
  const side=(v,origin,edge,width)=>{
    const sign=Math.abs(v)>.001?Math.sign(v):origin>0?-1:1
    return Math.abs(origin+sign*width)<=edge?sign*width:-sign*width
  }
  if(x!==dx&&(z===dz||Math.abs(dx)>=Math.abs(dz))){
    dx=x;dz=side(dz,tail.z,box[3],Math.sqrt(Math.max(0,len*len-x*x)))
  }else{
    dz=z;dx=side(dx,tail.x,box[1],Math.sqrt(Math.max(0,len*len-z*z)))
  }
  return at(tail.x+dx,tail.z+dz)
}
export function flags(s,t){
  const chain=s.field.chains[t],tail=tailOf(s,t),prev=s.players[chain.at(-2)]
  const dir=bearing(prev,tail)
  const slack=(s.field.length[tail.i]-1.77)*.42
  return (s.left<=15+1e-6?[.78,1.84]:[.78]).map((len,i)=>pennant(tail,dir+i*.31,len+slack))
}
export const BITE={offset:1.36,reach:1.47,opening:4,shield:3,miss:.5,block:.75,turn:1.45,sprint:.26}
export const bodyScreen=(f,i)=>BITE.block+clamp((1.77-f.length[i])/.59)*.38
export const bitePoint=p=>at(p.x+Math.cos(p.a)*BITE.offset,p.z+Math.sin(p.a)*BITE.offset)
function guarded(s,p,q){
  const enemy=s.field.chains[1-p.team],dx=q.x-p.x,dz=q.z-p.z
  for(let j=1;j<enemy.length-1;j++){
    const b=s.players[enemy[j]],k=((b.x-p.x)*dx+(b.z-p.z)*dz)/(dx*dx+dz*dz||1)
    if(k>0&&k<1&&Math.hypot(b.x-p.x-k*dx,b.z-p.z-k*dz)<bodyScreen(s.field,b.i))return true
  }
  return false
}
export function biteTarget(s,p){
  if(s.field.safe>s.time||s.field.miss[p.i]>s.time)return
  const pos=bitePoint(p)
  return flags(s,1-p.team).find(q=>distance(q,pos)<BITE.reach&&ahead(p,q)>-.08&&!guarded(s,p,q))
}
export const canBite=(s,p)=>!!biteTarget(s,p)
function turn(s,scores){
  const f=s.field
  f.safe=s.time+BITE.shield;f.rotate=s.time+15;f.recoil=.69
  f.last=scores[0]&&scores[1]?'both':scores[0]?0:scores[1]?1:'clock'
  for(const chain of f.chains){
    chain.reverse()
    // The old tail still leads immediately. Swapping neighbours behind it
    // creates one cycle through every seat, even for a five-person dragon.
    for(let j=chain.length-1;j>1;j-=2)[chain[j-1],chain[j]]=[chain[j],chain[j-1]]
    for(const i of chain){s.players[i].a+=Math.PI;f.length[i]=1.77;f.miss[i]=0;f.turn[i]=0}
  }
  fx(s,'turn',at(0,0))
}
function tether(a,b,len,weight){
  const d=distance(a,b)
  if(!d){
    const t=(a.i*17+b.i*7)*.97
    a.x+=Math.cos(t)*.58;a.z+=Math.sin(t)*.58
    b.x-=Math.cos(t)*.58;b.z-=Math.sin(t)*.58
    return
  }
  const k=(d-clamp(d,1.14,len))/d
  const x=(b.x-a.x)*k,z=(b.z-a.z)*k
  a.x+=x*weight;a.z+=z*weight
  b.x-=x*(1-weight);b.z-=z*(1-weight)
}
function confine(p){p.x=clamp(p.x,box[0],box[1]);p.z=clamp(p.z,box[2],box[3])}
export const dragon={
  pace:.79,
  start(s){
    const f=s.field
    f.chains=range(2,t=>s.players.filter(p=>p.team===t).map(p=>p.i))
    const human=soloPlayer(s)
    if(human){
      const order=f.chains[human.team]
      order.push(...order.splice(0,order.indexOf(human.i)))
    }
    f.length=s.players.map(()=>1.77);f.rotate=15;f.safe=BITE.opening;f.miss=s.players.map(()=>0);f.turn=f.miss.slice()
    f.chains.forEach((chain,t)=>chain.forEach((j,i)=>place(s.players[j],at((t?1:-1)*(2+i*1.73),t?1.7:-1.7),t?Math.PI:0)))
  },
  tick(s,keys,dt){
    const f=s.field
    for(const chain of f.chains){
      for(const [index,i] of chain.entries()){
        const c=keys[i],p=s.players[i]
        if(index===0){
          if(f.miss[i]>s.time)continue
          if(c.k&&f.turn[i]<=s.time){
            p.a=c.move?Math.atan2(c.z,c.x):p.a+Math.PI;f.turn[i]=s.time+BITE.turn
            fx(s,'dash',p,0,p.i)
          }
          const boost=f.turn[i]-s.time>BITE.turn-BITE.sprint
          walk(p,boost?{x:Math.cos(p.a),z:Math.sin(p.a)}:c,dt,box,boost?10.4:5.95)
        }else{
          f.length[i]=mix(f.length[i],c.J?1.18:c.K?2.65:1.77,1-Math.exp(-dt*7.4))
          walk(p,c,dt,box,5.6)
        }
      }
    }
    // Recoil opens a little space for the new head. Without it a short
    // dragon can camp on top of a restored flag for the entire match.
    if(f.recoil>0){
      for(const p of s.players){
        p.x+=(p.team?1:-1)*dt*14*f.recoil
        p.z+=Math.sin(p.i*2.1+s.time)*dt*5*f.recoil
        confine(p)
      }
      f.recoil=Math.max(0,f.recoil-dt)
    }
    // Solve position constraints repeatedly. A stopped head cannot pull a
    // whole team through an opponent's body or stretch a ribbon indefinitely.
    for(let pass=0;pass<6;pass++){
      // Links may bend back on themselves. Separate non-neighbours and
      // players in opposing chains before tightening the ribbon again.
      if(pass<5)for(const a of s.players)for(let j=0;j<a.i;j++){
        const b=s.players[j]
        if(distance(a,b)<1.14)tether(a,b,Infinity,.5)
      }
      for(const [t,chain] of f.chains.entries()){
        const enemy=headOf(s,1-t)
        for(let j=1;j<chain.length;j++){
          const a=s.players[chain[j-1]],b=s.players[chain[j]]
          tether(a,b,f.length[b.i],j===1?.14:.42)
          if(j<chain.length-1)tether(enemy,b,Infinity,.86)
          confine(a);confine(b);confine(enemy)
        }
      }
    }
    // Score off the same frame before swapping the heads. Two flags on one
    // tail still count as a single capture.
    const scores=[0,0]
    for(const t of [0,1]){
      const p=headOf(s,t)
      if(!keys[p.i].j||f.miss[p.i]>s.time||s.time<f.safe)continue
      pose(p,'bite')
      const flag=biteTarget(s,p)
      if(flag){
        scores[t]=1;fx(s,'point',flag,1,p.i)
      }else{
        f.miss[p.i]=s.time+BITE.miss;fx(s,'miss',bitePoint(p),0,p.i)
      }
    }
    scores.forEach((n,t)=>{s.scores[t]+=n})
    if(scores[0]||scores[1]||s.time>=f.rotate)turn(s,scores)
  },
  bot(s,p){
    const f=s.field,t=p.team,chain=f.chains[t],i=chain.indexOf(p.i)
    if(!i){
      const q=near(flags(s,1-t),p),d=distance(p,q)
      const side=Math.sin(s.time*1.7+p.i*3.14+2.7*t)
      const reach=clamp((d-2.2)*.9,0,2)
      const angle=bearing(p,q)
      const dest=at(q.x-Math.sin(angle)*side*reach,q.z+Math.cos(angle)*side*reach)
      // Approach at an angle and leave a turning gap after reversal.
      if(s.time<f.safe-.66){
        dest.x=clamp(p.x+(t?1:-1)*2,-6.9,6.9)
        dest.z=clamp(p.z+(t?1:-1)*side*2,-4,4)
      }
      const a=go(p,dest,.17),wait=.65+.36*Math.sin(s.time*1.1+p.i*2.15+t)
      return {...a,fire:d<2.83&&s.time>f.safe+wait,
        dash:d>4&&d<6&&s.time>=f.turn[p.i]&&side>.1}
    }
    const enemy=headOf(s,1-t),tail=tailOf(s,t),last=i===chain.length-1
    const behind=s.players[chain[i-1]]
    const dodge=Math.sin(s.time*2.3+p.i*.47)*2.65
    const target=last?at(behind.x+.48*(behind.x-enemy.x)+dodge,behind.z+.48*(behind.z-enemy.z)+dodge):
      at(mix(tail.x,enemy.x,.41)+Math.sin(i*1.57)*1.47,mix(tail.z,enemy.z,.41)+Math.cos(i*1.57)*1.47)
    target.x=clamp(target.x,-7.78,7.78);target.z=clamp(target.z,-5.35,5.35)
    return {...go(p,target),fire:distance(enemy,p)<(last?3.6:3.4),hold:true}
  }
}
