// The match view: turns simulation snapshots into the 3D harbour and the HUD.
import * as THREE from '../vendor/three.js'
import {Harbour} from './fuse3d/engine.js'
import {DistrictWorld} from './fuse3d/district-world.js'
import {U} from './fuse3d/surface.js'
import {Operator} from './fuse3d/operator.js'
import {Arms} from './fuse3d/carbine.js'
import {Effects} from './fuse3d/effects.js'
import {Charge} from './fuse3d/charge.js'
import {W,H,mapFor,clear} from './fuse-map.js'
import {renderHUD} from './fuse-view.js'
import {FieldItems} from './fuse3d/armory.js'
import {FieldSignals} from './fuse3d/signals.js'
import {GUNS} from './fuse-arms.js'
import {eyes,smokeBetween} from './fuse-round.js'
import {arrange} from './fuse-terrain.js'

const {min,max,sin,cos,round,tan,atan,PI,hypot,exp}=Math
export const TEAM={ally:'#2fd4cc',enemy:'#ff6424'}
export const EYE=32,EYE_DOWN=16
// Only the sights change magnification. The weapon animation carries the dash.
export const focal=(zoom,w,h)=>(1+zoom*.55)/tan((w<h?80:65)*PI/360)
export const basis=(a,b)=>[-sin(a),0,cos(a),-cos(a)*sin(b),cos(b),-sin(a)*sin(b),cos(a)*cos(b),sin(b),sin(a)*cos(b)]
export function aimCamera(camera,p,a,b,f,aspect){
  camera.position.set(p.x*U,(eyes(p)+(p.dead?EYE_DOWN:EYE))*U,p.y*U);camera.rotation.set(b,-a-PI/2,0,'YXZ')
  camera.fov=2*atan(1/f)*180/PI;camera.aspect=aspect;camera.updateProjectionMatrix();camera.updateMatrixWorld();return camera
}
// Hides network steps without ever sliding someone through a wall.
export function settle(prev,q,id,dt,walls,age=0,fresh=true){
  const k=prev.get(q.id),self=q.id===id
  const snap=!k||k.dead||q.dead||hypot(k.x-q.x,k.y-q.y)>97
  // Local snapshots reuse their players. Keep the drawn pose separate even
  // on a spawn, teleport or wall correction. Never filter the player's aim.
  const out=fresh||!k?{...q}:k
  if(!snap){
    let x=q.x,y=q.y
    const lead=min(age,1/30)
    if(lead>0&&(q.vx||q.vy)){
      const tx=x+(q.vx||0)*lead,ty=y+(q.vy||0)*lead
      if(tx>0&&ty>0&&tx<(walls.w*20||W)&&ty<(walls.h*20||H)&&clear(q,{x:tx,y:ty},8,walls)){x=tx;y=ty}
    }
    if((k.x!==x||k.y!==y)&&clear(k,{x,y},0,walls)){
      const v=1-exp(-dt*(self?85:39))
      x=k.x+(x-k.x)*v;y=k.y+(y-k.y)*v
      // Stairs glide under the feet, jumps and drops follow at once.
      if(q.elev!=null&&k.elev!=null){
        const from=k.elev+(k.air||0),to=q.elev+(q.air||0),rise=q.air||k.air?v:1-exp(-dt*16)
        out.elev=from+(to-from)*rise-(q.air||0)
      }
    }
    out.x=x;out.y=y
  }else{out.x=q.x;out.y=q.y}
  if(out!==k)prev.set(q.id,out)
  return out
}
// Everybody in the yard plus whatever they set off. Needs no WebGL by itself.
export class Cast{
  constructor(scene,gun,shared,lamps,signs,options){
    this.scene=scene;this.shared=shared;this.crew=new Map();this.fx=new Effects(scene,shared,lamps,options);this.charge=new Charge(scene,shared,signs);this.arms=gun?new Arms(gun,shared):null
    this.last=-1;this.now=0;this.won=-1;this.hurt=0;this.shadows=true;this.lean=!!options?.lean
    this.items=new FieldItems(scene,options?.low)
    this.signals=new FieldSignals(scene,shared.mapId?.value)
  }
  reset(){this.last=-1;this.won=-1;this.hurt=0;this.fx.clear();this.signals.clear();for(const o of this.crew.values()){o.dead=0;o.gone=false}}
  member(q,me){
    let o=this.crew.get(q.id);const color=q.team===me.team?TEAM.ally:TEAM.enemy
    if(o&&o.skin!==q.skin){o.dispose();o=null}
    if(!o){o=new Operator(this.scene,this.shared,q.skin,color,this.lean,true);this.crew.set(q.id,o)}
    if(o.color!==color){o.color=color;o.tint(color)}
    // Keep the same shader during a close pass. Only a teammate within
    // arm's reach fades. Enemies, opaque cover, and our own reflection
    // retain their ordinary depth tests and opacity.
    const ally=q.id!==me.id&&q.team===me.team
    if(o.ally!==ally){
      o.ally=ally
      for(const mat of [o.mesh.material,o.gun.material]){
        mat.transparent=ally;mat.forceSinglePass=true;mat.needsUpdate=true
      }
    }
    let opacity=1
    if(ally&&Number.isFinite(q.x)&&Number.isFinite(me.x)){
      const distance=hypot(q.x-me.x,q.y-me.y,eyes(q)-eyes(me))*U/(q.giant||1)
      const k=max(0,min(1,(distance-1.55)/1.18))
      opacity=.038+.962*k*k*(3-2*k)
    }
    o.mesh.material.opacity=o.gun.material.opacity=opacity
    // Your own body exists only as a shadow and a puddle reflection.
    const own=q.id===me.id,key=(own?4:0)+(this.shadows?8:0);if(o.key!==key){o.key=key;o.mesh.layers.set(own?4:0);if(this.shadows)o.mesh.layers.enable(2)}
    return o
  }
  // muzzle: where the first-person barrel appears in the main camera.
  events(s,players,me,muzzle,right,up){
    const {fx}=this,by=id=>players.find(q=>q.id===id)
    for(const e of s.events||[]){
      if(e.id<=this.last)continue
      this.last=e.id
      const age=e.t==null?0:max(0,s.t-e.t)
      if(age>.31)continue
      const op=this.crew.get(e.pid),x=e.x*U,z=e.y*U,self=e.pid===me.id
      if(e.type==='fire'&&Number.isFinite(e.tx)){
        if(e.kind==='blade'){op?.fire(e);if(self)this.arms?.fire(e,0);continue}
        const to=[e.tx*U,(e.tz??EYE)*U,e.ty*U],side=['arc','fork','pellet','decoy'].includes(e.kind)
        const body=!!e.body
        const base=(e.fromZ??by(e.pid)?.elev??0)*U
        if(e.kind==='arc'){fx.arc([x,base+1.35,z],to);continue}
        const near=op&&hypot(op.root.position.x-x,op.root.position.z-z)<2.6
        const from=side?[x,base+1.4,z]:self&&muzzle?muzzle.toArray():near?op.muzzle.toArray():[x,base+1.45,z]
        fx.shot(from,to,{self:self&&!side,body,side,age,lance:e.kind==='lance',color:e.kind==='lance'?[2.2,3.4,5]:e.kind==='fork'?[1.6,2.8,4]:[3.6,2,.7]})
        if(!side){op?.fire(e);if(self&&muzzle){this.arms?.fire(e,max(0,1-age/.071));fx.eject(muzzle.clone().addScaledVector(right,.03).addScaledVector(up,-.02).lerp(this.eye,.62),right,up)}}
      }else if(e.type==='hit'){
        const q=by(e.pid);if(!q)continue
        if(self)this.hurt=max(this.hurt,1-age*3)
        else{
          const g=q.giant||1,a=e.bearing??0
          fx.body(x+cos(a)*.24,(e.elev??q.elev??0)*U+(e.head?1.84:1.25)*g,z+sin(a)*.24,e.head,e.critical)
          op?.flinch()
        }
        if(op&&e.bearing!=null)op.from=e.bearing
      }else if(e.type==='burst'&&e.kind){
        this.signals.burst(s,me,e,age)
        const y=(e.elev??by(e.pid)?.elev??0)*U
        if(e.kind==='flash')fx.spark(2,x,y,z,0,0,0,.12,.76,[3.3,3.6,4.2])
        else if(e.kind==='earth'){
          for(const k of [0,.5,1])fx.burst(x+(e.tx*U-x)*k,y+.15,z+(e.ty*U-z)*k,1.12)
        }else fx.burst(x,y+.16,z,e.kind==='he'?2.4:1.72)
      }
      else if(e.type==='pierce'){
        // In on this side, dust and splinters out on the other.
        const c=cos(e.angle),k=sin(e.angle),l=hypot(1,e.slope),p=[x,e.elev*U,z],d=[c/l,e.slope/l,k/l],q=p.map((v,i)=>v+d[i]*(e.deep*U*l+.03))
        fx.impact(p,d);fx.impact(q,d.map(v=>-v))
      }else if(e.type==='shatter')fx.shards(x,e.elev*U,z,e.glass)
      else if(e.type==='dash'&&op){const q=by(e.pid);if(q&&!self)fx.dash(q.x*U,(q.elev||0)*U,q.y*U,q.vx*U,q.vy*U)}
      else if(e.type==='shield'&&!self&&Number.isFinite(x))fx.spark(3,x,(by(e.pid)?.elev||0)*U+.08,z,0,0,0,.4,.3,[.7,1.6,1.8],{grow:1.3})
    }
  }
  update(s,players,me,dt,{zoom=0,yaw=0,pitch=0,camera,muzzle,right,up,ground}){
    const visible=this.activePlayers??=[],seen=this.seen??=new Set()
    const dressing=this.dressing??=[]
    visible.length=0;seen.clear()
    for(const q of players)if(Number.isFinite(q.x))visible.push(q)
    players=visible;this.now+=dt;const {fx,now}=this,r=s.raid;this.eye=camera?.position
    this.hurt*=exp(-dt*5);fx.sprites.begin()
    this.events(s,players,me,muzzle,right,up)
    for(const q of players){
      const o=this.member(q,me);seen.add(q.id)
      if(q.dead&&!o.dead){o.fall(o.from);if(q.id!==me.id&&!o.gone)fx.party(q.x*U,(q.elev||0)*U+1.1,q.y*U,9,.53);o.gone=true}
      if(!q.dead&&o.dead){o.rise();o.from=undefined;o.gone=false;fx.spark(3,q.x*U,(q.elev||0)*U+.08,q.y*U,0,0,0,.6,.3,[2.4,1.9,.8],{grow:1.6})}
      const over=r&&r.winner>=0;o.update(q,dt,now,{cheer:over&&q.team===r.winner&&!q.dead?1:0,slump:over&&q.team!==r.winner?1:0})
    }
    for(const [id,o] of this.crew)if(!seen.has(id)){o.dispose();this.crew.delete(id)}
    if(r){
      this.items.update(r,now,this.signals.walls)
      if(r.winner>=0&&this.won<0){
        const at=r.charge||r.sites[r.planted>=0?r.planted:max(0,r.sites.findIndex(z=>z.plant>0))],boom=r.winner===r.attacker&&r.planted>=0&&r.fuse<=0
        if(boom)fx.burst(at.x*U,(at.elev||0)*U+.6,at.y*U,5);fx.salute(at.x*U,(at.elev||0)*U,at.y*U,r.winner===me.team)
      }
      this.won=r.winner
    }
    for(let i=0;i<players.length;i++){
      const item=dressing[i]??={},q=item.q=players[i]
      item.color=q.team===me.team?TEAM.ally:TEAM.enemy
      item.close=this.crew.get(q.id).mesh.material.opacity<.55
    }
    dressing.length=players.length
    fx.dress(dressing,me.id,now)
    fx.extra=()=>{
      this.signals.update(s,me,fx,dt)
      if(r&&ground)this.charge.update(r,dt,now,ground,fx)
    }
    fx.update(dt,now)
  }
  dispose(){for(const o of this.crew.values())o.dispose();this.crew.clear();this.fx.dispose();this.signals.dispose();this.items.dispose();this.charge.dispose();this.arms?.dispose()}
}
export class PortView{
  constructor(cv,hud,map='deck',prefs){
    this.map=map;this.prefs=prefs
    this.canvas=cv;this.field=hud;this.ctx=hud.getContext('2d');this.prev=new Map();this.zoom=0;this.right=new THREE.Vector3();this.up=new THREE.Vector3();this.muzzle=new THREE.Vector3()
    this.build()
    if(globalThis.ResizeObserver){
      this.observer=new ResizeObserver(()=>{this.stale=true})
      this.observer.observe(hud)
    }
    cv.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true;this.drop()})
    cv.addEventListener('webglcontextrestored',()=>{try{this.build();this.lost=false}catch(error){this.failed=error}})
  }
  build(){
    this.stale=true;this.quality=this.prefs?.quality;this.warmed=false
    const World=mapFor(this.map).imported?DistrictWorld:Harbour
    const w=this.world=new World(this.canvas,{map:this.map,quality:this.quality});this.cast=new Cast(w.scene,w.gun,w.shared,w.lamps,w.signs,{rain:this.map==='deck'?w.look.rain:0,lean:w.look.lean,low:w.tier==='low'});w.mirror?.cam.layers.enable(4)
  }
  drop(){this.prepared=null;try{this.cast?.dispose();this.world?.dispose()}catch(error){console.warn('释放画面资源',error)}this.cast=this.world=null}
  setMap(map){
    if(!this.lost&&((map&&map!==this.map)||this.prefs?.quality!==this.quality)){
      this.drop();this.map=map||this.map;this.prev.clear();this.build()
    }
  }
  // Compile all materials, including the hidden charge, shell cases and
  // shield, before the first time the player actually needs them.
  async compile(s,id){
    this.setMap(s.map)
    const w=this.world
    if(!w)return
    this.prepared=w
    if(w.ready){await w.ready;if(w!==this.world||w.disposed)return}
    const r=w.renderer,me=s.players.find(p=>p.id===id)
    this.cast.shadows=!!w.look.cast
    for(const p of s.players)this.cast.member(p,me)
    const target=r.getRenderTarget()
    let programs
    try{
      r.setRenderTarget(w.post?.target||null)
      programs=Promise.all([r.compileAsync(w.scene,w.camera),r.compileAsync(w.gun,w.gunCamera)])
    }finally{r.setRenderTarget(target)}
    await programs
    return w
  }
  // Snapshots hide everyone else's position until then, so stand them in front of the lens.
  warm(s,id){
    const p=s.players.find(q=>q.id===id),x=p.x??W/2,y=p.y??H/2;let n=0
    this.render({...s,players:s.players.map(q=>q===p?{...q,x,y,angle:0}:{...q,x:x+90,y:y+ ++n*14-70,angle:PI})},id,1/60,0,false,0,false,true);this.prev.clear();this.cast?.reset()
  }
  fit(){
    const {field}=this,dpr=globalThis.devicePixelRatio||1
    if(this.stale||!this.observer||this.dpr!==dpr){
      this.w=field.clientWidth||innerWidth;this.h=field.clientHeight||innerHeight
      const densityChanged=this.dpr!==dpr
      this.dpr=dpr;this.stale=false
      const pad=globalThis.document?.querySelector('#mobile .armPad')?.getBoundingClientRect()
      this.dock=pad?.height?Math.round(this.h-pad.top):0
      this.dpi=min(2,dpr,2280/max(this.w,this.h))
      this.world?.size(this.w,this.h,densityChanged)
    }
    const w=round(this.w*this.dpi),h=round(this.h*this.dpi)
    if(field.width!==w||field.height!==h){field.width=w;field.height=h}
    // A relay handoff can clear the shared 2D context without resizing it.
    this.ctx.setTransform(this.dpi,0,0,this.dpi,0,0)
  }
  render(s,id,dt,a,touch,b,ads,quiet,elapsed){
    if(this.failed)throw this.failed
    this.setMap(s.map)
    this.fit()
    const {ctx:c,cast,world,w,h}=this
    if(this.deal!==s.deal||this.lastT>s.t+.25){this.deal=s.deal;this.prev.clear();this.zoom=0;cast?.reset()}
    this.lastT=s.t
    const walls=mapFor(s.map).walls,fresh=this.sample!==s
    arrange(walls,s.raid)
    this.age=elapsed??(fresh?0:this.age+dt);this.sample=s
    const players=this.drawn??=[]
    players.length=s.players.length
    for(let i=0;i<s.players.length;i++)players[i]=settle(this.prev,s.players[i],id,dt,walls,this.age,fresh)
    const self=players.find(q=>q.id===id)
    const watching=s.hex&&self.dead&&s.raid?.winner<0&&players.find(q=>q.team===self.team&&!q.dead)
    const p=watching||self
    if(watching){a=p.angle;b=p.pitch||0;ads=p.ads}
    const gun=GUNS[p.gun]
    const cycling=gun?.mode==='bolt'&&cast?.arms?.id===p.gun&&cast.arms.motion.shot<.945
    this.zoom+=((ads&&!cycling&&(!s.hex||gun?.zoom)&&!p.dead&&!p.work&&!p.reload&&!p.draw&&p.slot!==3&&p.slot!==4?1:0)-this.zoom)*(1-exp(-dt*20))
    const f=focal(0,w,h)*(1+this.zoom*((gun?.zoom||1.55)-1))
    // A floating reticle carries the remaining kick when firing from
    // the hip. Transfer that share to the optic as it comes into view,
    // so the fixed cross stays on the bore throughout a scoped burst.
    const follow=this.prefs?.followRecoil!==false,cut=.64
    const scope=this.zoom>cut&&!!gun?.zoom
    const offset=follow&&s.hex&&gun?.zoom ? .55*(1-min(1,this.zoom/cut)) : .55
    a+=(p.recoilX||0)*(1-offset);b+=(p.recoilY||0)*(1-offset)
    if(world){
      // A fast draft, a reconnect or a classic match can skip the augment
      // warm-up. Give hidden materials the remaining intro time as well.
      if(s.phase==='intro'&&this.prepared!==world)this.compile(s,id).catch(error=>{
        if(this.world===world)console.warn('场景预编译未完成',error)
      })
      const camera=aimCamera(world.camera,p,a,b,f,w/h),g=world.gunCamera,fGun=min(.5+min(w/h,1)*1.07,1.57)
      g.fov=2*atan(1/fGun)*180/PI;g.aspect=w/h;g.position.copy(camera.position);g.quaternion.copy(camera.quaternion);g.updateProjectionMatrix();g.updateMatrixWorld()
      cast.arms.update(p,dt,this.zoom,a,b,g,w<h,this.prefs?.steady!==false)
      // Same pixel, main camera: the weapon pass has its own field of view.
      this.muzzle.copy(cast.arms.muzzle).applyMatrix4(g.matrixWorldInverse);this.muzzle.x*=fGun/f;this.muzzle.y*=fGun/f;this.muzzle.applyMatrix4(camera.matrixWorld)
      this.right.setFromMatrixColumn(camera.matrixWorld,0);this.up.setFromMatrixColumn(camera.matrixWorld,1)
      world.mirror?.cam.layers.enable(4);cast.shadows=!!world.look.cast
      cast.update(s,players,p,dt,{zoom:this.zoom,yaw:a,pitch:b,camera,muzzle:this.muzzle,right:this.right,up:this.up,ground:world.ground})
      world.render(dt,{raid:s.raid,gun:!p.dead&&!scope,grade:{hurt:s.raid?.winner>=0?0:p.dead?.55:max(cast.hurt*.5,p.hp/p.maxHp<.27?.2:0),flash:min(1,cast.fx.boom)}})
    }
    c.clearRect(0,0,w,h);if(quiet)return
    if(!s.range)this.tags(players,p,w,h,f,basis(a,b),walls,s)
    if(scope){
      const r=min(w,h)*.48
      c.save();c.beginPath();c.rect(0,0,w,h);c.arc(w/2,h/2,r,0,2*PI)
      c.fillStyle='#080a0e';c.fill('evenodd')
      c.fillStyle='#090d10';c.fillRect(w/2-r,h/2-.5,r*2,1);c.fillRect(w/2-.5,h/2-r,1,r*2)
      for(let k=-4;k<=4;k++)if(k)c.fillRect(w/2-4,h/2+k*r*.12,8,1)
      c.restore()
    }
    if(world?.ready&&!world.loaded){
      c.save();c.textAlign='center';c.fillStyle='#fff';c.font='bold 14px system-ui'
      c.fillText(world.missing?'地图细节包缺失 · 仅显示基础地形':'正在加载场景细节…',w/2,h*.81);c.restore()
    }
    renderHUD(c,s,p.id,w,h,a,touch,dt,{pitch:b,f:h*f*.5,dpi:this.dpi,sights:gun?.zoom?scope:undefined,dock:touch?this.dock:0,steady:this.prefs?.steady!==false,watching:!!watching,localId:id,practice:this.practice,route:this.route,follow,offset})
    if(watching){
      c.save();c.font='bold 15px system-ui';c.textAlign='center'
      c.fillStyle='#191731dc';c.fillRect(w/2-110,h*.74-16,220,32)
      c.fillStyle='#ffdc92';c.fillText('观战队友  ·  '+p.name,w/2,h*.74+5);c.restore()
    }
    if(!world){c.save();c.fillStyle='#0b1014d9';c.fillRect(w/2-130,h/2-70,260,40);c.fillStyle='#f0f0ea';c.textAlign='center';c.textBaseline='middle';c.font='650 15px system-ui';c.fillText('画面正在恢复，请稍等',w/2,h/2-50);c.restore()}
  }
