// The Blender rig provides the bind pose. Foot planting, the spring chains,
// reaction timing and gaze are driven by the current match.
import * as THREE from '../../../../vendor/three.js'
import {decode} from '../../../kit/library.js'
import {model} from '../../../kit/town.js'
import {meshes,joints as BONES} from '../../../art/beast.js'

const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),TAU=Math.PI*2
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=t=>t*t*(3-2*t)
const damp=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-rate*dt))
const MANE=11,FORWARD=V(1,0,0)
const REST=Object.fromEntries(BONES.map(b=>[b[0],V(b[2],b[3],b[4])]))

export class Beast{
  constructor(scene){
    this.group=new THREE.Group();this.spin=new THREE.Group();this.rig=new THREE.Group()
    this.spin.position.y=1.7;this.rig.position.set(-.5,-1.7,0);this.group.add(this.spin);this.spin.add(this.rig);scene.add(this.group)
    this.bones=BONES.map(([name,parent,x,y,z])=>{const b=new THREE.Bone();b.name=name;const p=parent?REST[parent]:V();b.position.set(x-p.x,y-p.y,z-p.z);return b})
    this.b=Object.fromEntries(this.bones.map(b=>[b.name,b]))
    BONES.forEach(([name,parent])=>{if(parent)this.b[parent].add(this.b[name]);else this.rig.add(this.b[name])})
    const inverse=BONES.map(b=>new THREE.Matrix4().makeTranslation(-b[2],-b[3],-b[4]))
    this.skeleton=new THREE.Skeleton(this.bones,inverse)
    const paint=this.paint=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false})
    const skin=this.skin=new THREE.SkinnedMesh(decode(meshes.nian),paint)
    skin.bind(this.skeleton,new THREE.Matrix4());skin.frustumCulled=false
    skin.castShadow=true;this.rig.add(skin)
    this.gaze=V(1,0,0)
    this.fire=new THREE.Mesh(model('lantern'),new THREE.MeshBasicMaterial({color:new THREE.Color('#ff7a1e').multiplyScalar(3)}))
    this.fire.position.set(.99,-.3,0);this.fire.visible=false;this.b.head.add(this.fire)
    this.rage=this.lit=0
    this.pose={y:0,pitch:0,roll:0,bend:0,twist:0,chest:0,neck:0,head:0,yaw:0,tilt:0,jaw:.12,brow:0,lid:0,puff:0,spread:0,tongue:0,tail:0}
    this.feet=['armL','armR','legL','legR'].map((n,i)=>({hip:this.b[n],knee:this.b[['foreL','foreR','shinL','shinR'][i]],paw:this.b[['pawL','pawR','footL','footR'][i]],front:i<2,side:i%2?-1:1,
      phase:[0,.5,.5,0][i],rest:REST[['pawL','pawR','footL','footR'][i]].clone(),at:V(),up:0}))
    for(const f of this.feet){const names=[f.hip.name,f.knee.name,f.paw.name];f.d0=REST[names[1]].clone().sub(REST[names[0]]);f.d1=REST[names[2]].clone().sub(REST[names[1]]);f.l0=f.d0.length();f.l1=f.d1.length();f.d0.normalize();f.d1.normalize()}
    // Secondary motion: each spring drags its bone towards where physics left it.
    this.springs=[...Array.from({length:MANE},(_,i)=>{const n='mane'+i,o=REST[n].clone().sub(V(1.4,3.02,0));return [n,V(-.55,o.y,o.z).normalize(),.9,70,7]}),['earL',V(-.1,.75,.6).normalize(),.5,120,8],['earR',V(-.1,.75,-.6).normalize(),.5,120,8],
      ['beard',V(.05,-1,0),.6,60,6],['beardL',V(.05,-1,.2).normalize(),.6,60,6],['beardR',V(.05,-1,-.2).normalize(),.6,60,6],['tail1',V(-.65,.76,0).normalize(),.7,90,8],['tail2',V(-.18,.98,0).normalize(),.7,60,6],['tail3',V(.02,1,0),.7,45,5]]
      .map(([n,dir,len,k,c])=>({bone:this.b[n],dir,len,k,c,tip:null,v:V()}))
    this.stride=0;this.air=0;this.wag=0;this.blink=2;this.hurtT=0;this.speed=0;this.freeze=0;this.mouth=V();this.t=0
  }
  aim(bone,from,dir,parentRotation){
    const q=this.q??=new THREE.Quaternion(),p=this.p??=V(),s=this.s??=V()
    if(parentRotation)q.copy(parentRotation)
    else bone.parent.matrixWorld.decompose(p,q,s)
    q.invert()
    bone.quaternion.setFromUnitVectors(from,(this.w??=V()).copy(dir).normalize().applyQuaternion(q));bone.updateMatrix();bone.matrixWorld.multiplyMatrices(bone.parent.matrixWorld,bone.matrix)
  }
  hurt(n){this.hurtT=Math.min(1,this.hurtT+n);if(n>=.6)this.freeze=.11}
  // at: smoothed body; act: s.act; prey: what the eyes follow.
  update(at,act,dt,t,prey){
    // Hold the pose on a hit, never the root. The camera and hit test
    // continue to follow the body, including a late first snapshot.
    this.landed=null
    if(this.freeze>0){this.freeze-=dt;this.group.position.set(at.x+Math.sin(t*72)*.033,at.y||0,at.z);this.group.rotation.y=-at.a;return}
    this.t=t;const P={y:0,pitch:0,roll:0,bend:0,twist:0,chest:0,neck:0,head:0,yaw:0,tilt:0,jaw:.36+Math.sin(t*1.7)*.05,brow:.3,lid:0,puff:Math.sin(t*2.1)*.02,spread:0,tongue:0,tail:0}
    const move=act.over==='beast'?'boast':act.move,m=act.mt||0,ml=act.ml||1,f=clamp(m/ml,0,1),c=Math.cos(at.a),s=Math.sin(at.a)
    const fwd=(at.vx||0)*c+(at.vz||0)*s,side=-(at.vx||0)*s+(at.vz||0)*c,speed=Math.hypot(fwd,side)
    this.speed=damp(this.speed,speed,9,dt);const run=clamp(this.speed/6,0,1),charging=move==='charge',flying=['air','dunk','dead'].includes(move)
    const rate=charging?1.5:1.18-.12*run;this.stride=(this.stride+this.speed*dt/(1.05+run*1.25)*(charging?.62:1))%1
    const ph=this.stride*TAU;let k=12,mood=act.rage?1:0
    P.y=-.1*run+Math.abs(Math.sin(ph))*.13*run+Math.sin(t*2.1)*.025;P.roll=Math.sin(ph)*.055*run;P.bend=Math.sin(ph)*.1*run;P.pitch=Math.sin(ph*2)*.03*run
    P.neck=-.12*run+Math.sin(ph*2+1)*.06*run;P.head=Math.sin(ph*2+.4)*.07*run;P.tail=Math.sin(t*2.6)*.35;P.jaw+=run*.08+Math.max(0,Math.sin(ph*2))*.08*run
    if(prey){const a=Math.atan2(prey.z-at.z,prey.x-at.x)-at.a;P.yaw=clamp(Math.atan2(Math.sin(a),Math.cos(a)),-.7,.7)*.75}
    if(act.rage){P.brow=.8;P.jaw+=.16;P.y+=Math.sin(t*31)*.012}
    if(move==='brace'){P.y=-.42;P.pitch=-.17;P.neck=-.45;P.head=.28;P.brow=1;P.jaw=.22;P.tail=1+Math.sin(t*22)*.35;P.spread=.12;P.yaw=0;P.roll=Math.sin(t*40)*.02}
    if(charging){P.y=-.2+Math.sin(ph*2)*.16;P.pitch=-.08+Math.sin(ph*2)*.13;P.neck=-.5;P.head=.34;P.brow=1;P.jaw=.62;P.yaw=0;P.tongue=.7;k=16}
    if(move==='skid'){P.pitch=.13;P.y=-.35;P.neck=.2;P.jaw=.5;P.spread=.2}
    if(move==='inhale'){P.pitch=.2*ease(f);P.neck=.34*f;P.head=.25*f;P.jaw=.02;P.puff=.17*f;P.brow=1;P.y=-.12;P.yaw=0}
    if(move==='roar'){const w=Math.sin(t*70)*.03;P.pitch=-.05;P.neck=-.25;P.head=.2+w;P.jaw=1.02+w;P.brow=1;P.puff=-.06;P.tongue=1;P.y=-.25;P.yaw=w;k=26}
    if(move==='spit'){P.neck=.4*f;P.head=.38*f;P.jaw=.4*f;P.puff=.1*f;P.pitch=.1*f;P.brow=.7}
    if(move==='puff'){P.neck=-.35;P.head=-.05;P.jaw=.9;P.brow=.7;P.pitch=-.05;k=30}
    if(move==='crouch'){P.y=-.62;P.pitch=.06;P.neck=.15;P.head=.2;P.brow=1;P.spread=.15;k=24}
    if(move==='leap'){const up=clamp((at.vy||0)/10,-1,1);P.pitch=.42*up;P.neck=-.1-.35*up;P.head=.12;P.jaw=.75;P.brow=1;P.spread=.28;P.tongue=.6;P.bend=0;k=12}
    if(move==='land'){P.y=-.72*(1-f);P.pitch=-.1*(1-f);P.neck=-.35;P.jaw=.6;P.spread=.35;P.brow=1;k=34}
    if(move==='howl'||move==='boast'){const b=move==='boast',w=Math.sin(t*(b?7:60))*(b?.2:.03);P.pitch=b?.5:.62;P.neck=.42;P.head=.42;P.jaw=1.05;P.brow=1;P.tongue=1;P.y=.05;P.roll=b?w:0;P.twist=w;P.tail=b?Math.sin(t*14)*1.2:.6;P.yaw=0;k=11}
    if(move==='stun'){mood=2;P.y=-.66;P.pitch=.2;P.roll=Math.sin(t*3.1)*.1;P.neck=Math.sin(t*3.4)*.22-.1;P.yaw=Math.cos(t*3.4)*.5;P.tilt=Math.sin(t*3.4)*.32;P.jaw=.72;P.lid=.42;P.tongue=1.5;P.brow=-.6;P.spread=.42;P.tail=-.7}
    if(flying){mood=2;P.jaw=1;P.tongue=1.4;P.brow=-1;P.spread=.55;P.neck=.25;P.bend=Math.sin(t*9)*.16;P.yaw=Math.sin(t*7)*.3}
    if(move==='morph'){P.pitch=.55;P.neck=.4;P.jaw=1;P.brow=1;P.head=.3}
    const p=this.pose;for(const key in P)p[key]=damp(p[key],P[key],k,dt)
    // Whole-body tumble while airborne; it always finds its feet on the way out.
    const want=move==='dunk'?2.9:move==='air'||move==='dead'?this.air+dt*5.4:0
    if(move==='air'||move==='dead')this.air=want%TAU;else if(move==='dunk')this.air=damp(this.air,want,14,dt);else{if(this.air>Math.PI)this.air-=TAU;this.air=damp(this.air,0,9,dt);if(Math.abs(this.air)<.001)this.air=0}
    this.group.position.set(at.x,at.y||0,at.z);this.group.rotation.y=-at.a;this.spin.rotation.x=this.air
    const b=this.b
    b.root.position.y=p.y+(this.air?-.1:0);b.root.rotation.x=p.roll;b.hips.rotation.set(0,p.bend*.6,p.pitch);b.hips.updateMatrix()
    b.spine.rotation.set(p.twist,-p.bend*.6,p.pitch*.12);b.spine.scale.setScalar(1);b.chest.rotation.set(0,-p.bend*.7,p.chest-p.pitch*.25);b.chest.scale.setScalar(1+p.puff)
    b.neck.rotation.set(0,-p.yaw*.45+p.bend*.4,p.neck-p.pitch*.35);b.head.rotation.set(p.tilt,-p.yaw*.6,p.head-p.neck*.45);b.head.scale.setScalar(1.14/(1+p.puff))
    // The jaw is modelled half open: 0 is shut and 1 is a full scream.
    b.jaw.rotation.z=.4-p.jaw*1.22;const loll=Math.sin(t*11)*.1*p.tongue
    b.tongue.rotation.set(0,loll,-.1-p.tongue*.16);b.tongue2.rotation.set(0,loll*2,-.1-p.tongue*.42);b.tongue2.scale.setScalar(1+p.tongue*.28)
    const blink=this.lids(dt)
    for(const [n,q] of [['L',1],['R',-1]]){b['brow'+n].rotation.set(p.brow*.34*q,0,-p.brow*.1);b['brow'+n].position.y=REST.browL.y-REST.head.y-p.brow*.07;b['lid'+n].rotation.set(p.brow*.3*q,0,-(blink+p.lid)*1.45-Math.max(0,p.brow)*.22)}
    this.group.updateMatrixWorld(true)
    this.legs(at,p,run,charging,flying||move==='leap',move,fwd,side,speed,rate,m,t)
    this.spring(dt,t,p,at)
    if(prey){const l=b.head.worldToLocal((this.lw??=V()).set(prey.x,(prey.y||0)+.8,prey.z)).normalize();l.x=Math.max(.72,l.x);this.gaze.lerp(l.normalize(),1-Math.exp(-dt*9)).normalize()}
    this.hurtT=Math.max(0,this.hurtT-dt*4.5)
    this.rage=damp(this.rage,act.rage&&!act.over?1:0,3,dt)
    this.lit=damp(this.lit,Math.min(1.4,(act.lit||0)*.3),6,dt)
    this.paint.color.setRGB(1+this.rage*.43+this.hurtT,1-this.rage*.32+this.hurtT*.54+this.lit*.15,1+this.lit*.62)
    for(const eye of [b.eyeL,b.eyeR]){
      if(mood===2)eye.rotation.set(0,.28*Math.cos(t*14),.29*Math.sin(t*14))
      else eye.quaternion.setFromUnitVectors(FORWARD,this.gaze)
      eye.scale.setScalar(mood===1?1.11:1)
    }
    this.fire.visible=move==='spit'||move==='puff'||act.rage&&(move==='inhale'||move==='brace');this.fire.scale.setScalar(.35+.75*f+Math.sin(t*50)*.08)
    this.mouth.set(1.35,-.35,0).applyMatrix4(b.head.matrixWorld)
  }
  lids(dt){this.blink-=dt;if(this.blink<-.16)this.blink=1.4+Math.random()*3.4;return this.blink<0?1-Math.abs(this.blink+.08)/.08:0}
  legs(at,p,run,charging,loose,move,fwd,side,speed,rate,m,t){
    const root=this.rig,v=this.a1??=V(),e=this.a2??=V(),d=this.a3??=V(),pole=this.a4??=V(),n=Math.max(.01,speed),scale=this.group.scale.x
    const g=this.q3??=new THREE.Quaternion()
    root.matrixWorld.decompose(this.p??=V(),g,this.s??=V())
    for(const f of this.feet){
      v.copy(f.rest);v.z+=f.side*p.spread*(f.front?.8:.5)
      if(loose){
        f.up=0
        const w=t*13+f.phase*TAU;v.y+=move==='leap'?(f.front?.62:.3):.7+Math.sin(w)*.26;v.x+=move==='leap'?(f.front?.5:-.45):Math.cos(w)*.34;v.z+=f.side*.18
      }else{
        const phase=(this.stride+(charging?(f.front?0:.46)+(f.side>0?.07:0):f.phase))%1,stance=.56,reach=(charging?.95:.5+.2*run)*run
        let x,up=0
        if(phase<stance)x=1-2*phase/stance;else{const q=(phase-stance)/(1-stance);x=-1+2*ease(q);up=Math.sin(q*Math.PI)}
        // The landing edge fires once. A countdown in display frames would
        // replay the same impact, sound and camera kick up to four times.
        if(phase<.25&&f.up&&run>.35)this.landed=f
        f.up=phase>=stance?1:0
        v.x+=x*reach*fwd/n;v.z+=x*reach*side/n*.7;v.y+=up*(charging?.5:.36)*run
        if(move==='brace'&&f===this.feet[0]){const q=(m*3.4)%1;v.x+=.35-q*.8;v.y+=Math.max(0,Math.sin(q*TAU+2.4))*.4}
        if(p.pitch>.4&&f.front){v.y+=1.35+Math.sin(t*9+f.side)*.2;v.x+=.35;v.z-=f.side*.12}
      }
      // Paws are placed in the rig, so they stay planted while the body moves.
      e.copy(v).applyMatrix4(root.matrixWorld)
      if(!loose&&!(p.pitch>.4&&f.front)&&!this.air)e.y=Math.max(e.y,(at.y||0)+.24*scale)
      d.setFromMatrixPosition(f.hip.matrixWorld)
      const l0=f.l0*scale,l1=f.l1*scale,to=v.copy(e).sub(d),len=clamp(to.length(),Math.abs(l0-l1)+.05,(l0+l1)*.995);to.normalize()
      pole.set(f.front?-1:1,.15,f.side*.35).transformDirection(root.matrixWorld);pole.addScaledVector(to,-pole.dot(to)).normalize()
      const a=(l0*l0-l1*l1+len*len)/(2*len),h=Math.sqrt(Math.max(0,l0*l0-a*a)),foot=(this.a5??=V()).copy(d).addScaledVector(to,len)
      e.copy(d).addScaledVector(to,a).addScaledVector(pole,h)
      this.aim(f.hip,f.d0,d.subVectors(e,d));this.aim(f.knee,f.d1,d.subVectors(foot,e))
      const q=this.q2??=new THREE.Quaternion();f.knee.matrixWorld.decompose(this.p,q,this.s);f.paw.quaternion.copy(q.invert().multiply(g));f.at.copy(foot)
    }
  }
  spring(dt,t,p,at){
    const o=this.b1??=V(),q=this.q4??=new THREE.Quaternion(),want=this.b2??=V(),n=Math.max(1,Math.ceil(dt/.017)),h=dt/n
    this.springs.forEach((s,i)=>{
      s.bone.parent.matrixWorld.decompose(this.p??=V(),q,this.s??=V());o.copy(s.bone.position).applyMatrix4(s.bone.parent.matrixWorld)
      want.copy(s.dir)
      if(i>=MANE+5){const w=p.tail*(i-MANE-4)*.28;want.z+=w;want.x-=Math.min(0,p.tail)*.5;want.normalize()}
      else if(i<MANE){want.x-=this.speed*.018;want.y+=Math.sin(t*2.3+i)*.04;want.normalize()}
      want.applyQuaternion(q).multiplyScalar(s.len).add(o)
      if(!s.tip||s.tip.distanceToSquared(want)>9){s.tip=want.clone();s.v.set(0,0,0)}
      for(let j=0;j<n;j++){s.v.x+=((want.x-s.tip.x)*s.k-s.v.x*s.c)*h;s.v.y+=((want.y-s.tip.y)*s.k-s.v.y*s.c-3*Math.sign(s.dir.y+1))*h;s.v.z+=((want.z-s.tip.z)*s.k-s.v.z*s.c)*h;s.tip.addScaledVector(s.v,h)}
      this.aim(s.bone,s.dir,want.subVectors(s.tip,o),q)
    })
  }
  dispose(){
    this.group.traverse(o=>{if(o.material&&!o.material.userData.shared)o.material.dispose()})
    this.skeleton.dispose();this.group.removeFromParent()
  }
}
