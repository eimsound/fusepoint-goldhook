// Third-person movement sampled from the match clock. Reload and throw
// phases come straight from the snapshot, including on a spectator join.
import * as T from '../../vendor/three.js'
import {GUNS} from '../fuse-arms.js'
import {U} from './surface.js'

const {PI,abs,atan2,sin,cos,min,max,exp}=Math
const saturate=x=>min(1,max(0,x))
const ramp=(t,a,b)=>{
  const f=saturate((t-a)/(b-a))
  return f*f*(3-2*f)
}
const pulse=(t,a,b,c,d)=>ramp(t,a,b)*(1-ramp(t,c,d))
const at=new T.Vector3(),local=new T.Vector3()

function feed(mag,w,t){
  const out=pulse(t,.16,.34,.43,.65),loose=out>.995
  mag.visible=!loose||w?.tube||w?.id==='r8'
  mag.rotation.set(0,0,0)
  if(w?.tube)mag.position.set(0,0,0)
  else if(w?.id==='r8'){
    const f=pulse(t,.08,.21,.74,.83),angle=ramp(t,.3,.64)*2*PI
    mag.rotation.x=angle
    mag.position.set(0,.039*(1-cos(angle)),-.039*sin(angle)-.093*f)
  }else if(w?.id==='p90')mag.position.set(.042*out,.171*out,-.08*out)
  else if(w?.id==='bizon')mag.position.set(.12*out,-.079*out,-.065*out)
  else{
    const d=w?.group==='heavy'?.157:w?.slot===2?.128:.157
    mag.position.set(w?.slot===2&&w.id!=='tec'?-.034*out:.025*out,-d*out,-.055*out)
    mag.rotation.z=out*(w?.slot===2?-.16:.15)
  }
}

