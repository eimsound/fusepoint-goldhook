// Small indexed mesh builder for the harbour props. Coordinates match the
// local Blender source (millimetres, +X forward and Y up after export).
// A part gets one vertex buffer, one index buffer and a single draw even
// with all its lettering, cut-outs, rolled edges and small fasteners.
import * as T from '../../vendor/three.js'

const {sin,cos,PI,hypot}=Math
export const sides=[-1,1]
const paint=(rgb,finish=0)=>{
  const c=new T.Color(rgb)
  return [c.r,c.g,c.b,finish]
}
// The armory export has no UV map. Use the first channel for the finish,
// keeping the vertex colour in linear space and the second channel free.
export const P={
  black:paint(0x0e131c,1),rubber:paint(0x202733,1),grip:paint(0x323d48,1),
  dark:paint(0x26303e),steel:paint(0x465666),grey:paint(0x718292),
  silver:paint(0xa1b3bf,2),bright:paint(0xd5dfe6,2),bronze:paint(0xab7842,2),
  brass:paint(0xd7ac67,2),copper:paint(0x935343,2),chrome:paint(0x738595,2),
  wood:paint(0x8b4531,3),woodLight:paint(0xba6840,3),woodDark:paint(0x572e29,3),
  glass:paint(0x1c4b5d,4),indigo:paint(0x263451,4),glint:paint(0x66acb3,4),
  resin:paint(0xaf3922,4),honey:paint(0xf08829,4),bottle:paint(0x63282b,4),
  mint:paint(0x76f2e4,5),amber:paint(0xf7ac44,5),red:paint(0xec6041,5),
  canvas:paint(0x38454e,6),strap:paint(0x1b2735,6),khaki:paint(0x8c8163,6),
  ink:paint(0x16202c),sage:paint(0x657457),olive:paint(0x424b38),sand:paint(0xa28761),
  plum:paint(0x684245),rust:paint(0xae4f39),blue:paint(0x3b617f),teal:paint(0x34776e),
  ice:paint(0x6b879b),ochre:paint(0xc58e38),wine:paint(0x844237)
}
const sourceColours=new Map()
function original(c,i){
  const x=c.getX(i),y=c.getY(i),z=c.getZ(i)
  let value=sourceColours.get(x)
  if(!value||value[1]!==y||value[2]!==z){
    value=[x,y,z,x<.01?1:y>.68&&z>.72&&x<.44?5:z>.44?2:0]
    sourceColours.set(x,value)
  }
  return value
}

