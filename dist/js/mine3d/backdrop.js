// Live menu scene. Two relatives play out the whole game in ten seconds: one
// hauls up a treasure, the other snatches it, and next time the roles swap.
import * as THREE from '../../vendor/three.js'
import {Stage} from '../kit/engine.js'
import {CAST} from '../cast.js'
import {ORE,RAIL} from '../mine.js'
import {S,wx,wy,clamp,mix,smooth,damp,REST} from './space.js'
import {detail} from './build.js'
import {Surfaces} from './surface.js'
import {Cave} from './cave.js'
import {Ores} from './ores.js'
import {Miner,WEIGHT} from './miner.js'
import {Ropes,CHAIN} from './rope.js'
import {Fx} from './fx.js'
import {MOOD} from './mood.js'
const {sin,cos,atan2,hypot,PI,random}=Math
const LOOP=10.5,KINDS=['crown','gold','koi','ruby'],SPOT={x:905,y:372},CARTS=[815,1010],GOLDROPE=new THREE.Color('#e9a83a')
const FIELD=[['gold',690,300],['ruby',742,425],['rock',1105,300],['gold',1120,440],['ruby',1030,470],['crown',640,480],['gold',800,540],['rock',905,555],['ruby',560,350],['gold',480,460],['rock',430,300],['gold',1010,590],['ruby',700,600],['crown',1135,570],['gold',330,390],['ruby',806,412],['gold',1052,372]]
class Show{
  constructor(element,{quality}={}){
    const c=this.canvas=element.ownerDocument.createElement('canvas');c.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none';c.setAttribute('aria-hidden','true')
    element.append(c);c.addEventListener('webglcontextrestored',()=>{if(!this.dead)mount(element,{quality})})
    // The menu can stay open for an hour, so it never uses the costly tier.
    const s=this.stage=new Stage(c,{quality:quality||'medium',mood:MOOD}),low=s.quality==='low';s.sky.visible=false;detail.k=low?.62:.8
    this.surfaces=new Surfaces(s.renderer,low);s.scene.environment=this.surfaces.env.texture;s.scene.environmentIntensity=.85;Object.assign(s.sun.shadow.camera,{left:-15,right:15,top:11,bottom:-12,near:1,far:60});s.sun.shadow.camera.updateProjectionMatrix()
    this.cave=new Cave(s.scene,this.surfaces,{low,lite:true,lights:low?1:2});this.ores=new Ores(s.scene,this.surfaces);this.ropes=new Ropes(s.scene);this.fx=new Fx(s.scene,this.surfaces,low)
    const first=random()*CAST.length|0;this.crew=CARTS.map((x,i)=>{const skin=(first+i*(1+(random()*8|0)))%CAST.length,m=new Miner(this.surfaces,skin);s.scene.add(m.mesh);return {m,x,vx:0,home:x,tip:{x,y:RAIL+REST},line:CAST[skin].hat==='chef'?m.trim:m.color,p:{x,vx:0,angle:0,hauled:4+i*3}}})
    this.time=.2;this.turn=0;this.beat=-1;this.at=0;this.hand=new THREE.Vector3();this.end=new THREE.Vector3();this.still=globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches
    this.frame=this.frame.bind(this);this.last=0;this.raf=requestAnimationFrame(this.frame)
  }
  // Beats: cast, catch, haul, snatch, haul away, bank, sulk.
  play(t,dt){
    const {fx,crew}=this,a=crew[this.turn%2],b=crew[1-this.turn%2],k=KINDS[this.turn%4],w=WEIGHT[k],up=(m,x,y)=>({x,y,mode:m,cargo:m==='haul'}),step=(n,f)=>{if(t>=n&&this.beat<n){this.beat=n;f()}}
    const from=q=>({x:q.p.x,y:RAIL+REST}),line=(p,q,f)=>({x:mix(p.x,q.x,f),y:mix(p.y,q.y,f)}),pull=smooth(1.7,5.4,t)*.62,held=line(SPOT,from(a),pull)
    a.hook=b.hook=null;let ore={x:SPOT.x,y:SPOT.y,held:null}
    if(t>1&&t<1.6)a.hook={...line(from(a),SPOT,(t-1)/.6),mode:'cast'}
    if(t>=1.6&&t<4.4){a.hook={...held,mode:'reel',cargo:true};ore={...held,held:a}}
    if(t>4.05&&t<4.4)b.hook={...line(from(b),held,(t-4.05)/.35),mode:'cast'}
    if(t>=4.4&&t<6.5){const grab=line(SPOT,from(a),smooth(1.7,5.4,4.4)*.62),at=line(grab,from(b),smooth(4.6,6.5,t));b.hook={...at,mode:'reel',cargo:true};ore={...at,held:b}}
    if(t>=4.4&&t<5)a.hook={...line(line(SPOT,from(a),smooth(1.7,5.4,4.4)*.62),from(a),(t-4.4)/.6),mode:'reel'}
    if(t>=6.5)ore=null
    const W=o=>[wx(o.x),wy(o.y)]
    step(1,()=>a.m.recoil());step(1.6,()=>{a.m.yank(.4,w);fx.catch(...W(SPOT),k,true);a.pluck=1})
    step(4.05,()=>b.m.recoil());step(4.4,()=>{const p=W(ore);fx.steal(...p,true);a.m.play('robbed',3.1,this.turn%2?-1:1);b.m.yank(-.3,w);b.m.play('gloat',1.1,this.turn%2?1:-1);b.pluck=1})
    step(6.5,()=>{b.m.play('cheer',1.6);b.p.hauled+=2;fx.bank(wx(b.p.x),wy(RAIL)+.95,k,true,ORE[k].value)});step(8.2,()=>{a.m.play('empty',1.3)})
    return ore&&{...ore,k,id:900+this.turn,r:ORE[k].r,w}
  }
  draw(dt){
    const s=this.stage,t=this.surfaces.time.value+=dt,{ores,ropes,fx,cam=this.cam={x:0,y:0}}=this;s.resize();this.time+=dt;if(this.time>LOOP){this.time=0;this.turn++;this.beat=-1}
    this.camera(t);ores.begin();ropes.begin();const prize=this.play(this.time,dt)
    FIELD.forEach(([k,x,y],i)=>{ores.item({id:20+i*7,k,x,y},t,dt,cam);if(k!=='rock'&&random()<dt*.12)fx.glint(wx(x)+random()*.4-.2,wy(y)+random()*.3)})
    for(const [i,q] of this.crew.entries()){
      const x=q.home+sin(t*.35+i*2.6)*16,v=(x-q.p.x)/dt;q.p.vx=mix(q.p.vx,v,damp(8,dt));q.p.x=x;q.p.angle=sin(t*1.6+i*2)*.5;q.m.mesh.position.set(wx(x),wy(RAIL),i?-.1:.1)
      const h=q.hook,rest={x:x+sin(q.p.angle)*REST,y:RAIL+cos(q.p.angle)*REST},to=h||rest,f=h?1:damp(20,dt);q.tip.x=mix(q.tip.x,to.x,f);q.tip.y=mix(q.tip.y,to.y,f)
      const load=h?.cargo&&prize,len=hypot(q.tip.x-x,q.tip.y-RAIL),ang=atan2(q.tip.x-x,q.tip.y-RAIL),gap=load?prize.r*.8:0;q.m.update(q.p,{hook:h,mode:h?.mode,cargo:!!load,weight:load?prize.w:0,length:len},dt,t,q.m.mesh.position.z,fx)
      const cx=q.tip.x-sin(ang)*gap,cy=q.tip.y-cos(ang)*gap,color=i?q.line:GOLDROPE,open=load?clamp(prize.r/46-.16,.1,.62):h?.mode==='cast'?.42:.12;ores.claw(cx,cy,.42,ang,1.1,open,color,cam,.12)
      q.m.b.sheave.getWorldPosition(this.hand);this.hand.z=.95;this.end.set(wx(cx-sin(ang)*36),wy(cy-cos(ang)*36),.42);ropes.draw(i,this.hand,this.end,{kind:CHAIN,color,width:.075,tension:!h?.5:h.mode==='cast'?.12:load?.9:.4,dt,t,pluck:q.pluck||0});q.pluck=0
      if(load){ores.item(prize,t,dt,cam,{x:q.tip.x,y:q.tip.y,angle:ang,shake:.06});if(random()<dt*14)fx.crumbs(wx(q.tip.x),wy(q.tip.y)-.2,1)}
    }
    if(prize&&!prize.held)ores.item(prize,t,dt,cam)
    ores.finish(t,dt,cam);ropes.finish();fx.update(dt);this.cave.update(t,dt);this.cave.uniforms.uPx.value=s.h*s.renderer.getPixelRatio()*1.4;s.render(dt)
  }
  // Landscape keeps the actors right of the menu text, portrait puts them on top.
  camera(t){
    const {camera:c,w,h}=this.stage,tall=h>w,mid=(CARTS[0]+CARTS[1])/2,sway=this.still?0:sin(t*.16),D=13.5
    c.fov=tall?46:34;const H=2*D*Math.tan(c.fov*PI/360),W=H*w/h,x=wx(mid)-(tall?0:W*clamp(.5-3.1/W,.06,.23)),y=wy(tall?128:190)-(tall?H*.2:0)
    c.position.set(x-1.7+sway*.9,y-.9+(this.still?0:sin(t*.21)*.22),D);c.rotation.set(0,0,0);c.lookAt(x,y,0);c.updateProjectionMatrix();this.cam.x=wx(mid);this.cam.y=y;this.stage.focus.set(2,0,0)
  }
  frame(now){
    this.raf=requestAnimationFrame(this.frame);if(document.hidden||this.stage.lost||!this.canvas.clientWidth)return
    const dt=(now-this.last)/1000;if(this.last&&dt<.03)return
    this.last=now;if(this.still&&this.drawn===this.canvas.clientWidth+'x'+this.canvas.clientHeight)return
    this.drawn=this.canvas.clientWidth+'x'+this.canvas.clientHeight;this.draw(clamp(dt,.001,.06))
  }
  dispose(){
    if(this.dead)return;this.dead=true;cancelAnimationFrame(this.raf);for(const q of this.crew)q.m.dispose();for(const o of [this.cave,this.ores,this.ropes,this.fx,this.surfaces])o.dispose()
    this.stage.dispose();this.stage.renderer.forceContextLoss();this.canvas.remove()
  }
}
let live=null
// Fills a positioned element. Without WebGL the element keeps a plain dark glow.
export function mount(element,options){
  dispose()
  try{live=new Show(element,options)}
  catch(error){console.warn('矿洞背景未启用',error);element.querySelector('canvas')?.remove();element.style.background='radial-gradient(90% 70% at 72% 30%,#5b3420,#17110f 60%,#0a0b0f)';live=null;return {dispose(){}}}
  return {dispose}
}
export function dispose(){live?.dispose();live=null}
