// Festival cast. Pose is derived from simulation state every frame, so animation
// needs no clips and stays in sync over the network.
//
//   hero.pose  = 'cheer'      any name in POSES, null returns to normal play
//   hero.beat  = 12.5         music position in beats, for the dance poses
//   hero.mood  = 'smug'       face only: happy, smug, angry, scared, dizzy, sad
//   hero.frost, hero.heat, hero.ghost = 0…1   surface effects
//   hero.react('angry',1.2)   a face for a moment
//   hero.strike(.07,.06)      hang in the air for a hit, with a tremble
//   hero.hands[0|1], hero.head, hero.back     bones: add props to them
import * as THREE from '../../vendor/three.js'
import {relative,rig,MOUTHS,costume} from './relatives.js'
import {POSES,DANCES,DANCE_NAMES,RUNS,slam,flail} from './poses.js'
import {applyIdle,IDLE_SECONDS} from './idle.js'
import {shade} from './decals.js'
import {lantern} from './props.js'
import {CAST} from '../cast.js'
export {CAST,POSES,DANCES,DANCE_NAMES}

const JOINTS=['y','lean','roll','twist','hx','hy','hz','tz','tx','ty','nz','nx','ny','azL','axL','ayL','eL','hL','azR','axR','ayR','eR','hR','lzL','lxL','kL','fL','lzR','lxR','kR','fR','bum','belly','legs','lid','brow','tilt','pupil','px','py','mouthSize','snot','frost','ghost','stiff','flat']
const REST={bum:1,belly:1,legs:1,pupil:1,mouthSize:1,snot:1}
const FACES={
  happy:T=>{T.mouth='laugh';T.eyes='joy'},smug:T=>{T.mouth='smirk';T.lid=.45;T.brow=.7;T.tilt=.1},angry:T=>{T.mouth='grit';T.tilt=1.2;T.lid=.22;T.brow=-.3},
  scared:T=>{T.mouth='wavy';T.pupil=.6;T.brow=1.1;T.tilt=-1;T.lid=0},dizzy:T=>{T.mouth='wavy';T.eyes='spin'},sad:T=>{T.mouth='wavy';T.tilt=-1;T.lid=.4;T.py=-.6},shocked:T=>{T.mouth='gasp';T.pupil=.5;T.brow=1.2;T.lid=0}
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),near=a=>Math.atan2(Math.sin(a),Math.cos(a)),TAU=Math.PI*2
// Raise each edge as a single piece. Directly weighting the rim to alternate
// thighs pulls a notch through the lining whenever the legs move apart.
function drape(bone,angle,dir){
  const amount=clamp((angle-.32)/1.23,0,1)
  bone.rotation.z=dir*amount*.71
}

