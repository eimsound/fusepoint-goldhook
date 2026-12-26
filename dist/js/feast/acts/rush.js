// 末班春运: a suitcase race along -z. `u` is the distance run, so z = -u.
// Everything that moves is posed from the clock by pose(), which the server uses
// for collision and the view uses for drawing. Snapshots only carry the seed.
import {clamp,flat,groundAt,hidden,nearSolids,random,unit,TUNE} from '../core.js'

export const PIT=-3.6,FINISH=369,DOORS=70,SECONDS=80
export const BAR={y:.62,r:.24},ROLL={r:1.25,speed:8.2,top:276,end:248.4,drop:.75,lift:8.6},BALL=1.1
export const SLUMP=.8,REFORM=3,CASE_HIT=1.9
const RIDE=1.26,G=TUNE.gravity,TAU=Math.PI*2
export const barWidth=p=>BAR.r+.5*p.size
export const rollReach=p=>ROLL.r+.36*p.size
export const ballReach=p=>BALL+TUNE.radius*p.size*.9
export const barStart=1,barEnd=q=>q.len+.2
// The first rider aboard starts the departure clock, so the leader makes the
// panic at the back. Nobody is shut out before `soonest`. In the last `call`
// seconds a jump at the door counts, and whoever stands closest pulls them in.
export const LAST={soonest:50,wait:6,each:.6,close:10,call:2.6,reach:3.2,help:20}
// Distance windows overlap the final steps of each platform, never its
// approach. A player commits with a real jump and can steer out of it.
export const TURNS=[[40.8,44.3],[59.3,63.7],[71.3,75.5],[81.2,84.3]]
export const HILL_GAP={from:246,to:248.6,call:242.8,land:251.4}
export const DOOR_GAP={from:366,to:368.4,call:363.15}
// The final half-second reaches farther back onto the platform. Only a
// jumping rider can use the wider rescue zone painted in front of the door.
export function boardingWindow(train,doors,t){
  if(t>=doors[1])return {rescue:true,half:7,line:FINISH-9}
  if(t>=doors[1]-LAST.call)return {rescue:true,half:train.half+LAST.reach,line:FINISH-5}
  return {rescue:false,half:train.half+.4,line:368.6}
}
export const turnAt=u=>TURNS.findIndex(([start,end])=>u>=start&&u<=end)
export function landingFor(c,j){
  const first=c.cps[1].x
  if(j===0)return {x:first,z:-49.5}
  if(j===1)return {x:-first,z:-66}
  if(j===2)return {x:first*.95,z:-78}
  if(j===3)return {x:c.cps[3].x,z:-89.6}
}
export function pivotPass(c,p){
  // A slide clears the rotating bar but cannot go through its solid hub.
  const r=1.1+TUNE.radius*p.size+.14
  for(const q of c.sweeps){
    const front=p.z-q.z,side=p.x-q.x
    if(front<=.1||front>6||Math.abs(side)>=r)continue
    const sign=Math.abs(side)>r*.64?Math.sign(side):q.x>0?-1:1
    return {x:q.x+sign*(r+.35),z:q.z-.8}
  }
}
const SHUT=.6
const BONUS=[500,440,390,350,320,290,270,250,235,220],LEAP=150
const MARKS=[57,90,137,180,250,324,346]
const frac=v=>v-Math.floor(v)
const ease=k=>k*k*(3-2*k)

