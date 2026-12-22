// The village square: stage, banquet hall, speakers, lanterns, neighbours, cannon.
// x runs right, z towards the camera. The stage top is y = 0.
import {material} from '../../../kit/materials.js'
import {Bin,FONT,NOISE,THREE,box,neon,orb,painted,pipe,ring,rod,setDetail,soft,turned} from './build.js'

export const CHAN={hall:0,lantern:1,ledA:2,ledB:3,bulb:4,far:5}
const noise=(x,z)=>{const n=Math.sin(x*12.9898+z*78.233)*43758.5453;return n-Math.floor(n)}
const smooth=(x,z)=>{const i=Math.floor(x),j=Math.floor(z),f=x-i,g=z-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return (noise(i,j)*(1-u)+noise(i+1,j)*u)*(1-v)+(noise(i,j+1)*(1-u)+noise(i+1,j+1)*u)*v}
const GOLD='#f0b64a',RED='#b3211b',DARK='#241a1c'
export const surfaces=()=>({
  paint:material('lacquer',{color:'#ffffff',wear:'#2a1210',rough:.34,amount:.3,scale:2.6,vertexColors:true}),
  matte:material('cloth',{color:'#ffffff',wear:'#3a2620',rough:.88,amount:.35,scale:3.2,bump:.35,vertexColors:true}),
  gold:material('gold'),metal:material('steel',{color:'#6d7482'})
})

