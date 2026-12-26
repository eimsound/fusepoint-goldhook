import {prop} from '../../kit/lantern.js'
// 末班春运: draws the course the server simulates. Solids are posed by the same
// clock function the rules use, so what you see is what you hit.
import * as THREE from '../../../vendor/three.js'
import {MOODS,release} from '../../kit/engine.js'
import {CAST} from '../../cast.js'
import {POSES} from '../../kit/character.js'
import {nearSolids} from '../core.js'
import {SceneClip} from './clip.js'
import {pulse} from './tempo.js'
import {routeCues,openLane} from './rush/telegraphs.js'
import {BALL,BAR,PIT,ROLL,SLUMP,REFORM,barAngle,buildCourse,bunAt,middle,paceCourse,pose,rolling} from '../acts/rush.js'
import {S,Many,orb,place,ring,soft,surface,tickSurface,tint,tube} from './rush/surface.js'
import {batch,coach,locomotive,suitcase} from './rush/props.js'
import {buildScenery,lastTrain} from './rush/scenery.js'
import {Clock} from './rush/signs.js'
import {Backdrop,Steam,Streaks} from './rush/weather.js'

const mix=(a,b,f)=>a+(b-a)*f,clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const MOOD={...MOODS.night,top:'#040a1f',mid:'#122456',low:'#41528c',fog:'#29405c',near:13,far:86,sun:'#d9eaff',sunPower:2.15,sunAt:[-23,23,8],sky:'#a2c7ee',ground:'#735b55',fill:1.04,exposure:1.13,rim:'#7ea6ff',rimPower:.9,env:.42,weather:{snow:.9,wind:3,fireworks:.14}}
const PINK=new THREE.Color('#ff8fb4'),WHITE=new THREE.Color('#fff7ec'),GREEN=new THREE.Color('#2dff7e'),RED=new THREE.Color('#ff2a1c'),CALM=new THREE.Color(1,1,1),HOT=new THREE.Color(1.9,.7,.5)
const COATS=['#c5362b','#2f6fb0','#e6a233','#3b8c65','#7a4aa8','#c9517f'].map(c=>new THREE.Color(c))
const one=new THREE.Matrix4(),two=new THREE.Matrix4(),UP=new THREE.Vector3(0,1,0),axis=new THREE.Vector3(),q1=new THREE.Quaternion(),pos=new THREE.Vector3(),scl=new THREE.Vector3(),eu=new THREE.Euler()

// The kit's riding pose, plus arms up and a scream when the suitcase takes off.
POSES.whee??=(T,b,t)=>{POSES.ride(T,b,t);T.azL=T.azR=2.6;T.axL=-.35+Math.sin(t*21)*.25;T.axR=.35+Math.cos(t*19)*.25;T.lzL=1.5+Math.sin(t*17)*.3;T.lzR=1.5-Math.sin(t*17)*.3;T.mouth='gasp';T.mouthSize=1.2;T.brow=1}

