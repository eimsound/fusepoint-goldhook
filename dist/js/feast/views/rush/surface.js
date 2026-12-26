// One physically based material paints the whole station. Each vertex carries its
// colour, snow, roughness, metalness, glow and a pattern number, so an entire
// stretch of railway is a single draw call. Lamp light is baked per vertex.
import * as THREE from '../../../../vendor/three.js'
import {KIT,ensureKitNoise} from '../../../kit/materials.js'
import {indexClip} from '../clip.js'
import {commitInstances} from '../../../kit/buffer.js'

export const PAT={plain:0,brick:1,paving:2,planks:3,snow:4,train:5,belt:6,lit:7,porcelain:8,ballast:9,cracked:10,hazard:11,rooftile:12,plaid:13,boost:14,lantern:15,dough:16}
const style=(c,p='plain',r=.8,o={})=>({c,p:PAT[p],r,m:0,g:0,snow:0,...o})
export const S={
  paving:style('#aaa399','paving',.69,{snow:.36}),coping:style('#ccc2ad','plain',.63,{snow:.53}),brick:style('#66434a','brick',.88),
  tactile:style('#eeaa3b','plain',.48,{snow:.09}),concrete:style('#7b7f88','plain',.9,{snow:.7}),snow:style('#e9f1fb','snow',.85),
  lacquer:style('#a51d1b','plain',.3,{snow:.25}),red:style('#b3231e','plain',.42),gold:style('#e2a63c','plain',.28,{m:.95}),
  green:style('#1f5a3c','train',.36,{m:.15}),yellow:style('#e6b63c','plain',.4),steel:style('#8a929b','plain',.36,{m:.85}),
  dark:style('#23262d','plain',.6,{m:.4}),black:style('#0b0d12','plain',.95),rail:style('#9aa0a8','plain',.25,{m:.95}),
  ballast:style('#5b5a60','ballast',.95,{snow:.45}),sleeper:style('#4b352a','planks',.9,{snow:.6}),wood:style('#8a5630','planks',.7),
  lit:style('#ffc57a','lit',.6,{g:2.1}),bulb:style('#ffe2a8','lit',.4,{g:4.5}),lantern:style('#e23320','lantern',.7,{g:1.7}),
  bowl:style('#f3f6f8','porcelain',.12),white:style('#f2efe8','plain',.35),rooftile:style('#3c4654','rooftile',.55,{snow:.85}),
  plaid:style('#ffffff','plaid',.85),pine:style('#1e4a3a','plain',.95,{snow:.95}),plaster:style('#cbb998','plain',.95,{snow:.5}),
  hazard:style('#e8b21e','hazard',.55),rubber:style('#1a1c21','plain',.9),dough:style('#fff6ea','dough',.16)
}
export const tint=(s,c,o)=>({...s,c,...o})

