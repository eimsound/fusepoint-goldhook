// Hand-painted play surfaces. They are baked once at entry and rendered by
// the same sun, hemisphere, contact shadows and film curve as the village.
import * as THREE from '../../../vendor/three.js'
import {seeded} from '../../classic/sculpt.js'
import {KIT} from '../../kit/materials.js'
import {LIDS} from '../games/lids.js'
import {SETS} from '../direction.js'
import {ROOF,roofHeight} from '../games/volley.js'

const SIZE=44,PI=Math.PI
function paintFloor(id,look,quality,back){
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
  if(look.floor==='brook'){
    for(const sign of [-1,1]){
      const bank=sign*(LIDS[1][0]+.05)
      box(bank,0,.27,SIZE,'#243e50')
      box(bank+sign*.075,0,.067,SIZE,'#ffe9bb91')
      for(let i=-20;i<21;i++)box(bank,i*1.32,.26,.048,'#141a29')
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
    if(!['minds','stalls'].includes(id)){
      circle(0,0,3.62,.067,trim+'68');circle(0,0,3.4,.028,trim+'50')
      florets(0,0,3.13,trim+'33')
    }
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
      box((ROOF.save+ROOF.edge)*.5*sign,0,ROOF.edge-ROOF.save,2*ROOF.z,sign>0?'#25b7cf44':'#ed492944')
    }
  }
  // Answer areas are drawn from each rule's real footprint. A second
  // permanent border would suggest a different selectable region.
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
  bakeLight(c,id,look,back)
  const texture=new THREE.CanvasTexture(canvas)
  texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4
  return texture
}

// Bake the penumbra of the scenery from the actual placed meshes. This
// keeps a soft contact in low quality and leaves live shadow maps for play.
function bakeLight(c,id,look,back){
  const glass=look.floor==='ice'||look.floor==='snow',cloth=look.floor==='rug'
  const night=['moon','opera','rain'].includes(look.sky)
  const pool=(x,z,w,h,color,edge,rotation=0)=>{
    c.save();c.translate(x,z);c.rotate(rotation);c.scale(w,h)
    const g=c.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,color);g.addColorStop(1,edge)
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
  }
  // A diffuse strip of skylight through a hall or a slow roll-off from
  // the centre of an outdoor rink. No extra lines in the playable area.
  const long=id==='snowball'||id==='curling',center=id==='carry'?5:0
  c.fillStyle=glass?'#1a407926':night?'#07112739':'#0a18322d'
  c.fillRect(-22,-22,44,44)
  pool(center,-.4,long?10:14,long?24:11,glass?'#f0faff4f':cloth?'#b2e0d327':'#ffe4ad28','#ffefbe00')
  if(glass){
    for(let j=-3;j<=3;j++)pool(-2+j*1.57,-3,1.04,16,'#dffaff1b','#dffaff00',.49)
  }else if(look.floor==='paper'||look.floor==='wood'||look.floor==='stage'){
    // Reflections across the grain, broken up at each board joint.
    const shine=c.createLinearGradient(-8,0,8,0)
    for(const [u,a] of [[0,'00'],[.14,'20'],[.37,'00'],[.63,'00'],[.86,'20'],[1,'00']])shine.addColorStop(u,'#ffc279'+a)
    c.fillStyle=shine
    for(let i=-7;i<=7;i++)c.fillRect(-8,i*1.36-.627,16,1.24)
  }
  if(!back)return
  const bounds=new THREE.Box3(),span=new THREE.Vector3(),mid=new THREE.Vector3()
  const light=look.mood.sunAt[0]/24
  for(const [name,{list}] of back.rows){
    if(name==='halo'||name==='shade'||name==='p/festoon')continue
    for(const m of list){
      bounds.setFromObject(m);bounds.getCenter(mid);bounds.getSize(span)
      if(bounds.min.y>.6||Math.abs(mid.x)>18||Math.abs(mid.z)>19)continue
      const w=Math.max(.32,span.x*.8+.44),h=Math.max(.32,span.z*.8+.44)
      const cast=Math.min(3,span.y)
      pool(mid.x-light*cast*.36,mid.z-cast*.29,w+cast*.48,h+cast*.44,'#101a3459','#101a3400')
      pool(mid.x,mid.z,w,h,'#0d112785','#0d112700')
    }
  }
  // Lantern light stops short of vote indicators and the printed board.
  for(const [name,{list}] of back.rows)for(const m of list){
    const {x,z}=m.position
    if(name==='shutter')pool(x*.95,z*.91,2.33,2.06,'#ff9b4b34','#ff9b4b00')
    if(name==='l/lampPost'||name==='paperLamp'||name==='p/festoon')
      pool(x,z+.52,2.47,3.37,night?'#ff9c5359':'#ffd2872e','#ff9c5300')
  }
}

