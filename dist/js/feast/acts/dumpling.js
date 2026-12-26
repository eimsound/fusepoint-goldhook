// 饺子大战: two hotpots, five stoves and every dumpling the family could fold.
// Heroes lead squads. Squads walk, fight and fly on their own.
import {TUNE,clamp,flat,shuffled,spawn,unit} from '../core.js'
import {combine} from '../cards.js'

export const TABLE={w:64,d:40},TURN={r:8.6,h:.25,orbit:5.9,safe:1.9,fast:1.5},LAKE={r:3.7,soup:3,h:.3,z:13.6},POT={r:3.1,h:2.5}
// Whatever a prop has above this height thins out in front of its own player.
export const SEE_FROM=.7
// How far a ladle reaches a rival.
export const SWEEP=4.6,SWEEP_DOT=.45
export const DISH={hit:2.35,land:3.6,chop:3.1,delay:1.75,boil:2.1,lip:1.6,plate:1.75,catch:4.5}
export const canReturn=p=>p?.hotDish===1&&!p.tumble&&p.dashCd<=Math.min(TUNE.dashBuffer+1/30,p.impact/30)
export const REACH=3.5
export const RALLY=1.55
export const TEAMS=['红汤队','清汤队']
export const KINDS=[
  {name:'猪肉饺',hp:130,dmg:10,every:.8,range:.75,speed:5.2,r:.42},
  {name:'虾仁饺',hp:66,dmg:9,every:1.05,range:6.6,speed:5.4,r:.4},
  {name:'辣椒饺',hp:50,dmg:34,every:1,range:.7,speed:6.8,r:.4,blast:2.3},
  {name:'炊事班长',hp:190,dmg:14,every:.8,range:.9,speed:5.6,r:.55},
  {name:'猪肉大元帅',hp:460,dmg:30,every:1.5,range:1.5,speed:4.7,r:1.05,blast:2.5},
  {name:'虾仁大将军',hp:240,dmg:27,every:1.15,range:8.6,speed:4.9,r:1,blast:1.6},
  {name:'辣椒大魔王',hp:210,dmg:34,every:1.6,range:1.7,speed:5.5,r:.95,blast:2.9}
]
export const WALK=0,FIGHT=1,FLY=2,DIZZY=3,ARRIVE=4
// The preview and the sweep use the same three nearest grounded soldiers.
export function ladleLoad(units,p,slot){
  return units.filter(u=>u.o===slot&&u.k<3&&u.st<FLY&&flat(u,p)<3.6)
    .sort((a,b)=>flat(a,p)-flat(b,p)).slice(0,3)
}
export const MAX_UNITS=60
const COST=3,G=24,CELL=3,COLS=24,ROWS=16,CAPTAIN=10,FILLER='cook'
const SHOW_POOL=['gold','chop','spin','rain','steam','packet']
const onBridge=(x,z)=>LAKES.some(o=>Math.abs(x-o.x)<5.6&&Math.abs(z-o.z)<.85)
const escort=(A,t,pot)=>A.units.filter(u=>u.t===t&&u.hp>0&&u.st!==ARRIVE&&flat(u,pot)<10).length
const ROUND=(kind,x,z,r,h,y=0)=>({x,y,z,w:r*2,h,d:r*2,r,kind})
const BOX=(kind,x,z,w,h,d,y=0)=>({x,y,z,w,h,d,kind})
// One half of the table. The other half is the same thing turned by 180 degrees.
const HALF=[
  ROUND('pot',-27,0,POT.r,POT.h),ROUND('steamer',-25.6,-12.6,2.5,1.9),
  ROUND('rice',-20.2,15.3,2.3,1.75),ROUND('teapot',-17.6,-15.6,1.9,2),
  ROUND('orange',-28.4,12.6,1.9,2.2),ROUND('sauce',-12.4,17.4,.8,3.2),
  ROUND('cup',-7.3,-17.4,.95,.85),ROUND('cup',-14.9,4.6,.95,.85),ROUND('cup',-24.4,7.4,.95,.85),
  BOX('mahjong',-13.9,-3.9,2.7,.9,1.45),BOX('mahjong',-6.6,17.6,2.7,.9,1.45),
  BOX('stove',-12,-10,2.6,.6,2.2),BOX('stove',-12,10,2.6,.6,2.2),
  ROUND('plate',-19.4,-5.8,1.65,.1),ROUND('plate',-19.4,0,1.65,.1),ROUND('plate',-19.4,5.8,1.65,.1)
]
export const STOVES=[[-12,-10],[-12,10],[0,0],[12,-10],[12,10]].map(([x,z])=>({x,z}))
export const POTS=[{x:-27,z:0},{x:27,z:0}],STEAMERS=[{x:-25.6,z:-12.6},{x:25.6,z:12.6}]
export const PLATES=[-1,1].flatMap(t=>[-1,0,1].map(i=>({x:t*19.4,z:t*i*5.8,k:i+1})))
export const LAKES=[-1,1].map(t=>({x:0,z:t*LAKE.z}))
const inSoup=(x,z)=>{
  const z0=z+LAKE.z,z1=z-LAKE.z,r2=LAKE.soup*LAKE.soup
  return (x*x+z0*z0<r2&&Math.abs(z0)>.75)||(x*x+z1*z1<r2&&Math.abs(z1)>.75)
}
export const ground=(x,z)=>{
  if(x*x+z*z<TURN.r*TURN.r)return TURN.h
  const z0=z+LAKE.z,z1=z-LAKE.z,r2=LAKE.r*LAKE.r
  return (x*x+z0*z0<r2||x*x+z1*z1<r2)?LAKE.h:0
}

export const pack=(u)=>[u.id,u.st|u.k<<3|u.t<<6|u.o<<7,Math.round(u.x*20),Math.round(u.z*20),Math.round(u.y*10),Math.round(u.a*10),Math.ceil(clamp(u.hp/KINDS[u.k].hp,0,1)*9)]
export const unpack=([id,c,x,z,y,a,hp])=>({id,st:c&7,k:c>>3&7,t:c>>6&1,o:c>>7,x:x/20,z:z/20,y:y/10,a:a/10,hp:hp/9})

export function level(){
  const {w,d}=TABLE,solids=[BOX('table',0,0,w,1.5,d,-1.5)]
  for(const t of [-1,1])solids.push(BOX('rim',0,t*(d/2-.3),w,.6,.6),BOX('rim',t*(w/2-.3),0,.6,.6,d-1.2))
  solids.push(ROUND('turn',0,0,TURN.r,TURN.h),BOX('stove',0,0,2.6,.6,2.2,TURN.h))
  for(const t of [-1,1])solids.push(ROUND('dish',t*TURN.orbit,0,1.75,.75,TURN.h))
  for(const {x,z} of LAKES){
    solids.push(ROUND('lake',x,z,LAKE.r,LAKE.h),BOX('chopsticks',x,z,11.4,.34,1.2,LAKE.h))
    for(const t of [-1,1])solids.push(BOX('rest',x+t*5.8,z,1,.3,2))
  }
  for(const o of HALF)solids.push(o,{...o,x:-o.x,z:-o.z})
  // Far enough from the pot that the follow camera starts above it, not behind it.
  const spawns=[-1,1].flatMap(t=>[-5.2,-2.6,0,2.6,5.2].map(z=>({x:t*17,y:0,z,a:t<0?0:Math.PI})))
  return {w,d,floor:null,open:true,face:true,solids:solids.map(o=>({...o})),spawns}
}

const playing=s=>s.phase==='play'&&s.act.win<0
const squad=(A,o)=>A.units.filter(u=>u.o===o)
const enemyOf=(A,t)=>A.units.filter(u=>u.t!==t&&u.st!==ARRIVE)
const heroes=(s,t)=>s.players.filter(p=>p.team===t)
const leadOf=(A,o)=>A.leadMap?A.leadMap[o]:A.leads.find(l=>l.o===o)
function credit(A,o,n){
  const l=leadOf(A,o);if(!l?.p)return
  l.acc+=n;const whole=Math.floor(l.acc);if(whole>0){l.acc-=whole;l.p.score+=whole}
}
const award=(api,l,n,why)=>{if(l?.p)api.score(l.p,n,why)}