const VERT=`attribute vec4 aCol;attribute vec4 aSurf;attribute vec3 aLight;uniform float uTime;
varying vec4 vC;varying vec4 vS;varying vec3 vL;varying vec3 vP;varying vec3 vO;varying vec3 vUp;varying float vSeed;`
const FRAG=`precision highp sampler3D;varying vec4 vC;varying vec4 vS;varying vec3 vL;varying vec3 vP;varying vec3 vO;varying vec3 vUp;varying float vSeed;uniform float uTime;uniform highp sampler3D uKitNoise;
float gH,gR,gM,gG,gFade;vec3 gE;
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vnoise(vec3 p){return texture(uKitNoise,p*.16).g;}
float fbm(vec3 p){vec4 t=texture(uKitNoise,p*.14);return t.r*.72+t.g*.28;}
vec2 joints(vec2 uv,vec2 size,float shift,out vec2 id){vec2 q=uv/size;q.x+=shift*mod(floor(q.y),2.);id=floor(q);vec2 f=fract(q);vec2 e=min(f,1.-f)*size;return vec2(min(e.x,e.y),h31(vec3(id,3.)));}
`
const PAINT=`
vec3 A=abs(vO),P=vP;vec2 uv=A.y>.6?P.xz:A.x>A.z?P.zy:P.xy;
float px=length(fwidth(P)),pat=floor(vS.w+.01);gFade=1.-smoothstep(.03,.22,px);
float n=NOISEFN(P*1.45+vSeed);vec3 col=vC.rgb;gR=vS.x;gM=vS.y;gG=vS.z;gH=n*.5;gE=vec3(0.);
#if defined(USE_COLOR)||defined(USE_COLOR_ALPHA)
if(fract(vS.w)>.3)col*=vColor.rgb;
#endif
float snowy=vC.a;vec2 id;
if(pat<.5){col*=.78+.42*n;gR+=(n-.5)*.22;}
else if(pat<1.5){vec2 j=joints(uv,vec2(.66,.28),.5,id);float m=1.-smoothstep(.008,.026+px,j.x);
  col*=.8+.41*j.y;col=mix(col,vec3(.22,.2,.21),m*.52*gFade);gH+=(1.-m)*.43*gFade;col*=.81+.38*n;snowy=.24*step(.9,j.y);}
else if(pat<2.5){vec2 j=joints(uv,vec2(1.15,1.15),.5,id);float m=1.-smoothstep(.01,.035+px,j.x),w=vnoise(vec3(P.xz*.32,4.)),rut=vnoise(vec3(P.x*2.6,P.z*.09,1.))*.65+vnoise(vec3(P.x*8.,P.z*.2,5.))*.35;
  // Polished wheel paths and slushy edges. Keep a warm landing plane above the blue cutting.
  col*=.83+.14*j.y+.2*n;col*=1.-m*.39*gFade;gH+=(1.-m)*.34*gFade;
  float wet=smoothstep(.42,.72,w+.11*(.5-rut))*step(.6,A.y),powder=smoothstep(.49,.82,rut+.16*n);
  col*=mix(vec3(1.),vec3(.52,.65,.78),wet);gR=mix(gR,.235,wet);gH*=1.-wet*.8;
  snowy*=(1.-wet)*powder*1.6;gE+=vL*(.15+wet*.46)*(.73+.42*rut);}
else if(pat<3.5){vec2 j=joints(uv.yx,vec2(3.2,.38),.5,id);float m=1.-smoothstep(.006,.022+px,j.x),g=vnoise(vec3(uv.y*2.2,uv.x*26.,j.y*9.));
  col*=.62+.5*j.y+.3*g;col=mix(col,col*.25,m*gFade);gH+=g*.3+(1.-m)*.5;}
else if(pat<4.5){float d=NOISEFN(P*.21+9.),cutting=1.-smoothstep(-3.7,-.5,P.y);
  col=mix(vec3(.24,.41,.6),vec3(.64,.77,.91),smoothstep(.19,.78,d*.68+n*.32));
  col*=mix(vec3(1.),vec3(.28,.45,.64),cutting);
  float s=step(.992,h31(floor(P*26.)))*gFade;gE+=vec3(.7,.85,1.)*s*.2;gH=d*1.85+n*.39;snowy=0.;}
else if(pat<5.5){float r=abs(fract(uv.y*5.)-.5);gH=smoothstep(.1,.3,r)*.35*gFade*step(A.y,.5);col*=.75+.4*n;
  col=mix(col,vec3(.13,.1,.08),smoothstep(.45,.8,n)*.45);gR+=n*.2;}
else if(pat<6.5){float v=(vC.a-.5)*20.,cx=abs(fract(P.x/4.4+.5)-.5)*4.4,k=P.z+v*uTime,r=smoothstep(.02,.08,abs(fract(k*3.2)-.5)*.3);
  float s=v>0.?-1.:1.,a=fract((k+s*cx*.85)/2.3);float arrow=smoothstep(.0,.05,a)*(1.-smoothstep(.27,.32,a))*step(cx,1.55)*step(.6,A.y);
  col=mix(vec3(.045,.05,.06),vec3(.11,.115,.13),r);col*=.8+.5*n;gH=r*.7*gFade;gR=.62;vec3 e=v>0.?vec3(.08,.60,.44):vec3(.85,.15,.06);
  col=mix(col,e*.12,arrow*.95);gE+=e*arrow*.55;snowy=0.;}
else if(pat<7.5){gE+=col*gG*(.82+.3*n);col*=.22;}
else if(pat<8.5){float c=NOISEFN(P*2.1+3.),l=smoothstep(.055,.02,abs(fract(c*5.)-.5));float band=step(.86,fract(P.y*.62+.12));
  col=mix(col,vec3(.05,.13,.5),max(l*.8,band*.85));gH=0.;gR=.09+.06*n;}
else if(pat<9.5){float g=vnoise(P*7.);col*=.55+.9*g;gH=g*1.3*gFade;gR=.95;}
else if(pat<10.5){vec3 cq=P*1.15+vSeed+vnoise(P*4.)*.5;float cell=texture(uKitNoise,cq*.18).b;float k=(1.-smoothstep(.45,.58+px,abs(cell-.5)*2.))*step(.35,vnoise(P*.9+vSeed+3.));vec2 e=vec2(2.02,1.87)-abs(P.xz);float edge=1.-smoothstep(.12,.2,min(e.x,e.y));
  float st=step(.5,fract((P.x+P.z)*1.4));col*=.72+.5*n;col=mix(col,mix(vec3(.06),vec3(.95,.62,.08),st),edge*step(.6,A.y)*.9);col=mix(col,vec3(.05),k*.85);gH+=(1.-k)*.7;}
else if(pat<11.5){float st=smoothstep(.45,.5,abs(fract((uv.x+uv.y)*.85)-.5)*2.);col=mix(col,vec3(.05,.05,.06),st);col*=.8+.35*n;}
else if(pat<12.5){float r=abs(sin((A.x>A.z?P.z:P.x)*9.2));col*=.45+.75*r;gH=r*1.2*gFade;}
else if(pat<13.5){vec2 w=uv*2.6;vec3 a=vec3(.93,.92,.9);float x=step(.62,fract(w.x)),y=step(.62,fract(w.y));a=mix(a,vec3(.78,.1,.12),x*.75);a=mix(a,vec3(.1,.22,.62),y*.7);
  col*=a*(.75+.4*n);gH=vnoise(vec3(uv*60.,1.))*.4*gFade;}
else if(pat<14.5){float k=vL.z*.5+uTime*2.6,a=fract(k-abs(vL.x)*.42);float arrow=smoothstep(0.,.08,a)*(1.-smoothstep(.42,.5,a));vec3 e=mix(vec3(1.,.2,.03),vec3(1.,.75,.12),a*2.);
  col=mix(vec3(.05,.03,.03),e,arrow);gE+=e*arrow*1.6;gE+=vec3(1.,.35,.06)*.22;gR=.4;}
else if(pat<15.5){float ribs=.72+.28*abs(sin(atan(vO.z,vO.x)*7.));gE+=col*gG*ribs*(.55+.75*pow(max(0.,dot(normalize(vNormal),normalize(vViewPosition))),1.5));col*=ribs;}
else{vec3 q=P*6.5,i=floor(q);float s=(1.-smoothstep(.1,.17,length(fract(q)-.3-.4*vec3(h31(i),h31(i+5.),h31(i+9.)))))*step(.8,h31(i+2.))*gFade;float b=smoothstep(.38,.3,length(P.xz))*step(0.,P.y);col=mix(col,vec3(.86,.08,.07),b);col=mix(col,vec3(.12,.07,.06),s*.6);gH=n*.15;}
float gS=clamp(snowy*smoothstep(.45,.75,normalize(vUp).y+.5*(n-.5)),0.,1.);
col=mix(col,mix(vec3(.35,.51,.68),vec3(.67,.78,.89),n),gS);gR=clamp(mix(gR,.85,gS),.04,1.);gM*=1.-gS;gH+=gS*.8*n;
diffuseColor.rgb=col;`

