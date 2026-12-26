// Ground marks have depth: they can never wash out a face. All decals share
// one instanced draw. A gap in a target always represents missing progress.
import * as THREE from '../../../vendor/three.js'
import {commitInstances,uploadUsed} from '../../kit/buffer.js'
const gVertex=`
  attribute vec4 shape;
  attribute vec3 style;
  varying vec4 form; varying vec3 ink; varying vec3 pen; varying vec2 q;
  void main(){
    q=position.xy;form=shape;pen=style;ink=instanceColor;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
  }`
const gFragment=`
  varying vec2 q; varying vec3 ink; varying vec4 form; varying vec3 pen;
  void main(){
    float d=length(q); float a=fract(.5+atan(q.x,-q.y)*.15915494);
    if(form.x>.5){
      vec2 f=abs(q)-.726;
      d=length(max(f,vec2(0.)))+min(max(f.x,f.y),0.)+.726;
    }
    float aa=clamp(fwidth(d),.002,.24);
    float body=1.-smoothstep(.936-aa,.936+aa,d);
    float edge=1.-smoothstep(pen.x-aa,pen.x+aa,abs(d-.917));
    float arc=1.-step(form.z,a);
    if(form.w>.5)edge*=1.-.88*step(.6,fract(a*form.w));
    if(pen.y>.5)body*=.65+.35*step(.55,fract((q.x+q.y)*5.));
    float visible=max(body*form.y,edge*mix(.18,1.,arc));
    if(visible<.002)discard;
    gl_FragColor=vec4(ink,visible*pen.z);
    #include <colorspace_fragment>
  }`
const tmp=new THREE.Object3D(),tint=new THREE.Color()
export class Marks{
  constructor(parent,cap=180){
    const g=new THREE.PlaneGeometry(2,2)
    const attr=(k,n)=>{
      const v=new THREE.InstancedBufferAttribute(new Float32Array(n*cap),n)
      v.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,v)
      return v
    }
    this.shape=attr('shape',4);this.style=attr('style',3)
    const m=new THREE.ShaderMaterial({vertexShader:gVertex,fragmentShader:gFragment,
      transparent:true,side:THREE.DoubleSide,forceSinglePass:true,depthWrite:false,toneMapped:false})
    const mesh=this.mesh=new THREE.InstancedMesh(g,m,cap)
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.renderOrder=4;mesh.frustumCulled=false;mesh.count=0;this.cap=cap
    parent.add(mesh)
  }
  begin(){this.n=0}
  put(pt,r,color,{y=.035,fill=.13,alpha=.87,progress=1,dash=0,rect=false,depth=r,thick=.044,turn=0,stripe=false,tilt=-Math.PI/2,pitch=0}={}){
    const i=this.n
    if(i>=this.cap)return
    tmp.position.set(pt.x*(this.xScale||1),(pt.y||0)+y+i*.00009,pt.z)
    tmp.rotation.set(tilt,turn,pitch,'YZX')
    tmp.scale.set(r*(rect?this.xScale||1:1),depth,1);tmp.updateMatrix()
    this.mesh.setMatrixAt(i,tmp.matrix)
    this.mesh.setColorAt(i,tint.set(color))
    this.shape.setXYZW(i,+rect,fill,progress,dash)
    this.style.setXYZ(i,thick,+stripe,alpha)
    this.n++
  }
  end(){
    uploadUsed(this.shape,this.n);uploadUsed(this.style,this.n)
    commitInstances(this.mesh,this.n)
  }
}
