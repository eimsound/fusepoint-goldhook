// Distances in rendered metres. Keep north fixed so changing the framing never
// changes the meaning of a key, a swipe or a shot. Each camera solves for the
// vertical span of the play plane, not a fraction of the entire map.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export const LENSES={
  //               height  phone width  elevation  max pullback
  loot:   {height:9.5,  phone:7.6, tilt:.64, extra:.85},
  bomb:   {height:10.7, phone:8.2, tilt:.75, extra:1.55},
  ball:   {height:10.9, phone:8.3, tilt:.70, extra:2.3},
  boss:   {height:11.5, phone:8.9, tilt:.74, extra:1.5},
  zone:   {height:10.9, phone:8.3, tilt:.71, extra:1.3},
  race:   {height:11.8, phone:8.5, tilt:.66, extra:1.35},
  rhythm: {height:10.3, phone:8.4, tilt:.76, extra:2.1}
}
const world=q=>({x:(q.x-600)/40,z:(q.y-360)/40})
export function composition(s,p,me,aspect,full=false){
  if(full)return {x:0,z:.65,span:Math.max(35/aspect,21),tilt:.94}
  const {height,phone,tilt,extra}=LENSES[s.mode]
  const portrait=aspect<.85
  const base=Math.max(height,phone/aspect)
  let dx=0,dz=0,pull=0
  const lead=(point,amount,far)=>{
    if(!point)return
    const q=world(point),x=q.x-me.x,z=q.z-me.z
    // Keep the player foremost, with an extra step of space when a moving
    // objective recedes. A long cross or a respawn cannot drag the lens away.
    dx=x*amount;dz=z*amount
    pull=clamp((Math.hypot(x,z)-far)*.35,0,extra)
  }
  switch(s.mode){
    case 'loot':
      if(p.bag>=5)lead(s.zones[0],.17,6)
      dx+=me.vx*.12;dz+=me.vz*.1
      break
    case 'bomb':{
      const carrier=s.players.find(q=>q.id===s.holder)
      lead(carrier&&carrier!==p?carrier:s.zones[0],.29,5)
      break
    }
    case 'ball':
      lead(s.ball,.39,4.8)
      dx+=(p.team?-.85:.85)
      break
    case 'boss':
      lead(s.boss,.34,5.5)
      // The beast occupies more vertical room than its footprint.
      dz-=.48
      break
    case 'zone':{
      const next=s.zones.reduce((best,q)=>{
        const d=Math.hypot(q.x-p.x,q.y-p.y)
        return d<best.d?{d,q}:best
      },{d:Infinity})
      lead(next.q,.26,4.5)
      dx+=me.vx*.15;dz+=me.vz*.12
      break
    }
    case 'race':
      lead(s.zones.find(z=>z.type==='gate'&&z.n===p.next),.23,6)
      dx+=me.vx*.24;dz+=me.vz*.22
      break
    case 'rhythm':
      lead(s.zones[0],.42,4.6)
      break
  }
  const span=base+pull*(portrait?.72:1),width=span*aspect
  const marginX=width*(portrait?.20:.23)
  const x=clamp(me.x+clamp(dx,-marginX,marginX),-Math.max(0,16.5-width*.31),Math.max(0,16.5-width*.31))
  // Bias the view back onto the field at the near sideline. Otherwise
  // more than a third of a tight racing shot can be empty grandstand.
  const ahead=s.mode==='race'?.25:.19,behind=s.mode==='ball'?.145:.09
  const z=clamp(me.z+dz,-Math.max(0,9.8-span*.29),Math.max(0,9.05-span*.46))
  return {x:clamp(x,me.x-marginX,me.x+marginX),z:clamp(z,me.z-span*ahead,me.z+span*behind),span,tilt:tilt+(portrait?.04:0)}
}