let clock={value:0}
const made=new Map()
export const tickSurface=t=>{clock.value=t}
export function surface(lite){
  if(made.has(lite))return made.get(lite)
  ensureKitNoise()
  const m=new THREE.MeshStandardMaterial({roughness:1,metalness:1})
  m.onBeforeCompile=sh=>{
    sh.uniforms.uTime=clock;sh.uniforms.uKitNoise=KIT.noise
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\n'+VERT)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vC=aCol;vS=aSurf;vL=aLight;vP=position;vO=normal;vec3 up=normal;vSeed=0.;
        if(aSurf.w>14.5&&aSurf.w<15.5){transformed.x+=sin(uTime*1.4+position.z*.6+position.x*.25)*.16;transformed.z+=cos(uTime*1.1+position.x*.5)*.08;}
        #ifdef USE_INSTANCING
        up=mat3(instanceMatrix)*up;if(aSurf.w>9.5&&aSurf.w<11.)vSeed=fract(instanceMatrix[3].x*.13+instanceMatrix[3].z*.37)*7.;
        #endif
        vUp=normalize(mat3(modelMatrix)*up);`)
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+FRAG)
      .replace('#include <color_fragment>',PAINT.replaceAll('NOISEFN',lite?'vnoise':'fbm'))
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=gR;').replace('#include <metalnessmap_fragment>','float metalnessFactor=gM;')
      .replace('#include <normal_fragment_maps>',lite?'':`
        { vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition);float hx=dFdx(gH),hy=dFdy(gH);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float det=dot(dx,r1);
          normal=normalize(abs(det)*normal-sign(det)*(hx*r1+hy*r2)*.055*gFade);}`)
      .replace('#include <emissivemap_fragment>',`
        { float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.5);
          totalEmissiveRadiance=gE+(pat>13.5&&pat<14.5?vec3(0.):diffuseColor.rgb*vL)+vec3(.16,.27,.52)*rim*.42*(.4+diffuseColor.rgb)*step(pat,13.5);}`)
  }
  m.customProgramCacheKey=()=>'rush'+(lite?1:0)
  m.userData.shared=true;made.set(lite,m);return m
}

const cache=new Map(),keep=(key,make)=>{if(!cache.has(key))cache.set(key,make());return cache.get(key)}
export const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d)
// Thin parts skip the bevel: nobody can see it and it costs nine times as much.
export const soft=(w,h,d,r=.06,n=1)=>keep('soft'+[w,h,d,r,n],()=>Math.min(w,h,d)<.17?box(w,h,d):new THREE.RoundedBoxGeometry(w,h,d,n,Math.min(r,w/2-.001,h/2-.001,d/2-.001)))
export const tube=(a,b,h,n=12,open=false)=>keep('tube'+[a,b,h,n,open],()=>new THREE.CylinderGeometry(a,b,h,n,1,open))
export const orb=(r,w=16,h=12)=>keep('orb'+[r,w,h],()=>new THREE.SphereGeometry(r,w,h))
export const ring=(r,t,a=8,b=24)=>keep('ring'+[r,t,a,b],()=>new THREE.TorusGeometry(r,t,a,b))
export const lathe=(points,n=28)=>new THREE.LatheGeometry(points.map(p=>new THREE.Vector2(...p)),n)
const M=new THREE.Matrix4(),E=new THREE.Euler(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),C=new THREE.Vector3(),NM=new THREE.Matrix3(),col=new THREE.Color()
export function place(at={}){
  const k=at.s??1
  return M.compose(V.set(at.x||0,at.y||0,at.z||0),Q.setFromEuler(E.set(at.rx||0,at.ry||0,at.rz||0,at.order||'YXZ')),C.set(at.sx??k,at.sy??k,at.sz??k))
}
// Collects styled geometry and merges it into one buffer.
export class Batch{
  constructor(){this.pos=[];this.nor=[];this.col=[];this.surf=[];this.light=[];this.idx=[]}
  put(geo,at,st,o={}){
    const m=at?.isMatrix4?at:place(at),p=geo.attributes.position,n=geo.attributes.normal,base=this.pos.length/3
    NM.getNormalMatrix(m);col.set(st.c)
    const dye=geo.attributes.color?col.clone():null
    const flip=m.determinant()<0
    for(let i=0;i<p.count;i++){
      V.fromBufferAttribute(p,i);const lx=V.x,lz=V.z;V.applyMatrix4(m)
      const k=o.shade?o.shade(V.x,V.y,V.z):1;this.pos.push(V.x,V.y,V.z)
      if(o.move){const e=this.pos.length;[this.pos[e-3],this.pos[e-2],this.pos[e-1]]=o.move(V.x,V.y,V.z)}
      C.fromBufferAttribute(n,i).applyMatrix3(NM).normalize();this.nor.push(C.x,C.y,C.z)
      const dyed=!geo.attributes.aTag||geo.attributes.aTag.getX(i)===1
      if(geo.attributes.color){
        col.fromBufferAttribute(geo.attributes.color,i)
        if(dyed&&!o.tint)col.multiply(dye)
      }
      this.col.push(col.r*k,col.g*k,col.b*k,st.snow);this.surf.push(st.r,st.m,st.g,st.p+(o.tint&&dyed?.5:0))
      if(st.p===PAT.boost)this.light.push(lx,0,lz);else this.light.push(0,0,0)
    }
    const g=geo.index
    for(let i=0,c=g?g.count:p.count;i<c;i+=3){
      const a=base+(g?g.getX(i):i),b=base+(g?g.getX(i+1):i+1),d=base+(g?g.getX(i+2):i+2)
      this.idx.push(flip?d:a,b,flip?a:d)
    }
    return this
  }
  // Warm pools under lamps, coloured spill from signs. Costs nothing at run time.
  bake(lamps){
    const near=new Map(),cell=v=>Math.round(v/12)
    for(const l of lamps)for(let i=-2;i<=2;i++){const k=cell(l.z)+i;if(!near.has(k))near.set(k,[]);near.get(k).push(l)}
    for(let i=0;i<this.pos.length;i+=3){
      if(Math.floor(this.surf[i/3*4+3])===PAT.boost)continue
      const x=this.pos[i],y=this.pos[i+1],z=this.pos[i+2]
      let r=0,g=0,b=0
      for(const l of near.get(cell(z))||[]){
        const dx=l.x-x,dy=l.y-y,dz=l.z-z,d2=dx*dx+dy*dy+dz*dz;if(d2>l.r*l.r)continue
        const d=Math.sqrt(d2)||1
        const f=(1-d/l.r)**2*(.3+.7*Math.max(0,(this.nor[i]*dx+this.nor[i+1]*dy+this.nor[i+2]*dz)/d))
        r+=l.c[0]*f;g+=l.c[1]*f;b+=l.c[2]*f
      }
      this.light[i]=r;this.light[i+1]=g;this.light[i+2]=b
    }
    return this
  }
  geometry(){
    const g=new THREE.BufferGeometry(),set=(k,a,n)=>g.setAttribute(k,new THREE.BufferAttribute(new Float32Array(a),n))
    set('position',this.pos,3);set('normal',this.nor,3);set('aCol',this.col,4);set('aSurf',this.surf,4);set('aLight',this.light,3)
    g.setIndex(new THREE.BufferAttribute(this.pos.length/3>65535?new Uint32Array(this.idx):new Uint16Array(this.idx),1));return g
  }
  mesh(mat,shadow=true){const o=new THREE.Mesh(this.geometry(),mat);o.castShadow=shadow;o.receiveShadow=true;return o}
}
// A static world split along the track, so whatever is behind the camera is culled.
export class World{
  constructor(size=38){
    this.size=size;this.parts=new Map();this.lamps=[];this.detail=false
    this.clip=new THREE.Frustum();this.cameraMatrix=new THREE.Matrix4();this.ball=new THREE.Sphere();this.box=new THREE.Box3()
  }
  at(z,x=0){
    const k=Math.floor(z/this.size)*3+(this.detail?(x<0?1:2):0)
    if(!this.parts.has(k))this.parts.set(k,new Batch())
    return this.parts.get(k)
  }
  put(geo,at,st,o){
    const m=at.isMatrix4?at:place(at)
    const b=this.at(o?.z??m.elements[14],m.elements[12]),first=b.idx.length
    b.put(geo,m,st,o)
    if(!geo.boundingBox)geo.computeBoundingBox()
    const box=this.box.copy(geo.boundingBox).applyMatrix4(m)
    const pieces=b.pieces??=[],last=pieces.at(-1)
    // Pack adjacent small pieces of a single prop into one visibility test.
    const count=b.idx.length-first
    if(last&&last.index.count+count<1050&&last.box.intersectsBox(box)){
      last.index.count+=count;last.box.union(box)
    }else pieces.push({box:box.clone(),index:{count}})
    return this
  }
  lamp(x,y,z,color='#ffb765',power=1,r=9){const c=new THREE.Color(color);this.lamps.push({x,y,z,r,c:[c.r*power,c.g*power,c.b*power]})}
  build(root,mat){
    this.tiles=[]
    this.facades=[]
    for(const mesh of root.children)if(mesh.userData.batch&&!mesh.castShadow){
      const g=mesh.geometry;if(!g.boundingSphere)g.computeBoundingSphere()
      this.facades.push({mesh,bounds:g.boundingSphere.clone().applyMatrix4(mesh.matrix)})
    }
    for(const [k,b] of this.parts){
      const o=b.bake(this.lamps).mesh(mat);root.add(o)
      o.geometry.computeBoundingBox()
      // Use actual extents, not the chunk key. A gantry or a long rail can
      // straddle a cell. Include movement of the suspended lamp in its box.
      const detail=k%3!==0
      for(const p of b.pieces||[])p.boundingSphere=p.box.getBoundingSphere(new THREE.Sphere())
      const submit=b.pieces&&indexClip(o,b.pieces,detail?.35:3.8)
      this.tiles.push({o,box:o.geometry.boundingBox.clone().expandByScalar(detail?.35:3.8),detail,submit})
    }
    // The immutable buffers now own these vertices. Don't keep another copy
    // of an entire 370m railway in the temporary JS packing arrays.
    this.parts.clear();this.lamps.length=0
  }
  inView(x,y,z,r){
    this.ball.center.set(x,y,z);this.ball.radius=r
    return this.clip.intersectsSphere(this.ball)
  }
  cull(z,reach,camera,clip){
    if(clip)this.clip=clip
    else this.clip.setFromProjectionMatrix(this.cameraMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for(const {mesh,bounds} of this.facades){
      mesh.visible=camera.position.distanceToSquared(bounds.center)<(reach+bounds.radius)**2
    }
    for(const q of this.tiles){
      const near=q.box.min.z,far=q.box.max.z
      const vis=near<z+reach&&far>z-reach&&this.clip.intersectsBox(q.box)
      if(vis)q.submit?.(this.clip,camera,reach)
      q.o.visible=vis&&q.o.geometry.drawRange.count>0
      q.o.castShadow=q.o.visible&&!q.detail&&near<z+35&&far>z-35
    }
  }
}
// Rewritten every frame; only what is near the camera is submitted.
export class Many{
  constructor(root,geo,mat,max,{shadow=true,color=false}={}){
    this.mesh=new THREE.InstancedMesh(geo,mat,max);this.mesh.frustumCulled=false;this.mesh.castShadow=shadow;this.mesh.receiveShadow=true
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    if(color)this.mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(max*3).fill(1),3).setUsage(THREE.DynamicDrawUsage)
    this.n=0;this.max=max;root.add(this.mesh)
  }
  begin(){this.n=0;return this}
  put(at,c){
    if(this.n>=this.max)return
    this.mesh.setMatrixAt(this.n,at.isMatrix4?at:place(at));if(c)this.mesh.setColorAt(this.n,c);this.n++
  }
  end(){commitInstances(this.mesh,this.n)}
}