export class Forge{
  constructor(){
    this.xyz=[];this.colours=[];this.uv=[];this.indices=[]
  }
  vertex(x,y,z,colour){
    const n=this.xyz.length/3
    this.xyz.push(x*.001,y*.001,z*.001)
    this.colours.push(colour[0],colour[1],colour[2])
    this.uv.push(colour[3]*8192,0)
    return n
  }
  // Remap only referenced vertices. A part moved to another mesh must
  // not leave an invisible vertex stretching the magazine's bounds.
  import(src,split){
    const {position:v,color:c}=src.attributes,ix=src.index.array
    const remap=new Int32Array(v.count).fill(-1)
    for(let i=0;i<ix.length;i+=3){
      const a=ix[i],out=split?split(v.getX(a)*1000,v.getY(a)*1000,v.getZ(a)*1000,original(c,a)):this
      if(!out)continue
      for(let j=i;j<i+3;j++){
        const k=ix[j]
        if(remap[k]<0)remap[k]=out.vertex(v.getX(k)*1000,v.getY(k)*1000,v.getZ(k)*1000,original(c,k))
        out.indices.push(remap[k])
      }
    }
    return this
  }
  quad(a,b,c,d){this.indices.push(a,b,c,a,c,d)}
  // Convex profile swept through the width. The two faces can shift to
  // form a sloped plate. Points are counterclockwise in the XY plane.
  plate(path,z,w,colour,dx=0,dy=0){
    const a=this.xyz.length/3,n=path.length/2
    for(const s of sides)for(let i=0;i<path.length;i+=2)
      this.vertex(path[i]+s*dx,path[i+1]+s*dy,z+s*w/2,colour)
    for(let i=1;i<n-1;i++)this.indices.push(a,a+i+1,a+i,a+n,a+n+i,a+n+i+1)
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      this.quad(a+i,a+j,a+j+n,a+i+n)
    }
  }
  box(x,y,z,l,h,w,colour,cut=0){
    const u=x-l/2,v=x+l/2,b=y-h/2,t=y+h/2
    const d=Math.min(l*.45,h*.45,cut)
    this.plate(d?[u+d,b,v-d,b,v,b+d,v,t-d,v-d,t,u+d,t,u,t-d,u,b+d]:[u,b,v,b,v,t,u,t],z,w,colour)
  }
  line(x,y,X,Y,z,h,w,colour){
    const l=hypot(X-x,Y-y),a=(Y-y)*h/(2*l),b=(x-X)*h/(2*l)
    this.plate([x+a,y+b,X+a,Y+b,X-a,Y-b,x-a,y-b],z,w,colour)
  }
  // Cross sections around any principal axis. A hollow edge gets a
  // genuinely open centre and a separate dark inner wall.
  tube(axis,start,end,x,y,r,colour,hole=0,n=12,tip=r){
    const ring=(u,d,c)=>{
      const a=this.xyz.length/3
      for(let j=0;j<n;j++){
        const t=(j+.5)*(2*PI/n),p=x+d*cos(t),q=y+d*sin(t)
        if(axis===0)this.vertex(u,p,q,c)
        else if(axis===1)this.vertex(p,u,2*y-q,c)
        else this.vertex(p,q,u,c)
      }
      return a
    }
    const bridge=(a,b)=>{
      for(let i=0;i<n;i++){
        const j=(i+1)%n
        this.quad(a+i,a+j,b+j,b+i)
      }
    }
    const a=ring(start,r,colour),b=ring(end,tip,colour)
    bridge(a,b)
    if(hole){
      bridge(b,ring(end,hole,colour));bridge(ring(start,hole,colour),a)
      bridge(ring(end,hole,P.black),ring(start,hole,P.black))
    }else for(let i=1;i<n-1;i++)this.indices.push(a,a+i+1,a+i,b,b+i,b+i+1)
  }
  barrel(a,b,y,r,colour,hole=0,n=12,z=0,tip=r){this.tube(0,a,b,y,z,r,colour,hole,n,tip)}
  post(a,b,x,r,colour,hole=0,n=12,z=0,tip=r){this.tube(1,a,b,x,z,r,colour,hole,n,tip)}
  dial(z,w,x,y,r,colour,hole=0,n=12){this.tube(2,z-w/2,z+w/2,x,y,r,colour,hole,n)}
  screw(x,y,z,r=4,c=P.grey){
    const s=z<0?-1:1
    this.dial(z,.96,x,y,r,c,0,8)
    this.dial(z+.57*s,.3,x,y,r*.61,P.black,0,6)
    this.line(x-r*.37,y-r*.14,x+r*.37,y+r*.14,z+.78*s,.55,.23,P.chrome)
  }
  // The kit decoder caches by record. Build onto that same object before
  // first use so previews, held pieces and all copies share a GPU buffer.
  mesh(g=new T.BufferGeometry()){
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colours,3))
    g.setAttribute('uv',new T.Uint16BufferAttribute(this.uv,2,true))
    g.setIndex(this.indices);g.deleteAttribute('normal')
    g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere()
    g.userData.shared=true;g.userData.tris=this.indices.length/3
    return g
  }
  // The three gear previews have no Blender record. Emit the same format
  // as kit/library so a caller can also use decode(model.body) directly.
  record(){
    const bytes=new Uint8Array(this.xyz.length/3*16),d=new DataView(bytes.buffer),c=new T.Color()
    for(let j=0;j<this.xyz.length/3;j++){
      const p=j*16
      for(let k=0;k<3;k++)d.setInt16(p+2*k,Math.round(this.xyz[j*3+k]*10000),true)
      d.setUint16(p+6,this.uv[j*2],true)
      c.fromArray(this.colours,j*3).convertLinearToSRGB()
      bytes[p+10]=Math.round(255*c.r);bytes[p+11]=Math.round(255*c.g);bytes[p+12]=Math.round(255*c.b)
    }
    const encode=a=>{
      if(a.toBase64)return a.toBase64()
      let s=''
      for(let i=0;i<a.length;i+=4096)s+=String.fromCharCode(...a.subarray(i,i+4096))
      return btoa(s)
    }
    return {scale:10000,v:encode(bytes),i:encode(new Uint8Array(new Uint16Array(this.indices).buffer))}
  }
}
