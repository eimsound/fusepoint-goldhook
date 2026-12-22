// The K-10 carbine. One recipe serves the first-person model, with its moving
// bolt, magazine and trigger hand, and the lighter copy that operators carry.
// Origin is the pistol grip, +X is the muzzle, sight line at y=.113.
import * as THREE from '../../vendor/three.js'
import {Build} from './build.js'
import {built} from './surface.js'

const {PI,sin,cos,exp,min,max,sqrt}=Math
export const SIGHT=.113,MUZZLE=[.6,.052,0]
const DARK='#2b3135',METAL='#5a6166',SAND='#8d7a57'
export function carbine(b,fine=true){
  const n=fine?18:7,r=fine?.0022:.004,steel=(c=METAL,o)=>b.use(c,'steel',{wear:.34,...o}),poly=(c=DARK,o)=>b.use(c,'rubber',{rough:.52,wear:.3,...o})
  // Receiver, magazine well, ejection port.
  steel('#33393d',{rough:.42});b.box(.07,.062,0,.25,.036,.036,.006);b.box(.05,.03,0,.2,.034,.034,.005);b.box(.1,.012,0,.066,.05,.033,.005)
  steel('#6d6a60',{rough:.3});b.box(.075,.06,.0186,.066,.017,.002,.001)
  if(fine){
    steel('#262b2e');b.at(.112,.055,.019,0,-.25);b.box(0,0,0,.012,.02,.006,.002);b.end();b.tube([.122,.034,.015],[.122,.034,.022],.0055,.005,10)
    for(const [x,y] of [[.02,.026],[.14,.024],[-.03,.05]])b.tube([x,y,-.0195],[x,y,.0195],.0042,.0042,10)
    b.use('#c9c2a8','paint',{wear:.2});for(let i=0;i<3;i++)b.box(.0,.036-i*.007,.0174,.016-i*.004,.0016,.001,0)
    // Panel breaks, stamped lines and a New Year sticker on the side the player sees.
    for(const s of [-1,1]){b.use('#0f1214','rubber');b.box(.07,.0455,s*.0179,.246,.0018,.0012,0);b.box(-.012,.062,s*.0181,.0016,.034,.0012,0);b.box(.158,.062,s*.0181,.0016,.034,.0012,0);for(let i=0;i<5;i++)b.box(.082+i*.0085,.012,s*.0166,.003,.034,.0012,0)}
    steel('#4a5157');b.box(.118,.066,-.0186,.052,.012,.002,.001);b.box(.03,.066,-.0186,.026,.012,.002,.001)
    b.at(.066,.064,-.0186,0,0,PI/4);b.use('#e8b64a','gold').box(0,0,0,.021,.021,.0012,0);b.use('#c4161c','paint',{wear:.2}).box(0,0,-.0004,.0186,.0186,.0012,0);b.use('#e8b64a','gold');for(const i of [-1,0,1]){b.box(i*.004,0,-.0012,.0014,.011,.0004,0);b.box(0,i*.004,-.0012,.011,.0014,.0004,0)}b.end()
    b.use('#ffb35a','glow',{rough:.12}).tube([-.028,.03,.0168],[-.028,.03,.0185],.0036,.003,10)
  }
  // Handguard: hollow octagon with cooling slots and a sand-coloured shell.
  b.use(SAND,'paint',{wear:.38,rough:.5});b.box(.31,.05,0,.22,.034,.042,.009)
  if(fine){
    b.use('#14181a','rubber');for(const s of [-1,1])for(let i=0;i<6;i++)b.box(.228+i*.033,.051,s*.0207,.021,.0085,.0022,.001)
    steel('#383f43');for(let i=0;i<8;i++)b.box(.222+i*.025,.0315,0,.013,.007,.021,.0015)
    b.use('#14181a','rubber');for(let i=0;i<4;i++)b.box(.25+i*.045,.0675,0,.024,.002,.012,0)
  }
  // Top rail
  steel('#2c3235');b.box(.16,.0825,0,.42,.006,.019,.0015);if(fine)for(let i=0;i<26;i++)b.box(-.035+i*.0157,.0875,0,.0085,.005,.021,.001)
  // Barrel, gas block, brake
  steel('#3b4145',{rough:.3});b.tube([.4,.052,0],[.545,.052,0],.0085,.0085,n);b.box(.435,.06,0,.026,.032,.02,.004);b.tube([.535,.052,0],[.6,.052,0],.0145,.0135,n,{bore:.0062})
  if(fine){b.use('#0c0e10','rubber');for(const s of [-1,1])for(let i=0;i<3;i++)b.box(.551+i*.015,.056,s*.0135,.007,.012,.003,.001);steel('#5a6267');b.torus(.533,.052,0,.001,.0155,8,8)}
  // Stock and buffer tube
  steel('#32383c');b.tube([-.05,.058,0],[-.2,.058,0],.0125,.0125,n)
  poly('#2b3034')
  b.at(-.2,.03,0);b.box(.03,.028,0,.1,.03,.03,.007);b.box(-.03,.004,0,.036,.108,.034,.009);b.at(.028,-.012,0,0,0,.42);b.box(0,0,0,.115,.018,.024,.005);b.end()
  b.use('#15181a','rubber');b.box(-.05,.004,0,.012,.112,.032,.004);b.end()
  // Grip and trigger guard
  poly();b.at(-.006,-.03,0,0,0,-.33);b.loft([[-.055,.021,.0135],[-.03,.0185,.0145],[0,.0185,.015],[.036,.021,.014]],fine?14:8,2.6);b.end()
  steel('#262b2e');b.box(.045,-.012,0,.056,.004,.011,.001);b.box(.071,-.002,0,.004,.022,.011,.001);b.at(.036,.001,0,0,0,.2);b.box(0,0,0,.005,.024,.006,.0015);b.end()
  // Weapon light and pressure pad
  steel('#2b3033');b.tube([.33,.052,.034],[.405,.052,.034],.0115,.0135,n);b.box(.35,.052,.024,.034,.014,.012,.003);b.use('#dfeeff','glow',{rough:.4}).tube([.404,.052,.034],[.4065,.052,.034],.0112,.0112,n)
  // Team tag so a carried rifle also reads from behind.
  b.use('#fff','team').box(.31,.0505,-.0213,.12,.005,.002,0);b.box(.31,.0505,.0213,.12,.005,.002,0);b.box(-.2,.075,0,.05,.004,.018,0)
  // Holographic sight: open window, the dot is drawn by the overlay at screen centre.
  const y=SIGHT;steel('#2a2f33',{rough:.45});b.box(.035,.0895,0,.074,.009,.032,.003)
  for(const s of [-1,1])b.box(.05,y-.001,s*.0215,.036,.04,.0028,.0012)
  b.box(.05,y+.0195,0,.04,.0032,.0442,.0014);for(const s of [-1,1]){b.at(.05,y+.016,s*.0175,.78*s);b.box(0,0,0,.038,.0026,.009,0);b.end()}
  if(fine){b.box(.012,.0925,0,.022,.011,.026,.003);b.use('#7be0d4','glow',{rough:.05}).tube([.012,.0975,-.013],[.012,.0975,-.0142],.003,.003,8);steel('#4a5257');b.tube([.02,.0925,.016],[.02,.0925,.021],.006,.006,12);b.tube([.055,.0925,.016],[.055,.0925,.021],.006,.006,12)}
}
export function magazine(b,fine=true){
  // Curved clear-sided magazine: the brass inside is part of the look.
  b.use('#3a3f3c','rubber',{rough:.35,wear:.3});const row=t=>[.1+t*t*.03,-.012-t*.135]
  for(let i=0;i<5;i++){const a=row(i/5),c=row((i+1)/5);b.beam([a[0],a[1],0],[c[0],c[1],0],.024,.055-(i===4?.001:0),fine?.003:0)}
  if(fine){b.use('#c08a3a','gold',{rough:.3});for(let i=0;i<8;i++){const a=row(.12+i*.1);b.tube([a[0]-.02,a[1],.0118],[a[0]+.019,a[1]+.003,.0118],.0042,.0036,7)}
    b.use('#1f2325','rubber');for(let i=1;i<5;i++){const a=row(i/5);b.box(a[0],a[1],0,.058,.005,.0265,.001)}}
  b.use('#c4391f','paint',{wear:.4}).at(.13,-.15,0,0,0,.2).box(0,0,0,.064,.012,.029,.003).end()
}
// One finger is a single skin swept along a bending centre line, so it stays
// continuous through the joints. Angles turn from +Y towards the palm side, +X.
const FABRIC='#4f5c66',LEATHER='#2d3338',THREAD='#a3aba6'
const step3=(a,b,t)=>{t=max(0,min(1,(t-a)/(b-a)));return t*t*(3-2*t)}
function finger(b,[x,y,z],len,r,[a,p,q],drift=0){
  const T=[0,.1,.22,.32,.4,.48,.58,.67,.74,.81,.88,.94,.98,1],path=[],bend=t=>a+p*step3(.26,.52,t)+q*step3(.6,.84,t)
  T.forEach((t,i)=>{
    if(i){const l=(t-T[i-1])*len,h=bend((t+T[i-1])/2);x+=sin(h)*l;y+=cos(h)*l;z+=drift*l}
    const joint=exp(-(((t-.39)/.07)**2))+exp(-(((t-.72)/.06)**2)),k=(1.03-.2*t+joint*.05)*(t<.88?1:sqrt(max(.004,1-((t-.88)/.121)**2)))
    path.push([[x,y,z],r*k,r*k*.97])
  })
  b.use(FABRIC,'cloth',{wear:.2}).sweep(path,12)
  // Folded cloth at the joints and a flat seam over the fingertip.
  b.use(LEATHER,'cloth',{wear:.2});for(const [i,w] of [[4,.16],[8,.14]]){const [s,k]=path[i],e=path[i+1][0],m=v=>s.map((o,j)=>o+(e[j]-o)*v);b.sweep([[m(-w),k*.99],[s,k*1.035],[m(w),k*.99]],12)}
  // Padding on the back of the first two bones.
  for(const [i,l] of [[2,.2],[6,.17],[10,.12]]){const h=bend(T[i]),[c,k]=path[i];b.at(c[0]-cos(h)*k*.86,c[1]+sin(h)*k*.86,c[2],0,0,PI/2-h);b.use(LEATHER,'cloth',{wear:.2}).box(0,0,0,len*l,.0062,r*1.3,.0026);b.end()}
}
// Gloved hand. Palm at the origin, fingers curl around local Z. side: -1 left, 1 right.
export function glove(b,side){
  b.use(FABRIC,'cloth',{wear:.2}).loft([[-.05,.019,.027],[-.036,.0195,.03],[-.012,.0195,.0385,.0,-side*.002],[.018,.018,.0445],[.036,.0145,.0445],[.046,.007,.041]],20,2.7)
  b.use(LEATHER,'cloth',{wear:.2,rough:.86}).box(.0165,-.002,0,.008,.062,.066,.003)
  // Back of the hand: one padded guard with stitched ribs, then the wrist strap.
  b.at(-.0185,.018,0,0,0,-.06);b.use(LEATHER,'cloth',{wear:.2}).box(0,0,0,.0085,.03,.078,.0036);b.use(THREAD,'cloth');for(const y of [-.0165,.0165])b.box(.0012,y,0,.004,.0012,.074,0);b.end()
  b.use(LEATHER,'cloth',{wear:.2});for(let i=0;i<3;i++)b.box(-.0195,-.013-i*.0085,0,.0045,.0052,.05-i*.005,.0018)
  const flex=side>0?[[.02,.95,.95],[.06,1.5,1.05],[.06,1.5,1.05],[.06,1.5,1.05]]:[[.3,1.2,.8],[.3,1.24,.82],[.32,1.26,.82],[.36,1.28,.84]]
  for(let i=0;i<4;i++)finger(b,[-.001,.034-(i===3?.004:0),-.0325+i*.0217],[.083,.09,.086,.072][i],[.0111,.0113,.011,.0101][i],flex[i])
  // Thumb crosses in front of the palm.
  const s=-side,p=side>0?[[.002,-.034,s*.024],[.014,-.024,s*.035],[.029,-.011,s*.0385],[.041,.004,s*.037],[.0465,.02,s*.034],[.048,.034,s*.031],[.0485,.043,s*.0295],[.0485,.0465,s*.029]]
    :[[-.002,-.03,s*.024],[.01,-.024,s*.036],[.024,-.017,s*.046],[.038,-.011,s*.055],[.05,-.008,s*.065],[.058,-.006,s*.073],[.062,-.005,s*.079],[.0635,-.0045,s*.0815]],R=[.0125,.0142,.0134,.0122,.0118,.0108,.007,.0012]
  b.use(FABRIC,'cloth',{wear:.2}).sweep(p.map((v,i)=>[v,R[i]]),12)
  // Leather panel and a red stitch along the side that faces the player.
  const [ox,oy]=side>0?[1,0]:[.4,-.92],over=(from,to,lift,r)=>p.slice(from,to).map(([x,y,z],i,a)=>[[x+R[i+from]*lift*ox,y+R[i+from]*lift*oy,z],i&&i<a.length-1?r:r*.35])
  b.use(LEATHER,'cloth',{wear:.2,rough:.86}).sweep(over(1,6,.42,.0096),12);b.use('#c4232a','cloth',{rough:.7}).sweep(over(1,6,1.24,.0011),5)
}
const V=(x,y,z)=>new THREE.Vector3(x,y,z),ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t),span=(t,a,b)=>ease((t-a)/(b-a))
export class Arms{
  constructor(scene,shared){
    this.material=built(shared,{fog:0,freq:3.4,droplets:true,clean:1,team:'#5fe0d8'});this.root=new THREE.Group();this.root.name='carbine';scene.add(this.root);this.parts=[]
    const part=(draw,parent=this.root)=>{const b=new Build();draw(b);const m=new THREE.Mesh(b.geometry(),this.material);m.frustumCulled=false;parent.add(m);this.parts.push(m.geometry);return m}
    this.gun=new THREE.Group();this.root.add(this.gun);part(b=>carbine(b),this.gun)
    this.mag=part(b=>magazine(b),this.gun)
    this.bolt=part(b=>{b.use('#8b8f8c','steel',{rough:.22,wear:.3});b.box(.075,.06,.0192,.06,.013,.0025,.001);b.use('#2a2f32','steel');b.box(-.048,.074,0,.014,.008,.038,.002)},this.gun)
    // Lucky charm: a tiny gold ingot and knot swinging from the sling loop.
    this.charm=part(b=>{b.use('#c4161c','cloth');b.tube([0,0,0],[0,-.03,0],.0013,.0013,6);b.at(0,-.036,0,0,0,PI/4);for(const s of [-1,1]){b.torus(s*.0035,0,0,.0052,.0014,12,6);b.torus(0,s*.0035,0,.0052,.0014,12,6)}b.end()
      b.use('#e8b64a','gold',{rough:.2});b.at(0,-.056,0);b.loft([[-.006,.004,.004],[-.004,.0085,.006],[.001,.0135,.0075],[.0045,.0185,.0085],[.0035,.013,.006]],16);b.ball(0,.0035,0,.0075,.0065,.006,12,8);b.end()
      b.use('#c4161c','cloth');for(let i=-2;i<3;i++)b.tube([i*.0018,-.062,0],[i*.0036,-.088,i*.001],.0009,.0006,4)},this.gun)
    this.charm.position.set(.205,.03,-.026)
    const sleeve=(side)=>b=>{
      // Forearm runs back from the wrist: cuff, bracelet, folded sleeve.
      const e=[-.44,-.03,0];b.use(LEATHER,'cloth',{wear:.2,rough:.86}).ball(0,0,0,.0285,.0285,.034,14,8);b.use(FABRIC,'cloth',{wear:.2}).limb([-.012,0,0],[-.075,-.003,0],[[0,.03,.036],[.5,.031,.036],[1,.036,.04]],20)
      b.use(LEATHER,'cloth',{wear:.2}).limb([-.05,-.002,0],[-.068,-.003,0],[[0,.0355,.0395],[1,.0365,.0405]],20)
      b.use('#46525a','cloth',{wear:.62});b.limb([-.072,-.003,0],e,[[0,.036,.039],[.06,.043,.046],[.12,.04,.043],[.2,.046,.049],[.34,.047,.05],[.42,.052,.054],[.55,.053,.055],[.7,.06,.062],[1,.066,.068]],22)
      if(side<0){b.use('#d2191f','cloth',{rough:.6});b.limb([-.088,-.0035,0],[-.097,-.004,0],[[0,.0405,.044],[.5,.0432,.0465],[1,.0405,.044]],20);b.use('#e8b64a','gold',{rough:.2}).ball(-.0925,.036,-.018,.0075,.0075,.0075,12,8);b.ball(-.0925,.033,.02,.006,.006,.006,10,8)}
      else{b.use('#1d2123','rubber',{rough:.35}).limb([-.09,-.0035,0],[-.106,-.004,0],[[0,.041,.0445],[1,.042,.0455]],20);b.box(-.098,.042,0,.034,.01,.034,.004);b.use('#5fd8cf','glow',{rough:.05}).box(-.098,.0475,0,.024,.001,.024,0)}
      b.use('#fff','teamCloth').limb([-.2,-.012,0],[-.225,-.0135,0],[[0,.055,.057],[1,.0565,.0585]],22)
    }
    this.right=part(b=>glove(b,1));this.left=part(b=>glove(b,-1));this.armR=part(sleeve(1));this.armL=part(sleeve(-1))
    this.kick=this.rise=this.sway=this.roll=0;this.swing=[0,0];this.muzzle=V(0,0,0);this.old=null;this.blast=0;this.step=0;this.push=V(0,0,0)
  }
  place(mesh,x,y,z,rx,ry,rz){mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,rz,'YXZ')}
  fire(){this.kick=1;this.blast=1;this.rise=min(1.6,this.rise+1);this.roll=(Math.random()-.5)*.05}
  // Camera looks down -Z here; the carbine group turns +X into -Z.
  update(p,dt,zoom,yaw,pitch,camera,narrow){
    const o=this.old||{yaw,pitch},ty=max(-.09,min(.09,(yaw-o.yaw)*.55/max(dt,.004)/60)),tp=max(-.07,min(.07,(pitch-o.pitch)*.5/max(dt,.004)/60));this.old={yaw,pitch}
    const k=1-exp(-dt*13);this.sway+=(ty-this.sway)*k;this.tilt=(this.tilt||0)+(tp-(this.tilt||0))*k
    this.kick*=exp(-dt*17);this.rise*=exp(-dt*7.5);this.blast*=exp(-dt*26);this.roll*=exp(-dt*9)
    const speed=min(1,Math.hypot(p.vx,p.vy)/155),still=1-zoom*.88;this.step+=dt*(4+speed*8.5);this.run=(this.run||0)+(speed-(this.run||0))*(1-exp(-dt*9))
    const bob=this.run*still,bx=sin(this.step)*.0075*bob,by=Math.abs(cos(this.step))*.0095*bob+sin(performanceNow(dt,this)*1.6)*.0014*still
    const dash=this.dash=(this.dash||0)+((p.dashing>0?1:0)-(this.dash||0))*(1-exp(-dt*16))
    // Hip to sight. In portrait the hip pose moves in so the gun stays on screen.
    const z=ease(zoom),hx=narrow?.06:.096,mix=(a,b)=>a+(b-a)*z
    this.root.position.copy(camera.position);this.root.quaternion.copy(camera.quaternion)
    let gx=mix(hx,0),gy=mix(narrow?-.162:-.128,-SIGHT),gz=mix(narrow?-.27:-.24,-.19),roll=mix(-.045,0),yw=mix(.035,0),pt=mix(.018,0)
    const r=p.reload>0?1-p.reload/p.reloadMax:0,on=p.reload>0,lift=on?span(r,0,.16)*(1-span(r,.82,1)):0
    gx+=-lift*.03;gy+=lift*.02;roll+=lift*-.42;gz-=lift*.05;pt+=lift*.3;yw+=lift*.2
    gx+=bx-this.sway*.12+dash*.02;gy+=-by-this.tilt*.12-dash*.05;roll+=this.sway*1.5*still-bx*2.2+this.roll+dash*.42;yw+=-this.sway*.7*still;pt+=this.tilt*.7*still-dash*.3
    // The sight must stay on the crosshair, so recoil while aiming is mostly a straight push.
    gz+=this.kick*mix(.052,.03);pt+=this.rise*mix(.05,.004);gy+=this.rise*mix(.004,0)
    const slap=on?exp(-Math.abs(r-.62)*46)*.016+exp(-Math.abs(r-.86)*60)*.012:0;gy+=slap;roll+=slap*3
    this.gun.position.set(gx,gy,gz);this.gun.rotation.set(0,0,0,'YXZ');this.gun.quaternion.setFromEuler(new THREE.Euler(pt,yw,roll,'YXZ')).multiply(TURN)
    this.gun.updateMatrix()
    // Magazine out, fresh one in, then the charging handle.
    const out=span(r,.17,.3),back=span(r,.44,.62),gone=on?max(0,out-back):0
    this.mag.visible=!on||gone<.98;this.mag.position.set(gone*-.03,-gone*.24,0);this.mag.rotation.z=gone*.5
    const pull=on?span(r,.74,.82)*(1-span(r,.85,.89)):0;this.bolt.position.x=-(this.kick>.25?this.kick*.034:0)-pull*.05-(p.ammo||on&&r<.86?0:.034)
    const w=(x,y,z)=>V(x,y,z).applyMatrix4(this.gun.matrix)
    // Right hand rides the grip, left hand the foregrip or the magazine.
    const g=w(-.034,-.034,.022);this.right.position.copy(g);this.right.quaternion.copy(this.gun.quaternion).multiply(GRIP)
    const reach=on?span(r,.02,.15)*(1-span(r,.64,.72)):0,knob=on?span(r,.68,.75)*(1-span(r,.88,.96)):0
    const m=w(.118-gone*.03,-.1-gone*.24,-.03),f=w(.3,.014,-.016),c=w(-.035-pull*.05,.07,-.045)
    this.left.position.copy(f).lerp(m,reach).lerp(c,knob);this.left.quaternion.copy(this.gun.quaternion).multiply(TMP.copy(FORE).slerp(MAGQ,reach).slerp(BOLT,knob))
    // Elbows stay with the body, so forearms always leave through the bottom of the frame.
    const arm=(m,hand,x,y,z)=>{const a=V(-.004,-.042,0).applyQuaternion(hand.quaternion).add(hand.position),d=a.clone().sub(V(x,y,z)).normalize(),n=V(0,1,0).applyQuaternion(this.gun.quaternion).addScaledVector(d,-d.dot(V(0,1,0).applyQuaternion(this.gun.quaternion))).normalize();m.position.copy(a);m.quaternion.setFromRotationMatrix(M.makeBasis(d,n,V(0,0,0).crossVectors(d,n)))}
    arm(this.armL,this.left,narrow?-.15:-.2,-.56,mix(-.3,-.24));arm(this.armR,this.right,mix(.3,.24),-.4,.1)
    // Pendulum driven by weapon motion.
    const s=this.swing,ax=(gx-(this.lx??gx))/max(dt,.004),want=-ax*.5-roll*1;this.lx=gx;s[1]+=((want-s[0])*95-s[1]*4.5)*min(dt,.033);s[0]+=s[1]*min(dt,.033);this.charm.rotation.set(max(-1.2,min(1.2,s[0]+this.kick*.25)),0,-pt-this.kick*.5)
    this.root.updateMatrixWorld(true);this.muzzle.set(MUZZLE[0]+.02,MUZZLE[1],0).applyMatrix4(this.gun.matrixWorld)
    this.root.visible=!p.dead
  }
  dispose(){for(const g of this.parts)g.dispose();this.material.dispose();this.root.removeFromParent()}
}
const performanceNow=(dt,o)=>o.age=(o.age||0)+dt
const Q=(x,y,z)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z,'YXZ')),TURN=Q(0,PI/2,0),TMP=new THREE.Quaternion(),M=new THREE.Matrix4()
// Palm normal, finger direction and finger row, given in carbine axes, then a wrist turn.
const hold=(x,y,z,turn)=>turn.multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(...x),V(...y),V(...z))))
const GRIP=hold([0,0,-1],[1,0,0],[0,-1,0],Q(0,.28,.34)),FORE=hold([0,1,0],[0,0,1],[1,0,0],Q(.5,.62,.1)),MAGQ=hold([0,0,1],[1,0,0],[0,1,0],Q(0,-.42,.5)),BOLT=hold([0,0,1],[1,0,0],[0,1,0],Q(.2,-.55,.62))
