// Live scene behind the menus of the festive games. The chosen relative stands in the
// snowy village and gets into trouble. The same set doubles as the mirror for the
// character picker and as the yard where a whole room gathers before a match.
import * as THREE from '../../vendor/three.js'
import {Stage,release} from '../kit/engine.js'
import {Hero} from '../kit/character.js'
import {material,glow} from '../kit/materials.js'
import {goods,lantern,rocket} from '../kit/props.js'
import {Fx} from '../kit/fx.js'
import {CAST} from '../cast.js'
const FRONT=Math.PI/2,GOODS=['fish','bun','orange','envelope'],calm=matchMedia('(prefers-reduced-motion:reduce)')
const rand=(a,b)=>a+Math.random()*(b-a),any=list=>list[Math.random()*list.length|0]
const mix=(a,b,k)=>a+(b-a)*k,turn=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k
const put=(o,x,y,z,ry=0)=>{o.position.set(x,y,z);o.rotation.y=ry;return o}
export const solid=(g,m,x=0,y=0,z=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;return o}
export const box=(w,h,d,r=.05)=>new THREE.RoundedBoxGeometry(w,h,d,2,Math.min(r,w/2.1,h/2.1,d/2.1))

// Brushed characters on red paper, painted into a canvas at start-up.
export function banner(text,w,h,{vertical=false,ink='#1a0b08',tilt=0}={}){
  const c=document.createElement('canvas'),k=150;c.width=w*k;c.height=h*k
  const g=c.getContext('2d'),n=[...text];g.fillStyle='#c81f1c';g.fillRect(0,0,c.width,c.height)
  for(let i=0;i<260;i++){g.fillStyle=`rgba(255,${190+Math.random()*50|0},90,${Math.random()*.16})`;g.fillRect(Math.random()*c.width,Math.random()*c.height,2,2)}
  g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle'
  const step=vertical?c.height/n.length:c.width/n.length,size=Math.min(step*.86,(vertical?c.width:c.height)*.84)
  g.font=`900 ${size}px "STKaiti","KaiTi","Kaiti SC","Songti SC",serif`
  n.forEach((t,i)=>{g.save();g.translate(vertical?c.width/2:step*(i+.5),vertical?step*(i+.5):c.height/2);g.rotate(tilt);g.fillText(t,0,size*.04);g.restore()})
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4
  return new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map,roughness:.8}))
}
function snowCap(w,d,h=.3){
  const g=new THREE.BoxGeometry(w,h,d,14,2,6),p=g.attributes.position
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),up=p.getY(i)>0;p.setY(i,p.getY(i)+(up?.05*Math.sin(x*2.3+z)+.04*Math.sin(z*3.1):-.09*Math.abs(Math.sin(x*3.4+z*.7))))}
  g.computeVertexNormals();return g
}
export function house(w,h,d,warm){
  const g=new THREE.Group(),wall=material('plaster',{color:'#a99683',wear:'#6d5647',snow:.1}),wood=material('wood'),red=material('lacquer')
  g.add(solid(box(w,h,d,.06),wall,0,h/2),solid(box(w+.1,.5,d+.1,.04),material('brick'),0,.25))
  const slope=Math.atan2(1.25,d/2+.5),len=Math.hypot(1.25,d/2+.5)+.12
  for(const s of [-1,1]){
    const roof=new THREE.Group();roof.add(solid(box(w+.9,.14,len,.03),material('tile'),0,0),solid(snowCap(w+.82,len-.08),material('snow'),0,.2))
    roof.position.set(0,h+.62,s*(d/4+.24));roof.rotation.x=s*slope;g.add(roof)
  }
  for(const s of [-1,1]){const gable=new THREE.Shape([new THREE.Vector2(-d/2,0),new THREE.Vector2(d/2,0),new THREE.Vector2(0,1.2)]),m=solid(new THREE.ShapeGeometry(gable),wall,s*(w/2-.01),h);m.rotation.y=s*Math.PI/2;g.add(m)}
  const z=d/2
  g.add(solid(box(1.24,2,.12),red,0,1,z),solid(box(.05,1.9,.14,.01),material('wood',{color:'#4b1a16'}),0,1,z+.02))
  for(const s of [-1,1])g.add(solid(new THREE.TorusGeometry(.07,.018,8,18),material('gold'),s*.16,1.02,z+.09),solid(box(.12,2.2,.16),wood,s*.7,1.1,z+.02))
  g.add(solid(box(1.62,.14,.2),wood,0,2.14,z+.04))
  for(const s of [-1,1]){
    const x=s*(w/2-.95),pane=new THREE.Mesh(new THREE.PlaneGeometry(.95,.9),glow(warm,1.5));put(pane,x,1.45,z+.02);g.add(pane)
    for(const [bw,bh,bx,by] of [[1.1,.08,0,.48],[1.1,.08,0,-.48],[.08,1,-.51,0],[.08,1,.51,0],[.045,.95,0,0],[.95,.045,0,.12]])g.add(solid(box(bw,bh,.08,.015),wood,x+bx,1.45+by,z+.05))
    g.add(solid(snowCap(1.2,.2,.1),material('snow'),x,.99,z+.12))
  }
  return g
}
function table(){
  const g=new THREE.Group(),dark=material('wood',{color:'#5a2b1b'})
  g.add(solid(new THREE.CylinderGeometry(1.15,1.15,.09,40),material('lacquer'),0,.86),solid(new THREE.CylinderGeometry(1.1,1.02,.1,40),dark,0,.78),solid(new THREE.CylinderGeometry(.5,.5,.05,28),material('steel',{color:'#c9ccd0'}),0,.93))
  for(let i=0;i<4;i++){const a=i*1.5708+.785,l=solid(new THREE.CylinderGeometry(.05,.07,.78,10),dark,Math.cos(a)*.75,.39,Math.sin(a)*.75);g.add(l)}
  const food=[['#c9622a','skin'],['#e9e0c4','dough'],['#7da544','cloth'],['#c63a22','lacquer'],['#f0b04a','dough'],['#a8452a','skin']]
  food.forEach(([color,look],i)=>{
    const a=i*1.047,x=Math.cos(a)*.78,z=Math.sin(a)*.78,m=material(look,{color})
    g.add(solid(new THREE.CylinderGeometry(.24,.15,.06,24),material('porcelain'),x,.935,z))
    for(let k=0;k<7;k++){const b=k*.9,s=k?.075:.1;g.add(solid(new THREE.SphereGeometry(s,10,8),m,x+Math.cos(b)*(k?.1:0),.98+(k?0:.05),z+Math.sin(b)*(k?.1:0)))}
  })
  g.add(solid(new THREE.CylinderGeometry(.3,.22,.2,28),material('steel',{color:'#d8a24a'}),0,1.05),solid(new THREE.CylinderGeometry(.27,.27,.02,28),material('lacquer',{color:'#b3261a'}),0,1.15))
  return g
}
function snowman(){
  const g=new THREE.Group(),snow=material('snow'),dark=material('rubber')
  g.add(solid(new THREE.SphereGeometry(.62,24,18),snow,0,.5),solid(new THREE.SphereGeometry(.42,24,18),snow,0,1.32))
  const nose=solid(new THREE.ConeGeometry(.06,.34,10),material('skin',{color:'#ee7a24',wear:'#b8500e'}),0,1.3,.52);nose.rotation.x=Math.PI/2;g.add(nose)
  for(const s of [-1,1])g.add(solid(new THREE.SphereGeometry(.05,10,8),dark,s*.15,1.45,.37))
  // Somebody's wok. It was not asked for.
  const wok=solid(new THREE.SphereGeometry(.46,24,10,0,6.2832,0,1.25),material('steel',{color:'#4a4d50'}),0,1.44);g.add(wok)
  const grip=solid(new THREE.CylinderGeometry(.035,.035,.5,8),material('wood'),.58,1.62);grip.rotation.z=-1.25;g.add(grip)
  for(const s of [-1,1]){const arm=solid(new THREE.CylinderGeometry(.018,.03,.8,6),material('wood'),s*.8,1.02);arm.rotation.z=-s*1.05;g.add(arm)}
  const scarf=solid(new THREE.TorusGeometry(.36,.075,10,24),material('cloth'),0,1.02);scarf.rotation.x=Math.PI/2;g.add(scarf)
  return g
}
function snowfall(n){
  const g=new THREE.BufferGeometry(),p=new Float32Array(n*3),k=new Float32Array(n)
  for(let i=0;i<n;i++){p.set([rand(-13,13),rand(0,11),rand(-12,7)],i*3);k[i]=Math.random()}
  g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('k',new THREE.BufferAttribute(k,1))
  const m=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:{value:0},h:{value:700}},
    vertexShader:'attribute float k;uniform float t,h;varying float a;void main(){vec3 p=position;p.y=mod(p.y-t*(.55+k*.7),11.);p.x+=sin(t*(.4+k)+k*40.)*.45;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=(.028+k*.045)*h/max(.6,-m.z);a=smoothstep(0.,.6,p.y)*(.45+.5*k);}',
    fragmentShader:'varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.93,.96,1.,a*smoothstep(1.,.2,d));}'}))
  m.frustumCulled=false;return m
}

