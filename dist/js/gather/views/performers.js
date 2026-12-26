import {POSES} from '../../kit/poses.js'
import {Hero} from '../../kit/character.js'
import {lightHero} from '../../play/portrait.js'
import {mix,angleDelta,clamp,distance} from '../rules.js'
import {TEAM,MINT,atY,high} from './overlay.js'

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
  const seen=new Set()
  for(const p of s.players){
    if(p.hidden)continue
    seen.add(p.id)
    let h=actors.get(p.id)
    if(!h){h=new Hero(p.skin);actors.set(p.id,h);v.root.add(h.group)}
    // Keep the simulated transform separate. The view may seat a pawn,
    // pin it to a boat or project it onto another part of the stage.
    const local=p===me&&s.watching==null&&!v.groupPhoto,old=h.simAt,snap=!old||v.cut||distance(p,old)>6.5
    const k=snap?1:1-Math.exp(-dt*(local?36:21)),age=v.lag
    const x=p.x+p.vx*age,z=p.z+p.vz*age
    const advance=Math.min(dt,age,.05)*.58
    h.simAt={x:snap?x:mix(old.x+advance*p.vx,x,k),z:snap?z:mix(old.z+advance*p.vz,z,k),
      a:snap?p.a:old.a+angleDelta(old.a,p.a)*k}
    h.at={...h.simAt,vx:p.vx,vz:p.vz,y:p.y||0,
      size:v.config.size*(v.groupPhoto?(v.tall?1.02:1):local?v.layout.size:(s.players.length>=8?.876:.945)*(v.tall?.947:1)),ground:true,vy:0,inv:0,pose:p.pose}
    h.hidePin=false
    h.local=local
  }
  for(const [id,h] of actors)if(!seen.has(id)){h.dispose();actors.delete(id)}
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
    h.height=(q.pose==='low'?1.45:1.92)*q.size*h.visualScale
    if(!q.noMark&&s.phase!=='recap'){
      if(theme)v.pad(atY(q,floor),q.size*.98,theme,{alpha:.78,fill:.12,thick:.047,rect:p.team===1})
      if(local)v.pad(atY(q,floor),q.size*(theme?.78:.99),MINT,{fill:.09,thick:.057,alpha:.87,y:.051})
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
  const a=v.s.players.filter(p=>!p.hidden&&!v.at(p)?.hide)
    .map(p=>({self:p===v.p,view:v.at(p),x:v.at(p).x,z:v.at(p).z}))
  const k=v.layout.x
  for(let n=0;n<3;n++){
    for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){
      const u=a[i],w=a[j],dx=(w.view.x-u.view.x)*k,dz=w.view.z-u.view.z
      const d=Math.hypot(dx,dz)
      if(d>=r)continue
      const angle=d<.005?(i*1.23+j*2.4):Math.atan2(dz,dx)
      const amt=(r-d)*(u.self||w.self?1:.53)
      const move=(obj,dir)=>{
        if(obj.self)return
        const x=obj.view.x+Math.cos(angle)*amt*dir/k,z=obj.view.z+Math.sin(angle)*amt*dir
        obj.view.x=clamp(x,obj.x-limit/k,obj.x+limit/k)
        obj.view.z=clamp(z,obj.z-limit,obj.z+limit)
      }
      move(u,-1);move(w,1)
    }
  }
}
