import {at,clamp,distance,fx,go,near,place,pose,rowOf,walk} from '../rules.js'
import {soloPlayer} from './solo.js'
export const HOUSE=at(0,-5.4),TEE=at(0,6.75),RING=3.25,STONE=.53
export const drawSpeed=q=>4.78+q*4.08
const DRAG=1.91
export const ICE={width:4.55,back:-9.4,front:8,brush:2.25,slack:.04,aim:3.2,slot:6,guard:.13}
export const aimLeft=s=>Math.max(0,s.field.shot*ICE.slot+ICE.aim-s.time)
export const releasePower=f=>f.charging?f.power:ICE.guard
export function needsMarker(s,p){
  const solo=soloPlayer(s)
  return !!solo&&p.team===solo.team&&s.players[s.field.thrower].bot&&!s.field.markers[solo.i]
}
// Look for an open draw around short guards. Sending every stone straight
// through them would knock a motionless opponent's guards onto the button.
export function openAngle(f,aim){
  const guards=f.stones.filter(q=>!q.out&&q.z>HOUSE.z+RING&&q.z<TEE.z)
  const blocked=a=>guards.some(q=>Math.abs(q.x*Math.cos(a)+(q.z-TEE.z)*Math.sin(a))<2*STONE+.14)
  if(!blocked(aim))return aim
  const side=aim<0?-1:1
  for(const a of [0,.11,.18,.22,.25])for(const sign of [side,-side]){
    if(!blocked(a*sign))return a*sign
  }
  return aim
}
// A sideways move on either waiting rail has the same screen direction.
export const suggestAt=p=>at((p.x-(p.team?6.17:-6.17))*2.15,(p.z+.35)*.41+HOUSE.z)
export const stopAt=(angle,power)=>{
  const v=drawSpeed(power),dt=Math.min(4,v/DRAG),d=v*dt-DRAG*dt*dt/2
  return at(TEE.x+Math.sin(angle)*d,TEE.z-Math.cos(angle)*d)
}
export function pointsAt(stones){
  const best=[Infinity,Infinity]
  for(const q of stones)if(!q.out)best[q.team]=Math.min(best[q.team],distance(q,HOUSE))
  const add=[0,0]
  for(const q of stones){
    if(q.out)continue
    const r=distance(q,HOUSE)
    if(r<=RING+1e-7&&r<best[1-q.team]-1e-6)add[q.team]++
  }
  return add
}
function turn(s,n){
  const f=s.field
  f.shot=n;f.team=(s.part-1+n)%2
  f.thrower=s.players.filter(p=>p.team===f.team)[((s.part-1)*2+Math.floor(n/2))%(s.players.length/2)].i
  f.angle=0;f.power=0;f.charging=false;f.cancel=false;f.mode='aim';f.age=0;f.sweeper=-1
  // Keep a waiting team's suggestions until its next stone is released.
  // Numbered seats rotate on every throw, including the end of a round.
  f.markers=s.suggestions??=s.players.map(()=>null)
  const next=[0,0]
  for(const p of s.players){
    const i=next[p.team]++
    if(p.i===f.thrower)place(p,at(0,7.48),-Math.PI/2)
    else if(p.team===f.team)place(p,at(i%2?1.45:-1.45,4-i*1.1),-Math.PI/2)
    else place(p,at(p.team?5.5:-5.5,rowOf(i,s.players.length/2,2.25)),p.team?Math.PI:0)
  }
}
function shoot(s,power){
  const f=s.field
  f.stones.push(thrownStone(f,power))
  f.mode='slide';f.age=0
  // The slot stays six seconds. A late release compresses playback only;
  // every stone still receives exactly 120 of the preview's physics steps.
  f.playback=Math.min(4,(f.shot+1)*ICE.slot-s.time)
  f.frames=0
  for(const p of s.players)if(p.team===f.team)f.markers[p.i]=null
  pose(s.players[f.thrower],'push');fx(s,'throw',TEE,power,f.thrower)
}
export function hitStone(a,b){
  const d=distance(a,b)
  if(d>=2*STONE||a.out||b.out)return false
  const x=d?(b.x-a.x)/d:1,z=d?(b.z-a.z)/d:0,over=STONE-d*.5
  a.x-=x*over;a.z-=z*over;b.x+=x*over;b.z+=z*over
  const approach=(a.vx-b.vx)*x+(a.vz-b.vz)*z
  if(approach<=0)return false
  const impulse=approach*.925
  a.vx-=x*impulse;a.vz-=z*impulse;b.vx+=x*impulse;b.vz+=z*impulse
  return true
}
export function eligibleBrush(f,p){
  const b=f.stones.at(-1)
  return f.mode==='slide'&&b&&!b.out&&Math.hypot(b.vx,b.vz)>.05&&p.i!==f.thrower&&p.team===f.team&&distance(p,b)<ICE.brush&&
    (p.x-b.x)*b.vx+(p.z-b.z)*b.vz>=-ICE.slack
}
function thrownStone(f,power){
  const v=drawSpeed(power)
  return {x:TEE.x,z:TEE.z,vx:Math.sin(f.angle)*v,vz:-Math.cos(f.angle)*v,team:f.team,spin:0}
}
function moveStones(stones,dt,swept,touch){
  for(const [i,q] of stones.entries()){
    if(q.out)continue
    const speed=Math.hypot(q.vx,q.vz),d=DRAG*(q===swept?.48:1)
    const k=speed?Math.max(0,1-d*dt/speed):0
    q.x+=q.vx*(1+k)*.5*dt;q.z+=q.vz*(1+k)*.5*dt
    q.vx*=k;q.vz*=k;q.spin+=speed*dt*.65
    if(Math.abs(q.x)>ICE.width||q.z<ICE.back||q.z>ICE.front){q.out=true;continue}
    for(let j=0;j<i;j++)if(hitStone(q,stones[j]))touch?.(q,stones[j])
  }
}
// The solid route ends on contact. Continue the same unswept simulation
// for the two projected resting spots, including any further collisions.
export function shotPreview(f,power){
  const stones=f.stones.map(q=>({...q})),q=thrownStone(f,power)
  stones.push(q)
  let first,struck
  const spot=a=>({x:clamp(a.x,-ICE.width,ICE.width),z:clamp(a.z,ICE.back,ICE.front),team:a.team,out:!!a.out})
  const contact=(a,b)=>{
    if(a!==q||first)return
    first=spot(a);struck=b
  }
  for(let i=0;i<120;i++){
    moveStones(stones,1/30,null,contact)
    if(!first&&(q.out||!q.vx&&!q.vz))break
  }
  return {...(first||spot(q)),hit:!!first,rest:spot(q),struck:struck&&{from:spot(f.stones[stones.indexOf(struck)]),end:spot(struck)}}
}
function slide(s,keys,dt){
  const f=s.field
  f.age+=dt
  const target=Math.min(120,Math.floor((f.age+1e-7)*120/f.playback))
  while(f.frames<target){
    advanceStone(s,keys,1/30)
    f.frames++
  }
  if(f.frames===120){
    for(const q of f.stones)q.vx=q.vz=0
    f.mode='rest';f.sweeper=-1
  }
}
function advanceStone(s,keys,dt){
  const f=s.field,b=f.stones.at(-1)
  const close=near(s.players,b,ICE.brush,p=>eligibleBrush(f,p)&&(keys[p.i].J||keys[p.i].K))
  f.sweeper=close?.i??-1
  if(close){
    pose(close,'sweep',.2)
    if(keys[close.i].K)b.vx+=clamp(close.x-b.x,-1,1)*dt*1.65
  }
  moveStones(f.stones,dt,close&&keys[close.i].J?b:null,q=>fx(s,'clink',q))
}
export const curling={
  start(s){
    s.field.stones=[];s.field.tally=[0,0]
    turn(s,0)
  },
  tick(s,keys,dt){
    const f=s.field,n=Math.floor((s.time+1e-6)/ICE.slot)
    if(n===4){
      if(f.mode!=='measure'){
        f.mode='measure';f.tally=pointsAt(f.stones)
        f.tally.forEach((v,i)=>{s.scores[i]+=v})
        fx(s,'measure',HOUSE)
      }
      return
    }
    if(n!==f.shot||s.time===0){
      if(n!==f.shot)turn(s,n)
      // The first throw of a new end is also a role change. A held
      // broom must be released before it can start a new charge.
      const k=keys[f.thrower]
      f.cancel=k.J&&!k.j
    }
    let revised=false
    for(const p of s.players){
      const c=keys[p.i]
      if(p.i===f.thrower)continue
      if(p.team===f.team){
        walk(p,c,dt,[-4.15,4.15,-9.05,6],8.25)
        if(f.mode==='aim'){
          if(c.j){
            const prev=f.markers[p.i]
            if(prev&&distance(prev,p)>.01)revised=true
            f.markers[p.i]=at(p.x,p.z)
          }
          if(c.k)f.markers[p.i]=null
        }
      }
      else{
        walk(p,c,dt,p.team?[4.8,7.55,-7.2,6.5]:[-7.55,-4.8,-7.2,6.5],6)
        if(c.j)f.markers[p.i]=suggestAt(p)
        if(c.k)f.markers[p.i]=null
      }
    }
    // Resolve markers before a release regardless of seat order. Withdrawing
    // a solo shot call cancels the helper's charge, including on release.
    if(f.mode==='aim'){
      const p=s.players[f.thrower],c=keys[f.thrower]
      f.angle=clamp(f.angle+dt*c.x*.49,-.36,.36)
      p.a=f.angle-Math.PI/2
      // A replacement call may arrive on the very frame the partner
      // releases. A charge for the old distance cannot serve the new call.
      const redirect=revised&&p.bot&&soloPlayer(s)?.team===p.team
      if(c.k||needsMarker(s,p)||redirect){f.power=0;f.charging=false;f.cancel=!redirect}
      else if(c.J&&!f.cancel){f.charging=true;f.power=clamp(f.power+dt*.76)}
      if(c.upJ&&f.charging)shoot(s,f.power)
      else if(aimLeft(s)<=dt+1e-6)shoot(s,releasePower(f))
      if(!c.J)f.cancel=false
    }
    if(f.mode==='slide')slide(s,keys,dt)
  },
  view(s,me,v){
    delete v.suggestions
    const ours=q=>me&&q.team===me.team
    v.field.markers=s.field.markers.map((q,i)=>ours(s.players[i])?q:null)
    for(const q of v.players)if(!ours(q))delete q.intent
    if(s.field.mode==='aim'&&!ours(s.players[s.field.thrower])){
      // Enemy geometry should not turn a private marker into a public aim line.
      Object.assign(v.field,{angle:0,charging:false,power:0,cancel:false})
      v.players[s.field.thrower].a=-Math.PI/2
    }
  },
  bot(s,p){
    const f=s.field
    if(p.i===f.thrower&&f.mode==='aim'){
      // A practice team uses the human's marker as its shot call. Without
      // one, leave a short guard stone rather than drawing to the button.
      if(needsMarker(s,p))return {}
      const offset=((s.part*2+p.i*3+f.shot*7)%9-4)*.036
      const enemy=near(f.stones,HOUSE,2,q=>q.team!==p.team&&!q.out)
      const mark=f.markers.find(Boolean)
      const target=enemy&&f.shot===3?Math.atan2(enemy.x,TEE.z-enemy.z):offset
      const aim=mark?clamp(Math.atan2(mark.x,TEE.z-mark.z),-.36,.36):openAngle(f,target)
      const strength=mark?clamp((Math.sqrt(2*DRAG*distance(mark,TEE))-4.78)/4.08):aim!==target?.46:enemy&&f.shot===3?.67:.437+offset*.76
      const turn=Math.abs(aim-f.angle)
      const aligned=!mark||f.charging||turn<.49*(.2+strength/.76)
      return {goal:mark||HOUSE,x:clamp((aim-f.angle)*8,-1,1),fire:aligned&&(!f.charging||f.power<strength),hold:true}
    }
    if(p.i===f.thrower||f.mode!=='slide'||p.team!==f.team)return {}
    const b=f.stones.at(-1)
    if(soloPlayer(s)?.team===p.team&&f.power===0)return {}
    if(b.out||b.z<HOUSE.z)return {}
    const helpers=s.players.filter(q=>q.team===p.team&&q.i!==f.thrower)
    const j=helpers.indexOf(p)
    if(j>0)return go(p,at((j%2?1:-1)*3.22,-6.15+3.3*j),.52)
    const goal=at(b.x+(b.x<0?.52:-.52),b.z-1.25)
    const q=go(p,goal,.37)
    q.fire=b.z-b.vz*b.vz/(DRAG*2)>HOUSE.z+.5
    q.dash=!q.fire&&Math.abs(b.x)>.62&&b.x*(p.x-b.x)<0
    q.hold=true;return q
  }
}
