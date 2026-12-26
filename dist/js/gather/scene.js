import * as THREE from '../../vendor/three.js'
import {Stage,release} from '../kit/engine.js'
import {Hero} from '../kit/character.js'
import {lightHero} from '../play/portrait.js'
import {Fx} from '../kit/fx.js'
import {PlayerFocus} from '../play/focus.js'
import {SETS} from './direction.js'
import {Props} from './views/workshop.js'
import {Marks} from './views/marks.js'
import {Sheets} from './views/sheets.js'
import {Overlay,AMBER,PANEL,high} from './views/overlay.js'
import {scenery} from './views/village.js'
import {surface} from './views/surface.js'
import {cast,animate} from './views/performers.js'
import {moveCamera,layout} from './views/camera.js'
import {VIEWS} from './views/index.js'
import {clamp,mix,distance} from './rules.js'

const particles={point:'gold',stamp:'gold',gate:'gold',serve:'gold',pass:'star',join:'spark',repair:'star',save:'star',pick:'gold',spill:'dust',step:'dust',
  splash:'dust',throw:'dust',bounce:'spark',smash:'star',splat:'smoke',bump:'dust',clink:'spark',light:'gold',build:'dust',leap:'dust',smoke:'smoke'}

export class GatheringView{
  constructor(canvas,overlay,quality,id){
    this.stage=new Stage(canvas,{quality,mood:SETS[id].mood});this.stage.camera.near=.5
    this.fx=new Fx(this.stage.scene)
    this.playerFocus=new PlayerFocus(this.stage);this.layer=new Overlay(overlay,this.stage)
    this.actors=new Map();this.extras=new Map();this.arm=new THREE.Vector3();this.look=new THREE.Vector3();this.to=new THREE.Vector3()
    this.ray=new THREE.Raycaster();this.ndc=new THREE.Vector2();this.floor=new THREE.Plane(new THREE.Vector3(0,1,0),0)
  }
  open(id){
    this.clear();this.mode=id
    const config=this.config=SETS[id],stage=this.stage
    if(config.mood!==stage.mood)stage.setMood(config.mood)
    this.root=new THREE.Group();stage.scene.add(this.root)
    this.def=VIEWS[id]
    this.land=surface(id,stage)
    this.root.add(this.land.mesh)
    this.back=new Props(this.root)
    this.props=new Props(this.root)
    this.marks=new Marks(this.root)
    this.sheets=new Sheets(this.root)
    this.prop=this.props.put.bind(this.props);this.pad=this.marks.put.bind(this.marks)
    this.sheet=this.sheets.put.bind(this.sheets);this.tag=this.layer.label.bind(this.layer)
    this.glow=this.props.glow.bind(this.props);this.rod=this.props.rod.bind(this.props)
    this.shade=this.props.shadow.bind(this.props)
    scenery(id,this.back)
    this.snap=true;this.part=0;this.cache={};this.lag=0;this.stage.fresh=true
  }
  clear(){
    this.fx.clear();this.playerFocus.reset()
    for(const h of this.actors.values())h.dispose()
    this.actors.clear()
    for(const h of this.extras.values())h.dispose()
    this.extras.clear()
    if(this.root){release(this.root);this.sheets.reset()}
    this.layer.c.clearRect(0,0,this.stage.w,this.stage.h)
    this.root=null;this.mode=null;this.s=null
  }
  ground(x,y,height=0){
    const {w,h,camera}=this.stage
    if(!w||!h)return
    this.ray.setFromCamera(this.ndc.set(x/w*2-1,1-2*y/h),camera)
    this.floor.constant=-height
    if(this.ray.ray.intersectPlane(this.floor,this.to))return {x:this.to.x/(this.layout?.x||1),z:this.to.z}
  }
  extra(key,skin){
    let h=this.extras.get(key)
    if(!h){
      h=new Hero(skin);this.extras.set(key,h);this.root.add(h.group)
      lightHero(h,this.stage,this.s.mode,false,{})
    }
    return h
  }
  at(p){return this.actors.get(typeof p==='number'?this.s.players[p]?.id:p.id)?.at}
  paint(f){this.layer.paint.push(f)}
  // A hanging cord, throw arc or inlaid route. Drawn in world coordinates.
  link(a,b,color=AMBER,{width=.035,y=.066,arch=0,dash=false,light=true,steps}={}){
    const n=steps||(dash?Math.ceil(distance(a,b)*3.4):arch?14:1)
    let q={x:a.x,y:a.y??y,z:a.z}
    for(let i=1;i<=n;i++){
      const k=i/n,t={x:mix(a.x,b.x,k),y:mix(a.y??y,b.y??y,k)+arch*Math.sin(k*Math.PI),z:mix(a.z,b.z,k)}
      if(!dash||i%2)this.rod(q,t,width,color,light)
      q=t
    }
  }
  goal(q,label,color=AMBER,opts={}){
    const {height=.76,r=1,...o}=opts
    this.pad(q,r,color,{y:.071,fill:.12,dash:12,thick:.047})
    this.tag(high(q,height),label,{bg:color,fg:PANEL,priority:6,edge:true,...o})
  }
  event(e){
    const kind=particles[e.type]
    if(!kind||!this.s)return
    if(e.who>=0&&this.s.players[e.who]?.hidden)return
    if(e.who!==this.p.i&&Math.hypot(e.x-this.p.x,e.z-this.p.z)>7)return
    this.fx.burst(kind,e.x*(this.layout?.x||1),.72,e.z,e.who===this.p.i?.75:.5)
    if(e.who===this.p.i&&['clink','bump','smash'].includes(e.type))this.stage.kick(.17)
  }
  render(s,p,dt,opt){
    const stage=this.stage
    if(s.mode!==this.mode)this.open(s.mode)
    const bow=s.phase==='recap'&&['lamps','windows','snowball'].includes(s.mode)
    if(s.watching!==this.watching||bow&&this.s?.phase!=='recap')this.snap=true
    this.groupPhoto=bow||s.mode==='album'&&s.time>=11.84
    this.watching=s.watching
    if(s.watching!=null)p=s.players.find(q=>q.pair===s.watching&&q.side===0)
    this.lag=clamp(opt.age??(s===this.s?this.lag+dt:0),0,.068)
    if(s.phase!=='play')this.lag=0
    this.s=s;this.dt=dt;this.f=s.field;this.p=p;this.t=stage.clock;this.now=s.time+this.lag
    this.touch=opt.touch;this.detail=opt.detail
    stage.resize()
    this.layout=layout(s,p,stage.w/stage.h)
    this.props.xScale=this.sheets.xScale=this.marks.xScale=this.layer.xScale=this.layout.x
    this.land.mesh.scale.x=this.layout.x
    this.back.root.scale.x=Math.max(.76,this.layout.x)
    this.cut=s.part!==this.part
    if(this.cut){this.part=s.part;this.cache={}}
    this.tall=stage.w/stage.h<.85
    stage.steady=opt.steady;this.fx.inPlay=stage.inPlay=s.phase==='play'
    this.layer.begin(opt.touch);this.props.begin();this.marks.begin();this.sheets.begin()
    this.land.sec.value=this.t
    cast(this,dt)
    this.def(this,dt)
    animate(this,dt)
    this.props.end();this.marks.end()
    moveCamera(this,dt)
    this.fx.update(dt,stage.h*stage.renderer.getPixelRatio())
    stage.render(dt)
    if(stage.hold>performance.now())return
    const hero=this.actors.get(p.id)
    if(!this.groupPhoto&&s.watching==null&&hero?.group.visible)this.playerFocus.draw(s.mode,{...p,size:hero.at.size},hero,{label:false})
    if(s.phase==='play')this.layer.draw(this)
  }
}
