// Renderer, lighting moods, post-processing and automatic quality steps.
import * as THREE from '../../vendor/three.js'

export const LEVELS=['low','medium','high']
const TIER={
  low:{dpr:1,shadow:0,post:false,far:90},
  medium:{dpr:1.35,shadow:1024,post:false,far:130},
  high:{dpr:2,shadow:2048,post:true,far:190}
}
export const MOODS={
  night:{top:'#0a1430',mid:'#27365f',low:'#6b4a5a',fog:'#26345a',near:26,far:120,sun:'#a9c4ff',sunPower:1.5,sunAt:[-16,30,-14],sky:'#7f9be0',ground:'#5a3b34',fill:.95,exposure:1.12},
  dusk:{top:'#27315f',mid:'#c9695a',low:'#ffc27a',fog:'#b47468',near:34,far:150,sun:'#ffc48a',sunPower:3,sunAt:[24,20,-16],sky:'#c4b2ea',ground:'#7a4a38',fill:.9,exposure:1.05},
  indoor:{top:'#2a1512',mid:'#4a241b',low:'#7a3b22',fog:'#3a1f1a',near:30,far:110,sun:'#ffdcab',sunPower:2.4,sunAt:[9,26,12],sky:'#ffd9ae',ground:'#6a3526',fill:1.1,exposure:1.08}
}
function sky(){
  return new THREE.Mesh(new THREE.SphereGeometry(1,32,20),new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,fog:false,
    uniforms:{top:{value:new THREE.Color()},mid:{value:new THREE.Color()},low:{value:new THREE.Color()},time:{value:0},stars:{value:1}},
    vertexShader:'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
    fragmentShader:`varying vec3 v;uniform vec3 top,mid,low;uniform float time,stars;
      float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
      void main(){vec3 d=normalize(v);float y=max(0.,d.y);
        vec3 c=mix(low,mid,smoothstep(0.,.22,y));c=mix(c,top,smoothstep(.12,.7,y));
        vec3 q=floor(d*170.);float s=step(.9975,h(q));c+=stars*s*smoothstep(.15,.5,y)*(.6+.4*sin(time*2.+h(q+3.)*40.));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
}
export class Stage{
  constructor(canvas,{quality,mood='night'}={}){
    const mobile=(globalThis.navigator?.maxTouchPoints||0)>0
    this.canvas=canvas;this.quality=quality||(mobile?'medium':'high');this.auto=!quality
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping
    this.scene=new THREE.Scene()
    this.camera=new THREE.PerspectiveCamera(58,1,.1,400)
    this.sun=new THREE.DirectionalLight('#fff',2);this.hemi=new THREE.HemisphereLight('#fff','#444',1)
    this.focus=new THREE.Vector3()
    this.sky=sky();this.scene.add(this.sky,this.sun,this.sun.target,this.hemi)
    const pmrem=new THREE.PMREMGenerator(this.renderer),room=new THREE.RoomEnvironment()
    this.envMap=pmrem.fromScene(room,.05);this.scene.environment=this.envMap.texture;this.scene.environmentIntensity=.32
    room.dispose?.();pmrem.dispose()
    this.clock=0;this.slow=0;this.w=this.h=0;this.shake=0
    this.lost=false;canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true})
    this.setMood(mood);this.setQuality(this.quality)
  }
  setMood(name){
    const m=typeof name==='string'?MOODS[name]:name
    this.mood=m;this.scene.fog=new THREE.Fog(m.fog,m.near,m.far)
    for(const k of ['top','mid','low'])this.sky.material.uniforms[k].value.set(m[k])
    this.sky.material.uniforms.stars.value=name==='night'?1:0
    this.sun.color.set(m.sun);this.sun.intensity=m.sunPower
    this.hemi.color.set(m.sky);this.hemi.groundColor.set(m.ground);this.hemi.intensity=m.fill
    this.renderer.toneMappingExposure=m.exposure
  }
  setQuality(q){
    this.quality=q;const t=this.tier=TIER[q],r=this.renderer
    r.shadowMap.enabled=t.shadow>0;r.shadowMap.type=THREE.PCFShadowMap
    this.sun.castShadow=t.shadow>0
    if(t.shadow){
      const c=this.sun.shadow;c.mapSize.set(t.shadow,t.shadow);c.map?.dispose();c.map=null
      const n=q==='high'?24:19;Object.assign(c.camera,{left:-n,right:n,top:n,bottom:-n,near:1,far:95});c.camera.updateProjectionMatrix()
      c.bias=-.0004;c.normalBias=.035
    }
    this.camera.far=t.far*2;this.camera.updateProjectionMatrix()
    this.scene.traverse(o=>{if(o.material)for(const m of [].concat(o.material))m.needsUpdate=true})
    this.composer?.dispose();this.composer=null
    if(t.post){
      const c=this.composer=new THREE.EffectComposer(r)
      c.addPass(new THREE.RenderPass(this.scene,this.camera))
      this.bloom=new THREE.UnrealBloomPass(new THREE.Vector2(256,256),.42,.55,.92);c.addPass(this.bloom)
      c.addPass(new THREE.OutputPass());c.addPass(new THREE.SMAAPass())
    }
    this.w=0
  }
  resize(){
    const w=Math.max(2,this.canvas.clientWidth||innerWidth),h=Math.max(2,this.canvas.clientHeight||innerHeight)
    if(w===this.w&&h===this.h)return
    this.w=w;this.h=h
    const dpr=Math.min(this.tier.dpr,globalThis.devicePixelRatio||1,2200/Math.max(w,h))
    this.renderer.setPixelRatio(dpr);this.renderer.setSize(w,h,false)
    this.composer?.setPixelRatio(dpr);this.composer?.setSize(w,h)
    this.camera.aspect=w/h;this.camera.updateProjectionMatrix()
  }
  kick(n){this.shake=Math.min(1,this.shake+n)}
  render(dt){
    if(this.lost)throw Error('图形上下文已中断')
    this.resize();this.clock+=dt
    // Two seconds of slow frames move one tier down. It never climbs back mid-game.
    this.slow=Math.max(0,this.slow+(dt>.04?dt:-dt*.6))
    if(this.auto&&this.slow>2){this.slow=0;const i=LEVELS.indexOf(this.quality);if(i>0)this.setQuality(LEVELS[i-1])}
    const c=this.camera,s=this.shake*this.shake*.35
    c.position.x+=(Math.random()-.5)*s;c.position.y+=(Math.random()-.5)*s;this.shake=Math.max(0,this.shake-dt*2.4)
    this.sky.position.copy(c.position);this.sky.scale.setScalar(this.tier.far*1.8);this.sky.material.uniforms.time.value=this.clock
    this.sun.target.position.copy(this.focus);this.sun.position.copy(this.focus).add(new THREE.Vector3(...this.mood.sunAt))
    if(this.composer)this.composer.render(dt);else this.renderer.render(this.scene,c)
  }
  dispose(){this.composer?.dispose();this.envMap.dispose();this.renderer.dispose()}
}
// Frees everything below a node except shared kit materials.
export function release(node){
  node.traverse(o=>{
    o.geometry?.dispose()
    if(o.isInstancedMesh)o.dispose()
    if(o.material)for(const m of [].concat(o.material))if(!m.userData.shared){m.map?.dispose();m.dispose()}
  })
  node.removeFromParent()
}