export default class RushView{
  batchesShots=true
  constructor({stage,level,quality,fx,view}){
    Object.assign(this,{stage,fx,view,quality});const low=quality==='low'
    this.root=new THREE.Group();stage.scene.add(this.root);stage.setMood(MOOD);stage.sky.material.uniforms.stars.value=1;stage.sky.material.uniforms.cloud.value=.5
    this.course=buildCourse(level.seed);this.doors=this.course.doors;this.mat=surface(low);const c=this.course,m=c.m
    const {vents,crowd,trains,world}=buildScenery(this.root,c,this.mat,quality);this.crowd=crowd;this.trains=trains;this.world=world
    const many=(make,max,o)=>new Many(this.root,batch(make),this.mat,max,o)
    this.cars=many((b,at)=>coach(b,{}),70,{shadow:false});this.noses=many((b,at)=>{const f=at();for(const k of [-1,1])f(orb(.2,12,8),{x:.05,y:-2.1,z:k*.3},S.bulb);f(soft(.12,.5,.9,.03),{x:0,y:-2.75},S.red);f(soft(.1,.7,.6,.04),{x:.02,y:-.9},S.lit)},24,{shadow:false})
    this.boxes=many((b,at)=>{const f=at({ry:Math.PI/2,sx:1.15,sy:1.55,sz:2.86,y:-.02});suitcase(f,'#ffffff',{tint:true})},14,{color:true})
    this.tiles=many((b,at)=>{const f=at();f(soft(4.05,.55,3.75,.07),{y:.275},{...S.paving,p:10,c:'#a59c8f',snow:.35},{tint:true})},18,{color:true})
    this.gates=many((b,at)=>at()(prop('checkGate'),{},tint(S.white,'#fff',{g:.37})),15,{shadow:false})
    this.lights=many((b,at)=>{const f=at();f(soft(1.15,.4,.2,.05),{},S.dark);f(soft(.98,.24,.22,.04),{},tint(S.lit,'#ffffff',{g:1.5}),{tint:true})},15,{color:true,shadow:false})
    this.sticks=many((b,at)=>at()(prop('sweepPole'),{},S.white),16)
    this.bun=new THREE.Mesh(batch((b,at)=>at()(prop('stationBao'),{},S.white)),this.mat)
    this.bun.castShadow=true;this.root.add(this.bun)
    this.balls=many((b,at)=>{const f=at();f(orb(1,18,12),{},S.dough,{tint:true})},26,{color:true})
    this.cases=many((b,at)=>at()(prop('rider'),{},S.white,{tint:true}),96,{color:true})
    this.flames=many((b,at)=>{const f=at();f(orb(.2,10,8),{x:-.35,sx:2.8},tint(S.lit,'#ff9a2a',{g:5}));f(orb(.12,8,6),{x:-.2,sx:2.6},tint(S.lit,'#fff2c0',{g:7}))},20,{shadow:false})
    this.folk=many((b,at)=>at()(prop('reveller'),{ry:Math.PI/2},S.white,{tint:true}),110,{color:true,shadow:false})
    this.engine=many((b,at)=>locomotive(b,{}),1)
    this.marks=many((b,at)=>{const f=at();f(orb(.5,4,2),{sy:1.1,y:.55},tint(S.lit,'#ff3a1c',{g:1.8}));f(tube(.16,.16,.7,8),{y:1.4},tint(S.lit,'#ffb02a',{g:1.8}))},10,{shadow:false})
    const T=this.train=new THREE.Group();T.position.set(0,0,-370.7);this.root.add(T)
    const hull=new THREE.Mesh(batch((b,at)=>lastTrain(b,at())),this.mat);hull.castShadow=hull.receiveShadow=true;T.add(hull)
    this.leaves=[-1,1].map(()=>{
      const o=new THREE.Mesh(batch((b,at)=>at()(prop('expressDoor'),{},S.white)),this.mat)
      T.add(o);return o
    })
    this.clock=new Clock(T,11.6,1.45,{x:0,y:8.5,z:-11.9})
    vents.push({x:m*37.4,y:3.8,z:-370.7,n:16,w:.5,size:3,rise:4.6,life:3.4,drift:1.6*m,color:'#dfe8ff'})
    for(const k of [-1,1])vents.push({x:k*14,y:-1,z:-367.6,n:4,w:1.2,size:1,rise:.9,color:'#8fa4cc'})
    this.steam=new Steam(this.root,vents,low?.5:1);this.back=new Backdrop(this.root,stage.tier.far,low);this.streaks=new Streaks(this.root)
    this.shade=this.blobs()
    this.clip=new SceneClip();this.clip.draw.push((clip,camera)=>this.station(clip,camera))
    this.reach=MOOD.far+4;this.t=0;this.slide=0;this.rolls=[];this.spin=new Map();this.flat=new Map();this.lean=new Map();this.done=new Set();this.s=null
  }
  // Soft contact shadows. They also show where a jump will land.
  blobs(){
    const g=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:false,polygonOffset:true,polygonOffsetFactor:-2,
      vertexShader:'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 u;void main(){float d=length(u);gl_FragColor=vec4(.01,.015,.05,(1.-smoothstep(.06,1.,d))*.5);}'})
    const o=new Many(this.root,g,m,34,{shadow:false});o.mesh.receiveShadow=false;o.mesh.renderOrder=2;return o
  }
  floor(x,y,z){let top=PIT;nearSolids(this.course,z,.15,o=>{const h=o.y+o.h;if(h>top&&h<=y+.5&&Math.abs(x-o.x)<o.w/2+.15&&Math.abs(z-o.z)<o.d/2+.15)top=h});return top}
  event(e,me,age=0){
    const {x,y,z}=e,mine=e.pid===me,near=Math.abs(z-this.stage.focus.z)<26
    if(e.type==='boom'&&e.r)this.view.cues.impact(e,e.r,{age,color:'#ff7642',y:this.floor(x,y,z)+.08})
    if(mine&&['flat','whack','toss','boost','kick'].includes(e.type)){
      this.view.cues.impact(e,1.18,{age,y:this.floor(x,y,z)+.08,color:['kick','boost'].includes(e.type)?'#80f1ce':'#ff7443'})
    }
    if(e.type==='trick'&&near){
      const caught=e.move==='hitch'
      this.fx.burst(caught?'star':'confetti',x,y+.75,z,caught?.6:1.1)
    }
    else if(e.type==='flat'){this.flat.set(e.pid,1)}
    else if(e.type==='splash'){this.fx.burst('puff',x,PIT+.5,z,2.2);this.fx.burst('ring',x,PIT+.3,z,1.6)}
    else if(e.type==='launch'||e.type==='boost'){this.fx.burst('spark',x,y+.3,z,1.5);if(mine)this.stage.kick(.3)}
    else if(e.type==='goal'){this.fx.burst('coins',x,y+1,z,1.6);this.fx.burst('confetti',x,y+2,z,1.3)}
    else if(e.type==='board'){for(const k of [-1,1])this.fx.burst('confetti',x+k*2.4,4.6,z,1.2);if(mine)this.stage.kick(.5)}
    else if(e.type==='boing')this.fx.burst('dust',x,y,z,.9)
    else if(e.type==='kick')this.fx.burst('star',x,y+1,z,1)
  }
  update(s,me,dt){
    const play=s.phase==='play',c=this.course;c.doors=s.act?.doors||this.doors;paceCourse(c,s.difficulty||'normal')
    const live=play?s.t:s.phase==='intro'?s.t-6:s.phase==='tally'?c.doors[1]+.6:0
    this.s=s;this.me=me
    // Moving collisions are adjudicated at the end of the simulation step.
    // Never advance the gate or a falling tile past the received pose.
    this.t=play?s.act.poseAt??live:live
    const act=s.act||{},done=this.done,away=s.phase==='tally'?s.t**2*1.9*c.m:0
    done.clear();if(act.done)for(const id of act.done)done.add(id)
    const reverse=play&&done.has(me)
    const t=this.t,time=this.stage.clock,cam=this.stage.camera.position,seen=(z,back=16,ahead=this.reach)=>z<cam.z+(reverse?ahead:back)&&z>cam.z-ahead
    pose(c,t,act.fall||[]);rolling(c,Math.max(0,t),this.rolls);tickSurface(time%600)
    this.boxes.begin();c.boxes.forEach((q,i)=>{if(q.y>-1.2&&seen(q.z))this.boxes.put({x:q.x,y:q.y,z:q.z},COATS[i%6])});this.boxes.end()
    this.tiles.begin();for(const q of c.tiles)if(q.y>-12&&seen(q.z)){const k=q.drop>0&&q.drop<SLUMP,w=k?Math.sin(time*23+q.i)*.016:0;this.tiles.put({x:q.x+w,y:q.y+(k?Math.sin(time*23)*.012:0),z:q.z,rz:q.drop>SLUMP&&q.drop<REFORM?(q.drop-SLUMP)*(q.i%2?.35:-.35):w*.3,rx:q.drop>SLUMP&&q.drop<REFORM?(q.drop-SLUMP)*.3:0},k?HOT:CALM)}this.tiles.end()
    this.gates.begin();this.lights.begin()
    for(const row of c.gates)for(const q of row.doors)if(seen(q.z)){if(q.y>-1.95)this.gates.put({x:q.x,y:q.y,z:q.z});if(q.z<this.stage.focus.z-1.2)this.lights.put({x:q.x,y:2.5,z:q.z},openLane(q,t)==='open'?GREEN:RED)}
    this.gates.end();this.lights.end()
    this.sticks.begin();for(const q of c.sweeps)if(seen(q.z))for(let i=0;i<q.arms;i++)for(const k of [-1,1]){const g=barAngle(q,t)+i*Math.PI*2/q.arms;this.sticks.put({x:q.x+Math.sin(g)*k*.16,y:BAR.y+k*.03,z:q.z-Math.cos(g)*k*.16,ry:-g-k*.012,sx:q.len+.25})}this.sticks.end()
    const bun=bunAt(c,t);this.bun.position.set(bun.x,bun.y,bun.z);this.bun.rotation.z=-bun.x*.09;this.bun.visible=seen(bun.z)
    this.shade.begin();this.balls.begin()
    const ballAt=(id,x,y,z,r,color)=>{
      if(!seen(z,14))return
      const o=this.spin.get(id)||{x,y,z,q:new THREE.Quaternion()};this.spin.set(id,o)
      const far=Math.abs(o.x-x)+Math.abs(o.z-z)>4,nx=x,nz=z,dx=nx-o.x,dz=nz-o.z,d=Math.hypot(dx,dz)
      if(d>1e-4&&!far){axis.set(dz/d,0,-dx/d);o.q.premultiply(q1.setFromAxisAngle(axis,d/r))}
      o.x=nx;o.z=nz;o.y=y
      // A ball rolling between the camera and the player shrinks out of the way; its shadow keeps the full size.
      const eye=this.stage.focus,span=cam.z-eye.z,f0=(nz-eye.z)/span,hides=span>2&&nz>eye.z+1.6&&f0<1.3&&Math.abs(nx-mix(eye.x,cam.x,f0))<r+.9
      o.k=mix(o.k??(hides?.2:1),hides?.2:1,1-Math.exp(-dt*14))
      const wob=1+Math.sin(time*9+r*7)*Math.min(.05,d*.35),b=r*o.k
      this.balls.put(one.compose(pos.set(nx,o.y+b/wob,nz),o.q,scl.set(b*wob,b/wob,b*wob)),color)
      const h=this.floor(nx,o.y,nz);if(o.y-h<5)this.shade.put({x:nx,y:h+.035,z:nz,s:r*2.7})
    }
    for(const q of this.rolls)if(q.y>PIT-1)ballAt('r'+q.id,q.x,q.y,q.z,ROLL.r,PINK)
    for(const [i,q] of (act.balls||[]).entries())if(q.y>-20)ballAt('b'+i,q.x,q.y,q.z,BALL,WHITE);else this.spin.delete('b'+i)
    if(this.spin.size>60)this.spin.clear()
    if(play)routeCues(this,s,s.players.find(p=>p.id===me),t,bun)
    this.balls.end();this.riders(s,me,dt,time,away);this.shade.end()
    const T=c.train,x=T.x+away;this.train.position.x=x;this.leaves[0].position.set(-(T.half+2),0,1.93);this.leaves[1].position.set(T.half+2,0,1.93)
    this.steam.update(time,x)
    const h=this.view.heroes.get(me)?.at,v=h?Math.hypot(h.vx,h.vz):0,racing=play&&!done.has(me)
    const fly=s.phase==='intro'&&s.t<3.4?.8:0;this.streaks.update(dt,time,fly||(racing?clamp((v-10)/9,0,.4):0),racing&&v>12?.45:0,this.stage.w/this.stage.h)
    // Near an edge the lens slides inwards, so flags and lamp posts stay beside the runner.
    // Translate both eye and target so the track never rotates under the stick.
    const off=h&&racing?h.x-middle(c,-h.z):0,lean=-Math.sign(off)*clamp((Math.abs(off)-2.5)*.5,0,1.7)
    const lead=h&&racing?clamp((middle(c,-h.z+9)-h.x)*.22,-1.1,1.1):0
    const shoulder=this.stage.w<this.stage.h?.63:1.15
    this.slide+=(clamp(lean+lead,-shoulder,shoulder)-this.slide)*(1-Math.exp(-dt*5))
    const speed=racing?clamp((v-9)/8,0,1):0
    this.speed=(this.speed||0)+(speed-(this.speed||0))*(1-Math.exp(-dt*4))
  }
  // Submit scenery after the final camera pose, including a reversed view
  // from the last car. The camera turn and the train it reveals share a frame.
  station(clip,camera){
    const c=this.course,time=this.stage.clock,cam=camera.position,x=this.train.position.x
    const seen=(z,pad)=>Math.abs(z-cam.z)<this.reach+pad
    this.world.cull(cam.z,this.reach,camera,clip);this.back.update(cam)
    this.cars.begin();this.noses.begin()
    for(const q of c.cars)if(Math.abs(q.x)<41&&seen(q.z,8)&&this.world.inView(q.x,q.y+q.h*.5,q.z,8)){
      this.cars.put({x:q.x,y:q.y+q.h,z:q.z,sy:q.h/3.3,sz:q.d})
      if(q.head)this.noses.put({x:q.x+Math.sign(q.vx)*5.55,y:q.y+q.h,z:q.z,sy:q.h/3.3,sz:q.d,sx:Math.sign(q.vx)})
    }
    for(const [x,u] of this.trains)for(const k of [-6,6])if(seen(-u+k,9)&&this.world.inView(x,PIT+2,-u+k,9))this.cars.put({x,y:PIT+3.7,z:-u+k,ry:Math.PI/2,sz:3.2,sy:1.12})
    this.cars.end();this.noses.end()
    this.folk.begin();for(const q of this.crowd)if(seen(q.z,2)&&this.world.inView(q.x,q.y+1,q.z,2)){const hop=Math.abs(Math.sin(time*(4+q.k*3)+q.k*20))*.24*q.s;one.compose(pos.set(q.x,q.y+hop,q.z),q1.setFromAxisAngle(UP,q.x>0?Math.PI+q.k-.5:q.k-.5),scl.set(q.s,q.s*(1+hop*.3),q.s));this.folk.put(one,COATS[Math.floor(q.k*5.99)])}this.folk.end()
    this.train.visible=seen(-370,15)
    if(this.train.visible){
      const s=this.s,play=s.phase==='play',closing=play&&s.t>c.doors[0],left=Math.ceil(s.left)
      this.clock.show(s.phase==='tally'?'发车了　拜拜':play?closing?'关门倒计时　'+left:'还剩　'+left+'　秒':'正在检票',closing)
    }
    this.engine.begin();if(this.train.visible&&this.world.inView(x+c.m*37.2,3,-370.7,14))this.engine.put({x:x+c.m*37.2,y:.05,z:-370.7,sx:c.m>0?-1:1});this.engine.end()
  }
  riders(s,me,dt,time,away){
    const gunner=this.done.has(me)&&s.phase==='play';this.cases.begin();this.flames.begin();this.marks.begin()
    for(const p of s.players){
      const h=this.view.heroes.get(p.id);if(!h)continue
      const at=h.at,b=h.body,done=this.done.has(p.id),v=Math.hypot(p.vx,p.vz),k=this.lean.get(p.id)||{a:at.a,roll:0,pitch:0,vx:0,ready:0};this.lean.set(p.id,k)
      let flat=this.flat.get(p.id)||0;if(flat>0){flat-=dt;flat>0?this.flat.set(p.id,flat):this.flat.delete(p.id)}
      const turn=Math.atan2(Math.sin(at.a-k.a),Math.cos(at.a-k.a))/Math.max(dt,.001);k.a=at.a
      const side=-p.vx*Math.sin(at.a)+p.vz*Math.cos(at.a);k.roll+=(clamp(side*.05+turn*.03,-.42,.42)-k.roll)*Math.min(1,dt*9)
      k.pitch+=(clamp(p.ground?(v-9)*.012:at.vy*.035,-.3,.34)-k.pitch)*Math.min(1,dt*10)
      const size=(p.size||1)*(h.visualScale||1),floor=this.floor(at.x,at.y,at.z),lift=at.y-floor
      if(lift<7&&lift>.25)this.shade.put({x:at.x+away*(done?1:0),y:floor+.03,z:at.z,s:clamp(1.75-lift*.13,.6,1.75)*size})
      if(done){h.pose=s.phase==='tally'||p.fireCd<=0&&v<1&&Math.sin(time*.9+p.x)>.3?'cheer':null;h.mood='smug';h.group.position.x+=away;continue}
      if(gunner)this.marks.put({x:at.x,y:at.y+2.5*size+Math.abs(at.z+367)*.012,z:at.z,ry:time*3,s:.75+Math.abs(at.z+367)*.022})
      h.mood=flat>0?'dizzy':p.hitch?'smug':null;h.pose=flat>0||p.tumble>0||p.dash>0?null:p.ground?'ride':'whee'
      if(flat>0){
        const w=flat>.25?1:flat*4,wob=flat>.25?Math.sin(time*30)*.04:Math.sin(flat*40)*.2
        b.rotation.set(0,-at.a,0);b.position.y=0;h.bones?.pivot.rotation.set(0,0,0);h.group.scale.set(size*(1+.55*w+wob),size*mix(1,.13,w),size*(1+.55*w-wob))
        this.cases.put({x:at.x-.9*Math.cos(at.a),y:at.y,z:at.z-.9*Math.sin(at.a),ry:-at.a+.8,s:size,sy:size*mix(1,.2,w)},this.coat(p));continue
      }
      if(p.tumble>0){
        // Rider and suitcase part ways in the air and meet again on landing.
        const a=time*13+p.x,d=.75*Math.min(1,p.tumble*3)
        one.compose(pos.set(at.x+Math.cos(a*.4)*d,at.y+.45+Math.abs(Math.sin(a*.35))*.8*d,at.z+Math.sin(a*.4)*d),q1.setFromEuler(eu.set(a*.7,a*.4,a,'XYZ')),scl.setScalar(size));this.cases.put(one,this.coat(p));continue
      }
      if(p.glide&&!p.ground){
        // Raise the existing suitcase above the outstretched hands and bank into turns.
        const tilt=Math.sin(time*4+p.skin)*.09
        one.compose(pos.set(at.x,at.y+1.92*size,at.z),q1.setFromEuler(eu.set(-k.roll,-at.a,tilt,'YXZ')),scl.setScalar(size*1.3))
        this.cases.put(one,this.coat(p))
        continue
      }
      const buzz=p.ground?Math.sin(time*31+p.x)*Math.min(.022,v*.002):0,dash=p.dash>0
      b.rotation.order='YXZ';b.rotation.x=-k.roll;b.rotation.z=k.pitch*.7+(dash?1.02:p.hitch?.32:p.rider?-.16:0);b.position.y+=(dash?.02:.2)+buzz*1.4
      one.compose(pos.set(at.x,at.y+buzz,at.z),q1.setFromEuler(eu.set(-k.roll*.55,-at.a,k.pitch*.8+buzz*2,'YXZ')),scl.setScalar(size))
      if(h.group.visible)this.cases.put(one,this.coat(p))
      if(h.group.visible&&(v>12&&p.ground||v>13.5)){
        const f=1.06+.19*Math.sin(time*24+p.skin)+.08*Math.sin(time*39);for(const w of [-1,1]){two.copy(one).multiply(place({x:-.55,y:.3,z:w*.2,sx:f*clamp((v-10)/5,.6,1.5),sy:.8,sz:.8}));this.flames.put(two)}
        if(pulse(time,dt,p.id===me?24:this.stage.pressure?6:12,p.skin*.12))this.fx.burst('dust',at.x-Math.cos(at.a),at.y+.1,at.z-Math.sin(at.a),.5)
      }
    }
    for(const bag of s.shots){
      const p=s.players.find(q=>q.id===bag.owner)
      if(!p)continue
      one.compose(pos.set(bag.x,bag.y,bag.z),q1.setFromEuler(eu.set(time*7+bag.id,-bag.a,time*3,'YXZ')),scl.setScalar(.82))
      this.cases.put(one,this.coat(p))
    }
    this.cases.end();this.flames.end();this.marks.end()
  }
  coat(p){this.paint??=CAST.map(k=>new THREE.Color(k.coat).lerp(new THREE.Color(k.trim),.32));return this.paint[p.skin]||this.paint[0]}
  camera(p,{yaw,pitch}){
    const s=this.s;if(!s)return
    const tall=this.stage.w<this.stage.h,T=this.course.train
    if(s.phase==='intro'&&s.t<3.4&&!this.stage.steady){
      // Fly the whole course backwards so everybody has seen what is coming.
      const k=clamp(s.t/3.3,0,1),e=k*k*(3-2*k),z=-352*(1-e)+9*e;return {eye:new THREE.Vector3(Math.sin(e*5)*2.5,10.5-e*3,z),look:new THREE.Vector3(0,2.2,z-17),fov:tall?80:66}
    }
    if(s.phase==='tally')return {eye:new THREE.Vector3(tall?0:-7,6.4,-345),look:new THREE.Vector3(T.x*.5,3.2,-371),fov:tall?82:58}
    if(this.done.has(p.id)){
      const c=Math.cos(yaw),n=Math.sin(yaw);return {eye:new THREE.Vector3(p.x+c*5.85,p.y+3.25+pitch*2.8,p.z+n*5.85),look:new THREE.Vector3(p.x-c*16,p.y-1.2-(pitch-.42)*9,p.z-n*16),direct:true,fov:tall?65:57}
    }
    // Keep the landing visible on the way down. Scale the look-ahead by
    // speed instead of pulsing the FOV each time a belt or a boost is hit.
    const c=Math.cos(yaw),n=Math.sin(yaw),gain=this.speed||0
    const d=(tall?7.8:6.62)+gain*.8,up=(tall?5.65:4.85)+gain*.85
    const base=Math.max(p.y,-.35)*.55,lead=(tall?6.04:4.84)+gain*.85
    const eye=new THREE.Vector3(p.x-c*d+this.slide,base+up,p.z-n*d)
    const look=new THREE.Vector3(p.x+c*lead+this.slide,base+.14,p.z+n*lead)
    return {eye,look,direct:true,fov:tall?64:55}
  }
  dispose(){
    this.root.traverse(o=>{for(const m of [].concat(o.material||[]))if(m.map)m.map.dispose()})
    release(this.root)
  }
}