export function buildCourse(seed){
  const rng=random(seed),m=rng()<.5?-1:1,pick=n=>Math.floor(rng()*n)
  const weave=pick(3),tileShift=pick(3)-1,gatePace=.86+pick(3)*.12,mood=pick(3)
  const c={seed,m,weave,mood,solids:[],belts:[],boxes:[],tiles:[],gates:[],cars:[],lanes:[],sweeps:[],rollers:[],pads:[],goals:[],balls:[],cps:[],avoid:[],main:[],cut:[],train:{},doors:[DOORS,SECONDS-SHUT]}
  const add=(kind,x,u,w,h,d,y=0,o)=>{const q={kind,x:x*m,y,z:-u,w,h,d,...o};c.solids.push(q);return q}
  const slab=(u0,u1,x,w,o={})=>add('slab',x,(u0+u1)/2,w,(o.top||0)-PIT,u1-u0,PIT,o)
  const rail=(u0,u1,x,top=0)=>add('rail',x,(u0+u1)/2,.3,.95,u1-u0,top)
  const cp=(u,x,hw,y=0)=>c.cps.push({u,x:x*m,hw,y,wp:c.main.length})
  const pad=(kind,x,u,w,d,y=0)=>c.pads.push({kind,x:x*m,z:-u,w,d,y})
  const way=(u,x=0,hw=4.5)=>c.main.push({u,x:x*m,hw})
  const road=(u0,u1,hw=4.5,x=0)=>{for(let u=u0;u<=u1;u+=7)way(u,x,hw)}
  const belt=(u0,u1,x,w,v)=>c.belts.push(slab(u0,u1,x,w,{kind:'belt',vz:-v}))
  const track=(u,d,top,v,cars,gap)=>{
    const len=11,step=12,loop=cars*step+gap,n=Math.ceil(78/loop),lane={u,d,top,v:v*m,loop,n,cars:[]}
    for(let i=0;i<n;i++)for(let j=0;j<cars;j++){
      const q=add('car',0,u,len,top-PIT,d,PIT,{vx:v*m});q.at=i*loop+j*step;q.head=j===(v>0?cars-1:0);lane.cars.push(q);c.cars.push(q)
    }
    lane.span=n*loop;lane.phase=rng()*lane.span;c.lanes.push(lane)
  }
  const sweep=(x,u,len,v)=>{c.sweeps.push({x:x*m,z:-u,len,v:v*m,v0:v*m,phase:rng()*TAU,arms:2});add('pivot',x,u,2.2,2.5,2.2);c.avoid.push({x:x*m,u,r:1.1})}
  // Waiting hall. Two tangyuan are parked in front of the grid for instant chaos.
  slab(-12,16,0,16);add('wall',0,-11.6,16,3.4,.8);rail(-11,16,7.85);rail(-11,16,-7.85)
  cp(-3,0,7);road(4,11)
  c.balls.push({x:-3.4*m,z:-7.5},{x:3.4*m,z:-7.5})
  // Security belts: lanes swap direction half way, luggage rides along.
  for(const [u0,u1,k] of [[16,29.6,1],[30.4,44,-1]])for(let i=-1;i<=1;i++){
    const v=(i?1:-1)*k>0?4.6:-3.2;belt(u0,u1,i*4.45,4.35,v)
    const phase=rng()
    for(let j=0;j<2;j++){const q=add('box',i*4.45,u0,1.9,.9,1.15,0,{vz:-v});Object.assign(q,{u0:u0+.7,u1:u1-.7,v,at:frac(phase+j/2),lane:i});c.boxes.push(q)}
  }
  slab(29.6,30.4,0,13.3);road(18,42,4.2)
  track(45.8,3.1,-.95,7.5,4,7)
  // Hotpot: one slow teaching chopstick, then the road weaves so a straight line falls.
  const side=weave===1?1:-1,laneW=5.6
  slab(47.6,63.4,side*-4,laneW);cp(49.5,side*-4,2.6);road(52,60,2.2,side*-4)
  c.security={x:side*-4*m,u:30,hw:.45,y:0,wp:c.main.findIndex(q=>q.u>=30)}
  sweep(side*-4,56.5,2.45,1.02)
  slab(61.2,75.2,side*4,laneW);cp(64,side*4,2.6);road(66,72,2.2,side*4)
  slab(73.4,84,side*-3.8,5.8);road(76,83,2.2,side*-3.8)
  track(86,3.4,-.95,-6.5,3,9)
  // Loose paving falls after a warning. The girder on the side never does.
  slab(88,92,.6,17);cp(89.6,tileShift*1.4,5);road(91,96,4.4,tileShift*1.4)
  for(let r=0;r<6;r++)for(let k=-1;k<=1;k++){const q=add('tile',k*4.3+tileShift*1.15,94+r*4,4.05,.55,3.75,-.55);q.i=c.tiles.length;c.tiles.push(q)}
  add('girder',(tileShift>=0?8.2:-8.2),104,1.05,.6,24.2,-.6)
  road(100,115,3.6,tileShift*1.4)
  // The road bends around the pit. Two giant chopsticks cut straight across it.
  slab(116,125,6.2,26.4);cp(119,0,5);way(121,0,3)
  c.cut=[{u:123.6,x:1.35*m,hw:.05},{u:131,x:1.35*m,hw:.05},{u:141,x:1.35*m,hw:.05},{u:149,x:1.35*m,hw:.05},{u:153,x:0,hw:3}]
  for(const x of [-1.35,1.35])add('stick',x,137.5,.95,.8,25.4,-.8)
  c.bun={x:0,z:-137.5,y:1.15,r:1.05,reach:3.7,v:mood===2?2.05:1.75,phase:rng()*TAU}
  way(122,8,1.5);way(123.5,14.5,1.5);slab(125,150,15,8.6);way(130,15,2.4);way(137,15,2.4)
  cp(138,15,4);way(144,15,2.4);way(150,14.5,2)
  for(const [x,u] of [[12.8,133.5],[17.2,142]]){add('cart',x,u,2.5,1.5,1.5);c.avoid.push({x:x*m,u,r:1.25})}
  pad('boost',15,128,3,2);pad('boost',14.2,146,3,2)
  slab(150,158,6.2,26.4);way(153,12,2);c.cutEnd=c.main.length;cp(154,4,14);way(154.5,2,3)
  // Ticket gates rise and sink. Fare dodgers may hop over the machines.
  slab(158,190,0,14.6);road(159,187,5)
  for(const [r,u] of [163,171.5,180].entries()){
    const row={u,doors:[]},P=(2.9-r*.2)*gatePace,off=rng()
    for(let i=0;i<6;i++)add('post',-6.9+i*2.76,u,.56,1.3,1.7)
    for(let i=0;i<5;i++){const q=add('gate',-5.52+i*2.76,u,2.2,2,.34);Object.assign(q,{period:P,phase:frac(off+i*.4),row:r});row.doors.push(q)}
    c.gates.push(row)
  }
  cp(158.6,0,7);cp(185,0,7)
  // Ski jump over the main line.
  pad('boost',0,188,7,2)
  for(let i=0;i<16;i++)slab(190+i*.62,190.62+i*.62,0,9.4,{top:(i+1)*.15,kind:'ramp'})
  slab(199.92,202,0,9.4,{top:2.4,kind:'ramp'});pad('launch',0,200.9,9.4,2,2.4);way(196,0,2.5);way(203,0,2.5)
  track(207,4.4,-.95,5.5,5,8)
  // Tangyuan football. Bowls on both sides are goals.
  slab(212,246,0,22);rail(212,246,10.85);rail(212,246,-10.85);cp(214.5,0,7);c.arena=[213,240];road(217,245,4.4)
  for(const x of [-6.6,-3.3,0,3.3,6.6])c.balls.push({x:x*m,z:-(x?223:226)})
  for(const x of [-7.4,7.4]){add('goal',x,241,5,3.2,.8);c.goals.push({x:x*m,z:-239,w:4.2,d:3});c.avoid.push({x:x*m,u:240.6,r:2.5})}
  cp(243.4,0,4.6)
  // Tangyuan pour down the hill. Lanes sway so the old yellow lines are no longer a free pass.
  for(let i=0;i<20;i++)slab(248.6+i*1.3,249.9+i*1.3,0,12.8,{top:(i+1)*.15,kind:'hill'})
  slab(274.6,284,0,13,{top:3});road(249,281,4.2);cp(279,0,5.5,3)
  const hill=mood===1?[-4.1,-2,0,2,4.1]:[-4.1,0,4.1]
  for(const x of hill)c.rollers.push({x:x*m,period:mood===1?2.15:2.5,phase:rng()*2.5,sway:1.7+rng()*.5})
  for(let i=0;i<20;i++)slab(284+i*.7,284.7+i*.7,0,10,{top:3-(i+1)*.15,kind:'slide',vz:-4})
  way(288,0,3);way(295,0,3)
  // Hop across the roofs of two passing trains, then the late chopsticks.
  slab(298,303.2,0,13);cp(299,0,5.5);way(302,0,4)
  track(306.2,5.4,-.12,4.4,3,7);slab(309.2,312.2,0,13);way(310.7,0,4)
  track(315.2,5.4,-.12,-4.8,3,8)
  slab(318.2,326.2,0,13);cp(318.8,0,5.5);way(319.4,0,4)
  sweep(side*-1.6,324.1,4.15,1.42)
  for(let i=-1;i<=1;i++)belt(325,339,i*4.35,4.3,i?5:7)
  slab(339,352,0,13);road(328,349,4.4);cp(340.5,0,5.5);sweep(0,346,6.75,-1.9)
  slab(352,366,0,44);pad('boost',-3.6,353,3,2);pad('boost',3.6,353,3,2);cp(354.5,0,20);way(357,0,4);way(364.8,0,2.2)
  c.balls.push({x:-5*m,z:-358},{x:5*m,z:-358})
  // The last train. One wide door, and a roof for everyone who made it.
  const T=c.train;T.len=62
  T.base=add('train',0,370.7,62,1.2,4.6,-1.2,{part:'base'});T.roof=add('train',0,370.7,62,.5,4.6,3.2,{part:'roof'})
  T.back=add('train',0,372.8,62,3.2,.4,0,{part:'back'})
  T.left=add('train',0,368.65,27,3.2,.5,0,{part:'wall'});T.right=add('train',0,368.65,27,3.2,.5,0,{part:'wall'})
  T.leafL=add('train',0,368.7,1,3.2,.3,0,{part:'leaf'});T.leafR=add('train',0,368.7,1,3.2,.3,0,{part:'leaf'})
  c.main.push({u:371,x:0,hw:.4,door:true})
  pose(c,0,[])
  return c
}
export function roadSpan(c,u){
  let min=Infinity,max=-Infinity
  for(const o of c.solids){
    if(o.kind!=='slab'&&o.kind!=='belt'&&o.kind!=='ramp'&&o.kind!=='hill'&&o.kind!=='slide')continue
    if(Math.abs(-o.z-u)<o.d/2+1.4){min=Math.min(min,o.x-o.w/2);max=Math.max(max,o.x+o.w/2)}
  }
  return Number.isFinite(min)?[min,max]:[-8,8]
}
export function paceCourse(c,difficulty){
  const k=difficulty==='easy'?.8:1
  if(c.paced===k)return c
  for(const q of c.sweeps){q.v0??=q.v;q.v=q.v0*k}
  c.paced=k
  return c
}
// How far the departure has come: 0 while boarding, 1 when the doors are shut.
const leaving=([from,shut],t)=>Math.max(0,t-from)/(shut-from+SHUT)
export const doorHalf=(t,doors=[DOORS,SECONDS-SHUT])=>4-2.7*clamp((t-doors[0])/(doors[1]-doors[0]),0,1)
export const trainAt=(c,t)=>c.m*5.5*leaving(c.doors,t)**2
export const barAngle=(q,t)=>q.phase+q.v*t
export const bunAt=(c,t)=>({x:c.bun.reach*Math.sin(c.bun.v*t+c.bun.phase),y:c.bun.y,z:c.bun.z})
const slope=u=>u<248.6?0:clamp(Math.ceil((u-248.6)/1.3)*.15,0,3)
// Every ball currently alive on the hill: {x,y,z}, y is its underside.
export function rolling(c,t,out=[]){
  out.length=0
  for(const [i,q] of c.rollers.entries()){
    const life=ROLL.drop+(ROLL.top-ROLL.end)/ROLL.speed+.55
    for(let age=(t+q.phase)%q.period,n=Math.floor((t+q.phase)/q.period);age<life;age+=q.period,n--){
      const roll=age-ROLL.drop,u=ROLL.top-Math.max(0,roll)*ROLL.speed,over=(ROLL.end-u)/ROLL.speed
      const smooth=clamp((u-248.6)/1.3*.15+.08,0,3)
      const sway=(q.sway||0)*Math.sin(t*.95+q.phase+i)
      out.push({id:i*100+(((n%100)+100)%100),x:clamp(q.x+sway,-5.6,5.6),z:-Math.max(u,247.3),y:roll<0?3+ROLL.lift*(1-(age/ROLL.drop)**2):over>0?-.5*G*over*over:smooth})
    }
  }
  return out
}
// Middle of the road at distance u, for the camera.
export function middle(c,u){
  const w=c.main;let i=1;while(i<w.length-1&&w[i].u<u)i++
  const a=w[i-1],b=w[i];return a.x+(b.x-a.x)*clamp((u-a.u)/(b.u-a.u||1),0,1)
}
export const gateLeft=(q,t)=>(.56-frac(t/q.period+q.phase))*q.period
export const gateOpen=(q,t)=>gateLeft(q,t)>0
// Poses every moving solid for time t. `fall` lists [tile, time stepped on].
export function pose(c,t,fall=[]){
  for(const q of c.boxes){
    const len=q.u1-q.u0,k=frac(q.at+t*Math.abs(q.v)/len),u=q.v>0?q.u0+k*len:q.u1-k*len
    q.z=-u;q.y=-ease(1-clamp(Math.min(k,1-k)*len/.8,0,1))*1.3
  }
  for(const row of c.gates)for(const q of row.doors){
    const k=frac(t/q.period+q.phase),s=.22/q.period
    q.y=-2.1*(k<.56?ease(clamp(k/s,0,1)):ease(clamp(1-(k-.56)/s,0,1)));q.rise=k>=.56&&k<.56+s
  }
  for(const l of c.lanes)for(const q of l.cars)q.x=(((q.at+l.phase+l.v*t)%l.span)+l.span)%l.span-l.span/2
  for(const q of c.tiles){q.y=-.55;q.drop=0}
  for(const [i,at] of fall){
    const q=c.tiles[i],k=t-at
    q.drop=k
    q.y=-.55-(k<SLUMP?0:k<REFORM-.35?Math.min(30,.5*G*(k-SLUMP)**2):Math.max(0,(REFORM-k)/.35)*1.2)
  }
  const T=c.train,x=trainAt(c,t),v=c.m*11*leaving(c.doors,t)/(c.doors[1]-c.doors[0]+SHUT),h=doorHalf(t,c.doors)
  T.x=x;T.half=h
  for(const q of [T.base,T.roof,T.back,T.left,T.right,T.leafL,T.leafR]){q.x=x;q.vx=v}
  T.left.x=x-17.5;T.right.x=x+17.5
  for(const [q,k] of [[T.leafL,-1],[T.leafR,1]]){q.w=Math.max(.02,4-h);q.x=x+k*(4-q.w/2)}
}

