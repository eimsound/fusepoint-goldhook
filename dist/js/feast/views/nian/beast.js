// The nian: one sculpted, skinned body with shell fur, a mane of spring-driven
// locks, lacquer scales and gold. Every pose is computed from the rules state.
import * as THREE from '../../../../vendor/three.js'
import {NOISE} from '../../../kit/materials.js'
import {sculpt,Parts} from './sculpt.js'

const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),TAU=Math.PI*2
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=t=>t*t*(3-2*t)
const damp=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-rate*dt))
const RED='#b3161a',DEEP='#7c0d18',CREAM='#f3dfb8',GOLD='#f2b13c',FLAME='#f0601c',TEAL='#0f6e6b',INK='#2a0a12',GUM='#6d1220'

// name, parent, rest position. All rest rotations are identity, facing +x.
const MANE=11
const BONES=[['root',null,0,0,0],['hips','root',-1.15,1.72,0],['spine','hips',-.3,1.88,0],['chest','spine',.5,1.98,0],['neck','chest',.95,2.5,0],['head','neck',1.35,2.95,0],
  ['jaw','head',1.6,2.72,0],['tongue','jaw',1.95,2.52,0],['tongue2','tongue',2.35,2.42,0],
  ['lidL','head',2.17,3.42,.44],['lidR','head',2.17,3.42,-.44],['browL','head',2.05,3.72,.42],['browR','head',2.05,3.72,-.42],['earL','head',1.3,3.75,.85],['earR','head',1.3,3.75,-.85],
  ['armL','chest',.62,1.78,.82],['foreL','armL',.42,1.04,.98],['pawL','foreL',.72,.3,1],['armR','chest',.62,1.78,-.82],['foreR','armR',.42,1.04,-.98],['pawR','foreR',.72,.3,-1],
  ['legL','hips',-1.2,1.5,.62],['shinL','legL',-.86,.88,.84],['footL','shinL',-1.22,.28,.86],['legR','hips',-1.2,1.5,-.62],['shinR','legR',-.86,.88,-.84],['footR','shinR',-1.22,.28,-.86],
  ['tail1','hips',-1.85,2.1,0],['tail2','tail1',-2.3,2.62,0],['tail3','tail2',-2.42,3.25,0],
  ['beard','jaw',2.5,2.2,0],['beardL','jaw',2.15,2.2,.42],['beardR','jaw',2.15,2.2,-.42],
  ...Array.from({length:MANE},(_,i)=>{const t=(i/(MANE-1)-.5)*4.6;return ['mane'+i,'head',1.02,3.02+Math.cos(t)*.98,Math.sin(t)*1.12]})]
const ID=Object.fromEntries(BONES.map((b,i)=>[b[0],i])),REST=Object.fromEntries(BONES.map(b=>[b[0],V(b[2],b[3],b[4])]))

const BODY=[
  // torso
  {a:[-1.2,1.75,0],b:[-.35,1.85,0],r:.76,r2:.72,bone:'hips',color:RED,k:.35},{a:[-.35,1.86,0],b:[.25,1.92,0],r:.74,r2:.86,bone:'spine',color:RED,k:.35},
  {a:[.45,1.95,0],s:[.95,1.02,.98],r:1,bone:'chest',color:RED,k:.4},{a:[.95,1.72,0],s:[.55,.72,.68],r:1,bone:'chest',color:CREAM,fur:1.6,k:.3},
  {a:[-.9,1.32,0],b:[.3,1.3,0],r:.52,r2:.56,bone:'spine',color:CREAM,fur:1.2,k:.35},
  {a:[.75,2.25,0],b:[1.3,2.9,0],r:.82,r2:.8,bone:'neck',color:RED,k:.35},
  // head: broad skull, muzzle, cheeks and brow
  {a:[1.62,3.2,0],s:[.86,.8,.98],r:1,bone:'head',color:RED,k:.22},{a:[2.3,3.04,0],s:[.7,.31,.7],r:1,bone:'head',color:RED,fur:.4,k:.2},
  {a:[2.62,3.02,.33],s:[.36,.26,.36],r:1,m:1,side:0,bone:'head',color:CREAM,fur:.42,k:.14},{a:[2.86,3.19,0],s:[.2,.17,.3],r:1,bone:'head',color:INK,fur:0,k:.1,edge:60},
  {a:[1.85,2.86,.72],s:[.5,.42,.32],r:1,m:1,side:0,bone:'head',color:CREAM,fur:1.7,k:.2},{a:[2.02,3.68,.44],s:[.34,.17,.4],r:1,m:1,side:0,bone:'head',color:DEEP,fur:1,k:.16},
  {a:[2.24,2.79,0],s:[.72,.13,.58],r:1,bone:'head',color:GUM,fur:0,k:.05,edge:60},
  // lower jaw, sculpted hanging open
  {a:[1.75,2.45,0],b:[2.55,2.2,0],r:.34,r2:.27,bone:'jaw',color:CREAM,fur:.7,k:.1},{a:[2.25,2.26,.34],s:[.56,.18,.24],r:1,m:1,side:0,bone:'jaw',color:CREAM,fur:.6,k:.14},
  {a:[2.26,2.45,0],s:[.66,.13,.5],r:1,bone:'jaw',color:GUM,fur:0,k:.04,edge:60},
  // legs
  {a:[.6,1.85,.7],b:[.44,1.08,.96],r:.5,r2:.33,m:1,bone:'arm',color:RED,k:.24},{a:[.43,1.1,.97],b:[.7,.42,1],r:.33,r2:.27,m:1,bone:'fore',color:RED,k:.16},
  {a:[.66,.5,1],b:[.68,.44,1],r:.34,m:1,bone:'fore',color:CREAM,fur:1.9,k:.12},{a:[.82,.22,1],s:[.44,.24,.38],r:1,m:1,bone:'paw',color:CREAM,fur:.7,k:.12},
  {a:[1.12,.17,.8],r:.17,m:1,bone:'paw',color:CREAM,fur:.5,k:.09},{a:[1.2,.17,1],r:.18,m:1,bone:'paw',color:CREAM,fur:.5,k:.09},{a:[1.12,.17,1.2],r:.17,m:1,bone:'paw',color:CREAM,fur:.5,k:.09},
  {a:[-1.2,1.55,.52],b:[-.9,.95,.8],r:.62,r2:.34,m:1,bone:'leg',color:RED,k:.26},{a:[-.87,.92,.84],b:[-1.2,.42,.86],r:.32,r2:.22,m:1,bone:'shin',color:RED,k:.14},
  {a:[-1.2,.46,.86],b:[-1.2,.42,.86],r:.29,m:1,bone:'shin',color:CREAM,fur:1.8,k:.12},{a:[-1.06,.2,.86],s:[.42,.22,.33],r:1,m:1,bone:'foot',color:CREAM,fur:.7,k:.12},
  {a:[-.76,.15,.7],r:.15,m:1,bone:'foot',color:CREAM,fur:.5,k:.08},{a:[-.72,.15,.88],r:.15,m:1,bone:'foot',color:CREAM,fur:.5,k:.08},{a:[-.78,.15,1.05],r:.15,m:1,bone:'foot',color:CREAM,fur:.5,k:.08},
  // tail
  {a:[-1.75,2,0],b:[-2.28,2.6,0],r:.3,r2:.24,bone:'tail1',color:RED,k:.2},{a:[-2.3,2.62,0],b:[-2.42,3.2,0],r:.24,r2:.2,bone:'tail2',color:FLAME,k:.1}
]

