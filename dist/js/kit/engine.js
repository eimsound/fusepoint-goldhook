// Renderer, lighting moods, sky, weather, batching and automatic quality.
import * as THREE from '../../vendor/three.js'
import {FrameBudget,SCALES} from './frame-budget.js'
import {pixelRatio} from './pixel.js'
import {KIT,NOISE,ensureKitNoise,setKitQuality} from './materials.js'
import {SHADE} from './decals.js'
import {Snowfall,Fireworks} from './weather.js'

export const LEVELS=['low','medium','high']
const TIER={
  low:{shadow:0,far:90,snow:240,shade:.72},
  medium:{shadow:512,far:130,snow:480,shade:.5},
  high:{shadow:1024,far:190,snow:800,shade:.42}
}
// `weather` takes the options of Stage.weather. `rim` is the colour of the light
// that outlines everything, `hills` the far silhouette on the horizon.
export const MOODS={
  night:{top:'#060d26',mid:'#1d2f63',low:'#8a5468',fog:'#2b3a66',near:26,far:120,sun:'#b4caff',sunPower:2.1,sunAt:[-16,30,-14],sky:'#8aa6ee',ground:'#7a4a3a',fill:1.05,exposure:1.12,
    rim:'#7ea6ff',rimPower:.85,stars:1,cloud:.5,hills:'#16224a',env:.55,weather:{snow:.7,fireworks:.22}},
  dusk:{top:'#27315f',mid:'#c9695a',low:'#ffc27a',fog:'#b47468',near:34,far:150,sun:'#ffc48a',sunPower:2.7,sunAt:[24,20,-16],sky:'#c4b2ea',ground:'#8a5440',fill:1,exposure:1.02,
    rim:'#ffb98a',rimPower:.8,stars:.25,cloud:.8,hills:'#5c3a58',env:.55,weather:{fireworks:.12}},
  indoor:{top:'#2a1512',mid:'#4a241b',low:'#7a3b22',fog:'#3a1f1a',near:30,far:110,sun:'#ffdcab',sunPower:2.7,sunAt:[9,26,12],sky:'#ffd9ae',ground:'#7a4030',fill:1.15,exposure:1.05,
    rim:'#ffc890',rimPower:.6,stars:0,cloud:0,env:.6}
}

