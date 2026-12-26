// Shared scene for all five acts: relatives, goods, rockets and the camera. The
// active act view adds scenery and act-specific actors.
import * as THREE from '../../vendor/three.js'
import {Stage,release} from '../kit/engine.js'
import {lightHero} from '../play/portrait.js'
import {Hero} from '../kit/character.js'
import {goods,rocket} from '../kit/props.js'
import {PlayerFocus} from '../play/focus.js'
import {Fx} from '../kit/fx.js'
import {Telegraphs} from '../play/telegraph.js'
import Market from './views/market.js'
import Dumpling from './views/dumpling.js'
import Rush from './views/rush.js'
import Dance from './views/dance.js'
import Nian from './views/nian.js'
const VIEWS={market:Market,dumpling:Dumpling,rush:Rush,dance:Dance,nian:Nian}
const BURST={slam:['star',1.2],poke:['spark',1],pop:['spark',.6],dash:['dust',1],land:['dust',1.2],jump:['dust',.6],bonk:['star',.8],clash:['boom',.8],pick:['gold',.6],spill:['gold',1.2],boom:['boom',1.4]}
// Seconds that the victim and the attacker hang on contact.
const HANG={slam:[.075,.055],poke:[.035],bonk:[.045]}
const mix=(a,b,f)=>a+(b-a)*f

