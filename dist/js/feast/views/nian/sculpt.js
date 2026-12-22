// A tiny digital sculpting tool: blend soft shapes, then skin the surface.
// Each shape names a bone, so skin weights and colours come out of the sculpt.
import * as THREE from '../../../../vendor/three.js'

// shape: {a,b?,r,r2?,s?,bone,color,fur,k,flat?} with a,b in metres, s an ellipsoid scale.
function distance(o,x,y,z){
  let dx=x-o.a[0],dy=y-o.a[1],dz=z-o.a[2],r=o.r
  if(o.b){
    const h=Math.max(0,Math.min(1,(dx*o.d[0]+dy*o.d[1]+dz*o.d[2])/o.l))
    dx-=o.d[0]*h;dy-=o.d[1]*h;dz-=o.d[2]*h;r+=(o.r2-r)*h
  }
  if(o.s){
    const [a,b,c]=o.s,n=Math.hypot(dx/a,dy/b,dz/c),g=Math.hypot(dx/a/a,dy/b/b,dz/c/c)
    return g<1e-6?-Math.min(a,b,c):n*(n-1)/g
  }
  return Math.hypot(dx,dy,dz)-r
}
function mirrored(list){
  const out=[]
  for(const o of list){
    const both=o.m?[1,-1]:[1]
    for(const k of both){
      const q={...o,a:[o.a[0],o.a[1],o.a[2]*k],b:o.b&&[o.b[0],o.b[1],o.b[2]*k],bone:o.bone+(o.m&&o.side!==0?k>0?'L':'R':'')}
      q.r2??=q.r;q.k??=.16
      if(q.b){q.d=[0,1,2].map(i=>q.b[i]-q.a[i]);q.l=q.d.reduce((n,v)=>n+v*v,0)}
      out.push(q)
    }
  }
  return out
}
function field(list,x,y,z){
  let d=9
  for(const o of list){
    const e=distance(o,x,y,z);if(e>d+o.k)continue
    const h=Math.max(o.k-Math.abs(d-e),0)/o.k;d=Math.min(d,e)-h*h*o.k*.25
  }
  return d
}
// Naive surface nets: smooth, closed and evenly sized triangles.
export function sculpt(shapes,{min,max,cell},bones){
  const list=mirrored(shapes),n=[0,1,2].map(i=>Math.ceil((max[i]-min[i])/cell)+1),[nx,ny,nz]=n
  const grid=new Float32Array(nx*ny*nz),at=(i,j,k)=>i+nx*(j+ny*k)
  // Everything here is symmetric in z, so only half of the volume is evaluated.
  const even=Math.abs(min[2]+max[2])<1e-6&&Math.abs(min[2]+(nz-1)*cell-max[2])<1e-4
  for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)grid[at(i,j,k)]=even&&k>(nz-1)/2?grid[at(i,j,nz-1-k)]:field(list,min[0]+i*cell,min[1]+j*cell,min[2]+k*cell)
  const ids=new Int32Array(nx*ny*nz).fill(-1),pos=[]
  const corners=[[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]],edges=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]]
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    const v=corners.map(c=>grid[at(i+c[0],j+c[1],k+c[2])])
    let count=0,x=0,y=0,z=0
    for(const [a,b] of edges){
      if(v[a]<0===v[b]<0)continue
      const t=v[a]/(v[a]-v[b]),p=corners[a],q=corners[b]
      x+=p[0]+(q[0]-p[0])*t;y+=p[1]+(q[1]-p[1])*t;z+=p[2]+(q[2]-p[2])*t;count++
    }
    if(!count)continue
    ids[at(i,j,k)]=pos.length/3;pos.push(min[0]+(i+x/count)*cell,min[1]+(j+y/count)*cell,min[2]+(k+z/count)*cell)
  }
  const index=[],quad=(a,b,c,d,flip)=>{if(Math.min(a,b,c,d)<0)return;flip?index.push(a,c,b,a,d,c):index.push(a,b,c,a,c,d)}
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
    const v=grid[at(i,j,k)]<0
    if(v!==grid[at(i+1,j,k)]<0)quad(ids[at(i,j-1,k-1)],ids[at(i,j,k-1)],ids[at(i,j,k)],ids[at(i,j-1,k)],!v)
    if(v!==grid[at(i,j+1,k)]<0)quad(ids[at(i-1,j,k-1)],ids[at(i-1,j,k)],ids[at(i,j,k)],ids[at(i,j,k-1)],!v)
    if(v!==grid[at(i,j,k+1)]<0)quad(ids[at(i-1,j-1,k)],ids[at(i,j-1,k)],ids[at(i,j,k)],ids[at(i-1,j,k)],!v)
  }
  const count=pos.length/3,normal=new Float32Array(count*3),color=new Float32Array(count*3),fur=new Float32Array(count),skinIndex=new Uint16Array(count*4),skinWeight=new Float32Array(count*4)
  const tints=list.map(o=>new THREE.Color(o.color)),e=cell*.6
  for(let i=0;i<count;i++){
    const [x,y,z]=[pos[i*3],pos[i*3+1],pos[i*3+2]]
    let gx=field(list,x+e,y,z)-field(list,x-e,y,z),gy=field(list,x,y+e,z)-field(list,x,y-e,z),gz=field(list,x,y,z+e)-field(list,x,y,z-e)
    const g=Math.hypot(gx,gy,gz)||1;normal.set([gx/g,gy/g,gz/g],i*3)
    const d=list.map(o=>distance(o,x,y,z)),near=Math.min(...d),weight=new Map();let r=0,gr=0,b=0,f=0,sum=0
    d.forEach((v,j)=>{
      const o=list[j],w=Math.exp((near-v)*11);if(w<.004)return
      weight.set(o.bone,(weight.get(o.bone)||0)+w)
      const c=Math.exp((near-v)*(o.edge||26));r+=tints[j].r*c;gr+=tints[j].g*c;b+=tints[j].b*c;f+=(o.fur??1)*c;sum+=c
    })
    color.set([r/sum,gr/sum,b/sum],i*3);fur[i]=f/sum
    const top=[...weight].sort((a,b)=>b[1]-a[1]).slice(0,4),total=top.reduce((n,t)=>n+t[1],0)
    top.forEach(([bone,w],j)=>{skinIndex[i*4+j]=bones?.[bone]??0;skinWeight[i*4+j]=w/total})
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(pos),3));geo.setAttribute('normal',new THREE.BufferAttribute(normal,3));geo.setAttribute('color',new THREE.BufferAttribute(color,3))
  if(bones){
    geo.setAttribute('fur',new THREE.BufferAttribute(fur,1))
    geo.setAttribute('skinIndex',new THREE.BufferAttribute(skinIndex,4));geo.setAttribute('skinWeight',new THREE.BufferAttribute(skinWeight,4))
  }
  geo.setIndex(index)
  return geo
}

