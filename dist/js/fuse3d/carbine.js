// The gun's grip is the origin. +X goes to the muzzle, +Y goes up,
// +Z points to the player's right. Only the camera root is in world space.
import * as T from '../../vendor/three.js'
import {ornament} from '../kit/lantern.js'
import {weaponModel,fitGun,iron} from './armory.js'
import {GUNS} from '../fuse-arms.js'
import {Handiwork} from './handiwork.js'
import {Glove,gloveMaterial} from './gloves.js'
import {CarryMotion,Loading,shell,loader,ease,ramp,pulse,clamp} from './first-actions.js'

export const SIGHT=.118,MUZZLE=[.6,.04,0]
const {PI,sin,cos,exp,min,max,abs}=Math
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const rotation=new T.Euler()
const Q=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))
const TURN=Q(0,PI/2,0),GRIP=Q(0,0,-.205)
const UNDER=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(V(0,0,1),V(1,0,0),V(0,1,0)))
const FORE=UNDER.clone().multiply(Q(0,0,.24))
const SIDE=Q(0,-.09,-.18),PINCH=Q(0,-.09,-.11),LOOSE=Q(.23,-.32,.12)
const CUP=Q(-.235,-.058,.16)
const BLADE=Q(0,0,PI/2),PALM=Q(0,-.655,.09),RING=Q(0,-.751,.081)
const tip=V(),point=V(),terminal=V(),pole=V(),temp=V(),other=V()
const q=new T.Quaternion(),rot=new T.Quaternion(),inverse=new T.Matrix4()
const mix=(a,b,t)=>a+(b-a)*t
function setPose(node,x,y,z,rx,ry,rz){
  node.position.set(x,y,z)
  node.quaternion.setFromEuler(rotation.set(rx,ry,rz,'YXZ')).multiply(TURN)
  node.updateMatrix()
}
function poseHand(hand,gun,x,y,z,angle){
  hand.position.set(x,y,z).applyMatrix4(gun.matrix)
  hand.quaternion.copy(gun.quaternion).multiply(angle)
}
function approach(hand,gun,at,angle,amount,arc=0){
  hand.position.lerp(temp.copy(at).applyMatrix4(gun.matrix),amount)
  hand.quaternion.slerp(q.copy(gun.quaternion).multiply(angle),amount)
  // Withdraw on the outside of the receiver. The wrist doesn't get to
  // pass through it on the shortest route between attachment points.
  hand.position.x+=hand.side*arc*4*amount*(1-amount)
}
function withdraw(hand,gun,amount,dy){
  // Let the fingertips clear the far face first. The middle of the
  // transfer can then arc around (rather than through) the receiver.
  const wave=pulse(amount,0,.072,.897,1)
  hand.position.add(temp.set(0,-dy*wave,0).applyQuaternion(gun.quaternion))
}