// Glass tiles, inlaid border and the beat. Everything the feet need to know is lit here.
export function stageFloor(tile){
  const u={beat:{value:0},power:{value:1},goal:{value:new THREE.Vector4(0,0,1,0)},goalTint:{value:new THREE.Color()},arrow:{value:new THREE.Vector2()},home:{value:new THREE.Vector4(0,0,0,0)},flash:{value:new THREE.Color(0,0,0)},time:{value:0},hue:{value:0}}
  const m=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.2,metalness:.15})
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,u)
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;')
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 vW;uniform float beat,power,time,hue;uniform vec4 goal,home;uniform vec3 goalTint,flash;uniform vec2 arrow;
      float gGlass,gRough;vec3 gLight;
      ${NOISE}
      vec3 pal(float t){return .5+.5*cos(6.2832*(t+vec3(.0,.33,.62)));}
      float sq(vec2 p,float r,float s){vec2 q=abs(p)-r;return 1.-smoothstep(-s,s,max(q.x,q.y));}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 w=vW.xz,t=vec2(w.x,w.y-.9)/${tile.toFixed(3)},cell=floor(t+.5),f=t-cell;
        float inside=step(abs(cell.x),4.5)*step(abs(cell.y),3.5),e=fwidth(t.x)*1.2+.004;
        gGlass=inside*sq(f,.455,e);
        float grain=fbm(vec3(w.x*1.3,1.,w.y*9.)),plank=smoothstep(.02,.0,abs(fract(w.y*1.6)-.5)-.485);
        vec3 wood=mix(vec3(.105,.026,.018),vec3(.26,.075,.04),grain)*(1.-.6*plank);
        vec2 b=abs(vec2(w.x,w.y-.9))-vec2(5.62,4.37);float edge=max(b.x,b.y),line=smoothstep(.05,.03,abs(edge-.16))+smoothstep(.022,.01,abs(edge-.34));
        float key=step(.5,fract(w.x*1.6))*step(.5,fract(w.y*1.6));line+=smoothstep(.07,.05,abs(edge-.52))*(.35+.5*key);
        wood=mix(wood,vec3(.83,.52,.16),clamp(line,0.,1.));
        diffuseColor.rgb=mix(mix(vec3(.02,.018,.025),wood,1.-inside),vec3(.055,.05,.075),gGlass);
        gRough=mix(.5+.3*grain,.26+.16*fbm(vec3(w*2.5,3.)),gGlass);
        float id=h31(vec3(cell,3.)),pulse=pow(1.-fract(beat),1.7),step2=floor(beat);
        float wave=.5+.5*cos(length(cell)*1.25-beat*3.1416),checker=mod(cell.x+cell.y+step2,2.);
        float amount=(.2+.62*checker*(.35+.65*pulse)+.22*wave*pulse)*power;
        vec3 lamp=pal(hue+id*.13+cell.x*.05+step2*.06);lamp=lamp*lamp*vec3(1.05,.72,1.15);
        float soft=mix(.45,1.,exp(-dot(f,f)*4.2)),rim=smoothstep(.36,.45,max(abs(f.x),abs(f.y)));
        gLight=lamp*amount*(soft+rim*.55)*gGlass;
        // Light spots thrown by the turning steamer lid.
        float an=atan(w.y+1.4,w.x)*5.+time*.55,ra=length(w+vec2(0.,1.4));vec2 dot2=fract(vec2(an+floor(ra*1.05)*.37,ra*1.05))-.5;
        gLight+=mix(vec3(1.,.8,.5),vec3(.55,.8,1.),step(.5,fract(floor(an)*.37)))*smoothstep(.17,.07,length(dot2*vec2(ra*.23,1.)))*.2*power*step(.45,h31(vec3(floor(vec2(an+floor(ra*1.05)*.37,ra*1.05)),4.)));
        vec2 hc=vec2(home.x,(home.y-.9))/${tile.toFixed(3)};
        if(home.w>.01&&distance(cell,floor(hc+.5))<.1){gLight=mix(gLight,vec3(1.,.62,.16)*.34,.85*home.w)*gGlass;gLight+=flash*(.5+soft)*gGlass;gLight+=vec3(1.,.66,.2)*rim*.8*home.w*gGlass;}
        vec2 gc=vec2(goal.x,(goal.y-.9))/${tile.toFixed(3)};
        if(goal.w>.01){
          vec2 p=t-gc;float inG=step(max(abs(p.x),abs(p.y)),.5);
          float shut=smoothstep(.05,.02,abs(max(abs(p.x),abs(p.y))-(.46+goal.z*.62)));
          float glyph=0.;
          if(dot(arrow,arrow)>.1){vec2 a=vec2(dot(p,arrow),abs(dot(p,vec2(-arrow.y,arrow.x))));
            glyph=max(smoothstep(.03,.0,abs(a.x+a.y-.2)-.075)*step(a.y,.29),smoothstep(.03,.0,abs(a.x+a.y+.02)-.05)*step(a.y,.25)*.7);}
          else glyph=smoothstep(.03,.0,abs(length(p)-.24)-.05);
          gLight=mix(gLight,goalTint*.85,inG*goal.w*gGlass*(1.-goal.z*.45));
          gLight+=(vec3(1.)*glyph*1.5*inG+goalTint*shut*2.2)*goal.w;
        }`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=gRough;')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gLight;')
  }
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(13.6,14),m);mesh.rotation.x=-Math.PI/2;mesh.receiveShadow=true
  return {mesh,u}
}
// Old flagstones with snow pushed into the corners and thaw water between them.
export function square(){
  const m=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.8})
  m.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;')
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW;float gR,gH;\n'+NOISE)
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 w=vW.xz,s=w*vec2(.72,1.05);s.x+=.5*mod(floor(s.y),2.);vec2 c=floor(s),f=fract(s);float id=h31(vec3(c,1.));
        float n=fbm(vec3(w*1.7,2.)),gap=min(min(f.x,1.-f.x)/.72,min(f.y,1.-f.y)/1.05),stone=smoothstep(.02,.07,gap+.03*(n-.5));
        vec3 rock=mix(vec3(.13,.125,.14),vec3(.3,.27,.26),id*.6+n*.5);
        float far=smoothstep(7.,17.,length(w*vec2(1.,.9))),snow=smoothstep(.62-.55*far,.78-.45*far,fbm(vec3(w*.42,7.))+.22*(1.-stone)),wet=(1.-snow)*smoothstep(.45,.65,fbm(vec3(w*.6,11.)));
        diffuseColor.rgb=mix(mix(vec3(.045,.045,.055),rock,stone),vec3(.42,.52,.74),snow)*(1.-.45*wet);
        gR=mix(.86,.12,wet*.85);gH=n*.25+stone*.3+snow*.8;`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=gR;')
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        {vec3 px=dFdx(vViewPosition),py=dFdy(vViewPosition);float hx=dFdx(gH),hy=dFdy(gH);vec3 r1=cross(py,normal),r2=cross(normal,px);float det=dot(px,r1);normal=normalize(abs(det)*normal-sign(det)*(hx*r1+hy*r2)*.12);}`)
  }
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(110,90),m);mesh.rotation.x=-Math.PI/2;mesh.position.set(0,-.55,-8);mesh.receiveShadow=true
  return mesh
}

function podium(b){
  for(const [w,d,x,z] of [[13.9,.16,0,7.06],[.16,14.2,-6.88,0],[.16,14.2,6.88,0]]){
    b.put('paint',box(w,.56,d),'#6f1512',x,-.29,z,{to:'#b3261d'});b.put('gold',box(w+.05,.05,d+.06),GOLD,x,-.02,z);b.put('gold',box(w+.05,.04,d+.06),GOLD,x,-.5,z)
  }
  for(let i=0;i<17;i++)b.put('neon',soft(.62,.1,.05),i%2?'#ff3fa0':'#2fd6ff',-6.4+i*.8,-.27,7.16,{extra:[i%2?CHAN.ledA:CHAN.ledB,0,1.7,0]})
  for(let i=0;i<46;i++)b.put('neon',orb(.042,8),'#ffd27a',-6.75+i*.3,.0,7.15,{extra:[CHAN.bulb,.02+i*.125,2.4,0]})
}
// A circus drum for the cannon to stand on.
function drum(b,x,z){
  b.put('paint',rod(1.55,1.7,.52,28),'#7d1613',x,-.28,z,{to:'#c42c22'});b.put('gold',ring(1.56,.045,36,6),GOLD,x,-.02,z,{rx:Math.PI/2});b.put('gold',ring(1.69,.05,36,6),GOLD,x,-.5,z,{rx:Math.PI/2})
  for(let i=0;i<14;i++){const a=i*.4488;b.put('neon',orb(.06,8),'#ffd27a',x+Math.cos(a)*1.66,-.27,z+Math.sin(a)*1.66,{extra:[CHAN.bulb,.02+i*.14,2.4,0]})}
}
// A heavy red cloth with real folds. Gold hem, gold runner.
function tableCloth(b,T){
  const nx=150,ny=9,points=[],index=[],w=T.w,fold=x=>Math.sin(x*7.3)*.045+Math.sin(x*3.1+1)*.03
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const u=i/nx,v=j/ny,x=(u-.5)*w,k=v*v;points.push(x,T.h*(1-v)+.01,T.z+T.d/2+fold(x)*k*1.4+.07*k)}
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i;index.push(a,a+nx+1,a+1,a+1,a+nx+1,a+nx+2)}
  const front=new THREE.BufferGeometry();front.setAttribute('position',new THREE.Float32BufferAttribute(points,3));front.setIndex(index);front.computeVertexNormals()
  b.put('cloth',front,'#c21f1c',0,0,0,{shade:(x,y,z)=>y<.1?1.9:y<.16?.55:.72+.5*(z-T.z-T.d/2-.02)*6})
  b.put('cloth',soft(w,.05,T.d,.02),'#b81c1a',0,T.h-.01,T.z)
  for(const s of [-1,1])b.put('cloth',box(.04,T.h,T.d),'#a51815',s*w/2,T.h/2,T.z)
  for(let i=0;i<nx/2;i++)b.put('gold',rod(.012,.006,.1,4),GOLD,(i/(nx/2)-.5)*w,.02,T.z+T.d/2+.09+fold((i/(nx/2)-.5)*w)*1.4)
  b.put('gold',box(w,.008,.07),GOLD,0,T.h+.02,T.z+T.d/2-.05);b.put('gold',box(w,.008,.05),GOLD,0,T.h+.02,T.z+.02)
}
export function table(b,T){
  tableCloth(b,T)
  // Bowls, cups and chopsticks that stay after the feast is gone.
  for(let i=0;i<9;i++){
    const x=(i-4)*1.27+.64;if(x>5.6)continue
    b.put('china',turned([[0,0],[.05,0],[.12,.09],[.11,.09],[0,.02]],16),'#f2f4f0',x,T.h+.02,T.z+.62);b.put('china',turned([[0,0],[.03,0],[.045,.08],[.038,.08],[0,.02]],12),'#c9e2dc',x+.17,T.h+.02,T.z+.55)
    for(const s of [0,.03])b.put('paint',rod(.007,.01,.3,6),'#7a1a14',x-.17+s,T.h+.04,T.z+.58,{rx:Math.PI/2})
  }
  for(const s of [-1,1]){b.put('china',turned([[0,0],[.12,0],[.2,.16],[.16,.36],[.07,.46],[.09,.5],[0,.5]],20),'#2f62a8',s*5.55,T.h,T.z-.35,{to:'#e9f1f5'});for(let i=0;i<9;i++)b.put('matte',orb(.05,6),i%2?'#ff8fae':'#ffd1da',s*5.55+Math.cos(i*2.4)*.22,T.h+.66+noise(i,s)*.34,T.z-.35+Math.sin(i*2.4)*.2)}
}
function banner(){
  return painted(1024,1024,(g,w,h)=>{
    g.fillStyle='#170a0c';g.fillRect(0,0,w,h)
    const write=(text,x,y,size,color='#ffd98a')=>{g.font='900 '+size+'px '+FONT;g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=size*.09;g.strokeStyle='#6b2a08';g.strokeText(text,x,y);g.fillStyle=color;g.fillText(text,x,y)}
    // name board: top half, couplets: two strips below, round 福 on the right
    const shine=g.createLinearGradient(0,0,0,480);shine.addColorStop(0,'#1b2f4d');shine.addColorStop(1,'#0c1626');g.fillStyle=shine;g.fillRect(0,0,w,300)
    g.strokeStyle='#e8a93e';g.lineWidth=20;g.strokeRect(14,14,w-28,272);write('今晚通通有席',w/2,156,142)
    for(const [i,text] of ['跳得越欢越香','灯黑谁先动筷'].entries()){
      const x=20+i*170;g.fillStyle='#b8201b';g.fillRect(x,320,150,690);g.strokeStyle='#f0b64a';g.lineWidth=7;g.strokeRect(x+9,329,132,672)
      ;[...text].forEach((c,j)=>write(c,x+75,390+j*108,88))
    }
    g.save();g.translate(690,660);g.fillStyle='#c4231c';g.beginPath();g.arc(0,0,300,0,7);g.fill();g.strokeStyle='#ffce6b';g.lineWidth=16;g.stroke();g.beginPath();g.arc(0,0,262,0,7);g.lineWidth=5;g.stroke();g.rotate(Math.PI);write('福',0,-6,360,'#ffdf94');g.restore()
  })
}
function sign(u0,v0,u1,v1,w,h){const g=new THREE.PlaneGeometry(w,h),a=g.attributes.uv;for(let i=0;i<4;i++)a.setXY(i,u0+(u1-u0)*a.getX(i),v0+(v1-v0)*a.getY(i));return g}
function signs(){
  const list=[[sign(0,1-300/1024,1,1,5.3,1.56),0,4.62,-7.05,-.1],[sign(20/1024,1-1010/1024,170/1024,1-320/1024,.62,2.85),-2.72,2.32,-7.62,0],[sign(190/1024,1-1010/1024,340/1024,1-320/1024,.62,2.85),2.72,2.32,-7.62,0],[sign(386/1024,1-964/1024,994/1024,1-356/1024,2.5,2.5),0,2.35,-12.75,0]]
  const g=THREE.BufferGeometryUtils.mergeGeometries(list.map(([q,x,y,z,r])=>q.rotateX(r).translate(x,y,z)))
  const map=banner();return new THREE.Mesh(g,new THREE.MeshStandardMaterial({map,roughness:.5,emissiveMap:map,emissive:'#ffffff',emissiveIntensity:.42,transparent:false,alphaTest:0}))
}
function roof(b,cx,z0,y0,width,depth,rise,curl,snowy){
  const nx=Math.round(width/.085),nz=16,p=[],c=[],index=[],tile=new THREE.Color('#1d2c33'),lip=new THREE.Color('#40606a'),snow=new THREE.Color('#8ea6d4'),k=new THREE.Color()
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const u=i/nx*2-1,v=j/nz,x=u*width/2,ridge=Math.pow(Math.abs(Math.sin(i*Math.PI/6)),.7)
    p.push(cx+x,y0+rise*(v*.55+v*v*.45)+curl*Math.pow(Math.abs(u),5)*(1-v)+ridge*.09,z0-depth*v)
    const s=Math.min(1,Math.max(0,(smooth(x*.55+31,v*5+9)*.7+smooth(x*2.1,v*13)*.45-.5+snowy)*3.2));k.copy(tile).lerp(lip,ridge*.7).lerp(snow,s);c.push(k.r,k.g,k.b)
  }
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i;index.push(a,a+1,a+nx+1,a+1,a+nx+2,a+nx+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(index);g.computeVertexNormals()
  return g
}
function hall(b){
  const cols=[-10.4,-6.6,-2.72,2.72,6.6,10.4]
  for(const x of cols){
    b.put('paint',rod(.27,.29,4.3,20),'#7d1411',x,1.75,-8,{to:'#c42c22'});b.put('matte',turned([[0,0],[.46,0],[.47,.12],[.36,.24],[.3,.34],[0,.34]],20),'#8b8d92',x,-.42,-8)
    b.put('gold',ring(.28,.03,20,6),GOLD,x,3.65,-8,{rx:Math.PI/2});b.put('gold',ring(.29,.025,20,6),GOLD,x,.12,-8,{rx:Math.PI/2})
  }
  b.put('matte',box(26,.5,7),'#4d4a4f',0,-.4,-11.2);b.put('paint',box(23,.34,.34),'#8f1a16',0,3.95,-8);b.put('paint',box(23,.22,.4),'#1f5d57',0,4.25,-8)
  for(let i=0;i<46;i++){const x=-11.2+i*.5;b.put('paint',box(.3,.17,.05),i%2?'#2f7f8c':'#2f8f5a',x,4.25,-7.78);b.put('gold',orb(.045,8),GOLD,x,4.25,-7.75);b.put('paint',box(.13,.13,1.5),'#1f6b5c',x,4.62,-7.35,{rx:.18});b.put('gold',box(.1,.1,.02),GOLD,x,4.49,-6.6)}
  // Interior: warm lattice wall, hanging lamps, round tables with guests' places.
  b.put('matte',box(25,5,.2),'#5b1d14',0,2,-13.2)
  for(let k=-3;k<=3;k++){
    if(!k)continue;const x=k*3.1
    b.put('neon',box(2.3,2.6,.05),'#ffb45a',x,2.1,-13.05,{to:'#ffe0a0',extra:[CHAN.hall,0,.95,0]})
    for(let i=0;i<6;i++)b.put('paint',box(.055,2.7,.09),'#5a1410',x-1.15+i*.46,2.1,-12.98);for(let i=0;i<6;i++)b.put('paint',box(2.36,.055,.09),'#5a1410',x,.8+i*.52,-12.97)
  }
  for(const [x,z] of [[-4.7,-10.4],[4.7,-10.4],[-8.8,-11],[8.8,-11]]){
    b.put('cloth',rod(1.05,1.12,.8,26),'#b81d1a',x,.24,z);b.put('china',rod(.62,.62,.03,24),'#f0ede4',x,.68,z)
    for(let i=0;i<7;i++){const a=i*.9;b.put('china',orb(.14,9),['#d8552e','#6cb548','#f0c27a','#f2f0ea'][i%4],x+Math.cos(a)*.5,.74,z+Math.sin(a)*.5,{sy:.5})}
  }
}
// Two walls of speakers. Cones and rings live in their own instanced mesh.
function speakers(b){
  const cones=[]
  for(const s of [-1,1])for(let i=0;i<2;i++){
    const x=s*(8.2+i*1.75),z=-4.9+i*.8,ry=-s*(.22+i*.12),h=i?3.1:4.5
    const at=(dx,dz)=>[x+dx*Math.cos(ry)+dz*Math.sin(ry),z-dx*Math.sin(ry)+dz*Math.cos(ry)]
    b.put('matte',soft(1.6,h,1.3,.07),DARK,x,h/2-.5,z,{ry,to:'#3a2a30'})
    for(const e of [-1,1]){const [px,pz]=at(e*.78,.63);b.put('gold',box(.05,h,.05),GOLD,px,h/2-.5,pz,{ry})}
    for(const y of [-.48,h-.52]){const [px,pz]=at(0,.64);b.put('gold',box(1.6,.05,.05),GOLD,px,y,pz,{ry})}
    const n=i?2:3;for(let j=0;j<n;j++){const [px,pz]=at(0,.66);cones.push({x:px,y:.3+j*1.42,z:pz,ry,r:j===2?.42:.6,k:j})}
    const [lx,lz]=at(0,.67);for(const y of [1.02,2.44].slice(0,n-1))b.put('neon',box(1.4,.06,.03),s<0?'#ff3fa0':'#2fd6ff',lx,y,lz,{ry,extra:[s<0?CHAN.ledA:CHAN.ledB,0,2.1,0]})
  }
  // Someone always dries sausages on the speakers.
  for(let i=0;i<9;i++)b.put('paint',new THREE.CapsuleGeometry(.05,.24,4,8),'#7a1f12',-9.65+i*.2,2.35+Math.sin(i*1.3)*.03,-3.35,{rz:.08*Math.sin(i*3),to:'#b5452c'})
  b.put('matte',rod(.012,.012,1.9,5),'#d8c08a',-8.85,2.55,-3.35,{rz:Math.PI/2})
  return cones
}
function truss(b){
  for(const y of [6.1,6.55])for(const z of [-3.9,-3.5])b.put('metal',rod(.035,.035,16.4,6),'#8d95a5',0,y,z,{rz:Math.PI/2})
  for(let i=0;i<41;i++){const x=-8.2+i*.41;b.put('metal',rod(.018,.018,.62,5),'#8d95a5',x,6.32,i%2?-3.9:-3.5,{rz:i%4<2?.72:-.72})}
  for(const s of [-1,1])for(const [dx,dz] of [[-.2,-.2],[.2,-.2],[-.2,.2],[.2,.2]])b.put('metal',rod(.035,.035,7.2,6),'#8d95a5',s*7.35+dx,3,-3.7+dz)
  for(const s of [-1,1])for(let i=0;i<13;i++)b.put('metal',rod(.018,.018,.62,5),'#8d95a5',s*7.35,.1+i*.52,-3.5,{rz:i%2?.75:-.75})
  for(let i=0;i<40;i++)b.put('neon',orb(.05,8),['#ffcf6a','#ff6a4a','#ffe9b0'][i%3],-7.9+i*.405,5.98,-3.42,{extra:[CHAN.bulb,.02+i*.25,2.4,0]})
}
export function strings(b){
  const spots=[],curve=(a,z0,c,z1,sag,n,y0=6.1,y1=6.1)=>{
    const p=[];for(let i=0;i<=18;i++){const u=i/18;p.push([a+(c-a)*u,y0+(y1-y0)*u-4*sag*u*(1-u),z0+(z1-z0)*u])}
    b.put('matte',pipe(p,.016,26,4),'#2a1c18')
    for(let i=0;i<n;i++){const u=(i+.5)/n;spots.push([a+(c-a)*u,y0+(y1-y0)*u-4*sag*u*(1-u)-.34,z0+(z1-z0)*u])}
  }
  curve(-7.35,-3.7,-10.5,9,.9,7);curve(7.35,-3.7,10.5,9,.9,7);curve(-11,-7.2,-7.35,-3.7,.5,3,4.7);curve(11,-7.2,7.35,-3.7,.5,3,4.7)
  for(const x of [-9.2,-8,-5.2,-4,4,5.2,8,9.2])spots.push([x,3.62,-7.6]);for(const x of [-6.2,-1.9,1.9,6.2])spots.push([x,3.3,-10.4])
  for(const s of [-1,1])b.put('matte',rod(.07,.09,7,8),'#4a2f22',s*10.5,2.8,9)
  return spots
}
function village(b){
  const list=[[-15.5,-7,5.2,3,.5],[-20,-13,6,3.4,.2],[-14,-19,6.5,3.6,.1],[15.5,-7,5.2,3,-.5],[20.5,-12,6,3.6,-.25],[14.5,-19,6.4,3.4,-.1],[-23,-3,5,3,1.1],[23,-3,5,3,-1.1],[0,-26,7,4.4,0],[-8,-25,5.4,3.6,.1],[8.5,-25,5.6,3.8,-.1]]
  for(const [x,z,w,h,ry] of list){
    b.put('matte',box(w,h,4.4),'#4c4550',x,h/2-.55,z,{ry,to:'#6a5a5c'});b.put('matte',new THREE.CylinderGeometry(.01,3.1,1.9,4,1),'#6f86b8',x,h+.36,z,{ry:ry+Math.PI/4,sx:w/4.2,sz:1.18,to:'#9fb4de'})
    b.put('paint',new THREE.CylinderGeometry(.01,3.2,1.9,4,1),'#20282e',x,h+.27,z,{ry:ry+Math.PI/4,sx:w/4.2,sz:1.18})
    const f=(dx,dy,sw,sh,k)=>b.put('neon',box(sw,sh,.06),k?'#ff9a4a':'#ffc978',x+Math.cos(ry)*dx+Math.sin(ry)*2.23,dy,z-Math.sin(ry)*dx+Math.cos(ry)*2.23,{ry,extra:[CHAN.far,0,.9,0]})
    f(-w*.27,1.15,.85,.9,0);f(w*.27,1.15,.85,.9,1);f(0,.4,.8,1.8,noise(x,z)>.5)
    const q=(key,dx,dy,sw,sh,color,out=2.27,to)=>b.put(key,box(sw,sh,.07),color,x+Math.cos(ry)*dx+Math.sin(ry)*out,dy,z-Math.sin(ry)*dx+Math.cos(ry)*out,{ry,to})
    for(const s of [-1,1]){
      for(const o of [-1,0,1]){q('paint',s*w*.27+o*.29,1.15,.045,.94,'#3b1512');q('paint',s*w*.27,1.15+o*.3,.9,.045,'#3b1512')}
      for(const o of [-.47,.47])q('paint',s*w*.27+o,1.15,.09,1.08,'#6a1f18');for(const o of [-.5,.5])q('paint',s*w*.27,1.15+o,1.03,.09,'#6a1f18')
      q('matte',s*w*.27,.63,1.16,.1,'#a9bce0',2.32);q('paint',s*.58,.55,.22,1.5,'#b8201b',2.25,'#d8352a');q('paint',s*w*.485,h/2-.55,.2,h,'#4a1c17');q('paint',s*.45,.42,.08,1.9,'#6a1f18')
    }
    q('paint',0,.4,.05,1.8,'#6a1f18');q('paint',0,1.4,1.45,.24,'#b8201b');q('paint',0,h-.72,w+.1,.2,'#5a201a');for(let i=0;i<9;i++)q('paint',(i/8-.5)*w,h-.52,.12,.13,'#274a48',2.42)
    b.put('matte',box(.5,1.2,.5),'#4a3b3a',x+w*.22,h+1,z-.6,{ry});b.put('matte',soft(.6,.14,.6,.05),'#a9bce0',x+w*.22,h+1.65,z-.6,{ry})
  }
}
function hills(){
  const p=[],c=[],index=[],n=90,a=new THREE.Color('#1b2750'),b=new THREE.Color('#6477ac')
  for(let i=0;i<=n;i++){const t=Math.PI*(1.02+i/n*.96),r=62,h=4+smooth(i*.21,3)*11+smooth(i*.7,9)*4;for(const y of [-2,h]){p.push(Math.cos(t)*r*1.25,y,Math.sin(t)*r);const k=y<0?a:b;c.push(k.r,k.g,k.b)}}
  for(let i=0;i<n;i++)index.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2)
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(index)
  return new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false}))
}
function lanterns(spots,lamp){
  const g=new Bin(),body='#ff4326'
  g.put('neon',orb(.27,16),'#c81a0c',0,0,0,{sy:.84,to:'#ff7a35',extra:[CHAN.lantern,0,1.05,0]})
  for(let i=0;i<8;i++)g.put('neon',ring(.272,.008,9,3,Math.PI),'#7a0f08',0,0,0,{ry:i*Math.PI/8,rz:-Math.PI/2,sx:.84,extra:[CHAN.lantern,0,.6,0]})
  for(const y of [.23,-.23])g.put('neon',rod(.12,.12,.06,14),'#ffb84a',0,y,0,{extra:[CHAN.lantern,0,.7,0]})
  for(let i=0;i<5;i++)g.put('neon',rod(.012,.02,.26,5),'#ffb23f',Math.cos(i*1.257)*.03,-.39,Math.sin(i*1.257)*.03,{extra:[CHAN.lantern,0,.6,0]})
  const m=new THREE.InstancedMesh(g.geometry('neon'),lamp,spots.length);m.userData.spots=spots;m.frustumCulled=false;return m
}
export function instanceNeon(uniforms){
  const m=neon();m.uniforms=uniforms
  m.vertexShader=m.vertexShader.replace('normalMatrix*normal','normalMatrix*mat3(instanceMatrix)*normal').replace('vec4(position,1.)','instanceMatrix*vec4(position,1.)');return m
}
// Neighbours who came to watch. The bob lives in the vertex shader.
function crowd(count,u){
  const b=new Bin();b.put('c',new THREE.CapsuleGeometry(.34,.5,3,8),'#ffffff',0,.55,0);b.put('c',orb(.27,8),'#ffd9b8',0,1.32,0);b.put('c',orb(.29,8,5),'#ffffff',0,1.42,-.03,{sy:.8});b.put('c',orb(.1,5,4),'#ffffff',0,1.7,0)
  for(const s of [-1,1])b.put('c',new THREE.CapsuleGeometry(.09,.34,2,5),'#ffffff',s*.36,1.22,.06,{rz:-s*.35,extra:null})
  const g=b.geometry('c'),arm=new Float32Array(g.attributes.position.count);for(let i=0;i<arm.length;i++)arm[i]=Math.abs(g.attributes.position.getX(i))>.3&&g.attributes.position.getY(i)>.9?1:0
  g.setAttribute('arm',new THREE.BufferAttribute(arm,1))
  const mesh=new THREE.InstancedMesh(g,new THREE.ShaderMaterial({uniforms:u,vertexColors:true,
    vertexShader:`uniform float beat,joy;attribute float arm;varying vec3 n,w,c;
      void main(){vec3 p=position;float k=fract(sin(dot(instanceMatrix[3].xz,vec2(12.98,78.2)))*43758.5),b=beat*3.1416+k*1.4;
        p.y+=arm*joy*(.35+.18*sin(b*2.+k*6.));p.x+=sin(b)*.07*p.y;p.y+=abs(sin(b))*(.07+.16*joy)*step(.25,k);
        #ifdef USE_INSTANCING_COLOR
        c=instanceColor*color;
        #else
        c=color;
        #endif
        vec4 q=modelMatrix*instanceMatrix*vec4(p,1.);w=q.xyz;n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*q;}`,
    fragmentShader:`varying vec3 n,w,c;uniform float power,beat;uniform vec3 sky;
      void main(){vec3 k=normalize(n),to=vec3(0.,2.6,-1.)-w,e=normalize(cameraPosition-w);float d=length(to),lit=max(0.,dot(k,to/d)),edge=pow(1.-max(0.,dot(k,e)),2.)*max(0.,dot(k,to/d)*.8+.2),up=max(0.,k.y);
        vec3 stage=mix(vec3(1.,.36,.5),vec3(.35,.7,1.),smoothstep(-6.,6.,w.x));
        vec3 o=c*sky*(.05+.1*up)+(c*(vec3(1.,.72,.42)*lit*.75+stage*lit*.35)+stage*edge*(.26+.22*pow(1.-fract(beat),2.)))*power*min(1.,9./d);
        gl_FragColor=vec4(o,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}),count)
  const tint=new THREE.Color(),m=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),coats=['#c23a2c','#3f74b5','#7c4fc0','#d8467f','#50643f','#f0a02c','#3a3f4c','#d9cfc0']
  for(let i=0;i<count;i++){
    // A low row in front of the stage, then two wings behind the rails.
    const front=i<count*.3,s=i%2?1:-1,a=noise(i,1),c=noise(i,2)
    const x=front?(i/(count*.3)-.5)*17+a*.5:s*(8.9+Math.floor(i/2)%4*1.05+a*.5),z=front?8.35+(i%2)*.75+a*.3:7.6-c*7.2,k=.86+noise(i,4)*.32
    m.compose(new THREE.Vector3(x,-.55-(front?.72:0),z),q.setFromAxisAngle(up,front?Math.PI+a*.6-.3:-s*(Math.PI/2)+a*.6-.3),new THREE.Vector3(k,k,k));mesh.setMatrixAt(i,m);mesh.setColorAt(i,tint.set(coats[Math.floor(a*97)%8]))
  }
  mesh.frustumCulled=false;return mesh
}
// A disco ball bolted together from two bamboo steamer lids and pocket mirrors.
function steamerBall(){
  const g=new THREE.Group(),b=new Bin(),R=.78
  for(const s of [-1,1]){b.put('bamboo',turned([[0,R*.8],[R*.35,R*.74],[R*.7,R*.5],[R*.95,R*.12],[R,0]],28),'#8d6130',0,0,0,{sy:s,to:'#d3a261'});for(let i=0;i<4;i++)b.put('bamboo',ring(R*Math.cos(.15+i*.36),.018,30,5),'#6e4519',0,s*R*.82*Math.sin(.15+i*.36),0,{rx:Math.PI/2})}
  b.put('bamboo',ring(R*1.02,.07,34,7),'#a8743a',0,0,0,{rx:Math.PI/2});b.put('bamboo',ring(.13,.035,14,6),'#8a5a2a',0,R*.92,0)
  for(let j=-4;j<=4;j++){if(!j)continue;const la=j*.27,n=Math.round(17*Math.cos(la));for(let i=0;i<n;i++){const a=(i+(j&1)*.5)/n*6.2832,c=Math.cos(la);b.put('mirror',box(.19,.17,.02),'#ffffff',Math.sin(a)*c*R*1.02,Math.sin(la)*R*.86,Math.cos(a)*c*R*1.02,{ry:a,rx:0})}}
  const ball=new THREE.Group();ball.add(b.mesh('bamboo',material('wood',{color:'#ffffff',vertexColors:true,rough:.6,amount:.4})),b.mesh('mirror',new THREE.MeshStandardMaterial({color:'#e8f2ff',metalness:1,roughness:.06,envMapIntensity:4,flatShading:true,emissive:'#6a86ff',emissiveIntensity:.12}),{receive:false}))
  const rope=new THREE.Mesh(rod(.02,.02,1.5,6),material('rubber'));rope.position.y=1.45;g.add(ball,rope);g.position.set(0,4.95,-3.6);g.userData.ball=ball;return g
}
export function cannon(at,s){
  const g=new THREE.Group(),b=new Bin(),carriage=new THREE.Group(),barrel=new THREE.Group(),wheels=[]
  for(const z of [-.66,.66]){
    const w=new Bin();w.put('paint',ring(.78,.095,30,8),'#7d1613',0,0,0);w.put('gold',ring(.87,.03,34,6),GOLD,0,0,0);w.put('gold',orb(.17,12),GOLD,0,0,0,{sz:.7})
    for(let i=0;i<8;i++)w.put('paint',rod(.045,.06,.72,7),i%2?'#f2e6cf':'#c42c22',Math.cos(i*Math.PI/4)*.4,Math.sin(i*Math.PI/4)*.4,0,{rz:i*Math.PI/4-Math.PI/2})
    const m=new THREE.Group();m.add(w.mesh('paint',s.paint,{cast:true}),w.mesh('gold',s.gold));m.position.set(0,.3,z*1.12);wheels.push(m);carriage.add(m)
    b.put('paint',soft(1.9,.3,.13,.05),'#8f1a16',-.25,.62,z*.72,{rz:.22});b.put('gold',box(1.7,.04,.15),GOLD,-.25,.79,z*.72,{rz:.22})
  }
  b.put('paint',rod(.07,.07,1.7,10),'#5a1410',0,.3,0,{rx:Math.PI/2});carriage.add(b.mesh('paint',s.paint,{cast:true}),b.mesh('gold',s.gold))
  // Barrel points along +x, hinged near its breech.
  const t=new Bin(),z={rz:-Math.PI/2}
  t.put('paint',turned([[0,-.62],[.3,-.6],[.5,-.38],[.56,0],[.54,.7],[.52,1.5],[.6,1.86],[.7,2],[.72,2.1],[.6,2.12],[.5,1.7],[.46,.6],[0,.5]],30),'#c1231c',0,0,0,z)
  for(const [y,r] of [[-.36,.52],[.05,.57],[1.02,.545],[1.92,.68]])t.put('gold',ring(r,.05,32,8),GOLD,y,0,0,{ry:Math.PI/2})
  for(let i=0;i<10;i++){const a=i*Math.PI/5;for(const [x,k] of [[.52,0],[1.46,.31]])t.put('gold',new THREE.CircleGeometry(.12,5),GOLD,x,Math.cos(a+k)*.548,Math.sin(a+k)*.548,{rx:a+k-Math.PI/2+Math.PI/2+Math.PI*1.5+Math.PI/2+Math.PI})}
  t.put('gold',orb(.13,12),GOLD,-.7,0,0);t.put('dark',rod(.47,.47,.02,24),'#050304',1.6,0,0,z);t.put('paint',pipe([[-.32,.5,0],[-.36,.72,.03],[-.46,.86,-.03]],.022,10,5),'#e9dcc0')
  barrel.add(t.mesh('paint',s.paint,{cast:true}),t.mesh('gold',s.gold),t.mesh('dark',material('rubber',{color:'#0a0607'})))
  barrel.position.set(0,.98,0);g.add(carriage,barrel);g.position.set(at.x+1.02,0,at.z);g.rotation.y=Math.PI
  g.userData={barrel,wheels,rest:g.position.clone()};return g
}

