// Painted lettering for containers, walls and site markers. Drawn with canvas
// strokes at start-up and packed into a single atlas.
import * as THREE from '../../vendor/three.js'

const S=1024
const CELLS={
  haiyun:[0,0,512,128],nianhuo:[512,0,512,128],gongxi:[0,128,512,128],jiaozi:[512,128,512,128],
  hongbao:[0,256,512,128],office:[512,256,512,128],
  id0:[0,384,256,64],id1:[256,384,256,64],id2:[512,384,256,64],id3:[768,384,256,64],
  spec:[0,448,256,64],fragile:[256,448,256,64],fuse:[512,448,256,64],caution:[768,448,256,64],
  A:[0,512,256,256],B:[256,512,256,256],fu:[512,512,256,256],noFire:[768,512,256,256],
  hazard:[0,768,256,256],wanted:[256,768,256,256],left:[512,768,64,256],right:[576,768,64,256],arrow:[640,768,128,256],
  banner:[768,768,256,256]
}
const PAD=2
// UV rectangle with v measured from the top of the canvas.
export const sign=k=>{const [x,y,w,h]=CELLS[k];return [(x+PAD)/S,1-(y+PAD)/S,(x+w-PAD)/S,1-(y+h-PAD)/S]}
const SANS='900 %px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",system-ui,sans-serif'
const SERIF='900 %px "Songti SC","STKaiti","KaiTi","Noto Serif CJK SC",serif'

