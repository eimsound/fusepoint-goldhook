// Geometry tools. `Build` bakes many parts, each with its own look, into one
// geometry that `surface()` or `heroSurface()` draws in a single call.
import * as THREE from '../../vendor/three.js'
import {recipe,glyph,KIT} from './materials.js'

const TAU=Math.PI*2,V=THREE.Vector3
const DETAIL={high:1,medium:.8,low:.6}
// Small moving things such as people spend fewer triangles: see `coarse`.
let budget=null
export const detail=()=>(budget||DETAIL)[KIT.quality]||1
export function coarse(levels,fn){budget=levels;try{return fn()}finally{budget=null}}
const seg=(n,min=5)=>Math.max(min,Math.round(n*detail()))

export const ball=(r=1,n=16)=>{const [x,y,z]=[].concat(r).length>1?r:[r,r,r];return new THREE.SphereGeometry(1,seg(n),seg(n*.7,4)).scale(x,y,z)}
export const dome=(r,n=16,span=Math.PI/2)=>new THREE.SphereGeometry(r,seg(n),seg(n*.4,3),0,TAU,0,span)
export const box=(w,h,d,r=.02,s=r<.045?1:2)=>r?new THREE.RoundedBoxGeometry(w,h,d,detail()<.75?Math.max(1,s-2):s,Math.min(r,w/2,h/2,d/2)):new THREE.BoxGeometry(w,h,d)
export const cyl=(a,b,h,n=16,open=false)=>new THREE.CylinderGeometry(a,b,h,seg(n,6),1,open)
export const cone=(r,h,n=12)=>new THREE.ConeGeometry(r,h,seg(n,4))
export const ring=(R,r,n=24,m=8)=>new THREE.TorusGeometry(R,r,seg(m,4),Math.max(8,Math.round(n*Math.sqrt(detail())))).rotateX(Math.PI/2)
export const capsule=(r,l,n=12)=>new THREE.CapsuleGeometry(r,l,seg(n*.4,2),seg(n,6))
export const plane=(w,h)=>new THREE.PlaneGeometry(w,h)
// Turned shapes. Points are [radius, height]; `smooth` runs a curve through them.
export function lathe(points,n=20,smooth=0){
  let p=points.map(a=>new THREE.Vector2(Math.max(0,a[0]),a[1]))
  if(smooth)p=new THREE.SplineCurve(p).getPoints(seg(smooth,points.length)).map(v=>(v.x=Math.max(0,v.x),v))
  const g=new THREE.LatheGeometry(p,seg(n,6))
  // Lathe normals point inwards when the profile runs downwards.
  if(p[0].y>p.at(-1).y){const i=g.index.array;for(let k=0;k<i.length;k+=3)[i[k],i[k+1]]=[i[k+1],i[k]];g.computeVertexNormals()}
  return weld(g)
}
// A tube whose radius may vary along its length: radius is a number, a list or f(t).
export function tube(points,radius=.05,n=12,m=8,flat=1){
  const curve=new THREE.CatmullRomCurve3(points.map(p=>new V(...p)),false,'centripetal'),N=seg(n,2),M=seg(m,4)
  const at=typeof radius==='function'?radius:Array.isArray(radius)?t=>{const k=t*(radius.length-1),i=Math.min(radius.length-2,Math.floor(k));return radius[i]+(radius[i+1]-radius[i])*(k-i)}:()=>radius
  const f=curve.computeFrenetFrames(N),pos=[],uv=[],idx=[],q=new V()
  for(let i=0;i<=N;i++){
    curve.getPointAt(i/N,q);const r=at(i/N)
    for(let j=0;j<=M;j++){const a=j/M*TAU,c=Math.cos(a)*r,s=Math.sin(a)*r*flat,n0=f.normals[i],b=f.binormals[i];pos.push(q.x+n0.x*c+b.x*s,q.y+n0.y*c+b.y*s,q.z+n0.z*c+b.z*s);uv.push(j/M,i/N)}
  }
  for(let i=0;i<N;i++)for(let j=0;j<M;j++){const a=i*(M+1)+j,b=a+M+1;idx.push(a,b,a+1,b,b+1,a+1)}
  for(const [i,flip] of [[0,0],[N,1]]){
    if(at(i/N)<.004)continue
    curve.getPointAt(i/N,q);const c=pos.length/3,o=i*(M+1);pos.push(q.x,q.y,q.z);uv.push(.5,i/N)
    for(let j=0;j<M;j++)flip?idx.push(c,o+j+1,o+j):idx.push(c,o+j,o+j+1)
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx)
  // Frames may be left- or right-handed; make the outside face out.
  const w=weld(g);const A=w.attributes.position,B=w.attributes.normal,mid=Math.floor(N/2)*(M+1);curve.getPointAt(Math.floor(N/2)/N,q)
  const out=(A.getX(mid)-q.x)*B.getX(mid)+(A.getY(mid)-q.y)*B.getY(mid)+(A.getZ(mid)-q.z)*B.getZ(mid)
  if(out<0){const i=w.index.array;for(let k=0;k<i.length;k+=3)[i[k],i[k+1]]=[i[k+1],i[k]];weld(w)}
  return w
}
// Flat outline [[x,y],...] pushed along z, centred on z = 0.
export function slab(points,depth=.05,bevel=.01,curved=false){
  const s=new THREE.Shape();const v=points.map(p=>new THREE.Vector2(...p))
  if(curved)s.setFromPoints(new THREE.SplineCurve([...v,v[0]]).getPoints(seg(points.length*4,8)).slice(0,-1));else s.setFromPoints(v)
  return new THREE.ExtrudeGeometry(s,{depth:Math.max(.001,depth-bevel*2),bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:detail()<.7?1:2,steps:1}).translate(0,0,-depth/2+bevel)
}
// Averages normals of vertices that share a position, so closed shapes show no seam.
export function weld(g){
  g.computeVertexNormals()
  const p=g.attributes.position,n=g.attributes.normal,sum=new Map(),key=i=>Math.round(p.getX(i)*5e3)+','+Math.round(p.getY(i)*5e3)+','+Math.round(p.getZ(i)*5e3)
  const keys=[];for(let i=0;i<p.count;i++){const k=key(i);keys.push(k);const s=sum.get(k)||[0,0,0];s[0]+=n.getX(i);s[1]+=n.getY(i);s[2]+=n.getZ(i);sum.set(k,s)}
  for(let i=0;i<p.count;i++){const s=sum.get(keys[i]),l=Math.hypot(...s)||1;n.setXYZ(i,s[0]/l,s[1]/l,s[2]/l)}
  return g
}
// Moves every vertex through fn(v). Keeps the surface smooth.
export function warp(g,fn,smooth=true){
  const p=g.attributes.position,v=new V()
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);fn(v);p.setXYZ(i,v.x,v.y,v.z)}
  return smooth?weld(g):(g.computeVertexNormals(),g)
}
const wob=(x,y,z)=>Math.sin(x*7.1+y*3.3)*Math.sin(y*6.3+z*4.1)*Math.sin(z*7.7+x*2.9)
export const lumpy=(g,amount=.05,freq=3)=>{g.computeVertexNormals();const n=weld(g).attributes.normal;let i=0;return warp(g,v=>{const k=wob(v.x*freq+1.3,v.y*freq,v.z*freq+4)*amount;v.x+=n.getX(i)*k;v.y+=n.getY(i)*k;v.z+=n.getZ(i)*k;i++})}
// A fur trim: a ring whose surface breaks into pointed locks.
export function fluff(R,r,n=22,{tufts=2,len=.6,seed=1,squash=1}={}){
  let s=seed;const rnd=()=>(s=(s*16807)%2147483647)/2147483647
  const N=Math.max(10,Math.round(n*(.8+tufts*.35)*Math.sqrt(detail()))),M=7,pos=[],idx=[]
  for(let i=0;i<N;i++)for(let j=0;j<M;j++){
    // Every second vertex, shifted per row, is the tip of a lock and droops.
    const tip=(i+j)%2,b=(j+rnd()*.35)/M*TAU,out=Math.cos(b)>-.4,k=r*(tip&&out?1.18+rnd()*len*.55:.86),a=(i+(rnd()-.5)*.5+(tip?.3:0))/N*TAU,q=R+Math.cos(b)*k
    pos.push(Math.cos(a)*q,(Math.sin(b)*k-(tip&&out?r*.22:0))*squash,Math.sin(a)*q)
  }
  for(let i=0;i<N;i++)for(let j=0;j<M;j++){const p=i*M+j,q=((i+1)%N)*M+j,j1=(j+1)%M,u=i*M+j1,v=((i+1)%N)*M+j1;(i+j)%2?idx.push(p,u,q,u,v,q):idx.push(p,u,v,p,v,q)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(N*M*2),2));g.setIndex(idx);g.computeVertexNormals();return [g]
}

