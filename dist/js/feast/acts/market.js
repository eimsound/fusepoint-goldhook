// Act one, 抢年货. The nth thing on your head is worth n points, so one more is
// always tempting. Cold, grandma, a pig and a tricycle keep everyone moving.
import {withinReach} from '../actions.js'
import {NEUTRAL} from '../cards.js'
import {TUNE,clamp,flat,groundAt,hidden,moveBody,nearSolids,shuffled,unit} from '../core.js'

import {GOODS,KINDS,EXTRA,RULE,BED,benchBox,inPath,worth,variety,platter,tradeSlot,aboard,takeCount,nearbyBench,shoveAction,activeOrder} from '../market-rules.js'
export {GOODS,KINDS,EXTRA,RULE,BED,worth,aboard} from '../market-rules.js'
const CRATE=1.1,AWNING=2.45
const ORDERS=[9,31,52],PIGS=[21,49],GOLD=[38]
// A regular jump hits the edge of the cloth overhead and leaves the runner
// against the counter. A jump directed into the counter can use it as a step.
function facingStall(s,p,k){
  const x=k?.x||0,z=k?.y||0,r=TUNE.radius*p.size+.28
  if(p.y>.1||Math.hypot(x,z)<.15||p.ice||p.down||p.tumble||p.dash||p.bench)return false
  return nearSolids(s._.level,p.z,r,o=>{
    if(o.kind!=='stall')return false
    const dx=clamp(p.x,o.x-o.w/2,o.x+o.w/2)-p.x,dz=clamp(p.z,o.z-o.d/2,o.z+o.d/2)-p.z
    return dx*dx+dz*dz<r*r&&x*dx+z*dz>.08
  })
}
function homesFor(n){
  const row=(x,s)=>({x,z:s*13.7,tx:x,tz:s*15.9,a:s*-Math.PI/2}),side=(s,z)=>({x:s*18.2,z,tx:s*20.4,tz:z,a:s>0?Math.PI:0})
  if(n<=4)return [row(-7,-1),row(7,1),row(7,-1),row(-7,1)].slice(0,Math.max(2,n))
  const six=[row(-10,-1),row(10,1),row(10,-1),row(-10,1),row(0,-1),row(0,1)]
  return [...six,side(-1,-6.5),side(1,6.5),side(1,-6.5),side(-1,6.5)].slice(0,n)
}
// Three village layouts. Each half is mirrored by a half turn, so no table sits closer.
const PLANS=[
  {houses:[[-9.6,-7.6]],stalls:[[-4.6,-4.2],[4.6,-4.2],[10,-4.2],[9.6,-9.3]],
    crates:[[-6.1,-9.6],[7.3,-4.3],[7.1,-9.3]]},
  {houses:[[-12.2,-6.4]],stalls:[[-3.8,-5.4],[4.8,-3.6],[10.6,-4.8],[12.8,-9.4]],
    crates:[[-8.7,-8.5],[7.6,-5.4],[9.6,-10.8]]},
  {houses:[[-8.8,-9.6]],stalls:[[-3.6,-4.8],[5.2,-3.6],[10.4,-4.2],[8.4,-11.2]],
    crates:[[-5.3,-11.6],[6.8,-8.4],[11.4,-10.2]]}
]
const CORNER={4:[[-13.5,-13.1],[13.5,13.1],[-13.5,13.1],[13.5,-13.1]],6:[[-16.4,-13.5],[16.4,13.5],[-16.4,13.5],[16.4,-13.5]],10:[[-17.6,-13.3],[17.6,13.3],[-17.6,13.3],[17.6,-13.3]]}
const SIDES=[[-13.6,-2.1],[13.6,2.1],[-13.6,2.1],[13.6,-2.1]]
function addStall(stalls,box,kinds,x,z,corner){
  const s=z<0?1:-1
  stalls.push(corner==null?[x,z,s,kinds[stalls.length%kinds.length]]:[x,z,s,'gift',corner])
  box('stall',x,z,3,.9,1.3);box('awning',x,z,3.5,.2,2.3,AWNING-.2)
}
function build(rng,count){
  const homes=homesFor(count),w=count<=4?31:count<=6?36:43,solids=[],stalls=[],houses=[],fires=[[0,-7.6],[0,7.6]]
  const box=(kind,x,z,bw,h,d,y=0)=>solids.push({x,y,z,w:bw,h,d,kind}),kinds=shuffled(KINDS,rng)
  const plan=Math.floor(rng()*PLANS.length),layout=PLANS[plan],corners=CORNER[count<=4?4:count<=6?6:10]
  // The map is identical after half a turn, so no table gets a better deal.
  for(const s of [1,-1]){
    const [hx,hz]=layout.houses[0],x=hx*s,z=hz*s
    houses.push([x,z])
    box('house',x,z,5.2,2.5,4.2)
    for(const [i,d] of [5,3.5,2.1,.8].entries())box('roof',x,z,6,.3+i*.35,d,2.5)
    for(const [sx,sz] of layout.stalls)addStall(stalls,box,kinds,sx*s,sz*s)
    for(const gz of [-3.3,3.3])box('post',-7.2*s,gz,.6,4,.6)
    box('gate',-7.2*s,0,1.3,.5,8.4,4)
    for(const [cx,cz] of layout.crates)box('crate',cx*s,cz*s,CRATE,CRATE,CRATE)
    if(count>4){
      box('crate',-15*s,-10.6*s,1.2,1.2,1.2);box('crate',-15*s,-11.8*s,1.2,2.4,1.2)
      if(count>6)fires.push([15.2*s,-11.4*s])
    }
  }
  if(count>6)for(const [x,z] of SIDES)addStall(stalls,box,kinds,x,z)
  corners.forEach(([x,z],i)=>addStall(stalls,box,kinds,x,z,i))
  for(const o of homes){const long=Math.abs(o.tz)>15;box('table',o.tx,o.tz,long?2.6:1.2,.8,long?1.2:2.6)}
  const climbs=houses.map(([hx,hz])=>{
    const crate=solids.filter(o=>o.kind==='crate'&&o.h<2).sort((a,b)=>Math.hypot(a.x-hx,a.z-hz)-Math.hypot(b.x-hx,b.z-hz))[0]
    const k=Math.sign(-hx)||1
    return {k,house:[hx,hz],steps:[{x:crate.x,y:CRATE,z:crate.z+(hz<0?-.2:.2)},{x:hx+(hx<0?2.2:-2.2),y:2.8,z:crate.z+(hz<0?-.2:.2)}]}
  })
  return {w,d:34,floor:0,grip:.8,solids,homes,stalls,houses,fires,gates:[-7.2,7.2],plan,corners,climbs,
    spawns:homes.map((h,i)=>opening(h,i,solids,fires,w))}
}
// Face an open aisle. The two starting parcels used to land inside a house
// or behind a counter on some mirrored layouts.
function opening(h,home,solids,fires,w){
  let best=-1,a=h.a
  for(const turn of [0,.42,-.42,.78,-.78,1.14,-1.14,1.48,-1.48]){
    const angle=h.a+turn,c=Math.cos(angle),n=Math.sin(angle)
    let clear=0
    for(let d=.5;d<=5;d+=.5){
      const x=h.x+c*d,z=h.z+n*d
      if(Math.abs(x)>w/2-1||Math.abs(z)>16||fires.some(([u,v])=>Math.hypot(u-x,v-z)<1.1)||
        solids.some(o=>o.y<1.6&&Math.abs(x-o.x)<o.w/2+.88&&Math.abs(z-o.z)<o.d/2+.88))break
      clear=d
    }
    if(clear>best){best=clear;a=angle}
    if(clear===5)break
  }
  return {x:h.x,z:h.z,y:0,a,home}
}
const climbOf=(level,k)=>level.climbs.find(o=>o.k===k)||level.climbs[0]
// Every place goods can appear. `via` is the climb for bots.
function spotsOf(level){
  const out=[]
  for(const [x,z,s,kind,corner] of level.stalls){
    for(const i of [-1,0,1])out.push({x:x+i,y:.9,z:z+s*.42,kind:corner==null?kind:'envelope',corner})
    out.push({x:x+.4*s,y:AWNING,z,kind:'envelope',high:true,corner})
  }
  for(const [i,o] of level.solids.entries())if(o.kind==='crate')out.push({x:o.x,y:o.h,z:o.z,high:o.h>2,kind:o.h>2?'envelope':KINDS[i%8]})
  for(const [x,z] of level.houses)for(const i of [-1.8,1.8])out.push({x:x+i,y:3.85,z,kind:'envelope',high:true,via:climbOf(level,Math.sign(-x)).steps})
  for(const x of [-3.4,3.4])for(const z of [-1.2,1.2])out.push({x,y:0,z,kind:KINDS[(x>0?4:0)+(z>0?2:0)]})
  return out
}