function add(s,o,k,x,z,y=0){
  const A=s._.act,l=leadOf(A,o);let id=A.next
  while(A.units.some(u=>u.id===id))id=id%999+1
  A.next=id%999+1
  const u={id,o,k,t:l.t,x,z,y,vx:0,vy:0,vz:0,a:l.t?Math.PI:0,hp:KINDS[k].hp,st:y>1?ARRIVE:WALK,cd:.4,wait:0,tgt:null,look:0,by:-1,bomb:false,free:0}
  A.units.push(u);return u
}
function room(A,l,k){
  if(A.units.length>=MAX_UNITS+2)return false
  const mine=squad(A,l.o),same=mine.filter(u=>u.k===k).length
  return mine.length<A.cap&&A.units.length<MAX_UNITS||same===2&&mine.filter(u=>u.k>3).length<A.gmax
}
const plateUnder=p=>p.ground&&p.tumble<=0&&p.y<.6?PLATES.find(c=>flat(p,c)<DISH.plate):null
function selectPlate(p){
  const plate=plateUnder(p),m=p._
  if(m.counter!==plate){
    m.counter=plate;m.batch=0;m.plate=0
    if(plate)p.recipe=plate.k
  }
  return plate
}
function orderKind(A,l){
  if(l.p.recipe!=null)return l.p.recipe
  // Before a plate is chosen, complete a possible trio first.
  const kinds=[0,0,0]
  for(const u of A.units)if(u.o===l.o&&u.k<3)kinds[u.k]++
  const pair=kinds.findIndex(n=>n===2)
  return pair>=0?pair:Math.max(0,kinds.findIndex(n=>n===0))
}
function orderUnit(s,api,l,k,at,manual){
  const A=s._.act,p=l.p,m=p._,voucher=manual&&p.voucher
  if((!voucher&&A.flour[l.t]<COST)||m.orderedAt===s.t||!recruit(s,api,l,k,at,true))return false
  if(voucher)delete p.voucher
  else A.flour[l.t]-=COST
  m.orderedAt=s.t;m.plate=.38
  if(m.counter)m.batch=Math.min(3,m.batch+1)
  return true
}
function recruit(s,api,l,k,at,text){
  const A=s._.act;if(!room(A,l,k))return false
  const t=api.rng()*6.28,u=add(s,l.o,k,at.x+Math.cos(t)*.6,at.z+Math.sin(t)*.6,at.y||0)
  // New soldiers hop off the plate, so nobody misses that a dumpling was served.
  Object.assign(u,{st:FLY,vx:Math.cos(t)*2.6,vz:Math.sin(t)*2.6,vy:7.5,y:(at.y||0)+.2,safe:true})
  api.fx('recruit',at,{k,t:l.t,...(l.p?{pid:l.p.id}:{})})
  if(l.p&&text)api.stat(l.p,'recruits')
  merge(s,api,l);return true
}
// Three of a kind become one general, dropped from the ceiling.
function merge(s,api,l){
  const A=s._.act,mine=squad(A,l.o)
  if(mine.filter(u=>u.k>3).length>=A.gmax)return
  for(let k=0;k<3;k++){
    const same=mine.filter(u=>u.k===k);if(same.length<3)continue
    const three=same.slice(0,3),x=clamp(three.reduce((n,u)=>n+u.x,0)/3,-28,28),z=clamp(three.reduce((n,u)=>n+u.z,0)/3,-17,17)
    A.units=A.units.filter(u=>!three.includes(u))
    const u=add(s,l.o,k+4,x,z,15);u.vy=-4
    api.fx('general',{x,y:0,z},{k:k+4,t:l.t,o:l.o,...(l.p?{pid:l.p.id}:{})})
    if(l.p){l.p._.batch=3;api.stat(l.p,'merges');award(api,l,5,'大将登场')}
    return
  }
}
function fling(u,dx,dz,force,up,by=-1,extra){
  if(u.st===ARRIVE)return
  const heavy=u.k>3?.55:u.k===3?.7:1
  Object.assign(u,{st:FLY,vx:dx*force*heavy,vz:dz*force*heavy,vy:up*Math.sqrt(heavy),y:Math.max(u.y,ground(u.x,u.z)+.1),by,bomb:false,returned:false,safe:false,free:.45,tgt:null},extra)
}
function hurt(s,api,u,n,o=-1){
  if(u.hp<=0||u.st===ARRIVE)return
  u.hp-=n;if(u.hp>0)return
  const A=s._.act,l=leadOf(A,o)
  credit(A,o,u.k>3?3:u.k===3?1.5:.4)
  if(u.k===3)A.revive.push({o:u.o,t:s.t+6})
  if(l?.p&&flat(u,POTS[l.t])<10){credit(A,o,.5);api.stat(l.p,'saves')}
  if(u.k===6){api.fx('boom',{x:u.x,y:.6,z:u.z},{big:1});blast(s,api,u.x,u.z,3.8,46,u.t,u.o,9)}
}
// Damage in a circle. `up` above zero also throws everyone into the air.
function blast(s,api,x,z,r,dmg,team,o,up=0,source=null){
  const A=s._.act
  each(A,x,z,r,u=>{
    if(u===source||u.t===team||u.hp<=0||source&&u.returned&&u.bomb)return
    hurt(s,api,u,dmg,o)
    if(up&&u.hp>0){const [nx,nz]=unit(u.x-x,u.z-z,u.id);fling(u,nx,nz,up*.75,up,o)}
  })
  if(up>8)for(const p of s.players)if(p.team!==team&&p.y<2.4&&!(p.inv>0)&&Math.hypot(p.x-x,p.z-z)<r){
    const [nx,nz]=unit(p.x-x,p.z-z,p.a);api.launch(p,nx*up,up,nz*up,.55);p.inv=1.3;drop(s,api,p,1);api.fx('slam',p,{pid:p.id})
  }
}
const cellOf=(x,z)=>clamp(Math.floor((x+36)/CELL),0,COLS-1)+COLS*clamp(Math.floor((z+24)/CELL),0,ROWS-1)
function fill(A){
  for(const c of A.used)A.grid[c].length=0
  A.used.length=0
  for(const u of A.units){const c=cellOf(u.x,u.z);if(!A.grid[c].length)A.used.push(c);A.grid[c].push(u)}
}
function each(A,x,z,r,fn){
  const x0=clamp(Math.floor((x-r+36)/CELL),0,COLS-1),x1=clamp(Math.floor((x+r+36)/CELL),0,COLS-1)
  const z0=clamp(Math.floor((z-r+24)/CELL),0,ROWS-1),z1=clamp(Math.floor((z+r+24)/CELL),0,ROWS-1)
  const grid=A.grid
  for(let j=z0;j<=z1;j++){
    const row=j*COLS
    for(let i=x0;i<=x1;i++){
      const cell=grid[i+row]
      for(let k=0,len=cell.length;k<len;k++){
        const u=cell[k],dx=u.x-x,dz=u.z-z,lim=r+KINDS[u.k].r
        if(dx*dx+dz*dz<lim*lim)fn(u)
      }
    }
  }
}
// Flour bags burst out of a hero. They belong to whoever picks them up.
function drop(s,api,p,n){
  const A=s._.act,count=Math.min(n,Math.floor(A.flour[p.team]),24-s.items.length)
  for(let i=0;i<count;i++)bag(api,p.x,p.y+1.2,p.z)
  if(count>0)A.flour[p.team]-=count
}
function bag(api,x,y,z){const t=api.rng()*6.283,f=2.5+api.rng()*3;api.item('flour',x,y,z,{x:Math.cos(t)*f,y:5+api.rng()*3,z:Math.sin(t)*f,ttl:14})}
function hurtPot(s,api,t,n,o){
  const A=s._.act;if(!playing(s))return
  const boost=A.stoves[2]?.o===1-t?1.18:1
  const real=Math.min(A.pot[t],n*boost*(A.rush?1.45:1))
  A.pot[t]-=real;A.last[t]=s.t;credit(A,o,real/A.max*64)
  const ratio=A.pot[t]/A.max
  if(A.erupt[t]<2&&ratio<[.62,.28][A.erupt[t]]&&ratio>0)erupt(s,api,t)
  if(A.pot[t]<=0)win(s,api,1-t)
}
// A battered pot boils over: everybody nearby goes home by air mail.
function erupt(s,api,t){
  const A=s._.act,c=POTS[t];A.erupt[t]++
  for(const u of A.units)if(u.t!==t&&flat(u,c)<11){const [nx,nz]=unit(u.x-c.x,u.z-c.z);hurt(s,api,u,14);if(u.hp>0)fling(u,nx,nz,14+api.rng()*5,11+api.rng()*4)}
  for(const p of heroes(s,1-t))if(flat(p,c)<10&&!(p.inv>0)){const [nx,nz]=unit(p.x-c.x,p.z-c.z);api.launch(p,nx*17,12,nz*17,1);p.inv=1.8;drop(s,api,p,2);api.fx('slam',p,{pid:p.id})}
  A.flour[t]+=A.size*3
  api.fx('erupt',{x:c.x,y:2,z:c.z},{t})
}
function win(s,api,t){
  if(s.act.win>=0)return
  const A=s._.act;s.act.win=t;s.act.ev=null;A.gold=null;A.balls=[];s.left=4
  for(const u of A.units)u.bomb=false
  if(t<2){
    for(const p of heroes(s,t))api.score(p,15,'全队获胜')
    for(const u of A.units)if(u.t!==t){const a=api.rng()*6.28;u.st=u.st===ARRIVE?FLY:u.st;fling(u,Math.cos(a),Math.sin(a),6+api.rng()*9,12+api.rng()*8)}
    api.fx('ko',{x:POTS[1-t].x,y:2,z:0},{t:1-t})
  }else{for(const p of s.players)api.score(p,7,'平局');api.say('两锅都没翻，一起吃')}
}
function judge(s){
  const A=s._.act,own=t=>A.stoves.filter(g=>g.o===t).length
  const d=A.pot[0]-A.pot[1]||own(0)-own(1)||A.flour[0]-A.flour[1]
  return d>0?0:d<0?1:2
}

