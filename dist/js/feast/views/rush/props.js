// Station furniture. Every maker writes into a Batch or World through a local frame.
import * as THREE from '../../../../vendor/three.js'
import {S,Batch,box,soft,tube,orb,ring,lathe,place,tint} from './surface.js'

export const frame=(target,at={})=>{
  const base=at.isMatrix4?at.clone():place(at).clone(),z=base.elements[14]
  return (geo,local,st,o)=>target.put(geo,base.clone().multiply(place(local)),st,{z,...o})
}
const memo=new Map(),once=(key,make)=>{if(!memo.has(key))memo.set(key,make());return memo.get(key)}
export const bowlGeo=()=>once('bowl',()=>lathe([[.36,0],[.4,.07],[.52,.1],[.78,.3],[.94,.62],[1,.95],[1.03,.98],[.97,.98],[.88,.62],[.7,.34],[.4,.2],[0,.18]],36))
export const bunGeo=()=>once('bun',()=>{
  const g=new THREE.SphereGeometry(1,40,24),p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x),top=Math.max(0,y),fold=1+Math.sin(a*14+top*5)*.075*top**.7*Math.hypot(x,z)
    p.setXYZ(i,x*fold*1.06,y*.8+(top>.92?(top-.92)*2.2:0)-Math.max(0,-y-.55)*-.4,z*fold*1.06)
  }
  g.computeVertexNormals();return g
})
export const coneGeo=n=>once('cone'+n,()=>new THREE.ConeGeometry(1,1,n))

