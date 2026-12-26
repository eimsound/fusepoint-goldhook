// Geometry bins: hundreds of coloured parts become one mesh per surface.
import * as THREE from '../../../../vendor/three.js'
import {KIT,ensureKitNoise} from '../../../kit/materials.js'

export function stageNoise(uniforms){
  ensureKitNoise();uniforms.stageNoise=KIT.noise
}
const NOISE=`uniform highp sampler3D stageNoise;
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float fbm(vec3 p){return texture(stageNoise,p*.17).r;}
float vnoise(vec3 p){return texture(stageNoise,p*.16).g;}`

const matrix=new THREE.Matrix4(),turn=new THREE.Euler(),quat=new THREE.Quaternion(),pos=new THREE.Vector3(),size=new THREE.Vector3(),tone=new THREE.Color(),tone2=new THREE.Color()
// Small screens cannot resolve smooth silhouettes, so round parts lose segments there.
let detail=1
export const setDetail=q=>{detail=q==='high'?1:q==='medium'?.68:.52}
const cut=n=>n>7?Math.max(6,Math.round(n*detail)):n
export const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d)
export const soft=(w,h,d,r=.04,n=2)=>new THREE.RoundedBoxGeometry(w,h,d,n,Math.min(r,w/2.01,h/2.01,d/2.01))
export const rod=(a,b,h,n=14,open=false)=>new THREE.CylinderGeometry(a,b,h,cut(n),1,open)
export const orb=(r,n=14,m)=>new THREE.SphereGeometry(r,cut(n),m||Math.ceil(cut(n)*.7))
export const ring=(r,t,n=24,m=7,arc=6.2832)=>new THREE.TorusGeometry(r,t,Math.max(4,cut(m)-1),cut(n),arc)
export const turned=(points,n=24)=>new THREE.LatheGeometry(points.map(p=>new THREE.Vector2(...p)),cut(n))
export const pipe=(points,r,n=20,m=6)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),cut(n),r,Math.max(4,cut(m)-1))

export function flatten(geo){
  const g=geo.index?geo:geo.clone()
  if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
  for(const k of Object.keys(g.attributes))if(k!=='position'&&k!=='normal')g.deleteAttribute(k)
  return g
}
export class Bin{
  constructor(){this.parts=new Map()}
  // `to` blends the colour towards a second one from bottom to top of the part.
  put(key,geo,color,x=0,y=0,z=0,{rx=0,ry=0,rz=0,s=1,sx=s,sy=s,sz=s,to,extra,shade}={}){
    const g=flatten(geo.clone()),n=g.attributes.position.count,p=g.attributes.position,c=new Float32Array(n*3)
    tone.set(color)
    g.computeBoundingBox();const lo=g.boundingBox.min.y,span=g.boundingBox.max.y-lo||1
    if(to)tone2.set(to)
    for(let i=0;i<n;i++){
      if(geo.attributes.color)tone.fromBufferAttribute(geo.attributes.color,i)
      const k=to?(p.getY(i)-lo)/span:0,f=shade?shade(p.getX(i),p.getY(i),p.getZ(i)):1
      c[i*3]=(tone.r+(to?(tone2.r-tone.r)*k:0))*f;c[i*3+1]=(tone.g+(to?(tone2.g-tone.g)*k:0))*f;c[i*3+2]=(tone.b+(to?(tone2.b-tone.b)*k:0))*f
    }
    g.setAttribute('color',new THREE.BufferAttribute(c,3))
    if(extra){const e=new Float32Array(n*4);for(let i=0;i<n;i++)e.set(extra,i*4);g.setAttribute('extra',new THREE.BufferAttribute(e,4))}
    g.applyMatrix4(matrix.compose(pos.set(x,y,z),quat.setFromEuler(turn.set(rx,ry,rz)),size.set(sx,sy,sz)))
    if(sx*sy*sz<0)flip(g)
    if(!this.parts.has(key))this.parts.set(key,[])
    this.parts.get(key).push(g);return this
  }
  geometry(key){
    const list=this.parts.get(key)||[];if(!list.length)return new THREE.BufferGeometry()
    const g=THREE.BufferGeometryUtils.mergeGeometries(list);for(const o of list)o.dispose()
    this.parts.delete(key);return g
  }
  mesh(key,material,{cast=false,receive=true}={}){
    const m=new THREE.Mesh(this.geometry(key),material);m.castShadow=cast;m.receiveShadow=receive;return m
  }
}
function flip(g){const a=g.index.array;for(let i=0;i<a.length;i+=3){const t=a[i];a[i]=a[i+2];a[i+2]=t}}

// Lamps, windows, bulbs and light strips share one material. `extra.x` selects a
// dimmer channel, `extra.y` offsets the chase around a row of bulbs.
export function neon(){
  return new THREE.ShaderMaterial({
    uniforms:{dim:{value:[1,1,1,1,1,1]},beat:{value:0}},vertexColors:true,
    vertexShader:`attribute vec4 extra;varying vec3 c,n,v;uniform float dim[6];uniform float beat;
      void main(){int k=int(extra.x+.5);float d=dim[k];if(extra.y>0.)d*=.25+.75*pow(.5+.5*cos(6.2832*(beat*.5-extra.y)),3.);
        c=color*d*extra.z;n=normalMatrix*normal;vec4 m=modelViewMatrix*vec4(position,1.);v=-m.xyz;gl_Position=projectionMatrix*m;}`,
    fragmentShader:`varying vec3 c,n,v;void main(){float f=abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(c*(.42+.58*f*f),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`})
}
// Text painted at run time. Returns a texture and the painter's canvas size.
export function painted(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h)
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t
}
export const FONT='"Kaiti SC","STKaiti","KaiTi","Songti SC","SimSun","Noto Serif CJK SC",serif'
export {THREE,NOISE}
