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
    vec4 at=instanceMatrix*vec4(position,1.);
    #ifdef ROOF_SLOPE
      at.y-=ROOF_SLOPE*(abs(at.x)-abs(instanceMatrix[3].x));
    #endif
    gl_Position=projectionMatrix*modelViewMatrix*at;
  }`
const gFragment=`
  varying vec2 q; varying vec3 ink; varying vec4 form; varying vec3 pen;
  void main(){
    float d=length(q);
    if(form.x<-.5){
      // A keyline keeps the local feet readable on both snow and shadow.
      // Short, broken brackets cannot be mistaken for a hit radius. Only
      // directional actions get the warm facing tab.
      float aa=clamp(fwidth(d),.002,.1);
      float split=smoothstep(.062-aa,.062+aa,min(abs(q.x),abs(q.y)));
      float front=0.;
      if(form.x< -1.5){
        float facing=dot(q,form.zw)/max(d,.001);
        front=smoothstep(.938-aa*.21,.948+aa*.21,facing);
        split=max(split,front);
      }
      float delta=abs(d-.867);
      float stroke=1.-smoothstep(pen.x-aa,pen.x+aa,delta);
      float under=1.-smoothstep(.109-aa,.109+aa,delta);
      vec3 color=mix(ink,vec3(1.,.77,.312),front);
      vec3 result=mix(color,vec3(.009,.018,.037),under*(1.-stroke));
      float alpha=max((1.-smoothstep(.74,.86,d))*form.y,under*split);
      gl_FragColor=vec4(result,alpha*pen.z);
      #include <colorspace_fragment>
      return;
    }
    if(form.x>.5){
      vec2 f=abs(q)-.726;
      d=length(max(f,vec2(0.)))+min(max(f.x,f.y),0.)+.726;
    }
    float aa=clamp(fwidth(d),.002,.24);
    float body=1.-smoothstep(.936-aa,.936+aa,d);
    float edge=1.-smoothstep(pen.x-aa,pen.x+aa,abs(d-.917));
    float arc=1.;
    if(form.z<1.||form.w>.5){
      float a=fract(.5+atan(q.x,-q.y)*.15915494);
      arc=1.-step(form.z,a);
      if(form.w>.5)edge*=1.-.88*step(.6,fract(a*form.w));
    }
    if(pen.y>.5)body*=.65+.35*step(.55,fract((q.x+q.y)*5.));
    float visible=max(body*form.y,edge*mix(.18,1.,arc));
    if(visible<.002)discard;
    gl_FragColor=vec4(ink,visible*pen.z);
    #include <colorspace_fragment>
  }`
const tmp=new THREE.Object3D(),tint=new THREE.Color()
export class Marks{
  constructor(parent,cap=180,slope=0){
    const g=new THREE.PlaneGeometry(2,2,slope?12:1,1)
    const attr=(k,n)=>{
      const v=new THREE.InstancedBufferAttribute(new Float32Array(n*cap),n)
      v.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,v)
      return v
    }
    this.shape=attr('shape',4);this.style=attr('style',3)
    const m=new THREE.ShaderMaterial({vertexShader:gVertex,fragmentShader:gFragment,
      transparent:true,side:THREE.DoubleSide,forceSinglePass:true,depthWrite:false,toneMapped:false})
    if(slope)m.defines.ROOF_SLOPE=slope
    const mesh=this.mesh=new THREE.InstancedMesh(g,m,cap)
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.renderOrder=4;mesh.frustumCulled=false;mesh.count=0;this.cap=cap
    parent.add(mesh)
  }
  begin(){this.n=0}
  put(pt,r,color,{y=.035,fill=.13,alpha=.87,progress=1,dash=0,rect=false,depth=r,thick=.044,turn=0,stripe=false,tilt=-Math.PI/2,pitch=0,self=false,heading=null}={}){
    const i=this.n
    if(i>=this.cap)return
    tmp.position.set(pt.x*(this.xScale||1),(pt.y||0)+y+i*.00009,pt.z)
    tmp.rotation.set(tilt,turn,pitch,'YZX')
    tmp.scale.set(r*(rect?this.xScale||1:1),depth,1);tmp.updateMatrix()
    this.mesh.setMatrixAt(i,tmp.matrix)
    this.mesh.setColorAt(i,tint.set(color))
    const form=self?(heading==null?-1:-2):+rect
    if(heading==null)this.shape.setXYZW(i,form,fill,progress,dash)
    else this.shape.setXYZW(i,form,fill,Math.cos(heading),-Math.sin(heading))
    this.style.setXYZ(i,thick,+stripe,alpha)
    this.n++
  }
  end(){
    uploadUsed(this.shape,this.n);uploadUsed(this.style,this.n)
    commitInstances(this.mesh,this.n)
  }
}
