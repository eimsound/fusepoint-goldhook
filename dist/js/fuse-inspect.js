// One turntable per battle. The armoury shares its meshes and metal shader
// with the player and world pickups. No extra render loop when the shop closes.
import * as T from '../vendor/three.js'
import {iron,fitGun,weaponModel} from './fuse3d/armory.js'
const limit=(x,a,b)=>Math.max(a,Math.min(x,b))
const moves={ArrowLeft:[-.25,0],ArrowRight:[.25,0],ArrowUp:[0,-.2],ArrowDown:[0,.2]}
const inert=new T.BufferGeometry()

export class Showcase{
  constructor(){
    const el=this.canvas=document.createElement('canvas')
    this.gl=new T.WebGLRenderer({canvas:el,antialias:true,alpha:true,powerPreference:'low-power'})
    this.gl.setClearColor(0,0)
    this.material=iron()
    this.world=new T.Scene()
    this.turn=new T.Group()
    this.rack=new T.Group()
    this.world.add(this.turn);this.turn.add(this.rack)
    this.parts=Array.from({length:3},()=>new T.Mesh(inert,this.material))
    this.rack.add(...this.parts)
    this.camera=new T.OrthographicCamera(-1,1,1,-1,.01,24)
    this.camera.position.z=8
    el.tabIndex=0
    el.setAttribute('aria-label','拖动或使用方向键旋转，滚轮缩放，双击复位')
    el.addEventListener('pointerdown',e=>{
      if(e.button!==0||this.drag)return
      this.drag={x:e.clientX,y:e.clientY,id:e.pointerId}
      el.setPointerCapture(e.pointerId)
      el.focus({preventScroll:true})
    })
    el.addEventListener('pointermove',e=>{
      const q=this.drag
      if(q?.id!==e.pointerId)return
      this.rotate((e.clientX-q.x)*.012,(e.clientY-q.y)*.012)
      q.x=e.clientX;q.y=e.clientY
    })
    el.addEventListener('lostpointercapture',()=>{this.drag=null})
    el.addEventListener('wheel',e=>{e.preventDefault();this.zoom=limit(this.zoom*Math.exp(-e.deltaY*.002),.75,2.7);this.refresh()},{passive:false})
    el.addEventListener('dblclick',()=>this.home())
    el.addEventListener('keydown',e=>{
      if(Object.hasOwn(moves,e.key)){e.preventDefault();this.rotate(...moves[e.key])}
      if(e.key==='Home'){e.preventDefault();this.home()}
    })
    this.observer=new ResizeObserver(()=>this.refresh())
  }
  home(){
    this.yaw=-.39;this.tilt=.19;this.zoom=1;this.exploded=false
    this.refresh()
  }
  rotate(x,y){
    this.yaw+=x;this.tilt=limit(this.tilt+y,-1.38,1.38);this.refresh()
  }
  attach(frame,id){
    const model=weaponModel(id)
    if(!model||!frame)return
    if(this.id!==id){
      this.id=id
      fitGun(model,...this.parts)
      this.measure()
      this.home()
    }
    if(this.canvas.parentElement!==frame){
      this.observer.disconnect()
      frame.prepend(this.canvas)
      this.observer.observe(frame)
    }
    this.refresh()
  }
  measure(){
    const bounds=new T.Box3()
    for(const part of this.parts){
      part.position.set(0,0,0)
      if(!part.visible)continue
      part.geometry.computeBoundingBox()
      bounds.union(part.geometry.boundingBox)
    }
    bounds.getCenter(this.rack.position).negate()
    this.size=bounds.getSize(new T.Vector3())
    this.wide=this.size.x>1.9*this.size.y
  }
  refresh(){
    cancelAnimationFrame(this.frame)
    this.frame=requestAnimationFrame(()=>this.draw())
  }
  draw(){
    const el=this.canvas,frame=el.parentElement
    if(!frame?.isConnected||!frame.clientWidth||!frame.clientHeight)return
    const w=frame.clientWidth,h=frame.clientHeight,d=Math.min(devicePixelRatio||1,2)
    if(el.width!==Math.round(w*d)||el.height!==Math.round(h*d))this.gl.setSize(Math.round(w*d),Math.round(h*d),false)
    const [body,mag,bolt]=this.parts
    const show=frame.querySelector('[data-look=parts]')
    if(show){show.hidden=!mag.visible&&!bolt.visible;show.setAttribute('aria-pressed',String(this.exploded))}
    const open=this.exploded?1:0
    const ht=this.size.y
    mag.position.y=-open*ht*.43;bolt.position.y=open*ht*.38
    this.rack.position.y=-(body.geometry.boundingBox.max.y+body.geometry.boundingBox.min.y)/2
    if(mag.visible)this.rack.position.y=-(Math.min(mag.geometry.boundingBox.min.y,body.geometry.boundingBox.min.y)+body.geometry.boundingBox.max.y)/2
    this.turn.rotation.set(this.tilt,this.yaw,this.wide?.085:-.05,'ZXY')
    const s=this.size,aspect=w/h
    // The diagonal of the depth plane still fits when the user rotates 90°.
    const half=Math.max(Math.hypot(s.x,s.z)/aspect*1.14,(ht*(1+open*.72)+(this.wide?.084:.05)*s.x)*1.28)*.5/this.zoom
    Object.assign(this.camera,{left:-half*aspect,right:half*aspect,top:half,bottom:-half})
    this.camera.updateProjectionMatrix()
    this.gl.render(this.world,this.camera)
  }
  dispose(){
    cancelAnimationFrame(this.frame);this.observer.disconnect()
    this.material.dispose();this.gl.dispose();this.canvas.remove()
  }
}
export function inspect(b,id){
  const frame=document.getElementById('turntable')
  if(!frame||b.table===false)return
  try{
    b.table??=new Showcase()
    b.table.attach(frame,id)
    frame.classList.add('live')
    frame.onclick=e=>{
      const op=e.target.closest('[data-look]')?.dataset.look,t=b.table
      if(op==='parts'){t.exploded=!t.exploded;t.refresh()}
      if(op==='reset')t.home()
      if(op==='zoom'){t.zoom=t.zoom>1.1?1:1.65;t.refresh()}
    }
  }catch(err){
    console.warn('武器预览暂用侧视图',err)
    b.table?.dispose();b.table=false
  }
}
export function closeShowcase(b){
  if(b.table)b.table.dispose()
  b.table=null
}
