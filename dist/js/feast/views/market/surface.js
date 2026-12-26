// Night-market surfaces: kit materials plus a baked map of lantern light, trodden
// paths and contact shade, so a hundred lanterns cost one texture lookup.
import * as THREE from '../../../../vendor/three.js'
import {KIT,material,ensureKitNoise} from '../../../kit/materials.js'

export const SPAN=96,TEXELS=320
const {smoothstep,clamp}=THREE.MathUtils
export const hash=(x,y=0)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)}
export function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),f=smoothstep(x-i,0,1),g=smoothstep(y-j,0,1)
  return (hash(i,j)*(1-f)+hash(i+1,j)*f)*(1-g)+(hash(i,j+1)*(1-f)+hash(i+1,j+1)*f)*g
}
// lights: [x,z,radius,power]. paths: [x1,z1,x2,z2,width]. blocks: solids touching the ground.
export function bake(lights,paths,blocks){
  const n=TEXELS,data=new Uint8Array(n*n*4),warm=new Float64Array(n*n)
  const axis=Float64Array.from({length:n},(_,i)=>((i+.5)/n-.5)*SPAN)
  // Visit only texels inside each source's footprint. Light is additive, so
  // keep its original accumulation order and quantize only after tone mapping.
  const cell=x=>Math.floor((x/SPAN+.5)*n)
  function region(left,top,right,bottom,visit){
    const x0=Math.max(0,cell(left)),x1=Math.min(n-1,cell(right))
    const z0=Math.max(0,cell(top)),z1=Math.min(n-1,cell(bottom))
    for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++)visit(j*n+i,axis[i],axis[j])
  }
  for(const [lx,lz,r,p] of lights){
    const reach=r*3,rr=r*r
    region(lx-reach,lz-reach,lx+reach,lz+reach,(k,x,z)=>{
      const q=((x-lx)**2+(z-lz)**2)/rr
      if(q<9)warm[k]+=p*Math.max(0,1/(1+q*2.6)-.041)
    })
  }
  for(const [ax,az,bx,bz,width,strength=1] of paths){
    const dx=bx-ax,dz=bz-az,len2=dx*dx+dz*dz||1,r=width*1.5
    region(Math.min(ax,bx)-r,Math.min(az,bz)-r,Math.max(ax,bx)+r,Math.max(az,bz)+r,(k,x,z)=>{
      const f=clamp(((x-ax)*dx+(z-az)*dz)/len2,0,1),d=Math.hypot(x-ax-dx*f,z-az-dz*f)
      if(d<r)data[k*4+1]=Math.max(data[k*4+1],255*((1-smoothstep(d,width*.3,r))*strength))
    })
  }
  for(const o of blocks){
    const w=o.w/2,h=o.d/2,r=1.3
    region(o.x-w-r,o.z-h-r,o.x+w+r,o.z+h+r,(k,x,z)=>{
      const d=Math.hypot(Math.max(0,Math.abs(x-o.x)-w),Math.max(0,Math.abs(z-o.z)-h))
      if(d<r)data[k*4+2]=Math.max(data[k*4+2],255*(1-d/r)**1.6)
    })
  }
  for(let k=0;k<warm.length;k++){
    data[k*4]=255*(1-Math.exp(-warm[k]*.56));data[k*4+3]=255
  }
  const t=new THREE.DataTexture(data,n,n);t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true
  t.sample=(x,z)=>data[(clamp(Math.floor((z/SPAN+.5)*n),0,n-1)*n+clamp(Math.floor((x/SPAN+.5)*n),0,n-1))*4]/255
  return t
}

