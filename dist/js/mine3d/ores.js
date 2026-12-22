// Everything a hook can grab. One instanced mesh per shape, sized so that its
// outline matches the radius used by the rules.
import * as THREE from '../../vendor/three.js'
import {ORE} from '../mine.js'
import {S,rng,mix,clamp,damp,seat} from './space.js'
import {Build,box,cyl,ball,ring,tube,lathe,hull,boulder,crystal,brilliant} from './build.js'
import {ROCK,PAINT,STEEL,GOLD,GLOW,CLOTH,PLAIN,SKIN} from './surface.js'
const {sin,cos,PI,min,max,hypot,abs}=Math
const CAP=56,AU={kind:GOLD,metal:1,rough:.2},cavity=(k=.55)=>(x,y,z)=>mix(k,1.12,clamp(hypot(x,y,z)*1.25-.25))

const SHAPES={
  // Native gold: fused nuggets, a crystal-stepped lump and an ancient ingot.
  gold:[()=>{
    const b=new Build(1);for(const [x,y,z,s,k,c] of [[-.13,.05,0,.41,1,'#ffb52e'],[.22,-.12,.05,.33,2,'#ffc548'],[.12,.24,-.02,.25,3,'#f7a21c'],[-.3,-.2,.1,.23,4,'#ffbe3a'],[.02,-.32,.02,.2,5,'#ffcf5a'],[.4,.12,-.05,.16,6,'#ffb52e'],[-.02,.02,.3,.2,7,'#ffd76e']])b.add(boulder(k+20,24,{x:1.08,y:.95,soft:.22,rough:.26}),{at:[x,y,z],scale:s,color:c,...AU,shade:cavity(.5)})
    return b
  },()=>{
    const b=new Build(2),r=rng(8);b.add(boulder(40,26,{x:1.05,y:.9,soft:.2}),{scale:.42,color:'#f2a01c',...AU,shade:cavity(.45)})
    for(let i=0;i<15;i++){const a=i*2.4,h=1-2*(i+.5)/15,w=Math.sqrt(1-h*h),s=.17+r()*.17;b.add(box(1,1,1,.07),{at:[cos(a)*w*.35,h*.33,abs(sin(a))*w*.32],rot:[r()*1.2,r()*1.2,r()*.7],scale:s,color:['#ffc13d','#ffd36a','#f6a723'][i%3],...AU,rough:.14})}
    return b
  },()=>{
    const b=new Build(3)
    // Boat body, raised wings, polished dome: a yuanbao.
    b.add(new THREE.SphereGeometry(1,28,16,0,2*PI,PI*.42,PI*.58),{at:[0,.12,0],scale:[.5,.46,.34],color:'#ffb630',...AU});for(const s of [-1,1])b.add(new THREE.SphereGeometry(1,16,12),{at:[s*.4,.17,0],rot:[0,0,s*-.75],scale:[.13,.27,.25],color:'#ffc446',...AU})
    b.add(ball(.29,24),{at:[0,.14,.03],scale:[1,.95,.95],color:'#ffd569',...AU,rough:.1}).add(ring(.42,.03,30,6),{at:[0,.1,0],rot:[PI/2,0,0],scale:[1.12,.78,1],color:'#e08f12',...AU});return b
  }],
  ruby:[()=>{
    const b=new Build(4);b.add(brilliant(8,.8),{scale:.4,rot:[-.2,.22,.2],color:'#ff2146',rough:.06});b.add(crystal(.13,.5,6),{at:[-.2,-.3,-.05],rot:[.2,.3,.7],color:'#ff3a5e',rough:.06});b.add(crystal(.11,.44,6),{at:[.22,-.3,.02],rot:[.1,.2,-.8],color:'#e8123a',rough:.06});return b
  },()=>{
    const b=new Build(5);for(const [x,y,r,h,l] of [[0,-.38,.17,.84,0],[-.13,-.34,.13,.62,.42],[.14,-.34,.14,.66,-.38],[-.05,-.32,.1,.5,.95],[.08,-.3,.1,.46,-1]])b.add(crystal(r,h,6,0,.36),{at:[x,y,r*.5],rot:[.15,.3,l],color:r>.15?'#ff2146':'#f01840',rough:.06});return b
  },()=>{
    const b=new Build(6),a=[];for(const [w,h,z] of [[.27,.2,.2],[.4,.32,.08],[.4,.32,-.04],[.16,.1,-.32]])for(const [x,y] of [[1,.62],[.62,1],[-.62,1],[-1,.62],[-1,-.62],[-.62,-1],[.62,-1],[1,-.62]])a.push([x*w,y*h,z+(x+y)*1e-4]);b.add(hull(a,0),{rot:[-.12,.2,.28],color:'#ff2a4c',rough:.05});b.add(crystal(.1,.36,6),{at:[.24,-.26,0],rot:[0,0,-.7],color:'#ff3a5e',rough:.06});return b
  }],
  // Waste: dull, blocky and slightly insulting.
  rock:[()=>{
    const b=new Build(7);b.add(boulder(70,30,{x:1.08,y:.9,z:.85,soft:.1,rough:.28}),{scale:.68,color:'#70757c',kind:ROCK,rough:.95});b.add(boulder(71,18,{soft:.1}),{at:[.36,-.34,.22],scale:.27,color:'#5e636b',kind:ROCK,rough:.95});b.add(boulder(72,18,{soft:.1}),{at:[-.42,.26,.16],scale:.24,color:'#7d8288',kind:ROCK,rough:.95});return b
  },()=>{
    const b=new Build(8),bone={color:'#d9ccb0',kind:PLAIN,rough:.75};b.add(boulder(75,30,{x:1,y:.95,z:.7,soft:.1,rough:.3}),{at:[0,-.03,-.1],scale:.67,color:'#666a70',kind:ROCK,rough:.95})
    b.push([.02,.02,.42],[-.1,0,-.62]).add(cyl(.06,.06,.62,9),{rot:[0,0,PI/2],...bone});for(const s of [-1,1])for(const t of [-1,1])b.add(ball(.1,10),{at:[s*.34,t*.075,0],...bone});b.pop();return b
  },()=>{
    const b=new Build(9);b.add(boulder(80,30,{x:1.05,y:.92,z:.75,soft:.1,rough:.25}),{at:[0,0,-.08],scale:.69,color:'#6a6660',kind:ROCK,rough:.95})
    // An ammonite, in case anyone asks what they just spent ten seconds on.
    const p=[];for(let i=0;i<44;i++){const t=i/43,a=t*PI*4.4,r=.045+t*.27;p.push([cos(a)*r+.03,sin(a)*r,.5-t*.07])}b.add(tube(p,.052,60,7),{color:'#a29680',kind:ROCK,rough:.8,shade:(x,y)=>.72+.35*abs(sin(Math.atan2(y,x)*9))});return b
  }],
  crown:[()=>{
    const b=new Build(10),pt={color:'#f1f7ff',glow:0,kind:GOLD,metal:1,rough:.13};b.add(boulder(90,24,{x:1.15,y:.62,z:.8,soft:.15}),{at:[0,-.36,0],scale:.6,color:'#b9c8d6',kind:GOLD,metal:1,rough:.3,shade:cavity(.4)})
    for(const [x,h,r,l] of [[0,1.2,.17,.02],[-.24,.98,.15,.3],[.25,1.02,.15,-.28],[-.44,.7,.12,.66],[.46,.72,.12,-.64],[-.1,.7,.1,.14],[.13,.62,.1,-.2]])b.add(crystal(r,h,6,0,.28,.02),{at:[x,-.45,r>.12?0:.2],rot:[r>.12?.05:.3,.3+x,l],...pt});return b
  },()=>{
    const b=new Build(11),r=rng(12);b.add(boulder(95,24,{x:1.1,y:.7,z:.8,soft:.15}),{at:[0,-.28,-.05],scale:.6,color:'#a9bacb',kind:GOLD,metal:1,rough:.3,shade:cavity(.4)})
    // Hopper crystals: squares inside squares.
    for(const [x,y,s,a] of [[-.05,.18,.5,.3],[.38,-.02,.38,-.35],[-.42,-.06,.36,.7],[.1,-.34,.34,.1],[.24,.48,.24,.9],[-.32,.42,.22,-.2]]){b.push([x,y,.12],[-.35+r()*.3,.4-r()*.5,a],s);for(let i=0;i<4;i++)b.add(box(1-i*.23,1-i*.23,.5,.02),{at:[0,0,i*.13],color:['#dbe9f8','#f4f9ff','#cfe2fb','#ffffff'][i],kind:GOLD,metal:1,rough:.1});b.pop()}
    return b
  }],
  bed:[()=>{
    // The torn socket around each piece of ore.
    const b=new Build(13),r=rng(31);b.add(new THREE.CircleGeometry(1.12,22),{at:[0,0,-.3],color:'#0c0908',kind:ROCK,rough:1,shade:(x,y)=>1+hypot(x,y)*1.5})
    for(let i=0;i<13;i++){const a=i/13*2*PI+r()*.3,d=1.04+r()*.16,s=.24+r()*.16;b.add(boulder(400+i,14,{x:1.2,y:.75,z:.6,soft:.12}),{at:[cos(a)*d,sin(a)*d,-.3],rot:[0,0,a+PI/2],scale:s,color:['#51443b','#443b37','#5d4c3e'][i%3],kind:ROCK,rough:.9})}
    return b
  }]
}
function claw(){
  const b=new Build(14),steel={color:'#aeb4b8',kind:STEEL,metal:.95,rough:.28},paint={color:'#fff',kind:PAINT,metal:.35,rough:.36}
  b.add(ring(.085,.026,16,7),{at:[0,.66,0],...steel}).add(cyl(.05,.065,.12,10),{at:[0,.55,0],...steel}).add(lathe([[0,.52],[.1,.51],[.17,.44],[.19,.34],[.17,.24],[.1,.19],[0,.18]],18),paint)
  b.add(cyl(.2,.2,.05,18),{at:[0,.33,0],color:'#33373b',kind:STEEL,metal:.9,rough:.4}).add(cyl(.075,.075,.42,14),{at:[0,.24,0],rot:[PI/2,0,0],...steel})
  for(const s of [-1,1]){
    b.add(cyl(.06,.06,.2,10),{at:[s*.1,.24,.02],rot:[PI/2,0,0],...steel,jaw:s})
    b.add(tube([[s*.1,.24,.02],[s*.27,.2,.02],[s*.345,.04,.02],[s*.25,-.13,.01],[s*.09,-.21,0]],.062,16,7),{...paint,jaw:s}).add(crystal(.066,.17,5),{at:[s*.13,-.185,0],rot:[0,0,s*2.1],...steel,jaw:s}).add(cyl(.05,.05,.16,9),{at:[s*.34,.05,.02],rot:[PI/2,0,0],...steel,jaw:s})
  }
  // The front tine reads as a third finger and keeps the claw three-dimensional.
  b.add(tube([[0,.24,.14],[0,.2,.29],[0,.02,.35],[0,-.13,.24]],.05,12,6),paint).add(crystal(.052,.14,5),{at:[0,-.1,.27],rot:[2.6,0,0],...steel})
  return b
}
// The prospecting drone: a brass mole that has already robbed someone.
function mole(){
  const b=new Build(15),brass={color:'#d99632',kind:PAINT,metal:.7,rough:.32},steel={color:'#8f979d',kind:STEEL,metal:.95,rough:.3}
  b.joint('root');b.add(ball(.36,22),{scale:[1.12,.9,.95],...brass}).add(ring(.35,.035,26,7),{rot:[0,PI/2,0],scale:[1,.9,1],...steel}).add(ball(.2,14),{at:[-.36,.03,0],scale:[.9,.8,.9],color:'#7a4b2a',kind:PAINT,rough:.5})
  b.add(cyl(.17,.19,.07,20),{at:[.16,.07,.3],rot:[PI/2,0,.25],...steel}).add(ball(.14,16),{at:[.17,.07,.32],scale:[1,1,.6],color:'#ffe3a0',kind:GLOW,glow:.42}).add(ball(.055,10),{at:[.2,.07,.41],color:'#1a0e08',rough:.2})
  b.add(box(.34,.06,.12,.02),{at:[.15,.235,.3],rot:[.35,0,-.22],...steel});for(const s of [-1,1])b.add(ball(.05,8),{at:[-.05,.02,.34*s],...steel})
  for(const s of [-1,1])b.add(box(.13,.04,.2,.015),{at:[.16,-.3,s*.16],rot:[0,0,-.3],...steel})
  b.joint('drill','root',[.4,-.02,0]);for(let i=0;i<5;i++)b.add(new THREE.ConeGeometry(.19-i*.034,.12,12),{at:[.05+i*.075,0,0],rot:[0,0,-PI/2],...steel}).add(ring(.17-i*.032,.018,12,5),{at:[.02+i*.075,0,0],rot:[0,PI/2+.25,0],color:'#c94a2b',kind:PAINT,rough:.4})
  b.joint('fan','root',[-.03,.44,0]);b.add(cyl(.03,.03,.16,8),{at:[0,-.05,0],...steel});for(let i=0;i<4;i++)b.add(box(.42,.015,.1,.006),{at:[cos(i*PI/2)*.22,.03,sin(i*PI/2)*.22],rot:[.3,-i*PI/2,0],color:'#c9ced1',kind:STEEL,metal:.8,rough:.3})
  b.joint('bag','root',[-.06,-.3,.02]);b.add(cyl(.02,.02,.12,6),{at:[0,0,0],color:'#d8c8a2',kind:CLOTH}).add(lathe([[0,-.42],[.17,-.4],[.25,-.28],[.22,-.14],[.08,-.05],[.12,0],[0,.01]],16),{color:'#b0402c',kind:CLOTH}).add(cyl(.08,.08,.02,14),{at:[0,-.24,.23],rot:[PI/2,0,0],color:'#ffc848',...AU});for(const x of [-.05,.05,0])b.add(ball(.055,8),{at:[x,.01,.03],color:'#ffc848',...AU})
  return b
}
const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(),P=new THREE.Vector3(),K=new THREE.Vector3(),HIDE=new THREE.Matrix4().makeScale(0,0,0)
export class Ores{
  constructor(scene,surfaces){
    this.group=new THREE.Group();scene.add(this.group);this.live=new Map();this.pools={};this.surfaces=surfaces
    const solid=surfaces.solid(),gem=surfaces.gem()
    for(const [k,list] of Object.entries(SHAPES))this.pools[k]=list.map(f=>{const m=new THREE.InstancedMesh(f().geometry(),k==='ruby'?gem:solid,k==='bed'?CAP*2:CAP);m.castShadow=k!=='bed';m.receiveShadow=true;m.frustumCulled=false;m.count=0;this.group.add(m);return m})
    const j=claw().geometry({jaw:true});this.claws=new THREE.InstancedMesh(j,surfaces.solid({jaw:true}),160);this.tint=new THREE.InstancedBufferAttribute(new Float32Array(640),4);j.setAttribute('tint',this.tint)
    this.claws.castShadow=true;this.claws.receiveShadow=true;this.claws.frustumCulled=false;this.group.add(this.claws);this.nClaw=0
    this.moles=Array.from({length:4},()=>{const r=mole().rig(solid);r.mesh.visible=false;this.group.add(r.mesh);return r});this.clear()
  }
  clear(){this.live.clear();this.fresh=true}
  begin(){for(const l of Object.values(this.pools))for(const m of l)m.count=0;this.nClaw=0;this.nMole=0;for(const m of this.moles)m.mesh.visible=false}
  put(kind,variant,x,y,z,rx,ry,rz,s,cam,hot){
    const list=this.pools[kind],m=list[variant%list.length];if(m.count>=m.instanceMatrix.count)return
    seat(P,x,y,z,cam);M.compose(P,Q.setFromEuler(E.set(rx,ry,rz)),typeof s==='number'?K.set(s,s,s):K.set(...s));m.setMatrixAt(m.count++,M)
  }
  claw(x,y,z,angle,size,open,color,cam,twist=0){
    if(this.nClaw>=160)return
    seat(P,x,y,z,cam);M.compose(P,Q.setFromEuler(E.set(0,twist,angle,'ZYX')),K.set(size,size,size));this.claws.setMatrixAt(this.nClaw,M);this.tint.setXYZW(this.nClaw++,color.r,color.g,color.b,open)
  }
  // o is what the rules hold; held tells where a hook has it and how it hangs.
  item(o,t,dt,cam,held){
    let a=this.live.get(o.id);const r=ORE[o.k].r
    if(!a){a={born:this.fresh?-1:0,x:o.x,y:o.y,z:0,rot:0,pull:0,seed:o.id*1.921%1};this.live.set(o.id,a)}
    a.seen=t;a.born+=dt;a.o=o
    const f=held?damp(26,dt):1;a.x=mix(a.x,held?held.x:o.x,f);a.y=mix(a.y,held?held.y:o.y,f)
    a.pull=held?min(1,a.pull+dt*7):0;a.rot=held?mix(a.rot,held.angle+sin(t*9+a.seed*9)*held.shake,damp(11,dt)):(a.seed-.5)*.7
    if(!held&&o.k!=='koi'){if(a.home===undefined){a.home=[o.x,o.y];a.bed=1}}
    const grow=a.born<0?1:clamp(a.born/.34),pop=grow<1?1+sin(grow*PI)*.22:1,s=grow*pop*(held?.scale??1)
    if(o.k==='koi'){this.mole(o,a,t,dt,cam,held);return a}
    const z=held?.z??mix(grow<1?-.5+.5*grow:0,.42,a.pull),yaw=(a.seed-.5)*.5+(held?sin(t*4+a.seed*7)*held.shake*2:0)
    this.put(o.k,o.id,a.x,a.y,z,held?0:(a.seed*7%1-.5)*.3,yaw,a.rot,s,cam);return a
  }
  mole(o,a,t,dt,cam,held){
    const m=this.moles[this.nMole++];if(!m)return
    const {mesh,b}=m,dir=o.dir||1;mesh.visible=true;seat(mesh.position,a.x,a.y,held?.z??.42,cam);mesh.scale.setScalar(1.08*(held?.scale??1))
    const panic=held?1:0;b.root.rotation.set(0,(dir>0?0:PI)+sin(t*2.2)*.12+(panic?sin(t*21)*.35:0),held?a.rot:sin(t*4+o.id)*.1*dir);b.root.scale.setScalar(1+panic*sin(t*26)*.04)
    b.drill.rotation.x=t*(panic?38:16);b.fan.rotation.y=t*34;b.bag.rotation.z=sin(t*5.1+1)*.24-(panic?0:.22);b.bag.rotation.x=sin(t*4.3)*.12
  }
  finish(t,dt,cam){
    for(const [id,a] of this.live){
      if(a.home){
        // An emptied socket stays open for a moment, then the rock settles.
        const here=a.seen===t&&!a.pull;a.bed=here?1:max(0,a.bed-dt*.8);const s=ORE[a.o.k].r*S*(a.born<0?1:clamp(a.born/.2))*min(1,a.bed*2.4)
        if(s>.01)this.put('bed',0,a.home[0],a.home[1],-.12,0,0,a.seed*6.28,[s,s,1],cam)
      }
      if(a.seen!==t&&!(a.bed>0&&a.home))this.live.delete(id)
    }
    this.fresh=false
    for(const l of Object.values(this.pools))for(const m of l){m.visible=m.count>0;m.instanceMatrix.needsUpdate=true}
    this.claws.count=this.nClaw;this.claws.instanceMatrix.needsUpdate=true;this.tint.needsUpdate=true
  }
  dispose(){this.group.traverse(o=>{o.geometry?.dispose();if(o.isInstancedMesh)o.dispose();o.skeleton?.dispose()});this.group.removeFromParent()}
}
export {SHAPES,claw as clawShape}
