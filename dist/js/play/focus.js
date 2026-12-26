// The original 3D draw keeps its colour space, tone mapping and depth tests.
// One depth-tested portrait of the local rig supplies its own colours when
// a tower, prop or another player crosses the line of sight.
// Only the festival arenas use this pass. No readPixels, CPU copies or
// per-player changes to the common costume shader.
import {GRADING} from '../gather/direction.js'
import * as THREE from '../../vendor/three.js'

// Saturation, contrast, exposure in display space. Let the costumes keep
// their own paint, and reserve the brightest values for the active player.
export const GRADES={
  ...GRADING,
  market:[.82,.97,.94],dumpling:[.78,.95,.91],rush:[.79,.98,.96],
  dance:[.81,1,.93],nian:[.82,.98,.91],
  loot:[.85,.98,.94],bomb:[.81,.98,.91],ball:[.93,.96,.96],
  boss:[.82,.98,.88],zone:[.81,.98,.91],race:[.84,.97,.93],rhythm:[.87,.98,.91]
}
const vertexShader=`varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`
const fragmentShader=`
uniform sampler2D picture,mask;
uniform vec3 grade;
uniform float composite;
uniform vec2 pixel;
uniform vec4 bounds;
varying vec2 vUv;
float silhouette(vec2 d){return texture2D(mask,vUv+d*pixel).a;}
float expand(float r){
  vec2 x=vec2(r,0.),y=x.yx,a=vec2(r*.707),b=vec2(a.x,-a.y);
  float crosshair=max(max(silhouette(x),silhouette(-x)),max(silhouette(y),silhouette(-y)));
  return max(crosshair,max(max(silhouette(a),silhouette(-a)),max(silhouette(b),silhouette(-b))));
}
void main(){
  vec3 src=texture2D(picture,vUv).rgb;
  float l=dot(src,vec3(.2126,.7152,.0722));
  vec3 world=(mix(vec3(l),src,grade.x)-.5)*grade.y+.5;
  world=world*grade.z+vec3(-.012,.003,.018)*(1.-l);
  vec2 d=(vUv-.5)*2.;
  // Soft falloff centred on the player rather than blackening all four
  // corners equally. Keep the trajectory and objective legible outside it.
  vec2 delta=(vUv-bounds.xy)*vec2(min(1.8,pixel.y/pixel.x),1.);
  float wash=bounds.z<0.?0.:smoothstep(.07,.69,dot(delta,delta));
  world=mix(world,vec3(l)*vec3(.80,.87,.96),wash*.22);
  world*=1.-.14*wash-.065*smoothstep(.42,1.84,dot(d,d));
  if(all(lessThan(abs(vUv-bounds.xy),bounds.zw))){
    vec4 portrait=texture2D(mask,vUv);
    float cover=portrait.a;
    float rim=expand(1.15),ink=max(expand(2.25),rim);
    world=mix(world,vec3(.036,.084,.12),ink*.80);
    world=mix(world,vec3(.41,1.,.865),rim*.72);
    // The play surface is already in display space. The offscreen portrait
    // is linear. Keep a hint of the occluder, including the player's gear.
    vec3 paint=sRGBTransferOETF(vec4(portrait.rgb/max(cover,.001),1.)).rgb;
    world=mix(world,mix(src,paint,composite),cover);
  }
  gl_FragColor=vec4(world,1.);
}`