// ---- walking around buildings -----------------------------------------------
const solidNow=o=>o.y<1.2&&o.y+o.h>TUNE.step&&o.kind!=='bench'&&o.kind!=='tri'
const grabSkip=o=>o.kind==='stall'||o.kind==='crate'||o.kind==='awning'
function grid(s,grab=false){
  const m=s._.act,key=grab?'grabGrid':'grid'
  if(m[key])return m[key]
  const {w,d,solids}=s._.level,cols=Math.floor(w),rows=Math.floor(d),wall=new Uint8Array(cols*rows)
  const g=m[key]={cols,rows,wall,fields:new Map(),at:(x,z)=>clamp(Math.floor(x+cols/2),0,cols-1)+clamp(Math.floor(z+rows/2),0,rows-1)*cols,
    x:i=>i%cols-cols/2+.5,z:i=>Math.floor(i/cols)-rows/2+.5}
  for(let i=0;i<wall.length;i++)for(const o of solids)
    if(solidNow(o)&&!(grab&&grabSkip(o))&&Math.abs(g.x(i)-o.x)<o.w/2+.42&&Math.abs(g.z(i)-o.z)<o.d/2+.42)wall[i]=1
  for(let i=0;i<wall.length;i++)if(s._.level.fires.some(([x,z])=>Math.hypot(g.x(i)-x,g.z(i)-z)<1.15))wall[i]=1
  return g
}
function open(g,a,b){
  const n=Math.ceil(flat(a,b)/.4)
  for(let i=0;i<=n;i++){const k=n?i/n:0;if(g.wall[g.at(a.x+(b.x-a.x)*k,a.z+(b.z-a.z)*k)])return false}
  return true
}
function field(g,to){
  const key=g.at(to.x,to.z);let f=g.fields.get(key)
  if(f)return f
  if(g.fields.size>160)g.fields.clear()
  const wall=g.wall,cols=g.cols,rows=g.rows,len=wall.length
  f=new Int16Array(len).fill(-1)
  const q=g.q||(g.q=new Int32Array(len));let tail=0
  // Close enough to reach it, which rules out the far side of a counter.
  const cx=to.x+cols/2,cz=to.z+rows/2
  for(let ri=0;ri<3&&!tail;ri++){
    const r=ri===0?1.25:ri===1?1.5:1.9,r2=r*r
    const c0=clamp(Math.floor(cx-r),0,cols-1),c1=clamp(Math.floor(cx+r),0,cols-1)
    const r0=clamp(Math.floor(cz-r),0,rows-1),r1=clamp(Math.floor(cz+r),0,rows-1)
    for(let rr=r0;rr<=r1;rr++){
      const dz=rr-rows/2+.5-to.z,dz2=dz*dz,row=rr*cols
      for(let cc=c0;cc<=c1;cc++){
        const i=row+cc
        if(wall[i]||f[i]>=0)continue
        const dx=cc-cols/2+.5-to.x
        if(dx*dx+dz2<r2){f[i]=0;q[tail++]=i}
      }
    }
  }
  for(let h=0;h<tail;h++){
    const i=q[h],c=i%cols,d=f[i]+1
    if(c>0){const j=i-1;if(f[j]<0&&!wall[j]){f[j]=d;q[tail++]=j}}
    if(c<cols-1){const j=i+1;if(f[j]<0&&!wall[j]){f[j]=d;q[tail++]=j}}
    if(i>=cols){const j=i-cols;if(f[j]<0&&!wall[j]){f[j]=d;q[tail++]=j}}
    if(i+cols<len){const j=i+cols;if(f[j]<0&&!wall[j]){f[j]=d;q[tail++]=j}}
  }
  g.fields.set(key,f);return f
}
// The nearest street cell with nothing overhead: how to get off a roof.
function ledge(s,g,p,to){
  const solids=s._.level.solids,wall=g.wall,cols=g.cols,rows=g.rows
  if(!g.sky||g.skyLen!==solids.length){
    const sky=g.sky=new Uint8Array(wall.length);g.skyLen=solids.length
    for(let i=0;i<wall.length;i++){
      if(wall[i]){sky[i]=1;continue}
      const x=i%cols-cols/2+.5,z=Math.floor(i/cols)-rows/2+.5
      for(let k=0;k<solids.length;k++){
        const o=solids[k]
        if(o.y+o.h>1&&Math.abs(x-o.x)<o.w/2+.5&&Math.abs(z-o.z)<o.d/2+.5){sky[i]=1;break}
      }
    }
  }
  const sky=g.sky;let best=Infinity,bx=to.x,bz=to.z
  for(let i=0;i<sky.length;i++){
    if(sky[i])continue
    const x=i%cols-cols/2+.5,z=Math.floor(i/cols)-rows/2+.5
    const d=Math.hypot(p.x-x,p.z-z)+Math.hypot(x-to.x,z-to.z)*.3
    if(d<best){best=d;bx=x;bz=z}
  }
  return best<Infinity?{x:bx,z:bz}:to
}
function walk(s,api,p,to,extra){
  // Anything up to chest height is picked up from the ground, no hopping needed.
  if(to.y<1.3)to={x:to.x,z:to.z}
  const g=grid(s)
  if(p.y>1.6&&(to.y||0)<p.y-1)return api.steer(p,ledge(s,g,p,to),extra)
  if(flat(p,to)<1.2||p.y>1&&p.ground||open(g,p,to))return api.steer(p,to,extra)
  const f=field(g,to);let i=g.at(p.x,p.z),way=to,best=f[i]
  for(let n=0;n<7;n++){
    let next=-1
    for(const dz of [-1,0,1])for(const dx of [-1,0,1]){
      const c=i%g.cols+dx,r=Math.floor(i/g.cols)+dz,j=c+r*g.cols
      if(c<0||r<0||c>=g.cols||r>=g.rows||f[j]<0||best>=0&&f[j]>=best)continue
      if(dx&&dz&&(g.wall[i+dx]||g.wall[i+dz*g.cols]))continue
      best=f[j];next=j
    }
    if(next<0)break
    i=next;const at={x:g.x(i),z:g.z(i)}
    if(n&&!open(g,p,at))break
    way=at
  }
  return api.steer(p,way,extra)
}

