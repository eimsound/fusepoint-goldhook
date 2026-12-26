import * as THREE from '../../../vendor/three.js'
export const FONT='"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",system-ui,sans-serif'
// A tiny set of reusable paint surfaces for original calligraphy, lantern
// shadows, rubbings and picture fragments. Never upload unchanged art.
export class Sheets{
  constructor(parent){this.parent=parent;this.slots=new Map()}
  begin(){for(const q of this.slots.values())q.mesh.visible=false}
  put(key,pos,width,height,signature,paint,{angle=-Math.PI/2,turn=0,roll=0,res=256,drop=true}={}){
    let q=this.slots.get(key)
    if(!q){
      const cv=document.createElement('canvas'),c=cv.getContext('2d')
      cv.width=res;cv.height=Math.max(32,Math.round(res*height/width))
      const map=new THREE.CanvasTexture(cv)
      map.colorSpace=THREE.SRGBColorSpace
      map.minFilter=map.magFilter=THREE.LinearFilter;map.generateMipmaps=false
      const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),
        new THREE.MeshBasicMaterial({map,toneMapped:false,side:THREE.DoubleSide,transparent:drop,alphaTest:.015,depthWrite:!drop}))
      mesh.material.forceSinglePass=true
      this.parent.add(mesh);mesh.renderOrder=3
      this.slots.set(key,q={mesh,cv,c})
    }
    const {cv,c,mesh}=q
    if(q.signature!==signature){
      q.signature=signature
      c.clearRect(0,0,cv.width,cv.height);c.save()
      c.lineJoin='round';c.lineCap='round'
      c.textAlign='center';c.textBaseline='middle'
      paint(c,cv.width,cv.height)
      c.restore();mesh.material.map.needsUpdate=true
    }
    mesh.visible=true;mesh.position.set(pos.x*(this.xScale||1),pos.y??.049,pos.z)
    if(/^(print|goal|char)/.test(key))width*=this.xScale||1
    mesh.scale.set(width,height,1);mesh.rotation.set(angle,turn,roll,'YXZ')
    return mesh
  }
  reset(){this.slots.clear()}
}