function fillOdd(s){
  if(s.players.length%2===0||s.players.some(p=>p.id===FILLER))return
  const used=new Set(s.players.map(p=>p.skin)),skin=[...Array(12).keys()].find(n=>!used.has(n))??s.players.length%12
  const cook=spawn({id:FILLER,name:'炊事班长',skin,bot:true,points:0},{x:0,y:0,z:0,a:0},combine([]))
  cook.cook=true;s.players.push(cook)
}
function seatTeams(s,api){
  const order=shuffled(s.players,api.rng),first=api.rng()<.5?1:0
  order.forEach((p,i)=>{p.team=(i%2)^first})
  const pts=t=>s.players.filter(p=>p.team===t).reduce((n,p)=>n+(p.points||0),0)
  const gap=Math.abs(pts(0)-pts(1))
  if(gap>=6){
    const strong=pts(0)>pts(1)?0:1
    const a=s.players.filter(p=>p.team===strong).sort((x,y)=>y.points-x.points)[0]
    const b=s.players.filter(p=>p.team!==strong).sort((x,y)=>x.points-y.points)[0]
    // Swap only when the stronger side would actually come closer to the other.
    if(a&&b&&Math.abs(gap-2*((a.points||0)-(b.points||0)))<gap){const t=a.team;a.team=b.team;b.team=t}
  }
}
function start(s,api){
  // Odd tables get a cook who fights like any other relative, then leaves before ranking.
  fillOdd(s);seatTeams(s,api)
  const count=[0,0];for(const p of s.players)count[p.team]++
  const spots=[0,1].map(t=>s._.level.spawns.slice(t*5,t*5+5))
  const seat=[0,0]
  for(const p of s.players){const at=spots[p.team][[2,1,3,0,4][seat[p.team]++%5]];api.place(p,at);p._.home={...at}}
  const leads=s.players.map((p,o)=>({o,p,t:p.team,acc:0,x:p.x,z:p.z,y:0,a:p.a}))
  const short=count[0]<count[1]?0:1,gap=Math.abs(count[0]-count[1])
  for(let i=0;i<gap;i++)leads.push({o:CAPTAIN+i,p:null,t:short,acc:0,x:POTS[short].x*.8,z:i*2,y:0,a:short?Math.PI:0,goal:null,look:0})
  const leadMap=[]
  for(const l of leads)leadMap[l.o]=l
  const size=leads.length/2,scale=Math.max(1.6,size)
  const lake=LAKES[api.rng()<.5?0:1]
  const A=s._.act={leads,leadMap,units:[],next:1,size:scale,cap:clamp(Math.floor((MAX_UNITS-gap)/leads.length),6,9),gmax:leads.length>=8?1:2,
    grid:Array.from({length:COLS*ROWS},()=>[]),used:[],flour:[scale*2,scale*2],pot:[0,0],max:460+scale*175,erupt:[0,0],last:[-9,-9],spit:[0,0],balls:[],
    steam:[1.5,1.5],revive:[],spin:0,omega:.13,rush:false,shows:shuffled(SHOW_POOL,api.rng).slice(0,3),
    showAt:[17+api.rng()*3,39+api.rng()*3,61+api.rng()*3],nextShow:0,gold:null,chop:null,spinT:0,treat:lake.z,
    stoves:STOVES.map(()=>({o:-1,p:0})),
    blocks:s._.level.solids.filter(o=>o.y+o.h>.55&&!['table','rim','chopsticks','turn'].includes(o.kind)).map(o=>({o,r:o.r||Math.hypot(o.w,o.d)*.42})),
    dishes:s._.level.solids.filter(o=>o.kind==='dish')}
  A.pot=[A.max,A.max]
  for(const l of leads){
    if(!l.p)add(s,l.o,3,l.x,l.z)
    // The first three line up ahead of their leader, never on top of him.
    for(let k=0;k<3;k++)add(s,l.o,k,l.x+(l.t?-1:1)*1.7,l.z+(k-1)*.8)
  }
  const corners=shuffled([[-28.2,-17.2],[-28.2,17.2],[28.2,-17.2],[28.2,17.2]],api.rng)
  for(let i=0;i<2;i++)api.item('flour',corners[i][0],.25,corners[i][1])
  for(const x of [-5.8,5.8])api.item('flour',x,LAKE.h+.12,lake.z)
  s.act={win:-1,ev:null,gold:null,help:-1}
  publish(s)
}
function publish(s){
  const A=s._.act,a=s.act
  a.hp=A.pot.map(n=>Math.ceil(n/A.max*100));a.fl=A.flour.map(Math.floor)
  a.st=A.stoves.map(g=>[g.o,Math.round(g.p*20)]);a.spin=A.spin;a.boil=A.erupt.slice();a.rush=A.rush?1:0
  a.u=A.units.map(pack)
  for(const l of A.leads)if(l.p){
    const p=l.p
    if(!room(A,l,orderKind(A,l)))p.full=true
    else delete p.full
    if(p.rally<=s.t)delete p.rally
  }
  if(A.peas){
    A.peas=A.peas.filter(q=>s.t-q[0]<.15)
    if(A.peas.length)a.peas=A.peas
    else delete a.peas
  }
  // Only the landing point and the number of ticks are public. A return
  // changes the team of the impact, never the soldier's original uniform.
  const landings=[],flights=[]
  for(const u of A.units)if(u.st===FLY&&u.bomb&&u.hp>0){
    const end=dishLanding(A,u)
    if(!end)continue
    const team=leadOf(A,u.by)?.t??u.t
    flights.push({id:u.id,end,team,returned:u.returned})
    landings.push([u.id,team,Math.round(end.x*100),Math.round(end.z*100),end.ticks,+!!u.returned])
  }
  if(landings.length)a.landings=landings
  else delete a.landings
  if(A.spinT>0||A.omega>.16)a.speed=A.omega
  else delete a.speed
  for(const p of s.players){
    if(p.swing&&s.t-p.swing[0]>=.2)delete p.swing
    if(p._.potStay>0)p.boil=Math.ceil(p._.potStay*30)
    else delete p.boil
    let closest=Infinity,warning=0,source
    for(const {id,end,team,returned} of flights){
      // Only a real landing inside the red ring warrants a counter. A pot
      // or a rebound can interrupt the arc long before it reaches the table.
      if(team===p.team||end.ticks>=closest||flat(p,end)>=DISH.hit)continue
      const t=end.ticks/30,y=p.ground?p.y:p.y+p.vy*t-TUNE.gravity*t*(t+1/30)/2
      if(p.inv>t||y>=1.45)continue
      warning=returned?2:1;closest=end.ticks;source=id
    }
    p._.incoming=source
    if(warning===1&&source===p._.catchId&&p._.catchBy>=s.t&&!p.tumble){p.returning=true;warning=0}
    else delete p.returning
    if(warning){p.hotDish=warning;p.impact=closest}
    else{delete p.hotDish;delete p.impact}
  }
  a.gold=A.gold&&[A.gold.x,A.gold.z,A.gold.y,Math.ceil(A.gold.hp/A.gold.max*9)]
}