// ---- cold, ice and fire -------------------------------------------------------
function freeze(s,api,p){
  delete p.guarding
  p.ice=RULE.ice;p.cold=1;p.dash=0;p.sway=0;p.vx*=.6;p.vz*=.6
  api.stat(p,'frozen');api.fx('freeze',p,{pid:p.id})
}
function thaw(s,api,p,burst){
  p.ice=0;p.cold=burst?.3:.45;p.tumble=burst?.5:0;p.inv=.9;p._.puck=null;p._.noPick=.3
  api.fx('shatter',p,{pid:p.id})
  if(burst){p.vy=6;p.ground=false;api.spill(p)}
}
function chill(s,api,p,dt){
  const m=p._,home=s._.level.homes[m.home.home],fire=s._.level.fires.find(([x,z])=>Math.hypot(p.x-x,p.z-z)<RULE.fire)
  if(p.ice>0){
    const press=p.bot?api.rng()<dt*1.6:!!m.input?.jump&&!m.mash
    m.mash=!!m.input?.jump
    p.ice-=dt+(press?.45:0);p.tumble=.2;p.inv=0
    if(press)api.fx('crack',p,{pid:p.id})
    if(fire)p.ice-=dt*3
    if(m.puck){puck(s,api,p,dt);if(!p.ice)return}
    else for(const q of s.players){
      if(q===p||q.ice>0||q.down||Math.abs(p.y-q.y)>1.2)continue
      const [nx,nz]=unit(p.x-q.x,p.z-q.z),push=q.vx*nx+q.vz*nz
      if(flat(p,q)<TUNE.radius*(p.size+q.size)+.12&&push>.5){p.vx=nx*push*1.35;p.vz=nz*push*1.35}
    }
    if(p.ice<=0)thaw(s,api,p,false)
    return
  }
  if(fire){
    p.cold=Math.max(0,p.cold-dt/1.3)
    if(Math.hypot(p.x-fire[0],p.z-fire[1])<.75&&p.y<.5&&!(m.roast>s.t)){
      m.roast=s.t+1.5;p.vy=10.5;p.ground=false;p.vx*=1.4;p.vz*=1.4;api.stat(p,'roasted')
      api.fx('boom',p,{pid:p.id})
    }
  }else if(!aboard(p,s.act.tri)&&!(home&&flat(p,home)<RULE.pad))p.cold+=dt/RULE.freeze
  if(p.cold>=1&&p.tumble<=0)freeze(s,api,p)
}
// A slammed ice block becomes a curling stone and shatters on the first wall.
function puck(s,api,p,dt){
  const m=p._.puck,speed=Math.hypot(p.vx,p.vz),turn=Math.abs(Math.atan2(p.vz,p.vx)-m.a)
  m.t-=dt;p.vx*=Math.exp(dt*2.5);p.vz*=Math.exp(dt*2.5)
  const by=s.players.find(q=>q.id===m.by)
  for(const q of s.players){
    if(q===p||q===by&&m.t>.9||q.down||q.inv>0||Math.abs(p.y-q.y)>1.4||flat(p,q)>TUNE.radius*(p.size+q.size)+.35)continue
    if(q.ice>0){if(!q._.puck)shove(s,api,q,by||p,q.x-p.x,q.z-p.z,.9)}
    else if(api.hit(by||p,q,'slam',p.vx+(q.x-p.x)*4,p.vz+(q.z-p.z)*4,.9)){api.stat(by||p,'strikes')}
  }
  if(m.t<=0||speed<3||m.t<1.2&&turn>.5&&turn<5.8)thaw(s,api,p,true)
}
function shove(s,api,v,a,dx,dz,power){
  const [nx,nz]=unit(dx,dz,v.a),force=20*power
  v.vx=nx*force;v.vz=nz*force;v._.puck={t:1.3,by:a?.id,a:Math.atan2(nz,nx)};v._.by=a?.id??null;v._.byT=3
  if(a)api.stat(a,'slams')
  api.fx('slam',{x:v.x,y:v.y+.9,z:v.z},{pid:v.id,by:a?.id})
}

// ---- benches --------------------------------------------------------------------
function inside(s,b){
  const {w,d,solids}=s._.level
  if(Math.abs(b.x)>w/2-.6||Math.abs(b.z)>d/2-.6)return true
  return solids.some(o=>o.y<b.y+.6&&o.y+o.h>b.y+.1&&Math.abs(o.x-b.x)<(o.w+b.w)/2-.1&&Math.abs(o.z-b.z)<(o.d+b.d)/2-.1)
}
function lift(s,b){const list=s._.level.solids,i=list.indexOf(b._.solid);if(i>=0)list.splice(i,1);b._.solid=null;b.s=0}
function benches(s,api,dt){
  for(const b of s.act.benches){
    const m=b._;m.t-=dt
    if(b.s===2){if(m.t<=0){Object.assign(b,m.at,{s:0});api.fx('poof',b)}continue}
    for(const p of s.players){
      if(p.down||Math.abs(p.y-b.y)>1)continue
      if(b.s===1){
        const o=m.solid,gap=Math.hypot(p.x-clamp(p.x,o.x-o.w/2,o.x+o.w/2),p.z-clamp(p.z,o.z-o.d/2,o.z+o.d/2))
        if(p.dash>0&&gap<TUNE.radius*p.size+.3||p._.puck&&gap<.8){lift(s,b);b.s=2;m.t=5;api.fx('smash',b,{pid:p.id});break}
      }
    }
    if(b.s===1&&m.t<=0)lift(s,b)
    if(b.s===3&&!s.players.some(p=>p.id===m.by&&p.bench)){b.s=2;m.t=1}
  }
}
function drop(s,p,solid,at){
  const b=s.act.benches.find(o=>o.s===3&&o._.by===p.id)
  p.bench=0;delete p._.heave;delete p.heave;delete p.aim
  if(!b)return null
  Object.assign(b,at,{s:solid?1:0});b._.t=solid?RULE.wallTime:0
  if(solid){b._.solid=benchBox(b);s._.level.solids.push(b._.solid)}
  return b
}
// The same explicit tool action picks up a loose bench or puts it down.
// Walking over one must never take over the player's primary button.
function handleBench(s,api,p,k){
  if(k.deploy!==1||p.heave||p.ice||p.snatcher)return
  if(p.bench){
    drop(s,p,false,{x:p.x,y:Math.max(0,groundAt(s,p).top),z:p.z})
    p.fireCd=0
    return
  }
  const b=nearbyBench(s,p)
  if(!b||!open(grid(s,true),p,b))return
  p.bench=1;b.s=3;b._.by=p.id;p.fireCd=0
  p._.waitRelease=!!k.fire
  api.fx('lift',b,{pid:p.id})
}
// Preview and commit the same shape. Only the ground can hold a roadblock.
function landing(s,p,k){
  const [x,z]=unit(k.ax||0,k.ay||0,p.a),o=Math.abs(x)>Math.abs(z)?1:0
  const at={x:p.x+x*1.65,y:0,z:p.z+z*1.65,o}
  if(p.y>1.2||inside(s,benchBox(at)))return null
  return at
}
export const canShove=(s,p)=>!!shoveAction(s,p)
function bracing(s,p){return !!p._.input?.dash&&p.dash<=0&&!canShove(s,p)}
function benchHit(s,api,a,v,x,z){
  if(!v||v.down||a===v||v.inv>0)return false
  // Frozen players still become sliding pucks. That hook also keeps their goods.
  if(s._.def.onHit?.(s,api,a,v,'slam',.85)===false)return false
  const [nx,nz]=unit(x,z,v.a),mods=v._.mods,power=.85
  const force=TUNE.slam*power*(a?._.mods.knock||1)/mods.weight
  v.vx=nx*force;v.vz=nz*force;v.vy=Math.max(v.vy,7.4*Math.min(1.35,power))
  v.ground=false;v.dash=0
  v.tumble=TUNE.tumble*Math.min(1.3,power)
  v.inv=v.tumble+TUNE.grace
  v._.by=a?.id??null;v._.byT=3
  const loss=Math.ceil(v.stack.length/2)
  api.spill(v,bracing(s,v)?Math.floor(loss/2):loss)
  api.fx('slam',{x:v.x,y:v.y+.9,z:v.z},{pid:v.id,by:a?.id})
  if(a){api.stat(a,'slams');api.stat(v,'bullied')}
  return true
}
function finishHeave(s,api,p,dt){
  const h=p._.heave
  if(!h)return
  if(p.tumble>0||p.ice>0||p.down||!p.bench){drop(s,p,false,{x:p.x,y:0,z:p.z});return}
  h.t-=dt;p.heave.t=Math.max(0,h.t)
  if(h.t>0)return
  const at={x:h.x,y:0,z:h.z,o:h.o}
  if(inside(s,benchBox(at))){drop(s,p,false,{x:p.x,y:0,z:p.z});return}
  const b=drop(s,p,true,at);if(!b)return
  let hit=0
  for(const q of s.players){
    if(q===p||flat(q,b)>=RULE.impact||Math.abs(q.y-b.y)>=1.2)continue
    if(benchHit(s,api,p,q,h.x-p.x,h.z-p.z)){
      // Launch over the new roadblock. Starting inside it reflected the
      // victim on the next tick and spilled their protected goods again.
      q.y=Math.max(q.y,b.y+b._.solid.h);hit++
    }
  }
  api.fx('thud',b,{pid:p.id,hit,at:s.t});api.stat(p,'benches')
}

