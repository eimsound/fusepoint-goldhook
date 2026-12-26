import {at,bearing,clamp,distance,fx,go,near,place,pose,rowOf,walk} from '../rules.js'

export const ARCHES=[{x:-1.9,z:3,max:3},{x:2.05,z:-4.25,max:4}]
export const BASE=at(0,-11.5)
export const DRIFTS=[6.35,-.45,-7.25,-10.3]
export const radius=n=>.42+.245*n
export const snowReach=b=>radius(b.size)+1.22
export const centreLimit=(door,size)=>size>door.max?0:1.19+.2*(door.max-size)
export const SNOW_BASE=1.15
export const canPush=(p,b)=>distance(p,b)<snowReach(b)
export const canPack=(f,p)=>f.carrying[p.i]&&f.ball.size<(ARCHES[f.gate]?.max||5)
const limits=[-7,7,-14,13]
function change(s,by,p){
  const f=s.field,b=f.ball
  if(f.lock>0||b.size+by<1||b.size+by>7)return false
  b.size+=by;f.lock=1;fx(s,by>0?'grow':'cut',b,b.size,p?.i)
  return true
}
export const snowball={
  start(s){
    s.field={ball:{x:0,z:9,vx:0,vz:0,size:2,roll:0},gate:0,lock:0,chips:[],caught:-1,carrying:s.players.map(()=>false),done:false,helpUntil:0}
    s._.secret.packing=new Set()
    for(const p of s.players)place(p,at(rowOf(p.i,s.players.length,Math.min(1.3,12/s.players.length)),11.4),-Math.PI/2)
  },
  tick(s,cmds,dt){
    const f=s.field,b=f.ball,packing=s._.secret.packing
    f.lock=f.lock<=dt+1e-6?0:f.lock-dt
    let x=0,z=0,repair=false
    const attached=[]
    // Read pack intentions before anyone changes the size. Two guests
    // offering the last chip must not turn the second tap into a shove.
    for(const p of s.players)if(cmds[p.i].j&&canPack(f,p))packing.add(p.i)
    // A real repair takes priority over a helper's pending push or cut,
    // including when that helper occupies an earlier seat.
    const people=s.players.filter(p=>!p.auto),helpers=s.players.filter(p=>p.auto)
    for(const p of [...people,...helpers]){
      const i=p.i,c=cmds[i]
      walk(p,c,dt,limits,distance(p,b)>7.1?8.73:6.3)
      const chip=near(f.chips,p,.76,q=>q.ready<s.time)
      if(chip&&!f.carrying[i]&&(!p.auto||!people.length)){
        f.carrying[i]=true;f.chips.splice(f.chips.indexOf(chip),1);fx(s,'pick',p,0,i)
      }
      const close=canPush(p,b)
      if(!close||!c.J||c.K)packing.delete(i)
      if(!close)continue
      if(!p.auto&&(packing.has(i)||c.k&&b.size>1))repair=true
      if(p.auto&&repair){packing.delete(i);continue}
      const t=bearing(p,b),n=Math.cos(t),m=Math.sin(t),r=radius(b.size)+.35
      if(distance(p,b)<r){
        p.x=clamp(b.x-n*r,limits[0],limits[1])
        p.z=clamp(b.z-m*r,limits[2],limits[3])
      }
      if(c.K){
        if(!c.k||!change(s,-1,p))continue
        f.chips.push(at(clamp(b.x-m*2.25,-6.7,6.7),clamp(b.z+n*2.25,-13,12)))
        f.chips.at(-1).ready=s.time+.55
        if(f.chips.length>9)f.chips.shift()
        pose(p,'shovel');continue
      }
      // A held pack waits out a teammate's size cooldown. Releasing the
      // button or stepping away cancels it without nudging the ball.
      if(packing.has(i)){
        if(!canPack(f,p))packing.delete(i)
        else if(change(s,1,p)){f.carrying[i]=false;packing.delete(i)}
        continue
      }
      if(c.J){
        if(!p.auto)f.helpUntil=s.time+1.75
        p.a=t;x+=n;z+=m;pose(p,'push',.18)
        if(!p.auto&&!c.move)attached.push(p)
      }
    }
    if(repair)f.helpUntil=0
    const n=Math.max(1,Math.hypot(x,z)/1.4)
    const door=ARCHES[f.gate]
    const downhill=door&&b.z-door.z<3.1&&b.z-door.z>.2
    const drag=downhill?.76:1.85,old=b.z,oldX=b.x
    b.vx=clamp((b.vx+dt*x/n*3.44)*Math.exp(-drag*dt),-4.9,4.9)
    b.vz=clamp((b.vz+dt*(z/n*3.44-(downhill?2.55:0)))*Math.exp(-drag*dt),-5.4,4.6)
    b.x+=b.vx*dt;b.z+=b.vz*dt
    b.roll+=b.vz*dt/radius(b.size)
    if(Math.abs(b.x)>6.25){b.x=clamp(b.x,-6.25,6.25);b.vx*=-.28}
    b.z=clamp(b.z,-13.2,f.gate?ARCHES[f.gate-1].z-1:11.4)
    f.caught=-1
    if(door){
      const offset=Math.abs(b.x-door.x),bad=b.size>door.max||offset>centreLimit(door,b.size)
      if(bad&&b.z<door.z+radius(b.size)){
        f.caught=f.gate;b.z=door.z+radius(b.size);b.vz=Math.max(0,b.vz*-.1)
      }else if(b.z<door.z-.15){
        fx(s,'gate',b,++f.gate)
      }
    }
    // Hands stay in contact while holding a push. Follow only the component
    // of the movement the pusher contributed, never a sideways shove.
    for(const p of attached){
      const nx=Math.cos(p.a),nz=Math.sin(p.a),d=Math.max(0,(b.x-oldX)*nx+(b.z-old)*nz)
      p.x=clamp(p.x+d*nx,limits[0],limits[1]);p.z=clamp(p.z+d*nz,limits[2],limits[3])
    }
    for(const [i,line] of DRIFTS.entries()){
      if((old-line)*(b.z-line)<=0&&old!==b.z&&!((f.used||0)&(1<<i))){
        if(change(s,1)&&i<2)f.used=(f.used||0)|(1<<i)
      }
    }
    if(f.gate===2&&distance(b,BASE)<SNOW_BASE&&b.size===5){
      f.done=true;s.progress=5;s._.skip=true;fx(s,'pass',BASE)
    }
  },
  bot(s,p){
    const f=s.field,b=f.ball,goal=ARCHES[f.gate]||BASE
    let x=goal.x,z=goal.z-(f.gate<2?1.3:0)
    if(f.gate<2&&b.z-goal.z<2.2&&Math.abs(goal.x-b.x)>1.05)z=b.z
    if(f.gate===2&&b.size<5)z=b.z< -9?-6:-12
    if(f.gate===2&&b.size===5&&b.z> -9&&f.lock<=.12&&b.z>DRIFTS[3])x=0
    const support=s.players.filter(a=>a.bot),role=support.indexOf(p)
    const pushers=Math.min(3,support.length)
    const an=Math.atan2(z-b.z-b.vz*.42,x-b.x-b.vx*.46)+rowOf(role,pushers,.71)
    // Spread out and leave the centre of the lane to human pushers. Other
    // relatives flank the group or collect offcuts rather than piling up.
    if(role>=pushers){
      const flank=(role-pushers)%2?1:-1,lane=Math.floor((role-pushers)/2)
      const spot=support.length===s.players.length&&near(f.chips,p,3)
      return go(p,spot&&!f.carrying[p.i]?spot:at(flank*(4.58+lane*.51),clamp(b.z+2.24-lane*1.89,-13,12)),.65)
    }
    const r=radius(b.size)+.56,q=at(b.x-Math.cos(an)*r,b.z-Math.sin(an)*r)
    const waiting=support.length<s.players.length&&s.time>=f.helpUntil
    const cut=!waiting&&b.size>(goal.max||5)&&!f.lock
    if(cut&&canPush(p,b))return {dash:true,goal:b}
    // Walk around the circumference rather than asking a character to run
    // straight through the ball when the team needs to brake.
    const u=bearing(b,p),turn=Math.atan2(Math.sin(an+Math.PI-u),Math.cos(an+Math.PI-u))
    if(Math.abs(turn)>1.05&&distance(b,p)<r+.8)
      return go(p,at(b.x+r*Math.cos(u+Math.sign(turn)*.89),b.z+r*Math.sin(u+Math.sign(turn)*.89)))
    const a=go(p,q,.12)
    if(distance(p,q)<.68&&!cut&&!waiting){
      a.fire=true;a.hold=true
    }
    return a
  }
}
