// Small modelling kit: tint, place and merge many parts into one draw call.
import * as THREE from '../../../../vendor/three.js'
const {mergeGeometries}=THREE.BufferGeometryUtils
const q=new THREE.Quaternion(),e=new THREE.Euler(),m=new THREE.Matrix4(),v=new THREE.Vector3()
export const tone=c=>c?.isColor?c:new THREE.Color(c)

export function place(g,{at=[0,0,0],turn=[0,0,0],size=1}={}){
  const s=Array.isArray(size)?size:[size,size,size]
  return g.applyMatrix4(m.compose(v.set(...at),q.setFromEuler(e.set(...turn,'YXZ')),new THREE.Vector3(...s)))
}
// `color` may be a function of the finished position, for browned dough and dyes.
export function tint(g,color='#fff'){
  const n=g.attributes.position.count,a=new Float32Array(n*3),p=g.attributes.position,c=typeof color==='function'?null:tone(color)
  for(let i=0;i<n;i++){const k=c||color(p.getX(i),p.getY(i),p.getZ(i));a[i*3]=k.r;a[i*3+1]=k.g;a[i*3+2]=k.b}
  g.setAttribute('color',new THREE.BufferAttribute(a,3));return g
}
function uniform(g,keep){
  if(!g.index)g.setIndex([...Array(g.attributes.position.count).keys()])
  for(const k of Object.keys(g.attributes))if(!keep.includes(k))g.deleteAttribute(k)
  return g
}
export function fuse(list,keep=['position','normal','color','uv']){
  const g=mergeGeometries(list.map(o=>uniform(o,keep)));for(const o of list)o.dispose();return g
}
// Collects parts by material and builds one shadowed mesh for each of them.
export class Parts{
  constructor(){this.map=new Map()}
  // Colours are chosen in the part's own space, then `frame` moves the prop into place.
  add(material,geometry,color,where,frame){
    if(!this.map.has(material))this.map.set(material,[])
    let g=geometry
    if(geometry.userData.shared){
      g=geometry.clone()
      g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2).fill(.02),2))
    }
    if(where)place(g,where)
    if(!geometry.userData.shared)tint(g,color||'#fff')
    if(frame)place(g,frame)
    this.map.get(material).push(g);return g
  }
  build(root,{cast=true,clip}={}){
    const out=[]
    for(const [material,list] of this.map){
      const mesh=new THREE.Mesh(fuse(list),material);mesh.castShadow=cast;mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;root.add(mesh);out.push(mesh)
      clip?.geometry(mesh,list,cast?2.1:.3)
    }
    this.map.clear();return out
  }
}
// Phones get rounder counts than eyes can resolve on a small screen, so trim them.
let detail=1
export const setDetail=quality=>{detail=quality==='high'?1:quality==='medium'?.72:.55}
const cut=(n,least)=>Math.max(least,Math.round(n*detail))
// Spun pottery. `row` selects a glaze band, otherwise the wall stays plain.
export function spin(profile,segments,row,plain=[.02,.02]){
  const g=new THREE.LatheGeometry(profile.map(([x,y])=>new THREE.Vector2(x,y)),cut(segments,14)),uv=g.attributes.uv
  // Follow real wall length, so patterns do not stretch on uneven profiles.
  const len=[0];for(let i=1;i<profile.length;i++)len.push(len[i-1]+Math.hypot(profile[i][0]-profile[i-1][0],profile[i][1]-profile[i-1][1]))
  for(let i=0;i<uv.count;i++){
    if(!row){uv.setXY(i,...plain);continue}
    const t=len[i%profile.length]/len.at(-1);uv.setY(i,row[0]+(row[1]-row[0])*(.02+t*.96))
  }
  return g
}
export function picture(g,[u0,v0,u1,v1]){const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,u0+(u1-u0)*uv.getX(i),v0+(v1-v0)*uv.getY(i));return g}
export const flatUv=g=>{const uv=g.attributes.uv;if(uv)for(let i=0;i<uv.count;i++)uv.setXY(i,.02,.02);return g}
export const ball=(r,w=14,h=10)=>new THREE.SphereGeometry(r,cut(w,6),cut(h,5))
export const tube=(points,r,n=16,k=8)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),cut(n,6),r,cut(k,5))
export const slab=(w,h,d,r=.05,n=2)=>new THREE.RoundedBoxGeometry(w,h,d,cut(n,1),r)
export const rod=(a,b,h,n=16)=>new THREE.CylinderGeometry(a,b,h,cut(n,5))
