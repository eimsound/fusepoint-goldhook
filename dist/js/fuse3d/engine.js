// Renderer for the harbour: baked surfaces, planar puddle reflections, one sun
// shadow, a separate weapon pass and a small bloom chain. Steps down when slow.
import * as THREE from '../../vendor/three.js'
import {districts} from '../kit/town.js'
import {FrameBudget,SCALES} from '../kit/frame-budget.js'
import {pixelRatio} from '../kit/pixel.js'
import {createShared,built,bake,Press} from './surface.js'
import {signTexture} from './signs.js'
import {SIZE,yard} from './yard.js'
import {createGround,Mirror} from './ground.js'
import {skyline,createSky,createSea,createFireworks,probe} from './skyline.js'

const {min,max,round}=Math
const FULL='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
const TIERS=['low','medium','high']
const LOOKS={
  high:{mirror:.34,shadow:1024,bloom:true,msaa:0,rain:1,lean:false,cast:true},
  medium:{mirror:.26,shadow:512,bloom:false,msaa:0,rain:.6,lean:true,cast:false},
  low:{mirror:0,shadow:0,bloom:false,msaa:0,rain:.35,lean:true}
}
export function pickTier(){
  const q=new URLSearchParams(globalThis.location?.search||'').get('q');if(TIERS.includes(q))return {tier:q,fixed:true}
  const nav=globalThis.navigator||{},touch=globalThis.matchMedia?.('(pointer:coarse)').matches,cores=nav.hardwareConcurrency||4,mem=nav.deviceMemory||8
  return {tier:touch?(cores<6||mem<4?'low':'medium'):cores<4?'medium':'high',fixed:false}
}
export class Harbour{
  constructor(canvas,{quality,alpha=false,map='deck'}={}){
    const pick=pickTier();this.canvas=canvas;this.tier=pick.fixed||!TIERS.includes(quality)?pick.tier:quality;this.fixed=pick.fixed||TIERS.includes(quality)
    // Preserve the same stepped silhouettes on every quality tier.
    const gl=canvas.getContext('webgl2',{antialias:false,alpha,powerPreference:'high-performance',stencil:false,depth:true})
    if(!gl)throw new Error('WebGL 2 unavailable')
    this.renderer=new THREE.WebGLRenderer({canvas,context:gl,antialias:false,alpha})
    const r=this.renderer;r.autoClear=false;r.info.autoReset=false;r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.05;r.shadowMap.type=THREE.PCFShadowMap
    r.setClearColor(0x05080c,1);r.debug.checkShaderErrors=!!globalThis.location?.search?.includes('debug')
    this.shared=createShared();this.scene=new THREE.Scene();this.gun=new THREE.Scene()
    this.shared.mapId={value:map}
    this.shared.uDistrict={value:map==='oasis'?1:map==='bells'?2:0}
    this.shared.uWet.value=map==='deck'?.75:0
    this.camera=new THREE.PerspectiveCamera(65,1,.06,1400);this.camera.rotation.order='YXZ';this.camera.layers.enable(1);this.camera.layers.enable(3)
    this.gunCamera=new THREE.PerspectiveCamera(50,1,.02,12);this.gunCamera.rotation.order='YXZ'
    this.junk=[];this.w=this.h=0
    const L=LOOKS[this.tier],place=yard(L.lean,map),around=skyline(map);this.lamps=place.lamps
    this.baked=bake(r,this.shared,place.lamps,this.tier==='high'?1024:512);this.press=this.baked.press
    this.signs=signTexture();if(this.signs)this.junk.push(this.signs)
    this.solid=built(this.shared);this.paper=built(this.shared,{});this.paper.map=this.signs;this.paper.transparent=true;this.paper.depthWrite=false;this.paper.polygonOffset=true;this.paper.polygonOffsetFactor=-2;this.paper.polygonOffsetUnits=-2
    this.solid.side=THREE.DoubleSide
    this.solid.shadowSide=THREE.FrontSide;this.junk.push(this.solid,this.paper)
    for(const g of place.shell.chunks([15,18,4,2]))this.add(new THREE.Mesh(g,this.solid),{receive:true})
    this.add(new THREE.Mesh(place.decals.geometry(),this.paper),{receive:true}).renderOrder=2
    const district=new THREE.Group()
    districts(district,around.sites);this.scene.add(district)
    for(const o of district.children){o.castShadow=false;this.junk.push(o)}
    for(const g of around.near.chunks([30,18,2,2]))this.add(new THREE.Mesh(g,this.solid))
    this.farStuff=built(this.shared,{fog:.8});this.junk.push(this.farStuff)
    for(const g of around.far.chunks([20,18,3,2]))this.add(new THREE.Mesh(g,this.farStuff)).layers.set(1)
    this.sky=createSky(this.shared);this.scene.add(this.sky);this.sea=createSea(this.shared);this.scene.add(this.sea)
    this.fireworks=createFireworks(this.shared,this.tier==='low'?5:9,this.tier==='low'?24:56);this.scene.add(this.fireworks);this.junk.push(this.sky.geometry,this.sky.material,this.sea.geometry,this.sea.material,this.fireworks.geometry,this.fireworks.material)
    this.ground=createGround(this.shared,this.signs);this.scene.add(this.ground.mesh);this.junk.push(this.ground.mesh.geometry,this.ground.mesh.material)
    const boxes=new THREE.Mesh(place.low.geometry(),new THREE.MeshBasicMaterial());boxes.castShadow=true;boxes.layers.set(2);this.scene.add(boxes);this.junk.push(boxes.geometry,boxes.material)
    this.env=probe(r,this.shared,place.lamps);this.scene.environment=this.gun.environment=this.env.texture;this.scene.environmentIntensity=.62;this.gun.environmentIntensity=1.5
    const sun=new THREE.DirectionalLight(map==='deck'?'#ffb984':'#ffdbac',map==='deck'?2.3:3.6),dir=this.shared.uSun.value;sun.position.set(SIZE[0]/2,0,SIZE[1]/2).addScaledVector(dir,60);sun.target.position.set(SIZE[0]/2,0,SIZE[1]/2)
    Object.assign(sun.shadow.camera,{left:-37,right:37,top:22,bottom:-22,near:10,far:110});sun.shadow.camera.layers.set(2);sun.shadow.bias=-.0006;sun.shadow.normalBias=.05;sun.shadow.radius=2.2;this.sun=sun;this.scene.add(sun,sun.target)
    this.gunSun=new THREE.DirectionalLight('#ffb27a',2.2);this.gunSun.position.copy(dir).multiplyScalar(5);this.gun.add(this.gunSun,this.gunSun.target);this.fill=new THREE.DirectionalLight('#a9d2ff',1.1);this.gun.add(this.fill,this.fill.target)
    this.scene.add(new THREE.HemisphereLight(0xfff0ed,0xbb8fc7,map==='deck'?.95:1.6))
    this.scene.updateMatrixWorld(true)
    this.setTier(this.tier)
  }
  add(mesh,{receive=false}={}){mesh.receiveShadow=receive;mesh.matrixAutoUpdate=false;this.scene.add(mesh);this.junk.push(mesh.geometry);return mesh}
  setTier(t){
    this.tier=t;const L=this.look=LOOKS[t],r=this.renderer
    this.budget=new FrameBudget();this.targetHz=60;this.load=0;this.scale=1
    r.shadowMap.autoUpdate=false;this.lastShadow=-1
    const on=L.shadow>0;if(this.sun.castShadow!==on){this.sun.castShadow=on;r.shadowMap.enabled=on;for(const m of [this.solid,this.paper,this.ground.mesh.material])m.needsUpdate=true}
    if(on&&this.sun.shadow.mapSize.x!==L.shadow){this.sun.shadow.mapSize.setScalar(L.shadow);this.sun.shadow.map?.dispose();this.sun.shadow.map=null}
    this.mirror?.dispose()
    this.mirror=L.mirror&&this.shared.uWet.value>0?new Mirror(L.mirror):null
    this.ground.u.uMirrorOn.value=this.mirror?1:0
    this.post?.dispose();this.post=L.bloom?new Post(this.press,L.msaa):null
    this.size(this.w,this.h,true)
  }
  size(w,h,force){
    if(!w||!h||!force&&w===this.w&&h===this.h)return
    const dpr=pixelRatio(this.canvas,w,h,this.tier,this.scale)
    this.w=w;this.h=h;this.dpr=dpr;const W=round(w*dpr),H=round(h*dpr);this.renderer.setSize(W,H,false)
    this.mirror?.resize(W,H);this.post?.resize(W,H);this.fireworks.material.uniforms.uPx.value=max(1,H/420)
  }
  get pixels(){return this.canvas.height}
  // Stop drawing the entire yard twice before spending fewer pixels. Changing
  // the shadow or tone-mapping shader mid-round can stall the next shot.
  watch(dt){
    const budget=this.budget??=new FrameBudget()
    const load=budget.sample(dt,!this.fixed);this.targetHz=budget.hz
    if(this.load===load)return
    this.load=load
    this.ground.u.uMirrorOn.value=load||!this.mirror?0:1
    const scale=SCALES[load]
    if(this.scale!==scale){this.scale=scale;this.size(this.w,this.h,true)}
  }
  render(dt,{hide=[],gun=true,grade}={}){
    const r=this.renderer,u=this.shared;r.info.reset();u.uTime.value+=dt;this.watch(dt)
    this.sky.position.copy(this.camera.position);this.sky.scale.setScalar(900);this.sky.material.uniforms.uDetail.value=this.load?0:1
    this.camera.updateMatrixWorld()
    if(this.mirror&&!this.load&&this.mirror.due(this.camera,u.uTime.value,hide)){
      this.sky.position.y*=-1;this.mirror.render(r,this.scene,this.camera,this.ground,hide);this.sky.position.copy(this.camera.position)
    }
    // The fixed sun and buildings only need one map unless operators cast.
    if(this.look.shadow&&(this.lastShadow<0||this.look.cast&&u.uTime.value-this.lastShadow>=(this.load?1/10:1/15)-.0001)){
      r.shadowMap.needsUpdate=true;this.lastShadow=u.uTime.value
    }
    // Keep the render target and output colour space stable for the
    // entire round. Switching from HDR to the canvas would compile a
    // second variant of every visible material on an already slow frame.
    const target=this.post?.target||null
    r.setRenderTarget(target);r.clear();r.render(this.scene,this.camera)
    // A soft key travels with the player so the weapon never turns into a silhouette.
    if(gun){this.fill.position.set(-.6,1.1,.5).applyQuaternion(this.camera.quaternion);r.clearDepth();r.render(this.gun,this.gunCamera)}
    this.post?.finish(r,grade,this.load===0)
    this.stats??={}
    this.stats.calls=r.info.render.calls;this.stats.triangles=r.info.render.triangles
    this.painted=(this.painted||0)+1
  }
  dispose(){
    for(const o of this.junk)o.dispose?.();this.mirror?.dispose();this.post?.dispose();this.env.dispose();this.baked.dispose();this.sun.shadow.map?.dispose();this.sun.dispose()
    this.renderer.dispose()
  }
}
// Keep the scene sharp. Only the brightest lights get a low resolution halo.
class Post{
  constructor(press,samples){
    const half={type:THREE.HalfFloatType,depthBuffer:false}
    this.press=press;this.target=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples});this.chain=[];for(let i=0;i<3;i++)this.chain.push(new THREE.WebGLRenderTarget(4,4,half))
    const pass=(fragmentShader,uniforms,options)=>new THREE.ShaderMaterial({vertexShader:FULL,fragmentShader,uniforms,depthTest:false,depthWrite:false,...options})
    this.down=pass(`varying vec2 v;uniform sampler2D t;uniform vec2 px;uniform float first;
      vec3 S(vec2 o){vec3 c=min(texture2D(t,v+o*px).rgb,vec3(40.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(1.08,2.5,l);c/=1.+l*.17;}return c;}
      void main(){gl_FragColor=vec4(S(vec2(0.))*.25+(S(vec2(1.,1.))+S(vec2(-1.,1.))+S(vec2(1.,-1.))+S(vec2(-1.,-1.)))*.125+(S(vec2(2.,0.))+S(vec2(-2.,0.))+S(vec2(0.,2.))+S(vec2(0.,-2.)))*.0625,1.);}`,{t:{value:null},px:{value:new THREE.Vector2()},first:{value:0}})
    this.up=pass(`varying vec2 v;uniform sampler2D t;uniform vec2 px;
      vec3 S(float x,float y){return texture2D(t,v+vec2(x,y)*px).rgb;}
      void main(){gl_FragColor=vec4((S(0.,0.)*4.+(S(1.,0.)+S(-1.,0.)+S(0.,1.)+S(0.,-1.))*2.+S(1.,1.)+S(-1.,1.)+S(1.,-1.)+S(-1.,-1.))/16.,1.);}`,{t:{value:null},px:{value:new THREE.Vector2()}},{blending:THREE.AdditiveBlending,transparent:true})
    this.film=pass(`varying vec2 v;uniform sampler2D t,b;uniform float hurt,flash,bloom;
      void main(){vec2 q=v-.5;float e=dot(q,q);
        vec3 c=texture2D(t,v).rgb;
        if(bloom>0.)c+=texture2D(b,v).rgb*bloom;c+=flash*vec3(1.,.62,.3)*.085;
        c*=1.-e*.46;gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        vec3 o=gl_FragColor.rgb;float l=dot(o,vec3(.2126,.7152,.0722));
        o=mix(vec3(l),o,1.055-.58*hurt);o=mix(o*vec3(.94,1.,1.06),o*vec3(1.045,1.,.95),smoothstep(.05,.6,l));
        gl_FragColor.rgb=o;
        #include <colorspace_fragment>
      }`,{t:{value:null},b:{value:null},hurt:{value:0},flash:{value:0},bloom:{value:.085}})
  }
  resize(w,h){this.target.setSize(w,h);this.chain.forEach((c,i)=>c.setSize(max(2,w>>(i+2)),max(2,h>>(i+2))))}
  finish(r,{hurt=0,flash=0}={},bloom=true){
    let src=this.target
    if(bloom)this.chain.forEach((c,i)=>{const u=this.down.uniforms;u.t.value=src.texture;u.px.value.set(1/src.width,1/src.height);u.first.value=i?0:1;this.press.run(this.down,c);src=c})
    if(bloom)for(let i=this.chain.length-1;i>0;i--){const u=this.up.uniforms,s=this.chain[i];u.t.value=s.texture;u.px.value.set(1/s.width,1/s.height);this.press.run(this.up,this.chain[i-1])}
    const u=this.film.uniforms;u.t.value=this.target.texture;u.b.value=bloom?this.chain[0].texture:this.target.texture;u.bloom.value=bloom?.085:0;u.hurt.value=hurt;u.flash.value=flash
    r.setRenderTarget(null);this.press.run(this.film,null)
  }
  dispose(){this.target.dispose();for(const c of this.chain)c.dispose();this.down.dispose();this.up.dispose();this.film.dispose()}
}
