// The grandstands contain 18–48 fully painted characters, but a distant
// spectator is often only 30 pixels high. Cache their *actual* meshes, each
// from that seat's own direction. The opening flyover, close-ups and steep
// angles always render the original geometry.
import * as THREE from '../../vendor/three.js'
import {surface} from './sculpt.js'

const TILE=2.56,HEAD=.84
const move=new THREE.Matrix4().makeTranslation(0,-HEAD,0)
const forward=new THREE.Vector3(),eye=new THREE.Vector3()
const turn=new THREE.Euler(),pose=new THREE.Quaternion(),size=new THREE.Vector3(),row=new THREE.Matrix4()

function sheetMaterial(material,cols,rows){
  material.onBeforeCompile=sh=>{
    sh.vertexShader='attribute vec2 seatCell;\n'+sh.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\nvMapUv=(seatCell+uv)/vec2('+cols+'.,'+rows+'.);')
    // Mips average covered samples with transparent black. Unpremultiply at
    // the cutout edge so a snowy background doesn't leave a dark outline.
    sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\ndiffuseColor.rgb/=max(.48,diffuseColor.a);')
  }
  material.customProgramCacheKey=()=>'stand-'+cols+'-'+rows
  material.userData.shared=true
  return material
}

export class Audience{
  constructor(stage,root,fans){
    this.stage=stage
    const n=fans.reduce((sum,f)=>sum+f.list.length,0),cols=Math.ceil(Math.sqrt(n)),rows=Math.ceil(n/cols)
    const tile=stage.quality==='high'?160:stage.quality==='medium'?128:96
    const target=this.target=new THREE.WebGLRenderTarget(cols*tile,rows*tile,{
      generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter
    })
    const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(0,cols,rows,0,.01,8)
    camera.position.z=4
    const g=surface('slate'),cells=new THREE.InstancedBufferAttribute(new Float32Array(n*2),2)
    g.setAttribute('seatCell',cells)
    const opts={map:target.texture,alphaTest:.4,side:THREE.DoubleSide}
    const m=sheetMaterial(new THREE.MeshBasicMaterial({...opts,toneMapped:false}),cols,rows)
    const stand=this.stand=new THREE.InstancedMesh(g,m,n)
    stand.name='Grandstand / distant';stand.visible=false;stand.frustumCulled=false
    stand.castShadow=stage.quality==='high'
    if(stand.castShadow)stand.customDepthMaterial=sheetMaterial(new THREE.MeshDepthMaterial({...opts,depthPacking:THREE.RGBADepthPacking}),cols,rows)
    stand.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    root.add(stand)
    let index=0
    for(const {mesh,list} of fans){
      const cast=new THREE.InstancedMesh(mesh.geometry,mesh.material,list.length)
      cast.frustumCulled=false;scene.add(cast)
      for(let k=0;k<list.length;k++){
        const p=list[k],x=index%cols,y=Math.floor(index/cols)
        p.seat=index;p.anchor=new THREE.Vector3(p.x,p.y+HEAD*p.s,p.z)
        p.eye=new THREE.Vector3(0,12,14).sub(p.anchor).normalize()
        const yaw=Math.atan2(p.eye.x,p.eye.z),tilt=Math.asin(p.eye.y)
        pose.setFromEuler(turn.set(tilt,p.ry-yaw,0,'XYZ'))
        row.compose(eye.set(x+.5,y+.5,0),pose,size.setScalar(1/TILE)).multiply(move)
        cast.setMatrixAt(k,row)
        pose.setFromEuler(turn.set(-tilt,yaw,0,'YXZ'))
        row.compose(p.anchor,pose,size.setScalar(p.s*TILE))
        cells.setXY(index,x,y);stand.setMatrixAt(index++,row)
      }
    }
    this.ready=this.capture(scene,camera)
  }
  async capture(scene,camera){
    const {stage,target}=this,r=stage.renderer
    const paint=fn=>{
      const before=r.getRenderTarget(),color=r.getClearColor(new THREE.Color()),alpha=r.getClearAlpha()
      const shadows=r.shadowMap.needsUpdate
      try{
        r.setRenderTarget(target);r.setClearColor(0,0);r.shadowMap.needsUpdate=false
        return fn()
      }finally{
        r.setRenderTarget(before);r.setClearColor(color,alpha);r.shadowMap.needsUpdate=shadows
      }
    }
    try{
      // Link during the existing stage warm-up. Never bake placeholder
      // colours if an atlas is still decoding on a direct room join.
      const link=paint(()=>r.compileAsync(scene,camera))
      await link
      const pending=()=>scene.children.some(o=>!o.material.map.userData.ready.value)
      for(let i=0;i<24&&!this.disposed&&!stage.lost&&pending();i++)
        await new Promise(resolve=>requestAnimationFrame(resolve))
      if(this.disposed||stage.lost||pending())return
      paint(()=>r.render(scene,camera))
      this.available=true
    }catch{
      // The full meshes are the fallback if the driver can't build a cache.
      this.available=false
    }finally{
      for(const o of scene.children)o.dispose()
    }
  }
  begin(playing){
    this.active=playing&&this.available
    this.n=0;this.dirty=false
    const {camera,h}=this.stage
    this.reach=Math.max(9,(h||720)*camera.projectionMatrix.elements[5]*.5/(this.target.width>1000?103:84))
  }
  distant(p,animate,hop){
    if(!this.active)return false
    forward.subVectors(this.stage.camera.position,p.anchor)
    const distance=forward.length()
    const show=distance>this.reach*(p.distant?.96:1.04)&&forward.dot(p.eye)>distance*(p.distant?.86:.9)
    const data=this.stand.instanceMatrix.array,i=p.seat*16+13
    if(show){
      this.n++
      if(animate||!p.distant){data[i]=p.anchor.y+hop;this.dirty=true}
    }else if(p.distant!==false){data[i]=-500;this.dirty=true}
    p.distant=show
    return show
  }
  end(){
    this.stand.visible=this.n>0
    if(this.dirty)this.stand.instanceMatrix.needsUpdate=true
  }
  dispose(){
    this.disposed=true;this.target.dispose()
    this.stand.customDepthMaterial?.dispose();this.stand.material.dispose()
  }
}