const inside=(p,o,r=.3)=>Math.abs(p.x-o.x)<o.w/2+r&&Math.abs(p.z-o.z)<o.d/2+r
const finished=(s,p)=>s.act.done.includes(p.id)
const award=(api,p,n,why)=>{p._.extra=(p._.extra||0)+n;api.score(p,n,why)}
function dashUseful(s,p){
  const c=s._.act.course,rolls=s._.act.rolls||[]
  if(p.hitch||p.rider)return true
  for(const q of c.sweeps)if(Math.hypot(p.x-q.x,p.z-q.z)<q.len+1.35)return true
  for(const q of c.boxes)if(q.y>-.4&&Math.abs(p.x-q.x)<q.w/2+1.15&&Math.abs(p.z-q.z)<q.d/2+1.45)return true
  for(const row of c.gates)for(const q of row.doors)if(Math.abs(p.z-q.z)<1.7&&Math.abs(p.x-q.x)<q.w/2+.85)return true
  const bun=bunAt(c,s.t)
  if(Math.hypot(p.x-bun.x,p.z-bun.z)<c.bun.r+2.3)return true
  for(const q of rolls)if(Math.hypot(p.x-q.x,p.z-q.z)<ROLL.r+1.9)return true
  return s.players.some(q=>q!==p&&!finished(s,q)&&q.ground&&p.z-q.z>.3&&p.z-q.z<4.4&&Math.abs(q.x-p.x)<1.45)
}
function respawn(s,api,p){
  delete p.crossTo;delete p.glide;p._.leaping=false
  if(finished(s,p)){const T=s._.act.course.train;api.place(p,{x:T.x+(api.rng()-.5)*20,y:4.6,z:-370.7,a:Math.PI/2});return}
  const m=p._,c=s._.act.course,at=m.cp===0&&m.security?c.security:c.cps[m.cp],b=m.brain
  // On the short ledge at the foot of the hill, spawning in mid-air
  // would carry a gliding rider off the lip before they could jump.
  const short=at.u>=HILL_GAP.call&&at.u<HILL_GAP.from
  api.place(p,{x:at.x+(api.rng()-.5)*Math.min(at.hw,4)*1.5,y:at.y+(short?0:1.5),z:-at.u,a:-Math.PI/2})
  if(short){p.ground=true;m.coyote=.1}
  m.boost=0;m.clean=0;m.dirty=true;b.wp=at.wp;b.path=null;b.best=at.u;b.bestT=s.t
}
function turnJump(s,p,k,dt){
  const u=-p.z,m=p._,c=s._.act.course
  if(p.ground||p.dash>0||p.tumble>0||p.hitch||p.rider||(k.y||0)>-.12){
    delete p.crossTo
    return
  }
  if(m.takeoff){
    const j=turnAt(u)
    if(j>=0){
      const q=landingFor(c,j)
      // A backwards or outward jump is never converted into a shortcut.
      const side=Math.sign(q.x-p.x)
      if((k.x||0)*side>=-.08&&Math.abs(q.x-p.x)<10.8){
        p.crossTo=j;m.arcSide=side;m.arcEnd=s.t+.97
      }
    }
  }
  if(p.crossTo==null)return
  const q=landingFor(c,p.crossTo)
  if(s.t>m.arcEnd||(k.x||0)*m.arcSide<-.08||p.y<-.22||p.z<q.z-1){
    delete p.crossTo
    return
  }
  // Capped lateral impulse followed by a soft brake. Gravity, collision
  // and the player's own glide still decide whether the landing succeeds.
  const left=Math.max(.18,m.arcEnd-s.t-.38)
  const vx=clamp((q.x-p.x)/left,-13,13)
  p.vx+=(vx-p.vx)*(1-Math.exp(-dt*29))
  p.vz=Math.min(p.vz,-9.1)
}
function tumbleDown(s,api,p){
  api.fx('splash',p,{pid:p.id});api.stat(p,'falls')
  const by=s.players.find(q=>q.id===p._.by)
  if(by&&by!==p)award(api,by,8,'送走')
  respawn(s,api,p)
}
function flatten(api,by,p,dx,dz,power){
  if(!api.hit(by,p,'slam',dx,dz,power))return false
  p.vy=Math.min(p.vy,4);p.inv=p.tumble+1.7;api.fx('flat',p,{pid:p.id});return true
}
function board(s,api,p,leap){
  const place=s.act.done.length;s.act.done.push(p.id)
  if(leap)s.act.leap.push(p.id)
  delete p.glide;p._.best=FINISH;p._.slow=0;p._.boost=0;p.stack=[];restoreDash(p)
  award(api,p,leap?LEAP:BONUS[place]||200,'上车')
  api.fx('board',p,{pid:p.id,place});api.fx('boom',{x:p.x,y:2,z:p.z},{pid:p.id})
  if(!place)depart(s,api,p)
  if(leap){
    const by=s.players.filter(q=>q!==p&&finished(s,q)).sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x))[0]
    if(by){award(api,by,LAST.help,'拉一把');api.fx('trick',p,{by:by.id,pid:p.id,move:'pull'})}
    api.say(p.name+' 最后一跃，'+(by?by.name+' 一把拽上车！':'挤上来了！'),p)
  }
  respawn(s,api,p)
}
function depart(s,api,p){
  const end=Math.max(LAST.soonest,s.t+LAST.wait+LAST.each*s.players.length)
  if(end>=s.t+s.left){api.say(p.name+' 第一个上车，行李从天而降！',p);return}
  s.left=end-s.t
  s.act.doors=s._.act.course.doors=[Math.max(s.t,end-LAST.close),end-SHUT].map(v=>Math.round(v*100)/100)
  api.say(p.name+' 第一个上车，列车 '+Math.ceil(s.left)+' 秒后开！',p)
}
const leaping=(p,T,side)=>p._.leaping&&!p.ground&&!p.tumble&&p.y>-1.5&&p.vz<-2&&Math.abs(p.x-T.x)<side
function restoreDash(p){
  if(p._.dashMod==null)return
  p._.mods.dash=p._.dashMod;p._.dashMod=null;p._.dashOk=false
}

