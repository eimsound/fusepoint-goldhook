// Everything that never moves: houses, stalls, gates, walls, trees and hills.
// Playable pieces are built from the same solids the rules collide with.
import * as THREE from '../../../../vendor/three.js'
import {model,facade} from '../../../kit/town.js'
import {Builder,CUT,SPAN,bake,hash,makeSurfaces,noise} from './surface.js'
const {smoothstep}=THREE.MathUtils
const {PlaneGeometry:Plane}=THREE
const HALF=Math.PI/2

// ---- painted words ---------------------------------------------------------------
const SHOPS={fish:'大鲤鱼',bun:'热馒头',orange:'砂糖橘',duck:'挂炉烤鸭',sausage:'自家腊肠',wine:'老白干',cabbage:'大白菜',gift:'点心匣子'}
const COUPLETS=['年货顶在头顶上','笑声传到村口外','抢来鱼肉满桌香','撞飞亲戚不记仇','红包塞满大棉袄','白菜堆成小山包']
const FONT='"STKaiti","KaiTi","Kaiti SC","Noto Serif SC","Songti SC","Microsoft YaHei",serif'
function atlas(){
  const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d'),at={}
  g.textAlign='center';g.textBaseline='middle'
  const plate=(name,x,y,w,h,fill,edge)=>{
    g.fillStyle=fill;g.fillRect(x,y,w,h);g.strokeStyle=edge;g.lineWidth=Math.min(w,h)*.045;g.strokeRect(x+g.lineWidth,y+g.lineWidth,w-g.lineWidth*2,h-g.lineWidth*2)
    for(let i=0;i<60;i++){g.fillStyle=i%2?'#0000000d':'#ffffff0d';g.fillRect(x+hash(i,x)*w,y,1+hash(i,3)*3,h)}
    at[name]=[x/1024,1-(y+h)/1024,w/1024,h/1024]
  }
  COUPLETS.forEach((t,i)=>{
    const x=i*88;plate('c'+i,x,0,80,560,'#b5191b','#e9b949');g.fillStyle='#ffdf8a';g.font='900 66px '+FONT
    ;[...t].forEach((k,j)=>g.fillText(k,x+40,48+j*77))
  })
  Object.entries(SHOPS).forEach(([k,t],i)=>{
    const x=540+(i%2)*242,y=Math.floor(i/2)*112;plate(k,x,y,234,104,i%3?'#5b2412':'#7c1517','#e2ab45');g.fillStyle='#ffe3a0';g.font=`900 ${t.length>3?50:62}px `+FONT;g.fillText(t,x+117,y+55)
  })
  plate('gate',0,580,520,130,'#611014','#f0c150');g.fillStyle='#ffd873';g.font='900 100px '+FONT;g.fillText('年 货 大 集',260,648)
  plate('last',0,730,520,110,'#b5191b','#fff0c0');g.fillStyle='#fff3cf';g.font='900 78px '+FONT;g.fillText('末 班 车',260,788)
  plate('top',540,460,300,84,'#b5191b','#e9b949');g.fillStyle='#ffdf8a';g.font='900 58px '+FONT;g.fillText('抢就完了',690,504)
  plate('fu',540,560,220,220,'#c21d1c','#f0c150');g.fillStyle='#ffd873';g.font='900 170px '+FONT;g.fillText('福',650,678)
  plate('granny',540,800,440,110,'#611014','#f0c150');g.fillStyle='#ffd873';g.font='900 74px '+FONT;g.fillText('姥 姥 家',760,858)
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4
  return {at,map}
}
function sign(b,at,name,w,h,x,y,z,o){
  const g=new Plane(w,h),[u,v,du,dv]=at[name],uv=g.attributes.uv
  for(let i=0;i<4;i++)uv.setXY(i,u+uv.getX(i)*du,v+uv.getY(i)*dv)
  b.add('sign',g,'#fff',x,y,z,o)
}

