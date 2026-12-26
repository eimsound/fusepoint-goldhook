// All chains, cables and lightning arcs in one ribbon mesh. The bow of a rope is
// two damped modes driven by how its ends move, which gives slack, twang and
// swing at a fraction of the cost of a particle chain.
import * as THREE from '../../vendor/three.js'
import {uploadUsed} from '../kit/buffer.js'
import {clamp} from './space.js'
const SEG=22,MAX=120,{sin,hypot,PI,min,abs}=Math
export const CHAIN=0,CABLE=1,ARC=2
const BOW1=Float64Array.from({length:SEG+1},(_,i)=>sin(i*PI/SEG))
const BOW2=Float64Array.from({length:SEG+1},(_,i)=>sin(i*PI*2/SEG))
const VERT=`attribute vec2 side;attribute vec4 tone;varying vec2 u;varying vec4 c;varying float vZ;
void main(){u=side;c=tone;vec4 p=viewMatrix*vec4(position,1.);vZ=-p.z;gl_Position=projectionMatrix*p;}`
const FRAG=`varying vec2 u;varying vec4 c;varying float vZ;uniform vec3 uKey,uLamp;
float oval(vec2 p,float h,float r){p.y-=clamp(p.y,-h,h);return length(p)-r;}
void main(){float kind=floor(c.a+.5);vec3 n=vec3(0.,0.,1.),base=c.rgb;float a=1.;
  if(kind<.5){
    float v=u.y,f=fract(v)-.5;vec2 p=vec2(u.x,f*2.);
    float face=abs(oval(p,.44,.7))-.2,q=v+.5,g=fract(q)-.5,edge=max(abs(u.x)-.2,abs(g)*2.-.98);
    float w=fwidth(u.x)*1.1+.02,on=1.-smoothstep(-w,w,face),bar=1.-smoothstep(-w,w,edge);
    vec2 d=p;d.y-=clamp(d.y,-.44,.44);float s=(length(d)-.7)/.2;vec2 o=normalize(d+1e-4)*s;
    if(on>.5)n=normalize(vec3(o,sqrt(max(.05,1.-s*s))));if(bar>on||abs(g)<.2&&bar>.5){n=normalize(vec3(u.x*3.6,0.,.6));}
    a=max(on,bar);base*=mix(.75,1.1,step(on,bar));
  }else if(kind<1.5){float t=fract(u.y*1.2+u.x*.32);n=normalize(vec3(u.x*1.1,(t-.5)*1.3,.7));base*=.45+.75*sin(t*3.14);a=1.-smoothstep(.86,1.,abs(u.x));}
  else{float e=1.-abs(u.x);gl_FragColor=vec4(mix(c.rgb,vec3(1.),smoothstep(.55,.9,e))*(.6+3.*smoothstep(.5,1.,e)),smoothstep(0.,.7,e)*u.y);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;}
  float key=max(0.,dot(n,uKey)),gl=pow(max(0.,dot(reflect(-uKey,n),vec3(0.,0.,1.))),18.);
  float lead=1.-step(.5,kind);
  gl_FragColor=vec4(base*(.37+.96*key+lead*.31)+uLamp*(gl*(.58+lead*1.02)+.08*(1.-n.z)),a);if(a<.02)discard;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
export class Ropes{
  constructor(scene){
    const n=MAX*(SEG+1)*2,g=new THREE.BufferGeometry(),idx=[];this.pos=new Float32Array(n*3);this.side=new Float32Array(n*2);this.tone=new Float32Array(n*4)
    for(let r=0;r<MAX;r++)for(let i=0;i<SEG;i++){const a=(r*(SEG+1)+i)*2;idx.push(a,a+2,a+1,a+1,a+2,a+3)}
    for(const [k,a,s] of [['position',this.pos,3],['side',this.side,2],['tone',this.tone,4]]){const b=new THREE.BufferAttribute(a,s);b.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,b)}
    g.setIndex(idx);this.mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:FRAG,transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,uniforms:{uKey:{value:new THREE.Vector3(-.42,.6,.68).normalize()},uLamp:{value:new THREE.Color('#ffd6a0')}}}))
    this.mesh.frustumCulled=false;this.mesh.renderOrder=3;scene.add(this.mesh);this.state=new Map();this.n=0
  }
  begin(){this.n=0;this.tick=(this.tick||0)+1}
  // a and b are world points. tension 0 is loose, 1 is singing tight.
  draw(id,a,b,{kind=CABLE,color,width=.045,tension=.5,dt=.016,t=0,pluck=0,alpha=1}){
    if(this.n>=MAX)return
    let s=this.state.get(id);if(!s){s={x:b.x,y:b.y,ax:a.x,m1:0,v1:0,m2:0,v2:0};this.state.set(id,s)}s.tick=this.tick
    const dx=b.x-a.x,dy=b.y-a.y,len=hypot(dx,dy)||.001,nx=-dy/len,ny=dx/len,h=min(dt,.04)
    const push=clamp(((b.x-s.x)*nx+(b.y-s.y)*ny)+(a.x-s.ax)*nx,-.5,.5);s.x=b.x;s.y=b.y;s.ax=a.x
    const k1=60+tension*900,k2=k1*3.2;for(let i=0;i<3;i++){const q=h/3;s.v1+=(-s.m1*k1-s.v1*(3+tension*3))*q;s.v2+=(-s.m2*k2-s.v2*(4+tension*4))*q;s.m1+=s.v1*q;s.m2+=s.v2*q}
    s.v1-=push*(6-tension*3);s.v2+=push*4;if(pluck){s.v1+=pluck*(2+len*.5);s.v2-=pluck*(3+len*.6)}
    const sag=(1-tension)*len*.035*(dx>0?-1:1)*min(1,abs(dx)/len*2),lim=len*.16,m1=clamp(s.m1+sag,-lim,lim),m2=clamp(s.m2,-lim*.6,lim*.6)
    const o=this.n++*(SEG+1)*2,pitch=kind===CHAIN?width*3.3:width*4,{pos,side,tone}=this;let px=a.x,py=a.y,run=0
    for(let i=0;i<=SEG;i++){
      // An arc keeps its forks while fading. Regenerating them every
      // frame made one hit look like several and obscured adjacent hooks.
      const f=i/SEG,arc=kind===ARC&&i>0&&i<SEG
      const jitter=arc?.141*sin(i*49.43+a.x*5.1+b.y*41.6)+.052*sin(i*7.23+b.x):0
      const w=BOW1[i]*m1+BOW2[i]*m2+jitter
      const x=a.x+dx*f+nx*w,y=a.y+dy*f+ny*w,z=a.z+(b.z-a.z)*min(1,f*4)
      const tx=i?x-px:dx/SEG,ty=i?y-py:dy/SEG,l=Math.sqrt(tx*tx+ty*ty)||.001;run+=i?l:0;px=x;py=y
      for(let j=0;j<2;j++){const q=o+i*2+j,e=j?1:-1;pos[q*3]=x-ty/l*width*e;pos[q*3+1]=y+tx/l*width*e;pos[q*3+2]=z;side[q*2]=e;side[q*2+1]=kind===ARC?alpha*(.58+.42*f):(run-len)/pitch;tone[q*4]=color.r;tone[q*4+1]=color.g;tone[q*4+2]=color.b;tone[q*4+3]=kind}
    }
  }
  finish(){
    const g=this.mesh.geometry;g.setDrawRange(0,this.n*SEG*6);this.mesh.visible=this.n>0
    const vertices=this.n*(SEG+1)*2
    for(const k in g.attributes)uploadUsed(g.attributes[k],vertices)
    for(const [k,s] of this.state)if(s.tick!==this.tick)this.state.delete(k)
  }
  dispose(){this.mesh.geometry.dispose();this.mesh.material.dispose();this.mesh.removeFromParent()}
}