// One relative with just enough physics for slapstick.
class Actor{
  constructor(scene,skin,x,z,opts){
    this.hero=new Hero(skin,opts);this.skin=skin;scene.add(this.hero.group);this.pile=[];this.goal=null;this.wait=0
    this.p={x,y:0,z,vx:0,vy:0,vz:0,a:FRONT,size:1,stack:[],sway:0,ground:true,dash:0,tumble:0,inv:0,skin}
  }
  hop(v=6.2){if(this.p.ground&&!(this.p.tumble>0)){this.p.vy=v;this.p.ground=false}}
  fling(vx,vz,vy=7,time=1.1){Object.assign(this.p,{vx,vz,vy,tumble:time,ground:false,dash:0})}
  step(dt,t,face){
    const p=this.p
    p.dash=Math.max(0,p.dash-dt);p.tumble=Math.max(0,p.tumble-dt);this.wait=Math.max(0,this.wait-dt)
    if(p.tumble<=0&&p.dash<=0){
      const g=this.goal,dx=g?g.x-p.x:0,dz=g?g.z-p.z:0,d=Math.hypot(dx,dz),go=g&&!this.wait&&d>.09,v=go?Math.min(g.speed||3.2,d*5+.3):0,k=1-Math.exp(-dt*11)
      p.vx=mix(p.vx,go?dx/d*v:0,k);p.vz=mix(p.vz,go?dz/d*v:0,k)
      if(g&&!go&&!this.wait&&d<=.09){this.goal=null;g.done?.()}
      p.a=turn(p.a,go?Math.atan2(dz,dx):face??FRONT,1-Math.exp(-dt*9))
    }else if(p.tumble>0){const k=Math.exp(-dt*(p.ground?3.4:.6));p.vx*=k;p.vz*=k}
    p.vy-=24*dt;p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt
    if(p.y<=0){p.y=0;p.vy=p.tumble>.3&&p.vy<-5?-p.vy*.4:0;p.ground=p.vy===0}
    this.hero.update(p,dt,t);this.balance(t)
  }
  balance(t){
    const {stack,sway}=this.p
    while(this.pile.length>stack.length)release(this.pile.pop())
    while(this.pile.length<stack.length){const g=goods(stack[this.pile.length]);this.pile.push(g);this.hero.group.add(g)}
    this.pile.forEach((g,i)=>{const k=(i+1)*.055;g.position.set(Math.sin(t*7)*sway*k*i,1.78+i*.3,Math.cos(t*5.7)*sway*k*i);g.rotation.set(Math.cos(t*5.7)*sway*.16,i*.7,Math.sin(t*7)*sway*.16)})
  }
  dispose(){this.pile.forEach(release);this.hero.dispose()}
}
// Framing per pose: eye, look, field of view and a lens shift in screen fractions that
// keeps the subject clear of the menu. Wide first, then upright phones.
const POSES={
  home:[{eye:[.6,1.5,7.4],look:[0,1.25,0],fov:36,shift:[.19,.05]},{eye:[.35,1.5,9],look:[0,1.1,0],fov:36,shift:[0,-.235]}],
  mirror:[{eye:[.25,1.35,5.5],look:[0,1,0],fov:34,shift:[.22,.04]},{eye:[.2,1.4,9.4],look:[0,1,0],fov:36,shift:[0,-.285]}],
  crowd:[{eye:[.3,2.9,13.4],look:[0,.95,-.6],fov:36,shift:[.262,.02]},{eye:[0,3.5,17],look:[0,.9,-.9],fov:36,shift:[0,-.3]}]
}
class Village{
  constructor(el,drawn){
    this.drawn=drawn
    this.canvas=document.createElement('canvas');this.canvas.className='villageView';el.append(this.canvas)
    const q=new URLSearchParams(location.search).get('q')||undefined
    this.stage=new Stage(this.canvas,{quality:q,mood:'night'});this.scene=this.stage.scene;this.fx=new Fx(this.scene)
    this.view={eye:new THREE.Vector3(0,3,14),look:new THREE.Vector3(0,1,0),fov:40,shift:[0,0]};this.fresh=true
    this.extras=[];this.junk=[];this.guests=new Map();this.pose='home';this.next=2.2;this.faceAt=0;this.t=0;this.pointer=0
    this.build()
    this.move=e=>{this.pointer=(e.clientX/innerWidth-.5)*2};addEventListener('pointermove',this.move,{passive:true})
    this.prev=performance.now();this.frame=this.frame.bind(this);this.raf=requestAnimationFrame(this.frame)
  }
  build(){
    const s=this.scene,set=this.set=new THREE.Group();s.add(set)
    const ground=new THREE.PlaneGeometry(70,50,90,60);ground.rotateX(-Math.PI/2);const p=ground.attributes.position
    for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),far=Math.max(0,Math.hypot(x*.8,z+1)-5.5);p.setY(i,far*.05+Math.min(1,far*.3)*(.16*Math.sin(x*.9+z*.4)+.12*Math.sin(z*1.3)))}
    ground.computeVertexNormals();set.add(solid(ground,material('snow')))
    const yard=solid(new THREE.CircleGeometry(3.4,40),material('snow',{color:'#c9cde0',wear:'#8f8fae'}),0,.012,.3);yard.rotation.x=-Math.PI/2;yard.castShadow=false;set.add(yard)
    const main=put(house(6.4,2.7,3.4,'#ffb14d'),-.6,0,-5.4)
    const top=put(banner('开席大吉',1.5,.4),0,2.42,1.84),left=put(banner('饺子吃光吃汤圆',.28,1.75,{vertical:true}),-.7,1.16,1.86),right=put(banner('红包抢完抢主桌',.28,1.75,{vertical:true}),.7,1.16,1.86)
    const luck=put(banner('福',.62,.62,{tilt:-Math.PI/4}),0,1.36,1.82);luck.rotation.z=Math.PI/4
    main.add(top,left,right,luck);set.add(main,put(house(4.6,2.3,3,'#ffc46b'),-7.6,.25,-6.2,.42),put(house(4.8,2.4,3,'#ff9f45'),6.6,.2,-6,-.38))
    const chimney=solid(box(.55,1.3,.55),material('brick',{snow:.5}),1.6,4,-.5);main.add(chimney)
    set.add(put(table(),2.35,0,-1.05),put(snowman(),-1.95,0,-2.3,.42))
    for(const [x,z,a] of [[1.2,-.35,.4],[3.5,-.6,1.2],[2.7,-2.4,.1]])set.add(put(solid(new THREE.CylinderGeometry(.24,.27,.46,20),material('wood',{color:'#8a5430'})),x,.23,z,a))
    this.lamps=[]
    for(const [x0,y0,x1,y1,z,n] of [[-7,4.3,3.9,4.1,-2.9,8],[3.9,4.1,9,4.5,-2.9,4]]){
      const pts=[];for(let i=0;i<=16;i++){const u=i/16;pts.push(new THREE.Vector3(mix(x0,x1,u),mix(y0,y1,u)-Math.sin(u*Math.PI)*.75,z))}
      set.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),24,.014,5),material('rubber')))
      for(let i=0;i<n;i++){const u=(i+.5)/n,l=lantern(.62);l.position.set(mix(x0,x1,u),mix(y0,y1,u)-Math.sin(u*Math.PI)*.75-.34,z);this.lamps.push(l);set.add(l)}
    }
    for(const x of [-7,3.9,9]){const pole=solid(new THREE.CylinderGeometry(.06,.08,4.4,10),material('wood'),x,2.2,-2.9);set.add(pole)}
    const warm=new THREE.PointLight('#ff9a4a',20,13,1.7);warm.position.set(1.2,3.1,-1.6);const door=new THREE.PointLight('#ffb765',7,9,1.8);door.position.set(-1.2,2.3,-2.6);set.add(warm,door)
    this.snow=snowfall(matchMedia('(pointer:coarse)').matches?320:620);s.add(this.snow)
    this.star=new Actor(s,this.skin=village.skin,0,0)
  }
  size(){const w=this.canvas.clientWidth||1,h=this.canvas.clientHeight||1;return [w,h,w<h]}
  frame(now){
    this.raf=requestAnimationFrame(this.frame)
    // Menus do not need sixty frames. Half rate keeps ten phones cool in the lobby.
    if(document.hidden||now-this.prev<30)return
    const dt=Math.min(.06,(now-this.prev)/1000);this.prev=now
    if(this.stage.lost)return
    this.t+=dt;const t=this.t
    if(!calm.matches)this.direct(dt)
    const crowd=this.pose==='crowd',face=FRONT-this.pointer*.5
    this.star.hero.group.visible=!crowd
    if(!crowd)this.star.step(dt,t,this.pose==='mirror'?FRONT+Math.sin(t*.7)*.55:face)
    for(const a of this.extras)a.step(dt,t,a.p.a);for(const a of this.guests.values())a.step(dt,t,face)
    this.extras=this.extras.filter(a=>{if(Math.abs(a.p.x)<10)return true;a.dispose();return false})
    this.junk=this.junk.filter(j=>{
      j.life-=dt;j.v.y-=j.g*dt;j.m.position.addScaledVector(j.v,dt)
      if(j.m.position.y<.05&&j.g){j.m.position.y=.05;j.v.set(j.v.x*.55,j.v.y<-2?-j.v.y*.35:0,j.v.z*.55)}
      j.m.rotation.x+=j.v.z*dt*2;j.m.rotation.z-=j.v.x*dt*2;if(j.life<.4)j.m.scale.setScalar(Math.max(.01,j.life/.4))
      if(j.life>0)return true;j.end?.(j.m.position);release(j.m);return false
    })
    this.lamps.forEach((l,i)=>{l.rotation.z=Math.sin(t*1.3+i*.9)*.09;l.rotation.x=Math.cos(t*1.1+i)*.06})
    this.snow.material.uniforms.t.value=t;const px=this.stage.renderer.domElement.height;this.snow.material.uniforms.h.value=px
    this.aim(dt);this.fx.update(dt,px);this.portraits();this.stage.render(dt)
    // The drawn poster stays up until a real picture has replaced it.
    if(this.drawn&&this.t>.08){this.drawn();this.drawn=null}
  }
  aim(dt){
    const [w,h,tall]=this.size(),to=POSES[this.pose][+tall],v=this.view,k=this.fresh?1:1-Math.exp(-dt*3.6),c=this.stage.camera
    // A squat landscape phone has room for less, so step back a little.
    const back=!tall&&h<480?1.12:1
    v.eye.lerp(new THREE.Vector3(to.eye[0]+this.pointer*.22,to.eye[1],to.eye[2]*back),k);v.look.lerp(new THREE.Vector3(...to.look),k)
    v.fov=mix(v.fov,to.fov,k);v.shift=v.shift.map((n,i)=>mix(n,to.shift[i],k));this.fresh=false
    c.position.copy(v.eye);c.lookAt(v.look);c.fov=v.fov;c.setViewOffset(w,h,-v.shift[0]*w,-v.shift[1]*h,w,h);this.stage.focus.set(0,0,-1)
  }
  toss(kind,at,v,life=2.6,end,g=16){const m=kind==='rocket'?rocket():goods(kind);m.position.copy(at);if(kind==='rocket')m.rotation.z=Math.PI/2;this.scene.add(m);this.junk.push({m,v,life,end,g});return m}
  topple(a,power=1){
    const {p}=a;p.stack.splice(0).forEach((kind,i)=>this.toss(kind,new THREE.Vector3(p.x,1.8+i*.3,p.z),new THREE.Vector3(rand(-3,3)*power,rand(2,5),rand(-1,3)*power)))
    p.sway=0;this.fx.burst('gold',p.x,2,p.z,1)
  }
  slam(from,to,dx,dz){to.fling(dx*8,dz*8);this.topple(to,1.2);this.fx.burst('star',to.p.x,1,to.p.z,1.1);from.p.dash=0;from.p.vx*=.2;from.p.vz*=.2}
  // Small skits, picked one after another. Each cleans up after itself.
  direct(dt){
    const star=this.star,p=star.p
    if(this.charge){const {a,b}=this.charge,dx=b.p.x-a.p.x,dz=b.p.z-a.p.z,d=Math.hypot(dx,dz)
      if(d<1||a.p.dash<=0){this.charge=null;if(d<1.35)this.slam(a,b,dx/(d||1),dz/(d||1));a.wait=.5}}
    if(this.thief&&!this.charge&&Math.abs(this.thief.p.x-p.x)<2.3){this.rush(star,this.thief);this.thief=null;star.goal={x:0,z:0,done:()=>star.hop()}}
    if(this.loading){this.loading.t-=dt;if(this.loading.t<0){this.loading.t=.34
      if(p.stack.length<7&&this.pose!=='crowd'){p.stack.push(any(GOODS));this.fx.burst('gold',p.x,2+p.stack.length*.3,p.z,.4);p.sway=p.stack.length*.1}
      else{this.loading=null;this.topple(star);star.hop(4)}}}
    if(this.steps?.length){this.steps[0].t-=dt;if(this.steps[0].t<0)this.steps.shift().f()}
    this.next-=dt;if(this.next>0)return
    if(this.pose==='crowd'){this.next=rand(1.1,2.6);return this.mingle()}
    this.next=rand(5,7.5)
    if(this.pose==='mirror'){star.hop();return}
    const list=['porter','tower','firework','dance','slip','porter'].filter(k=>k!==this.last),act=this.last=any(list)
    if(act==='porter'){
      const side=any([-1,1]),skin=any(CAST.map((_,i)=>i).filter(i=>i!==this.skin)),a=new Actor(this.scene,skin,side*8.5,.55)
      a.p.stack=Array.from({length:6},()=>any(GOODS));a.p.sway=.5;a.p.a=side>0?Math.PI:0;a.goal={x:-side*11,z:.55,speed:2.7};this.extras.push(a);this.thief=a
    }
    if(act==='tower')this.loading={t:0}
    if(act==='slip'){star.fling(rand(-2,2),rand(.5,1.5),5,.9);star.goal={x:0,z:0}}
    if(act==='dance')this.steps=Array.from({length:8},(_,i)=>({t:i?.38:0,f:()=>{star.hop(4.2);p.a+=i%2?1.5:-1.5}}))
    if(act==='firework'){const n=3;this.steps=Array.from({length:n},(_,i)=>({t:i?.45:0,f:()=>this.firework(p.x+(i-1)*.7,p.z-.4)}));star.hop()}
  }
  firework(x,z){this.toss('rocket',new THREE.Vector3(x,1.2,z),new THREE.Vector3(rand(-.8,.8),8.5,-3.2),rand(.55,.7),at=>this.fx.burst('boom',at.x,at.y,at.z,1.1),1.5)}
  rush(a,b){const dx=b.p.x-a.p.x,dz=b.p.z-a.p.z,d=Math.hypot(dx,dz)||1;Object.assign(a.p,{dash:.42,vx:dx/d*13,vz:dz/d*13,a:Math.atan2(dz,dx)});this.fx.burst('dust',a.p.x,.1,a.p.z,1);this.charge={a,b}}
  mingle(){
    const list=[...this.guests.values()].filter(a=>a.p.ground&&!a.goal&&!(a.p.tumble>0));if(!list.length||this.charge)return
    const a=any(list),near=list.filter(b=>b!==a&&Math.hypot(b.p.x-a.p.x,b.p.z-a.p.z)<1.9)
    if(near.length&&Math.random()<.45){const b=any(near);this.rush(a,b);for(const q of [a,b])q.goal={...q.home,speed:3.4};b.wait=1}
    else if(Math.random()<.3)this.firework(a.p.x,a.p.z-.4);else a.hop(rand(4.5,7))
  }
  wear(skin,loud){
    if(skin===this.skin)return;this.skin=skin
    const old=this.star.p;this.star.dispose();this.star=new Actor(this.scene,skin,0,0);this.loading=this.steps=null
    if(loud){this.star.p.a=old.a+5;this.star.hop(6.5);this.fx.burst('gold',0,1.2,.3,1.3)}
  }
  crowd(players,me){
    const list=[...players].sort((a,b)=>(b.id===me)-(a.id===me)||a.bot-b.bot),keep=new Set(list.map(p=>p.id))
    for(const [id,a] of this.guests)if(!keep.has(id)||a.skin!==list.find(p=>p.id===id).skin){this.fx.burst('dust',a.p.x,.8,a.p.z,1.2);a.dispose();this.guests.delete(id)}
    const wide=this.size()[2]?4:5
    list.forEach((p,i)=>{
      const row=i/wide|0,k=i%wide,n=Math.min(wide,list.length-row*wide),order=[0,-1,1,-2,2][k]+(n%2?0:.5),home={x:order*(wide<5?1.08:1.3)+(row%2?.3:0),z:.2-row*1.7}
      let a=this.guests.get(p.id)
      if(!a){a=new Actor(this.scene,p.skin,this.settled?any([-7,7]):home.x,home.z+(this.settled?1:0),{ring:p.id===me?'#ffd45c':null});this.guests.set(p.id,a);a.fresh=true;if(!this.settled)a.p.y=3+i*.7,a.p.ground=false}
      a.home=home;if(Math.hypot(a.p.x-home.x,a.p.z-home.z)>.2)a.goal={...home,speed:6,done:()=>a.hop()}
    })
    this.settled=true
  }
  setPose(name){
    if(name===this.pose)return
    if(name!=='crowd'){for(const a of this.guests.values())a.dispose();this.guests.clear();this.settled=false}
    this.pose=name;this.next=name==='home'?2:1;this.charge=this.thief=this.steps=null
    if(this.loading){this.loading=null;this.star.p.stack=[]}
  }
  poke(skin){for(const a of this.guests.values())if(a.skin===skin){a.fling(rand(-2,2),-1,6,.8);a.goal={...a.home};this.fx.burst('star',a.p.x,1,a.p.z,.9)}}
  // Portraits for every list and label are photographs of the real models, one per frame.
  portraits(){
    if(this.faceAt>=CAST.length||this.t<.25)return
    const i=this.faceAt++,r=this.stage.renderer,n=132,k=r.getPixelRatio(),el=r.domElement
    if(el.height<n||el.width<n)return
    if(!this.booth){
      this.booth=new THREE.Scene();this.booth.environment=this.scene.environment;this.booth.environmentIntensity=.5
      const key=new THREE.DirectionalLight('#fff1dc',2.6);key.position.set(-2,3,4);const rim=new THREE.DirectionalLight('#ffb36a',1.8);rim.position.set(3,2,-3)
      this.booth.add(key,rim,new THREE.HemisphereLight('#dfe6ff','#8a5a44',1.3));this.lens=new THREE.PerspectiveCamera(27,1,.1,20)
      this.lens.position.set(-.55,1.62,3.15);this.lens.lookAt(0,1.42,0)
    }
    const h=new Hero(i);h.update({x:0,y:0,z:0,a:FRONT,vx:0,vz:0,ground:true,size:1,stack:[]},.016,1);this.booth.add(h.group);this.booth.background=new THREE.Color(CAST[i].trim).lerp(new THREE.Color('#ffe2b0'),.35)
    const shadows=r.shadowMap.autoUpdate;r.shadowMap.autoUpdate=false;r.setRenderTarget(null);r.setScissorTest(false);r.setViewport(0,0,n/k,n/k);r.setScissor(0,0,n/k,n/k);r.setScissorTest(true)
    r.render(this.booth,this.lens);r.setScissorTest(false);r.setViewport(0,0,el.width/k,el.height/k);r.shadowMap.autoUpdate=shadows
    const c=document.createElement('canvas');c.width=c.height=n;c.getContext('2d').drawImage(el,0,el.height-n,n,n,0,0,n,n);h.dispose()
    document.documentElement.style.setProperty('--face'+i,`url(${c.toDataURL('image/jpeg',.86)})`)
  }
  dispose(){
    cancelAnimationFrame(this.raf);removeEventListener('pointermove',this.move)
    for(const a of [this.star,...this.extras,...this.guests.values()])a.dispose()
    this.fx.dispose();release(this.set);release(this.snow);for(const j of this.junk)release(j.m)
    const r=this.stage.renderer;this.stage.dispose();r.forceContextLoss?.();this.canvas.remove()
  }
}
let live=null
export const village={
  skin:0,name:'home',people:null,
  // Resolves once the first picture is on screen.
  mount(el){return new Promise(done=>{live=new Village(el,done);live.setPose(this.name)})},
  dispose(){live?.dispose();live=null},
  pose(name){this.name=name;live?.setPose(name)},
  wear(skin,loud){this.skin=skin;live?.wear(skin,loud)},
  crowd(players,me){live?.crowd(players,me)},
  poke(skin){live?.poke(skin)}
}