export function lampPost(W,x,y,z,side=1){
  const f=frame(W,{x,y,z,ry:side>0?Math.PI:0})
  f(tube(.17,.22,.5,10),{y:.25},S.dark);f(tube(.06,.09,4.7,8),{y:2.6},S.dark);f(tube(.035,.035,1.5,6),{x:.55,y:4.7,rz:Math.PI/2},S.dark);f(ring(.3,.03,6,14),{x:.35,y:4.4},S.dark)
  f(tube(.3,.12,.18,12),{x:1.15,y:4.62},S.dark);f(orb(.22,14,10),{x:1.15,y:4.42},S.bulb)
  f(soft(.05,1.5,.62,.02),{x:.36,y:3.2},S.red);f(soft(.055,1.3,.46,.02),{x:.362,y:3.2},tint(S.gold,'#e8b04a',{m:.3}))
  W.lamp(x+(side>0?-1.15:1.15),y+4.3,z,'#ffb45e',1.25,11.5)
}
export function lanternString(W,z,x0,x1,y,n=7){
  for(let i=0;i<n;i++){
    const k=(i+.5)/n,x=x0+(x1-x0)*k,drop=Math.sin(k*Math.PI)*1.7,f=frame(W,{x,y:y-drop,z,s:i%2?1:.86})
    f(orb(.46,14,10),{sy:.82},S.lantern);f(tube(.2,.2,.1,10),{y:.38},S.gold);f(tube(.2,.2,.1,10),{y:-.38},S.gold);f(tube(.05,.02,.5,6),{y:-.7},S.gold)
  }
  for(let i=0;i<n*2;i++){
    const a=i/(n*2),b=(i+1)/(n*2),at=k=>[x0+(x1-x0)*k,y+.45-Math.sin(k*Math.PI)*1.7],[ax,ay]=at(a),[bx,by]=at(b)
    W.put(tube(.022,.022,1,4),{x:(ax+bx)/2,y:(ay+by)/2,z,sy:Math.hypot(bx-ax,by-ay),rz:Math.atan2(by-ay,bx-ax)-Math.PI/2},S.dark)
  }
  W.lamp((x0+x1)/2,y-1.5,z,'#ff5a35',.5,11)
}
export function suitcase(f,color,o){
  f(soft(1,.4,.66,.09,3),{y:.33},tint(S.white,color,{r:.38}),o)
  for(const x of [-.3,0,.3])f(soft(.05,.43,.68,.02),{x,y:.33},tint(S.white,color,{r:.55}),{...o,shade:()=>.68})
  f(soft(1.02,.045,.68,.02),{y:.33},S.steel)
  for(const [x,z] of [[-.4,.25],[-.4,-.25],[.4,.25],[.4,-.25]]){f(soft(.12,.1,.09,.03),{x,y:.13,z},S.dark);f(tube(.075,.075,.06,12),{x,y:.075,z,rx:Math.PI/2},S.rubber)}
}
export function luggagePile(W,x,y,z,seed=0,ry=0){
  const f=frame(W,{x,y,z,ry}),rnd=k=>{const v=Math.sin((seed+k)*91.7)*4375.5;return v-Math.floor(v)}
  const hues=['#c5362b','#2f6fb0','#e6a233','#3b8c65','#7a4aa8','#c9517f','#d9d2c4','#4a4f5c']
  const hard=(a,b,c,w,h,d,k)=>{const col=hues[Math.floor(rnd(k)*hues.length)];f(soft(w,h,d,.1,2),{x:a,y:b+h/2,z:c,ry:(rnd(k+9)-.5)*.5},tint(S.white,col,{r:.4,snow:.45}));f(soft(w+.02,.05,d+.02,.02),{x:a,y:b+h/2,z:c,ry:(rnd(k+9)-.5)*.5},S.steel)}
  const sack=(a,b,c,w,h,d,k)=>f(soft(w,h,d,.2,3),{x:a,y:b+h/2,z:c,ry:(rnd(k+4)-.5)*.6},S.plaid)
  sack(-.9,0,0,1.3,.9,1,1);hard(.45,0,.1,1.2,.7,.9,2);sack(1.6,0,-.2,1.1,.75,.9,3);hard(-.5,.9,0,1,.5,.75,4);sack(.6,.7,0,1.2,.7,.85,5);hard(.1,1.4,0,.9,.45,.65,6);hard(1.5,.75,-.1,.8,.6,.7,7)
  f(orb(.26,14,10),{x:.1,y:2.08},tint(S.lacquer,'#d8552e'));f(tube(.12,.03,.18,8),{x:.1,y:2.36},S.gold)
}
export function cart(W,x,y,z,w=2.5,h=1.5,d=1.5){
  const f=frame(W,{x,y,z})
  f(soft(w,.95,d,.06),{y:.72},S.wood);f(soft(w-.3,.6,d+.02,.03),{y:.75},tint(S.red,'#b7281f'));f(soft(w,.1,d,.03),{y:1.24},S.steel)
  for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]]){f(tube(.28,.28,.1,16),{x:a*(w/2-.38),y:.28,z:b*(d/2-.02),rx:Math.PI/2},S.rubber);f(tube(.09,.09,.13,10),{x:a*(w/2-.38),y:.28,z:b*(d/2-.02),rx:Math.PI/2},S.gold);f(tube(.035,.035,1.65,6),{x:a*(w/2-.1),y:2.05,z:b*(d/2-.1)},S.wood)}
  for(let i=0;i<5;i++)f(soft(w/5+.01,.07,d+.7,.03),{x:-w/2+(i+.5)*w/5,y:2.92,rx:.08},i%2?tint(S.white,'#f4ead6',{snow:.5}):tint(S.red,'#c22a22',{snow:.5}))
  for(let i=0;i<3;i++)f(tube(.46-.02*i,.46-.02*i,.24,20),{x:-.55,y:1.42+i*.25},tint(S.wood,'#c89454'));f(tube(.47,.44,.1,20),{x:-.55,y:2.16},tint(S.wood,'#a5743c'))
  for(let i=0;i<5;i++)f(orb(.17,12,9),{x:.32+(i%3)*.34,y:1.4,z:i<3?-.25:.15,sy:.8},S.dough)
  f(orb(.13,10,8),{x:w/2-.12,y:2.62,z:d/2+.2},S.bulb);W.lamp?.(x,y+2.4,z+.4,'#ffb050',1.3,7)
}
export function pivot(W,x,z){
  const f=frame(W,{x,y:0,z})
  f(soft(2.2,.34,2.2,.06),{y:.17},S.lacquer);f(soft(2.06,.42,2.06,.05),{y:1.1},S.lacquer);f(tube(.86,.86,.5,28),{y:.62},S.gold);f(soft(2.24,.09,2.24,.03),{y:1.34},S.gold)
  f(bowlGeo(),{y:1.36,sx:1.24,sy:1.12,sz:1.24},S.bowl);f(tube(1.12,1.12,.05,28),{y:2.2},tint(S.plain,'#c1441c',{p:0,r:.08,m:0,g:0,snow:0}))
  for(let i=0;i<11;i++)f(ring(.3+(i%4)*.17,.05,6,22),{x:Math.cos(i*2.1)*.3,y:2.25+i%3*.03,z:Math.sin(i*2.1)*.3,rx:Math.PI/2+Math.sin(i)*.22,ry:i},tint(S.dough,'#f3d58c',{p:0,r:.42}))
  f(orb(.32,14,10),{x:.5,y:2.3,z:.45,sy:.5},S.white);f(orb(.17,12,8),{x:.5,y:2.44,z:.45,sy:.6},tint(S.gold,'#ff9a1f',{m:0,r:.2}));for(let i=0;i<4;i++)f(tube(.05,.02,.6,7),{x:-.4+i*.14,y:2.34,z:-.4+i*.1,rz:1.2,ry:i*1.3},tint(S.red,'#d8261c',{r:.2}))
  W.lamp?.(x,2.9,z,'#ff8a4a',.9,6)
}
export function ticketMachine(W,x,z,w,h,d){
  const f=frame(W,{x,y:0,z})
  f(soft(w,h,d,.12,3),{y:h/2},tint(S.steel,'#c7ced6',{m:.7,r:.28}));f(soft(w+.02,.2,d+.02,.05),{y:.16},S.hazard);f(soft(w*.8,.05,d*.5,.02),{y:h,z:.2},S.dark)
  f(soft(w*.5,.02,.3,.01),{y:h+.03,z:.32},tint(S.lit,'#5fd8ff',{g:1.6}));f(soft(.02,.12,d*.86,.01),{x:w/2+.005,y:h*.72},tint(S.lit,'#58e0ff',{g:1.4}));f(soft(.02,.12,d*.86,.01),{x:-w/2-.005,y:h*.72},tint(S.lit,'#58e0ff',{g:1.4}))
}
export function goalBowl(W,x,z){
  const f=frame(W,{x,y:1.75,z:z-.1,rx:Math.PI/2-.22})
  f(bowlGeo(),{y:-1.75,s:2.62,sy:2.2},S.bowl);f(ring(2.66,.13,10,44),{y:.42,rx:Math.PI/2},tint(S.lantern,'#ff5a30',{p:7,g:2.4}))
  const g=frame(W,{x,y:0,z:z-2.1});for(const k of [-1,1]){g(tube(.09,.09,5.3,8),{x:k*2.72,y:2.65,z:.2},S.gold);g(orb(.2,12,9),{x:k*2.72,y:5.4,z:.2},S.bulb)}
  g(soft(5.6,.95,.12,.04),{y:4.9,z:.2},S.dark);W.lamp?.(x,1.6,z+1,'#ff6a3a',1.5,7)
}
export function pine(W,x,y,z,s=1){
  const f=frame(W,{x,y,z,s,ry:x*3+z});f(tube(.16,.24,1.3,6),{y:.5},S.wood)
  for(let i=0;i<4;i++)f(coneGeo(8),{y:1.45+i*.95,ry:i*.7,sx:1.55-i*.34,sy:1.6-i*.12,sz:1.55-i*.34},S.pine)
}
export function house(W,x,y,z,ry,k=0){
  const f=frame(W,{x,y,z,ry}),w=5.4+k%3*1.2
  f(box(w,3.2,4.4),{y:1.4},[S.plaster,tint(S.brick,'#8a5140'),tint(S.plaster,'#a9b1b8')][k%3])
  for(const q of [-1,1])f(soft(w+1,.22,3.1,.06),{y:3.75,z:q*1.32,rx:q*.52},S.rooftile);f(soft(w+1.15,.24,.4,.08),{y:4.5},S.rooftile)
  for(const q of [-1,1])f(soft(.36,.5,.3,.08),{x:q*(w/2+.5),y:4.72,rz:q*.5},S.rooftile)
  for(let i=0;i<2;i++){f(soft(1.25,1.15,.1,.03),{x:(i?1:-1)*w*.27,y:1.8,z:2.2},S.wood);f(soft(1.02,.92,.12,.02),{x:(i?1:-1)*w*.27,y:1.8,z:2.21},S.lit);f(soft(.05,.92,.14,.01),{x:(i?1:-1)*w*.27,y:1.8,z:2.22},S.wood);f(soft(1.02,.05,.14,.01),{x:(i?1:-1)*w*.27,y:1.8,z:2.22},S.wood)}
  f(soft(.95,1.9,.12,.03),{y:1,z:2.2},S.lacquer);for(const q of [-1,1])f(soft(.2,1.7,.08,.02),{x:q*.66,y:1.1,z:2.21},S.red);f(orb(.24,10,8),{x:.95*(k%2?1:-1),y:2.75,z:2.6,sy:.85},S.lantern)
  f(soft(.6,1.5,.6,.05),{x:w*.28,y:4.6,z:-1},S.brick);W.lamp?.(x+Math.sin(ry)*3.4,y+1.8,z+Math.cos(ry)*3.4,'#ffad55',1.1,8)
}
export function snowman(W,x,y,z,ry=0,s=1){
  const f=frame(W,{x,y,z,ry,s});f(orb(.72,18,14),{y:.6,sy:.92},S.snow);f(orb(.5,16,12),{y:1.5},S.snow);f(orb(.36,16,12),{y:2.14},S.snow)
  f(coneGeo(8),{y:2.12,z:.5,rx:Math.PI/2,sx:.08,sy:.45,sz:.08},tint(S.plain,'#f0802a',{p:0,r:.6,m:0,g:0,snow:0}));for(const q of [-1,1]){f(orb(.05,8,6),{x:q*.13,y:2.24,z:.32},S.rubber);f(tube(.03,.02,.9,5),{x:q*.75,y:1.65,rz:-q*1},S.wood)}
  f(ring(.36,.09,8,18),{y:1.86,rx:Math.PI/2},S.red);f(soft(.16,.55,.08,.03),{x:.2,y:1.55,z:.46},S.red);f(tube(.3,.34,.32,14),{y:2.55},S.dark);f(tube(.5,.5,.05,16),{y:2.4},S.dark)
}
export function signal(W,x,y,z,red){
  const f=frame(W,{x,y,z});f(tube(.08,.1,4.4,8),{y:2.2},S.dark);f(soft(.6,1.5,.3,.12),{y:4.4},S.dark)
  for(let i=0;i<3;i++){const on=red?i===0:i===2;f(orb(.17,12,8),{y:4.85-i*.44,z:.13},on?tint(S.lit,red?'#ff2a1c':'#2dff7e',{g:4}):tint(S.dark,'#1a1f22'))}
  W.lamp?.(x,y+4.4,z+1,red?'#ff2a1c':'#2dff7e',.7,6)
}
// A slab dressed as a platform: paving, coping stones, tactile strip, brick below.
export function platform(W,x,u0,u1,w,top,pit,o={}){
  const len=u1-u0,size=W.size,h=top-pit
  for(let a=u0;a<u1-1e-3;){
    const b=Math.min(u1,(Math.floor(a/size)+1)*size,a+size),d=b-a,z=-(a+b)/2
    const plane=once(['pl',Math.ceil(w),Math.ceil(d)].join(),()=>new THREE.PlaneGeometry(1,1,Math.max(2,Math.ceil(w/1.1)),Math.max(1,Math.ceil(d/1.1))).rotateX(-Math.PI/2))
    W.put(plane,{x,y:top,z,sx:w,sz:d},o.style||S.paving)
    for(const k of [-1,1]){
      const wall=once(['wl',Math.ceil(d)].join(),()=>new THREE.PlaneGeometry(1,1,Math.max(1,Math.ceil(d/2)),3))
      W.put(wall,{x:x+k*w/2,y:top-h/2,z,ry:k*Math.PI/2,sx:d,sy:h},S.brick,{shade:(X,Y)=>.35+.65*Math.max(0,Math.min(1,(Y-pit)/h))})
      if(!o.plain){W.put(soft(.42,.16,1,.04),{x:x+k*(w/2-.17),y:top-.045,z,sz:d},S.coping);W.put(box(.3,.012,1),{x:x+k*(w/2-.72),y:top+.004,z,sz:d},S.tactile)}
    }
    a=b
  }
  for(const [u,k] of [[u0,1],[u1,-1]]){
    const wall=once(['we',Math.ceil(w)].join(),()=>new THREE.PlaneGeometry(1,1,Math.max(1,Math.ceil(w/2)),3))
    W.put(wall,{x,y:top-h/2,z:-u,ry:k>0?0:Math.PI,sx:w,sy:h},S.brick,{shade:(X,Y)=>.35+.65*Math.max(0,Math.min(1,(Y-pit)/h))})
    if(!o.plain)W.put(soft(1,.16,.42,.04),{x,y:top-.045,z:-u+(k>0?-.17:.17),sx:w},S.coping)
  }
}
export function slope(W,x,u0,u1,w,y0,y1,pit,st){
  const n=Math.ceil((u1-u0)/1),g=new THREE.PlaneGeometry(w,u1-u0,Math.ceil(w/1.2),n).rotateX(-Math.PI/2),z=-(u0+u1)/2,lift=(Y,Z)=>y0+(y1-y0)*Math.max(0,Math.min(1,(-Z-u0)/(u1-u0)))
  const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,lift(0,p.getZ(i)+z));g.computeVertexNormals();W.put(g,{x,z},st);g.dispose()
  for(const k of [-1,1]){
    const q=new THREE.PlaneGeometry(u1-u0,1,n,3).rotateY(k*Math.PI/2),a=q.attributes.position
    for(let i=0;i<a.count;i++){const t=lift(0,a.getZ(i)+z);a.setY(i,pit+(t-pit)*(a.getY(i)+.5))}
    W.put(q,{x:x+k*w/2,z},S.brick,{shade:(X,Y)=>.4+.6*Math.min(1,(Y-pit)/3.6)});q.dispose()
    const mid=(y0+y1)/2,rx=Math.atan2(y1-y0,u1-u0),L=Math.hypot(u1-u0,y1-y0);W.put(soft(.36,.16,1,.04),{x:x+k*(w/2-.15),y:mid-.02,z,sz:L,rx},S.coping)
  }
  W.put(box(w,y1-pit,.02),{x,y:(Math.max(y0,y1)+pit)/2,z:-(y1>y0?u1:u0)},S.brick)
}
export function railing(W,x,z,len,top){
  const f=frame(W,{x,y:top,z}),n=Math.max(1,Math.round(len/2.4))
  for(let i=0;i<=n;i++){const a=-len/2+len*i/n;f(tube(.07,.07,.98,8),{y:.46,z:a},S.red);f(orb(.1,8,6),{y:.96,z:a},S.gold)}
  f(tube(.055,.055,1,8),{y:.86,rx:Math.PI/2,sy:len},S.red);f(tube(.04,.04,1,6),{y:.5,rx:Math.PI/2,sy:len},S.gold);f(soft(.1,.26,1,.03),{y:.2,sz:len},S.lacquer)
}
export function gantry(W,z,x0,x1,y,w,o={}){
  for(const x of [x0,x1]){const f=frame(W,{x,y:o.base||0,z});f(soft(.5,.4,.5,.05),{y:.2},S.concrete);f(tube(.13,.16,y+1.1-(o.base||0),10),{y:(y+1.1-(o.base||0))/2},S.lacquer);f(orb(.2,10,8),{y:y+1.2-(o.base||0)},S.gold)}
  W.put(soft(1,.16,.2,.04),{x:(x0+x1)/2,y:y+.95,z,sx:Math.abs(x1-x0)+.5},S.lacquer,{z});const mid=o.mid??(x0+x1)/2
  W.put(soft(w+.3,w/8+.34,.28,.06),{x:mid,y,z:z-.18},S.dark);W.put(soft(w+.42,.09,.36,.03),{x:mid,y:y+w/16+.2,z:z-.16},tint(S.gold,'#d99a35',{snow:.7}))
}
export function lathed(){return once('gate roof',()=>{const s=new THREE.Shape();s.moveTo(-1,0);s.quadraticCurveTo(-.55,.12,0,.62);s.quadraticCurveTo(.55,.12,1,0);s.quadraticCurveTo(.5,-.02,0,.42);s.quadraticCurveTo(-.5,-.02,-1,0);return new THREE.ExtrudeGeometry(s,{depth:1,bevelEnabled:false,curveSegments:8}).translate(0,0,-.5)})}

