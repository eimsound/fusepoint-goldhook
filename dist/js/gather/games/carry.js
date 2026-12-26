import {at,angleDelta,clamp,distance,duo,fx,mix,place} from '../rules.js'
import {laneView,laneKeys} from './lanes.js'

export const TABLE={reach:1.84,half:1.72,handle:.27,width:.78,tea:1.15,serve:1.35}
export const DOORS=[{x:0,z:3},{x:3.2,z:-2.5},{x:8.4,z:-7}]
export const TEA=[at(1.7,.25),at(3.2,-6.35)]
export const SERVE=at(12.3,-7)
export const WAY=[
  [0,7,-Math.PI/2],[0,.25,-Math.PI/2],[3.2,.25,-Math.PI/2],[3.2,-7,-Math.PI/2],[3.2,-7,0],[12.4,-7,0]
]
// Widths are the physical openings between the two posts. The same solids
// are used by the renderer and by the four-axis separating-axis test.
export const WALLS=[
  {x:-4.3,z:3,w:5.4,d:.55},{x:8.8,z:3,w:14.4,d:.55},
  {x:-2.68,z:-2.5,w:8.64,d:.55},{x:10.38,z:-2.5,w:11.24,d:.55},
  {x:8.4,z:-10.3,w:.55,d:3.4},{x:8.4,z:2.4,w:.55,d:15.6},
  {x:-5,z:0,w:.4,d:25},{x:15.7,z:0,w:.4,d:25},
  {x:5,z:-11,w:21,d:.4},{x:5,z:10.2,w:21,d:.4}
]
export function endOf(q,side){
  const k=(side?-1:1)*TABLE.reach
  return at(q.x+Math.cos(q.a)*k,q.z+Math.sin(q.a)*k)
}
export function hitsWall(q){
  const c=Math.cos(q.a),d=Math.sin(q.a),a=Math.abs(c),b=Math.abs(d)
  const L=TABLE.half+TABLE.handle,W=TABLE.width
  for(const wall of WALLS){
    const x=q.x-wall.x,z=q.z-wall.z,w=wall.w/2,h=wall.d/2
    if(Math.abs(x)>w+a*L+b*W||Math.abs(z)>h+b*L+a*W)continue
    if(Math.abs(c*x+d*z)>L+a*w+b*h||Math.abs(c*z-d*x)>W+b*w+a*h)continue
    return true
  }
  return false
}
const reset=(q,i)=>{
  const [x,z,a]=WAY[i]
  Object.assign(q,{x,z,a,press:0,tilt:0,speed:0})
}
export function nextWaypoint(q){
  if(q.gates===0)return 1
  if(q.gates===1)return q.z>1?1:Math.abs(q.x-DOORS[1].x)>.42?2:3
  if(q.gates===2)return Math.abs(angleDelta(q.a,0))<=.08?5:q.z> -6.65?3:4
  return 5
}
export function carryTarget(q){
  // A pivot changes the centre as well as the angle. Bring the table
  // back in line with the gate before asking both carriers to push ahead.
  const next=nextWaypoint(q)
  if(next===5&&q.gates===2&&Math.abs(q.z-SERVE.z)>.48)return [q.x,SERVE.z,0]
  return WAY[next]
}
export function clearOfGate(q){
  const gate=DOORS[q.gates]
  if(!gate)return false
  const x=q.gates===2,c=Math.abs(Math.cos(q.a)),d=Math.abs(Math.sin(q.a))
  const rear=(TABLE.half+TABLE.handle)*(x?c:d)+TABLE.width*(x?d:c)
  return (x?q.x-gate.x:gate.z-q.z)>rear+.275
}
const travelAngle=q=>q.gates>=2?0:-Math.PI/2
export function pivotTarget(q,side){
  const a=travelAngle(q),fixed=endOf(q,1-side),span=(side?-1:1)*2*TABLE.reach
  return at(fixed.x+Math.cos(a)*span,fixed.z+Math.sin(a)*span)
}
function mirrorEnd(q,key,side){
  if(!key.K)return key
  // The player holds one handle. Walk the partner along the tangent of the
  // opposite handle until the tabletop is aligned for the next passage.
  const angle=angleDelta(q.a,travelAngle(q))
  const turn=(side?1:-1)*clamp(angle*5,-1,1)
  return {x:-Math.sin(q.a)*turn,z:Math.cos(q.a)*turn}
}
function move(q,c0,c1,dt){
  const c=Math.cos(q.a),d=Math.sin(q.a),speed=k=>k.K?0:k.J?1.23:3.68
  const vx=c0.x*speed(c0),vz=c0.z*speed(c0),wx=c1.x*speed(c1),wz=c1.z*speed(c1)
  const pivot=c0.K||c1.K,omega=clamp(((vz-wz)*c-(vx-wx)*d)/(2*TABLE.reach),-1.95,1.95)
  const a=q.a+omega*dt
  let x=q.x+(vx+wx)*.5*dt,z=q.z+(vz+wz)*.5*dt
  if(pivot){
    const fixed=endOf(q,c0.K?0:1),r=TABLE.reach*(c0.K?1:-1)
    x=fixed.x-Math.cos(a)*r;z=fixed.z-Math.sin(a)*r
  }
  const blocked=hitsWall({x,z,a})
  const speedNow=pivot?Math.abs(omega)*TABLE.reach:Math.hypot(vx+wx,vz+wz)*.5
  const slope=blocked?.95:clamp(Math.abs(omega)*.23+Math.abs(speedNow-q.speed)*.1,0,.8)
  q.tilt=mix(q.tilt,slope,1-Math.exp(-dt*6))
  q.speed=mix(q.speed,speedNow,1-Math.exp(-dt*5))
  if(blocked){
    q.press+=dt
    // Sliding parallel to a wall remains possible when the normal component is blocked.
    if(!pivot){
      if(!hitsWall({...q,x}))q.x=x
      else if(!hitsWall({...q,z}))q.z=z
    }
  }else{q.x=x;q.z=z;q.a=a;q.press=0}
  // Opposite pushes can spin the table at full speed with a motionless
  // centre. A refill requires both the table and its handles to settle.
  return {blocked,still:!blocked&&speedNow<.22&&Math.abs(omega)*TABLE.reach<.22}
}
export const carry={
  pace:.59,
  start(s){
    s.field.tables=duo(s).map(people=>{
      const q={soups:3,gates:0,tea:0,served:false,used:0,stun:0,follow:people[0].bot!==people[1].bot}
      reset(q,0)
      for(const p of people)place(p,endOf(q,p.side),q.a+(p.side?0:Math.PI))
      return q
    })
  },
  critical:(s,p)=>!s.field.tables[p.pair].served&&s.players.some(q=>
    q!==p&&q.pair===p.pair&&!q.bot&&s._.idle[q.i]<3-1e-6),
  tick(s,keys,dt){
    laneKeys(s,keys)
    const f=s.field
    for(const [j,q] of f.tables.entries()){
      const pair=s.players.filter(p=>p.pair===j).sort((a,b)=>a.side-b.side)
      if(q.served)continue
      const handles=pair.map(p=>keys[p.i])
      // An odd guest or a returning player must have the same control of
      // their table as in practice. A relief hand cannot pull on its own.
      q.follow=pair[0].auto!==pair[1].auto
      if(q.follow){
        const side=pair[0].auto?1:0
        handles[1-side]=mirrorEnd(q,handles[side],side)
      }
      const [a,b]=handles
      q.pivot=(a.K?1:0)|(b.K?2:0)
      q.stun=Math.max(0,q.stun-dt)
      const motion=q.stun?null:move(q,a,b,dt)
      if(motion?.blocked&&q.press>=1-1e-6){
        q.soups--;q.press=0;q.stun=.6
        fx(s,'spill',q,q.soups,pair[0].i)
        if(q.soups===0){
          reset(q,[0,1,3,5][q.gates]);if(q.gates===3)q.x=10.76
          q.soups=2
        }else{
          const prev=WAY[[0,1,3,5][q.gates]]
          const dest=at(prev[0],prev[1]),d=distance(q,dest)
          if(d>.06){
            const away={x:mix(q.x,dest.x,Math.min(1,.65/d)),z:mix(q.z,dest.z,Math.min(1,.65/d)),a:q.a}
            if(!hitsWall(away))Object.assign(q,away)
          }
          q.tilt=0
        }
      }
      if(clearOfGate(q)){
        q.gates++;fx(s,'gate',q,q.gates,pair[0].i)
      }
      const atSeat=q.gates===3&&distance(q,SERVE)<TABLE.serve
      const stall=atSeat&&q.soups<2?2:TEA.findIndex((t,i)=>q.gates>i&&!(q.used&(1<<i))&&distance(q,t)<TABLE.tea)
      q.tea=stall>=0&&q.soups<3&&motion?.still?q.tea+dt:0
      if(q.tea>=2-1e-6){q.soups++;q.used|=1<<stall;q.tea=0;fx(s,'join',q,1,pair[0].i)}
      if(atSeat&&q.soups>=2){
        q.served=true;fx(s,'pass',q,0,pair[0].i)
      }
      for(const p of pair)place(p,endOf(q,p.side),q.a+(p.side?0:Math.PI))
    }
    if(f.tables.every(q=>q.served))s._.skip=true
  },
  view:laneView,
  pass:(s,p)=>s.field.tables[p.pair].served,
  score:(s,p)=>s.field.tables[p.pair].gates,
  bot(s,p,b){
    const q=s.field.tables[p.pair]
    if(q.served||s.time<1.35||q.stun||s.players.some(a=>a.pair===p.pair&&!a.bot))return {}
    if(q.gates===3&&q.soups<2&&distance(q,SERVE)<TABLE.serve)return {dash:true,hold:true}
    if(q.soups<2&&TEA.some((t,i)=>q.gates>i&&!(q.used&(1<<i))&&distance(q,t)<1.1))return {dash:true,hold:true,goal:q}
    // Both carriers aim for the next pose of the tabletop, never teleport.
    let [x,z,a]=carryTarget(q)
    if(q.soups<2){
      if(q.gates===2&&!(q.used&2)){x=3.2;z=-6.92;a=q.x>5.27?0:q.a}
      if(q.gates===1&&!(q.used&1)){x=1.7;z=.25}
    }
    const dest=endOf({x,z,a},p.side)
    const d=distance(p,dest)
    const scale=Math.min(1,1/Math.max(.02,d))
    return {goal:dest,x:(dest.x-p.x)*scale,y:(dest.z-p.z)*scale,fire:d<.45,hold:true}
  }
}
