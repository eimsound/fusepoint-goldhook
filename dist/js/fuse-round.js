// Authoritative equipment, economy and throwable simulation for the FPS.
import {mapFor,clear,raycast} from './fuse-map.js'
import {floorLevel,toss,doorAt,turnDoor,arrange,onSite} from './fuse-terrain.js'
import {FEEL,rest,calm} from './fuse-guns.js'
import {GUNS,GRENADES,newRound,tactical,role,equip,storeGun,nextGun,gearState,purchase,autoBuy} from './fuse-arms.js'
const {min,max,hypot,cos,sin,abs}=Math
const pos=p=>({x:p.x,y:p.y,elev:p.elev||0})
const distance=(p,q)=>hypot(p.x-q.x,p.y-q.y,(p.elev||0)-(q.elev||0))
// Slower feet than this make no sound, for players and computer players alike.
export const LOUD=90
export const AREA={he:156,flash:475,smoke:74,fire:67,earth:82,inferno:118,defuse:45}
export const TRAIL_TIME=.75
export const fireTick=.24
export const blastSlice=(g,p)=>Math.sqrt(Math.max(0,AREA.he**2-(eyes(p)+21-g.z)**2))
export const canReachCharge=(p,c,walls)=>!!c&&hypot(p.x-c.x,p.y-c.y)<=AREA.defuse&&
  abs((p.elev||0)-c.elev)<30&&clear(p,c,0,walls)
