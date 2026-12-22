// The last scene. Relatives drop into their seats from last to first, the loser at the
// kids' table, while their award is read out. Then the full seating plan.
import * as THREE from '../../../vendor/three.js'
import {release} from '../../kit/engine.js'
import {Hero} from '../../kit/character.js'
import {material} from '../../kit/materials.js'
import * as Props from '../../kit/props.js'
import {ball,box,cyl,ring} from '../../kit/build.js'
import {icon} from '../../icons.js'
const $=id=>document.getElementById(id)
const put=(o,x,y,z,ry=0)=>{o.position.set(x,y,z);o.rotation.y=ry;return o}
const RING=2.95,KIDS=[-2.55,3.35],SEAT=1.55,BOSS=3
const FOOD=['fish','ham','bun','orange','cabbage','dumpling','chicken','sausage']
const seatName=(rank,n,last)=>rank===1?'主位':last?'小孩那桌':'第 '+rank+' 席'

// Brushed characters on red paper, painted into a canvas at start-up.
function banner(text,w,h,{vertical=false,ink='#1a0b08',tilt=0}={}){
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

export class Banquet{
  constructor(battle,s,actions){
    this.b=battle;this.view=battle.view;this.stage=this.view.stage;this.actions=actions;this.t=0;this.step=-1;this.next=1.5
    this.list=[...s.players].sort((a,b)=>b.points-a.points||a.id.localeCompare(b.id));this.me=battle.me
    this.view.act?.dispose();this.view.act=null;this.view.levelId=-1;this.view.sweep();this.stage.setMood?.('night');this.stage.weather?.({snow:.5,fireworks:.15})
    this.set=new THREE.Group();this.stage.scene.add(this.set);this.fixed=[];this.guests=this.list.map((p,i)=>this.seat(p,i));this.build()
    this.eye=new THREE.Vector3(0,4.2,11);this.look=new THREE.Vector3(0,1,0);this.shift=[0,0]
    $('phase').innerHTML=`<div class="gala"><div class="galaTitle"><small>五幕打完，论功行赏</small><b>开席</b></div><div class="award" hidden></div><button class="skip" data-act="skip">直接看座次 ${icon('forward',18)}</button></div><section class="seating" hidden>${this.board()}</section>`
    if(s.total<5)$('phase').querySelector('.galaTitle small').textContent='打完收工，论功行赏'
    this.b.sound.play('roll')
  }
  rank(p){return this.list.findIndex(q=>q.points===p.points)+1}
  board(){
    const {esc,portrait}=this.b,n=this.list.length,me=this.list.find(p=>p.id===this.me),rank=this.rank(me),last=me===this.list[n-1]&&n>1
    const head=rank===1?['今天你坐主位','鱼头朝你，酒先敬你']:last?['你去小孩那桌','可乐管够，明年再来']:['你坐第 '+rank+' 席',rank<=3?'离主位就差一屁股':'夹得到肉，够意思了']
    return `<header><h2>${head[0]}</h2><p>${head[1]}</p></header><div class="seats">${this.list.map((p,i)=>{const r=this.rank(p),[name,proof]=(p.title||'低调干饭人').split('·')
      return `<div class="seatRow ${p.id===this.me?'self':''} ${r===1?'boss':''} ${i===n-1&&n>1?'kid':''}" style="--i:${i}"><strong>${r===1?icon('medal',22):r}</strong>${portrait(p.skin)}<span><b>${esc(p.name)}</b><small>${esc(name)}${proof?'　'+esc(proof):''}</small></span><em>${p.points}<i>分</i></em></div>`}).join('')}</div>${this.actions}`
  }
  // Everything that never moves ends up in a few baked meshes.
  build(){
    const set=this.set,ground=new THREE.Mesh(new THREE.PlaneGeometry(70,70,40,40),material('snow')),g=ground.geometry.attributes.position;ground.receiveShadow=true
    for(let i=0;i<g.count;i++){const x=g.getX(i),y=g.getY(i),far=Math.max(0,Math.hypot(x,y)-7);g.setZ(i,Math.min(1.2,far*.09)*(1+.5*Math.sin(x*.7+y*.4)))}
    ground.geometry.computeVertexNormals();ground.rotation.x=-Math.PI/2;set.add(ground)
    const carpet=Props.build(b=>{b.add(cyl(5.1,5.1,.06,64),'brocade',{color:'#8c1512',rep:1.4,at:[0,.02,0]});b.add(ring(5.05,.07,64,6),'gold',{at:[0,.05,0]})});carpet.castShadow=false;set.add(carpet)
    const main=Props.compose([{kind:'house',w:8.6,h:3.1,d:3.4}]),top=banner('今晚谁坐主位',2.2,.46);put(main,0,0,-8.2);put(top,0,2.52,1.9);main.add(top)
    set.add(main,Props.compose([{kind:'house',w:5.6,h:2.8,d:3.4,s:.9,x:-8.4,y:.2,z:-6.6,a:.5,seed:2}]),Props.compose([{kind:'house',w:5.6,h:2.8,d:3.4,s:.9,x:8.4,y:.2,z:-6.6,a:-.5,seed:5}]))
    const ringOf=(n,r,f)=>Array.from({length:n},(_,i)=>{const a=i/n*Math.PI*2;return f(i,Math.cos(a)*r,Math.sin(a)*r,a)}),[kx,kz]=[KIDS[0]+.1,KIDS[1]+.72]
    set.add(Props.compose([{kind:'roundtable',r:2.1,h:.86,food:false},{kind:'hotpot',y:.93,s:1.5},...ringOf(8,1.38,(i,x,z,a)=>({kind:FOOD[i],x,y:.96,z,a:-a,s:.95})),...ringOf(10,1.86,(i,x,z,a)=>({kind:'bowl',x,y:.88,z,a:-a,s:.9})),{kind:'bun',x:kx-.16,y:.46,z:kz}]))
    set.add(Props.build(b=>{
      ringOf(8,1.38,(i,x,z)=>b.add(cyl(.34,.22,.05,26),'porcelain',{at:[x,.93,z]}))
      b.add(cyl(.5,.5,.06,30),'lacquer',{color:'#ffb52e',at:[kx,.42,kz]});b.add(cyl(.07,.1,.42,10),'wood',{at:[kx,.2,kz]});b.add(cyl(.07,.07,.2,14),'porcelain',{at:[kx+.2,.55,kz+.06]})
      for(const f of this.fixed)f(b)
    },{},{ao:.12}))
    this.balloons=['#ff5a4a','#ffd34d','#4fb3ff'].map((color,i)=>{const o=Props.build(b=>{b.add(ball([.19,.23,.19],18),'glossy',{color,at:[0,.95+i*.1,0]});b.add(cyl(.006,.006,.9,4),'rope',{at:[0,.45,0]})});put(o,KIDS[0]-.62+i*.12,.35,KIDS[1]-.3-i*.1);o.rotation.z=(i-1)*.25;set.add(o);return o})
    this.lamps=[];for(let i=0;i<9;i++){const l=Props.lantern(.8),u=i/8;l.position.set((u-.5)*13,4.7-Math.sin(u*Math.PI)*.9,-3.6);this.lamps.push(l);set.add(l)}
    const warm=new THREE.PointLight('#ff9a3d',34,17,1.6);warm.position.set(0,4.4,.6);const front=new THREE.PointLight('#ffc27a',13,15,1.6);front.position.set(-1.5,4,6.5);set.add(warm,front)
  }
  // Rank one sits at the far side facing the camera, the others alternate around.
  seat(p,i){
    const n=this.list.length,kid=i===n-1&&n>1,m=Math.max(1,n-(n>1?1:0)-1),k=(i%2?1:-1)*Math.ceil(i/2),a=-Math.PI/2+k*Math.min(.6,2*Math.PI*.36/Math.max(1,m/2))
    const x=kid?KIDS[0]:Math.cos(a)*RING,z=kid?KIDS[1]:Math.sin(a)*RING,face=kid?Math.PI/2:Math.atan2(-z,-x),low=kid?.72:1
    if(i===0&&!kid)this.fixed.push(b=>b.group({at:[x,0,z],rot:[0,Math.PI/2-face,0]},b=>{
      const red={color:'#a3141a'};b.add(box(1.05,.12,.8),'lacquer',{...red,at:[0,.42,0]});b.add(box(1.15,1.7,.12,.05),'lacquer',{...red,at:[0,1.25,-.42]});b.add(box(.8,.8,.05,.02),'gold',{at:[0,1.5,-.34]})
      for(const k of [-1,1]){b.add(ball(.12,16),'gold',{at:[k*.5,2.16,-.42]});b.add(box(.1,.42,.7),'lacquer',{...red,at:[k*.48,.2,0]})}
    }))
    else this.fixed.push(b=>b.add(cyl(.25,.22,.42*low,20),'wood',{color:kid?'#4fb3ff':'#8a4a28',at:[x,.21*low,z]}))
    return {p,kid,x,z,face,rank:this.rank(p),hero:null,at:{x,y:6.5,z,a:face,vx:0,vy:0,vz:0,size:kid?.78:1,ground:false,stack:[],dash:0,tumble:0,inv:0,cards:[],skin:p.skin}}
  }
  drop(g){
    g.hero=new Hero(g.p.skin,{ring:g.p.id===this.me?'#ffd45c':null});g.at.tumble=g.kid?.6:0;this.set.add(g.hero.group)
    const last=g.rank===1,{esc,portrait}=this.b,card=$('phase').querySelector('.award'),[name,proof]=(g.p.title||'低调干饭人').split('·')
    if(card){card.hidden=false;card.className='award'+(last?' boss':g.kid?' kid':'');void card.offsetWidth;card.classList.add('in');card.innerHTML=`${portrait(g.p.skin)}<div><small>${seatName(g.rank,this.list.length,g.kid)}　${esc(g.p.name)}${g.p.id===this.me?'（你）':''}</small><b>${esc(name)}</b><p>${esc(proof||'')}</p></div>`}
    $('phase').querySelector('.galaTitle')?.classList.add('gone')
  }
  land(g){
    this.view.fx.burst('dust',g.x,.3,g.z,1.6);this.view.fx.burst(g.rank===1?'boom':'gold',g.x,1.2,g.z,g.rank===1?1.8:1);this.stage.kick(g.rank===1?.5:.22)
    this.b.sound.play(g.kid?'aww':g.rank===1?'win':'slam',{gain:g.rank===1||g.kid?1:.7});if(g.p.id===this.me)this.b.buzz([30,30,60])
    if(g.kid){this.b.sound.play('laugh')}else if(g.rank===1)this.stage.weather?.({snow:.5,fireworks:1});else if(g.rank<=3)this.b.sound.play('cheer')
    if('pose' in g.hero){g.hero.pose=g.kid?'sad':'seat'}
  }
  skip(){for(const g of this.guests)if(!g.hero){this.drop(g);g.at.y=1+Math.random()*2}this.step=this.guests.length;this.finish()}
  finish(){
    if(this.done)return;this.done=true;const ph=$('phase');ph.querySelector('.gala')?.remove();ph.querySelector('.seating').hidden=false;ph.classList.add('done');const own=ph.querySelector('.seatRow.self');if(own.offsetTop+own.offsetHeight>own.closest('.seating').clientHeight-70)own.scrollIntoView({block:'center'})
    this.stage.weather?.({snow:.5,fireworks:1})
  }
  update(dt){
    this.t+=dt;const t=this.t,n=this.guests.length,phone=this.stage.w<this.stage.h,fx=this.view.fx
    if(!this.done&&t>this.next){
      if(++this.step<n){const g=this.guests[n-1-this.step];this.now=g;this.drop(g);const boss=this.step===n-1;this.next=t+(boss?BOSS:this.step===n-2?SEAT+1:SEAT+(g.kid?.7:0));if(this.step===n-2)setTimeout(()=>{if(!this.done&&this.b.phase==='result')this.b.sound.play('roll')},1100)}
      else this.finish()
    }
    for(const g of this.guests)if(g.hero){
      const p=g.at
      if(!p.ground){p.vy-=26*dt;p.y+=p.vy*dt;p.tumble=Math.max(0,p.tumble-dt);if(p.y<=0){p.y=0;p.vy=0;p.ground=true;p.tumble=0;this.land(g)}}
      else if(this.done&&'pose' in g.hero&&!((this.beatAt=this.beatAt||{})[g.p.id]>t)){this.beatAt[g.p.id]=t+3+Math.random()*5;g.hero.pose=g.kid?(Math.random()<.5?'sad':'eat'):Math.random()<(g.rank===1?.5:.25)?'cheer':Math.random()<.4?'eat':'seat'}
      g.hero.update(p,dt,this.stage.clock+g.x)
    }
    this.balloons.forEach((b,i)=>b.rotation.x=Math.sin(t*1.4+i)*.12);this.lamps.forEach((l,i)=>l.rotation.z=Math.sin(t*1.3+i)*.08)
    if(this.done&&t>(this.pop||0)){this.pop=t+.5+Math.random()*.9;fx.burst(Math.random()<.5?'gold':'boom',(Math.random()-.5)*12,4+Math.random()*3,-4-Math.random()*3,1.3)}
    this.aim(dt,phone);fx.update(dt,this.stage.h*this.stage.renderer.getPixelRatio());this.stage.render(dt)
  }
  aim(dt,phone){
    const c=this.stage.camera,g=this.now,k=1-Math.exp(-dt*(this.done?2:3.4)),sway=Math.sin(this.t*.22)
    let eye,look,shift
    if(this.done||!g){eye=phone?[sway*1.4,8,18.4]:[sway*1.8,5,12.4];look=[0,.9,-.2];shift=this.done?phone?[0,.29]:[.21,0]:[0,0]}
    else{const u=g.kid?.98:.62,d=phone?7.6:5.8;eye=[g.x*u+(g.kid?.6:0),2.9+(phone?.8:0),g.z*u+d];look=[g.x*.92,1.05,g.z];shift=[0,phone?.04:.05]}
    this.eye.lerp(new THREE.Vector3(...eye),k);this.look.lerp(new THREE.Vector3(...look),k);this.shift=this.shift.map((v,i)=>v+(shift[i]-v)*k)
    c.position.copy(this.eye);c.lookAt(this.look);c.fov=phone?46:40;const w=innerWidth,h=innerHeight;c.setViewOffset(w,h,this.shift[0]*w,this.shift[1]*h,w,h);this.stage.focus.set(0,0,0)
  }
  dispose(){
    for(const g of this.guests)g.hero?.dispose();this.view.fx.clear();this.set.removeFromParent();release(this.set);this.stage.camera.clearViewOffset();this.stage.weather?.({})
  }
}
