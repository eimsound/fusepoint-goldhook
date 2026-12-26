import {POSES} from '../../kit/poses.js'
import {Hero} from '../../kit/character.js'
import {lightHero} from '../../play/portrait.js'
import {mix,angleDelta,clamp,distance} from '../rules.js'
import {TEAM,MINT,atY,high} from './overlay.js'

const aimModes=new Set(['dragon','ink','volley','gifts','lids','kite','kitchen','lamps','windows'])
const both=(T,k,l,r=l)=>{T[k+'L']=l;T[k+'R']=r}
const step=(T,h)=>{
  const a=Math.sin(h.phase)*h.run
  both(T,'lz',a,-a);both(T,'k',-.08-.68*Math.max(0,a),-.08-.68*Math.max(0,-a))
  T.y+=Math.abs(Math.cos(h.phase))*.069*h.run
}
const poses={
  low(T){T.y=-.24;both(T,'lz',1.17);both(T,'k',-1.9);both(T,'az',1.32);T.tz=-.47;T.nz=.41;T.lxL=.38;T.lxR=-.38;T.squash=-.15;T.mouth='grit'},
  raise(T,b,t,h){step(T,h);both(T,'az',2.85);T.axL=-.29;T.axR=.29;T.eL=.17;T.eR=.17;T.nz=.19;T.mouth='laugh';T.fast=24},
  bend(T,b,t,h){step(T,h);both(T,'az',1.47);T.tz=-1.08;T.nz=.21;T.y-=.13;both(T,'k',-.57);T.brow=.34;T.fast=26},
  hold(T,b,t,h){step(T,h);both(T,'az',1.13);both(T,'e',.56);T.axL=-.28;T.axR=.28;T.lean=-.13;T.nz=.19;T.brow=.3},
  row(T,b,t,h){step(T,h);const x=Math.sin(t*13);T.ty=.25*x;T.tz=-.26+x*.18;both(T,'az',1.27+x*.6,1.05+x*.43);both(T,'e',.62-x*.45);T.eyes='joy'},
  fan(T,b,t,h){step(T,h);T.ty=Math.sin(t*11)*.37;T.azR=1.68+Math.cos(t*12)*.81;T.axR=-.42;T.eR=.43;T.lean=-.15},
  sweep(T,b,t,h){step(T,h);const q=Math.sin(t*14);T.lean=-.37;T.ty=q*.45;both(T,'az',1.08+q*.35,1.14+q*.23);both(T,'e',.15);T.tilt=.6;T.mouth='grit'},
  hammer(T,b,t,h){step(T,h);T.tz=-.14;T.azR=2.36+Math.sin(t*18)*.69;T.eR=.5+Math.cos(t*18)*.58;T.azL=1.85;T.mouth='grit'},
  shovel(T,b,t,h){step(T,h);T.tz=-.57;T.ty=.3;both(T,'az',1.28,1.18);T.axL=.24;T.eL=.22;T.eR=.68;T.brow=.45;T.mouth='smirk'},
  spike(T,b,t){T.azR=2.87;T.ayR=-.22;T.azL=1.42;T.axL=.76;T.lzL=1.14;T.kL=-1.39;T.lzR=-.5;T.tz=-.24;T.nz=.26;T.ty=-.35;T.mouth='laugh';T.fast=25},
  bite(T){T.tz=-.71;T.lean=-.46;both(T,'az',2.22);both(T,'k',-.94);T.nz=.726;T.mouth='gasp';T.tilt=.8;T.fast=30}
}
const names={paint:'gathersweep',squat:'gatherlow',dizzy:'panic'}
for(const [k,fn] of Object.entries(poses)){names[k]='gather'+k;POSES[names[k]]=fn}

