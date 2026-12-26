import {at,ahead,clamp,distance,fx,go,mix,near,place,pose,rowOf,walk} from '../rules.js'
import {soloPlayer} from './solo.js'
import {noteHands,teammatePlaying} from './ice-help.js'

export const HOOP={pass:.87,scrape:1.42,time:.38,wind:1.7,fan:.55}
export const VENTS=[-5,0,5].map(x=>at(x,1.5))
export const currentHoop=f=>f.rings.find(r=>!r.hit)
export const gustSign=s=>s.part%2?1:-1
export const gust=s=>s.field.rings[0].hit&&s.field.screen<=0?gustSign(s)*6.76:0
export const fanPlace=f=>at(f.kite.x,-4)
// The string is short enough that flying through the first hoop needs a fan.
export function forecast(f,cross,seconds=1){
  const k=f.kite
  const x=clamp(mix(k.x,f.lineX+cross/1.75,1-Math.exp(-seconds*1.75)),-8.2,8.2)
  const h=mix(k.h,clamp(f.line+f.wind*3.8,1.25,8.4),1-Math.exp(-seconds*2.6))
  return {x,h}
}
// The first ring drops the lift and opens the crosswind. Predict this
// transition and a snag on the rim exactly as the live flight does.
function fly(s,dt,active){
  const f=s.field,k=f.kite
  if(f.caught)return
  Object.assign(k,forecast(f,active?gust(s):Math.sin(s.time*1.2)*.76,dt))
  if(!active)return
  const d=Math.hypot(active.x-k.x,active.h-k.h)
  if(d<HOOP.pass){
    active.hit=true;f.scrape=0;f.wind=0
  }else if(d<HOOP.scrape){
    f.scrape+=dt
    if(f.scrape>HOOP.time)f.caught=true
  }else f.scrape=0
}
// Simulate the next second using only the visible stick and line
// velocity. Factor in a dying gust and a screen that expires mid-flight.
export function flightPreview(s,steps=30){
  const f=s.field,lead=s.players[f.pilot],k={...f,kite:{...f.kite},rings:f.rings.map(q=>({...q}))}
  const out=[]
  for(let i=1;i<=steps;i++){
    k.lineX=clamp(k.lineX+lead.vx/30,-7,7)
    k.line=clamp(k.line+f.reel/30,1.3,4.1)
    k.wind=Math.max(0,k.wind-.22/30);k.screen=Math.max(0,k.screen-1/30)
    fly({part:s.part,field:k,time:s.time+(i-1)/30},1/30,currentHoop(k))
    if(i%5===0)out.push({...k.kite})
  }
  return out
}
export const kite={
  start(s){
    const f=s.field,dir=gustSign(s)
    const solo=soloPlayer(s)
    // A single person alternates between the string and the fans, rather
    // than getting the string only once at a full ten-person table.
    const helpers=solo&&s.players.filter(p=>p!==solo)
    f.pilot=!solo?(s.part-1)%s.players.length:s.part%2?solo.i:helpers[(s.part/2-1)%helpers.length].i
    const prior=s._.lastPilot
    s._.secret.changed=prior==null||prior===f.pilot?[]:[prior,f.pilot]
    s._.lastPilot=f.pilot
    f.reel=0;f.lineX=0;f.line=2.5;f.screen=0;f.wind=0;f.caught=false;f.scrape=0
    f.kite={x:0,h:2.5};f.rings=[{x:dir*(3.2+.25*s.part),h:6.5,hit:false},{x:-dir*4.6,h:2.8+.3*(s.part%3),hit:false}]
    f.fans=VENTS.map(()=>0);f.screens=VENTS.map(()=>0)
    let j=0
    for(const p of s.players){
      if(p.i===f.pilot)place(p,at(0,4.25),-Math.PI/2)
      else place(p,at(rowOf(j++,s.players.length-1,Math.min(3,13/(s.players.length-1))),2.4),-Math.PI/2)
    }
  },
  critical(s,p){
    if(soloPlayer(s)||s.field.rings[1].hit)return false
    const pilot=s.field.pilot
    if(p.i===pilot||s.players.length===2)return teammatePlaying(s,p)
    // One relief fan is enough when a larger crew leaves the pilot alone.
    return p.i===(pilot+1)%s.players.length&&teammatePlaying(s,p)&&
      s.players.every(q=>q.i===pilot||!q.bot&&s._.idle[q.i]>=3-1e-6)
  },
  tick(s,keys,dt){
    // The same held keys mean different actions after a handoff. Only the
    // two people trading jobs should need to release them.
    const elapsed=s.time+dt+1e-6
    s.field.rearm=0
    for(const i of s._.secret.changed){
      const c=keys[i]
      if(c.hj<=elapsed&&c.hk<=elapsed)continue
      s.field.rearm|=1<<i
      keys[i]={...c,J:c.J&&c.hj<=elapsed,K:c.K&&c.hk<=elapsed}
    }
    noteHands(s,keys)
    const f=s.field,k=f.kite,lead=s.players[f.pilot],control=keys[f.pilot]
    walk(lead,{...control,z:0},dt,[-7,7,4.25,4.25],5.7)
    f.lineX=lead.x
    f.reel=(+control.K- +control.J)*2.4
    f.line=clamp(f.line+f.reel*dt,1.3,4.1)
    f.wind=Math.max(0,f.wind-dt*.22)
    f.screen=Math.max(0,f.screen-dt)
    for(let j=0;j<3;j++){
      f.fans[j]=Math.max(0,f.fans[j]-dt);f.screens[j]=Math.max(0,f.screens[j]-dt)
    }
    for(const p of s.players){
      if(p===lead)continue
      const c=keys[p.i];walk(p,c,dt,[-7.8,7.8,-.4,4],6.9)
      if(f.rings[1].hit)continue
      const vent=near(VENTS,p,HOOP.wind),j=VENTS.indexOf(vent)
      if(c.J&&f.caught&&ahead(p,fanPlace(f))>.25){
        f.caught=false;f.scrape=-.45;fx(s,'join',p,0,p.i);pose(p,'fan')
      }
      if(!vent)continue
      if(c.J&&!f.rings[0].hit&&ahead(p,fanPlace(f))>0&&f.fans[j]===0){
        f.fans[j]=HOOP.fan
        f.wind=clamp(f.wind+.52)
        fx(s,'wind',p,j,p.i);pose(p,'fan')
      }
      if(c.K&&f.screens[j]<=0){
        f.screen=4;f.screens[j]=4
        pose(p,'raise');fx(s,'shield',vent,j,p.i)
      }
    }
    if(f.caught)return
    const active=currentHoop(f)
    fly(s,dt,active)
    if(!active){
      f.finishedAt??=s.time
      if(s.time-f.finishedAt>=2)s._.skip=true
      return
    }
    if(active.hit)fx(s,'gate',at(active.x,-4),++s.progress)
    else if(f.caught)fx(s,'bump',at(k.x,-4))
  },
  bot(s,p){
    const f=s.field,target=currentHoop(f)
    if(!target)return {}
    if(p.i===f.pilot){
      const dx=target.x-p.x,goal=at(target.x,4.25)
      const high=!f.rings[0].hit
      return {goal,x:clamp(dx,-1,1),fire:!high&&f.line>target.h+.08,dash:high?f.line<3.05:f.line<target.h-.08,hold:true}
    }
    const j=p.i>f.pilot?p.i-1:p.i
    const pad=VENTS[(j+f.pilot+1)%3]
    const q=at(pad.x+(Math.floor(j/3)-1)*1.1,pad.z+.49)
    const focus=fanPlace(f)
    if(s.players[f.pilot].bot&&s.players.some(q=>!q.bot)){
      // When the computer has the line, the people at the vents must
      // still initiate the gust, free snags and set up their windbreak.
      if(distance(p,q)>.49)return go(p,q,.37)
      return {goal:focus,fire:!f.caught&&!f.rings[0].hit&&f.wind>.08&&f.wind<.58}
    }
    if(f.caught)return {x:clamp((focus.x-p.x)*.05,-.3,.3),y:-.27,goal:focus,fire:true}
    if(distance(p,q)>.49)return go(p,q,.37)
    if(f.rings[0].hit)return {goal:q,dash:f.screen<.45}
    if(ahead(p,focus)<.32)return {x:clamp((focus.x-p.x)*.036,-.21,.21),y:-.15,goal:focus}
    return {goal:focus,fire:f.wind<.94,hold:true}
  }
}
