import {at,angleDelta,clamp,distance,duo,fx,mix,place} from '../rules.js'
import {laneView,laneKeys} from './lanes.js'

export const TABLE={reach:1.84,half:1.72,width:.78}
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
  const L=TABLE.half+.27,W=TABLE.width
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
  if(q.gates===1)return q.z>1?1:q.x<2.88?2:3
  if(q.gates===2)return q.z> -6.65?3:Math.abs(angleDelta(q.a,0))>.08?4:5
  return 5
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
  return blocked
}
export const carry={
  pace:.59,
  start(s){
    s.field.tables=duo(s).map(people=>{
      const q={soups:3,gates:0,tea:0,served:false,used:0,stun:0}
      reset(q,0)
      for(const p of people)place(p,endOf(q,p.side),q.a+(p.side?Math.PI:0))
      return q
    })
  },
  critical:(s,p)=>!s.field.tables[p.pair].served,
  tick(s,keys,dt){
    laneKeys(s,keys)
    const f=s.field
    for(const [j,q] of f.tables.entries()){
      const pair=s.players.filter(p=>p.pair===j).sort((a,b)=>a.side-b.side)
      if(q.served)continue
      const [a,b]=pair.map(p=>keys[p.i])
      q.pivot=a.K?1:b.K?2:0
      q.stun=Math.max(0,q.stun-dt)
      if(!q.stun&&move(q,a,b,dt)&&q.press>=1-1e-6){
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
      if([q.z<2.8,q.z< -2.7,q.x>8.6][q.gates]){
        q.gates++;fx(s,'gate',q,q.gates,pair[0].i)
      }
      const stall=TEA.findIndex((t,i)=>q.gates>i&&!(q.used&(1<<i))&&distance(q,t)<1.15)
      q.tea=stall>=0&&q.soups<3&&q.speed<.22?q.tea+dt:0
      if(q.tea>=2){q.soups++;q.used|=1<<stall;q.tea=0;fx(s,'join',q,1,pair[0].i)}
      if(q.gates===3&&q.soups>=2&&distance(q,SERVE)<1.35){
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
    if(q.served||s.time<1.35||q.stun)return {}
    if(q.soups<2&&TEA.some((t,i)=>q.gates>i&&!(q.used&(1<<i))&&distance(q,t)<1.1))return {dash:true,hold:true,goal:q}
    // Both carriers aim for the next pose of the tabletop, never teleport.
    let waypoint=nextWaypoint(q)
    if(q.soups<2&&q.gates===1&&!(q.used&1)&&q.z<=1&&q.x<2.9)waypoint=2
    let [x,z,a]=WAY[waypoint]
    if(q.soups<2){
      if(q.gates>=2&&!(q.used&2)){x=3.2;z=-6.92;a=q.x>5.27?0:q.a}
      if(q.gates===1&&!(q.used&1)){x=1.7;z=.25}
    }
    const dest=endOf({x,z,a},p.side)
    const d=distance(p,dest)
    const scale=Math.min(1,1/Math.max(.02,d))
    return {goal:dest,x:(dest.x-p.x)*scale,y:(dest.z-p.z)*scale,fire:d<.45,hold:true}
  }
}
