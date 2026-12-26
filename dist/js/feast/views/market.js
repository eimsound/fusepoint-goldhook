// Act one on screen: a village market on a snowy night. Static scenery lives in
// market/village.js, effects in market/air.js; this file follows the match state.
import * as THREE from '../../../vendor/three.js'
import {MOODS,release} from '../../kit/engine.js'
import {CAST} from '../../cast.js'
import {EXTRA,KINDS,RULE,BED,benchBox,aboard,destination,nearbyBench,activeOrder} from '../market-rules.js'
import {clamp,flat} from '../core.js'
import {ACTION,READY,HAZARD} from '../../play/telegraph.js'
import {SceneClip} from './clip.js'
import {village} from './market/village.js'
import {CUT,hash} from './market/surface.js'
import {benchGeometry,goodsGeometry,granny,lanternGeometry,homeGeometry,pigParts,tricycleParts} from './market/models.js'
import {Beacons,Marks,flames,frost,glow,halos,iceMaterial,smoke} from './market/air.js'
import {MarketSound} from './market/sound.js'

const HALF=Math.PI/2,{smoothstep}=THREE.MathUtils
const O=new THREE.Object3D(),FROM=new THREE.Vector3(),AIM=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0)
const pose=(x,y,z,ry=0,s=1,rx=0,rz=0)=>{O.position.set(x,y,z);O.rotation.set(rx,ry,rz);O.scale.setScalar(s);O.updateMatrix();return O.matrix}
const NIGHT={...MOODS.night,top:'#081233',mid:'#22376c',low:'#7a5468',fog:'#233854',near:11,far:58,sun:'#b3d6fa',sunAt:[-22,24,-12],sunPower:.74,fill:.26,ground:'#534453',env:.17,exposure:1.03,rimPower:.48,weather:{snow:1,wind:1.1,fireworks:.3}}

