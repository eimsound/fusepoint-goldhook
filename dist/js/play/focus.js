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
uniform float composite,quality;
uniform vec2 pixel,texel;
uniform vec4 bounds,crop;
varying vec2 vUv;
const vec3 Y=vec3(.2126,.7152,.0722);
// Four neighbouring texels provide both the edge direction and its range.
// Blend across isolated stair steps, leaving graphic markings and type intact.
vec3 scene(vec2 uv){
  vec3 src=texture2D(picture,uv).rgb;
  if(quality<.5)return src;
  vec2 a=texel*.72,b=vec2(a.x,-a.y);
  vec3 nw=texture2D(picture,uv-b).rgb,ne=texture2D(picture,uv+a).rgb;
  vec3 sw=texture2D(picture,uv-a).rgb,se=texture2D(picture,uv+b).rgb;
  vec4 l=vec4(dot(nw,Y),dot(ne,Y),dot(sw,Y),dot(se,Y));
  vec2 g=vec2(l.y+l.w-l.x-l.z,l.x+l.y-l.z-l.w);
  float edge=dot(g,g);
  if(edge<.008)return src;
  vec2 axis=vec2(-g.y,g.x)*inversesqrt(edge)*texel*.83;
  vec3 along=(texture2D(picture,uv+axis).rgb+texture2D(picture,uv-axis).rgb)*.5;
  vec3 mean=(nw+ne+sw+se)*.25;
  // Subpixel wires retain their centre colour. A long straight edge has
  // almost no variation along its tangent.
  float keep=1.-smoothstep(.04,.24,abs(dot(along-mean,Y)));
  return mix(src,along,(.27+.30*keep)*smoothstep(.008,.19,edge));
}
float expand(vec2 uv,vec2 px){
  vec2 a=px*.77,b=vec2(a.x,-a.y);
  vec2 x=vec2(px.x,0.),y=vec2(0.,px.y);
  float crosshair=max(max(texture2D(mask,uv+x).a,texture2D(mask,uv-x).a),
                      max(texture2D(mask,uv+y).a,texture2D(mask,uv-y).a));
  return max(crosshair,max(max(texture2D(mask,uv+a).a,texture2D(mask,uv-a).a),
                           max(texture2D(mask,uv+b).a,texture2D(mask,uv-b).a)));
}
void main(){
  vec3 src=scene(vUv);
  float l=dot(src,Y);
  // Keep local contrast in the midtones. A blue-black toe and a soft
  // apricot shoulder separate snow, stone, red lacquer and candlelight.
  float shadow=1.-smoothstep(.09,.55,l),sun=smoothstep(.55,.95,l);
  vec3 world=mix(vec3(l),src,min(1.,grade.x+.085));
  world=(world-.43)*(grade.y+.073)+.43;
  world=world*(grade.z+.035)+vec3(.003,.014,.034)*shadow+vec3(.024,.007,-.011)*sun;
  vec2 d=(vUv-.5)*2.;
  vec2 delta=(vUv-bounds.xy)*vec2(min(1.8,pixel.y/pixel.x),1.);
  float wash=bounds.z<0.?0.:smoothstep(.052,.68,dot(delta,delta));
  world=mix(world,vec3(l)*vec3(.78,.87,.99),wash*.16);
  world*=1.-.145*wash-.047*smoothstep(.45,1.84,dot(d,d));
  if(all(lessThan(abs(vUv-bounds.xy),bounds.zw))){
    vec2 uv=(vUv-crop.xy)*crop.zw;
    vec2 px=pixel*crop.zw;
    vec4 portrait=texture2D(mask,uv);
    // A dark keyline survives on snow. A narrow warm upper edge catches
    // light over the shoulders; blue-green bounce links the feet to the pin.
    float cover=portrait.a,upper=smoothstep(.28,.72,uv.y);
    float rim=expand(uv,px*.98),ink=max(expand(uv,px*2.10),rim);
    vec3 glint=mix(vec3(.29,.83,.84),vec3(1.,.914,.72),upper);
    world=mix(world,vec3(.032,.064,.107),ink*.85);
    world=mix(world,glint,rim*(.68+.18*upper));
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
    this.eye=new THREE.PerspectiveCamera()
    this.eye.matrixAutoUpdate=this.eye.matrixWorldAutoUpdate=false
    this.uniforms={quality:{value:1},texel:{value:new THREE.Vector2()},crop:{value:new THREE.Vector4()},composite:{value:0},picture:{value:null},mask:{value:null},grade:{value:new THREE.Vector3()},pixel:{value:new THREE.Vector2()},bounds:{value:new THREE.Vector4()}}
    this.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
      uniforms:this.uniforms,vertexShader,fragmentShader,depthTest:false,depthWrite:false,toneMapped:false
    }))
    this.quad.frustumCulled=false
    this.planeCamera=new THREE.OrthographicCamera(-1,1,1,-1,0,1)
    this.scene=new THREE.Scene()
    this.scene.matrixWorldAutoUpdate=false
  }
  capture(r,scene,camera){
    const {x:w,y:h}=r.getDrawingBufferSize(this.size),prior=r.getRenderTarget()
    if(!this.surface){
      // Three r188 normally disables the display transform offscreen. Use
      // its display-target path (also used by XR) for the *same* programs,
      // fog and exposure as the canvas. Explicit RGBA8 stores the converted
      // bytes without a second automatic sRGB transfer on write or sample.
      this.surface=new THREE.WebGLRenderTarget(w,h,{internalFormat:'RGBA8',colorSpace:THREE.SRGBColorSpace})
      this.surface.isXRRenderTarget=true
      this.uniforms.picture.value=this.surface.texture
    }else this.surface.setSize(w,h)
    this.uniforms.texel.value.set(1/w,1/h)
    try{
      r.setRenderTarget(this.surface)
      r.render(scene,camera)
    }finally{r.setRenderTarget(prior)}
  }
  // Crop the live camera in clip space. A moving hero only changes uniforms,
  // not the WebGL allocation. A square portrait uses spare samples on small
  // costumes and the same subpixel alignment as the playfield.
  frameBody(pos,scale,size,giant){
    const {camera:c,h,quality,pressure}=this.stage,{x:w,y:H}=this.size
    const u=this.uniforms,eye=this.eye,q=this.coords.copy(pos)
    q.y+=giant?1.85:size*.96
    q.project(c)
    const zoom=quality==='low'||pressure>=2?1:2
    const radius=scale*(giant?5.4:1.86*size)+10
    const span=Math.ceil(radius*2*H/h)
    const limit=quality==='low'?320:quality==='medium'?512:704
    const cap=Math.min(limit,Math.max(128,Math.floor(Math.sqrt(w*H*.47)/64)*64))
    const side=Math.min(cap,Math.max(192,Math.ceil((span*zoom+24)/128)*128))
    // Drop an oversized allocation on a real tier or viewport change.
    // A single fluctuation in the projected size cannot shrink the texture.
    if(!this.target||side>this.target.width||this.target.width>cap||zoom<this.zoom&&side<this.target.width){
      if(this.target)this.target.setSize(side,side)
      else this.target=new THREE.WebGLRenderTarget(side,side,{depthBuffer:true})
      u.mask.value=this.target.texture
    }
    this.zoom=zoom
    const extent=Math.max(span,side/zoom)
    const x=Math.round((q.x*.5+.5)*w-extent*.5),y=Math.round((q.y*.5+.5)*H-extent*.5)
    const sx=w/extent,sy=H/extent
    u.crop.value.set(x/w,y/H,sx,sy)
    u.bounds.value.set((x+extent*.5)/w,(y+extent*.5)/H,.5/sx,.5/sy)
    eye.near=c.near;eye.far=c.far
    eye.matrixWorld.copy(c.matrixWorld);eye.matrixWorldInverse.copy(c.matrixWorldInverse)
    eye.projectionMatrix.set(sx,0,0,(w-2*x)/extent-1,0,sy,0,(H-2*y)/extent-1,0,0,1,0,0,0,0,1)
      .multiply(c.projectionMatrix)
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
    return eye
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
    if(!stage.painted||!this.surface||this.frame===stage.painted)return
    this.frame=stage.painted
    const u=this.uniforms,giant=beast?.group.visible
    const mesh=first?null:giant?beast.skin:ghost?.mesh||hero?.mesh
    const pos=giant?beast.group.position:hero?.group.position
    const visible=mesh&&pos&&(giant||ghost||hero.group.visible)
    u.grade.value.fromArray(GRADES[id])
    u.quality.value=stage.quality==='low'||stage.pressure>0?0:1
    u.pixel.value.set(1/w,1/h)
    u.bounds.value.set(0,0,-1,-1)
    const reset=r.info.autoReset,alpha=r.getClearAlpha?.()
    r.info.autoReset=false
    try{
      if(visible){
        const scale=h*c.projectionMatrix.elements[5]/(2*Math.max(1,-this.coords.copy(pos).applyMatrix4(c.matrixWorldInverse).z))
        const eye=this.frameBody(pos,scale,(p.size||1)*(hero?.visualScale||1),giant)
        // A bright dumpling or turret can cover an entire player. Reduce the
        // light leaking through their costume in those dense formations.
        u.composite.value=ghost||id==='dumpling'||id==='zone' ? .95 : .84
        this.copyBody(mesh,ghost?.matrix)
        // Depth testing keeps faces, hair, hats and hands in their true order.
        r.setClearAlpha?.(0)
        r.setRenderTarget(this.target);r.render(this.scene,eye)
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
    // A tall pile can visually line up with another shopper. Keep the tip
    // beside the carrier's head whatever the number of packages.
    const carrying=id==='market'&&!ghost&&p.stack?.length>0
    const size=(p.size||1)*visualScale
    q.y+=carrying?.98*size:ghost?1.97:id==='race'?2.65*visualScale:2.02*size+Math.min(2.8,(p.stack?.length||0)*.3*visualScale+(p.bag||0)*.15)
    q.project(camera)
    const x=(.5+.5*q.x)*w,y=(.5-.5*q.y)*h-8
    this.pin.hidden=q.z>1||!Number.isFinite(x+y)
    // Near the top HUD, keep the pointer beside the player's shoulder.
    const stacked=id==='nian'||id==='dumpling'
    const top=stacked?(h<500?136:152):id==='dance'?(h<500?137:193):h<500?76:w<600?104:106
    const side=carrying||y<top&&Math.abs(x-w*.5)<Math.min(240,w*.38)
    const offset=carrying?(x<110?1:-1)*Math.min(100,scale*.39*size+16):
      side?(x>w/2?-1:1)*Math.min(95,scale*.9+16):0
    const anchor=side?offset>0?'right':'left':'above'
    if(this.pin.dataset.side!==anchor)this.pin.dataset.side=anchor
    const transform='translate('+Math.round(Math.max(20,Math.min(w-20,x+offset)))+'px,'+Math.round(Math.max(side?top:42,Math.min(h-20,y)))+'px)'
    if(this.pin.style.transform!==transform)this.pin.style.transform=transform
  }
  reset(){
    this.pin?.remove();this.pin=null;this.source=this.body=null;this.scene.clear()
    this.surface?.dispose();this.target?.dispose();this.surface=this.target=null
    this.uniforms.picture.value=this.uniforms.mask.value=null
  }
  dispose(){this.reset();this.quad.geometry.dispose();this.quad.material.dispose()}
}
