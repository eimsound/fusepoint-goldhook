// The shaft: a lantern gallery on top, the ore face in the middle, a flooded
// cavern below and side tunnels for wide screens. Static parts are two draw calls.
import * as THREE from '../../vendor/three.js'
import {RAIL} from '../mine.js'
import {S,wx,wy,clamp,mix,smooth,fbm,noise,slabs,rng} from './space.js'
import {Build,box,cyl,ball,ring,tube,lathe,boulder,crystal,mesh} from './build.js'
import {ROCK,WOOD,CLOTH,PAINT,STEEL,GOLD,GLOW} from './surface.js'
const {sin,cos,PI,hypot,abs,max,min}=Math
const TUNNELS=[{x:-205,y:455,rx:118,ry:88,z:-4.6},{x:1412,y:395,rx:120,ry:128,z:-5}]
const LAMPS=[60,420,780,1140],LAMP_Y=196
const lip=x=>174+noise(x*.013,3.5,4)*22

// Height of the rock at a rule-space position. Ore sits at depth zero, half sunk
// into a face that never comes further forward than its back half.
function rock(x,y){
  const X=x*S,Y=y*S,w=(fbm(X*.7,Y*.7,31,3)-.5)*.7
  const a=slabs(X*.5+w,Y*.86+w*.6+X*.07,11),b=slabs(X*1.55+w,Y*2.3,23),c=fbm(X*.33,Y*.33,5)
  const crack=1-smooth(0,.1,a.edge),big=(a.v-.5)*.62+(b.v-.5)*.2-.26*crack+(c-.5)*.7
  let z=min(-.3,-.66+big)
  for(const s of [smooth(1222,1300,x),smooth(-22,-100,x)])z+=s*(1.15+big*1.1)
  const back=-6.2+(fbm(X*.2,Y*.24,9)-.5)*3.4+big*1.5
  for(const t of TUNNELS){const d=hypot((x-t.x)/t.rx,(y-t.y)/t.ry)+(c-.5)*.5+big*.12;z=mix(t.z+big,z,smooth(.78,1.02,d))}
  z=mix(back,z,smooth(lip(x)-7,lip(x)+5,y))
  const roof=-64+fbm(X*.5,2.5,44)*62-34+34*smooth(500,900,abs(x-600));z=mix(-1.1+big*1.6,z,smooth(roof-34,roof+12,y))
  const sill=716+noise(x*.017,8.5,6)*26;z=mix(z,-5.2+big*1.4,smooth(sill-4,sill+20,y))
  return mix(z,2.2+big*1.5,smooth(838,985,y+noise(x*.01,1.5,8)*40))
}
function wall(surfaces,step){
  const W=54,top=-330,H=(1130-top)*S,nx=Math.round(W/step),ny=Math.round(H/step),n=(nx+1)*(ny+1)
  const z=new Float32Array(n),pos=new Float32Array(n*3),col=new Float32Array(n*3),surf=new Uint8Array(n*4),idx=new Uint32Array(nx*ny*6)
  for(let j=0,i=0;j<=ny;j++)for(let k=0;k<=nx;k++,i++){
    const x=600+(k/nx-.5)*W/S,y=top+j/ny*H/S;z[i]=rock(x,y);pos.set([wx(x),wy(y),z[i]],i*3)
  }
  const at=(k,j)=>z[clamp(j,0,ny)*(nx+1)+clamp(k,0,nx)]
  for(let j=0,i=0;j<=ny;j++)for(let k=0;k<=nx;k++,i++){
    let o=0;for(const r of [1,3,6])for(const [a,b] of [[r,0],[-r,0],[0,r],[0,-r]])o+=clamp((at(k+a,j+b)-z[i])*(r===6?.09:.16)/r*2.4,-.05,.3)
    const y=top+j/ny*H/S,ao=clamp(1.04-o*.75,.16,1.12),deep=smooth(200,760,y)
    // Warm near the lanterns, cooler and darker towards the water.
    col.set([ao*mix(1.12,.72,deep),ao*mix(1.02,.78,deep),ao*mix(.94,.95,deep)],i*3)
    surf.set([235,clamp(.35+deep*.75)*255,0,ROCK],i*4)
  }
  for(let j=0,q=0;j<ny;j++)for(let k=0;k<nx;k++){const a=j*(nx+1)+k,b=a+1,c=a+nx+1,d=c+1;idx.set((j+k)%2?[a,c,b,b,c,d]:[a,c,d,a,d,b],q);q+=6}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('loc',new THREE.BufferAttribute(pos.slice(),3));g.setAttribute('color',new THREE.BufferAttribute(col,3))
  g.setAttribute('surf',new THREE.BufferAttribute(surf,4,true));g.setIndex(new THREE.BufferAttribute(idx,1));g.computeVertexNormals()
  const m=mesh(g,surfaces.solid({strata:true}));m.castShadow=false;return m
}
const TIMBER=['#7a5233','#6b472c','#865b38'],IRON='#5f666c',RUST='#6e5443',RED='#b5241c'
const under=(x,y,z)=>.62+.38*clamp(y*2+.6)
function bolt(b,x,y,z,r=.035){b.add(cyl(r,r*1.1,.04,6),{at:[x,y,z],rot:[PI/2,0,0],color:'#8b8f92',kind:STEEL,metal:.9,rough:.45})}
function bridge(b){
  const y=wy(RAIL)-.12,X0=-21,X1=21
  for(let x=X0,i=0;x<X1;x+=.62,i++)b.add(box(.56,.1,2.9,.02),{at:[x+.3,y-.05,-.82],rot:[0,(b.r()-.5)*.03,(b.r()-.5)*.02],color:TIMBER[i%3],kind:WOOD})
  for(let x=X0;x<X1;x+=6)b.add(box(5.98,.24,.17,.03),{at:[x+3,y-.2,.62],color:'#6d4a2f',kind:WOOD,shade:under}).add(box(6,.045,.24,.01,1),{at:[x+3,y-.335,.62],color:IRON,kind:STEEL,metal:.85,rough:.4}).add(box(5.98,.26,.2,.03),{at:[x+3,y-.24,-1.6],color:TIMBER[1],kind:WOOD})
  for(const z of [.3,-.42,-1.15,-1.8])b.add(box(42,.05,.08,.012,1),{at:[0,y+.09,z],color:'#9aa0a3',kind:STEEL,metal:.95,rough:.28}).add(box(42,.06,.035,0),{at:[0,y+.04,z],color:RUST,kind:STEEL,metal:.7,rough:.6})
  for(let x=-600;x<=1800;x+=120){
    const X=wx(x);b.add(box(.2,.36,.06,.015),{at:[X,y-.21,.73],color:IRON,kind:STEEL,metal:.8,rough:.45});for(const k of [-.1,.1])bolt(b,X+.05,y-.21+k,.77),bolt(b,X-.05,y-.21+k,.77)
    if((x/120)%2)for(const s of [-1,1])b.add(box(.15,1.5,.15,.02),{at:[X+s*.5,y-.76,-.25],rot:[.42,0,s*.72],color:TIMBER[2],kind:WOOD,shade:()=>.75})
  }
  // Buffers at both ends keep the carts inside x = 65 … 1135.
  for(const [x,s] of [[4,1],[1196,-1]]){
    b.add(box(.2,1.15,.5,.03),{at:[wx(x),y+.52,.05],color:TIMBER[0],kind:WOOD}).add(box(.14,1.3,.14,.02),{at:[wx(x)-s*.42,y+.5,.05],rot:[0,0,-s*.7],color:TIMBER[1],kind:WOOD})
    b.add(cyl(.17,.17,.16,16),{at:[wx(x)+s*.17,y+.5,.05],rot:[0,0,PI/2],color:RED,kind:PAINT,rough:.45});for(const k of [0,1,2])b.add(box(.21,.09,.51,.01),{at:[wx(x),y+.14+k*.32,.05],color:k%2?'#e8dcc3':RED,kind:PAINT,rough:.5})
  }
}
function banner(b,x,y,z,h=1.25){
  b.add(box(.26,h,.03,.012),{at:[x,y,z],color:RED,kind:CLOTH});for(const s of [-1,1])b.add(box(.29,.035,.045,.01),{at:[x,y+s*h/2,z],color:'#e0a53d',kind:GOLD,metal:1,rough:.3})
  // Brush strokes: enough to read as calligraphy, never as a real word.
  for(let i=0;i<4;i++){const c=y+h*(.36-i*.24);for(let k=0;k<4;k++)b.add(box(k%2?.03:.05+b.r()*.09,k%2?.07+b.r()*.07:.024,.012,0),{at:[x+(b.r()-.5)*.09,c+(b.r()-.5)*.11,z+.022],rot:[0,0,(b.r()-.5)*.4],color:'#f2c65c',kind:GOLD,metal:.8,rough:.35})}
}
function gallery(b){
  const floor=wy(172)
  for(let x=-900,i=0;x<=2100;x+=300,i++){
    const X=wx(x),z=-3.1,h=5.1
    for(const s of [-1,1]){b.add(cyl(.15,.19,h,9),{at:[X+s*.42,floor+h/2-.2,z+s*.12],rot:[0,b.r()*3,s*.03],color:TIMBER[(i+s+3)%3],kind:WOOD});for(const k of [.7,2.3])b.add(ring(.19,.028,14,5),{at:[X+s*.42,floor+k,z+s*.12],rot:[PI/2,0,0],color:RUST,kind:STEEL,metal:.7,rough:.6})}
    b.add(box(6.2,.36,.4,.05),{at:[X+3,floor+4.6+(b.r()-.5)*.1,z],rot:[0,0,(b.r()-.5)*.03],color:TIMBER[i%3],kind:WOOD})
    for(const s of [-1,1])b.add(box(.18,1.5,.2,.03),{at:[X+s*1,floor+3.95,z],rot:[0,0,s*.8],color:TIMBER[(i+1)%3],kind:WOOD})
    banner(b,X-.42,floor+2.6,z+.13)
    b.add(boulder(60+i,18,{x:.5+b.r()*.5,y:.4+b.r()*.3,z:.5}),{at:[X+1.6+b.r()*2,floor+.1,z-.6],color:'#4d443f',kind:ROCK,rough:.9})
    if(i%2)crate(b,X+2.2,floor+.32,-3.2,.62)
    else barrel(b,X+2,floor+.42,-3.3)
  }
}
function crate(b,x,y,z,s=.6,tnt=false){
  b.push([x,y,z],[0,(b.r()-.5)*.6,0],s)
  b.add(box(1,1,1,.02),{color:tnt?'#8c2a1e':TIMBER[2],kind:tnt?PAINT:WOOD,rough:.7})
  for(const s2 of [-1,1]){b.add(box(1.08,.14,1.08,.02),{at:[0,s2*.46,0],color:TIMBER[0],kind:WOOD});for(const t of [-1,1])b.add(box(.14,1.06,.14,.02),{at:[s2*.48,0,t*.48],color:TIMBER[1],kind:WOOD})}
  if(tnt)for(let i=0;i<7;i++){b.add(cyl(.11,.11,.7,9),{at:[-.3+(i%4)*.2,.68+b.r()*.06,(i>3?-.2:.12)],rot:[(b.r()-.5)*.2,0,(b.r()-.5)*.3],color:'#c93425',kind:PAINT,rough:.55});b.add(tube([[0,0,0],[.03,.14,0],[.12,.22,.03]],.018,6,4),{at:[-.3+(i%4)*.2,1.02,(i>3?-.2:.12)],color:'#d8c8a2',kind:CLOTH})}
  b.pop()
}
function barrel(b,x,y,z,s=1){
  b.push([x,y,z],[0,b.r()*3,0],s).add(lathe([[0,-.42],[.26,-.42],[.33,-.15],[.34,.1],[.27,.42],[0,.42]],16),{color:TIMBER[1],kind:WOOD})
  for(const k of [-.27,.2])b.add(ring(.335,.022,18,5),{at:[0,k,0],rot:[PI/2,0,0],color:RUST,kind:STEEL,metal:.8,rough:.5});b.pop()
}
function gemCluster(b,x,y,z,s,color,rot=0){
  b.push([x,y,z],[0,0,rot],s);for(let i=0;i<7;i++){const a=(i/6-.5)*1.9,h=(1-abs(a)*.42)*(.7+b.r()*.6);b.add(crystal(.12+b.r()*.09,h,6,0),{at:[a*.32,0,(b.r()-.5)*.3],rot:[(b.r()-.3)*.5,b.r()*3,-a*.62],color,rough:.1})}
  b.pop()
}
function mineCart(b,x,y,z,s=1){
  b.push([x,y,z],[0,.28,0],s)
  const tub=new THREE.CylinderGeometry(.86,.62,.72,4,1).toNonIndexed();tub.computeVertexNormals();b.add(tub,{at:[0,.62,0],rot:[0,PI/4,0],scale:[1.15,1,.78],color:'#57626a',kind:PAINT,metal:.5,rough:.5}).add(box(1.5,.1,1.02,.03),{at:[0,.97,0],color:RUST,kind:STEEL,metal:.7,rough:.5})
  for(const a of [-.45,.45])for(const c of [-.38,.38])b.add(cyl(.18,.18,.1,16),{at:[a,.18,c],rot:[PI/2,0,0],color:'#4a4e52',kind:STEEL,metal:.8,rough:.4})
  for(let i=0;i<9;i++)b.add(boulder(90+i,14,{soft:.25}),{at:[(b.r()-.5)*.95,1+b.r()*.14,(b.r()-.5)*.5],scale:.16+b.r()*.12,color:'#f0b243',kind:GOLD,metal:1,rough:.22})
  b.pop()
}
// An older, unluckier miner. He kept his helmet.
function skeleton(b,x,y,z){
  const bone={color:'#cdbf9f',kind:ROCK,rough:.8};b.push([x,y,z],[0,-.5,0],1.05)
  b.add(ball(.2,14),{at:[0,1.02,.05],scale:[1,1.05,1],...bone}).add(box(.2,.1,.2,.03),{at:[0,.84,.12],rot:[.25,0,0],...bone});for(const s of [-1,1])b.add(ball(.06,8),{at:[s*.08,1.02,.22],color:'#120d0a',rough:1})
  b.add(lathe([[0,.2],[.12,.18],[.21,.08],[.235,0],[.3,-.02],[.3,-.04],[0,-.04]],18),{at:[.02,1.12,.03],rot:[-.1,0,-.22],color:'#d99a1f',kind:PAINT,rough:.4})
  for(let i=0;i<4;i++)b.add(ring(.17-i*.012,.022,14,5),{at:[0,.7-i*.09,0],rot:[PI/2-.2,0,0],scale:[1,.75,1],...bone});b.add(cyl(.03,.03,.5,7),{at:[0,.55,-.1],...bone})
  for(const s of [-1,1])b.add(tube([[s*.2,.72,0],[s*.34,.5,.12],[s*.22,.36,.34]],.026,8,5),bone).add(tube([[s*.1,.3,0],[s*.22,.34,.42],[s*.26,.04,.62]],.034,8,5),bone)
  b.pop()
}
// A dragon sleeps in the rock face, too dull to be mistaken for treasure.
function dragon(b){
  const c={color:'#63564a',kind:ROCK,rough:.95},spine=t=>[wx(180+t*820),wy(520-sin(t*6.6)*62-t*20)]
  for(let i=0;i<46;i++){
    const t=i/45,[x,y]=spine(t),[u,v]=spine(t+.01),a=Math.atan2(v-y,u-x),s=.11+.14*sin(min(1,t*1.15)*PI)
    b.add(boulder(200+i,12,{x:1.1,y:.8,z:.7,soft:.4}),{at:[x,y,-.52],rot:[0,0,a],scale:s,...c})
    b.add(crystal(s*.35,s*1.7,4,s*.3),{at:[x,y+s*.5,-.56],rot:[0,0,a-.25],...c})
    if(t>.2&&t<.82&&i%2)for(const k of [-1,1])b.add(tube([[0,0,0],[.12*k,-.32,.05],[.02,-.7*sin((t-.12)*3.6),-.04]],.034,7,5),{at:[x+k*.05,y-s*.4,-.52],rot:[0,0,a*.6],...c})
  }
  const [x,y]=spine(1);b.push([x+.25,y+.05,-.5],[0,0,-.12]).add(boulder(301,24,{x:.52,y:.3,z:.22,soft:.35}),c).add(boulder(302,16,{x:.4,y:.12,z:.18,soft:.3}),{at:[.42,-.24,0],rot:[0,0,-.3],...c})
  for(const k of [0,1])b.add(tube([[-.2,.18,k*.12],[-.55,.5,k*.1],[-1,.52,0]],.045-k*.01,8,5),{at:[k*.12,0,0],...c});for(let i=0;i<5;i++)b.add(crystal(.03,.13,4),{at:[.3+i*.09,-.12,.12],rot:[PI,0,0],...c});b.pop()
}
function teeth(b,y,count,seed,{from=-700,to=1900,up=false,z=-1.2,size=1,avoid}={}){
  const r=rng(seed);for(let i=0;i<count;i++){
    const x=from+(to-from)*(i+r()*.8)/count;if(avoid?.(x))continue
    const h=(.35+r()*r()*1.5)*size;b.add(crystal((.1+r()*.12)*size,h,7,(r()-.5)*.1,.75,.55),{at:[wx(x),wy(typeof y==='function'?y(x):y),z+(r()-.5)*.6],rot:[up?0:PI,r()*3,0],color:'#5d5450',kind:ROCK,rough:.4})
  }
}
function props(surfaces,low){
  const b=new Build(19),gems=new Build(20);bridge(b);gallery(b);dragon(b)
  teeth(b,-118,low?20:44,3,{size:1.5,z:-1});teeth(b,x=>724+noise(x*.017,8.5,6)*20,low?24:52,7,{z:-.75,size:.75});teeth(b,880,22,9,{up:true,z:-3.4,size:1.2})
  // Side tunnels, seen on wide screens only.
  const [L,R]=TUNNELS;mineCart(b,wx(L.x+22),wy(L.y+82),-1.7);for(const z of [-2.1,-1.3])b.add(box(5,.06,.06,0),{at:[wx(L.x)-.4,wy(L.y+84),z],color:'#8a8f92',kind:STEEL,metal:.9,rough:.35})
  for(const s of [-1,1])b.add(box(.3,3.4,.34,.04),{at:[wx(L.x+s*100),wy(L.y+4),-.5],rot:[0,0,s*.05],color:TIMBER[1],kind:WOOD});b.add(box(4.6,.36,.38,.05),{at:[wx(L.x),wy(L.y-82),-.45],rot:[0,0,.03],color:TIMBER[2],kind:WOOD})
  gemCluster(gems,wx(R.x-20),wy(R.y+112),-2.4,1.9,'#2fb7c9');gemCluster(gems,wx(R.x+62),wy(R.y+104),-2.1,1.1,'#6a5cf0',-.2);gemCluster(gems,wx(R.x-84),wy(R.y+92),-1.9,1,'#2a8fd6',.3);gemCluster(gems,wx(R.x+20),wy(R.y-116),-2.4,1.3,'#38c7b2',PI)
  crate(b,wx(-70),wy(772),-2.4,.7,true);crate(b,wx(560),wy(850),-1.6,.62,true);crate(b,wx(598),wy(856),-1.3,.5);barrel(b,wx(515),wy(853),-1.6);barrel(b,wx(1010),wy(842),-2)
  mineCart(b,wx(785),wy(868),-1.5,1.05);skeleton(b,wx(330),wy(872),-1.3);mineCart(b,wx(-250),wy(864),-1.6,1);skeleton(b,wx(1290),wy(866),-1.4)
  for(const [x,y,s,c,r] of [[210,866,1.2,'#2a8fd6',0],[930,862,1.4,'#2fb7c9',.1],[440,730,.8,'#2a8fd6',PI],[1120,868,1.1,'#6a5cf0',-.1],[60,860,1,'#2fb7c9',.1],[690,736,.7,'#38c7b2',PI+.1]])gemCluster(gems,wx(x),wy(y),-2.9,s,c,r)
  // Ladder and service pipes at the edges of the face.
  for(const x of [-28,-6])b.add(cyl(.035,.045,10.6,7),{at:[wx(x),wy(440),-.02],color:TIMBER[0],kind:WOOD});for(let y=190;y<700;y+=26)b.add(cyl(.028,.028,.5,6),{at:[wx(-17),wy(y),0],rot:[0,0,PI/2+(b.r()-.5)*.1],color:TIMBER[2],kind:WOOD})
  for(const [x,r,c] of [[1212,.085,'#7d5a45'],[1226,.05,'#4f6a68']]){b.add(cyl(r,r,11,12),{at:[wx(x),wy(440),-.05],color:c,kind:STEEL,metal:.7,rough:.4});for(let y=220;y<700;y+=120)b.add(cyl(r*1.4,r*1.4,.09,12),{at:[wx(x),wy(y),-.05],color:c,kind:STEEL,metal:.8,rough:.4}).add(box(.34,.06,.12,.01),{at:[wx(x),wy(y+16),-.1],color:IRON,kind:STEEL,metal:.8,rough:.5})}
  b.add(ring(.2,.03,20,6),{at:[wx(1212),wy(330),.1],color:RED,kind:PAINT,rough:.4}).add(box(.36,.03,.03,0),{at:[wx(1212),wy(330),.1],color:RED,kind:PAINT}).add(box(.03,.36,.03,0),{at:[wx(1212),wy(330),.1],color:RED,kind:PAINT})
  // Loose cables between lamp posts.
  for(let x=-600;x<1800;x+=120)for(let k=0;k<2;k++)b.add(tube([[wx(x),wy(150),.5-k*.9],[wx(x+60),wy(150)-.26-b.r()*.24,.52-k*.9],[wx(x+120),wy(150),.5-k*.9]],.018,10,5),{color:'#17181a',rough:.6})
  return [mesh(b.geometry(),surfaces.solid()),mesh(gems.geometry(),surfaces.gem())]
}
function lampShape(){
  const b=new Build(3);b.add(cyl(.012,.012,.62,5),{at:[0,.62,0],color:'#1c1d1f',kind:STEEL,metal:.8,rough:.5})
  b.add(lathe([[.03,.32],[.09,.3],[.2,.17],[.235,.1],[.225,.1],[.1,.2],[.0,.22]],18),{color:'#8a5a22',kind:PAINT,metal:.5,rough:.4}).add(ball(.115,14),{at:[0,.05,0],color:'#ffcf80',kind:GLOW,glow:.62})
  for(let i=0;i<6;i++){const a=i*PI/3;b.add(tube([[cos(a)*.18,.13,sin(a)*.18],[cos(a)*.19,-.02,sin(a)*.19],[cos(a)*.07,-.15,sin(a)*.07]],.011,6,4),{color:'#2b2d30',kind:STEEL,metal:.9,rough:.4})}
  b.add(ring(.19,.012,16,5),{at:[0,0,0],rot:[PI/2,0,0],color:'#2b2d30',kind:STEEL,metal:.9,rough:.4});return b.geometry()
}
function lanternShape(){
  const b=new Build(4);b.add(cyl(.01,.01,.5,4),{at:[0,.62,0],color:'#2a1512'})
  b.add(new THREE.SphereGeometry(.34,20,12),{scale:[1,.8,1],color:'#ff2d18',kind:GLOW,glow:.085,shade:(x,y,z)=>(.62+.5*abs(cos(Math.atan2(z,x)*5)))*(1.15-abs(y)*1.6)})
  for(const s of [-1,1])b.add(cyl(.15,.15,.07,14),{at:[0,s*.27,0],color:'#e8b04a',kind:GOLD,metal:1,rough:.3});for(let i=0;i<5;i++)b.add(cyl(.008,.012,.3,4),{at:[(i-2)*.03,-.45,0],color:'#e2392b',kind:CLOTH});return b.geometry()
}
const WATER={vertexShader:`varying vec3 w;varying float vFog;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;vec4 m=viewMatrix*p;gl_Position=projectionMatrix*m;vFog=-m.z;}`,
  fragmentShader:`uniform sampler2D tSheet;uniform float uTime;uniform vec3 uLamp;varying vec3 w;varying float vFog;
  void main(){vec2 u=w.xz*vec2(.16,.34);float t=uTime*.035;float a=texture2D(tSheet,u+vec2(t,t*.4)).b,b=texture2D(tSheet,u*1.7-vec2(t*.7,t)).a;
    float r=(a-.5)*.55+(b-.5)*.9,x=w.x+r*2.6;vec3 c=mix(vec3(.006,.016,.026),vec3(.016,.04,.052),smoothstep(-5.,1.,w.z));
    float lamps=0.;for(int i=0;i<4;i++){float d=abs(x-(-10.8+float(i)*7.2));lamps+=exp(-d*d*5.)*.9+exp(-d*1.4)*.22;}
    c+=uLamp*lamps*smoothstep(.36,.62,a*.6+b*.5);float d=length(fract(w.xz*vec2(.23,.4)+.5)-.5),k=fract(uTime*.35+floor(w.x*.23+.5)*.37);
    c+=vec3(.10,.17,.2)*smoothstep(.02,0.,abs(d-k*.42))*(1.-k);gl_FragColor=vec4(c,.93);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`}
