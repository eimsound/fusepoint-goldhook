// Geometry assembly: many tagged primitives in, one buffer out.
import * as THREE from '../../vendor/three.js'
import {PLAIN} from './surface.js'
import {rng} from './space.js'
const {PI,cos,sin}=Math,tau=PI*2,DEFAULT={rough:.6,metal:0,glow:0,kind:PLAIN}
// Phones get rounder shapes from fewer segments. Set before anything is built.
export const detail={k:1}
const seg=(n,least=5)=>Math.max(Math.min(n,least),Math.round(n*detail.k))
export const box=(w,h,d,r=.02,n=1)=>r&&Math.min(w,h,d)>.045?new THREE.RoundedBoxGeometry(w,h,d,n,Math.min(r,w*.49,h*.49,d*.49)):new THREE.BoxGeometry(w,h,d)
export const cyl=(a,b,h,n=14,open=false)=>new THREE.CylinderGeometry(a,b,h,seg(n),1,open)
export const ball=(r,n=16)=>new THREE.SphereGeometry(r,seg(n,7),Math.ceil(seg(n,7)*.7))
export const ring=(R,r,n=20,m=8,arc=tau)=>new THREE.TorusGeometry(R,r,seg(m,4),seg(n,10),arc)
export const pill=(r,h,n=10)=>new THREE.CapsuleGeometry(r,h,3,seg(n,7))
export const tube=(points,r,n=12,m=7)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),seg(n,6),r,seg(m,4),false)
export const lathe=(points,n=18)=>new THREE.LatheGeometry(points.map(p=>new THREE.Vector2(...p)),seg(n,10))