// One curled lock: a flattened, tapering ribbon with volume.
function lock(out,at,dir,curl,len,width,from,to,a,b){
  const rings=7,sides=5,base=out.pos.length/3,d=dir.clone().normalize(),c0=new THREE.Color(from),c1=new THREE.Color(to),c=new THREE.Color()
  let side=V().crossVectors(d,curl);if(side.lengthSq()<1e-4)side=V(0,0,1);side.normalize()
  for(let i=0;i<=rings;i++){
    const t=i/rings,p=at.clone().addScaledVector(d,len*t).addScaledVector(curl,len*t*t)
    const tangent=d.clone().addScaledVector(curl,2*t).normalize(),up=V().crossVectors(side,tangent).normalize()
    const w=width*(i===rings?.02:(.62+.75*Math.sin(Math.min(1,t*1.5)*Math.PI*.62))*(1-t*t*.86))
    for(let j=0;j<sides;j++){
      const q=j/sides*TAU,v=p.clone().addScaledVector(side,Math.cos(q)*w).addScaledVector(up,Math.sin(q)*w*.5)
      out.pos.push(v.x,v.y,v.z);c.copy(c0).lerp(c1,Math.pow(t,.8)).multiplyScalar(.8+.2*Math.sin(q));out.col.push(c.r,c.g,c.b);out.tip.push(t)
      const k=clamp(t*1.25,0,1);out.si.push(ID[a],ID[b??a],0,0);out.sw.push(1-k,k,0,0)
      if(i<rings){const n=(j+1)%sides,o=base+i*sides;out.idx.push(o+j,o+n,o+j+sides,o+n,o+n+sides,o+j+sides)}
    }
  }
}
function locks(rand){
  const out={pos:[],col:[],tip:[],si:[],sw:[],idx:[]},r=(a,b)=>a+(b-a)*rand()
  // Three layers of flames around the skull, longest at the back.
  for(const [layer,n,x,rad,len,w,from,to] of [[0,34,.8,.9,1.3,.15,DEEP,GOLD],[0,30,.98,.94,1.1,.15,'#8c1016',FLAME],[1,34,1.16,.97,.92,.14,RED,'#ff9a2e'],[2,34,1.42,.93,.62,.12,FLAME,'#ffe0a0']])for(let i=0;i<n;i++){
    const t=((i+.5)/n-.5)*4.9+r(-.06,.06),f=(t/4.6+.5)*(MANE-1),o=V(0,Math.cos(t),Math.sin(t)*1.12)
    const at=V(x+r(-.06,.06),3.05+Math.cos(t)*rad*.86,Math.sin(t)*rad),long=len*r(.8,1.2)*(1+.18*Math.cos(t))
    lock(out,at,V(-.62+layer*.12,o.y,o.z).multiplyScalar(1),V(-.42,layer===0?.3:-.3,o.z*.12).applyAxisAngle(V(1,0,0),r(-1.3,1.3)),long,w*r(.85,1.2),from,to,'head','mane'+clamp(Math.round(f),0,MANE-1))
  }
  // Ridge down the spine.
  for(let i=0;i<17;i++){
    const t=i/16,x=.55-t*2.35,y=2.86-t*.62-Math.sin(t*3.14)*.16,bone=x>.25?'chest':x>-.6?'spine':'hips'
    for(const z of [-.11,.11])lock(out,V(x,y-.1,z),V(-.5,.95,z*3),V(-.36,-.05,0),r(.42,.6)*(1-t*.25),.13,FLAME,GOLD,bone)
  }
  // Tail like a torch.
  for(let i=0;i<54;i++){
    const t=i/54*TAU*4,h=i/54,o=V(Math.cos(t),0,Math.sin(t)),at=V(-2.36-h*.06,2.75+h*.62,0).addScaledVector(o,.14)
    lock(out,at,V(o.x*.95,1,o.z*.95),V(-o.x*.5,.35,-o.z*.5),r(.75,1.25),.15,i%3?FLAME:RED,i%2?GOLD:'#ffe3a0','tail2','tail3')
  }
  // Beard, elbows, hocks, brows and ear tufts.
  for(let i=0;i<15;i++){const z=(i/14-.5)*1.02,b=z<-.25?'beardR':z>.25?'beardL':'beard';lock(out,V(2.42-Math.abs(z)*.6,2.16,z),V(.12,-1,z*.5),V(-.3,0,0),r(.42,.66)*(1.15-Math.abs(z)*.5),.12,CREAM,i%2?'#ffffff':GOLD,'jaw',b)}
  for(const [k,s] of [[1,'L'],[-1,'R']]){
    for(let i=0;i<6;i++)lock(out,V(.3-i*.02,1.28-i*.12,(.98+(i%2?.12:-.1))*k),V(-1,-.28,.2*k*(i%2?1:-1)),V(-.1,.3,0),r(.4,.58),.12,RED,GOLD,'fore'+s)
    for(let i=0;i<5;i++)lock(out,V(-1.14-i*.03,.8-i*.09,(.86+(i%2?.08:-.08))*k),V(-1,.05,0),V(-.05,.3,0),r(.3,.44),.1,FLAME,GOLD,'shin'+s)
    for(let i=0;i<7;i++){const t=i/6;lock(out,V(2.2-t*.1,3.74+Math.sin(t*3)*.05,(.12+t*.66)*k),V(.3-t*.5,.8,(t-.2)*1.1*k),V(-.4,.12,.18*k),r(.3,.44),.12,'#fff3d6',GOLD,'brow'+s)}
    for(let i=0;i<7;i++){const t=i/6-.5;lock(out,V(1.3+t*.18,3.7,(.84+Math.abs(t)*.05)*k),V(t*.9-.1,.75,.62*k),V(-.1,.1,.05*k),r(.44,.6),.13,DEEP,CREAM,'ear'+s)}
    for(let i=0;i<6;i++){const t=i/5;lock(out,V(1.98-t*.28,2.8-t*.1+.12,(.86+t*.12)*k),V(-.5,-.42+t*.3,.75*k),V(-.25,.05,0),r(.34,.52),.13,CREAM,'#ffe2a6','head')}
  }
  const g=new THREE.BufferGeometry();for(const [k,d,n] of [['position',out.pos,3],['color',out.col,3],['tip',out.tip,1],['skinWeight',out.sw,4]])g.setAttribute(k,new THREE.Float32BufferAttribute(d,n))
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(out.si,4));g.setIndex(out.idx);g.computeVertexNormals();return g
}
function horn(points,r0,r1,ribs){
  const curve=new THREE.CatmullRomCurve3(points.map(p=>V(...p))),g=new THREE.TubeGeometry(curve,22,1,9),n=22,p=g.attributes.position,c=V()
  for(let i=0;i<=n;i++){curve.getPointAt(i/n,c);const t=i/n,r=(r0+(r1-r0)*t)*(1+(ribs?.1*Math.sin(t*ribs):0))*(t>.97?.2:1);for(let j=0;j<=9;j++){const k=i*10+j;p.setXYZ(k,c.x+(p.getX(k)-c.x)*r,c.y+(p.getY(k)-c.y)*r,c.z+(p.getZ(k)-c.z)*r)}}
  g.computeVertexNormals();return g
}
function hard(){
  const h=new Parts(ID),g=new Parts(ID),cone=(r,l)=>new THREE.ConeGeometry(r,l,9,2),ivory='#fff2d2'
  for(const k of [1,-1]){
    const s=k>0?'L':'R'
    // Fangs, tusks and the small rows between them.
    h.add(cone(.12,.56),ivory,{at:[2.74,2.6,.42*k],turn:[0,0,Math.PI+.08],bone:'head'}).add(cone(.105,.46),ivory,{at:[2.6,2.62,.46*k],turn:[.14*k,0,-.1],bone:'jaw'})
    for(let i=0;i<4;i++)h.add(cone(.07,.24),ivory,{at:[2.5-i*.17,2.67,(.5-i*.01)*k],turn:[0,0,Math.PI],bone:'head'}).add(cone(.062,.2),ivory,{at:[2.4-i*.16,2.58,(.47+i*.005)*k],bone:'jaw'})
    for(let i=0;i<2;i++)h.add(cone(.066,.22),ivory,{at:[2.92-i*.05,2.72,(.09+i*.17)*k],turn:[0,0,Math.PI],bone:'head'}).add(cone(.058,.18),ivory,{at:[2.78-i*.04,2.48,(.09+i*.17)*k],bone:'jaw'})
    for(const [bone,x,y,zs] of [['paw'+s,1.31,.13,[.8,1,1.2]],['foot'+s,-.6,.11,[.69,.88,1.06]]])for(const z of zs)h.add(cone(.065,.26),'#3a2a22',{at:[x+(Math.abs(z-1)<.05||z===.88?.09:0),y,z*k],turn:[0,0,-1.85],bone})
    h.add(new THREE.SphereGeometry(.07,8,6),'#0c0306',{at:[3.0,3.2,.14*k],scale:[.7,.8,1],bone:'head'})
    // Lids are domes that roll over the eyes.
    h.add(new THREE.SphereGeometry(.4,18,8,0,TAU,0,1.5),'#7d0c16',{at:[2.17,3.42,.44*k],turn:[0,0,.75],bone:'lid'+s})
    g.add(new THREE.TorusGeometry(.395,.035,6,26),GOLD,{at:[2.17,3.42,.44*k],turn:[Math.PI/2,.75,0,'ZXY'],bone:'lid'+s})
    g.add(horn([[1.45,3.8,.42*k],[1.3,4.2,.66*k],[1.12,4.5,.98*k],[1.36,4.82,1.1*k],[1.62,4.92,.98*k]],.19,.03,44),'#f7cf74',{bone:'head',tone:(p,i)=>.72+.28*Math.sin(p.getY(i)*46)})
  }
  h.add(new THREE.SphereGeometry(1,14,8),'#e2536a',{at:[2.1,2.6,0],scale:[.42,.075,.28],turn:[0,0,-.28],bone:'tongue'}).add(new THREE.SphereGeometry(1,14,8),'#e2536a',{at:[2.5,2.5,0],scale:[.36,.07,.25],turn:[0,0,-.34],bone:'tongue2'})
  // Forehead mirror, muzzle whorls, collar and its ridiculous bell.
  g.add(new THREE.CylinderGeometry(.2,.24,.07,20),GOLD,{at:[2.12,3.92,0],turn:[0,0,-1.02],bone:'head'}).add(new THREE.TorusGeometry(.21,.045,8,22),GOLD,{at:[2.14,3.94,0],turn:[Math.PI/2,.55,0],bone:'head'})
  for(let i=0;i<13;i++){const t=(i/12-.5)*3.9;h.add(new THREE.SphereGeometry(.13,10,8),i%2?'#d11f22':'#f7efe0',{at:[1.16+Math.cos(t)*.42-.1,2.02-Math.cos(t)*.42+.05,Math.sin(t)*.98],bone:'chest'})}
  g.add(new THREE.SphereGeometry(.3,20,14),GOLD,{at:[1.62,1.42,0],bone:'chest'}).add(new THREE.TorusGeometry(.3,.045,8,26),GOLD,{at:[1.62,1.42,0],turn:[Math.PI/2,0,0],bone:'chest'})
  h.add(new THREE.BoxGeometry(.08,.05,.34),'#1a0a08',{at:[1.76,1.17,0],turn:[0,0,.55],bone:'chest'})
  // Lacquer scales over the back and haunches, each with a gold lip.
  const plate=(x,y,z,nx,ny,nz,size,bone,i)=>{
    const m=new THREE.Matrix4(),n=V(nx,ny,nz).normalize(),b=V(-1,.12,0).addScaledVector(n,-V(-1,.12,0).dot(n)).normalize(),side=V().crossVectors(n,b)
    const tilt=n.clone().multiplyScalar(.93).addScaledVector(b,-.34).normalize(),fwd=V().crossVectors(side,tilt);m.makeBasis(fwd.negate(),tilt,side).setPosition(x,y,z)
    const disc=new THREE.SphereGeometry(size,10,6);disc.scale(1.05,.24,.86)
    h.add(disc,new THREE.Color(TEAL).lerp(new THREE.Color('#19a08a'),i%3*.3),{matrix:m,bone})
    const lip=new THREE.TorusGeometry(size*.86,size*.1,5,14,Math.PI*1.1);lip.rotateX(Math.PI/2);lip.rotateY(Math.PI*.55+Math.PI/2);lip.scale(1.05,1,.9);g.add(lip,GOLD,{matrix:m,bone})
  }
  let count=0
  for(let i=0;i<9;i++)for(let j=0;j<6;j++){
    const t=i/8,x=.35-t*1.95,a=(j/5-.5)*1.7+(i%2?.15:-.15)*(j<3?-1:1),R=(1.08-t*.1)*(1-.05*Math.sin(t*3)),cy=1.86-t*.08;if(Math.abs(a)<.17)continue
    plate(x,cy+Math.cos(a)*R,Math.sin(a)*R*.98,-.1,Math.cos(a),Math.sin(a),.21,x>.1?'chest':x>-.65?'spine':'hips',count++)
  }
  for(const k of [1,-1])for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    const y=1.95-i*.27,x=.86-j*.27-(i%2)*.1;plate(x,y,(1.36-i*.03-Math.abs(j-1)*.07)*k,.05*(1-j),.2-i*.1,k,.17,'arm'+(k>0?'L':'R'),count++)
    plate(-.98-j*.25+(i%2)*.1,1.8-i*.25,(1.25-Math.abs(j-1)*.08-i*.03)*k,.05*(1-j),.25-i*.12,k,.17,'leg'+(k>0?'L':'R'),count++)
  }
  return [h.build(),g.build()]
}

