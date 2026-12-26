// Every pattern on the table is painted here at load time: embroidery, porcelain
// glaze bands, mahjong faces and the lacquer turntable.
import * as THREE from '../../../../vendor/three.js'

const TAU=Math.PI*2
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c}
const FONT='"STKaiti","KaiTi","Kaiti SC","Songti SC","SimSun",serif'
function texture(c,{srgb=true,wrap,flip=true}={}){
  const t=new THREE.CanvasTexture(c);t.anisotropy=8;t.flipY=flip
  if(srgb)t.colorSpace=THREE.SRGBColorSpace
  if(wrap)t.wrapS=t.wrapT=wrap
  return t
}

// Two canvases drawn in step: thread colour, and thread height, gold and cloth.
class Loom{
  constructor(w,h,scale){
    this.c=canvas(w,h);this.d=canvas(w,h);this.pens=[this.c,this.d].map(c=>c.getContext('2d'))
    for(const p of this.pens)p.scale(scale,scale)
  }
  at(x,y,angle,size,fn){
    for(const p of this.pens){p.save();p.translate(x,y);p.rotate(angle);p.scale(size,size)}
    fn();for(const p of this.pens)p.restore()
  }
  fill(path,color,{gold=0,high=1}={}){
    this.pens[0].fillStyle=color;this.pens[0].fill(path)
    this.pens[1].fillStyle=`rgb(${high*255},${gold*255},255)`;this.pens[1].fill(path)
  }
  line(path,color,width,{gold=1,high=1}={}){
    for(const [i,p] of this.pens.entries()){
      p.lineWidth=width;p.lineCap=p.lineJoin='round'
      p.strokeStyle=i?`rgb(${high*255},${gold*255},255)`:color;p.stroke(path)
    }
  }
}
const GOLD='#e9b44c'
function petal(r,w,tip=.16){
  const p=new Path2D();p.moveTo(0,0);p.bezierCurveTo(w,-r*.25,w*1.15,-r*.86,w*tip,-r);p.quadraticCurveTo(0,-r*.86,-w*tip,-r);p.bezierCurveTo(-w*1.15,-r*.86,-w,-r*.25,0,0);return p
}
function peony(l,x,y,size,colors=['#f7c3cf','#ee8ca4','#d9486d']){
  l.at(x,y,x*1.7+y,size,()=>{
    for(let i=0;i<5;i++)l.at(0,0,i*TAU/5+.4,1,()=>{const p=petal(1.75,.42,.05);l.fill(p,i%2?'#2f7a55':'#44976a');l.line(p,GOLD,.035);const v=new Path2D();v.moveTo(0,-.3);v.lineTo(0,-1.55);l.line(v,'#bfe0a8',.03,{gold:0})})
    colors.forEach((c,ring)=>{const n=8-ring*2,r=1.12-ring*.3;for(let i=0;i<n;i++)l.at(0,0,i*TAU/n+ring*.5,1,()=>{const p=petal(r,r*.47,.36);l.fill(p,c);l.line(p,ring===2?GOLD:'#fff1ef',.03,{gold:ring===2?1:0})})})
    const core=new Path2D();core.arc(0,0,.2,0,TAU);l.fill(core,GOLD,{gold:1})
  })
}
function cloud(l,x,y,size,angle=0,color='#e8f0f2'){
  l.at(x,y,angle,size,()=>{
    const p=new Path2D();p.moveTo(-1.7,.3);p.bezierCurveTo(-1.9,-.3,-1.1,-.6,-.85,-.2);p.bezierCurveTo(-.9,-.95,.35,-1.05,.4,-.3);p.bezierCurveTo(.75,-.7,1.45,-.35,1.15,.1);p.bezierCurveTo(1.7,.05,2.2,.25,2.6,.36);p.bezierCurveTo(1.6,.52,-.9,.6,-1.7,.3)
    l.fill(p,color);l.line(p,GOLD,.07)
    for(const [cx,cy,r] of [[-1.15,.02,.24],[-.2,-.28,.36],[.8,.02,.24]]){
      const s=new Path2D();for(let t=0;t<TAU*1.45;t+=.25){const k=r*(1-t/(TAU*1.7));s[t?'lineTo':'moveTo'](cx+Math.cos(t+2)*k,cy+Math.sin(t+2)*k)}
      l.line(s,GOLD,.06)
    }
  })
}
function koi(l,x,y,size,angle,color='#f0683a'){
  l.at(x,y,angle,size,()=>{
    const tail=new Path2D();tail.moveTo(-.95,0);tail.bezierCurveTo(-1.5,-.2,-1.8,-.75,-2.2,-.66);tail.bezierCurveTo(-1.95,-.2,-1.95,.1,-2.3,.5);tail.bezierCurveTo(-1.7,.55,-1.4,.2,-.95,0)
    l.fill(tail,'#f9b06a');l.line(tail,GOLD,.05)
    for(const s of [-1,1]){const f=new Path2D();f.moveTo(.35,s*.34);f.quadraticCurveTo(.1,s*1,-.45,s*.86);f.quadraticCurveTo(-.2,s*.6,-.15,s*.3);l.fill(f,'#f9b06a');l.line(f,GOLD,.045)}
    const b=new Path2D();b.moveTo(1.25,0);b.bezierCurveTo(.9,-.62,-.3,-.62,-1.05,0);b.bezierCurveTo(-.3,.62,.9,.62,1.25,0);l.fill(b,color);l.line(b,GOLD,.055)
    for(let i=0;i<4;i++)for(let j=-1;j<2;j++){const a=new Path2D();a.arc(.45-i*.3+(j?.08:0),j*.22,.15,-1.4,1.4);l.line(a,'#ffd9a0',.03,{gold:0})}
    const eye=new Path2D();eye.arc(.88,-.17,.07,0,TAU);l.fill(eye,'#2a0c0a')
  })
}
function waves(l,x0,x1,y,rows,r){
  const tones=['#1d4f8f','#2f79b8','#74b9d6','#e6f3f0']
  for(let j=rows-1;j>=0;j--)for(let x=x0-r+(j%2)*r;x<=x1+r;x+=r*2)for(let k=0;k<4;k++){
    const p=new Path2D();p.arc(x,y-j*r*.62,r*(1-k*.23),Math.PI,TAU);p.closePath();l.fill(p,tones[k],{high:.6+k*.1});l.line(p,GOLD,.022)
  }
}
// The Greek key of Chinese borders, laid along one axis.
function meander(l,x0,x1,y,h,vertical=false){
  const p=new Path2D(),u=h/5,step=u*6,put=(a,b,m)=>vertical?p[m](y+b,a):p[m](a,y+b)
  for(let x=x0;x<x1;x+=step)[[0,5],[0,0],[5,0],[5,4],[2,4],[2,2],[3.4,2]].forEach(([a,b],i)=>put(x+a*u,b*u,i?'lineTo':'moveTo'))
  l.line(p,GOLD,u*.62)
}
// One quarter of the cloth. Mirrored wrapping supplies the other three.
export function cloth(px){
  const l=new Loom(32*px,20*px,px),[c,d]=l.pens
  c.fillStyle='#4a1c12';c.fillRect(0,0,32,20);d.fillStyle='#000';d.fillRect(0,0,32,20)
  // One clockwise path. Appending disconnected arcs after rect() used to
  // close a second polygon across the centre and punch a hole in the damask.
  const X=29.7,Z=17.7,sheet=new Path2D()
  sheet.moveTo(0,0);sheet.lineTo(X,0)
  for(let z=.5;z<Z;z+=1)sheet.arc(X,z,.5,-Math.PI/2,Math.PI/2)
  for(let x=X-.5;x>0;x-=1)sheet.arc(x,Z,.5,0,Math.PI)
  sheet.closePath()
  l.fill(sheet,'#a3161c',{high:.35})
  // Tone-on-tone damask of linked coins.
  c.save();d.save();c.clip(sheet);d.clip(sheet)
  for(let x=0;x<=X;x+=1.2)for(let z=0;z<=Z;z+=1.2){
    const q=new Path2D();q.arc(x,z,.85,0,TAU);l.line(q,'#b8232a',.07,{gold:.12,high:.45})
    const k=new Path2D();k.rect(x-.11,z-.11,.22,.22);l.line(k,'#bf3030',.05,{gold:.12,high:.45})
  }
  const glow=c.createRadialGradient(0,0,4,0,0,31);glow.addColorStop(0,'#d8313000');glow.addColorStop(.35,'#d8313055');glow.addColorStop(1,'#4a060e88');c.fillStyle=glow;c.fillRect(0,0,32,20)
  c.restore();d.restore()
  for(const [e,w] of [[.28,.09],[.5,.04],[1.62,.04],[1.84,.09]]){const p=new Path2D();p.moveTo(0,Z-e);p.lineTo(X-e,Z-e);p.lineTo(X-e,0);l.line(p,GOLD,w)}
  const band=new Path2D();band.rect(0,Z-1.6,X-.55,1.08);band.rect(X-1.6,0,1.06,Z-.55);l.fill(band,'#5e0c14',{high:.4})
  meander(l,.2,X-2,Z-1.42,.72);meander(l,.2,Z-2,X-1.42,.72,true)
  const knot=new Path2D();knot.rect(X-1.62,Z-1.62,1.1,1.1);l.fill(knot,'#c9202a');l.line(knot,GOLD,.07)
  waves(l,12.5,X-2.4,Z-1.95,3,.95);waves(l,0,4.6,Z-1.95,2,.95)
  // Lotus ring that frames the turntable.
  for(const r of [9.05,9.3,11.1]){const q=new Path2D();q.arc(0,0,r,0,TAU);l.line(q,GOLD,.07)}
  for(let i=0;i<40;i++)l.at(0,0,i*TAU/40,1,()=>l.at(0,-9.4,0,1,()=>{const p=petal(1.55,.62,.05);l.fill(p,i%2?'#d9476a':'#f3a6b4');l.line(p,GOLD,.06);const q=petal(.95,.3,.05);l.fill(q,'#fbe3d6')}))
  peony(l,14.7,0,1.55);peony(l,20.6,8.8,1.7,['#fdeccb','#f7cf86','#e59c3c']);peony(l,8.4,14.2,1.15,['#f7f1f4','#e6cfe8','#b27ac4'])
  peony(l,27,4.6,1.2);peony(l,16.6,12.4,.85)
  koi(l,16.8,5.2,1.15,.5);koi(l,24.2,2.2,1,2.5,'#f3eee6');koi(l,12.3,8.1,.8,-1.1,'#f0a03a')
  cloud(l,22.6,5.6,.72,.1);cloud(l,12.2,3.6,.62,-.2);cloud(l,18.4,1.6,.55,.2);cloud(l,25.4,12.4,.8,-.1);cloud(l,14.4,14.2,.6);cloud(l,26.4,8.7,.6,.3)
  return {color:texture(l.c,{wrap:THREE.MirroredRepeatWrapping,flip:false}),data:texture(l.d,{srgb:false,wrap:THREE.MirroredRepeatWrapping,flip:false})}
}