// One look on every tier: a filmic curve that keeps festive reds saturated, a
// cool lift in the shadows and warm highlights. Pure black stays black, so the
// empty corners of additive sprites never show. Fog is applied in linear light
// before the curve, so scenes match with and without post-processing, and it
// pools near the ground. Distance is measured per pixel: a ground made of two
// huge triangles fogs correctly.
const chunk=THREE.ShaderChunk
chunk.tonemapping_pars_fragment=chunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',`vec3 CustomToneMapping(vec3 c){
  c*=toneMappingExposure*.82;const vec3 W=vec3(.2126,.7152,.0722);
  vec3 a=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);float l=max(dot(c,W),1e-4),m=(l*(2.51*l+.03))/(l*(2.43*l+.59)+.14);
  vec3 b=c*(m/l);float over=max(0.,max(b.r,max(b.g,b.b))-1.);b=mix(b,vec3(m),clamp(over*.26,0.,.8));
  c=mix(a,min(b,vec3(1.)),.45);float y=dot(c,W);
  c=max(mix(vec3(y),c,1.1),0.);
  c+=vec3(-.002,.004,.018)*pow(1.-clamp(y,0.,1.),4.)*smoothstep(0.,.05,y);c*=mix(vec3(1.),vec3(1.025,1.,.965),clamp(y*1.4,0.,1.));
  return clamp(c,0.,1.);}`)
chunk.fog_pars_vertex=chunk.fog_pars_vertex.replace('varying float vFogDepth;','varying vec3 vFogEye;varying float vFogY;')
chunk.fog_vertex=chunk.fog_vertex.replace('vFogDepth = - mvPosition.z;','vFogEye=mvPosition.xyz;vFogY=dot(viewMatrix[1].xyz,mvPosition.xyz)+cameraPosition.y;')
chunk.fog_pars_fragment=chunk.fog_pars_fragment.replace('varying float vFogDepth;','varying vec3 vFogEye;varying float vFogY;\n#define vFogDepth length(vFogEye)')
const fogLine=/gl_FragColor\.rgb = mix\( gl_FragColor\.rgb, fogColor, fogFactor \);/
const fogCode=chunk.fog_fragment.replace(fogLine,`
  #ifndef FOG_EXP2
  fogFactor=max(fogFactor,.62*smoothstep(fogNear*.35,fogFar*.75,vFogDepth)*exp(-max(0.,vFogY)*.42));
  #endif
  #ifdef TONE_MAPPING
  vec3 fogTone=sRGBTransferEOTF(vec4(fogColor,1.)).rgb;
  #else
  vec3 fogTone=fogColor;
  #endif
  gl_FragColor.rgb=mix(gl_FragColor.rgb,fogTone,fogFactor);`)
chunk.tonemapping_fragment=fogCode+'\n#define KIT_FOGGED\n'+chunk.tonemapping_fragment
chunk.fog_fragment='#ifndef KIT_FOGGED\n'+chunk.fog_fragment+'\n#endif'

function sky(){
  ensureKitNoise()
  const color=()=>({value:new THREE.Color()})
  const m=new THREE.Mesh(new THREE.SphereGeometry(1,32,20),new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,fog:false,
    uniforms:{top:color(),mid:color(),low:color(),haze:color(),hill:color(),disc:color(),at:{value:new THREE.Vector3(0,1,0)},time:{value:0},stars:{value:1},cloud:{value:0},hills:{value:0},flash:color(),uKitNoise:KIT.noise},
    vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
    fragmentShader:`precision highp sampler3D;varying vec3 v;uniform highp sampler3D uKitNoise;uniform vec3 top,mid,low,haze,hill,disc,at,flash;uniform float time,stars,cloud,hills;
      float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
      float ridge(float a,float f,float s){vec4 n=texture(uKitNoise,vec3(cos(a)*f*.15,sin(a)*f*.15,s*.07));return n.r*.75+n.g*.25;}
      void main(){vec3 d=normalize(v);float y=max(0.,d.y);
        vec3 c=mix(low,mid,smoothstep(0.,.24,y));c=mix(c,top,smoothstep(.14,.72,y));
        if(stars>0.){vec3 q=d*150.,g=floor(q);float r=h31(g);float s=step(.9955,r)*smoothstep(.5,.1,length(fract(q)-.5));
          c+=stars*s*smoothstep(.1,.4,y)*(.5+.5*sin(time*(1.+r*3.)+r*900.))*vec3(1.5,1.6,1.9)*(.5+h31(g+9.));}
        float m=dot(d,at);
        if(m>.99935)c+=disc*smoothstep(.99935,.99955,m)*(2.6-.7*texture(uKitNoise,d*6.).r);
        c+=disc*(pow(max(0.,m),260.)*.55+pow(max(0.,m),18.)*.1);
        if(cloud>0.&&d.y>.02){vec3 p=vec3(d.xz/(d.y+.18)*1.15+time*.012,time*.01);float n=texture(uKitNoise,p*.16).r+.35*texture(uKitNoise,p*.49+.37).g-.18,k=smoothstep(.44,.86,n)*smoothstep(.02,.24,d.y)*cloud;
          c=mix(c,mix(mid*.72+low*.12,low*.75+mid*.5,smoothstep(.5,.95,n))+disc*pow(max(0.,m),9.)*.5,k*.8);}
        c+=flash*smoothstep(.75,.0,y)*.35;
        if(hills>0.&&d.y<.24){float a=atan(d.z,d.x);
          for(int i=0;i<3;i++){float k=float(i),h=(.2-k*.045)*ridge(a,2.4+k*1.5,k*11.)+.015-k*.008,e=smoothstep(h+.0022,h-.0022,d.y);
            vec3 t=mix(hill*(1.15-k*.3),haze,.62-k*.2);float snow=smoothstep(.02,.0,h-d.y)*smoothstep(.07,.13,h);
            t=mix(t,mix(t,vec3(.75,.85,1.)*dot(mid,vec3(.8)),.5),snow);t=mix(haze,t,smoothstep(-.02,.055,d.y));
            if(i==2){vec2 g=vec2(a*90.,d.y*170.);vec2 w=floor(g);float l=step(.93,h31(vec3(w,3.)))*smoothstep(.42,.12,length(fract(g)-.5))*step(d.y,h*.62)*step(.004,d.y);t+=vec3(1.9,.85,.3)*l;}
            c=mix(c,t,e);}
        }
        c=mix(c,haze,smoothstep(.03,-.02,d.y));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  // Drawn after everything solid, so covered sky costs nothing.
  m.renderOrder=900;m.frustumCulled=false;return m
}
// Reflections come from a miniature of the mood itself: a sky gradient, the main
// light as a soft card and a ring of warm lanterns.
function surroundings(m){
  const s=new THREE.Scene(),g=new THREE.SphereGeometry(20,24,16),p=g.attributes.position,c=new Float32Array(p.count*3)
  const top=new THREE.Color(m.top).lerp(new THREE.Color(m.sky),.35),mid=new THREE.Color(m.mid),low=new THREE.Color(m.low),ground=new THREE.Color(m.ground).multiplyScalar(.45),t=new THREE.Color()
  for(let i=0;i<p.count;i++){const y=p.getY(i)/20;if(y<0)t.copy(low).lerp(ground,Math.min(1,-y*5));else t.copy(low).lerp(mid,Math.min(1,y*3.5)).lerp(top,Math.max(0,y*1.3-.3));c.set([t.r*1.5,t.g*1.5,t.b*1.5],i*3)}
  g.setAttribute('color',new THREE.BufferAttribute(c,3));s.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide})))
  const card=(color,power,w,h,at)=>{const o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(color).multiplyScalar(power),side:THREE.DoubleSide}));o.position.set(...at);o.lookAt(0,0,0);s.add(o)}
  const n=new THREE.Vector3(...m.sunAt).normalize().multiplyScalar(14);card(m.sun,9,7,7,[n.x,n.y,n.z]);card(m.sun,2.4,12,3,[-n.x,8,-n.z])
  for(let i=0;i<9;i++){const a=i/9*6.283+.3;card(i%3?'#ff9a4a':'#ff5a30',i%2?13:8,1.5,1.9,[Math.cos(a)*13,2.4+(i%3)*1.6,Math.sin(a)*13])}
  return s
}
const HIDDEN=30,_v=new THREE.Vector3(),_sz=new THREE.Vector3(),_sx=new THREE.Vector3(),_sy=new THREE.Vector3(),_up=new THREE.Vector3(0,1,0),_scissor=new THREE.Vector4(),_f=new THREE.Frustum(),_m=new THREE.Matrix4(),_s=new THREE.Sphere(),WHITE=new THREE.Color(1,1,1)
// Each batch submits at most one span per attribute. Compare in the same
// precision as the GPU buffer so a stationary 0.1 or a tint is not dirty forever.
function upload(attr,first,end){
  if(end<=first)return
  // warm() can collect a changed row without drawing it. Do not discard
  // a pending CPU write when another row changes before the GPU upload.
  let start=first*attr.itemSize,stop=end*attr.itemSize
  for(const range of attr.updateRanges){
    start=Math.min(start,range.start);stop=Math.max(stop,range.start+range.count)
  }
  attr.clearUpdateRanges()
  attr.addUpdateRange(start,stop-start)
  attr.needsUpdate=true
}
export class Stage{
  constructor(canvas,{quality,mood='night',environment=true}={}){
    this.canvas=canvas
    this.environment=environment
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'})
    this.renderer.debug.checkShaderErrors=!!globalThis.location?.search?.includes('debug')
    this.renderer.toneMapping=THREE.CustomToneMapping
    this.scene=new THREE.Scene()
    this.camera=new THREE.PerspectiveCamera(58,1,.1,400)
    this.sun=new THREE.DirectionalLight('#fff',2);this.hemi=new THREE.HemisphereLight('#fff','#444',1)
    this.focus=new THREE.Vector3()
    this.sky=sky();this.vignette=vignette();this.scene.add(this.sky,this.sun,this.sun.target,this.hemi,this.vignette)
    this.envs=new Map();this.batches=new Map();this.frame=0
    this.clock=0;this.w=this.h=0;this.shake=0
    // Don't force a layout read after every HUD update.
    if(globalThis.ResizeObserver){
      this.observer=new ResizeObserver(()=>{this.measure=true})
      this.observer.observe(canvas)
    }
    this.lost=false;this.onLost=e=>{e.preventDefault();this.lost=true}
    canvas.addEventListener('webglcontextlost',this.onLost)
    this.configure(quality);this.setMood(mood)
  }
  setMood(name){
    const m=typeof name==='string'?MOODS[name]:name,u=this.sky.material.uniforms
    this.mood=m;this.scene.fog=new THREE.Fog(m.fog,m.near,m.far)
    for(const k of ['top','mid','low'])u[k].value.set(m[k])
    u.haze.value.set(m.fog);u.disc.value.set(m.sun).multiplyScalar(m.cloud==null&&m.stars==null?0:m.stars||m.cloud?1:0);u.at.value.set(...m.sunAt).normalize()
    u.stars.value=m.stars??(name==='night'?1:0);u.cloud.value=m.cloud||0;u.hills.value=m.hills?1:0;if(m.hills)u.hill.value.set(m.hills)
    this.sun.color.set(m.sun);this.sun.intensity=m.sunPower
    this.hemi.color.set(m.sky);this.hemi.groundColor.set(m.ground);this.hemi.intensity=m.fill
    KIT.rim.value.set(m.rim||m.sky).multiplyScalar(m.rimPower??.6)
    this.renderer.toneMappingExposure=m.exposure
    if(this.environment)this.scene.environment=this.reflections(m)
    this.scene.environmentIntensity=m.env??.5
    this.weather(m.weather||{});this.fresh=true;this.shadowAt=0
  }
  reflections(m){
    if(!this.envs.has(m)){
      if(this.envs.size>5){const [k,e]=this.envs.entries().next().value;e.dispose();this.envs.delete(k)}
      const pmrem=new THREE.PMREMGenerator(this.renderer),room=surroundings(m);this.envs.set(m,pmrem.fromScene(room,.03));pmrem.dispose()
      room.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
    }
    return this.envs.get(m).texture
  }
  // snow: 0 to 1, wind: metres per second, fireworks: shells per second behind
  // the hills. Call after setMood. An empty object clears the sky.
  weather({snow=0,wind=.9,fireworks=0}={}){
    this.air={snow,wind,fireworks};this.snow?.dispose();this.rockets?.dispose();this.snow=this.rockets=null
    if(snow){this.snow=new Snowfall(this.scene,{count:TIER[this.quality].snow,wind});this.snow.amount=snow}
    if(fireworks)this.rockets=new Fireworks(this.scene,{rate:fireworks})
    return this
  }
  configure(quality){
    const fixed=LEVELS.includes(quality)
    this.auto=!fixed
    this.budget??=new FrameBudget();this.budget.reset();this.targetHz=this.budget.hz
    this.pressure=0;this.scale=1;this.stale=true
    const q=fixed?quality:globalThis.matchMedia?.('(pointer:coarse)').matches?'medium':'high'
    if(this.quality===q)return
    this.quality=q;setKitQuality(q);const t=this.tier=TIER[q],r=this.renderer
    r.shadowMap.enabled=t.shadow>0;r.shadowMap.type=THREE.PCFShadowMap
    this.sun.castShadow=t.shadow>0;SHADE.value=t.shade
    r.shadowMap.autoUpdate=false;this.shadowAt=0
    const c=this.sun.shadow;c.map?.dispose();c.map=null;this.texel=0
    if(t.shadow){
      c.mapSize.set(t.shadow,t.shadow)
      const n=q==='high'?24:19;Object.assign(c.camera,{left:-n,right:n,top:n,bottom:-n,near:1,far:95});c.camera.updateProjectionMatrix()
      c.bias=-.0004;c.normalBias=.035;c.radius=q==='high'?2.2:1.6;this.texel=n*2/t.shadow
    }
    // Local lamp halos preserve contrast without a full-screen HDR blur chain.
    this.camera.far=t.far*2;this.camera.updateProjectionMatrix();this.vignette.visible=q!=='low'
    this.vignette.material.uniforms.power.value=.16
    if(this.air)this.weather(this.air)
    this.stale=this.fresh=true
  }
  resize(){
    const dpr=globalThis.devicePixelRatio||1
    if(this.displayDpr!==dpr){this.displayDpr=dpr;this.stale=true}
    if(this.observer&&this.w&&!this.measure&&!this.stale)return
    const measure=!this.w||this.measure||!this.observer
    const w=measure?Math.max(2,this.canvas.clientWidth||innerWidth):this.w,h=measure?Math.max(2,this.canvas.clientHeight||innerHeight):this.h
    this.measure=false
    if(w===this.w&&h===this.h&&!this.stale)return
    this.w=w;this.h=h;this.stale=false
    this.renderer.setDrawingBufferSize(w,h,pixelRatio(this.canvas,w,h,this.quality,this.scale))
    this.camera.aspect=w/h;this.camera.updateProjectionMatrix()
  }
  kick(n){this.shake=Math.min(1,this.shake+n)}
  // Slow frames first reduce weather and shadow work, then pixel count.
  // These changes keep the same shader programs. A longer recovery interval
  // prevents oscillation around the display's frame budget.
  pace(dt){
    const budget=this.budget??=new FrameBudget()
    this.pressure=budget.sample(dt,this.auto);this.targetHz=budget.hz
    const scale=SCALES[this.pressure]
    if(this.scale!==scale){this.scale=scale;this.stale=true}
  }
  // Meshes marked `userData.batch` with shared geometry and material are moved to
  // a layer the camera skips and drawn together, one call per kind. Ten players
  // carrying eight goods each cost as much as one good of every kind.
  collect(warming=false){
    const {scene,camera,batches,focus}=this;scene.updateMatrixWorld();camera.updateMatrixWorld()
    _f.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for(const b of batches.values()){b.n=b.matEnd=b.colEnd=0;b.matStart=b.colStart=b.room}
    const reach2=this.renderer.shadowMap.needsUpdate?26*26:0
    const walk=o=>{
      if(!o.visible)return
      if(o.userData.batch&&o.isMesh&&!o.isInstancedMesh&&!o.isSkinnedMesh){
        const g=o.geometry,m=o.material
        if(g.userData.shared&&m.userData.shared){
          o.layers.set(HIDDEN)
          const bs=g.boundingSphere||(g.computeBoundingSphere(),g.boundingSphere)
          _s.copy(bs).applyMatrix4(o.matrixWorld)
          if(warming||m.userData.decal||_f.intersectsSphere(_s)||o.castShadow&&reach2&&_s.center.distanceToSquared(focus)<reach2){
            const key=g.id*65536+m.id;let b=batches.get(key)
            if(!b||b.n>=b.room)b=this.grow(key,b,o)
            const n=b.n,el=o.matrixWorld.elements,ma=b.mesh.instanceMatrix.array,mo=n*16
            for(let j=0;j<16;j++){
              if(ma[mo+j]===Math.fround(el[j]))continue
              b.matStart=Math.min(b.matStart,n);b.matEnd=n+1
              for(;j<16;j++)ma[mo+j]=el[j]
              break
            }
            const c=o.userData.tint||WHITE,ca=b.mesh.instanceColor.array,co=n*3
            if(ca[co]!==Math.fround(c.r)||ca[co+1]!==Math.fround(c.g)||ca[co+2]!==Math.fround(c.b)){
              b.colStart=Math.min(b.colStart,n);b.colEnd=n+1
              ca[co]=c.r;ca[co+1]=c.g;ca[co+2]=c.b
            }
            b.n=n+1
          }
        }else o.layers.set(0)
      }
      const ch=o.children
      for(let i=0,len=ch.length;i<len;i++)walk(ch[i])
    }
    walk(scene)
    for(const [key,b] of batches){
      const n=b.n
      b.mesh.count=n;b.mesh.visible=n>0;b.idle=n?0:b.idle+1
      if(n){
        upload(b.mesh.instanceMatrix,b.matStart,b.matEnd)
        upload(b.mesh.instanceColor,b.colStart,b.colEnd)
      }else if(b.idle>900){b.mesh.removeFromParent();b.mesh.dispose();batches.delete(key)}
    }
  }
  grow(key,old,o){
    const room=old?old.room*2:32,mesh=new THREE.InstancedMesh(o.geometry,o.material,room)
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(room*3),3).setUsage(THREE.DynamicDrawUsage)
    mesh.castShadow=o.castShadow;mesh.receiveShadow=o.receiveShadow;mesh.renderOrder=o.renderOrder;mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.userData.kit=true
    if(old){mesh.instanceMatrix.array.set(old.mesh.instanceMatrix.array);mesh.instanceColor.array.set(old.mesh.instanceColor.array);old.mesh.removeFromParent();old.mesh.dispose()}
    this.scene.add(mesh);const b={mesh,room,n:old?.n||0,idle:0,matStart:0,matEnd:0,colStart:0,colEnd:0};this.batches.set(key,b);return b
  }
  // Compiles every program the scene needs without blocking. Pass extra objects
  // that will appear later. Rendering holds its last frame until this resolves.
  async warm(...extra){
    const token=this.token=(this.token||0)+1,r=this.renderer,box=new THREE.Group();for(const o of extra)if(o)box.add(o);this.scene.add(box)
    // The opening flyover often points away from the spawn. Warm the *batch*
    // variant too, even for objects outside this first camera frustum.
    this.hold=performance.now()+2500;this.collect(true)
    let job
    try{job=r.compileAsync(this.scene,this.camera)}finally{this.scene.remove(box)}
    await Promise.all([job.catch(()=>{}),this.groundReady])
    if(token===this.token)this.hold=0
  }
  // compileAsync links programs but leaves buffer uploads and some driver work
  // until the first draw. Exercise one group in a single pixel before the
  // regular clear and render. Keep the normal framebuffer and lighting variants.
  primeHidden(roots){
    const r=this.renderer
    if(this.lost||this.fresh||this.hold>performance.now()||!this.painted||r.shadowMap.needsUpdate)return false
    const saved=[],rect=r.getScissor(_scissor),test=r.getScissorTest()
    try{
      for(const root of roots)root.traverse(o=>{
        const g=o.geometry
        saved.push([o,o.visible,o.frustumCulled,o.count,g?.instanceCount])
        o.visible=true;o.frustumCulled=false
        if(o.isInstancedMesh&&!o.count)o.count=1
        if(g?.isInstancedBufferGeometry&&!g.instanceCount)g.instanceCount=1
      })
      r.setScissor(0,0,1,1);r.setScissorTest(true);r.render(this.scene,this.camera)
    }finally{
      r.setScissorTest(test);r.setScissor(rect)
      for(const [o,visible,culled,count,instances] of saved.reverse()){
        o.visible=visible;o.frustumCulled=culled
        if(o.isInstancedMesh)o.count=count
        if(o.geometry?.isInstancedBufferGeometry)o.geometry.instanceCount=instances
      }
    }
    return true
  }
  render(dt,preload,presentation){
    if(this.lost)throw Error('图形上下文已中断')
    if(!this.h)this.resize()
    this.clock+=dt;this.frame++
    if(this.fresh){this.fresh=false;this.warm(preload)}
    // Resizing wipes the canvas, so it waits until there is a new frame to put there.
    if(this.hold>performance.now())return
    this.resize()
    // A long pause in browser frame callbacks can happen even with a fast
    // draw. Do not mistake that gap for a sustained GPU load.
    const now=performance.now()
    if(!this.presentAt||now-this.presentAt<250||this.drawCost>25)this.pace(dt)
    this.presentAt=now
    const c=this.camera,s=this.steady?0:this.shake*this.shake*.2,m=this.mood
    if(s){c.position.x+=(Math.random()-.5)*s;c.position.y+=(Math.random()-.5)*s}
    this.shake=Math.max(0,this.shake-dt*3)
    this.sky.position.copy(c.position);this.sky.scale.setScalar(this.tier.far*1.8);this.sky.material.uniforms.time.value=KIT.time.value=this.clock
    this.sky.material.uniforms.cloud.value=this.pressure?0:m.cloud||0
    if(this.snow)this.snow.mesh.geometry.instanceCount=Math.floor(this.tier.snow*(this.inPlay?.38:1)/(this.pressure?2:1))
    c.updateMatrixWorld();this.snow?.update(dt,c);this.rockets?.update(dt,c)
    const boom=(this.rockets?.flash||0)*(this.inPlay?.16:1);this.hemi.intensity=m.fill*(1+boom*.22);this.sky.material.uniforms.flash.value.copy(this.rockets?.flashColor||WHITE).multiplyScalar(boom*boom)
    this.vignette.visible=this.quality!=='low'&&this.pressure<2
    if(this.vignette.visible)this.vignette.material.uniforms.ratio.value=this.w/this.h
    // Whole-texel steps keep shadow edges from crawling while the camera moves.
    const at=_v.set(...m.sunAt),f=this.sun.target.position.copy(this.focus)
    if(this.texel){
      const z=_sz.copy(at).normalize(),x=_sx.copy(_up).cross(z).normalize(),y=_sy.copy(z).cross(x),k=this.texel*4
      const a=f.dot(x),b=f.dot(y);f.addScaledVector(x,Math.round(a/k)*k-a).addScaledVector(y,Math.round(b/k)*k-b)
    }
    this.sun.position.copy(f).add(at)
    if(this.tier.shadow&&this.clock>=this.shadowAt){
      this.renderer.shadowMap.needsUpdate=true
      this.shadowAt=this.clock+1/(this.pressure>=3?5:this.pressure?10:this.quality==='high'?20:15)-.0001
    }
    this.collect();this.scene.matrixWorldAutoUpdate=false
    try{
      if(presentation)presentation.capture(this.renderer,this.scene,c)
      else this.renderer.render(this.scene,c)
    }finally{this.scene.matrixWorldAutoUpdate=true}
    this.drawCost=performance.now()-now
    this.painted=(this.painted||0)+1
  }
  dispose(){
    this.canvas.removeEventListener('webglcontextlost',this.onLost)
    for(const entry of this.groundMaterials||[])entry.material.dispose()
    this.weather({});for(const b of this.batches.values())b.mesh.dispose();this.batches.clear()
    this.observer?.disconnect();this.sun.dispose();for(const e of this.envs.values())e.dispose();this.renderer.dispose()
  }
}
function vignette(){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,toneMapped:false,uniforms:{ratio:{value:1},power:{value:.42}},
    vertexShader:'varying vec2 q;void main(){q=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'varying vec2 q;uniform float ratio,power;void main(){vec2 p=q*vec2(ratio>1.?1.:.72,ratio>1.?.82:1.);float d=dot(p,p);gl_FragColor=vec4(.015,.01,.04,power*smoothstep(.35,1.9,d));}'}))
  m.frustumCulled=false;m.renderOrder=999;return m
}
// Frees everything below a node except shared kit materials and geometry.
export function release(node){
  node.traverse(o=>{
    if(!o.geometry?.userData.shared)o.geometry?.dispose()
    if(o.isInstancedMesh)o.dispose()
    if(o.material)for(const m of [].concat(o.material))if(!m.userData.shared){m.map?.dispose();m.dispose()}
  })
  node.removeFromParent()
}
