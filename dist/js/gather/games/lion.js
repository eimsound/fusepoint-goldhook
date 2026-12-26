import {at,clamp,distance,duo,fx,mix,place,pose} from '../rules.js'
import {laneView,laneKeys} from './lanes.js'
export const POLES=[0,-1.8,1.15,-1.6,1.7,-1,1.75,0].map((x,i)=>at(x,8-i*3))
export function jumpTo(q){
  return Math.min(7,q.pole+(q.far?2:1))
}
export function rightIsFar(q){
  return q.pole<6&&POLES[q.pole+2].x>=POLES[q.pole+1].x
}
export const tolerance=q=>q.far?.092:.155
export const landingZ=(q,error)=>POLES[jumpTo(q)].z-error*5
export const jumpSeconds=q=>q.far?1.04:.8
export const reachLedge=q=>q.state==='air'&&!q.grip&&q.age>=jumpSeconds(q)-.28&&Math.abs(q.error)>tolerance(q)&&Math.abs(q.error)<tolerance(q)+.18
export function strength(q){return distance(POLES[q.pole],POLES[jumpTo(q)])/8.8}
export const lionHead=(q,p)=>p.side===q.head
function put(q,ps){
  for(const p of ps){
    const front=lionHead(q,p)
    place(p,at(q.x,q.z+(front?-.48:.52)),-Math.PI/2)
    p.y=q.y+1
  }
}
function reset(q){
  Object.assign(q,POLES[q.pole],{state:'ready',far:false,marked:false,charge:0,draining:false,grip:false,lift:false,cancel:false,y:0,age:0})
}
function land(s,q,p){
  q.pole=q.to
  reset(q)
  if(q.pole>=4&&!q.flipped){
    q.flipped=true;q.head=1;q.state='turn'
    fx(s,'turn',q,q.pole,p.i)
  }else if(q.pole===7){
    q.state='finish';fx(s,'pass',q,0,p.i)
  }else fx(s,'step',q,q.pole,p.i)
}
function catchEdge(s,q,head,tail,lift){
  q.state='caught';q.age=0
  fx(s,'hold',q,0,head.i)
  if(lift)land(s,q,tail)
}
export const lion={
  start(s){
    s._.secret.calls=new Set()
    s.field.lions=duo(s).map(pair=>{
      const q={pole:0,head:0,flipped:false}
      reset(q);put(q,pair);return q
    })
  },
  critical(s,p){
    const q=s.field.lions[p.pair],other=s.players.find(a=>a!==p&&a.pair===p.pair)
    if(other.bot)return false
    // Cover the missing half of an actual jump, never both dancers.
    // A human call remains valid even if waiting for the tail takes 3 s.
    // A tail has no live control before the first call. An absent head
    // may report a mark, but the automatic report never recruits a tail.
    if(lionHead(q,p)){
      const ready=q.state==='ready'&&!q.marked
      return ready&&q.pole===0||s._.idle[other.i]<3-1e-6&&(ready||q.state==='edge'||reachLedge(q))
    }
    return q.state==='caught'||q.state==='ready'&&q.marked&&s._.secret.calls.has(p.pair)
  },
  tick(s,keys,dt){
    laneKeys(s,keys)
    const f=s.field
    for(const [j,q] of f.lions.entries()){
      const ps=s.players.filter(p=>p.pair===j),head=ps.find(p=>lionHead(q,p)),tail=ps.find(p=>p!==head)
      const a=keys[head.i],b=keys[tail.i]
      q.age+=dt
      switch(q.state){
        case 'ready':{
          if(!q.marked&&Math.abs(a.x)>.25)q.far=q.pole<6&&(a.x>0)===rightIsFar(q)
          if(a.k){q.marked=false;q.charge=0;q.draining=false;q.cancel=b.J}
          else if(a.j&&!q.marked){
            q.marked=true
            if(!head.auto)s._.secret.calls.add(j)
            fx(s,'call',POLES[jumpTo(q)],q.pole,head.i);pose(head,'bend')
          }
          if(b.k){q.charge=0;q.draining=false;q.cancel=true}
          // A held pulse crosses the good band again on its way down.
          // Reflect the fractional overshoot rather than losing a frame.
          if(b.J&&q.marked&&!q.cancel){
            q.charge+=dt*(q.draining?-.66:.66)
            if(q.charge>=1){q.charge=2-q.charge;q.draining=true}
            else if(q.charge<=0){q.charge=-q.charge;q.draining=false}
          }
          if(b.upJ&&q.marked&&q.charge>0&&!q.cancel){
            q.to=jumpTo(q)
            q.error=q.charge-strength(q)
            q.state='air';q.age=0
            fx(s,'leap',q,q.to,tail.i)
          }
          if(!b.J)q.cancel=false
          break
        }
        case 'air':{
          const t=clamp(q.age/jumpSeconds(q)),from=POLES[q.pole]
          if(a.k&&reachLedge(q))q.grip=true
          // Once the head has caught the rim, remember a fresh lift during
          // the last fraction of the jump. Never reuse a held charge.
          if(q.grip&&b.j)q.lift=true
          q.x=mix(from.x,POLES[q.to].x,t);q.z=mix(from.z,landingZ(q,q.error),t)
          q.y=Math.sin(t*Math.PI)*(q.far?2.9:2.2)
          if(t>=1){
            const eps=tolerance(q)
            if(Math.abs(q.error)<=eps)land(s,q,head)
            else if(q.grip)catchEdge(s,q,head,tail,q.lift)
            else{
              q.state=Math.abs(q.error)<eps+.18?'edge':'fall';q.age=0
              fx(s,'bump',q,0,head.i)
            }
          }
          break
        }
        case 'edge':
          q.y=-.28
          if(a.k)catchEdge(s,q,head,tail,b.j)
          else if(q.age>1){q.state='fall';q.age=0}
          break
        case 'caught':
          if(b.j)land(s,q,tail)
          else if(q.age>2.25){q.state='fall';q.age=0}
          break
        case 'fall':{
          q.y=-Math.min(.93,q.age*3)
          if(q.age>.47){
            const k=clamp((q.age-.47)/.6)
            q.x=mix(q.x,POLES[q.pole].x,k);q.z=mix(q.z,POLES[q.pole].z,k)
            q.y=Math.sin(Math.PI*k)*1.6
          }
          if(q.age>1.07)reset(q)
          break
        }
        case 'turn':
          if(q.age>.95){
            reset(q)
            // The old head may still be holding the report button. It is
            // now the tail's charge key, and releasing it must not launch.
            q.cancel=b.J
          }
          break
      }
      if(!q.marked)s._.secret.calls.delete(j)
      put(q,ps)
    }
    if(f.lions.every(q=>q.state==='finish'))s._.skip=true
  },
  view:laneView,
  pass:(s,p)=>s.field.lions[p.pair].state==='finish',
  score:(s,p)=>s.field.lions[p.pair].pole+1,
  bot(s,p){
    const q=s.field.lions[p.pair],head=lionHead(q,p),goal=POLES[jumpTo(q)]
    if(q.state==='edge'&&head)return {dash:true,goal}
    if(q.state==='caught'&&!head)return {fire:true,goal}
    if(q.state!=='ready'||s.time<.4||q.age<.95)return {}
    if(head&&!q.marked)return {goal,x:(q.pole%3===1)===rightIsFar(q)?1:-1,fire:true}
    if(!head&&q.marked&&!q.cancel&&q.charge<strength(q))return {goal,fire:true,hold:true}
    return {}
  }
}
