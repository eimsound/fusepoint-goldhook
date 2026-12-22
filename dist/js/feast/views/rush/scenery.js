// Lays the static world over the same solids the server collides with.
import * as THREE from '../../../../vendor/three.js'
import {PIT} from '../../acts/rush.js'
import {S,Batch,World,box,soft,tube,orb,ring,tint} from './surface.js'
import {Signs} from './signs.js'
import {bowlGeo,cart,frame,gantry,goalBowl,house,lampPost,lanternString,lathed,locomotive,luggagePile,pine,pivot,platform,railing,signal,slope,snowman,ticketMachine} from './props.js'

const hash=(a,b=0)=>{const v=Math.sin(a*127.1+b*311.7)*43758.5453;return v-Math.floor(v)}
const smooth=(a,b,v)=>{const k=Math.max(0,Math.min(1,(v-a)/(b-a)));return k*k*(3-2*k)}
// The line runs through a snowy cutting that opens up around the last train.
export function groundHeight(x,z){
  const u=-z,edge=30.5+smooth(334,350,u)*24+smooth(6,-20,u)*14,out=Math.abs(x)-edge
  const roll=(Math.sin(x*.13+z*.07)+Math.sin(z*.11-x*.05)*.8)*.9
  let y=PIT-.04
  if(out>0)y+=smooth(0,5.5,out)*(5.4+hash(Math.floor(z/30))*1.4)+smooth(6,60,out)*(13+roll*4)+smooth(1,9,out)*roll*.6
  if(u>374.5)y=Math.max(y,PIT+smooth(374.5,378,u)*2.4+smooth(382,430,u)*11+smooth(380,392,u)*roll*.5)
  if(u<-13)y=Math.max(y,PIT+smooth(-13,-20,u)*3.6+smooth(-24,-60,u)*7)
  return y
}
function ground(){
  const xs=[0];for(let x=0,i=0;x<150;i++){x+=x<26?6.5:x<44?1.5:x<70?4:16;xs.push(x);xs.unshift(-x)}
  const zs=[];for(let z=-470;z<72;z+=4.5)zs.push(z)
  const b=new Batch(),g=new THREE.PlaneGeometry(1,1,xs.length-1,zs.length-1),p=g.attributes.position
  for(let j=0;j<zs.length;j++)for(let i=0;i<xs.length;i++)p.setXYZ(j*xs.length+i,xs[i],groundHeight(xs[i],zs[j]),zs[j])
  g.computeVertexNormals();b.put(g,{},S.snow);g.dispose();return b
}
function rails(W,x0,x1,z0,z1,y){
  const along=Math.abs(x1-x0)>Math.abs(z1-z0),len=along?x1-x0:z0-z1,cx=(x0+x1)/2,cz=(z0+z1)/2,f=frame(W,{x:cx,y,z:cz,ry:along?0:Math.PI/2})
  f(soft(len,.14,3.3,.05),{y:.02},S.ballast);const n=Math.floor(len/1.15)
  for(let i=0;i<n;i++)f(box(.32,.12,2.7),{x:-len/2+(i+.5)*len/n,y:.13},S.sleeper)
  for(const k of [-1,1]){f(box(len,.16,.09),{y:.27,z:k*.74},S.steel);f(box(len,.05,.17),{y:.36,z:k*.74},S.rail)}
}

