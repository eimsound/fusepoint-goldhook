// The temple square at the village gate. Every solid from the rules has a model
// of the same footprint; scenery outside the walls is backdrop only.
import * as THREE from '../../../../vendor/three.js'
import {NOISE,material} from '../../../kit/materials.js'
import {Parts,sculpt} from './sculpt.js'

const TAU=Math.PI*2,box=(w,h,d,r=.05)=>new THREE.RoundedBoxGeometry(w,h,d,1,Math.min(r,w/2.1,h/2.1,d/2.1)),cyl=(a,b,h,n=14)=>new THREE.CylinderGeometry(a,b,h,n),ball=(r,n=14)=>new THREE.SphereGeometry(r,n,Math.ceil(n*.7))
const RED='#a31b19',WOOD='#5e2c1b',DARK='#33191a',TILE='#2f4853',STONE='#8b8d96',PALE='#cbbfae',GOLD='#f0b340'
const rand=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647

// Swept Chinese roof: concave slopes, lifted corners, corrugated tiles.
function roof(w,d,h,lift=.5,top=.42){
  const pos=[],idx=[],ridge=Math.max(.01,(w-d*(1-top*.2))/2),side=(a0,a1,b0,b1,len)=>{
    const nx=Math.max(8,Math.round(len*5)),ny=5,base=pos.length/3
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const s=i/nx,t=j/ny,c=Math.pow(Math.abs(s*2-1),5)*lift*t*t,x=(a0[0]+(a1[0]-a0[0])*s)*(1-t)+(b0[0]+(b1[0]-b0[0])*s)*t,z=(a0[1]+(a1[1]-a0[1])*s)*(1-t)+(b0[1]+(b1[1]-b0[1])*s)*t
      pos.push(x,h*Math.pow(1-t,1.55)+c+(i%2?.055:0),z)
    }
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const o=base+j*(nx+1)+i;idx.push(o,o+nx+1,o+1,o+1,o+nx+1,o+nx+2)}
  }
  const r=ridge,a=w/2,b=d/2
  side([-r,0],[r,0],[-a,b],[a,b],w);side([r,0],[-r,0],[a,-b],[-a,-b],w);side([r,0],[r,0],[a,b],[a,-b],d);side([-r,0],[-r,0],[-a,-b],[-a,b],d)
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g
}
function addRoof(m,x,y,z,w,d,h,lift=.5){
  m.add(roof(w,d,h,lift),TILE,{at:[x,y,z]}).add(box(w*.94,.16,d*.94),WOOD,{at:[x,y-.02,z]})
  const r=Math.max(.2,(w-d*.92)/2);m.add(box(r*2+.3,.24,.2),'#22343c',{at:[x,y+h+.05,z]})
  for(const s of [-1,1]){
    m.add(new THREE.ConeGeometry(.14,.5,6),GOLD,{at:[x+s*(r+.12),y+h+.34,z],turn:[0,0,-s*.5]})
    for(const q of [-1,1]){const from=new THREE.Vector3(x+s*r,y+h,z),pts=[0,.35,.7,1].map(t=>new THREE.Vector3(from.x+(s*w/2-s*r)*t,y+h*Math.pow(1-t,1.55)+lift*t*t*t+.09,z+q*d/2*t));m.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),8,.075,5),'#22343c')}
  }
}
function lion(cell){
  const S=(a,o)=>({a,bone:'x',color:'#9a9ca6',k:.13,...o})
  return sculpt([S([-.28,.72,0],{s:[.52,.58,.5],r:1}),S([.12,1.12,0],{s:[.46,.62,.46],r:1}),S([.3,.78,.3],{b:[.52,.12,.34],r:.17,r2:.13,m:1,side:0}),S([.62,.08,.34],{s:[.2,.1,.17],r:1,m:1,side:0}),S([-.3,.3,.46],{s:[.42,.3,.2],r:1,m:1,side:0}),S([-.02,.08,.5],{s:[.26,.1,.14],r:1,m:1,side:0}),
    S([.3,1.78,0],{s:[.44,.42,.46],r:1}),S([.68,1.66,0],{s:[.24,.17,.29],r:1}),S([.64,1.44,0],{s:[.22,.09,.24],r:1,k:.05}),S([.87,1.76,0],{s:[.07,.08,.12],r:1,k:.05}),S([.6,1.96,.19],{s:[.14,.08,.13],r:1,m:1,side:0,k:.05}),
    ...Array.from({length:13},(_,i)=>{const t=(i/12-.5)*4.6;return S([.08,1.76+Math.cos(t)*.44,Math.sin(t)*.5],{r:.15,k:.05})}),...Array.from({length:9},(_,i)=>{const t=(i/8-.5)*3.6;return S([-.14,1.66+Math.cos(t)*.36,Math.sin(t)*.46],{r:.15,k:.05})}),
    S([-.72,.9,0],{b:[-.86,1.5,0],r:.15,r2:.1}),S([-.84,1.56,0],{r:.19,k:.06})],{min:[-1.2,-.05,-.75],max:[1.05,2.4,.75],cell})
}
// Chinese lettering is drawn by code onto one small atlas.
function lettering(){
  const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d'),face='"KaiTi","STKaiti","Kaiti SC","Noto Serif SC","Songti SC","SimSun",serif'
  g.fillStyle='#14284a';g.fillRect(0,0,512,128);g.strokeStyle='#e8b04a';g.lineWidth=10;g.strokeRect(9,9,494,110)
  g.textAlign='center';g.textBaseline='middle';g.fillStyle='#ffd675';g.font='bold 92px '+face;[...'群友村'].forEach((t,i)=>g.fillText(t,112+i*144,68))
  for(const [i,text] of ['爆竹声中一岁除','春风送暖入屠苏'].entries()){const x=i*96;g.fillStyle='#b3150f';g.fillRect(x,128,96,384);g.fillStyle='#1a0a06';g.font='bold 50px '+face;[...text].forEach((t,j)=>g.fillText(t,x+48,158+j*54))}
  g.fillStyle='#c21a12';g.fillRect(192,128,320,384);g.save();g.translate(352,300);g.strokeStyle='#ffcf5e';g.lineWidth=9;g.rotate(Math.PI/4);g.strokeRect(-92,-92,184,184);g.strokeRect(-106,-106,212,212);g.rotate(-Math.PI/4);g.fillStyle='#ffd86f';g.font='bold 150px '+face;g.fillText('福',0,8);g.restore()
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t
}
function decal(list,w,h,x,y,z,turn,[u0,v0,u1,v1]){
  const g=new THREE.PlaneGeometry(w,h),uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,u0+(u1-u0)*uv.getX(i),v0+(v1-v0)*uv.getY(i))
  g.rotateY(turn);g.translate(x,y,z);list.push(g)
}

