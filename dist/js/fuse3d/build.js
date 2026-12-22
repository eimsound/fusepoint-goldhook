// Geometry workshop. Everything visible in the harbour is assembled here from
// chamfered boxes, lofts and corrugated sheet, then merged into a few buffers.
// Units are metres: +X forward, +Y up, +Z to the right.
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
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const norm=a=>{const k=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/k,a[1]/k,a[2]/k]}
export const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)

export class Build{
  // Lean drops the chamfers: a quarter of the triangles for distance and weak phones.
  // Coarse also thins out rings, for crowds of operators on phones.
  constructor(lean=false,coarse=false){
    this.lean=lean;this.coarse=coarse
    this.pos=[];this.nor=[];this.col=[];this.sur=[];this.uv=[];this.bones=[];this.idx=[]
    this.m=new THREE.Matrix4();this.stack=[];this.bone=0;this.hasUv=false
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
  // Local +X runs from a to b. Returns the distance.
  along(a,b){
    const d=sub(b,a),l=Math.hypot(...d)
    this.at(a[0],a[1],a[2],0,Math.atan2(-d[2],d[0]),Math.atan2(d[1],Math.hypot(d[0],d[2])))
    return l
  }
  end(){this.m=this.stack.pop();return this}
  vert(p,n,edge=0,uv){
    const m=this.m.elements,i=this.pos.length/3
    this.pos.push(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14])
    const w=norm([m[0]*n[0]+m[4]*n[1]+m[8]*n[2],m[1]*n[0]+m[5]*n[1]+m[9]*n[2],m[2]*n[0]+m[6]*n[1]+m[10]*n[2]])
    this.nor.push(w[0],w[1],w[2]);this.col.push(...this.color,255)
    this.sur.push(this.sf[0],this.sf[1],edge?this.edge:this.sf[2],this.kind);this.bones.push(this.bone,0,0,0)
    this.uv.push(uv?uv[0]:0,uv?uv[1]:0)
    return i
  }
  // Winding always follows the supplied normals, so callers never think about it.
  tri(a,b,c,na,nb=na,nc=na,edge=0){
    const g=cross(sub(b,a),sub(c,a)),s=[na[0]+nb[0]+nc[0],na[1]+nb[1]+nc[1],na[2]+nb[2]+nc[2]]
    if(Math.hypot(...g)<1e-10)return
    const i=this.vert(a,na,edge),j=this.vert(b,nb,edge),k=this.vert(c,nc,edge)
    if(dot(g,s)>=0)this.idx.push(i,j,k);else this.idx.push(i,k,j)
  }
  quad(a,b,c,d,na,nb=na,nc=na,nd=na,edge=0,uv){
    const g=cross(sub(c,a),sub(d,b)),s=[na[0]+nb[0]+nc[0]+nd[0],na[1]+nb[1]+nc[1]+nd[1],na[2]+nb[2]+nc[2]+nd[2]]
    if(Math.hypot(...g)<1e-10)return
    const i=this.vert(a,na,edge,uv?.[0]),j=this.vert(b,nb,edge,uv?.[1]),k=this.vert(c,nc,edge,uv?.[2]),l=this.vert(d,nd,edge,uv?.[3])
    if(dot(g,s)>=0)this.idx.push(i,j,k,i,k,l);else this.idx.push(i,k,j,i,l,k)
  }
  // Chamfered block centred on x,y,z. The chamfer carries the edge wear.
  box(x,y,z,w,h,d,r=.012){
    const H=[w/2,h/2,d/2],c=[x,y,z];r=this.lean?0:Math.min(r,H[0]*.8,H[1]*.8,H[2]*.8)
    const P=(s,f)=>c.map((o,i)=>o+s[i]*(H[i]-(i===f?0:r)))
    const N=(f,s)=>[0,1,2].map(i=>i===f?s:0)
    for(let f=0;f<3;f++)for(const s of [-1,1]){
      const a=(f+1)%3,b=(f+2)%3,at=(i,j)=>{const k=[0,0,0];k[f]=s;k[a]=i;k[b]=j;return P(k,f)}
      this.quad(at(-1,-1),at(1,-1),at(1,1),at(-1,1),N(f,s))
    }
    if(r<=0)return this
    for(let f=0;f<3;f++){
      const a=(f+1)%3,b=(f+2)%3
      for(const i of [-1,1])for(const j of [-1,1]){
        const k=t=>{const o=[0,0,0];o[f]=t;o[a]=i;o[b]=j;return o}
        this.quad(P(k(-1),a),P(k(1),a),P(k(1),b),P(k(-1),b),N(a,i),N(a,i),N(b,j),N(b,j),1)
      }
    }
    for(const i of [-1,1])for(const j of [-1,1])for(const k of [-1,1]){
      const s=[i,j,k];this.tri(P(s,0),P(s,1),P(s,2),N(0,i),N(1,j),N(2,k),1)
    }
    return this
  }
  // Rows of points become a smooth skin. Closed rows wrap around.
  grid(rows,closed=true,flip=false){
    const R=rows.length,C=rows[0].length,n=rows.map((row,i)=>row.map((p,j)=>{
      const l=closed?row[(j+C-1)%C]:row[Math.max(0,j-1)],r=closed?row[(j+1)%C]:row[Math.min(C-1,j+1)]
      let du=sub(r,l),dv=sub(rows[Math.min(R-1,i+1)][j],rows[Math.max(0,i-1)][j])
      if(Math.hypot(...du)<1e-6){const o=rows[i?i-1:1],m=o.length;du=sub(o[(j+1)%m],o[(j+m-1)%m])}
      const w=norm(cross(du,dv));return flip?w.map(x=>-x):w
    }))
    for(let i=0;i<R-1;i++)for(let j=0;j<(closed?C:C-1);j++){
      const k=(j+1)%C,a=rows[i][j],b=rows[i][k],c=rows[i+1][k],d=rows[i+1][j]
      if(Math.hypot(...sub(a,b))<1e-7)this.tri(a,c,d,n[i][j],n[i+1][k],n[i+1][j])
      else if(Math.hypot(...sub(c,d))<1e-7)this.tri(a,b,c,n[i][j],n[i][k],n[i+1][k])
      else this.quad(a,b,c,d,n[i][j],n[i][k],n[i+1][k],n[i+1][j])
    }
    return this
  }
  // Rings along +Y: [y, radiusX, radiusZ, offsetX, offsetZ]. Power above 2 squares the section.
  loft(rings,n=14,power=2,capped=true){
    if(this.coarse)n=Math.max(5,Math.ceil(n*.6))
    const row=([y,a,b=a,x=0,z=0])=>Array.from({length:n},(_,i)=>{
      const t=-i/n*Math.PI*2,c=Math.cos(t),s=Math.sin(t),k=2/power
      return [x+a*Math.sign(c)*Math.abs(c)**k,y,z+b*Math.sign(s)*Math.abs(s)**k]
    })
    let rows=rings
    if(capped){
      const f=rings[0],l=rings.at(-1)
      if(f[1]>1e-6)rows=[[f[0],0,0,f[3]||0,f[4]||0],...rows]
      if(l[1]>1e-6)rows=[...rows,[l[0],0,0,l[3]||0,l[4]||0]]
    }
    const skin=rows.map(row),cut=capped&&rings[0][1]>1e-6,top=capped&&rings.at(-1)[1]>1e-6
    if(cut)this.disc(skin[1],[0,-1,0]);if(top)this.disc(skin.at(-2),[0,1,0])
    return this.grid(skin.slice(cut?1:0,top?-1:undefined),true,false)
  }
  disc(row,n){
    const c=row.reduce((s,p)=>s.map((x,i)=>x+p[i]/row.length),[0,0,0])
    for(let i=0;i<row.length;i++)this.tri(c,row[i],row[(i+1)%row.length],n)
  }
  // Round bar from a to b with optional taper and a hollow end.
  tube(a,b,r,r2=r,n=10,{bore=0,cap=true}={}){
    if(this.coarse)n=Math.max(5,Math.ceil(n*.6))
    const l=this.along(a,b),ring=(x,k)=>Array.from({length:n},(_,i)=>{const t=i/n*Math.PI*2;return [x,Math.cos(t)*k,Math.sin(t)*k]})
    this.at(0,0,0);this.grid([ring(0,r),ring(l,r2)],true,false)
    if(cap){
      this.disc(ring(0,r),[-1,0,0])
      if(bore){
        const o=ring(l,r2),i=ring(l,bore),deep=ring(l-Math.min(l*.8,bore*4),bore)
        for(let j=0;j<n;j++){const k=(j+1)%n;this.quad(o[j],o[k],i[k],i[j],[1,0,0],undefined,undefined,undefined,1)}
        this.grid([i,deep],true,false);this.disc(deep,[1,0,0])
      }else this.disc(ring(l,r2),[1,0,0])
    }
    return this.end().end()
  }
  // Four-sided girder, cheaper than a tube and better for steelwork.
  beam(a,b,w,h=w,r=0){const l=this.along(a,b);this.box(l/2,0,0,l,h,w,r);return this.end()}
  // Soft limb: rings are [t along the bone, radius, radiusB, liftY, liftZ].
  limb(a,b,rings,n=12,power=2){
    const l=this.along(a,b);this.at(0,0,0,0,0,-Math.PI/2)
    this.loft(rings.map(([t,r,s=r,y=0,z=0])=>[t*l,r,s,-y,z]),n,power)
    return this.end().end()
  }
  // Round skin along a curve. Path entries are [point, radius, side radius].
  sweep(path,n=12){
    if(this.coarse)n=Math.max(5,Math.ceil(n*.6))
    let s=[0,0,1];const at=i=>path[Math.max(0,Math.min(path.length-1,i))][0]
    return this.grid(path.map(([p,a,b=a],i)=>{
      const t=norm(sub(at(i+1),at(i-1)));s=norm(sub(s,t.map(x=>x*dot(s,t))));const o=cross(s,t)
      return Array.from({length:n},(_,j)=>{const k=j/n*Math.PI*2,c=Math.cos(k)*a,d=Math.sin(k)*b;return p.map((x,h)=>x+o[h]*c+s[h]*d)})
    }),true,false)
  }
  ball(x,y,z,a,b=a,c=a,n=14,m=9){
    if(this.coarse)m=Math.max(4,Math.ceil(m*.6))
    const rows=[]
    for(let i=0;i<=m;i++){const t=-Math.PI/2+i/m*Math.PI;rows.push([b*Math.sin(t),Math.max(0,a*Math.cos(t)),Math.max(0,c*Math.cos(t))])}
    rows[0][1]=rows[0][2]=rows[m][1]=rows[m][2]=0
    this.at(x,y,z);this.loft(rows,n,2,false);return this.end()
  }
  torus(x,y,z,R,r,n=20,m=7,arc=Math.PI*2){
    if(this.coarse){n=Math.ceil(n*.6);m=Math.max(4,Math.ceil(m*.6))}
    const full=arc>6.28,rows=[]
    this.at(x,y,z)
    for(let i=0;i<=n;i++){const t=i/n*arc;rows.push(Array.from({length:m},(_,j)=>{const s=j/m*Math.PI*2,k=R+r*Math.cos(s);return [Math.cos(t)*k,Math.sin(t)*k,r*Math.sin(s)]}))}
    this.grid(rows,true,true);if(!full){this.disc(rows[0],[0,-1,0]);this.disc(rows[n],norm(cross([0,0,1],[Math.cos(arc),Math.sin(arc),0])))}
    return this.end()
  }
  // Pressed sheet in the XY plane facing +Z. The crests sit at z=0. A sign rect
  // {x,y,w,h,uv} emits only that part of the same sheet, so lettering follows the ribs.
  sheet(w,h,pitch=.28,depth=.036,sign){
    const n=Math.max(1,Math.round(w/pitch)),p=w/n,line=[]
    let from=0,to=n,lo=-h/2,hi=h/2
    if(sign){from=Math.max(0,Math.round((sign.x-sign.w/2+w/2)/p));to=Math.min(n,Math.round((sign.x+sign.w/2+w/2)/p));lo=sign.y-sign.h/2;hi=sign.y+sign.h/2;this.hasUv=true}
    for(let i=from;i<to;i++)for(const [t,z] of [[0,0],[.34,0],[.5,-depth],[.84,-depth]])line.push([-w/2+(i+t)*p,z])
    line.push([-w/2+to*p,0])
    const x0=line[0][0],x1=line.at(-1)[0]
    for(let i=0;i+1<line.length;i++){
      const [x,z]=line[i],[X,Z]=line[i+1],m=norm([-(Z-z),0,X-x]),u=sign&&(k=>sign.uv[0]+(sign.uv[2]-sign.uv[0])*(k-x0)/(x1-x0))
      this.quad([x,lo,z],[X,lo,Z],[X,hi,Z],[x,hi,z],m,undefined,undefined,undefined,0,sign&&[[u(x),sign.uv[3]],[u(X),sign.uv[3]],[u(X),sign.uv[1]],[u(x),sign.uv[1]]])
    }
    return this
  }
  // Flat decal in the XY plane facing +Z.
  card(x,y,z,w,h,[u,v,U,V]){
    this.hasUv=true
    this.quad([x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],[0,0,1],undefined,undefined,undefined,0,[[u,V],[U,V],[U,v],[u,v]])
    return this
  }
  // Cuts the triangles into columns of the given width so the camera can cull them.
  chunks([w,d,nx,nz]){
    const out=new Map(),p=this.pos
    for(let i=0;i<this.idx.length;i+=3){
      const [a,b,c]=this.idx.slice(i,i+3),cell=(j,s,n)=>Math.max(0,Math.min(n-1,Math.floor((p[a*3+j]+p[b*3+j]+p[c*3+j])/3/s))),k=cell(0,w,nx)*9+cell(2,d,nz)
      let part=out.get(k);if(!part)out.set(k,part={b:new Build(),map:new Map()})
      for(const v of [a,b,c]){
        if(!part.map.has(v)){
          part.map.set(v,part.b.pos.length/3)
          part.b.pos.push(p[v*3],p[v*3+1],p[v*3+2]);part.b.nor.push(this.nor[v*3],this.nor[v*3+1],this.nor[v*3+2])
          for(let j=0;j<4;j++){part.b.col.push(this.col[v*4+j]);part.b.sur.push(this.sur[v*4+j])}
        }
        part.b.idx.push(part.map.get(v))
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
    if(this.bones.some(Boolean)){
      g.setAttribute('skinIndex',new THREE.BufferAttribute(new Uint8Array(this.bones),4))
      const w=new Uint8Array(n*4);for(let i=0;i<n;i++)w[i*4]=255
      g.setAttribute('skinWeight',new THREE.BufferAttribute(w,4,true))
    }
    g.setIndex(n>65535?new THREE.BufferAttribute(new Uint32Array(this.idx),1):new THREE.BufferAttribute(new Uint16Array(this.idx),1))
    g.computeBoundingSphere()
    return g
  }
}
// Small deterministic generator, so every phone builds the same harbour.
export function dice(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