export function buildScenery(root,c,mat,quality){
  const W=new World(),signs=new Signs(),vents=[],crowd=[],low=quality==='low',m=c.m
  const sign=(key,z,y,w,x=0,o={})=>{y+=2.9;gantry(W,z,o.x0??x-w/2-.7,o.x1??x+w/2+.7,y,w,{mid:x,base:o.base});signs.put(key,w,w/8,{x,y,z:z-.02});signs.put('back',w,w/8,{x,y,z:z-.36,ry:Math.PI})}
  const banner=(i,x,y,z)=>{const f=frame(W,{x,y,z});f(tube(.05,.05,5.2,6),{y:2.6},S.gold);f(soft(1.08,.08,.1,.02),{y:5},S.gold);f(soft(.98,3.7,.04,.01),{y:3.06},S.red);signs.put('col'+i%4,.92,3.6,{x,y:y+3.06,z:z+.03})}
  const people=(x,z,w,d,n,y=0)=>{for(let i=0;i<(low?Math.ceil(n*.6):n);i++)crowd.push({x:x+(hash(i,x+z)-.5)*w,z:z+(hash(i+9,x-z)-.5)*d,y,k:hash(i+4,x*z+1),s:.82+hash(i+2,z)*.35})}

  // Course solids, dressed one by one.
  const deck=o=>[o.x,-o.z-o.d/2,-o.z+o.d/2,o.w,o.y+o.h,PIT]
  for(const o of c.solids){
    if(o.kind==='slab')platform(W,...deck(o),{plain:o.d<1})
    else if(o.kind==='belt'){
      platform(W,...deck(o),{plain:true,style:{...S.rubber,p:6,snow:-o.vz/20+.5}})
      for(const k of [-1,1]){W.put(soft(.12,.16,1,.03),{x:o.x+k*(o.w/2-.03),y:.03,z:o.z,sz:o.d},S.steel)}
    }else if(o.kind==='rail')railing(W,o.x,o.z,o.d,o.y)
    else if(o.kind==='wall'){
      W.put(soft(o.w,o.h,o.d,.05),{x:o.x,y:o.y+o.h/2,z:o.z},S.brick);W.put(soft(o.w+.5,.24,o.d+.5,.06),{x:o.x,y:o.h+.1,z:o.z},S.coping)
      signs.put('train',9,1.125,{x:0,y:2.2,z:o.z+.43})
    }else if(o.kind==='pivot')pivot(W,o.x,o.z),vents.push({x:o.x,y:2.5,z:o.z,n:7,w:1.4,size:1.5,rise:2.2,color:'#ffd9b8'})
    else if(o.kind==='girder'){
      W.put(soft(o.w,.1,1,.02),{x:o.x,y:-.05,z:o.z,sz:o.d},S.hazard);W.put(soft(.16,.6,1,.02),{x:o.x,y:-.36,z:o.z,sz:o.d},tint(S.steel,'#a33a2a',{m:.4}));W.put(soft(o.w,.1,1,.02),{x:o.x,y:-.66,z:o.z,sz:o.d},tint(S.steel,'#a33a2a',{m:.4}))
      for(let z=o.z-o.d/2+1;z<o.z+o.d/2;z+=4.4)W.put(tube(.09,.09,2.95,7),{x:o.x,y:-2.15,z},S.dark)
    }else if(o.kind==='stick'){
      const f=frame(W,{x:o.x,y:-.46,z:o.z,rx:Math.PI/2});f(tube(.46,.5,o.d+1.4,20),{},tint(S.lacquer,'#8f1f16',{r:.22}));f(tube(.475,.5,3,20),{y:o.d/2-.9},S.gold);for(let i=0;i<4;i++)f(ring(.49,.035,6,24),{y:o.d/2-3+i*-.4,rx:Math.PI/2},S.gold)
    }else if(o.kind==='cart')cart(W,o.x,0,o.z,o.w,o.h,o.d),vents.push({x:o.x-.55,y:2.2,z:o.z,n:6,w:.5,size:1.2}),signs.put('buns',2.3,.29,{x:o.x,y:.84,z:o.z+o.d/2+.04})
    else if(o.kind==='post')ticketMachine(W,o.x,o.z,o.w,o.h,o.d)
    else if(o.kind==='goal')goalBowl(W,o.x,-239.2),signs.put('score',4.6,.575,{x:o.x,y:4.9,z:-241.0+.02})
  }
  const flight=(kind,w,st)=>{const l=c.solids.filter(o=>o.kind===kind),u0=Math.min(...l.map(o=>-o.z-o.d/2)),u1=Math.max(...l.map(o=>-o.z+o.d/2));return [u0,u1,w,st]}
  {
    const [u0]=flight('ramp'),u1=199.92;slope(W,0,u0,u1,9.4,0,2.4,PIT,S.planks||tint(S.wood,'#9a5b30',{snow:.3}));platform(W,0,u1,202,9.4,2.4,PIT,{style:tint(S.wood,'#9a5b30',{snow:.3})})
    const [h0,h1]=flight('hill');slope(W,0,h0,h1,12.8,0,3,PIT,S.paving);const [s0,s1]=flight('slide');slope(W,0,s0,s1,10,3,0,PIT,tint(S.snow,'#cfe4ff',{r:.12}))
    for(const x of [-2.05,2.05])for(let u=252;u<274;u+=4.4)W.put(soft(.18,.06,2.2,.03),{x,y:(u-248.6)/26*3+.12,z:-u,rx:.115},S.tactile)
    for(const k of [-1,1])W.put(soft(.5,.5,14.6,.18),{x:k*5.15,y:1.62,z:-291,rx:-.21,order:'YXZ'},S.snow)
  }
  for(const q of c.pads){
    W.put(new THREE.BoxGeometry(q.w,.08,q.d),{x:q.x,y:q.y+.03,z:q.z},{...S.hazard,p:14,snow:0});W.lamp(q.x,q.y+.9,q.z,'#ff8a2a',1.4,5)
    for(const k of [-1,1])W.put(soft(.1,.14,q.d+.1,.03),{x:q.x+k*q.w/2,y:q.y+.06,z:q.z},S.gold)
  }

  // Track beds and tunnel mouths for every crossing line.
  for(const l of c.lanes){
    rails(W,-40,40,-l.u,-l.u,PIT)
    for(const k of [-1,1]){
      const h=l.top-PIT+1.15,w=l.d+.9,f=frame(W,{x:k*31.4,y:PIT,z:-l.u,ry:-k*Math.PI/2})
      for(const q of [-1,1])f(soft(1.5,h+1.7,3.4,.1),{x:q*(w/2+.75),y:(h+1.7)/2},S.brick);f(soft(w+3.6,1.7,3.4,.1),{y:h+.85},S.brick);f(soft(w+4,.4,3.7,.08),{y:h+1.8},S.coping)
      f(box(w,h,.1),{y:h/2,z:-1.2},S.black);for(let i=-3;i<=3;i++)f(soft(w/7.4,.62,.3,.05),{x:i*w/7,y:h+.2-Math.abs(i)*.03,z:1.66},S.concrete)
      f(orb(.2,10,8),{y:h+1.05,z:1.8},S.bulb);W.lamp(k*29.4,PIT+h+1,-l.u,'#ffb050',1.2,9)
    }
    signal(W,m*(c.lanes.indexOf(l)%2?8.6:-8.6),0,-(l.u-l.d/2-1.3),true)
  }

  // Overhead signs announce each trick just before it happens.
  gantryArch(W,signs)
  sign('belts',-15.6,7.4,8.4);sign('bowl',-49.5,7.2,8);sign('tiles',-90.4,7.2,8);sign('road',-118.5,6.4,6.4,13.4*m);sign('cut',-124.4,5.4,5.2,0)
  sign('gates',-160,7.2,8);sign('jump',-187.4,7,8);sign('goal',-214,7.4,8.4);sign('hill',-247.2,7.4,8.4);sign('roofs',-299.4,7,8);sign('last',-324,7.2,8)
  for(let i=0;i<5;i++)for(const [u,w] of [[22+i*4.6,7.3],[54+i*6.6,7.4],[219+i*5.4,11.7],[329+i*4.6,7.3]])if(i%2)for(const k of [-1,1])banner(i+(k>0?1:0),k*w,-.4,-u)
  for(const u of [8,34,58,80,121,156,173,220,238,281,301,321,342])for(const k of [-1,1])lampPost(W,k*(u>210&&u<246?10.2:u<14?7.3:u===121||u===156?(k*m>0?18.6:6.3):u>272&&u<284?6.1:6.35),u===281?3:0,-u,k)
  for(const u of [128,139,149])lampPost(W,19*m,0,-u,m)
  for(const u of [27,40,66,82,108,133,167,184,226,243,268,312,334,350])lanternString(W,-u,-8.4,8.4,u===268?14.6:12,7)
  for(const u of [27,40,66,82,108,133,167,184,226,243,268,312,334,350])for(const k of [-1,1]){W.put(tube(.09,.14,16+(u===268?2.6:0),7),{x:k*8.6,y:4.4+(u===268?1.3:0),z:-u},tint(S.steel,'#4d5f86',{m:.3,r:.6,snow:.3}))}

  // The bun wrecking ball hangs from this frame.
  {const f=frame(W,{x:0,y:PIT,z:c.bun.z});for(const k of [-1,1]){f(tube(.2,.28,14,10),{x:k*7.6*1,y:6.6,z:k*0,rz:k*.09},S.lacquer);f(tube(.24,.24,.3,10),{x:k*7,y:13.2},S.gold)}f(soft(15,.5,.5,.12),{y:13.5},S.lacquer);f(tube(.5,.5,.7,16),{y:13.3,rx:Math.PI/2},S.gold)}
  // A giant steamer above the hill keeps pouring tangyuan.
  {
    for(const k of [-1,1]){W.put(tube(.3,.4,17,12),{x:k*7.1,y:4.6,z:-278.4},S.lacquer);W.put(soft(1.1,.6,1.1,.08),{x:k*7.1,y:PIT+.3,z:-278.4},S.concrete)}const f=frame(W,{x:0,y:6.6,z:-278.4});for(const k of [-1,1])f(orb(.42,14,10),{x:k*7.1,y:7},S.gold)
    f(soft(15,.5,.8,.1),{y:6.1},S.lacquer);f(soft(15.2,.12,.95,.03),{y:6.4},S.gold);f(tube(3.3,3.1,1.5,36),{y:7.4},tint(S.wood,'#c99656'));f(tube(3.42,3.42,.22,36),{y:8.1},tint(S.wood,'#a06c38'));f(tube(3.3,3.2,1.1,36),{y:8.8},tint(S.wood,'#d2a263'));f(ring(3.32,.1,8,40),{y:7,rx:Math.PI/2},S.gold)
    for(const q of c.rollers){f(tube(1.62,1.45,1.6,24),{x:q.x,y:5.7,z:.9},S.steel);f(ring(1.47,.12,8,28),{x:q.x,y:4.95,z:.9,rx:Math.PI/2},S.gold)}
    vents.push({x:0,y:15.6,z:-278.4,n:12,w:4,size:3.4,rise:3.6,life:3.6,color:'#ffe2c4'})
  }
  // Drain grate where they end up.
  W.put(box(12.6,.1,2.4),{x:0,y:PIT+.1,z:-247.3},tint(S.lit,'#ff5a2a',{g:.9}));W.lamp(0,PIT+1,-247.3,'#ff5a2a',1.6,7)

  // Side platforms: stalls, luggage mountains and relatives who came to watch.
  const island=(u0,u1,k,w=6.4,x=16.6)=>{
    x*=k;platform(W,x,u0,u1,w,-.35,PIT);const mid=(u0+u1)/2;luggagePile(W,x+k*1.4,-.35,-(mid+5),mid,k*-1.2);luggagePile(W,x-k*.6,-.35,-(mid-7),mid+3,.4);cart(W,x+k*.8,-.35,-mid);vents.push({x:x+k*.8-.55,y:1.9,z:-mid,n:6,w:.5,size:1.3})
    snowman(W,x+k*1.8,-.35,-(mid-3.4),-k*1.2,.85);people(x-k*1.6,-mid,2.4,u1-u0-4,low?6:11,-.35);lampPost(W,x+k*2.2,-.35,-(u0+3),k);lampPost(W,x+k*2.2,-.35,-(u1-3),k)
    const roof=u1-u0-3;W.put(soft(w-.6,.2,roof,.06),{x,y:4.1,z:-mid,rz:k*.1},S.rooftile);W.put(soft(.12,.3,roof,.03),{x:x-k*(w/2-.4),y:3.72,z:-mid},S.lacquer);for(let u=u0+3;u<u1-1;u+=5)W.put(tube(.1,.13,4.3,8),{x:x+k*.4,y:1.8,z:-u},S.lacquer)
  }
  island(18,42,-1);island(20,43,1);island(54,81,1);island(94,113,-1,6,18);island(163,186,-1);island(166,184,1,6.4,18);island(218,243,1,6,21);island(219,242,-1,6,21);island(326,346,1);island(324,348,-1)
  luggagePile(W,-5.6*m,0,-119,2,.5);luggagePile(W,17.4*m,0,-120.4,5,-.6);luggagePile(W,-5.4*m,0,-154.6,8,.3);luggagePile(W,-5.4,0,2.6,4,.9);luggagePile(W,5.8,0,-8.8,11,-.6)
  people(-13,-361,12,6,low?8:16);people(13,-361,12,6,low?8:16);people(0,8.5,12,2,low?5:9)
  for(const k of [-1,1]){luggagePile(W,k*17,0,-354.6,20+k,k);cart(W,k*12.6,0,-354.4);vents.push({x:k*12.6-.55,y:2.2,z:-354.4,n:6,size:1.3});for(const x of [8,16])lampPost(W,k*x,0,-364.6,-k)}

  // Parked night trains flank the course on their own tracks.
  for(const [u,k,x] of [[63,-1,17.4],[67,-1,22.4],[104,1,18.6],[140,-1,14.6],[176,1,24.6],[225,-1,26.4],[258,1,15.4],[262,-1,16],[290,-1,15.4],[288,1,19]])parked.push([k*x,u])
  const trains=parked.splice(0);for(const [x,u] of trains)rails(W,x,x,-u+13,-u-13,PIT)

  // Village above the cutting.
  for(let i=0;i<46;i++){
    const k=i%2?1:-1,u=-14+i*8.4+hash(i)*5,x=k*(39+hash(i,3)*13+smooth(330,350,u)*24),z=-u;if(u>374)break
    if(i%3===0)house(W,x,groundHeight(x,z),z,k>0?-1.2-hash(i,5)*.5:1.2+hash(i,5)*.5,i)
    else for(let j=0;j<(low?2:4);j++){const a=x+(hash(i,j+20)-.5)*13,b=z+(hash(i,j+40)-.5)*9;if(Math.abs(a)>37+smooth(330,350,u)*24)pine(W,a,groundHeight(a,b)-.3,b,.9+hash(i,j)*1.1)}
  }
  for(let i=0;i<34;i++){const x=(i-17)*4.6+hash(i)*3,z=-394-hash(i,2)*20;if(i%6===2)house(W,x,groundHeight(x,z),z,.2-hash(i),i);else pine(W,x,groundHeight(x,z)-.3,z,1+hash(i,3)*1.2)}
  for(let u=12;u<350;u+=26)for(const k of [-1,1]){
    if(c.lanes.some(l=>Math.abs(l.u-u)<5))continue
    const f=frame(W,{x:k*28.4,y:PIT,z:-u});f(tube(.14,.2,10,7),{y:5},S.concrete);f(soft(3.4,.12,.12,.03),{x:-k*1.3,y:9.2},S.dark);for(let i=0;i<2;i++)f(tube(.09,.09,.3,7),{x:-k*(.6+i*1.8),y:9.4},S.white)
  }
  // Clock tower and hall frontage behind the grid.
  {
    const f=frame(W,{x:0,y:0,z:18.5});f(box(27,8,5),{y:3},tint(S.plaster,'#a8564a',{snow:.3}));f(lathed(),{y:7.4,sx:15.6,sy:4.6,sz:6.4},S.rooftile);for(let i=-4;i<=4;i++){if(!i)continue;f(soft(1.7,3.2,.2,.05),{x:i*2.9,y:3.4,z:-2.52},S.wood);f(soft(1.4,2.9,.24,.03),{x:i*2.9,y:3.4,z:-2.54},S.lit)}
    f(box(5,8,5),{y:11},tint(S.plaster,'#a8564a'));f(lathed(),{y:15,sx:3.8,sy:3,sz:6.4},S.rooftile);f(tube(1.7,1.7,.2,32),{y:12,z:-2.55,rx:Math.PI/2},tint(S.lit,'#fff0c4',{g:1.4}));f(soft(.14,1.2,.1,.02),{y:12.5,z:-2.7},S.dark);f(soft(.1,.9,.1,.02),{x:.35,y:11.8,z:-2.7,rz:1.2},S.dark)
    platform(W,0,-23,-12,34,0,PIT);W.lamp(0,4,14,'#ffb765',2,16)
  }
  // Bed under the last train and the board above it.
  W.put(box(110,2.4,6.4),{x:0,y:PIT+1.2,z:-370.8},S.brick);rails(W,-54,54,-370.7,-370.7,-1.2)
  {const f=frame(W,{x:0,y:0,z:-383});for(const k of [-1,1])f(tube(.3,.4,13,12),{x:k*9,y:4.4},S.lacquer);f(soft(19.6,3.7,.6,.12),{y:9.4},S.dark);f(soft(20.2,.3,.9,.08),{y:11.4},S.gold);f(lathed(),{y:11.4,sx:11.6,sy:2.6,sz:2.6},S.rooftile);W.lamp(0,8.4,-372,'#ffb63f',1.6,13)}
  signs.put('train',12.4,1.55,{x:0,y:10.2,z:-382.66})
  const earth=ground().bake(W.lamps).mesh(mat,false);root.add(earth)
  W.build(root,mat);signs.build(root)
  return {vents,crowd,trains,world:W}
}
const parked=[]
// Upturned temple roof over the station entrance, high enough to ride under.
function gantryArch(W,signs){
  const f=frame(W,{x:0,y:0,z:-13})
  for(const k of [-1,1]){f(soft(1.1,.8,1.1,.08),{x:k*7.4,y:.4},S.concrete);f(tube(.36,.4,8.4,16),{x:k*7.4,y:4.4},S.lacquer);f(ring(.42,.07,8,20),{x:k*7.4,y:7.6,rx:Math.PI/2},S.gold);f(soft(.7,.6,1.4,.08),{x:k*7.4,y:8.4},S.green)}
  f(soft(17,.7,.8,.08),{y:8.7},S.lacquer);f(soft(17.4,.16,1,.04),{y:9.1},S.gold);f(soft(14,1.7,.5,.08),{y:10},tint(S.red,'#7d1512'));f(lathed(),{y:10.8,sx:10.4,sy:2.9,sz:3.6},S.rooftile)
  for(let i=-3;i<=3;i++)f(soft(.34,.34,1.3,.05),{x:i*2.2,y:8.95},i%2?S.gold:S.green);signs.put('arch',11.4,1.425,{x:0,y:10,z:-12.7});for(const k of [-1,1])W.lamp(k*5,7.6,-12,'#ffb050',1.4,10)
  for(const k of [-1,1]){f(orb(.62,16,12),{x:k*5.4,y:7.5,sy:.84},S.lantern);f(tube(.27,.27,.12,12),{x:k*5.4,y:8.05},S.gold);f(tube(.27,.27,.12,12),{x:k*5.4,y:6.95},S.gold);f(tube(.06,.02,.7,6),{x:k*5.4,y:6.5},S.gold)}
}
// The carriage everybody wants to be in. Origin is the centre of its floor.
export function lastTrain(b,f){
  const half=31,glow=tint(S.lit,'#ffd08a',{g:1.5})
  for(const k of [-1,1]){
    const L=half-4,x=k*(4+L/2)
    f(soft(L,3.2,.5,.08),{x,y:1.6,z:2.05},S.green);f(soft(L+.02,.2,.54,.03),{x,y:.75,z:2.05},S.yellow);f(soft(L+.02,.07,.54,.02),{x,y:.5,z:2.05},S.yellow)
    for(let i=0;i<9;i++){const q=k*(5.7+i*2.85);f(soft(1.86,1.36,.1,.04),{x:q,y:1.95,z:2.29},S.gold);f(soft(1.66,1.16,.12,.03),{x:q,y:1.95,z:2.3},S.lit);f(soft(.06,1.16,.16,.01),{x:q,y:1.95,z:2.3},S.dark);f(orb(.2,10,8),{x:q-.35,y:1.62,z:2.33,sz:.25},S.dark);f(soft(.5,.3,.05,.02),{x:q-.35,y:1.42,z:2.35},S.dark)}
    f(soft(.42,3.24,.62,.06),{x:k*4.16,y:1.62,z:2.08},S.gold);f(soft(.5,2.7,.08,.02),{x:k*4.8,y:1.65,z:2.34},S.red)
    f(soft(.4,3.2,4.6,.08),{x:k*(half-.2),y:1.6},S.green)
  }
  f(soft(62,3.2,.4,.06),{y:1.6,z:-2.1},S.green);f(soft(61,2.9,.05,.02),{y:1.6,z:-1.86},tint(S.lit,'#ffb867',{g:.62}));f(soft(62,.16,4.6,.04),{y:-.08},S.wood);f(soft(62,.9,3.8,.08),{y:-.6},S.dark)
  f(soft(62,.5,4.6,.16),{y:3.45},tint(S.green,'#24543c',{snow:.25}));f(soft(62.2,.12,4.75,.04),{y:3.3},S.gold);f(box(61.6,.03,4.2),{y:3.7},tint(S.paving,'#59636a',{p:5,snow:.42}))
  for(let i=-10;i<=10;i++)f(soft(.12,.1,4.3,.03),{x:i*3,y:3.7},S.steel)
  f(soft(8.4,.5,.2,.05),{y:3.02,z:2.2},S.red);for(let i=0;i<11;i++)f(orb(.1,8,6),{x:-3.75+i*.75,y:3.02,z:2.34},S.bulb)
  for(const x of [-3.2,-1.1,1.1,3.2]){f(soft(1.5,.5,.8,.1),{x,y:.5,z:-1.4},S.red);f(soft(1.5,.9,.2,.08),{x,y:1,z:-1.75},S.red);f(soft(1.4,.42,.6,.08),{x,y:2.5,z:-1.5},S.plaid);f(soft(1.7,.06,.8,.02),{x,y:2.25,z:-1.5},S.steel)}
  f(soft(7.6,.1,1.4,.03),{y:3.12,z:.2},glow)
  for(let i=0;i<9;i++)for(const k of [-1,1]){const x=k*(2+i*3.4);f(soft(1.5,.34,.5,.05),{x,y:3.86,z:2.12},S.wood);for(let j=0;j<3;j++){f(tube(.15,.15,.95,10),{x:x-.45+j*.45,y:4.2,z:2.22,rx:.75},j%2?S.gold:S.lacquer);f(tube(.1,.1,.02,10),{x:x-.45+j*.45,y:4.555,z:2.548,rx:.75},S.black)}}
  for(let i=0;i<12;i++)for(const k of [-1,1]){const x=(i-5.5)*5.1;f(tube(.5,.5,.12,20),{x,y:-.72,z:k*1.95,rx:Math.PI/2},S.red);f(ring(.5,.05,6,22),{x,y:-.72,z:k*2.02},S.steel)}
}
export {locomotive,bowlGeo}