// ---- pig, tricycle, grandma ----------------------------------------------------
function pigAt(s,api,x,z){
  const pig=s.act.pig={x,y:0,z,a:api.rng()*6.28}
  // moveBody only needs these fields, so the pig shares walls and gravity with people.
  s._.act.pig=hidden({x,y:.6,z,vx:0,vy:5,vz:0,a:pig.a,tumble:0,dash:0,size:.8,stack:[],sway:0,ground:false},
    {mods:NEUTRAL,slow:.9,coyote:0,dx:1,dz:0,wait:1.6})
  api.fx('oink',pig)
}
function runPig(s,api,dt){
  const at=s.items.find(o=>o.kind==='pig')
  if(at){s.items=s.items.filter(o=>o!==at);pigAt(s,api,at.x,at.z)}
  const b=s._.act.pig;if(!b||!s.act.pig)return
  const m=b._;m.wait-=dt
  let x=0,z=0,scared=0
  for(const p of s.players){const d=flat(p,b);if(d<6.5&&!(p.ice>0)){const k=(6.5-d)/6.5;x+=(b.x-p.x)/d*k;z+=(b.z-p.z)/d*k;scared=Math.max(scared,k)}}
  if(!(m.turn>s.t)){m.turn=s.t+.35+api.rng()*.7;m.bend=(api.rng()-.5)*2.4;m.tired=!m.tired&&api.rng()<.28;if(!m.tired&&!(m.charge>s.t-1.5)&&api.rng()<.5)m.charge=s.t+.7}
  const {w,d}=s._.level;x-=(b.x/(w/2))**5*1.4;z-=(b.z/(d/2))**5*1.4
  // A cornered pig sometimes changes its mind and charges.
  const foe=scared>.6&&s.t<m.charge&&api.near(b,s.players,p=>!(p.ice>0)&&p.tumble<=0,5)
  if(foe){x=(foe.x-b.x)*9;z=(foe.z-b.z)*9;m.bend=0}
  const [ux,uz]=unit(x+Math.cos(b.a)*.25,z+Math.sin(b.a)*.25,b.a),c=Math.cos(m.bend),n=Math.sin(m.bend)
  m.slow=scared?m.tired?.5:1:.3
  moveBody(s,b,{x:ux*c-uz*n,y:uz*c+ux*n},dt)
  if(Math.hypot(b.vx,b.vz)>.4)b.a=Math.atan2(b.vz,b.vx)
  if(b.ground&&scared&&api.rng()<dt*1.6)b.vy=6
  Object.assign(s.act.pig,{x:b.x,y:b.y,z:b.z,a:b.a})
  if(m.wait>0)return
  for(const p of s.players){
    if(p.tumble>0||p.down||p._.noPick>0||Math.abs(p.y-b.y)>1.2||flat(p,b)>1.05*Math.max(1,p.size))continue
    // Head on it bowls you over. From behind, or when it is out of breath, it is yours.
    const [nx,nz]=unit(p.x-b.x,p.z-b.z,b.a)
    if(!m.tired&&b.vx*nx+b.vz*nz>2.2){
      if(api.hit(null,p,'trap',nx,nz,.7)){m.wait=.5;api.fx('oink',s.act.pig)}
      continue
    }
    if(p.stack.length>=(p.capacity??RULE.cap)||p.ice>0)continue
    p.stack.push('pig');s.act.pig=null;s._.act.pig=null
    api.stat(p,'pigs');api.fx('oink',p,{pid:p.id});return
  }
}
function rideTri(s,api,dt){
  const m=s._.act,edge=s._.level.w/2+15
  if(s.left>RULE.last)return
  if(!s.act.tri){
    s.act.tri={x:-edge,v:0}
    m.tri=[['tri',0,0,BED.w,BED.h,BED.d],['tri',-2.7,0,.8,BED.h/2,2.3],['tri',3.35,0,2.1,1.5,1.1]].map(([kind,dx,z,w,h,d])=>{
      const o={x:-edge+dx,y:0,z,w,h,d,kind};s._.level.solids.push(o);return {o,dx}
    })
    api.fx('honk',{x:-edge,z:0})
  }
  const tri=s.act.tri,before=tri.x,k=clamp((RULE.last-s.left)/(RULE.last-RULE.park),0,1)
  if(k<1)tri.x=-edge*(1-k)**1.7
  else if(s.left<RULE.leave){m.go=Math.min(3.4,(m.go||0)+dt*3);tri.x+=m.go*dt}
  tri.v=(tri.x-before)/dt
  for(const {o,dx} of m.tri){o.x=tri.x+dx;o.vx=tri.v}
  if(k>=1&&!m.parked){m.parked=true;api.fx('honk',{x:tri.x,z:0})}
  if(s.left<RULE.leave&&!m.left){m.left=true;api.fx('honk',{x:tri.x,z:0})}
  for(const p of s.players)if(inPath(p,tri)){
    api.hit(null,p,'trap',.7,Math.sign(p.z)||1,1.15)
  }
}
function orders(s,api){
  const a=s.act,m=s._.act
  if(a.order){
    if(s.t+1e-6>=a.order.end)a.order=null
    return
  }
  if(s.t<(ORDERS[m.orders]??Infinity))return
  m.orders++
  // Prefer an unclaimed ingredient on the ground to a parcel already
  // in a bot's hands. Everyone sees the same deadline before racing home.
  const choices=KINDS.filter(k=>k!==m.last&&s.items.some(o=>o.kind===k&&o.y<1.3))
  const free=choices.filter(k=>!s.players.some(p=>p.stack.includes(k)))
  const k=api.pick(free.length?free:choices)||'fish'
  m.last=k;a.order={k,end:s.t+RULE.orderTime,done:[]}
  api.fx('order',{x:0,z:-19},{k})
}
// ---- goods -----------------------------------------------------------------------
function stock(s,api,fast){
  const m=s._.act,want=Math.min(m.spots.length-4,Math.round(15+s.players.length*2.1))
  if(s.t<m.next)return
  const wanted=s.act.order?.k
  const urgent=wanted&&!s.items.some(o=>o.kind===wanted&&o.y<1.3)
  if(s.items.length>=want&&!urgent)return
  m.next=s.t+(fast?0:.28)
  const free=m.spots.filter(o=>(o.corner==null||o.corner===m.corner)&&!s.items.some(i=>Math.abs(i.x-o.x)<.3&&Math.abs(i.z-o.z)<.3&&Math.abs(i.y-o.y)<.5))
  // Keep the visible counters stocked with real pickups. No dummy goods.
  // Replenish empty stalls away from players before filling roofs and alleys.
  const counters=free.filter(o=>o.y===.9&&o.corner==null)
  const empty=counters.filter(o=>!s.items.some(i=>i.kind===o.kind&&flat(i,o)<2.2)&&
    !s.players.some(p=>flat(p,o)<2.5))
  const kinds=wanted&&(urgent||api.rng()<.35)?counters.filter(o=>o.kind===wanted):[]
  if(s.items.length>=want&&!kinds.length)return
  const o=api.pick(kinds.length?kinds:empty.length?empty:free.filter(o=>!o.high||api.rng()<.35))
  if(o)api.item(o.kind,o.x,o.y,o.z)
}
function openCorner(s,api){
  const m=s._.act
  if(s.t<m.cornerAt)return
  m.corner=(m.corner+1)%4;m.cornerAt=s.t+16;s.act.corner=m.corner;s.act.cornerUntil=s.t+5
  const [x,z]=s._.level.corners[m.corner]
  // Guarantee an actual prize at each newly opened stall.
  if(!s.items.some(o=>o.kind==='envelope'&&o.y<1.3&&Math.hypot(o.x-x,o.z-z)<1.5))
    api.item('envelope',x,.9,z-Math.sign(z)*.42)
}
function deliver(s,api,p){
  const i=p._.home.home,home=s._.level.homes[i]
  if(!home||!p.stack.length||p.y>1.2||flat(p,home)>RULE.pad||p.tumble>0&&!(p.ice>0))return
  const n=p.stack.length,order=activeOrder(s,p),pts=worth(p.stack),kinds=p.stack
  p.stack=[];p.sway=0;if(kinds.includes('gold'))api.stat(p,'golds');s.act.homes[i][1]+=n
  const bonus=order&&kinds.includes(order.k)?(order.done.length?RULE.repeatOrder:RULE.order):0
  const mixed=platter(kinds)
  api.fx('deliver',{x:p.x,y:p.y,z:p.z},{pid:p.id,home:i,kinds,v:pts+bonus,...(bonus?{bonus}:{}),...(mixed?{mixed}:{})})
  api.score(p,pts,n>1?n+' 件连运':GOODS[kinds[0]])
  api.stat(p,'delivered',n);p._.best=Math.max(p._.best||0,n)
  if(bonus){
    order.done.push(p.id)
    api.score(p,bonus,'姥姥有赏');api.fx('reward',p,{pid:p.id})
    if(order.done.length===s.players.length)s.act.order=null
  }
}

