// Village scenery shared by the arenas. Every function adds to a Sculpt.
import * as THREE from '../../vendor/three.js'
import {box,soft,ball,dome,rod,cone,ring,pill,lathe,tube,seeded} from './sculpt.js'
const TAU=Math.PI*2
// Rounded field outline, pushed out by `off` metres. Returns [x, z, heading].
export function outline(off=0,step=1){
  const w=15+off,h=9+off,r=2.125+off,sx=w-r,sz=h-r,arc=r*Math.PI/2,out=[]
  const legs=[[-sx,-h,1,0,2*sx],[w,-sz,0,1,2*sz],[sx,h,-1,0,2*sx],[-w,sz,0,-1,2*sz]],mid=[[sx,-sz,-Math.PI/2],[sx,sz,0],[-sx,sz,Math.PI/2],[-sx,-sz,Math.PI]]
  legs.forEach(([x,z,dx,dz,len],i)=>{
    const n=Math.max(1,Math.round(len/step));for(let k=0;k<n;k++)out.push([x+dx*len*k/n,z+dz*len*k/n,Math.atan2(dz,dx)])
    const [cx,cz,a]=mid[i],m=Math.max(2,Math.round(arc/step));for(let k=0;k<m;k++){const t=a+Math.PI/2*k/m;out.push([cx+Math.cos(t)*r,cz+Math.sin(t)*r,t+Math.PI/2])}
  })
  return out
}
// Extrudes a [out, y] profile along the field outline.
export function curb(b,look,profile,off=0,step=.7,o={}){
  const path=outline(off,step),n=path.length,m=profile.length,pos=[],idx=[]
  for(const [x,z,a] of path)for(const [u,y] of profile)pos.push(x+Math.sin(a)*u,y,z-Math.cos(a)*u)
  for(let i=0;i<n;i++)for(let j=0;j<m-1;j++){const p=i*m+j,q=(i+1)%n*m+j;idx.push(p,q,p+1,q,q+1,p+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx)
  const flat=g.toNonIndexed();flat.computeVertexNormals();b.add(flat,look,0,0,0,o)
}
// Curved tile roof. The ridge runs along x and the ribs are real geometry.
export function roof(b,w,d,h,{look='tile',snow=1,ribs=.34,c}={}){
  const nx=Math.max(8,Math.round(w/ribs))*3,nz=7,pos=[],idx=[]
  for(const side of [1,-1]){
    const base=pos.length/3
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      const t=j/nz,x=(i/nx-.5)*w,flare=Math.pow(Math.abs(x)/(w/2),4)*t*.32,rib=[.0,.085,.085][i%3]
      pos.push(x*(1+t*.03),h*Math.pow(1-t,1.45)+rib+flare,side*t*d/2)
    }
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const a=base+i*(nz+1)+j,c2=a+nz+1;side>0?idx.push(a,a+1,c2,c2,a+1,c2+1):idx.push(a,c2,a+1,c2,c2+1,a+1)}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals()
  b.add(g,look,0,0,0,{snow,c})
  b.add(soft(w+.1,.3,.26,.08),look,0,h+.12,0,{snow:.9,c});for(const s of [-1,1]){b.add(cone(.17,.6,6),look,s*(w/2+.02),h+.42,0,{rz:-s*.55,c});b.add(ball(.13,8),'gold',s*(w/2-.3),h+.38,0)
    b.add(box(w+.1,.1,.1),'wood',0,.02,s*d/2-.05*s)}
  // Closed gables, so lower cameras never see through the attic.
  const tri=new THREE.BufferGeometry();const y=h*.9,z=d/2-.35
  tri.setAttribute('position',new THREE.Float32BufferAttribute([0,0,z,0,0,-z,0,y,0],3));tri.computeVertexNormals()
  b.add(tri,'plaster',w/2-.35,0,0,{c:'#8d4038'});b.add(tri,'plaster',-w/2+.35,0,0,{c:'#8d4038',ry:Math.PI})
}
export function lantern(b,x,y,z,s=1,{c='#ff3a22',glow=1.15,light=0,tint=0}={}){
  // String lanterns are a few pixels wide and there are up to 154 of them.
  const far=s<.72,n=far?6:10
  b.at(x,y,z,{s},()=>{
    b.add(far?ball(.4,9,6):ball(.4,14,10),'paper',0,0,0,{s:[1,.84,1],c,glow,tint,shade:(k,px,py,pz)=>{const e=1-Math.abs(py)/.4,rib=.86+.14*Math.cos(Math.atan2(pz,px)*14);k.multiplyScalar(.45+.85*e*rib);k.g+=e*.16*k.r}})
    b.add(rod(.17,.2,.1,n,far),'gold',0,.34,0).add(rod(.2,.17,.1,n,far),'gold',0,-.34,0).add(rod(.015,.07,.42,far?4:6,far),'cloth',0,-.6,0,{c:'#e8a82e'}).add(rod(.012,.012,.3,far?3:4,far),'dark',0,.52,0)
  })
  if(light)b.light(x,z,light,.8)
}
export function lanternLine(b,from,to,n,{sag=.8,s=.55,light=0,colors=['#ff3a22']}={}){
  const at=t=>[from[0]+(to[0]-from[0])*t,from[1]+(to[1]-from[1])*t-sag*4*t*(1-t),from[2]+(to[2]-from[2])*t]
  b.add(tube(Array.from({length:9},(_,i)=>at(i/8)),.018,16,4),'dark')
  for(let i=0;i<n;i++){const p=at((i+.5)/n);lantern(b,p[0],p[1]-.45*s-.12,p[2],s,{c:colors[i%colors.length],light})}
}
export function crackers(b,x,y,z,n=10,{s=1}={}){
  b.at(x,y,z,{s},()=>{
    for(let i=0;i<n;i++)for(const k of [-1,1])b.add(rod(.055,.055,.2,7),'red',k*.075,-.12-i*.13,(i%2)*.05-.025,{rz:k*.75,c:i%5===4?'#e8a02e':'#d0231c'})
    b.add(ball(.14,8),'gold',0,.03,0).add(rod(.09,.09,.24,8),'red',0,-.2-n*.13,0,{c:'#e2b03a'})
  })
}
export function house(b,w,d,h,{lit=1,door=true,wall='brick',wallColor,roofSnow=1,ribs=.34,sign=0}={}){
  b.add(box(w+.7,.34,d+.8),'stone',0,.17,0,{snow:.7})
  b.add(box(w,h,d),wall,0,.3+h/2,0,{c:wallColor})
  b.add(box(w+.06,.9,d+.06),'brick',0,.72,0,{c:'#5c6067'})
  const f=d/2,n=Math.max(2,Math.round(w/2.1)),gap=w/n
  for(let i=0;i<=n;i++){const x=(i-n/2)*gap*.985;b.add(rod(.15,.17,h,9),'red',x,.3+h/2,f+.32).add(rod(.24,.27,.2,9),'stone',x,.42,f+.32).add(box(.2,.26,.7),'beam',x,h+.12,f+.3,{c:'#2f6b62'})}
  b.add(box(w+.3,.3,.26),'beam',0,h+.12,f+.32,{c:'#a8261f'}).add(box(w+.3,.1,.28),'gold',0,h-.06,f+.33,{metal:.7})
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*gap,mid=door&&i===(n>>1)
    if(mid)for(const s of [-1,1]){b.add(soft(.62,h*.78,.1,.03),'red',x+s*.33,.3+h*.39,f+.05).add(ring(.07,.018,10,4),'gold',x+s*.12,1.35,f+.12)
      b.add(box(.36,.36,.02),'paper',x+s*.33,.3+h*.52,f+.112,{c:'#e63a26',rz:Math.PI/4})}
    else{b.add(box(gap*.62,h*.46,.06),'window',x,.3+h*.58,f+.03,{glow:lit*1.05,c:'#ffae52'}).add(box(gap*.7,.08,.16),'wood',x,.3+h*.34,f+.07).add(box(gap*.7,.08,.16),'wood',x,.3+h*.82,f+.07)
      if(lit)b.light(x,f+1.5,1.9,.3*lit)}
  }
  b.at(0,h+.26,0,{},()=>roof(b,w+1.5,d+2.1,Math.max(1.3,d*.42),{snow:roofSnow,ribs}))
}
// Free-standing garden wall with a tiled cap, along x.
export function wall(b,len,h=1.7,{c='#b9b0a4',look='plaster'}={}){
  b.add(box(len,h,.42),look,0,h/2,0,{c}).add(box(len+.02,.4,.5),'brick',0,.2,0,{c:'#5f6368'})
  b.at(0,h,0,{},()=>roof(b,len+.1,1.05,.34,{ribs:.4}))
}
export function tree(b,seed,h=4,{blossom='#ff6f8f',bare=false,lanterns=0}={}){
  const rng=seeded(seed),tips=[]
  const grow=(x,y,z,dx,dy,dz,len,r,n)=>{
    const mx=x+dx*len*.5+(rng()-.5)*len*.24,my=y+dy*len*.5,mz=z+dz*len*.5+(rng()-.5)*len*.24,ex=x+dx*len,ey=y+dy*len,ez=z+dz*len
    b.add(tube([[x,y,z],[mx,my,mz],[ex,ey,ez]],r,4,5),'bark',0,0,0,{snow:.85})
    if(n<=1)tips.push([ex,ey,ez],[mx,my,mz])
    if(!n)return
    const k=n>2?3:2+(rng()>.6?1:0)
    for(let i=0;i<k;i++){const a=i/k*TAU+rng()*1.6,s=.45+rng()*.45,uy=dy*.55+.28+rng()*.3,l=Math.hypot(Math.cos(a)*s+dx*.5,uy,Math.sin(a)*s+dz*.5);grow(ex,ey,ez,(Math.cos(a)*s+dx*.5)/l,uy/l,(Math.sin(a)*s+dz*.5)/l,len*(.62+rng()*.14),r*.62,n-1)}
  }
  grow(0,0,0,.05,1,.03,h*.36,h*.045,3)
  b.add(dome(h*.16,10),'snow',0,-.05,0,{s:[1.4,.5,1.3]})
  if(!bare)for(const [x,y,z] of tips)for(let i=0;i<3;i++){const s=.05+rng()*.07;b.add(new THREE.IcosahedronGeometry(s,0),'paper',x+(rng()-.5)*.34,y+(rng()-.5)*.3,z+(rng()-.5)*.34,{c:blossom,glow:.16,shade:k=>k.multiplyScalar(.75+rng()*.5)})}
  for(let i=0;i<lanterns&&i<tips.length;i++){const p=tips[Math.floor(i*tips.length/lanterns)];lantern(b,p[0],p[1]-.42,p[2],.42,{light:1.5})}
}
export function pine(b,h=4){
  b.add(rod(.12,.2,h*.3,7),'bark',0,h*.13,0)
  for(let i=0;i<4;i++){const r=h*(.3-.06*i);b.add(cone(r,h*.36,9),'leaf',0,h*(.32+.18*i),0,{snow:.85,ry:i,c:'#2b5a44'})}
}
export function gift(b,x,y,z,s=1,c='#d42a24',ry=0){
  b.at(x,y,z,{s,ry},()=>b.add(soft(.62,.48,.62,.05),'paper',0,.24,0,{c}).add(box(.64,.49,.12),'gold',0,.24,0).add(box(.12,.49,.64),'gold',0,.24,0).add(ring(.12,.04,10,5),'gold',-.1,.55,0,{ry:.5}).add(ring(.12,.04,10,5),'gold',.1,.55,0,{ry:-.5}))
}
export function ingot(b,x=0,y=0,z=0,s=1,o={}){
  const g=lathe([[.001,-.13],[.2,-.12],[.3,-.02],[.36,.12],[.3,.13],[.2,.06],[.001,.05]],14)
  b.at(x,y,z,{s,...o},()=>b.add(g,'gold',0,.13,0,{s:[1.15,1,.72],shade:(k,px,py)=>k.multiplyScalar(.8+Math.abs(px)*.9)}).add(ball(.16,10),'gold',0,.2,0,{s:[1,.8,.85]}))
}
export function envelope(b,x=0,y=0,z=0,s=1,o={}){
  b.at(x,y,z,{s,...o},()=>b.add(soft(.42,.56,.07,.03),'paper',0,0,0,{c:'#e02a1f',rough:.5}).add(box(.42,.02,.075),'gold',0,.12,0).add(rod(.095,.095,.09,14),'gold',0,.02,0,{rx:Math.PI/2}).add(box(.055,.055,.1),'dark',0,.02,0,{c:'#a01713'}))
}
export function drum(b,r,h,{c='#c0241d',head='#f2dcb4',studs=18}={}){
  b.add(lathe([[r*.86,-h/2],[r*1.03,-h*.2],[r*1.03,h*.2],[r*.86,h/2]],26),'red',0,0,0,{c})
  for(const s of [-1,1]){b.add(rod(r*.85,r*.85,.03,26),'dough',0,s*h/2,0,{c:head}).add(ring(r*.87,.035,26,5),'gold',0,s*(h/2-.03),0,{rx:Math.PI/2})
    for(let i=0;i<studs;i++){const a=i/studs*TAU;b.add(ball(.035,6,4),'gold',Math.cos(a)*r*.92,s*(h/2-.1),Math.sin(a)*r*.92)}}
}
export function snowman(b,s=1,hat='#d42a24'){
  b.at(0,0,0,{s},()=>b.add(ball(.62,14),'snow',0,.5,0,{s:[1,.9,1]}).add(ball(.42,12),'snow',0,1.25,0).add(cone(.06,.34,7),'paper',0,1.25,.5,{rx:Math.PI/2,c:'#ff7a22'}).add(ball(.05,6),'dark',-.15,1.38,.37).add(ball(.05,6),'dark',.15,1.38,.37)
    .add(ring(.4,.09,18,6),'cloth',0,.98,0,{rx:Math.PI/2,c:hat}).add(rod(.24,.27,.34,12),'cloth',0,1.72,0,{c:hat}).add(rod(.4,.4,.05,14),'cloth',0,1.56,0,{c:hat}).add(rod(.02,.03,.9,5),'bark',.75,.95,0,{rz:-.9}).add(rod(.02,.03,.9,5),'bark',-.75,.95,0,{rz:.9}))
}
export function stoneLion(b,s=1){
  b.at(0,0,0,{s},()=>{
    b.add(soft(1,.55,1.3,.05),'stone',0,.28,0,{snow:.6}).add(soft(.86,.12,1.15,.03),'stone',0,.6,0)
    b.add(ball(.36,12),'stone',0,1.02,-.2,{s:[.9,1.1,1]}).add(ball(.36,12),'stone',0,1.5,.14).add(soft(.36,.24,.3,.08),'stone',0,1.38,.44)
    for(let i=0;i<12;i++){const a=i/12*TAU;b.add(ball(.13,7),'stone',Math.cos(a)*.36,1.5+Math.sin(a)*.36,-.02)}
    for(const k of [-1,1])b.add(rod(.1,.13,.62,7),'stone',k*.2,.94,.3).add(ball(.06,6),'dark',k*.14,1.58,.44)
  })
}
export const stall=(b,c='#c8322a')=>{
  b.add(box(2.4,.9,1),'plank',0,.45,0,{wear:.7}).add(box(2.6,.1,1.2),'beam',0,.95,0,{snow:.2})
  for(const x of [-1.2,1.2])for(const z of [-.55,.55])b.add(rod(.05,.06,2.3,6),'wood',x,1.15,z)
  for(let i=0;i<8;i++)b.add(box(.34,.05,1.9),'cloth',(i-3.5)*.34,2.35,.05,{rx:.24,c:i%2?'#f2e4c6':c,snow:.55})
}
// Chunky onlookers. `tint` parts take the instance colour, so one mesh is a crowd.
export function folk(b){
  b.add(pill(.32,.34,10),'cloth',0,.55,0,{c:'#ffffff',tint:1}).add(ball(.27,12),'skin',0,1.17,.02).add(ball(.29,12,7),'cloth',0,1.27,-.04,{c:'#ffffff',tint:1,s:[1,.8,1]}).add(ball(.09,7),'snow',0,1.55,-.04)
  b.add(ball(.035,5),'dark',-.1,1.17,.27).add(ball(.035,5),'dark',.1,1.17,.27).add(ball(.05,6),'skin',-.17,1.1,.2,{c:'#ee8f7c'}).add(ball(.05,6),'skin',.17,1.1,.2,{c:'#ee8f7c'})
  for(const k of [-1,1])b.add(pill(.09,.26,7),'cloth',k*.4,.86,.06,{c:'#ffffff',tint:1,rz:k*2.5}).add(ball(.09,7),'skin',k*.53,1.08,.06)
}