// Catch a handle from behind. Neither suitcase is welded to the other:
// changing lanes, a gap or a fall can break the tow without teleporting anyone.
function hitch(s,api,p,q){
  if(p.z-q.z<.4||p._.dz>-.55||!p.ground||!q.ground||p.tumble||q.tumble||p._.freeRide>s.t||q._.freeRide>s.t)return false
  if(p.rider||p.hitch||q.rider||q.hitch)return false
  p.hitch=q.id;q.rider=p.id
  q.depart=s.t+.86
  p.dash=0;p.vz=q.vz*.85;p.vx=q.vx
  q._.brain.shake=q.bot&&api.rng()<(.25+.4*(q._.brain.skill||0))?s.t+.27+api.rng()*.4:Infinity
  api.fx('trick',q,{by:p.id,pid:q.id,move:'hitch'})
  return true
}
function rides(s,api){
  for(const p of s.players){
    if(!p.hitch)continue
    const q=s.players.find(q=>q.id===p.hitch)
    const broken=!q||finished(s,p)||finished(s,q)||p.tumble||q.tumble||p.y<-1||q.y<-1||flat(p,q)>4.2
    const hop=!broken&&q.vy>4&&!q.ground
    if(!broken&&!hop&&s.t<q.depart)continue
    delete p.hitch
    if(!q)continue
    delete q.rider;delete q.depart
    p._.freeRide=q._.freeRide=s.t+1.35
    if(broken)continue
    const winner=hop?q:p,loser=hop?p:q
    winner._.boost=Math.max(winner._.boost,hop?.78:1.1)
    winner.vz=Math.min(winner.vz,-15)
    // A small sideways nudge lets the follower actually pass the suitcase.
    if(!hop)winner.vx+=(winner.x<loser.x?-1:1)*5
    loser._.brake=s.t+.42
    api.fx('boost',winner,{pid:winner.id})
    api.fx('trick',loser,{by:winner.id,pid:loser.id,move:hop?'shake':'pass'})
    api.stat(winner,hop?'shaken':'passes')
  }
}