// Glaze atlas. `ROW` gives [v0,v1] of bands that wrap around a bowl, `CELL` the
// [u0,v0,u1,v1] of single pictures. V runs upward like texture coordinates.
export const ROW={scroll:[.875,1],longevity:[.75,.875],wave:[.6875,.75],key:[.625,.6875],joy:[.5625,.625],red:[.4375,.5625],blue:[.3125,.4375]}
export const CELL={plain:[.01,.005,.05,.045],zhong:[0,.17,.125,.31],fa:[.125,.17,.25,.31],wan:[.25,.17,.375,.31],back:[.375,.17,.5,.31],fu:[.5,.12,.6875,.31],soy:[.6875,.17,.8125,.31],medal:[.8125,.1225,1,.31]}
export function glaze(size){
  const c=canvas(size,size),p=c.getContext('2d');p.scale(size/2048,size/2048)
  p.fillStyle='#fdfdfa';p.fillRect(0,0,2048,2048)
  const line=(w,color,fn)=>{p.lineWidth=w;p.strokeStyle=color;p.lineCap='round';p.beginPath();fn();p.stroke()}
  const disc=(x,y,r,color)=>{p.fillStyle=color;p.beginPath();p.arc(x,y,r,0,TAU);p.fill()}
  const text=(s,x,y,px,color,font=FONT)=>{p.fillStyle=color;p.font=`700 ${px}px ${font}`;p.textAlign='center';p.textBaseline='middle';p.fillText(s,x,y)}
  const band=(y,h,color)=>{p.fillStyle=color;p.fillRect(0,y,2048,h)}
  // Cobalt lotus scroll.
  const ink='#1f4fa8',pale='#7fa6dc'
  band(0,14,ink);band(20,5,ink);band(231,5,ink);band(242,14,ink)
  line(9,ink,()=>{for(let x=-20;x<=2068;x+=8)p[x<0?'moveTo':'lineTo'](x,128+Math.sin(x/2048*TAU*4)*58)})
  for(let i=0;i<8;i++){
    const x=128+i*256,y=i%2?92:164
    for(let k=0;k<9;k++){p.save();p.translate(x,y);p.rotate(k*TAU/9);p.fillStyle=k%2?ink:pale;p.beginPath();p.ellipse(0,-32,11,26,0,0,TAU);p.fill();p.restore()}
    disc(x,y,15,ink);disc(x,y,7,'#fff')
    for(const s of [-1,1])for(let k=0;k<3;k++){p.save();p.translate(x+s*(66+k*22),y+(i%2?1:-1)*(38-k*34));p.rotate(s*(.7+k*.6));p.fillStyle=k%2?pale:ink;p.beginPath();p.ellipse(0,0,8,25,0,0,TAU);p.fill();p.restore()}
  }
  // The yellow birthday bowl everyone's grandmother owns.
  band(256,256,'#f5c02c');band(256,14,'#c9202a');band(276,5,'#2d8a78');band(492,20,'#c9202a')
  for(let i=0;i<8;i++){
    const x=128+i*256,y=386
    for(let k=0;k<3;k++){disc(x+128,y-58+k*58,22-k*3,['#e2587c','#2f9c86','#4a78c8'][(i+k)%3]);disc(x+128,y-58+k*58,9,'#fff3c4')}
    line(6,'#2f8a58',()=>{p.moveTo(x+74,y+70);p.quadraticCurveTo(x+150,y,x+92,y-80);p.moveTo(x+182,y+70);p.quadraticCurveTo(x+110,y,x+164,y-80)})
    disc(x,y,76,'#c9202a');disc(x,y,65,'#fff4d8');text('万寿无疆'[i%4],x,y+4,96,'#c9202a')
  }
  // Cobalt waves, key fret and red double happiness.
  band(512,128,'#eef4fa');for(let j=2;j>=0;j--)for(let x=(j%2)*32;x<=2080;x+=64)for(let k=0;k<4;k++)disc(x,650-j*34,34-k*9,k%2?'#f4f8fd':ink)
  band(640,128,'#fdfdfa');band(646,8,ink);band(754,8,ink)
  line(9,ink,()=>{for(let x=0;x<2048;x+=64)[[6,740],[6,672],[56,672],[56,724],[28,724],[28,696],[42,696]].forEach(([a,y],i)=>p[i?'lineTo':'moveTo'](x+a,y))})
  band(768,10,'#c9202a');band(886,10,'#c9202a');for(let i=0;i<16;i++){text('囍',64+i*128,834,84,'#c9202a');disc(i*128,832,8,'#e0a33a')}
  // Cloisonne for both hotpots: gold wire, enamel fill.
  for(const [y,base,mid,light] of [[896,'#b0151c','#e2452e','#ffb35c'],[1152,'#0b5f8e','#1d9bb8','#9fe6df']]){
    band(y,256,base);band(y,12,'#e8b24a');band(y+244,12,'#e8b24a')
    for(let i=0;i<8;i++){
      const x=i*256
      for(let k=0;k<8;k++){p.save();p.translate(x+128,y+128);p.rotate(k*TAU/8);p.fillStyle=k%2?mid:light;p.strokeStyle='#f0c25e';p.lineWidth=5;p.beginPath();p.ellipse(0,-50,19,40,0,0,TAU);p.fill();p.stroke();p.restore()}
      disc(x+128,y+128,24,'#f0c25e');disc(x+128,y+128,14,base)
      for(const s of [-1,1])for(const r of [40,28,16]){line(5,'#f0c25e',()=>p.arc(x,y+128+s*62,r,0,TAU));if(r===28)disc(x,y+128+s*62,24,s>0?mid:light)}
      line(5,'#f0c25e',()=>{p.moveTo(x-14,y+128);p.bezierCurveTo(x+30,y+90,x+50,y+30,x+128,y+34);p.moveTo(x-14,y+128);p.bezierCurveTo(x+30,y+166,x+50,y+226,x+128,y+222)})
    }
  }
  // Mahjong faces, red packet, soy label and a plate medallion.
  const cell=(x,y,w,h,fn)=>{p.save();p.translate(x,y);p.beginPath();p.rect(0,0,w,h);p.clip();fn(w,h);p.restore()}
  const tile=(x,fn)=>cell(x,1413,256,287,(w,h)=>{p.fillStyle='#fbf8ec';p.fillRect(0,0,w,h);fn(w,h)})
  tile(0,()=>text('中',128,146,214,'#c81e24'));tile(256,()=>text('發',128,146,208,'#157a43'))
  tile(512,()=>{text('八',128,82,120,'#1b2a4e');text('萬',128,206,128,'#c81e24')})
  tile(768,(w,h)=>{p.fillStyle='#1f8f5c';p.fillRect(0,0,w,h)})
  cell(1024,1413,384,389,(w,h)=>{
    p.fillStyle='#cf1d22';p.fillRect(0,0,w,h);p.strokeStyle='#f0c25e';p.lineWidth=9;p.strokeRect(16,16,w-32,h-32)
    p.save();p.translate(w/2,h/2);p.rotate(Math.PI/4);p.fillStyle='#e8b24a';p.fillRect(-98,-98,196,196);p.restore();text('福',w/2,h/2+5,150,'#b0151c')
  })
  cell(1408,1413,256,287,(w,h)=>{p.fillStyle='#f4e6c0';p.fillRect(0,0,w,h);p.fillStyle='#b8161c';p.fillRect(0,0,w,64);p.fillRect(0,h-34,w,34);text('老 陈',w/2,34,40,'#ffe6a8');text('酱油',w/2,h/2+16,98,'#2b140c')})
  cell(1664,1413,384,384,()=>{
    p.translate(192,192);for(const [r,w] of [[182,10],[166,4],[86,5]])line(w,ink,()=>p.arc(0,0,r,0,TAU))
    for(let i=0;i<12;i++){p.save();p.rotate(i*TAU/12);p.fillStyle=i%2?pale:ink;p.beginPath();p.ellipse(0,-126,17,34,0,0,TAU);p.fill();p.restore()}
    koiInk(p,ink)
  })
  return texture(c)
}
function koiInk(p,ink){
  for(const s of [0,Math.PI]){
    p.save();p.rotate(s);p.translate(0,-30);p.fillStyle=ink;p.beginPath();p.ellipse(8,0,42,16,.2,0,TAU);p.fill()
    p.beginPath();p.moveTo(-28,-8);p.quadraticCurveTo(-66,-36,-62,0);p.quadraticCurveTo(-58,16,-30,2);p.fill();p.restore()
  }
}
// Black lacquer with gold leaf and mother-of-pearl cranes.
export function turntable(size){
  const c=canvas(size,size),d=canvas(size,size),pens=[c,d].map(q=>q.getContext('2d'))
  pens.forEach((p,i)=>{
    p.scale(size/2,size/2);p.translate(1,1);p.fillStyle=i?'#000':'#1a0a0a';p.fillRect(-1,-1,2,2)
    if(!i){const g=p.createRadialGradient(0,0,.1,0,0,1);g.addColorStop(0,'#984943');g.addColorStop(.55,'#733135');g.addColorStop(1,'#4d242c');p.fillStyle=g;p.fillRect(-1,-1,2,2)}
    const gold=i?'#bcbcbc':'#c68c55',ring=(r,w)=>{p.lineWidth=w;p.strokeStyle=gold;p.beginPath();p.arc(0,0,r,0,TAU);p.stroke()}
    for(const [r,w] of [[.985,.022],[.955,.006],[.8,.007],[.785,.003],[.44,.007],[.425,.003],[.2,.012]])ring(r,w)
    p.globalAlpha=i?.62:.5
    for(let k=0;k<36;k++){
      p.save();p.rotate(k*TAU/36);p.translate(0,-.876);p.lineWidth=.009;p.beginPath()
      ;[[-.052,.045],[-.052,-.045],[.045,-.045],[.045,.03],[-.022,.03],[-.022,-.012],[.014,-.012]].forEach(([x,y],j)=>p[j?'lineTo':'moveTo'](x,y));p.stroke();p.restore()
    }
    for(let k=0;k<24;k++){p.save();p.rotate(k*TAU/24);p.beginPath();p.ellipse(0,-.33,.03,.085,0,0,TAU);p.fillStyle=i?'#888':k%2?'#b45342':'#c5794a';p.fill();p.lineWidth=.005;p.stroke();p.restore()}
    for(let k=0;k<6;k++){
      p.save();p.rotate(k*TAU/6);p.translate(0,-.62);p.scale(.12,.12)
      const pearl=i?'#777':k%2?'#b77761':'#b86a5a'
      p.fillStyle=pearl;p.strokeStyle=gold;p.lineWidth=.06
      const crane=new Path2D('M-.2 .1 C-.9 -.5 -1.7 -.5 -2.2 -.2 C-1.6 0 -1.3 .5 -.4 .5 Z M.2 .1 C.9 -.5 1.7 -.5 2.2 -.2 C1.6 0 1.3 .5 .4 .5 Z M-.35 .55 C-.2 .1 -.1 -.2 .1 -.6 C.2 -.95 .55 -.95 .85 -.8 L.35 -.68 C.3 -.3 .35 .2 .35 .55 C.2 1 -.2 1.1 -.3 1.5 Z')
      p.fill(crane);p.stroke(crane)
      p.fillStyle=i?'#444':'#c8242a';p.beginPath();p.arc(.3,-.86,.12,0,TAU);p.fill()
      p.strokeStyle=gold;p.beginPath();for(let t=0;t<9;t+=.3)p[t?'lineTo':'moveTo'](3+Math.cos(t)*(.7-t*.07),.2+Math.sin(t)*(.7-t*.07));p.stroke();p.restore()
    }
  })
  return {color:texture(c),data:texture(d,{srgb:false})}
}
