// Live menu scene: a crew chases itself around a lit festival firework in the
// harbour, gets blown over, cheers and starts again. mount(element), dispose().
import {Harbour,pickTier} from './engine.js'
import {U} from './surface.js'
import {Cast} from '../fuse-gl.js'
import {SITES} from '../fuse-map.js'
import {GUNS} from '../fuse-arms.js'
const SHOW=['ak','m4s','p90','mp9','awp','deagle','mp7','usp']

const {PI,sin,cos,min,max,hypot,atan2,exp}=Math
const LOOP=15,BANG=8,WAKE=10.4,FUSE=8,PAD=SITES[1],STEP=1/30
// Runners share one ring. Onlookers stand where the camera never loses them.
const RUNNERS=[7,6,9,2],WATCH=[[-2.6,-3.1,8,1],[2.4,-4.1,1,0],[4.4,2.7,0,1],[-.6,4.1,4,0]]
const FALLBACK='radial-gradient(120% 90% at 50% 78%,#c2591f 0,#6b2a26 26%,#182231 62%,#0a0f17 100%)'
let stage=null

// Every position is a pure function of time, so the show can be sought and tested.
export function crew(t){
  const down=t>=BANG&&t<WAKE,joy=t>=WAKE,list=[]
  RUNNERS.forEach((skin,i)=>{
    const pace=1.75,at=min(t,BANG),turn=(joy?(t-WAKE)*1.1+BANG*pace:at*pace)+i*PI/2+sin(at*1.3+i*2)*.18,r=(1.95+.22*sin(t*.9+i*1.7))/U,a=-turn
    list.push({id:'r'+i,skin,team:i%2,x:PAD.x+cos(a)*r,y:PAD.y+sin(a)*r,angle:joy?atan2(-sin(a)-.1,-cos(a)-1.3):a-PI/2,vx:joy||down?0:sin(a)*pace*r,vy:joy||down?0:-cos(a)*pace*r,pitch:0,dead:down?1:0})
  })
  WATCH.forEach(([x,z,skin,team],i)=>list.push({id:'w'+i,skin,team,x:PAD.x+x/U,y:PAD.y+z/U,angle:atan2(-z,-x),vx:0,vy:0,pitch:.02+.04*sin(t+i),dead:0}))
  for(const [i,p] of list.entries()){
    const gun=SHOW[i],w=GUNS[gun]
    Object.assign(p,{gun,slot:w.slot,ammo:w.mag,mag:w.mag,reloadMax:w.reload,armor:100,kit:i===5,
      guns:{[w.slot]:{id:gun}},hp:100,maxHp:100,reload:0,dashing:0,shield:0,inv:0,burn:0,rush:0,giant:1})
  }
  return list
}
class Backdrop{
  constructor(host,{quality}={}){
    this.host=host;this.canvas=document.createElement('canvas');this.canvas.setAttribute('aria-hidden','true')
    this.canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;opacity:0;transition:opacity .9s ease'
    if(getComputedStyle(host).position==='static'){this.fixed=true;host.style.position='relative'}
    this.paint=host.style.background;host.style.background=FALLBACK;host.prepend(this.canvas)
    this.t=2.2;this.round=0;this.wait=0;this.gap=1/60;this.frames=0;this.seen=true;this.still=matchMedia('(prefers-reduced-motion:reduce)').matches
    this.lost=e=>{e.preventDefault();this.stop();this.canvas.style.opacity=0};this.canvas.addEventListener('webglcontextlost',this.lost)
    this.wake=()=>{this.prev=0;if(this.world&&!this.raf&&!document.hidden&&this.seen&&!this.gone)this.raf=requestAnimationFrame(this.tick)}
    this.tick=now=>this.frame(now);document.addEventListener('visibilitychange',this.wake)
    this.watcher=new IntersectionObserver(l=>{this.seen=l[l.length-1].isIntersecting;this.wake()});this.watcher.observe(host)
    this.sizer=new ResizeObserver(()=>{if(this.world&&this.still)this.draw(0)});this.sizer.observe(host)
    // Let the menu paint before the heavy first build.
    this.boot=setTimeout(()=>{try{this.build(quality||pickTier().tier)}catch(error){console.warn('菜单背景改用静态画面',error)}},60)
  }
  build(quality){
    const w=this.world=new Harbour(this.canvas,{quality});this.cast=new Cast(w.scene,null,w.shared,w.lamps,w.signs,{rain:w.look.rain*.8,lean:w.look.lean});w.scene.updateMatrixWorld(true)
    for(let i=0;i<20;i++)this.play(STEP);this.draw(0);this.canvas.style.opacity=1;if(!this.still)this.wake()
  }
  play(dt){
    this.t+=dt;if(this.t>=LOOP){this.t-=LOOP;this.round++}
    const t=this.t,players=crew(t),bang=t>=BANG,lit=t<BANG
    const raid={attacker:0,sites:SITES.map(z=>({...z,plant:0})),planted:t<WAKE?1:-1,fuse:max(0,FUSE-t),defuse:0,reset:0,winner:bang&&t<WAKE+3.6?0:-1,overtime:false,trails:[],teams:[0,0]}
    const s={t,events:[],players,raid}
    // Winners of this gag are whoever stands up again.
    if(t>=WAKE)for(const p of players)p.team=0
    this.cast.shadows=!!this.world.look.cast;this.cast.update(s,players,{id:'',team:0},dt,{camera:this.world.camera,ground:this.world.ground});this.lit=lit
  }
  draw(dt){
    const {world:w,host}=this,W=host.clientWidth,H=host.clientHeight;if(!W||!H)return
    const c=w.camera,tall=W<H,age=this.round*LOOP+this.t,a=PI+.02+sin(age*.16)*.17,r=tall?9.2:7.8,boom=this.cast.fx.boom
    c.position.set(PAD.x*U+cos(a)*r,1.45+sin(age*.17)*.3,PAD.y*U+sin(a)*r);c.up.set(0,1,0);c.lookAt(PAD.x*U+1.2,tall?2.7:2.25,PAD.y*U-.4)
    c.position.y+=sin(age*61)*boom*.05;c.fov=tall?66:52;c.aspect=W/H;c.updateProjectionMatrix();c.updateMatrixWorld()
    w.size(W,H);w.render(dt,{gun:false,grade:{hurt:0,flash:min(1,boom)}})
  }
  frame(now){
    this.raf=0;if(this.gone||document.hidden||!this.seen)return
    this.raf=requestAnimationFrame(this.tick);if(!this.prev){this.prev=now;return}
    const dt=min(.1,(now-this.prev)/1000);this.prev=now;this.wait+=dt;this.gap+=(dt-this.gap)*.05
    // Behind a menu, 30 frames are plenty and keep phones cool.
    if(this.wait<STEP*.92)return
    const d=min(.1,this.wait);this.wait=0;this.play(d);this.draw(d)
    if(++this.frames>50&&this.gap>.045){this.frames=0;this.gap=1/60;const w=this.world;if(w.tier!=='low')w.setTier(w.tier==='high'?'medium':'low')}
  }
  stop(){cancelAnimationFrame(this.raf);this.raf=0}
  dispose(){
    this.gone=true;clearTimeout(this.boot);this.stop();this.watcher.disconnect();this.sizer.disconnect();document.removeEventListener('visibilitychange',this.wake);this.canvas.removeEventListener('webglcontextlost',this.lost)
    const gl=this.world?.renderer.getContext();this.cast?.dispose();this.world?.dispose()
    // Phones allow few live contexts, and the match needs one next.
    gl?.getExtension('WEBGL_lose_context')?.loseContext();this.canvas.remove();this.host.style.background=this.paint;if(this.fixed)this.host.style.position=''
  }
}
export function mount(element,options){dispose();stage=new Backdrop(element,options);return stage}
export function dispose(){stage?.dispose();stage=null}
