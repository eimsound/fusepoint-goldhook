import * as THREE from '../../vendor/three.js'
import {Stage,release} from '../kit/engine.js'
import {Hero} from '../kit/character.js'
import {lightHero} from '../play/portrait.js'
import {Fx} from '../kit/fx.js'
import {Telegraphs} from '../play/telegraph.js'
import {PlayerFocus} from '../play/focus.js'
import {SETS} from './direction.js'
import {ROOF} from './games/volley.js'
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

// World contacts only. A vote, a face-down card, a call or a held
// button is acknowledged by the prop itself, never by a generic firework.
const particles={point:'gold',stamp:'gold',gate:'gold',serve:'gold',pass:'star',join:'spark',repair:'star',save:'star',
  spill:'dust',splash:'splash',bounce:'spark',smash:'star',splat:'dust',bump:'dust',clink:'spark',light:'gold',build:'dust',leap:'dust'}

export class GatheringView{
  constructor(canvas,overlay,quality,id){
    this.stage=new Stage(canvas,{quality,mood:SETS[id].mood});this.stage.camera.near=.5
    this.fx=new Fx(this.stage.scene,this.stage)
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
    this.back=new Props(this.root)
    scenery(id,this.back)
    this.land=surface(id,stage,this.back)
    this.root.add(this.land.mesh)
    this.back.freeze(config.sky)
    this.props=new Props(this.root,config.mood.sunAt)
    this.marks=new Marks(this.root,180,id==='volley'?ROOF.slope:0)
    this.cues=new Telegraphs(this.root,96,id==='volley'?ROOF:null)
    this.sheets=new Sheets(this.root)
    this.prop=this.props.put.bind(this.props);this.pad=this.marks.put.bind(this.marks)
    this.sheet=this.sheets.put.bind(this.sheets);this.tag=this.layer.label.bind(this.layer)
    this.glow=this.props.glow.bind(this.props);this.rod=this.props.rod.bind(this.props)
    this.shade=this.props.shadow.bind(this.props)
    this.snap=true;this.part=0;this.cache={};this.lag=0;this.stage.fresh=true
  }
  clear(){
    this.fx.clear();this.playerFocus.reset()
    for(const h of this.actors.values())h.dispose()
    this.actors.clear()
    for(const h of this.extras.values())h.dispose()
    this.extras.clear()
    if(this.root){release(this.root);this.sheets.reset()}
    this.layer.clear(true)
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
    const n=steps||(dash?Math.ceil(distance(a,b)*3.4):arch?Math.min(14,Math.ceil(14*Math.sqrt(Math.abs(arch)))):1)
    const q=this.linkFrom??={},t=this.linkTo??={}
    q.x=a.x;q.y=a.y??y;q.z=a.z
    for(let i=1;i<=n;i++){
      const k=i/n
      t.x=mix(a.x,b.x,k);t.z=mix(a.z,b.z,k)
      t.y=mix(a.y??y,b.y??y,k)+(arch?arch*Math.sin(k*Math.PI):0)
      if(!dash||i%2)this.rod(q,t,width,color,light)
      q.x=t.x;q.y=t.y;q.z=t.z
    }
  }
  goal(q,label,color=AMBER,opts={}){
    const {height=.76,r=1,...o}=opts
    this.pad(q,r,color,{y:.071,fill:.12,dash:12,thick:.047})
    this.tag(high(q,height),label,{bg:color,fg:PANEL,priority:6,edge:true,...o})
  }
  event(e,s,p){
    if(!this.s||this.s.part!==s.part||s.watching!==this.watching||e.t<s.t-s.time-1e-6||s.t-e.t>.22)return
    if(e.who>=0&&s.players[e.who]?.hidden)return
    const own=e.who===p.i,kind=particles[e.type]
    if(!kind||!own&&Math.hypot(e.x-p.x,e.z-p.z)>5.4)return
    if(!own&&s.t<this.nextNearby)return
    if(!own)this.nextNearby=s.t+.18
    const y=e.type==='light'||e.type==='bounce'?1.17:e.type==='spill'||e.type==='bump'?.19:.61
    this.fx.burst(kind,e.x*(this.layout?.x||1),y,e.z,own?.66:.41)
    if(own&&['clink','bump','smash'].includes(e.type))this.stage.kick(.15)
  }
  render(s,p,dt,opt){
    const stage=this.stage
    if(s.mode!==this.mode)this.open(s.mode)
    const bow=s.phase==='recap'&&['lamps','windows','snowball'].includes(s.mode)
    const switchLane=s.watching!==this.watching
    if(switchLane||bow&&this.s?.phase!=='recap')this.snap=true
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
    this.cut=s.part!==this.part||switchLane
    if(this.cut){this.part=s.part;this.cache={};this.nextNearby=0;this.fx.clear();this.cues.clear()}
    this.tall=stage.w/stage.h<.85
    stage.steady=opt.steady;this.fx.inPlay=stage.inPlay=s.phase==='play'
    this.layer.begin(opt.touch,opt.bounds);this.props.begin();this.marks.begin();this.sheets.begin()
    this.land.sec.value=this.t
    if(s.mode==='boat')this.land.bank.value=this.f.x
    this.cues.begin(this.layout.x)
    cast(this,dt)
    this.def(this,dt)
    animate(this,dt)
    if(s.phase==='play'&&!this.groupPhoto)this.cues.end(dt)
    else this.cues.clear()
    this.props.end();this.marks.end()
    moveCamera(this,dt)
    this.back.cull(stage.camera)
    this.fx.update(dt,stage.h*stage.renderer.getPixelRatio())
    // Compile with the set, then let the driver see the hidden geometry
    // once before the guide changes roles or the ferry reaches a wave.
    if(!this.land.primed){
      const extra=this.land.haze||this.land.breaker
      this.land.primed=!extra||extra.visible||stage.primeHidden([extra])
    }
    const hero=this.actors.get(p.id)
    const focus=!this.groupPhoto&&s.watching==null&&hero?.group.visible?this.playerFocus:null
    stage.render(dt,null,focus)
    if(stage.hold>performance.now()){this.layer.clear();return}
    if(focus)focus.draw(s.mode,{...p,size:hero.at.size},hero,{label:false})
    if(s.phase==='play')this.layer.draw(this)
    else this.layer.clear()
  }
}