// Interpolate server frames, but do not trail after a new scene, a respawn
// or a rapid change of seats. The drawn hands, props and labels share a pose.
export function cast(v,dt){
  const {s,p:me,actors}=v
  const frame=v.poseFrame=(v.poseFrame||0)+1
  const age=v.lag,stamp=s.t+age
  for(const p of s.players){
    if(p.hidden)continue
    let h=actors.get(p.id)
    if(!h){h=new Hero(p.skin);actors.set(p.id,h);v.root.add(h.group)}
    // Keep the simulated transform separate. The view may seat a pawn,
    // pin it to a boat or project it onto another part of the stage.
    const local=p===me&&s.watching==null&&!v.groupPhoto,old=h.simAt,snap=!old||v.cut||distance(p,old)>6.5
    const k=snap?1:1-Math.exp(-dt*(local?36:21))
    const x=p.x+p.vx*age,z=p.z+p.vz*age
    // A fresh 30 Hz snapshot also represents a new display interval.
    // Advancing by age alone stalls every fourth frame on a 120 Hz panel.
    // A delayed packet may stop prediction but cannot advance it forever.
    const advance=snap?0:clamp(stamp-old.stamp,0,Math.min(dt,.05))
    const sim=h.simAt??={}
    sim.x=snap?x:mix(old.x+advance*p.vx,x,k)
    sim.z=snap?z:mix(old.z+advance*p.vz,z,k)
    sim.a=snap?p.a:old.a+angleDelta(old.a,p.a)*k
    sim.stamp=stamp
    const q=h.at??={}
    q.x=sim.x;q.z=sim.z;q.a=sim.a;q.vx=p.vx;q.vz=p.vz;q.y=p.y||0
    q.size=v.config.size*(v.groupPhoto?(v.tall?1.02:1):local?v.layout.size:(s.players.length>=8?.876:.945)*(v.tall?.947:1))
    q.ground=true;q.vy=q.inv=0;q.pose=p.pose
    q.floor=q.mood=undefined;q.hide=q.noPin=q.noMark=q.noShadow=false
    h.hidePin=false
    h.local=local;h.poseFrame=frame
  }
  for(const [id,h] of actors)if(h.poseFrame!==frame){h.dispose();actors.delete(id)}
}
export function animate(v,dt){
  const {s,p:me,stage,actors}=v
  for(const p of s.players){
    const h=actors.get(p.id)
    if(!h)continue
    const q=h.at
    h.group.visible=!q.hide
    if(q.hide)continue
    const local=p===me&&s.watching==null&&!v.groupPhoto,theme=p.team!=null?TEAM[p.team]:null
    lightHero(h,stage,s.mode,local,p)
    h.pose=names[q.pose]||q.pose||null
    if(s.phase==='recap'&&p.verdict!=null)h.pose=p.verdict>0?'cheer':p.verdict===0?'clap':'sad'
    h.beat=v.t*1.95
    h.mood=q.mood||null
    if(theme)h.mesh.material.userData.squad.set(theme)
    h.update(q,dt,v.t)
    h.group.position.x*=v.layout.x
    if(q.floor!=null){
      h.floor=q.floor;h.blob.position.y=(q.floor-q.y)/(q.size*h.visualScale)+.022
    }
    if(q.noShadow)h.blob.visible=false
    const floor=q.floor??q.y
    if(stage.quality==='low'&&floor<.32&&!q.noShadow&&s.mode!=='volley'&&s.mode!=='bridge')
      v.props?.contacts?.actor(h.group.position.x,q.z,floor,q.size*h.visualScale)
    h.height=(q.pose==='low'?1.45:1.92)*q.size*h.visualScale
    if(!q.noMark&&s.phase!=='recap'){
      if(theme){
        const chain=s.mode==='dragon'&&s.field.chains[p.team]
        const middle=chain&&!local&&chain[0]!==p.i&&chain.at(-1)!==p.i
        v.pad(atY(q,floor),q.size*.98,theme,{alpha:middle?.44:.78,fill:middle?.045:.12,thick:.047,rect:p.team===1})
      }
      if(local)v.pad(atY(q,floor),q.size*(theme?.825:1.04),MINT,{
        self:true,heading:aimModes.has(s.mode)?q.a:null,fill:.069,thick:.049,alpha:.94,y:.051})
      if(local&&!q.noPin&&s.phase==='play'){
        v.tag(high(q,h.height),'我',{bg:MINT,fg:'#12342f',size:12,priority:10,dy:-11,leader:false})
      }
    }
    if(!local&&p.auto&&p.intent?.[2]&&p.team===me.team&&s.phase==='play'){
      const [x,z,key]=p.intent
      if(Math.hypot(x-q.x,z-q.z)>1.34&&Math.hypot(x-me.x,z-me.z)<6.5)
        v.pad({x,z},.34,key===1?'#f8d08b':'#81c8f2',{fill:.26,alpha:.68,dash:6,thick:.09})
    }
  }
}

// In puzzle games pawns can legitimately occupy the same point. Step
// bystanders aside within their station while retaining the local anchor.
// Only the view changes. Use the same ordering at every frame rate.
export function giveSpace(v,r=1.13,limit=.79){
  const a=v.cache.spacing??=[]
  let count=0
  for(const p of v.s.players){
    if(p.hidden)continue
    const q=v.at(p)
    if(!q||q.hide)continue
    const item=a[count++]??={}
    item.self=p===v.p;item.view=q;item.x=q.x;item.z=q.z
  }
  const k=v.layout.x,limitX=limit/k
  for(let n=0;n<3;n++){
    for(let i=0;i<count;i++)for(let j=i+1;j<count;j++){
      const u=a[i],w=a[j],dx=(w.view.x-u.view.x)*k,dz=w.view.z-u.view.z
      const d2=dx*dx+dz*dz
      if(d2>=r*r)continue
      const d=Math.sqrt(d2),amt=(r-d)*(u.self||w.self?1:.53)
      const x=(d<.005?Math.cos(i*1.23+j*2.4):dx/d)*amt/k
      const z=(d<.005?Math.sin(i*1.23+j*2.4):dz/d)*amt
      if(!u.self){
        u.view.x=clamp(u.view.x-x,u.x-limitX,u.x+limitX)
        u.view.z=clamp(u.view.z-z,u.z-limit,u.z+limit)
      }
      if(!w.self){
        w.view.x=clamp(w.view.x+x,w.x-limitX,w.x+limitX)
        w.view.z=clamp(w.view.z+z,w.z-limit,w.z+limit)
      }
    }
  }
}