export function signTexture(){
  if(typeof document==='undefined')return null
  const cv=document.createElement('canvas');cv.width=cv.height=S
  const c=cv.getContext('2d');c.textBaseline='middle'
  const cell=(k,draw)=>{const [x,y,w,h]=CELLS[k];c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.translate(x,y);draw(w,h);c.restore()}
  const text=(t,x,y,size,color,{font=SANS,align='center',fit}={})=>{c.font=font.replace('%',size);c.textAlign=align;c.fillStyle=color;c.fillText(t,x,y,fit)}
  const line=(name,mark,cn,en,color)=>cell(name,(w,h)=>{
    c.strokeStyle=c.fillStyle=color;c.lineWidth=7;mark(62,h/2)
    text(cn,122,50,72,color,{align:'left',fit:w-140});text(en,124,104,26,color,{align:'left',fit:w-140})
  })
  const ring=(x,y,r)=>{c.beginPath();c.arc(x,y,r,0,7);c.stroke()}
  line('haiyun',(x,y)=>{ring(x,y,44);c.beginPath();for(let i=0;i<3;i++){const h=y-16+i*17;c.moveTo(x-28,h);c.quadraticCurveTo(x-14,h-13,x,h);c.quadraticCurveTo(x+14,h+13,x+28,h)}c.stroke()},'雨港海运','RAINPORT  OCEAN  LINE','#f3efe2')
  line('nianhuo',(x,y)=>{c.save();c.translate(x,y);c.rotate(Math.PI/4);c.strokeRect(-31,-31,62,62);c.restore();text('年',x,y+2,46,'#ffd98a')},'年货专线','NEW YEAR EXPRESS','#ffd98a')
  line('gongxi',(x,y)=>{ring(x,y,44);c.strokeRect(x-15,y-15,30,30)},'恭喜发财','GONG XI FREIGHT','#ffdf9c')
  line('jiaozi',(x,y)=>{c.beginPath();c.arc(x,y+14,43,Math.PI,0);c.quadraticCurveTo(x,y+36,x-43,y+14);c.stroke();for(let i=-2;i<3;i++){c.beginPath();c.moveTo(x+i*15,y-18+Math.abs(i)*7);c.lineTo(x+i*12,y-3+Math.abs(i)*4);c.stroke()}},'饺子冷链','DUMPLING REEFER  −18°C','#1d5f86')
  line('hongbao',(x,y)=>{c.strokeRect(x-30,y-42,60,84);c.beginPath();c.moveTo(x-30,y-40);c.lineTo(x,y-10);c.lineTo(x+30,y-40);c.stroke();c.beginPath();c.arc(x,y-6,9,0,7);c.fill()},'红包快运','RED PACKET LOGISTICS','#f6ead0')
  cell('office',(w,h)=>{c.fillStyle='#10181d';c.fillRect(0,0,w,h);text('雨 港 调 度 室',w/2,52,64,'#fff1d2',{fit:w-40});text('PORT CONTROL',w/2,103,26,'#ff9a5c')})
  ;['YGHU 260216 8','NHZX 888666 6','GXFC 180218 1','JZLL 071812 3'].forEach((t,i)=>cell('id'+i,w=>text(t,w/2,34,34,'#f1eee4',{fit:w-10})))
  cell('spec',()=>{for(const [i,t] of ['MAX GROSS  30,480 KG','TARE  2,250 KG','CU.CAP.  33.2 CU.M'].entries())text(t,8,12+i*20,17,'#ece8dc',{align:'left'})})
  cell('fragile',w=>{text('↑↑ 易碎',w/2-26,33,40,'#2a1a10');text('轻放',w-38,34,28,'#2a1a10')})
  cell('fuse',w=>text('FUSEPOINT',w/2,34,38,'#e9e4d5',{fit:w-10}))
  cell('caution',(w,h)=>{c.fillStyle='#e7a21c';c.fillRect(0,0,w,h);c.fillStyle='#15171a';for(let i=-1;i<5;i++){c.beginPath();c.moveTo(i*64,h);c.lineTo(i*64+32,h);c.lineTo(i*64+96,0);c.lineTo(i*64+64,0);c.fill()}})
  for(const k of ['A','B'])cell(k,w=>text(k,w/2,w/2+10,236,'#ffffff',{font:'900 %px "Arial Black","Helvetica Neue",Impact,system-ui,sans-serif'}))
  cell('fu',w=>{c.save();c.translate(w/2,w/2);c.rotate(Math.PI/4);c.fillStyle='#c4161c';c.fillRect(-86,-86,172,172);c.strokeStyle='#ffce6b';c.lineWidth=6;c.strokeRect(-76,-76,152,152);c.rotate(-Math.PI/4+Math.PI);text('福',0,6,124,'#ffd778',{font:SERIF});c.restore()})
  cell('noFire',(w,h)=>{c.fillStyle='#efe9da';c.fillRect(0,0,w,h);c.strokeStyle='#c4161c';c.lineWidth=15;ring(w/2,98,72);c.fillStyle='#1b1d20';for(let i=0;i<3;i++)c.fillRect(w/2-36+i*26,72,18,58);c.lineWidth=5;c.strokeStyle='#1b1d20';c.beginPath();c.moveTo(w/2-26,72);c.quadraticCurveTo(w/2+4,30,w/2+40,58);c.stroke();c.strokeStyle='#c4161c';c.lineWidth=15;c.beginPath();c.moveTo(w/2-51,47);c.lineTo(w/2+51,149);c.stroke();text('禁止燃放',w/2,205,48,'#c4161c');text('违者罚洗碗一年',w/2,240,20,'#1b1d20')})
  cell('hazard',(w)=>{c.save();c.translate(w/2,w/2);c.rotate(Math.PI/4);c.fillStyle='#e8772a';c.fillRect(-84,-84,168,168);c.strokeStyle='#17191b';c.lineWidth=5;c.strokeRect(-75,-75,150,150);c.restore();text('爆竹',w/2,w/2-8,50,'#17191b');text('1.4G',w/2,w/2+42,28,'#17191b')})
  cell('wanted',(w,h)=>{c.fillStyle='#e9dcbd';c.fillRect(6,6,w-12,h-12);text('悬 赏',w/2,40,50,'#8f1a14');c.fillStyle='#3a2c22';c.beginPath();c.arc(w/2,118,34,0,7);c.fill();c.fillRect(w/2-48,152,96,26);c.fillStyle='#e9dcbd';c.fillRect(w/2-28,108,56,12);text('偷吃腊肉的队友',w/2,202,26,'#2b1d16');text('赏瓜子三斤',w/2,232,22,'#8f1a14')})
  for(const [k,t] of [['left','枪声鞭声声声入耳'],['right','家事港事事事开心']])cell(k,(w,h)=>{c.fillStyle='#b8141a';c.fillRect(3,0,w-6,h);c.strokeStyle='#ffce6b';c.lineWidth=2;c.strokeRect(8,5,w-16,h-10);[...t].forEach((s,i)=>text(s,w/2,20+i*31,28,'#241109',{font:SERIF}))})
  cell('arrow',(w,h)=>{c.fillStyle='#ffffff';c.beginPath();c.moveTo(w/2,14);c.lineTo(w-12,96);c.lineTo(w/2+18,96);c.lineTo(w/2+18,h-14);c.lineTo(w/2-18,h-14);c.lineTo(w/2-18,96);c.lineTo(12,96);c.fill()})
  cell('banner',(w,h)=>{c.fillStyle='#b8141a';c.fillRect(0,0,w,h);for(const [i,t] of ['恭','贺','新','禧'].entries())text(t,64+(i%2)*128,66+(i>>1)*128,104,'#ffd778',{font:SERIF})})
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter
  return t
}
