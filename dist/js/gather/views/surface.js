// Hand-painted play surfaces. They are baked once at entry and rendered by
// the same sun, hemisphere, contact shadows and film curve as the village.
import * as THREE from '../../../vendor/three.js'
import {seeded} from '../../classic/sculpt.js'
import {SETS} from '../direction.js'

const SIZE=44,PI=Math.PI
function paintFloor(id,look,quality){
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d')
  const size=quality==='low'?768:quality==='medium'?1280:1792
  canvas.width=canvas.height=size
  c.translate(size/2,size/2);c.scale(size/SIZE,size/SIZE)
  const rng=seeded(724+id.charCodeAt(0)*31+id.length),base=look.base,trim=look.trim
  const box=(x,z,w,d,col,r=.04)=>{
    c.fillStyle=col;c.beginPath();c.roundRect(x-w/2,z-d/2,w,d,r);c.fill()
  }
  const line=(a,b,w,col)=>{
    c.beginPath();c.moveTo(...a);c.lineTo(...b)
    c.lineWidth=w;c.strokeStyle=col;c.stroke()
  }
  const loop=(x,z,w,h,thick,col,r=1)=>{
    c.beginPath();c.roundRect(x-w/2,z-h/2,w,h,r);c.strokeStyle=col;c.lineWidth=thick;c.stroke()
  }
  const circle=(x,z,r,lineWidth,col)=>{
    c.beginPath();c.arc(x,z,r,0,PI*2);c.strokeStyle=col;c.lineWidth=lineWidth;c.stroke()
  }
  const florets=(x,z,r,col)=>{
    c.save();c.translate(x,z)
    for(let i=0;i<5;i++){
      c.beginPath();c.ellipse(0,-r*.55,r*.27,r*.48,0,0,PI*2)
      c.lineWidth=.038;c.strokeStyle=col;c.stroke();c.rotate(PI*.4)
    }
    circle(0,0,r*.18,.05,col)
    c.restore()
  }
  c.fillStyle=base;c.fillRect(-24,-24,48,48)
  const wood=['stage','wood','rug','paper','yard'].includes(look.floor)
  const paving=['street','slate','courtyard','court','brook'].includes(look.floor)
  if(wood){
    // Split joints, pairs of brass nails, sparse knots and pooled varnish.
    for(let j=-18;j<=18;j++){
      const z=j*1.36
      for(let i=-6;i<=5;i++){
        const x=i*6.2+(j%2)*3.1
        box(x,z,6.2,1.36,'#31192d40')
        box(x,z,6.16,1.32,base)
        box(x,z,6.15,1.305,rng()<.5?'#ffd28611':'#31111714')
        line([x-3,z-.609],[x+3,z-.609],.025,'#fff2aa30')
        for(let j=0;j<4;j++){
          const t=z-.5+rng(),p=x-2.93+rng()*3
          c.beginPath();c.moveTo(p,t);c.bezierCurveTo(p+.45,t+rng()*.19,p+.86,t-.09,p+1.65,t)
          c.strokeStyle='#36102419';c.lineWidth=.012+.027*rng();c.stroke()
        }
        if(rng()<.33){
          circle(x+2.84,z-.42,.032,.052,'#e5bc8559');circle(x+2.84,z+.42,.026,.05,'#f7be8040')
        }
      }
    }
  }else if(paving){
    for(let j=-19;j<=19;j++)for(let i=-12;i<=12;i++){
      const w=look.floor==='street'?1.94:2.6,x=w*(i+(j%2)*.5),z=j*1.32
      box(x,z,w,1.32,'#1a253b4c')
      box(x,z,w-.045,1.278,base,.073)
      box(x,z,w-.053,1.254,rng()<.5?'#a8cdcf14':'#16133410',.076)
      line([x-w*.46,z-.58],[x+w*.455,z-.58],.032,'#f2e5bf24')
      if(rng()<.12){
        const xx=x+w*(rng()-.5)
        line([xx,z+.63],[xx+.207,z+.32],.025,'#201f2f3a')
        line([xx+.207,z+.32],[xx+.34,z+.28],.025,'#201f2f35')
      }
    }
  }else if(look.floor==='roof'){
    for(let i=0;i<18;i++)for(let j=-21;j<22;j++)for(const sign of [-1,1]){
      const x=sign*(.75*i+.38),z=j*1.13
      box(x,z,.752,1.135,'#2332496c',.09)
      box(x,z,.75,1.08,base,.145)
      box(x+sign*.29,z,.127,1.04,'#1420374a')
      box(x-sign*.212,z,.11,1.03,'#d3e7ec33')
      line([x+sign*.303,z-.5],[x+sign*.303,z+.49],.056,'#242a4437')
    }
  }else if(look.floor==='snow'||look.floor==='ice'){
    for(let i=0;i<450;i++){
      const x=rng()*40-20,z=rng()*40-20,r=.2+rng()*3
      const g=c.createRadialGradient(x,z,0,x,z,r)
      g.addColorStop(0,i%2?'#527ea92c':'#f3ffff45');g.addColorStop(1,'#ffffff00')
      box(x,z,r*2,r*2,g)
    }
    if(look.floor==='ice'){
      for(let i=0;i<560;i++){
        const x=rng()*12-6,z=rng()*18-9
        line([x,z],[x+.23*rng(),z+.26+rng()*2],.018,'#f6ffff49')
      }
    }
  }else if(look.floor==='meadow'){
    for(let i=0;i<7900;i++){
      const x=rng()*29-14,z=rng()*19-9
      line([x,z],[x+rng()*.13,z-.13],.042,i%3?'#24462b30':'#dced7e3a')
    }
  }
  if(look.floor==='rug'){
    box(0,0,17.5,12.5,'#31102a66',2.6)
    box(0,0,17.36,12.2,base,2.6)
    loop(0,0,17,11.9,.13,trim+'b0',2.5);loop(0,0,16.53,11.47,.037,trim+'a2',2.4)
    for(let i=-7;i<=7;i++)for(let j=-4;j<=4;j++){
      const x=i*1.05+(j%2)*.52,z=j*1.07
      line([x-.52,z+.54],[x,z],.018,'#e2dcc314')
      line([x+.52,z+.54],[x,z],.018,'#edd6b713')
    }
    for(const a of [-1,1])for(const b of [-1,1])florets(6.72*a,4.18*b,.756,trim+'5e')
    circle(0,0,3.62,.067,trim+'68');circle(0,0,3.4,.028,trim+'50')
    florets(0,0,3.13,trim+'33')
  }
  if(look.floor==='stage'){
    loop(0,0,17.95,12.3,.18,trim+'90',.4)
    loop(0,0,17.54,11.91,.037,trim+'ac',.39)
    for(let i=-8;i<=8;i+=2)florets(i,5.53,.29,trim+'94')
  }
  if(look.floor==='street'){
    for(const sign of [-1,1]){
      const x=sign*8.7
      line([x,-16],[x,16],.68,'#1722332b')
      line([x,-16],[x,16],.12,trim+'90')
      for(let j=-14;j<=14;j+=4)florets(x,j,.36,trim+'aa')
    }
  }
  if(id==='curling'){
    box(0,-.7,9.1,19.3,'#d0f3ff49')
    for(const x of [-4.55,4.55])line([x,-10.4],[x,9],.144,'#406682')
    line([0,-9.6],[0,7],.064,'#22588c85')
    for(const z of [5.66,3.8,-1.23,-5.4])line([-4.5,z],[4.5,z],.064,z===5.66?'#ae3234':'#38556d86')
    for(const [r,col] of [[3.25,'#2c638b'],[2.46,'#f5faf3'],[1.72,'#cc4841'],[.81,'#fff0d1']]){
      c.fillStyle=col;c.beginPath();c.arc(0,-5.4,r,0,PI*2);c.fill()
    }
    for(const sign of [-1,1])for(let i=-5;i<=5;i++)line([sign*4.61,i],[sign*4.84,i],.031,'#e3f8ff')
  }
  if(id==='volley'){
    for(const sign of [-1,1]){
      loop(4.64*sign,0,8.42,10.7,.095,'#eacb9f',.145)
      for(const z of [-4.93,4.93])line([.56*sign,z],[8.83*sign,z],.06,'#ddddd568')
      box(8*sign,0,1.32,10.48,sign>0?'#25b7cf44':'#ed492944')
    }
  }
  if(id==='minds'||id==='stalls'||id==='mime'){
    const z=id==='mime'?3.1:-.35
    for(const x of [-5.6,0,5.6]){
      box(x,z,4.95,4,'#2b223e17',.55)
      loop(x,z,4.95,4,.066,trim+'80',.55)
    }
  }
  if(id==='print'||id==='couplet'){
    const w=id==='print'?13.65:16.85
    box(0,0,w+.54,10.98,'#3e2035b7',.54)
    box(0,0,w+.34,10.84,'#c75d38',.49)
    box(0,0,w,10.42,id==='print'?'#e9d5ac':'#793d34',.39)
    loop(0,0,w+.11,10.5,.046,trim,.42)
  }
  if(id==='dragon'){
    for(let i=2;i<=9;i+=2){
      circle(0,0,i,.05,trim+'32')
      circle(0,0,i+.18,.026,trim+'23')
    }
    for(let j=0;j<16;j++)florets(6.78*Math.sin(j*PI/8),6.78*Math.cos(j*PI/8),.28,trim+'63')
    loop(0,0,20,13.6,.135,trim+'a0',1.5)
  }
  if(id==='album'){
    loop(0,0,19.25,11.44,.1,trim+'80',1.1)
    for(let k=0;k<8;k++)florets(-7.7+2.2*k,-5.3,.206,trim+'c4')
  }
  if(id==='ink')loop(0,0,18.12,13.48,.18,trim+'81',1.2)
  // Flecks only on the apron. No bright confetti in the central play area.
  if(look.floor!=='canal')for(let i=0;i<1330;i++){
    const x=rng()*36-18,y=rng()*26-13
    if(Math.abs(x)<8.5&&Math.abs(y)<6.7)continue
    c.save();c.translate(x,y);c.rotate(rng()*Math.PI)
    box(0,0,.04+rng()*.1,.05,i%4?'#c59f6273':'#c63c315d');c.restore()
  }
  const texture=new THREE.CanvasTexture(canvas)
  texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4
  return texture
}
export function surface(id,stage){
  const look=SETS[id],wet=look.floor==='canal'||look.floor==='brook'
  const geometry=new THREE.PlaneGeometry(SIZE,SIZE,id==='volley'?44:1,1)
  geometry.rotateX(-PI/2)
  if(id==='volley'){
    const p=geometry.attributes.position
    for(let i=0;i<p.count;i++)p.setY(i,1.05-Math.abs(p.getX(i))*.105)
    geometry.computeVertexNormals()
  }
  const map=paintFloor(id,look,stage.quality)
  const mat=new THREE.MeshStandardMaterial({map,roughness:wet?.33:look.floor==='ice'?.46:.85})
  const sec={value:0},offset={value:0}
  mat.onBeforeCompile=sh=>{
    sh.uniforms.time=sec;sh.uniforms.drift=offset;sh.uniforms.player={value:stage.focus}
    sh.vertexShader='varying vec3 worldP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nworldP=(modelMatrix*vec4(position,1.)).xyz;')
    sh.fragmentShader='uniform float time,drift;uniform vec3 player;varying vec3 worldP;\n'+sh.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 a=worldP.xz,flow=a-vec2(0.,drift);
      float local=exp(-dot(a-player.xz,a-player.xz)*.117);
      float window=1.-smoothstep(5.9,12.5,max(abs(a.y),abs(a.x)*.7));
      diffuseColor.rgb*=.77+.23*window+.09*local;
      totalEmissiveRadiance+=vec3(.067,.056,.041)*local;
      ${wet?`float water=${id==='lids'?'1.-smoothstep(.92,1.04,abs(a.x))':'1.'};
      float w=sin(flow.y*3.+sin(flow.x*1.4+time)+time*1.8)*.4+sin(flow.y*5.8+cos(flow.x*.78+time))*.6;
      vec3 sea=mix(vec3(.023,.103,.17),vec3(.04,.286,.331),.45+.39*w+.16*cos(flow.x*.97));
      sea+=vec3(.096,.19,.19)*smoothstep(.83,.99,w);
      diffuseColor.rgb=mix(diffuseColor.rgb,sea,water);`:''}
      ${id==='lamps'?`float wave=sin(a.y*3.7+sin(a.x*.8+time)+time*1.8)*.55+sin(a.y*7.2+cos(a.x+time))*.45;
      float band=1.-smoothstep(1.52,2.91,a.y+.14*cos(a.x));
      vec3 river=mix(vec3(.009,.044,.115),vec3(.021,.146,.203),.55+wave*.45);
      river+=vec3(.36,.186,.069)*smoothstep(.81,.95,wave);
      diffuseColor.rgb=mix(diffuseColor.rgb,river,band*drift);`:''}
      ${id==='bridge'?`diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.46,.57,.89),drift);`:''}
      ${id==='leaks'?`float waterLine=smoothstep(.15,.66,drift+sin(a.x*4.+time)*.072+cos(a.y*4.-time)*.083);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.073,.193,.236),waterLine*.63);`:''}
    `)
  }
  mat.customProgramCacheKey=()=>id==='volley'||id==='leaks'||id==='lids'||id==='bridge'||id==='lamps'?id:wet?'river':'village-floor'
  const mesh=new THREE.Mesh(geometry,mat)
  mesh.name='Village / '+look.floor;mesh.receiveShadow=true
  if(wet&&id!=='lids')mesh.position.y=id==='boat'?-.65:id==='lion'?-1.64:-.43
  if(id==='boat')mesh.position.z=-3
  return {mesh,sec,offset}
}
