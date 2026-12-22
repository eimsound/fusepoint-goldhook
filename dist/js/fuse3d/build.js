// Static Blender mesh batching, per-material attributes and sign UVs.
// Units in metres, +X forward, +Y up, +Z to the right.
import * as THREE from '../../vendor/three.js'

export const KIND={paint:0,steel:1,concrete:2,cloth:3,rubber:4,wood:5,glow:6,glass:7,skin:8,team:9,teamCloth:10,window:11,gold:12}
const LOOK={
  paint:[.42,0,.35],steel:[.36,.85,.3],concrete:[.86,0,.4],cloth:[.93,0,.2],rubber:[.7,0,.3],wood:[.8,0,.5],
  glow:[.3,0,0],glass:[.06,.1,0],skin:[.56,0,0],team:[.3,0,0],teamCloth:[.8,0,.2],window:[.2,0,0],gold:[.26,1,.1]
}
const tint=new Map(),v=new THREE.Vector3(),e=new THREE.Euler(),q=new THREE.Quaternion(),one=new THREE.Vector3()
function rgb(hex){
  if(!tint.has(hex)){const c=new THREE.Color(hex);tint.set(hex,[c.r,c.g,c.b].map(x=>Math.round(Math.sqrt(x)*255)))}
  return tint.get(hex)
}
export const norm=a=>{const k=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/k,a[1]/k,a[2]/k]}

export class Build{
  constructor(){
    this.pos=[];this.nor=[];this.col=[];this.sur=[];this.uv=[];this.idx=[]
    this.m=new THREE.Matrix4();this.stack=[];this.hasUv=false
    this.use('#888888','paint')
  }
  // Colour, surface family and optional overrides for everything that follows.
  use(color,kind='paint',{rough,metal,wear,edge}={}){
    const l=LOOK[kind],byte=x=>Math.round(Math.min(1,Math.max(0,x))*255)
    this.color=rgb(color);this.kind=KIND[kind]*16
    this.sf=[byte(rough??l[0]),byte(metal??l[1]),byte(wear??l[2])]
    this.edge=byte(edge??(kind==='paint'||kind==='steel'||kind==='wood'?.85:wear??l[2]))
    return this
  }
  at(x=0,y=0,z=0,rx=0,ry=0,rz=0,s=1){
    this.stack.push(this.m.clone())
    this.m.multiply(new THREE.Matrix4().compose(v.set(x,y,z),q.setFromEuler(e.set(rx,ry,rz,'YXZ')),one.setScalar(s)))
    return this
  }
  end(){this.m=this.stack.pop();return this}
  vert(p,n,edge=0,uv){
    const m=this.m.elements,i=this.pos.length/3
    this.pos.push(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14])
    const x=m[0]*n[0]+m[4]*n[1]+m[8]*n[2],y=m[1]*n[0]+m[5]*n[1]+m[9]*n[2],z=m[2]*n[0]+m[6]*n[1]+m[10]*n[2],len=Math.sqrt(x*x+y*y+z*z)||1
    this.nor.push(x/len,y/len,z/len);this.col.push(this.color[0],this.color[1],this.color[2],255)
    this.sur.push(this.sf[0],this.sf[1],edge?this.edge:this.sf[2],this.kind)
    this.uv.push(uv?uv[0]:0,uv?uv[1]:0)
    return i
  }
  // Flat decal facing +Z. Only the sign artwork varies at runtime.
  card(x,y,z,w,h,[u,v,U,V]){
    this.hasUv=true
    const i=this.pos.length/3,n=[0,0,1]
    this.vert([x-w/2,y-h/2,z],n,0,[u,V])
    this.vert([x+w/2,y-h/2,z],n,0,[U,V])
    this.vert([x+w/2,y+h/2,z],n,0,[U,v])
    this.vert([x-w/2,y+h/2,z],n,0,[u,v])
    this.idx.push(i,i+1,i+2,i,i+2,i+3)
    return this
  }
  // Cuts the triangles into columns of the given width so the camera can cull them.
  chunks([w,d,nx,nz]){
    const out=new Map(),p=this.pos,idx=this.idx
    const cell=(a,b,c,j,s,n)=>Math.max(0,Math.min(n-1,Math.floor((p[a*3+j]+p[b*3+j]+p[c*3+j])/3/s)))
    for(let i=0;i<this.idx.length;i+=3){
      const a=idx[i],b=idx[i+1],c=idx[i+2],k=cell(a,b,c,0,w,nx)*nz+cell(a,b,c,2,d,nz)
      let part=out.get(k);if(!part)out.set(k,part={b:new Build(),map:new Map()})
      for(let t=i;t<i+3;t++){
        const v=idx[t];let local=part.map.get(v)
        if(local===undefined){
          local=part.b.pos.length/3;part.map.set(v,local)
          part.b.pos.push(p[v*3],p[v*3+1],p[v*3+2]);part.b.nor.push(this.nor[v*3],this.nor[v*3+1],this.nor[v*3+2])
          for(let j=0;j<4;j++){part.b.col.push(this.col[v*4+j]);part.b.sur.push(this.sur[v*4+j])}
        }
        part.b.idx.push(local)
      }
    }
    return [...out.values()].map(o=>o.b.geometry())
  }
  get triangles(){return this.idx.length/3}
  geometry(){
    const g=new THREE.BufferGeometry(),n=this.pos.length/3
    g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(this.pos),3))
    const k=new Int16Array(n*4);for(let i=0;i<n;i++)for(let j=0;j<3;j++)k[i*4+j]=Math.round(this.nor[i*3+j]*32767)
    g.setAttribute('normal',new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(k,4),3,0,true))
    g.setAttribute('tint',new THREE.BufferAttribute(new Uint8Array(this.col),4,true))
    g.setAttribute('surf',new THREE.BufferAttribute(new Uint8Array(this.sur),4,true))
    if(this.hasUv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(this.uv),2))
    g.setIndex(n>65535?new THREE.BufferAttribute(new Uint32Array(this.idx),1):new THREE.BufferAttribute(new Uint16Array(this.idx),1))
    g.computeBoundingSphere()
    return g
  }
}
// Small deterministic generator, so every phone builds the same harbour.
export function dice(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
