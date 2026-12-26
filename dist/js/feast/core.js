// Shared body physics for every act. Metres and seconds, deterministic at 30 Hz.
// No DOM or renderer imports: the room server runs this file.
export const TUNE={
  speed:7.2,accel:18,brake:22,airAccel:4.5,gravity:27,jump:10,step:.45,radius:.45,height:1.6,dashMargin:.4,
  dashSpeed:18,dashTime:.24,dashCd:1.7,dashBuffer:.08,fireCd:.45,shotSpeed:27,shotLife:1.1,
  slam:15,poke:6.5,tumble:.95,grace:.8,stack:8,reach:1.15
}
const TAU=Math.PI*2
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
export const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const unit=(x,z,a=0)=>{const n=Math.hypot(x,z);return n>.001?[x/n,z/n]:[Math.cos(a),Math.sin(a)]}
export const hidden=(o,value)=>Object.defineProperty(o,'_',{value,writable:true,configurable:true})
const axis=v=>Number.isFinite(v)?clamp(v,-1,1):0
export const allies=(a,b)=>a?.team!=null&&a.team===b?.team

export function random(seed){
  let n=seed>>>0
  return ()=>(n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296
}
export function shuffled(list,rng){
  const a=list.slice()
  for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
  return a
}

export function spawn(identity,at,mods){
  const p={
    id:identity.id,name:identity.name,skin:identity.skin,bot:!!identity.bot,
    x:at.x,y:at.y||0,z:at.z,vx:0,vy:0,vz:0,a:at.a||0,
    score:0,points:identity.points||0,cards:identity.cards||[],offers:[],choice:-1,
    stack:[],sway:0,ground:true,dash:0,dashCd:0,dashMax:TUNE.dashCd*mods.dashCd,
    fireCd:0,fireMax:TUNE.fireCd*mods.fireCd,tumble:0,inv:0,size:mods.size,down:false
  }
  return hidden(p,{
    mods,stats:identity._?.stats||{},home:{...at},brain:{},met:new Set(),
    fire:false,dash:false,jump:false,coyote:.1,buffer:0,dashBuffer:0,dx:1,dz:0,noPick:0,by:null,byT:0,slow:1
  })
}

// A solid with `r` is round, such as a bowl. Its w and d still give the outer box.
// Reject far solids before finding the exact point on their edge. Read the
// current bounds each time, since platforms move and benches can be dropped.
function nearby(p,o,r){
  return Math.abs(p.x-o.x)<=(o.r||o.w/2)+r&&Math.abs(p.z-o.z)<=(o.r||o.d/2)+r
}
function nearest(p,o){
  if(!o.r)return [clamp(p.x,o.x-o.w/2,o.x+o.w/2),clamp(p.z,o.z-o.d/2,o.z+o.d/2)]
  const k=Math.min(1,o.r/(flat(p,o)||1));return [o.x+(p.x-o.x)*k,o.z+(p.z-o.z)*k]
}
function overlap(p,o,r){
  if(!nearby(p,o,r))return false
  const [nx,nz]=nearest(p,o)
  return (p.x-nx)**2+(p.z-nz)**2<r*r
}
const ZCELL=8
function solidIndex(level){
  const solids=level.solids,n=solids.length
  let idx=level._zIdx
  if(idx&&idx.len===n)return idx
  let minZ=Infinity,maxZ=-Infinity
  for(let i=0;i<n;i++){
    const o=solids[i],hz=o.r||o.d/2
    if(o.z-hz<minZ)minZ=o.z-hz
    if(o.z+hz>maxZ)maxZ=o.z+hz
  }
  if(!Number.isFinite(minZ)){minZ=0;maxZ=0}
  const cols=Math.max(1,Math.floor((maxZ-minZ)/ZCELL)+1)
  const buckets=Array.from({length:cols},()=>[]),dyn=[]
  for(let i=0;i<n;i++){
    const o=solids[i]
    if(o.kind==='dish'||o.kind==='box'){dyn.push(i);continue}
    const hz=o.r||o.d/2
    const b0=clamp(Math.floor((o.z-hz-minZ)/ZCELL),0,cols-1)
    const b1=clamp(Math.floor((o.z+hz-minZ)/ZCELL),0,cols-1)
    for(let b=b0;b<=b1;b++)buckets[b].push(i)
  }
  idx={len:n,minZ,cols,buckets,dyn,seen:new Int32Array(n),stamp:0}
  Object.defineProperty(level,'_zIdx',{value:idx,writable:true,configurable:true})
  return idx
}
export function nearSolids(level,z,r,fn){
  const solids=level.solids
  if(solids.length<=24){
    for(let i=0;i<solids.length;i++)if(fn(solids[i]))return true
    return false
  }
  const idx=solidIndex(level),cols=idx.cols,minZ=idx.minZ
  const b0=clamp(Math.floor((z-r-minZ)/ZCELL),0,cols-1)
  const b1=clamp(Math.floor((z+r-minZ)/ZCELL),0,cols-1)
  if(b0===b1){
    const list=idx.buckets[b0]
    for(let i=0;i<list.length;i++)if(fn(solids[list[i]]))return true
  }else{
    const seen=idx.seen,stamp=++idx.stamp
    for(let b=b0;b<=b1;b++){
      const list=idx.buckets[b]
      for(let i=0;i<list.length;i++){
        const k=list[i]
        if(seen[k]===stamp)continue
        seen[k]=stamp
        if(fn(solids[k]))return true
      }
    }
  }
  const dyn=idx.dyn
  for(let i=0;i<dyn.length;i++)if(fn(solids[dyn[i]]))return true
  return false
}
export function groundAt(s,p,r=TUNE.radius*.7){
  const level=s._.level
  let top=level.floor??-Infinity,base=null
  nearSolids(level,p.z,r,o=>{
    const y=o.y+o.h
    if(y>top&&y<=p.y+TUNE.step&&overlap(p,o,r)){top=y;base=o}
  })
  return {top,base}
}
// Returns the wall normal so a tumbling relative can bounce off furniture.
function blocked(s,p,r){
  const level=s._.level
  let hit=null
  nearSolids(level,p.z,r,o=>{
    if(p.y>=o.y+o.h-TUNE.step||p.y+TUNE.height*.9<=o.y||!nearby(p,o,r))return
    const [nx,nz]=nearest(p,o)
    let dx=p.x-nx,dz=p.z-nz,d=Math.hypot(dx,dz)
    if(d>=r)return
    if(d<1e-5){
      const px=o.w/2-Math.abs(p.x-o.x),pz=o.d/2-Math.abs(p.z-o.z)
      if(o.r){[dx,dz]=unit(p.x-o.x,p.z-o.z);p.x=o.x+dx*(o.r+r);p.z=o.z+dz*(o.r+r)}
      else if(px<pz){dx=Math.sign(p.x-o.x)||1;dz=0;p.x=o.x+dx*(o.w/2+r)}
      else{dx=0;dz=Math.sign(p.z-o.z)||1;p.z=o.z+dz*(o.d/2+r)}
      hit=[dx,dz]
    }else{dx/=d;dz/=d;p.x=nx+dx*r;p.z=nz+dz*r;hit=[dx,dz]}
  })
  if(level.open)return hit
  const hw=level.w/2-r,hd=level.d/2-r
  if(p.x<-hw){p.x=-hw;hit=[1,0]}else if(p.x>hw){p.x=hw;hit=[-1,0]}
  if(p.z<-hd){p.z=-hd;hit=[0,1]}else if(p.z>hd){p.z=hd;hit=[0,-1]}
  return hit
}

export function makeApi(s,rng,act){
  const api={rng,
    pick:a=>a[Math.floor(rng()*a.length)],
    get level(){return s._.level},
    fx(type,at,extra){
      const e={id:++s._.seq,type,x:at.x,y:at.y||0,z:at.z,...extra}
      hidden(e,{ttl:.7});s.events.push(e)
      if(s.events.length>40)s.events.shift()
      return e
    },
    say(text,p){return api.fx('notice',p||{x:0,z:0},{text,pid:p?.id})},
    stat(p,key,n=1){const t=p._.stats;t[key]=(t[key]||0)+n},
    score(p,n,why){
      if(!n)return
      p.score=Math.max(0,p.score+n)
      api.fx('score',{x:p.x,y:p.y+2,z:p.z},{pid:p.id,text:(n>0?'+':'')+n+(why?' '+why:'')})
    },
    item(kind,x,y,z,v){
      const o={id:++s._.seq,kind,x,y,z}
      hidden(o,{vx:v?.x||0,vy:v?.y||0,vz:v?.z||0,wait:v?.4:0,rest:!v,owner:v?.owner,ttl:v?.ttl??Infinity})
      s.items.push(o)
      return o
    },
    // Knock goods off the top. They stay in play for whoever is closest.
    spill(p,n=Infinity){
      const count=Math.min(p.stack.length,n)
      for(let i=0;i<count;i++){
        const kind=p.stack.pop(),t=rng()*TAU,f=2.4+rng()*3.6
        api.item(kind,p.x,p.y+1.6+p.stack.length*.3,p.z,{x:Math.cos(t)*f+p.vx*.35,y:4+rng()*3,z:Math.sin(t)*f+p.vz*.35})
      }
      if(count){p._.noPick=.75;p.sway=0;api.stat(p,'spilled',count);api.fx('spill',p,{pid:p.id,n:count})}
      return count
    },
    shoot(p,dx,dz,o={}){
      const speed=o.speed||TUNE.shotSpeed,[nx,nz]=unit(dx,dz,p.a)
      const b={id:++s._.seq,kind:o.kind||'rocket',owner:p.id,x:p.x+nx*.7,y:p.y+(o.y??1),z:p.z+nz*.7,a:Math.atan2(nz,nx)}
      hidden(b,{vx:nx*speed,vz:nz*speed,vy:o.vy||0,g:o.gravity||0,ttl:o.life||TUNE.shotLife,power:o.power||1,bounce:o.bounce??p._.mods.bounce})
      s.shots.push(b);return b
    },
    // kind: 'slam' body check, 'shot' firework, 'trap' scenery.
    hit(a,v,kind,dx,dz,power=1){
      if(!v||v.down||a===v||allies(a,v)||v.inv>0)return false
      if(act()?.onHit?.(s,api,a,v,kind,power)===false)return false
      const [nx,nz]=unit(dx,dz,v.a),mods=v._.mods
      const force=(kind==='shot'?TUNE.poke:TUNE.slam)*power*(a?._.mods.knock||1)/mods.weight
      v.vx=nx*force;v.vz=nz*force;v.vy=Math.max(v.vy,kind==='shot'?3.2:7.4*Math.min(1.35,power))
      v.ground=false;v.dash=0
      v.tumble=(kind==='shot'?.38:TUNE.tumble)*Math.min(1.3,power)
      v.inv=v.tumble+TUNE.grace*(kind==='shot'?.35:1)
      v._.by=a?.id??null;v._.byT=3
      api.spill(v,kind==='shot'?mods.grip?0:1:Infinity)
      api.fx(kind==='shot'?'poke':'slam',{x:v.x,y:v.y+.9,z:v.z},{pid:v.id,by:a?.id})
      if(a){api.stat(a,kind==='shot'?'shots':'slams');api.stat(v,'bullied')}
      return true
    },
    launch(p,vx,vy,vz,tumble=.8){
      Object.assign(p,{vx,vy,vz,ground:false,dash:0,tumble:Math.max(p.tumble,tumble)})
    },
    place(p,at){Object.assign(p,{x:at.x,y:at.y||0,z:at.z,a:at.a??p.a,vx:0,vy:0,vz:0,tumble:0,dash:0,inv:1.2})},
    near(p,list=s.players,test=()=>true,range=Infinity){
      let best=range,found=null
      for(const q of list){if(q===p||!test(q))continue;const d=flat(p,q);if(d<best){best=d;found=q}}
      return found
    },
    // Walks towards a point, hops low obstacles and sidesteps when stuck.
    steer(p,to,extra={}){
      const b=p._.brain,d=flat(p,to)
      if(s.t>=(b.check||0)){
        b.stuck=b.lx!=null&&d>1.2&&Math.hypot(p.x-b.lx,p.z-b.lz)<.55?(b.stuck||0)+1:0
        if(b.stuck)b.side=rng()<.5?-1:1
        b.lx=p.x;b.lz=p.z;b.check=s.t+.4
      }
      let [x,z]=unit(to.x-p.x,to.z-p.z)
      if(b.stuck){const k=b.side*Math.min(1.4,.7*b.stuck);[x,z]=unit(x-z*k,z+x*k)}
      const k=d<.35?0:1
      return {x:x*k,y:z*k,ax:x,ay:z,jump:!!b.stuck||(to.y||0)>p.y+.5&&d<3,...extra}
    }
  }
  return api
}

function aimFor(s,p,k){
  const ax=axis(k.ax),az=axis(k.ay)
  if(Math.hypot(ax,az)>.05)return unit(ax,az)
  const [fx,fz]=unit(axis(k.x),axis(k.y),p.a)
  let best=Infinity,target=null
  for(const q of s.players){
    if(q===p||q.down||allies(p,q))continue
    const d=flat(p,q),dot=((q.x-p.x)*fx+(q.z-p.z)*fz)/(d||1)
    if(d<16&&dot>-.2&&d*(1.6-dot)<best){best=d*(1.6-dot);target=q}
  }
  if(!target)return [fx,fz]
  const lead=Math.min(.5,flat(p,target)/TUNE.shotSpeed)*.6
  return unit(target.x+target.vx*lead-p.x,target.z+target.vz*lead-p.z)
}

export function moveBody(s,p,k,dt){
  const m=p._,mods=m.mods
  const x=axis(k.x),z=axis(k.y),n=Math.max(1,Math.hypot(x,z))
  const control=p.tumble<=0&&!p.down
  const speed=TUNE.speed*mods.speed*m.slow*(1-Math.min(.32,p.stack.length*.032*mods.load))
  const ox=p.vx,oz=p.vz
  if(p.dash>0&&!s._.def?.stationaryAlt){p.vx=m.dx*TUNE.dashSpeed*mods.dash;p.vz=m.dz*TUNE.dashSpeed*mods.dash}
  else if(control){
    // Scripted dance steps and roof movement set their own velocity and rely
    // on the original friction. Only speed up player-controlled footwork.
    const rate=!m.slow?13:x||z?TUNE.accel:TUNE.brake
    const f=1-Math.exp(-dt*(p.ground?rate*(s._.level.grip??1):TUNE.airAccel))
    p.vx+=(x/n*speed-p.vx)*f;p.vz+=(z/n*speed-p.vz)*f
  }else{
    const f=Math.exp(-dt*(p.ground?3.2:.5));p.vx*=f;p.vz*=f
  }
  p.vy-=TUNE.gravity*dt
  p.x+=p.vx*dt;p.z+=p.vz*dt
  const wall=blocked(s,p,TUNE.radius*p.size)
  if(wall){
    const into=p.vx*wall[0]+p.vz*wall[1]
    if(into<0){
      const k=p.tumble>0?1.65:1
      p.vx-=wall[0]*into*k;p.vz-=wall[1]*into*k
      if(p.tumble>0&&into<-4)m.bonk=true
    }
  }
  const {top,base}=groundAt(s,p)
  p.y+=p.vy*dt
  if(p.y<=top&&p.vy<=0){
    if(!p.ground)m.landed=p.vy
    p.y=top;p.vy=p.tumble>.25&&p.vy<-7?-p.vy*.38:0;p.ground=p.vy===0
    if(base?.vx||base?.vz){p.x+=(base.vx||0)*dt;p.z+=(base.vz||0)*dt}
  }else p.ground=p.vy<=0&&p.y-top<.03
  m.coyote=p.ground?.1:Math.max(0,m.coyote-dt)
  // A tall tower remembers every change of direction.
  if(p.stack.length>2){
    const jerk=Math.hypot(p.vx-ox,p.vz-oz)/Math.max(1,speed)
    p.sway=clamp(p.sway+jerk*(p.stack.length-2)*.085*mods.wobble-dt*.55,0,1.2)
  }else p.sway=0
}

export function updateBody(s,api,p,k,dt){
  const m=p._,mods=m.mods,act=s._.def
  m.takeoff=false
  for(const key of ['dashCd','fireCd','tumble','inv'])p[key]=Math.max(0,p[key]-dt)
  m.noPick=Math.max(0,m.noPick-dt);m.byT=Math.max(0,m.byT-dt)
  if(!m.byT)m.by=null
  const control=p.tumble<=0&&!p.down
  const fire=!!k.fire,dash=!!k.dash&&(act.canDash?.(s,p)??true),jump=!!k.jump
  // Bots can steer slightly beyond the unit circle. Preserve their heading
  // until the two components are normalized together.
  const x=Number.isFinite(k.x)?k.x:0,z=Number.isFinite(k.y)?k.y:0
  const moving=Math.hypot(x,z)>.08,aim=aimFor(s,p,k)
  // These presses belong to the ice escape and beast attacks while control
  // is locked. Never replay them on the first frame back on foot.
  if(!control||p.ice>0||s.act?.beast===p.id)m.buffer=m.dashBuffer=0
  else{
    m.buffer=jump&&!m.jump&&(act.canJump?.(s,p)??true) ? .13 : Math.max(0,m.buffer-dt)
    // If the cooldown and the saved tap both expire in this frame, the
    // press was still valid when the cooldown crossed zero.
    if(p.dashCd>1e-9)m.dashBuffer=Math.max(0,m.dashBuffer-dt)
    // Save the direction at the press, even if both keys are up when the
    // cooldown ends. Choreography also uses the dash button while stationary.
    if(dash&&!m.dash&&p.dashCd<=TUNE.dashBuffer&&(m.slow||!p.dashCd)){
      m.dashBuffer=TUNE.dashBuffer
      const directed=act.stationaryAlt||act.id==='dance'&&s.act.step==='vote'
      ;[m.dx,m.dz]=moving&&!(directed&&Math.hypot(k.ax||0,k.ay||0)>.05)?unit(x,z):aim
    }
  }
  if(control){
    const want=fire||Math.hypot(axis(k.ax),axis(k.ay))>.05&&!moving?Math.atan2(aim[1],aim[0]):moving?Math.atan2(z,x):p.a
    const turn=Math.atan2(Math.sin(want-p.a),Math.cos(want-p.a))
    p.a+=turn*(1-Math.exp(-dt*18))
    if(m.buffer>0&&m.coyote>0){
      p.vy=TUNE.jump*mods.jump;p.ground=false;m.takeoff=true;m.buffer=m.coyote=0;api.fx('jump',p,{pid:p.id})
    }
    if(m.dashBuffer>0&&p.dashCd<=1e-9){
      m.dashBuffer=0
      p.dash=TUNE.dashTime;p.dashCd=p.dashMax;m.met.clear();p.a=Math.atan2(m.dz,m.dx)
      api.fx('dash',p,{pid:p.id});api.stat(p,'dashes')
    }
    act.prepare?.(s,api,p,k,dt)
    if(fire&&p.fireCd<=0){
      p.fireCd=p.fireMax
      act.onFire?.(s,api,p,aim)
    }
  }
  m.fire=fire;m.dash=dash;m.jump=jump
  moveBody(s,p,k,dt)
  if(m.bonk){m.bonk=false;api.fx('bonk',p,{pid:p.id});api.stat(p,'bonks')}
  if(m.landed){if(m.landed<-6)api.fx('land',p,{pid:p.id});m.landed=0}
  if(p.sway>=1.1){api.say(p.name+' 的年货塔塌了',p);api.spill(p,Math.ceil(p.stack.length*.6))}
  if(p.y<-9){
    if(act.onFall?.(s,api,p)!==true)api.place(p,m.home)
    api.stat(p,'falls')
  }
}

export function collide(s,api,dt){
  const list=s.players,stationary=s._.def?.stationaryAlt
  for(let i=0;i<list.length;i++)for(let j=0;j<i;j++){
    const p=list[i],q=list[j]
    if(p.down||q.down||Math.abs(p.y-q.y)>1.35*Math.max(p.size,q.size))continue
    const reach=TUNE.radius*(p.size+q.size),d=flat(p,q)
    const slamming=!stationary&&(p.dash>0||q.dash>0)
    if(d>reach+(slamming?TUNE.dashMargin:0))continue
    // A heavier body (_.mass) gives way less. Everyone weighs 1 by default.
    const share=(q._.mass||1)/((p._.mass||1)+(q._.mass||1)),[nx,nz]=unit(q.x-p.x,q.z-p.z),gap=Math.max(0,reach-d)
    p.x-=nx*gap*share;p.z-=nz*gap*share;q.x+=nx*gap*(1-share);q.z+=nz*gap*(1-share)
    // A ladle has its own forward arc. Bodies still separate, but touching
    // the cook from behind cannot count as a dash hit or cancel the swing.
    if(!slamming)continue
    if(p.dash>0&&q.dash>0&&!allies(p,q)){
      p.dash=q.dash=0;api.hit(null,p,'slam',-nx,-nz,.8);api.hit(null,q,'slam',nx,nz,.8)
      api.fx('clash',{x:(p.x+q.x)/2,y:p.y+1,z:(p.z+q.z)/2});continue
    }
    for(const [a,b] of [[p,q],[q,p]])if(a.dash>0&&!a._.met.has(b.id)){
      a._.met.add(b.id);api.hit(a,b,'slam',a._.dx,a._.dz)
    }
  }
  for(const p of list)p.dash=Math.max(0,p.dash-dt)
}

export function updateShots(s,api,dt){
  const act=s._.def,list=s.shots
  s.shots=[]
  for(const b of list){
    const m=b._;m.ttl-=dt;m.vy-=m.g*dt
    const steps=Math.max(1,Math.ceil(Math.hypot(m.vx,m.vz)*dt/.45))
    let live=m.ttl>0
    for(let i=0;i<steps&&live;i++){
      b.x+=m.vx*dt/steps;b.z+=m.vz*dt/steps;b.y+=m.vy*dt/steps
      if(b.y<(s._.level.floor??-20))live=false
      if(live)nearSolids(s._.level,b.z,0,o=>{
        if(!live||b.y<o.y||b.y>o.y+o.h||Math.abs(b.x-o.x)>o.w/2||Math.abs(b.z-o.z)>o.d/2||o.r&&flat(b,o)>o.r)return
        if(m.bounce-->0){
          if(o.r){
            const [nx,nz]=unit(b.x-o.x,b.z-o.z),k=2*(m.vx*nx+m.vz*nz)
            m.vx-=k*nx;m.vz-=k*nz;b.x=o.x+nx*o.r;b.z=o.z+nz*o.r;b.a=Math.atan2(m.vz,m.vx);return
          }
          const sx=o.w/2-Math.abs(b.x-o.x),sz=o.d/2-Math.abs(b.z-o.z)
          if(sx<sz){m.vx*=-1;b.x+=Math.sign(b.x-o.x)*sx}else{m.vz*=-1;b.z+=Math.sign(b.z-o.z)*sz}
          b.a=Math.atan2(m.vz,m.vx)
        }else{live=false;return true}
      })
      if(live&&act.onShot?.(s,api,b))live=false
      if(live)for(const p of s.players){
        if(p.id===b.owner||p.down||p.inv>0&&p.tumble>0||Math.hypot(p.x-b.x,p.z-b.z)>.55*p.size+.2||b.y<p.y||b.y>p.y+1.9*p.size)continue
        const a=s.players.find(q=>q.id===b.owner)
        if(allies(a,p))continue
        api.hit(a,p,'shot',m.vx,m.vz,m.power);live=false;break
      }
    }
    if(live)s.shots.push(b);else api.fx('pop',b)
  }
}

export function updateItems(s,api,dt){
  const act=s._.def
  s.items=s.items.filter(o=>{
    const m=o._;m.ttl-=dt;m.wait=Math.max(0,m.wait-dt)
    if(m.ttl<=0)return false
    if(!m.rest){
      m.vy-=TUNE.gravity*dt
      const probe={x:o.x+m.vx*dt,y:o.y,z:o.z+m.vz*dt}
      if(blocked(s,probe,.25)){m.vx*=-.5;m.vz*=-.5}
      o.x=probe.x;o.z=probe.z;o.y+=m.vy*dt
      const {top}=groundAt(s,{x:o.x,y:o.y+.3,z:o.z},.1)
      if(o.y<=top){o.y=top;if(m.vy>-4){m.rest=true;m.vx=m.vy=m.vz=0}else{m.vy*=-.4;m.vx*=.6;m.vz*=.6}}
      if(o.y<-10)return false
    }
    if(m.wait)return true
    const reach=act.pickupReach??TUNE.reach
    let taker=null,best=Infinity
    for(const p of s.players){
      if(p.down||p.tumble>0||p._.noPick>0||Math.abs(p.y-o.y)>1.4)continue
      // Reach qualifies a player for the pickup. It never multiplies the
      // distance of a previous candidate and changes a race by seat order.
      const limit=Math.min(best,reach*p._.mods.reach)
      if(Math.abs(p.x-o.x)>=limit||Math.abs(p.z-o.z)>=limit)continue
      const d=flat(p,o);if(d<limit&&(!act.canPick||act.canPick(s,p,o))){best=d;taker=p}
    }
    if(!taker)return true
    const verdict=act.onPick?.(s,api,taker,o)
    if(verdict===false)return true
    if(verdict!==true){
      if(taker.stack.length>=TUNE.stack+taker._.mods.stack)return true
      taker.stack.push(o.kind)
    }
    api.stat(taker,'picked');api.fx('pick',o,{pid:taker.id,kind:o.kind})
    return false
  })
}
