import * as T from '../../vendor/three.js'
import {MODELS} from '../art/armory.js'
import {decode} from '../kit/library.js'
import {prop} from '../kit/lantern.js'
import {ensureKitNoise} from '../kit/materials.js'
import {fireFloor} from './footprint.js'
import {U} from './surface.js'
import {commitInstances} from '../kit/buffer.js'
import {EYES} from '../fuse-terrain.js'

import {detail} from './metalwork.js'
import {ringMesh} from './loadout.js'

const models=new Map(),rings=new WeakMap()
export function weaponModel(id){
  if(!models.has(id)){
    const model=detail(id,Object.hasOwn(MODELS,id)?MODELS[id]:null)
    if(!model)return
    models.set(id,model)
  }
  return models.get(id)
}

// The harbour uses a separate near camera with no ambient scene. A fixed
// soft box and a cool strip reflected along the upper edge stay legible
// there and in the inventory. Grain is object-locked and fades below a
// pixel in the distance instead of shimmering when an operator runs.
const finishShader=`
    float coat=floor(forgePoint.w+.5);
    bool rubber=coat==1., satin=coat==2., wood=coat==3.;
    bool glass=coat==4., lamp=coat==5., textile=coat==6.;
    vec3 p=forgePoint.xyz*1000., n=normalize(cross(dFdx(viewPoint),dFdy(viewPoint)));
    vec3 eye=normalize(-viewPoint), light=normalize(vec3(-.43,.83,.59));
    vec3 r=reflect(-eye,n), albedo=diffuseColor.rgb;
    float facing=clamp(abs(dot(eye,n)),0.,1.);
    float ndl=dot(n,light), rim=pow(1.-facing,3.);
    float stroke=dot(p,vec3(.29,4.9,3.6));
    float fade=1.-smoothstep(1.,5.,fwidth(stroke));
    float trace=sin(stroke+.31*sin(stroke*.19))*fade;
    if(wood){
      float v=.53*p.y+.3*p.z+.81*sin(p.x*.028+p.y*.17);
      albedo*=1.+.095*sin(v+.62*sin(v*2.))+.035*trace;
    }else if(textile||rubber){
      albedo*=1.+.052*trace;
    }else{
      albedo*=1.+.038*trace;
    }
    float spec=glass?.63:satin?.37:wood?.082:rubber||textile?.027:.163;
    float top=pow(max(0.,dot(n,normalize(eye+light))),satin?57.:22.);
    float strip=1.-smoothstep(.035,.28,abs(r.y-.68));
    float side=pow(max(0.,dot(r,normalize(vec3(.72,.25,-.46)))),6.);
    vec3 sky=mix(vec3(.65,.74,.92),vec3(1.02,.98,.94),smoothstep(-.7,.85,n.y));
    vec3 lit=albedo*(.64+.68*max(ndl,0.)+.13*smoothstep(-.15,.5,ndl))*sky;
    lit+=spec*(top*vec3(1.,.94,.86)+strip*vec3(.33,.42,.53)+side*vec3(.21,.31,.4));
    lit+=vec3(.004,.006,.011)+rim*vec3(.21,.32,.43)*(.32+2.1*spec);
    if(glass)lit+=vec3(.02,.075,.12)*(1.+sin(r.y*5.+r.x));
    if(lamp)lit=max(lit,albedo*1.17);
    diffuseColor.rgb=lit+vec3(1.,.40,.11)*muzzleGlow*(.035+.32*max(0.,-n.z+.42*n.y));
`
export function iron(sleeve=false){
  const m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false})
  const flash=m.userData.flash={value:0}
  m.customProgramCacheKey=()=>sleeve?'iron-fabric':'harbour-metal'
  m.onBeforeCompile=shader=>{
    shader.uniforms.muzzleGlow=flash
    const vary='varying vec3 viewPoint; varying vec4 forgePoint;\n'
    shader.vertexShader=vary+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nviewPoint=mvPosition.xyz; forgePoint=vec4(position,uv.x*8.);')
    shader.fragmentShader='uniform float muzzleGlow;\n'+vary+shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n{'+(sleeve?`
        vec3 n=normalize(cross(dFdx(viewPoint),dFdy(viewPoint)));
        float key=dot(n,normalize(vec3(-.43,.81,.42)));
        vec3 fabric=vec3(.028,.035,.05)+vec3(.11,.135,.17)*dot(diffuseColor.rgb,vec3(.26,.62,.12));
        diffuseColor.rgb=fabric*(.67+.74*max(key,0.));
      `:finishShader)+'}')
  }
  return m
}
export function fitGun(model,body,mag,bolt,pin){
  body.geometry=model?decode(model.body):prop('brocade')
  mag.geometry=model?.mag?decode(model.mag):prop('capsule')
  mag.visible=!model||!!model.mag
  bolt.geometry=model?.bolt?decode(model.bolt):prop('slide')
  bolt.visible=!model||!!model.bolt
  let loop=rings.get(body)
  if(loop)loop.visible=false
  if(!pin&&model?.pin){
    if(!loop){
      loop=new T.Mesh(ringMesh(),body.material)
      loop.name='拉环';body.add(loop);rings.set(body,loop)
    }
    loop.layers.mask=body.layers.mask
    pin=loop
  }
  if(pin){
    pin.visible=!!model?.pin
    if(pin.visible){
      pin.geometry=ringMesh()
      pin.position.fromArray(model.pin);pin.rotation.set(0,0,0)
    }
  }
}

// Pool actual item meshes for drops, thrown devices and faceted smoke.
export class FieldItems{
  constructor(scene,low=false){
    this.low=low;this.scene=scene;this.material=iron();this.pools=new Map()
    this.orb=new T.IcosahedronGeometry(1,1)
    // Smoke is opaque through its last active tick. Vary the surface
    // within that silhouette, never the radius or opacity of the cover.
    this.volume=new T.SphereGeometry(1,28,18)
    this.smoke=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{clock:{value:0},grain:{value:ensureKitNoise()}},
      defines:low?{LIGHT_SMOKE:1}:{},
      vertexShader:`varying vec3 n,ray;varying float nearCloud;
        void main(){
          n=normal;
          float radius=length(modelMatrix[0].xyz);
          vec4 pos=modelViewMatrix*vec4(position,1.);
          vec3 eye=cameraPosition-modelMatrix[3].xyz;
          bool inside=length(eye)<radius;
          ray=inside?position:position-eye/radius;
          nearCloud=inside?1.:0.;
          // A camera inside the cloud sees smoke even if another player
          // is closer than the far surface. Hands use a separate pass.
          if(inside)pos.xyz=mat3(viewMatrix)*position;
          gl_Position=projectionMatrix*pos;
          if(inside)gl_Position.z=-.999*gl_Position.w;
        }`,
      fragmentShader:`uniform float clock;uniform highp sampler3D grain;
        varying vec3 n,ray;varying float nearCloud;
        void main(){
          vec3 v=normalize(n),p=v*vec3(.71,.85,.71)+vec3(.033,-.071,-.014)*clock;
          vec3 flow=texture(grain,p*.76).rgb-.5;
          vec3 a=texture(grain,p+flow*.21).rgb;
          vec3 b=texture(grain,p*2.1+flow*.42+vec3(.0,.063,.0)*clock).rgb;
          float billow=.55*a.r+.26*a.g+.19*(1.-a.b);
          float edge=1.-max(0.,dot(-normalize(ray),v));
          float value=.43+.23*v.y+1.08*(billow-.5)+.44*(b.g-.5);
          #ifndef LIGHT_SMOKE
            vec3 detail=texture(grain,p*5.2+(a-.5)*.7).rgb;
            value+=.29*(detail.r-detail.b*.6-.18);
          #endif
          // The rim catches light, but stays inside the occlusion sphere.
          value+=smoothstep(.35,1.,edge)*(.31+.35*(a.g-.5));
          value=mix(value,.49+.42*(billow-.5)+.19*(b.g-.5),nearCloud);
          gl_FragColor=vec4(mix(vec3(.05,.066,.083),vec3(.51,.537,.53),smoothstep(.05,.96,value)),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`})
    // A translucent wisp can soften the boundary, never cut a hole in
    // it. The low preset keeps only the full-size opaque volume above.
    if(!low)this.wisp=new T.ShaderMaterial({uniforms:this.smoke.uniforms,transparent:true,depthWrite:false,
      vertexShader:`varying vec3 n,eye,ray;
        void main(){
          n=position;
          eye=(cameraPosition-modelMatrix[3].xyz)/length(modelMatrix[0].xyz);
          vec3 p=position*1.09;ray=p-eye;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`uniform float clock;uniform highp sampler3D grain;
        varying vec3 n,eye,ray;
        void main(){
          float d=length(cross(normalize(ray),eye));
          if(d<.96||dot(eye,eye)<1.19)discard;
          vec3 pos=n*1.44+vec3(.042,-.087,-.035)*clock;
          vec3 a=texture(grain,pos).rgb;
          float w=1.-smoothstep(.963,1.076,d+.084*(a.b-a.r));
          float fade=w*smoothstep(.96,.999,d)*.72;
          if(fade<.01)discard;
          gl_FragColor=vec4(mix(vec3(.11,.133,.143),vec3(.46,.5,.52),a.g),fade);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`})
    this.flame=new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,
      uniforms:{clock:this.smoke.uniforms.clock},
      vertexShader:`varying vec2 q;varying vec3 heat;varying float seed;
        void main(){
          q=uv;heat=instanceColor;
          vec3 foot=instanceMatrix[3].xyz;
          seed=dot(foot.xz,vec2(2.56,3.79));
          vec3 right=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])+vec3(.00001,0.,0.));
          vec3 p=foot+right*(uv.x-.5)*instanceMatrix[0].x;
          p.y+=uv.y*instanceMatrix[1].y;
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`varying vec2 q;varying vec3 heat;varying float seed;uniform float clock;
        void main(){
          float t=clock*5.7+seed,h=q.y;
          float sway=.23*sin(5.4*h-t)+.12*sin(10.2*h-t*1.6);
          float x=(q.x-.5)*2.+h*sway;
          float ridge=sin(12.*x-7.*h+t*.92)+.45*cos(21.*x-12.*h+t*.71);
          float v=h/(.86+.12*sin(t*.57));
          float outer=1.-v-abs(x)*1.24+.13*ridge;
          float foot=smoothstep(.0,.19+.19*abs(x),h+.04*ridge-.13*x*x);
          float flame=smoothstep(-.06,.23,outer)*foot;
          float bed=(1.-smoothstep(.12,1.,abs(x)))*smoothstep(.0,.06,h)*(1.-smoothstep(.08,.37,h));
          float alpha=max(.71*bed,flame*(.99-.45*h));
          if(alpha<.02)discard;
          vec3 core=mix(.79*heat,vec3(1.,.87,.34),smoothstep(.13,.76,outer-.22*h+.09*ridge));
          gl_FragColor=vec4(core,alpha);
          #include <colorspace_fragment>
        }`})
    this.fire=new T.InstancedMesh(new T.PlaneGeometry(1,1),this.flame,480)
    this.fire.renderOrder=8
    this.fire.frustumCulled=false;this.fire.count=0;this.fire.visible=false
    this.fire.setColorAt(0,new T.Color())
    this.fire.instanceMatrix.setUsage(T.DynamicDrawUsage);this.fire.instanceColor.setUsage(T.DynamicDrawUsage)
    scene.add(this.fire);this.piece=new T.Object3D();this.tone=new T.Color()
    this.lamp=new T.MeshBasicMaterial({color:0x96efff,toneMapped:false})
    // A thrown smoke grenade is an armoury model. A deployed cloud is
    // a different mesh and program, even when both are on screen.
    for(const key of ['cloud','lamp']){
      this.add(key,0,0,0).visible=false
      this.pools.get(key).used=0
    }
  }
  add(id,x,y,z,scale=1){
    let pool=this.pools.get(id)
    if(!pool){pool={nodes:[],used:0};this.pools.set(id,pool)}
    let group=pool.nodes[pool.used++]
    if(!group){
      group=new T.Group()
      const model=weaponModel(id)
      if(this.low&&model?.carry)group.add(new T.Mesh(model.carry,this.material))
      else if(model){
        for(const key of ['body','mag','bolt'])if(model[key])group.add(new T.Mesh(decode(model[key]),this.material))
      }else if(id==='bomb')group.add(new T.Mesh(prop('hexCharge'),this.material))
      else{
        const mesh=id==='cloud'?new T.Mesh(this.volume,this.smoke):new T.Mesh(this.orb,this.lamp)
        // These are local world signals, not part of the wet reflection.
        mesh.layers.set(1)
        group.add(mesh)
        if(id==='cloud'&&this.wisp){
          const tail=new T.Mesh(this.volume,this.wisp)
          tail.layers.set(1);tail.renderOrder=4;group.add(tail)
        }
      }
      this.scene.add(group);pool.nodes.push(group)
    }
    group.visible=true;group.position.set(x,y,z);group.scale.setScalar(scale)
    return group
  }
  update(a,now,walls){
    for(const pool of this.pools.values())pool.used=0
    for(const drop of a.loot||[]){
      const {x,y,elev,gun}=drop
      this.add(gun.id,x*U,elev*U+.13,y*U,1.3).rotation.set(1.42,x*.2,.08)
      this.add('lamp',x*U,elev*U+.3,y*U,.038)
    }
    if(a.bomb)this.add('bomb',a.bomb.x*U,a.bomb.elev*U,a.bomb.y*U,.63)
    for(const g of a.grenades||[])this.add(g.kind,g.x*U,g.z*U,g.y*U,1.55).rotation.set(now*8,0,now*7)
    this.smoke.uniforms.clock.value=now
    let used=0
    for(const c of a.clouds||[]){
      const x=c.x*U,y=c.elev*U,z=c.y*U,r=c.radius*U
      if(c.kind==='smoke'){
        this.add('cloud',x,y+EYES*U,z,r)
      }else if(c.kind==='fire'){
        const count=this.low?11:22
        for(let j=0;j<count&&used<this.fire.instanceMatrix.count;j++){
          const t=j*2.39996,dist=r*.87*Math.sqrt((j+.25)/count)
          const h=(.74+.61*Math.sin(now*3.8+j)**2)*(.72+.28*Math.min(1,c.ttl))
          const o=this.piece
          const px=x+dist*Math.sin(t),pz=z+dist*Math.cos(t)
          const py=walls?fireFloor(walls,c,px,pz):y
          if(py===null)continue
          o.position.set(px,py+.01,pz)
          o.scale.set(Math.min(1.22,2*(r-dist)),h,1);o.updateMatrix()
          this.fire.setMatrixAt(used,o.matrix)
          this.fire.setColorAt(used++,this.tone.set(j%4?0xf45728:0xff9a45))
        }
      }else this.add('decoy',x,y+.11,z)
    }
    commitInstances(this.fire,used)
    for(const {used,nodes} of this.pools.values())for(let i=used;i<nodes.length;i++)nodes[i].visible=false
  }
  dispose(){
    for(const {nodes} of this.pools.values())for(const o of nodes)o.removeFromParent()
    this.wisp?.dispose()
    this.fire.removeFromParent();this.fire.geometry.dispose();this.fire.dispose()
    for(const key of ['material','orb','smoke','volume','flame','lamp'])this[key].dispose()
  }
}
