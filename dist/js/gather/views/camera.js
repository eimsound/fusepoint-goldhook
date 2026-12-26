import {clamp,mix} from '../rules.js'
import {SETS,OUTFITS} from '../direction.js'

// World north is screen up. A taller viewport uses a width budget, and
// recentres on the job in front of the player rather than the distant set.
// Compact side-by-side stations, not the character meshes, on narrow
// phones. The same transform is used by shadows, markers and the pick ray.
//                    station pitch, visible width, local body multiplier
const NARROW={
  album:[.74,11.45,1.22],minds:[.66,11.2,1.29],mime:[.72,11.6,1.15],
  thread:[.72,11.5,1.31],seats:[.77,11.45,1.25],carry:[1,9.65,1.26],
  lion:[1,8.65,1.19],kite:[.72,11.1,1.19],boat:[1,9.72,1.24],
  snowball:[1,10.36,1.17],fog:[1,9.58,1.22],couplet:[.71,13.06,1.56],
  shadow:[1,17,1.45],weigh:[.76,12.5,1.45],print:[.74,11.5,1.24],
  kitchen:[.76,10.75,1.31],leaks:[.76,10.69,1.26],tracks:[.732,11.76,1.32],
  lids:[.73,11.62,1.3],lamps:[1,10.3,1.27],ink:[1,10.72,1.26],
  volley:[1,11.25,1.27],curling:[1,10.87,1.24],bridge:[.76,11.28,1.6],
  dragon:[1,10.69,1.22],auction:[.814,12.3,1.29],harvest:[.78,13.45,1.41],
  gifts:[1,10.22,1.3],stalls:[.697,11.1,1.38],windows:[.74,11.9,1.32]
}
export function layout(s,p,aspect){
  if(aspect>=.85)return {x:1,size:1}
  if(s.mode==='fog'&&s.field.guide===p.i)return {x:.73,width:15.32,size:1.23}
  const [x,width,size]=NARROW[s.mode]
  const tablet=clamp((aspect-.55)/.26)
  return {x,width:width*(1+.092*tablet),size:size*(1-.09*tablet)}
}
export function framing(s,p,aspect){
  const card=SETS[s.mode],f=s.field,n=s.players.length
  const tall=aspect<.85
  const mobile=layout(s,p,aspect)
  let x=0,z=.36,y=.68,span=Math.max(card.span,(mobile.width||card.width)/aspect),tilt=card.tilt
  let lead=tall?.55:.11
  switch(s.mode){
    case 'album':{
      const retreat=clamp((s.time-8.92)/1.31)
      z=.22;lead=(tall?.38:.06)*(1-retreat)
      span*=1+retreat*(tall?.23:.064)
      break
    }
    case 'minds':z=.19;y=.38;lead=tall?.14:.02;break
    case 'mime':z=.45;lead=tall?.19:.0;break
    case 'thread':z=0;lead=tall?.18:.12;break
    case 'seats':z=.25;lead=tall?.11:0;if(n<6)span*=.9;break
    case 'carry':{
      const q=f.tables[p.pair]
      x=q.x+([0,.6,1.67,.37][q.gates]||0)
      z=q.z-(q.gates<2?2.58:1.26);lead=0;y=.71;break
    }
    case 'lion':{
      const q=f.lions[p.pair]
      if(q.state==='finish'){z=q.z-.35;y=2;lead=0;span=Math.max(10.71,8.35/aspect);tilt=.488;break}
      x=q.x*.42;z=q.z-3.15;y=1.18+q.y*.14;lead=0
      if(q.pole>=6)z=q.z-1.38
      break
    }
    case 'kite':x=f.kite.x*.35;z=.93;y=2.87;lead=tall?.16:.06;break
    case 'boat':z=-.81;lead=.28;break
    case 'snowball':{
      const b=f.ball
      if(f.done){x=0;z=-9.37;lead=0;tilt=.601;span=Math.max(12.9,12.75/aspect);y=1.18;break}
      x=mix(b.x,p.x,.36);z=mix(b.z,p.z,.34)-1.62;lead=0;break
    }
    case 'fog':
      if(p.i===f.guide){
        span=Math.max(tall?22:16.44,(mobile.width||24.3)/aspect)
        tilt=tall?1.03:aspect<1.42?1.074:1.145
        lead=0;z=tall?-.84:.31;x=tall?0:-.86
      }
      else{lead=1;z=p.z;tilt=1.02}
      break
    case 'couplet':z=.24;y=.45;lead=tall?.025:.02;break
    case 'shadow':
      z=-.84;y=tall?3.65:4.71;lead=0
      if(!tall){span=Math.max(18.52,18.5/aspect);tilt=.435}
      break
    case 'weigh':z=.1;y=.62;lead=tall?.16:.06;break
    case 'print':z=.51;y=.18;lead=tall?.15:0;tilt=.97;break
    case 'kitchen':z=.11;lead=tall?.71:.16;break
    case 'leaks':z=.18;lead=tall?.7:.14;break
    case 'tracks':z=.35;y=.37;lead=tall?.24:.08;break
    case 'lids':z=.04;lead=tall?.21:.075;break
    case 'lamps':
      if(s.progress>=6){lead=0;span=Math.max(15.25,15.62/aspect);tilt=.58;y=1.67;z=.4}
      else{
        lead=tall?.74:.48;z=f.target.z*.27
        if(!f.wall)tilt=.92
        if(!tall&&f.detour)span=Math.max(span,16.42)
      }
      break
    case 'ink':z=.56;lead=tall?.56:.11;break
    case 'volley':
      x=(f.ball?.to.x||0)*.18;lead=tall?.53:.27;
      y=1.66;z=.42;break
    case 'curling':{
      const b=f.stones.at(-1)
      x=0;lead=tall?.52:.28
      z=f.mode==='measure'?-4.34:f.mode==='slide'&&b?clamp(b.z*.31,-1.62,1.65):.19
      if(f.mode==='measure'){
        span=Math.max(tall?13.45/aspect:14.25,14.2);lead=0;z=-4.61
      }
      if(f.mode==='aim'&&f.thrower===p.i)tilt=.86
      break
    }
    case 'bridge':lead=tall?.09:0;z=.67;break
    case 'dragon':lead=tall?.81:.67;z=-.08;break
    case 'auction':lead=0;y=1.1;z=.55;break
    case 'harvest':lead=tall?.13:.02;break
    case 'gifts':lead=tall?.57:.085;z=.24;break
    case 'stalls':lead=tall?.16:.055;z=.17;y=.66;break
    case 'windows':
      if(s.phase==='recap'){
        span=Math.max(tall?22.3:14.93,(tall?12.22:18.94)/aspect)
        lead=0;z=tall?.26:.83;y=1.06;tilt=tall?.91:.786
      }else{lead=tall?.15:.073;y=1.24;z=.63}
      break
  }
  x=mix(x,p.x,lead);z=mix(z,p.z,lead*.85)
  // A charge, respawn or leap can leave the shared objective far behind.
  // Reserve the central area even at the end of a long diagonal.
  const overview=s.mode==='shadow'||s.mode==='snowball'&&f.done||s.mode==='windows'&&s.phase==='recap'||
    s.mode==='fog'&&p.i===f.guide||s.mode==='lamps'&&s.progress>=6||s.mode==='curling'&&f.mode==='measure'
  if(!overview){
    const margin=Math.min(span*.42,span*aspect*.36/mobile.x)
    x=clamp(x,p.x-margin,p.x+margin)
    z=clamp(z,p.z-span*.295,p.z+span*.23)
  }
  return {x:x*mobile.x,y,z,tilt,span}
}
// Protect the actual costume after every pose/seat transform. A ground
// margin alone misses a tall hat near the lens: at the crown the visible
// width is smaller. Clamp AFTER damping as a sudden change of roles or a
// tap on a distant square must not put the character outside the image.
function containActor(v,c){
  const a=v.at(v.p)
  if(!a||a.hide||v.s.phase==='recap')return
  const dist=v.arm.length(),sn=v.arm.y/dist,cs=v.arm.z/dist
  const half=Math.tan(c.fov*Math.PI/360)
  const size=a.size*OUTFITS[v.s.mode].scale
  const feet=a.y-v.look.y,head=feet+size*2.26
  const high=half*.77,low=half*(v.tall?.613:.764)
  const cap=(head*(cs+high*sn)-high*dist)/Math.max(.1,sn-high*cs)
  const base=(feet*(cs-low*sn)+low*dist)/(sn+low*cs)
  v.look.z=clamp(v.look.z,a.z-base,a.z-cap)
  const depth=dist-head*sn-(a.z-v.look.z)*cs
  const width=Math.max(.5,depth*half*c.aspect*.941-size*.79)
  const x=a.x*v.layout.x
  v.look.x=clamp(v.look.x,x-width,x+width)
}
export function moveCamera(v,dt){
  const stage=v.stage,c=stage.camera,q=framing(v.s,v.p,c.aspect)
  const {tilt,span}=q
  const snap=v.snap||v.aspect!==c.aspect||Math.hypot(q.x-v.look.x,q.z-v.look.z)>span*.67
  v.aspect=c.aspect
  const rate=snap?1:1-Math.exp(-dt*(v.s.mode==='dragon'?10:7.6))
  v.look.lerp(v.to.set(q.x,q.y,q.z),rate)
  const lens=c.aspect<.83?50:36
  const dist=Math.min(40,span/(2*Math.tan(lens*Math.PI/360)))
  v.arm.lerp(v.to.set(0,Math.sin(tilt)*dist,Math.cos(tilt)*dist),rate)
  c.fov=mix(c.fov,Math.atan(span/(dist*2))*360/Math.PI,rate)
  containActor(v,c)
  c.position.copy(v.look).add(v.arm)
  c.lookAt(v.look)
  c.updateProjectionMatrix();c.updateMatrixWorld()
  const actor=v.at(v.p)
  stage.focus.set(actor.x*v.layout.x,0,actor.z)
  // Fog should separate background scenery, never the playing surface.
  stage.scene.fog.near=Math.max(stage.mood.near,dist+4)
  stage.scene.fog.far=Math.max(stage.mood.far,stage.scene.fog.near+20)
  v.snap=false
}
