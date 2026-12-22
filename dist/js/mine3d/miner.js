// Ten relatives with ten home-made winch carts. Each miner and cart is a single
// skinned mesh; every pose is worked out from the rules' state each frame.
import * as THREE from '../../vendor/three.js'
import {CAST} from '../cast.js'
import {S,clamp,mix,damp,Spring,rng} from './space.js'
import {Build,box,cyl,ball,ring,pill,tube,lathe,boulder,crystal} from './build.js'
import {PLAIN,WOOD,CLOTH,PAINT,STEEL,GOLD,GLOW,SKIN} from './surface.js'
const {sin,cos,PI,abs,max,min,hypot,atan2,sqrt}=Math
const DARK={color:'#1b1716',rough:.35},IRON={color:'#7f878c',kind:STEEL,metal:.95,rough:.32},AU={color:'#f2b43c',kind:GOLD,metal:1,rough:.24}
const TONE=['#f3bf96','#f6cba8','#dca07a','#f4c6a4','#f0c09c','#e8b48e','#f2b98c','#efc3a2','#e2a67c','#f1bd93']
const R=.31,WHEEL=.29
const faceted=g=>{const f=g.toNonIndexed();f.computeVertexNormals();g.dispose();return f}
const SEGS=[0x77,0x24,0x5d,0x6d,0x2e,0x6b,0x7b,0x25,0x7f,0x6f]
function digits(b,text,x,y,z,s,o){
  for(const [i,ch] of [...text].entries()){const m=SEGS[+ch],cx=x+(i-(text.length-1)/2)*s*.78
    for(const [bit,dx,dy,v] of [[0,0,1,0],[1,-.5,.5,1],[2,.5,.5,1],[3,0,0,0],[4,-.5,-.5,1],[5,.5,-.5,1],[6,0,-1,0]])if(m>>bit&1)b.add(box(v?.13*s:.46*s,v?.42*s:.13*s,.022,.006),{at:[cx+dx*s*.46,y+dy*s*.46,z],...o})}
}
function cart(b,i,c){
  const paint={color:c.coat,kind:PAINT,metal:.25,rough:.42},trim={color:c.trim,kind:PAINT,metal:.3,rough:.35}
  b.joint('cart');b.add(box(1.36,.13,.66,.03),{at:[0,.3,0],...IRON,color:'#565d62'})
  b.add(faceted(new THREE.CylinderGeometry(1,.86,.44,4,1)),{at:[0,.57,0],rot:[0,PI/4,0],scale:[.98,1,.98],...paint,shade:(x,y)=>.72+.6*(y+.22)})
  for(const s of [-1,1]){b.add(box(1.46,.065,.08,.025),{at:[0,.8,s*.69],...trim});b.add(box(.08,.065,1.38,.025),{at:[s*.69,.8,0],...trim});for(let k=0;k<5;k++)b.add(ball(.026,7),{at:[-.54+k*.27,.41,s*.6],...IRON})}
  for(const s of [-1,1])b.add(box(.07,.46,.06,.015),{at:[s*.57,.57,.655],rot:[-.13,0,s*-.1],...IRON,color:'#4d5357'})
  b.add(box(.46,.27,.03,.02),{at:[-.12,.585,.672],rot:[-.13,0,0],color:'#efe4cc',kind:PAINT,rough:.5});digits(b,String(i+1).padStart(2,'0'),-.12,.585,.692,.2,{color:'#2a1712',rough:.6})
  // Winch frame, pulley arm and the short run of cable between them.
  for(const s of [-1,1])b.add(box(.06,.62,.05,.015),{at:[.46+s*.13,.99-.12,.5],rot:[0,0,s*.24],...IRON});b.add(cyl(.11,.11,.42,16),{at:[.46,1.02,.42],rot:[PI/2,0,0],color:'#b89a6a',kind:CLOTH})
  b.add(tube([[.36,1,.62],[.2,.5,.76],[.075,.02,.86]],.02,6,5),{color:'#c9ced1',kind:STEEL,metal:.9,rough:.3})
  b.joint('boom','cart');b.add(box(.15,.1,1,.02),{at:[0,.17,.5],...IRON}).add(box(.05,.3,.07,.012),{at:[-.09,.07,.93],...IRON}).add(box(.05,.3,.07,.012),{at:[.09,.07,.93],...IRON})
  b.joint('sheave','cart',[0,0,.93]);b.add(ring(.095,.03,18,7),{...AU}).add(cyl(.07,.07,.05,14),{rot:[PI/2,0,0],...IRON});for(let k=0;k<3;k++)b.add(box(.17,.025,.055,.006),{rot:[0,0,k*PI/3],...IRON,color:'#3d4246'})
  for(const [n,x] of [['wl',-.46],['wr',.46]]){b.joint(n,'cart',[x,.17,0]);for(const z of [-.34,.34]){b.add(ring(.145,.034,20,7),{at:[0,0,z],...IRON}).add(cyl(.05,.05,.1,10),{at:[0,0,z],rot:[PI/2,0,0],...trim});for(let k=0;k<3;k++)b.add(box(.26,.032,.03,.006),{at:[0,0,z],rot:[0,0,k*PI/3],...IRON})}}
  b.joint('winch','cart',[.46,1.02,.68]);b.add(ring(WHEEL-.045,.03,26,8),{color:'#8a5a34',kind:WOOD}).add(cyl(.075,.075,.1,14),{rot:[PI/2,0,0],...AU})
  for(let k=0;k<6;k++){const a=k*PI/3;b.add(cyl(.018,.026,WHEEL*1.05,7),{at:[cos(a)*WHEEL*.52,sin(a)*WHEEL*.52,0],rot:[0,0,a-PI/2],color:k?'#9a6a3e':c.trim,kind:k?WOOD:PAINT}).add(pill(.028,.05,8),{at:[cos(a)*WHEEL*1.12,sin(a)*WHEEL*1.12,0],rot:[0,0,a-PI/2],color:k?'#7a4b2a':c.trim,kind:k?WOOD:PAINT})}
  b.joint('lamp','cart',[-.69,1.42,.24]);b.add(cyl(.008,.008,.1,4),{at:[0,-.04,0],...DARK}).add(new THREE.SphereGeometry(.1,14,9),{at:[0,-.16,0],scale:[1,.84,1],color:'#ff4a24',kind:GLOW,glow:.13}).add(cyl(.05,.05,.03,10),{at:[0,-.08,0],...AU}).add(cyl(.05,.05,.03,10),{at:[0,-.245,0],...AU}).add(cyl(.012,.02,.1,5),{at:[0,-.31,0],color:'#e2392b',kind:CLOTH})
  b.bone=0;b.add(tube([[-.69,.78,.2],[-.71,1.2,.2],[-.71,1.46,.22],[-.67,1.46,.24]],.018,8,5),IRON)
  const r=rng(i*7+3);b.joint('loot','cart',[.36,.72,-.12]);for(let k=0;k<15;k++){const a=k*2.4,d=.3*sqrt(k/15);b.add(k%4===3?crystal(.07,.24,6):boulder(500+k%5,12,{soft:.25}),{at:[cos(a)*d,.17*(1-d*2.4)+r()*.05,sin(a)*d*.7],scale:k%4===3?1:.1+r()*.06,rot:[r()*.6,r()*3,(r()-.5)*1.2],color:k%4===3?'#ff3154':['#ffc23e','#ffd46a','#f0a020'][k%3],kind:k%4===3?PLAIN:GOLD,metal:k%4===3?.2:1,rough:.16})}
}
function hat(b,c){
  const coat={color:c.coat,kind:CLOTH},trim={color:c.trim,kind:CLOTH},fur={color:'#8a6748',kind:CLOTH};b.joint('hat','head',[0,.36,0]);const flap=(at)=>b.joint('flap','hat',at)
  // Everyone keeps a working headlamp, whatever is on the head.
  const light=(y,z)=>{y+=.085;z-=.02;b.bone=b.bones.findIndex(j=>j.name==='hat');b.add(cyl(.06,.068,.06,14),{at:[0,y,z],rot:[PI/2-.15,0,0],...IRON}).add(ball(.05,12),{at:[0,y,z+.03],scale:[1,1,.5],color:'#ffe9b0',kind:GLOW,glow:.17})}
  const dome=(o,s=1.08,cut=.52)=>b.add(new THREE.SphereGeometry(R*s,24,12,0,2*PI,0,PI*cut),{at:[0,-.09,-.01],...o})
  switch(c.hat){
    case 'tiger':dome(coat,1.12,.55);for(const s of [-1,1])b.add(ball(.115,14),{at:[s*.24,.22,0],scale:[1,1,.55],...coat}).add(ball(.07,12),{at:[s*.24,.22,.05],scale:[1,1,.4],...trim});for(const y of [.19,.145,.1])b.add(box(y===.1?.13:.17,.024,.03,.008),{at:[0,y,.285-(y-.1)*.9],rot:[-.5,0,0],color:'#2a1512'});b.add(box(.024,.12,.03,.008),{at:[0,.145,.262],rot:[-.5,0,0],color:'#2a1512'});b.add(ring(R*1.06,.045,26,8),{at:[0,-.085,0],rot:[PI/2,0,0],...trim});flap([0,.26,0]);b.add(ball(.075,12),{at:[0,.03,0],...trim});light(-.02,.34);break
    case 'bun':dome({color:'#2b1a16',kind:CLOTH},1.07,.5);flap([0,.2,-.03]);b.add(ball(.16,16),{at:[0,.06,0],color:'#2b1a16',kind:CLOTH});for(let k=0;k<6;k++){const a=k*PI/3;b.add(ball(.062,9),{at:[cos(a)*.075-.16,.1+sin(a)*.075,.12],...coat})}b.add(ball(.045,9),{at:[-.16,.1,.17],...AU});b.bone=b.bones.findIndex(j=>j.name==='hat');b.add(ring(R*1.05,.04,24,7),{at:[0,-.06,0],rot:[PI/2-.2,0,0],...trim});light(.03,.33);break
    case 'fur':dome({color:c.coat,kind:CLOTH},1.1,.5);b.add(ring(R*1.02,.085,26,10),{at:[0,-.06,.01],rot:[PI/2,0,0],...fur}).add(box(.34,.15,.07,.035,2),{at:[0,.05,.33],rot:[-.12,0,0],...fur}).add(crystal(.035,.05,5),{at:[0,.05,.37],rot:[PI/2,0,0],...AU});flap([0,-.05,0]);for(const s of [-1,1])b.add(box(.09,.32,.2,.04,2),{at:[s*.345,-.14,.02],rot:[0,0,s*.14],...fur});light(.17,.27);break
    case 'puff':b.add(ball(.36,20),{at:[0,.02,-.06],scale:[1.08,.92,.95],color:'#4a2b22',kind:CLOTH});for(const s of [-1,1])b.add(ball(.17,14),{at:[s*.28,-.14,-.02],color:'#4a2b22',kind:CLOTH});flap([0,.22,-.04]);b.add(ball(.17,14),{at:[0,.05,0],color:'#54322a',kind:CLOTH});for(const s of [-1,1])b.add(ball(.045,10),{at:[s*.3,-.38,.16],color:'#fff6ea',rough:.15});light(.06,.31);break
    case 'hood':b.add(new THREE.SphereGeometry(R*1.2,24,14,PI*.5,2*PI,0,PI*.62),{at:[0,-.09,-.06],...coat}).add(ring(R*1.02,.05,26,8),{at:[0,-.09,.05],rot:[.1,0,0],...coat});flap([0,.18,0]);b.add(ring(.36,.032,20,7,PI),{at:[0,-.16,.0],...DARK});for(const s of [-1,1])b.add(cyl(.105,.105,.09,16),{at:[s*.36,-.2,0],rot:[0,0,PI/2],...trim}).add(cyl(.06,.06,.1,12),{at:[s*.365,-.2,0],rot:[0,0,PI/2],color:'#37c5ff',kind:GLOW,glow:.16});light(.13,.27);break
    case 'cap':b.add(lathe([[0,.27],[.12,.25],[.25,.16],[.32,.02],[.33,-.06],[0,-.06]],24),{color:'#1c1a22',kind:CLOTH}).add(ring(.325,.03,26,7),{at:[0,-.04,0],rot:[PI/2,0,0],...AU});flap([0,.27,0]);b.add(ball(.06,12),{at:[0,.03,0],color:'#d8242c',rough:.25});light(.05,.32);break
    case 'pom':dome(coat,1.12,.52);for(const [y,r] of [[.04,.335],[.12,.29]])b.add(ring(r,.028,24,6),{at:[0,y,0],rot:[PI/2,0,0],...trim});b.add(ring(R*1.06,.06,26,9),{at:[0,-.08,0],rot:[PI/2,0,0],color:'#f5e6c8',kind:CLOTH});flap([0,.25,0]);b.add(ball(.15,14),{at:[0,.1,0],color:'#f5e6c8',kind:CLOTH});light(-.02,.36);break
    case 'flower':for(let k=0;k<13;k++){const a=k*2.4,h=k/12;b.add(ball(.13,10),{at:[cos(a)*.27*(1-h*.55),-.06+h*.26,sin(a)*.25*(1-h*.5)-.05],color:k%2?'#a9a4ad':'#bdb8c2',kind:CLOTH})}flap([.2,.16,.16]);for(let k=0;k<7;k++){const a=k*PI/3.5;b.add(ball(.075,10),{at:[cos(a)*.1,sin(a)*.1,0],scale:[1,1,.5],color:'#ff5f93',kind:CLOTH})}b.add(ball(.06,10),{at:[0,0,.04],...AU});light(.02,.33);break
    case 'chef':b.add(cyl(.3,.29,.24,24),{at:[0,.02,0],...coat}).add(ring(.3,.028,24,6),{at:[0,-.08,0],rot:[PI/2,0,0],...trim});flap([0,.14,0]);for(let k=0;k<7;k++){const a=k*PI/3.5;b.add(ball(.17,14),{at:[cos(a)*.17,.12+(k%2)*.03,sin(a)*.15],...coat})}b.add(ball(.21,14),{at:[0,.18,0],...coat});light(.0,.31);break
    case 'wealth':dome({color:c.coat,kind:CLOTH},1.1,.5);b.add(box(.5,.17,.36,.05,2),{at:[0,.1,-.03],...coat}).add(box(.36,.2,.3,.05,2),{at:[0,.26,-.05],...coat}).add(box(.54,.045,.4,.015),{at:[0,.02,-.02],...AU}).add(box(.39,.04,.33,.015),{at:[0,.18,-.04],...AU}).add(boulder(6,14,{x:1.5,y:.8,soft:.4}),{at:[0,.27,.13],scale:.06,...AU});flap([0,.08,-.06]);for(const s of [-1,1])b.add(box(.3,.075,.025,.012),{at:[s*.42,0,0],rot:[0,0,s*.12],...AU}).add(ball(.06,10),{at:[s*.57,.02,0],scale:[1,1.2,.4],...AU});light(-.03,.33);break
  }
}
function person(b,i,c){
  const g=c.girth,tone=TONE[i],skin={color:tone,kind:SKIN,rough:.55},coat={color:c.coat,kind:CLOTH},trim={color:c.trim,kind:CLOTH},boot={color:'#2a2522',kind:CLOTH,rough:.7}
  b.joint('body','cart',[-.24,.56,.02]);b.add(ball(.23*g,18),{at:[0,0,0],scale:[1,.8,.9],color:'#3a3f4d',kind:CLOTH})
  b.joint('torso','body',[0,.12,0]);b.add(ball(.3,24),{at:[0,.17,0],scale:[g,1.02,.88*g],...coat}).add(ring(.285*g,.035,26,7),{at:[0,.03,0],rot:[PI/2,0,0],scale:[1,.9,1],...trim}).add(ring(.15,.06,20,8),{at:[0,.42,0],rot:[PI/2,0,0],...trim})
  if(c.hat==='pom')for(const [y,r] of [[.12,.3],[.24,.29],[.34,.22]])b.add(ring(r*g*.86,.075,24,9),{at:[0,y,0],rot:[PI/2,0,0],scale:[1,.9,1],...coat})
  else for(let k=0;k<3;k++)b.add(ball(.026,8),{at:[c.hat==='cap'?.05:0,.1+k*.1,.264*g-abs(k-1)*.012],...AU})
  if(c.hat==='chef')b.add(box(.36,.36,.03,.02),{at:[0,.1,.25*g],rot:[.05,0,0],color:'#f7f4ea',kind:CLOTH}).add(box(.12,.09,.02,.01),{at:[0,.05,.275*g],...trim});if(c.hat==='hood')b.add(box(.2,.15,.04,.02),{at:[0,.08,.25*g],color:'#305b91',kind:CLOTH})
  if(c.hat==='puff')for(let k=0;k<9;k++){const a=k*PI/4.5;b.add(ball(.105,10),{at:[cos(a)*.2,.4,sin(a)*.17],color:k%2?'#e6d3c0':'#cbb29a',kind:CLOTH})}
  b.joint('head','torso',[0,.44,.02]);b.add(ball(R,26),{at:[0,.25,0],scale:[1,.96,.94],...skin});for(const s of [-1,1])b.add(ball(.075,12),{at:[s*.3,.22,-.01],scale:[.6,1,.8],...skin}).add(ball(.072,10),{at:[s*.185,.145,.225],scale:[1,.65,.45],color:i%3===1||i===7?'#ff8a78':'#f0906f',kind:SKIN});b.add(ball(.062,12),{at:[0,.205,.302],scale:[1.1,.9,1],color:i===2||i===8?'#e58a68':tone,kind:SKIN,rough:.45})
  b.joint('eyes','head',[0,.285,.24]);for(const s of [-1,1])b.add(ball(.088,16),{at:[s*.108,0,0],scale:[.92,1.12,.5],color:'#fffdf6',rough:.18})
  b.joint('pupils','eyes',[0,0,.036]);for(const s of [-1,1])b.add(ball(.05,12),{at:[s*.1,0,0],scale:[1,1.15,.5],color:'#1c100c',rough:.1}).add(ball(.016,7),{at:[s*.1+.016,.024,.024],color:'#ffffff',kind:GLOW,glow:.2})
  b.joint('joy','head',[0,.28,.285]);for(const s of [-1,1])b.add(ring(.07,.018,12,6,PI),{at:[s*.108,-.03,0],...DARK})
  const hair=i===5?'#eceae6':i===7?'#a9a4ad':'#2a1712';for(const [n,s] of [['bl',-1],['br',1]]){b.joint(n,'head',[s*.11,.405,.275]);b.add(box(.13,i===5?.05:.036,.03,.014),{rot:[-.2,0,0],color:hair,kind:CLOTH})}
  b.joint('mouth','head',[0,.105,.268]);b.add(ball(.09,16),{scale:[1,1,.42],color:'#5a1414',rough:.6}).add(box(.12,.03,.03,.01),{at:[0,.058,.018],color:'#fff8ea',rough:.2}).add(ball(.05,10),{at:[0,-.045,.02],scale:[1.1,.6,.5],color:'#e8646c',rough:.4})
  b.bone=b.bones.findIndex(j=>j.name==='head')
  if(i===4)for(const s of [-1,1])b.add(ring(.1,.013,20,5),{at:[s*.112,.285,.312],...DARK}).add(box(.05,.014,.014,.003),{at:[0,.295,.32],...DARK})
  if(c.hat==='cap'){b.add(lathe([[0,-.34],[.07,-.2],[.13,-.04],[.1,.02],[0,.03]],14),{at:[0,.02,.2],rot:[-.18,0,0],scale:[1,1,.6],color:'#f1efe9',kind:CLOTH});for(const s of [-1,1])b.add(tube([[s*.03,.165,.315],[s*.12,.15,.29],[s*.19,.04,.24]],.022,7,6),{color:'#f1efe9',kind:CLOTH})}
  if(c.hat==='wealth')b.add(lathe([[0,-.24],[.06,-.14],[.12,0],[0,.03]],12),{at:[0,.02,.2],scale:[1,1,.6],color:'#1d1310',kind:CLOTH});if(c.hat==='chef'||c.hat==='wealth')for(const s of [-1,1])b.add(tube([[s*.02,.168,.318],[s*.1,.17,.31],[s*.19,.215,.25]],.024,7,6),{color:c.hat==='chef'?'#5a3420':'#1d1310',kind:CLOTH})
  if(c.hat==='fur')b.add(ball(.2,14),{at:[0,.075,.115],scale:[1.05,.55,.9],color:'#b98566',kind:SKIN})
  b.joint('soot','head',[0,.25,0]);b.add(ball(R*1.025,22),{scale:[1,.96,.94],color:'#1b1715',kind:CLOTH})
  hat(b,c)
  for(const [n,s] of [['L',-1],['R',1]]){
    b.joint('arm'+n,'torso',[s*.265*g,.3,.04]);b.add(pill(.088,.17,10),{at:[0,-.11,0],...coat});b.joint('fore'+n,'arm'+n,[0,-.24,0]);b.add(pill(.078,.13,10),{at:[0,-.09,0],...coat}).add(ring(.078,.026,14,6),{at:[0,-.17,0],rot:[PI/2,0,0],...trim}).add(ball(.095,14),{at:[0,-.25,0],scale:[1,1.05,.85],color:'#e9dcc2',kind:CLOTH}).add(ball(.04,8),{at:[-s*.075,-.22,.035],color:'#e9dcc2',kind:CLOTH})
    b.joint('leg'+n,'body',[s*.12,-.04,.08]);b.add(pill(.095,.2,10),{at:[0,-.16,0],color:'#3a3f4d',kind:CLOTH}).add(ball(.13,14),{at:[0,-.36,.05],scale:[1,.8,1.4],...boot})
  }
}
const A=new THREE.Vector3(),B=new THREE.Vector3(),D=new THREE.Vector3(),INV=new THREE.Matrix4(),DOWN=new THREE.Vector3(0,-1,0),BEND=new THREE.Quaternion(),Z=new THREE.Vector3(0,0,1)
const L1=.24,L2=.25
const RANK={'':0,empty:1,cheer:2,gloat:3,boom:4,robbed:4}
export const WEIGHT={ruby:.3,gold:.5,koi:.55,crown:.85,rock:1}
export class Miner{
  constructor(surfaces,skin){
    const i=((skin%10)+10)%10,c=CAST[i],b=new Build(i+30);cart(b,i,c);person(b,i,c)
    this.cast=c;const r=b.rig(surfaces.crew??=surfaces.solid({rim:'#5a6f9c'}));this.mesh=r.mesh;this.b=r.b;this.color=new THREE.Color(c.coat);this.trim=new THREE.Color(c.trim)
    this.tilt=new Spring(150,9);this.hop=new Spring(240,13);this.lean=new Spring(110,12);this.squash=new Spring(210,11);this.nod=new Spring(170,11);this.swing=new Spring(46,2.4);this.flop=new Spring(120,6)
    this.theta=0;this.length=0;this.act='';this.left=0;this.hands=[new THREE.Vector3(-.5,.86,.5),new THREE.Vector3(.2,1,.6)];this.drop=0;this.seed=i*1.37;this.soot=0;this.face={open:0,joy:0,brow:0,wide:0};this.pile=.02;this.vx=0
  }
  // A short scene that takes over from the working pose.
  play(act,seconds,dir=0){
    // Heartbreak and gloating are the punchlines: a routine cheer never cuts them short.
    if(this.left>0&&RANK[act]<RANK[this.act])return
    this.act=act;this.left=this.span=seconds;this.dir=dir
    if(act==='cheer'){this.hop.v+=2.6;this.squash.v-=3.5}else if(act==='robbed'){this.tilt.v+=2.2*(dir||1);this.hop.v+=1.6}else if(act==='boom'){this.soot=1.25;this.hop.v+=3.4;this.tilt.v+=3;this.squash.v+=4}else if(act==='empty')this.nod.v+=3}
  yank(dir,weight){this.tilt.v-=dir*(1.4+weight*3);this.hop.v+=.6+weight;this.squash.v+=2+weight*3;this.nod.v+=2}
  recoil(){this.squash.v+=1.6;this.hop.v+=.5}
  // p: smoothed player, k: {hook:{x,y}|null, mode, weight, length}, laneZ: depth of the cart.
  update(p,k,dt,t,laneZ,fx){
    const {b}=this,u=t+this.seed,f=damp(16,dt),busy=k.mode==='reel',w=k.cargo?k.weight:0;this.left=max(0,this.left-dt);const act=this.left>0?this.act:'',age=act?1-this.left/this.span:0
    const acc=clamp((p.vx-this.vx)/420,-1,1);this.vx=mix(this.vx,p.vx,damp(9,dt));b.boom.scale.z=.93-laneZ;b.sheave.position.z=.93-laneZ
    // Rope paid out or wound in turns the wheel.
    const dl=clamp((k.length-this.length)*S,-.5,.5);this.length=k.length;this.theta-=dl/WHEEL*(k.hook?1:.2);b.winch.rotation.z=this.theta;b.sheave.rotation.z=this.theta*2.4;const roll=-p.x*S/.17;b.wl.rotation.z=b.wr.rotation.z=roll
    const pull=k.hook?clamp((k.hook.x-p.x)/300,-1,1):0,beat=sin(this.theta*3),haul=busy&&k.cargo
    // Cart: rattles, tips towards the load and lifts its back wheels under rock.
    this.tilt.step(-acc*.05+(haul?-pull*(.05+w*.13)-.03*w+beat*.022*w:0),dt);this.hop.step(haul?.018*w*(1+beat):0,dt);b.cart.rotation.z=clamp(this.tilt.x,-.32,.32);b.cart.position.y=max(-.03,this.hop.x)+abs(sin(p.x*.21))*.012*min(1,abs(p.vx)/200)
    b.cart.position.x=clamp(this.tilt.x,-.32,.32)*.12
    let lean=haul?.16+w*.42+beat*(.07+w*.17):acc*.16+sin(u*1.7)*.03,crouch=haul?-.03-w*.1+beat*.03*w:sin(u*2.1)*.008,twist=haul?.32:.12,yaw=0,nodX=0,legs=haul?w:0,roll2=0,open=.12,joy=0,brow=0,wide=1,mouth=1
    if(k.hook){const dx=(k.hook.x-p.x)/260,dy=(k.hook.y-127)/520;yaw=clamp(dx,-.85,.85);nodX=.12+dy*.32}else{yaw=clamp(sin(p.angle)*.9,-.7,.7);nodX=.2}
    const hands=[A.set(-.56,.86,.6).clone(),B.set(.21,1.02,.74).clone()]
    if(haul){
      // Hand over hand down the near side of the wheel.
      for(const n of [0,1]){const q=(((this.theta/(PI*.86)+n*.5)%1)+1)%1,grip=q<.62?q/.62:1-(q-.62)/.38,a=PI*(.62+grip*.72);hands[n].set(.46+cos(a)*WHEEL*1.05,1.02+sin(a)*WHEEL*1.05,.76+(q<.62?0:.1))}
      open=.25+w*.35+beat*.12*w;brow=-.5-w*.5;wide=1-w*.35;mouth=1.25+w*.5;roll2=beat*.08*w
      if(fx&&(this.drop-=dt*(w*5+.6))<0){this.drop=1;const s=this.point(b.head,0,.35,.2);fx.sweat(s.x,s.y);if(w>.7)fx.scrape(this.mesh.position.x-.46,this.mesh.position.y+.02,1)}
    }else if(k.mode==='cast'){hands[1].set(.1+pull*.35,1.18,.95);hands[0].set(-.5,1.3,.62);open=.5;brow=.6;wide=1.2;lean-=pull*.16;crouch=.03}
    else if(busy){hands[1].set(.46+cos(this.theta)*.2,1.02+sin(this.theta)*.2,.8);open=.05;brow=.3}
    else if(sin(u*.61)>.72){hands[1].set(-.1,1.52,.52);brow=-.25;lean+=.05}
    if(act==='cheer'){
      const h=abs(sin(age*PI*3.5))*(1-age*.6);crouch+=h*.24;hands[0].set(-.74,1.56+h*.2+sin(u*22)*.06,.42);hands[1].set(.27,1.6+h*.2-sin(u*22)*.06,.42);open=.95;joy=1;brow=.8;lean=sin(u*13)*.12;roll2=sin(u*13)*.16;nodX=-.2;yaw=0;legs=.5*h;twist=0
    }else if(act==='robbed'){
      const s=min(1,age*7);hands[0].set(-.5,1.64,.34);hands[1].set(.02,1.66,.34);open=1.15*s;mouth=1.25;brow=1.1;wide=1.38;nodX=age<.35?-.15:.25;roll2=sin(u*17)*.13;crouch=-.1*s+(age<.18?.2:0);lean=sin(u*8)*.07;yaw=clamp((this.dir||0)*.7,-.7,.7)*(age<.3?1:.2);legs=0
      if(fx&&(this.drop-=dt*15)<0){this.drop=1;const e=this.point(b.head,0,.3,.3);fx.tears(e.x,e.y)}
    }else if(act==='gloat'){
      const d=this.dir>=0?1:-1,far=[-.24+d*.95,1.18+sin(u*15)*.04,.6],belly=[-.24-d*.06,.86,.58];hands[d>0?1:0].set(...far);hands[d>0?0:1].set(...belly);open=.9;joy=1;nodX=-.32;lean=-d*.1;crouch=abs(sin(u*15))*.05;roll2=sin(u*15)*.07;yaw=d*.45;twist=d*.3
    }else if(act==='empty'){hands[1].set(-.17,1.34,.5);hands[0].set(-.55,.84,.6);open=.02;brow=.7;nodX=.42;roll2=.12*sin(u*7);lean=-.05;crouch=-.05}
    else if(act==='boom'){hands[0].set(-.82,1.05+sin(u*31)*.03,.5);hands[1].set(.36,1.05-sin(u*31)*.03,.5);open=.62;wide=1.45;brow=1.2;nodX=0;yaw=0;crouch=.02;legs=age<.3?.8:0;if(fx&&(this.drop-=dt*9)<0){this.drop=1;const e=this.point(b.head,0,.62,0);fx.puff(e.x,e.y,'#6b625a',1)}}
    this.squash.step(0,dt);const q=clamp(1-this.squash.x*.55,.72,1.3),v=1/sqrt(q);this.lean.step(lean,dt);this.nod.step(nodX,dt)
    b.body.position.y=.56+crouch*.6;b.body.rotation.set(0,twist,this.lean.x*.7);b.torso.scale.set(v,q,v);b.torso.position.y=.12+crouch*.4;b.torso.rotation.z=this.lean.x*.5;b.torso.rotation.x=haul?.1:.04
    b.head.rotation.set(this.nod.x*.7,mix(b.head.rotation.y,yaw-twist*.8,f),-this.lean.x*.85+roll2);b.head.scale.set(q,v,q)
    const m=this.face,g=damp(20,dt);m.open=mix(m.open,open,g);m.joy=mix(m.joy,joy,g);m.brow=mix(m.brow,brow,g);m.wide=mix(m.wide,wide,g)
    const blink=(u*.37)%1<.02&&!act?.12:1;b.eyes.scale.set(m.wide,m.wide*blink*(1-m.joy)+1e-3,1-m.joy*.98);b.pupils.position.x=clamp(yaw*.045,-.034,.034);b.pupils.position.y=clamp(-nodX*.07,-.035,.03);b.joy.scale.setScalar(m.joy+1e-3)
    b.mouth.scale.set(mix(.75,1.05,m.open)*mouth,max(.1,m.open),1);b.mouth.position.y=.105-m.open*.02;b.bl.position.y=b.br.position.y=.405+max(0,m.brow)*.04;b.bl.rotation.z=m.brow*.42;b.br.rotation.z=-m.brow*.42
    this.soot=max(0,this.soot-dt);b.soot.scale.setScalar(this.soot>0?min(1,this.soot*5):1e-3);b.flap.rotation.z=this.flop.step(-acc*.8-this.lean.v*.06-roll2,dt);b.flap.rotation.x=this.squash.v*.02;b.hat.position.y=.36+max(0,this.hop.v*.018)+(act==='boom'&&age<.35?sin(age/.35*PI)*.34:0);b.hat.rotation.z=act==='boom'?sin(age*12)*.2*(1-age):0
    b.legL.rotation.set(-.2-legs*.5,0,-.12-legs*.5);b.legR.rotation.set(-.3-legs*.95,0,.1+legs*1.15)
    b.lamp.rotation.z=this.swing.step(-this.tilt.x*2-acc*.7,dt)-b.cart.rotation.z;b.lamp.rotation.x=sin(u*2.3)*.06
    this.pile=mix(this.pile,clamp((p.hauled||0)/14,.02,1),damp(5,dt));const l=.35+this.pile*.8;b.loot.scale.set(this.pile>.03?l:1e-3,this.pile>.03?l*(1+max(0,this.squash.x)*.5):1e-3,l);
    this.mesh.updateMatrixWorld(true);for(const n of [0,1]){this.hands[n].lerp(hands[n],damp(haul?34:19,dt));this.reach(n?'R':'L',this.hands[n],n?1:-1)}
  }
  point(bone,x,y,z){return D.set(x,y,z).applyMatrix4(bone.matrixWorld)}
  reach(n,target,side){
    const arm=this.b['arm'+n],fore=this.b['fore'+n];A.copy(target).applyMatrix4(this.b.cart.matrixWorld).applyMatrix4(INV.copy(this.b.torso.matrixWorld).invert()).sub(arm.position)
    const d=max(.08,A.length()),reach=L1+L2,stretch=max(1,d/reach*1.01),l=min(d,reach*.999)/1;A.divideScalar(d);const a=Math.acos(clamp((L1*L1+l*l-L2*L2)/(2*L1*l),-1,1)),e=Math.acos(clamp((L1*L1+L2*L2-l*l)/(2*L1*L2),-1,1))
    arm.quaternion.setFromUnitVectors(DOWN,A).multiply(BEND.setFromAxisAngle(Z,side*a));fore.rotation.z=-side*(PI-e);arm.scale.set(1,stretch,1)
  }
  dispose(){this.mesh.geometry.dispose();this.mesh.skeleton.dispose();this.mesh.removeFromParent()}
}
