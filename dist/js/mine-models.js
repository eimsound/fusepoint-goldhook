// Cast steel machinery and naturally fractured mineral specimens. Distances
// match the simulation's world scale; +Z faces the orthographic camera.
import {Model} from './port.js'
import {STEEL,PAINT,LAMP,SHALE,AU,CRYSTAL,PT,GLASS,bake} from './mine-raster.js'
const {sin,cos,PI,max,abs}=Math,tau=2*PI
const dark='#1d252b',metal='#606e75',bright='#c0beb1',yellow='#e29b33',red='#b63b20'
export function seeded(n){return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)}
const normal=v=>{const d=Math.hypot(...v)||1;return v.map(c=>c/d)}
const vector=(a,b)=>a.map((c,i)=>c-b[i])
function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
function lode(m,rng,x,y,z,sx,sy,sz,mat){
  const gold=mat===AU,rock=mat===SHALE
  const n=rock?13:22,k=rock?9:15
  const offset=rng()*45,v=[],faces=[]
  for(let j=0;j<=k;j++){
    const ring=j===0||j===k?1:n
    for(let i=0;i<ring;i++){
      const u=(i+rng()*.52)*tau/n
      const t=(j+(ring>1?(rng()-.5)*.47:0))*PI/k
      let a=sin(t)*cos(u),b=cos(t),c=sin(t)*sin(u)
      const seam=sin(a*6+b*5+c*7+offset*3)*cos(a*2-c*5+offset)
      const grain=sin(b*4+c*3+offset*5)*cos(a*6+c*8-offset)
      const level=seam*.196+grain*.128+(rng()-.5)*(rock?.24:.158)
      const radius=(1+level)/(rock?max(abs(a),abs(b),abs(c))**.33:1)
      const p=m.point(x+sx*(radius*a+b*.16),y+sy*b*radius,z+sz*c*radius)
      v.push({p,n:[0,0,0],level})
    }
  }
  const index=(j,i)=>j===0?0:j===k?v.length-1:1+(j-1)*n+i%n
  const add=(a,b,c)=>{
    const dir=normal(cross(vector(b.p,a.p),vector(c.p,a.p)))
    for(const vertex of [a,b,c])for(let j=0;j<3;j++)vertex.n[j]+=dir[j]
    faces.push({a,b,c,dir})
  }
  for(let j=0;j<k;j++)for(let i=0;i<n;i++){
    const a=v[index(j,i)],b=v[index(j,i+1)],c=v[index(j+1,i)],d=v[index(j+1,i+1)]
    if(j>0)add(a,b,c)
    if(j<k-1)add(c,b,d)
  }
  for(const q of v)q.n=normal(q.n)
  for(const {a,b,c,dir} of faces){
    const level=(a.level+b.level+c.level)/3
    let color=gold?[.82,.534,.14]:rock?[.33,.36,.375]:[.57,.60,.615]
    let type=mat
    if(!rock&&(level<-.095||rng()<.072)){color=[.30,.223,.18];type=SHALE}
    const patina=(.69+rng()*.33+level*.6)
    const shade=color.map(x=>x*patina)
    const f=rock?.25:.66
    for(const q of [a,b,c])m.vertex(q.p,normal(q.n.map((x,i)=>dir[i]*(1-f)+x*f)),shade,type)
  }
}
// Natural interlocking prisms. Broken edges and offsets vary per specimen.
function prism(m,rng,x,y,z,r,h,tilt,mat){
  const ruby=mat===CRYSTAL
  m.push(x,y,z,(rng()-.5)*.85,tilt,(rng()-.5)*.77)
  const count=ruby?6:5
  let bottom=[],mid=[],tip=[]
  for(let i=0;i<count;i++){
    const a=(i+.2+rng()*.22)*tau/count,xx=cos(a)*r,zz=sin(a)*r
    bottom.push(m.point(xx*.87,-h*.57,zz*.87))
    mid.push(m.point(xx,h*(.195+rng()*.20),zz))
    tip.push(m.point(xx*.51,h*(.49+rng()*.10),zz*.47))
  }
  const col=()=>ruby?[.33+rng()*.27,.071+rng()*.08,.068+rng()*.07]:[.46,.49,.52]
  const peak=m.point(-r*.09,h*.585,0)
  for(let i=0;i<count;i++){
    const j=(i+1)%count
    m.face(bottom[i],mid[i],mid[j],bottom[j],col(),mat)
    m.face(mid[i],tip[i],tip[j],mid[j],col(),mat)
    m.face(tip[i],peak,tip[j],null,col(),mat)
  }
  m.pop()
}
function sample(kind,version){
  const m=new Model(),rnd=seeded(2617+version*119)
  m.push(0,0,0,.32*version,(rnd()-.52)*.75,.09)
  if(kind==='rock'){
    lode(m,rnd,0,0,0,29,24,25,SHALE)
  }else if(kind==='gold'){
    lode(m,rnd,-2,0,0,23,20,15,AU)
    lode(m,rnd,10,-5,8,13,12,11,AU)
  }else if(kind==='ruby'){
    lode(m,rnd,-1,-6,0,17,11,10,SHALE)
    prism(m,rnd,-8,2,5,9,28,.52,CRYSTAL)
    prism(m,rnd,2,3,7,13,36,-.28,CRYSTAL)
    prism(m,rnd,11,-4,11,8,21,-.84,CRYSTAL)
    prism(m,rnd,-6,-8,15,6,18,.91,CRYSTAL)
    lode(m,rnd,-6,-12,16,9,5,5,SHALE)
    lode(m,rnd,6,-11,17,8,5,4,SHALE)
  }else{
    lode(m,rnd,0,-4,0,31,25,23,PT)
    for(let i=0;i<6;i++)prism(m,rnd,(i-2.5)*8,3+rnd()*9,11+rnd()*7,8+rnd()*5,29+rnd()*17,(2-i)*.33,PT)
    lode(m,rnd,7,-11,19,17,13,10,PT)
    lode(m,rnd,-13,-10,17,15,14,11,PT)
  }
  m.pop()
  return m
}
function axial(m,x,y,z,r,d,col,mat=STEEL,n=14){
  m.beam([x,y,z-d/2],[x,y,z+d/2],r,col,mat,n)
}
function bolt(m,x,y,z,r=2){
  axial(m,x,y,z,r*1.25,1,dark)
  axial(m,x,y,z+1,r,1.3,bright,STEEL,6)
}
function tank(m,x,y,z,r,w,col){
  m.beam([x-w/2,y,z],[x+w/2,y,z],r,col,STEEL,16)
}
function winch(local){
  const m=new Model(),paint=local?yellow:'#69757d',signal=local?'#fff0c8':'#cc8c5b'
  m.push(0,0,0,-.19,0,.145)
  m.box(0,-19,0,99,10,39,dark,STEEL)
  m.box(0,-14,0,104,7,43,paint,PAINT)
  m.box(0,24,-11,80,5,22,dark,STEEL)
  // Electric motor, cooling fins and drive gearbox.
  m.box(0,7,-12,85,30,19,metal,STEEL)
  for(let i=-7;i<=7;i++)m.box(i*5.5,18,-11,3,12,21,metal,STEEL)
  tank(m,0,4,8,12,57,dark)
  for(let j=-10;j<=10;j++)tank(m,j*2.35,4,8,17.7-abs(j)*.12,1.83,'#aca090')
  for(const s of [-1,1]){
    tank(m,s*26,4,8,20,4,bright)
    tank(m,s*30,4,8,19,4,dark)
    tank(m,s*39,4,8,12.5,19,metal)
    m.box(s*37,4,10,10,41,18,paint,PAINT)
    m.box(s*36,-8,14,16,14,16,paint,PAINT)
    m.beam([s*41,-12,9],[s*36,19,14],4.2,paint,PAINT,6)
    m.box(s*38,13,21,9,7,3,dark,PAINT)
    m.box(s*38,13,23,7,4,1,signal,LAMP)
    m.box(s*34,-15,23,19,4,1,dark,PAINT)
    for(const y of [-6,4])bolt(m,s*37,y,21,1.7)
    for(const x of [21,39]){
      axial(m,x*s,-24,4,8,25,dark)
      axial(m,x*s,-24,19,6,4,metal)
      bolt(m,x*s,-24,22)
    }
    m.beam([s*30,-12,24],[s*30,27,24],1.1,metal)
    m.beam([s*30,27,24],[s*30,27,-8],1.1,metal)
  }
  m.beam([-30,27,24],[30,27,24],1.3,bright)
  m.box(0,-12,26,48,10,5,dark,PAINT)
  m.box(0,-11,29,40,5,2,paint,PAINT)
  for(let x=-17;x<=17;x+=7)m.beam([x-2,-14,31],[x+2,-8,31],1.99,dark,PAINT,4)
  axial(m,0,-15,30,10,5,metal)
  axial(m,0,-15,33,7,4,dark)
  bolt(m,0,-15,36,4)
  m.box(0,29,-9,46,7,13,metal,STEEL)
  m.box(0,30,-2,43,4,1,signal,LAMP)
  m.cyl(-32,29,-9,4,7,'#ff9a16',LAMP)
  m.pop()
  return m
}
function claw(open){
  const m=new Model()
  m.push(0,2,0,-.09,0,.09)
  m.cyl(0,13,0,6,14,metal,STEEL)
  for(let j=0;j<4;j++)m.cyl(0,7+j*3.5,0,7.45,1.5,bright,STEEL)
  m.box(0,5,0,21,10,13,yellow,PAINT)
  m.box(0,1,0,22,3,14,dark,STEEL)
  axial(m,0,4,6,6,4,metal)
  bolt(m,0,4,9,3.5)
  for(const s of [-1,1]){
    const a=[s*8,1,0],b=[s*(open?18:16),-8,0],d=[s*(open?17:11),-18,0],e=[s*(open?12:3),open?-23:-20,0]
    m.beam(a,b,3.9,yellow,PAINT,6)
    m.beam(b,d,3.1,bright,STEEL,6)
    m.beam(d,e,2.4,metal,STEEL,5)
    m.beam([s*4,9,2],b,1.7,bright,STEEL)
    for(const p of [a,b,d])bolt(m,p[0],p[1],3,2)
  }
  m.pop()
  return m
}
function drone(){
  const m=new Model()
  m.push(0,0,0,-.16,.072,.21)
  m.box(0,1,0,43,25,24,dark,STEEL)
  m.box(0,4,0,48,14,28,yellow,PAINT)
  m.box(0,-4,0,50,5,29,metal,STEEL)
  for(const s of [-1,1]){
    m.box(s*27,1,0,8,30,27,metal,STEEL)
    for(const y of [-10,13])m.box(s*27,y,15,8,4,2,'#ff9d32',LAMP)
    m.cyl(s*27,16,0,9,5,dark,STEEL)
    m.cyl(s*27,19,0,6,3,bright,STEEL)
    m.beam([s*15,9,1],[s*6,19,2],2,metal)
    m.beam([s*15,-11,1],[s*9,-18,2],2,metal)
    m.box(s*11,-18,3,16,2,14,bright,STEEL)
    bolt(m,s*19,5,16,2)
  }
  axial(m,0,0,13,13,13,metal)
  axial(m,0,0,19,11,5,dark)
  axial(m,0,0,23,8,4,'#746034',GLASS)
  axial(m,0,0,25,5,2,'#fff4b4',LAMP)
  m.pop()
  return m
}
function rail(){
  const m=new Model()
  for(const y of [0,19]){
    m.box(0,y,-10,160,6,8,metal,STEEL)
    m.box(0,y+2,-6,160,1,3,bright,STEEL)
  }
  m.box(0,-5,0,160,12,8,dark,STEEL)
  m.box(0,-9,2,160,4,7,metal,STEEL)
  m.box(0,0,5,160,3,8,bright,STEEL)
  for(let i=-70;i<=70;i+=20){
    m.box(i,-3,4,8,6,3,dark,STEEL)
    bolt(m,i,-4,6,1.4)
    m.box(i,10,-10,3,16,4,metal,STEEL)
  }
  for(let i=-60;i<=60;i+=40){
    m.beam([i-20,0,-7],[i,19,-7],2,metal,STEEL,5)
    m.beam([i,19,-7],[i+20,0,-7],2,metal,STEEL,5)
  }
  m.box(0,-10,6,37,9,4,dark,STEEL)
  for(let i=-13;i<=13;i+=6)m.beam([i-2,-13,9],[i+2,-7,9],2,'#db8f31',PAINT,5)
  return m
}
function flood(){
  const m=new Model()
  m.push(0,0,0,-.21,0,.33)
  m.box(0,0,0,53,18,18,dark,STEEL)
  for(let i=-4;i<=4;i++)m.box(i*5.1,6,0,2,9,18,metal,STEEL)
  m.box(0,0,10,49,15,6,metal,STEEL)
  m.box(0,0,14,47,13,3,dark,STEEL)
  for(let i=-5;i<=5;i++)for(let j=-1;j<=1;j++)m.box(i*4,3.5*j,16,3.2,2.6,2,'#fffeda',LAMP)
  m.pop()
  return m
}
const models=new Map()
export function sprite(kind,index=0){
  const key=kind+index
  if(models.has(key))return models.get(key)
  let item
  if(kind==='rail')item=bake(rail(),160,54)
  else if(kind==='lamp')item=bake(flood(),68,38)
  else if(kind==='winch')item=bake(winch(index===0),132,88)
  else if(kind==='claw')item=bake(claw(index===0),54,56,2.5)
  else if(kind==='koi')item=bake(drone(),82,58,2.5)
  else{
    const size={rock:92,gold:76,ruby:66,crown:106}[kind]
    item=bake(sample(kind,index),size,size,2,index===1?-1:1)
  }
  models.set(key,item)
  return item
}