function tick(s,api,dt){
  const A=s._.act
  if(s.act.win>=0){
    // Finish the victory toss without running combat, awarding late
    // ring-outs or giving the last flour pickup a chance to change rank.
    for(const u of A.units)if(u.st===FLY||u.st===ARRIVE){
      const edge=advanceDish(u,dt)
      if(edge==='out'){if(u.y<-9)u.hp=0;continue}
      const top=dishFloor(u)
      if(u.y<=top&&u.vy<=0){u.y=top;u.st=DIZZY}
    }
    A.units=A.units.filter(u=>u.hp>0)
    publish(s)
    return
  }
  turntable(s,api,dt)
  if(playing(s)){shows(s,api,dt);kitchens(s,api,dt)}
  fill(A);people(s,api,dt)
  for(const l of A.leads){
    if(l.p){l.x=l.p.x;l.z=l.p.z;l.y=l.p.y;l.a=l.p.a}
    else captain(s,l)
  }
  army(s,api,dt);spits(s,api,dt)
  if(A.gold)gold(s,api,dt)
  for(const r of A.revive)if(s.t>=r.t){r.done=true;const c=STEAMERS[leadOf(A,r.o).t],u=add(s,r.o,3,c.x,c.z*.7);u.st=WALK}
  A.revive=A.revive.filter(r=>!r.done)
  if(s.act.win<0&&s.left<=1e-6)win(s,api,judge(s))
  publish(s)
}
// The lazy Susan carries people, dishes and dropped bags along.
function turntable(s,api,dt){
  const A=s._.act
  A.spinT=Math.max(0,A.spinT-dt)
  A.omega+=((A.spinT>0?2.7:.13)-A.omega)*Math.min(1,dt*(A.spinT>0?1.6:1.1))
  const w=A.omega*dt;A.spin=(A.spin+w)%(Math.PI*2)
  A.dishes.forEach((o,i)=>{const t=A.spin+i*Math.PI;o.x=Math.cos(t)*TURN.orbit;o.z=Math.sin(t)*TURN.orbit})
  const c=Math.cos(w),n=Math.sin(w)
  const carry=o=>{const x=o.x*c-o.z*n;o.z=o.x*n+o.z*c;o.x=x}
  for(const p of s.players){
    const r=Math.hypot(p.x,p.z);if(!p.ground||r>TURN.r||p.y>1.4)continue
    carry(p);p.a+=w
    if(A.omega>TURN.fast&&r>TURN.safe){
      const [nx,nz]=unit(p.x,p.z);api.launch(p,nx*9-nz*11,8.5,nz*9+nx*11,.8);drop(s,api,p,1);api.fx('slam',p,{pid:p.id});api.stat(p,'spun')
    }
  }
  for(const o of s.items)if(o._.rest&&Math.hypot(o.x,o.z)<TURN.r)carry(o)
  for(const u of A.units){
    const r=Math.hypot(u.x,u.z);if(r>TURN.r||u.st===FLY||u.st===ARRIVE)continue
    carry(u);if(A.omega>TURN.fast&&api.rng()<dt*3){const [nx,nz]=unit(u.x,u.z,u.id);fling(u,nx*.6-nz*.8,nz*.6+nx*.8,12,9+api.rng()*4,-1,{safe:true})}
  }
}
// Three spectacles from a larger pool, then a sprint finish.
function shows(s,api,dt){
  const A=s._.act,i=A.nextShow
  if(i<3&&s.t>=A.showAt[i]){
    A.nextShow++;const k=A.shows[i]
    if(k==='gold'){const n=60+s.players.length*34;A.gold={x:0,z:0,y:16,vx:0,vz:0,vy:0,hp:n,max:n,ttl:16,near:0};s.act.ev={k,t:16};api.fx('show',{x:0,z:0},{k})}
    if(k==='spin'){A.spinT=6;s.act.ev={k,t:6};api.fx('show',{x:0,z:0},{k})}
    if(k==='chop'){A.chop={n:4,t:0};api.fx('show',{x:0,z:0},{k})}
    if(k==='rain'){for(let n=0;n<8;n++)bag(api,(api.rng()-.5)*34,1.4,(api.rng()-.5)*20);s.act.ev={k,t:8};api.fx('show',{x:0,z:0},{k});api.say('天上掉面粉了')}
    if(k==='steam'){for(const l of A.leads)recruit(s,api,l,wanted(A,l.o,api),{...STEAMERS[l.t],y:1.9});s.act.ev={k,t:6};api.fx('show',{x:0,z:0},{k});api.say('蒸笼开锅，全员加兵')}
    if(k==='packet'){for(const [x,z] of [[-28.2,-17.2],[28.2,17.2],[-28.2,17.2],[28.2,-17.2]])api.item('flour',x,.3,z);s.act.ev={k,t:10};api.fx('show',{x:0,z:0},{k});api.say('桌角的红包开了')}
  }
  if(!A.rush&&s.left<=16){
    A.rush=true;api.fx('show',{x:0,z:0},{k:'rush'})
    for(const l of A.leads)recruit(s,api,l,wanted(A,l.o,api),STEAMERS[l.t])
  }
  if(s.act.ev&&s.act.ev.k!=='chop'&&(s.act.ev.t-=dt)<=0)s.act.ev=null
  const c=A.chop;if(!c)return
  if((c.t-=dt)>0){s.act.ev.t=Math.max(0,c.t);return}
  if(s.act.ev?.k==='chop'){
    const {x,z}=s.act.ev,team=-1
    for(const p of s.players)if(Math.hypot(p.x-x,p.z-z)<DISH.chop&&!(p.inv>0)){
      const [nx,nz]=unit(p.x-x,p.z-z,p.a);api.launch(p,nx*8,15,nz*8,1.1);p.inv=2;drop(s,api,p,2);api.fx('slam',p,{pid:p.id});api.stat(p,'chopped')
    }
    for(const u of A.units)if(Math.hypot(u.x-x,u.z-z)<3.4&&u.st!==ARRIVE){hurt(s,api,u,30);if(u.hp>0){const [nx,nz]=unit(u.x-x,u.z-z,u.id);fling(u,nx,nz,7+api.rng()*4,12+api.rng()*4,team)}}
    api.fx('chop',{x,y:0,z},{at:s.t})
  }
  if(c.n--<=0){A.chop=null;s.act.ev=null;return}
  // Grandma feeds the side that is winning, so chopsticks help the other one.
  const lead=judge(s),pool=A.units.filter(u=>(lead===2||u.t===lead)&&u.st<FLY&&flat(u,POTS[u.t])>8),at=pool.length?api.pick(pool):{x:(api.rng()-.5)*20,z:(api.rng()-.5)*16}
  c.t=DISH.delay;s.act.ev={k:'chop',x:clamp(at.x,-26,26),z:clamp(at.z,-16,16),t:c.t}
}
const wanted=(A,o,api)=>{
  const mine=squad(A,o),n=[0,1,2].map(k=>mine.filter(u=>u.k===k).length)
  if(api.rng()<.55){let best=-1;for(let k=0;k<3;k++)if(n[k]&&n[k]<3&&n[k]>(best<0?0:n[best]))best=k;if(best>=0)return best}
  return Math.floor(api.rng()*3)
}
function kitchens(s,api,dt){
  const A=s._.act,own=[0,0]
  A.stoves.forEach((g,i)=>{
    const at=STOVES[i],here=[0,0],who=[]
    for(const l of A.leads){
      const p=l.p||A.units.find(u=>u.o===l.o&&u.k===3)
      if(p&&(p.y||0)<2&&!(p.tumble>0)&&flat(p,at)<REACH){here[l.t]++;who.push(l)}
    }
    const push=Math.sqrt(here[1])-Math.sqrt(here[0]),home=g.o<0?0:g.o?1:-1
    if(push)g.p=clamp(g.p+push*dt*.42,-1,1)
    else if(!here[0])g.p+=clamp(home-g.p,-dt*.25,dt*.25)
    if(g.o>=0&&g.p*home<=0){g.o=-1;api.fx('stoveOff',{...at,y:.8},{i})}
    if(Math.abs(g.p)>=1&&g.o!==(g.p>0?1:0)){
      g.o=g.p>0?1:0;api.fx('stove',{...at,y:.8},{i,t:g.o});A.flour[g.o]+=2
      for(const l of who)if(l.t===g.o){
        award(api,l,2,'占灶台')
        if(l.p){
          // A companion cannot spend my capture reward. The automatic
          // plate and the team steamer only ever draw from shared flour.
          l.p.voucher=true
          api.stat(l.p,'stoves')
        }
      }
    }
    if(g.o>=0)own[g.o]++
  })
  for(const i of [0,3])if(A.stoves[i].o>=0){
    const t=A.stoves[i].o,at=STOVES[i]
    for(const u of A.units)if(u.t===t&&u.st<FLY&&flat(u,at)<4.2)u.hp=Math.min(KINDS[u.k].hp,u.hp+8*dt)
  }
  const gap=(A.pot[0]-A.pot[1])/A.max,help=Math.abs(gap)<.18?-1:gap>0?1:0
  if(help>=0&&s.act.help!==help)api.say('姥姥偏心：'+TEAMS[help]+'面粉多两成')
  s.act.help=help
  for(const t of [0,1]){
    const rate=(.18+own[t]*.28)*A.size*(help===t?1.22:1)*(A.rush?2:1)
    A.flour[t]=Math.min(30,A.flour[t]+rate*dt)
    // Side stoves by the shrimp plates hurry the steamer along.
    A.steam[t]-=dt*( [1,4].some(i=>A.stoves[i].o===t)?1.35:1)
    // The steamer only spends what nobody is saving for a recruiting plate.
    if(A.steam[t]<=0&&A.flour[t]>=COST+A.size*1.2){
      const team=A.leads.filter(l=>l.t===t).sort((a,b)=>squad(A,a.o).length-squad(A,b.o).length),l=team[0],k=wanted(A,l.o,api)
      if(recruit(s,api,l,k,{...STEAMERS[t],y:1.9})){A.flour[t]-=COST;A.steam[t]=.55}else A.steam[t]=.4
    }
  }
}