export const PALETTE=['#ef7051','#55c0c0','#ffce6d','#9ac653','#948bdb','#cf789d','#4da5d9','#fcac6d','#aacabf','#fcd9a2']
export function glyph(c,x,y,char,size,color='#281c2c',weight=850){
  // This helper also draws on the HUD and the comparison loupe. Those
  // contexts start with the browser's left-aligned alphabetic defaults.
  c.textAlign='center';c.textBaseline='middle'
  c.fillStyle=color;c.font=weight+' '+size+'px '+FONT;c.fillText(char,x,y+size*.045)
}
export function dot(c,x,y,r,ink){
  c.fillStyle=ink;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
}
export function oval(c,x,y,w,h,ink,r=0){
  c.fillStyle=ink;c.beginPath();c.ellipse(x,y,w,h,r,0,Math.PI*2);c.fill()
}
export function box(c,x,y,w,h,r,ink){
  c.fillStyle=ink;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
}
export function poly(c,points,col){
  c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p)
  c.closePath();c.fillStyle=col;c.fill()
}
export function stroke(c,points,col,w){
  c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p)
  c.strokeStyle=col;c.lineWidth=w;c.stroke()
}
export function motif(c,x,y,r,id){
  c.save();c.translate(x,y);c.scale(r/50,r/50)
  const k=Math.floor(id/2),flip=id%2===1,ink='#213141',gold='#f5b840',red='#d93f35',sea='#136373',cream='#fff3d1'
  const eye=(x,z)=>{dot(c,x,z,6,ink);dot(c,x-1.6,z-1.5,2,cream)}
  const petal=(x,z,r,col)=>{
    for(let j=0;j<5;j++){const a=j*1.256;dot(c,x+Math.cos(a)*r,z+Math.sin(a)*r,r*.76,col)}
    dot(c,x,z,r*.58,gold)
  }
  switch(k){
    case 0:
      poly(c,[[-18,0],[-51,-28],[-43,-1],[-51,26]],red)
      poly(c,[[-13,-12],[-16,-34],[13,-18]],gold)
      oval(c,6,0,39,25,red)
      oval(c,8,8,33,13,'#ff9462')
      for(let j=0;j<(flip?2:3);j++)oval(c,-14+j*11,-6,4.2,7,gold)
      eye(29,-5);stroke(c,[[34,9],[40,7]],ink,2.2)
      break
    case 1:
      oval(c,0,5,31,36,sea)
      box(c,-25,-28,50,54,20,'#f5b989')
      box(c,-27,-42,54,24,6,red);dot(c,0,-26,9,gold)
      for(const d of [-1,1]){
        eye(d*11,-3);stroke(c,[[d*6,-5],[d*18,-12]],ink,4)
        oval(c,d*8,15,11,4,ink,d*.33)
      }
      poly(c,[[-18,21],[0,42],[18,21]],ink)
      c.save();c.translate(flip?-33:33,20);c.rotate(flip?-.68:.68)
      poly(c,[[0,9],[-20,-17],[0,-26],[20,-17]],gold);stroke(c,[[0,18],[0,-21]],red,4);c.restore()
      break
    case 2:
      stroke(c,[[0,24],[0,47]],gold,6)
      oval(c,0,0,39,33,red)
      for(const d of [-1,1]){
        box(c,-16,d*34-4,32,8,2,ink)
        oval(c,d*13,0,10,30,'#fc7143')
      }
      dot(c,0,0,18,gold);glyph(c,0,0,flip?'寿':'福',26,red)
      break
    case 3:
      for(const d of [-1,1])oval(c,d*16,21,29,13,sea,d*-.35)
      oval(c,0,2,31,32,'#ec6657')
      poly(c,[[-24,-14],[flip?-18:18,-44],[25,-14]],'#ec6657')
      oval(c,-13,2,12,16,'#ffa179')
      break
    case 4:
      c.save();c.rotate(flip?-.35:.35)
      for(let j=-4;j<=4;j++){
        const a=j*.245
        c.save();c.translate(0,31);c.rotate(a)
        poly(c,[[0,0],[13,-62],[0,-68],[-13,-62]],j%2?red:gold)
        stroke(c,[[0,0],[0,-47]],ink,1.8);c.restore()
      }
      dot(c,0,31,5,sea);c.restore()
      break
    case 5:
      poly(c,[[-11,3],[-50,28],[-26,24]],ink)
      oval(c,0,3,29,22,sea,-.47);oval(c,7,10,18,11,cream)
      dot(c,21,-16,17,ink);dot(c,27,-19,3,cream)
      poly(c,[[35,-19],[50,-16],[35,-11]],gold)
      oval(c,-11,-5,26,9,ink,flip?.7:-.63)
      break
    case 6:
      dot(c,0,0,38,'#ad5c23');dot(c,0,0,34,gold);dot(c,0,0,28,'#da802b')
      box(c,-11,-11,22,22,2,ink)
      for(let i=0;i<(flip?3:4);i++){const a=i*Math.PI/2;dot(c,21*Math.cos(a),21*Math.sin(a),5,cream)}
      break
    case 7:
      for(const d of [-1,1]){
        const r=flip&&d>0?.8:d*.22
        oval(c,17*d,-21,11.6,27.6,sea,r);oval(c,17*d,-21,10,26,cream,r);oval(c,17*d,-21,5,18,'#f18b82',r)
      }
      oval(c,0,11,33.9,26.9,sea);oval(c,0,11,32,25,cream)
      for(const d of [-1,1])eye(d*13,11)
      dot(c,0,19,4,red)
      break
    case 8:
      poly(c,[[0,-48],[48,0],[0,48],[-48,0]],red)
      glyph(c,0,0,flip?'褔':'福',47,cream,900)
      break
    default:petal(0,0,26,red)
  }
  c.restore()
}
