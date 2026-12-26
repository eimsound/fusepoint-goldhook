import {prop} from '../../../kit/lantern.js'
// The temple square at the village gate. Every solid from the rules has a model
// of the same footprint; scenery outside the walls is backdrop only.
import * as THREE from '../../../../vendor/three.js'
import {model,place} from '../../../kit/town.js'
import {ensureKitNoise,KIT,material} from '../../../kit/materials.js'
import {Parts} from './sculpt.js'

const TAU=Math.PI*2,box=(w,h,d,r=.05)=>new THREE.RoundedBoxGeometry(w,h,d,1,Math.min(r,w/2.1,h/2.1,d/2.1)),cyl=(a,b,h,n=14)=>new THREE.CylinderGeometry(a,b,h,n),ball=(r,n=14)=>new THREE.SphereGeometry(r,n,Math.ceil(n*.7))
const RED='#a31b19',WOOD='#5e2c1b',DARK='#33191a',TILE='#2f4853',STONE='#8b8d96',PALE='#cbbfae',GOLD='#f0b340'
const COVER=new Set(['drum','lion','pillar','tower','censer','battery','post'])
const rand=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647


function lettering(){
  const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d'),face='"KaiTi","STKaiti","Kaiti SC","Noto Serif SC","Songti SC","SimSun",serif'
  g.fillStyle='#14284a';g.fillRect(0,0,512,128);g.strokeStyle='#e8b04a';g.lineWidth=10;g.strokeRect(9,9,494,110)
  g.textAlign='center';g.textBaseline='middle';g.fillStyle='#ffd675';g.font='bold 92px '+face;[...'群友村'].forEach((t,i)=>g.fillText(t,112+i*144,68))
  for(const [i,text] of ['爆竹声中一岁除','春风送暖入屠苏'].entries()){const x=i*96;g.fillStyle='#b3150f';g.fillRect(x,128,96,384);g.fillStyle='#1a0a06';g.font='bold 50px '+face;[...text].forEach((t,j)=>g.fillText(t,x+48,158+j*54))}
  g.fillStyle='#c21a12';g.fillRect(192,128,320,384);g.save();g.translate(352,300);g.strokeStyle='#ffcf5e';g.lineWidth=9;g.rotate(Math.PI/4);g.strokeRect(-92,-92,184,184);g.strokeRect(-106,-106,212,212);g.rotate(-Math.PI/4);g.fillStyle='#ffd86f';g.font='bold 150px '+face;g.fillText('福',0,8);g.restore()
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t
}
function decal(list,w,h,x,y,z,turn,[u0,v0,u1,v1]){
  const g=new THREE.PlaneGeometry(w,h),uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,u0+(u1-u0)*uv.getX(i),v0+(v1-v0)*uv.getY(i))
  g.rotateY(turn);g.translate(x,y,z);list.push(g)
}

// Breakable props share one geometry per kind; colour lives in the vertices.
const PROPS={
  stall(){return model('vermilion')},
  jars:()=>prop('jars'),
  crates:()=>prop('crates'),
  snowman:()=>prop('scarfman').clone().scale(.86,.81,.86)
}