export class PlayerFocus{
  constructor(stage){
    this.stage=stage
    this.coords=new THREE.Vector3()
    this.size=new THREE.Vector2()
    this.uniforms={composite:{value:0},picture:{value:null},mask:{value:null},grade:{value:new THREE.Vector3()},pixel:{value:new THREE.Vector2()},bounds:{value:new THREE.Vector4()}}
    this.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
      uniforms:this.uniforms,vertexShader,fragmentShader,depthTest:false,depthWrite:false,toneMapped:false
    }))
    this.quad.frustumCulled=false
    this.planeCamera=new THREE.OrthographicCamera(-1,1,1,-1,0,1)
    this.scene=new THREE.Scene()
    this.scene.matrixWorldAutoUpdate=false
  }
  resize(w,h){
    if(this.picture?.image.width===w&&this.picture.image.height===h)return
    this.picture?.dispose();this.target?.dispose()
    this.picture=new THREE.FramebufferTexture(w,h)
    this.target=new THREE.WebGLRenderTarget(w,h,{format:THREE.RGBAFormat,depthBuffer:true,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter})
    this.uniforms.picture.value=this.picture;this.uniforms.mask.value=this.target.texture
  }
  // Share the live skeleton and geometry. Never add to the gameplay scene or
  // dispose resources owned by the cast, giant or lantern batch.
  copyBody(mesh,matrix){
    const skin=!!mesh.isSkinnedMesh
    if(this.source!==mesh){
      this.scene.clear();this.source=mesh
      this.body=skin?new THREE.SkinnedMesh(mesh.geometry,mesh.material):new THREE.Mesh(mesh.geometry,mesh.material)
      this.body.frustumCulled=false
      this.scene.add(this.body)
    }
    const b=this.body
    b.matrixWorld.copy(matrix||mesh.matrixWorld)
    if(skin){
      b.skeleton=mesh.skeleton
      b.bindMatrix.copy(mesh.bindMatrix);b.bindMatrixInverse.copy(mesh.bindMatrixInverse)
    }
  }
  draw(id,p,hero,{beast,ghost,first=false,label=true}={}){
    const stage=this.stage,{renderer:r,camera:c,w,h}=stage
    if(!stage.painted||this.frame===stage.painted)return
    this.frame=stage.painted
    r.getDrawingBufferSize(this.size)
    this.resize(this.size.x,this.size.y)
    const u=this.uniforms,giant=beast?.group.visible
    const mesh=first?null:giant?beast.skin:ghost?.mesh||hero?.mesh
    const pos=giant?beast.group.position:hero?.group.position
    const visible=mesh&&pos&&(giant||ghost||hero.group.visible)
    u.grade.value.fromArray(GRADES[id])
    u.pixel.value.set(1/w,1/h)
    u.bounds.value.set(0,0,-1,-1)
    const reset=r.info.autoReset,alpha=r.getClearAlpha?.()
    r.info.autoReset=false
    try{
      r.copyFramebufferToTexture(this.picture)
      if(visible){
        const q=this.coords.copy(pos).project(c)
        const scale=h/(2*Math.tan(c.fov*Math.PI/360)*Math.max(1,c.position.distanceTo(pos)))
        const reach=scale*(giant?10:3.8*(p.size||1))+16
        u.bounds.value.set(q.x*.5+.5,q.y*.5+.5,reach/w,reach/h)
        // A bright dumpling or turret can cover an entire player. Reduce the
        // light leaking through their costume in those dense formations.
        u.composite.value=ghost||id==='dumpling'||id==='zone' ? .95 : .84
        this.copyBody(mesh,ghost?.matrix)
        // Depth testing keeps faces, hair, hats and hands in their true order.
        r.setClearAlpha?.(0)
        r.setRenderTarget(this.target);r.render(this.scene,c)
        r.setRenderTarget(null)
        // The single giant has a dedicated health bar labelled 年兽 · 我.
        // A second tag on the model would cover its face during a roar.
        if(label&&!giant)this.locate(p,pos,scale,!!ghost,id,hero.visualScale||1)
        else if(this.pin)this.pin.hidden=true
      }else if(this.pin)this.pin.hidden=true
      r.render(this.quad,this.planeCamera)
    }finally{
      if(visible&&alpha!=null)r.setClearAlpha(alpha)
      r.info.autoReset=reset
      if(r.getRenderTarget()===this.target)r.setRenderTarget(null)
    }
  }
  locate(p,pos,scale,ghost,id,visualScale){
    if(!this.pin?.isConnected){
      this.pin=document.createElement('div');this.pin.className='localPlayer';this.pin.textContent='我'
      this.pin.setAttribute('aria-hidden','true')
      document.getElementById('hud').append(this.pin)
    }
    const {w,h,camera}=this.stage
    const q=this.coords.copy(pos)
    q.y+=ghost?1.97:id==='race'?2.65*visualScale:2.02*(p.size||1)*visualScale+Math.min(2.8,(p.stack?.length||0)*.3*visualScale+(p.bag||0)*.15)
    q.project(camera)
    const x=(.5+.5*q.x)*w,y=(.5-.5*q.y)*h-8
    this.pin.hidden=q.z>1||!Number.isFinite(x+y)
    // Near the top HUD, keep the pointer beside the player's shoulder.
    const stacked=id==='nian'||id==='dumpling'
    const top=stacked?(h<500?136:152):id==='dance'?(h<500?137:193):h<500?76:w<600?104:106
    const side=y<top&&Math.abs(x-w*.5)<Math.min(240,w*.38)
    const offset=side?(x>w/2?-1:1)*Math.min(95,scale*.9+16):0
    const anchor=side?offset>0?'right':'left':'above'
    if(this.pin.dataset.side!==anchor)this.pin.dataset.side=anchor
    this.pin.style.transform='translate('+Math.round(Math.max(20,Math.min(w-20,x+offset)))+'px,'+Math.round(Math.max(side?top:42,Math.min(h-20,y)))+'px)'
  }
  reset(){
    this.pin?.remove();this.pin=null;this.source=this.body=null;this.scene.clear()
    this.picture?.dispose();this.target?.dispose();this.picture=this.target=null
    this.uniforms.picture.value=this.uniforms.mask.value=null
  }
  dispose(){this.reset();this.quad.geometry.dispose();this.quad.material.dispose()}
}