// Collects coloured parts into one mesh. `bone` pins a part to the skeleton.
export class Parts{
  constructor(bones){this.bones=bones;this.list=[]}
  add(geo,color,{at=[0,0,0],turn=[0,0,0],scale=1,bone,matrix,tone}={}){
    if(geo.index)geo=geo.toNonIndexed();else geo=geo.clone()
    const m=matrix||new THREE.Matrix4().compose(new THREE.Vector3(...at),new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)),Array.isArray(scale)?new THREE.Vector3(...scale):new THREE.Vector3(scale,scale,scale))
    geo.applyMatrix4(m)
    const n=geo.attributes.position.count,c=new THREE.Color(color),data=new Float32Array(n*3)
    for(let i=0;i<n;i++){const k=tone?tone(geo.attributes.position,i):1;data.set([c.r*k,c.g*k,c.b*k],i*3)}
    if(!geo.attributes.color||color!=null)geo.setAttribute('color',new THREE.BufferAttribute(data,3))
    if(this.bones){
      const index=new Uint16Array(n*4),weight=new Float32Array(n*4);for(let i=0;i<n;i++){index[i*4]=this.bones[bone];weight[i*4]=1}
      geo.setAttribute('skinIndex',new THREE.BufferAttribute(index,4));geo.setAttribute('skinWeight',new THREE.BufferAttribute(weight,4))
    }
    for(const k of Object.keys(geo.attributes))if(!['position','normal','color','skinIndex','skinWeight'].includes(k))geo.deleteAttribute(k)
    this.list.push(geo);return this
  }
  build(){const g=THREE.BufferGeometryUtils.mergeGeometries(this.list);for(const p of this.list)p.dispose();this.list=[];return g}
}
