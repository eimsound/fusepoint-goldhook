// Small vertex-painted models. Each kind of goods is one merged geometry, so a
// whole market of towers and stalls draws in about a dozen calls.
import * as THREE from '../../../../vendor/three.js'
import {Builder,noise,paint} from './surface.js'
const {CapsuleGeometry:Capsule,ConeGeometry:Cone,CylinderGeometry:Tube,SphereGeometry:Ball,TorusGeometry:Ring,BoxGeometry:Box}=THREE
const HALF=Math.PI/2
// Goods are small on screen and drawn by the hundred, so spheres stay coarse.
let lite=false
const ball=(r,n=14)=>{n=r<.05?5:r<.1?7:Math.min(n,r<.2?9:14);if(lite)n=Math.max(4,Math.round(n*.62));return new Ball(r,n,Math.max(4,Math.ceil(n*.65)))}
const lathe=(pts,n=16)=>new THREE.LatheGeometry(pts.map(([x,y])=>new THREE.Vector2(x,y)),lite?9:n)
// Repaints by position, for gradients such as a cabbage or a glazed duck.
export function shade(g,fn){
  if(!g.attributes.color)g=paint(g,'#fff')
  const p=g.attributes.position,c=g.attributes.color,o=new THREE.Color()
  for(let i=0;i<p.count;i++){o.set(fn(p.getX(i),p.getY(i),p.getZ(i)));c.setXYZ(i,o.r,o.g,o.b)}
  return g
}
const mixed=(a,b)=>{const x=new THREE.Color(a),y=new THREE.Color(b),o=new THREE.Color();return k=>o.lerpColors(x,y,Math.max(0,Math.min(1,k)))}
export function merged(fn){const b=new Builder();fn(b);return b.merge('m')}
function fishBody(b,s,back,belly,fin){
  const tone=mixed(belly,back),g=ball(.2*s,18);g.scale(1.75,.95,.62)
  shade(g,(x,y)=>tone(y*3.4/s+.45+.25*Math.sin(x*60/s)*Math.cos(y*60/s)))
  b.add('m',g,'#fff',0,.19*s)
  for(const z of [-1,1]){
    b.add('m',new Cone(.13*s,.24*s,5),fin,-.4*s,(.19+z*.07)*s,0,{rz:-HALF+z*.62,s:[1,1,.22]})
    b.add('m',ball(.042*s,8),'#fff',.25*s,.23*s,z*.085*s).add('m',ball(.022*s,6),'#111',.27*s,.235*s,z*.115*s)
    b.add('m',new Cone(.07*s,.16*s,4),fin,.04*s,.15*s,z*.13*s,{rx:z*1.9,rz:.7,s:[1,1,.3]})
  }
  b.add('m',new Cone(.1*s,.18*s,4),fin,-.03*s,.4*s,0,{rz:.5,s:[1.5,1,.2]}).add('m',new Ring(.035*s,.014*s,5,10),'#d9705a',.35*s,.19*s,0,{ry:HALF})
}
export function pigParts(){
  const body=merged(b=>{
    const g=ball(.34,18);g.scale(1.32,.95,.95);const t=mixed('#e58d8d','#ffc4b8')
    b.add('m',shade(g,(x,y)=>t(y*1.8+.6)),'#fff',0,.42).add('m',ball(.23,16),'#ffbcb0',.42,.5)
    b.add('m',new Tube(.115,.125,.12,14),'#f09a95',.63,.46,0,{rz:-HALF})
    for(const z of [-1,1]){
      b.add('m',ball(.028,6),'#7a2f33',.695,.47,z*.045).add('m',ball(.04,8),'#1b1212',.565,.58,z*.115).add('m',ball(.014,5),'#fff',.6,.597,z*.12)
      b.add('m',new Cone(.1,.2,5),'#ee9a97',.37,.72,z*.15,{rx:z*.55,rz:-.55,s:[1,1,.35]})
    }
    b.add('m',new Ring(.055,.02,6,12,5.4),'#f09a95',-.47,.52,0,{ry:.6})
    b.add('m',new Ring(.2,.045,8,18),'#c91f1f',.27,.47,0,{ry:HALF,rx:.05}).add('m',ball(.06,8),'#ffcf4d',.42,.27)
  })
  return {body,leg:merged(b=>b.add('m',new Tube(.075,.06,.22,8),'#f2a39d',0,-.11).add('m',new Tube(.062,.066,.05,8),'#5b3a38',0,-.23))}
}
const MODELS={
  fish:b=>fishBody(b,1,'#e2442a','#ffd9a8','#f58a2e'),
  gold:b=>fishBody(b,1.45,'#ff9d12','#ffe79a','#ffb52e'),
  bun(b){
    b.add('m',new Tube(.27,.25,.12,18,1,true),'#c08a4c',0,.06).add('m',new Ring(.262,.018,4,14),'#8a5a2a',0,.11,0,{rx:HALF}).add('m',new Tube(.24,.24,.02,14),'#e8d9b8',0,.05)
    for(let i=0;i<3;i++){const a=i*2.094;b.add('m',ball(.135,12),'#fff6e6',Math.cos(a)*.115,.15,Math.sin(a)*.115,{s:[1,.82,1]}).add('m',ball(.025,6),'#d8362c',Math.cos(a)*.115,.255,Math.sin(a)*.115)}
    b.add('m',ball(.14,12),'#fffaf0',0,.27,0,{s:[1,.85,1]}).add('m',ball(.03,6),'#d8362c',0,.385)
  },
  orange(b){
    for(let i=0;i<4;i++){const a=i*2.094,top=i===3;b.add('m',ball(.135,12),['#f58a1f','#ff9d2e','#ef7a16','#ffa53a'][i],top?0:Math.cos(a)*.14,top?.32:.13,top?0:Math.sin(a)*.14)}
    b.add('m',new Cone(.07,.16,4),'#3f8a3c',.06,.46,.02,{rz:-1.1,s:[1,1,.35]}).add('m',new Cone(.07,.15,4),'#55a048',-.04,.46,.03,{rz:1,ry:.6,s:[1,1,.35]}).add('m',new Tube(.012,.014,.06,5),'#5b3a22',0,.46)
  },
  duck(b){
    const t=mixed('#7d2c10','#d9762a'),g=ball(.19,16);g.scale(1.47,.95,1);b.add('m',shade(g,(x,y,z)=>t(y*2.6+.42+.18*noise(x*18,z*18))),'#fff',-.03,.19)
    b.add('m',new Ring(.13,.045,6,7,2.3),'#b9541e',.2,.28,0,{rz:-.55}).add('m',ball(.07,10),'#c4602a',.33,.37).add('m',new Cone(.035,.13,6),'#e8a13a',.42,.36,0,{rz:-HALF,s:[1,1,.7]})
    for(const z of [-1,1])b.add('m',ball(.095,10),'#a8481a',-.13,.15,z*.15,{s:[1.4,.9,.7]}).add('m',new Tube(.018,.022,.16,6),'#f1dfb8',-.29,.17,z*.15,{rz:HALF}).add('m',ball(.09,8),'#c05e24',.03,.22,z*.18,{s:[1.3,.8,.4]})
    b.add('m',new Ring(.05,.013,5,10),'#d02a22',.21,.2,0,{ry:HALF})
  },
  sausage(b){
    for(let i=0;i<5;i++){const a=(i-2)*.32,c=['#8e2420','#a83328','#7c1d1c'][i%3];b.add('m',new Capsule(.056,.24,2,7),c,Math.sin(a)*.24,.19+(i%2)*.02,(i%2)*.07-.03,{rz:-a*.9}).add('m',new Ring(.04,.012,3,6),'#f0dcae',Math.sin(a)*.12,.35,(i%2)*.05-.02,{rx:HALF})}
    b.add('m',new Ring(.07,.02,4,8),'#c8a25a',0,.38,0).add('m',new Capsule(.056,.2,2,7),'#93281f',0,.09,.08,{rz:HALF})
  },
  wine(b){
    b.add('m',lathe([[0,0],[.14,.0],[.155,.03],[.155,.24],[.13,.31],[.055,.37],[.05,.46],[0,.46]],16),'#f2efe6').add('m',new Tube(.158,.158,.13,16,1,true),'#c4201d',0,.15).add('m',new Tube(.06,.06,.08,12),'#d8261f',0,.47).add('m',new Ring(.157,.009,3,14),'#e8b04a',0,.22,0,{rx:HALF}).add('m',new Ring(.157,.009,3,14),'#e8b04a',0,.08,0,{rx:HALF}).add('m',new Box(.01,.09,.09),'#f6d67a',.157,.15,0,{rx:.785})
  },
  cabbage(b){
    const t=mixed('#f7f7e6','#5fae3f');
    for(let i=0;i<8;i++){const a=i*.785,g=ball(.15,10);g.scale(.42,1.25,1);b.add('m',shade(g,(x,y,z)=>t((y+.05)*4.6+noise(z*22+i,y*16)*.4)),'#fff',Math.cos(a)*.115,.22,Math.sin(a)*.115,{ry:-a,rz:-.18})}
    const g=ball(.15,12);g.scale(1,1.45,1);b.add('m',shade(g,(x,y)=>t(y*3.6+.2)),'#fff',0,.23).add('m',new Ring(.165,.016,5,14),'#d8362c',0,.16,0,{rx:HALF})
  },
  gift(b){
    b.soft('m',.44,.2,.36,'#c4201d',0,.1,0,{},.03).soft('m',.38,.14,.3,'#e8402c',0,.26,0,{},.03)
    b.box('m',.45,.21,.06,'#f2c14e',0,.1).box('m',.39,.15,.06,'#f2c14e',0,.26).box('m',.06,.21,.37,'#f2c14e',0,.1).box('m',.06,.15,.31,'#f2c14e',0,.26)
    for(const z of [-1,1])b.add('m',new Ring(.06,.02,6,12),'#ffd66b',0,.37,z*.055,{rx:z*.6,ry:.2,s:[1,1,1.5]})
    b.add('m',ball(.032,8),'#ffe08a',0,.35)
  },
  envelope(b){
    for(const [i,a] of [.32,-.12,-.5].entries())b.box('m',.27,.38,.035,['#d8231f','#b81a1c','#e8372a'][i],(i-1)*-.07,.22,(i-1)*.04,{rz:a*.8,ry:.1}).add('m',new Tube(.062,.062,.012,10),'#f5c64f',(i-1)*-.07,.22,(i-1)*.04+.022,{rx:HALF,rz:a})
    b.box('m',.27,.38,.035,'#df2b22',0,.2,-.075).add('m',new Tube(.062,.062,.012,10),'#f5c64f',0,.22,-.097,{rx:HALF})
  },
  pig:null
}
const build=kind=>kind==='pig'?(()=>{const p=pigParts(),b=new Builder();b.add('m',p.body,'#fff',0,-.05,0,{s:.92});for(const [x,z] of [[.2,.14],[.2,-.14],[-.22,.14],[-.22,-.14]])b.add('m',p.leg.clone(),'#fff',x,.1,z,{rz:HALF*.9});p.leg.dispose();return b.merge('m')})():merged(MODELS[kind]||MODELS.gift)
// `small` drops half the triangles, for goods stacked on tables and stalls.
export function goodsGeometry(kind,small){lite=small;const g=build(kind);lite=false;return g}