const SHAFT={vertexShader:'attribute float glow;varying vec2 u;varying float g;varying vec3 w;void main(){u=uv;g=glow;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader:`uniform sampler2D tSheet;uniform float uTime,uPower;uniform vec3 uLamp;varying vec2 u;varying float g;varying vec3 w;
  void main(){float e=smoothstep(0.,.42,u.x)*smoothstep(1.,.58,u.x),n=texture2D(tSheet,vec2(w.x*.07+uTime*.006,w.y*.03-uTime*.01)).a;
    vec3 c=g<0.?vec3(.62,.78,1.)*-g:uLamp*g;gl_FragColor=vec4(c*e*e*pow(u.y,1.4)*(.35+1.3*n)*uPower,1.);}`}
function beams(){
  const pos=[],uv=[],glow=[],idx=[];let n=0
  // Each quad runs from the lamp (uv.y = 1) to where the light dies out.
  const add=(x,y,z,a,len,w0,w1,g)=>{const dx=sin(a),dy=-cos(a),px=-dy,py=dx;for(const [s,t] of [[-1,1],[1,1],[-1,0],[1,0]]){const w=t?w0:w1,l=t?0:len;pos.push(x+dx*l+px*w*s,y+dy*l+py*w*s,z);uv.push((s+1)/2,t);glow.push(g)}idx.push(n,n+2,n+1,n+1,n+2,n+3);n+=4}
  for(const x of LAMPS)for(const [a,g] of [[0,.2],[-.24,.1],[.26,.1]])add(wx(x),wy(LAMP_Y)+.05,.1,a,7.5,.14,2.1,g)
  for(const [x,a,w,g] of [[-240,.42,1.5,.24],[150,.46,.9,.17],[330,.44,.5,.12],[900,.4,1.2,.14],[1500,.34,1.6,.2]])add(wx(x),wy(-300),-3.8,a,15,w,w*2.3,-g)
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('glow',new THREE.Float32BufferAttribute(glow,1));g.setIndex(idx);return g
}
// Dust and drips live entirely in the vertex shader.
const MOTES={vertexShader:`attribute vec4 seed;uniform float uTime,uPx;varying float a;varying float drip;
  void main(){vec3 p=position;drip=step(.9,seed.w);
    if(drip>.5){float t=fract(uTime*(.16+seed.x*.1)+seed.y);p.y-=min(t*t*34.,16.);a=t<.7?.55:0.;}
    else{p.x+=sin(uTime*.3*(.4+seed.x)+seed.y*6.3)*.6;p.y+=mod(seed.z*20.-uTime*(.05+seed.x*.16),20.)-10.;a=(.25+.75*seed.x)*(.55+.45*sin(uTime*1.3+seed.y*40.));}
    vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=max(1.,(drip>.5?.12:.028+seed.x*.05)*uPx/-m.z);}`,
  fragmentShader:`uniform vec3 uLamp;varying float a;varying float drip;void main(){vec2 p=gl_PointCoord-.5;float d=drip>.5?length(p*vec2(5.,1.))*2.:length(p)*2.;gl_FragColor=vec4(mix(uLamp*.5,vec3(.4,.55,.65),drip)*a*smoothstep(1.,.1,d),1.);}`}

export class Cave{
  constructor(scene,surfaces,{low=false,lite=low,lights=4}={}){
    this.group=new THREE.Group();scene.add(this.group);this.lampColor=new THREE.Color('#ffc27a')
    const own={tSheet:{value:surfaces.sheet.texture},uTime:surfaces.time,uLamp:{value:this.lampColor},uPower:{value:1},uPx:{value:900}};this.uniforms=own
    const shader=(s,o)=>new THREE.ShaderMaterial({...s,uniforms:own,transparent:true,depthWrite:false,...o})
    this.wall=wall(surfaces,low?.28:lite?.22:.17);this.props=props(surfaces,low)
    this.water=new THREE.Mesh(new THREE.PlaneGeometry(54,9),shader(WATER));this.water.rotation.x=-PI/2;this.water.position.set(0,wy(896),-1.4)
    this.beams=new THREE.Mesh(beams(),shader(SHAFT,{blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));this.beams.renderOrder=6
    const r=rng(77),n=low?120:300,at=new Float32Array(n*3),seed=new Float32Array(n*4)
    for(let i=0;i<n;i++){const s=[r(),r(),r(),r()];seed.set(s,i*4);at.set(s[3]>.9?[wx(-300+1800*r()),wy(-60),-1-r()*3]:[(r()-.5)*42,(r()-.5)*6,-3+r()*8],i*3)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(at,3));g.setAttribute('seed',new THREE.BufferAttribute(seed,4))
    this.motes=new THREE.Points(g,shader(MOTES,{blending:THREE.AdditiveBlending}));this.motes.frustumCulled=false;this.motes.renderOrder=7
    this.lamps=new THREE.InstancedMesh(lampShape(),surfaces.solid(),6);this.lanterns=new THREE.InstancedMesh(lanternShape(),surfaces.solid(),20)
    for(const m of [this.lamps,this.lanterns])m.frustumCulled=false
    this.lampAt=[...LAMPS.map(x=>[wx(x),wy(150),.12]),[wx(TUNNELS[0].x-20),wy(TUNNELS[0].y-70),-1.6],[wx(690),wy(752),-2.6]]
    this.lanternAt=Array.from({length:20},(_,i)=>{const k=i%5;return [wx(-600+Math.floor(i/5)*600+k*150-(k===0?-40:0)),wy(-4+(k%2)*-20)+.55,-2.55-(i%3)*.12]})
    this.lights=LAMPS.slice(0,lights).map((x,i)=>{const l=new THREE.PointLight('#ffb46a',0,13,1.7);l.position.set(wx(lights<4?240+i*720:x),wy(LAMP_Y+34),2.1);this.group.add(l);return l})
    this.power=lights<4?78:50;this.group.add(this.wall,...this.props,this.water,this.beams,this.motes,this.lamps,this.lanterns)
    this.o=new THREE.Object3D();this.gust=0;this.update(0,0)
  }
  update(t,dt){
    this.gust=max(0,this.gust-dt*.8);const o=this.o,hang=(m,list,len,amp)=>{list.forEach((p,i)=>{const a=sin(t*(1.1+i%3*.13)+i*1.9)*(amp+this.gust*.35);o.position.set(p[0],p[1],p[2]);o.rotation.set(sin(t*.9+i)*amp*.6,i,0);o.rotation.z=a;o.updateMatrix();o.matrix.multiply(DOWN.makeTranslation(0,-len,0));m.setMatrixAt(i,o.matrix)});m.instanceMatrix.needsUpdate=true}
    hang(this.lamps,this.lampAt,.93,.05);hang(this.lanterns,this.lanternAt,.87,.045)
    this.lights.forEach((l,i)=>{l.intensity=this.power*(.94+.06*sin(t*9.1+i*2)*sin(t*3.7+i)-this.gust*.25*(sin(t*31+i)>0?1:0))})
  }
  cheapen(){this.lights=this.lights.filter((l,i)=>{if(i%2)l.removeFromParent();else l.position.x=wx(240+i*360);return !(i%2)});this.power=78}
  dispose(){this.group.traverse(o=>{o.geometry?.dispose();if(o.isInstancedMesh)o.dispose()});for(const m of [this.water,this.beams,this.motes])m.material.dispose();this.group.removeFromParent()}
}
const DOWN=new THREE.Matrix4()