// Vintage green coach, roof exactly at y = 0, one unit deep so lanes can scale it.
export function coach(target,at,L=11,H=3.3){
  const f=frame(target,at),D=1,body=H-1.05
  f(soft(L,body,D*.96,.12,2),{y:-.18-body/2},S.green);f(soft(L-.1,.2,D,.08,2),{y:-.1},tint(S.steel,'#59636a',{m:.4,r:.6,snow:.8}))
  for(let i=0;i<Math.round(L/1.1);i++)f(soft(.07,.03,D*.94,.01),{x:-L/2+.6+i*1.1,y:-.005},tint(S.steel,'#434b52',{m:.4,r:.7}))
  for(const k of [-1,1]){
    f(soft(L+.01,.13,.012,.004),{y:-.18-body*.58,z:k*D*.482},S.yellow);f(soft(L+.01,.05,.012,.004),{y:-.18-body*.68,z:k*D*.482},S.yellow)
    for(let i=0;i<6;i++){const x=-L/2+1.95+i*(L-3.9)/5;f(soft(1.12,.86,.012,.004),{x,y:-.98,z:k*D*.481},S.yellow);f(soft(.98,.72,.014,.004),{x,y:-.98,z:k*D*.483},S.lit);f(soft(.04,.72,.018,.004),{x,y:-.98,z:k*D*.484},S.dark)}
    for(const q of [-1,1]){f(soft(.78,1.75,.012,.004),{x:q*(L/2-.62),y:-1.32,z:k*D*.482},tint(S.green,'#17452e'));f(soft(.4,.5,.014,.004),{x:q*(L/2-.62),y:-.95,z:k*D*.484},S.lit)}
  }
  for(const q of [-1,1])f(soft(.06,1.3,D*.4,.02),{x:q*(L/2+.02),y:-1.3},S.dark)
  f(soft(L-.4,.4,D*.7,.05),{y:-H+.86},S.dark);f(soft(1.05,.16,D*.2,.04),{x:L/2+.4,y:-H+.95},S.steel)
  for(const x of [-L/2+1.3,-L/2+2.6,L/2-2.6,L/2-1.3])for(const k of [-1,1]){f(tube(.42,.42,.05,18),{x,y:-H+.42,z:k*D*.36,rx:Math.PI/2},S.steel);f(tube(.16,.16,.07,10),{x,y:-H+.42,z:k*D*.37,rx:Math.PI/2},S.red)}
}
export function locomotive(target,at){
  const f=frame(target,at),X=Math.PI/2
  f(tube(1.35,1.35,7.4,28),{x:-.6,y:.95,rz:X},tint(S.dark,'#1c2026',{r:.35,snow:.5}));for(let i=0;i<5;i++)f(ring(1.37,.05,8,28),{x:-3.6+i*1.5,y:.95,ry:X},S.gold)
  f(tube(1.2,1.2,.3,28),{x:-4.4,y:.95,rz:X},S.dark);f(tube(.62,.62,.12,24),{x:-4.6,y:.95,rz:X},S.red);f(orb(.36,16,12),{x:-4.7,y:2.15},S.bulb);f(tube(.42,.42,.35,18),{x:-4.5,y:2.15,rz:X},S.gold)
  f(tube(.55,.36,1.5,18),{x:-3.4,y:2.9},S.dark);f(tube(.62,.62,.16,18),{x:-3.4,y:3.65},S.gold);f(orb(.5,14,10),{x:-1.4,y:2.3},S.gold);f(orb(.42,14,10),{x:.5,y:2.25},S.dark)
  f(soft(2.7,3.5,3.5,.14),{x:4,y:1.5},S.green);f(soft(3.3,.22,4,.09),{x:4,y:3.35},tint(S.dark,'#2b3138',{snow:.9}));for(const k of [-1,1]){f(soft(1.2,1,.08,.03),{x:4,y:2.1,z:k*1.74},S.lit);f(soft(8.4,.3,.2,.05),{x:-.2,y:-.55,z:k*1.5},S.red)}
  f(soft(10,.34,3.1,.06),{y:-.5},S.dark);f(soft(.3,1,3.3,.08),{x:-5.1,y:-1.1},S.red);for(const k of [-1,1])f(soft(.5,.4,.4,.1),{x:-5.3,y:-.55,z:k*.95},S.gold)
  for(const [x,r] of [[-3.8,.5],[-2,.86],[-.1,.86],[1.8,.86],[4,.6]])for(const k of [-1,1]){f(tube(r,r,.16,24),{x,y:-1.95+r,z:k*1.4,rx:X},S.red);f(ring(r,.06,6,26),{x,y:-1.95+r,z:k*1.46},S.steel);for(let i=0;i<4;i++)f(soft(r*1.8,.08,.05,.01),{x,y:-1.95+r,z:k*1.49,rz:i*.785},S.steel)}
  for(const k of [-1,1])f(soft(4.6,.14,.1,.03),{x:-.1,y:-1.25,z:k*1.56},S.steel)
}
export const batch=make=>{const b=new Batch();make(b,(at={})=>frame(b,at));return b.geometry()}