export function lanternGeometry(){
  return merged(b=>{
    const g=new Ball(.4,12,7);g.scale(1,.8,1)
    // Ribs are painted, not modelled: the bright skin sits between darker wires.
    b.add('m',shade(g,(x,y,z)=>{const rib=Math.abs(Math.sin(Math.atan2(z,x)*3));return new THREE.Color('#ff3a1c').multiplyScalar(.5+.6*rib)}))
    for(const s of [-1,1])b.add('m',new Tube(.17,.19,.09,7),'#a86b12',0,s*.33)
    b.add('m',new Tube(.012,.012,.2,4),'#8a5a12',0,.45).add('m',new Tube(.02,.05,.34,6),'#ffb52e',0,-.55).add('m',ball(.045,6),'#ffb52e',0,-.4)
  })
}
export function benchGeometry(){
  return merged(b=>{
    b.soft('m',2,.09,.46,'#8a5028',0,.57,0,{},.03)
    for(const x of [-.78,.78]){for(const z of [-1,1])b.box('m',.08,.58,.08,'#6b3b1d',x,.28,z*.15,{rx:z*.16});b.box('m',.05,.06,.32,'#5b3118',x,.24,0)}
    b.box('m',1.5,.05,.05,'#5b3118',0,.42)
  })
}
// A seated or standing villager. Arms are separate so they can wave.
export function granny(){
  const body=merged(b=>{
    b.add('m',lathe([[0,0],[.52,.02],[.56,.35],[.5,.75],[.36,1.02],[0,1.08]],18),'#6d2f6e').add('m',new Ring(.5,.05,6,20),'#e6b34c',0,.12,0,{rx:HALF})
    b.add('m',lathe([[.0,0],[.4,0],[.43,.62],[.2,.68],[0,.68]],12),'#e9dfc8',.16,.1,0,{s:[1,1,.86]}).add('m',new Ring(.33,.07,8,18),'#d8362c',0,1.02,0,{rx:HALF})
    b.add('m',ball(.33,18),'#f2c4a0',0,1.32).add('m',ball(.345,18),'#d9d9de',-.06,1.4,0,{s:[1,.95,1.04]}).add('m',ball(.16,12),'#e3e3e8',-.2,1.74).add('m',new Tube(.012,.012,.5,5),'#d33',-.2,1.74,0,{rx:HALF})
    b.add('m',ball(.33,18),'#f2c4a0',.055,1.3,0,{s:[.92,.9,.92]})
    for(const z of [-1,1])b.add('m',new Ring(.088,.014,6,16),'#3b2a22',.335,1.36,z*.115,{ry:HALF}).add('m',ball(.032,8),'#1c1410',.35,1.35,z*.115).add('m',ball(.065,8),'#ee9a86',.3,1.24,z*.18)
    b.add('m',ball(.05,8),'#e8a988',.38,1.29).add('m',ball(.07,8),'#8b2320',.345,1.18,0,{s:[.5,.8,1.25]})
  })
  const arm=merged(b=>b.add('m',new Capsule(.12,.36,4,10),'#7d3a7e',0,-.22).add('m',ball(.12,10),'#f2c4a0',0,-.5).add('m',new Tube(.025,.025,.75,6),'#7a4a2a',.02,-.62,0,{rz:.1}).add('m',ball(.13,12),'#b9c0c6',-.02,-1.02,0,{s:[1,.55,1]}))
  return {body,arm}
}
export function tricycleParts(){
  const red='#c4231d',green='#2f6b4a',dark='#1d1f22',chrome='#c9cdd2'
  const frame=merged(b=>{
    // The bed top is exactly .88 high, matching the solid people stand on.
    b.soft('m',4.6,.16,2.9,green,0,.8,0,{},.04)
    for(let i=0;i<8;i++)b.box('m',.52,.03,2.7,i%2?'#8b5a30':'#7a4c28',-1.99+i*.57,.87)
    for(const z of [-1,1]){b.soft('m',4.6,.34,.08,red,0,.62,z*1.43,{},.03).box('m',4.4,.05,.1,'#ffcf4d',0,.62,z*1.44);for(let i=0;i<5;i++)b.add('m',ball(.05,8),'#ffcf4d',-1.9+i*.95,.5,z*1.48)}
    b.soft('m',.8,.1,2.3,'#8b5a30',-2.7,.4,0,{},.03).box('m',.1,.4,2.1,dark,-2.35,.42)
    // Cab: seat, handlebars, windscreen, roof and the brave front wheel.
    b.soft('m',.9,.5,1,'#33383c',2.85,.75,0,{},.08).soft('m',.75,.14,.85,'#1b1b1e',2.8,1.05,0,{},.05).soft('m',.16,.6,.8,'#24262a',2.4,1.3,0,{},.06)
    b.soft('m',.5,.9,1.02,red,4.05,.95,0,{},.16).soft('m',.32,.22,.8,chrome,4.32,.62,0,{},.05)
    for(const z of [-1,1])b.pole('m',.035,1.5,chrome,3.95,1.8,z*.46,{rz:.12}).pole('m',.035,1.5,chrome,2.35,1.8,z*.46)
    b.soft('m',2.3,.1,1.35,red,3.15,2.55,0,{},.04).soft('m',2.1,.05,1.2,'#f4f8ff',3.15,2.62,0,{},.02)
    b.add('m',new Tube(.03,.03,.9,6),chrome,3.72,1.45,0,{rx:HALF}).pole('m',.04,.5,chrome,3.85,1.25,0,{rz:.4})
    b.add('m',new Tube(.17,.13,.14,16),chrome,4.36,1.12,0,{rz:-HALF})
    b.add('m',new Tube(.05,.14,.36,10),'#ffcf4d',4.1,1.62,.36,{rz:-HALF})
    for(let i=0;i<6;i++)b.pole('m',.025,.9,red,-2.2,1.3,-1.3+i*.52*2/2)
    b.box('m',.06,.08,2.75,red,-2.2,1.02,0)
  })
  const wheel=merged(b=>{b.add('m',new Ring(.36,.11,8,20),dark).add('m',new Tube(.1,.1,.2,10),chrome,0,0,0,{rx:HALF});for(let i=0;i<4;i++)b.box('m',.62,.035,.035,chrome,0,0,0,{rz:i*.785})})
  const driver=merged(b=>{
    b.add('m',ball(.36,16),'#5d6b3a',0,.42,0,{s:[.95,1.15,1.02]}).add('m',new Ring(.24,.09,8,16),'#8a6a42',0,.78,0,{rx:HALF}).add('m',ball(.27,16),'#e9b48c',.03,1.02)
    b.add('m',ball(.3,14),'#4c5a30',-.03,1.12,0,{s:[1,.75,1.02]}).add('m',new Box(.09,.17,.42),'#8a6a42',.22,1.2).add('m',ball(.05,8),'#d8231f',.29,1.21,0)
    for(const z of [-1,1])b.add('m',ball(.12,10),'#8a6a42',-.02,1,z*.27,{s:[.9,1.5,.5]}).add('m',ball(.034,8),'#1c1410',.27,1.05,z*.1).add('m',new Capsule(.1,.42,4,8),'#5d6b3a',.35,.62,z*.3,{rz:HALF*.85}).add('m',ball(.09,8),'#2b2b2e',.62,.66,z*.32)
    b.add('m',new Box(.05,.05,.24),'#2b1c14',.3,.95).add('m',new Tube(.018,.018,.2,5),'#f4f0e8',.4,.9,.06,{rz:-1.3})
  })
  return {frame,wheel,driver}
}