const HELP=`
varying vec3 vWp;uniform sampler2D uLit;uniform highp sampler3D marketNoise;float mkH;
float mh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float mn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mh(i),mh(i+vec2(1,0)),f.x),mix(mh(i+vec2(0,1)),mh(i+vec2(1,1)),f.x),f.y);}
float mf(vec2 p){return mn(p)*.5+mn(p*2.1+3.)*.3+mn(p*4.3+9.)*.2;}
vec2 wallUv(vec3 n){return abs(n.y)>.7?vWp.xz:abs(n.x)>abs(n.z)?vWp.zy:vWp.xy;}`
// Each pattern may change diffuseColor and must set mkH, the height used for relief.
const PATTERN={
  none:'mkH=0.;',
  brick:`{vec2 q=wallUv(mkN)*vec2(3.1,8.6);float row=floor(q.y);q.x+=mod(row,2.)*.5;vec2 c=floor(q),f=fract(q);
    float aa=clamp(1.35-length(fwidth(q))*1.5,0.,1.);float m=min(min(f.x,1.-f.x)*2.6,min(f.y,1.-f.y));float b=mix(.86,smoothstep(.03,.13,m),aa);
    diffuseColor.rgb*=mix(1.,.62+.7*mix(.5,mh(c),aa),b);diffuseColor.rgb=mix(vec3(.30,.29,.29),diffuseColor.rgb,b);
    float frost=smoothstep(.55,.75,mf(vWp.xz*1.3+vWp.y))*(1.-b)+smoothstep(.55,0.,vWp.y+mf(vWp.xz*2.)*.35)*.9;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.85,.95),clamp(frost,0.,.92));mkH=b*.9+.1*mn(q*7.);}`,
  plank:`{vec2 q=wallUv(mkN);float s=q.x*4.4;float f=fract(s);float e=smoothstep(0.,.07,min(f,1.-f));
    float g=mf(vec2(q.x*24.,q.y*1.6)+floor(s)*9.);diffuseColor.rgb*=(.68+.5*mh(vec2(floor(s),3.)))*mix(.35,1.,e)*(.72+.5*g);mkH=e*.8+g*.35;}`,
  tile:`{float row=fract(vTile*3.6);diffuseColor.rgb*=.62+.55*row;diffuseColor.rgb*=.8+.4*mh(floor(vec2(vWp.x*3.3+vWp.z*3.3,vTile*3.6)));mkH=row;}`,
  cloth:`{float w=sin(vWp.x*9.+vWp.z*4.)*.5+sin(vWp.z*11.-vWp.x*3.)*.3;diffuseColor.rgb*=.9+.12*w;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.92,1.),smoothstep(.62,.82,mf(vWp.xz*1.7))*step(.6,mkN.y)*.75);mkH=w*.25;}`,
  snow:`{float a=mf(vWp.xz*2.3+vWp.y*1.7);diffuseColor.rgb=mix(vec3(.42,.52,.72),vec3(.70,.76,.86),smoothstep(.2,.65,a));mkH=a*1.2;mkS=1.;}`,
  ground:`{vec4 lm=texture2D(uLit,vWp.xz/${SPAN}.+.5);
    vec4 n=texture(marketNoise,vec3(vWp.xz*.093,.17));
    float a=n.r,b=texture(marketNoise,vec3(vWp.xz*.48,.32)).g;
    float walk=smoothstep(.11,.82,lm.g+((a-.5)*1.2+(b-.5)*.44)*smoothstep(.0,.25,lm.g));
    vec2 q=vWp.xz*vec2(.86,1.28);q.x+=mod(floor(q.y),2.)*.5;
    vec2 c=floor(q),f=abs(fract(q)-.5);float px=length(fwidth(vWp.xz));
    float aa=1.-smoothstep(.06,.26,px);
    float joint=(1.-smoothstep(.004,.029+px*.66,min((.5-f.x)/.86,(.5-f.y)/1.28)))*aa;
    // Smooth cool pavers on the delivery routes, powder at the stalls. Footprints
    // are drawn by the real runners in Marks instead of a random stamped texture.
    vec3 slab=mix(vec3(.101,.14,.2),vec3(.174,.203,.25),.28*mh(c)+.54*a+.18*b);
    slab*=1.-joint*.32;
    vec3 slush=mix(vec3(.17,.26,.37),vec3(.31,.418,.52),b);
    float bare=smoothstep(.45,.8,walk*(.5+a*.75+b*.3)*smoothstep(.45,.8,lm.g+.12));
    vec3 snowC=mix(vec3(.23,.355,.52),vec3(.48,.612,.76),smoothstep(.15,.7,a*.68+b*.32));
    diffuseColor.rgb=mix(mix(snowC,slush,walk*.75),slab,bare);
    mkH=mix(a*.95+b*.55,.46-joint*.43+b*.086,bare);mkWet=bare*(.65-.31*b);mkS=1.-walk;}`,
  shine:'mkH=0.;mkWet=.35;'
}
// Scenery between the camera and you dissolves, so nobody is ever lost behind a
// roof. w switches it off for first person.
export const CUT=`
uniform vec4 uMe;
float cutaway(vec3 p,float room){vec3 a=cameraPosition-uMe.xyz,q=p-uMe.xyz;float t=dot(q,a)/dot(a,a);if(uMe.w<.5||t<.1)return 1.;
  float r=1.7*(1.-t)+.35+room;return min(smoothstep(3.7,4.3,length(p-cameraPosition)),max(smoothstep(r*.78,r,length((q-a*t)*vec3(1.,.62,1.))),smoothstep(1.05,1.2,t)));}
void dissolve(vec3 p){if(cutaway(p,0.)<=fract(52.983*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;}`
export function makeSurfaces(lit){
  ensureKitNoise()
  const shared={marketNoise:KIT.noise,uLit:{value:lit},uTime:KIT.time,uMe:{value:new THREE.Vector4()}},all=new Map()
  // Wraps a kit material, so improvements to the kit show up here for free.
  const make=(name,options={},pattern='none')=>{
    const key=(name.uuid||name)+pattern+JSON.stringify(options);if(all.has(key))return all.get(key)
    const {boost=0,cut=pattern!=='ground'}=options,base=name.isMaterial?name:material(name,options),m=base.clone();m.userData={}
    m.onBeforeCompile=(sh,r)=>{
      // Mine goes in first: the kit replaces some of these markers with its own code.
      Object.assign(sh.uniforms,shared)
      const tile=pattern==='tile'
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;'+(tile?'attribute float slope;varying float vTile;':''))
        .replace('#include <project_vertex>',`#include <project_vertex>
          {vec4 w_=vec4(transformed,1.);
          #ifdef USE_INSTANCING
          w_=instanceMatrix*w_;
          #endif
          vWp=(modelMatrix*w_).xyz;}${tile?'vTile=slope;':''}`)
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+(tile?'varying float vTile;':'')+(pattern==='ground'?'uniform float uTime;':'')+'float mkWet,mkS;'+HELP+CUT)
        .replace('#include <clipping_planes_fragment>',cut?tile?'if(cutaway(vWp,0.)<.97)discard;':'dissolve(vWp);':'')
        .replace('#include <roughnessmap_fragment>',`mkWet=mkS=0.;vec3 mkN=normalize(cross(dFdx(vWp),dFdy(vWp)));${PATTERN[pattern]}
          #include <roughnessmap_fragment>`)
        .replace('#include <metalnessmap_fragment>','roughnessFactor=mix(roughnessFactor,.16,mkWet);\n#include <metalnessmap_fragment>')
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          {vec3 px=dFdx(vViewPosition),py=dFdy(vViewPosition),r1=cross(py,normal),r2=cross(normal,px);float det=dot(px,r1);
          float far=smoothstep(34.,12.,length(vViewPosition));
          normal=normalize(abs(det)*normal-sign(det)*(dFdx(mkH)*r1+dFdy(mkH)*r2)*.035*far);
          vec2 at=vWp.xz/${SPAN}.+.5;float e=.0052;vec4 lm=texture2D(uLit,at);
          ${pattern==='ground'?'float face=1.12;':`vec2 g=vec2(texture2D(uLit,at+vec2(e,0)).r-texture2D(uLit,at-vec2(e,0)).r,texture2D(uLit,at+vec2(0,e)).r-texture2D(uLit,at-vec2(0,e)).r);
          vec3 wn=inverseTransformDirection(normal,viewMatrix);
          float face=clamp(.42+.72*dot(wn,normalize(vec3(g.x*5.,.42,g.y*5.))),0.,1.2);`}
          float w=pow(lm.r,1.72)*face*exp(-max(0.,vWp.y-2.8)*.3);
          totalEmissiveRadiance+=diffuseColor.rgb*mix(vec3(1.,.341,.108),vec3(1.,.525,.252),lm.r)*w*1.47;
          float ao=1.-lm.b*.62*exp(-max(0.,vWp.y)*2.4);diffuseColor.rgb*=ao;totalEmissiveRadiance*=ao;
          float glint=step(.9965,mh(floor(vWp.xz*34.)+floor(vWp.y*20.)))*mkS*far*(.5+.5*sin(uTime*1.7+mh(floor(vWp.xz*34.))*40.+vViewPosition.x*3.));
          totalEmissiveRadiance+=vec3(.8,.9,1.)*glint*.48+diffuseColor.rgb*${boost.toFixed(3)};}`)
      base.onBeforeCompile.call(m,sh,r)
      sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>','{float top=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));if(top>.7)outgoingLight*=(.7+(top-.7)/(1.+(top-.7)*1.5))/top;}\n#include <opaque_fragment>')
    }
    m.customProgramCacheKey=()=>base.customProgramCacheKey()+'market'+pattern+boost+cut
    all.set(key,m);return m
  }
  return {make,shared,dispose(){for(const m of all.values())m.dispose();lit.dispose()}}
}

// Collects geometry per material and merges it into one mesh each.
const UP=new THREE.Color(),MAT=new THREE.Matrix4(),ROT=new THREE.Quaternion(),EUL=new THREE.Euler(),POS=new THREE.Vector3(),SCL=new THREE.Vector3()
export function paint(g,color){
  UP.set(color);const n=g.attributes.position.count,a=new Float32Array(n*3)
  for(let i=0;i<n;i++)a.set([UP.r,UP.g,UP.b],i*3)
  g.setAttribute('color',new THREE.BufferAttribute(a,3));return g
}
export class Builder{
  constructor(){this.map=new Map();this.stack=[new THREE.Matrix4()];this.selectors=new WeakMap()}
  // Everything added inside `fn` is placed relative to (x,y,z) turned by ry.
  at(x,y,z,ry,fn){
    this.stack.push(this.stack.at(-1).clone().multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x,y,z)));fn();this.stack.pop()
  }
  add(key,g,color='#fff',x=0,y=0,z=0,{rx=0,ry=0,rz=0,s=1,select}={}){
    // Transform our own copy. Shared Blender meshes retain their compact index.
    if(g.userData.shared)g=g.clone()
    if(!g.attributes.color)g=paint(g,color)
    if(key==='tile'&&!g.attributes.slope)g.setAttribute('slope',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count),1))
    const v=Array.isArray(s)?s:[s,s,s]
    MAT.compose(POS.set(x,y,z),ROT.setFromEuler(EUL.set(rx,ry,rz)),SCL.set(...v)).premultiply(this.stack.at(-1))
    g.applyMatrix4(MAT)
    if(select)this.selectors.set(g,select)
    if(key==='festival'||key==='outer'){
      const p=g.attributes.position,cut=new Uint8Array(p.count)
      for(let i=0;i<p.count;i++)cut[i]=!select||p.getY(i)<1.43?1:0
      g.setAttribute('aCut',new THREE.BufferAttribute(cut,1))
    }
    if(!this.map.has(key))this.map.set(key,[])
    this.map.get(key).push(g);return this
  }
  box(key,w,h,d,color,x,y,z,o){return this.add(key,new THREE.BoxGeometry(w,h,d),color,x,y,z,o)}
  soft(key,w,h,d,color,x,y,z,o,r=.05){return this.add(key,new THREE.RoundedBoxGeometry(w,h,d,1,r),color,x,y,z,o)}
  pole(key,r,h,color,x,y,z,o,n=8,r2=r){return this.add(key,new THREE.CylinderGeometry(r2,r,h,n),color,x,y,z,o)}
  merge(key){
    const list=this.map.get(key);if(!list)return null
    const keep=['position','normal','color',...(key==='tile'?['slope']:[]),...(key==='festival'||key==='outer'?['aCut']:[]),...(key==='sign'||key==='window'||key==='festival'||key==='outer'?['uv']:[])]
    for(const g of list)for(const k of Object.keys(g.attributes))if(!keep.includes(k))g.deleteAttribute(k)
    const out=THREE.BufferGeometryUtils.mergeGeometries(list);for(const g of list)g.dispose()
    return out
  }
}
