import * as THREE from '../../../vendor/three.js'
import {meshes} from '../../art/gather.js'
import {decode} from '../../kit/library.js'
import {model,sharedFacade} from '../../kit/town.js'
import {prop as festival} from '../../kit/lantern.js'
import {geometry as party,lacquer} from '../../classic/sculpt.js'
import {shade,halo} from '../../kit/decals.js'
import {release} from '../../kit/engine.js'
import {Contacts} from './contacts.js'
import {uploadUsed} from '../../kit/buffer.js'

// A coloured mask baked on specific Blender faces lets a single instance
// change silk, paper or paint without recolouring brass, eyes and shadows.
let painted,festivalMat,partyMat,sceneryMat,muted,roofMat,towerMat,emberMat,solid,plain,line,ring,orb,slab
// Roof snow is a separate atlas swatch in the village set. Its high
// contrast flecks sparkle at grazing angles. Blend only that swatch with
// the underlying facet colour and keep the dark red bay screens intact.
function villagePaint(){
  if(roofMat)return roofMat
  roofMat=sharedFacade().clone()
  roofMat.userData.shared=true
  roofMat.onBeforeCompile=sh=>{
    sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
        vec3 grain=texture2D(map,vMapUv).rgb;
        bool snow=vMapUv.x>.75&&vMapUv.y>.25&&vMapUv.y<.5;
        if(snow)grain=mix(vec3(.58,.652,.758),grain,.13);
        diffuseColor.rgb*=grain;
      #endif`)
  }
  roofMat.customProgramCacheKey=()=>'village-snow'
  return roofMat
}
function art(){
  if(painted)return painted
  painted=new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,specular:'#392f30',shininess:26})
  painted.userData.shared=true
  painted.onBeforeCompile=sh=>{
    paintTags(sh)
    // Glazed highlights on red lacquer and narrow, warmer reflections on
    // brass inlay. Edge light comes from the sky, not a screen-space line.
    sh.fragmentShader=sh.fragmentShader.replace('#include <lights_phong_fragment>',`
      #include <lights_phong_fragment>
      vec3 paint=diffuseColor.rgb;
      float brass=smoothstep(.067,.29,paint.g-paint.b)*smoothstep(.34,.71,paint.r);
      float red=smoothstep(.12,.52,paint.r-paint.g);
      float rim=1.-abs(dot(normal,normalize(vViewPosition)));
      material.specularShininess=21.+17.*red+14.*brass;
      material.specularColor+=vec3(.069,.032,.018)*red+vec3(.241,.152,.036)*brass;
      material.diffuseColor*=1.12;
      totalEmissiveRadiance+=mix(vec3(.021,.032,.057),vec3(.13,.068,.018),brass)*rim*rim;
    `)
  }
  painted.customProgramCacheKey=()=>'village-lacquer'
  return painted
}
// The two lamp shades and their carved frame share the same pivot.
// Bake light falloff into the vertices of each storey. This keeps the
// mullions readable without stacking six large translucent light cards.
function tower(){
  if(towerMat)return towerMat
  towerMat=shared(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}))
  towerMat.onBeforeCompile=sh=>{
    sh.vertexShader='attribute vec3 aTag;varying vec3 lamplight;\n'+sh.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      lamplight=vec3(0.);
      #ifdef USE_INSTANCING_COLOR
        vec3 lamp=instanceColor;
        float pane=aTag.x;
        float dy=min(abs(position.y-1.56),abs(position.y-3.56));
        float falloff=1.-smoothstep(.36,1.26,dy);
        vColor.rgb=color.rgb*mix(vec3(1.),vec3(.047,.055,.128),pane);
        lamplight=lamp*falloff*mix(.176,1.46,pane);
      #endif`)
    sh.fragmentShader='varying vec3 lamplight;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance+=lamplight;')
  }
  towerMat.customProgramCacheKey=()=>'village-lit-paper'
  return towerMat
}
function paintTags(sh){
  sh.vertexShader='attribute vec3 aTag;\n'+sh.vertexShader.replace('#include <color_vertex>',`
    #include <color_vertex>
    #ifdef USE_INSTANCING_COLOR
      if(aTag.x<.5)vColor.rgb=color.rgb;
    #endif`)
}
function sceneryPaint(material){
  if(material===painted){
    if(!muted){
      muted=shared(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,color:'#cdc6ce'}))
      muted.onBeforeCompile=paintTags
      muted.customProgramCacheKey=()=>'village-wings'
    }
    return muted
  }
  if(material===partyMat){
    if(!sceneryMat){sceneryMat=lacquer();sceneryMat.color.set('#c9cbd7')}
    return sceneryMat
  }
  return material
}
function shared(item){item.userData.shared=true;return item}
function object(id){
  const name=id.slice(2)
  let mesh
  if(id.startsWith('p/'))mesh=new THREE.Mesh(party(name),partyMat??=lacquer())
  else if(id.startsWith('t/'))mesh=new THREE.Mesh(model(name),villagePaint())
  else if(id.startsWith('l/'))mesh=new THREE.Mesh(festival(name),festivalMat??=shared(new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,specular:'#473d36',shininess:24})))
  else if(id==='shade')mesh=shade()
  else if(id==='halo')mesh=halo()
  else if(id==='rod'||id==='glint'||id==='band'||id==='point'||id==='plate'){
    solid??=shared(new THREE.MeshLambertMaterial({side:THREE.DoubleSide}))
    plain??=shared(new THREE.MeshBasicMaterial({side:THREE.DoubleSide,toneMapped:false}))
    const geo=id==='plate'?(slab??=shared(new THREE.BoxGeometry(1,1,1))):
      id==='point'?(orb??=shared(new THREE.IcosahedronGeometry(1,1))):
      id==='band'?(ring??=shared(new THREE.TorusGeometry(1,.033,6,48))):
      (line??=shared(new THREE.CylinderGeometry(1,1,1,7)))
    mesh=new THREE.Mesh(geo,id==='rod'||id==='plate'?solid:plain)
  }else{
    if(!Object.hasOwn(meshes,id))throw Error('Missing village model '+id)
    const material=id==='lampTower'||id==='towerLight'?tower():id==='ember'?
      (emberMat??=shared(new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false}))):art()
    mesh=new THREE.Mesh(decode(meshes[id]),material)
  }
  mesh.name='Village / '+id
  mesh.castShadow=mesh.receiveShadow=!['halo','shade','glint','point','band','ember','towerLight'].includes(id)
  mesh.userData.batch=true;mesh.userData.tint??=new THREE.Color()
  return mesh
}
const up=new THREE.Vector3(0,1,0),axis=new THREE.Vector3()
const viewVolume=new THREE.Frustum(),projection=new THREE.Matrix4()
function swatch(mesh,color){
  if(mesh.userData.swatch!==color||color?.isColor){
    mesh.userData.tint.set(color);mesh.userData.swatch=color
  }
}
const stretch=new Set(['plate','feastTable','plank','stall','t/garden','letter','t/home','t/gate','beam'])
const shrink=new Set(['pan','stool','pedestal','sachet','tray','basin','present'])
// Dynamic props keep their mesh between frames and join Stage's instanced
// batches. No scene traversal or allocation for discarded snapshots.
export class Props{
  constructor(parent,sun){
    this.xScale=1;this.root=new THREE.Group();parent.add(this.root);this.rows=new Map()
    if(sun)this.contacts=new Contacts(this.root,sun)
  }
  // One buffer per model for the lifetime of the act. The phone layout
  // scales the group, independently of the original authored transforms.
  freeze(sky){
    this.clusters=[]
    const shade=new THREE.Color(['moon','opera','rain'].includes(sky)?'#a5b3d0':'#c7d1da')
    this.root.clear()
    for(const [id,{list}] of this.rows){
      const {geometry,material}=list[0]
      const batch=new THREE.InstancedMesh(geometry,sceneryPaint(material),list.length)
      batch.name='Scenery / '+id
      batch.renderOrder=list[0].renderOrder
      for(let i=0;i<list.length;i++){
        const o=list[i],tint=o.userData.tint
        o.updateMatrix();batch.setMatrixAt(i,o.matrix)
        if(id!=='halo'&&id!=='shade')tint.multiply(shade)
        batch.setColorAt(i,tint)
      }
      batch.updateMatrix();batch.matrixAutoUpdate=false
      this.root.add(batch)
      if(list.length>2&&geometry.userData.tris*list.length>=1800){
        const bounds=list.map(o=>{
          const sphere=geometry.boundingSphere.clone().applyMatrix4(o.matrix)
          sphere.radius+=.21 // reserve the small camera kick
          return sphere
        })
        const order=Uint16Array.from(bounds,(_,i)=>i)
        this.clusters.push({batch,bounds,order,matrices:batch.instanceMatrix.array.slice(),colors:batch.instanceColor.array.slice()})
        batch.frustumCulled=false
      }
    }
    this.rows.clear()
  }
  cull(camera){
    if(!this.clusters?.length)return
    // The shared sphere of a long street always intersects the camera.
    // Test each roof/tree in set space and upload only on a visibility
    // change. Ordinary camera motion keeps these buffers untouched.
    this.root.updateMatrix()
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(this.root.matrix)
    viewVolume.setFromProjectionMatrix(projection)
    for(const {batch,bounds,order,matrices,colors} of this.clusters){
      let count=0,dirty=false
      for(let i=0;i<bounds.length;i++){
        if(!viewVolume.intersectsSphere(bounds[i]))continue
        if(order[count]!==i){
          order[count]=i;dirty=true
          batch.instanceMatrix.array.set(matrices.subarray(i*16,i*16+16),count*16)
          batch.instanceColor.array.set(colors.subarray(i*3,i*3+3),count*3)
        }
        count++
      }
      batch.visible=count>0;batch.count=count
      if(dirty){
        uploadUsed(batch.instanceMatrix,count)
        uploadUsed(batch.instanceColor,count)
      }
    }
  }
  begin(){
    this.contacts?.begin()
    for(const row of this.rows.values())row.n=0
  }
  next(id){
    let row=this.rows.get(id)
    if(!row)this.rows.set(id,row={list:[],n:0,stretch:stretch.has(id),shrink:shrink.has(id)})
    let mesh=row.list[row.n++]
    if(!mesh){mesh=object(id);row.list.push(mesh);this.root.add(mesh)}
    mesh.visible=true
    return mesh
  }
  put(id,x,y,z,scale=1,yaw=0,color='#ffffff',pitch=0,roll=0){
    const mesh=this.next(id)
    mesh.position.set(x*this.xScale,y,z)
    const rot=mesh.rotation
    if(rot.x!==pitch||rot.y!==yaw||rot.z!==roll||rot.order!=='YXZ')rot.set(pitch,yaw,roll,'YXZ')
    if(Array.isArray(scale))mesh.scale.set(scale[0],scale[1],scale[2])
    else mesh.scale.setScalar(scale)
    if(this.xScale!==1){
      const row=this.rows.get(id)
      if(row.stretch)mesh.scale.x*=this.xScale
      if(row.shrink)mesh.scale.multiplyScalar(Math.sqrt(this.xScale))
    }
    this.contacts?.add(id,mesh,yaw)
    if(id==='halo')mesh.userData.tint.set(color)
    else swatch(mesh,color)
    return mesh
  }
  rod(a,b,r,c,lit=false){
    axis.set((b.x-a.x)*this.xScale,(b.y||0)-(a.y||0),b.z-a.z)
    const n=axis.length()
    if(n<.0001)return
    const o=this.next(lit?'glint':'rod')
    o.position.set((a.x+b.x)*this.xScale*.5,(a.y||0)+axis.y*.5,a.z+axis.z*.5)
    o.scale.set(r,n,r)
    swatch(o,c)
    o.quaternion.setFromUnitVectors(up,axis.multiplyScalar(1/n))
    return o
  }
  shadow(x,y,z,w,h=w,k=.88){
    this.put('shade',x,y+.027,z,[w,k,h],0,'#000000')
  }
  glow(x,y,z,r,color,k=.33){
    this.put('halo',x,y,z,r,0,color).userData.tint.multiplyScalar(k)
  }
  end(){
    this.contacts?.end()
    for(const {n,list} of this.rows.values())for(let i=n;i<list.length;i++)list[i].visible=false
  }
  dispose(){release(this.root);this.rows.clear()}
}
