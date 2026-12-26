// How a body moves. Source engine numbers in metres and seconds: ground friction
// and acceleration, a jump of 55.83 inches, momentum in the air and a crouch that
// pulls the feet up by nine more. Game units are a twentieth of a metre.
import {FLOOR,PLAYER} from './solid.js'

export const UNIT=20
export const HULL=.4,TALL=72*.0254,LOW=54*.0254,STEP=.46
export const GRAVITY=800*.0254,JUMP=298.86838*.0254
const FRICTION=5.2,STOP=80*.0254,ACCEL=5.5,PUSH=250*.34*.0254,AIR_CAP=30*.0254,AIR_ACCEL=12
const DUCK=6.4,CLIMB=3.9,FALL_SAFE=580*.0254,FALL_DEAD=1024*.0254
const {abs,min,max,hypot,sin}=Math

// A press just before landing should work once. Only another key-down
// queues the next jump. The recovery runs in the air as well as on the floor.
export function jumpIntent(u,pressed,grounded,busy,dt){
  // A fresh jump can interrupt core work. An old buffered jump cannot.
  u.leap=pressed&&!u.pressed ? .12 : busy?0:max(0,(u.leap||0)-dt)
  u.pressed=!!pressed
  u.tired=max(0,(u.tired||0)-dt*2.2)
  if(!u.leap||!grounded||u.tired>.6)return false
  u.leap=0;u.tired=1
  return true
}
// In a crouch the feet and head each cover half the change of height.
export const TUCK=(TALL-LOW)*.5

// v holds the horizontal velocity, (wx,wz) the wished direction of length 0..1.
// brake above 1 stands for tapping the opposite key to stop on the spot.
export function drive(v,wx,wz,speed,ground,dt,brake=1){
  const wish=hypot(wx,wz)*speed,len=hypot(wx,wz)||1,dx=wx/len,dz=wz/len
  if(ground){
    const now=hypot(v.x,v.z)
    if(now>0){
      const left=max(0,now-max(now,STOP)*FRICTION*(wish>.01?1:brake)*dt)/now
      v.x*=left;v.z*=left
    }
  }
  const add=(ground?wish:min(wish,AIR_CAP))-(v.x*dx+v.z*dz)
  if(add<=0)return
  // A slow walk still pushes off firmly, or friction would hold a crouched gunner in place.
  const gain=min(add,ground?ACCEL*dt*max(wish,PUSH):AIR_ACCEL*dt*wish)
  v.x+=dx*gain;v.z+=dz*gain
}
// Damage for hitting the ground at this speed, none below a four metre drop.
export const fallDamage=v=>v<=FALL_SAFE?0:(v-FALL_SAFE)*100/(FALL_DEAD-FALL_SAFE)