const _m=new THREE.Matrix4(),_e=new THREE.Euler(),_q=new THREE.Quaternion(),_n=new THREE.Matrix3(),_v=new V(),_w=new V()
const ATTR={position:3,normal:3,uv:2,color:3,aWear:3,aMat:4,aPar:3,aRep:2}
export class Build{
  constructor(bones){this.parts=[];this.bones=bones;this.count=this.tris=0;this.stack=[];this.base=new THREE.Matrix4()}
  // Runs fn with every part placed relative to `at`, `rot`, `scale`.
  group(o,fn){const keep=this.base;this.base=keep.clone().multiply(matrix(o));fn(this);this.base=keep;return this}
  // o: at, rot, scale, color, wear, pat, rough, metal, glow, sss, bump, rep, amount, freq (noise scale)
  //    uv:[around, along] uses the shape's own coordinates with that many repeats
  //    tint(v,color) paints per vertex, bone / skin(v) bind to a skeleton
  add(geo,look='plaster',o={}){
    if(Array.isArray(geo)){for(const g of geo)this.add(g,look,o);return this}
    const g=geo.index?geo:index(geo),r=recipe(look,o),p=g.attributes.position,nn=g.attributes.normal,uv=g.attributes.uv,N=p.count
    const m=this.base.clone().multiply(matrix(o)),scale=[].concat(o.scale||1),sx=scale[0],sy=scale[1]??sx,sz=scale[2]??sx
    _n.getNormalMatrix(m)
    const d={};for(const k in ATTR)d[k]=new Float32Array(N*ATTR[k])
    if(this.bones){d.skinIndex=new Uint8Array(N*4);d.skinWeight=new Float32Array(N*4)}
    const rep=r.rep,own=o.uv&&uv,c=new THREE.Color(),cell=o.glyph&&glyph(o.glyph)
    for(let i=0;i<N;i++){
      _v.fromBufferAttribute(p,i);const lx=_v.x*sx,ly=_v.y*sy,lz=_v.z*sz
      _w.fromBufferAttribute(nn,i);const ax=Math.abs(_w.x),ay=Math.abs(_w.y),az=Math.abs(_w.z)
      let u,v
      if(cell){u=cell[0]+uv.getX(i)*cell[2];v=cell[1]+uv.getY(i)*cell[3]}
      else if(own){u=uv.getX(i)*o.uv[0];v=uv.getY(i)*o.uv[1]}
      else{
        // u runs across the grain, v along it; `axis` names the grain direction.
        const ax0=o.axis||'y'
        if(ay>Math.max(ax,az))[u,v]=ax0==='x'?[lz,lx]:[lx,lz];else if(ax>az)[u,v]=ax0==='z'?[ly,lz]:[lz,ly];else [u,v]=ax0==='x'?[ly,lx]:[lx,ly]
        u*=rep;v*=rep
      }
      _v.applyMatrix4(m);_w.applyMatrix3(_n).normalize()
      const j=i*3,t=i*2
      _v.toArray(d.position,j);_w.toArray(d.normal,j)
      d.aRep[t]=d.uv[t]=u;d.aRep[t+1]=d.uv[t+1]=v
      c.copy(r.color);o.tint?.(_v,c,_w);c.toArray(d.color,j);r.wear.toArray(d.aWear,j);d.aMat.set(r.mat,i*4);d.aPar.set(r.par,j)
      if(this.bones){
        if(!o.skin){
          const b=o.bone||this.bone||'hips',id=this.bones[b]
          if(id===undefined)throw Error('没有骨骼 '+b)
          d.skinIndex[i*4]=id;d.skinWeight[i*4]=1
        }else{
          const w=o.skin(_v);let s=0;for(const x of w)s+=x[1]
          for(let k=0;k<4&&k<w.length;k++){
            const b=w[k][0],id=this.bones[b];if(id===undefined)throw Error('没有骨骼 '+b)
            d.skinIndex[i*4+k]=id;d.skinWeight[i*4+k]=w[k][1]/s
          }
        }
      }
    }
    const idx=new Uint32Array(g.index.array);if(_n.determinant()<0)for(let k=0;k<idx.length;k+=3)[idx[k],idx[k+1]]=[idx[k+1],idx[k]]
    this.parts.push({d,idx,N});this.count+=N;this.tris+=idx.length/3;geo.dispose()
    return this
  }
  // ao darkens the foot of the object, so it sits on the ground even without shadows.
  geometry({ao=.3}={}){
    const g=new THREE.BufferGeometry(),out={}
    for(const k of Object.keys(this.parts[0].d)){const size=k==='skinIndex'||k==='skinWeight'?4:ATTR[k];out[k]=k==='skinIndex'?new Uint8Array(this.count*size):new Float32Array(this.count*size);let o=0;for(const p of this.parts){out[k].set(p.d[k],o);o+=p.d[k].length}g.setAttribute(k,new THREE.BufferAttribute(out[k],size))}
    const idx=this.count>65535?new Uint32Array(this.tris*3):new Uint16Array(this.tris*3);let o=0,base=0
    for(const p of this.parts){for(let i=0;i<p.idx.length;i++)idx[o++]=p.idx[i]+base;base+=p.N}
    g.setIndex(new THREE.BufferAttribute(idx,1))
    if(ao){
      let lo=Infinity,hi=-Infinity;const y=out.position;for(let i=1;i<y.length;i+=3){lo=Math.min(lo,y[i]);hi=Math.max(hi,y[i])}
      const band=Math.min(.6,(hi-lo)*.4)||1
      for(let i=0;i<this.count;i++){const h=Math.min(1,(y[i*3+1]-lo)/band),f=1-ao*(1-h)*(1-h)-ao*.55*Math.max(0,-out.normal[i*3+1]);for(let j=0;j<3;j++)out.color[i*3+j]*=f}
    }
    g.computeBoundingSphere();g.userData.shared=true;this.parts=[]
    return g
  }
}
function matrix({at,rot,scale}={}){
  const s=[].concat(scale??1);_q.setFromEuler(_e.set(...(rot||[0,0,0])))
  return new THREE.Matrix4().compose(new V(...(at||[0,0,0])),_q,new V(s[0],s[1]??s[0],s[2]??s[0]))
}
function index(g){const n=g.attributes.position.count,a=new Uint32Array(n);for(let i=0;i<n;i++)a[i]=i;g.setIndex(new THREE.BufferAttribute(a,1));return g}

// A surface from f(u,v) → [x,y,z], both 0 to 1. Used for roofs, awnings and cloth.
export function sheet(f,nu=12,nv=6){
  const U=seg(nu,1),W=seg(nv,1),pos=[],uv=[],idx=[]
  for(let j=0;j<=W;j++)for(let i=0;i<=U;i++){pos.push(...f(i/U,j/W));uv.push(i/U,j/W)}
  for(let j=0;j<W;j++)for(let i=0;i<U;i++){const a=j*(U+1)+i,b=a+U+1;idx.push(a,b,a+1,b,b+1,a+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g
}
// The other side of a sheet, for shapes seen from both sides.
export function flip(g){const c=g.clone(),i=c.index.array;for(let k=0;k<i.length;k+=3)[i[k],i[k+1]]=[i[k+1],i[k]];c.computeVertexNormals();return c}