// R is the six stationary pools of light. G holds the contact shadow of
// each solid. A broken stall only touches texels in its own small footprint.
const SIZE=256,STEP=52/SIZE
export class GroundLight{
  constructor(solids){
    const data=this.data=new Uint8Array(SIZE*SIZE*2)
    this.tex=new THREE.DataTexture(data,SIZE,SIZE,THREE.RGFormat)
    this.tex.magFilter=this.tex.minFilter=THREE.LinearFilter
    const columns=new Float32Array(SIZE)
    for(const [x,z,p] of [[-15.3,-13.5,1.2],[15.3,-13.5,1.2],[0,-19,1.5],[0,10.6,.9],[-19,17,.8],[19,17,.8]]){
      for(let i=0;i<SIZE;i++){const dx=((i+.5)*STEP-26-x)/6.9;columns[i]=Math.exp(-dx*dx)}
      for(let j=0;j<SIZE;j++){
        const dy=((j+.5)*STEP-26-z)/6.9,row=p*Math.exp(-dy*dy)*255/2.8
        if(row<.5)continue
        for(let i=0,k=j*SIZE*2;i<SIZE;i++,k+=2)data[k]=Math.min(255,data[k]+Math.round(row*columns[i]))
      }
    }
    for(const o of solids)this.contact(o,1)
    this.tex.needsUpdate=true
  }
  contact(o,sign){
    const x=(o.x+26)/STEP,z=(o.z+26)/STEP,w=o.w*.44/STEP,d=o.d*.44/STEP
    const blur=Math.min(1.7,.5+o.h*.24)/STEP
    const a=Math.max(0,Math.floor(x-w-blur)),b=Math.min(SIZE,Math.ceil(x+w+blur))
    const c=Math.max(0,Math.floor(z-d-blur)),e=Math.min(SIZE,Math.ceil(z+d+blur))
    for(let j=c;j<e;j++)for(let i=a;i<b;i++){
      const dx=Math.max(0,Math.abs(i+.5-x)-w),dz=Math.max(0,Math.abs(j+.5-z)-d)
      const f=Math.max(0,1-Math.sqrt(dx*dx+dz*dz)/blur)
      const k=(i+j*SIZE)*2+1
      this.data[k]=Math.max(0,Math.min(255,this.data[k]+sign*Math.round(f*f*216)))
    }
    this.tex.needsUpdate=true
  }
}