let cache
function geometry(quality){
  let n=7;const rand=()=>(n=(n*16807)%2147483647)/2147483647
  const cell={high:.082,medium:.098,low:.12}[quality]
  if(cache?.cell!==cell){const [solid,gold]=hard();cache={cell,body:sculpt(BODY,{min:[-2.9,-.1,-1.6],max:[3.3,4.3,1.6],cell:3.2/Math.round(3.2/cell)},ID),mane:locks(rand),solid,gold}}
  return cache
}
const EYE=`
  varying vec3 vN,vV;uniform vec3 look;uniform float mood,time,power;
  void main(){vec3 n=normalize(vN);float d=acos(clamp(dot(n,normalize(look)),-1.,1.));
    vec3 r=normalize(cross(look,vec3(0,1,0))),u=cross(r,look);vec2 q=vec2(dot(n,r),dot(n,u));
    vec3 c=mix(vec3(1.,.93,.72),vec3(1.,.72,.25),smoothstep(.95,.62,d));
    c=mix(c,mix(vec3(1.,.42,.04),vec3(1.,.9,.3),.5+.5*sin(atan(q.y,q.x)*18.))*1.15,smoothstep(.62,.57,d));
    float slit=length(q*vec2(2.5,1.05));c=mix(c,vec3(.03,.0,.0),smoothstep(.36,.3,slit));
    if(mood>.5&&mood<1.5)c=mix(vec3(1.,.16,.03)*1.6,vec3(1.,.85,.4)*2.,smoothstep(.34,.1,slit))*(.9+.2*sin(time*14.));
    if(mood>1.5){float a=atan(q.y,q.x),s=sin(a+d*16.-time*9.);c=mix(vec3(1.,.96,.85),vec3(.1,.02,.05),smoothstep(-.1,.2,s)*step(d,1.05));}
    c*=power;vec3 h=normalize(vec3(.35,.75,.5));c+=vec3(1.)*smoothstep(.965,.985,dot(n,h));
    float rim=smoothstep(.0,.45,dot(normalize(vV),vec3(0,0,1)));c*=mix(.45,1.,rim);
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

export class Beast{
  constructor(scene,quality){
    const G=geometry(quality),shells={high:12,medium:8,low:5}[quality]
    this.group=new THREE.Group();this.spin=new THREE.Group();this.rig=new THREE.Group()
    this.spin.position.y=1.7;this.rig.position.set(-.5,-1.7,0);this.group.add(this.spin);this.spin.add(this.rig);scene.add(this.group)
    this.bones=BONES.map(([name,parent,x,y,z])=>{const b=new THREE.Bone();b.name=name;const p=parent?REST[parent]:V();b.position.set(x-p.x,y-p.y,z-p.z);return b})
    this.b=Object.fromEntries(this.bones.map(b=>[b.name,b]))
    BONES.forEach(([name,parent])=>{if(parent)this.b[parent].add(this.b[name]);else this.rig.add(this.b[name])})
    const inverse=BONES.map(b=>new THREE.Matrix4().makeTranslation(-b[2],-b[3],-b[4]))
    this.skeleton=new THREE.Skeleton(this.bones,inverse)
    this.u={uHurt:{value:0},uRage:{value:0},uLit:{value:0},uTime:{value:0},uShells:{value:shells},uFlow:{value:V()}}
    const skin=(geo,mat,shadow=true)=>{const m=new THREE.SkinnedMesh(geo,mat);m.bind(this.skeleton,new THREE.Matrix4());m.frustumCulled=false;m.castShadow=shadow;m.receiveShadow=true;this.rig.add(m);return m}
    const layered=new THREE.InstancedBufferGeometry();for(const [k,a] of Object.entries(G.body.attributes))layered.setAttribute(k,a);layered.setIndex(G.body.index);layered.instanceCount=shells
    this.own=[layered]
    skin(G.body,this.fur(false));skin(layered,this.fur(true),false)
    skin(G.mane,this.surface({roughness:.62},'attribute float tip;varying float vTip;','vTip=tip;','varying float vTip;',`
      float strand=.72+.42*vnoise(vec3(vObj.x*9.,vObj.y*9.,vObj.z*34.)+vObj*13.);diffuseColor.rgb*=strand*mix(.55,1.12,vTip);
      glowing+=vec3(1.,.3,.05)*uRage*smoothstep(.35,1.,vTip)*(1.1+.6*sin(uTime*9.+vObj.x*8.+vObj.y*6.));`))
    skin(G.solid,this.surface({roughness:.24,metalness:.05},'','','',`diffuseColor.rgb*=.8+.3*vnoise(vObj*11.);glowing+=vec3(1.,.22,.03)*uRage*step(diffuseColor.r*1.6,diffuseColor.g)*(.7+.5*sin(uTime*7.-vObj.x*5.));`))
    skin(G.gold,this.surface({roughness:.24,metalness:.92},'','','','diffuseColor.rgb*=.78+.3*vnoise(vObj*14.);'))
    this.eyes()
    this.pose={y:0,pitch:0,roll:0,bend:0,twist:0,chest:0,neck:0,head:0,yaw:0,tilt:0,jaw:.12,brow:0,lid:0,puff:0,spread:0,tongue:0,tail:0}
    this.feet=['armL','armR','legL','legR'].map((n,i)=>({hip:this.b[n],knee:this.b[['foreL','foreR','shinL','shinR'][i]],paw:this.b[['pawL','pawR','footL','footR'][i]],front:i<2,side:i%2?-1:1,
      phase:[0,.5,.5,0][i],rest:REST[['pawL','pawR','footL','footR'][i]].clone(),at:V(),up:0}))
    for(const f of this.feet){const names=[f.hip.name,f.knee.name,f.paw.name];f.d0=REST[names[1]].clone().sub(REST[names[0]]);f.d1=REST[names[2]].clone().sub(REST[names[1]]);f.l0=f.d0.length();f.l1=f.d1.length();f.d0.normalize();f.d1.normalize()}
    // Secondary motion: each spring drags its bone towards where physics left it.
    this.springs=[...Array.from({length:MANE},(_,i)=>{const n='mane'+i,o=REST[n].clone().sub(V(1.4,3.02,0));return [n,V(-.55,o.y,o.z).normalize(),.9,70,7]}),['earL',V(-.1,.75,.6).normalize(),.5,120,8],['earR',V(-.1,.75,-.6).normalize(),.5,120,8],
      ['beard',V(.05,-1,0),.6,60,6],['beardL',V(.05,-1,.2).normalize(),.6,60,6],['beardR',V(.05,-1,-.2).normalize(),.6,60,6],['tail1',V(-.65,.76,0).normalize(),.7,90,8],['tail2',V(-.18,.98,0).normalize(),.7,60,6],['tail3',V(.02,1,0),.7,45,5]]
      .map(([n,dir,len,k,c])=>({bone:this.b[n],dir,len,k,c,tip:null,v:V()}))
    this.stride=0;this.air=0;this.wag=0;this.blink=2;this.hurtT=0;this.speed=0;this.freeze=0;this.mouth=V();this.t=0
  }
  surface(params,vHead,vMain,fHead,body){
    const m=new THREE.MeshStandardMaterial({vertexColors:true,envMapIntensity:1.6,...params}),key=body.length+vHead
    m.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,this.u)
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vObj;uniform float uShells,uTime;uniform vec3 uFlow;'+vHead).replace('#include <begin_vertex>','#include <begin_vertex>\nvObj=position;'+vMain)
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vObj;uniform float uHurt,uRage,uLit,uTime;vec3 glowing;\n'+NOISE+fHead)
        .replace('#include <color_fragment>','#include <color_fragment>\nglowing=vec3(0.);'+body+'\ndiffuseColor.rgb*=1.-uRage*.42;')
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          float edge=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);
          totalEmissiveRadiance+=glowing+diffuseColor.rgb*edge*.55+vec3(.35,.85,1.)*edge*uLit*.9+vec3(1.,.75,.6)*uHurt*.7;`)
    }
    m.customProgramCacheKey=()=>'nian'+key;return m
  }
  // Shell fur: the same strands sampled from the bind pose on every layer.
  fur(shell){
    return this.surface({roughness:.86},'attribute float fur;varying float vH,vFur;',shell?`
      float h=(float(gl_InstanceID)+1.)/uShells;vH=h;vFur=fur;float len=.15*fur;
      transformed+=normal*h*len+(vec3(-.55,-.5,0.)+uFlow)*h*h*len;`:'vH=0.;vFur=fur;','varying float vH,vFur;',`
      float n1=vnoise(vObj*vec3(26.,30.,30.)),n2=vnoise(vObj*vec3(58.,66.,66.)+4.),clump=vnoise(vObj*6.);
      float strand=n1*.62+n2*.45;
      ${shell?'if(vFur<.12||strand<vH*(.86-.22*clump)+.12)discard;':''}
      float stripe=smoothstep(.56,.7,vnoise(vec3(vObj.x*5.,vObj.y*1.4,abs(vObj.z)*1.4)));
      if(vFur>.8)diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.5,.35,.4),stripe*.65*step(diffuseColor.g*2.2,diffuseColor.r));
      diffuseColor.rgb*=mix(${shell?'.5':'.42'},1.18,vH)*(.82+.4*clump);if(vFur<.12)diffuseColor.rgb*=1.5;
      glowing+=vec3(1.,.2,.03)*uRage*stripe*.55*(.7+.5*sin(uTime*6.+vObj.x*4.));`)
  }
  eyes(){
    const g=new THREE.BufferGeometry(),list=[1,-1].map(k=>{const s=new THREE.SphereGeometry(.34,24,16);s.setAttribute('dir',s.attributes.position.clone());s.translate(.82,.47,.44*k);return s})
    const merged=THREE.BufferGeometryUtils.mergeGeometries(list);list.forEach(s=>s.dispose());g.dispose()
    this.eyeU={look:{value:V(1,0,0)},mood:{value:0},time:{value:0},power:{value:.74}}
    this.eye=new THREE.Mesh(merged,new THREE.ShaderMaterial({uniforms:this.eyeU,fragmentShader:EYE,vertexShader:'attribute vec3 dir;varying vec3 vN,vV;void main(){vN=normalize(dir);vV=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'}))
    this.own.push(merged);this.b.head.add(this.eye)
    this.fire=new THREE.Mesh(new THREE.SphereGeometry(.3,14,10),new THREE.MeshBasicMaterial({color:new THREE.Color('#ff7a1e').multiplyScalar(3)}));this.fire.position.set(.75,-.3,0);this.fire.visible=false;this.b.head.add(this.fire)
  }
  aim(bone,from,dir){
    const q=this.q??=new THREE.Quaternion(),p=this.p??=V(),s=this.s??=V()
    bone.parent.matrixWorld.decompose(p,q,s);q.invert()
    bone.quaternion.setFromUnitVectors(from,(this.w??=V()).copy(dir).normalize().applyQuaternion(q));bone.updateMatrix();bone.matrixWorld.multiplyMatrices(bone.parent.matrixWorld,bone.matrix)
  }
  hurt(n){this.hurtT=Math.min(1,this.hurtT+n);if(n>=.6)this.freeze=.11}
  // at: smoothed body; act: s.act; prey: what the eyes follow.
  update(at,act,dt,t,prey){
    if(this.freeze>0){this.freeze-=dt;this.group.position.x+=Math.sin(t*120)*.05;return}
    this.t=t;const P={y:0,pitch:0,roll:0,bend:0,twist:0,chest:0,neck:0,head:0,yaw:0,tilt:0,jaw:.36+Math.sin(t*1.7)*.05,brow:.3,lid:0,puff:Math.sin(t*2.1)*.02,spread:0,tongue:0,tail:0}
    const move=act.over==='beast'?'boast':act.move,m=act.mt||0,ml=act.ml||1,f=clamp(m/ml,0,1),c=Math.cos(at.a),s=Math.sin(at.a)
    const fwd=(at.vx||0)*c+(at.vz||0)*s,side=-(at.vx||0)*s+(at.vz||0)*c,speed=Math.hypot(fwd,side)
    this.speed=damp(this.speed,speed,9,dt);const run=clamp(this.speed/6,0,1),charging=move==='charge',flying=['air','dunk','dead'].includes(move)
    const rate=charging?1.5:1.18-.12*run;this.stride=(this.stride+this.speed*dt/(1.05+run*1.25)*(charging?.62:1))%1
    const ph=this.stride*TAU;let k=12,mood=act.rage?1:0
    P.y=-.1*run+Math.abs(Math.sin(ph))*.13*run+Math.sin(t*2.1)*.025;P.roll=Math.sin(ph)*.055*run;P.bend=Math.sin(ph)*.1*run;P.pitch=Math.sin(ph*2)*.03*run
    P.neck=-.12*run+Math.sin(ph*2+1)*.06*run;P.head=Math.sin(ph*2+.4)*.07*run;P.tail=Math.sin(t*2.6)*.35;P.jaw+=run*.08+Math.max(0,Math.sin(ph*2))*.08*run
    if(prey){const a=Math.atan2(prey.z-at.z,prey.x-at.x)-at.a;P.yaw=clamp(Math.atan2(Math.sin(a),Math.cos(a)),-.7,.7)*.75}
    if(act.rage){P.brow=.8;P.jaw+=.16;P.y+=Math.sin(t*31)*.012}
    if(move==='brace'){P.y=-.42;P.pitch=-.17;P.neck=-.45;P.head=.28;P.brow=1;P.jaw=.22;P.tail=1+Math.sin(t*22)*.35;P.spread=.12;P.yaw=0;P.roll=Math.sin(t*40)*.02}
    if(charging){P.y=-.2+Math.sin(ph*2)*.16;P.pitch=-.08+Math.sin(ph*2)*.13;P.neck=-.5;P.head=.34;P.brow=1;P.jaw=.62;P.yaw=0;P.tongue=.7;k=16}
    if(move==='skid'){P.pitch=.13;P.y=-.35;P.neck=.2;P.jaw=.5;P.spread=.2}
    if(move==='inhale'){P.pitch=.2*ease(f);P.neck=.34*f;P.head=.25*f;P.jaw=.02;P.puff=.17*f;P.brow=1;P.y=-.12;P.yaw=0}
    if(move==='roar'){const w=Math.sin(t*70)*.03;P.pitch=-.05;P.neck=-.25;P.head=.2+w;P.jaw=1.02+w;P.brow=1;P.puff=-.06;P.tongue=1;P.y=-.25;P.yaw=w;k=26}
    if(move==='spit'){P.neck=.4*f;P.head=.38*f;P.jaw=.4*f;P.puff=.1*f;P.pitch=.1*f;P.brow=.7}
    if(move==='puff'){P.neck=-.35;P.head=-.05;P.jaw=.9;P.brow=.7;P.pitch=-.05;k=30}
    if(move==='crouch'){P.y=-.62;P.pitch=.06;P.neck=.15;P.head=.2;P.brow=1;P.spread=.15;k=24}
    if(move==='leap'){const up=clamp((at.vy||0)/10,-1,1);P.pitch=.42*up;P.neck=-.1-.35*up;P.head=.12;P.jaw=.75;P.brow=1;P.spread=.28;P.tongue=.6;P.bend=0;k=12}
    if(move==='land'){P.y=-.72*(1-f);P.pitch=-.1*(1-f);P.neck=-.35;P.jaw=.6;P.spread=.35;P.brow=1;k=34}
    if(move==='howl'||move==='boast'){const b=move==='boast',w=Math.sin(t*(b?7:60))*(b?.2:.03);P.pitch=b?.5:.62;P.neck=.42;P.head=.42;P.jaw=1.05;P.brow=1;P.tongue=1;P.y=.05;P.roll=b?w:0;P.twist=w;P.tail=b?Math.sin(t*14)*1.2:.6;P.yaw=0;k=11}
    if(move==='stun'){mood=2;P.y=-.66;P.pitch=.2;P.roll=Math.sin(t*3.1)*.1;P.neck=Math.sin(t*3.4)*.22-.1;P.yaw=Math.cos(t*3.4)*.5;P.tilt=Math.sin(t*3.4)*.32;P.jaw=.72;P.lid=.42;P.tongue=1.5;P.brow=-.6;P.spread=.42;P.tail=-.7}
    if(flying){mood=2;P.jaw=1;P.tongue=1.4;P.brow=-1;P.spread=.55;P.neck=.25;P.bend=Math.sin(t*9)*.16;P.yaw=Math.sin(t*7)*.3}
    if(move==='morph'){P.pitch=.55;P.neck=.4;P.jaw=1;P.brow=1;P.head=.3}
    const p=this.pose;for(const key in P)p[key]=damp(p[key],P[key],k,dt)
    // Whole-body tumble while airborne; it always finds its feet on the way out.
    const want=move==='dunk'?2.9:move==='air'||move==='dead'?this.air+dt*5.4:0
    if(move==='air'||move==='dead')this.air=want%TAU;else if(move==='dunk')this.air=damp(this.air,want,14,dt);else{if(this.air>Math.PI)this.air-=TAU;this.air=damp(this.air,0,9,dt)}
    this.group.position.set(at.x,at.y||0,at.z);this.group.rotation.y=-at.a;this.spin.rotation.x=this.air
    const b=this.b
    b.root.position.y=p.y+(this.air?-.1:0);b.root.rotation.x=p.roll;b.hips.rotation.set(0,p.bend*.6,p.pitch);b.hips.updateMatrix()
    b.spine.rotation.set(p.twist,-p.bend*.6,p.pitch*.12);b.spine.scale.setScalar(1);b.chest.rotation.set(0,-p.bend*.7,p.chest-p.pitch*.25);b.chest.scale.setScalar(1+p.puff)
    b.neck.rotation.set(0,-p.yaw*.45+p.bend*.4,p.neck-p.pitch*.35);b.head.rotation.set(p.tilt,-p.yaw*.6,p.head-p.neck*.45);b.head.scale.setScalar(1.14/(1+p.puff))
    // The jaw is modelled half open: 0 is shut and 1 is a full scream.
    b.jaw.rotation.z=.4-p.jaw*1.22;const loll=Math.sin(t*11)*.1*p.tongue
    b.tongue.rotation.set(0,loll,-.1-p.tongue*.16);b.tongue2.rotation.set(0,loll*2,-.1-p.tongue*.42);b.tongue2.scale.setScalar(1+p.tongue*.28)
    for(const [n,q] of [['L',1],['R',-1]]){b['brow'+n].rotation.set(p.brow*.34*q,0,-p.brow*.1);b['brow'+n].position.y=REST.browL.y-REST.head.y-p.brow*.07;b['lid'+n].rotation.set(p.brow*.3*q,0,-(this.lids(dt)+p.lid)*1.45-Math.max(0,p.brow)*.22)}
    this.group.updateMatrixWorld(true)
    this.legs(at,p,run,charging,flying||move==='leap',move,fwd,side,speed,rate,m,t)
    this.spring(dt,t,p,at)
    if(prey){const l=b.head.worldToLocal((this.lw??=V()).set(prey.x,(prey.y||0)+.8,prey.z)).normalize();l.x=Math.max(.72,l.x);this.eyeU.look.value.lerp(l.normalize(),1-Math.exp(-dt*9)).normalize()}
    this.hurtT=Math.max(0,this.hurtT-dt*4.5);this.u.uHurt.value=this.hurtT;this.u.uRage.value=damp(this.u.uRage.value,act.rage&&!act.over?1:0,3,dt);this.u.uLit.value=damp(this.u.uLit.value,Math.min(1.4,(act.lit||0)*.3),6,dt);this.u.uTime.value=this.eyeU.time.value=t
    this.eyeU.mood.value=mood;this.eyeU.power.value=mood===1?1.25:.74+this.u.uLit.value*.2
    this.fire.visible=move==='spit'||move==='puff'||act.rage&&(move==='inhale'||move==='brace');this.fire.scale.setScalar(.35+.75*f+Math.sin(t*50)*.08)
    b.head.localToWorld(this.mouth.set(1.35,-.35,0))
  }
  lids(dt){this.blink-=dt;if(this.blink<-.16)this.blink=1.4+Math.random()*3.4;return this.blink<0?1-Math.abs(this.blink+.08)/.08:0}
  legs(at,p,run,charging,loose,move,fwd,side,speed,rate,m,t){
    const root=this.rig,v=this.a1??=V(),e=this.a2??=V(),d=this.a3??=V(),pole=this.a4??=V(),n=Math.max(.01,speed),scale=this.group.scale.x
    this.landed=null
    for(const f of this.feet){
      v.copy(f.rest);v.z+=f.side*p.spread*(f.front?.8:.5)
      if(loose){
        const w=t*13+f.phase*TAU;v.y+=move==='leap'?(f.front?.62:.3):.7+Math.sin(w)*.26;v.x+=move==='leap'?(f.front?.5:-.45):Math.cos(w)*.34;v.z+=f.side*.18
      }else{
        const phase=(this.stride+(charging?(f.front?0:.46)+(f.side>0?.07:0):f.phase))%1,stance=.56,reach=(charging?.95:.5+.2*run)*run
        let x,up=0
        if(phase<stance)x=1-2*phase/stance;else{const q=(phase-stance)/(1-stance);x=-1+2*ease(q);up=Math.sin(q*Math.PI)}
        if(phase<.1&&f.up>.25&&run>.35)this.landed=f;f.up=phase>=stance?1:Math.max(0,f.up-.2)
        v.x+=x*reach*fwd/n;v.z+=x*reach*side/n*.7;v.y+=up*(charging?.5:.36)*run
        if(move==='brace'&&f===this.feet[0]){const q=(m*3.4)%1;v.x+=.35-q*.8;v.y+=Math.max(0,Math.sin(q*TAU+2.4))*.4}
        if(p.pitch>.4&&f.front){v.y+=1.35+Math.sin(t*9+f.side)*.2;v.x+=.35;v.z-=f.side*.12}
      }
      // Paws are placed in the rig, so they stay planted while the body moves.
      if(p.pitch>.4&&f.front||loose){e.copy(v);root.localToWorld(e)}else{e.copy(v);root.localToWorld(e);if(!this.air)e.y=Math.max(e.y,(at.y||0)+.24*scale)}
      f.hip.getWorldPosition?.(d);d.setFromMatrixPosition(f.hip.matrixWorld)
      const l0=f.l0*scale,l1=f.l1*scale,to=v.copy(e).sub(d),len=clamp(to.length(),Math.abs(l0-l1)+.05,(l0+l1)*.995);to.normalize()
      pole.set(f.front?-1:1,.15,f.side*.35).transformDirection(root.matrixWorld);pole.addScaledVector(to,-pole.dot(to)).normalize()
      const a=(l0*l0-l1*l1+len*len)/(2*len),h=Math.sqrt(Math.max(0,l0*l0-a*a)),foot=(this.a5??=V()).copy(d).addScaledVector(to,len)
      e.copy(d).addScaledVector(to,a).addScaledVector(pole,h)
      this.aim(f.hip,f.d0,d.subVectors(e,d));this.aim(f.knee,f.d1,d.subVectors(foot,e))
      const q=this.q2??=new THREE.Quaternion(),g=this.q3??=new THREE.Quaternion();f.knee.matrixWorld.decompose(this.p,q,this.s);root.getWorldQuaternion(g);f.paw.quaternion.copy(q.invert().multiply(g));f.at.copy(foot)
    }
  }
  spring(dt,t,p,at){
    const o=this.b1??=V(),q=this.q4??=new THREE.Quaternion(),want=this.b2??=V(),n=Math.max(1,Math.ceil(dt/.017)),h=dt/n
    this.springs.forEach((s,i)=>{
      s.bone.parent.matrixWorld.decompose(this.p??=V(),q,this.s??=V());o.copy(s.bone.position).applyMatrix4(s.bone.parent.matrixWorld)
      want.copy(s.dir)
      if(i>=MANE+5){const w=p.tail*(i-MANE-4)*.28;want.z+=w;want.x-=Math.min(0,p.tail)*.5;want.normalize()}
      else if(i<MANE){want.x-=this.speed*.018;want.y+=Math.sin(t*2.3+i)*.04;want.normalize()}
      want.applyQuaternion(q).multiplyScalar(s.len).add(o)
      if(!s.tip||s.tip.distanceToSquared(want)>9){s.tip=want.clone();s.v.set(0,0,0)}
      for(let j=0;j<n;j++){s.v.x+=((want.x-s.tip.x)*s.k-s.v.x*s.c)*h;s.v.y+=((want.y-s.tip.y)*s.k-s.v.y*s.c-3*Math.sign(s.dir.y+1))*h;s.v.z+=((want.z-s.tip.z)*s.k-s.v.z*s.c)*h;s.tip.addScaledVector(s.v,h)}
      this.aim(s.bone,s.dir,want.subVectors(s.tip,o))
    })
    const c=Math.cos(at.a),n2=Math.sin(at.a);this.u.uFlow.value.set(-clamp(((at.vx||0)*c+(at.vz||0)*n2)*.09,-1.2,1.2),clamp((at.vy||0)*-.07,-1,1),0)
  }
  dispose(){
    this.own.forEach(g=>g.dispose());this.fire.geometry.dispose()
    this.group.traverse(o=>{if(o.material&&!o.material.userData.shared)o.material.dispose()})
    for(const k of ['body','mane','solid','gold'])cache?.[k].dispose()
    this.skeleton.dispose();this.group.removeFromParent()
  }
}
