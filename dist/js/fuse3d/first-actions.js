// First-person animation is sampled from the authoritative phase, including
// after a dropped packet or a spectate switch. All distances are in metres.
import * as T from '../../vendor/three.js'
const {sin,cos,PI,exp,abs,min,max,hypot,atan2}=Math
export const clamp=t=>max(0,min(1,t))
export const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
export const ramp=(t,a,b)=>ease((t-a)/(b-a))
export const pulse=(t,a,b,c,d)=>ramp(t,a,b)*(1-ramp(t,c,d))
const mix=(u,v,t)=>u+(v-u)*t
const damp=(a,b,rate,dt)=>mix(a,b,1-exp(-rate*dt))
const peak=(t,mid,width)=>exp(-(((t-mid)/width)**2))
const radians=a=>atan2(sin(a),cos(a))
const v=()=>new T.Vector3()

// Sight motion from the torso and a wrist spring, separate from camera
// recoil. The world camera stays authoritative for every shot.
export class CarryMotion{
  constructor(){this.reset()}
  reset(){
    this.time=this.step=this.sway=this.pitchLag=this.run=this.dash=0
    this.side=this.forward=this.brake=this.crouch=this.flight=this.land=0
    this.air=this.lastHeight=this.airSpeed=this.rise=this.sink=0
    this.phase='ground';this.yaw=this.pitch=null
    this.shot=10;this.count=0
  }
  fire(){this.shot=0;this.count++}
  update(p,dt,yaw,pitch,steady){
    const gain=steady?.42:1,rate=1/max(.008,dt)
    this.time+=dt;this.shot+=dt
    const turn=radians(yaw-(this.yaw??yaw))*rate
    const tilt=(pitch-(this.pitch??pitch))*rate
    this.yaw=yaw;this.pitch=pitch
    this.sway=damp(this.sway,min(1,max(-1,turn*.16)),13,dt)
    this.pitchLag=damp(this.pitchLag,min(1,max(-1,tilt*.19)),14,dt)
    const vx=p.vx||0,vz=p.vy||0
    const speed=clamp(hypot(vx,vz)/134),air=max(0,p.air||0)
    const stride=speed*(p.walk?.67:1)*(air>.01?.12:1)
    this.step+=dt*stride*(10.8-2.1*this.crouch)
    this.side=damp(this.side,max(-1,min(1,(-sin(yaw)*vx+cos(yaw)*vz)/138)),9,dt)
    this.forward=damp(this.forward,max(-1,min(1,(cos(yaw)*vx+sin(yaw)*vz)/138)),8,dt)
    this.brake=damp(this.brake,(this.run-stride)*1.8,13,dt)
    this.run=damp(this.run,stride,8.4,dt)
    this.dash=damp(this.dash,p.dashing>0?1:0,16,dt)
    this.crouch=damp(this.crouch,clamp(p.crouch||0),15,dt)
    // Air is measured from the current floor. Use absolute height for
    // speed so that stepping over a ledge doesn't create a fake launch.
    const height=(p.elev||0)+air
    if(air>.005){
      const dy=height-this.lastHeight
      if(!this.air){
        this.flight=0;this.airSpeed=0
        this.rise=dy>.01?1:0
      }
      if(abs(dy)>.001&&this.time>dt)this.airSpeed=damp(this.airSpeed,max(-1,min(1,dy*rate/105)),21,dt)
      this.flight+=dt
      this.phase=this.flight<.15&&this.rise>.05?'takeoff':this.airSpeed<-.14?'descent':'air'
    }else if(this.air>.005){
      this.land=clamp(.35+max(-this.airSpeed,this.flight*.85));this.phase='land';this.flight=0
    }else if(this.land<.012)this.phase='ground'
    this.rise*=exp(-dt*10)
    this.sink=damp(this.sink,air>.005?1:0,12,dt)
    this.land*=exp(-dt*11.5)
    this.air=air;this.lastHeight=height
    this.gain=gain
  }
  // Recoil curves are evaluated in elapsed seconds, not a per-frame
  // multiplier. Bolt and pump weapons need a real post-shot action.
  recoil(w){
    const t=this.shot
    const strong=w?.mode==='bolt'||w?.group==='shotgun',small=w?.group==='smg'
    const kick=(strong?1.26:small?.64:w?.group==='pistol'?.93:.87)
    this.kick=kick*exp(-t*18)
    this.flip=kick*(1-exp(-t*90))*exp(-t*9)*cos(t*11)
    this.twist=(this.count%2?1:-1)*this.flip
    this.press=pulse(t,-.018,.008,.048,.125)
    this.slide=w?.mode==='pump'||w?.mode==='bolt'?0:pulse(t,-.012,.022,.034,.094)
    this.pump=w?.mode==='pump'?pulse(t,.118,.246,.298,.434):0
    const bolt=w?.mode==='bolt'?t/min(1.08,51/w.rpm):1
    this.boltReach=pulse(bolt,.051,.281,.784,.987)
    this.boltLift=pulse(bolt,.276,.377,.69,.782)
    this.boltDraw=pulse(bolt,.373,.51,.548,.691)
    this.boltOpen=pulse(bolt,.09,.16,.85,.98)
    this.slice=pulse(t,.013,.094,.14,.345)
  }
}

