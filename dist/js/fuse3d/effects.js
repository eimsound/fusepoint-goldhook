// Everything that flashes, burns or drips. Particles, beams, rain and lamp
// glow are instanced quads, so a full firefight costs a handful of draws.
import * as THREE from '../../vendor/three.js'
import {commitInstances,uploadUsed} from '../kit/buffer.js'
import {mapFor} from '../fuse-map.js'
import {facing,floorLevel} from '../fuse-terrain.js'
import {Build,dice} from './build.js'
import {U,built,HASH} from './surface.js'
import {SIZE,place} from './yard.js'

const {PI,sin,cos,max,min,hypot,random}=Math
const quad=()=>{const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);return g}
const END=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`
// Shape ids: 0 soft smoke, 1 spark or beam, 2 flash star, 3 ring on the ground, 4 confetti, 5 glow, 6 ember.
const MAX=1400
class Sprites{
  constructor(scene,shared){
    const g=this.g=quad();this.n=0
    this.a=new Float32Array(MAX*4);this.b=new Float32Array(MAX*4);this.c=new Float32Array(MAX*4)
    for(const [k,d] of [['at',this.a],['to',this.b],['tone',this.c]]){const t=new THREE.InstancedBufferAttribute(d,4);t.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,t)}
    // Premultiplied output: alpha near zero adds light, alpha one covers.
    this.m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{uNoise:shared.uNoise,uTime:shared.uTime},
      vertexShader:`attribute vec4 at,to,tone;varying vec2 q;varying vec4 c;flat varying float k,s;
        void main(){q=position.xy;c=vec4(tone.rgb,at.w);k=floor(tone.a);s=fract(tone.a)*1.02;float size=to.w;vec3 p;
          // Paper and smoke right on the lens would cover the whole screen.
          float gap=distance(at.xyz,cameraPosition);if(k==0.)c.a*=smoothstep(.4,3.2,gap);else if(k==4.||k==6.){float near=smoothstep(.4,3.4,gap);c.a*=near;size*=mix(.3,1.,near);}else if(k==5.||k==2.)c.a*=smoothstep(.1,.1+size*1.5,gap);
          if(k==1.){vec3 d=to.xyz-at.xyz;vec3 mid=mix(at.xyz,to.xyz,q.y*.5+.5);vec3 side=normalize(cross(d,cameraPosition-mid)+1e-6);gap=distance(mid,cameraPosition);c.a*=smoothstep(.3,1.1,gap);p=mid+side*min(size,.0015+gap*.0045)*(.78+.22*q.y)*q.x;}
          else if(k==3.)p=at.xyz+vec3(q.x,0.,q.y)*size;
          else{float a=to.x;vec2 r=mat2(cos(a),-sin(a),sin(a),cos(a))*q*vec2(1.,k==4.?abs(cos(to.y))*.9+.1:1.);
            p=at.xyz+(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*r.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*r.y)*size;}
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader:`varying vec2 q;varying vec4 c;flat varying float k,s;uniform sampler2D uNoise;uniform float uTime;
        void main(){float d=length(q),a=0.,cover=0.;vec3 col=c.rgb;
          if(k==0.){float n=texture2D(uNoise,q*.21+s*7.).g*.65+texture2D(uNoise,q*.5+s*3.).a*.45;a=smoothstep(1.,.15,d)*smoothstep(.28,.72,n+.28-d*.32);cover=1.;}
          else if(k==1.){float e=max(0.,1.-abs(q.x));a=e*e*(.35+.65*smoothstep(-1.,.8,q.y));col+=vec3(1.)*pow(e,6.)*max(col.r,col.b)*.5;}
          else if(k==2.){float t=atan(q.y,q.x),r=.34+.5*pow(abs(cos(t*2.5+s*9.)),5.)+.16*pow(abs(sin(t*4.+s*20.)),3.);a=smoothstep(r,r*.2,d);col*=mix(vec3(1.),vec3(2.2,1.9,1.5),smoothstep(.4,.0,d));}
          else if(k==3.){a=smoothstep(.12,.0,abs(d-.86))*smoothstep(1.,.95,d)+smoothstep(.86,.2,d)*.1;}
          else if(k==4.){a=1.;cover=1.;}
          else if(k==5.){a=pow(max(0.,1.-d),2.4);}
          else{a=smoothstep(1.,.2,d);}
          a*=c.a;if(a<.003)discard;gl_FragColor=vec4(col*a,1.);${END}
          gl_FragColor.a=cover*a;}`})
    this.mesh=new THREE.Mesh(g,this.m);this.mesh.frustumCulled=false;this.mesh.renderOrder=20;this.mesh.layers.set(1);this.mesh.name='sprites';scene.add(this.mesh)
  }
  begin(){this.n=0}
  put(kind,x,y,z,alpha,tx,ty,tz,size,r,g,b,seed=0){
    if(this.n>=MAX)return;const i=this.n++*4;this.a[i]=x;this.a[i+1]=y;this.a[i+2]=z;this.a[i+3]=alpha;this.b[i]=tx;this.b[i+1]=ty;this.b[i+2]=tz;this.b[i+3]=size;this.c[i]=r;this.c[i+1]=g;this.c[i+2]=b;this.c[i+3]=kind+min(.96,max(.001,seed))
  }
  end(){this.g.instanceCount=this.n;for(const k of ['at','to','tone'])uploadUsed(this.g.attributes[k],this.n)}
  dispose(){this.g.dispose();this.m.dispose()}
}
// Where a shot met the world: which wall face, or the floor.
export function surfaceAt(x,y,z,id){
  const WALLS=mapFor(id).walls
  if(WALLS.solid)return facing(WALLS,x,y,z)
  let best=.32,n=y<.12?[0,1,0]:null
  if(n)return n
  for(const w of WALLS){
    const a=w.x*U,b=(w.x+w.w)*U,c=w.y*U,d=(w.y+w.h)*U
    if(x<a-.3||x>b+.3||z<c-.3||z>d+.3||y>w.height*U+.3)continue
    for(const [k,m] of [[Math.abs(x-a),[-1,0,0]],[Math.abs(x-b),[1,0,0]],[Math.abs(z-c),[0,0,-1]],[Math.abs(z-d),[0,0,1]]])if(k<best){best=k;n=m}
  }
  for(const [k,m] of [[x,[1,0,0]],[SIZE[0]-x,[-1,0,0]],[z,[0,0,1]],[SIZE[1]-z,[0,0,-1]]])if(k<best){best=k;n=m}
  return n
}
// Imported maps stack several floors, all of them well above zero.
export function groundLevel(x,y,z,id){
  const t=mapFor(id).walls
  return t.solid?(floorLevel(t,x/U,z/U,y/U)??0)*U:0
}
const D=new THREE.Vector3(),HOLES=48,CASES=20,PAPER=['#ff4a2a','#ffc23a','#ff8a2a','#ffe9b0','#ff5a7a'].map(c=>new THREE.Color(c))
export class Effects{
  constructor(scene,shared,lamps,{rain=1,low=false,lean=false}={}){
    this.low=low;this.limit=low?128:lean?256:420
    this.free=[];this.groundPin=new THREE.Matrix4();this.tint=new THREE.Color()
    this.scene=scene;this.shared=shared;this.junk=[];this.live=[];this.fuse=[];this.sprites=new Sprites(scene,shared);this.age=0;this.boom=0;this.lamps=lamps.filter(l=>l.kind!=='string')
    this.holes(scene);this.brass(scene,shared);this.weather(scene,shared,rain);this.bubble(scene,shared);this.blob(scene);this.cones(scene,shared)
  }
  keep(...o){this.junk.push(...o);return o[0]}
  ground(x,y,z){return groundLevel(x,y,z,this.shared.mapId?.value)}
  holes(scene){
    const g=this.keep(new THREE.PlaneGeometry(1,1)),m=this.keep(new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,
      vertexShader:'varying vec2 v;varying float h;void main(){v=uv*2.-1.;h=instanceMatrix[3].x*7.+instanceMatrix[3].y*3.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 v;varying float h;${HASH}void main(){float d=length(v),a=atan(v.y,v.x),j=hs(vec2(floor(a*3.2),floor(h*40.)));
        float core=smoothstep(.24,.15,d),lip=smoothstep(.42,.28,d)*(1.-core),soot=smoothstep(1.,.2,d+j*.22)*.62;
        vec3 c=mix(vec3(.012,.011,.01),vec3(.3,.27,.23),lip*(.4+.6*j));gl_FragColor=vec4(c,max(max(core,lip*.85),soot));${END}}`}))
    const o=this.hole=new THREE.InstancedMesh(g,m,HOLES);o.count=0;o.frustumCulled=false;o.renderOrder=3;o.layers.set(1);this.at=0;scene.add(o)
  }
  brass(scene,shared){
    const b=new Build();place(b,'cartridge',0,0,0)
    const m=this.brassMat=this.keep(built(shared,{fog:0}));this.case=new THREE.InstancedMesh(this.keep(b.geometry()),m,CASES);this.case.frustumCulled=false;this.case.layers.set(1);this.case.count=0;scene.add(this.case);this.shells=[]
  }
  weather(scene,shared,rate){
    const r=dice(5),drops=Math.round(1500*rate),make=(draw,n,vertex,fragment)=>{
      const g=this.keep(quad()),seed=new Float32Array(n*4);for(let i=0;i<n*4;i++)seed[i]=r();g.setAttribute('seed',new THREE.InstancedBufferAttribute(seed,4));g.instanceCount=n
      const m=this.keep(new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uTime:shared.uTime,uLamp:shared.uLamp,uArea:shared.uArea},vertexShader:vertex,fragmentShader:fragment}))
      const o=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=15;o.layers.set(1);o.name=draw;scene.add(o);return o}
    const lit='uniform float uTime;uniform sampler2D uLamp;uniform vec4 uArea;attribute vec4 seed;varying vec2 q;varying vec3 c;vec3 near(vec3 p){return texture2D(uLamp,(p.xz-uArea.xy)/uArea.zw).rgb*1.6+vec3(.055,.075,.1);}'
    this.rain=make('rain',drops,`${lit}void main(){q=position.xy;float t=uTime*(1.05+seed.w*.3)+seed.y*9.;vec3 box=vec3(26.,11.,26.);vec3 p=vec3(seed.x*26.,-fract(t)*11.,seed.z*26.)+vec3(fract(t)*1.5,0.,fract(t)*.5);
        p.xz=mod(p.xz-cameraPosition.xz,26.)-13.+cameraPosition.xz;p.y+=11.;vec3 d=normalize(vec3(-.14,1.,-.05));vec3 w=normalize(cross(d,cameraPosition-p));float far=length(p-cameraPosition);
        vec3 v=p+d*q.y*(.22+.12*seed.w)+w*q.x*(.0022+far*.00055);c=near(p)*smoothstep(.7,2.2,far)*smoothstep(13.,8.,far)*.75;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}`,
      `varying vec2 q;varying vec3 c;void main(){gl_FragColor=vec4(c*(1.-abs(q.x))*(1.-q.y*q.y),1.);${END}}`)
    this.splash=make('splash',Math.round(260*rate),`${lit}void main(){q=position.xy;float t=uTime*2.4+seed.w*5.,f=fract(t),n=floor(t);vec2 h=fract(vec2(seed.x,seed.z)+n*vec2(.754,.569));vec3 p=vec3(h.x*22.,.02,h.y*22.);
        p.xz=mod(p.xz-cameraPosition.xz,22.)-11.+cameraPosition.xz;float s=.03+f*.055;p+=vec3(viewMatrix[0][0],0.,viewMatrix[2][0])*q.x*s;p.y+=(q.y+1.)*s*.55;c=near(p)*(1.-f)*1.1;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      `varying vec2 q;varying vec3 c;void main(){vec2 p=vec2(q.x,q.y*.5+.5);float a=smoothstep(.3,0.,abs(length(p*vec2(1.,1.25))-.62))*smoothstep(0.,.5,p.y)*.7;gl_FragColor=vec4(c*a,1.);${END}}`)
  }
  // Shield and spawn protection share one honeycomb bubble.
  bubble(scene,shared){
    const m=this.keep(new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uTime:shared.uTime},
      vertexShader:'varying vec3 n,e,p;varying vec3 c;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);p=position;n=normalize(position);e=normalize(cameraPosition-w.xyz);c=instanceColor;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader:`varying vec3 n,e,p;varying vec3 c;uniform float uTime;void main(){vec2 q=vec2(atan(p.z,p.x)*3.4,p.y*4.6);vec2 r=vec2(1.,1.732),a=mod(q,r)-r*.5,b=mod(q-r*.5,r)-r*.5;vec2 g=dot(a,a)<dot(b,b)?a:b;g=abs(g);float h=max(dot(g,normalize(r)),g.x);
        float line=smoothstep(.43,.49,h),f=pow(1.-abs(dot(n,e)),2.2),w=.5+.5*sin(p.y*7.-uTime*6.);gl_FragColor=vec4(c*(f*.75+line*(.1+.3*w*f)+.015),1.);${END}}`}))
    const o=this.bub=new THREE.InstancedMesh(this.keep(new THREE.SphereGeometry(1,24,16)),m,12);o.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(36),3);o.count=0;o.frustumCulled=false;o.renderOrder=18;o.layers.set(1);scene.add(o)
  }
  // Soft contact shadow, which also grounds operators on the tier without shadow maps.
  blob(scene){
    const m=this.keep(new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;void main(){float a=1.-smoothstep(.1,1.,length(v));gl_FragColor=vec4(0.,0.,0.,a*a*.62);}'}))
    this.foot=new THREE.InstancedMesh(this.keep(new THREE.PlaneGeometry(2,2).rotateX(-PI/2)),m,12);this.foot.count=0;this.foot.frustumCulled=false;this.foot.renderOrder=1;this.foot.layers.set(1);scene.add(this.foot)
  }
  cones(scene,shared){
    const list=this.lamps.filter(l=>l.kind==='mast'||l.kind==='site'||l.kind==='wall'),g=this.keep(new THREE.CylinderGeometry(.16,1,1,20,1,true).translate(0,-.5,0))
    const m=this.keep(new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{uNoise:shared.uNoise,uTime:shared.uTime},
      vertexShader:'varying vec3 n,e;varying float h;varying vec3 c,w;void main(){vec4 p=instanceMatrix*vec4(position,1.);w=p.xyz;h=-position.y;n=normalize(mat3(instanceMatrix)*vec3(normal.x,0.,normal.z));e=normalize(cameraPosition-p.xyz);c=instanceColor;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader:`varying vec3 n,e;varying float h;varying vec3 c,w;uniform sampler2D uNoise;uniform float uTime;void main(){float f=pow(abs(dot(normalize(n),normalize(vec3(e.x,0.,e.z)))),2.2);float m=texture2D(uNoise,vec2(w.x+w.z,w.y)*.07+vec2(uTime*.01,uTime*.03)).g;float near=smoothstep(.6,4.,distance(w,cameraPosition));
        gl_FragColor=vec4(c*f*pow(1.-h,1.7)*(.35+m)*.17*near,1.);${END}}`}))
    const o=new THREE.InstancedMesh(g,m,list.length),t=new THREE.Matrix4(),c=new THREE.Color();o.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(list.length*3),3)
    list.forEach((l,i)=>{t.makeScale(l.y*.62,l.y,l.y*.62).setPosition(l.x,l.y,l.z);o.setMatrixAt(i,t);o.setColorAt(i,c.set(l.color))});o.frustumCulled=false;o.renderOrder=14;o.layers.set(1);o.name='cones';scene.add(o);this.cone=o
  }
  // One moving particle. drag and gravity in metres.
  spark(kind,x,y,z,vx,vy,vz,life,size,color,{grow=0,gravity=0,drag=0,stretch=0,alpha=1,spin=0,floor=0}={}){
    if(this.live.length>=this.limit)return
    const p=this.free.pop()||{}
    p.kind=kind;p.x=x;p.y=y;p.z=z;p.vx=vx;p.vy=vy;p.vz=vz;p.t=0
    p.life=life;p.size=size;p.c=color;p.grow=grow;p.gravity=gravity;p.drag=drag
    p.stretch=stretch;p.alpha=alpha;p.spin=spin;p.floor=floor;p.a=random()*6.3;p.seed=random()
    this.live.push(p)
  }
  light(x,y,z,power){const b=this.shared.uBlast.value;if(power>=b.w)b.set(x,y,z,power)}
  // A shot: from the visible muzzle to the simulated hit point.
  shot(from,to,{color=[3.4,1.9,.7],self=false,body=false,side=false,lance=false,age=0}={}){
    const d=to.map((v,i)=>v-from[i]),L=hypot(...d)||1,n=d.map(v=>v/L)
    const life=lance?.14:side?.062:.091
    if(age<life)this.fuse.push({from,to,t:age,life,color,wide:lance?.031:side?.012:self?.014:.021,lance,L})
    if(!side&&age<.071){
      const count=this.low?1:2,hot=1-age/.071
      for(let i=0;i<count;i++)this.spark(2,from[0]+n[0]*(.06+i*.09),from[1]+n[1]*(.06+i*.09),from[2]+n[2]*(.06+i*.09),0,0,0,.047+random()*.019,(self?.045:.126)*(1-i*.27),[4,2.6,.84],{alpha:hot*(self?.71:1)})
      this.spark(5,...from,0,0,0,.056,self?.126:.42,[1.85,1,.35],{alpha:hot*(self?.34:.7)})
      if(!self&&!this.low)this.spark(0,from[0]+n[0]*.2,from[1],from[2]+n[2]*.2,n[0]*1.2,.5,n[2]*1.2,.29,.09,[.2,.2,.21],{grow:.34,alpha:.21})
      this.light(...from,hot*(self?.36:.57))
    }
    if(!body&&age<.15)this.impact(to,n)
  }
  impact(p,dir){
    const n=surfaceAt(...p,this.shared.mapId?.value);if(!n)return
    const at=p.map((v,i)=>v+n[i]*.02),wet=n[1]>.5,floor=this.ground(...at)
    for(let i=0;i<(this.low?2:wet?4:6);i++){const s=2+random()*5,r=[n[0]-dir[0]*.35+(random()-.5)*1.3,n[1]-dir[1]*.35+random()*.8,n[2]-dir[2]*.35+(random()-.5)*1.3];this.spark(1,...at,r[0]*s,r[1]*s,r[2]*s,.12+random()*.25,.008,[4.5,2.4,.8],{gravity:9,stretch:.022,floor})}
    this.spark(0,...at,n[0]*.8,n[1]*.8+.3,n[2]*.8,.7,.08,wet?[.3,.33,.36]:[.24,.21,.18],{grow:.6,alpha:.36,drag:2});this.spark(5,...at,0,0,0,.09,.45,[3,1.5,.5])
    if(wet)for(let i=0;i<7;i++)this.spark(6,...at,(random()-.5)*2.2,1.5+random()*2.4,(random()-.5)*2.2,.42,.014,[.35,.42,.5],{gravity:9.8,floor})
    const m=new THREE.Matrix4(),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(...n)),z=.11+random()*.05
    m.compose(new THREE.Vector3(...at),q,new THREE.Vector3(z,z,z))
    this.hole.setMatrixAt(this.at,m)
    const attr=this.hole.instanceMatrix
    attr.addUpdateRange(this.at*attr.itemSize,attr.itemSize);attr.needsUpdate=true
    this.at=(this.at+1)%HOLES;this.hole.count=min(HOLES,this.hole.count+1)
  }
  // A pane goes in bright flakes, sheet metal and boards in dull chunks.
  shards(x,y,z,glass){
    const floor=this.ground(x,y,z),n=this.low?8:glass?23:13
    for(let i=0;i<n;i++){const c=glass?[1.5,1.9,2.1]:[.42,.43,.42],k=.7+random()*.5;this.spark(4,x+(random()-.5)*1.3,y+(random()-.5)*1.3,z+(random()-.5)*1.3,(random()-.5)*2.6,random()*1.6,(random()-.5)*2.6,.8+random()*.6,glass?.02+random()*.03:.04+random()*.06,c.map(v=>v*k),{gravity:9,drag:.8,spin:14,floor})}
    for(let i=0;i<3;i++)this.spark(0,x+(random()-.5),y+(random()-.5),z+(random()-.5),(random()-.5)*.6,.2,(random()-.5)*.6,.7,.2,[.3,.32,.33],{grow:.5,alpha:.22,drag:1.5})
  }
  // Hits puff confetti instead of blood; headshots throw gold.
  body(x,y,z,head,strong){
    const n=this.low?3:head?7:4,floor=this.ground(x,y,z);for(let i=0;i<n;i++){const c=PAPER[head?1:3],k=head?1.13:.82;this.spark(4,x,y,z,(random()-.5)*4.5,1+random()*3.4,(random()-.5)*4.5,.23+random()*.18,.021+random()*.02,[c.r*k,c.g*k,c.b*k],{gravity:5,drag:2.2,spin:12,floor})}
    this.spark(2,x,y,z,0,0,0,.064,head?.36:.24,head?[6,4,1.4]:[4,2.2,1])
    if(head||strong)this.spark(5,x,y,z,0,0,0,.114,.65,[2.6,1.7,.5],{alpha:.64})
  }
  party(x,y,z,n=46,power=1){
    const floor=this.ground(x,y,z)
    for(let i=0;i<n;i++){const c=PAPER[Math.floor(random()*5)],a=random()*2*PI,s=(1+random()*4)*power;this.spark(4,x,y,z,cos(a)*s*.7,2+random()*4.6*power,sin(a)*s*.7,1.1+random()*.9,.03+random()*.03,[c.r,c.g,c.b],{gravity:4.6,drag:1.7,spin:10,floor})}
    for(let i=0;i<(this.low?3:7);i++){const a=random()*2*PI,s=2+random()*5;this.spark(1,x,y,z,cos(a)*s,random()*5,sin(a)*s,.3+random()*.3,.006,[5,3,1],{gravity:8,stretch:.03,floor})}
    this.spark(5,x,y,z,0,0,0,.2,1.6*power,[3,1.7,.6]);for(let i=0;i<4;i++)this.spark(0,x+(random()-.5)*.6,(y+floor)*.5,z+(random()-.5)*.6,(random()-.5)*.8,.3+random()*.4,(random()-.5)*.8,.8,.24,[.2,.18,.18],{grow:.5,alpha:.3,drag:1.5})
  }
  burst(x,y,z,r=3){
    const floor=this.ground(x,y,z)
    this.light(x,y+.8,z,min(r,3));this.boom=r>=5?.58:.11;this.spark(2,x,y+.5,z,0,0,0,.11,r*.55,[6,3,1]);this.spark(5,x,y+.5,z,0,0,0,.2,r*.95,[1.7,.75,.24])
    for(let i=0;i<(this.low?3:7);i++){const a=random()*2*PI,s=random()*r*.9;this.spark(0,x+cos(a)*.3,y+.3,z+sin(a)*.3,cos(a)*s,1+random()*2,sin(a)*s,.51+random()*.33,.29,i<3?[1.2,.42,.12]:[.17,.16,.16],{grow:.57,alpha:.38,drag:2.2})}
    for(let i=0;i<(this.low?8:18);i++){const a=random()*2*PI,s=4+random()*8;this.spark(1,x,y+.4,z,cos(a)*s,2+random()*7,sin(a)*s,.4+random()*.5,.0075,[6,3,.9],{gravity:9,stretch:.03,floor})}
    if(r>=5)this.party(x,y+.5,z,26,1.18)
  }
  // Objective settled: shells rise from the pad and open over the yard.
  salute(x,y,z,win){for(let i=0;i<7;i++)this.fuse.push({rocket:true,y,x:x+(random()-.5)*3,z:z+(random()-.5)*3,h:9+random()*6,t:-i*.24,life:.75,c:win?PAPER[i%5]:PAPER[2]})}
  dash(x,y,z,vx,vz){for(let i=0;i<14;i++)this.spark(6,x+(random()-.5)*.5,y+.06,z+(random()-.5)*.5,-vx*.12+(random()-.5)*2.6,1+random()*2.2,-vz*.12+(random()-.5)*2.6,.45,.02,[.42,.52,.62],{gravity:9,floor:y});for(let i=0;i<5;i++)this.spark(0,x,y+.2,z,-vx*.1+(random()-.5),.4,-vz*.1+(random()-.5),.6,.22,[.3,.36,.42],{grow:.9,alpha:.34,drag:2})}
  eject(p,right,up){
    if(this.shells.length>=CASES)this.shells.shift()
    const s=1.5+random()*.7;this.shells.push({x:p.x,y:p.y,z:p.z,floor:this.ground(p.x,p.y-1.5,p.z),vx:right.x*s+up.x*1.4,vy:right.y*s+up.y*1.5+.4,vz:right.z*s+up.z*1.4,t:0,r:random()*6,w:18+random()*16})
  }
  arc(a,b,color=[1.2,2.6,4]){let p=a;const n=7;for(let i=1;i<=n;i++){const t=i/n,q=a.map((v,k)=>v+(b[k]-v)*t+(i<n?(random()-.5)*.36:0));this.fuse.push({from:p,to:q,t:0,life:.12+random()*.06,color,wide:.022,lance:true,L:1});p=q}this.light(...b,.7)}
  update(dt,now){
    const s=this.sprites,blast=this.shared.uBlast.value;this.age+=dt;blast.w*=Math.exp(-dt*17);if(blast.w<.01)blast.w=0;this.boom*=Math.exp(-dt*5);s.begin()
    for(const l of this.lamps){const c=l.hue??=new THREE.Color(l.color),k=l.kind==='mast'?1.15:l.kind==='site'?0:.7;if(k)s.put(5,l.x,l.y,l.z,.5,0,0,0,k*(1+.03*sin(now*9+l.x)),c.r*1.1,c.g*1.1,c.b*1.1)}
    let length=0
    for(const p of this.live){
      p.t+=dt;if(p.t>=p.life){this.free.push(p);continue}
      const k=p.t/p.life,g=Math.exp(-p.drag*dt);p.vx*=g;p.vz*=g;p.vy=p.vy*g-p.gravity*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.gravity&&p.y<p.floor+.02){p.y=p.floor+.02;p.vy*=-.28;p.vx*=.5;p.vz*=.5}
      const a=p.alpha*(p.kind===0?min(1,k*8)*(1-k)**1.4:p.kind===4?min(1,(1-k)*4):1-k*k),size=p.size+p.grow*(1-(1-k)**2)
      if(p.kind===1){const l=p.stretch;s.put(1,p.x-p.vx*l,p.y-p.vy*l,p.z-p.vz*l,a,p.x,p.y,p.z,size,...p.c,p.seed)}else s.put(p.kind,p.x,p.y,p.z,a,p.a+p.spin*p.t*.4,p.spin*p.t+p.seed*6,0,size,...p.c,p.seed)
      this.live[length++]=p
    }
    this.live.length=length
    length=0
    for(const f of this.fuse){
      if(f.rocket)f.t+=dt
      if(f.t<0){this.fuse[length++]=f;continue}
      if(f.rocket){
        const k=min(1,f.t/f.life),y=f.y+f.h*(1-(1-k)**2)
        if(k<1){
          if(Math.floor(f.t*45)!==Math.floor((f.t-dt)*45))this.spark(6,f.x,y,f.z,(random()-.5)*.4,-1,(random()-.5)*.4,.35,.04,[4,2.2,.8])
          this.fuse[length++]=f;continue
        }
        const c=f.c;for(let i=0;i<56;i++){const u=random()*2-1,a=random()*2*PI,q=Math.sqrt(1-u*u),v=5.5+random()*1.5;this.spark(1,f.x,y,f.z,cos(a)*q*v,u*v,sin(a)*q*v,.8+random()*.6,.028,[c.r*4.5,c.g*4.5,c.b*4.5],{gravity:3.2,drag:1.2,stretch:.06})}
        this.spark(5,f.x,y,f.z,0,0,0,.25,4,[c.r*2,c.g*2,c.b*2]);this.light(f.x,f.y+4,f.z,1.6);continue
      }
      const k=f.t/f.life;if(k>=1)continue
      // Hitscan resolves on this tick. The leading end is already at
      // contact; only the tail catches up. Energy arcs hold both ends.
      const a=f.lance?0:k*(1.35-.35*k)
      const p=f.from,q=f.to
      s.put(1,p[0]+(q[0]-p[0])*a,p[1]+(q[1]-p[1])*a,p[2]+(q[2]-p[2])*a,
        (1-k)*.93,q[0],q[1],q[2],f.wide*(1-k*.5),f.color[0],f.color[1],f.color[2])
      f.t+=dt
      this.fuse[length++]=f
    }
    this.fuse.length=length
    this.extra?.(s,now);s.end()
    const m=this.shellMatrix??=new THREE.Matrix4(),e=this.shellAngle??=new THREE.Euler()
    let count=0
    for(const c of this.shells){
      if((c.t+=dt)>=1.1)continue
      c.vy-=9.8*dt;c.x+=c.vx*dt;c.y+=c.vy*dt;c.z+=c.vz*dt
      if(c.y<c.floor+.012){c.y=c.floor+.012;c.vy*=-.35;c.vx*=.55;c.vz*=.55;c.w*=.5}
      c.r+=c.w*dt;m.makeRotationFromEuler(e.set(c.r*.4,c.r,c.r*.7)).scale(D.setScalar(min(1,.5+c.t*2))).setPosition(c.x,c.y,c.z)
      this.shells[count]=c;this.case.setMatrixAt(count++,m)
    }
    this.shells.length=count;commitInstances(this.case,count)
  }
  // Per-frame operator dressing: contact shadows, bubbles, flames.
  dress(list,me,now){
    const m=this.groundPin,c=this.tint
    const tick=Math.floor(now*60),emit=this.lastDress!==tick
    this.lastDress=tick
    let n=0,k=0
    for(const {q,color,close} of list){
      if(q.dead)continue;const x=q.x*U,z=q.y*U,y=(q.elev||0)*U,g=q.giant||1,self=q.id===me
      if(!self&&n<12)this.foot.setMatrixAt(n++,m.makeScale(.62*g,1,.62*g).setPosition(x,y+.012,z))
      if(!self&&!close&&(q.shield>0||q.inv>0)&&k<12){this.bub.setMatrixAt(k,m.makeScale(.86*g,1.17*g,.86*g).setPosition(x,y+1.04*g,z));this.bub.setColorAt(k++,q.inv>0?c.setRGB(1.6,1.35,.7):c.set(color).multiplyScalar(1.5))}
      if(emit&&q.burn>0&&!self&&random()<.6)this.spark(0,x+(random()-.5)*.5,y+.5+random()*1.2,z+(random()-.5)*.5,0,1.6,0,.5,.14,[2.6,.9,.18],{grow:.16,alpha:.8})
      if(emit&&q.rush>0&&!self&&hypot(q.vx,q.vy)>60&&random()<.4)this.spark(6,x,y+.1,z,(random()-.5),.8,(random()-.5),.5,.03,[2.4,1.7,.4])
    }
    commitInstances(this.foot,n);commitInstances(this.bub,k)
  }
  clear(){this.lastDress=-1;this.free.push(...this.live);this.live.length=this.fuse.length=this.shells.length=0;this.hole.count=0;this.at=0;this.shared.uBlast.value.w=0;this.boom=0}
  dispose(){for(const o of this.junk)o.dispose();for(const o of [this.hole,this.case,this.bub,this.foot,this.cone])o.dispose();this.sprites.dispose()}
}