// Tug at the top parcel. Resolve after every player has supplied this tick's
// input. The victim can brace or break contact, even on the final frame.
function settleTugs(s,api){
  for(const q of s.players){
    if(!q.snatcher)continue
    const p=s.players.find(v=>v.id===q.snatcher)
    const close=p&&!p.ice&&!p.tumble&&!p.bench&&!p.down&&takeCount(p,q)>0&&withinReach(p,q,RULE.tether)&&open(grid(s),p,q)
    const guard=q._.input?.dash&&!q.dash
    if(close&&!guard&&s.t+1e-6<q.tugEnd)continue
    delete q.snatcher;delete q.tugEnd
    q._.safeUntil=s.t+2
    let outcome='escape',count=0
    if(close&&guard){
      const [x,z]=unit(p.x-q.x,p.z-q.z,p.a)
      api.launch(p,x*7,4.3,z*7,.26)
      api.fx('boing',p,{pid:p.id})
      api.stat(q,'guards')
      outcome='block'
    }else if(close&&p.stack.length<RULE.cap+p._.mods.stack){
      const take=takeCount(p,q)
      for(let i=0;i<take&&q.stack.length&&p.stack.length<RULE.cap+p._.mods.stack;i++){
        const kind=q.stack.pop();count++
        p.stack.push(kind)
        api.fx('pick',p,{pid:p.id,kind})
        api.stat(p,'picked');api.stat(p,'snatches')
      }
      outcome='take'
    }
    if(p){
      p.fireCd=0;p._.stealAfter=s.t+.7
      api.fx('tug',q,{pid:q.id,by:p.id,outcome,count})
    }
  }
}
function canGrab(s,p,q){
  return !(p._.stealAfter>s.t)&&!p.snatcher&&p.stack.length<RULE.cap+p._.mods.stack&&withinReach(p,q)&&
    !q.snatcher&&!(q._.safeUntil>s.t)&&open(grid(s),p,q)
}
function startTugs(s,api){
  const pairs=[]
  for(const p of s.players){
    if(!p._.tug)continue
    const id=p._.tug;delete p._.tug
    if(p.tumble||p.ice||p.down||p.bench||p.stack.length>=RULE.cap+p._.mods.stack)continue
    const q=s.players.find(v=>v.id===id&&canGrab(s,p,v))
    if(q)pairs.push({p,q,d:flat(p,q)})
  }
  // Only one tug at a time per person. Simultaneous grabs cancel each other.
  pairs.sort((a,b)=>a.d-b.d||String(a.p.id).localeCompare(String(b.p.id)))
  const busy=new Set()
  for(const q of s.players)if(q.snatcher){busy.add(q.id);busy.add(q.snatcher)}
  for(const {p,q} of pairs){
    if(busy.has(p.id)||busy.has(q.id))continue
    busy.add(p.id);busy.add(q.id)
    if(pairs.some(v=>v.p===q&&v.q===p)){
      p._.stealAfter=q._.stealAfter=s.t+.75
      api.fx('clash',p,{pid:p.id})
      api.fx('tug',q,{pid:q.id,by:p.id,outcome:'tie'})
      continue
    }
    q.snatcher=p.id;q.tugEnd=s.t+RULE.tug
    q._.brain.braceAt=q.bot&&api.rng()<({easy:.15,normal:.36,hard:.62}[s.difficulty]||.36)?s.t+.38:Infinity
    p.fireCd=RULE.tug
    api.fx('tug',q,{pid:q.id,by:p.id,outcome:'warn'})
  }
}