// E is a shared interaction. Picking up a gun or swinging a nearby door
// must never cancel a plant or change weapons while cutting the wire.
export function coreAction(s,p){
  if(!tactical(s)||!p||p.dead)return ''
  const a=s.raid
  if(a.planted<0)return p.id===a.carrier&&a.sites.some(z=>onSite(p,z))?'plant':''
  return p.team!==a.attacker&&canReachCharge(p,a.charge,mapFor(s.map).walls)?'defuse':''
}
export const eyes=p=>(p.elev||0)+(p.air||0)-(p.crouch||0)*10
export function beginKit(s,p,u){
  newRound(s,p)
  u.release=u.disarm=u.netPin=false;u.returnGun=0;p.afterThrow=0
  u.held=false;u.purchases=[];u.shotTime=-2;u.vz=0;u.burst=0;u.usedNade=false;u.tap=0
  if(p.bot)autoBuy(s,p,u.index+1)
}
export function dropBomb(s,p){
  const a=s.raid
  if(a.carrier!==p.id)return
  a.carrier=null;a.bomb={...pos(p),owner:p.id,until:s.t+.8}
}
export function dropGun(s,p,slot=p.slot){
  if(![1,2,5].includes(slot)||!p.guns[slot])return
  storeGun(p)
  const a=s.raid
  a.loot.push({...pos(p),gun:{...p.guns[slot]}})
  if(a.loot.length>30)a.loot.shift()
  delete p.guns[slot]
  if(p.slot===slot)nextGun(p)
}
export function loseKit(s,p){
  dropBomb(s,p)
  p.pin=p.throwing=0
  dropGun(s,p,p.guns[1]?1:p.guns[2]?2:5)
  p.kit=false;p.armor=0;p.helmet=false
}
export function recoverBomb(s,api){
  const a=s.raid
  if(!a.bomb)return
  for(const p of s.players){
    if(p.dead||p.team!==a.attacker||p.id===a.bomb.owner&&s.t<a.bomb.until)continue
    if(distance(a.bomb,p)<34&&clear(p,a.bomb,0,mapFor(s.map).walls)){
      a.bomb=null;a.carrier=p.id;api.event(p.name+' 拾取晶核',p);return
    }
  }
}
// Breaks a pane, vent or shutter for the rest of the round.
export function shatter(s,api,piece,p){
  const a=s.raid,t=mapFor(s.map).walls,thing=t.things?.[piece-1]
  if(!thing||a.broken.includes(piece))return
  a.broken=[...a.broken,piece];arrange(t,a)
  const e=api.fx('shatter',thing[1]*20,thing[3]*20,p)
  if(e)Object.assign(e,{elev:thing[2]*20,glass:!!thing[0]})
}
export function useDoor(s,p,api){
  const t=mapFor(s.map).walls,n=doorAt(t,p)
  if(n<0||!turnDoor(t,s.raid,n,p))return false
  const d=t.doors[n],e=api?.fx('door',d.c[0]*20,d.c[2]*20,p);if(e)e.elev=d.c[1]*20
  return true
}
export function nearestGun(s,p){
  let best=41,out
  for(const item of s.raid.loot||[]){
    const d=distance(p,item)
    if(d<best&&clear(p,item,0,mapFor(s.map).walls)){best=d;out=item}
  }
  return out
}
export function order(s,p,u,key,api){
  if(!s.hex||p.dead||s.raid.winner>=0||key?.deal!==s.deal)return
  const freeze=s.phase==='intro'
  for(const command of key.ops||[]){
    const [action,id]=command.split(':')
    if(p.throwing>0){
      // Finish the throwing motion, then honour the last usable slot.
      if(action==='slot'&&/^[1-5]$/.test(id)&&(+id===4?Object.values(p.bag).some(Boolean):p.guns[id]))p.afterThrow=+id
      if(action==='safe')p.afterThrow=0
      continue
    }
    if(action==='safe'){p.pin=0;u.release=false;u.disarm=true;continue}
    if(p.pin&&['slot','take','buy','auto'].includes(action)){
      p.pin=0;u.release=false;u.disarm=true
    }
    if(action==='ready'&&freeze){p.ready=true;continue}
    if(action==='buy'||action==='auto'){
      const before=freeze&&gearState(p)
      if(action==='auto')autoBuy(s,p,4)
      else if(!purchase(s,p,id))continue
      if(freeze&&p.money<before.money)u.purchases.push(before)
    }else if(action==='undo'&&freeze&&u.purchases.length){
      Object.assign(p,u.purchases.pop())
      p.gun='';equip(p,p.slot,0)
    }else if(action==='slot'&&['1','2','3','4','5'].includes(id)){
      const slot=+id
      if(slot===4){
        const list=Object.keys(p.bag).filter(k=>p.bag[k])
        if(!list.length)continue
        if(p.slot!==4)u.returnGun=p.slot
        p.nade=list[p.slot!==4?0:(list.indexOf(p.nade)+1)%list.length]
      }else if(slot===p.slot)continue
      // The bolt on a holstered rifle cannot delay the sidearm. Its own
      // cooldown still applies if we immediately switch back.
      const old=p.guns[p.slot],until=s.t+p.fireCd
      if(equip(p,slot,freeze?0:FEEL[p.guns[slot]?.id]?.draw*.75||.31)&&!freeze){
        const ready=u.readyAt||=new WeakMap()
        if(old)ready.set(old,until)
        p.fireCd=max(p.draw,(ready.get(p.guns[slot])||0)-s.t)
      }
    }else if(action==='burst'&&GUNS[p.gun]?.burst){
      p.burst=p.guns[p.slot].burst=!p.burst;p.burstLeft=0
    }else if(!freeze&&action==='drop')dropGun(s,p)
    else if(!freeze&&action==='bomb')dropBomb(s,p)
    else if(!freeze&&action==='take'&&!coreAction(s,p)){
      const item=nearestGun(s,p)
      if(!item){useDoor(s,p,api);continue}
      const slot=GUNS[item.gun.id].slot
      s.raid.loot.splice(s.raid.loot.indexOf(item),1)
      dropGun(s,p,slot);p.guns[slot]=item.gun;equip(p,slot)
    }
  }
  p.refunds=freeze?u.purchases.length:0
}
export function reloadGun(p){
  const w=GUNS[p.gun]
  if(!p.reload&&p.reserve>0&&p.ammo<p.mag&&w?.reload){
    p.reload=w.reload;p.burstLeft=0
  }
}
export function updateGun(p,u,s,key,dt){
  const w=GUNS[p.gun]
  for(const k of ['draw','flash','singe'])p[k]=max(0,p[k]-dt)
  if(p.guns[5]&&s.t>=p.guns[5].at){
    p.guns[5].ammo=1;delete p.guns[5].at
    if(p.slot===5)p.ammo=1
  }
  p.walk=!!key.walk;p.use=!!key.use
  // Swapping a hot rifle for a fresh pistol must not bend its first shot.
  if(u.equipped!==p.guns[p.slot]){
    u.equipped=p.guns[p.slot];u.punch=calm();u.shotTime=-2
    u.tap=0;u.heavy=false;u.held=false
  }
  rest(p,u.punch,w,s.t-u.shotTime,dt)
  if(p.slot===4){u.pull=false;return}
  const heavy=w?.id==='knife'&&key.ads,firing=!!(key.fire||heavy)
  const tap=firing&&!u.held
  u.held=firing
  if(tap){
    // Buffer a quick press across a fire interval, or the insertion of
    // the first shell, without queuing a shot through a long reload.
    u.tap=max((w?.charge||0)+.115,w?.tube?min(.18,p.reload+dt):0)
    u.heavy=!!heavy
  }else u.tap=max(0,u.tap-dt)
  if(firing)u.heavy=!!heavy
  const semi=w?.mode==='semi'||p.burst
  const assisted=!s.hex&&key.ax===0&&key.ay===0
  const want=u.tap>0||firing&&(!semi||p.bot||assisted)
  if(w?.tube&&want&&p.ammo>0)p.reload=0
  if(p.reload>0){
    const left=p.reload-dt
    p.reload=max(0,left)
    if(left<1e-6){
      const n=min(w.tube?1:p.mag-p.ammo,p.reserve)
      p.ammo+=n;p.reserve-=n;p.reload=0;storeGun(p)
      if(w.tube&&!want){
        // Carry the fraction of a tick into the next shell. Rounding up
        // each insertion made a Nova take seven extra ticks to refill.
        reloadGun(p)
        if(p.reload)p.reload+=min(0,left)
      }
    }
  }
  if(key.deploy===1&&!(p.ammo>0&&(tap||w?.tube&&want)))reloadGun(p)
  if(w?.charge)p.charge=key.fire&&!p.draw&&!p.reload?min(w.charge,p.charge+dt):0
  const fire=want&&(!w?.charge||p.charge>=w.charge)||p.burstLeft>0
  u.pull=fire&&p.ammo>0&&p.fireCd<=dt+1e-6&&p.draw<1e-6&&!p.reload
  if(u.pull){u.tap=0;p.charge=0}
}
// Both buttons set the distance. The pin can be held indefinitely. A quick
// tap still finishes the pull, and the fuse starts only on leaving the hand.
export const THROW={pin:.34,follow:.36}
export const POWER={short:{label:'近抛',scale:.32,height:17},medium:{label:'中投',scale:.66,height:23},long:{label:'远投',scale:1,height:28}}
export function prime(p,u,key,dt,api,s){
  u.pull=false
  if(p.throwing>0){
    p.throwing=max(0,p.throwing-dt)
    if(!p.throwing){
      const slot=p.afterThrow||u.returnGun
      p.afterThrow=0
      if(slot===4)p.nade=Object.keys(p.bag).find(k=>p.bag[k])
      if(!slot||!equip(p,slot))nextGun(p)
      p.fireCd=max(p.draw,(u.readyAt?.get(p.guns[p.slot])||0)-s.t)
      u.disarm=!!(key.fire||key.ads)
    }
    return
  }
  const both=key.fire&&key.ads,press=key.fire||key.ads
  if(u.disarm||p.use||p.dead){p.pin=0;u.release=false;return}
  if(!press&&!p.pin)return
  // Accept a tap in the last moments of drawing the grenade.
  if(p.draw>.13||p.fireCd>.13)return
  if(!p.pin){
    u.netPin=Number.isFinite(key.at)
    p.throwPower=both?'medium':key.ads?'short':'long'
    u.release=false
    api.fx('pin',p.x,p.y,p)
  }else if(both&&!u.release)p.throwPower='medium'
  // Rolling off one of the buttons never converts a two-button throw to a lob.
  if(!press)u.release=true
  p.pin=min(1,p.pin+dt/THROW.pin)
  u.pull=p.pin>=1&&u.release&&!p.draw&&p.fireCd<=dt+1e-6
}
export function projectile(s,p,kind,power='long'){
  const strength=Object.hasOwn(POWER,power)?POWER[power]:POWER.long
  const far=!!mapFor(s.map).walls.solid,angle=p.angle,tilt=(p.pitch||0)*(far?.89:1)+.17
  const speed=(far?343:328)*strength.scale,v=speed*cos(tilt),carry=far?1.25:.33
  return {...pos(p),z:eyes(p)+strength.height,vx:v*cos(angle)+p.vx*carry,vy:v*sin(angle)+p.vy*carry,
    vz:speed*sin(tilt)+max(-140,min(140,p.lift||0))*.72,
    kind,owner:p.id,time:far?({flash:1.6,he:1.6,fire:2.2})[kind]||4:kind==='flash'?1.12:1.52}
}
export function throwNade(s,p,kind,api){
  if(!Object.hasOwn(GRENADES,kind)||!p.bag[kind]||p.throwing)return
  const g=projectile(s,p,kind,p.slot===4?p.throwPower:'long')
  s.raid.grenades.push(g)
  p.bag[kind]--
  const e=api.fx('throw',p.x,p.y,p)
  if(e){e.kind=kind;e.power=p.throwPower||'long'}
  if(p.slot===4){
    p.pin=0;p.throwing=THROW.follow;p.ammo=0;p.reserve=p.bag[kind]
  }
}
export function smokeBetween(s,p,q){
  const x=q.x-p.x,y=q.y-p.y
  return s.raid.clouds?.some(c=>{
    if(c.kind!=='smoke')return false
    const t=min(1,max(0,((c.x-p.x)*x+(c.y-p.y)*y)/(x*x+y*y||1)))
    return hypot(p.x+t*x-c.x,p.y+t*y-c.y,eyes(p)*(1-t)+eyes(q)*t-c.elev)<c.radius
  })
}
export const DROP=162
function fly(t,g,dt,smash){
  if(t.solid){
    g.vz-=DROP*dt
    const down=g.vz<0,still=toss(t,g,dt,smash)
    g.elev=floorLevel(t,g.x,g.y,g.z+2,8)??g.z-1
    // Smoke and decoys start where they come to rest, fire where it first lands.
    if(still&&['smoke','decoy'].includes(g.kind)||g.kind==='fire'&&g.touched&&down&&g.z-g.elev<14)g.time=0
    return
  }
  const step=dt/3
  for(let i=0;i<3;i++){
    const len=hypot(g.vx,g.vy)||1,dx=g.vx/len,dy=g.vy/len
    const edge=raycast(g.x,g.y,dx,dy,0,t,g.elev)
    if(edge.d<len*step+1){
      if(edge.axis==='x')g.vx*=-.52
      else g.vy*=-.52
    }else{
      g.x+=g.vx*step;g.y+=g.vy*step
    }
    g.vz-=440*step;g.z+=g.vz*step
    if(g.z<=g.elev+2){
      g.z=g.elev+2;g.vz=abs(g.vz)*.32;g.vx*=.58;g.vy*=.58
      if(g.kind==='fire')g.time=0
    }
  }
}
// Practice previews use the real ballistic integrator, without callbacks
// that could break windows, spawn smoke, or mutate the inventory.
export function arcPreview(s,p){
  if(p.slot!==4||!p.pin||!p.bag[p.nade]||p.dead)return []
  const walls=mapFor(s.map).walls,pts=[],g=projectile(s,p,p.nade,p.throwPower)
  for(let i=0;i<54&&g.time>0;i++){
    fly(walls,g,1/30);g.time-=1/30
    if(i%2||g.time<=0)pts.push({x:g.x,y:g.y,z:g.z})
    if(hypot(g.vx,g.vy,g.vz)<1)break
  }
  return pts
}
export function utility(s,api,dt,hurt){
  const a=s.raid,walls=mapFor(s.map).walls
  for(const g of a.grenades){
    const owner=s.players.find(p=>p.id===g.owner)
    fly(walls,g,dt,piece=>shatter(s,api,piece,owner));g.time-=dt
    if(g.time>0)continue
    if(g.kind==='he')walls.things?.forEach((q,n)=>{if(hypot(q[1]*20-g.x,q[3]*20-g.y,q[2]*20-g.z)<130)shatter(s,api,n+1,owner)})
    if(g.kind==='he'||g.kind==='flash'){
      const event=api.fx('burst',g.x,g.y,owner)
      if(event)Object.assign(event,{elev:g.z,kind:g.kind})
      for(const q of s.players){
        if(q.dead||!clear(q,g,0,walls))continue
        const d=hypot(q.x-g.x,q.y-g.y,eyes(q)+21-g.z)
        if(g.kind==='he'&&d<AREA.he)hurt(s,owner,q,96*(1-d/AREA.he)*(q.armor?.63:1),api,false,false,g.kind,false,g)
        if(g.kind==='flash'&&d<AREA.flash){
          const facing=((g.x-q.x)*cos(q.angle)+(g.y-q.y)*sin(q.angle))/(d||1)
          q.flash=max(q.flash,(1-d/AREA.flash)*(facing>.28?2.5:.48))
        }
      }
    }else a.clouds.push({...pos(g),owner:g.owner,kind:g.kind,radius:g.kind==='smoke'?AREA.smoke:AREA.fire,
      ttl:g.kind==='smoke'?14:g.kind==='fire'?6:10,next:0})
  }
  a.grenades=a.grenades.filter(g=>g.time>0)
  for(const c of a.clouds){
    c.ttl-=dt;c.next-=dt
    if(c.kind==='fire'&&a.clouds.some(v=>v.kind==='smoke'&&distance(v,c)<98)){c.ttl=0;continue}
    if(c.next>0)continue
    const owner=s.players.find(p=>p.id===c.owner)
    if(c.kind==='fire'){
      c.next=fireTick
      for(const q of s.players)if(!q.dead&&distance(c,q)<c.radius&&clear(q,c,0,walls)){
        if(hurt(s,owner,q,10,api,false,false,c.kind,false,c))q.singe=.32
      }
    }else if(c.kind==='decoy'){
      c.next=.12+api.rng()*.61
      const event=api.fx('fire',c.x,c.y,owner)
      if(event)Object.assign(event,{tx:c.x+9,ty:c.y+2,tz:c.elev+28,kind:'decoy',gun:'ak'})
    }
  }
  a.clouds=a.clouds.filter(c=>c.ttl>0)
}
