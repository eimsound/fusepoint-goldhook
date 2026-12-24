// Painted light on the floor: rule circles, team rings, contact shadows.
// Colours are premultiplied, so one blend mode covers both paint and glow.
import * as THREE from '../../vendor/three.js'
import {commitInstances,uploadUsed} from '../kit/buffer.js'
import {NOISE} from '../kit/materials.js'
import {clock,TONE,surface} from './sculpt.js'

const TOOLS=`${NOISE}
#define TAU 6.28318
float aa(float d){return max(fwidth(d),.004);}
float edge(float d){return smoothstep(aa(d),-aa(d),d);}
float band(float d,float w){return edge(abs(d)-w);}
float ang(vec2 p){return fract(atan(p.x,-p.y)/TAU+1.);}
float arc(vec2 p,float f){return step(ang(p),f);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
vec4 glow(vec3 c,float a){return vec4(c*a,0.);}
vec4 paint(vec3 c,float a){return vec4(c*a,a);}
void put(inout vec4 o,vec4 v){o=o*(1.-v.a)+v;}
`
const flat=(w,d=w)=>surface('board',w,1,d)
const settings={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendEquation:THREE.AddEquation,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}
const tail='gl_FragColor=o;'+TONE
// body reads p (metres from the centre), R (radius), T (time), k (progress), C, D, V and writes o.
export class Decal{
  constructor(parent,size,body,{color='#ffd98a',other='#ff5a3c',y=.02,order=1,depth}={}){
    this.u={R:{value:1},T:clock,k:{value:0},C:{value:new THREE.Color(color)},D:{value:new THREE.Color(other)},V:{value:new THREE.Vector4()}}
    this.mesh=new THREE.Mesh(flat(size,depth||size),new THREE.ShaderMaterial({...settings,uniforms:this.u,
      vertexShader:'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 p;uniform float R,T,k;uniform vec3 C,D;uniform vec4 V;${TOOLS}void main(){vec4 o=vec4(0.);float d=length(p);${body}${tail}}`}))
    this.mesh.position.y=y;this.mesh.renderOrder=order;this.mesh.frustumCulled=false;parent.add(this.mesh)
  }
  at(x,z,r,k){this.mesh.position.x=x;this.mesh.position.z=z;if(r!=null)this.u.R.value=r;if(k!=null)this.u.k.value=k;this.mesh.visible=true;return this}
  color(c){this.u.C.value.set(c);return this}
  v(...n){this.u.V.value.set(...n);return this}
  hide(){this.mesh.visible=false}
  free(){this.mesh.geometry.dispose();this.mesh.material.dispose();this.mesh.removeFromParent()}
}
export const WARNING=`
  float inn=edge(d-R),pulse=.5+.5*sin(T*(9.+k*16.));vec2 g=p*2.2;float hatch=smoothstep(.35,.5,abs(fract(g.x+g.y-T*.8)-.5));
  put(o,paint(vec3(.55,.01,.0),inn*(.42+.2*hatch)));
  put(o,paint(vec3(1.,.16,.02)*(1.1+k),edge(d-R*k)*(.35+.3*k)));
  o+=glow(vec3(1.,.55,.18)*2.4,band(d-R*k,.045));
  o+=glow(vec3(1.,.13,.03)*(1.6+2.*pulse*k),band(d-R+.05,.06));
  float m=max(edge(max(abs(p.x)-.13+p.y*.03,abs(p.y+.16)-.44)),edge(length(p-vec2(0.,.55))-.14));
  put(o,paint(vec3(1.,.9,.6)*1.3,m*(.55+.45*pulse)*step(.8,R)));`
export const TEAM=['#ff4a34','#3f8dff'],TEAM_NAME=['红队','蓝队']
// Up to 128 small floor marks in one draw call. Styles: 0 contact shadow, 1 ring,
// 2 own marker with dash (a) and fire (b) recharge, 3 countdown ring, 4 item glow.
export class Marks{
  constructor(parent,max=128){
    const g=flat(2);this.max=max;this.n=0
    this.a=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4);this.c=new THREE.InstancedBufferAttribute(new Float32Array(max*3),3)
    this.a.setUsage(THREE.DynamicDrawUsage);this.c.setUsage(THREE.DynamicDrawUsage);g.setAttribute('aP',this.a);g.setAttribute('aC',this.c)
    this.mesh=new THREE.InstancedMesh(g,new THREE.ShaderMaterial({...settings,uniforms:{T:clock},
      vertexShader:'attribute vec4 aP;attribute vec3 aC;varying vec2 p;varying vec4 v;varying vec3 C;void main(){p=position.xz;v=aP;C=aC;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 p;varying vec4 v;varying vec3 C;uniform float T;${TOOLS}void main(){vec4 o=vec4(0.);float d=length(p);
        if(v.x<.5)put(o,paint(vec3(0.,.005,.02),smoothstep(1.,.15,d)*.62*v.w));
        else if(v.x<1.5){put(o,paint(C*.35,edge(d-.86)*.3*v.w));o+=glow(C*1.5,band(d-.86,.075)*v.w);}
        else if(v.x<2.5){
          put(o,paint(C*.5,edge(d-.6)*.28));o+=glow(C*1.7,band(d-.6,.045));
          float full=step(.999,v.y);float sw=smoothstep(.0,1.,fract(-ang(p)*3.+T*.6));
          put(o,paint(vec3(.02,.015,.03),band(d-.8,.09)*.7));o+=glow(mix(vec3(.25,.75,1.)*1.3,vec3(.35,1.,.75)*1.5,full)*(full>.5?.75+.5*sw:1.),band(d-.8,.055)*arc(p,v.y));
          o+=glow(vec3(1.,.62,.2)*1.7,band(d-.945,.03)*arc(p,v.z));}
        else if(v.x<3.5){
          float w=mix(.025,.064,step(.75,v.w));
          put(o,paint(C*.2,band(d-.85,w+.014)*.6*v.w));o+=glow(C*1.7,band(d-.85,w)*arc(p,v.y)*v.w);}
        else if(v.x<4.5){float r=smoothstep(1.,0.,d);o+=glow(C,r*r*.9*v.w);o+=glow(C*1.6,band(d-.8,.05)*arc(p,v.y)*v.z);}
        else if(v.x>5.5){
          float dash=smoothstep(.12,.19,fract(ang(p)*18.));
          put(o,paint(vec3(.08,.025,.012),band(d-.88,.045)*dash*v.w));
          put(o,paint(C*1.5,band(d-.88,.024)*dash*v.w));}
        else {float a=max(abs(p.x)*.74-(p.y+.98)*.67,p.y+.76);put(o,paint(vec3(.05,.02,.02),edge(a-.03)*.6*v.w));put(o,paint(C*1.6,edge(a)*v.w));}
        ${tail}}`}),max)
    this.mesh.frustumCulled=false;this.mesh.renderOrder=3;parent.add(this.mesh);this.tmp=new THREE.Color();this.m=new THREE.Matrix4()
  }
  begin(){this.n=0}
  put(style,x,z,r,{c='#fff',a=0,b=0,alpha=1,y=.03,turn=0}={}){
    if(this.n>=this.max)return
    const i=this.n++,s=Math.sin(turn)*r,k=Math.cos(turn)*r
    this.m.set(k,0,s,x,0,1,0,y+i*.0002,-s,0,k,z,0,0,0,1);this.mesh.setMatrixAt(i,this.m)
    this.a.setXYZW(i,style,a,b,alpha);this.tmp.set(c);this.c.setXYZ(i,this.tmp.r,this.tmp.g,this.tmp.b)
  }
  end(){commitInstances(this.mesh,this.n);uploadUsed(this.a,this.n);uploadUsed(this.c,this.n)}
  free(){this.mesh.geometry.dispose();this.mesh.material.dispose();this.mesh.dispose();this.mesh.removeFromParent()}
}
// Vertical beam that points out an objective from across the field.
export class Beam{
  constructor(parent,color='#ffd98a',h=7){
    this.u={T:clock,C:{value:new THREE.Color(color)},k:{value:1}}
    this.mesh=new THREE.Mesh(surface('ray',1,h,1),new THREE.ShaderMaterial({...settings,side:THREE.DoubleSide,polygonOffset:false,uniforms:this.u,
      vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 q;uniform float T,k;uniform vec3 C;${TOOLS}void main(){float a=pow(1.-q.y,2.6)*(.16+.3*pow(vnoise(vec3(q.x*26.,q.y*2.-T*.7,1.)),2.));vec4 o=glow(C,a*k);${tail}}`}))
    this.mesh.renderOrder=6;this.mesh.frustumCulled=false;parent.add(this.mesh)
  }
  at(x,z,r,k=1){this.mesh.position.set(x,0,z);this.mesh.scale.set(r,1,r);this.u.k.value=k;this.mesh.visible=k>.01;return this}
  free(){this.mesh.geometry.dispose();this.mesh.material.dispose();this.mesh.removeFromParent()}
}