export class OperatorMotion{
  constructor(){
    this.right=new T.Vector3();this.left=new T.Vector3()
    this.flight=false;this.vy=0;this.landing=0;this.height=0
    this.sinceShot=1;this.run=0
  }
  travel(q,dt,down){
    const flying=q.air>.01&&!down,feet=((q.air||0)+(q.elev||0))*U
    const delta=feet-this.height
    if(flying){
      if(!this.flight)this.vy=delta<0?-3:6
      else if(abs(delta)>.0001)this.vy+=(max(-14,min(14,delta/max(.006,dt)))-this.vy)*(1-exp(-dt*33))
    }else if(this.flight&&!down)this.landing=.44+.56*saturate(-this.vy/8)
    this.height=feet;this.flight=flying
    this.landing*=exp(-dt*11)
    this.run+=(saturate(Math.hypot(q.vx||0,q.vy||0)/126)-this.run)*(1-exp(-dt*14))
    this.sinceShot+=dt
  }
  settle(h,q){
    const bend=this.landing+.57*(q.crouch||0)
    h.torso.rotation.z-=bend*.16
    h.head.rotation.z+=bend*.09
    h.bones.legL.rotation.z+=bend*.38
    h.bones.legR.rotation.z+=bend*.16
    h.bones.shinL.rotation.z-=bend*.52
    h.bones.shinR.rotation.z-=bend*.37
    h.bones.body.position.y-=this.landing*.037
  }
  hold(o,q){
    const {model,hero:h,gun,mag,bolt,second,pin,harness}=o
    const w=GUNS[q.gun],dual=q.gun==='dual',knife=q.slot===3,nade=!!model.pin
    const small=w?.slot===2||w?.slot===5,single=knife||nade,short=model.tip[0]<.34
    const frog=h.cast.id==='naiwa',bear=h.cast.id==='dou',mascot=frog||bear
    const t=q.reload>0&&q.reloadMax>0?saturate(1-q.reload/q.reloadMax):0
    const kick=o.kick,offShot=dual&&!!(q.ammo%2),liveThrow=nade&&q.throwing>0
    const ready=nade?saturate(q.pin||0):0,release=liveThrow?saturate(1-q.throwing/.36):0
    const force=q.throwPower==='short'?0:q.throwPower==='long'?1:.53
    const lift=pulse(t,0,.18,.79,1),rack=pulse(t,.715,.812,.848,.934)
    const recoil=pulse(this.sinceShot,.008,.042,.074,.137)
    const crouching=q.crouch||0,step=this.run*sin(h.phase)
    const rise=this.flight?min(1,abs(this.vy)*.11):0
    const draw=ramp(q.draw||0,0,.32),drop=draw*.114+this.landing*.045+o.lean*.07
    const aim=q.pitch||0
    const pitch=atan2(sin(aim)*1.13,cos(aim)*(1.32-o.lean*.23)*(1-.24*crouching))
    const bx=frog?.46:bear?.38:.239,by=frog?.797:bear?.612:.596
    const steady=h.bones.body.position.y*.77
    const height=by+steady+.009*this.run*sin(h.phase*2)-drop
    let x=bx-.033*kick-.028*lift+.023*draw,y=height+.055*lift+.02*rise
    let z=dual||single?mascot?.217:.193:mascot?.055:.092
    let roll=-.51*lift+step*.038+.24*draw+.18*o.lean
    let yaw=dual?.04:.24*lift+step*.013
    let tilt=pitch+kick*(small?.17:.102)-.15*o.lean+.18*lift-.71*draw-.12*rise-.19*this.landing
    const wind=nade?(liveThrow?1-ramp(release,0,.29):ramp(ready,.38,1)):0
    const follow=liveThrow?pulse(release,0,.27,.45,1):0
    if(nade){
      // A lob winds above the shoulder. A short toss stays below the
      // elbow. The projectile is already in the field on release tick 1.
      const meet=liveThrow?0:pulse(ready,0,.24,.54,.87)
      x+=-.028+wind*(-.112-.042*force)+follow*.13-.028*meet
      y+=-.057+wind*(-.116+.36*force)+follow*(.013+.14*(1-force))
      z+=wind*.089-follow*.102-.147*meet
      yaw=-wind*.51+follow*.3
      tilt=.12+wind*(force-.5)*.73+.31*follow
      roll=-.15-wind*.35
      h.torso.rotation.y+=wind*.43-follow*.5
      h.torso.rotation.z+=wind*.11-follow*.19
      h.head.rotation.y-=wind*.36-follow*.4
    }else if(knife){
      const slash=pulse(this.sinceShot,0,.09,.13,.37)
      x+=.089*slash;y-=.13+.017*slash;z-=.27*slash
      tilt=.24+.44*aim+.26*slash-.77*draw
      yaw=-.03+.82*slash;roll=.22+.76*slash
      h.torso.rotation.y-=.47*slash
    }else{
      // Turn the shoulders into the stock without turning the muzzle
      // away from the simulated aim direction.
      const twist=(mascot?.04:dual?.025:small?.24:.36)+lift*.11
      h.torso.rotation.y-=twist;h.head.rotation.y+=twist
      h.head.rotation.z-=.16*lift;h.torso.rotation.z-=.052*lift
    }
    const size=(short?1.12:.98)*(mascot?1.15:1)
    gun.scale.setScalar(size)
    gun.position.set(x,y,z)
    gun.rotation.set(roll,yaw,tilt-(offShot?.12*kick:0),'YXZ')
    gun.updateMatrix()
    gun.visible=gun.visible&&!liveThrow
    const pump=w?.mode==='pump'?pulse(this.sinceShot,.106,.236,.285,.49):0
    const cycle=w?.mode==='bolt'?pulse(this.sinceShot,.126,.285,.384,.61):0
    const moving=w?.mode==='bolt'?.062*cycle:w?.mode==='pump'?.065*pump:(.017*recoil+.017*kick)
    const open=small&&!q.ammo&&q.ammo!==undefined&&q.gun!=='r8'&&t<.85?.027:0
    bolt.position.x=-max(offShot?0:moving,open,w?.tube?0:rack*.046)
    if(model.mag)feed(mag,w,dual?t*1.84:t)
    if(model.pin){
      pin.visible=!liveThrow&&ready<.76
      pin.position.fromArray(model.pin)
      const pull=ramp(ready,.25,.78)
      pin.position.x-=.038*pull;pin.position.z-=.073*pull;pin.position.y+=.046*pull
      pin.rotation.set(.35*pull,-.2*pull,.12*pull)
    }
    const {right,left}=this
    if(nade)right.set(-.004,-.008,.016)
    else if(knife)right.set(-.027,.046,.008)
    else right.set(-.022,-.041,.012)
    right.applyMatrix4(gun.matrix)
    this.useLeft=true
    if(dual){
      second.scale.copy(gun.scale)
      second.position.set(x+.026*(offShot?-1:1)*kick,y-.021*lift,-z)
      second.rotation.set(-roll,-yaw,tilt+(offShot?0:-.12*kick),'YXZ')
      second.children[1].position.x=offShot?-moving:0
      feed(second.children[0],w,(t-.425)*1.86)
      second.updateMatrix()
      left.set(-.022,-.041,-.012).applyMatrix4(second.matrix)
    }else if(nade){
      const hook=pulse(ready,0,.26,.66,1)
      left.set(bx-.046,height-.093,-.183)
      if(liveThrow)left.x-=follow*.16
      else left.lerp(at.copy(pin.position).applyMatrix4(gun.matrix),hook)
    }else if(knife){
      this.useLeft=false
    }else{
      const dist=small?.005:min(model.fore*.73,mascot?.032:.094)
      left.set(dist-.062*pump,small?-.046:-.021,mascot?-.052:small?-.033:-.043)
      if(t>0&&w?.tube){
        const insert=pulse(t,.015,.26,.78,.99)
        left.lerp(at.set(.072,-.062,-.033),insert)
        if(t>.06&&t<.79){
          const shell=harness.shell
          shell.visible=true
          shell.position.copy(left).applyMatrix4(gun.matrix)
          shell.position.y+=.026
          shell.quaternion.copy(gun.quaternion)
          shell.rotation.z+=.45*(1-insert)
        }
      }else if(t>0&&model.mag){
        const grip=pulse(t,0,.128,.646,.743),boltGrip=pulse(t,.674,.756,.872,.964)
        if(q.gun==='r8')at.set(0,.028,-.044)
        else if(q.gun==='p90')at.set(.064,.091,-.019)
        else if(q.gun==='bizon')at.set(.128,-.013,-.034)
        else at.set(model.magX,small?-.074:w?.group==='sniper'?-.044:-.055,w?.group==='heavy'?-.069:-.024)
        if(q.gun!=='r8')at.applyQuaternion(mag.quaternion)
        at.add(mag.position)
        left.lerp(at,grip)
        left.z-=.046*sin(grip*PI)
        if(model.handle&&w?.mode!=='bolt')left.lerp(at.fromArray(model.handle).add(bolt.position),boltGrip)
      }
      if(model.handle&&w?.mode==='bolt'){
        const touch=max(cycle,pulse(t,.66,.74,.88,.97))
        right.lerp(local.fromArray(model.handle).add(bolt.position).applyMatrix4(gun.matrix),touch)
      }
      left.applyMatrix4(gun.matrix)
    }
    this.fireLeft=offShot
  }
}
