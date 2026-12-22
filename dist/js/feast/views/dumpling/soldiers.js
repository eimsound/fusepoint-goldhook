// Dumpling soldiers. Seven merged models, one instanced draw call each. Walking,
// stabbing and wobbling happen in the vertex shader from four numbers per soldier.
import * as THREE from '../../../../vendor/three.js'
import {ARRIVE,DIZZY,FIGHT,FLY,KINDS} from '../../acts/dumpling.js'
import {ball,fuse,place,rod,slab,spin,tint,tube} from './geo.js'

export const RIBBON=[new THREE.Color('#ff3322'),new THREE.Color('#159cf0')]
const col=c=>new THREE.Color(c),TAU=Math.PI*2
// Body parts for the shader: 0 body, 1 and 2 legs, 3 weapon arm, 4 other arm.
// Finishes: 0 dough, 1 metal, 2 glossy, 3 glowing.
class Doll{
  constructor(){this.list=[]}
  add(g,color,where,part=0,finish=0,team=0){
    tint(where?place(g,where):g,color);const n=g.attributes.position.count,a=new Float32Array(n*3)
    for(let i=0;i<n;i++){a[i*3]=part;a[i*3+1]=team;a[i*3+2]=finish}
    g.setAttribute('aTag',new THREE.BufferAttribute(a,3));this.list.push(g);return this
  }
  build(){return fuse(this.list,['position','normal','color','aTag'])}
}
// Half-moon belly. The seam is pinched up into the frill, like a real fold.
function belly(d,fine,skin,brown,wide=1){
  const g=ball(1,fine?30:18,fine?22:13),p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),seam=Math.exp(-x*x*16)*Math.max(0,y+.1)
    p.setXYZ(i,x*.4*(1-.32*Math.max(0,y))*wide,.55+(y<0?y*.34:y*.33)+seam*.11,z*.5*(1-.14*Math.max(0,y)**2)*wide+x*x*Math.sign(z)*.02)
  }
  g.computeVertexNormals()
  d.add(g,(x,y,z)=>col(skin).lerp(col(brown),THREE.MathUtils.smoothstep(.42-y,0,.2)*.8).lerp(col('#fffaf0'),Math.max(0,y-.72)*1.2))
  // The frill: pleats fan out along the seam from ear to ear.
  const n=fine?64:34,rows=3,pos=[],idx=[],from=-1.28,to=1.28
  for(let s=0;s<2;s++)for(let i=0;i<=n;i++)for(let j=0;j<=rows;j++){
    const t=from+(to-from)*i/n,k=j/rows,fold=Math.sin(i/n*TAU*7.5),out=k*(.2+.035*fold)*Math.sqrt(Math.max(0,Math.cos(t*1.12)))
    const ry=.4+out,rz=.47*wide+out;pos.push((s?-1:1)*(.075-.05*k)+fold*.045*k*1.3,.55+Math.cos(t)*ry,Math.sin(t)*rz)
  }
  const row=rows+1,side=(n+1)*row
  for(let s=0;s<2;s++)for(let i=0;i<n;i++)for(let j=0;j<rows;j++){const a=s*side+i*row+j,b=a+row;s?idx.push(a,b,a+1,b,b+1,a+1):idx.push(a,a+1,b,b,a+1,b+1)}
  for(let i=0;i<n;i++){const a=i*row+rows,b=a+row,c=a+side,e=b+side;idx.push(a,c,b,b,c,e)}
  const f=new THREE.BufferGeometry();f.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));f.setIndex(idx);f.computeVertexNormals()
  d.add(f,(x,y,z)=>col(skin).lerp(col('#fff6e2'),Math.min(1,Math.max(0,Math.hypot(y-.55,z)-.42)*3.4)))
}
function limbs(d,foot,skin,wide=1){
  for(const s of [-1,1]){
    const leg=s<0?1:2;d.add(new THREE.CapsuleGeometry(.085,.12,3,8),skin,{at:[0,.2,s*.17]},leg);d.add(ball(.115,10,7),foot,{at:[.045,.07,s*.17],size:[1.4,.66,1]},leg,2)
  }
}
const arm=(d,skin,part,z,glove)=>{d.add(new THREE.CapsuleGeometry(.065,.15,3,8),skin,{at:[.1,.47,z],turn:[0,0,1]},part);d.add(ball(.09,9,7),glove,{at:[.22,.42,z]},part)}
function face(d,{brow='#3a1a12',mad=0,eye=.074,y=.62,x=.335,cheek='#f28b7c',mouth='#7a1f1a'}={}){
  for(const s of [-1,1]){
    d.add(ball(eye,10,8),'#1c0f0c',{at:[x,y,s*.145],size:[.55,1.2,.95]},0,2);d.add(ball(eye*.36,6,5),'#ffffff',{at:[x+.034,y+.036,s*.145-.02]})
    d.add(slab(.03,.036,.15,.012,1),brow,{at:[x+.012,y+.135,s*.15],turn:[s*mad,0,.2]});d.add(ball(.058,8,6),cheek,{at:[x-.005,y-.09,s*.255],size:[.4,.75,1]})
  }
  d.add(ball(.05,8,6),mouth,{at:[x+.035,y-.1,0],size:[.5,mad>0?.55:.9,1.35]},0,2)
}
// Sash and headband carry the team colour. They are large on purpose.
function sash(d,wide=1){
  d.add(new THREE.TorusGeometry(.43,.062,7,26),'#ffffff',{at:[0,.45,0],turn:[Math.PI/2+.1,0,0],size:[.94*wide,1.1*wide,1.25]},0,0,1)
  d.add(ball(.1,8,6),'#ffffff',{at:[-.36*wide,.47,.1],size:[.8,1,1]},0,0,1);for(const s of [-1,1])d.add(slab(.03,.26,.1,.01,1),'#ffffff',{at:[-.41*wide,.34,.1+s*.075],turn:[s*.35,0,-.3]},0,0,1)
}
const IRON='#555c66',STEEL='#dfe6ea',WOOD='#9a5a2c',GOLD='#f3bd4a'
function cleaver(d,at,size,part,turn=[0,0,0]){
  const put=(g,c,w,f)=>{place(g,w);d.add(g,c,{at,turn,size},part,f)}
  put(rod(.035,.042,.24,8),WOOD,{at:[0,.02,0]},0);put(slab(.3,.34,.035,.012,1),STEEL,{at:[.08,.3,0]},1);put(slab(.05,.35,.04,.012,1),'#ffffff',{at:[.235,.3,0]},1)
}
function chilli(d,at,size,turn,part=0,color='#e0160f'){
  const g=new THREE.ConeGeometry(.2,.86,14,8),p=g.attributes.position
  for(let i=0;i<p.count;i++){const t=(p.getY(i)+.43)/.86,w=t>.85?1:1.08-.12*t;p.setXYZ(i,p.getX(i)*w-t*t*.24,p.getY(i)+.43,p.getZ(i)*w)}
  g.computeVertexNormals();d.add(g,(x,y,z)=>col(color),{at,turn,size},part,2)
}
function flag(d,at,size,turn,team=1){
  const put=(g,c,w,f,t)=>{place(g,w);d.add(g,c,{at,turn,size},0,f,t)}
  put(rod(.018,.018,1.02,6),GOLD,{at:[0,.5,0]},1,0);put(new THREE.ConeGeometry(.045,.12,8),GOLD,{at:[0,1.05,0]},1,0)
  const s=new THREE.Shape();s.moveTo(0,.98);s.lineTo(-.5,.78);s.lineTo(-.42,.56);s.lineTo(0,.42);put(new THREE.ExtrudeGeometry(s,{depth:.02,bevelEnabled:false}),'#ffffff',{at:[0,0,-.01]},0,team)
  put(new THREE.TorusGeometry(.1,.022,5,14),GOLD,{at:[-.2,.7,0]},1,0)
}
function pork(d,fine,big){
  belly(d,fine,'#f8e3c6','#cf8438',1.08);limbs(d,'#5a2c1c','#f0d2ac');sash(d,1.08);face(d,{mad:big?.3:.12,brow:'#2c1410'})
  // An upside-down wok makes a perfectly good helmet.
  d.add(spin([[.44,.03],[.45,0],[.42,0],[.36,.14],[.2,.27],[0,.3]],fine?26:16),IRON,{at:[.03,.9,0],turn:[0,0,-.08],size:[1.16,1.2,1.3]},0,1);d.add(rod(.06,.07,.1,10),WOOD,{at:[.06,1.3,0]});for(const s of [-1,1])d.add(new THREE.TorusGeometry(.07,.022,6,12),IRON,{at:[0,.88,s*.47],turn:[0,1.57,0]},0,1)
  arm(d,'#f0d2ac',3,.5,'#f8e3c6');arm(d,'#f0d2ac',4,-.5,'#f8e3c6');cleaver(d,[.25,.42,.5],big?1.35:1.12,3)
  if(big){
    cleaver(d,[.25,.42,-.5],1.35,4)
    for(const [z,t] of [[-.42,.62],[-.15,.2],[.15,-.2],[.42,-.62]])flag(d,[-.34,.5,z],1.05,[t,0,.42])
    for(const s of [-1,1]){d.add(ball(.2,12,8),GOLD,{at:[0,.62,s*.5],size:[1,.62,.9]},0,1);d.add(ball(.13,9,7),'#ff4a3a',{at:[.05,1.1,s*.3]});d.add(tube([[.36,.55,s*.05],[.44,.5,s*.2],[.36,.38,s*.34]],.035,8,6),'#241210')}
    d.add(tube([[0,1.14,0],[-.1,1.45,0],[-.42,1.6,0],[-.6,1.45,0]],.085,10,8),'#ffffff',null,0,0,1);d.add(ball(.09,9,7),GOLD,{at:[.4,.46,0]},0,1)
  }
}
function prawn(d,fine,big){
  const shell='#ff9a5e',pale='#ffdcc0'
  belly(d,fine,'#fbd9bd','#ee8a52',.93);limbs(d,'#d9572a',pale);sash(d,.93);face(d,{mad:big?.22:-.12,eye:.085,y:.6,x:.315,cheek:'#ff7d5e'})
  // Tail segments curl up from the back into a crest visible from far away.
  for(let i=0;i<5;i++){const a=.5+i*.42;d.add(ball(.21-i*.024,12,8),i%2?'#ffb888':shell,{at:[-.16-Math.sin(a)*.27,.72+i*.13,0],turn:[0,0,a*.7],size:[.95,.72,1.1]},0,2)}
  for(const s of [-1,0,1])d.add(ball(.16,10,6),'#f0582c',{at:[-.24,1.42,s*.12],turn:[s*.5,0,.2],size:[.5,1.35,.42]},0,2)
  for(const s of [-1,1])d.add(tube(big?[[.24,.86,s*.09],[.62,1.35,s*.2],[.5,1.85,s*.5],[-.2,2.1,s*.8]]:[[.24,.84,s*.09],[.5,1.12,s*.18],[.62,1.42,s*.34]],.017,12,5),'#e8482a')
  arm(d,pale,3,.44,shell);arm(d,pale,4,-.44,shell)
  if(big){
    // The cutlery drawer had only one trident.
    const w=[.24,.42,.46];const put=(g,c,at,turn)=>{place(g,{at,turn});d.add(g,c,{at:w,size:1.25,turn:[0,0,-.25]},3,1)}
    put(rod(.035,.04,1.5,8),GOLD,[0,.3,0]);put(slab(.05,.06,.44,.02,1),STEEL,[0,1.06,0]);for(const s of [-1,0,1])put(new THREE.ConeGeometry(.045,.42,8),STEEL,[0,1.28,s*.18])
    for(const s of [-1,1]){d.add(ball(.2,12,8),'#f0582c',{at:[-.02,.62,s*.46],size:[1.1,.6,.8]},0,2);flag(d,[-.34,.42,s*.32],1.05,[-s*.5,0,.5])}
    d.add(new THREE.TorusGeometry(.33,.05,7,24),GOLD,{at:[.02,.86,0],turn:[1.57,0,0]},0,1);d.add(ball(.07,8,6),'#fff2c0',{at:[.34,.88,0]},0,3)
  }else{
    // A drinking straw becomes a pea shooter.
    for(let i=0;i<6;i++)d.add(rod(.052,.052,.135,10),i%2?'#ffffff':'#ec3b34',{at:[.42+i*.13,.53,.2],turn:[0,0,-1.571]},3,2);d.add(ball(.05,8,6),'#7ccf4a',{at:[1.13,.53,.2]},3,2)
  }
}
function pepper(d,fine,big){
  belly(d,fine,'#f7b08a','#c93a1c',.94);limbs(d,'#6b0f0a','#f39a72');sash(d,.94);face(d,{mad:.55,brow:'#4a0a06',cheek:'#ff4a2a',mouth:'#ffcf5a'})
  chilli(d,[.0,.84,0],big?[1.5,1,1.5]:[1.75,1.08,1.75],[0,0,-.12]);d.add(rod(.26,.34,.09,12),'#2f8a34',{at:[0,.87,0]},0,2)
  arm(d,'#f39a72',3,.45,'#ffb08a');arm(d,'#f39a72',4,-.45,'#ffb08a')
  if(big){
    for(const s of [-1,1]){chilli(d,[.02,.8,s*.34],[1.05,1.15,1.05],[s*.85,0,-.1],0,'#ff3a1a');chilli(d,[.24,.4,s*.48],[.8,.95,.8],[0,0,-1.2],s>0?3:4,'#b80d0a');d.add(ball(.19,12,8),'#7a0d0a',{at:[0,.62,s*.46],size:[1,.62,.9]},0,2);flag(d,[-.32,.44,s*.3],1.05,[-s*.55,0,.5])}
    for(let i=0;i<5;i++)d.add(new THREE.ConeGeometry(.075,.32,7),i%2?'#ff9a1a':'#ffd24a',{at:[-.24-i*.03,1.02-i*.15,0],turn:[0,0,1.1+i*.2]},0,3);d.add(ball(.085,9,7),'#ffb42a',{at:[.36,.52,0],size:[.6,.8,1.5]},0,3)
  }else{d.add(rod(.018,.022,.22,6),'#d8c08a',{at:[-.32,1.78,0],turn:[0,0,.6]});d.add(ball(.065,8,6),'#ffd24a',{at:[-.39,1.9,0]},0,3);d.add(ball(.09,8,6),'#ff7a1a',{at:[-.39,1.9,0],size:[.8,1,.8]},0,3)}
}
function bearer(d,fine){
  belly(d,fine,'#fbeccb','#d99a4a',1.02);limbs(d,'#3a2a22','#efd6a8');sash(d,1.02);face(d,{mad:-.1})
  d.add(rod(.25,.27,.2,18),'#fffdf5',{at:[0,.98,0]});for(let i=0;i<6;i++)d.add(ball(.15,10,8),'#ffffff',{at:[Math.cos(i*1.05)*.17,1.16,Math.sin(i*1.05)*.17]});d.add(ball(.18,10,8),'#ffffff',{at:[0,1.22,0]})
  arm(d,'#efd6a8',3,.48,'#fbeccb');arm(d,'#efd6a8',4,-.48,'#fbeccb');d.add(rod(.03,.035,.8,8),WOOD,{at:[.3,.7,.48]},3);d.add(ball(.15,12,8),STEEL,{at:[.34,1.12,.48],size:[1,.5,1]},3,1)
  flag(d,[-.36,.36,0],1.9,[0,0,.12])
}
const MODEL=[pork,prawn,pepper,bearer,pork,prawn,pepper]
function skin(time,hero){
  const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6})
  m.onBeforeCompile=sh=>{
    sh.uniforms.time=time;sh.uniforms.hero=hero
    sh.vertexShader=sh.vertexShader.replace('#include <common>',`#include <common>
      attribute vec3 aTag,iTeam;attribute vec4 iA;attribute vec2 iB;varying vec3 vTag,vTeam;varying float vFlash;uniform float time;
      void spinZ(inout vec3 p,inout vec3 n,vec2 c,float a){float s=sin(a),k=cos(a);p.xy=mat2(k,s,-s,k)*(p.xy-c)+c;n.xy=mat2(k,s,-s,k)*n.xy;}
      void pose(inout vec3 p,inout vec3 n){
        float part=aTag.x,run=iA.y,sw=sin(iA.x),hit=iA.z,mess=iB.x;
        if(part>.5&&part<2.5){float s=part<1.5?1.:-1.;spinZ(p,n,vec2(0.,.27),s*sw*run*1.05+mess*sin(time*27.+s*1.6)*1.1);}
        else{
          if(part>2.5&&part<3.5)spinZ(p,n,vec2(.02,.5),.35+sw*run*.5+(hit<.45?hit*3.6:1.62-(hit-.45)*7.2*step(hit,.72)-1.94*step(.72,hit)*(1.-(hit-.72)/.28))+mess*sin(time*23.)*1.4);
          if(part>3.5)spinZ(p,n,vec2(.02,.5),.35-sw*run*.6+(hit>0.?sin(hit*6.283)*1.1:0.)+mess*sin(time*21.+2.)*1.4);
          float r=sw*run*.17+mess*sin(time*15.)*.12,s=sin(r),k=cos(r);p.zy=mat2(k,s,-s,k)*(p.zy-vec2(0.,.2))+vec2(0.,.2);n.zy=mat2(k,s,-s,k)*n.zy;
          p.y+=abs(cos(iA.x))*.085*run+sin(time*3.2+iA.x)*.012;p.x+=(hit>0.?sin(hit*3.1416)*.12:0.)+max(0.,p.y-.6)*sin(iA.x*2.+.8)*.07*run;
        }
        float q=iA.w,w=1./sqrt(max(.12,q));p*=vec3(w,q,w);n=normalize(n*vec3(1./w,1./q,1./w));
      }`)
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvec3 posed=position;pose(posed,objectNormal);vTag=aTag;vTeam=iTeam;vFlash=iB.y;')
      .replace('#include <begin_vertex>','vec3 transformed=posed;')
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vTag,vTeam;varying float vFlash;uniform vec4 hero;')
      .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vTeam,step(.5,vTag.y));if(vTag.z<.5&&vTag.y<.5)diffuseColor.rgb*=vec3(1.04,.95,.8);\n#include <see_player>\nif(away<fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584)))))discard;')
      // Thin out whoever is right at the lens or stands between the lens and the player.
      .replace('#include <see_player>',`vec2 lens=mix(vec2(1.5,3.6),vec2(3.,5.5),hero.w);float away=smoothstep(lens.x,lens.y,length(vViewPosition));
        if(hero.w>.5){vec3 h=(viewMatrix*vec4(hero.xyz,1.)).xyz;float k=-dot(vViewPosition,h)/dot(h,h);if(k<.9)away=min(away,max(.14,smoothstep(.8,1.9,length(vViewPosition+h*k))));}`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=vTag.z<.5?.58:vTag.z<1.5?.27:.2;')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=step(.5,vTag.z)*step(vTag.z,1.5)*.85;')
      // Thin dough glows a little where light grazes it.
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        float graze=pow(1.-saturate(dot(normalize(vNormal),normalize(vViewPosition))),2.6);
        totalEmissiveRadiance+=diffuseColor.rgb*(vTag.z<.5?vec3(.2,.15,.09)+graze*vec3(.5,.36,.2):vec3(vTag.z>2.5?2.4:graze*.12))+vFlash*vec3(.9,.75,.6);`)
  }
  m.customProgramCacheKey=()=>'dumpling-soldier';return m
}
const SCALE=k=>k>3?2.3:k===3?1.35:1.1
const LIMIT=[64,64,64,8,20,20,20]
export class Soldiers{
  constructor({root,quality,time,fx,marks,bars,bits}){
    Object.assign(this,{fx,marks,bars,bits});this.all=new Map();this.ghosts=[];this.hero={value:new THREE.Vector4()};this.material=skin(time,this.hero)
    const fine=quality==='high'
    this.sets=MODEL.map((make,k)=>{
      const d=new Doll();make(d,fine,k>3)
      const src=d.build(),n=LIMIT[k],mesh=new THREE.InstancedMesh(src,this.material,n);mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;mesh.count=0
      for(const [name,size] of [['iA',4],['iB',2],['iTeam',3]])src.setAttribute(name,new THREE.InstancedBufferAttribute(new Float32Array(n*size),size).setUsage(THREE.DynamicDrawUsage))
      root.add(mesh);return mesh
    })
    this.m=new THREE.Matrix4();this.q=new THREE.Quaternion();this.r=new THREE.Quaternion();this.p=new THREE.Vector3();this.s=new THREE.Vector3();this.axis=new THREE.Vector3();this.up=new THREE.Vector3(0,1,0)
  }
  update(list,mine,dt,t,eye){
    const n=this.sets.map(()=>0),seen=new Set()
    for(const u of list){
      seen.add(u.id);let o=this.all.get(u.id)
      if(!o||o.k!==u.k||o.o!==u.o||Math.hypot(u.x-o.x,u.z-o.z)>9){o={x:u.x,y:u.y,z:u.z,a:u.a,phase:u.id*1.7,run:0,squash:1,v:0,spin:0,roll:u.id*2.4,flash:0,hp:u.hp,beat:0,born:0,st:u.st};this.all.set(u.id,o)}
      const near=1-Math.exp(-dt*(u.st===FLY||u.st===ARRIVE?24:13)),ox=o.x,oz=o.z
      if(u.st!==o.st){if(u.st===FLY)o.squash=1.45;if(o.st===FLY||o.st===ARRIVE){o.squash=.42;o.v=0}o.beat=0}
      if(u.hp<o.hp-.01)o.flash=1
      o.k=u.k;o.t=u.t;o.o=u.o;o.st=u.st;o.hp=u.hp;o.born+=dt
      o.x+=(u.x-o.x)*near;o.y+=(u.y-o.y)*near;o.z+=(u.z-o.z)*near;o.a+=Math.atan2(Math.sin(u.a-o.a),Math.cos(u.a-o.a))*(1-Math.exp(-dt*11))
      const speed=Math.hypot(o.x-ox,o.z-oz)/Math.max(dt,.001);o.run+=((u.st===FLY?0:Math.min(1,speed/3.4))-o.run)*Math.min(1,dt*10);o.phase+=(speed*3.1/Math.sqrt(SCALE(u.k))+.4)*dt
      // Spring back from every squash, with one visible overshoot.
      o.v+=(1-o.squash)*190*dt;o.v*=Math.exp(-dt*9);o.squash=THREE.MathUtils.clamp(o.squash+o.v*dt,.35,1.6)
      if(u.st===FLY)o.spin+=dt*(9+u.id%5);else o.spin=0
      o.beat=u.st===FIGHT?(o.beat+dt/KINDS[u.k].every)%1:0;o.flash=Math.max(0,o.flash-dt*5)
      this.put(o,u.st,n,t)
      const big=u.k>3,r=KINDS[u.k].r*(big?1.45:1.5),floor=u.st===FLY||u.st===ARRIVE?Math.max(0,1-o.y*.09):1
      this.marks.put(o.x,u.st===FLY||u.st===ARRIVE?.32:o.y,o.z,r*(u.st===ARRIVE?1.9-floor*.7:1),RIBBON[u.t],u.st===ARRIVE?.4+floor*.6:floor,u.o===mine?2:1)
      if((big||u.k===3)&&u.st!==ARRIVE&&Math.hypot(o.x-eye.x,o.z-eye.z)>8)this.bars.put(o.x,o.y+(big?4.1:2.6),o.z,big?1.7:1.1,RIBBON[u.t],Math.max(.03,o.hp))
    }
    for(const [id,o] of this.all)if(!seen.has(id)){this.all.delete(id);this.fall(o)}
    this.ghosts=this.ghosts.filter(o=>{o.left-=dt;if(o.left<=0)return false;o.squash=Math.max(.1,o.squash-dt*5);o.y=Math.max(0,o.y-dt*6);this.put(o,-1,n,t,Math.min(1,o.left*3));return true})
    this.sets.forEach((mesh,k)=>{mesh.count=n[k];mesh.instanceMatrix.needsUpdate=true;for(const a of ['iA','iB','iTeam'])mesh.geometry.attributes[a].needsUpdate=true})
  }
  put(o,st,n,t,shrink=1){
    const mesh=this.sets[o.k],i=n[o.k];if(i>=LIMIT[o.k])return
    n[o.k]++;const g=mesh.geometry.attributes,k=SCALE(o.k)*(o.born<.25?.4+o.born*2.4:1)*shrink
    this.q.setFromAxisAngle(this.up,-o.a);let lift=0
    if(st===FLY){this.axis.set(Math.sin(o.roll),.25,Math.cos(o.roll)).normalize();this.r.setFromAxisAngle(this.axis,o.spin);this.q.premultiply(this.r);lift=.55*k}
    else if(st===DIZZY){this.r.setFromAxisAngle(this.axis.set(0,0,1),1.25);this.q.multiply(this.r);lift=.3*k}
    this.p.set(0,-(st===FLY?.55:0)*k,0).applyQuaternion(this.q);this.p.x+=o.x;this.p.y+=o.y+lift;this.p.z+=o.z
    mesh.setMatrixAt(i,this.m.compose(this.p,this.q,this.s.setScalar(k)))
    g.iA.setXYZW(i,o.phase,o.run,o.beat||0,o.squash);g.iB.setXY(i,st===FLY||st===DIZZY||st===ARRIVE?1:0,o.flash);const c=RIBBON[o.t];g.iTeam.setXYZ(i,c.r,c.g,c.b)
  }
  // Defeated soldiers go flat like a pancake and leave crumbs of dough.
  fall(o){
    if(o.y<-1)return
    o.left=.55;o.beat=0;this.ghosts.push(o);if(this.ghosts.length>24)this.ghosts.shift()
    this.bits.burst(o.x,o.y+.5,o.z,o.k>3?16:6,o.k>3?1.7:1,['#fff3dc','#f4dcb4',['#d9666a','#ff9a5e','#e0241a'][o.k%4===3?0:(o.k>3?o.k-4:o.k)]])
  }
  // The closest rival in front of a shooter, only used to draw its pea.
  target(o,range){
    let best=range,found=null
    for(const v of this.all.values()){if(v.t===o.t||v.st===ARRIVE)continue;const dx=v.x-o.x,dz=v.z-o.z,d=Math.hypot(dx,dz);if(d<best&&dx*Math.cos(o.a)+dz*Math.sin(o.a)>d*.8){best=d;found=v}}
    return found
  }
  dispose(){this.material.dispose()}
}