// A tossed dumpling stays on its own roster. Only this flight's impact
// changes sides. The original cook can still sidestep the return.
function serveBack(s,api){
  const A=s._.act
  for(const p of s.players)if(p.dash>0&&!p._.charging&&p.hotDish===1){
    // Early counters still have to meet the dumpling. Keep the ladle up
    // for the signalled flight alone once the ordinary sweep has ended.
    p._.catchId=p._.incoming;p._.catchBy=s.t+p.impact/30
    p._.catchUntil=s.t+.56
  }
  for(const u of A.units){
    if(!u.bomb||u.returned||u.st!==FLY||u.hp<=0)continue
    const cook=leadOf(A,u.by)?.p
    if(!cook)continue
    const p=api.near(u,s.players,q=>{
      if(q.team===u.t||q.tumble>0||Math.abs(q.y-u.y)>=3.2)return false
      const signalled=q._.catchId===u.id&&q._.catchBy>=s.t
      if(!signalled&&!q.dash&&!(q._.catchUntil>=s.t))return false
      if(u.vx*(q.x-u.x)+u.vz*(q.z-u.z)>-6)return true
      // The danger ring can still hit a cook just after the dish has
      // crossed their head. Honour only that specific, still-live warning.
      const end=signalled&&dishLanding(A,u)
      return end&&flat(q,end)<DISH.hit
    },DISH.catch)
    if(!p)continue
    const [x,z]=unit(cook.x-u.x,cook.z-u.z)
    const time=.72
    const o=s.players.indexOf(p)
    fling(u,x,z,Math.min(20,flat(u,cook)/time),G*time/2-(u.y-ground(cook.x,cook.z))/time,o,{bomb:true,returned:true,safe:true})
    if(p._.lastServe>s.t)continue
    p._.lastServe=s.t+.35
    api.stat(p,'returns');api.fx('smack',u,{pid:p.id})
    api.fx('trick',p,{by:p.id,pid:cook.id,move:'serve'})
  }
}
function people(s,api,dt){
  const A=s._.act
  serveBack(s,api)
  for(const p of s.players){
    const m=p._,l=leadOf(A,s.players.indexOf(p))
    m.plate=Math.max(0,(m.plate||0)-dt)
    if(p.ground&&p.tumble<=0&&p.y<1&&LAKES.some(o=>Math.hypot(p.x-o.x,p.z-o.z)<LAKE.soup)&&p.y<LAKE.h+.15){
      const o=LAKES[p.z>0?1:0],[nx,nz]=unit(p.x-o.x,p.z-o.z,p.a)
      api.launch(p,nx*7,12,nz*7,.5);p.inv=Math.max(p.inv,.9);api.fx('scald',p,{pid:p.id});api.stat(p,'scalded');drop(s,api,p,1)
    }
    if(s.act.win>=0)continue
    const foePot=POTS[1-p.team]
    if(flat(p,foePot)<POT.r+DISH.lip&&p.y<POT.h){
      m.potStay=(m.potStay||0)+dt
      if(m.potStay>DISH.boil&&!(p.inv>0)){
        m.potStay=0;const [nx,nz]=unit(p.x-foePot.x,p.z-foePot.z,p.a)
        api.launch(p,nx*11,10,nz*11,.7);p.inv=1.2;drop(s,api,p,1);api.fx('scald',p,{pid:p.id});api.stat(p,'scalded')
      }
    }else m.potStay=0
    const c=selectPlate(p)
    // Staying put makes one batch, not an endless drain on the shared
    // flour. A manual order on the same tick goes through only once.
    if(c&&m.plate<=0&&m.batch<3)orderUnit(s,api,l,c.k,{x:c.x,z:c.z,y:.2},false)
    if(p.dash>0){
      if(!m.charging){
        m.charging=true;m.potHit=false
        p.swing=[s.t,p.x,p.z,Math.atan2(m.dz,m.dx)]
        // Sweep the ladle without moving the cook. Only the first sweep hits each rival.
        for(const q of s.players){
          if(q.team===p.team||flat(p,q)>SWEEP||Math.abs(q.y-p.y)>2||m.met.has(q.id))continue
          if((q.x-p.x)*m.dx+(q.z-p.z)*m.dz<flat(p,q)*SWEEP_DOT)continue
          m.met.add(q.id);api.hit(p,q,'slam',m.dx,m.dz,.85)
        }
        const near=m.catchUntil>=s.t?[]:ladleLoad(A.units,p,l.o)
        if(!p.bot&&(near.length||!p.hotDish&&!m.met.size&&flat(p,foePot)>POT.r+2.5&&
          !A.units.some(u=>u.t!==p.team&&flat(p,u)<3.2)))api.fx('ladle',p,{pid:p.id,n:near.length})
        near.forEach((u,i)=>{const t=(i-(near.length-1)/2)*.2,c=Math.cos(t),n=Math.sin(t);u.x+=(p.x-u.x)*.4;u.z+=(p.z-u.z)*.4;fling(u,m.dx*c-m.dz*n,m.dz*c+m.dx*n,10+i,9+i*.8,l.o,{bomb:true,safe:true})})
      }
      each(A,p.x+m.dx*1.25,p.z+m.dz*1.25,1.7*p.size,u=>{
        if(u.t===p.team||u.bomb||u.free>0||u.st===ARRIVE||Math.abs(u.y-p.y)>2.4)return
        const force=(12+api.rng()*6)*m.mods.knock,side=(api.rng()-.5)*.7
        hurt(s,api,u,u.k>3?26:10,l.o)
        if(u.hp>0)fling(u,m.dx-m.dz*side,m.dz+m.dx*side,force,8.5+api.rng()*4.5,l.o)
        api.fx('smack',{x:u.x,y:u.y+.6,z:u.z},{pid:p.id});api.stat(p,'flung')
      })
      const foe=POTS[1-p.team]
      if(!m.potHit&&flat(p,foe)<POT.r+2.5&&p.y<POT.h){
        m.potHit=true
        const n=escort(A,p.team,foe),dmg=n>=3?20:n>=1?11:6
        hurtPot(s,api,1-p.team,dmg,l.o);const [nx,nz]=unit(p.x-foe.x,p.z-foe.z);api.launch(p,nx*8,6,nz*8,.3);api.fx('clang',{x:foe.x+nx*POT.r,y:1.3,z:foe.z+nz*POT.r},{t:1-p.team,pid:p.id})
      }
    }else m.charging=false
    // Landing on a soldier squashes it and bounces the relative back up.
    if(p.vy<-2&&p.tumble<=0&&!p.ground)each(A,p.x,p.z,.5,u=>{
      const top=u.y+(u.k>3?2.3:1)
      if(u.t===p.team||p.vy>0||u.st>=FLY||p.y>top+.5||p.y<top-.8)return
      p.vy=9.5;hurt(s,api,u,u.k>3?20:34,l.o);u.st=DIZZY;u.wait=.8;api.fx('stomp',{x:u.x,y:u.y+.4,z:u.z},{pid:p.id})
    })
  }
}
// The lonely team gets a flag bearer who plans like a modest player.
function captain(s,l){
  const A=s._.act,u=A.units.find(v=>v.o===l.o&&v.k===3)
  if(!u){Object.assign(l,{x:STEAMERS[l.t].x*.9,z:STEAMERS[l.t].z*.6});return}
  if(s.t>=l.look){
    l.look=s.t+1.5;const free=STOVES.map((g,i)=>({...g,i})).filter(g=>A.stoves[g.i].o!==l.t).sort((a,b)=>flat(a,u)-flat(b,u))
    l.goal=squad(A,l.o).length>=4&&s.t>30||!free.length?{x:POTS[1-l.t].x+(l.t?1:-1)*(POT.r+2),z:1}:{x:free[0].x+(l.t?2:-2),z:free[0].z+1}
  }
  l.x=u.x;l.z=u.z;l.y=u.y;l.a=u.a
}

