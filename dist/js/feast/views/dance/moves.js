// Group choreography on top of the shared hero rig. Called after Hero.update, which
// resets most joints each frame; the few it leaves alone are restored here.
const mix=(a,b,k)=>a+(b-a)*k,TAU=Math.PI*2
const ease=x=>x<0?0:x>1?1:x*x*(3-2*x)
const HEADING={L:Math.PI,R:0,U:-Math.PI/2,D:Math.PI/2}
const rig=h=>h.body&&h.torso&&h.head&&h.arms?.length===2&&h.legs?.length===2
export function rest(h){
  if(!rig(h))return
  const r=h._dance??={ty:h.torso.position.y,hx:h.head.position.x,hy:h.head.position.y,ay:h.arms.map(a=>a.position.y),ax:h.arms.map(a=>a.position.x)}
  h.torso.position.set(0,r.ty,0);h.head.position.set(r.hx,r.hy,0)
  h.torso.rotation.x=h.torso.rotation.y=h.head.rotation.x=h.head.rotation.y=0;h.body.position.x=h.body.position.z=0
  h.arms.forEach((a,i)=>{a.position.y=r.ay[i];a.position.x=r.ax[i]});h.legs.forEach(l=>{l.rotation.x=0})
}
// Bend the trunk at the hips and take head and shoulders along with it.
function trunk(h,forward,side,turn=0){
  const r=h._dance,s=Math.sin(forward),c=Math.cos(forward),w=Math.sin(side),low=r.ty-.22
  const carry=(o,y,x)=>{const d=y-low;o.position.x=x*c+d*s;o.position.y=low+d*c*Math.cos(side)-x*s;return d*w}
  h.torso.position.set(.22*s,low+.22*c,.22*w);h.torso.rotation.z=-forward;h.torso.rotation.x=side;h.torso.rotation.y=turn
  h.head.position.z=carry(h.head,r.hy,r.hx)
  h.arms.forEach((a,i)=>carry(a,r.ay[i],r.ax[i]))
}
// Each relative brings a signature groove, so a crowd never looks cloned.
const GROOVE=[
  (k,b)=>({arm:[[.35,.9*Math.sin(k)],[.35,-.9*Math.sin(k)]],side:.2*Math.sin(k),fwd:.05,turn:.25*Math.sin(k),head:.12*Math.sin(k)}),
  (k,b)=>({arm:[[1.05+.45*Math.sin(k*2),.25],[1.05+.45*Math.sin(k*2),.25]],side:.1*Math.sin(k),fwd:.16+.1*Math.cos(k*2),turn:0,head:.2*Math.cos(k*2)}),
  (k,b)=>{const up=Math.floor(b/2)%2;return {arm:[0,1].map(i=>i===up?[2.35+.18*Math.sin(k*2),.5]:[.75,-.35]),side:(up?-.2:.2),fwd:0,turn:up?.35:-.35,head:.1*Math.sin(k*2)}},
  (k,b)=>({arm:[[1.1+.7*Math.sin(k),.9],[1.1-.7*Math.sin(k),.9]],side:.3*Math.sin(k),fwd:.02,turn:.15*Math.cos(k),head:-.25*Math.sin(k)}),
  (k,b)=>{const q=Math.round(Math.sin(k)*2)/2;return {arm:[[.2,1.35+q*.7],[.2,1.35-q*.7]],side:0,fwd:.08*q,turn:.5*q,head:.3*q}}
]
export function dancer(h,{beat,t,facing,code,age,amount=1,streak=0,style=0}){
  if(!rig(h)||amount<=.01)return
  const k=beat*Math.PI,f=beat-Math.floor(beat),drop=Math.pow(1-f,2),hype=1+Math.min(8,streak)*.05
  const g=GROOVE[style%GROOVE.length](k,beat),hold=.3,e=code&&age>=0&&age<.62?ease(age/.07)*(1-ease((age-hold)/.3)):0
  let fwd=g.fwd*hype,side=g.side*hype,turn=g.turn,head=g.head*.6,y=-.055*drop,q=1-.09*drop*hype,slide=0
  const arm=g.arm.map(a=>[...a]),leg=[[0,.32*Math.sin(k)],[0,-.32*Math.sin(k)]]
  if(e>0){
    let to
    if(code==='J')to={arm:[[2.55,.2],[2.55,.2]],leg:[[.55,.5],[.55,-.5]],fwd:-.1,side:0,turn:0,head:-.15,y:0,q:1.1}
    else if(code==='S')to={arm:[[.35,-1.5],[.35,-1.5]],leg:[[.08,.12],[.08,.12]],fwd:1.28,side:0,turn:0,head:.35,y:-.02,q:.97,slide:-.2}
    else if(code==='F'){const w=.24*Math.sin(age*34);to={arm:[[2.72+w,.1],[2.72-w,.1]],leg:[[.16,0],[.16,0]],fwd:-.12,side:.06*Math.sin(age*17),turn:0,head:-.22,y:.05,q:1.09}}
    else{
      const rel=HEADING[code]-facing,s=Math.sin(rel),c=Math.cos(rel),hop=Math.sin(Math.PI*Math.min(1,age/.28))
      to={arm:[[1.5+.9*s,.5*c],[1.5-.9*s,.5*c]],leg:s?[[s<0?.75:.1,0],[s>0?.75:.1,0]]:[[.05,c*.8],[.05,-c*.8]],fwd:c*.42,side:s*.42,turn:0,head:0,y:.2*hop,q:1+.06*hop}
    }
    fwd=mix(fwd,to.fwd,e);side=mix(side,to.side,e);turn=mix(turn,to.turn,e);head=mix(head,to.head,e);y=mix(y,to.y,e);q=mix(q,to.q,e);slide=mix(0,to.slide||0,e)
    for(const i of [0,1])for(const j of [0,1]){arm[i][j]=mix(arm[i][j],to.arm[i][j],e);leg[i][j]=mix(leg[i][j],to.leg[i][j],e)}
  }
  apply(h,{fwd,side,turn,head,y,q,slide,arm,leg,facing},amount)
}
function apply(h,p,k){
  const b=h.body,was=-b.rotation.y,a=was+Math.atan2(Math.sin(p.facing-was),Math.cos(p.facing-was))*k
  trunk(h,p.fwd*k,p.side*k,p.turn*k)
  b.rotation.set(0,-a,0);b.position.set(Math.cos(a)*p.slide*k,b.position.y*(1-k)+p.y*k,Math.sin(a)*p.slide*k)
  const q=mix(b.scale.y,p.q,k);b.scale.set(1/Math.sqrt(q),q,1/Math.sqrt(q));h.head.rotation.z=-p.fwd*.35*k-p.head*k
  h.arms.forEach((o,i)=>o.rotation.set(mix(o.rotation.x,(i?-1:1)*p.arm[i][0],k),0,mix(o.rotation.z,p.arm[i][1]-p.fwd*.2,k)))
  h.legs.forEach((o,i)=>{o.rotation.x=(i?-1:1)*p.leg[i][0]*k;o.rotation.z=mix(o.rotation.z,p.leg[i][1],k)})
}
// The lights are back: everybody freezes in the middle of whatever they were doing.
export function caught(h,facing,seed,t,k){
  if(!rig(h))return
  const shake=Math.sin(t*47+seed*9)*.05,s=seed%3
  const arm=s===0?[[2.3+shake,.3],[2.3-shake,.3]]:s===1?[[.3,1.9+shake],[1.6+shake,-.3]]:[[1.35+shake,.2],[1.35-shake,.2]]
  apply(h,{fwd:s===1?.3:-.08,side:shake,turn:0,head:-.1,y:-.06,q:.95,slide:0,arm,leg:[[.3,.4],[.3,-.4]],facing},k)
}
// Kicking legs: the only part of a guest that still sticks out of the cannon.
export function stuffed(h,at,tilt,t){
  if(!rig(h))return
  h.group.visible=true;h.group.position.set(at.x,at.y,at.z);h.body.position.set(0,0,0);h.body.rotation.set(0,0,0);h.body.scale.set(.72,1,.72)
  h.group.rotation.set(0,0,tilt);h.legs.forEach((o,i)=>{o.rotation.z=Math.sin(t*19+i*Math.PI)*.95;o.rotation.x=(i?-1:1)*.35})
}
export {TAU}