export class Arms{
  constructor(scene){
    this.material=iron()
    this.fabric=gloveMaterial()
    this.root=new T.Group();this.root.name='武器';scene.add(this.root)
    this.gun=new T.Group();this.root.add(this.gun)
    const part=(name,parent=this.gun)=>{
      const m=ornament(name,this.material);m.frustumCulled=false;parent.add(m);return m
    }
    this.body=part('brocade')
    this.mag=part('capsule')
    this.bolt=part('slide')
    this.offhand=this.gun.clone();this.offhand.visible=false;this.root.add(this.offhand)
    this.offhand.children.forEach(o=>o.material=this.material)
    this.charm=part('knot');this.charm.position.set(.205,.03,-.026)
    this.pin=part('slide');this.pin.visible=false
    this.loose=part('capsule');this.loose.visible=false
    this.offLoose=part('capsule',this.offhand);this.offLoose.visible=false
    this.cartridge=shell(this.material);this.loader=loader(this.material)
    this.gun.add(this.cartridge,this.loader)
    this.right=new Glove(1,this.fabric);this.left=new Glove(-1,this.fabric)
    this.armR=this.right.sleeve;this.armL=this.left.sleeve
    this.root.add(this.armR,this.armL,this.right,this.left)
    this.craft=new Handiwork(this.material);this.root.add(this.craft.root)
    this.motion=new CarryMotion();this.load=new Loading()
    this.muzzle=V();this.swing=[0,0];this.model=null;this.last=null
    this.blast=this.kick=0
  }
  flare(value){
    this.blast=value
    this.material.userData.flash.value=this.fabric.userData.flash.value=value
  }
  fire(event,power=1){this.motion.fire();this.heavy=!!event?.heavy;this.kick=1;this.flare(typeof event==='number'?event:power)}
  // Lower the old model first; replace it while it is clear of the view,
  // then bring the selected weapon up for the remainder of the draw time.
  switchTo(p,dt){
    const id=p.gun||''
    if(id===this.id){this.switching=null;return p}
    if(this.last&&p.draw>0&&!this.last.throwing&&!this.last.dead&&!p.dead){
      if(this.switching?.to!==id)this.switching={to:id,t:0,duration:min(.17,max(.065,(p.draw+dt)*.2))}
      const a=this.switching
      a.t+=dt
      if(a.t<a.duration&&p.draw>.115)return {...this.last,draw:ramp(a.t,0,a.duration),reload:0,pin:0}
    }
    this.switching=null;this.id=id;this.model=weaponModel(id)
    this.drawSpan=0
    this.motion.shot=10;this.blast=0
    const {model}=this
    fitGun(model,this.body,this.mag,this.bolt,this.pin)
    // Include the ring, housing and turret, which can sit several cm
    // above the optical axis. Read immutable bounds once per weapon.
    if(!this.body.geometry.boundingBox)this.body.geometry.computeBoundingBox()
    this.optic=clamp((this.body.geometry.boundingBox.max.y-.108)/.077)
    this.pin.visible=false
    this.body.visible=true;this.charm.visible=!model
    this.loose.geometry=this.mag.geometry
    this.load.configure(model,GUNS[id],id,this.mag)
    this.offhand.visible=id==='dual'
    if(id==='dual'){
      const [body,mag,bolt]=this.offhand.children
      fitGun(model,body,mag,bolt)
      this.offLoose.geometry=mag.geometry
    }
    return p
  }
  update(player,dt,zoom,yaw,pitch,camera,narrow,steady=false){
    dt=min(.18,max(.0001,dt||1/60))
    this.root.position.copy(camera.position);this.root.quaternion.copy(camera.quaternion)
    this.root.visible=!player.dead
    const m=this.motion,load=this.load
    if(this.viewer!==player.id||this.wasDead&&!player.dead){
      this.viewer=player.id;m.reset();this.last=null;this.switching=null
    }
    this.wasDead=player.dead
    const p=this.switchTo(player,dt)
    if(p===player){
      this.last??={}
      // A practice snapshot may re-use the same player object.
      for(const field of PREVIOUS)this.last[field]=p[field]
    }
    const w=GUNS[p.gun],slot=p.slot??w?.slot??1,dual=p.gun==='dual',grenade=slot===4,knife=slot===3
    const handgun=slot===2||slot===5
    const craft=this.craft.update(p,dt)
    m.update(p,dt,yaw,pitch,steady);m.recoil(w)
    load.update(p,dt)
    // A fast purchase and a deliberate long-gun swap use different
    // durations. Play the full lift across the time the rules gave us.
    if(this.switching==null)this.drawSpan=p.draw>0?max(this.drawSpan||0,p.draw):0
    const draw=this.drawSpan?clamp(1-(p.draw||0)/this.drawSpan):1
    const a=load.lift,stow=this.stow=this.switching?p.draw:(1-ease(draw))**1.68
    const drawArc=this.switching?0:sin(PI*draw),settle=pulse(draw,.62,.764,.782,1)
    const rear=load.kind==='rear',top=load.kind==='top'
    const z=dual||knife||grenade?0:ease(zoom)*(1-craft)*(1-a)*(1-stow)*(1-m.boltOpen)
    const still=(1-z)*m.gain,bob=m.run*still
    this.kick=m.kick;this.flare(this.blast*exp(-dt*26))
    const flip=m.flip,shot=m.kick
    const tight=1-ramp(camera.aspect,.73,1.56)
    const hipX=dual?narrow?.105:.171:narrow?.076:handgun?.126-.045*tight:.161-.048*tight
    let x=mix(hipX,0,z)
    let y=mix(narrow?-.157:handgun?-.116:-.14,-(this.model?.sight??SIGHT),z)
    let depth=mix(handgun?-.385:-.393,handgun?-.342:-.276,z)-(narrow?.031:0)
    let roll=mix(-.053,0,z),turn=mix(handgun?.124:.056,0,z),angle=mix(.008,0,z)
    if(slot===1){
      // Low ready leaves both the centre and the forward-right lane clear.
      // Push forward proportionally as the tall optics lower, so the
      // trigger hand stays in the frame. Full ADS is an exact sight lock.
      const t=this.optic,k=(1-z)*(1-a)*(1-stow)
      x+=(.013+.042*t)*(narrow?.52:1)*k
      y-=(.029+.087*t+(narrow?.015:0))*k
      depth-=(.045+.111*t)*k
      angle-=(.067+.014*t)*k;turn+=.021*k
    }
    const sway=sin(m.step)*.008*bob,lean=m.side*.016*still
    x+=sway-lean-m.sway*.018*still
    y+=(-.007*abs(cos(m.step))*bob+sin(m.time*1.67)*.0017*still)
    y-=m.pitchLag*.012*still
    roll+=(-m.side*.067+m.sway*.114)*still-sway*2.2
    turn+=(-m.sway*.063-m.side*.038)*still
    angle+=(m.pitchLag*.067-m.run*.035+m.brake*.072)*still
    depth+=(-m.forward*.017-m.brake*.039)*still
    // Leave the sight picture intact at full ADS. A landing has a short
    // compressive dip and a slower return, including with camera shake off.
    const air=(1-z)*(steady?.66:1)
    x+=m.sink*.014*air
    y+=(-m.rise*.035+m.sink*.012-m.land*.069+m.crouch*.012)*air
    angle+=(-m.rise*.168+m.sink*.067-m.land*.226)*air
    roll+=(m.sink*.115-m.rise*.072+m.land*.09)*air
    depth+=(-m.sink*.011+m.land*.03)*air
    x+=m.dash*.028*still;y-=m.dash*.057*still
    roll+=m.dash*.49*still;angle-=m.dash*.29*still
    const special=knife||grenade
    if(!special){
      if(!dual){
        depth+=shot*mix(.048,.021,z)
        angle+=flip*mix(handgun?.235:.095,.001,z)
        y+=flip*mix(.009,0,z);roll+=m.twist*.038*(1-z)
      }
      const tube=load.kind==='tube',drum=load.kind==='drum'
      const tilt=tube?-.651:top?-.56:rear?-.25:drum?.12:handgun?-.23:-.51
      // Keep the magazine in view without sweeping the muzzle over the sight.
      x+=a*(dual?-.045:handgun?.018:tube?-.025:.006)*(narrow?.55:1)
      y+=a*(dual?.057:tube?.022:rear?.011:handgun?.005:-.004)
      roll+=a*tilt;turn+=a*(tube?.355:top?-.18:rear?.32:.191)
      angle+=a*(dual?.239:tube?.11:handgun?.138:.076)
      depth-=a*(rear?.148:handgun?.031:.071)
      y+=load.slap;roll+=load.slap*3.6
      turn+=m.boltOpen*.156;roll-=m.boltOpen*.196
      depth-=m.boltOpen*.044
      depth+=m.pump*.037
    }
    if(knife){
      const blade=m.slice,heavy=this.heavy||p.ads
      x+=.01-(heavy?.137:.201)*blade;y+=.013+.095*blade
      roll+=.21+blade*(heavy?.34:.97);depth-=(heavy?.287:.134)*blade
      angle+=.119-.235*blade;turn+=.553+blade*(heavy?-.54:.47)
    }
    if(grenade){
      const power=powerOf(p),pin=clamp(p.pin||0)
      const follow=p.throwing>0?1-clamp(p.throwing/.36):0
      const toss=p.throwing>0?ramp(follow,0,.47):0
      const wind=p.throwing>0?1:ramp(pin,.46,1)
      const display=p.throwing>0?1:ramp(pin,0,.52)
      x=mix(x,.117-.068*tight,.93)-.042*display
      x+=(.042-.023*tight+.012*power)*wind-(.078+.037*power)*toss
      y+=.037+.021*tight+.015*display+(.036*power-.015)*wind+(.095-.145*power)*toss
      depth-=.018+.026*tight+.028*display-(.03+.026*power)*wind+(.144+.154*power)*toss
      roll+=.206*display-.331*power*wind+.297*toss
      turn+=.11*wind-.15*toss;angle+=.11*wind-.32*toss
      if(p.throwing>0)y-=.42*ramp(follow,.47,1)
    }
    x+=drawArc*.034
    y-=craft*.48+stow*.32-settle*.009;depth+=craft*.046+stow*.062-drawArc*.033
    angle-=craft*.72+stow*.58-settle*.042;roll+=stow*.38-drawArc*.24
    const firedLeft=dual&&!!(p.ammo%2)
    if(dual){
      const r=pulse(load.t,.035,.14,.458,.64),l=pulse(load.t,.31,.48,.732,.95)
      setPose(this.offhand,-x,y-l*.131,depth+(firedLeft?shot*.059:0),angle+(firedLeft?flip*.17:0),-turn,-roll-l*.46)
      if(!firedLeft){angle+=flip*.17;depth+=shot*.059}
      roll+=r*.46;y-=r*.131
    }
    setPose(this.gun,x,y,depth,angle,turn,roll)
    this.gun.visible=craft<.97&&!(grenade&&p.throwing>0)
    this.offhand.visible=dual&&this.gun.visible
    this.body.visible=!grenade||!p.throwing
    this.parts(p,w,dual,firedLeft)
    const {left,right}=this
    right.dye(p.skin??0);left.dye(p.skin??0)
    const snug=p.gun==='p90'?.21:rear?.43:p.gun==='five'||p.gun==='p2000'?.55:1
    right.wrap((1-craft)*(grenade?.51:knife?0:snug))
    left.wrap(dual?1-craft:0)
    left.visible=right.visible=true
    if(grenade)this.grenade(p,narrow||tight>.37)
    else if(knife)this.blade(narrow||tight>.37)
    else{
      this.pistolGrip(right,this.gun,p,!firedLeft)
      if(dual)this.pistolGrip(left,this.offhand,p,firedLeft)
      else this.support(p,w,handgun)
      if(m.boltReach>0&&!load.on)this.cycleBolt()
      if(stow>.001&&!dual){
        // The support hand opens off the fore-end before the old piece
        // drops. The new fore-end settles into that same hand on the way up.
        const wait=ramp(stow,.025,.63)
        left.remember()
        withdraw(left,this.gun,stow,p.gun==='aug'?.115:.083)
        left.position.lerp(temp.set(narrow?-.107:-.156,-.295,-.415),wait)
        if(load.kind==='box'){
          const outside=pulse(wait,.014,.19,.67,.98)
          left.position.add(temp.set(.012,-.052,-.163).multiplyScalar(outside).applyQuaternion(this.gun.quaternion))
        }
        if(p.gun==='tec'){
          const clear=pulse(stow,0,.044,.24,.46)
          left.position.add(temp.set(.022*clear,0,0).applyQuaternion(this.gun.quaternion))
        }
        left.quaternion.slerp(q.copy(TURN).multiply(LOOSE),wait)
        left.flex('rest');left.blend(wait)
      }
    }
    if(craft>.01)this.craft.pose(left,right,craft)
    left.sleevePose(narrow,m.crouch);right.sleevePose(narrow,m.crouch)
    // Cloth charm is still used on the original festival carbine.
    const k=this.swing,vel=(x-(this.lastX??x))/max(.008,dt);this.lastX=x
    k[1]+=((-vel*.45-roll-k[0])*85-k[1]*5)*min(dt,.033);k[0]+=k[1]*min(dt,.033)
    this.charm.rotation.set(max(-1.2,min(1.2,k[0]+shot*.2)),0,-angle-shot*.4)
    this.root.updateMatrixWorld(true)
    this.muzzle.fromArray(this.model?.tip||MUZZLE);this.muzzle.x+=.02
    this.muzzle.applyMatrix4(firedLeft?this.offhand.matrixWorld:this.gun.matrixWorld)
  }
  parts(p,w,dual,leftShot){
    const m=this.motion,l=this.load,model=this.model
    this.mag.visible=!model||!!model.mag
    this.pin.visible=false
    l.magazine(this.mag,this.loose)
    const op=this.offhand.children
    if(dual){op[1].visible=true;l.magazine(op[1],this.offLoose,true)}
    const emptyLock=l.handgun&&!p.ammo&&p.gun!=='r8'?.033*(1-ramp(l.t,.819,.887)):0
    // Cycle the actual pump/bolt submesh, never the magazine tube.
    const cycle=m.pump*.079+m.boltDraw*.096
    const loading=l.pull*(l.handgun?.04:.068)
    const held=max(emptyLock,loading)
    this.bolt.position.set(-max(held,cycle,leftShot?0:m.slide*.038),0,0)
    if(dual)op[2].position.set(-max(held,leftShot?m.slide*.038:0),0,0)
    if(w?.mode==='bolt'){
      const lift=m.boltLift*.51
      this.bolt.rotation.x=lift
      this.bolt.position.y=.056*(1-cos(lift));this.bolt.position.z=-.056*sin(lift)
    }else this.bolt.rotation.x=0
    this.bolt.updateMatrix()
    this.cartridge.visible=l.on&&w?.tube&&l.reach>.735&&l.t>.028&&l.t<.788
    if(this.cartridge.visible){
      const a=ramp(l.t,.048,.472),b=ramp(l.t,.455,.72)
      this.cartridge.position.set(.036+.043*a+.049*b,-.149+.104*a+.04*b,-.122*(1-a)-.01*(1-b))
      this.cartridge.rotation.set(0,(1-a)*-.35,(1-b)*.24)
    }
    this.loader.visible=l.on&&l.kind==='drum'&&l.t>.282&&l.t<.738
    if(this.loader.visible){
      const a=pulse(l.t,.282,.48,.559,.738)
      this.loader.position.set(-.026-(1-a)*.104,.025-(1-a)*.121,-.097-(1-a)*.113)
      this.loader.rotation.x=PI*2*ramp(l.t,.31,.762)
    }
  }
  pistolGrip(hand,gun,p,fired){
    const s=hand.side,m=this.motion,press=fired?m.press:0
    const bull=p.gun==='p90'
    const thick=p.gun==='five'||p.gun==='p2000'||p.gun==='dual'
    poseHand(hand,gun,bull?-.027:p.gun==='dual'?-.039:-.041,bull?-.037:-.057,s*(bull?.049:thick?.044:.041),GRIP)
    hand.flex('grip')
    // Keep the distal pad on the front of the trigger. A reload straightens
    // the index outside the guard while the other fingers retain purchase.
    const release=max(this.load.lift,ramp(this.stow,0,.34)),straight=ramp(release,.25,1),safe=ramp(release,0,.55)
    const trigger=p.gun==='r8'?-.016:p.gun==='zeus'?-.011:-.004
    const wide=p.gun==='r8'||p.gun==='p2000'||p.gun==='zeus'||wider(p.gun)
    const pad=mix(trigger,.002,straight)-(p.gun==='p2000'?.005*sin(PI*safe):0)
    tip.set(mix(.043-.007*press,.075,straight),pad,s*mix(.002,wide?.058:.035,safe)).applyMatrix4(gun.matrix)
    terminal.set(mix(-.26,1,release),-.1,-s*(1-release)).applyQuaternion(gun.quaternion)
    pole.set(1,.14,s*.61).applyQuaternion(gun.quaternion)
    hand.touch(0,tip,terminal,pole)
    if(bull||thick||this.load.kind==='rear'){
      // Enclosed stocks do not have room behind the thumb web.
      tip.set(-.012,.002,s*.046).applyMatrix4(gun.matrix)
      terminal.set(.99,.07,-.14*s).applyQuaternion(gun.quaternion)
      pole.set(-.34,.84,s).applyQuaternion(gun.quaternion)
      hand.touch(4,tip,terminal,pole)
    }
    if(bull){
      for(const i of [1,2]){
        tip.set(.021,i===1?-.041:-.057,-.029).applyMatrix4(gun.matrix)
        terminal.set(-.78,.09,-.89).applyQuaternion(gun.quaternion)
        pole.set(1,.18,.17).applyQuaternion(gun.quaternion)
        hand.touch(i,tip,terminal,pole)
      }
      tip.set(.032,-.063,.034).applyMatrix4(gun.matrix)
      terminal.set(.54,.18,-.76).applyQuaternion(gun.quaternion)
      pole.set(1,.56,1).applyQuaternion(gun.quaternion)
      hand.touch(3,tip,terminal,pole)
    }
  }
  support(p,w,handgun){
    const {gun,left,model,motion:m,load:l}=this
    const fore=p.gun==='p90'?.235:model?.fore??.30
    const under=p.gun==='bizon'?-.053:p.gun==='awp'?-.047:w?.group==='shotgun'?-.035:w?.group==='smg'?-.014:-.009
    if(handgun){
      if(p.gun==='tec'||p.gun==='cz')poseHand(left,gun,.088,-.061,-.04,SIDE)
      else if(p.gun==='r8'||p.gun==='zeus')poseHand(left,gun,-.023,-.067,-.056,SIDE)
      else poseHand(left,gun,-.023,-.071,-.057,CUP)
      left.flex('fore','grip',.43)
      this.supportThumb(p.gun==='tec'||p.gun==='cz'?.125:.025,-.012,-.04)
    }else if(p.gun==='mp7'||p.gun==='aug'){
      poseHand(left,gun,p.gun==='mp7'?.126:.251,-.047,-.04,SIDE)
      left.flex('grip','fore',.63)
      this.supportThumb(p.gun==='mp7'?.162:.278,.009,-.037)
    }else{
      const x=fore-m.pump*.079
      poseHand(left,gun,x,under,-.027,FORE)
      left.flex('fore')
      const width=p.gun==='awp'||p.gun==='bizon'?.047:.039
      for(let i=0;i<4;i++){
        tip.set(x+FINGERS[i],under+WRAP[i],width).applyMatrix4(gun.matrix)
        terminal.set(-.055,1,-.265).applyQuaternion(gun.quaternion)
        pole.set(.12,-.94,1).applyQuaternion(gun.quaternion)
        left.touch(i,tip,terminal,pole)
      }
      this.supportThumb(x+.072,under+.051,-width-.003)
    }
    if(l.kind==='tube'){
      if(l.reach<.035)return
      const a=ramp(l.t,.048,.472),b=ramp(l.t,.455,.72),back=ramp(l.t,.707,.992)
      point.set(.017+.043*a+.049*b-.092*back,-.229+.104*a+.04*b-.144*back,-.151+.122*a-.122*back)
      const transfer=ramp(l.reach,.046,.772)
      left.remember()
      approach(left,gun,point,PINCH,transfer,.061)
      withdraw(left,gun,transfer,.079)
      left.flex('pinch','rest',back*.35)
      if(this.cartridge.visible){
        tip.copy(this.cartridge.position);tip.x-=.041;tip.y-=.007;tip.z-=.006;tip.applyMatrix4(gun.matrix)
        terminal.set(.22,.95,.13).applyQuaternion(gun.quaternion)
        pole.set(-1,.32,-.6).applyQuaternion(gun.quaternion)
        left.touch(4,tip,terminal,pole)
      }
      left.blend(transfer)
      return
    }
    if(l.reach>0){
      const top=l.kind==='top',helix=l.kind==='helix',box=l.kind==='box',drum=l.kind==='drum'
      // Cup the base rather than closing the fingers through the box.
      // The helical tube and top-feeding stack have their own orientations.
      point.copy(l.grasp)
      point.x=box?l.center.x:helix?.231:top?-.053:point.x
      point.z=box?-.076:top?-.07:-.024
      point.y=top?.071:l.center.y-(.5*l.size.y+(box?.052:helix?.051:.021))
      point.applyQuaternion(this.mag.quaternion).add(this.mag.position)
      rot.copy(this.mag.quaternion).multiply(top?PINCH:FORE)
      if(drum){
        const into=pulse(l.t,.23,.32,.731,.834)
        const aligned=pulse(l.t,.282,.48,.559,.738)
        point.set(-.061,.003,-.106).add(this.mag.position)
        point.lerp(other.set(-.143-(1-aligned)*.104,.003-(1-aligned)*.121,-.191-(1-aligned)*.113),into)
        rot.copy(PINCH)
      }
      left.remember()
      const transfer=ramp(l.reach,.048,.958)
      approach(left,gun,point,rot,transfer,l.kind==='rear'?.145:.068)
      withdraw(left,gun,l.reach,.112)
      if(top)left.position.add(temp.set(0,0,-.143*pulse(transfer,0,.15,.72,1)).applyQuaternion(gun.quaternion))
      left.flex('fore',box||helix||top?'open':drum?'latch':'fore',transfer,l.release*.33+.29*sin(l.reach*PI))
      if(!drum&&!box){
        // Keep the thumb on the opposite cheek from the fingertips, in
        // the moving magazine's own frame, through both withdrawal arcs.
        point.set(top?-.014:l.grasp.x+.043,top?.113:l.center.y-.5*l.size.y+.027,-(l.size.z*.5+(top?.022:.014)))
        point.applyQuaternion(this.mag.quaternion).add(this.mag.position)
        this.supportThumb(point.x,point.y,point.z)
        if(top){
          tip.set(-.002,.089,-.035).applyQuaternion(this.mag.quaternion).add(this.mag.position).applyMatrix4(gun.matrix)
          terminal.set(-.22,-.42,1).applyQuaternion(gun.quaternion)
          pole.set(1,1,-.21).applyQuaternion(gun.quaternion)
          left.touch(0,tip,terminal,pole)
        }
      }else if(drum){
        if(this.loader.visible){
          point.copy(this.loader.position)
          this.supportThumb(point.x-.036,point.y+.021,point.z-.039)
        }else this.supportThumb(-.006,.053,this.mag.position.z-.061)
      }
      left.blend(transfer)
    }
    if(l.knob>0){
      this.handle(left,l.knob)
    }
  }
  supportThumb(x,y,z,weight=1){
    tip.set(x,y,z).applyMatrix4(this.gun.matrix)
    terminal.set(1,.145,.086).applyQuaternion(this.gun.quaternion)
    pole.set(-.2,.9,-.65).applyQuaternion(this.gun.quaternion)
    this.left.touch(4,tip,terminal,pole,weight)
  }
  handle(hand,amount){
    const {gun,model,bolt}=this
    const side=hand.side
    point.fromArray(model?.handle||(this.load.handgun?[-.04,.055,-.021]:[.009,.056,-.0475]))
    point.z=(abs(point.z)+.005)*side
    point.applyMatrix4(bolt.matrix)
    tip.copy(point).applyMatrix4(gun.matrix)
    point.x-=.058;point.y-=.014;point.z+=side*.055
    hand.remember()
    const transfer=ramp(amount,.066,.957)
    approach(hand,gun,point,PINCH,transfer,.146)
    const upper=this.load.kind==='top'&&this.load.t<.76
    withdraw(hand,gun,amount,upper?-.073:.091)
    if(upper)hand.position.add(temp.set(0,0,-.061*pulse(amount,0,.06,.65,1)).applyQuaternion(gun.quaternion))
    hand.flex('latch')
    terminal.set(-.42,-.26,-side).applyQuaternion(gun.quaternion)
    pole.set(1,.53,side*.14).applyQuaternion(gun.quaternion)
    hand.touch(0,tip,terminal,pole)
    hand.blend(transfer)
  }
  cycleBolt(){this.handle(this.left,this.motion.boltReach)}
  blade(narrow){
    const {gun,left,right,motion:m}=this
    poseHand(right,gun,-.014,.01,.035,BLADE);right.flex('fore')
    tip.set(.022,.073,-.012).applyMatrix4(gun.matrix)
    terminal.set(.08,-.2,-1).applyQuaternion(gun.quaternion)
    pole.set(.04,1,.69).applyQuaternion(gun.quaternion)
    right.touch(3,tip,terminal,pole)
    tip.set(-.051,.034,-.029).applyMatrix4(gun.matrix)
    terminal.set(.23,1,-.08).applyQuaternion(gun.quaternion)
    pole.set(-.27,-.18,-1).applyQuaternion(gun.quaternion)
    right.touch(4,tip,terminal,pole)
    left.position.set(narrow?-.109:-.161,-.183-.063*m.slice,-.38+.051*m.slice)
    left.quaternion.copy(TURN).multiply(LOOSE);left.flex('rest','open',.32*m.slice)
  }
  grenade(p,narrow){
    const {pin,gun,left,right,model}=this
    const throwing=p.throwing>0,t=throwing?1:clamp(p.pin||0)
    const follow=throwing?1-clamp(p.throwing/.36):0
    const pulled=ramp(t,.498,.966),reach=ramp(t,0,.406)*(1-ramp(follow,.046,.48))
    const release=throwing?ramp(follow,0,.251):0
    // Thumb keeps the lever against the casing until release; the throwing
    // wrist follows the selected arc while the fingers unfurl.
    const box=p.gun==='decoy',wide=box||p.gun==='fire'||p.gun==='he'
    poseHand(right,gun,box?-.051:wide?-.046:-.043,-.012,box?.065:wide?.056:.052,PALM)
    right.flex('wide','open',release)
    if(release<1){
      const contact=p.gun==='fire'?BOTTLE:box?BEACON:ROUND
      for(let i=0;i<4;i++){
        tip.fromArray(contact[i]).applyMatrix4(gun.matrix)
        terminal.set(.49,.015,-.87).applyQuaternion(gun.quaternion)
        pole.set(.11,.01,1).applyQuaternion(gun.quaternion)
        right.touch(i,tip,terminal,pole,1-release)
      }
      tip.set(box?-.062:-.053,.012,-.023).applyMatrix4(gun.matrix)
      terminal.set(.31,.27,-1).applyQuaternion(gun.quaternion)
      pole.set(-1,-.21,.16).applyQuaternion(gun.quaternion)
      right.touch(4,tip,terminal,pole,1-release)
    }
    const leftX=narrow?-.123:-.181
    left.position.set(leftX,-.168-follow*.242,-.398)
    left.quaternion.copy(TURN).multiply(LOOSE);left.flex('rest','hook',reach,release*.4)
    point.fromArray(model?.pin||PIN).applyMatrix4(gun.matrix)
    point.lerp(other.set(narrow?-.037:-.117,-.064-.224*release,-.373),pulled)
    point.applyMatrix4(inverse.copy(gun.matrix).invert())
    if(model?.pin){
      pin.visible=!throwing
      pin.position.copy(point);pin.rotation.set(.28*pulled,-.36*pulled,.13*pulled)
    }
    if(t<=0||!reach)return
    // The bent index passes through the ring. Lift the elbow as the ring
    // pulls free so that both hands remain distinct against the reticle.
    const insert=ramp(t,.196,.471)
    tip.copy(point).add(other.set(mix(-.042,.004,insert),.003,0)).applyMatrix4(gun.matrix)
    point.x-=.064;point.y-=.038;point.z-=.075
    approach(left,gun,point,RING,reach,.027)
    terminal.set(.88,-.32,.21).applyQuaternion(gun.quaternion)
    pole.set(-.27,.85,-.33).applyQuaternion(gun.quaternion)
    left.touch(0,tip,terminal,pole,reach)
  }
  dispose(){
    this.left.dispose();this.right.dispose()
    this.cartridge.geometry.dispose();this.loader.geometry.dispose()
    this.craft.dispose();this.material.dispose();this.fabric.dispose()
    this.root.removeFromParent()
  }
}
const powerOf=p=>p.throwPower==='short'?0:p.throwPower==='medium'?.5:1
const wider=id=>id==='m249'||id==='negev'||id==='bizon'
const PIN=[-.0365,.046,0]
const ROUND=[[.043,.024,.032],[.05,.003,.031],[.048,-.018,.034],[.035,-.04,.039]]
const BOTTLE=[[.028,.019,.024],[.044,-.003,.035],[.048,-.02,.037],[.039,-.041,.043]]
const BEACON=[[.038,.018,.047],[.046,.002,.048],[.044,-.018,.048],[.03,-.039,.05]]
const FINGERS=[.045,.024,.002,-.019],WRAP=[.058,.062,.058,.049]
const PREVIOUS=['id','gun','slot','skin','ammo','mag','reserve','reloadMax','throwing','air','elev','vx','vy','dead','crouch']