// Breakable props share one geometry per kind; colour lives in the vertices.
const PROPS={
  stall(){
    const p=new Parts();p.add(box(3.1,.95,1.35),WOOD,{at:[0,.48,.2]}).add(box(3.2,.1,1.5),'#8a5530',{at:[0,.99,.2]});for(const x of [-1,1])for(const z of [-1,1])p.add(cyl(.06,.07,2.4,8),DARK,{at:[x*1.42,1.2,z*.86]})
    for(let i=0;i<8;i++){const g=new THREE.PlaneGeometry(.4,2.35,1,5),a=g.attributes.position;for(let j=0;j<a.count;j++){const t=a.getY(j)/2.35+.5;a.setZ(j,-.16*Math.sin(t*Math.PI)-(t<.02?.0:0))}g.rotateX(-Math.PI/2+.2);const k=g.clone();k.index&&k.setIndex([...k.index.array].reverse());k.computeVertexNormals();for(const q of [g,k])p.add(q,i%2?'#f3e6cf':'#c3231f',{at:[-1.42+i*.405,2.42,.1]});p.add(new THREE.CircleGeometry(.2,8,Math.PI,Math.PI),i%2?'#f3e6cf':'#c3231f',{at:[-1.42+i*.405,2.17,1.27]})}
    for(let i=0;i<7;i++)p.add(ball(.13,9),['#f08a24','#d8322a','#f6ead2'][i%3],{at:[-1.2+i*.4,1.15,.35+(i%2)*.3]});for(let i=0;i<3;i++)p.add(cyl(.28,.3,.2,14),'#a9743f',{at:[1,1.13+i*.21,0]});p.add(ball(.24,12),'#ff4a22',{at:[-1.42,1.95,1.05],scale:[1,.85,1],tone:()=>1.7})
    return p.build()
  },
  jars(){const p=new Parts(),pts=[[0,0],[.3,0],[.42,.3],[.44,.62],[.3,.92],[.25,.98],[.3,1.04]].map(q=>new THREE.Vector2(...q));for(const [x,z,s,c] of [[-.4,.25,1.05,'#5b2f24'],[.42,.2,.92,'#6d3a28'],[.02,-.38,1.12,'#4a2a2c']])p.add(new THREE.LatheGeometry(pts,14),c,{at:[x,0,z],scale:s}).add(ball(.29,12),'#c4201d',{at:[x,1.02*s,z],scale:[1,.5,1]}).add(box(.34*s,.34*s,.02),'#d42a20',{at:[x+.4*s,.5*s,z],turn:[0,Math.PI/2,Math.PI/4]});return p.build()},
  crates(){const p=new Parts();for(const [x,y,z,s,t] of [[-.42,0,.05,.98,.08],[.5,0,-.1,.86,-.14],[-.05,.98,0,.86,.3]]){p.add(box(s,s,s),'#93602f',{at:[x,y+s/2,z],turn:[0,t,0]});for(const k of [-1,1])p.add(box(s+.05,.1,s+.05),WOOD,{at:[x,y+s/2+k*s*.42,z],turn:[0,t,0]}).add(box(.1,s,s+.05),WOOD,{at:[x+Math.cos(t)*k*s*.42,y+s/2,z-Math.sin(t)*k*s*.42],turn:[0,t,0]})}for(let i=0;i<5;i++)p.add(cyl(.07,.07,.5,8),i%2?'#d8261f':'#e8a33a',{at:[-.25+i*.13,2.05,-.05+(i%2)*.12]});return p.build()},
  snowman(){const p=new Parts(),s='#e9f1fb';p.add(ball(.64,18),s,{at:[0,.54,0]}).add(ball(.46,16),s,{at:[0,1.24,0]}).add(ball(.33,16),s,{at:[0,1.76,0]}).add(new THREE.ConeGeometry(.06,.34,8),'#f0791f',{at:[.44,1.74,0],turn:[0,0,-Math.PI/2]}).add(new THREE.TorusGeometry(.34,.09,8,18),'#cf231f',{at:[0,1.5,0],turn:[Math.PI/2,0,0]}).add(box(.1,.5,.16),'#cf231f',{at:[.36,1.24,.2]}).add(cyl(.2,.24,.28,12),'#7b1c20',{at:[-.02,2.12,0]}).add(cyl(.34,.34,.05,14),'#7b1c20',{at:[-.02,1.99,0]});for(const k of [-1,1])p.add(ball(.05,8),'#17131a',{at:[.29,1.84,.12*k]}).add(cyl(.025,.035,.75,6),'#4a2c1e',{at:[0,1.42,.66*k],turn:[k*1.05,0,0]});return p.build()}
}

