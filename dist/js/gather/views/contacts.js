import * as THREE from '../../../vendor/three.js'
import {uploadUsed} from '../../kit/buffer.js'

// The footprint follows the support of the model, not its widest point
// (eaves, hands or a flag). Half extents, ground and rounded-square flag.
const footprints={
  stool:[.63,.576,0,1],pedestal:[1.83,1.83],feastTable:[3.12,3.12],
  carryTable:[1.59,.71,0,1],teaStand:[1.45,.84,0,1],wayflag:[.26,.24],
  plumPost:[.84,.84,-1.64],markerBuoy:[.51,.51,-.65],
  windmill:[.47,.36],reedScreen:[1.16,.46,0,1],laneWall:[1.28,1.28,0,1],
  letter:[.83,.87,0,1],paperLamp:[.5,.48],balance:[1.12,.64],
  stove:[.87,.87],basin:[.84,.77],ladder:[.49,.3,0,1],shutter:[1.49,.42,0,1],
  switch:[.69,.63],parcel:[.604,.54,.08,1],bowl:[.36,.36],
  sconce:[.69,.69],stoneTile:[1.95,1.88,0,1],plank:[1.17,.94,-.43,1],
  safe:[.935,.695,0,1],present:[.56,.59,0,1],stall:[2.07,1.18,0,1],lampTower:[1.94,1.71,0,1],
  'p/fort':[1.24,1.24],'l/redPot':[2.84,2.84],'t/home':[2.57,2.32,0,1]
}
const vertexShader=`
  attribute vec4 center,axes;
  varying vec2 uvShadow;
  varying float strength;
  void main(){
    uvShadow=position.xy*1.48;
    strength=center.w;
    vec2 p=center.xz+mat2(axes)*uvShadow;
    gl_Position=projectionMatrix*viewMatrix*vec4(p.x,center.y,p.y,1.);
  }`
const fragmentShader=`
  varying vec2 uvShadow;
  varying float strength;
  void main(){
    vec2 q=uvShadow*uvShadow;
    float d=strength<0.?dot(q,q)*.54:dot(q,q);
    float a=1.-smoothstep(.085,2.03,d);
    gl_FragColor=vec4(.039,.045,.108,a*a*abs(strength));
  }`

// A single draw independent of the shadow-map refresh rate. Sharing the
// same 2 attributes across every frame avoids dozens of dummy scene nodes.
export class Contacts{
  constructor(parent,sun){
    this.dx=-sun[0]/24
    this.castAngle=Math.atan2(sun[2]/24,this.dx)
    const geometry=new THREE.InstancedBufferGeometry()
    geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
    geometry.setIndex([0,2,1,2,0,3]) // projected onto XZ, facing +Y
    this.geometry=geometry
    this.center=new THREE.InstancedBufferAttribute(new Float32Array(128*4),4).setUsage(THREE.DynamicDrawUsage)
    this.axes=new THREE.InstancedBufferAttribute(new Float32Array(128*4),4).setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute('center',this.center);geometry.setAttribute('axes',this.axes)
    const material=new THREE.ShaderMaterial({vertexShader,fragmentShader,
      transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
    const mesh=new THREE.Mesh(geometry,material)
    mesh.frustumCulled=false;mesh.name='Village / contact';mesh.renderOrder=1
    this.mesh=mesh;parent.add(mesh)
  }
  begin(){this.count=0}
  add(id,o,yaw){
    const shape=footprints[id]
    if(!shape)return
    const [rx,rz,height=0,square]=shape
    const {x,y,z}=o.position
    if(y>.31)return // on a table, being held or attached to another model
    this.put(x,z,height,rx*o.scale.x,rz*o.scale.z,yaw,square?-.48:.56)
  }
  actor(x,z,floor,size){
    this.put(x+this.dx*size*.69,z-size*.417,floor,size*1.04,size*.531,this.castAngle,.32)
  }
  put(x,z,floor,rx,rz,yaw,opacity){
    if(this.count>=this.center.count)return
    const i=this.count++,s=Math.sin(yaw),c=Math.cos(yaw)
    const bias=Math.min(.25,.15*Math.min(rx,rz))
    this.center.setXYZW(i,x+this.dx*bias,floor+.017,z-.61*bias,opacity)
    this.axes.setXYZW(i,c*rx,-s*rx,s*rz,c*rz)
  }
  end(){
    this.mesh.visible=this.count>0
    if(!this.count)return
    this.geometry.instanceCount=this.count
    uploadUsed(this.center,this.count);uploadUsed(this.axes,this.count)
  }
}
