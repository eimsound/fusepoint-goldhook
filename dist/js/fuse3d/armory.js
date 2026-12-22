import * as T from '../../vendor/three.js'
import {MODELS} from '../art/armory.js'
import {decode} from '../kit/library.js'
import {prop} from '../kit/lantern.js'
import {U} from './surface.js'

export const weaponModel=id=>MODELS[id]
export function iron(sleeve=false){
  const m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false})
  m.customProgramCacheKey=()=>sleeve?'iron-fabric':'iron-metal'
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 viewPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nviewPoint=mvPosition.xyz;')
    shader.fragmentShader='varying vec3 viewPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 n=normalize(cross(dFdx(viewPoint),dFdy(viewPoint)));
      float sun=dot(n,normalize(vec3(-.43,.81,.42)));
      float rim=1.-abs(dot(normalize(viewPoint),n));
      ${sleeve?'diffuseColor.rgb=vec3(.028,.035,.05)+vec3(.11,.135,.17)*dot(diffuseColor.rgb,vec3(.26,.62,.12));':''}
      diffuseColor.rgb*=sun>.58?1.48:sun>.04?1.:.55;
      diffuseColor.rgb+=vec3(.006,.009,.014)+vec3(.12,.15,.19)*smoothstep(.78,.87,rim)*step(.1,sun);
    `)
  }
  return m
}
export function fitGun(model,body,mag,bolt){
  body.geometry=model?decode(model.body):prop('brocade')
  mag.geometry=model?.mag?decode(model.mag):prop('capsule')
  mag.visible=!model||!!model.mag
  bolt.geometry=model?.bolt?decode(model.bolt):prop('slide')
  bolt.visible=!model||!!model.bolt
}

// Pool actual item meshes for drops, thrown devices and faceted smoke.
export class FieldItems{
  constructor(scene){
    this.scene=scene;this.material=iron();this.pools=new Map()
    this.orb=new T.IcosahedronGeometry(1,1)
    this.smoke=new T.MeshBasicMaterial({color:0x88959e,side:T.DoubleSide})
    this.flame=new T.MeshBasicMaterial({color:0xf09955,toneMapped:false})
    this.spark=new T.MeshBasicMaterial({color:0xffcd8a,toneMapped:false})
    this.lamp=new T.MeshBasicMaterial({color:0x96efff,toneMapped:false})
  }
  add(id,x,y,z,scale=1){
    let pool=this.pools.get(id)
    if(!pool){pool={nodes:[],used:0};this.pools.set(id,pool)}
    let group=pool.nodes[pool.used++]
    if(!group){
      group=new T.Group()
      const model=MODELS[id]
      if(model){
        for(const key of ['body','mag','bolt'])if(model[key])group.add(new T.Mesh(decode(model[key]),this.material))
      }else if(id==='bomb')group.add(new T.Mesh(prop('hexCharge'),this.material))
      else group.add(new T.Mesh(this.orb,this[id]))
      this.scene.add(group);pool.nodes.push(group)
    }
    group.visible=true;group.position.set(x,y,z);group.scale.setScalar(scale)
    return group
  }
  update(a,now){
    for(const pool of this.pools.values())pool.used=0
    for(const drop of a.loot||[]){
      const {x,y,elev,gun}=drop
      this.add(gun.id,x*U,elev*U+.13,y*U,1.3).rotation.set(1.42,x*.2,.08)
      this.add('lamp',x*U,elev*U+.3,y*U,.038)
    }
    if(a.bomb)this.add('bomb',a.bomb.x*U,a.bomb.elev*U,a.bomb.y*U,.63)
    for(const g of a.grenades||[])this.add(g.kind,g.x*U,g.z*U,g.y*U,1.55).rotation.set(now*8,0,now*7)
    for(const c of a.clouds||[]){
      const x=c.x*U,y=c.elev*U,z=c.y*U,r=c.radius*U
      if(c.kind==='smoke'){
        const fog=this.add('smoke',x,y+1,z,r)
        fog.scale.y*=.86;fog.rotation.y=now*.072
        for(let j=0;j<8;j++){
          const t=j*2.4+now*.04
          this.add('smoke',x+r*.59*Math.sin(t),y+1.32+.36*Math.sin(t*2),z+r*.59*Math.cos(t),r*.52)
        }
      }else if(c.kind==='fire'){
        for(let j=0;j<25;j++){
          const t=j*2.4,dist=r*Math.sqrt((j+1)/25)
          const h=.31+.27*Math.sin(now*8+j)**2
          const flame=this.add(j%3?'flame':'spark',x+dist*Math.sin(t),y+h*.48,z+dist*Math.cos(t),.42)
          flame.scale.y=h
        }
      }else this.add('decoy',x,y+.11,z)
    }
    for(const {used,nodes} of this.pools.values())for(let i=used;i<nodes.length;i++)nodes[i].visible=false
  }
  dispose(){
    for(const {nodes} of this.pools.values())for(const o of nodes)o.removeFromParent()
    for(const key of ['material','orb','smoke','flame','spark','lamp'])this[key].dispose()
  }
}