// Tangyuan are heavy, bouncy and belong to whoever touched them last.
function stepBalls(s,api,dt){
  const solids=s._.level.solids,balls=s.act.balls,r=BALL
  for(const b of balls){
    const m=b._
    if(m.wait>0){m.wait-=dt;if(m.wait<=0){Object.assign(b,{x:m.home.x,y:3,z:m.home.z});m.vx=m.vy=m.vz=0;m.by=null}continue}
    m.byT=Math.max(0,m.byT-dt);m.vy-=G*dt;b.y+=m.vy*dt
    const {top,base}=groundAt(s,{x:b.x,y:b.y,z:b.z},.45),rest=b.y<=top&&m.vy<=0
    if(rest){b.y=top;m.vy=m.vy<-5?-m.vy*.45:0;b.x+=(base?.vx||0)*dt;b.z+=(base?.vz||0)*dt}
    const f=Math.exp(-dt*(rest?.55:.1));m.vx*=f;m.vz*=f
    b.x+=m.vx*dt;b.z+=m.vz*dt
    for(const o of solids){
      if(b.y>=o.y+o.h-.45||b.y+r*2<=o.y)continue
      const nx=clamp(b.x,o.x-o.w/2,o.x+o.w/2),nz=clamp(b.z,o.z-o.d/2,o.z+o.d/2),dx=b.x-nx,dz=b.z-nz,d=Math.hypot(dx,dz)
      if(d>=r||d<1e-4)continue
      const into=(m.vx*dx+m.vz*dz)/d;b.x=nx+dx/d*r;b.z=nz+dz/d*r
      if(into<0){m.vx-=dx/d*into*1.7;m.vz-=dz/d*into*1.7}
    }
    for(const q of balls){
      if(q===b||q._.wait>0||Math.abs(q.y-b.y)>r*2)continue
      const d=flat(b,q);if(d>=r*2||d<1e-4)continue
      const nx=(q.x-b.x)/d,nz=(q.z-b.z)/d,push=(r*2-d)/2,k=(m.vx-q._.vx)*nx+(m.vz-q._.vz)*nz
      b.x-=nx*push;b.z-=nz*push;q.x+=nx*push;q.z+=nz*push
      if(k>0){m.vx-=nx*k*.95;m.vz-=nz*k*.95;q._.vx+=nx*k*.95;q._.vz+=nz*k*.95;q._.by=m.by??q._.by;q._.byT=Math.max(q._.byT,m.byT)}
    }
    for(const p of s.players){
      const reach=ballReach(p),d=flat(p,b)
      if(d>=reach||p.y>b.y+r*2+.1||p.y+1.4<b.y)continue
      if(p.y>b.y+r*1.25&&p.vy<=0){p.vy=12.5;p.ground=false;api.fx('jump',p,{pid:p.id});api.fx('boing',p,{pid:p.id});continue}
      const [nx,nz]=unit(b.x-p.x,b.z-p.z,p.a),gap=reach-d,along=p.vx*nx+p.vz*nz,into=-(m.vx*nx+m.vz*nz)
      b.x+=nx*gap*.7;b.z+=nz*gap*.7;p.x-=nx*gap*.3;p.z-=nz*gap*.3
      if(into>5.5&&into+along>5&&!(m.by===p.id&&m.byT>0)){
        const by=s.players.find(q=>q.id===m.by)
        if(flatten(api,by===p?null:by,p,m.vx,m.vz,.7)){m.vx*=.75;m.vz*=.75;continue}
      }
      const want=p.dash>0?21:Math.max(0,along)*1.22+.6,have=m.vx*nx+m.vz*nz
      if(want>have&&p.tumble<=0){
        m.vx+=nx*(want-have);m.vz+=nz*(want-have);m.by=p.id;m.byT=6
        if(p.dash>0){p.dash=0;p.vx*=.6;p.vz*=.6;m.vy=4.5;api.fx('kick',b,{pid:p.id});api.fx('slam',b,{by:p.id})}
      }
    }
    const goal=s._.act.course.goals.find(g=>Math.abs(b.x-g.x)<g.w/2&&Math.abs(b.z-g.z)<g.d/2)
    if(goal){
      const by=s.players.find(q=>q.id===m.by)
      api.fx('goal',{x:goal.x,y:2,z:goal.z},{pid:m.by});api.fx('boom',{x:goal.x,y:2.4,z:goal.z},{pid:m.by})
      if(by){award(api,by,30,'汤圆进碗');if(!finished(s,by))by._.boost=2;api.stat(by,'goals')}
      m.wait=5;b.y=-40
    }else if(b.y<PIT+.3||Math.abs(b.x)>30){m.wait=3;b.y=-40}
  }
}

// Rockets from the roof fall in an arc and splash, so runners can dodge them.
function battery(s,api,p){
  const k=p._.input||{},free=Math.hypot(k.ax||0,k.ay||0)>.05,ax=free?-k.ax:0,az=free?-k.ay:1
  let target=null,best=Infinity
  for(const q of s.players){
    if(finished(s,q)||q.y<-1)continue
    const d=flat(p,q),off=free?Math.acos(clamp(((q.x-p.x)*ax+(q.z-p.z)*az)/(d||1),-1,1)):0
    const cost=free?off*60+d*.1:d+(q._.shelter>0?40:0)
    if(d<95&&(!free||off<.3)&&cost<best){best=cost;target=q}
  }
  const speed=36,at=target?{x:target.x,y:target.y,z:target.z}:{x:p.x+ax*42,y:0,z:p.z+az*42}
  let T=clamp(flat(p,at)/speed,.25,2.6)
  if(target){at.x+=target.vx*T*.85;at.z+=target.vz*T*.85;T=clamp(flat(p,at)/speed,.25,2.6)}
  const [dx,dz]=unit(at.x-p.x,at.z-p.z),n=p._.mods.volley>1?3:1
  for(let i=0;i<n;i++){
    const w=(i-(n-1)/2)*.07+(api.rng()-.5)*.05,cw=Math.cos(w),sw=Math.sin(w)
    const b=api.shoot(p,dx*cw-dz*sw,dz*cw+dx*sw,{kind:'case',speed,y:1.3,vy:(at.y+.5-p.y-1.3)/T+6*T,gravity:12,life:T+1,power:n>1?.9:1.2,bounce:0});b._.shell=true
  }
  p.a=Math.atan2(dz,dx);api.fx('fire',p,{pid:p.id})
}

// Lowest rider and spread. Slow hands also run a little slower.
const SKILL={easy:[-.5,.8],normal:[0,1],hard:[.55,.45]}