function army(s,api,dt){
  const A=s._.act,fight=playing(s),index=new Map()
  for(const u of A.units){
    const K=KINDS[u.k],l=leadOf(A,u.o);u.free=Math.max(0,u.free-dt);u.cd-=dt
    if(u.st===ARRIVE){
      u.vy-=30*dt;u.y+=u.vy*dt;const top=ground(u.x,u.z)
      if(u.y<=top){u.y=top;u.st=DIZZY;u.wait=.35;api.fx('thud',{x:u.x,y:top,z:u.z},{k:u.k,t:u.t,at:s.t});blast(s,api,u.x,u.z,DISH.land,26,u.t,u.o,9)}
      continue
    }
    if(u.st===FLY){fly(s,api,u,dt);continue}
    if(u.st===DIZZY){if((u.wait-=dt)<=0)u.st=WALK;continue}
    const n=index.get(u.o)||0;index.set(u.o,n+1)
    const rally=u.k<3&&l.p?.rally>s.t
    if(rally)u.tgt=null
    else if(s.t>=u.look){u.look=s.t+.22+(u.id%7)*.02;u.tgt=fight?seek(s,u,l):null}
    let tx,tz,stop=.3,speed=K.speed,on=null
    if(rally){
      const angle=l.a+Math.PI+((n%6)-2.5)*.63
      tx=l.x+Math.cos(angle)*1.55;tz=l.z+Math.sin(angle)*1.55;speed=10.5
    }else if(u.tgt&&(u.tgt.hp>0||u.tgt.pot!=null)){
      on=u.tgt;tx=on.x;tz=on.z;stop=K.range+K.r+(on.pot!=null?POT.r:KINDS[on.k].r)
    }else if(u.k===3){tx=l.goal?.x??u.x;tz=l.goal?.z??u.z;stop=1}
    else{
      const row=n>>1,back=u.k>3?-.4:.15+row*.6,side=(n%2?1:-1)*(1.55+row*1.05+(u.k>3?1.1:0)),c=Math.cos(l.a),q=Math.sin(l.a)
      tx=l.x-c*back-q*side;tz=l.z-q*back+c*side;speed=Math.min(8.6,Math.max(2,flat(u,{x:tx,z:tz})*2.6))
    }
    let dx=tx-u.x,dz=tz-u.z;const d=Math.hypot(dx,dz)||1;dx/=d;dz/=d
    const go=d>stop
    if(on&&!go){u.st=FIGHT;u.a=Math.atan2(dz,dx);if(u.cd<=0){u.cd=K.every*(.9+api.rng()*.2);strike(s,api,u,on)}}
    else if(u.st===FIGHT&&u.cd<K.every*.4)u.st=WALK
    // Look ahead for bowls and soup, then lean sideways around them.
    if(go){
      let lean=0
      const dodge=(x,z,r)=>{
        const ox=x-u.x,oz=z-u.z,ahead=ox*dx+oz*dz;if(ahead<=0||ahead>r+3||ahead>d+r*.4)return
        const off=ox*dz-oz*dx;if(Math.abs(off)<r+K.r)lean+=(off>0||off===0&&u.id%2?1:-1)*(1-Math.abs(off)/(r+K.r)*.7)*1.5
      }
      for(const b of A.blocks)if(on?.pot==null||b.o.kind!=='pot')dodge(b.o.x,b.o.z,b.r)
      const bridging=onBridge(u.x,u.z)||onBridge(l.x,l.z)||onBridge(tx,tz)
      for(const o of LAKES)if(!bridging)dodge(o.x,o.z,LAKE.r)
      const [vx,vz]=unit(dx-dz*lean,dz+dx*lean);dx=vx;dz=vz
    }
    const f=Math.min(1,dt*9);u.vx+=((go?dx*speed:0)-u.vx)*f;u.vz+=((go?dz*speed:0)-u.vz)*f
    if(Math.hypot(u.vx,u.vz)>.8&&u.st===WALK)u.a=Math.atan2(u.vz,u.vx)
    let px=0,pz=0
    each(A,u.x,u.z,K.r,v=>{
      if(v===u||v.st===FLY||v.st===ARRIVE)return
      const gap=K.r+KINDS[v.k].r,ox=u.x-v.x,oz=u.z-v.z,r=Math.hypot(ox,oz)
      if(r<gap){const [nx,nz]=unit(ox,oz,u.id*2.4),w=KINDS[v.k].r/gap;px+=nx*(gap-r)*w;pz+=nz*(gap-r)*w}
    })
    u.x+=u.vx*dt+px*.5;u.z+=u.vz*dt+pz*.5
    for(const b of A.blocks)out(u,b.o.x,b.o.z,b.r+K.r)
    for(const o of LAKES)if(!onBridge(u.x,u.z))out(u,o.x,o.z,LAKE.soup+.25)
    u.x=clamp(u.x,-31.2+K.r,31.2-K.r);u.z=clamp(u.z,-19.2+K.r,19.2-K.r);u.y=onBridge(u.x,u.z)?LAKE.h:ground(u.x,u.z)
  }
  A.units=A.units.filter(u=>u.hp>0)
}
function out(u,x,z,r){
  const dx=u.x-x,dz=u.z-z,d=Math.hypot(dx,dz);if(d>=r)return
  const [nx,nz]=unit(dx,dz,u.id);u.x=x+nx*r;u.z=z+nz*r
}
function seek(s,u,l){
  const A=s._.act,K=KINDS[u.k],sight=Math.max(6.5,K.range+1.6),leash=u.k===3?99:u.k>3?14:11.5
  let best=Infinity,found=null
  each(A,u.x,u.z,sight,v=>{
    if(v.t===u.t||v.hp<=0||v.st===ARRIVE||v.st===FLY||flat(v,l)>leash)return
    const d=flat(u,v)+(v.k>3&&u.k===2?-2:0);if(d<best){best=d;found=v}
  })
  if(found&&(best<4||flat(u,POTS[1-u.t])>POT.r+K.range+2))return found
  const pot=POTS[1-u.t];return flat(u,pot)<POT.r+K.range+5&&flat(l,pot)<leash+POT.r?{pot:1-u.t,x:pot.x,z:pot.z,hp:1}:found
}
function strike(s,api,u,v){
  const K=KINDS[u.k],{o,t}=u
  if(u.k===1||u.k===5){
    const shots=s._.act.peas??=[]
    shots.push([s.t,u.id,t,u.k,Math.round(u.x*20),Math.round(u.z*20),Math.round(v.x*20),Math.round(v.z*20)])
  }
  if(v.pot!=null){
    hurtPot(s,api,v.pot,K.dmg*(u.k===2?1.5:1)*.62,o)
    if(u.k===2){api.fx('boom',{x:u.x,y:.5,z:u.z});u.hp=0}
    return
  }
  if(u.k===2){u.hp=0;api.fx('boom',{x:u.x,y:.5,z:u.z});blast(s,api,u.x,u.z,K.blast,K.dmg,t,o,6);return}
  if(!K.blast){hurt(s,api,v,K.dmg,o);return}
  const at=u.k===5?v:{x:u.x+Math.cos(u.a)*1.4,z:u.z+Math.sin(u.a)*1.4}
  api.fx('whomp',{x:at.x,y:.3,z:at.z},{k:u.k});blast(s,api,at.x,at.z,K.blast,K.dmg,t,o,u.k===5?0:7)
}
// Predictor and adjudicator share the same semi-implicit step and contact
// checks. A pot, soup, the rim or a rebound can interrupt a flight. In that
// case wait for the next trajectory instead of promising an impossible hit.
function advanceDish(u,dt){
  u.vy-=G*dt;u.x+=u.vx*dt;u.z+=u.vz*dt;u.y+=u.vy*dt;u.a+=dt*9
  if(Math.abs(u.x)>TABLE.w/2||Math.abs(u.z)>TABLE.d/2){
    if(u.safe&&u.y>0){u.x=clamp(u.x,-31.4,31.4);u.z=clamp(u.z,-19.4,19.4);return 'clamp'}
    return 'out'
  }
}
function vessel(u){
  // A dumpling that drops into any soup is simply cooked.
  const soup=inSoup(u.x,u.z)&&u.y<LAKE.h,pr=(POT.r-.4)*(POT.r-.4)
  const dx0=u.x-POTS[0].x,dx1=u.x-POTS[1].x,uz2=u.z*u.z
  const pot=dx0*dx0+uz2<pr?POTS[0]:dx1*dx1+uz2<pr?POTS[1]:null
  return {soup,pot}
}
function obstacle(A,u){
  return A.blocks.find(b=>u.y<b.o.y+b.o.h&&Math.hypot(u.x-b.o.x,u.z-b.o.z)<b.r)
}
const dishFloor=u=>onBridge(u.x,u.z)?LAKE.h:ground(u.x,u.z)
export function dishLanding(A,unit){
  const u={...unit}
  for(let ticks=1;ticks<=48;ticks++){
    const outside=advanceDish(u,1/30)
    if(outside==='out')return
    if(outside||u.vy>0)continue
    const {soup,pot}=vessel(u)
    if(soup||pot&&u.y<POT.h||!pot&&obstacle(A,u))return
    if(u.y<=dishFloor(u))return {x:u.x,z:u.z,ticks}
  }
}
function fly(s,api,u,dt){
  const A=s._.act,K=KINDS[u.k],l=leadOf(A,u.by)
  const outside=advanceDish(u,dt)
  if(outside==='clamp')return
  if(outside==='out'){
    if(u.y<-9){u.hp=0;if(u.k===3)A.revive.push({o:u.o,t:s.t+6});if(l?.p&&l.t!==u.t){api.stat(l.p,'ringouts');award(api,l,u.k>3?4:1,'扫下桌')}}
    return
  }
  if(u.vy>0)return
  const {soup,pot}=vessel(u)
  if(pot&&u.y<POT.h&&u.bomb&&u.k<3){
    const team=pot===POTS[0]?0:1,side=l?.t??u.t
    if(side!==team){
      const dmg=u.k===2?26:u.k===1?15:13
      hurtPot(s,api,team,dmg,u.by)
      if(u.k===2){api.fx('boom',{x:u.x,y:POT.h,z:u.z});blast(s,api,u.x,u.z,2.6,22,side,u.by,7,u)}
      u.hp=0;api.fx('splash',{x:u.x,y:POT.h,z:u.z},{cooked:1})
      if(l?.p){award(api,l,2,'下锅');api.stat(l.p,'cooked')}
      return
    }
  }
  if(soup||pot&&u.y<POT.h){
    if(u.safe||u.k>3){api.fx('splash',{x:u.x,y:soup?.3:POT.h,z:u.z},{});hurt(s,api,u,u.k>3?50:8,u.by);if(u.hp>0){const c=pot||LAKES[u.z>0?1:0],[nx,nz]=unit(u.x-c.x,u.z-c.z,u.id);fling(u,nx,nz,7,10,-1,{safe:true})}return}
    u.hp=0;api.fx('splash',{x:u.x,y:soup?.3:POT.h,z:u.z},{cooked:1});if(u.k===3)A.revive.push({o:u.o,t:s.t+6})
    if(l?.p&&l.t!==u.t){award(api,l,2,'下锅');api.stat(l.p,'cooked');A.flour[l.t]+=1}
    return
  }
  const b=!pot&&obstacle(A,u)
  if(b){
    const [nx,nz]=unit(u.x-b.o.x,u.z-b.o.z,u.id);u.y=Math.max(u.y,b.o.y+b.o.h);u.vy=7;u.vx=nx*5;u.vz=nz*5;return
  }
  const top=dishFloor(u);if(u.y>top)return
  u.y=top;u.st=DIZZY;u.wait=u.bomb||u.safe?.12:u.k>3?.45:.8;u.vx=u.vz=0
  if(u.bomb){
    const side=l?.t??u.t
    api.fx('plop',{x:u.x,y:top,z:u.z},{t:side,at:s.t})
    // Exclude the dumpling itself from its returning splash.
    blast(s,api,u.x,u.z,1.7,15,side,u.by,5.5,u)
    for(const q of s.players)if(q.team!==side&&q.y<1.45&&flat(q,u)<DISH.hit){
      const [dx,dz]=unit(q.x-u.x,q.z-u.z,Math.atan2(u.vz,u.vx))
      if(l?.p&&api.hit(l.p,q,u.returned?'returned':'dish',dx,dz,u.returned?.92:.64))api.fx('trick',q,{by:l.p.id,pid:q.id,move:'splat'})
    }
    if(flat(u,POTS[1-side])<POT.r+2)hurtPot(s,api,1-side,9,u.by)
  }else if(!u.safe)hurt(s,api,u,K.hp*.16,u.by)
  u.bomb=u.safe=false
}
// Each hotpot spits at the closest attacker, so a push needs tanks and numbers.
function spits(s,api,dt){
  const A=s._.act
  if(playing(s))for(const t of [0,1]){
    if((A.spit[t]-=dt)>0)continue
    let best=9.5,v=null;for(const u of A.units)if(u.t!==t&&u.st<ARRIVE&&u.y<3){const d=flat(u,POTS[t]);if(d<best){best=d;v=u}}
    for(const p of s.players)if(p.team!==t&&p.y<3){const d=flat(p,POTS[t]);if(d<best){best=d;v=p}}
    if(!v){A.spit[t]=.3;continue}
    A.spit[t]=2.1-.25*Math.min(3,A.erupt[t]);A.balls.push({x:v.x,z:v.z,t,left:.6});api.fx('spit',{x:v.x,y:ground(v.x,v.z),z:v.z},{t})
  }
  A.balls=A.balls.filter(b=>{
    if((b.left-=dt)>0)return true
    blast(s,api,b.x,b.z,1.9,20,b.t,-1,7);return false
  })
}
// The golden dumpling hops around like a very expensive rabbit.
function gold(s,api,dt){
  const A=s._.act,g=A.gold
  g.vy-=26*dt;g.x+=g.vx*dt;g.z+=g.vz*dt;g.y+=g.vy*dt;g.ttl-=dt
  if(Math.abs(g.x)>17){g.x=clamp(g.x,-17,17);g.vx*=-1}
  if(Math.abs(g.z)>14){g.z=clamp(g.z,-14,14);g.vz*=-1}
  if(g.y<=.25&&g.vy<0){
    g.y=.25;api.fx('goldhop',{x:g.x,y:.2,z:g.z})
    for(const u of A.units)if(u.st<FLY&&flat(u,g)<2){const [nx,nz]=unit(u.x-g.x,u.z-g.z,u.id);fling(u,nx,nz,6,7,-1,{safe:true})}
    if(g.ttl<=0||!playing(s)){A.gold=null;s.act.ev=null;api.fx('goldgone',{x:g.x,y:.6,z:g.z});if(playing(s))api.say('金饺子溜了');return}
    const t=api.rng()*6.283,v=4+api.rng()*3.5;g.vx=Math.cos(t)*v-g.x*.12;g.vz=Math.sin(t)*v-g.z*.12;g.vy=10+api.rng()*3
  }
  for(const p of s.players)if(p.dash>0&&!p._.goldHit&&flat(p,g)<2.3&&Math.abs(p.y-g.y)<2.8){p._.goldHit=true;hitGold(s,api,34,p);g.vx=p._.dx*12;g.vz=p._.dz*12;g.vy=9}
  else if(p.dash<=0)p._.goldHit=false
}
function hitGold(s,api,n,p){
  const A=s._.act,g=A.gold;if(!g)return
  g.hp-=n;credit(A,s.players.indexOf(p),n/22);api.fx('goldhit',{x:g.x,y:g.y+1.2,z:g.z},{pid:p.id})
  if(s.items.length<20)bag(api,g.x,g.y+1.4,g.z)
  if(g.hp>0)return
  A.gold=null;s.act.ev=null;api.fx('goldpop',{x:g.x,y:1,z:g.z},{t:p.team});api.score(p,6,'金饺子');A.flour[p.team]=Math.min(30,A.flour[p.team]+4)
  for(let i=0;i<10&&s.items.length<24;i++)bag(api,g.x,g.y+1.2,g.z)
  for(const l of A.leads)if(l.t===p.team)recruit(s,api,l,wanted(A,l.o,api),{x:clamp(l.x,-28,28),z:clamp(l.z,-17,17),y:ground(l.x,l.z)})
  api.say(p.name+' 揍爆金饺子，'+TEAMS[p.team]+'全员加兵')
}