export function buildSet({level,T,cannonAt,quality}){
  setDetail(quality)
  const root=new THREE.Group(),s=surfaces(),b=new Bin(),low=quality==='low',lamp=neon(),lampI=instanceNeon(lamp.uniforms)
  const floor=stageFloor(level.tile),cones=speakers(b);podium(b);drum(b,cannonAt.x+1.02,cannonAt.z);table(b,T);hall(b);truss(b);village(b)
  const spots=strings(b)
  root.add(floor.mesh,square(),hills(),signs())
  root.add(b.mesh('paint',s.paint,{cast:!low}),b.mesh('matte',s.matte,{cast:!low}),b.mesh('gold',s.gold),b.mesh('metal',s.metal),b.mesh('cloth',material('cloth',{color:'#ffffff',wear:'#7a1512',rough:.7,vertexColors:true}),{cast:true}),b.mesh('china',material('porcelain',{color:'#ffffff',vertexColors:true})),b.mesh('neon',lamp,{receive:false}))
  const tiles=THREE.BufferGeometryUtils.mergeGeometries([roof(b,0,-6.55,4.55,25,4.4,2.7,1.1,.02),roof(b,0,-10.6,7.55,19,3.6,2.2,1,.14)])
  root.add(new THREE.Mesh(tiles,material('tile',{color:'#ffffff',vertexColors:true,rough:.55,amount:.25})))
  const lights=lanterns(spots,lampI),n=low?44:quality==='medium'?74:104,cu={beat:{value:0},power:{value:1},joy:{value:0},sky:{value:new THREE.Color('#5f78c8')}},people=crowd(n,cu)
  // Speaker cone: rubber surround, paper cone and a gold cap.
  const c=new Bin();c.put('cone',ring(.9,.1,30,8),'#151317');c.put('cone',turned([[.85,.02],[.3,-.3],[.28,-.3]],30),'#4a3b3a',0,0,0,{rx:Math.PI/2,to:'#8a6a58'});c.put('cone',orb(.3,16),GOLD,0,0,-.24,{sz:.55})
  const cone=new THREE.InstancedMesh(c.geometry('cone'),material('rubber',{color:'#ffffff',vertexColors:true,rough:.5,double:true}),cones.length);cone.frustumCulled=false
  const ball=steamerBall(),gun=cannon(cannonAt,s);root.add(lights,people,cone,ball,gun)
  return {root,floor:floor.u,lamp:lamp.uniforms,lights,cone,cones,crowd:cu,ball,gun}
}