export function loadingKind(id,w){
  if(w?.tube)return 'tube'
  if(id==='r8')return 'drum'
  if(id==='dual')return 'dual'
  if(id==='p90')return 'top'
  if(id==='bizon')return 'helix'
  if(w?.group==='heavy')return 'box'
  if(w?.group==='pistol'&&id!=='tec')return 'pistol'
  if(['aug','famas','mag7'].includes(id))return 'rear'
  return 'mag'
}
const offset=v(),pivot=v()
// Magazine transform with an actual extraction pivot at the attachment,
// not the gun origin. Rock a curved magazine clear before dropping it.
function swing(m,point,x,y,z,rx,ry,rz){
  m.rotation.set(rx,ry,rz,'YXZ')
  m.position.set(x,y,z).add(point).sub(offset.copy(point).applyQuaternion(m.quaternion))
}
export class Loading{
  constructor(){
    this.grasp=v();this.center=v();this.size=v()
    this.lift=0
  }
  configure(model,w,id,mag){
    this.kind=loadingKind(id,w);this.lift=0
    this.curved=['ak','galil','mp5','sg','ump'].includes(id)
    this.handgun=w?.group==='pistol'
    this.gripFed=this.kind==='pistol'||this.kind==='dual'||id==='mac'||id==='mp7'||id==='mp9'
    const g=mag.geometry
    if(!g.boundingBox)g.computeBoundingBox()
    g.boundingBox.getCenter(this.center);g.boundingBox.getSize(this.size)
    const x=model?.magX??.118
    if(this.kind==='helix')this.grasp.set(.24,0,0)
    else if(this.kind==='top')this.grasp.set(.057,.086,0)
    else if(this.kind==='drum')this.grasp.set(.018,.039,0)
    else if(this.kind==='box')this.grasp.set(.105,-.098,0)
    else this.grasp.set(x+(this.curved?.027:.005),g.boundingBox.min.y+min(.04,this.size.y*.3),0)
    this.mount=x
  }
  update(p,dt){
    const active=p.reload>0&&p.reloadMax>0&&p.slot!==3&&p.slot!==4&&p.slot!==5
    const kind=this.kind,tube=kind==='tube',dual=kind==='dual'
    const t=active?clamp(1-p.reload/p.reloadMax):0
    this.empty=!p.ammo&&active
    this.on=active;this.t=t
    this.lastShell=p.reserve===1||p.ammo+1>=p.mag
    // Keep the hand by the loading port as successive shells arrive.
    // On a fire interrupt the arm can return without a full extra cycle.
    this.lift=tube?damp(this.lift||0,active?1:0,19,dt):pulse(t,0,.155,.824,1)
    this.reach=tube?this.lift*(1-(this.lastShell?ramp(t,.79,1):0)):
      kind==='drum'?pulse(t,.017,.155,.847,.987):pulse(t,.017,.156,this.empty?.719:.665,.807)
    this.knob=active&&this.empty&&!tube&&kind!=='drum'&&!dual?
      pulse(t,.665,.753,.89,.984):0
    this.pull=active&&this.empty&&!tube&&kind!=='drum'?pulse(t,.755,.821,.845,.901):0
    this.slap=active?(tube?peak(t,.705,.049)*.005:peak(t,.619,.023)*.011+peak(t,.893,.019)*.005*this.knob):0
    this.release=pulse(t,.347,.379,.403,.439)
  }
  magazine(m,spare,offhand=false){
    const t=this.t,kind=this.kind,side=offhand?-1:1
    m.position.set(0,0,0);m.rotation.set(0,0,0)
    spare.visible=false
    if(!this.on||kind==='tube')return
    if(kind==='drum'){
      const swung=pulse(t,.135,.275,.755,.904)
      swing(m,this.grasp,0,-.014*swung,-.097*swung,ramp(t,.31,.762)*PI*2,0,0)
      return
    }
    const u=kind==='dual'?clamp(t*1.34-(offhand?.29:.035)):t
    const out=ramp(u,.154,.315),back=ramp(u,.446,.616)
    const gap=out-back,drop=pulse(u,.223,.39,.423,.55)
    const top=kind==='top',horizontal=kind==='helix'
    const deep=kind==='box'?.185:kind==='rear'?.15:horizontal?.076:top?.113:.158
    const rock=this.gripFed?.133*ramp(gap,.63,.99):
      (this.curved?.31:top?-.07:horizontal?.22:.08)*pulse(u,.137,.205,.529,.618)
    const x=horizontal?.086*gap:(this.gripFed?-.036:.016)*gap
    const z=-(top?.218*pulse(u,.154,.27,.494,.616):(kind==='rear'?.113:.062)*drop)*side
    const belt=kind==='dual'?0:pulse(u,.248,.369,.417,.527)
    const y=(top?1:-1)*gap*deep-(top?.032:.075)*drop-(top?.74:.282)*belt
    pivot.set(this.mount,top?.09:0,0)
    swing(m,pivot,x,y,z,-drop*.25*side,drop*.14*side,rock)
    m.visible=!(u>.316&&u<.409)
    // The support palm carries a box all the way to the belt. Exchange
    // the empty mag for a fresh one below the film gate. Dual pistols
    // have no free hand, so both magazines instead fall clear.
    if(kind!=='dual'){
      if(u>.316&&u<.379){
        spare.visible=true
        spare.position.copy(m.position);spare.quaternion.copy(m.quaternion)
      }
      return
    }
    // After separation the old magazine carries on along its own arc;
    // the replacement approaches from the belt, never through the weapon.
    if(u>=.316&&u<.54){
      const f=(u-.316)/.224
      const travel=(.224*f)*2.6
      const d=.735
      spare.visible=true
      swing(spare,pivot,-.036+f*.135,
        -deep-.075*d-travel*travel-.21*f,
        -.062*d*side+.162*f*side,
        (-.25*d-.65*f)*side,(d*.14+.36*f)*side,rock+f*1.3)
    }
  }
}