function onFire(s,api,p){
  if(s.act.win>=0)return
  const A=s._.act,l=leadOf(A,s.players.indexOf(p))
  p.fireMax=1.8*p._.mods.fireCd;p.fireCd=p.fireMax
  selectPlate(p)
  const mine=squad(A,l.o),k=orderKind(A,l)
  if(!orderUnit(s,api,l,k,p,true)){
    p.rally=s.t+RALLY
    for(const u of mine)if(u.st<FLY&&flat(p,u)<10){
      u.hp=Math.min(KINDS[u.k].hp,u.hp+4)
      u.cd=Math.min(0,u.cd)
    }
    api.fx('recruit',p,{k,t:p.team,pid:p.id,boost:true})
  }
  if(A.gold&&flat(p,A.gold)<4.8)hitGold(s,api,20,p)
}

// A lateral waypoint when a bowl or a soup plate sits on the straight line.
function detour(s,p,to,skip){
  const A=s._.act,d=flat(p,to);if(d<1)return to
  const [dx,dz]=unit(to.x-p.x,to.z-p.z);let best=Infinity,turn=null
  const look=(x,z,r)=>{
    const ox=x-p.x,oz=z-p.z,ahead=ox*dx+oz*dz,off=ox*dz-oz*dx
    if(ahead<=0||ahead>d||Math.abs(off)>r+.7||ahead>=best)return
    best=ahead;const side=off>0?-1:1;turn={x:x+dz*side*(r+1.3)*1,z:z-dx*side*(r+1.3)}
  }
  for(const b of A.blocks)if(b.o.kind!==skip)look(b.o.x,b.o.z,b.r)
  for(const o of LAKES)if(!(onBridge(p.x,p.z)||Math.abs(to.z-o.z)<.9&&Math.abs(to.x-o.x)<6))look(o.x,o.z,LAKE.r)
  return turn?{x:clamp(turn.x,-30.5,30.5),z:clamp(turn.z,-18.6,18.6)}:to
}
const SKILL={easy:.5,normal:1,hard:1.7}
function bot(s,api,p){
  const A=s._.act,b=p._.brain,o=s.players.indexOf(p),t=p.team,skill=SKILL[s.difficulty]||1
  if(s.act.win>=0)return {jump:api.rng()<.08}
  if(p.hotDish===1&&p.dashCd<=0&&api.rng()<.04*skill)return {dash:true}
  if(p.hotDish===2&&p.ground&&api.rng()<.055*skill)return {jump:true}
  const mine=squad(A,o)
  if(s.t>=(b.next||0)||b.goal?.g!=null&&A.stoves[b.goal.g].o===t){
    b.next=s.t+2+api.rng()*2.2;b.goal=plan(s,api,p,mine)
  }
  if(b.goal.k==='plate'&&A.flour[t]<COST)b.next=0
  const goal=b.goal,ev=s.act.ev
  let to=goal,stop=goal.stop||.5
  if((A.spinT>0||A.omega>1.2||api.rng()<.34)&&Math.abs(p.x)>6&&Math.abs(goal.x)>6&&p.x*goal.x<0){
    const lake=LAKES[A.treat>0?1:0],near={x:p.x<0?-5.8:5.8,z:lake.z},far={x:p.x<0?5.8:-5.8,z:lake.z}
    to=flat(p,near)<2.2?(flat(p,far)<2.2?goal:far):near;stop=1.4
  }
  if(A.gold&&goal.brave){to=A.gold;stop=1.5}
  const danger=ev?.k==='chop'&&ev.t<1.3&&Math.hypot(p.x-ev.x,p.z-ev.z)<4
  const out={}
  let foe=null,near=8.5
  for(const u of A.units)if(u.t!==t&&u.st!==ARRIVE&&u.y<2){const d=flat(u,p);if(d<near){near=d;foe=u}}
  const rival=api.near(p,s.players,q=>q.team!==t&&!(q.inv>0),9),pot=POTS[1-t]
  if(rival&&flat(p,rival)<near)foe=rival
  if(A.gold&&flat(p,A.gold)<9)foe=A.gold
  if(!foe&&flat(p,pot)<12)foe=pot
  if(foe){
    const d=flat(p,foe),[x,z]=unit(foe.x-p.x,foe.z-p.z),wild=(api.rng()-.5)*.3/skill
    if(api.rng()<.075*skill)Object.assign(out,{fire:true,ax:x-z*wild,ay:z+x*wild})
    if(p.dashCd<=0&&d<(foe===pot?POT.r+3:4)&&api.rng()<.055*skill)return {x,y:z,ax:x,ay:z,dash:true}
  }
  if(danger&&p.id.charCodeAt(p.id.length-1)%3){const [x,z]=unit(p.x-ev.x,p.z-ev.z,p.a);return {x,y:z,ax:x,ay:z,...out}}
  if(flat(p,to)<stop){
    // Idle feet look dead, so bots shuffle while a stove heats up.
    const w=s.t*1.7+o;return {x:Math.cos(w)*.35,y:Math.sin(w)*.35,...out}
  }
  const k=api.steer(p,detour(s,p,to,goal.skip));return {...k,...out}
}
function plan(s,api,p,mine){
  const A=s._.act,t=p.team,brave=api.rng()<.6,home=POTS[t]
  const raid=enemyOf(A,t).filter(u=>flat(u,home)<9).length
  const raidHero=heroes(s,1-t).some(q=>flat(q,home)<10)
  if((raid>=2||raidHero)&&api.rng()<(flat(p,home)<22?.86:.42))return {k:'home',x:home.x+(t?-1:1)*4.6,z:(api.rng()-.5)*6,stop:1.5,brave:false}
  const n=[0,1,2].map(k=>mine.filter(u=>u.k===k).length),want=n.findIndex(v=>v===2),need=want>=0?want:Math.floor(api.rng()*3)
  if(A.flour[t]>=COST&&(mine.length<3||want>=0&&api.rng()<.6)){
    const c=PLATES.filter(q=>q.k===need).sort((a,b)=>flat(a,p)-flat(b,p))[0]
    if(flat(c,p)<16)return {k:'plate',x:c.x,z:c.z,stop:.5,brave:false}
  }
  const owned=A.stoves.filter(g=>g.o===t).length
  const push=mine.length>=3&&(owned>=3?.75:.25)+(A.rush?.5:0)+(s.t>70?.2:0)>api.rng()
  if(!push){
    let best=Infinity,g=-1
    STOVES.forEach((c,i)=>{
      if(A.stoves[i].o===t)return
      const crowd=heroes(s,t).filter(q=>q!==p&&q._.brain.goal?.g===i).length,d=flat(p,c)+crowd*9+api.rng()*5
      if(d<best){best=d;g=i}
    })
    if(g>=0)return {k:'stove',g,x:STOVES[g].x,z:STOVES[g].z,stop:2.5,skip:'stove',brave}
  }
  const side=t?1:-1;return {k:'pot',x:POTS[1-t].x+side*(POT.r+2.4),z:(api.rng()-.5)*7,stop:1.4,brave}
}