function shell(tris,soft=0){
  const pos=[],nor=[],a=new THREE.Vector3(),b=new THREE.Vector3(),n=new THREE.Vector3(),v=new THREE.Vector3()
  for(const t of tris){
    n.crossVectors(a.subVectors(t[1],t[0]),b.subVectors(t[2],t[0])).normalize()
    for(const p of t){pos.push(p.x,p.y,p.z);v.copy(p).normalize().lerp(n,1-soft).normalize();nor.push(v.x,v.y,v.z)}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3))
  return g
}
// Exact convex hull of a few dozen points. Brute force is instant at this size
// and gives clean mineral facets that a displaced sphere never has.
export function hull(points,soft=.2){
  const P=points.map(p=>p.isVector3?p:new THREE.Vector3(...p)),tris=[],n=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3()
  for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++)for(let k=j+1;k<P.length;k++){
    n.crossVectors(a.subVectors(P[j],P[i]),b.subVectors(P[k],P[i]));if(n.lengthSq()<1e-12)continue
    const d=n.dot(P[i]);let up=0,down=0
    for(let m=0;m<P.length&&!(up&&down);m++){if(m===i||m===j||m===k)continue;const s=n.dot(P[m])-d;if(s>1e-7)up++;else if(s<-1e-7)down++}
    if(!up)tris.push([P[i],P[j],P[k]]);else if(!down)tris.push([P[i],P[k],P[j]])
  }
  return shell(tris,soft)
}
export function boulder(seed,n=26,{x=1,y=1,z=1,soft=.2,rough=.2}={}){
  const r=rng(seed),pts=[]
  for(let i=0;i<n;i++){
    const h=1-2*(i+.5)/n,a=i*2.39996+r()*.7,w=Math.sqrt(1-h*h),s=1-r()*rough
    pts.push(new THREE.Vector3(cos(a)*w*x*s,h*y*s,sin(a)*w*z*s))
  }
  return hull(pts,soft)
}
export function crystal(r,h,n=6,lean=0,point=.32,soft=.04){
  const at=(k,rad,y,o=0)=>new THREE.Vector3(cos(k*tau/n)*rad+o,y,sin(k*tau/n)*rad),t=[]
  const tip=new THREE.Vector3(lean+r*.15,h,0),mid=h*(1-point)
  for(let i=0;i<n;i++){
    const a=at(i,r*.82,0),b=at(i+1,r*.82,0),c=at(i,r,mid+(i%2)*h*.06,lean*.6),d=at(i+1,r,mid+((i+1)%n%2)*h*.06,lean*.6)
    t.push([a,c,b],[b,c,d],[c,tip,d],[a,b,new THREE.Vector3()])
  }
  return shell(t,soft)
}
// Round brilliant facing +z.
export function brilliant(n=8,deep=.75){
  const at=(k,r,z)=>new THREE.Vector3(cos(k*tau/n)*r,sin(k*tau/n)*r,z),t=[],top=new THREE.Vector3(0,0,.42),cul=new THREE.Vector3(0,0,-deep)
  for(let i=0;i<n;i++){
    const a=at(i,.52,.42),b=at(i+1,.52,.42),m=at(i+.5,.8,.24),g=at(i,1,.02),h=at(i+1,1,.02),l=at(i,1,-.06),k=at(i+1,1,-.06),p=at(i+.5,.5,-deep*.55)
    t.push([top,a,b],[a,m,b],[a,g,m],[b,m,h],[g,h,m],[g,l,h],[h,l,k],[l,p,k],[l,cul,p],[k,p,cul])
  }
  return shell(t,0)
}
const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(),P=new THREE.Vector3(),K=new THREE.Vector3(),V=new THREE.Vector3(),N3=new THREE.Matrix3(),C=new THREE.Color()
export class Build{
  constructor(seed=5){this.r=rng(seed);this.pos=[];this.nor=[];this.col=[];this.surf=[];this.loc=[];this.idx=[];this.skin=[];this.jaw=[];this.n=0;this.stack=[new THREE.Matrix4()];this.bone=0;this.bones=[]}
  push(at=[0,0,0],rot=[0,0,0],scale=1){const s=typeof scale==='number'?[scale,scale,scale]:scale;this.stack.push(this.stack.at(-1).clone().multiply(new THREE.Matrix4().compose(P.set(...at),Q.setFromEuler(E.set(...rot)),K.set(...s))));return this}
  pop(){this.stack.pop();return this}
  // shade(x,y,z) scales the colour of a vertex, for soot, dirt and occlusion.
  add(geo,o={}){
    const {at=[0,0,0],rot=[0,0,0],scale=1,color='#fff',shade,jaw=0}=o,f={...DEFAULT,...o},s=typeof scale==='number'?[scale,scale,scale]:scale
    M.compose(P.set(...at),Q.setFromEuler(E.set(...rot)),K.set(...s)).premultiply(this.stack.at(-1));N3.getNormalMatrix(M)
    const p=geo.attributes.position,n=geo.attributes.normal,off=[this.r()*9,this.r()*9,this.r()*9];C.set(color)
    const flip=M.determinant()<0
    for(let i=0;i<p.count;i++){
      V.fromBufferAttribute(p,i);this.loc.push(V.x*s[0]+off[0],V.y*s[1]+off[1],V.z*s[2]+off[2])
      const k=shade?shade(V.x,V.y,V.z):1;this.col.push(C.r*k,C.g*k,C.b*k)
      V.applyMatrix4(M);this.pos.push(V.x,V.y,V.z)
      V.fromBufferAttribute(n,i).applyMatrix3(N3).normalize();this.nor.push(V.x,V.y,V.z)
      this.surf.push(f.rough*255,f.metal*255,f.glow*255,f.kind);this.skin.push(f.bone??this.bone,0,0,0);this.jaw.push(jaw)
    }
    const x=geo.index
    for(let i=0,m=x?x.count:p.count;i<m;i+=3){const g=j=>this.n+(x?x.getX(j):j);this.idx.push(g(i),g(flip?i+2:i+1),g(flip?i+1:i+2))}
    this.n+=p.count;geo.dispose();return this
  }
  joint(name,parent,at=[0,0,0]){this.bones.push({name,parent,at});return this.bone=this.bones.length-1}
  geometry({skin=false,jaw=false}={}){
    const g=new THREE.BufferGeometry(),f=(a,n)=>new THREE.Float32BufferAttribute(a,n)
    g.setAttribute('position',f(this.pos,3));g.setAttribute('normal',f(this.nor,3));g.setAttribute('color',f(this.col,3));g.setAttribute('loc',f(this.loc,3))
    g.setAttribute('surf',new THREE.BufferAttribute(Uint8Array.from(this.surf,v=>Math.round(Math.min(255,Math.max(0,v)))),4,true));g.setIndex(this.idx)
    if(skin){g.setAttribute('skinIndex',new THREE.BufferAttribute(Uint8Array.from(this.skin),4));const w=new Float32Array(this.n*4);for(let i=0;i<this.n;i++)w[i*4]=1;g.setAttribute('skinWeight',new THREE.BufferAttribute(w,4))}
    if(jaw)g.setAttribute('jaw',f(this.jaw,1))
    return g
  }
  // Vertices already live in the space of their joint, so inverse bind matrices are identity.
  rig(material){
    const g=this.geometry({skin:true}),mesh=new THREE.SkinnedMesh(g,material),b={},list=this.bones.map(j=>{const o=new THREE.Bone();o.position.set(...j.at);o.userData.at=[...j.at];b[j.name]=o;return o})
    this.bones.forEach((j,i)=>(j.parent?b[j.parent]:mesh).add(list[i]))
    mesh.bind(new THREE.Skeleton(list,list.map(()=>new THREE.Matrix4())),new THREE.Matrix4())
    mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true
    return {mesh,b}
  }
}
export const mesh=(geometry,material)=>{const m=new THREE.Mesh(geometry,material);m.castShadow=m.receiveShadow=true;return m}