const height=c=>TALL-(TALL-LOW)*c
const planes=new Float64Array(15)
// Slide along whatever is in the way. Returns true when something was.
function slide(S,b,h,dt){
  let left=dt,n=0,hit=false
  const sx=b.vx,sy=b.vy,sz=b.vz
  for(let bump=0;bump<4;bump++){
    const mx=b.vx*left,my=b.vy*left,mz=b.vz*left
    if(abs(mx)+abs(my)+abs(mz)<1e-7)break
    const f=S.sweep(b.x,b.y+h*.5,b.z,HULL,h*.5,HULL,mx,my,mz)
    if(S.stuck)b.stuck=true
    b.x+=mx*f;b.y+=my*f;b.z+=mz*f
    if(f===1)break
    hit=true;left*=1-f
    if(n===15){b.vx=b.vy=b.vz=0;break}
    planes[n++]=S.nx;planes[n++]=S.ny;planes[n++]=S.nz
    // Find a direction that leaves every surface touched so far.
    let done=false
    for(let i=0;i<n&&!done;i+=3){
      const d=b.vx*planes[i]+b.vy*planes[i+1]+b.vz*planes[i+2]
      const x=b.vx-planes[i]*min(0,d),y=b.vy-planes[i+1]*min(0,d),z=b.vz-planes[i+2]*min(0,d)
      let ok=true
      for(let j=0;j<n;j+=3)if(j!==i&&x*planes[j]+y*planes[j+1]+z*planes[j+2]<-1e-6){ok=false;break}
      if(ok){b.vx=x;b.vy=y;b.vz=z;done=true}
    }
    if(!done){
      // Two walls leave only the crease between them, three leave nothing.
      if(n!==6){b.vx=b.vy=b.vz=0;break}
      const cx=planes[1]*planes[5]-planes[2]*planes[4],cy=planes[2]*planes[3]-planes[0]*planes[5],cz=planes[0]*planes[4]-planes[1]*planes[3]
      const l=cx*cx+cy*cy+cz*cz||1,d=(b.vx*cx+b.vy*cy+b.vz*cz)/l
      b.vx=cx*d;b.vy=cy*d;b.vz=cz*d
    }
    if(b.vx*sx+b.vy*sy+b.vz*sz<=0){b.vx=b.vy=b.vz=0;break}
  }
  return hit
}
// Lowers the body onto a walkable floor within reach.
function land(S,b,h,reach){
  const f=S.sweep(b.x,b.y+h*.5,b.z,HULL,h*.5,HULL,0,-reach,0)
  if(f===1)return false
  if(S.ny>=FLOOR){b.y-=reach*f;return true}
  // A steep face under one corner can hide the floor under the others.
  const q=HULL*.5
  for(let i=0;i<4;i++){
    const g=S.sweep(b.x+(i&1?q:-q),b.y+h*.5,b.z+(i&2?q:-q),q,h*.5,q,0,-reach,0)
    if(g<1&&S.ny>=FLOOR){b.y-=reach*min(f,g);return true}
  }
  return false
}
function walk(S,b,h,dt){
  const x=b.x,y=b.y,z=b.z,vx=b.vx,vz=b.vz
  if(!slide(S,b,h,dt))return
  const ax=b.x,ay=b.y,az=b.z,avx=b.vx,avy=b.vy,avz=b.vz,far=hypot(ax-x,az-z)
  b.x=x;b.y=y;b.z=z;b.vx=vx;b.vy=0;b.vz=vz
  const up=STEP*S.sweep(x,y+h*.5,z,HULL,h*.5,HULL,0,STEP,0)
  b.y+=up;slide(S,b,h,dt)
  const f=S.sweep(b.x,b.y+h*.5,b.z,HULL,h*.5,HULL,0,-up-.02,0)
  if(f<1&&S.ny>=FLOOR&&hypot(b.x-x,b.z-z)>far+1e-5){b.y-=(up+.02)*f;b.vy=0;return}
  b.x=ax;b.y=ay;b.z=az;b.vx=avx;b.vy=avy;b.vz=avz
}
// Standing up needs headroom. In the air feet and head meet halfway, and under a
// low ceiling the legs take what the head cannot.
function duck(S,b,want,dt){
  const c=b.crouch,to=min(1,max(0,c+(want?1:-1)*dt*DUCK)),grow=(c-to)*(TALL-LOW)
  if(!grow)return
  if(grow<0){b.crouch=to;if(!b.ground)b.y+=(to-c)*TUCK;return}
  const h=height(c),room=d=>abs(d)*S.sweep(b.x,b.y+h*.5,b.z,HULL,h*.5,HULL,0,d,0)
  let down=b.ground?0:room(-grow*.5)
  const up=room(grow-down)
  if(!b.ground&&down+up<grow-1e-6)down=room(up-grow)
  b.y-=down;b.crouch=max(0,c-(down+up)/(TALL-LOW))
}
function rung(ladders,b,h){
  for(const l of ladders){
    if(b.y>l.top+.35||b.y+h*.75<l.low)continue
    const k=min(1,max(0,(b.y-l.low)/(l.top-l.low))),x=b.x-l.x-k*l.dx,z=b.z-l.z-k*l.dz
    const face=x*l.nx+z*l.nz,along=-x*l.nz+z*l.nx,stand=HULL*(abs(l.nx)+abs(l.nz))
    if(face>-.1&&face<stand+.3&&abs(along)<l.w*.5+.3)return l
  }
  return null
}
function climb(S,b,k,h,dt){
  b.off=max(0,(b.off||0)-dt)
  const l=b.off?null:rung(k.ladders,b,h)
  if(!l){b.rail=false;return false}
  const into=-(k.wx*l.nx+k.wz*l.nz),on=b.rail||(b.ground?into>.35:b.y<l.top-.1&&b.vy<2)
  if(!on||b.ground&&into<=0){b.rail=false;return false}
  if(k.jump){b.rail=false;b.off=.3;b.vx=l.nx*CLIMB;b.vz=l.nz*CLIMB;b.vy=1.5;return false}
  b.rail=true;b.ground=false
  // Forward climbs where you look, stepping back goes down.
  const rise=max(-1,min(1,into+(k.ahead||0)*sin(k.pitch||0)*1.6)),side=(-k.wx*l.nz+k.wz*l.nx)*CLIMB*.5
  const over=rise>0&&b.y>l.top-.25
  b.vy=rise*CLIMB
  b.vx=-l.nz*side-l.nx*(over?CLIMB*.6:.4*max(0,into));b.vz=l.nx*side-l.nz*(over?CLIMB*.6:.4*max(0,into))
  slide(S,b,h,dt)
  if(rise<0&&land(S,b,h,.03)){b.ground=true;b.rail=false;b.off=.2}
  b.vx=b.vz=0
  return true
}
// One tick of a player. k: wish direction, speed in m/s, jump pressed this tick,
// duck held, pitch and how much of the wish points ahead. Returns landing speed.
export function stride(S,b,k,dt){
  let hard=0
  b.stuck=false
  duck(S,b,k.duck,dt)
  const h=height(b.crouch)
  if(k.ladders?.length&&climb(S,b,k,h,dt))return 0
  let up=false
  if(k.jump&&b.ground){b.vy=JUMP;b.ground=false;up=true}
  const v={x:b.vx,z:b.vz}
  drive(v,k.wx,k.wz,k.speed,b.ground,dt,k.brake)
  b.vx=v.x;b.vz=v.z
  if(b.ground){
    b.vy=0;walk(S,b,h,dt)
    if(land(S,b,h,STEP)){b.vy=0;finish(S,b,h);return 0}
    b.ground=false;b.vy=0
  }else{
    b.vy-=GRAVITY*dt*.5
    const fall=b.vy
    slide(S,b,h,dt)
    b.vy-=GRAVITY*dt*.5
    if(!up&&b.vy<=0&&land(S,b,h,.03)){hard=-fall;b.ground=true;b.vy=0}
  }
  finish(S,b,h)
  return hard
}
// Shoves from a dash or a crowd. Stays on stairs and never leaves the ground.
export function shove(S,b,dx,dz){
  const h=height(b.crouch),vx=b.vx,vy=b.vy,vz=b.vz
  b.stuck=false;b.vx=dx;b.vy=0;b.vz=dz
  if(b.ground)walk(S,b,h,1);else slide(S,b,h,1)
  if(b.ground&&!land(S,b,h,STEP))b.ground=false
  b.vx=vx;b.vy=vy;b.vz=vz
  finish(S,b,h)
}
function finish(S,b,h){
  if(!b.stuck)return
  for(let i=0;i<4;i++){
    const p=S.push(b.x,b.y+h*.5,b.z,HULL,h*.5,HULL,PLAYER)
    if(!p)return
    b.x+=p[0]*1.02;b.y+=p[1]*1.02;b.z+=p[2]*1.02
  }
}
// Height of the floor under the body, or null over a void.
export function floorUnder(S,x,y,z,reach=30,half=HULL){
  const f=S.sweep(x,y+.5,z,half,.48,half,0,-reach,0)
  return f===1?null:y+.02-reach*f
}
export const fits=(S,x,y,z,h=TALL)=>!S.push(x,y+h*.5+.01,z,HULL,h*.5-.01,HULL)