// ---- roofs and snow --------------------------------------------------------------
function sheet(nx,nz,at,slope){
  const p=[],index=[],s=[]
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){p.push(...at(i/nx,j/nz));if(slope)s.push(slope(j/nz))}
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,c=a+nx+1;index.push(a,c,a+1,a+1,c,c+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3))
  if(slope)g.setAttribute('slope',new THREE.Float32BufferAttribute(s,1))
  g.setIndex(index);g.computeVertexNormals();return g
}
// Hide each awning together with its sign and dangling lamps. Keep the posts,
// counter, loot and actual rooftop when a runner climbs onto it. Evaluate once
// per building so the two sign faces cannot leave a diagonal seam in the sky.
export function canopy(x,z,rx,rz,base,roof){
  const hood={cut:false}
  hood.update=(me,eye)=>{
    if(me.w<.5||me.y-1.5>=roof-.04){hood.cut=false;return}
    const pad=hood.cut?.48:.26
    const dx=eye.x-me.x||1e-8,dz=eye.z-me.z||1e-8
    const ax=(x-rx-pad-me.x)/dx,bx=(x+rx+pad-me.x)/dx
    const az=(z-rz-pad-me.z)/dz,bz=(z+rz+pad-me.z)/dz
    const from=Math.max(0,Math.min(ax,bx),Math.min(az,bz)),to=Math.min(1,Math.max(ax,bx),Math.max(az,bz))
    hood.cut=to>=from&&Math.max(me.y+1.86,me.y+(eye.y-me.y)*to+.5)>base
  }
  hood.select=(source,full)=>{
    const p=source.attributes.position,idx=source.index.array,lower=[]
    for(let i=0;i<idx.length;i+=3){
      if(Math.min(p.getY(idx[i]),p.getY(idx[i+1]),p.getY(idx[i+2]))<base)lower.push(full[i],full[i+1],full[i+2])
    }
    const open=lower.length?new full.constructor(lower):null
    return ()=>hood.cut?open:full
  }
  return hood
}
export function village(level,quality,clip){
  const b=new Builder(),{at,map}=atlas(),hw=level.w/2,hd=level.d/2,lights=[],lanterns=[],covers=[],hoods=[],smokes=[],steam=[],strings=[]
  const lamp=(x,y,z,s=.62,hood)=>{covers.push(hood);lanterns.push([x,y,z,s]);lights.push([x,z,3.1,.34*Math.max(.35,1-(y-2)*.13)])}
  const string=(p,q,n,sag=.7)=>{
    const pts=[];for(let i=0;i<=n*2;i++){const t=i/(n*2);pts.push(new THREE.Vector3(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t-sag*4*t*(1-t),p[2]+(q[2]-p[2])*t))}
    strings.push(pts);for(let i=1;i<n*2;i+=2)lamp(pts[i].x,pts[i].y-.36,pts[i].z)
  }
  // Playable pieces.
  for(const [i,[x,z]] of level.houses.entries()){
    b.add('festival',model('courtyard'),null,x,0,z,{ry:x<0?0:Math.PI})
    const f=x<0?1:-1;for(const s of [-1,1])lamp(x+s*2.2,2.2,z+f*2.45,.7)
    lights.push([x,z+f*3,4,.55],[x-2.6,z,3,.4],[x+2.6,z,3,.4]);smokes.push([x+1.4,4.6,z-.6*f,.8])
  }
  for(const [i,o] of level.stalls.entries()){
    const [x,z,s,kind]=o,hood=canopy(x,z,1.75,1.2,1.45,2.45);hoods.push(hood)
    b.at(x,0,z,s>0?0:Math.PI,()=>{
      b.add('festival',model(i%2?'indigo':'vermilion'),null,0,0,0,{select:hood.select})
      sign(b,at,kind,1.9,.62,0,1.86,1.19,{select:hood.select})
    })
    lights.push([x,z+s*.6,2.9,.75]);lamp(x-1.45*s,1.95,z+s*1.12,.42,hood);lamp(x+1.45*s,1.95,z+s*1.12,.42,hood)
    if(kind==='bun'||kind==='duck')steam.push([x,1.3,z,.8])
  }
  for(const x of level.gates){
    const hood=canopy(x,0,.73,4.39,3.14,4.5);hoods.push(hood)
    b.add('festival',model('gate'),null,x,0,0,{ry:HALF,select:hood.select})
    for(const s of [-1,1])sign(b,at,'gate',3.3,.82,x+s*.301,3.62,0,{ry:s*HALF,select:hood.select})
    for(const z of [-2,2]){lamp(x+.5,3,z,.8,hood);lamp(x-.5,3,z,.8,hood)}}
  for(const [i,o] of level.solids.entries())if(o.kind==='crate')b.add('festival',model('crate'),null,o.x,o.y||0,o.z,{s:[o.w,o.h,o.d]})
  for(const [x,z] of level.fires){b.add('festival',model('pit'),null,x,0,z);lights.push([x,z,4.6,1.7]);smokes.push([x,1.4,z,1])}

  // The ring of homes around the square.
  const homes=level.homes,wide=homes.length>4,spots=[]
  for(const s of [-1,1])for(const x of wide?[-18.4,-10,0,10,18.4]:[-14,-7,0,7,14])spots.push([x,s*(hd+2.7),s<0?0:Math.PI])
  for(const s of [-1,1])for(const z of [-6.5,6.5])spots.push([s*(hw+2.7),z,-s*HALF])
  for(const s of [-1,1])for(const z of [-13.2,13.2])if(wide)spots.push([s*(hw+4.6),z,-s*HALF])
  for(const [i,[x,z,ry]] of spots.entries()){
    const mama=x===0&&z<0,w=wide?6.6:6,h=mama?6:2.8+hash(i,2)*.5
    if(mama){
      b.add('festival',model('balcony'),null,x,0,z,{ry,s:[1.29,1,.92]})
      sign(b,at,'granny',2.4,.6,0,5.72,z+1.77)
    }else b.add('festival',model(i%3?'home':'inn'),null,x,0,z,{ry,s:[w/6.4,h/2.85,1]})
    const c=Math.sin(ry),n=Math.cos(ry),out=(u,v)=>[x+n*u+c*v,z-c*u+n*v]
    if(mama){for(const u of [-2,2])lamp(...[u,5.35,z+2.6],.95);lights.push([0,z+3.4,5,.8]);steam.push([1.7,3.6,z+2.3,.8])}
    else{for(const u of [-1.6,1.6]){const [lx,lz]=out(u,2.2);lamp(lx,2.3,lz,.66)}const [lx,lz]=out(0,3);lights.push([lx,lz,3.8,.6]);const [sx,sz]=out(w*.3,-.7);smokes.push([sx,h+2.4,sz,.7])}
  }
  // Quieter second row, only seen over the first.
  for(let i=0;i<18;i++){
    const a=i/18*6.283+.17,rx=hw+15+hash(i,8)*4,rz=hd+14+hash(i,9)*4,x=Math.cos(a)*rx,z=Math.sin(a)*rz;if(Math.abs(z)<6)continue
    b.add('outer',model('inn'),null,x,0,z,{ry:Math.atan2(-x,-z)+(hash(i)-.5)*.5,s:[1+hash(i,4)*.35,1.05,1.1]})
    if(i%3===0)smokes.push([x,5.6,z,1.1])
  }
  // Courtyard wall with doorways, open where the street comes in.
  const wall=(x,z,w,d)=>b.add('festival',model('garden'),null,x,0,z,{ry:w>d?0:HALF,s:[Math.max(w,d)/4,1,1]})
  for(const s of [-1,1]){
    const doors=spots.filter(o=>Math.sign(o[1])===s&&Math.abs(o[2]%Math.PI)<.01).map(o=>o[0]).sort((p,q)=>p-q)
    let from=-hw-.4;for(const x of [...doors.filter(x=>Math.abs(x)<hw-1),hw+.4+1.3]){const to=x-1.3;if(to-from>.5)wall((from+to)/2,s*(hd+.45),to-from,.4);from=x+1.3}
    for(const q of [-1,1]){wall(s*(hw+.45),q*3.65,.4,.9);wall(s*(hw+.45),q*(hd+7.9)/2,.4,hd-7.9+.3);b.add('festival',model('post'),null,s*(hw+.45),0,q*3.1);lamp(s*(hw+.45),3.1,q*2.75,.9)}
  }
  // Lantern lines. High enough that the camera travels below them.
  for(const z of [-3.6,3.6]){string([-7.2,5.5,z],[7.2,5.5,z],7,.55);for(const s of [-1,1])string([s*7.2,5.5,z],[s*(hw+.5),5.3,z*1.05],Math.round((hw-6)/2.2),.5)}
  for(const s of [-1,1])for(const x of [-7.2,7.2]){b.add('festival',model('post'),null,x,4.3,s*3.6,{s:[.62,.389,.62]});string([x,5.6,s*3.6],[0,6,s*(hd+.6)],6,.8)}
  for(const pts of strings)b.add('paint',new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),pts.length,.016,3),'#2a1a14')
  for(const [x,z,i] of [[-hw-1.6,-hd-.8,1],[hw+1.4,hd+1,2],[hw+2,-hd-1,3],[-hw-1.8,hd+1.2,4]])b.add('festival',model('persimmon'),null,x,0,z,{ry:i*1.6})
  b.add('festival',model('snowman'),null,wide?-14:-11.4,0,-hd+.9,{ry:.5})
  b.add('festival',model('snowman'),null,wide?14.4:11,0,hd-.9,{ry:3.6})
  // Hills with pines, then the ground itself with banks outside the wall.
  for(const [r,h,seed] of [[58,9,1],[84,19,5]])b.add('hill',sheet(64,4,(u,t)=>{const a=-u*6.2832,k=Math.sin(t*Math.PI*.5);return [Math.cos(a)*(r+t*16),-1+k*h*(.35+noise(Math.cos(a)*2.4+seed,Math.sin(a)*2.4+seed)*.9+noise(Math.cos(a)*9,Math.sin(a)*9+seed)*.22),Math.sin(a)*(r+t*16)]}),'#7f93bd')
  for(let i=0;i<70;i++){const a=hash(i,1)*6.283,r=50+hash(i,2)*9,s=1.4+hash(i,3)*1.8;b.add('hill',model('pine'),null,Math.cos(a)*r,0,Math.sin(a)*r,{s:[s*.77,s*.79,s*.77],ry:a})}
  b.add('ground',sheet(48,48,(u,v)=>{
    const x=(u-.5)*124,z=(v-.5)*124,e=Math.max(Math.abs(x)-hw-1.2,Math.abs(z)-hd-1.2,0),road=smoothstep(Math.abs(z),3.4,6.5)
    return [x,e>0?Math.min(1,e*.4)*(.12+noise(x*.35,z*.35)*.55)*(Math.abs(x)>hw?road:1):0,z]
  }),'#fff')

  const paths=[[-60,0,60,0,3.1],[0,-7.6,0,7.6,2.4]]
  for(const [x,z] of level.houses)paths.push([x,z+(z<0?2.8:-2.8),x*.45,0,2])
  for(const [x,z] of level.fires)paths.push([x,z,x,z,3.3])
  for(const o of homes)paths.push([o.tx,o.tz,o.x,o.z,1.9,.62],[o.x,o.z,Math.abs(o.z)>10?o.x*.6:o.x*.72,Math.abs(o.z)>10?o.z*.62:0,1.2,.6])
  for(const [x,z,s] of level.stalls)paths.push([x-1.3,z+s*1.5,x+1.3,z+s*1.5,1.5,.7])
  for(const o of homes){
    lights.push([o.tx,o.tz,2.6,.6])
    // A table laid for dinner, waiting for something to put on it.
    b.at(o.tx,0,o.tz,Math.atan2(o.x-o.tx,o.z-o.tz),()=>{
      sign(b,at,'fu',.44,.44,0,.5,.72,{rz:HALF/2})
      for(const s of [-1,1]){
        b.add('festival',model('porcelain'),null,s*1.12,.85,.36)
        b.add('festival',model('wax'),null,s*1.2,.85,-.4)
        b.add('festival',model('stool'),null,s*1.75,0,.2,{ry:.3*s})
      }
    })
  }
  const lit=bake(lights,paths,level.solids.filter(o=>o.y<.1&&o.kind!=='tri'&&o.kind!=='bench')),surf=makeSurfaces(lit),{make}=surf,vc={vertexColors:true,color:'#fff'}
  const buildings=facade()
  const signs=new THREE.MeshStandardMaterial({map,roughness:.6,emissiveMap:map,emissive:'#ffb074',emissiveIntensity:.42})
  clip?.draw.push((_,camera)=>{
    for(const hood of hoods)hood.update(surf.shared.uMe.value,camera.position)
  })
  // Town facades originate in an unlit swatch atlas. Bake a cool sky fill,
  // warm spill and ground contact per vertex, without lighting every fragment.
  buildings.onBeforeCompile=sh=>{
    sh.uniforms.uLit=surf.shared.uLit;sh.uniforms.uMe=surf.shared.uMe
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform sampler2D uLit;attribute float aCut;varying float vCut;varying vec3 houseLight,vW;')
      .replace('#include <project_vertex>',`#include <project_vertex>
        vCut=aCut;vW=(modelMatrix*vec4(transformed,1.)).xyz;
        vec3 n=normalize(mat3(modelMatrix)*normal);
        vec3 pool=texture2D(uLit,vW.xz/${SPAN}.+.5).rgb;
        float key=max(0.,dot(n,vec3(-.63,.69,-.35)));
        float open=.64+.36*smoothstep(.0,.92,vW.y);
        float lantern=pool.r*smoothstep(.1,1.2,vW.y)*(1.-smoothstep(2.5,4.3,vW.y));
        houseLight=(vec3(.63,.72,.87)+vec3(.38,.41,.47)*key+vec3(.82,.325,.081)*lantern)*open;`)
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vCut;varying vec3 houseLight,vW;'+CUT)
      .replace('#include <clipping_planes_fragment>','if(vCut>.5&&cutaway(vW,0.)<.54)discard;')
      .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=houseLight;')
  }
  const look={
    festival:buildings,outer:buildings,
    wood:make('wood',{...vc,snow:.12}),plank:make('wood',vc,'plank'),brick:make('brick',{...vc,snow:.5},'brick'),stone:make('stone',{...vc,snow:.55}),
    tile:make('tile',{...vc},'tile'),snow:make('snow',{color:'#f2f7ff'},'snow'),hill:make('snow',{...vc},'none'),ground:make(new THREE.MeshStandardMaterial({roughness:.85}),{},'ground'),
    lacquer:make('lacquer',{...vc,wear:'#2b0a0a',amount:.3,snow:.25}),cloth:make('cloth',{...vc,wear:'#3d1714',double:true,scale:5,amount:.14,bump:.05},'cloth'),gold:make('gold'),paint:make('plaster',{...vc,rough:.55,amount:.12}),
    ember:new THREE.MeshBasicMaterial({color:new THREE.Color('#ff5a14').multiplyScalar(3)}),sign:signs
  }
  const root=new THREE.Group(),cast=new Set(['festival','wood','plank','brick','tile','lacquer','cloth'])
  for(const [key,list] of b.map){
    const m=new THREE.Mesh(b.merge(key),look[key]);m.name=key;m.castShadow=cast.has(key);m.matrixAutoUpdate=false;m.receiveShadow=!['hill','outer','window','ember'].includes(key);root.add(m)
    clip?.geometry(m,list,m.castShadow?3:.5,b.selectors)
  }
  return {root,surf,lit,map,signAt:at,lanterns,covers,smokes,steam,owned:[look.ember,buildings,signs,map]}
}
export {SPAN}
