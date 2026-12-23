// Hosts the seven arenas: picks one per round, runs the camera and the podium.
import * as THREE from '../../vendor/three.js'
import {Stage} from '../kit/engine.js'
import {Fx} from '../kit/fx.js'
import {batch,place,commit,clock} from './sculpt.js'
import {Actors,mx,mz,mix,near,clamp} from './actors.js'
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
  desk:{close:16,fov:33,pad:{left:46,right:46,top:120,bottom:92}},
  flat:{close:15.5,fov:31,pad:{left:40,right:40,top:98,bottom:40}},
  tall:{close:6.8,fov:40,pad:{left:30,right:30,top:150,bottom:210}}
}
const PARTY=['yangge','hips','cheer','chicken','kick','squat','spin']
const PLACES=[[0,1.15,-.6],[-2.1,.78,-.1],[2.1,.5,-.1]]
export class ClassicView{
  constructor(canvas,flat,quality,mode){
    this.stage=new Stage(canvas,{quality,mood:ARENAS[mode]?.mood});this.stage.camera.near=1;this.fx=new Fx(this.stage.scene);this.over=new Overlay(flat,this.stage)
    this.full=false;this.actors=new Actors(this.stage,this.fx,this.over);this.key='';this.eye=new THREE.Vector3(0,30,30);this.look=new THREE.Vector3();this.fov=34
    this.ray=new THREE.Raycaster();this.floor=new THREE.Plane(new THREE.Vector3(0,1,0),-.6);this.hit=new THREE.Vector3()
    this.ndc=new THREE.Vector2();this.fieldPoint=[0,0]
  }
  sweep(){this.stand?.removeFromParent();this.arena?.dispose();this.arena=null;this.key='';this.actors.sweep();this.fx.clear();this.over.clear()}
  event(e,s,me){this.actors.event(e,s,me);this.arena?.event(e,s,me)}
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
    // Without a real size the first camera position is NaN and never recovers.
    this.stage.resize();const key=s.round+s.mode
    if(this.key!==key){
      this.stand?.removeFromParent();this.arena?.dispose();this.actors.sweep();this.fx.clear();this.key=key;this.snap=true
      this.arena=new ARENAS[s.mode]({stage:this.stage,fx:this.fx,actors:this.actors,over:this.over},s)
    }
    if(this.arena.ground.error)throw this.arena.ground.error
    clock.value+=dt;this.actors.age=age??this.actors.age+dt
    const p=s.players.find(q=>q.id===me)||s.players[0]
    this.actors.aim=aim;this.actors.aimLine=aimLine
    if(this.wasParty&&!podium)for(const h of this.actors.heroes.values())h.pose=null
    if(podium&&!this.wasParty)this.over.pops.length=0
    this.wasParty=podium;this.arena.live.visible=!podium;this.over.begin()
    if(podium)this.party(s,me,dt)
    else{
      this.stand&&(this.stand.visible=false)
      this.actors.update(s,me,dt,this.arena);this.arena.update(s,p,dt,me);this.actors.finish()
      this.camera(s,p,dt)
    }
    this.arena.tick(dt)
    this.fx.update(dt,this.stage.h*this.stage.renderer.getPixelRatio());this.stage.render(dt)
    if(!podium){
      const pad=this.frame().pad;this.over.top=pad.top;this.arena.paintOver?.(s,p,this.over,me)
      this.actors.names(s,me,this.arena)
      if(s.phase==='play')for(const t of this.arena.targets(s,p))this.over.arrow(t,pad)
    }
    this.over.finish(dt)
  }
  camera(s,p,dt){
    const {stage}=this,f=this.frame(),asp=stage.w/stage.h,me=this.actors.pos(p.id)||{x:0,z:0},zoom=this.arena.zoom?.(s)||1
    const show=s.reveal&&this.arena.focus?.(s,p,0),wideView=this.full||s.voteTime>0
    const tilt=show?.6:wideView?.91:f===FRAMES.tall?.85:.74
    // Fit the full pitch in either aspect ratio. In follow view keep the local player
    // inside the lower third even if the ball or the boss is behind them.
    const wide=show?f.close:wideView?Math.max(37.4,21.8*asp):Math.max(f===FRAMES.tall?12.8:21.1,11.28*asp)*zoom
    // On a portrait display increase the vertical FOV before the lens reaches the fog.
    const dist=Math.min(41,wide/2/(Math.tan(f.fov*Math.PI/360)*asp))
    const lens=360/Math.PI*Math.atan(wide/(2*dist*asp))
    const focus=this.arena.focus?.(s,p,wide)||me
    const halfX=Math.max(0,17.9-wide*.4),halfZ=Math.max(0,10.6-wide/asp*.34)
    let x=clamp(focus.x,-halfX,halfX),z=clamp(me.z+clamp((focus.z-me.z)*.54,-1.85,1.85),-halfZ,halfZ)
    if(wideView){x=0;z=1.4}
    if(show){x=show.x;z=show.z}
    const y=show?2.3:.6,look=new THREE.Vector3(x,y,z),eye=new THREE.Vector3(x,y+Math.sin(tilt)*dist,z+Math.cos(tilt)*dist)
    if(s.phase==='intro'&&!stage.steady){
      // Opening shot: glide from the scenery down to the playing view.
      const k=clamp(1-(s.left-.35)/3),e=k*k*(3-2*k),side=s.round%2?1:-1
      eye.lerp(new THREE.Vector3(side*13,6.5,16),1-e);look.lerp(new THREE.Vector3(-side*3,2.4,-7),1-e)
    }
    const a=this.snap?1:near(s.phase==='intro'?9:6.5,dt);this.eye.lerp(eye,a);this.look.lerp(look,a);this.snap=false
    const c=stage.camera;c.position.copy(this.eye);c.lookAt(this.look);this.fov=mix(this.fov,lens,a);c.fov=this.fov;c.updateProjectionMatrix();stage.focus.set(0,0,0)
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
