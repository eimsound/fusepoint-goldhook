// Hosts the seven arenas: picks one per round, runs the camera and the podium.
import * as THREE from '../../vendor/three.js'
import {Stage} from '../kit/engine.js'
import {PlayerFocus} from '../play/focus.js'
import {Fx} from '../kit/fx.js'
import {Telegraphs,HAZARD,READY,ACTION} from '../play/telegraph.js'
import {batch,place,commit,clock} from './sculpt.js'
import {Actors,mix,near,clamp,mx,mz,S} from './actors.js'
import {composition,ballotFrame} from './framing.js'
import {fieldCues} from './guidance.js'
import {Overlay} from './overlay.js'
import Loot from './loot.js'
import Bomb from './bomb.js'
import Ball from './ball.js'
import Boss from './boss.js'
import Zone from './zone.js'
import Race from './race.js'
import Rhythm from './rhythm.js'
const ARENAS={loot:Loot,bomb:Bomb,ball:Ball,boss:Boss,zone:Zone,race:Race,rhythm:Rhythm}
const FRAMES={
  desk:{close:16,fov:33,pad:{left:46,right:46,top:96,bottom:64}},
  flat:{close:15.5,fov:31,pad:{left:40,right:40,top:76,bottom:40}},
  tall:{close:6.8,fov:40,pad:{left:34,right:34,top:90,bottom:174}}
}
const PARTY=['yangge','hips','cheer','chicken','kick','squat','spin']
const PLACES=[[0,1.15,-.6],[-2.1,.78,-.1],[2.1,.5,-.1]]
export class ClassicView{
  constructor(canvas,flat,quality,mode){
    this.stage=new Stage(canvas,{quality,mood:ARENAS[mode]?.mood});this.stage.camera.near=1;this.fx=new Fx(this.stage.scene,this.stage);this.over=new Overlay(flat,this.stage)
    this.playerFocus=new PlayerFocus(this.stage)
    this.cues=new Telegraphs(this.stage.scene)
    this.full=false;this.actors=new Actors(this.stage,this.fx,this.over);this.key='';this.eye=new THREE.Vector3(0,30,30);this.look=new THREE.Vector3();this.fov=34
    this.ray=new THREE.Raycaster();this.floor=new THREE.Plane(new THREE.Vector3(0,1,0),-.6);this.hit=new THREE.Vector3()
    this.ndc=new THREE.Vector2();this.fieldPoint=[0,0]
  }
  sweep(){this.playerFocus?.reset();this.stand?.removeFromParent();this.arena?.dispose();this.arena=null;this.key='';this.actors.sweep();this.fx.clear();this.cues.clear();this.over.clear()}
  event(e,s,me){
    this.actors.event(e,s,me);this.arena?.event(e,s,me)
    if(s.phase!=='play')return
    const q={x:mx(e.x),z:mz(e.y)},age=e.t!=null?s.t-e.t:0
    if(e.type==='burst'&&e.r&&(!e.caller||e.caller===me))this.cues.impact(q,e.r*S,{age,color:e.caller?ACTION:HAZARD})
    if(e.type==='kick')this.cues.impact(q,s.ball.r*S,{age,color:ACTION})
    if(e.pid===me&&(e.type==='hit'||e.type==='shield'))this.cues.impact(q,1.15,{age,color:e.type==='hit'?HAZARD:READY})
  }
  fresh(){this.actors.age=0}
  // Screen position to field pixels. Input and HUD read the same scratch pair.
  ground(x,y){
    const {w,h,camera}=this.stage
    if(!w||!h)return null
    this.ray.setFromCamera(this.ndc.set(x/w*2-1,1-y/h*2),camera)
    if(!this.ray.ray.intersectPlane(this.floor,this.hit))return null
    this.fieldPoint[0]=this.hit.x*40+600;this.fieldPoint[1]=this.hit.z*40+360
    return this.fieldPoint
  }
  frame(){const {w,h}=this.stage;return w<h*.85?FRAMES.tall:h<520?FRAMES.flat:FRAMES.desk}
  render(s,me,dt,{aim,aimLine,podium,age,steady}){
    this.stage.steady=steady
    this.fx.inPlay=this.stage.inPlay=s.phase==='play'
    // Without a real size the first camera position is NaN and never recovers.
    this.stage.resize();const key=s.round+s.mode
    if(this.key!==key){
      this.stand?.removeFromParent();this.arena?.dispose();this.actors.sweep();this.fx.clear();this.cues.clear();this.key=key;this.snap=true
      this.arena=new ARENAS[s.mode]({stage:this.stage,fx:this.fx,actors:this.actors,over:this.over,cues:this.cues},s)
    }
    if(this.arena.ground.error)throw this.arena.ground.error
    clock.value+=dt;this.actors.age=age??this.actors.age+dt
    const p=s.players.find(q=>q.id===me)||s.players[0]
    this.actors.aim=aim;this.actors.aimLine=aimLine
    if(this.wasParty&&!podium)for(const h of this.actors.heroes.values())h.pose=null
    this.cues.begin()
    this.wasParty=podium;this.arena.live.visible=!podium;this.over.begin()
    if(podium)this.party(s,me,dt)
    else{
      this.stand&&(this.stand.visible=false)
      this.arena.beforeActors?.(s,dt)
      this.actors.update(s,me,dt,this.arena);this.arena.update(s,p,dt,me)
      fieldCues(this.actors,s,p,this.arena);this.actors.finish()
      this.camera(s,p,dt)
    }
    if(s.phase==='play'&&!s.voteTime&&!s.reveal)this.cues.end(dt)
    else this.cues.clear()
    this.arena.tick(dt,s.phase==='play'&&!podium&&!s.reveal)
    const focus=(s.phase==='play'||s.phase==='intro')&&!s.reveal?this.playerFocus:null
    this.fx.update(dt,this.stage.h*this.stage.renderer.getPixelRatio());this.stage.render(dt,null,focus)
    if(focus){
      // Let the actual fuse own the carrier's label. Otherwise put the
      // changing load/combo on the existing pin, leaving the clock clear.
      focus.draw(s.mode,p,this.actors.heroes.get(p.id),{label:s.phase==='play'&&s.holder!==p.id})
      if(focus.pin&&!focus.pin.hidden){
        const value=p.bag||(p.streak>1?p.streak:0),text=value?'×'+value:''
        if(focus.pin.textContent!==text){
          focus.pin.textContent=text;focus.pin.classList.toggle('payload',!!value)
        }
      }
    }else if(this.playerFocus.pin)this.playerFocus.pin.hidden=true
    if(!podium){
      const pad=this.frame().pad;this.over.top=pad.top;this.arena.paintOver?.(s,p,this.over,me)
      this.actors.names(s,me,this.arena)
      if(s.phase==='play')for(const t of this.arena.targets(s,p))this.over.arrow(t,pad)
    }
  }
  camera(s,p,dt){
    const {stage}=this,f=this.frame(),asp=stage.w/stage.h,me=this.actors.pos(p.id)||{x:0,z:0,vx:0,vz:0}
    const show=s.reveal&&this.actors.pos(s.spy)
    const whole=this.full||s.voteTime>0
    const voting=!this.full&&s.voteTime&&!show
    const plan=voting?ballotFrame(s.players,asp):composition(s,p,me,asp,whole)
    const tilt=show?.6:plan.tilt,x=show?show.x:plan.x,z=show?show.z:plan.z
    const span=show?f.close/asp:plan.span
    const resize=this.aspect!==asp
    this.aspect=asp
    // Smooth the span separately so a fast pass or a new beat doesn't pump
    // the perspective. An orientation change should take effect immediately.
    const teleport=!whole&&!show&&!this.wasWide&&Math.hypot(x-this.look.x,z-this.look.z)>span*.83
    const snap=this.snap||resize||teleport
    this.wasWide=whole||!!show
    this.span=snap?span:mix(this.span,span,near(whole||show?8:3.2,dt))
    const fov=f.fov+(whole||show?0:4)
    const dist=Math.min(41,this.span/(2*Math.tan(fov*Math.PI/360)))
    const lens=360/Math.PI*Math.atan(this.span/(2*dist))
    const y=show?2.3:.76
    const look=(this.nextLook??=new THREE.Vector3()).set(x,y,z)
    const eye=(this.nextEye??=new THREE.Vector3()).set(x,y+Math.sin(tilt)*dist,z+Math.cos(tilt)*dist)
    if(s.phase==='intro'&&!stage.steady){
      // Opening shot: glide from the scenery down to the playing view.
      const k=clamp(1-(s.left-.35)/3),e=k*k*(3-2*k),side=s.round%2?1:-1
      eye.lerp(new THREE.Vector3(side*13,6.5,16),1-e);look.lerp(new THREE.Vector3(-side*3,2.4,-7),1-e)
    }
    const a=snap?1:near(s.phase==='intro'?9:s.mode==='race'?10:8,dt);this.eye.lerp(eye,a);this.look.lerp(look,a);this.snap=false
    this.fov=mix(this.fov,lens,a)
    // A hard sideways knockback can outrun the smoothed target. Measure
    // available width at the head (including a jump), not at the look point.
    // Ease into the outer sixth before the owner could leave the screen.
    if(s.phase==='play'&&!whole&&!show){
      const dy=this.eye.y-this.look.y,dz=this.eye.z-this.look.z
      const depth=((this.eye.y-(me.y||0)-2.2)*dy+(this.eye.z-me.z)*dz)/(Math.hypot(dy,dz)||1)
      const width=Math.max(1,depth*2*Math.tan(this.fov*Math.PI/360)*asp)
      const offset=me.x-this.look.x,over=Math.abs(offset)-.268*width
      if(over>0){
        const slide=Math.sign(offset)*over*over/(over+.055*width)
        this.eye.x+=slide;this.look.x+=slide
      }
    }
    const c=stage.camera;c.position.copy(this.eye);c.lookAt(this.look)
    if(c.fov!==this.fov||resize||snap){c.fov=this.fov;c.updateProjectionMatrix()}
    if(voting)stage.focus.set(this.look.x,0,this.look.z)
    else stage.focus.set(whole?0:me.x,0,whole?0:me.z)
  }
  // Between rounds the best three dance on drums while everyone picks a card.
  party(s,me,dt){
    if(!this.stand){
      this.stand=batch('drum',3)
      PLACES.forEach(([x,h,z],i)=>place(this.stand,i,x,h/2,z,{s:[.92,h/1.2,.92]}))
      commit(this.stand,3)
    }
    this.arena.root.add(this.stand);this.stand.visible=true
    const t=clock.value,order=(s.lastModeResult||[]).map(r=>s.players.find(p=>p.id===r.id)).filter(Boolean),{actors}=this
    actors.marks.begin();actors.streaks.begin();for(const k of ['rocket','nut','cake'])actors.m[k].count=0;actors.bell.count=0
    order.forEach((p,i)=>{
      const h=actors.heroes.get(p.id);if(!h)return
      const back=i-3,row=order.length-3,[x,y,z]=PLACES[i]||[(back-(row-1)/2)*1.35,0,-3+Math.abs(back-(row-1)/2)*.3]
      h.at={x,z,y,a:Math.PI/2,vx:0,vz:0}
      h.tum=0;h.beat=t*2.1;h.heat=0;h.mood=null;h.pose=i<3?PARTY[(i+s.round)%PARTY.length]:i===order.length-1?'sad':'clap';h.update({...h.at,ground:true,dash:0,tumble:0,inv:0,stack:[]},dt,t)
    })
    actors.finish()
    this.confetti=(this.confetti||0)-dt;if(this.confetti<0){this.confetti=.34;this.fx.burst(Math.random()<.4?'boom':'gold',(Math.random()-.5)*7,2.5+Math.random()*2,-2,.8)}
    const {w,h}=this.stage,tall=w<h*.85,low=h<520,f=1-Math.exp(-dt*5),eye=new THREE.Vector3(Math.sin(t*.25)*1.6,3.1,tall?13.6:low?12.5:11.5),look=new THREE.Vector3(0,tall?1.75:low?.15:.3,0)
    this.eye.lerp(eye,f);this.look.lerp(look,f);const c=this.stage.camera;c.position.copy(this.eye);c.lookAt(this.look);c.fov=this.fov=tall?52:38;c.updateProjectionMatrix();this.stage.focus.set(0,0,0)
    order.slice(0,3).forEach((p,i)=>{const a=actors.pos(p.id);if(!a)return;const q=this.over.at(a.x,PLACES[i][1]+2.5,a.z);this.over.text(p.name,q.x,q.y,{size:i?13:16,color:i?'#fff4e2':'#ffe27a'})})
  }
}