// ---- relatives run by the computer ------------------------------------------------
function plan(s,api,p){
  const b=p._.brain,home=s._.level.homes[p._.home.home],tri=s.act.tri,n=p.stack.length
  const order=activeOrder(s,p)?.k
  const prize=n&&p.stack.some(k=>k==='gold'||k==='pig'||k===order)
  if(p.cold>b.chilly&&!tri){
    const f=s._.level.fires.map(([x,z])=>({x,z})).sort((a,c)=>flat(p,a)-flat(p,c))[0]
    const out=unit(p.x-f.x,p.z-f.z,b.angle);return {x:f.x+out[0]*2.2,z:f.z+out[1]*2.2,do:'warm'}
  }
  if(tri){
    const far=flat(p,home)
    if(!n||s.left<far/5+2.5||s.left<9||b.greed>4&&far>9)return {x:tri.x+b.seat[0],z:b.seat[1],y:BED.h,do:'ride'}
    return {...home,do:'home'}
  }
  const late=s.left<RULE.last+9&&b.salt%3===0
  if(!prize&&p.cold<.7&&n>=3&&n<(p.capacity??RULE.cap)&&variety(p.stack)===3&&b.greed>=4){
    const next=api.near(p,s.items,o=>o.y<1.3&&KINDS.includes(o.kind)&&!p.stack.includes(o.kind)&&!b.skip.includes(o.id)&&open(grid(s,true),p,o),5.8)
    if(next)return {...next,do:'grab'}
  }
  if((n>=b.greed||prize||n>1&&flat(p,home)<4)&&!(late&&n<6&&!prize))return {...home,do:'home'}
  if(s.act.pig&&flat(p,s.act.pig)<b.hunt)return {live:s.act.pig,x:s.act.pig.x,z:s.act.pig.z,do:'pig'}
  let best=Infinity,to=null
  for(const o of s.items){
    if(o.y>1.3&&o.y>(p.ground?p.y:0)+1.4||b.skip.includes(o.id))continue
    const others=s.players.filter(q=>q!==p&&flat(q,o)<flat(p,o)).length
    const d=flat(p,o)+others*1.6+(o.kind===order||o.kind==='gold'?-9:0)+((o.id*7+b.salt)%5)*.6
    if(d<best){best=d;to=o}
  }
  // A few climbers go for the red envelopes on the roof ridge.
  const gold=b.climb&&!b.route&&s.items.find(o=>o.kind==='gold'&&o.y>3)
  if(gold&&flat(p,gold)<16){
    const x=gold.x,k=Math.sign(-x),climb=climbOf(s._.level,k),hz=climb.house[1]
    b.route={steps:[...climb.steps,{x,y:3.8,z:hz},{x,y:2.8,z:hz+k*2.1},{x,y:4.5,z:k*-3.7},{x,y:4.5,z:0}],until:s.t+6}
  }
  if(b.climb&&n<4&&!b.route&&api.rng()<.25){
    const roof=s._.act.spots.find(o=>o.via&&s.items.some(i=>i.x===o.x&&i.z===o.z)&&flat(p,o)<13)
    if(roof)b.route={steps:[...roof.via,roof],until:s.t+5}
  }
  return to?{x:to.x,y:to.y,z:to.z,id:to.id,do:'grab'}:{x:b.seat[0]*3,z:b.seat[1]*3,do:'roam'}
}
function bot(s,api,p){
  const b=p._.brain,{rng}=api,level={easy:.55,normal:1,hard:1.5}[s.difficulty]||1
  if(!b.greed)Object.assign(b,{greed:2+Math.floor(rng()*6),chilly:rng()<.3?2:.55+rng()*.35,salt:Math.floor(rng()*90),angle:rng()*6.28,hunt:4+rng()*8,climb:rng()<.35,mean:.4+rng(),seat:[(rng()-.5)*3.4,(rng()-.5)*2],skip:[],think:0})
  if(p.ice>0||p.tumble>0)return {x:0,y:0}
  const victim=s.players.find(q=>q.snatcher===p.id)
  if(victim)return api.steer(p,victim)
  if(p.snatcher&&s.t>=b.braceAt)return {dash:true}
  const tri=s.act.tri,riding=aboard(p,tri)
  if(s.t>=b.think||!b.goal){
    const old=b.goal;b.goal=plan(s,api,p);b.think=s.t+.3+rng()*.45/level
    if(old?.id!==b.goal.id)b.since=s.t
    else if(b.goal.id&&s.t-b.since>3){b.skip=[b.goal.id,...b.skip].slice(0,3);b.since=s.t}
  }
  const foe=api.near(p,s.players,q=>!q.down&&!(q.inv>0)&&Math.abs(q.y-p.y)<1.2,riding?3.4:4.6)
  const k={dash:p.sway>.54,fire:p.swap!=null&&!p._.fire}
  if(!p.bench&&!p.canGrab&&p.fireCd<=0&&!(b.nextSweep>s.t)&&b.goal.do==='grab'&&s.items.some(o=>flat(p,o)<3.6)){
    k.fire=true;b.nextSweep=s.t+(1.3+rng()*1.1)/level
  }
  if(!tri&&!p.bench&&foe&&!p.stack.length&&nearbyBench(s,p)&&rng()<.025*level)return {deploy:1}
  if(p.bench&&(tri||!foe&&p.stack.length>=3))return {deploy:1}
  if(foe){
    const juicy=riding||foe.ice>0?3:foe.stack.length>=5?2.4:foe.stack.length?1:.25,[x,z]=unit(foe.x+foe.vx*.12-p.x,foe.z+foe.vz*.12-p.z)
    if(withinReach(p,foe)&&!p.bench&&p.fireCd<=0&&rng()<.055*level)return {x,y:z,fire:true}
    if(p.bench&&flat(p,foe)<2.4&&rng()<.09*level)return {x,y:z,ax:x,ay:z,fire:true}
    // In a crowd each one picks fewer fights, so a tall tower has a chance.
    if(p.dashCd<=0&&(riding||p.stack.length<4)&&rng()<.016*juicy*b.mean*level*(riding?1:Math.min(1,6/(s.players.length+2)))){
      const e=(rng()-.5)*.5/level;return {x:x-z*e,y:z+x*e,ax:x,ay:z,dash:true}
    }
    if(!p.bench&&rng()<.012*b.mean*level){k.ax=x;k.ay=z;k.fire=true}
  }
  if(b.route&&!tri){
    const [to]=b.route.steps,last=b.route.steps.length===1
    if(s.t>b.route.until||p.cold>.9){b.route=null}
    else{
      const [x,z]=unit(to.x-p.x,to.z-p.z),d=flat(p,to)
      if(d<(last?.7:.55)&&p.y>to.y-.5&&p.ground){b.route.steps.shift();b.route.until=s.t+3;if(last)b.route=null}
      else if(to.y>p.y+.45&&d>2.6||!p.ground&&p.y<1&&d>2.6)return walk(s,api,p,to,k)
      else return {x,y:z,ax:x,ay:z,jump:to.y>p.y+.45&&p.ground&&!p._.jump,...k}
    }
  }
  const g=b.goal,to=g.live?{x:s.act.pig?.x??g.x,z:s.act.pig?.z??g.z}:g.do==='ride'?{x:tri.x+b.seat[0],z:b.seat[1],y:0}:g
  if(g.do==='ride'){
    if(riding){
      const [x,z]=unit(to.x-p.x,to.z-p.z),far=flat(p,to)>.5?.7:0
      if(foe&&rng()<.03)b.seat=[(rng()-.5)*3.4,(rng()-.5)*2]
      return {x:x*far,y:z*far,ax:x,ay:z,...k}
    }
    const near=Math.abs(p.x-tri.x)<BED.w/2+1.3&&Math.abs(p.z)<BED.d/2+1.3
    if(tri.v>4)return walk(s,api,p,{x:tri.x<-8?-2:p.x,z:(Math.sign(p.z)||1)*4},k)
    if(near){const [x,z]=unit(to.x-p.x,to.z-p.z);return {x,y:z,ax:x,ay:z,jump:p.ground&&!p._.jump&&p.y<BED.h-.3,...k}}
    if(tri.x<-2)return walk(s,api,p,{x:0,z:(Math.sign(p.z)||1)*3.2},k)
  }
  if(g.do==='warm'&&flat(p,g)<.6&&p.cold>.08){b.think=Math.max(b.think,s.t+.2);return {x:0,y:0,...k}}
  if(g.do==='warm'&&p.cold<=.08)b.think=0
  if((g.y||0)>.8&&flat(p,g)<1.8&&g.do==='grab'&&g.y>1)k.jump=p.ground&&!p._.jump
  const out=walk(s,api,p,to,k)
  // Give a human runner time to catch a thief or beat them to a stall.
  const pace={easy:.58,normal:.76,hard:1}[s.difficulty]||.76
  // Tall towers make sensible people slow down. Not every relative is sensible.
  const calm=p.sway>.75&&b.salt%3?.55:1
  return {...out,x:out.x*calm*pace,y:out.y*calm*pace}
}

