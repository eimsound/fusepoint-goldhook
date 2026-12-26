// 饺子大战 on screen: a New Year's Eve table seen by people the size of a peanut.
import * as THREE from '../../../vendor/three.js'
import {release} from '../../kit/engine.js'
import {commitInstances} from '../../kit/buffer.js'
import {ACTION,AIM,HAZARD,READY} from '../../play/telegraph.js'
import {ARRIVE,LAKE,LAKES,PLATES,POT,POTS,STEAMERS,STOVES,SWEEP,SWEEP_DOT,TURN,DISH,REACH,RALLY,ground,level,unpack,ladleLoad,canReturn} from '../acts/dumpling.js'
import {Bars,Marks,flames,steam} from './dumpling/surfaces.js'
import {RIBBON,Soldiers} from './dumpling/soldiers.js'
import {Bits,Chopsticks,Flags,Golden,Signs,sack} from './dumpling/props.js'
import {SceneClip} from './clip.js'
import {Table} from './dumpling/table.js'
import {setDetail} from './dumpling/geo.js'
import {Pots} from './dumpling/pots.js'
import {Room} from './dumpling/room.js'
import {Kitchen} from './dumpling/sound.js'
import {Hud} from './dumpling/hud.js'

const TAU=Math.PI*2,PLATE=['#ff6a78','#ffa25c','#ff3b2e'].map(c=>new THREE.Color(c)),PALE=new THREE.Color('#c9ab86')
const BLUE=[.04,.2,.75],FIRE=[[.95,.13,.015],[.03,.3,1.1]]
function ladleGeometry(){
  const parts=[[new THREE.CylinderGeometry(.032,.026,.78,8).translate(0,-.39,0),'#8a4a28'],[new THREE.CylinderGeometry(.036,.036,.1,8).translate(0,-.02,0),'#ffd27a'],
    [new THREE.SphereGeometry(.17,14,7,0,TAU,Math.PI/2,Math.PI/2).rotateZ(-Math.PI/2).translate(.03,-.86,0),'#d9dee6'],[new THREE.TorusGeometry(.17,.018,6,18).rotateY(Math.PI/2).translate(.03,-.86,0),'#fff4d8']],pos=[],nor=[],col=[]
  for(const [g,color] of parts){
    const q=g.toNonIndexed(),k=new THREE.Color(color);pos.push(...q.attributes.position.array);nor.push(...q.attributes.normal.array)
    for(let i=0;i<q.attributes.position.count;i++)col.push(k.r,k.g,k.b)
    g.dispose();q.dispose()
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.scale(1.55,1.45,1.55);g.computeBoundingSphere();g.userData.shared=true
  return g
}
export default class DumplingView{
  constructor({stage,quality,fx,view}){
    Object.assign(this,{stage,fx,view});const root=this.root=new THREE.Group(),time=this.time={value:0},hero=this.hero={value:new THREE.Vector4()};stage.scene.add(root)
    const clip=this.clip=new SceneClip()
    setDetail(quality);this.room=new Room({stage,root,time});this.table=new Table({stage,quality,time,hero,clip});root.add(this.table.root);const k=this.table.k
    this.bits=new Bits(root);this.marks=new Marks(time);this.bars=new Bars();root.add(this.marks.mesh,this.bars.mesh)
    this.pots=new Pots({root,k,time,bits:this.bits,fx,hero});this.soldiers=new Soldiers({root,quality,time,fx,marks:this.marks,bars:this.bars,bits:this.bits,hero})
    clip.draw.push((frustum,camera)=>{
      this.soldiers.update(this.units,this.slot,this.dt,this.time.value,camera,frustum)
      this.bits.update(this.dt,frustum);this.marks.end();this.bars.end()
    })
    this.flags=new Flags(root,time,k,hero);this.flags.attach(this.table.turn,k);this.signs=new Signs(root,k);this.sticks=new Chopsticks(root,k);this.golden=new Golden(root,hero)
    this.sound=new Kitchen(view);this.hud=new Hud();this.heat=STOVES.map(()=>0);this.owned=STOVES.map(()=>-1);this.ladles=new Map();this.capes=new Map();this.peas=new Set();this.time0=0;this.units=[]
    const bag=sack(k).children[0].geometry;this.sacks=new THREE.InstancedMesh(bag,k.food,26);this.sacks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.sacks.frustumCulled=false;this.sacks.castShadow=false;this.sacks.count=0;this.sacks.visible=false;root.add(this.sacks);this.m=new THREE.Matrix4();this.v3=new THREE.Vector3();this.capeGeos=[]
    const ring=[];STOVES.forEach(s=>{for(let i=0;i<14;i++){const a=i*TAU/14;ring.push([s.x+Math.cos(a)*.45,(s.x?0:TURN.h)+.6,s.z+Math.sin(a)*.45])}});this.fire=flames(time,ring);root.add(this.fire)
    const puff=[],low=quality==='low';for(const p of POTS)for(let i=0;i<(low?6:11);i++){const a=i*2.4;puff.push([p.x+Math.cos(a)*1.7,2.5,p.z+Math.sin(a)*1.7,2.6,6.5,.5])}
    for(const p of STEAMERS)for(let i=0;i<(low?4:8);i++){const a=i*2.4;puff.push([p.x+Math.cos(a)*1.3,2,p.z+Math.sin(a)*1.3,1.9,4.8,.46])}
    for(const p of LAKES)for(let i=0;i<(low?2:5);i++){const a=i*2.4;puff.push([p.x+Math.cos(a)*1.8,.4,p.z+Math.sin(a)*1.8,1.6,2.6,.24])}
    this.steam=steam(time,puff,hero);this.steam.renderOrder=5;root.add(this.steam)
    this.solids=level().solids.filter(o=>o.h+o.y>.5&&!['table','rim','turn','chopsticks'].includes(o.kind)||o.kind==='rest');this.eye=new THREE.Vector3();this.look=new THREE.Vector3();this.dip=0
  }
  event(e,me,age=0){
    this.me=me;const self=this.self||{x:0,z:0},d=Math.hypot(e.x-self.x,e.z-self.z),near=Math.max(0,1-d/22),{fx,bits,sound,stage}=this,dough=['#fff6e2','#f3dcb4','#ffffff']
    const r=e.type==='chop'?DISH.chop:e.type==='thud'?DISH.land:e.type==='plop'?DISH.hit:0
    if(r)this.view.cues.impact(e,r,{age,y:ground(e.x,e.z)+.09,color:e.t===self.team?ACTION:HAZARD})
    switch(e.type){
      case 'trick':
        if(e.move==='splat'){
          bits.burst(e.x,e.y+1.35,e.z,18,1.6,dough);fx.burst('dust',e.x,e.y+1.35,e.z,1.3)
          if(e.pid===me)stage.kick(.4)
        }
        break
      case 'recruit':this.signs.hop(e.x,e.z);fx.burst('dust',e.x,e.y+.5,e.z,.7);sound.play('recruit',d);break
      case 'smack':bits.burst(e.x,e.y,e.z,6,1.1,dough);fx.burst('star',e.x,e.y,e.z,.7);sound.play('smack',d);if(e.pid===me)stage.kick(.28);break
      case 'plop':bits.burst(e.x,e.y+.3,e.z,8,1.1,dough);fx.burst('dust',e.x,.3,e.z,.8);sound.play('plop',d);break
      case 'whomp':fx.burst('dust',e.x,.3,e.z,1.4);bits.burst(e.x,.4,e.z,5,1.3,e.k===6?['#ff8a2a','#ffd24a']:e.k===5?['#ff9a5e','#ffe0c8']:dough);if(e.k===6)fx.burst('boom',e.x,.7,e.z,.6);sound.play('whomp',d);stage.kick(near*.14);break
      case 'boom':bits.burst(e.x,.5,e.z,e.big?20:8,e.big?2:1.2,['#e0241a','#ff8a2a','#ffd24a']);if(e.big){fx.burst('boom',e.x,1.4,e.z,1.8);stage.kick(near*.7);sound.play('thud',d)}break
      case 'general':sound.play('general',e.pid===me?0:d,e.pid===me);this.room.cheer(.6);break
      case 'thud':fx.burst('dust',e.x,.4,e.z,2.6);fx.burst('gold',e.x,1,e.z,2);bits.burst(e.x,.3,e.z,18,1.8,dough);sound.play('thud',d);stage.kick(near*.75);break
      case 'splash':bits.burst(e.x,e.y+.2,e.z,14,1.4,Math.abs(e.x)>20?e.x>0?['#f6e8b4','#fff4cf']:['#e2431c','#ff8a2c']:e.z<0?['#c8411e','#ff9a3a']:['#e08a2c','#ffcf5e']);fx.burst('dust',e.x,e.y+.4,e.z,1.3);sound.play('splash',d);break
      case 'scald':bits.burst(e.x,.4,e.z,16,1.5,['#ff9a3a','#ffcf5e']);fx.burst('dust',e.x,.6,e.z,1.6);sound.play('scald',d);if(e.pid===me)stage.kick(.5);break
      case 'clang':this.pots.event(e);bits.burst(e.x,e.y,e.z,8,1.2,e.t?['#fff4cf']:['#ff8a2c']);fx.burst('star',e.x,e.y,e.z,1.2);sound.play('clang',d);if(e.pid===me)stage.kick(.45);break
      case 'ping':this.pots.event(e);sound.play('ping',d);break
      case 'spit':{const p=POTS[e.t],c=e.t?'#f4e2a4':'#e2381a';bits.lob([p.x,2.6,p.z],[e.x,e.y+.2,e.z],.58,.44,c,()=>{bits.burst(e.x,e.y+.2,e.z,9,1.3,[c,'#ffb04a']);fx.burst('dust',e.x,e.y+.4,e.z,1)},3.4);sound.play('spit',d);break}
      case 'stove':
        this.heat[e.i]=1.8;fx.burst('gold',e.x,1.1,e.z,1.5);fx.burst('fire',e.x,1,e.z,2);sound.play('stove',d)
        break
      case 'stoveOff':{
        const lost=this.owned[e.i]??-1
        this.heat[e.i]=0;fx.burst('smoke',e.x,1.1,e.z,1.5);bits.burst(e.x,.9,e.z,9,1.2,['#6b5a52','#a08c80','#3c302c']);sound.play('douse',lost===this.self?.team?d*.5:d)
        if(lost>=0&&lost===this.self?.team){stage.kick(near*.2)}
        break
      }
      case 'stomp':fx.burst('star',e.x,e.y,e.z,1);bits.burst(e.x,.2,e.z,8,1,dough);sound.play('boing',d);break
      case 'erupt':this.pots.event(e);for(let i=0;i<3;i++)fx.burst(i?'dust':'boom',e.x,3+i,e.z,2.4+i);bits.burst(e.x,2.6,e.z,54,3.3,e.t?['#f6e8b4','#fff4cf','#d8c27a']:['#e2431c','#ff8a2c','#a51208']);sound.play('erupt',d*.4);stage.kick(.35+near*.6);this.room.cheer(1);break
      case 'show':sound.play('show');this.room.cheer(1);break
      case 'chop':this.sticks.strike(e.x,e.z);fx.burst('dust',e.x,.5,e.z,3);fx.burst('star',e.x,.7,e.z,2.2);bits.burst(e.x,.3,e.z,22,2.2,['#a3161c','#fff6e2','#e9b44c']);sound.play('chop',d*.6);stage.kick(.2+near*.8);break
      case 'goldhop':fx.burst('dust',e.x,.4,e.z,1.7);sound.play('boing',d);stage.kick(near*.22);break
      case 'goldhit':this.golden.hit=1;fx.burst('gold',e.x,e.y,e.z,1.2);sound.play('gold',d);break
      case 'goldpop':for(let i=0;i<4;i++)fx.burst('gold',e.x,1+i*.6,e.z,2.5);fx.burst('boom',e.x,1.6,e.z,2);bits.burst(e.x,1.2,e.z,30,2.4,['#ffd75e','#ffb52e','#fff6d0']);sound.play('show');stage.kick(near*.6);break
      case 'goldgone':fx.burst('dust',e.x,1,e.z,2);break
      case 'ko':this.pots.event(e);for(let i=0;i<5;i++)fx.burst(i%2?'boom':'dust',e.x,1.5+i,e.z,3);bits.burst(e.x,2.2,e.z,60,3.6,e.t?['#f6e8b4','#fff4cf','#7cc05a']:['#e2431c','#ff8a2c','#4f9a3c']);sound.play('ko');stage.kick(1);this.room.cheer(1);this.ko=e.t;break
    }
  }
  update(s,me,dt){
    const t=this.time.value=(this.time.value+dt)%3600,a=s.act||{};this.me=me;this.players=s.players
    const slot=s.players.findIndex(p=>p.id===me),self=this.self=s.players[slot]||s.players[0];if(!self)return
    this.phase=s.phase;this.phaseT=s.t;this.win=a.win
    if(!this.units||this.packed!==a.u){this.packed=a.u;this.units=(a.u||[]).map(unpack)}
    this.room.update(dt);this.table.update(a.spin||0);this.marks.begin();this.bars.begin();this.ground(s,a,self,t)
    const eye=this.stage.camera.position;
    // Props clear the view of the player as the opening flight comes down behind him.
    const at=this.view.heroes.get(self.id)?.at||self;this.hero.value.set(at.x,at.y+1,at.z,this.view.first||this.win>=0?0:s.phase==='play'?1:s.phase==='intro'?THREE.MathUtils.smoothstep(s.t,2.8,4.2):0)
    this.slot=slot;this.dt=dt;this.shoot(s);this.threats(s,a,self)
    this.pots.update(a,dt,t);this.flags.update(a,dt);this.signs.update(dt,t,eye);this.sticks.update(a.ev,dt,t);this.golden.update(a.gold,dt,t)
    this.stoves(a,dt);this.people(s,slot,dt);this.bags(s,t);this.hud.update(s,self,slot,this.units,dt)
  }
  ground(s,a,self,t){
    const m=this.marks
    for(const o of this.solids)if(o.kind!=='dish')m.put(o.x,o.y,o.z,(o.r||Math.hypot(o.w,o.d)/2)*1.34,null,.95)
    STOVES.forEach((g,i)=>{
      const [,v]=a.st?.[i]||[-1,0]
      const y=g.x?0:TURN.h
      if(Math.hypot(g.x-self.x,g.z-self.z)<8)this.view.cues.disc(g,REACH,{y:y+.07,style:'charge',
        progress:Math.abs(v)/20,color:v?RIBBON[v>0?1:0]:PALE,alpha:.88})
      else m.put(g.x,y,g.z,REACH,v?RIBBON[v>0?1:0]:PALE,.52,3,Math.abs(v)/20)
    })
    const flush=(a.fl?.[self.team]||0)>=3;for(const p of PLATES)m.put(p.x,.02,p.z,DISH.plate,PLATE[p.k],flush?1:.45,5,flush?1:0)
    if(a.gold)m.put(a.gold[0],.02,a.gold[1],2.1,null,Math.max(.3,1-a.gold[2]*.08))
    for(const p of s.players){
      const h=this.view.heroes.get(p.id)?.at||p,off=Math.abs(h.x)>32||Math.abs(h.z)>20;if(off)continue
      const y=Math.hypot(h.x,h.z)<TURN.r?TURN.h:LAKES.some(o=>Math.hypot(h.x-o.x,h.z-o.z)<LAKE.r)?LAKE.h:0
      m.put(h.x,y,h.z,.96*(p.size||1),RIBBON[p.team??0],Math.max(.25,1-(h.y-y)*.16),p===self?0:1)
    }
  }
  // Shrimp strikes deal damage immediately. Record both ends on that tick:
  // smoothing or a later change of nearest target must not redirect a shot.
  shoot(s){
    const seen=new Set()
    for(const [t,id,team,kind,x,z,tx,tz] of s.act.peas||[]){
      const age=s.t-t+this.view.age
      if(age>=.15)continue
      const from={x:x/20,z:z/20},to={x:tx/20,z:tz/20}
      const d=Math.hypot(from.x-this.self.x,from.z-this.self.z)
      if(d>16)continue
      const big=kind===5
      this.view.cues.arrow(from,to,{width:big?.29:.19,y:big?1.26:.68,color:team===this.self.team?READY:'#ffb670',alpha:.83*(1-age/.15)})
      seen.add(id)
      if(!this.peas.has(id)&&d<10)this.sound.play('pea',d)
    }
    this.peas=seen
  }
  threats(s,a,self){
    if(s.phase!=='play'||a.win>=0)return
    const c=this.view.cues,foe=POTS[1-self.team]
    if(self.rally>s.t)c.disc(self,3.6,{style:'charge',color:READY,progress:1-(self.rally-s.t)/RALLY,y:self.y+.08})
    if(self.boil)c.disc(foe,POT.r+DISH.lip,{style:'warn',color:HAZARD,progress:self.boil/30/DISH.boil})
    if(a.speed>.16)c.band({x:0,z:0},TURN.safe,TURN.r,{style:a.speed>TURN.fast?'live':'warn',color:HAZARD,
      progress:a.speed/TURN.fast,alpha:.75,y:TURN.h+.04})
    if(a.ev?.k==='chop'){
      const e=a.ev
      c.disc(e,DISH.chop,{style:'warn',progress:1-e.t/DISH.delay,color:HAZARD,y:ground(e.x,e.z)+.1})
    }
    for(const u of this.units)if(u.st===ARRIVE&&u.t!==self.team){
      const h=ground(u.x,u.z)
      c.disc(u,DISH.land,{style:'warn',color:HAZARD,progress:1-(u.y-h)/12,y:h+.08})
    }
    for(const [id,team,x,z,left,returned] of a.landings||[]){
      const pt={x:x/100,z:z/100},hostile=self.team!==team
      const u=this.units.find(v=>v.id===id)
      if(!u||Math.hypot(self.x-pt.x,self.z-pt.z)>12)continue
      const y=ground(pt.x,pt.z)+.09
      if(hostile){
        c.disc(pt,DISH.hit,{style:'warn',color:HAZARD,progress:1-left/30,y})
        if(!returned&&canReturn(self)&&Math.hypot(self.x-pt.x,self.z-pt.z)<DISH.hit)c.disc(u,.79,{style:'target',color:READY,y:Math.max(y,u.y+.1)})
      }else if(this.players[u.o]?.id===this.me||returned)c.disc(pt,DISH.hit,{style:'range',color:ACTION,y,alpha:.54})
      else continue
      c.arrow(u,pt,{color:hostile?HAZARD:ACTION,alpha:.78,width:.26,y})
    }
  }
  stoves(a,dt){
    const f=this.fire.data
    STOVES.forEach((s,i)=>{
      this.heat[i]=Math.max(0,this.heat[i]-dt);const [o,v]=a.st?.[i]||[-1,0],c=o<0?BLUE:FIRE[o];this.owned[i]=o
      const h=(o<0?.34+Math.abs(v)*.012:.86)+this.heat[i]*.9
      for(let j=0;j<14;j++){
        const n=i*14+j,g=j*TAU/14-(s.x?0:a.spin||0);f.aTint.setXYZW(n,c[0],c[1],c[2],h)
        if(!s.x){f.aAt.setX(n,Math.cos(g)*.45);f.aAt.setZ(n,Math.sin(g)*.45)}
      }
    });f.aTint.needsUpdate=f.aAt.needsUpdate=true
  }
  // Opera flags on every back: the quickest answer to "is that one ours?".
  capeGeo(team){
    if(this.capeGeos[team])return this.capeGeos[team]
    const shape=new THREE.Shape();shape.moveTo(0,0);shape.lineTo(.62,-.17);shape.lineTo(.5,-.36);shape.lineTo(0,-.52)
    const col=[],pos=[],put=(geo,color)=>{const q=geo.index?geo.toNonIndexed():geo,n=q.attributes.position.count,k=new THREE.Color(color);for(let i=0;i<n;i++){pos.push(q.attributes.position.getX(i),q.attributes.position.getY(i),q.attributes.position.getZ(i));col.push(k.r,k.g,k.b)}q.dispose();geo.dispose()}
    for(const [z,r] of [[-.24,.55],[.24,-.55]]){
      const m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r,0,.3)).setPosition(-.36,1,z),flag=new THREE.ShapeGeometry(shape).rotateY(Math.PI).translate(0,1.12,0).applyMatrix4(m)
      put(flag,team?'#1690e6':'#f02a1c');put(new THREE.CylinderGeometry(.022,.022,1.2,6).translate(0,.56,0).applyMatrix4(m),'#f0c050');put(new THREE.SphereGeometry(.05,8,6).translate(0,1.18,0).applyMatrix4(m),'#ffe08a')
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));geo.computeVertexNormals();geo.computeBoundingSphere();geo.userData.shared=true
    return this.capeGeos[team]=geo
  }
  people(s,slot,dt){
    for(const p of s.players){
      const h=this.view.heroes.get(p.id);if(!h||p.team==null)continue
      let c=this.capes.get(p.id);if(c&&(c.team!==p.team||c.host!==h)){c.mesh.removeFromParent();c=null}
      if(!c){
        if(!this.cape){this.cape=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.75});this.cape.userData.shared=true}
        const mesh=new THREE.Mesh(this.capeGeo(p.team),this.cape);mesh.castShadow=false;mesh.userData.batch=true;(h.body||h.group).add(mesh);c={mesh,team:p.team,host:h};this.capes.set(p.id,c)
      }
      this.sweep(p,h,dt)
    }
  }
  // The ladle rests on the shoulder and comes down in a wide arc. The arc on the
  // table is as wide as the reach in the rules, so a miss explains itself.
  sweep(p,h,dt){
    let o=this.ladles.get(p.id)
    if(!o||o.host!==h){
      o?.free();h.swing=true
      const spoon=new THREE.Mesh(this.ladleGeo??=ladleGeometry(),this.cape)
      spoon.userData.batch=true;h.hands[1].add(spoon)
      o={host:h,spoon,age:9,down:0,free(){spoon.removeFromParent()}};this.ladles.set(p.id,o)
    }
    const going=h.dashAge<.4&&!(p.tumble>0)
    if(h.dashAge<o.age-.05)this.sound.play('sweep',Math.hypot(p.x-this.self.x,p.z-this.self.z))
    o.age=h.dashAge;h.pose=going?'ladle':null
    o.down+=((going?1:0)-o.down)*(1-Math.exp(-dt*(going?45:12)));o.spoon.rotation.z=(1-o.down)*-2.55
    if(this.phase!=='play'||this.win>=0)return
    const c=this.view.cues,wide=Math.acos(SWEEP_DOT)
    if(p.swing){
      const [stamp,x,z,angle]=p.swing,progress=(this.phaseT-stamp+this.view.age)/.2
      if(progress<1&&(p.team!==this.self.team||p.id===this.me))c.sector({x,z},SWEEP,angle,wide,
        {style:'impact',progress,y:ground(x,z)+.12,color:p.team===this.self.team?ACTION:HAZARD,alpha:(1-progress)**1.3})
    }else if(p.id===this.me&&!going&&p.dashCd<=0&&p.tumble<=0){
      const load=p.hotDish===1?[]:ladleLoad(this.units,p,this.slot)
      for(const u of load)c.disc(u,.59,{style:'target',color:READY,y:ground(u.x,u.z)+.1})
      c.sector(p,SWEEP,this.view.facingAim??p.a,wide,{color:load.length?READY:AIM,alpha:.74,y:ground(p.x,p.z)+.12})
    }
  }
  bags(s,t){
    let n=0
    for(const o of s.items){
      const mesh=this.view.items.get(o.id);if(o.kind!=='flour')continue
      if(mesh)mesh.visible=false
      if(n<26){this.m.makeRotationY(t*1.6+o.id).scale(this.v3.set(1.35,1.35+Math.sin(t*5+o.id)*.09,1.35)).setPosition(o.x,o.y+.06+Math.abs(Math.sin(t*3+o.id))*.1,o.z);this.sacks.setMatrixAt(n++,this.m);this.marks.put(o.x,Math.max(0,o.y-.02),o.z,.62,null,.8)}
    }
    commitInstances(this.sacks,n)
  }
  camera(p,{yaw,pitch}){
    const view=this.view,portrait=this.stage.w<this.stage.h
    if(this.phase==='intro'&&!this.stage.steady){
      // Fly from grandma's shoulder down to the squad.
      const k=THREE.MathUtils.smoothstep(this.phaseT||0,.3,4.6),side=(this.self?.team?1:-1),a=(1-k)*1.15,r=THREE.MathUtils.lerp(portrait?46:36,portrait?13:10.5,k)
      const eye=new THREE.Vector3(p.x*k-Math.cos(yaw+a)*r,THREE.MathUtils.lerp(20,5.6,k),p.z*k-Math.sin(yaw+a)*r),look=new THREE.Vector3(THREE.MathUtils.lerp(side*-4,p.x-side*3,k),THREE.MathUtils.lerp(-1,1.4,k),p.z*k)
      view.eye.copy(eye);view.look.copy(look);this.eye.copy(eye);this.look.copy(look);return {eye,look,fov:portrait?66:52}
    }
    if(this.win>=0&&this.win<2){
      this.dip=Math.min(1,this.dip+.012);const c=POTS[1-this.win],s=c.x>0?-1:1,eye=new THREE.Vector3(c.x+s*(portrait?22:15),8.5,c.z+9),look=new THREE.Vector3(c.x+s*2,1.6,0);return {eye,look,fov:portrait?64:54}
    }
    // Fixed table axes. Leave room on the attacking side and show the closest
    // plates and stoves together. A stomp should not lift the whole table.
    const side=p.team?-1:1,w=portrait?.65:1.72
    const x=THREE.MathUtils.clamp(p.x+side*w,portrait?-27:-24,portrait?27:24)
    const z=THREE.MathUtils.clamp(p.z,-16.8,16.8)
    const lift=portrait?10.38:9.36,r=portrait?8.41:7.48
    const look=new THREE.Vector3(x,.8,z),eye=new THREE.Vector3(x-Math.cos(yaw)*r,lift,z-Math.sin(yaw)*r)
    return {eye,look,direct:true,fov:portrait?57:48}
  }
  dispose(){
    this.hud.dispose();this.sound.dispose();this.room.dispose()
    for(const c of this.capes.values())c.mesh.removeFromParent()
    for(const o of this.ladles.values())o.free()
    this.ladleGeo?.dispose()
    for(const g of this.capeGeos)g?.dispose();this.cape?.dispose()
    this.soldiers.dispose();this.table.dispose();this.pots.dispose();this.flags.dispose();this.bits.dispose()
    release(this.root)
  }
}
