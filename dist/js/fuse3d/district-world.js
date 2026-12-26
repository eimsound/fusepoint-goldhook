// Renderer for the nine imported maps. The scenery carries its own baked light,
// the lamps here are for players and weapons only.
import * as T from '../../vendor/three.js'
import {district} from '../fuse-terrain.js'
import {createShared} from './surface.js'
import {signTexture} from './signs.js'
import {pickTier} from './engine.js'
import {FrameBudget,SCALES} from '../kit/frame-budget.js'
import {pixelRatio} from '../kit/pixel.js'
import {decorate,dress,cull} from './district-art.js'

export class DistrictWorld{
  constructor(canvas,{map,quality}){
    this.t=district(map)
    if(!this.t)throw Error('地图还没有读完')
    const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance',stencil:false})
    if(!gl)throw Error('WebGL 2 unavailable')
    // Reused canvases can inherit the previous renderer's 2D texture state.
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
    const r=this.renderer=new T.WebGLRenderer({canvas,context:gl})
    const pick=pickTier()
    this.tier=pick.fixed||!['low','medium','high'].includes(quality)?pick.tier:quality
    this.fixed=pick.fixed||['low','medium','high'].includes(quality)
    this.look={lean:this.tier!=='high',cast:false,rain:0}
    r.autoClear=false;r.info.autoReset=false;r.toneMapping=T.ACESFilmicToneMapping
    r.debug.checkShaderErrors=!!globalThis.location?.search?.includes('debug')
    this.junk=[];this.canvas=canvas;this.scale=1;this.budget=new FrameBudget();this.targetHz=60;this.load=0
    const scene=this.scene=new T.Scene()
    scene.background=new T.Color(0xa9bccb)
    this.gun=new T.Scene()
    this.camera=new T.PerspectiveCamera(65,1,.05,700)
    this.camera.layers.enable(1);this.camera.layers.enable(3)
    this.gunCamera=new T.PerspectiveCamera(50,1,.02,12)
    this.lamps=[];this.signs=this.keep(signTexture())
    this.shared={...createShared(),mapId:{value:map}}
    const sun=new T.DirectionalLight(0xffedce,2.2)
    sun.position.set(5,8,3);scene.add(sun,new T.HemisphereLight(0xfffbf3,0xcebbad,1.8))
    this.gun.add(sun.clone(),new T.HemisphereLight(0xfff9ed,0xb7bed7,2.05))
    this.ground={u:{uPlant:{value:[new T.Vector4(),new T.Vector4()]}}}
    this.ready=decorate(this).catch(error=>{
      if(this.disposed)return
      this.missing=true
      console.warn('地图画面未加载',error)
    })
  }
  keep(o){if(o)this.junk.push(o);return o}
  size(w,h,force){
    if(!w||!h||!force&&this.w===w&&this.h===h)return
    this.w=w;this.h=h
    const d=pixelRatio(this.canvas,w,h,this.tier,this.scale)
    this.renderer.setSize(Math.round(w*d),Math.round(h*d),false)
  }
  watch(dt){
    const budget=this.budget??=new FrameBudget()
    const load=budget.sample(dt,!this.fixed);this.targetHz=budget.hz
    if(this.load===load)return
    this.load=load
    // Imported scenery has no secondary reflection pass to remove.
    const scale=SCALES[Math.min(load+1,SCALES.length-1)]
    if(this.scale!==scale){this.scale=scale;this.size(this.w,this.h,true)}
  }
  get pixels(){return this.canvas.height}
  render(dt,{gun=true,raid}={}){
    const r=this.renderer
    dress(this,raid,dt);cull(this,this.camera.position)
    // Hand the graphics card everything once, while the shop still covers the view.
    // Block by block it would stutter whenever a new corner comes into sight.
    const first=this.loaded&&!this.warm;if(first)for(const o of this.blocks){o.visible=true;o.frustumCulled=false}
    r.info.reset();this.shared.uTime.value+=dt;this.watch(dt)
    r.clear();r.render(this.scene,this.camera)
    if(first){this.warm=true;for(const o of this.blocks)o.frustumCulled=true}
    if(gun){r.clearDepth();r.render(this.gun,this.gunCamera)}
    this.stats??={}
    this.stats.calls=r.info.render.calls;this.stats.triangles=r.info.render.triangles
    this.painted=(this.painted||0)+1
  }
  dispose(){
    this.disposed=true
    for(const o of this.junk)o?.dispose()
    this.renderer.dispose()
  }
}