export default {
  id:'rush',name:'末班春运',line:'跳板起飞，空中滑翔，滑铲钻杆。背后滑铲扒箱，前车起跳甩客',seconds:SECONDS,
  level(rng){
    const course=buildCourse(Math.floor(rng()*4294967296)>>>0)
    const spawns=Array.from({length:10},(_,i)=>({x:(i%5-2)*2.7,y:0,z:i<5?0:3.2,a:-Math.PI/2}))
    return {w:60,d:400,open:true,floor:null,grip:course.mood===0?.3:.36,solids:course.solids,spawns,course}
  },
  start(s,api){
    const course=paceCourse(s._.level.course,s.difficulty)
    // Clients rebuild the whole course from its seed.
    s.level={seed:course.seed,w:60,d:400}
    s._.act={course,balls:[],rolls:[],next:6,warned:false}
    s.act={done:[],leap:[],fall:[],balls:course.balls.map(h=>hidden({x:h.x,y:0,z:h.z},{home:h,vx:0,vy:0,vz:0,by:null,byT:0,wait:0}))}
    for(const p of s.players)Object.assign(p._,{cp:0,best:0,extra:0,boost:0,padT:0,shelter:0,slow:RIDE,clean:0,dirty:false,markU:0})
  },
  tick(s,api,dt){
    const a=s.act,{course:c,rolls}=s._.act,t=s.t
    a.fall=a.fall.filter(f=>t-f[1]<REFORM)
    a.poseAt=t+dt;pose(c,a.poseAt,a.fall);rolling(c,a.poseAt,rolls)
    rides(s,api)
    const bun=bunAt(c,t+dt),lead=Math.max(...s.players.map(p=>finished(s,p)?0:p._.best))
    const door=boardingWindow(c.train,c.doors,t)
    for(const p of s.players){
      const m=p._,u=-p.z
      m.padT=Math.max(0,m.padT-dt);m.boost=Math.max(0,m.boost-dt);m.shelter=Math.max(0,m.shelter-dt)
      if(finished(s,p)){this.roof(s,api,p);continue}
      const gap=lead-m.best
      m.slow=RIDE*(1+clamp((gap-14)/110,0,.24))*(m.boost>0?1.5:1)*(m.brake>t?.62:p.rider?.88:1)*(c.mood===0?.9:1)
      if(p.y<PIT+.5||Math.abs(p.x)>27){tumbleDown(s,api,p);continue}
      // Nobody rides a freight car out of the world.
      if(Math.abs(p.x)>11.5&&c.lanes.some(l=>Math.abs(u-l.u)<l.d/2+.6)){tumbleDown(s,api,p);continue}
      if(p.y>-1.2)m.best=Math.max(m.best,Math.min(u,FINISH-1))
      if(p.ground&&u>=c.security.u&&u<=44&&p.y>=0)m.security=true
      if(p.ground||p.tumble>0)delete p.crossTo
      p.score=Math.round(m.best/FINISH*500)+m.extra
      if(p.ground)for(let i=m.cp+1;i<c.cps.length;i++){const q=c.cps[i];if(u>=q.u&&u<q.u+16&&Math.abs(p.x-q.x)<=q.hw)m.cp=i}
      if(p.tumble>0){m.clean=0;m.dirty=true}
      for(const mark of MARKS)if(u>mark&&(m.markU||0)<mark){
        m.markU=mark
        if(!m.dirty){m.clean=(m.clean||0)+1;if(m.clean>=3){m.boost=Math.max(m.boost,1.05);api.fx('boost',p,{pid:p.id})}}
        m.dirty=false
      }
      const T=c.train
      if(p.ground||p.tumble)m.leaping=false
      else if(p.vy>0&&u>350)m.leaping=true
      if(u>368.6&&p.y<3&&p.y>-1&&Math.abs(p.x-T.x)<T.half+.4){board(s,api,p);continue}
      if(door.rescue&&u>door.line&&leaping(p,T,door.half)){board(s,api,p,true);continue}
      if(p.ground){
        for(const q of c.tiles)if(!q.drop&&inside(p,q,.1)&&p.y<.2)a.fall.push([q.i,Math.round(t*100)/100]),q.drop=.01
        for(const row of c.gates)for(const q of row.doors)if(q.rise&&inside(p,q,-.05)){
          p.vy=11.5;p.vz=-7;p.ground=false;p.tumble=.35;api.fx('jump',p,{pid:p.id});api.fx('toss',p,{pid:p.id})
        }
      }
      if(m.padT<=0)for(const q of c.pads)if(p.y-q.y<.35&&p.y-q.y>-.3&&inside(p,q,.2)){
        m.padT=.5;m.boost=q.kind==='launch'?.8:1.1;p.vz=Math.min(p.vz,-16);p.vx*=.5
        if(q.kind==='launch'){p.vy=12;p.ground=false;m.coyote=0;p.tumble=0}
        api.fx(q.kind,p,{pid:p.id});api.fx('dash',p,{pid:p.id})
      }
      if(p.inv>0)continue
      for(const q of c.sweeps){
        if(p.dash>0&&p.ground)continue
        const dx=p.x-q.x,dz=p.z-q.z;if(p.y>BAR.y+BAR.r||Math.hypot(dx,dz)>q.len+.5)continue
        for(let i=0;i<q.arms;i++){
          const g=barAngle(q,t+dt)+i*TAU/q.arms,x=Math.cos(g),z=Math.sin(g),along=dx*x+dz*z,side=dz*x-dx*z
          if(along<barStart||along>barEnd(q)||Math.abs(side)>barWidth(p))continue
          const k=Math.sign(q.v)
          if(api.hit(null,p,'slam',-z*k+x*.3,x*k+z*.3,.66))api.fx('whack',p,{pid:p.id})
          break
        }
      }
      if(Math.hypot(p.x-bun.x,p.z-bun.z)<c.bun.r+.4*p.size&&p.y<bun.y+c.bun.r&&p.y+1.4>bun.y-c.bun.r){
        const k=Math.sign(Math.cos(c.bun.v*t+c.bun.phase))||1
        if(api.hit(null,p,'slam',k,.2,.75))api.fx('whack',p,{pid:p.id})
      }
      for(const q of rolls){
        const d=Math.hypot(p.x-q.x,p.z-q.z);if(d>rollReach(p)||p.y>q.y+ROLL.r*2||p.y+1.2<q.y)continue
        if(p.y>q.y+ROLL.r*1.3){p.vy=12;p.ground=false;api.fx('boing',p,{pid:p.id})}else flatten(api,null,p,(p.x-q.x)*.4,1,.55)
      }
    }
    stepBalls(s,api,dt)
    for(const ball of a.balls){
      const m=ball._
      if(m.wait<=0&&Math.hypot(m.vx,m.vz)>3)ball.motion=[Math.round(m.vx*10),Math.round(m.vz*10),m.byT>0?m.by:null]
      else delete ball.motion
    }
    // Red packets land in front of whoever is far behind.
    if(t>=s._.act.next){
      s._.act.next=t+3.4
      for(const p of s.players){
        if(finished(s,p)||lead-p._.best<26||s.items.length>5)continue
        const u=-p.z+12,w=c.main.reduce((b,q)=>Math.abs(q.u-u)<Math.abs(b.u-u)?q:b),at={x:w.x,y:4,z:-w.u},{top,base}=groundAt(s,at,.6)
        if(top>-.2&&base&&base.kind!=='tile'&&base.kind!=='car'&&base.kind!=='train')api.item('envelope',at.x,top,at.z).hot=1
      }
      for(const o of s.items)if(o._.ttl>9)o._.ttl=9
    }
    if(t>=c.doors[1]-LAST.call-.8&&!s._.act.warned&&a.done.length<s.players.length){s._.act.warned=true;api.say('车门将关，到了站台再起跳！')}
    if(a.done.length===s.players.length&&s.left>4)s.left=4
  },
  // The camera on the roof looks back down the course, so controls are mirrored.
  roof(s,api,p){
    const m=p._,k=m.input||{},T=s._.act.course.train
    m.slow=0;m.inRoof=true
    if(p.y<2.4){respawn(s,api,p);return}
    if(p.tumble<=0&&p.dash<=0){
      const n=Math.max(1,Math.hypot(k.x||0,k.y||0));p.vx=-(k.x||0)/n*7.4;p.vz=-(k.y||0)/n*5.4
      p.a=Math.PI/2+clamp(-p.vx*.05,-.5,.5)
      p.z=clamp(p.z,-372.7,-368.7);p.x=clamp(p.x,T.x-30,T.x+30)
    }
  },
  end(s,api){
    if(s.act.leap.length)return
    const p=s.players.filter(q=>!finished(s,q)).sort((a,b)=>a.z-b.z)[0],gap=p?Math.max(1,Math.round(FINISH+p.z)):99
    if(gap<40)api.say(p.name+' 离车门只差 '+gap+' 米！',p)
  },
  onFall(s,api,p){respawn(s,api,p);return true},
  onPick(s,api,p,o){
    if(finished(s,p))return false
    if(o.kind==='envelope'){p._.boost=1.9;p.vz=Math.min(p.vz,-13);api.fx('boost',p,{pid:p.id});api.fx('dash',p,{pid:p.id})}
    return true
  },
  canDash(s,p){return p.ground||finished(s,p)},
  prepare(s,api,p,k,dt=1/30){
    if(finished(s,p)){
      restoreDash(p)
      // The reversed roof camera also applies to the first frame of a dash.
      if(p.dash===TUNE.dashTime){p._.dx*=-1;p._.dz*=-1;p.a+=Math.PI}
      return
    }
    if(!p.bot)turnJump(s,p,k,dt)
    // Ease out sideways drift on narrow platforms without braking forward.
    // Moving belts keep their longitudinal speed and a slide stays committed.
    if(!p.bot&&p.ground&&!p.dash&&!p.hitch&&!p.rider){
      const side=k.x||0
      const brake=Math.abs(side)<.08?9:p.vx*side<0?12:0
      if(brake)p.vx*=Math.exp(-brake*dt)
    }
    // Open a case as a glider while descending. No lift once below the track.
    if(k.fire&&p.vy<0&&!p.ground&&p.y>0){
      p.vy=Math.max(-3.8,p.vy)
      if(!p.glide)api.fx('boing',p,{pid:p.id})
      p.glide=true
    }else delete p.glide
    if(p.dash>0){
      if(dashUseful(s,p))p._.dashOk=true
      if(p._.dashMod==null)p._.dashMod=p._.mods.dash
      p._.mods.dash=(p._.dashOk?1:.52)*p._.dashMod
    }else if(p._.dashMod!=null){
      if(p._.dashOk){p._.boost=Math.max(p._.boost||0,.82);p._.clean=(p._.clean||0)+1}
      else{p._.brake=s.t+.32;p._.clean=0;p._.dirty=true}
      p._.mods.dash=p._.dashMod;p._.dashMod=null;p._.dashOk=false
    }
  },
  onFire(s,api,p){
    if(finished(s,p))battery(s,api,p)
    else p.fireCd=0
  },
  onHit(s,api,a,v,kind){
    if(kind==='slam'&&a&&!finished(s,a)&&!finished(s,v)&&hitch(s,api,a,v))return false
    if(kind==='shot'&&a&&finished(s,a)&&!finished(s,v)){
      if(v._.shelter>0)return false
      v._.shelter=2.6;award(api,a,5,'命中')
    }
  },
  onShot(s,api,b){
    for(const q of s.act.balls){
      if(q._.wait>0||Math.hypot(q.x-b.x,q.y+BALL-b.y,q.z-b.z)>BALL+.25)continue
      const m=b._,n=Math.hypot(m.vx,m.vz)||1
      q._.vx+=m.vx/n*8;q._.vz+=m.vz/n*8;q._.vy=Math.max(q._.vy,3);q._.by=b.owner;q._.byT=6;return true
    }
    if(b._.shell&&b._.vy<0&&b.z>-366&&b.y<groundAt(s,{x:b.x,y:b.y+.5,z:b.z},.1).top+.55){
      const a=s.players.find(p=>p.id===b.owner)
      for(const p of s.players)if(!finished(s,p)&&Math.hypot(p.x-b.x,p.z-b.z)<CASE_HIT&&Math.abs(p.y-b.y)<2)api.hit(a,p,'shot',p.x-b.x,p.z-b.z,1.2)
      api.fx('boom',b,{r:CASE_HIT,at:s.t});return true
    }
    return false
  },
  bot(s,api,p){
    const b=p._.brain,m=p._,{course:c,rolls}=s._.act,t=s.t,rng=api.rng,u=-p.z
    if(b.skill==null){const [low,span]=SKILL[s.difficulty];b.skill=low+span*rng();b.side=rng()<.5?-1:1;b.wp=0;b.off=rng()*2-1;b.best=0;b.bestT=0;b.go=rng()*.5;b.striker=rng()<.45}
    const sk=b.skill
    if(finished(s,p)){
      if(t>=(b.roam||0)){b.roam=t+.8+rng()*1.6;b.rx=rng()*2-1;b.shoot=t+rng()*.9}
      const foe=api.near(p,s.players,q=>finished(s,q)&&q.tumble<=0,3)
      const bump=foe&&p.dashCd<=0&&rng()<.012,[fx,fz]=foe?unit(foe.x-p.x,foe.z-p.z):[0,0]
      return bump?{x:-fx,y:-fz,dash:true}:{x:b.rx*.7,y:0,fire:t>=(b.shoot||0)&&t<(b.shoot||0)+.1,jump:rng()<.004}
    }
    if(t<b.go)return {}
    if(!b.path){b.path=c.main;b.cutting=false}
    if(b.path===c.main&&c.main[b.wp]?.u===121&&b.pick!==m.cp){b.pick=m.cp;if(rng()<.18+sk*.3){b.path=c.cut;b.wp=0}}
    let w=b.path[b.wp]
    while(b.path[b.wp+1]&&(Math.hypot(w.x-p.x,w.u-u)<2.4||u>w.u-.4&&Math.abs(p.x-w.x)<w.hw+2.2)){
      w=b.path[++b.wp];if(rng()<.4)b.off=clamp(b.off+(rng()-.5)*1.2,-1,1)
    }
    if(b.path===c.cut&&!c.cut[b.wp+1]&&u>151){b.path=c.main;b.wp=c.cutEnd;w=c.main[b.wp]}
    let tx=w.x+(w.door?c.train.x:0)+b.off*w.hw,tz=-w.u,jump=false,hold=false
    if(u>b.best+.8){b.best=u;b.bestT=t}
    if(t-b.bestT>2.6){b.bestT=t-1.4;b.off=rng()*2-1;b.mess=t+.45;b.mx=rng()*2-1}
    if(t<(b.mess||0))return {x:b.mx,y:-.5,jump:true}
    for(const q of c.avoid)if(q.u>u-.6&&q.u-u<7&&Math.abs(p.x-q.x)<q.r+.9){tx=q.x+(Math.sign(p.x-q.x)||b.side)*(q.r+1.5);tz=-(q.u+.6)}
    for(const row of c.gates){
      const d=row.u-u;if(d<-.4||d>8.5)continue
      let best=Infinity
      for(const q of row.doors){const wait=gateOpen(q,t+Math.max(.1,d/9))?0:3.4-sk;const cost=Math.abs(q.x-p.x)+wait;if(cost<best){best=cost;tx=q.x;tz=-(row.u+.9);b.shut=wait>0}}
      if(Math.abs(tx-p.x)>1&&d<2.2)tz=p.z-.4
      if(d<1.9&&d>.5&&b.shut&&p.vz<-5)jump=true
    }
    if(b.striker&&u>c.arena[0]&&u<c.arena[1]-4&&t-(b.kick??=t)<4.5){
      const q=s.act.balls.filter(q=>q._.wait<=0&&-q.z>u-.5&&-q.z<c.arena[1]).sort((x,y)=>flat(p,x)-flat(p,y))[0]
      if(q){
        const g=c.goals.reduce((x,y)=>flat(q,y)<flat(q,x)?y:x),[gx,gz]=unit(g.x-q.x,g.z-q.z),[bx,bz]=unit(q.x-p.x,q.z-p.z)
        if(gx*bx+gz*bz>.93){tx=g.x;tz=g.z;if(flat(p,q)<2.4&&p.dashCd<=0&&rng()<.2)return {x:gx,y:gz,dash:true}}
        else{tx=q.x-gx*2.1;tz=q.z-gz*2.1}
      }
    }
    for(const q of rolls){const d=-q.z-u;if(d>-.5&&d<7+sk*3&&Math.abs(q.x-p.x)<1.9&&u>247){const side=Math.sign(p.x-q.x)||b.side;tx=clamp(q.x+side*2.05,-5.8,5.8);tz=p.z-3.4}}
    let [dx,dz]=unit(tx-p.x,tz-p.z)
    const v=Math.hypot(p.vx,p.vz),full=TUNE.speed*m.slow*m.mods.speed
    // Where would a jump from here land? Moving roofs are extrapolated.
    const land=k=>{const tau=.22,f=tau*(1-Math.exp(-k/tau));return {x:p.x+dx*full*k-(dx*full-p.vx)*f,z:p.z+dz*full*k-(dz*full-p.vz)*f}}
    const safe=(at,k)=>nearSolids(s._.level,at.z,.15,o=>o.y+o.h>p.y-1.3&&o.y+o.h<p.y+1&&o.kind!=='box'&&Math.abs(at.z-o.z)<o.d/2+.15&&Math.abs(at.x-o.x-(o.kind==='car'?o.vx*k:0))<o.w/2+.1)
    if(p.ground){
      const near=k=>groundAt(s,{x:p.x+dx*k,y:p.y,z:p.z+dz*k}).top>p.y-1.1
      const base=groundAt(s,p).base
      if(!near(.55+v*.05)){
        if(safe(land(.7),.7)||rng()<.006-.005*sk){if(!(b.trip>t))jump=true}
        else hold=true
      }else if(!near(v*.3)&&!safe(land(.9),.9)&&base?.kind!=='tile')hold=true
      if(rng()<(1-sk)*.012)b.trip=t+.25
      const az=p.z+dz*(.8+v*.08)
      const ahead=nearSolids(s._.level,az,.5,o=>o.y+o.h>p.y+.45&&o.y+o.h<p.y+1.75&&o.y<p.y+1&&Math.abs(p.x+dx*1-o.x)<o.w/2+.4&&Math.abs(az-o.z)<o.d/2+.5)
      if(ahead&&!(b.trip>t))jump=true
      for(const q of c.sweeps){
        const x=p.x-q.x,z=p.z-q.z;if(Math.hypot(x,z)>q.len+.8)continue
        const arc=TAU/q.arms,k=Math.sign(q.v),eta=((((Math.atan2(z,x)-barAngle(q,t))*k)%arc+arc)%arc)/Math.abs(q.v)
        if(eta>.6)b.watch=null
        else if(eta<.42){b.watch??=rng()<.55+sk*.4;if(b.watch&&eta<.34)jump=true;if(b.watch&&eta<.26&&p.dashCd<=0)b.duck=true}
      }
    }
    const n=.79+sk*.15
    if(hold)return {x:p.vx>.6?-.6:p.vx<-.6?.6:0,y:p.vz<-1?.9:0}
    const foe=api.near(p,s.players,q=>!finished(s,q)&&q.tumble<=0&&(q.x-p.x)*dx+(q.z-p.z)*dz>0,11),fd=foe?flat(p,foe):99
    const clear=groundAt(s,{x:p.x+dx*5,y:p.y,z:p.z+dz*5}).top>p.y-1
    const nearBar=c.sweeps.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<q.len+1.2)
    const dash=p.ground&&clear&&p.dashCd<=0&&(b.duck||fd<2.6&&rng()<.05+sk*.05||v>7&&rng()<.01+sk*.02||nearBar&&rng()<.12+sk*.18)
    b.duck=false
    const [ax,ay]=foe?unit(foe.x-p.x,foe.z-p.z):[dx,dz]
    if(p.rider&&t>=b.shake&&p.ground&&clear)jump=true
    if(t>=c.doors[1]-LAST.call&&p.ground&&u>FINISH-9.5)jump=true
    const fire=!p.ground&&p.vy<-2&&p.y>.45
    return {x:dx*n,y:dz*n,ax:fire?ax:0,ay:fire?ay:0,jump,dash,fire}
  },
  hint(s,p){
    const done=s.act.done||[],[from,shut]=s.act.doors||[DOORS,SECONDS-SHUT]
    if(done.includes(p.id))return done.length===s.players.length?'全员上车，回家过年！':s.t>from?'站到门口上方，拉最后一个人上车加 20 分':'扔行李！把后面的人弹飞'
    const u=-p.z,rank=s.players.filter(q=>q!==p&&(done.includes(q.id)||-q.z>u)).length+1,left=Math.max(0,Math.round(FINISH-u))
    if(p.rider)return '有人扒箱！马上起跳甩掉他'
    if(p.hitch)return '扒住了！跟紧前车借力超车'
    if(p.ground&&p.dashCd<.1&&s.players.some(q=>!done.includes(q.id)&&q.ground&&!q.rider&&!q.hitch&&p.z-q.z>.4&&p.z-q.z<5&&Math.abs(q.x-p.x)<1.3))return '对准前车背后滑铲，扒箱超车'
    if(p.glide&&!p.ground)return '滑翔中 · 松手落地'
    if(!p.ground&&p.y>.65&&p.vy<0)return '按住滑翔延长滞空，松手落地'
    if(s.t>from)return '第'+rank+'名 还差'+left+'米，'+(s.t>shut-LAST.call&&u>FINISH-6?'对准车门！':'车要开了！')
    return '第'+rank+'名 离车门'+left+'米'
  }
}