export class Arena{
  constructor(stage,level,quality){
    this.root=new THREE.Group();stage.scene.add(this.root);this.quality=quality;this.level=level;this.props=new Map();this.o=new THREE.Object3D();this.time={value:0}
    const matte=new Parts(),far=new Parts(),gloss=new Parts(),gold=new Parts(),light=new Parts(),signs=[];this.lamps=[]
    for(const o of level.solids)this[o.kind]?.(o,matte,gloss,gold,light,signs)
    this.village(far,gloss,light)
    // The gate comes last in every mesh, so it can be cut away without extra draws.
    const before=[matte,gloss,gold].map(p=>p.list.reduce((n,g)=>n+g.attributes.position.count,0)),signed=signs.reduce((n,g)=>n+g.index.count,0)
    this.gate(level.solids.filter(o=>o.kind==='pillar'),matte,gloss,gold,light,signs)
    const mat=(name,extra)=>material(name,{color:'#ffffff',wear:'#33211f',vertexColors:true,...extra})
    this.matte=mat('plaster',{rough:.82,amount:.34,snow:.95,bump:.55,scale:2.6});this.gloss=mat('lacquer',{rough:.34,amount:.3,snow:.35,scale:2.2,bump:.2})
    const add=(parts,m,shadow=true)=>{const q=new THREE.Mesh(parts.build(),m);q.castShadow=q.receiveShadow=shadow;q.matrixAutoUpdate=false;this.root.add(q);return q}
    add(far,this.matte,false);this.gated=[add(matte,this.matte),add(gloss,this.gloss),add(gold,material('gold',{snow:.3}))].map((m,i)=>[m.geometry,before[i]]);this.own=[]
    const lit=new THREE.MeshBasicMaterial({vertexColors:true});this.own.push(lit);add(light,lit,false)
    const text=new THREE.MeshStandardMaterial({map:lettering(),roughness:.55,emissive:'#ffffff',emissiveIntensity:.22});text.emissiveMap=text.map;this.own.push(text)
    const sign=new THREE.Mesh(THREE.BufferGeometryUtils.mergeGeometries(signs),text);signs.forEach(g=>g.dispose());this.root.add(sign);this.gated.push([sign.geometry,signed])
    this.ground();this.breakables();this.lanterns();this.banners()
  }
  // A camera behind the gate looks straight through it.
  cutaway(on){if(on===this.cut)return;this.cut=on;for(const [g,n] of this.gated)g.setDrawRange(0,on?n:Infinity)}
  // ── solids ──
  dais(o,m,g,au){
    m.add(box(o.w,.32,o.d,.06),'#8f9099',{at:[0,.14,0]}).add(box(o.w-.5,.08,o.d-.5,.03),'#a6a3a4',{at:[0,.27,0]});for(const [x,z] of [[1,1],[1,-1],[-1,1],[-1,-1]])m.add(box(.5,.06,.5,.02),'#6f727c',{at:[x*(o.w/2-.45),.31,z*(o.d/2-.45)]})
    for(let i=0;i<4;i++){const t=i*Math.PI/2;g.add(box(2,.04,1.5,.02),'#8f1a18',{at:[Math.cos(t)*2.5,.31,Math.sin(t)*2.5],turn:[0,-t,0]});for(const k of [-1,1])au.add(box(2,.05,.07,.02),GOLD,{at:[Math.cos(t)*2.5-Math.sin(t)*k*.7,.32,Math.sin(t)*2.5+Math.cos(t)*k*.7],turn:[0,-t,0]})}
  }
  battery(o,m,g,au,light,signs){
    const y=o.y;g.add(box(o.w-.14,1.5,o.d-.14,.08),'#b01712',{at:[0,y+.8,0]});for(const h of [.12,1.5])au.add(box(o.w,.16,o.d,.04),GOLD,{at:[0,y+h,0]});for(const x of [-1,1])for(const z of [-1,1])au.add(cyl(.12,.14,1.75,10),GOLD,{at:[x*1.24,y+.88,z*1.24]}).add(ball(.17,12),GOLD,{at:[x*1.24,y+1.84,z*1.24]})
    for(let i=0;i<4;i++){const t=i*Math.PI/2;decal(signs,1.5,1.24,Math.cos(t)*(o.w/2-.055),y+.82,Math.sin(t)*(o.d/2-.055),Math.PI/2-t,[.42,.05,.955,.7])}
    m.add(box(o.w-.3,.1,o.d-.3),'#1c1416',{at:[0,y+1.54,0]})
  }
  tower(o,m,g,au,light){
    const {x,z,w,d}=o;m.add(box(w,1.5,d,.08),STONE,{at:[x,.75,z],tone:(p,i)=>.82+.18*Math.sin(p.getX(i)*9)}).add(box(w-.3,.2,d-.3),'#a4a3a6',{at:[x,1.56,z]})
    for(const a of [-1,1])for(const b of [-1,1])g.add(cyl(.2,.22,3.6,12),RED,{at:[x+a*(w/2-.5),3.4,z+b*(d/2-.5)]}).add(cyl(.17,.17,1.6,10),RED,{at:[x+a*(w/2-1),6.4,z+b*(d/2-1)]})
    m.add(box(w-1.2,2.6,d-1.2),'#7d2a1f',{at:[x,2.95,z]});for(let i=0;i<4;i++){const t=i*Math.PI/2,r=(w-1.2)/2+.02;light.add(box(.05,1.15,1.7,.01),'#ff9b3d',{at:[x+Math.cos(t)*r,3.05,z+Math.sin(t)*r],turn:[0,-t,0],tone:()=>1.25});for(let j=-2;j<=2;j++)m.add(box(.09,1.2,.07,.01),DARK,{at:[x+Math.cos(t)*(r+.03)-Math.sin(t)*j*.38,3.05,z+Math.sin(t)*(r+.03)+Math.cos(t)*j*.38],turn:[0,-t,0]});m.add(box(.09,.08,1.7,.01),DARK,{at:[x+Math.cos(t)*(r+.03),3.05,z+Math.sin(t)*(r+.03)],turn:[0,-t,0]})}
    addRoof(m,x,4.85,z,w+1.5,d+1.5,.95,.5);m.add(box(w-1.4,.2,d-1.4),WOOD,{at:[x,5.7,z]});addRoof(m,x,7.15,z,w+.9,d+.9,1.7,.62)
    if(x<0){g.add(cyl(.72,.72,.95,20),'#b3201b',{at:[x,6.45,z],turn:[0,0,Math.PI/2]});for(const k of [-1,1]){m.add(cyl(.66,.66,.04,20),'#ead9b4',{at:[x+k*.49,6.45,z],turn:[0,0,Math.PI/2]});au.add(new THREE.TorusGeometry(.7,.05,6,22),GOLD,{at:[x+k*.48,6.45,z],turn:[0,Math.PI/2,0]})}}
    else au.add(new THREE.LatheGeometry([[.05,1.1],[.28,1.05],[.44,.75],[.5,.3],[.64,0],[.58,.02],[.4,.7]].map(q=>new THREE.Vector2(...q)),18),GOLD,{at:[x,5.88,z]})
    this.lamps.push([x-Math.sign(x)*3.1,4.5,z+2.2,1.15],[x-Math.sign(x)*3.1,4.5,z-1.9,1.15]);for(let i=0;i<3;i++)m.add(box(1.8-i*.35,.3,.5),STONE,{at:[x-Math.sign(x)*(w/2+.02)*0,.15+i*.3,z+d/2-.2],scale:[1,1,.6]})
  }
  lion(o,m,g,au){
    const base=this.lionGeo??=lion(this.quality==='high'?.092:.12),turn=o.z<0?-Math.PI/2:Math.PI/2;m.add(box(o.w,.62,o.d,.06),'#7c7f8a',{at:[o.x,.31,o.z]}).add(box(o.w-.22,.12,o.d-.22,.04),'#a5a6ad',{at:[o.x,.66,o.z]}).add(base,'#a3a5af',{at:[o.x,.7,o.z],turn:[0,turn,0],scale:.98,tone:(p,i)=>.62+.38*Math.min(1,p.getY(i)*.25+.35)})
    au.add(ball(.14,12),GOLD,{at:[o.x+Math.cos(-turn)*.62,1.52,o.z+Math.sin(-turn)*.62]});g.add(new THREE.TorusGeometry(.42,.07,7,20),'#c21f1b',{at:[o.x+Math.cos(-turn)*.16,1.98,o.z+Math.sin(-turn)*.16],turn:[Math.PI/2-.3*Math.sign(o.z),0,0]})
  }
  drum(o,m,g,au){
    const h=o.h,x=o.x,z=o.z,pts=[[0,.08],[.58,.08],[.72,.3],[.76,.55],[.72,.82],[.6,1.04]].map(q=>new THREE.Vector2(...q));g.add(new THREE.LatheGeometry(pts,22),'#b01e19',{at:[x,0,z]});m.add(cyl(.62,.62,.06,22),'#e6d3aa',{at:[x,h-.05,z]}).add(cyl(.66,.72,.12,18),WOOD,{at:[x,.06,z]})
    au.add(new THREE.TorusGeometry(.63,.045,6,26),GOLD,{at:[x,h-.08,z],turn:[Math.PI/2,0,0]}).add(new THREE.TorusGeometry(.62,.04,6,26),GOLD,{at:[x,.14,z],turn:[Math.PI/2,0,0]});for(let i=0;i<16;i++){const t=i/16*TAU;au.add(ball(.045,6),GOLD,{at:[x+Math.cos(t)*.69,.93,z+Math.sin(t)*.69]}).add(ball(.045,6),GOLD,{at:[x+Math.cos(t)*.68,.26,z+Math.sin(t)*.68]})}
  }
  censer(o,m,g,au,light){
    const {x,z}=o,b='#6d5a34';m.add(cyl(.98,1.05,.22,20),STONE,{at:[x,.11,z]});au.add(new THREE.LatheGeometry([[0,.55],[.55,.56],[.88,.8],[.94,1.15],[.86,1.4],[.98,1.48],[.98,1.58],[.84,1.58],[.8,1.3]].map(q=>new THREE.Vector2(...q)),26),b,{at:[x,0,z]});for(let i=0;i<3;i++){const t=i/3*TAU+.4;au.add(cyl(.15,.1,.62,10),b,{at:[x+Math.cos(t)*.6,.5,z+Math.sin(t)*.6]})}
    for(const k of [-1,1])au.add(new THREE.TorusGeometry(.24,.06,8,16,Math.PI),b,{at:[x+k*.86,1.54,z]});light.add(new THREE.CircleGeometry(.8,18),'#ff5a1c',{at:[x,1.44,z],turn:[-Math.PI/2,0,0],tone:()=>1.5});for(let i=0;i<9;i++){const a=i*2.4,r=.12+.06*i;m.add(cyl(.02,.02,.62,5),'#a2392b',{at:[x+Math.cos(a)*r,1.72,z+Math.sin(a)*r]});light.add(ball(.032,6),'#ff7a30',{at:[x+Math.cos(a)*r,2.04,z+Math.sin(a)*r],tone:()=>2.4})}
  }
  gate(ps,m,g,au,light,signs){
    const z=ps[0].z;for(const p of ps){const inner=Math.abs(p.x)<5,h=inner?7.2:6;m.add(box(p.w,.9,p.d,.06),STONE,{at:[p.x,.45,z]}).add(box(p.w+.02,.12,p.d+.02,.03),'#a9a8ac',{at:[p.x,.93,z]});g.add(cyl(.4,.44,h-.9,16),RED,{at:[p.x,(h+.9)/2,z]});au.add(new THREE.TorusGeometry(.44,.05,6,20),GOLD,{at:[p.x,1.08,z],turn:[Math.PI/2,0,0]}).add(new THREE.TorusGeometry(.42,.045,6,20),GOLD,{at:[p.x,h-1.2,z],turn:[Math.PI/2,0,0]})}
    g.add(box(8.6,.55,.55),RED,{at:[0,5.4,z]}).add(box(8.4,.42,.5),'#1f5a63',{at:[0,6.75,z]}).add(box(19.4,.45,.5),RED,{at:[0,4.75,z]});au.add(box(8.6,.09,.62),GOLD,{at:[0,5.7,z]}).add(box(8.6,.09,.62),GOLD,{at:[0,5.12,z]})
    for(let i=0;i<9;i++)m.add(box(.34,.42,.8),i%2?'#23636b':'#a02a20',{at:[-3.6+i*.9,7.12,z]});for(const s of [-1,1]){g.add(box(6,.4,.46),'#1f5a63',{at:[s*6.5,5.6,z]});for(let i=0;i<5;i++)m.add(box(.3,.36,.74),i%2?'#23636b':'#a02a20',{at:[s*6.5-2+i,5.95,z]});addRoof(m,s*6.6,6.2,z,6.6,2.5,1,.55)}
    addRoof(m,0,7.45,z,9.6,3.2,1.5,.72);decal(signs,4.2,1.05,0,6.1,z+.34,0,[0,.75,1,1]);for(const [i,x] of [[0,-3.7],[1,3.7]])decal(signs,.62,2.9,x,3,z+.46,0,[i*.1875,0,(i+1)*.1875,.75])
    for(const x of [-2.4,2.4,-6.5,6.5])this.lamps.push([x,Math.abs(x)<4?4.35:3.7,z+.1,1.35])
  }
  // ── backdrop beyond the walls ──
  village(m,g,light){
    // Nobody gets close to these, so plain boxes are enough.
    const r=rand(77),edge=26.6,box=(w,h,d)=>new THREE.BoxGeometry(w,h,d)
    for(const s of [-1,1])for(const [w,d,x,z] of [[.7,54,s*edge,0],[21,.7,s*16.6,-edge+.1]]){m.add(box(w,1.9,d,.05),'#a8988c',{at:[x,.95,z]}).add(box(w+.4,.22,d+.4,.06),TILE,{at:[x,1.98,z]})}
    m.add(box(54,1.9,.7,.05),'#a8988c',{at:[0,.95,edge]}).add(box(54.4,.22,1.1,.06),TILE,{at:[0,1.98,edge]})
    for(let i=0;i<19;i++){
      const a=i/19*TAU+.1,q=34+r()*7,x=Math.cos(a)*q,z=Math.sin(a)*q,w=6+r()*3.5,d=5+r()*2,h=2.8+r()*1.8;if(z<-24&&Math.abs(x)<7)continue
      const p=new Parts()
      p.add(box(d,h,w),i%3?PALE:'#a99384',{at:[0,h/2,0]});const top=roof(d+1.5,w+1.6,1.7+r()*.6,.4)
      p.add(top,TILE,{at:[0,h,0],turn:[0,0,0]});const geo=p.build();geo.rotateY(-a);geo.translate(x,0,z);const col=geo.attributes.color.clone();m.list.push(geo);geo.setAttribute('color',col)
      for(const k of [-1,0,1]){if(r()<.25)continue;const c=Math.cos(a),s=Math.sin(a),ix=x-c*(d/2+.03)-s*k*w*.3,iz=z-s*(d/2+.03)+c*k*w*.3;light.add(box(.05,.95,.95,.01),'#ffae4a',{at:[ix,h*.52,iz],turn:[0,-a,0],tone:()=>1.05+r()*.3});m.add(box(.09,1,.07,.01),DARK,{at:[ix,h*.52,iz],turn:[0,-a,0]}).add(box(.09,.07,1,.01),DARK,{at:[ix,h*.52,iz],turn:[0,-a,0]})}
    }
    // Pagoda on the hill.
    for(let i=0;i<6;i++){const w=7.4-i*.95,y=5+i*3.05;m.add(box(w-1.5,2.4,w-1.5),'#7a2a20',{at:[-26,y+1.1,-58]});addRoof(m,-26,y+2.35,-58,w+.7,w+.7,1,.6);for(const k of [-1,0,1])light.add(box(.75,1,.05,.01),'#ffa53f',{at:[-26+k*(w-1.5)*.29,y+1.15,-58+(w-1.45)/2],tone:()=>1.2})}
    // Plum trees lean over the wall.
    for(const [x,z,k] of [[-22.8,20.5,1],[23.2,21,.9],[-23.4,-23,1.1],[23.6,-23.2,1],[-29,4,1.2],[29,6,1.1]]){
      const branch=(from,dir,len,rad,depth)=>{const to=from.clone().addScaledVector(dir,len),mid=from.clone().lerp(to,.5).add(new THREE.Vector3(r()-.5,r()*.3,r()-.5).multiplyScalar(len*.35));m.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from,mid,to),4,rad,5),'#3a2523');if(depth<=0){for(let i=0;i<5;i++)m.add(new THREE.IcosahedronGeometry(.13+r()*.1,0),i%3?'#f0719c':'#ffc2d4',{at:[to.x+(r()-.5)*1.1,to.y+(r()-.5)*.7,to.z+(r()-.5)*1.1],tone:()=>1.15});return}for(let i=0;i<3;i++){const t=r()*TAU;branch(to,dir.clone().multiplyScalar(.7).add(new THREE.Vector3(Math.cos(t)*.75,.25+r()*.3,Math.sin(t)*.75)).normalize(),len*.68,rad*.6,depth-1)}}
      branch(new THREE.Vector3(x,0,z),new THREE.Vector3(-Math.sign(x)*.18,1,0).normalize(),2.3*k,.24*k,3)
    }
  }
  // ── ground with a melt map: the fight leaves marks in the snow ──
  ground(){
    this.melt=new Uint8Array(128*128);this.meltTex=new THREE.DataTexture(this.melt,128,128,THREE.RedFormat);this.meltTex.magFilter=this.meltTex.minFilter=THREE.LinearFilter;this.meltTex.needsUpdate=true
    const m=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.9});this.own.push(m)
    this.glowU={value:Array.from({length:8},()=>new THREE.Vector4(0,0,0,0))};[[-15.3,-13.5,1.2],[15.3,-13.5,1.2],[0,-19,1.5],[0,10.6,.9],[-19,17,.8],[19,17,.8],[0,0,1.2],[0,0,0]].forEach((g,i)=>this.glowU.value[i].set(...g,i===6?7:9))
    m.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,{melt:{value:this.meltTex},warm:this.glowU})
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvP=(modelMatrix*vec4(position,1.)).xz;')
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vP;uniform sampler2D melt;uniform vec4 warm[8];float gS,gH,gR,gW;\n'+NOISE).replace('#include <color_fragment>',`#include <color_fragment>
        float r=length(vP);vec2 g=vP/vec2(1.9,1.25);g.x+=.5*mod(floor(g.y),2.);vec2 f=fract(g),e=min(f,1.-f)*vec2(1.9,1.25);float joint=smoothstep(.03,.075,min(e.x,e.y)),slab=h31(vec3(floor(g),3.));
        float broad=fbm(vec3(vP*.28,1.)),fine=fbm(vec3(vP*1.9,5.)),scar=texture2D(melt,vP/52.+.5).r;if(max(abs(vP.x),abs(vP.y))>25.9)scar=0.;
        float path=smoothstep(3.4,1.6,abs(vP.x)+fine)*step(vP.y,0.);
        float cover=broad*.95+fine*.5+(r-13.5)*.022+(1.-joint)*.16-path*.24;gS=smoothstep(.62,.84,cover)*(1.-smoothstep(.12,.5,scar+fine*.24-.12));
        vec3 stone=mix(vec3(.105,.115,.15),vec3(.215,.215,.245),slab)*(.72+.6*fine);stone*=mix(.42,1.,joint);stone=mix(stone,stone*vec3(.42,.34,.33),smoothstep(.45,1.,scar));
        vec3 snow=mix(vec3(.56,.66,.86),vec3(.85,.9,.98),smoothstep(.3,.7,fine));
        diffuseColor.rgb=mix(stone,snow,gS);gH=mix(joint*.05+fine*.06,.22+fine*.16+broad*.1,gS);
        gR=mix(mix(.42,.8,fine),.86,gS)-smoothstep(.1,.5,scar)*(1.-gS)*.16;
        gW=0.;for(int i=0;i<8;i++){float d=distance(vP,warm[i].xy);gW+=warm[i].z*exp(-d*d/(warm[i].w*warm[i].w));}`)
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=gR;')
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          {vec3 px=dFdx(vViewPosition),py=dFdy(vViewPosition);float hx=dFdx(gH),hy=dFdy(gH);vec3 r1=cross(py,normal),r2=cross(normal,px);float det=dot(px,r1);normal=normalize(abs(det)*normal-sign(det)*(hx*r1+hy*r2)*.9);}`)
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.42,.13)*gW*.62;float glint=step(.9965,h31(floor(vec3(vP*34.,1.))))*gS;totalEmissiveRadiance+=vec3(.7,.85,1.)*glint*pow(max(0.,sin(dot(normalize(vViewPosition),vec3(31.,17.,23.))*9.+h31(floor(vec3(vP*34.,2.)))*6.283)),12.)*1.6;`)
    }
    // Finely split, because fog depth is interpolated between corners.
    const g=new THREE.PlaneGeometry(180,180,60,60);g.rotateX(-Math.PI/2);this.floor=new THREE.Mesh(g,m);this.floor.receiveShadow=true;this.root.add(this.floor)
  }
  scar(x,z,r,n=140){
    const s=128/52,cx=(x+26)*s,cy=(z+26)*s,q=r*s
    for(let j=Math.max(0,Math.floor(cy-q));j<=Math.min(127,cy+q);j++)for(let i=Math.max(0,Math.floor(cx-q));i<=Math.min(127,cx+q);i++){const d=Math.hypot(i+.5-cx,j+.5-cy)/q;if(d<1)this.melt[j*128+i]=Math.min(255,this.melt[j*128+i]+n*(1-d*d))}
    this.dirty=true
  }
  breakables(){
    const kinds={};for(const o of this.level.solids)if(o.brk)(kinds[o.kind]??=[]).push(o)
    for(const [kind,list] of Object.entries(kinds)){
      const mesh=new THREE.InstancedMesh(PROPS[kind](),this.matte,list.length);mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;this.root.add(mesh)
      list.forEach((o,i)=>{this.o.position.set(o.x,0,o.z);this.o.rotation.set(0,kind==='stall'?(o.z>0?Math.PI:0):kind==='snowman'?Math.atan2(o.z,-o.x):o.id%2?0:Math.PI,0);this.o.scale.setScalar(1);this.o.updateMatrix();mesh.setMatrixAt(i,this.o.matrix);this.props.set(o.id,{mesh,i,o})})
    }
  }
  // Hides a prop that is gone. Returns it once so the view can throw splinters.
  break(id){const p=this.props.get(id);if(!p)return null;this.props.delete(id);this.o.scale.setScalar(0);this.o.updateMatrix();p.mesh.setMatrixAt(p.i,this.o.matrix);p.mesh.instanceMatrix.needsUpdate=true;return p.o}
  lanterns(){
    const strings=[[[-15,6.2,-14],[-9.2,6.6,-19.4],5],[[15,6.2,-14],[9.2,6.6,-19.4],5],[[-26.4,5,-8],[-26.4,5,24],9],[[26.4,5,-8],[26.4,5,24],9],[[-24,5,26.4],[24,5,26.4],13]],wires=[]
    for(const [a,b,n] of strings){const p0=new THREE.Vector3(...a),p1=new THREE.Vector3(...b),pts=[];for(let i=0;i<=n;i++){const t=i/n,p=p0.clone().lerp(p1,t);p.y-=Math.sin(t*Math.PI)*.9;pts.push(p);if(i&&i<n)this.lamps.push([p.x,p.y-.55,p.z,.95])}wires.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),n*2,.025,4))}
    const w=new THREE.Mesh(THREE.BufferGeometryUtils.mergeGeometries(wires),material('rubber'));wires.forEach(g=>g.dispose());this.root.add(w)
    const p=new Parts();p.add(ball(.4,16),'#ff2f14',{scale:[1,.82,1],tone:(q,i)=>(.75+.75*Math.pow(Math.abs(Math.cos(Math.atan2(q.getZ(i),q.getX(i))*5)),.5))*(1.25-Math.abs(q.getY(i))*1.5)}).add(cyl(.17,.17,.09,12),GOLD,{at:[0,.35,0]}).add(cyl(.17,.17,.09,12),GOLD,{at:[0,-.35,0]}).add(cyl(.05,.09,.4,6),'#ffb02e',{at:[0,-.6,0]})
    const m=new THREE.MeshBasicMaterial({vertexColors:true});this.own.push(m);this.bulbs=new THREE.InstancedMesh(p.build(),m,this.lamps.length);this.bulbs.frustumCulled=false;this.root.add(this.bulbs)
  }
  banners(){
    const list=[];for(const s of [-1,1]){for(const z of [-4,4,12,20])list.push([s*25.9,z,s>0?Math.PI:0]);for(const x of [13,22])list.push([s*x,25.9,Math.PI/2])}
    const g=new THREE.PlaneGeometry(1.15,4.2,4,12);g.translate(.62,0,0);const m=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.85});this.own.push(m)
    m.onBeforeCompile=sh=>{sh.uniforms.time=this.time;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float time;varying vec2 vB;').replace('#include <begin_vertex>','#include <begin_vertex>\nvB=vec2(position.x/1.15,position.y/4.2+.5);float w=sin(time*3.1+position.y*1.6+instanceMatrix[3].z)*.16+sin(time*5.3-position.y*2.7)*.06;transformed.z+=w*(position.x+.15);transformed.y=mix(2.1,transformed.y,smoothstep(5.,9.,distance(cameraPosition.xz,instanceMatrix[3].xz)));')
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vB;').replace('#include <color_fragment>','#include <color_fragment>\nvec2 q=abs(vB-.5)*2.;float rim=step(.8,q.x)+step(.93,q.y);float d=length((vB-vec2(.5,.5))*vec2(1.15,4.2));float sun=smoothstep(.36,.34,d)-smoothstep(.24,.22,d)+smoothstep(.12,.1,d);diffuseColor.rgb=mix(vec3(.55,.035,.03),vec3(.95,.6,.13),clamp(rim+sun,0.,1.));')}
    this.flags=new THREE.InstancedMesh(g,m,list.length);const poles=[];list.forEach(([x,z,a],i)=>{this.o.position.set(x,4.3,z);this.o.rotation.set(0,a,0);this.o.scale.setScalar(1);this.o.updateMatrix();this.flags.setMatrixAt(i,this.o.matrix);const c=cyl(.07,.09,6.8,8);c.translate(x,3.4,z);poles.push(c)});this.flags.frustumCulled=false;this.root.add(this.flags)
    const p=new THREE.Mesh(THREE.BufferGeometryUtils.mergeGeometries(poles),material('wood'));poles.forEach(c=>c.dispose());this.root.add(p)
  }
  update(t,gust){
    this.time.value=t;const o=this.o
    this.lamps.forEach(([x,y,z,s],i)=>{o.position.set(x,y,z);o.rotation.set(Math.sin(t*1.5+i)*.07,i,Math.sin(t*1.9+i*2.1)*(.08+gust*.12));o.scale.setScalar(this.cut&&z<-19.5&&Math.abs(x)<8?0:s);o.updateMatrix();this.bulbs.setMatrixAt(i,o.matrix)});this.bulbs.instanceMatrix.needsUpdate=true
    if(this.dirty&&(this.meltAt||0)<t){this.meltAt=t+.12;this.dirty=false;this.meltTex.needsUpdate=true}
  }
  dispose(){
    this.root.traverse(o=>{o.geometry?.dispose();if(o.isInstancedMesh)o.dispose()});this.lionGeo?.dispose();this.meltTex.dispose()
    for(const m of this.own){m.map?.dispose();m.dispose()}this.root.removeFromParent()
  }
}