// The large heads occupy most of the space above the shoulder. Redirect high
// reaches around the cheeks and extend the sleeve from its fixed shoulder seam.
function reach(arm,fore,side,forward,elbow,short){
  const lift=clamp((forward-.38)/1.85,0,1)
  const around=clamp((forward+elbow-1.2)/1.65,0,1)
  arm.position.copy(arm.userData.rest)
  const high=clamp((forward-1.8)/.95,0,1)
  arm.position.x+=.095*around
  arm.position.z-=side*(.05*lift+.084*high)
  arm.position.y+=.073*high
  arm.rotation.z=Math.min(forward,1.3+lift*.12)-(short?.78:.29)*lift+.46*high
  arm.rotation.y+=side*(.04*lift+.27*high)
  arm.rotation.x*=1-.72*lift
  fore.rotation.z=Math.min(elbow,.78,Math.max(.14,1.42-arm.rotation.z)*.78)
  arm.scale.set(1+.16*lift,1+.34*lift,1)
}
let born=0
export class Hero{
  constructor(skin=0,{ring,idle=true,ghostLamp=true}={}){
    this.ghostLamp=ghostLamp
    const i=CAST[skin]?skin:0,r=rig(i),B=this.bones=r.bone,g=relative(i)
    this.skin=i;this.cast=CAST[i];this.seed=(born++*.618+i*.37)%1;this.group=new THREE.Group()
    this.mesh=new THREE.SkinnedMesh(g,costume(i));this.mesh.castShadow=this.mesh.receiveShadow=true;this.mesh.frustumCulled=true
    this.mesh.boundingSphere=g.boundingSphere.clone();this.group.add(this.mesh,B.body);this.mesh.bind(r.skeleton,new THREE.Matrix4())
    // The mood bone is data for the shader. It is never part of the scene graph.
    this.effect=B.mood;B.mood.matrixAutoUpdate=B.mood.matrixWorldAutoUpdate=false;this.fxData=B.mood.matrixWorld.elements
    this.body=B.body;this.torso=B.torso;this.head=B.head;this.back=B.back;this.arms=[B.armL,B.armR];this.legs=[B.legL,B.legR];this.hands=[B.handL,B.handR]
    this.blob=shade(1.5,1.35);if(ring)this.blob.userData.tint.set(ring);this.ring=ring?this.blob:null;this.group.add(this.blob)
    this.now={};this.T={};for(const k of JOINTS)this.now[k]=REST[k]||0
    this.mouths=Object.fromEntries(MOUTHS.map(m=>[m,m==='smile'?1:0]));this.spin=0;this.dazed=0;this.eye={joy:0,spin:0}
    this.phase=this.seed*6;this.turn=0;this.q=1;this.qv=0;this.jig=0;this.jigv=0;this.lag=[0,0];this.lagv=[0,0];this.vx=this.vz=0;this.hat=0;this.hatv=0;this.floor=0
    this.idle=idle;this.idleTime=this.seed*IDLE_SECONDS;this.idleMix=0
    this.blink=1+this.seed*3;this.flash=0;this.frost=this.heat=this.ghost=0;this.dashAge=9;this.fireAge=9;this.lastFire=0;this.pose=null;this.mood=null
    this.pupils=[0,0,0,0];this.run=0;this.swing=false;this.held=this.rest=0;this.stuck=null;this.slip=null
  }
  react(mood,seconds=1){this.face=mood;this.faceT=seconds}
  // Both people in a collision hang for a few frames so the eye can read it. Only
  // this figure waits: the match, the camera and the controls carry on, and the
  // body catches up afterwards. `tremble` is for whoever got hit.
  strike(seconds,tremble=0){
    // One beat per exchange. Back-to-back hits would read as a dropped connection.
    if(this.held>0||this.rest>0)return
    const {x,y,z}=this.group.position
    this.stuck??={x,y,z};this.held=seconds;this.rest=.3;this.tremble=tremble
    if(!tremble)return
    const w=this.body.scale;w.set(w.x*1.16,w.y*.8,w.z*1.16);this.mesh.material.userData.state.y=.75
  }
  hang(dt){
    const at=this.stuck,k=this.tremble*Math.min(1,this.held*20)
    this.held-=dt;this.flick=-(this.flick||1)
    this.group.position.set(at.x+k*this.flick,at.y,at.z+k*this.flick*.6)
    // Round to the nearest frame, so a slow phone does not hold for longer.
    if(this.held<=dt*.5){this.held=0;this.slip={...at}}
  }
  // p is a player state; extra fields are optional.
  update(p,dt,t){
    if(this.held>0)return this.hang(dt)
    this.rest=Math.max(0,this.rest-dt)
    const B=this.bones,T=this.T,N=this.now,g=this.group,vx=p.vx||0,vz=p.vz||0,speed=Math.hypot(vx,vz),size=p.size||1,a=p.a||0
    const time=t+this.seed*20,tumbling=p.tumble>0,air=p.ground===false,load=p.stack?.length||0,stack=load/8
    dt=Math.min(dt,.1);for(const k of JOINTS)T[k]=REST[k]||0
    T.mouth='smile';T.eyes='';T.turn=0;T.squash=0;T.fast=0;T.stride=1
    const displaySize=size*(this.visualScale||1)
    g.position.set(p.x,p.y||0,p.z);g.scale.setScalar(displaySize)
    if(this.stuck){
      // Released: turn the gap into an offset that melts away.
      const o=this.slip,far=Math.hypot(o.x-p.x,o.z-p.z)>4
      this.slip=far?null:{x:o.x-p.x,y:o.y-(p.y||0),z:o.z-p.z};this.stuck=null
    }
    if(this.slip){
      const o=this.slip,k=Math.exp(-dt*24);o.x*=k;o.y*=k;o.z*=k;g.position.x+=o.x;g.position.y+=o.y;g.position.z+=o.z
      if(Math.abs(o.x)+Math.abs(o.y)+Math.abs(o.z)<.01)this.slip=null
    }

    // ---- body
    const run=this.run=Math.min(1,speed/6);this.phase+=speed*dt*2.35/size
    const s=Math.sin(this.phase),c=Math.cos(this.phase)
    if(p.dash>0&&!(this.wasDash>0)){this.dashAge=0;this.qv-=5}
    this.wasDash=p.dash;this.dashAge+=dt
    // Cooks swing a ladle on the spot instead of throwing themselves at people.
    const sliding=!this.swing&&(p.dash>0||this.dashAge<.36&&!tumbling&&!this.pose)
    if((p.fireCd||0)>this.lastFire+.05)this.fireAge=0
    this.lastFire=p.fireCd||0;this.fireAge+=dt
    if(this.pose&&POSES[this.pose]&&!tumbling)POSES[this.pose](T,this.beat??time*2,time,this)
    else if(p.down)POSES.flat(T,0,time)
    else{
      T.tz=-run*.2;T.nz=run*.12+Math.sin(time*1.9)*.025;T.axL=.2;T.axR=-.2;T.tz+=Math.sin(time*2.4)*.018*(1-run)
      RUNS[this.skin%RUNS.length](T,s,run,c)
      if(run<.12)T.mouth='smile'
      const k=T.stride*run;T.lzL=s*1.15*k;T.lzR=-s*1.15*k;T.kL=-Math.max(0,c)*1.35*k-.06;T.kR=-Math.max(0,-c)*1.35*k-.06;T.fL=s*.3*k;T.fR=-s*.3*k
      T.y+=Math.abs(c)*run*.1;T.hx+=c*.06*run
      if(load){
        // Both hands hold the tower. Tall towers make people unbearable, wobbly
        // ones make them sweat.
        const w=p.sway||0;T.azL=2.72+Math.sin(time*13)*w*.25;T.azR=2.72+Math.cos(time*12)*w*.25;T.axL=-.05-w*.12;T.axR=.05+w*.12;T.eL=T.eR=.28;T.tx=Math.sin(time*7)*w*.16;T.roll=T.roll*.4-Math.sin(time*7)*w*.12;T.nz=.04;T.tz=-.03+run*-.06
        if(w>.55)FACES.scared(T);else if(load>=4){FACES.smug(T);T.nz=.16}else T.mouth='smile'
        T.squash-=stack*.05
      }
      if(air&&!sliding){
        const up=(p.vy||0)>0;if(!load){T.azL=up?2.5:1.9;T.azR=up?2.5:1.9;T.axL=up?-.2:1.05+Math.sin(time*22)*.3;T.axR=up?.2:-1.05-Math.cos(time*22)*.3;T.eL=T.eR=.25}
        T.lzL=up?.95:.3;T.kL=up?-1.35:-.3;T.lzR=up?-.25:-.2;T.kR=up?-.7:-.35;T.lxL=up?.05:.35;T.lxR=up?-.05:-.35;T.mouth=up?'laugh':'gasp';T.nz=up?.2:-.12;T.brow=up?.3:.9
      }
      if(this.fireAge<.42&&!load){const k=Math.max(0,1-this.fireAge/.42),e=k*k;T.azR=1.6+e*.9;T.axR=.05;T.eR=e*.5;T.azL=-.5*e;T.tz=.24*e;T.ty=.32*e;T.nz=-.05;T.lid=.4;T.tilt=.7;T.mouth=e>.3?'laugh':'smirk';T.fast=24}
      if(sliding){slam(T,time);if(!(p.dash>0)){const k=clamp((this.dashAge-.2)/.16,0,1);T.y*=1-k;T.lzL*=1-k*.7;T.lzR*=1-k*.7;T.mouth='smirk'}}
    }
    // Hit: spin around the axis across the flight path, whichever way is shorter.
    if(tumbling){
      if(!this.wasTumble){this.yaw=Math.atan2(-vz,vx||.01);const face=near(this.yaw+a);this.way=1;if(Math.abs(face)>Math.PI/2){this.yaw+=Math.PI;this.way=-1}this.flash=1;this.hatv=7;this.qv-=6;this.airT=p.tumble}
      this.spin-=dt*(5+Math.max(speed,3)*1.35)*this.way*(p.tumble<.22?.6:1);flail(T,time,clamp(speed/6,.45,1));this.dazed=p.tumble>.3||this.dazed>0?1.15:0
      T.y=air?-.06:-.3;this.turn=0
    }else{
      if(this.wasTumble)this.spin=near(this.spin)
      this.spin*=Math.exp(-dt*11);this.dazed=Math.max(0,this.dazed-dt)
      if(this.dazed>0&&!this.pose&&!sliding){FACES.dizzy(T);const k=Math.min(1,this.dazed*2);T.nx=Math.sin(time*6.5)*.3*k;T.nz+=Math.cos(time*6.5)*.24*k;T.roll+=Math.sin(time*5)*.12*k;if(!load&&speed<2){T.axL=.75;T.axR=-.75;T.azL=.3+Math.sin(time*6)*.3;T.azR=.3-Math.sin(time*6)*.3}}
    }
    this.wasTumble=tumbling
    const face=(this.faceT=(this.faceT||0)-dt)>0?this.face:this.mood;if(face&&FACES[face]&&!tumbling)FACES[face](T)

    // ---- blending. Quick in for slams and hits, soft everywhere else.
    const fast=1-Math.exp(-dt*(T.fast||(T.stiff?30:15)))
    for(const k of JOINTS)N[k]+=(T[k]-N[k])*fast
    this.turn+=((sliding&&(p.dash>0||this.dashAge<.27)?Math.PI:0)-this.turn)*(1-Math.exp(-dt*(sliding?38:20)))

    // ---- springs: squash, jiggle and everything loose
    if(this.wasAir&&!air){const f=clamp(-(this.fall||0)/14,.15,1);this.qv-=9*f;this.jigv-=7*f;this.floor=p.y||0}
    if(!this.wasAir&&air&&!tumbling)this.qv+=5.5
    this.wasAir=air;this.fall=air?p.vy||0:this.fall*.8;if(!air)this.floor=p.y||0
    const aim=1+T.squash+(air&&!tumbling?clamp(Math.abs(p.vy||0)*.012,0,.12):0)
    const n=dt>.034?3:2,h=dt/n,ca=Math.cos(a),sa=Math.sin(a),ax=clamp((vx-this.vx)/Math.max(dt,.008),-70,70),az=clamp((vz-this.vz)/Math.max(dt,.008),-70,70);this.vx=vx;this.vz=vz
    const back=(ax*ca+az*sa)*.02+run*.32,across=(-ax*sa+az*ca)*.02
    for(let i=0;i<n;i++){
      this.qv+=((aim-this.q)*330-this.qv*15)*h;this.q+=this.qv*h
      this.jigv+=(-this.jig*260-this.jigv*9-Math.abs(s)*run*Math.sign(c)*14)*h;this.jig+=this.jigv*h
      this.lagv[0]+=((back-this.lag[0])*120-this.lagv[0]*8)*h;this.lag[0]+=this.lagv[0]*h;this.lagv[1]+=((across-this.lag[1])*120-this.lagv[1]*8)*h;this.lag[1]+=this.lagv[1]*h
      this.hatv+=(((tumbling?.55:0)-this.hat)*150-this.hatv*(tumbling?9:13))*h;this.hat+=this.hatv*h
    }
    this.q=clamp(this.q,.55,1.4);const q=this.q,w=1/Math.sqrt(q),jig=clamp(this.jig,-.35,.35),lx=clamp(this.lag[0],-1.1,1.1),lz=clamp(this.lag[1],-1,1)

    // ---- apply
    B.body.rotation.set(0,(Math.abs(this.spin)>.05&&this.yaw!==undefined?this.yaw*1:-a)+this.turn+(T.turn||0)+N.twist,0)
    if(!tumbling&&Math.abs(this.spin)>.05)B.body.rotation.y=-a+this.turn
    B.body.scale.set(w,q,w);B.body.position.y=N.y
    B.pivot.rotation.set(N.roll,0,N.lean+this.spin,'ZXY')
    B.hips.rotation.set(N.hx,N.hy,N.hz);B.torso.rotation.set(N.tx,N.ty,N.tz);B.head.rotation.set(N.nx,N.ny,N.nz)
    B.armL.rotation.set(N.axL,N.ayL,N.azL);B.armR.rotation.set(N.axR,N.ayR,N.azR)
    B.foreL.rotation.set(0,0,N.eL);B.foreR.rotation.set(0,0,N.eR)
    B.legL.rotation.set(N.lxL,0,N.lzL);B.legR.rotation.set(N.lxR,0,N.lzR);B.shinL.rotation.z=Math.max(-1.2,N.kL);B.shinR.rotation.z=Math.max(-1.2,N.kR);B.footL.rotation.z=N.fL;B.footR.rotation.z=N.fR
    B.handL.rotation.set(0,0,clamp(N.hL,-.28,.28));B.handR.rotation.set(0,0,clamp(N.hR,-.28,.28))
    reach(B.armL,B.foreL,1,N.azL,N.eL,this.cast.id==='deepseek')
    reach(B.armR,B.foreR,-1,N.azR,N.eR,this.cast.id==='deepseek')
    drape(B.hemFront,Math.max(N.lzL,N.lzR),1)
    drape(B.hemBack,Math.max(-N.lzL,-N.lzR,-N.kL-N.lzL,-N.kR-N.lzR),-1)
    const L=Math.max(.02,N.legs);B.legL.scale.set(L,L,L);B.legR.scale.set(L,L,L)
    const bum=Math.max(.6,N.bum+jig*.9);B.butt.scale.set(bum,1+(bum-1)*.72-jig*.5,1+(bum-1)*.85);B.belly.scale.set(1+(N.belly-1)+jig*.35,N.belly-jig*.5,N.belly+jig*.2);B.belly.position.y=B.belly.userData.rest.y+jig*.1
    B.head.scale.set(1-jig*.12,1+jig*.2,1-jig*.12)
    // Hats jump off in a tumble, sag under goods and lag behind the head.
    const hat=Math.min(.07,Math.max(0,this.hat)),press=load&&!tumbling?1:0;this.press=(this.press||0)+(press-(this.press||0))*(1-Math.exp(-dt*12))
    B.hat.position.y=B.hat.userData.rest.y+hat+Math.max(0,-jig)*.12;B.hat.rotation.set(hat*2.1*Math.sin(time*7)-lz*.06,hat*5,hat*1.5+lx*.05);B.hat.scale.set(1+this.press*.07,1-this.press*.34-Math.min(0,this.hat)*-1.2,1+this.press*.07)
    B.tip.rotation.set(-lz*.5+Math.sin(time*2.1)*.02,0,lx*.55+jig*.9);B.tip.scale.y=1-this.press*.35+jig*.9
    const flap=lx*.55+Math.max(0,-(p.vy||0))*(air?.05:0)+Math.abs(jig)*1.6+Math.abs(c)*run*.12
    B.earL.rotation.set(clamp(flap,-.2,1.5),0,lx*.5);B.earR.rotation.set(-clamp(flap,-.2,1.5),0,lx*.5)
    const wind=run*.12*Math.sin(time*15);B.scarf.rotation.set(-lz*.5,0,-lx*.75-jig+wind-N.tz*.6);B.scarf2.rotation.set(-lz*.4,0,-lx*.8-jig*1.5+wind*1.6)
    B.beard.rotation.set(-lz*.45,0,-lx*.6-N.nz*.55-N.tz*.5+jig*.6);B.beard2.rotation.set(-lz*.4,0,-lx*.6+jig*.9+Math.sin(time*2.6)*.04)
    B.back.rotation.set(lz*.12,0,lx*.1-jig*.35);B.back.position.y=B.back.userData.rest.y+jig*.12+Math.abs(s)*run*.02;B.tail.rotation.set(Math.sin(time*(4+run*9))*(.28+run*.3),0,-lx*.6+jig);B.tail.scale.setScalar(this.skin===0?1:1+Math.max(0,Math.sin((this.beat??time*2)*Math.PI*2))*.12)

    this.express(T,N,dt,time,jig)
    const free=this.idle&&!this.pose&&!p.down&&!air&&!sliding&&!tumbling&&!load&&this.fireAge>=.42&&!this.dazed&&this.ghost<.05
    // Start with the inhale instead of cutting into the middle of a syllable.
    if(!this.idleMix&&this.cast.id==='naiwa')this.idleTime=0
    this.idleMix=clamp(this.idleMix+dt*(free&&speed<.12?2.2:free?-6:-12),0,1)
    if(this.idleMix){
      this.idleTime=(this.idleClock?.()??this.idleTime+dt)%IDLE_SECONDS
      const w=this.idleMix
      applyIdle(B,this.cast.id,this.idleTime,w*w*(3-2*w))
    }
    // ---- effects
    this.flash=Math.max(0,this.flash-dt*7);const ghost=Math.max(this.ghost,N.ghost);this.fxData[0]=Math.max(this.frost,N.frost);this.fxData[1]=this.flash*.7;this.fxData[2]=ghost;this.fxData[3]=this.heat
    this.mesh.material.userData.state.fromArray(this.fxData)
    this.mesh.material.userData.expression.set(Math.max(this.eye.joy,this.eye.spin,this.blink<0?1:0),this.eye.spin)
    this.mesh.castShadow=ghost<.4
    if(ghost>.5&&this.ghostLamp&&!this.lamp){this.lamp=lantern(.62);this.lamp.position.set(.05,-.36,0);B.handR.add(this.lamp)}
    if(this.lamp){this.lamp.visible=ghost>.5;this.lamp.rotation.set(-N.axR,0,-N.azR-N.eR-N.hR-N.tz-N.lean+lx*.3)}
    const lift=Math.max(0,(p.y||0)-this.floor);this.blob.position.y=(this.floor-(p.y||0))/displaySize+.025;this.blob.visible=(p.y||0)>this.floor-.4
    const near01=1/(1+lift*.7),wide=(tumbling?1.15:1)*(1+lift*.12);this.blob.scale.set(1.08*wide,Math.max(.05,near01*(1-ghost*.7))*(this.portrait?1.5:1),.97*wide)
    g.visible=!!this.portrait||!(p.inv>0&&!tumbling&&Math.sin(t*32)>.45)
  }
  express(T,N,dt,time,jig){
    const B=this.bones,k=1-Math.exp(-dt*22),E=this.eye
    this.blink-=dt;if(this.blink<-.13)this.blink=1.4+Math.random()*3.4
    const shut=this.blink<0?Math.sin(clamp(-this.blink/.13,0,1)*Math.PI):0
    E.joy+=((T.eyes==='joy'?1:0)-E.joy)*k;E.spin+=((T.eyes==='spin'||this.wasTumble&&this.airT>.6&&T.pupil>.9?1:0)-E.spin)*k
    const lid=Math.max(N.lid,shut,E.joy>.5?1:0),open=1-E.spin
    // 0 is tucked behind the brow, 1 meets the cheek.
    const turn=.62-lid*2.02,lidS=E.spin>.5?.7:E.joy>.5?.94:1
    B.lidL.rotation.z=B.lidR.rotation.z=turn;B.lidL.scale.setScalar(lidS);B.lidR.scale.setScalar(lidS)
    // Loose pupils: they lag behind the head, more so when frightened.
    const P=this.pupils,gx=N.px*.5-this.lag[1]*.9,gy=N.py*.5+jig*1.6-(this.wasTumble?Math.sin(time*17)*.5:0)
    P[2]+=((gx-P[0])*190-P[2]*12)*dt;P[3]+=((gy-P[1])*190-P[3]*12)*dt;P[0]=clamp(P[0]+P[2]*dt,-.62,.62);P[1]=clamp(P[1]+P[3]*dt,-.55,.55)
    const size=Math.max(.01,N.pupil*open)
    B.eyeL.rotation.set(0,-P[0]-.06,P[1]);B.eyeL.scale.set(1,size,size)
    B.eyeR.rotation.set(0,-P[0]+.06,P[1]);B.eyeR.scale.set(1,size,size)
    const spinS=Math.max(.001,E.spin),joyS=Math.max(.001,E.joy)
    B.spinL.scale.setScalar(spinS);B.spinL.rotation.x=time*7
    B.spinR.scale.setScalar(spinS);B.spinR.rotation.x=-time*7
    B.joyL.scale.setScalar(joyS);B.joyR.scale.setScalar(joyS)
    const up=N.brow*.045;B.browL.position.y=B.browL.userData.rest.y+up;B.browR.position.y=B.browR.userData.rest.y+up+(T.mouth==='smirk'?.028:0);B.browL.rotation.x=N.tilt*.42;B.browR.rotation.x=-N.tilt*.42
    for(let mi=0;mi<MOUTHS.length;mi++){
      const m=MOUTHS[mi],v=this.mouths[m]+=((T.mouth===m?1:0)-this.mouths[m])*k,b=B[m],z=v<.04?.001:v*(m==='gasp'||m==='laugh'?N.mouthSize:1)
      b.scale.set(Math.max(.001,Math.min(1,z*1.3)),z*(m==='laugh'?1+Math.sin(time*16)*.07:1),z)
    }
    // The frog has a hinged jaw and real eyelids instead of expression markers.
    if(this.cast.id==='naiwa'){
      B.hugL.rotation.set(0,0,0);B.hugR.rotation.set(0,0,0)
      B.lidL.scale.setScalar(1);B.lidR.scale.setScalar(1);B.laugh.scale.setScalar(1)
      B.lidL.rotation.z=B.lidR.rotation.z=-2.47*Math.max(shut,E.joy)
      B.laugh.rotation.z=-.78*this.mouths.laugh-.38*this.mouths.gasp
    }
    const drip=.75+.35*Math.sin(time*1.7)+Math.max(0,Math.sin(time*.43))*.8;B.snot.scale.setScalar(this.wasTumble?.05:Math.max(.05,drip*N.snot*.62))
    B.specs.position.y=B.specs.userData.rest.y-(this.wasTumble?.1:0)+jig*.12-(T.mouth==='gasp'?.05:0);B.specs.rotation.x=this.wasTumble?.35:0
    const stars=this.dazed>0&&!this.wasTumble?Math.min(1,this.dazed*2.5):0,starS=Math.max(.001,stars),starR=time*4
    B.halo.rotation.y=time*5;B.halo.position.y=B.halo.userData.rest.y+Math.sin(time*4)*.02
    B.star0.scale.setScalar(starS);B.star0.rotation.y=starR
    B.star1.scale.setScalar(starS);B.star1.rotation.y=starR
    B.star2.scale.setScalar(starS);B.star2.rotation.y=starR
  }
  dispose(){this.group.traverse(o=>{if(o!==this.mesh&&!o.geometry?.userData.shared)o.geometry?.dispose();if(o.material&&!o.material.userData.shared)o.material.dispose()});this.mesh.skeleton.dispose();this.group.removeFromParent()}
}