// One instanced mesh per kind of goods, shared by stalls, streets, heads and tables.
class Goods{
  constructor(root,material,small){this.root=root;this.material=material;this.small=small;this.map=new Map();this.bounds=new THREE.Sphere()}
  slot(kind){
    let m=this.map.get(kind)
    if(!m){m=this.make(goodsGeometry(kind),48);this.map.set(kind,m)}
    return m
  }
  make(g,size){
    const m=new THREE.InstancedMesh(g,this.material,size)
    if(!g.boundingSphere)g.computeBoundingSphere()
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    m.castShadow=!this.small;m.receiveShadow=true;m.frustumCulled=false;m.count=0;m.size=size;this.root.add(m);return m
  }
  begin(){for(const m of this.map.values())m.count=0}
  put(kind,matrix){
    let m=this.slot(kind)
    if(m.count===m.size){const n=this.make(m.geometry,m.size*2);n.instanceMatrix.array.set(m.instanceMatrix.array);n.count=m.count;m.removeFromParent();m.dispose();this.map.set(kind,m=n)}
    m.setMatrixAt(m.count++,matrix)
  }
  end(clip){
    for(const m of this.map.values()){
      if(clip&&m.count){
        const a=m.instanceMatrix.array,bounds=this.bounds
        bounds.radius=m.geometry.boundingSphere.radius*2+1.5
        let n=0
        for(let i=0;i<m.count;i++){
          bounds.center.fromArray(a,i*16+12)
          if(!clip.intersectsSphere(bounds))continue
          if(n!==i)a.copyWithin(n*16,i*16,i*16+16)
          n++
        }
        m.count=n
      }
      m.visible=m.count>0
      if(!m.visible)continue
      const a=m.instanceMatrix
      a.clearUpdateRanges();a.addUpdateRange(0,m.count*a.itemSize);a.needsUpdate=true
    }
  }
}
function lanternMaterial(time,uMe){
  return new THREE.ShaderMaterial({vertexColors:true,uniforms:{uTime:time,uMe},
    vertexShader:`${CUT.split('void dissolve')[0]}uniform float uTime;varying vec3 c,n,v;void main(){c=color;vec3 at=instanceMatrix[3].xyz;float s=smoothstep(1.8,3.6,distance(at,cameraPosition))*cutaway(at,.5);
      vec3 p=position-vec3(0.,.5,0.);float a=sin(uTime*1.3+at.x*.7+at.z)*.09,b=cos(uTime*1.1+at.z*.9)*.07;p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;p.zy=mat2(cos(b),sin(b),-sin(b),cos(b))*p.zy;p+=vec3(0.,.5,0.);
      vec4 w=instanceMatrix*vec4(p*s,1.);vec4 m=viewMatrix*w;n=normalize(mat3(viewMatrix)*mat3(instanceMatrix)*normal);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}`,
    fragmentShader:`varying vec3 c,n,v;void main(){float f=max(0.,dot(normalize(n),normalize(v)));gl_FragColor=vec4(c*mix(vec3(.55,.32,.3),vec3(2.5,1.9,1.5),f*f)+vec3(.9,.34,.06)*pow(f,5.)*.7,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`})
}
function plates(uMe){
  const c=document.createElement('canvas');c.width=512;c.height=880;const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace
  const g=new THREE.PlaneGeometry(2.7,.42);g.setAttribute('row',new THREE.InstancedBufferAttribute(new Float32Array(11),1))
  // Keep the nameplate clear of the player's head when standing on a delivery pad.
  const mesh=new THREE.InstancedMesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{map:{value:map},uMe},
    vertexShader:'uniform vec4 uMe;attribute float row;varying vec2 u;varying float k;void main(){u=vec2(uv.x,1.-(row+1.-uv.y)/11.);vec4 p=viewMatrix*vec4(instanceMatrix[3].xyz,1.);float s=clamp(-p.z*.06,.5,2.2);k=smoothstep(3.,6.,-p.z);if(uMe.w>.5)k*=smoothstep(3.6,5.2,distance(instanceMatrix[3].xz,uMe.xz));p.xy+=position.xy*s;gl_Position=projectionMatrix*p;}',
    fragmentShader:'uniform sampler2D map;varying vec2 u;varying float k;void main(){gl_FragColor=texture2D(map,u);gl_FragColor.a*=k;if(gl_FragColor.a<.02)discard;\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}),11)
  mesh.frustumCulled=false;mesh.renderOrder=7
  const write=(row,text,color,mine)=>{
    const g=c.getContext('2d'),y=row*80;g.clearRect(0,y,512,80);g.font='800 52px "PingFang SC","Microsoft YaHei",sans-serif';const w=Math.min(470,g.measureText(text).width+56)
    g.fillStyle=mine?'#ffcf52':'#1c0d0ecc';g.beginPath();g.roundRect(256-w/2,y+6,w,68,34);g.fill();g.lineWidth=5;g.strokeStyle=color;g.stroke()
    g.textAlign='center';g.textBaseline='middle';g.fillStyle=mine?'#4a1208':'#fff3dc';g.fillText(text,256,y+42,440);map.needsUpdate=true
  }
  return {mesh,map,write}
}
export default class MarketView{
  constructor({stage,level,quality,fx,view}){
    if(level.stalls&&!level.solids.some(o=>o.kind==='awning')){
      level={...level,solids:[...level.solids,...level.stalls.map(([x,z])=>({x,y:2.25,z,w:3.5,h:.2,d:2.3,kind:'awning'}))]}
    }
    Object.assign(this,{stage,level,quality,fx,view});const low=quality==='low'
    this.root=new THREE.Group();stage.scene.add(this.root);stage.setMood(NIGHT)
    const clip=this.clip=new SceneClip()
    const land=this.land=village(level,quality,clip),time=this.time=land.surf.shared.uTime,{make}=land.surf;this.root.add(land.root)
    this.sound=new MarketSound(view);this.marks=new Marks(time);this.beacons=new Beacons(time)
    const wares=make('plaster',{vertexColors:true,color:'#fff',rough:.46,amount:.1,boost:.26,cut:false},'none');wares.side=THREE.DoubleSide;this.goodsSet=new Goods(this.root,wares);this.pileSet=new Goods(this.root,wares,true)
    // Decode delayed spawns during the flyover, including the golden fish.
    this.batchesItems=true
    for(const kind of [...KINDS,...Object.keys(EXTRA)])this.goodsSet.slot(kind)
    this.root.add(this.marks.mesh,this.beacons.mesh)
    const lamps=new THREE.InstancedMesh(lanternGeometry(),lanternMaterial(time,land.surf.shared.uMe),land.lanterns.length);land.lanterns.forEach(([x,y,z,s],i)=>lamps.setMatrixAt(i,pose(x,y,z,i,s)));lamps.frustumCulled=false
    clip.instances(lamps,.19,land.covers)
    clip.draw.push(frustum=>this.goodsSet.end(frustum))
    this.root.add(lamps,flames(level.fires,time),smoke(land.smokes,time),smoke(land.steam,time,'#ffe3c4',.3))
    if(!low)this.root.add(this.glow=halos(land.lanterns,time,land.surf.shared.uMe))
    this.root.add(this.frost=frost())
    // Two fires, one lamp that stands in for whichever lantern is closest.
    this.lights=Array.from({length:low?1:3},(_,i)=>{const l=new THREE.PointLight(i<2&&!low?'#ff8a3c':'#ffb070',0,i<2?11:8,1.7);this.root.add(l);return l})
    const paint=make('plaster',{vertexColors:true,color:'#fff',rough:.6,amount:.15,boost:.12},'none')
    paint.side=THREE.DoubleSide
    this.solid=(g,n=0)=>{const m=n?new THREE.InstancedMesh(g,paint,n):new THREE.Mesh(g,paint);m.castShadow=m.receiveShadow=true;if(n)m.frustumCulled=false;this.root.add(m);return m}
    this.homes=this.solid(homeGeometry(),level.homes.length);this.plates=plates(land.surf.shared.uMe);this.root.add(this.plates.mesh)
    this.benches=this.solid(benchGeometry(),6)
    this.ice=new THREE.InstancedMesh(new THREE.RoundedBoxGeometry(1.3,2.05,1.3,2,.14),iceMaterial(time),10);this.ice.frustumCulled=false;this.ice.renderOrder=5;this.root.add(this.ice)
    const g=granny();this.granny=new THREE.Group();this.granny.add(this.solid(g.body),this.armL=this.solid(g.arm),this.armR=this.solid(g.arm))
    this.armL.position.set(0,.92,-.42);this.armR.position.set(0,.92,.42);this.granny.position.set(0,3.29,-17.35);this.granny.rotation.y=-HALF;this.granny.scale.setScalar(1.2);this.root.add(this.granny)
    this.buildTricycle();this.buildPig()
    this.warmStep=0
    this.tugs=new Map();this.grabs=new Map()
    this.cords=new THREE.InstancedMesh(new THREE.CylinderGeometry(.035,.035,1,6),new THREE.MeshBasicMaterial({color:'#ff4a2e'}),5)
    this.cords.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.cords.frustumCulled=false;this.cords.count=0;this.cords.visible=false;this.root.add(this.cords)
    this.piles=level.homes.map(()=>[]);this.flights=[];this.steps=new Map();this.owner='';this.shout=0;this.lift=0;this.reach=1;this.away=0;this.dt=.016;this.crackle=0
    this.flying=new Uint16Array(level.homes.length);this.pilesDirty=true
    this.blocks=[...level.solids.filter(o=>['house','roof','stall','awning','gate','crate'].includes(o.kind)),...this.backdrop()]
  }
  goods(kind){const o=new THREE.Object3D();o.goods=kind;return o}
  backdrop(){
    const hw=this.level.w/2,wide=this.level.homes.length>4,out=[]
    for(const s of [-1,1]){
      for(const x of wide?[-18.4,-10,0,10,18.4]:[-14,-7,0,7,14]){const mama=!x&&s<0;out.push({x,z:s*19.7,y:0,w:mama?8:7.4,d:4.6,h:mama?8:4.5,big:1})}
      for(const z of [-6.5,6.5])out.push({x:s*(hw+2.7),z,y:0,w:4.6,d:7.4,h:4.5,big:1})
    }
    return out
  }
  buildTricycle(){
    const {frame,wheel,driver}=tricycleParts(),t=this.tri=new THREE.Group();this.triBody=new THREE.Group()
    this.driver=this.solid(driver);this.driver.position.set(2.75,1.05,0);this.wheels=this.solid(wheel,3);t.add(this.wheels)
    this.triBody.add(this.solid(frame),this.driver);t.add(this.triBody)
    for(const s of [-1,1]){const g=new THREE.PlaneGeometry(1.9,.4),[u,v,du,dv]=this.land.signAt.last,a=g.attributes.uv;for(let i=0;i<4;i++)a.setXY(i,u+a.getX(i)*du,v+a.getY(i)*dv);const m=new THREE.Mesh(g,this.land.owned[2]);m.position.set(0,.62,s*1.5);m.rotation.y=s>0?0:Math.PI;this.triBody.add(m)}
    const beam=new THREE.Mesh(new THREE.ConeGeometry(2.4,11,20,1,true),new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 u;void main(){${glow('vec3(1.,.86,.55)','pow(max(0.,u.y),2.6)*.5')}}`}))
    beam.rotation.z=HALF;beam.position.set(4.4+5.5,1,0);t.add(beam);this.beam=beam
    const lamps=[[-2.2,2,-1.35],[-2.2,2,1.35],[2.2,2.4,-.75],[2.2,2.4,.75],[4.2,2.4,-.6],[4.2,2.4,.6]],m=this.triLamps=new THREE.InstancedMesh(lanternGeometry(),lanternMaterial(this.time,this.land.surf.shared.uMe),6)
    lamps.forEach(([x,y,z],i)=>m.setMatrixAt(i,pose(x,y,z,i,.5)));m.frustumCulled=false;this.triBody.add(m);t.visible=false;this.root.add(t)
  }
  buildPig(){
    const p=pigParts();this.pig=new THREE.Group();this.pig.add(this.solid(p.body),this.trotters=this.solid(p.leg,4));this.pig.visible=false;this.root.add(this.pig);this.pigAt=null
  }
  event(e,me,age=0){
    const mine=e.pid===me,{sound:o,fx}=this,h=this.view.heroes.get(e.pid),hero=h?.at
    if(e.type==='tug')this.tug(e,me)
    else if(e.type==='pick'&&hero){
      if(mine)o.play('pick',null,hero.stack?.length||0)
    }else if(e.type==='deliver'){
      const home=this.level.homes[e.home],n=e.kinds.length
      e.kinds.forEach((kind,i)=>this.flights.push({kind,home:e.home,t:-i*.075,x:e.x,y:e.y+1.7+(n-1-i)*.3,z:e.z,i,mine}))
      if(mine&&n>=5)fx.burst('confetti',home.tx,1.6,home.tz,.7+n*.07);if(n>1)h?.react('happy',1.4);if(mine)this.stage.kick(Math.min(.6,n*.06))
    }else if(e.type==='reward'&&mine){this.fx.burst('boom',e.x,e.y+2,e.z,1.3);o.play('reward')}
    else if(e.type==='order'){this.shout=3;o.play('pot');this.fx.burst('gold',0,5,-17,1.6)}
    else if(e.type==='freeze'){fx.burst('flakes',e.x,e.y+1,e.z,1.1);o.play('freeze',mine?null:e)}
    else if(e.type==='crack'){fx.burst('flakes',e.x,e.y+1.2,e.z,.7);o.play('crack',e)}
    else if(e.type==='shatter'){fx.burst('puff',e.x,e.y+1,e.z,1.4);fx.burst('splash',e.x,e.y+1,e.z,1.3);o.play('shatter',mine?null:e);if(mine)this.stage.kick(.4)}
    else if(e.type==='boing'){this.fx.burst('dust',e.x,e.y,e.z,.8);o.play('boing',e)}
    else if(e.type==='thud'){
      this.view.cues.impact(e,RULE.impact,{age,color:e.hit?HAZARD:ACTION,y:e.y+.08})
      this.fx.burst('dust',e.x,e.y+.2,e.z,e.hit?1.2:.7);o.play('thud',e);if(mine)this.stage.kick(.3)}
    else if(e.type==='miss'&&mine)this.fx.burst('dust',e.x,e.y+.4,e.z,.4)
    else if(e.type==='lift'&&mine)o.play('thud',e)
    else if(e.type==='smash'){this.fx.burst('star',e.x,e.y+.5,e.z,1);this.fx.burst('dust',e.x,e.y+.3,e.z,1.3);o.play('smash',e)}
    else if(e.type==='poof')this.fx.burst('dust',e.x,e.y+.3,e.z,1)
    else if(e.type==='oink')o.play('oink',e)
    else if(e.type==='shine'&&!e.pid){this.fx.burst('boom',e.x,e.y+1,e.z,1.5);o.play('shine')}
    else if(e.type==='honk'){o.play('honk',{x:e.x*.5,z:e.z});o.play('bell');this.honk=1}
    else if(e.type==='late'&&mine){h?.react('sad',4);o.play('sad')}
    if(e.type==='boom'&&h){h.burn=1.6;h.react('shocked',1.2)}
    if(mine&&e.type==='boom')this.stage.kick(.5)
  }
  // The parcel stretches over the same interval as the guard meter.
  tug(e,me){
    const at=e.pid===me||e.by===me?null:e,victim=this.view.heroes.get(e.pid),thief=this.view.heroes.get(e.by)
    if(e.outcome==='warn'){this.tugs.set(e.pid,this.time.value);if(!at)this.sound.play('tug',at);victim?.react('scared',RULE.tug);return}
    this.tugs.delete(e.pid)
    if(e.outcome==='block'||e.outcome==='take')this.view.cues?.impact(e,1.1,{color:e.outcome==='block'?READY:ACTION})
    if(e.outcome==='take'&&victim&&thief){
      const {x,y,z}=victim.group.position
      this.grabs.set(e.by,{t:0,x,y:y+1.8+(victim.at.stack?.length||0)*.3,z})
      this.sound.play('snatch',at);victim.react('sad',1.4);thief.react('happy',1.4)
    }else if(e.outcome==='block'&&thief){
      this.fx.burst('star',(e.x+thief.at.x)/2,e.y+1.5,(e.z+thief.at.z)/2,1);thief.strike(.08,.05);victim?.react('smug',1.3)
      if(!at)this.stage.kick(.3)
    }
  }
  // Moves the top parcel: pulled away from its owner, or flying to the new one.
  loot(p,h,thief,dt,t){
    const top=h.pile.at(-1),k=1/(p.size||1),g=h.group.position
    if(thief&&top){
      const to=thief.group.position,f=clamp(p.tugEnd!=null?1-(p.tugEnd-this.lastState.t)/RULE.tug:(this.time.value-(this.tugs.get(p.id)??this.time.value-RULE.tug/2))/RULE.tug,0,1),pull=.12+.4*f*f,jerk=Math.sin(t*38)*.05*(1-f*.4)
      top.position.x+=((to.x-g.x)*pull+jerk)*k;top.position.z+=((to.z-g.z)*pull-jerk)*k;top.position.y+=(1.75-top.position.y)*pull*.8
      top.rotation.z+=jerk*5
      this.marks.put(1,h.at.x,(h.at.y||0)+.04,h.at.z,3.1-1.5*f,0,'#ff3b24',1.5)
      // A red cord runs from the thief's hands to the parcel.
      const n=this.cords.count;if(n<5){
        FROM.set(to.x+(g.x-to.x)*.2,(to.y||0)+1.35,to.z+(g.z-to.z)*.2);AIM.copy(top.position).multiplyScalar(1/k).add(g).sub(FROM)
        const long=AIM.length()||1;O.position.copy(FROM).addScaledVector(AIM,.5);O.quaternion.setFromUnitVectors(UP,AIM.multiplyScalar(1/long));O.scale.set(1,long,1);O.updateMatrix()
        this.cords.setMatrixAt(n,O.matrix);this.cords.count=n+1;this.cords.instanceMatrix.needsUpdate=true
      }
    }
    const o=this.grabs.get(p.id);if(!o)return
    o.t+=dt/.24
    if(o.t>=1||!top){this.grabs.delete(p.id);return}
    const e=1-(1-o.t)**2,at=top.position
    at.x+=((o.x-g.x)*k-at.x)*(1-e);at.y+=((o.y-g.y)*k-at.y)*(1-e)+Math.sin(o.t*Math.PI)*.7;at.z+=((o.z-g.z)*k-at.z)*(1-e)
  }
  // Small things in the way dissolve (see CUT). Only whole houses move the camera:
  // it climbs a little, then closes in.
  camera(p,{yaw,pitch}){
    const {view,stage,dt}=this,me=this.land.surf.shared.uMe.value;me.set(p.x,(p.y||0)+1.5,p.z,view.first||this.intro!=null?0:1);if(view.first)return null
    // Ease only clearance and the extra distance for a tall stack. A pickup
    // must not step the camera backwards, nor should a wall delay a turn.
    const extra=Math.min(2.55,Math.max(0,(p.stack?.length||0)-2)*.43)
    this.extra=view.snap?extra:THREE.MathUtils.damp(this.extra||0,extra,6,dt)
    const portrait=stage.w<stage.h,base=(portrait?7.12:5.94)+this.extra,cx=Math.cos(yaw),cz=Math.sin(yaw),hx=p.x,hy=(p.y||0)+1.45,hz=p.z
    const spot=(lift,k)=>{const a=Math.min(1.35,pitch-.028+lift),d=base*k;return [p.x-cx*Math.cos(a)*d,Math.max(.5,(p.y||0)+1.6+Math.sin(a)*d),p.z-cz*Math.cos(a)*d]}
    const inside=(o,x,y,z,r)=>y>o.y-r&&y<o.y+o.h+r&&Math.abs(x-o.x)<o.w/2+r&&Math.abs(z-o.z)<o.d/2+r
    const clear=([x,y,z])=>{
      for(const o of this.blocks){
        if(inside(o,x,y,z,.5))return false
        // The village's two playable houses have no backdrop flag. Their
        // eaves can still cut right across the camera-to-runner segment.
        if(o.big||o.kind==='house'||o.kind==='roof')for(let i=2;i<20;i++){const k=i/20;if(inside(o,hx+(x-hx)*k,hy+(y-hy)*k,hz+(z-hz)*k,.1))return false}
      }
      return true
    }
    let want=[.65,.55];for(const c of [[0,1],[.12,1],[.24,1],[.08,.78],[.36,.95],[.26,.75],[.48,.85],[.4,.65],[.65,.75],[.87,.85],[1.08,1]])if(clear(spot(...c))){want=c;break}
    const f=view.snap?1:1-Math.exp(-dt*5);this.lift+=(want[0]-this.lift)*f;this.reach+=(want[1]-this.reach)*f
    if(!view.snap&&!clear(spot(this.lift,this.reach))&&clear(spot(...want)))[this.lift,this.reach]=want
    const eye=new THREE.Vector3(...spot(this.lift,this.reach)),look=new THREE.Vector3(p.x+cx*1.08,(p.y||0)+1.01+this.extra*.24,p.z+cz*1.08)
    if(this.intro!=null){
      const k=smoothstep(this.intro,.6,4.7),a=.7-k*.5;eye.lerp(new THREE.Vector3(Math.sin(a)*27,15,Math.cos(a)*25),1-k);look.lerp(new THREE.Vector3(0,2,-4),1-k)
    }
    return {eye,look,direct:this.intro==null,fov:portrait?61:55}
  }
  dress(s,me){
    const key=s.act.homes.map(h=>h[0]).join()+me;if(key===this.owner)return;this.owner=key
    const row=this.plates.mesh.geometry.attributes.row;let n=0
    this.tint=s.act.homes.map(([id],i)=>{
      const h=this.level.homes[i],p=s.players.find(q=>q.id===id),c=CAST[p?.skin]?.coat||'#b9372b',turn=Math.atan2(h.x-h.tx,h.z-h.tz)
      this.homes.setMatrixAt(i,pose(h.tx,0,h.tz,turn));this.homes.setColorAt(i,new THREE.Color(c))
      if(p&&id===me){this.plates.write(n,'我家在这',c,true);this.plates.mesh.setMatrixAt(n,pose(h.tx,3.35,h.tz));row.setX(n,n);n++}
      return c
    })
    this.plates.mesh.count=n;this.plates.mesh.instanceMatrix.needsUpdate=row.needsUpdate=this.homes.instanceMatrix.needsUpdate=true;if(this.homes.instanceColor)this.homes.instanceColor.needsUpdate=true
  }
  // Space the first draws across the five-second intro. A late join skips
  // these passes entirely so it never pays for the whole list during play.
  warmActors(t){
    if(this.warmStep>=6||t<.4+this.warmStep*.18)return
    const {stage,fx}=this
    let roots
    switch(this.warmStep){
      case 0:roots=[fx.mesh,...fx.words.map(w=>w.mesh)];break
      case 1:roots=[...stage.batches.values()].filter(b=>!b.mesh.visible).map(b=>b.mesh);break
      case 2:roots=[this.frost];break
      case 3:roots=[this.ice];break
      case 4:roots=[this.pig,...[...this.goodsSet.map.values()].filter(m=>!m.visible)];break
      case 5:roots=[this.tri];break
    }
    if(!roots.length||stage.primeHidden(roots))this.warmStep++
  }
  update(s,me,dt){
    const {act}=s,t=this.time.value=this.stage.clock,{marks,beacons,goodsSet:set,view}=this,self=s.players.find(p=>p.id===me)||s.players[0]
    this.dt=dt;this.intro=s.phase==='intro'?s.t:null;if(!act?.homes)return
    if(this.intro!=null)this.warmActors(this.intro)
    if(this.lastState!==s){this.dress(s,me);this.lastState=s}
    this.sound.ear=self;marks.begin();beacons.begin();set.begin()
    if(this.stage.rockets)this.stage.rockets.rate=act.tri?1.1:.3
    if(this.glow)this.glow.visible=this.stage.quality!=='low'&&this.stage.pressure<3
    const flick=1+Math.sin(t*11)*.07+Math.sin(t*17.3+1)*.06
    let near,next,d1=Infinity,d2=Infinity
    for(const f of this.level.fires){
      const d=(f[0]-self.x)**2+(f[1]-self.z)**2
      if(d<d1){next=near;d2=d1;near=f;d1=d}
      else if(d<d2){next=f;d2=d}
    }
    this.lights.forEach((l,i)=>{
      if(i<2&&this.lights.length>1||!i&&d1<49){const f=i&&next||near;l.position.set(f[0]+Math.sin(t*9)*.06,1.35,f[1]);l.intensity=26*flick}
      else{const k=this.land.lit.sample(self.x,self.z);l.position.set(self.x-1.6,self.y+5.6,self.z+1.6);l.intensity=24*k}
    })
    this.people(s,self,dt,t);this.trade(s,self,dt,t);this.actors(s,self,dt,t);this.guide(s,self,t)
    marks.end();beacons.end()
    this.crackle-=dt;if(this.crackle<0){this.crackle=.05+Math.random()*.16;const [x,z]=near;this.sound.play('crackle',{x,z})}
    const u=this.frost.material.uniforms,cold=self.ice>0?1:smoothstep(self.cold||0,.45,1)*.8;u.k.value+=(cold-u.k.value)*(1-Math.exp(-dt*4));u.asp.value=this.stage.w/this.stage.h;this.frost.visible=u.k.value>.01
  }
  people(s,self,dt,t){
    let ice=0;const eye=this.view.stage.camera.position,prey=new Map()
    for(const p of s.players)if(p.snatcher)prey.set(p.snatcher,p)
    if(this.cords)this.cords.count=0
    for(const p of s.players){
      const h=this.view.heroes.get(p.id);if(!h)continue
      const at=h.at,blink=h.group.visible,mark=this.view.heroes.get(prey.get(p.id)?.id)
      if(mark){const d=(at.a||0)-Math.atan2(mark.at.z-at.z,mark.at.x-at.x);h.face2=Math.atan2(Math.sin(d),Math.cos(d));h.pose='tug'}
      else if(h.pose==='tug')h.pose=null
      h.frost=p.ice>0?1:smoothstep(p.cold||0,.5,1)*.75;h.mood=p.ice>0||p.cold>.62?'scared':s.phase==='tally'&&aboard(p,s.act.tri)?'happy':null;h.burn=Math.max(0,(h.burn||0)-dt);h.heat=Math.min(1,h.burn)
      if(p.ice>0){
        h.update({...at,vx:0,vz:0,tumble:0,inv:0,ground:true},0,0);h.group.position.x+=Math.sin(t*42)*.012
        const k=p.size||1,spin=(h.iceTurn=(h.iceTurn||0)+Math.hypot(p.vx,p.vz)*dt*.55);h.group.rotation.y=spin;this.ice.setMatrixAt(ice++,pose(at.x,(at.y||0)+1.02*k,at.z,spin,k))
      }else{
        h.group.rotation.y=0;h.iceTurn=0
        if(p.cold>.62&&!(p.tumble>0))h.group.position.x+=Math.sin(t*47+p.x)*.022*(p.cold-.5)
      }
      if(p.id===self.id&&this.view.first&&!(p.tumble>0))h.group.visible=false
      if(p.id!==self.id&&Math.hypot(at.x-eye.x,Math.max(0,eye.y-(at.y||0)-1.9-p.stack.length*.3),at.z-eye.z)<3)h.group.visible=false
      if(p.id===self.canGrab)this.view.cues.disc(at,1.04,{style:'target',color:READY,y:at.y+.06})
      if(p.id===self.snatcher)this.view.cues.disc(p,RULE.tether,{color:HAZARD,y:p.y+.06,alpha:.75})
      if(p.snatcher&&(p.id===self.id||p.snatcher===self.id)){
        this.view.cues.disc(at,1.26,{style:'charge',color:p.id===self.id?HAZARD:ACTION,progress:1-(p.tugEnd-s.t)/RULE.tug,y:at.y+.09})
      }
      if(p.id===self.id&&(p.ice>0||p.guarding))this.view.cues.disc(at,1.12,{style:'charge',color:READY,progress:p.ice>0?p.ice/RULE.ice:1,y:at.y+.08})
      // Everyone leaves tracks. Only the newest 180 are kept.
      const last=this.steps.get(p.id)
      if(!last)this.steps.set(p.id,{x:p.x,z:p.z,side:1})
      else{
        const dx=p.x-last.x,dz=p.z-last.z,d2=dx*dx+dz*dz
        if(p.ground&&(p.y||0)<.1&&!(p.tumble>0)&&d2>.62*.62){
          const a=Math.atan2(dz,dx);last.side=-last.side
          this.marks.footprint(p.x-Math.sin(a)*last.side*.15,p.z+Math.cos(a)*last.side*.15,a,t)
          last.x=p.x;last.z=p.z
        }else if(d2>4){last.x=p.x;last.z=p.z}
      }
      if(p.snatcher||this.grabs?.has(p.id))this.loot(p,h,this.view.heroes.get(p.snatcher),dt,t)
      if(!blink||!h.group.visible||!h.pile.length)continue
      // The renderer walks the skeleton later. Only its siblings on the head need a matrix now.
      h.group.updateWorldMatrix(false,false)
      for(const g of h.pile)if(g.goods){g.updateWorldMatrix(false,false);this.goodsSet.put(g.goods,g.matrixWorld)}
    }
    if(this.cords)this.cords.visible=this.cords.count>0
    this.ice.count=ice;this.ice.visible=ice>0;if(ice)this.ice.instanceMatrix.needsUpdate=true
  }
  trade(s,self,dt,t){
    const set=this.goodsSet,order=activeOrder(s,self)?.k,eye=this.view.stage.camera.position
    for(const o of s.items){
      // Goods on a roof that dissolves in front of the lens would fill the screen.
      if(o.y>1.3&&Math.hypot(o.x-eye.x,o.y-eye.y,o.z-eye.z)<5.2&&flat(o,self)>1.8)continue
      const big=o.kind==='gold'?1.25:1.12
      set.put(o.kind,pose(o.x,o.y+Math.sin(t*3+o.id)*.05+.05,o.z,t+o.id,big))
      const hot=o.kind===order,fine=!!EXTRA[o.kind];this.marks.put(1,o.x,o.y+.035,o.z,hot||fine?1.7:1.15,0,hot?'#ffc979':fine?'#ffd23f':'#ffe9c4',hot||fine?.69:.14)
      if(hot&&!self.stack.includes(order)&&flat(self,o)<9){
        this.view.cues.disc(o,.68,{style:'target',color:ACTION,y:o.y+.06,alpha:.83})
      }
      if(o.kind==='gold')this.beacons.put(o.x,o.y,o.z,.7,13,'#ffc02e',.66)
    }
    const flying=this.flying.fill(0)
    if(this.flights.length)this.flights=this.flights.filter(f=>{
      f.t+=dt*2.3;const h=this.level.homes[f.home];flying[f.home]++
      const k=clamp(f.t,0,1),e=k*k*(3-2*k);set.put(f.kind,pose(f.x+(h.tx-f.x)*e,f.y+(1.2-f.y)*e+Math.sin(k*Math.PI)*1.9,f.z+(h.tz-f.z)*e,k*7+f.i,1+Math.sin(k*Math.PI)*.3))
      if(f.t<1)return true
      flying[f.home]--;this.piles[f.home].push(f.kind);this.pilesDirty=true
      this.fx.burst('gold',h.tx,1.3,h.tz,.6);this.sound.play('coin',f.mine?null:{x:h.tx,z:h.tz},f.i);return false
    })
    s.act.homes.forEach(([,n],i)=>{
      const pile=this.piles[i]
      if(pile.length>=n-flying[i]&&pile.length<=n)return
      this.pilesDirty=true
      while(pile.length<n-flying[i])pile.push(KINDS[Math.floor(hash(pile.length,i)*KINDS.length)])
      if(pile.length>n)pile.length=n
    })
    if(this.pilesDirty)this.restock()
    this.level.homes.forEach((h,i)=>{
      const mine=s.act.homes[i][0]===self.id
      if(mine&&self.stack.length)this.view.cues.disc(h,RULE.pad,{style:'charge',color:ACTION})
      else this.marks.put(0,h.x,.03,h.z,RULE.pad*2,0,mine?'#ffc93c':this.tint[i],mine?.29:.087)
    })
    const near=nearbyBench(s,self)
    let n=0;for(const b of s.act.benches){
      if(b.s>1)continue;this.benches.setMatrixAt(n++,pose(b.x,b.y,b.z,b.o?HALF:0));if(b===near)this.marks.put(0,b.x,b.y+.03,b.z,2.25,0,'#6fbaff',.85)
    }
    for(const p of s.players)if(p.bench&&n<6){const h=this.view.heroes.get(p.id);if(h?.group.visible){const a=h.at.a;this.benches.setMatrixAt(n++,pose(h.at.x+Math.cos(a)*.5,h.at.y+.35,h.at.z+Math.sin(a)*.5,HALF-a,.8,0,.25))}}
    if(self.aim){
      const b=benchBox(self.aim)
      this.view.cues.box(b,b.w/2,b.d/2,{style:'target',color:READY})
      this.view.cues.disc(b,RULE.impact,{color:READY})
    }
    for(const p of s.players)if(p.heave){
      const h=p.heave
      this.view.cues.disc(h,RULE.impact,{style:'warn',color:p.id===self.id?ACTION:HAZARD,progress:1-h.t/RULE.windup,y:h.y+.09})
    }
    const corners=this.level.corners||(this.level.stalls||[]).filter(o=>o[4]!=null).sort((a,b)=>a[4]-b[4]).map(([x,z])=>[x,z])
    if(corners.length&&s.act.corner!=null&&!s.act.tri&&s.act.cornerUntil>s.t){const [x,z]=corners[s.act.corner];this.beacons.put(x,0,z,.55,8,'#ffd23f',.55)}
    this.benches.count=n;this.benches.instanceMatrix.needsUpdate=true
  }
  // Delivered goods stay in a cached batch until the next delivery.
  restock(){
    const set=this.pileSet;set.begin()
    this.piles.forEach((pile,i)=>{
      const h=this.level.homes[i],start=Math.max(0,pile.length-24),side=Math.abs(h.tz)<15;let k=0
      for(const [row,cols] of [[0,10],[1,7],[2,4],[3,3]])for(let c=0;c<cols&&start+k<pile.length;c++,k++){
        const deep=row<2?(c%2?.26:-.26):0,wide=row<2?(Math.floor(c/2)-(Math.ceil(cols/2)-1)/2)*.5:(c-(cols-1)/2)*.42
        set.put(pile[start+k],pose(h.tx+(side?deep:wide),.86+row*.31,h.tz+(side?wide:deep),k*2.4,.95))
      }
    })
    set.end();this.pilesDirty=false
  }
  actors(s,self,dt,t){
    const {act}=s;this.shout=Math.max(0,this.shout-dt);const wild=this.shout>0?1:act.order?.35:.1
    this.granny.position.y=3.29+Math.abs(Math.sin(t*(this.shout?9:2.2)))*.16*wild;this.granny.rotation.z=Math.sin(t*5)*.05*wild
    this.armL.rotation.z=.5+wild*1.5+Math.sin(t*12)*.55*wild;this.armR.rotation.z=.4+wild*1.9+Math.cos(t*12)*.55*wild
    if(act.order){this.goodsSet.put(act.order.k,pose(0,6.5+Math.sin(t*2)*.15,-15.6,t*1.4,3.6));this.marks.put(1,0,3.31,-17.4,3.4,0,'#ffb52e',1)}
    // Tricycle, including its exit with everyone on board during the tally.
    const tri=act.tri,g=this.tri;g.visible=!!tri
    if(tri){
      if(s.phase==='tally')this.away+=dt*(2+this.away*.9);const x=tri.x,moving=Math.abs(tri.v)>.3||this.away>0
      g.position.x=x+this.away
      this.honk=Math.max(0,(this.honk||0)-dt*1.8);this.triBody.rotation.z=Math.sin(t*31)*.004+(moving?Math.sin(t*19)*.008:0);this.triBody.scale.y=1+Math.sin(this.honk*22)*this.honk*.05
      this.driver.rotation.y=Math.sin(t*2.1)*(moving?.1:.5);this.driver.position.y=1.05+Math.abs(Math.sin(t*7))*.04
      this.roll=(this.roll||0)-(Math.abs(tri.v)+(this.away>0?6:0))*dt/.47;[[-1.5,-1.12],[-1.5,1.12],[4.15,0]].forEach(([wx,wz],i)=>this.wheels.setMatrixAt(i,pose(wx,.47,wz,0,1,0,this.roll)));this.wheels.instanceMatrix.needsUpdate=true
      if(!this.away&&Math.abs(tri.v)>BED.fast){
        const nose={x:x+(BED.back+BED.front)/2,z:0}
        this.view.cues.box(nose,(BED.front-BED.back)/2,BED.side,{style:'live',color:HAZARD})
        this.view.cues.arrow({x:x+BED.front,z:0},{x:x+BED.front+Math.min(5,tri.v*.34),z:0},{style:'route',color:HAZARD,width:.38})
      }else if(!this.away){
        this.view.cues.box({x,z:0},BED.w/2+BED.lip,BED.d/2+BED.lip,{style:'charge',color:aboard(self,tri)?READY:ACTION,y:BED.h+.055})
      }
      if(this.away)for(const p of s.players){const h=this.view.heroes.get(p.id);if(h&&aboard(p,tri)){h.group.position.x+=this.away;h.group.position.y+=Math.abs(Math.sin(t*9+p.skin))*.18}}
      if(!(this.putt>t)){this.putt=t+(moving?.07:.13);this.sound.play('engine',{x:g.position.x,z:0},moving?2:0);this.fx.burst('dust',g.position.x-3.1,.5,.8,.35)}
    }
    const pig=act.pig;this.pig.visible=!!pig
    if(pig){
      const a=this.pigAt&&Math.hypot(this.pigAt.x-pig.x,this.pigAt.z-pig.z)<4?this.pigAt:{...pig},f=1-Math.exp(-dt*14),dx=pig.x-a.x,dz=pig.z-a.z
      this.pigAt={x:a.x+dx*f,y:a.y+(pig.y-a.y)*f,z:a.z+dz*f,a:a.a+Math.atan2(Math.sin(pig.a-a.a),Math.cos(pig.a-a.a))*f};const q=this.pigAt,run=Math.min(1,Math.hypot(dx,dz)*5)
      this.pig.position.set(q.x,q.y+Math.abs(Math.sin(t*15))*.1*run,q.z);this.pig.rotation.set(0,-q.a,Math.sin(t*15)*.1*run);this.pig.scale.setScalar(1.25)
      ;[[.2,.15],[.2,-.15],[-.24,.15],[-.24,-.15]].forEach(([x,z],i)=>this.trotters.setMatrixAt(i,pose(x,.26,z,0,1,0,Math.sin(t*22+(i%3?0:3.14))*run)));this.trotters.instanceMatrix.needsUpdate=true
      this.beacons.put(q.x,0,q.z,.6,6,'#ff8fb0',.7)
    }else this.pigAt=null
  }
  // One arrow at your feet and one pillar of light: that is the whole tutorial.
  guide(s,p,t){
    if(s.phase!=='play')return
    const to=destination(s,p,this.level)
    if(!to||p.tumble>0)return
    const {color}=to
    if(to.key==='home'||to.key==='fire')this.beacons.put(to.x,0,to.z,.59,7,color,.37)
    if(to.key==='fire')this.view.cues.disc(to,RULE.fire,{color:ACTION,alpha:.79})
    if(flat(p,to)<(to.key==='home'?2.6:1.8))return
    const a=Math.atan2(to.z-p.z,to.x-p.x),at=this.view.heroes.get(p.id)?.at||p,far=1.55+Math.sin(t*6)*.12;this.marks.put(2,at.x+Math.cos(a)*far,(at.y||0)+.06,at.z+Math.sin(a)*far,1.35,a,color,1)
  }
  dispose(){
    this.sound.dispose();this.plates.map.dispose();this.land.surf.dispose()
    for(const o of this.land.owned)o.dispose();release(this.root)
  }
}
