// Procedural shipyard. +X forward, +Y up, +Z right. Materials are defined in port-shaders.js.
import {W,H,WALLS,SITES} from './fuse-map.js'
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
// Scale is about twenty world units per metre. The floor plan is shared with hitscan.
const steel='#535755',coal='#272c2e',signal='#cc8837',iron='#656765',ivory='#c0bfb2',lamp='#ffe0ac'
function cable(m,a,b,dip,r=.34){
  let last=a
  for(let i=1;i<=10;i++){
    const t=i/10
    const q=a.map((v,j)=>v*(1-t)+b[j]*t-(j===1?4*t*(1-t)*dip:0))
    m.beam(last,q,r,coal,3,4);last=q
  }
}
function flood(m,x,y,z,k=1){
  m.push(x,y,z,0,0,0,k)
  m.box(0,0,0,14,4,6,coal,1)
  m.box(0,-.4,3.12,12.2,2.46,.55,lamp,2)
  m.box(0,-2,1.9,12,.19,2.3,lamp,2)
  m.box(0,2,2.1,15,.6,6,iron,11)
  m.pop()
}
function label(m,x,y,z,num){
  const n=m.point(0,0,1,0)
  for(const [u,v] of [[0,1],[1,1],[1,0],[1,0],[0,0],[0,1]]){
    m.vertex(m.point(x+(u-.5)*40,y+(.5-v)*10,z),n,[u,v,num],12)
  }
}
function freight(m,x,z,w,d,ht,color,kind,index){
  const tall=kind==='wall',gate=kind==='gate'
  m.box(x,ht*.5,z,w,ht,d,color,tall?10:8)
  for(let i=0;i<4;i++){
    const L=(i%2?d:w)*.5,T=(i%2?w:d)*.5
    m.push(x,0,z,i*PI*.5)
    for(const y of [1.45,ht-1.45])m.box(0,y,T,L*2+2,2.85,2,steel,11)
    for(const sign of [-1,1]){
      m.box(sign*(L-1.4),ht*.5,T,3,ht,2.3,tall?steel:color,11)
      for(const y of [2,ht-2]){
        m.box(sign*(L-2.1),y,T+1,4,3.5,1,iron,1)
        m.box(sign*(L-2.1),y,T+1.55,1.8,1.3,.2,coal,3)
      }
    }
    if(tall){
      m.box(0,ht-11,T+1,L*2,17,1.8,coal,9)
      m.box(0,ht-12,T+2,L*2-2,13,.75,'#48504f',7)
      m.box(0,ht-20,T+1.5,L*2,1.75,5,iron,11)
      for(const s of [-.5,0,.5])m.box(L*s,ht-11,T+2.5,1,15,.7,coal,1)
      m.box(0,4,T+.3,L*2-4,8,2,'#474948',10)
      if(i%2){
        m.box(0,28,T+.5,29,55,1.4,coal,11)
        m.box(0,27,T+1.35,25,52,.5,'#50534e',11)
        m.box(-8,24,T+2,5,1,1,ivory,1)
        m.box(0,39,T+1.7,16,7,.3,'#262c2d',4)
        flood(m,0,59,T+3,.65)
      }else{
        for(const t of [-1,1])m.box(t*(L-7),24,T+2.1,4,48,3,steel,1)
        label(m,0,61,T+1,index%2?0:3)
      }
    }else if(gate){
      for(const s of [-1,1]){
        m.beam([0,10,T+1.5],[s*(L-4),ht-16,T+1.5],1.55,steel,11,4)
        m.box(s*(L-3.2),13,T+1.3,3.4,22,1.3,signal,6)
      }
      m.box(0,ht-10,T+1,L*2,4,3,coal,11)
      m.box(0,ht*.5,T+1,2,ht-4,3,steel,11)
      if(i%2)flood(m,0,ht-6,T+2,.85)
      else label(m,0,ht-21,T+3.1,1)
    }else if(i%2===0){
      m.box(0,ht*.5,T+.12,L*2-6,ht-6,.45,color,11)
      m.box(0,ht*.5,T+.7,1.4,ht-5,.8,coal,3)
      for(const s of [-1,1]){
        for(const v of [.21,.75]){
          const X=s*L*v
          m.cyl(X,ht*.5,T+1.3,.6,ht-5,'#9b9d91',1,6)
          m.box(X-s*2.65,18,T+2.6,6.6,.9,.64,iron,1)
          for(const y of [7,22,ht-9])m.box(X,y,T+1.45,2.2,1.35,1.7,steel,1)
        }
        for(const y of [10,ht*.5,ht-10])m.box(s*(L-4),y,T+1,6,1.8,1,steel,1)
      }
      m.box(-L*.49,ht-12,T+.5,10,7,.5,ivory,11)
      m.box(-L*.49,ht-19,T+.5,9,4,.5,signal,6)
    }else{
      label(m,0,ht*.62,T+.4,index%3===0?3:2)
      m.box(-L+7,ht-12,T+.4,4,10,.7,signal,11)
    }
    m.pop()
  }
  if(tall){
    m.box(x,ht+1,z,w+5,2,d+5,coal,11)
    m.box(x,ht+7,z,34,12,52,steel,11)
    for(const sign of [-1,1])m.cyl(x,ht+14,z+sign*12,10.2,3,coal,3,10)
    m.cyl(x+w*.41,ht+19,z,.72,39,steel,1,6)
    m.cyl(x+w*.41,ht+39,z,1,2,signal,2,5)
  }
}
function crane(m,x,z,rot,k=1){
  m.push(x,0,z,rot,0,0,k)
  const paint='#98613c'
  for(const side of [-1,1]){
    for(const along of [-1,1]){
      m.beam([along*76,0,side*49],[along*33,198,side*20],8.7,paint,11,4)
      m.beam([along*51,101,side*33],[-along*32,188,side*21],3.5,steel,1,4)
    }
    m.beam([0,313,side*10],[-113,227,side*10],1.15,coal,1,5)
    for(const length of [153,254])m.beam([0,313,side*10],[length,227,side*10],.8,coal,1,5)
    m.beam([-39,226,side*10],[0,310,side*10],4,paint,11,4)
    m.beam([29,226,side*10],[0,310,side*10],3.3,paint,11,4)
    for(let i=0;i<17;i++)m.beam([i*23-113,i%2?203:222,11*side],[i*23-90,i%2?222:203,11*side],1.44,paint,1,4)
    for(let y of [203,224])m.box(83,y,side*11,395,5,5,paint,11)
    m.box(89,232,side*11,370,1,1,steel,1)
    for(let j=0;j<14;j++)m.box(j*28-94,229,side*11,1,8,1,iron,1)
  }
  m.box(0,313,0,15,10,27,steel,1);m.box(0,320,0,3,4,3,'#ed6235',2)
  m.box(-56,193,0,110,22,41,steel,11);m.box(-77,194,0,53,8,42,coal,7)
  m.box(23,188,0,34,26,39,paint,11);m.box(24,190,0,34,15,40,'#37474c',7)
  for(const d of [-1,1])m.beam([178+18*d,202,0],[178+18*d,139,0],.7,coal,3,4)
  m.box(178,135,0,54,7,25,'#c0964b',6)
  m.pop()
}
export function shipyard(){
  const m=new Model()
  let seed=4217;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  // Sparse waterfront silos, dock buildings, breakwaters and four gantry cranes.
  for(let i=0;i<39;i++){
    const a=TAU*i/39,r=1070+rand()*630,h=45+rand()**2*235
    const x=600+r*cos(a),z=360+r*sin(a),w=71+rand()*100,d=63+rand()*69
    if(i%4===0){
      m.cyl(x,h*.44,z,42,h*.88,'#848687',11,12)
      for(const height of [.45,.86])m.cyl(x,height*h,z,42.65,3,steel,11,12)
      m.cyl(x,h*.89,z,31,5,iron,11,12)
    }else{
      m.box(x,h*.5,z,w,h,d,'#6a7479',10)
      m.box(x,h*.76,z,w+1,h*.34,d+1,'#414a4b',7)
      m.box(x,h,z,w+5,6,d+5,coal,11);m.box(x,h+10,z,w*.47,18,d*.56,steel,8)
    }
    if(i%5===1){
      m.cyl(x,h+54,z,4,118,coal,11,8)
      m.cyl(x,h+95,z,4.5,8,ivory,11,8);m.cyl(x,h+114,z,1.5,3,signal,2,5)
    }
  }
  crane(m,1380,74,2.93,1.23);crane(m,98,1030,-.35,1.05);crane(m,531,-275,.48,1.42);crane(m,-320,460,-.65,1.36)
  for(let i=0;i<4;i++){
    const L=i%2?H:W
    m.push([0,W,W,0][i],0,[0,0,H,H][i],i*PI/2)
    m.box(L*.5,29,-11,L+4,58,22,'#6f736e',10)
    m.box(L*.5,56,-3,L,5,10,steel,11)
    m.box(L*.5,8,.4,L,16,1,'#41494a',10)
    for(const v of [65,73])m.box(L*.5,v,-2,L,.65,.68,coal,1)
    for(let x=0;x<L;x+=120){
      m.box(x,36,0,4,74,4,steel,11)
      m.box(x+60,65,-2,.7,16,.8,iron,1)
      if((x/120+i)%3!==0){
        const y=62+rand()*32
        m.box(x+60,y,-87,119,48,58,'#555e61',8)
        m.box(x+60,y+23,-87,122,4,63,steel,11)
        m.box(x+60,y+9,-57,116,12,1,coal,7)
      }
      if(x%240===0){
        m.box(x,93,0,2.6,71,3,coal,11)
        m.box(x,124,0,28,1.8,4,coal,1)
        for(const s of [-1,1])flood(m,x+7*s,126,1,.94)
        cable(m,[x,112,0],[x+240,112,0],14,.52)
        cable(m,[x,113,0],[x+240,113,0],18,.33)
      }else{
        label(m,x+39,37,1,i%2?0:3)
        for(let j=0;j<2;j++)m.box(x,17,2+j*.4,7,24,2,'#866745',j?6:11)
      }
    }
    m.pop()
  }
  const paints=['#8c4d32','#868782','#465455','#606865','#834930','#74503b','#555e5b','#434b4c','#925536','#786756','#666d6b','#84837a']
  WALLS.forEach(({x,y,w,h,kind,height},i)=>freight(m,x+w/2,y+h/2,w,h,height,paints[i],kind,i))
  return m
}
// Objective relay. Its segmented indicator counts down the eight-second hold.
export function relay(m,x,z,fuse,time){
  m.push(x,0,z,.16)
  m.box(0,4,0,19,7.8,13,'#343532',3)
  m.box(0,7.8,0,19.5,1.25,13.5,'#4a4b45',1)
  m.box(0,8.8,0,15,1.1,10,'#363833',3)
  m.box(-1,9.51,0,12,.5,7,'#161a18',4)
  for(const sign of [-1,1]){
    m.box(sign*8,4,0,1.8,8.6,13.4,'#686455',1)
    m.box(sign*6.8,4.5,6.97,2.3,3.7,.83,'#97968a',1)
    m.box(0,4.8,6.67*sign,8,1.45,.67,'#ab7b3d',6)
  }
  m.cyl(7.6,10,-4.5,1.35,2.95,'#25292b',1,8)
  m.cyl(7.6,16.5,-4.5,.21,11.5,'#202326',3,6)
  m.cyl(7.6,11.83,-4.5,1.2,1,'#ffb155',sin(time*14)>.36?2:1,8)
  for(let i=0;i<8;i++)m.box(i*1.25-5.5,9.86,0,.78,.24,2.4,i<fuse?'#e3ac5f':'#343635',i<fuse?2:0)
  m.pop()
}
