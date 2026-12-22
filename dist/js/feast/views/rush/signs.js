// Station signage. All lettering is painted once into a single canvas atlas.
import * as THREE from '../../../../vendor/three.js'
const FONT='"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif'
const BOARDS={
  arch:['虎头村站　回家的都进来','#ffd37a','plate'],belts:['安检　人和箱子都要过','#ffb347','led'],bowl:['火锅站台　小心筷子','#ff8a5c','led'],
  tiles:['此处地砖　年久失修','#ffcf4a','led'],road:['大路　慢但是稳','#8dffb0','led'],cut:['近道　摔了不赔','#ff7a6a','led'],
  gates:['检票口　逃票请跳高','#8fe6ff','led'],jump:['前方起飞　系好秋裤','#ffcf4a','led'],goal:['汤圆足球　踢进碗里','#ffd9ec','led'],
  hill:['汤圆下山　专压懒人','#ff9ec4','led'],roofs:['踩着车顶过马路','#8dffb0','led'],last:['最后冲刺　箱子别丢','#ffcf4a','led'],
  train:['K888 次　开往老家','#ffe08a','plate'],back:['回头是岸　不如上车','#ffb347','led'],buns:['热包子　五块三个','#fff1cf','cloth'],score:['进碗加三十','#fff1cf','cloth']
}
const COLUMNS=['一路平安','欢迎回家','平安到站','恭喜发财']
const W=2048,H=1536,ROW=128
let atlas=null
function paint(){
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H
  const c=canvas.getContext('2d'),cells={};c.textAlign='center';c.textBaseline='middle'
  Object.entries(BOARDS).forEach(([key,[text,color,look]],i)=>{
    const x=(i%2)*W/2,y=Math.floor(i/2)*ROW,w=W/2
    c.fillStyle=look==='led'?'#090604':look==='plate'?'#8c1512':'#a5231c';c.fillRect(x,y,w,ROW)
    c.font=`900 76px ${FONT}`;c.shadowColor=look==='led'?color:'#3a0605';c.shadowBlur=look==='led'?12:6;c.fillStyle=color
    c.fillText(text,x+w/2,y+ROW/2+4,w-60);c.shadowBlur=0
    if(look==='led'){c.fillStyle='#0906047a';for(let k=0;k<w;k+=5)c.fillRect(x+k,y,1.4,ROW);for(let k=0;k<ROW;k+=5)c.fillRect(x,y+k,w,1.4)}
    else{c.strokeStyle='#ffcf6a';c.lineWidth=6;c.strokeRect(x+9,y+9,w-18,ROW-18)}
    cells[key]=[x/W,1-(y+ROW)/H,(x+w)/W,1-y/H]
  })
  COLUMNS.forEach((text,i)=>{
    const x=i*140,y=1024;c.fillStyle='#a81b17';c.fillRect(x,y,128,512);c.strokeStyle='#f0b84c';c.lineWidth=7;c.strokeRect(x+8,y+8,112,496)
    c.font=`900 92px ${FONT}`;c.fillStyle='#ffd874';[...text].forEach((g,k)=>c.fillText(g,x+64,y+72+k*122))
    cells['col'+i]=[x/W,1-(y+512)/H,(x+128)/W,1-y/H]
  })
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4
  return {map,cells}
}
export class Signs{
  constructor(){atlas=paint();this.list=[]}
  put(key,w,h,at){
    const g=new THREE.PlaneGeometry(w,h),[a,b,c,d]=atlas.cells[key],uv=g.attributes.uv
    for(let i=0;i<4;i++)uv.setXY(i,uv.getX(i)?c:a,uv.getY(i)?d:b)
    g.rotateY(at.ry||0);g.translate(at.x,at.y,at.z);this.list.push(g)
  }
  build(root){
    const g=THREE.BufferGeometryUtils.mergeGeometries(this.list);this.list.forEach(q=>q.dispose())
    const m=new THREE.MeshBasicMaterial({map:atlas.map,color:new THREE.Color(1.05,1.05,1.05)}),o=new THREE.Mesh(g,m);root.add(o);return o
  }
}
// The board over the last train counts down with the match clock.
export class Clock{
  constructor(root,w,h,at){
    this.canvas=document.createElement('canvas');this.canvas.width=512;this.canvas.height=128
    this.map=new THREE.CanvasTexture(this.canvas);this.map.colorSpace=THREE.SRGBColorSpace
    const o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:this.map,color:new THREE.Color(1.1,1.1,1.1)}))
    o.position.set(at.x,at.y,at.z);root.add(o);this.mesh=o
  }
  show(text,hot){
    if(text===this.text)return
    this.text=text;const c=this.canvas.getContext('2d');c.fillStyle='#080504';c.fillRect(0,0,512,128)
    c.textAlign='center';c.textBaseline='middle';c.font=`900 74px ${FONT}`;c.fillStyle=c.shadowColor=hot?'#ff4a38':'#ffb63f';c.shadowBlur=18
    c.fillText(text,256,68,480);c.shadowBlur=0;c.fillStyle='#08050480'
    for(let k=0;k<512;k+=5)c.fillRect(k,0,1.4,128);for(let k=0;k<128;k+=5)c.fillRect(0,k,512,1.4)
    this.map.needsUpdate=true
  }
}
// Comic captions that pop out of whatever just happened.
export class Shouts{
  constructor(root){this.root=root;this.live=[]}
  add(text,x,y,z,color='#ffe27a',scale=1){
    // Two hits in the same moment read as one shout, not a stack of copies.
    if(this.live.some(q=>q.text===text&&q.t<.6&&Math.hypot(q.o.position.x-x,q.o.position.z-z)<4))return
    if(this.live.length>7)this.drop(this.live.shift())
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128
    const c=canvas.getContext('2d');c.textAlign='center';c.textBaseline='middle';c.font=`900 70px ${FONT}`;c.lineJoin='round'
    c.lineWidth=16;c.strokeStyle='#2a0808';c.strokeText(text,256,66,490);c.fillStyle=color;c.fillText(text,256,66,490)
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace
    const o=new THREE.Sprite(new THREE.SpriteMaterial({map,transparent:true,depthTest:false,fog:false}))
    o.position.set(x,y,z);o.renderOrder=20;this.root.add(o);this.live.push({o,t:0,scale,text})
  }
  drop(q){q.o.material.map.dispose();q.o.material.dispose();q.o.removeFromParent()}
  update(dt){
    this.live=this.live.filter(q=>{
      q.t+=dt;if(q.t>1.15){this.drop(q);return false}
      const k=Math.min(1,q.t*7),pop=(1+Math.sin(Math.min(1,k)*Math.PI)*.35)*k*q.scale
      q.o.scale.set(3.4*pop,.85*pop,1);q.o.position.y+=dt*(1.6-q.t);q.o.material.opacity=Math.min(1,(1.15-q.t)*4);return true
    })
  }
  dispose(){this.live.forEach(q=>this.drop(q));this.live=[]}
}