// Small props use one material and a combined geometry. They disappear
// between reloads and do not add a permanent draw to the weapon pass.
function prop(parts,material){
  const geos=parts.map(([r,h,x,c,z=0,y=0])=>{
    const g=new T.CylinderGeometry(r,r,h,14,1).toNonIndexed()
    g.rotateZ(-PI/2);g.translate(x,y,z)
    const color=new T.Color(c),a=g.attributes.position
    const rgb=new Float32Array(a.count*3)
    for(let i=0;i<a.count;i++)color.toArray(rgb,3*i)
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    return g
  })
  const g=T.BufferGeometryUtils.mergeGeometries(geos)
  for(const item of geos)item.dispose()
  const mesh=new T.Mesh(g,material);mesh.visible=false;mesh.frustumCulled=false
  return mesh
}
export function shell(material){
  return prop([[.0104,.053,0,0xb33725],[.0115,.011,-.029,0xb4854b],
    [.0125,.002,-.035,0xffcc74],[.004,.0026,-.035,0x927b61],
    [.0109,.002,.026,0x712110],[.0108,.003,.019,0xdcb371]],material)
}
export function loader(material){
  const parts=[[.036,.021,-.027,0x29313b],[.025,.026,-.048,0x414e56]]
  for(let i=0;i<8;i++){
    const a=PI*i/4,y=.025*sin(a),z=.025*cos(a)
    parts.push([.0059,.035,0,0xb48248,z,y],[.0056,.01,.02,0xb69873,z,y])
  }
  return prop(parts,material)
}