export default {
  id:'market',name:'抢年货',line:'一次运得越多越值钱，普通货三件 6 分，五件 15 分',seconds:85,
  pickupReach:RULE.reach,
  canPick(s,p,o){
    // Do not cash in the first pair before the player even leaves home.
    if(flat(p,p._.home)<=RULE.pad)return false
    // Reserve the promised slots from the press until the tug resolves.
    // Running through a loose bun must not cancel the theft.
    const target=s.players.find(q=>q.id===p._.tug||q.snatcher===p.id)
    const free=(p.capacity??RULE.cap)-p.stack.length
    return !p.ice&&free>(target?takeCount(p,target):0)&&open(grid(s,true),p,o)
  },
  level:build,
  start(s,api){
    const m=s._.act,level=s._.level
    Object.assign(m,{spots:spotsOf(level),next:0,orders:0,pigs:0,golds:0,corner:0,cornerAt:16})
    s.act={homes:level.homes.map(()=>[null,0]),order:null,pig:null,tri:null,benches:[],corner:0}
    for(const p of s.players){
      Object.assign(p,{cold:0,ice:0,bench:0})
      if(p._.mods.stack)p.capacity=RULE.cap+p._.mods.stack
      const h=level.homes[p._.home.home];if(!h)continue
      s.act.homes[p._.home.home][0]=p.id
      // Two starters on the way in: the first pickup takes about a second.
      const c=Math.cos(p.a),n=Math.sin(p.a)
      for(const i of [-1,1])api.item(api.pick(KINDS),h.x+c*3.45-n*i*.58,0,h.z+n*3.45+c*i*.58)
    }
    const seats=[[2.6,-7.6,1],[-2.6,7.6,1],[0,-10.2,0],[0,10.2,0],[-11.5,0,1],[11.5,0,1]].slice(0,s.players.length>4?6:4)
    s.act.benches=seats.map(([x,z,o])=>hidden({x,y:0,z,o,s:0},{t:0,at:{x,y:0,z,o}}))
    // Avoid delayed replenishment while building the first frame.
    for(let i=0;i<40;i++)stock(s,api,true)
  },
  tick(s,api,dt){
    const m=s._.act
    orders(s,api);rideTri(s,api,dt)
    settleTugs(s,api)
    startTugs(s,api)
    for(const p of s.players){
      chill(s,api,p,dt)
      if(p.ground&&facingStall(s,p,p._.input))p.canVault=true
      else delete p.canVault
      if(p.stack.includes('pig')&&api.rng()<dt*.45){p.sway=Math.min(1.15,p.sway+.3);api.fx('oink',p,{pid:p.id})}
      if(p.stack.includes('wine'))p.sway=Math.min(1.15,p.sway+dt*.1*p.stack.filter(k=>k==='wine').length)
      if(p.stack.includes('gift'))p.sway=Math.max(0,p.sway-dt*.14)
      // Cloth roofs are trampolines.
      if(p.ground&&!p.down&&p.y>AWNING-.05&&p.y<AWNING+.05&&!(p.ice>0)&&groundAt(s,p).base?.kind==='awning'){p.vy=10;p.ground=false;api.fx('boing',p,{pid:p.id})}
      deliver(s,api,p)
    }
    benches(s,api,dt);runPig(s,api,dt);openCorner(s,api)
    for(const p of s.players)if(p._.heave)finishHeave(s,api,p,dt)
    if(s.t>=(PIGS[m.pigs]??Infinity)&&!s.act.pig&&!s.players.some(p=>p.stack.includes('pig'))){
      m.pigs++;pigAt(s,api,api.pick([-1,1])*3,api.pick([-1,1])*5.6)
    }
    if(s.t>=(GOLD[m.golds]??Infinity)){
      m.golds++;const x=api.pick(s._.level.gates);api.item('gold',x,4.5,0);api.fx('shine',{x,y:4.5,z:0})
    }
    for(const o of s.items)if(o.kind==='gold'&&o._.rest&&o.y<3&&api.rng()<dt*1.2){const a=api.rng()*6.28;Object.assign(o._,{rest:false,vx:Math.cos(a)*2,vz:Math.sin(a)*2,vy:4.5})}
    stock(s,api)
    const busy=new Set(s.players.map(q=>q.snatcher).filter(Boolean))
    for(const p of s.players){
      const old=p.canGrab
      delete p.canGrab
      delete p.swap
      delete p.request
      if(p.ice||p.tumble||p.down||p.bench||p.snatcher||busy.has(p.id)||p._.input?.dash)continue
      const order=activeOrder(s,p)?.k
      const eligible=q=>!busy.has(q.id)&&canGrab(s,p,q)
      // Keep the chosen target while in reach so crossing players cannot
      // switch the prompt between a press and its resolution.
      const q=old&&s.players.find(q=>q.id===old&&eligible(q))||api.near(p,s.players,eligible)
      if(q)p.canGrab=q.id
      else if(order&&p.stack.length&&!p.stack.includes(order)&&!p._.noPick&&flat(p,p._.home)>RULE.pad){
        const swap=tradeSlot(p,order)>=0
        if(!swap&&p.stack.length>=(p.capacity??RULE.cap))continue
        const o=api.near(p,s.items,o=>o.kind===order&&sweepable(s,p,o),RULE.sweepReach)
        if(o)p[swap?'swap':'request']=o.id
      }
    }
  },
  end(s,api){
    for(const p of s.players){
      const n=p.stack.length
      if(aboard(p,s.act.tri)){
        const pts=worth(p.stack)*2
        api.score(p,pts+RULE.seat,n?'上车翻倍':'挤上车了');api.fx('reward',p,{pid:p.id})
      }else if(n){api.stat(p,'late',n);api.fx('late',p,{pid:p.id,n})}
      p.stack=[]
    }
  },
  onHit(s,api,a,v,kind){
    delete v.guarding
    if(v.bench)drop(s,v,false,{x:v.x,y:0,z:v.z})
    if(!(v.ice>0))return
    if(kind==='shot'){thaw(s,api,v,false);api.stat(a||v,'shots');return false}
    if(!v._.puck&&a)shove(s,api,v,a,a._.dx,a._.dz,a._.mods.knock)
    return false
  },
  // Ice and planted benches can be shoved only when empty-handed, facing the target.
  canDash:canShove,
  prepare(s,api,p,k,dt){
    handleBench(s,api,p,k)
    if(p._.takeoff&&facingStall(s,p,k)){
      p.vy=Math.max(p.vy,Math.sqrt(2*TUNE.gravity*(AWNING+.42)))
    }
    if(k.fire&&!p._.fire&&!k.dash&&(p.canGrab||p.swap!=null||p.bench&&!p.heave))p.fireCd=0
    if(!k.fire)delete p._.waitRelease
    if(p.bench&&!p.heave)p.aim=landing(s,p,k)
    p.fireMax=(p.bench?RULE.windup:RULE.sweep)*p._.mods.fireCd
    const brace=k.dash&&!p.dash&&!canShove(s,p)
    if(brace)p.guarding=true
    else delete p.guarding
    p._.slow=(p.stack.includes('gold')?.74:1)*(brace?.63:1)*(p._.heave?.55:1)
    p._.mass=brace?(aboard(p,s.act.tri)?5.2:1+Math.min(4,p.stack.length)*.45):1
    if(brace)p.sway=Math.max(0,p.sway-dt*3.5)
  },
  onFire(s,api,p){
    if(p.heave||p._.waitRelease||p.snatcher||s.players.some(q=>q.snatcher===p.id)){p.fireCd=0;return true}
    if(p.bench){
      if(!p.aim){p.fireCd=.1;return true}
      p._.heave={...p.aim,t:RULE.windup};p.heave={...p._.heave};delete p.aim
      p.fireCd=RULE.windup
      return true
    }
    const room=(p.capacity??RULE.cap)-p.stack.length
    if(!room){
      p.fireCd=0
      if(!p._.fire&&!p._.input?.dash&&p.swap!=null)exchange(s,api,p)
      return true
    }
    // A held sweep never starts a theft behind the player's back. A fresh
    // press takes the highlighted target, even during a sweep cooldown.
    if(!p._.fire&&!p._.input?.dash&&p.canGrab){
      p._.tug=p.canGrab;p.fireCd=.18
      return true
    }
    if(p._.noPick>0||flat(p,p._.home)<=RULE.pad){p.fireCd=0;return true}
    const order=activeOrder(s,p)?.k,want=order&&!p.stack.includes(order)
    const nearby=s.items.filter(o=>sweepable(s,p,o)).sort((a,b)=>flat(a,p)-flat(b,p))
    const picked=[]
    while(picked.length<Math.min(3,room)&&nearby.length){
      const requested=want&&!picked.some(o=>o.kind===order)&&nearby.find(o=>o.kind===order)
      const rare=nearby.find(o=>EXTRA[o.kind])
      const newKind=nearby.find(o=>!p.stack.includes(o.kind)&&!picked.some(q=>q.kind===o.kind))
      const item=requested||rare||newKind||nearby[0]
      picked.push(item);nearby.splice(nearby.indexOf(item),1)
    }
    for(const o of picked){
      o.x=p.x+(o.x-p.x)*.14;o.z=p.z+(o.z-p.z)*.14
      Object.assign(o._,{vx:0,vy:0,vz:0,rest:true})
    }
    if(!picked.length){p.fireCd=.12;if(!p._.fire)api.fx('miss',p,{pid:p.id})}
    else api.fx('shine',p,{pid:p.id})
    return true
  },
  // Ten players leave little room for the level. Events live for .7 s, so the few
  // ticks that carry it can skip them.
  view(state,viewer,s){
    if(state.level){
      const {spawns,climbs,plan,corners,solids,...level}=state.level
      // Cloth roofs are rebuilt on the client from the stall list.
      state.level={...level,solids:solids.filter(o=>o.kind!=='awning')}
      if(s.phase==='play')state.events=[]
    }
    return state
  },
  bot,
  hint(s,p){
    const {act}=s,n=p.stack.length,v=worth(p.stack)
    if(p.ice>0)return '冻成冰块了，狂按跳！'
    if(p.snatcher)return '有人偷货！按住护货弹开他'
    if(s.players.some(q=>q.snatcher===p.id))return '贴紧对方，别让他溜了！'
    if(act.tri){
      if(aboard(p,act.tri))return n?`按住护货，开车得${v*2+RULE.seat}分`:'按住护货，别被挤下去'
      return n?`快上三轮车，${v}分变${v*2}分`:`挤上三轮车，加${RULE.seat}分`
    }
    if(p.sway>.6)return '快倒了！按住护货，慢慢走'
    if(p.heave)return '红圈内的人会被砸飞'
    if(p.bench)return '砸飞对手，落地挡路 11 秒'
    if(p.cold>.68)return '要冻僵了，快去火堆烤火'
    const order=activeOrder(s,p)
    if(order&&p.stack.includes(order.k))return `有${GOODS[act.order.k]}！快回家领赏`
    if(p.canGrab)return '可以偷货，出手后跟紧对方'
    if(p.swap!=null)return '点换单，用重复年货换指定货'
    if(p.canVault)return '朝摊位前进并起跳，借棚顶弹过摊'
    if(n>3)return `顶了${n}件值${v}分，快回家`
    if(n)return `${n}件值${v}分，送进自家金圈`
    if(order)return `姥姥要${GOODS[order.k]}，送回加${order.done.length?RULE.repeatOrder:RULE.order}`
    return '靠近自动捡，按住揽货收得更远'
  }
}

function sweepable(s,p,o){
  return !o._.wait&&Math.abs(o.y-p.y)<1.3&&flat(p,o)<RULE.sweepReach&&open(grid(s,true),p,o)
}
function exchange(s,api,p){
  const kind=activeOrder(s,p)?.k,slot=tradeSlot(p,kind)
  const i=s.items.findIndex(o=>o.id===p.swap&&o.kind===kind)
  if(i<0||slot<0||p._.noPick||flat(p,p._.home)<=RULE.pad||!sweepable(s,p,s.items[i]))return
  const [o]=s.items.splice(i,1),spare=p.stack[slot]
  p.stack[slot]=kind
  const replacement=api.item(spare,o.x,o.y,o.z)
  replacement._.wait=.5
  api.fx('pick',p,{pid:p.id,kind,swap:spare})
}
