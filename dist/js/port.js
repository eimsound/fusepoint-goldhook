// Flat triangle mesh builder: ten floats per vertex, position, normal, colour, material.
// Only mine-models.js still draws with it.
const {cos,sin,PI}=Math, TAU=2*PI
const norm=a=>{const k=Math.hypot(...a)||1;return a.map(c=>c/k)}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const diff=(a,b)=>a.map((x,i)=>x-b[i])
const palette=new Map()
function rgb(hex){
  if(palette.has(hex))return palette.get(hex)
  let s=hex.slice(1);if(s.length===3)s=s.split('').map(x=>x+x).join('')
  const c=[0,2,4].map(i=>parseInt(s.slice(i,i+2),16)/255)
  palette.set(hex,c);return c
}
const identity=[1,0,0,0,1,0,0,0,1,0,0,0]
export class Model{
  constructor(){this.data=new Float32Array(40960);this.stack=[identity];this.n=0}
  vertex(v,n,c,t){
    const i=this.n
    if(i+10>this.data.length){const d=new Float32Array(this.data.length*2);d.set(this.data);this.data=d}
    const d=this.data
    d[i]=v[0];d[i+1]=v[1];d[i+2]=v[2];d[i+3]=n[0];d[i+4]=n[1];d[i+5]=n[2]
    d[i+6]=c[0];d[i+7]=c[1];d[i+8]=c[2];d[i+9]=t;this.n+=10
  }
  point(x,y,z,w=1){
    const t=this.stack[this.stack.length-1]
    return [x*t[0]+y*t[3]+z*t[6]+w*t[9],x*t[1]+y*t[4]+z*t[7]+w*t[10],x*t[2]+y*t[5]+z*t[8]+w*t[11]]
  }
  push(x=0,y=0,z=0,yaw=0,pitch=0,roll=0,k=1){
    const a=cos(yaw),b=sin(yaw),c=cos(pitch),d=sin(pitch),e=cos(roll),f=sin(roll)
    this.stack.push([...this.point(a*c*k,d*k,b*c*k,0),...this.point((-a*d*e-b*f)*k,c*e*k,(-b*d*e+a*f)*k,0),...this.point((a*d*f-b*e)*k,-c*f*k,(b*d*f+a*e)*k,0),...this.point(x,y,z)])
  }
  pop(){this.stack.pop()}
  face(a,b,c,d,col,t){
    const n=norm(cross(diff(b,a),diff(c,a)))
    this.vertex(a,n,col,t);this.vertex(b,n,col,t);this.vertex(c,n,col,t)
    if(d){this.vertex(c,n,col,t);this.vertex(d,n,col,t);this.vertex(a,n,col,t)}
  }
  box(x,y,z,w,h,d,color,mat=0){
    const a=w/2,b=h/2,c=d/2,C=rgb(color)
    const l=this.point(x-a,y-b,z-c),r=this.point(x+a,y-b,z-c),u=this.point(x-a,y+b,z-c),v=this.point(x+a,y+b,z-c)
    const L=this.point(x-a,y-b,z+c),R=this.point(x+a,y-b,z+c),U=this.point(x-a,y+b,z+c),V=this.point(x+a,y+b,z+c)
    this.face(l,u,v,r,C,mat);this.face(L,R,V,U,C,mat);this.face(l,L,U,u,C,mat);this.face(r,v,V,R,C,mat)
    this.face(u,U,V,v,C,mat);this.face(l,r,R,L,C,mat)
  }
  beam(a,b,r,color,mat=0,n=8){
    const A=this.point(...a),B=this.point(...b),f=norm(diff(B,A)),s=norm(cross(f,Math.abs(f[1])>.8?[0,0,1]:[0,1,0])),up=cross(f,s)
    const C=rgb(color);let left,right
    for(let i=0;i<=n;i++){
      const x=r*cos(i*TAU/n),y=r*sin(i*TAU/n)
      const next=[A[0]+x*s[0]+y*up[0],A[1]+x*s[1]+y*up[1],A[2]+x*s[2]+y*up[2]],end=[B[0]+next[0]-A[0],B[1]+next[1]-A[1],B[2]+next[2]-A[2]]
      if(i){this.face(left,next,end,right,C,mat);this.face(A,next,left,null,C,mat);this.face(B,right,end,null,C,mat)}
      left=next;right=end
    }
  }
  cyl(x,y,z,r,h,c,t,n=12){this.beam([x,y-h/2,z],[x,y+h/2,z],r,c,t,n)}
  get array(){return this.data.subarray(0,this.n)}
}