export class Arena{
  constructor(stage,level,quality,clip){
    this.root=new THREE.Group();stage.scene.add(this.root);this.quality=quality;this.level=level;this.props=new Map();this.o=new THREE.Object3D();this.time={value:0}
    const matte=new Parts(),gloss=new Parts(),gold=new Parts(),light=new Parts(),signs=[];this.lamps=[]
    for(const o of level.solids)this[o.kind]?.(o,matte,gloss,gold,light,signs)
    const trees=this.village()
    // The gate comes last in every mesh, so it can be cut away without extra draws.
    const before=[matte,gloss,gold].map(p=>p.list.reduce((n,g)=>n+g.attributes.position.count,0)),signed=signs.reduce((n,g)=>n+g.index.count,0)
    this.gate(level.solids.filter(o=>o.kind==='pillar'),matte,gloss,gold,light,signs)
    const mat=(name,extra)=>material(name,{color:'#ffffff',wear:'#33211f',vertexColors:true,...extra})
    this.matte=mat('plaster',{rough:.82,amount:.34,snow:.95,bump:.55,scale:2.6});this.gloss=mat('lacquer',{rough:.34,amount:.3,snow:.35,scale:2.2,bump:.2})
    const add=(parts,m,shadow=true)=>{const q=new THREE.Mesh(parts.build(),m);q.castShadow=q.receiveShadow=shadow;q.matrixAutoUpdate=false;this.root.add(q);return q}
    for(const tree of trees)add(tree,this.matte,false)
    this.gated=[add(matte,this.matte),add(gloss,this.gloss),add(gold,material('gold',{snow:.3}))].map((m,i)=>[m.geometry,before[i]]);this.own=[]
    if(light.list.length){const lit=new THREE.MeshBasicMaterial({vertexColors:true});this.own.push(lit);add(light,lit,false)}
    const text=new THREE.MeshStandardMaterial({map:lettering(),roughness:.55,emissive:'#ffffff',emissiveIntensity:.22});text.emissiveMap=text.map;this.own.push(text)
    const sign=new THREE.Mesh(THREE.BufferGeometryUtils.mergeGeometries(signs),text);signs.forEach(g=>g.dispose());this.root.add(sign);this.gated.push([sign.geometry,signed])
    this.ground();this.breakables(clip);this.spent=new Map();this.cover=new Map(level.solids.filter(o=>COVER.has(o.kind)&&!o.brk).map(o=>[o.id,o]));this.lanterns();this.banners()
    clip?.instances(this.bulbs,.21);clip?.instances(this.flags,.47)
  }
  // A camera behind the gate looks straight through it.
  cutaway(on){if(on===this.cut)return;this.cut=on;this.hideGate.value=on?1:0;this.arch.visible=!on;for(const [g,n] of this.gated)g.setDrawRange(0,on?n:Infinity)}
  // ── solids ──
  dais(o,m,g,au){
    m.add(box(o.w,.32,o.d,.06),'#8f9099',{at:[0,.14,0]}).add(box(o.w-.5,.08,o.d-.5,.03),'#a6a3a4',{at:[0,.27,0]});for(const [x,z] of [[1,1],[1,-1],[-1,1],[-1,-1]])m.add(box(.5,.06,.5,.02),'#6f727c',{at:[x*(o.w/2-.45),.31,z*(o.d/2-.45)]})
    for(let i=0;i<4;i++){const t=i*Math.PI/2;g.add(box(2,.04,1.5,.02),'#8f1a18',{at:[Math.cos(t)*2.5,.31,Math.sin(t)*2.5],turn:[0,-t,0]});for(const k of [-1,1])au.add(box(2,.05,.07,.02),GOLD,{at:[Math.cos(t)*2.5-Math.sin(t)*k*.7,.32,Math.sin(t)*2.5+Math.cos(t)*k*.7],turn:[0,-t,0]})}
  }
  battery(o,m,g,au,light,signs){
    const y=o.y
    g.add(prop('battery'),null,{at:[0,y,0]})
    for(let i=0;i<4;i++){const t=i*Math.PI/2;decal(signs,1.5,1.24,Math.cos(t)*(o.w/2-.055),y+.82,Math.sin(t)*(o.d/2-.055),Math.PI/2-t,[.42,.05,.955,.7])}
  }
  tower(o,m,g,au,light){
    const {x,z,w,d}=o
    place(this.root,'bell',x,0,z,x<0?.52:-.52,[w/5,.84,d/5])
    this.lamps.push([x-Math.sign(x)*3.1,4.5,z+2.2,1.15],[x-Math.sign(x)*3.1,4.5,z-1.9,1.15])
  }
  lion(o,m){
    m.add(prop('guardian'),null,{at:[o.x,0,o.z],turn:[0,Math.atan2(-o.x,-o.z),0]})
  }
  drum(o,m,g){g.add(prop('fireDrum'),null,{at:[o.x,0,o.z]})}
  post(o,m){m.add(box(o.w,o.h,o.d,.08),STONE,{at:[o.x,o.h/2,o.z]}).add(box(o.w+.12,.16,o.d+.12,.04),PALE,{at:[o.x,o.h-.08,o.z]})}
  censer(o,m,g){g.add(prop('censer'),null,{at:[o.x,0,o.z]})}
  gate(ps,m,g,au,light,signs){
    const z=ps[0].z
    this.arch=new THREE.Group()
    this.root.add(this.arch)
    for(const [x,s,h] of [[0,7.4,7.2],[-6.45,5.5,6],[6.45,5.5,6]])
      place(this.arch,'gate',x,0,z,0,[s/6.6,h/4.4,1.6])
    decal(signs,4.2,1.05,0,5.95,z+.486,0,[0,.75,1,1])
    for(const x of [-2.4,2.4,-6.5,6.5])this.lamps.push([x,Math.abs(x)<4?4.35:3.7,z+.1,1.35])
  }
  // ── backdrop beyond the walls ──
  village(){
    const r=rand(77),edge=26.6
    for(const s of [-1,1]){
      place(this.root,'garden',s*edge,0,0,Math.PI/2,[13.5,2,1.8])
      place(this.root,'garden',s*16.6,0,-edge,0,[5.25,2,1.8])
    }
    place(this.root,'garden',0,0,edge,0,[13.5,2,1.8])
    for(let i=0;i<19;i++){
      const a=i/19*TAU+.1,q=34+r()*7,x=Math.cos(a)*q,z=Math.sin(a)*q
      if(z<-24&&Math.abs(x)<7)continue
      place(this.root,i%2?'home':'inn',x,0,z,Math.atan2(-x,-z),[1.14,1+r()*.5,1.25])
    }
    place(this.root,'bell',-26,2,-58,.41,[2.3,2.65,2.3])
    // Split the six crowns by position. A low or close-up camera shouldn't
    // submit all the blossoms behind the player when it sees a single branch.
    const trees=[],flower=new THREE.IcosahedronGeometry(1,0)
    for(const [x,z,k] of [[-22.8,20.5,1],[23.2,21,.9],[-23.4,-23,1.1],[23.6,-23.2,1],[-29,4,1.2],[29,6,1.1]]){
      const m=new Parts();trees.push(m)
      const branch=(from,dir,len,rad,depth)=>{const to=from.clone().addScaledVector(dir,len),mid=from.clone().lerp(to,.5).add(new THREE.Vector3(r()-.5,r()*.3,r()-.5).multiplyScalar(len*.35));m.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from,mid,to),depth?4:2,rad,5),'#3a2523');if(depth<=0){for(let i=0;i<5;i++)m.add(flower,i%3?'#f0719c':'#ffc2d4',{scale:.13+r()*.1,at:[to.x+(r()-.5)*1.1,to.y+(r()-.5)*.7,to.z+(r()-.5)*1.1],tone:()=>1.15});return}for(let i=0;i<3;i++){const t=r()*TAU;branch(to,dir.clone().multiplyScalar(.7).add(new THREE.Vector3(Math.cos(t)*.75,.25+r()*.3,Math.sin(t)*.75)).normalize(),len*.68,rad*.6,depth-1)}}
      branch(new THREE.Vector3(x,0,z),new THREE.Vector3(-Math.sign(x)*.18,1,0).normalize(),2.3*k,.24*k,3)
    }
    flower.dispose();return trees
  }
  // ── ground with a melt map: the fight leaves marks in the snow ──
  ground(){
    this.melt=new Uint8Array(128*128);this.meltTex=new THREE.DataTexture(this.melt,128,128,THREE.RedFormat);this.meltTex.magFilter=this.meltTex.minFilter=THREE.LinearFilter;this.meltTex.needsUpdate=true
    const m=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.9});this.own.push(m)
    ensureKitNoise()
    this.groundLight=new GroundLight(this.level.solids)
    this.glowU={value:[new THREE.Vector4(0,0,1.2,7),new THREE.Vector4(0,0,0,4.6)]}
    m.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,{melt:{value:this.meltTex},courtLight:{value:this.groundLight.tex},warm:this.glowU,courtNoise:KIT.noise})
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position.xz;')
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
        varying vec2 vP;uniform sampler2D melt,courtLight;uniform vec4 warm[2];uniform highp sampler3D courtNoise;
        float gS,gH,gR,gW;
        float pool(vec2 p,vec4 l){vec2 d=(p-l.xy)/l.w;return l.z*exp(-dot(d,d));}`)
        .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 uv=vP/52.+.5;
        float r=length(vP),px=length(fwidth(vP)),detail=1.-smoothstep(.065,.25,px);
        vec2 g=vP/vec2(2.25,1.56);g.x+=.5*mod(floor(g.y),2.);
        vec2 e=abs(fract(g)-.5)*vec2(2.25,1.56);
        float joint=(1.-smoothstep(.01,.046+px*.32,min(1.125-e.x,.78-e.y)))*detail;
        float slab=fract(dot(floor(g),vec2(.463,.683)));
        // Two non-aligned bands of filtered snow prevent a checkerboard of white speckles.
        float broad=texture(courtNoise,vec3(vP*.031,.28)).r;
        float fine=texture(courtNoise,vec3(mat2(.115,.091,-.091,.115)*vP,.76)).g;
        float inside=1.-smoothstep(25.5,26.,max(abs(vP.x),abs(vP.y)));
        vec2 lightMapRG=texture2D(courtLight,uv).rg*inside;
        float scar=texture2D(melt,uv).r*inside;
        float path=(1.-smoothstep(1.65,4.1,abs(vP.x)+fine))*step(vP.y,0.);
        float cover=broad*.7+fine*.22+smoothstep(8.,26.,r)*.39+joint*.038-path*.14;
        gS=smoothstep(.48,.92,cover)*(1.-smoothstep(.075,.51,scar+fine*.12-.06));
        float frost=smoothstep(.27,.66,broad+.22*fine);
        vec3 stone=mix(vec3(.055,.093,.14),vec3(.109,.16,.212),slab*.49+frost*.51);
        stone*=1.-joint*.27;
        stone=mix(stone,stone*vec3(.42,.34,.33),smoothstep(.36,.98,scar));
        vec3 snow=mix(vec3(.195,.304,.448),vec3(.344,.465,.625),frost*.62+fine*.38);
        diffuseColor.rgb=mix(stone,snow,gS)*(1.-lightMapRG.g*.75);
        gH=mix(-joint*.032+fine*.013,.13+fine*.057+broad*.087,gS);
        gR=mix(.39+.27*fine,.84,gS)-smoothstep(.1,.5,scar)*(1.-gS)*.12;
        gW=(lightMapRG.r*2.8+pool(vP,warm[0])+pool(vP,warm[1]))*(1.-lightMapRG.g*.45);`)
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=gR;')
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          {vec3 px=dFdx(vViewPosition),py=dFdy(vViewPosition);float hx=dFdx(gH),hy=dFdy(gH);vec3 r1=cross(py,normal),r2=cross(normal,px);float det=dot(px,r1);normal=normalize(abs(det)*normal-sign(det)*(hx*r1+hy*r2)*.65);}`)
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          totalEmissiveRadiance+=(diffuseColor.rgb+.042)*vec3(1.,.42,.12)*gW*.72;`)
    }
    // Finely split, because fog depth is interpolated between corners.
    const g=new THREE.PlaneGeometry(180,180,60,60);g.rotateX(-Math.PI/2);this.floor=new THREE.Mesh(g,m);this.floor.receiveShadow=true;this.root.add(this.floor)
  }
  scar(x,z,r,n=140){
    const s=128/52,cx=(x+26)*s,cy=(z+26)*s,q=r*s
    for(let j=Math.max(0,Math.floor(cy-q));j<=Math.min(127,cy+q);j++)for(let i=Math.max(0,Math.floor(cx-q));i<=Math.min(127,cx+q);i++){const d=Math.hypot(i+.5-cx,j+.5-cy)/q;if(d<1)this.melt[j*128+i]=Math.min(255,this.melt[j*128+i]+n*(1-d*d))}
    this.dirty=true
  }
  breakables(clip){
    const kinds={};for(const o of this.level.solids)if(o.brk)(kinds[o.kind]??=[]).push(o)
    for(const [kind,list] of Object.entries(kinds)){
      const mesh=new THREE.InstancedMesh(PROPS[kind](),this.matte,list.length);mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;this.root.add(mesh)
      const masks=list.map(()=>({cut:false}))
      list.forEach((o,i)=>{this.o.position.set(o.x,0,o.z);this.o.rotation.set(0,kind==='stall'?(o.z>0?Math.PI:0):kind==='snowman'?Math.atan2(o.z,-o.x):o.id%2?0:Math.PI,0);this.o.scale.setScalar(1);this.o.updateMatrix();mesh.setMatrixAt(i,this.o.matrix);this.props.set(o.id,{mesh,i,o,mask:clip?masks[i]:null})})
      clip?.instances(mesh,1.85,masks)
    }
  }
  // Hides a prop that is gone. Returns it once so the view can throw splinters.
  break(id){
    const p=this.props.get(id);if(!p)return null
    this.props.delete(id);this.groundLight.contact(p.o,-1)
    if(p.mask)p.mask.cut=true
    else{
      this.o.scale.setScalar(0);this.o.updateMatrix()
      p.mesh.setMatrixAt(p.i,this.o.matrix);p.mesh.instanceMatrix.needsUpdate=true
    }
    return p.o
  }
  // A drum, post or other standing cover that has taken its last hit stays up, but looks spent.
  wear(id){
    if(this.spent.has(id))return this.spent.get(id)
    const o=this.cover.get(id);if(!o)return null
    const g=new THREE.Group(),parts=new Parts(),ink='#2a1612',ash='#6a5348',gold='#996d36'
    const add=(geo,color,x,y,z,rx=0,ry=0,rz=0)=>parts.add(geo,color,{at:[x,y,z],turn:[rx,ry,rz]})
    const y=o.y||0,span=Math.max(o.w,o.d)
    for(const [x,z,ry] of [[0,o.d/2+.03,0],[0,-o.d/2-.03,0],[o.w/2+.03,0,Math.PI/2],[-o.w/2-.03,0,Math.PI/2]]){
      add(box(span*.16,o.h*.7,.05,.01),ink,x,y+o.h*.46,z,0,ry,.2)
      add(box(span*.1,o.h*.42,.04,.01),ink,x*.7,y+o.h*.34,z*.7,0,ry,-.45)
    }
    add(box(span*.78,.05,span*.78,.02),ash,0,y+.04,0)
    if(o.kind==='drum'){add(cyl(o.w*.42,o.w*.42,.05,16),ink,0,y+o.h-.01,0);add(cyl(o.w*.48,o.w*.52,.06,14),gold,o.w*.62,y+.1,o.d*.18,.25,.5,1.15)}
    else if(o.kind==='post'){add(box(o.w+.18,.14,o.d+.18,.03),ash,o.w*.42,y+.12,o.d*.15,.55,.2,.35);add(box(o.w*.92,.08,o.d*.92,.02),ink,0,y+o.h-.02,0)}
    else if(o.kind==='battery'||o.kind==='censer'){add(box(span*.55,.08,span*.2,.02),ash,0,y+o.h*.55,o.d*.2,.4,0,.2)}
    if(!this.wornMat){
      this.wornMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.83});this.own.push(this.wornMat)
    }
    const marks=new THREE.Mesh(parts.build(),this.wornMat);marks.receiveShadow=true;g.add(marks)
    g.position.set(o.x,0,o.z);this.root.add(g);this.spent.set(id,g);this.scar(o.x,o.z,span*.85,90)
    return g
  }
  lanterns(){
    const strings=[[[-15,6.2,-14],[-9.2,6.6,-19.4],5],[[15,6.2,-14],[9.2,6.6,-19.4],5],[[-26.4,5,-8],[-26.4,5,24],9],[[26.4,5,-8],[26.4,5,24],9],[[-24,5,26.4],[24,5,26.4],13]],wires=[]
    for(const [a,b,n] of strings){const p0=new THREE.Vector3(...a),p1=new THREE.Vector3(...b),pts=[];for(let i=0;i<=n;i++){const t=i/n,p=p0.clone().lerp(p1,t);p.y-=Math.sin(t*Math.PI)*.9;pts.push(p);if(i&&i<n)this.lamps.push([p.x,p.y-.55,p.z,.95])}wires.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),n*2,.025,4))}
    const w=new THREE.Mesh(THREE.BufferGeometryUtils.mergeGeometries(wires),material('rubber'));wires.forEach(g=>g.dispose());this.root.add(w)
    const m=new THREE.MeshBasicMaterial({vertexColors:true});this.own.push(m)
    this.wind={value:.2};this.hideGate={value:0}
    m.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,{swayTime:this.time,wind:this.wind,hideGate:this.hideGate})
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float swayTime,wind,hideGate;')
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          vec2 at=instanceMatrix[3].xz;
          float phase=dot(at,vec2(.81,.53)),a=sin(swayTime*1.9+phase)*(.08+wind*.12);
          transformed.y-=.52;
          transformed.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*transformed.xy;
          transformed.y+=.52;
          if(hideGate>.5&&at.y<-19.5&&abs(at.x)<8.)transformed=vec3(0.);`)
    }
    this.bulbs=new THREE.InstancedMesh(prop('silkLamp'),m,this.lamps.length);this.bulbs.frustumCulled=false;this.root.add(this.bulbs)
    const o=this.o
    this.lamps.forEach(([x,y,z,s],i)=>{
      o.position.set(x,y,z);o.rotation.set(0,i,0);o.scale.setScalar(s);o.updateMatrix()
      this.bulbs.setMatrixAt(i,o.matrix)
    })
  }
  banners(){
    const list=[];for(const s of [-1,1]){for(const z of [-4,4,12,20])list.push([s*25.9,z,s>0?Math.PI:0]);for(const x of [13,22])list.push([s*x,25.9,Math.PI/2])}
    const g=new THREE.PlaneGeometry(1.15,4.2,4,12);g.translate(.62,0,0);const m=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.85});this.own.push(m)
    m.onBeforeCompile=sh=>{sh.uniforms.time=this.time;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float time;varying vec2 vB;').replace('#include <begin_vertex>','#include <begin_vertex>\nvB=vec2(position.x/1.15,position.y/4.2+.5);float w=sin(time*3.1+position.y*1.6+instanceMatrix[3].z)*.16+sin(time*5.3-position.y*2.7)*.06;transformed.z+=w*(position.x+.15);transformed.y=mix(2.1,transformed.y,smoothstep(5.,9.,distance(cameraPosition.xz,instanceMatrix[3].xz)));')
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vB;').replace('#include <color_fragment>','#include <color_fragment>\nvec2 q=abs(vB-.5)*2.;float rim=step(.8,q.x)+step(.93,q.y);float d=length((vB-vec2(.5,.5))*vec2(1.15,4.2));float sun=smoothstep(.36,.34,d)-smoothstep(.24,.22,d)+smoothstep(.12,.1,d);diffuseColor.rgb=mix(vec3(.55,.035,.03),vec3(.95,.6,.13),clamp(rim+sun,0.,1.));')}
    this.flags=new THREE.InstancedMesh(g,m,list.length);const poles=[];list.forEach(([x,z,a],i)=>{this.o.position.set(x,4.3,z);this.o.rotation.set(0,a,0);this.o.scale.setScalar(1);this.o.updateMatrix();this.flags.setMatrixAt(i,this.o.matrix);const c=cyl(.07,.09,6.8,8);c.translate(x,3.4,z);poles.push(c)});this.flags.frustumCulled=false;this.root.add(this.flags)
    const p=new THREE.Mesh(THREE.BufferGeometryUtils.mergeGeometries(poles),material('wood'));poles.forEach(c=>c.dispose());this.root.add(p)
  }
  update(t,gust){
    this.time.value=t;this.wind.value=gust
    if(this.dirty&&(this.meltAt||0)<t){this.meltAt=t+.12;this.dirty=false;this.meltTex.needsUpdate=true}
  }
  dispose(){
    this.root.traverse(o=>{if(!o.geometry?.userData.shared)o.geometry?.dispose();if(o.isInstancedMesh)o.dispose()});this.meltTex.dispose();this.groundLight.tex.dispose()
    for(const m of this.own){m.map?.dispose();m.dispose()}this.root.removeFromParent()
  }
}