tags(players,p,w,h,f,B,walls,state){
    const c=this.ctx,eye=(p.dead?EYE_DOWN:EYE)+eyes(p)
    // One reusable row per player. Project and reject off-camera candidates
    // before casting any visibility ray. Never infer hidden enemy positions.
    const rows=this.tagsPool??=[],visible=this.inView??=[]
    visible.length=0
    for(const q of players){
      if(q.id===p.id||q.dead)continue
      const size=q.giant||1,dx=q.x-p.x,dy=50*size-eye+eyes(q),dz=q.y-p.y
      const z=dx*B[6]+dy*B[7]+dz*B[8]
      if(z<24||z>590)continue
      const px=h*f/(2*z),x=Math.round(w/2+(dx*B[0]+dy*B[1]+dz*B[2])*px)
      const y=Math.round(h/2-(dx*B[3]+dy*B[4]+dz*B[5])*px)
      if(x<6||x>w-6||y<8||y>h-10)continue
      const friend=q.team===p.team
      if(!clear(p,q,0,walls)||!friend&&state&&smokeBetween(state,p,q))continue
      const row=rows[visible.length]??={}
      row.x=x;row.y=y;row.z=z;row.px=px*size;row.q=q;row.friend=friend
      visible.push(row)
    }
    if(!visible.length)return
    visible.sort((a,b)=>a.z-b.z)
    const accepted=this.printed??=[]
    accepted.length=0
    c.save();c.textAlign='center';c.lineJoin='round'
    c.font='650 11px "PingFang SC","Microsoft YaHei",system-ui,sans-serif'
    for(const r of visible){
      const {q,x,y,z,friend}=r
      // A second nameplate over the nearest face can be mistaken for its
      // owner. Keep the near one, including while teammates cross the lens.
      let label=z<390&&Math.abs(x-w/2)<w*.18&&y>72&&x>42&&x<w-42,covered=false
      for(const a of accepted){
        const d=Math.abs(x-a.x),v=y-a.y
        if(d<12&&Math.abs(v)<14||d<a.px*11&&v>0&&v<a.px*45){covered=true;break}
        if(d<73&&Math.abs(v)<32)label=false
      }
      if(covered||Math.abs(x-w/2)<18&&Math.abs(y-h/2)<19)continue
      accepted.push(r)
      const hue=q.inv>0?'#fff1c8':friend?'#80ebde':'#ff9d64'
      c.beginPath()
      if(friend){c.moveTo(x-3.8,y);c.lineTo(x,y-3.8);c.lineTo(x+3.8,y);c.lineTo(x,y+3.8)}
      else{c.moveTo(x-5,y-3);c.lineTo(x+5,y-3);c.lineTo(x,y+4)}
      c.closePath();c.lineWidth=2.3;c.strokeStyle='#0a151f';c.stroke();c.fillStyle=hue;c.fill()
      if(!label)continue
      const width=max(40,min(68,c.measureText(q.name).width+10))
      if(Math.abs(x-w/2)<18+width/2&&y-25<h/2+18&&y-7>h/2-18)continue
      c.fillStyle='#081522dc';c.fillRect(x-width/2,y-25,width,18)
      c.fillStyle=hue;c.fillText(q.name,x,y-13,width-6)
      c.fillRect(x-width/2+1,y-9,(width-2)*min(1,max(0,q.hp/q.maxHp)),2)
    }
    c.restore()
  }
}
