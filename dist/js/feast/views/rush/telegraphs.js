import {BAR,ROLL,PIT,SLUMP,REFORM,boardingWindow,FINISH,gateLeft,barAngle,barWidth,barStart,barEnd,ballReach,rollReach,turnAt,landingFor,pivotPass,HILL_GAP,DOOR_GAP} from '../../acts/rush.js'
import {TUNE} from '../../core.js'
import {routeCue} from '../../hud/guidance.js'
import {HAZARD,ACTION,READY,AIM} from '../../../play/telegraph.js'

const CLOSING=.55
// The gate starts lowering at the start of its cycle. The runner still
// collides with it until its lip falls under the normal step-up threshold.
export function openLane(q,t){
  if(q.rise||q.y+q.h>TUNE.step)return 'closed'
  return gateLeft(q,t)<=CLOSING?'closing':'open'
}
export function routeCues(v,s,p,t,bun){
  const {course,rolls,done}=v,c=v.view.cues
  const roof=done.has(p.id)
  for(const bag of s.shots){
    if(Math.abs(p.z-bag.z)>36&&bag.owner!==p.id)continue
    const tail={x:bag.x-2.6*Math.cos(bag.a),z:bag.z-2.6*Math.sin(bag.a)}
    const ahead=bag.owner!==p.id
    c.arrow(tail,bag,{width:.32,color:ahead?HAZARD:ACTION,y:bag.y+.05})
    if(ahead&&bag.y-p.y<5)c.disc(bag,.55*p.size+.2,{style:'target',color:HAZARD,y:v.floor(bag.x,bag.y,bag.z)+.08})
  }
  if(roof)return
  const jump=p.crossTo??turnAt(-p.z),pass=p.ground&&pivotPass(course,p)
  if(pass)c.arrow(p,pass,{style:'route',color:READY,width:.36})
  const route=routeCue(s,p,course)
  const landing=jump>=0&&(p.ground||p.crossTo!=null)?landingFor(course,jump):
    ['起跳点','月台','落点','断坡'].includes(route?.marker?.label)?route.marker:null
  if(landing){
    const floor=v.floor(landing.x,3,landing.z)
    if(floor>PIT&&floor<=3){
      c.arrow(p,landing,{style:'route',color:ACTION,width:.32,alpha:.9,y:Math.max(floor,p.ground?p.y:0)+.09})
      c.disc(landing,1.12,{style:'target',color:READY,y:floor+.1})
    }
  }
  for(const gap of [HILL_GAP,DOOR_GAP])if(-p.z>gap.from-10&&-p.z<gap.to){
    const door=gap===DOOR_GAP,x=door?course.train.x:0,width=door?course.train.half:6.4
    c.box({x,z:-gap.from+.12},width,.12,{style:'charge',color:ACTION})
    if(!landing&&!door)c.arrow({x,z:-gap.call},{x,z:-gap.to-.4},{style:'route',width:.46,color:READY,y:.26})
  }
  if(p.rider)c.disc(p,1.08,{style:'charge',progress:(p.depart-s.t)/.86,color:HAZARD,y:p.y+.07})
  const near=(q,lead=15)=>q.z>p.z-lead&&q.z<p.z+3
  for(const q of course.tiles){
    if(!near(q)||!(q.drop>0))continue
    if(q.drop<SLUMP)c.box(q,q.w/2,q.d/2,{style:'warn',color:HAZARD,progress:q.drop/SLUMP,y:q.y+q.h+.05})
    else if(q.drop>REFORM-.35)c.box(q,q.w/2,q.d/2,{style:'range',color:READY,y:q.y+q.h+.05})
  }
  for(const row of course.gates)for(const q of row.doors){
    if(!near(q,13))continue
    const state=openLane(q,t)
    if(state==='open'){
      c.arrow({x:q.x,z:q.z+1.23},{x:q.x,z:q.z-.43},{width:.34,color:READY})
    }else if(state==='closing'){
      c.box(q,q.w/2-.05,q.d/2-.05,{style:'warn',color:HAZARD,progress:1-gateLeft(q,t)/CLOSING})
    }else if(q.rise)c.box(q,q.w/2-.05,q.d/2-.05,{style:'live',color:HAZARD,y:q.y+q.h+.045})
  }
  for(const q of course.sweeps){
    if(!near(q,q.len+10)||Math.abs(p.x-q.x)>q.len+5)continue
    for(let i=0;i<q.arms;i++){
      const g=barAngle(q,t)+i*2*Math.PI/q.arms,dx=Math.cos(g),dz=Math.sin(g)
      const end=barEnd(q),mid=(end+barStart)/2,lead=Math.sign(q.v)
      const tip={x:q.x+dx*q.len,z:q.z+dz*q.len}
      const avoid=p.y>BAR.y+BAR.r||p.ground&&p.dash>0
      c.box({x:q.x+dx*mid,z:q.z+dz*mid},(end-barStart)/2,barWidth(p),
        {style:'live',angle:g,color:HAZARD,alpha:avoid?.39:.88})
      c.arrow(tip,{x:tip.x-dz*lead*1.8,z:tip.z+dx*lead*1.8},{width:.32,color:AIM})
    }
  }
  if(near(bun)){
    const r=course.bun.r
    const k=Math.sign(Math.cos(course.bun.v*t+course.bun.phase))||1
    c.disc(bun,r+.4*p.size,{style:'live',color:HAZARD})
    c.arrow(bun,{x:bun.x+k*2.3,z:bun.z},{color:AIM,width:.35})
  }
  for(const q of rolls)if(near(q,19)&&q.y>PIT){
    const y=v.floor(q.x,q.y,q.z)+.085,dropping=q.y>p.y+1.2
    c.disc(q,rollReach(p),{style:dropping?'warn':'live',color:HAZARD,progress:dropping?1-(q.y-3)/ROLL.lift:1,y})
    if(!dropping)c.arrow(q,{x:q.x,z:q.z+2.4},{width:.35,color:AIM,y})
  }
  for(const b of s.act.balls)if(near(b)&&b.motion){
    const [x,z,owner]=b.motion,speed=Math.hypot(x,z)
    const me=owner===p.id,at={x:b.x+x*2.25/speed,z:b.z+z*2.25/speed}
    const y=v.floor(b.x,b.y,b.z)+.065
    c.arrow(b,at,{color:me?ACTION:AIM,width:.33,y})
    const d=Math.hypot(p.x-b.x,p.z-b.z)||1
    const toward=((p.x-b.x)*x+(p.z-b.z)*z)/(10*d)
    if(!me&&toward>5.5)c.disc(b,ballReach(p),{style:'range',color:HAZARD,y})
  }
  const T=course.train
  if(-p.z>FINISH-19){
    const {line,half,rescue}=boardingWindow(T,course.doors,s.t)
    const q={x:T.x,z:-line}
    c.box(q,half,.14,{style:'charge',color:rescue?ACTION:READY,y:.1})
    c.arrow({x:T.x,z:q.z+2.25},q,{width:.42,color:rescue?ACTION:READY,y:.1})
  }
}