// Two channels of the existing tiled volume give each canal long swells
// and short ripples with unrelated phases. Keep the warm glints on the
// banks, away from the gate and jump cues. Flow is locked to the ferry.
function river(id){
  const brook=id==='lids',night=id==='lion'||id==='lamps'
  const edge=brook?LIDS[1][0]:id==='boat'?8.25:id==='lion'?5.6:id==='bridge'?6.45:9.9
  return `
    vec2 flow=a+vec2(bank,${id==='boat'?'-drift':'0.'});
    vec2 swell=texture(uWater,vec3(flow*vec2(.091,.185),time*.047)).rg;
    vec2 wave=texture(uWater,vec3(flow*vec2(.217,.8)+swell*.124,-time*.084)).rg;
    float ripple=wave.g*.66+wave.r*.34;
    float distanceToBank=${edge}-abs(${brook?'localX':'flow.x'});
    float shade=1.-smoothstep(-.3,${brook?'1.1':'3.9'},distanceToBank);
    vec3 sea=mix(${night?'vec3(.013,.053,.118),vec3(.023,.177,.237)':'vec3(.014,.093,.144),vec3(.041,.24,.259)'},
       clamp(.46+(swell.r-.5)*1.46+(ripple-.5)*.62,0.,1.));
    sea*=1.-shade*.61;
    float glitter=smoothstep(.652,.751,ripple);
    sea+=vec3(.143,.243,.25)*glitter;
    sea+=vec3(.43,.202,.067)*smoothstep(.62,.748,wave.g)*shade*smoothstep(.418,.671,swell.g);
    sea*=.31+.69*smoothstep(-3.,-.23,distanceToBank);
    ${id==='bridge'?'sea*=mix(vec3(1.),vec3(.39,.56,.87),drift);':''}
    ${id==='boat'?`
      vec2 hull=a*vec2(.412,.185);
      float d=dot(hull,hull);
      sea*=.33+.67*smoothstep(.79,1.69,d);
      sea+=vec3(.136,.263,.255)*smoothstep(.31,.62,ripple)*(1.-smoothstep(.06,.29,abs(d-1.1)));
      sea=mix(sea,vec3(.132,.271,.292),smoothstep(19.,43.,-a.y));`:''}
    diffuseColor.rgb=${brook?'mix(diffuseColor.rgb,sea,smoothstep(0.,.045,distanceToBank))':
      id==='lamps'?'mix(diffuseColor.rgb,sea,drift*(1.-smoothstep(1.52,2.91,a.y+.4*(swell.g-.5))))':'sea'};
  `
}
export function surface(id,stage,back){
  const look=SETS[id],canal=look.floor==='canal',wet=canal||look.floor==='brook'||id==='lamps'
  // A portrait ferry view reaches past z=-38 at the far screen edge.
  const geometry=new THREE.PlaneGeometry(SIZE,id==='boat'?80:SIZE,id==='volley'?44:1,1)
  geometry.rotateX(-PI/2)
  if(id==='volley'){
    const p=geometry.attributes.position
    for(let i=0;i<p.count;i++)p.setY(i,roofHeight(p.getX(i)))
    geometry.computeVertexNormals()
  }
  const map=canal?null:paintFloor(id,look,stage.quality,back)
  // The floor has one normal per roof pitch. Diffuse sunlight and actual
  // PCF receive shadows survive without a full-screen PBR environment read.
  const mat=new THREE.MeshLambertMaterial({map,fog:false})
  const sec={value:0},offset={value:0},bank={value:0}
  mat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,{time:sec,drift:offset,bank,player:{value:stage.focus},uWater:KIT.noise})
    sh.vertexShader='varying vec3 ground;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nground=vec3((modelMatrix*vec4(position,1.)).xz,position.x);')
    sh.fragmentShader='uniform float time,drift,bank;uniform vec3 player;varying vec3 ground;uniform highp sampler3D uWater;\n'+sh.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 a=ground.xy;
      float localX=ground.z;
      ${id==='lamps'?`if(drift>0.){${river(id)}}`:wet?river(id):''}
      ${id==='leaks'?`
        vec2 seep=texture(uWater,vec3(a*vec2(.143,.192),time*.034)).rg;
        float puddles=smoothstep(.011,.423,drift+(seep.r-.5)*.97)*smoothstep(0.,.17,drift);
        vec3 rain=vec3(.036,.153,.217)+vec3(.087,.124,.155)*smoothstep(.5,.736,seep.g);
        diffuseColor.rgb=mix(diffuseColor.rgb,rain,puddles*.54);`:''}
      vec2 delta=a-player.xz;
      float local=max(0.,1.-dot(delta,delta)*.064);
      diffuseColor.rgb*=1.11+.14*local*local;
      totalEmissiveRadiance+=vec3(.017,.019,.019)*local*local;
    `)
  }
  mat.customProgramCacheKey=()=>wet||id==='leaks'?'water-'+id:'village-floor'
  const mesh=new THREE.Mesh(geometry,mat)
  mesh.name='Village / '+look.floor;mesh.receiveShadow=true
  if(canal)mesh.position.y=id==='boat'?-.65:id==='lion'?-1.64:-.43
  if(id==='boat')mesh.position.z=-9
  if(id==='kite'||id==='bridge'||id==='lids')mesh.add(hills(id!=='kite'))
  return {mesh,sec,offset,bank}
}

// A low kite camera can see beyond the meadow. Two quiet, distant folds
// of hills sit below the flight path and cover the far edge of the plane.
function hills(closeGap){
  const points=[],colors=[],indices=[],color=new THREE.Color()
  for(let row=0;row<2;row++){
    const z=row?-34:-21
    for(let i=0;i<=64;i++){
      const x=i*1.5-48
      const crest=row?4.5+Math.cos(x*.137)*2.05+Math.sin(x*.72)*.32:
        2.6+Math.sin(x*.31)*.87+Math.cos(.519*x)*.39+Math.sin(x*1.97)*.128
      const k=points.length/3
      // Tuck the rear slope into the first one. A steep portrait lens can
      // see the sky through a gap between two separate vertical panels.
      const foot=row?(closeGap?-20.7:z):z+4.74+Math.sin(x*.364)*2.74+Math.sin(x*.936)*.271
      points.push(x,row&&!closeGap?-3:-.065,foot,x,crest,z)
      color.set(row?'#65998b':'#537e62');colors.push(color.r,color.g,color.b)
      color.set(row?'#93b7ac':'#7fa796');colors.push(color.r,color.g,color.b)
      if(i)indices.push(k-2,k,k+1,k-2,k+1,k-1)
    }
  }
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3))
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.setIndex(indices)
  return new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({vertexColors:true,fog:false,toneMapped:false}))
}
