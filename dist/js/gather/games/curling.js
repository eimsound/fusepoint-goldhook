import {at,clamp,distance,fx,go,near,place,pose,rowOf,walk} from '../rules.js'
export const HOUSE=at(0,-5.4),TEE=at(0,6.75),RING=3.25,STONE=.53
export const drawSpeed=q=>4.78+q*4.08
const DRAG=1.91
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
  const f=s.field,v=drawSpeed(power)
  f.stones.push({x:TEE.x,z:TEE.z,vx:Math.sin(f.angle)*v,vz:-Math.cos(f.angle)*v,team:f.team,spin:0})
  f.mode='slide';f.age=0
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
  return f.mode==='slide'&&b&&!b.out&&p.i!==f.thrower&&p.team===f.team&&distance(p,b)<2.25&&
    (p.x-b.x)*b.vx+(p.z-b.z)*b.vz>=-.04
}
function slide(s,keys,dt){
  const f=s.field,b=f.stones.at(-1)
  const close=near(s.players,b,2.25,p=>eligibleBrush(f,p)&&(keys[p.i].J||keys[p.i].K))
  f.sweeper=close?.i??-1
  if(close){
    pose(close,'sweep',.2)
    if(keys[close.i].K&&Math.hypot(b.vx,b.vz)>.05)b.vx+=clamp(close.x-b.x,-1,1)*dt*1.65
  }
  for(const [i,q] of f.stones.entries()){
    if(q.out)continue
    const speed=Math.hypot(q.vx,q.vz),d=DRAG*(q===b&&close&&keys[close.i].J?.48:1)
    const k=speed?Math.max(0,1-d*dt/speed):0
    q.x+=q.vx*(1+k)*.5*dt;q.z+=q.vz*(1+k)*.5*dt
    q.vx*=k;q.vz*=k;q.spin+=speed*dt*.65
    if(Math.abs(q.x)>4.55||q.z< -9.4||q.z>8){q.out=true;continue}
    for(let j=0;j<i;j++)if(hitStone(q,f.stones[j]))fx(s,'clink',q)
  }
  f.age+=dt
  if(f.age>=4-1e-6){
    for(const q of f.stones)q.vx=q.vz=0
    f.mode='rest';f.sweeper=-1
  }
}
export const curling={
  start(s){
    s.field.stones=[];s.field.tally=[0,0]
    turn(s,0)
  },
  critical:(s,p)=>p.i===s.field.thrower&&s.field.mode==='aim',
  tick(s,keys,dt){
    const f=s.field,n=Math.floor((s.time+1e-6)/6)
    if(n===4){
      if(f.mode!=='measure'){
        f.mode='measure';f.tally=pointsAt(f.stones)
        f.tally.forEach((v,i)=>{s.scores[i]+=v})
        fx(s,'measure',HOUSE)
      }
      return
    }
    if(n!==f.shot)turn(s,n)
    for(const p of s.players){
      const c=keys[p.i]
      if(p.i===f.thrower){
        if(f.mode!=='aim')continue
        f.angle=clamp(f.angle+dt*c.x*.49,-.36,.36)
        p.a=f.angle-Math.PI/2
        if(c.k){f.power=0;f.charging=false;f.cancel=true}
        if(c.J&&!f.cancel){f.charging=true;f.power=clamp(f.power+dt*.76)}
        if(c.upJ&&f.charging)shoot(s,f.power)
        else if(s.time+dt>=n*6+2-1e-6)shoot(s,.5)
        if(!c.J)f.cancel=false
      }else if(p.team===f.team)walk(p,c,dt,[-4.15,4.15,-9.05,6],8.25)
      else{
        walk(p,c,dt,p.team?[4.8,7.55,-7.2,6.5]:[-7.55,-4.8,-7.2,6.5],6)
        if(c.j)f.markers[p.i]=suggestAt(p)
        if(c.k)f.markers[p.i]=null
      }
    }
    if(f.mode==='slide')slide(s,keys,dt)
  },
  view(s,me,v){
    delete v.suggestions
    const ours=q=>me&&q.team===me.team
    v.field.markers=s.field.markers.map((q,i)=>ours(s.players[i])?q:null)
    for(const q of v.players)if(!ours(q))delete q.intent
  },
  bot(s,p){
    const f=s.field
    if(p.i===f.thrower&&f.mode==='aim'){
      const offset=((s.part*2+p.i*3+f.shot*7)%9-4)*.036
      const enemy=near(f.stones,HOUSE,2,q=>q.team!==p.team&&!q.out)
      const mark=f.markers.find(Boolean)
      const aim=mark?Math.atan2(mark.x,TEE.z-mark.z):enemy&&f.shot===3?Math.atan2(enemy.x,TEE.z-enemy.z):offset
      const strength=mark?clamp((Math.sqrt(2*DRAG*distance(mark,TEE))-4.78)/4.08):enemy&&f.shot===3?.67:.437+offset*.76
      return {goal:HOUSE,x:clamp((aim-f.angle)*8,-1,1),fire:f.power<strength,hold:true}
    }
    if(p.i===f.thrower||f.mode!=='slide'||p.team!==f.team)return {}
    const b=f.stones.at(-1)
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