export default {
  id:'dumpling',name:'饺子大战',line:'踩盘选馅，占灶送一次免单。没面粉先集结，再颠勺抛兵砸锅',seconds:100,
  level,start,tick,bot,onFire,stationaryAlt:true,
  canPick:playing,
  canDash:playing,
  end(s,api){if(s.act.win<0)win(s,api,judge(s));s.players=s.players.filter(p=>p.id!==FILLER)},
  // The layout never changes, so clients build it themselves from this file.
  view(state){if(state.level)state.level={...state.level,solids:[],spawns:[]};return state},
  onHit(s,api,a,v,kind){
    if(s.act.win>=0)return false
    const dish=kind==='returned'||kind==='dish'
    drop(s,api,v,kind==='slam'||dish?3:1)
    if(a&&(kind==='slam'||dish)){
      api.score(a,2,kind==='returned'?'退菜命中':dish?'飞饺砸脸':'撞飞');if(flat(v,POTS[a.team])<10){api.score(a,1,'护锅');api.stat(a,'saves')}
    }
  },
  onPick(s,api,p,item){
    if(item.kind!=='flour')return
    const A=s._.act;A.flour[p.team]=Math.min(30,A.flour[p.team]+1);credit(A,s.players.indexOf(p),.6);return true
  },
  hint(s,p){
    const a=s.act;if(a.win>=0)return a.win===2?'平局，一起吃':TEAMS[a.win]+'赢了'
    if(!a.u||p.team==null)return
    const o=s.players.findIndex(q=>q.id===p.id),mine=a.u.map(unpack).filter(u=>u.o===o),home=POTS[p.team],foe=POTS[1-p.team]
    if(a.ev?.k==='chop'&&Math.hypot(p.x-a.ev.x,p.z-a.ev.z)<4.5)return '头上有筷子，快跑'
    if(p.hotDish)return canReturn(p)?'飞饺来了！颠勺打回去':p.hotDish===2?'被退菜了！跳开':'飞饺砸脸，快跳'
    if(a.gold)return '快揍金饺子'
    if(p.rally>s.t)return '等饺子围拢，再颠勺抛出去'
    if(p.voucher&&!p.full)return '占灶免单，按招兵叫一只'
    if(a.u.map(unpack).filter(u=>u.t!==p.team&&flat(u,home)<9).length>=3)return '家里的锅被围了'
    if(a.rush)return '全军推锅，快上'
    const g=STOVES.findIndex((c,i)=>a.st[i][0]!==p.team&&flat(c,p)<REACH);if(g>=0)return '站住别动，点火中'
    if(a.fl[p.team]>=COST&&PLATES.some(c=>flat(c,p)<7))return '踩盘子招兵'
    if(mine.length<2)return a.fl[p.team]>=COST?'招兵补队，三只同馅能合体':'抢灶台，攒面粉招兵'
    if(flat(p,foe)<13)return '靠近锅颠勺，把小兵抛进锅里'
    if(a.st[2][0]!==p.team)return '中间灶能让锅更烫'
    return a.st.filter(q=>q[0]===p.team).length<3?'去占灶台得面粉':'带兵推对面火锅'
  }
}
