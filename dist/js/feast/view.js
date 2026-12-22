// Shared scene for all five acts: relatives, goods, rockets and the camera. The
// active act view adds scenery and act-specific actors.
import * as THREE from '../../vendor/three.js'
import {Stage,release} from '../kit/engine.js'
import {Hero} from '../kit/character.js'
import {goods,rocket} from '../kit/props.js'
import {Fx} from '../kit/fx.js'
import Market from './views/market.js'
import Dumpling from './views/dumpling.js'
import Rush from './views/rush.js'
import Dance from './views/dance.js'
import Nian from './views/nian.js'
const VIEWS={market:Market,dumpling:Dumpling,rush:Rush,dance:Dance,nian:Nian}
const BURST={slam:['star',1.2],poke:['spark',1],pop:['spark',.6],dash:['dust',1],land:['dust',1.2],jump:['dust',.6],bonk:['star',.8],clash:['boom',.8],pick:['gold',.6],spill:['gold',1.2],boom:['boom',1.4]}
const mix=(a,b,f)=>a+(b-a)*f
export class FeastView{
  constructor(canvas,quality){
    this.stage=new Stage(canvas,{quality});this.fx=new Fx(this.stage.scene)
    this.heroes=new Map();this.items=new Map();this.shots=new Map();this.first=false;this.levelId=-1
    this.eye=new THREE.Vector3(0,12,12);this.look=new THREE.Vector3()
  }
  setLevel(s){
    if(this.levelId===s.levelId||!s.level)return
    this.levelId=s.levelId;this.act?.dispose();this.sweep()
    this.act=new VIEWS[s.actId]({stage:this.stage,level:s.level,quality:this.stage.quality,fx:this.fx,view:this})
    this.snap=true
  }
  sweep(){
    for(const map of [this.heroes,this.items,this.shots]){for(const o of map.values())o.dispose?o.dispose():release(o);map.clear()}
    this.fx.clear()
  }
  event(e,me){
    const b=BURST[e.type];if(b)this.fx.burst(b[0],e.x,e.y+(e.type==='pick'?.4:0),e.z,b[1])
    if(e.pid===me){if(e.type==='slam')this.stage.kick(.75);if(e.type==='poke'||e.type==='bonk')this.stage.kick(.35)}
    this.act?.event?.(e,me)
  }
  sync(map,list,make,place){
    const seen=new Set()
    for(const o of list){seen.add(o.id);let m=map.get(o.id);if(!m){m=make(o);map.set(o.id,m);this.stage.scene.add(m)}place(m,o)}
    for(const [id,m] of map)if(!seen.has(id)){release(m);map.delete(id)}
  }
  render(s,me,dt,cam){
    this.setLevel(s);const t=this.stage.clock,near=1-Math.exp(-dt*17)
    const self=s.players.find(p=>p.id===me)||s.players[0],seen=new Set()
    for(const p of s.players){
      seen.add(p.id);let h=this.heroes.get(p.id)
      if(!h){h=new Hero(p.skin,{ring:p.id===me?'#ffd45c':null});h.at={...p};h.pile=[];this.heroes.set(p.id,h);this.stage.scene.add(h.group)}
      const far=Math.hypot(p.x-h.at.x,p.z-h.at.z)>5
      h.at={...p,x:far?p.x:mix(h.at.x,p.x+p.vx*.05,near),y:far?p.y:mix(h.at.y,p.y,near*1.3>1?1:near*1.3),z:far?p.z:mix(h.at.z,p.z+p.vz*.05,near),
        a:h.at.a+Math.atan2(Math.sin(p.a-h.at.a),Math.cos(p.a-h.at.a))*near}
      h.update(h.at,dt,t);this.pile(h,p,t)
      if(p.id===me&&this.first&&!(p.tumble>0))h.group.visible=false
    }
    for(const [id,h] of this.heroes)if(!seen.has(id)){h.dispose();this.heroes.delete(id)}
    this.sync(this.items,s.items,o=>this.goods(o.kind),(m,o)=>{m.position.set(o.x,o.y+Math.sin(t*3+o.id)*.05+.05,o.z);m.rotation.y=t+o.id})
    this.sync(this.shots,s.shots,()=>rocket(),(m,o)=>{m.position.set(o.x,o.y,o.z);m.rotation.y=-o.a})
    this.act?.update(s,me,dt)
    this.camera(this.heroes.get(self.id)?.at||self,dt,cam)
    this.fx.update(dt,this.stage.h*this.stage.renderer.getPixelRatio())
    this.stage.render(dt)
  }
  // An act may supply its own goods, for example to draw them instanced.
  goods(kind){return this.act?.goods?.(kind)||goods(kind)}
  // The tower leans further the more it sways: a warning players can read.
  pile(h,p,t){
    while(h.pile.length>p.stack.length)release(h.pile.pop())
    for(let i=h.pile.length;i<p.stack.length;i++){const g=this.goods(p.stack[i]);h.pile.push(g);h.group.add(g)}
    const w=p.sway||0
    h.pile.forEach((g,i)=>{const k=(i+1)*.055;g.position.set(Math.sin(t*7)*w*k*i,1.72+i*.3,Math.cos(t*5.7)*w*k*i);g.rotation.set(Math.cos(t*5.7)*w*.16,i*.7,Math.sin(t*7)*w*.16)})
  }
  camera(p,dt,{yaw,pitch}){
    const c=this.stage.camera,custom=this.act?.camera?.(p,{yaw,pitch})
    const portrait=this.stage.w<this.stage.h
    if(custom){this.eye.lerp(custom.eye,this.snap?1:1-Math.exp(-dt*7));this.look.lerp(custom.look,this.snap?1:1-Math.exp(-dt*9))}
    else if(this.first){
      this.eye.set(p.x,p.y+1.45*(p.size||1),p.z);this.look.set(p.x+Math.cos(yaw)*10,p.y+1.45-(pitch-.42)*9,p.z+Math.sin(yaw)*10)
    }else{
      const d=portrait?10.5:8.2,h=Math.sin(pitch)*d+1.6,r=Math.cos(pitch)*d
      const eye=new THREE.Vector3(p.x-Math.cos(yaw)*r,p.y+h,p.z-Math.sin(yaw)*r),look=new THREE.Vector3(p.x+Math.cos(yaw)*1.6,p.y+1.3,p.z+Math.sin(yaw)*1.6)
      this.eye.lerp(eye,this.snap?1:1-Math.exp(-dt*14));this.look.lerp(look,this.snap?1:1-Math.exp(-dt*18))
    }
    this.snap=false;c.position.copy(this.eye);c.lookAt(this.look);c.fov=custom?.fov||(portrait?68:58)+(p.dash>0?7:0);c.updateProjectionMatrix()
    this.stage.focus.set(p.x,0,p.z)
  }
}
