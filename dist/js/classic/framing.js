// Distances in rendered metres. Keep north fixed so changing the framing never
// changes the meaning of a key, a swipe or a shot. Each camera solves for the
// vertical span of the play plane, not a fraction of the entire map.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export const LENSES={
  //               height  phone width  elevation  max pullback
  loot:   {height:9.5,  phone:7.6, tilt:.64, extra:.85},
  bomb:   {height:10.7, phone:8.2, tilt:.75, extra:1.55},
  ball:   {height:10.5, phone:8.05,tilt:.775, extra:2.3},
  boss:   {height:11.5, phone:8.9, tilt:.74, extra:1.5},
  zone:   {height:10.9, phone:8.3, tilt:.71, extra:1.3},
  race:   {height:11.5, phone:8.25,tilt:.714, extra:1.35},
  rhythm: {height:10.3, phone:8.4, tilt:.76, extra:3.85}
}
const world=q=>({x:(q.x-600)/40,z:(q.y-360)/40})

// Frame both drumsticks even for a single beat. Changing colour must not
// change the camera. As the player leaves the pad, ease back to following
// the player so a distant drum cannot pull them out of the shot.
function portraitDrum(plan,me,zone,beat,aspect){
  const pad=world(zone),r=zone.r/40,dx=me.x-pad.x,dz=me.z-pad.z
  const near=clamp((r+2.4-Math.hypot(dx,dz))/2.4,0,1)
  if(!near)return
  const blend=near*near*(3-2*near)
  // Same centres and elliptical outline as the stick marks in rhythm.js.
  const offset=r+beat.perfect*2.05+.57
  const front=.7684*offset+.45/.8,half=.64*offset+.45
  const shift=clamp(dx*.1,-.39,.39)
  const width=Math.max(2*(half+Math.abs(shift))/.86+front*.56*aspect,Math.min(r,Math.abs(dx))*3.18)
  plan.span+=Math.max(0,width/aspect-plan.span)*blend
  plan.x+=(pad.x+shift-plan.x)*blend
  // The near-side rail is allowed to leave the frame. The lower quarter
  // belongs to the joystick and the two independent touch controls.
  plan.z+=(pad.z+Math.max(0,front-.274*plan.span)-plan.z)*blend
}
// A ballot often ends with all ten voters converging on one suspect. Keep
// that group below the ballot, even if it has moved to the far touchline.
export function ballotFrame(players,aspect){
  let left=15,right=-15,back=9,front=-9
  for(const p of players){
    const x=(p.x-600)/40,z=(p.y-360)/40
    left=Math.min(left,x);right=Math.max(right,x)
    back=Math.min(back,z);front=Math.max(front,z)
  }
  // If voters are still spread across all four corners, the near row
  // needs extra perspective room. Tight groups use the closer oblique view.
  const spread=clamp(Math.max((right-left-8)/18,(front-back-5)/11),0,1)
  const span=Math.max(13.6,9.4/aspect,(right-left+5.1)*(1+.21*spread)/aspect,(front-back)*(1.28+.11*spread)+7.3)
  const width=span*aspect,room=Math.max(0,(width-(right-left)-4.5)/2)
  const x=(left+right)/2
  const bias=clamp(x*.22,-Math.min(3.4,room),Math.min(3.4,room))
  const z=(back+front)/2-Math.min(4.4,span*(aspect<.85?.185:.147))*(1-.54*spread)
  return {x:x-bias,z,span,tilt:.845+.201*spread}
}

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
      // At the touchline a tall lens used to spend a quarter of the screen
      // on the bleachers. Leave room below the ball for the kicking foot.
      if(portrait)dz+=.48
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
      // The next drum can jump more than nine metres. Fit its near rim
      // in the travelling frame, then ease back in as the player arrives.
      lead(s.zones[0],.48,4.1)
      pull=Math.min(extra,pull*(portrait?1.26:1.95))
      break
  }
  const span=base+pull*(portrait?.72:1),width=span*aspect
  const drum=s.mode==='rhythm'
  const marginX=width*(drum?(portrait?.235:.277):portrait?.20:.23)
  const x=clamp(me.x+clamp(dx,-marginX,marginX),-Math.max(0,16.5-width*.31),Math.max(0,16.5-width*.31))
  // Bias the view back onto the field at the near sideline. Otherwise
  // more than a third of a tight racing shot can be empty grandstand.
  const ahead=s.mode==='race'?.25:drum?.23:.19,behind=s.mode==='ball'?.145:drum?.168:.09
  const z=clamp(me.z+dz,-Math.max(0,9.8-span*.29),Math.max(0,9.05-span*.46))
  const lift=s.mode==='ball'?.076:s.mode==='race'?.06:.04
  const plan={x:clamp(x,me.x-marginX,me.x+marginX),z:clamp(z,me.z-span*ahead,me.z+span*behind),span,tilt:tilt+(portrait?lift:0)}
  if(drum&&portrait&&s.zones[0]?.r&&s.beat?.perfect)portraitDrum(plan,me,s.zones[0],s.beat,aspect)
  return plan
}