// Integrate between 30 Hz steps (15 Hz room snapshots). Correct only the error
// against the latest sample. No extra smoothing of a constant-speed dash, and
// never drift indefinitely if the next room snapshot is late.
export function follow(at,p,dt,age,local){
  const far=(p.x-at.x)**2+(p.z-at.z)**2>25||Math.abs(p.y-at.y)>4
  const f=far?1:1-Math.exp(-dt*(local?36:19)),step=age<.075?dt:0
  const next=at.source===p?at:{...p,source:p}
  const vy=p.ground?0:p.vy
  next.x=mix(at.x+p.vx*step,p.x+p.vx*age,f)
  next.z=mix(at.z+p.vz*step,p.z+p.vz*age,f)
  next.y=mix(at.y+vy*step,p.y+vy*age,f)
  next.a=at.a+Math.atan2(Math.sin(p.a-at.a),Math.cos(p.a-at.a))*f
  return next
}
export class FeastView{
  constructor(canvas,quality){
    this.stage=new Stage(canvas,{quality});this.fx=new Fx(this.stage.scene,this.stage)
    this.playerFocus=new PlayerFocus(this.stage)
    this.heroes=new Map();this.items=new Map();this.shots=new Map();this.first=false;this.levelId=-1
    this.eye=new THREE.Vector3(0,12,12);this.look=new THREE.Vector3();this.seen=new Set()
  }
  // Use the last rendered camera for pointer input. Project to the cook's
  // feet rather than aiming at a different object each time a model passes.
  ground({x,y},p){
    const {w,h,camera}=this.stage
    if(!w||!h)return
    this.ray??=new THREE.Raycaster();this.point??=new THREE.Vector3()
    this.floor??=new THREE.Plane(new THREE.Vector3(0,1,0))
    this.floor.constant=-Math.max(0,p.y||0)
    this.ray.setFromCamera({x:x/w*2-1,y:1-y/h*2},camera)
    if(!this.ray.ray.intersectPlane(this.floor,this.point)||Math.hypot(this.point.x-p.x,this.point.z-p.z)<.6)return
    return this.point
  }
  setLevel(s){
    if(this.levelId===s.levelId||!s.level)return
    this.clearLevel();this.levelId=s.levelId
    this.cues=new Telegraphs(this.stage.scene,96,VIEWS[s.actId].terrain?.(s.level))
    this.act=new VIEWS[s.actId]({stage:this.stage,level:s.level,quality:this.stage.quality,fx:this.fx,view:this,cues:this.cues})
    this.snap=true;this.stage.shake=0
    // Include the instanced rocket and its halo in the opening shader warmup.
    // Otherwise the first shot can block the render thread in the middle of play.
    this.preload=this.act.batchesShots?null:rocket()
  }
  clearLevel(){
    this.playerFocus?.reset();this.act?.dispose();this.act=null;this.levelId=-1;this.lastState=null
    this.sweep()
    this.cues?.dispose();this.cues=null
  }
  sweep(){
    for(const map of [this.heroes,this.items,this.shots]){for(const o of map.values())o.dispose?o.dispose():release(o);map.clear()}
    this.fx.clear();this.cues?.clear()
  }
  event(e,me,age=0){
    const b=BURST[e.type];if(b)this.fx.burst(b[0],e.x,e.y+(e.type==='pick'?.4:0),e.z,b[1])
    this.impact(e)
    if(e.pid===me){if(e.type==='slam')this.stage.kick(.75);if(e.type==='poke'||e.type==='bonk')this.stage.kick(.35)}
    this.act?.event?.(e,me,age)
  }
  // Riders are tied to a suitcase and the beast has its own slow motion.
  impact(e){
    const [hit,own]=HANG[e.type]||[];if(!hit||this.act instanceof Rush||this.act instanceof Nian)return
    const v=this.heroes.get(e.pid),a=this.heroes.get(e.by)
    if(v&&!(v.at?.ice>0))v.strike(hit,.05)
    // Only somebody within arm's reach feels it, not the thrower across the map.
    if(a&&own&&v&&Math.hypot(a.at.x-v.at.x,a.at.z-v.at.z)<4.8)a.strike(own)
  }
  sync(map,list,make,place){
    const seen=this.seen;seen.clear()
    for(const o of list){seen.add(o.id);let m=map.get(o.id);if(!m){m=make(o);map.set(o.id,m);this.stage.scene.add(m)}place(m,o)}
    for(const [id,m] of map)if(!seen.has(id)){release(m);map.delete(id)}
  }
  render(s,me,dt,cam){
    this.setLevel(s);if(!this.act||this.levelId!==s.levelId)return
    this.fx.inPlay=this.stage.inPlay=s.phase==='play'
    const t=this.stage.clock,self=s.players.find(p=>p.id===me)||s.players[0],seen=this.seen;seen.clear()
    this.age=cam.age??(this.lastState===s?Math.min(.075,this.age+dt):0);this.lastState=s
    for(const p of s.players){
      seen.add(p.id);let h=this.heroes.get(p.id)
      if(!h){h=new Hero(p.skin,{ring:p.id===me?'#71ffdd':null});h.at={...p,source:p};h.pile=[];this.heroes.set(p.id,h);this.stage.scene.add(h.group)}
      else h.at=follow(h.at,p,dt,this.age,p===self)
      lightHero(h,this.stage,s.actId,p===self,p,s.act?.step==='dark')
      h.update(h.at,dt,t);this.pile(h,p,t)
      if(p.id===me&&this.first&&!(p.tumble>0))h.group.visible=false
    }
    for(const [id,h] of this.heroes)if(!seen.has(id)){h.dispose();this.heroes.delete(id)}
    if(!this.act.batchesItems)this.sync(this.items,s.items,o=>this.goods(o.kind),(m,o)=>{m.position.set(o.x,o.y+Math.sin(t*3+o.id)*.05+.05,o.z);m.rotation.y=t+o.id})
    if(!this.act.batchesShots)this.sync(this.shots,s.shots,()=>rocket(),(m,o)=>{m.position.set(o.x,o.y,o.z);m.rotation.y=-o.a})
    this.cues?.begin()
    this.act?.update(s,me,dt)
    if(s.phase==='play')this.cues?.end(dt)
    else this.cues?.clear()
    this.camera(this.heroes.get(self.id)?.at||self,dt,cam)
    this.act.clip?.update(this.stage.camera)
    this.fx.update(dt,this.stage.h*this.stage.renderer.getPixelRatio())
    const focus=s.phase==='play'?this.playerFocus:null
    this.stage.render(dt,this.preload,focus);this.preload=null
    if(focus){
      const beast=s.act.beast===me?this.act.beast:null
      const ghost=self.down?this.act.localGhost:null
      focus.draw(s.actId,self,this.heroes.get(me),{beast,ghost,first:this.first&&!self.tumble})
    }else if(this.playerFocus?.pin)this.playerFocus.pin.hidden=true
  }
  // An act may supply its own goods, for example to draw them instanced.
  goods(kind){return this.act?.goods?.(kind)||goods(kind)}
  // The tower leans further the more it sways: a warning players can read.
  pile(h,p,t){
    while(h.pile.length>p.stack.length)release(h.pile.pop())
    for(let i=h.pile.length;i<p.stack.length;i++){const g=this.goods(p.stack[i]);h.pile.push(g);h.group.add(g)}
    if(!h.pile.length)return
    const w=p.sway||0,s=Math.sin(t*7)*w,c=Math.cos(t*5.7)*w
    for(let i=0;i<h.pile.length;i++){
      const g=h.pile[i],k=(i+1)*.055*i
      g.position.set(s*k,1.72+i*.3,c*k);g.rotation.set(c*.16,i*.7,s*.16)
    }
  }
  camera(p,dt,{yaw,pitch}){
    const c=this.stage.camera,custom=this.act?.camera?.(p,{yaw,pitch})
    const portrait=this.stage.w<this.stage.h
    if(custom){
      // Only scripted camera moves interpolate. A player-controlled camera
      // uses the latest yaw and pitch in this very frame.
      if(this.snap||custom.direct){this.eye.copy(custom.eye);this.look.copy(custom.look)}
      else{const f=1-Math.exp(-dt*8);this.eye.lerp(custom.eye,f);this.look.lerp(custom.look,f)}
    }
    else if(this.first){
      this.eye.set(p.x,p.y+1.45*(p.size||1),p.z)
      this.look.set(p.x+Math.cos(yaw),this.eye.y-Math.tan(pitch-.42),p.z+Math.sin(yaw))
    }else{
      const d=portrait?10.5:8.2,h=Math.sin(pitch)*d+1.6,r=Math.cos(pitch)*d
      this.eye.set(p.x-Math.cos(yaw)*r,p.y+h,p.z-Math.sin(yaw)*r)
      this.look.set(p.x+Math.cos(yaw)*1.6,p.y+1.3,p.z+Math.sin(yaw)*1.6)
    }
    this.snap=false;c.position.copy(this.eye);c.lookAt(this.look)
    const fov=custom?.fov||(portrait?68:58)
    if(c.fov!==fov){c.fov=fov;c.updateProjectionMatrix()}
    this.stage.focus.set(p.x,0,p.z)
  }
}
