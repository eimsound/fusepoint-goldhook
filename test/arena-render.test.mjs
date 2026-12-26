import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from '../dist/vendor/three.js'
import {Audience} from '../dist/js/classic/audience.js'
import {Scenery} from '../dist/js/classic/visibility.js'
import {followActor} from '../dist/js/classic/actors.js'
import Rhythm,{stepDrum} from '../dist/js/classic/rhythm.js'
import {arrange} from '../dist/js/classic/pieces.js'
import {ClassicView} from '../dist/js/classic/view.js'
import {seeded} from '../dist/js/classic/sculpt.js'
import {createGame,step,snapshot} from '../dist/js/sim.js'
import {castLead,MineScene} from '../dist/js/mine3d/scene.js'
import {Ores} from '../dist/js/mine3d/ores.js'
import {Fx as MineFx} from '../dist/js/mine3d/fx.js'
import {RAIL,EDGE,castSpeed,grabRadius} from '../dist/js/mine-field.js'

test('street batches preserve paint across pans, avoid idle writes and retain off-screen shadow casters',()=>{
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,100)
  const geometry=new THREE.BoxGeometry(),material=new THREE.MeshBasicMaterial()
  const mesh=new THREE.InstancedMesh(geometry,material,3)
  for(let i=0;i<3;i++){
    mesh.setMatrixAt(i,new THREE.Matrix4().makeTranslation(i*6-6,0,0))
    mesh.setColorAt(i,new THREE.Color([0xff0000,0x00ff00,0x0000ff][i]))
  }
  const scenery=new Scenery([mesh])
  for(const x of [0,-6,6,25,6,-6]){
    camera.position.set(x,0,10);scenery.compose(camera)
    assert.equal(mesh.count,x===25?0:1)
    assert.equal(mesh.visible,x!==25)
    if(mesh.visible){
      assert.equal(mesh.instanceMatrix.array[12],x)
      assert.deepEqual(Array.from(mesh.instanceColor.array.slice(0,3)),x<0?[1,0,0]:x>0?[0,0,1]:[0,1,0])
    }
    const {version}=mesh.instanceMatrix
    scenery.compose(camera)
    assert.equal(mesh.instanceMatrix.version,version)
  }
  mesh.castShadow=true;mesh.count=1
  mesh.setMatrixAt(0,new THREE.Matrix4().makeTranslation(-4,5,0))
  const lit=new Scenery([mesh],[-1,1,0])
  camera.position.x=0;lit.compose(camera)
  assert.equal(mesh.count,1)
  camera.position.x=8;lit.compose(camera)
  assert.equal(mesh.count,0)
  mesh.dispose();geometry.dispose();material.dispose()
})

test('the stand caches a decoded cast once and switches back to geometry on approach',async()=>{
  let target=null,alpha=1,draws=0
  const renderer={
    getRenderTarget:()=>target,setRenderTarget:t=>{target=t},
    getClearColor:c=>c,getClearAlpha:()=>alpha,setClearColor:(_,a)=>{alpha=a},
    shadowMap:{needsUpdate:true},compileAsync:async()=>{},render:()=>{draws++}
  }
  const stage={renderer,camera:new THREE.PerspectiveCamera(40,1,.1,90),quality:'high',h:720}
  const material=new THREE.MeshBasicMaterial({map:new THREE.Texture()})
  material.map.userData.ready={value:true}
  const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),material,1)
  const p={x:0,y:0,z:-11,s:.57,ry:-Math.PI/2}
  const cache=new Audience(stage,new THREE.Group(),[{mesh,list:[p]}])
  await cache.ready
  assert.equal(draws,1);assert.equal(alpha,1);assert.equal(target,null)
  assert.equal(renderer.shadowMap.needsUpdate,true)
  stage.camera.position.set(0,12,14)
  cache.begin(true);assert.equal(cache.distant(p,true,.1),true);cache.end()
  assert.equal(cache.stand.visible,true)
  const {version}=cache.stand.instanceMatrix
  cache.begin(true);cache.distant(p,false,0);cache.end()
  assert.equal(cache.stand.instanceMatrix.version,version)
  stage.camera.position.set(0,1,-9)
  cache.begin(true);assert.equal(cache.distant(p,true,.1),false);cache.end()
  assert.equal(cache.stand.visible,false)
  stage.camera.position.set(0,12,14)
  cache.begin(false);assert.equal(cache.distant(p,true,.1),false);cache.end()
  assert.equal(draws,1)
  cache.dispose();cache.stand.geometry.dispose();cache.stand.dispose()
  mesh.dispose();mesh.geometry.dispose();material.map.dispose();material.dispose()
})

test('every classic follow camera culls individual off-screen buildings and spectators with ten seats',async()=>{
  const seats=Array.from({length:10},(_,i)=>({id:'p'+i,skin:i,name:'P'+i,bot:true}))
  for(const mode of ['loot','bomb','ball','boss','race','rhythm','zone']){
    const game=createGame(seats,{modes:[mode],seed:9463})
    for(let i=0;i<270;i++)step(game,{})
    const state=snapshot(game,'p0'),p=state.players[0]
    const Arena=(await import('../dist/js/classic/'+mode+'.js')).default
    const stage={focus:new THREE.Vector3(),quality:'medium',steady:true,mood:Arena.mood}
    const arena=Object.assign(Object.create(Arena.prototype),{
      stage,root:new THREE.Group(),rich:true,cheer:0,rng:seeded(33),fanOffset:0,mats:[]
    })
    arrange(arena,state)
    const total=arena.root.children.reduce((n,o)=>n+o.count*o.geometry.index.count,0)
    for(const [w,h] of [[1600,900],[390,844]]){
      Object.assign(stage,{w,h,camera:new THREE.PerspectiveCamera(34,w/h,1,180)})
      const at={x:(p.x-600)/40,z:(p.y-360)/40,vx:p.vx/40,vz:p.vy/40}
      const view=Object.assign(Object.create(ClassicView.prototype),{
        eye:new THREE.Vector3(),look:new THREE.Vector3(),stage,actors:{pos:()=>at},snap:true,fov:34
      })
      view.camera(state,p,1/120);arena.tick(1/120)
      const shown=arena.root.children.reduce((n,o)=>n+(o.visible?o.count*o.geometry.index.count:0),0)
      assert.ok(shown>0&&shown<total,mode+' '+w)
      for(const {mesh,list} of arena.fans){
        assert.equal(mesh.count,list.filter(p=>arena.scenery.view.intersectsBox(p.box)).length)
      }
    }
    for(const m of arena.mats)m.dispose()
    for(const o of arena.root.children)o.dispose()
  }
})

test('uniform movement continues smoothly between snapshots without drifting past stale data',()=>{
  for(const rate of [30,60,120]){
    const a={},dt=1/rate,blend=1-Math.exp(-44*dt)
    for(let i=0;i<=rate;i++){
      const t=i/rate,tick=Math.floor(i*30/rate)/30
      followActor(a,tick*6,-tick*2,6,-2,t-tick,dt,blend,i===0)
      assert.ok(Math.abs(a.x-6*t)<1e-6&&Math.abs(a.z+2*t)<1e-6)
    }
    for(let i=1;i<=rate;i++)followActor(a,6,-2,6,-2,i/rate,dt,blend,false)
    assert.ok(a.x<=6.200001)
    followActor(a,-10,8,0,0,0,dt,blend,true)
    assert.deepEqual([a.x,a.z],[-10,8])
  }
})

test('the rising drum has matching poses on the beat across frame rates',()=>{
  const pose=rate=>{
    const o={y:-1,v:0}
    for(let i=0;i<rate/3;i++)stepDrum(o,1/rate,true)
    return o
  }
  const ref=pose(30)
  for(const rate of [60,90,120,144]){
    const o=pose(rate)
    assert.ok(Math.abs(o.y-ref.y)<1e-8)
    assert.ok(Math.abs(o.v-ref.v)<1e-8)
  }
})

test('a high-refresh cast cannot advance through an ore or the cavern wall',()=>{
  const me={id:'local',x:600,speed:1,hooks:[],augments:[]}
  const hook=Object.freeze({x:600,y:RAIL+100,d:100,ux:0,uy:1,mode:'cast'})
  const state={players:[me],mine:{ores:[]}}
  assert.equal(castLead(state,me,hook,0),0)
  assert.equal(castLead(state,me,hook,1/120),castSpeed(me)/120)
  assert.equal(castLead(state,me,hook,.2),castSpeed(me)/30)
  const ore={x:600,r:28,k:'gold'}
  ore.y=hook.y+grabRadius(me,ore)+3
  state.mine.ores.push(ore)
  assert.equal(castLead(state,me,hook,1/60),3)
  state.mine.ores.length=0
  assert.equal(castLead(state,me,{...hook,y:EDGE.bottom-2},1/60),2)
  assert.equal(castLead(state,me,{...hook,mode:'reel'},1/60),0)
})

test('the mine retains hidden ore state and uploads only changed visible instance rows',()=>{
  const material=new THREE.MeshStandardMaterial()
  const ores=new Ores(new THREE.Scene(),{solid:()=>material,gem:()=>material})
  const cam={x:0,y:0}
  const a={id:2,x:180,y:465,k:'gold'},b={...a,id:4,x:1010}
  const draw=(t,left=0,right=1200)=>{
    ores.begin(left,right)
    for(const o of [a,b])ores.item(o,t,1/120,cam)
    ores.finish(t,1/120,cam)
  }
  draw(0)
  const mesh=ores.pools.gold[0],bed=ores.pools.bed[0]
  assert.equal(mesh.count,2)
  const stamp=()=>[mesh.instanceMatrix.version,bed.instanceMatrix.version]
  const idle=stamp()
  for(let i=1;i<=120;i++)draw(i/120)
  assert.deepEqual(stamp(),idle)
  draw(2,710,1200)
  assert.equal(mesh.count,1)
  assert.equal(ores.live.size,2)
  assert.ok(mesh.instanceMatrix.array[12]>0&&mesh.instanceMatrix.version>idle[0])
  draw(3,440,710)
  assert.equal(mesh.visible,false)
  draw(4,0,490)
  assert.equal(mesh.count,1)
  assert.ok(mesh.instanceMatrix.array[12]<0)
  assert.equal(ores.live.get(a.id).born,.34)
  const before=stamp()
  cam.x=.9;draw(5,0,490)
  assert.equal(mesh.instanceMatrix.version,before[0])
  assert.ok(bed.instanceMatrix.version>before[1])
  ores.dispose();material.dispose()
})

test('a sideways blast cannot drive the owner out of a portrait follow shot',()=>{
  const w=390,h=844,stage={w,h,camera:new THREE.PerspectiveCamera(34,w/h,1,180),focus:new THREE.Vector3(),steady:true}
  const at={x:8,y:0,z:7.6,vx:0,vz:0}
  const view=Object.assign(Object.create(ClassicView.prototype),{
    eye:new THREE.Vector3(),look:new THREE.Vector3(),stage,actors:{pos:()=>at},snap:true,fov:34
  })
  const p={id:1},carrier={id:2,x:210,y:355}
  const s={phase:'play',mode:'bomb',holder:2,players:[p,carrier],zones:[carrier]}
  for(let i=0;i<=24;i++){
    at.x=8+Math.min(4,i*.33);at.y=Math.sin(i*Math.PI/24)*1.2
    view.camera(s,p,1/120);stage.camera.updateMatrixWorld()
    const head=new THREE.Vector3(at.x,at.y+2.2,at.z).project(stage.camera)
    assert.ok(Math.abs(head.x)<.66)
  }
})

test('a catch plucks the specific active rope and continuous light has one sample per frame',()=>{
  const own={id:1},grip={},neighbor={}
  const context={
    miners:new Map([[1,{}]]),grips:new Map([['h2',grip],['h3',neighbor]]),
    fx:{catch(){}},cues:{impact(){}},still:true
  }
  MineScene.prototype.act.call(context,null,{type:'catch',pid:1,hid:2,x:500,y:420,o:{r:28,k:'gold'}},own)
  assert.equal(grip.pluck,1);assert.equal(neighbor.pluck,undefined)
  const material=new THREE.MeshBasicMaterial(),fx=new MineFx(new THREE.Group(),{sheet:{texture:null},solid:()=>material})
  for(const hz of [30,60,120,144]){
    for(let i=0;i<hz;i++){
      fx.glow(1,2,.5,new THREE.Color('#fca72e'),.48)
      fx.update(1/hz)
      assert.equal(fx.mesh.geometry.instanceCount,1)
      assert.equal(fx.list.length,0)
    }
  }
  fx.dispose();material.dispose()
})

test('the drum supports feet at its visible top and registers one impact per beat',()=>{
  let hits=0
  const rig=Object.assign(Object.create(Rhythm.prototype),{
    pads:[new THREE.Group(),new THREE.Group()],pose:[{x:0,y:-1,z:0},{x:0,y:-1,z:0}],
    pad:0,n:2,r:2.5,skin:0,wave:1,stage:{kick(){}},fx:{burst(){}},
    cues:{impact(_,r){hits++;assert.equal(r,2.5)}}
  })
  const state={phase:'play',zones:[{x:600,y:360}],beat:{n:2,time:1}}
  for(let i=0;i<36;i++)rig.beforeActors(state,1/120)
  assert.equal(hits,0)
  state.beat.time=0
  for(let i=0;i<6;i++){
    rig.beforeActors(state,1/120)
    assert.equal(rig.height(null,{x:0,z:0}),rig.pads[0].position.y+.03)
    assert.equal(rig.height(null,{x:0,z:3}),0)
  }
  assert.equal(hits,1)
  state.beat.n++;state.beat.time=1;state.zones[0].x=840
  rig.beforeActors(state,1/120)
  assert.equal(rig.height(null,{x:0,z:0}),0)
  assert.equal(rig.pads[0].visible,false)
})

test('the ballot fits distant corners and keeps a cluster below the voting buttons',()=>{
  const corners=[[-14,-8],[14,-8],[-14,8],[14,8]]
  const group=[[11.4,-7.16],[14.4,-7.16],[11.4,-3.87],[14.4,-3.87]]
  for(const seats of [corners,group])for(const [w,h] of [[1280,720],[390,844],[844,390],[320,568]]){
    const players=seats.map(([x,z],i)=>({x:x*40+600,y:z*40+360,id:i}))
    const stage={w,h,camera:new THREE.PerspectiveCamera(34,w/h,1,180),focus:new THREE.Vector3(),steady:true}
    const view=Object.assign(Object.create(ClassicView.prototype),{
      eye:new THREE.Vector3(),look:new THREE.Vector3(),stage,actors:{pos:()=>null},snap:true,fov:34
    })
    const state={phase:'play',players,mode:'boss',voteTime:true}
    view.camera(state,players[0],1/120);stage.camera.updateMatrixWorld()
    for(const [x,z] of seats){
      const head=new THREE.Vector3(x,2.3,z).project(stage.camera)
      const feet=new THREE.Vector3(x,0,z).project(stage.camera)
      assert.ok(Math.abs(head.x)<.91&&Math.abs(feet.x)<.91)
      assert.ok(head.y<.9&&feet.y>-.88)
      if(seats===group)assert.ok((1-head.y)/2>.42)
    }
  }
})

test('a drifting gem never leaves a false socket at its original spawn',()=>{
  const material=new THREE.MeshStandardMaterial()
  const ores=new Ores(new THREE.Scene(),{solid:()=>material,gem:()=>material})
  const cam={x:0,y:0}
  for(let i=0;i<4;i++){
    ores.begin()
    ores.item({id:8,x:330+i*4,y:321,k:'ruby',pace:89},i/30,1/30,cam)
    ores.finish(i/30,1/30,cam)
    assert.equal(ores.pools.bed[0].count,0)
    assert.equal(ores.pools.ruby[0].count,1)
  }
  ores.dispose();material.dispose()
})

test('the near-side double beat keeps both sticks above the portrait touch controls',()=>{
  // Ten-player game, fourth beat at 7.933 s. The red stick used to leave
  // the left side while the blue touch button covered the right one.
  const p={id:'you',x:890.79,y:558.52}
  const pad={x:808.44,y:565.4,r:135}
  const beat={time:.067,perfect:.22,note:3,next:{x:871.73,y:255.46,note:2}}
  const s={phase:'play',mode:'rhythm',players:[p],zones:[pad],beat}
  const at={x:(p.x-600)/40,y:.46,z:(p.y-360)/40}
  for(const [w,h] of [[390,844],[320,568],[464,568],[768,1024]]){
    const camera=new THREE.PerspectiveCamera(34,w/h,1,180)
    const stage={w,h,camera,focus:new THREE.Vector3(),steady:true}
    const view=Object.assign(Object.create(ClassicView.prototype),{
      eye:new THREE.Vector3(),look:new THREE.Vector3(),stage,actors:{pos:()=>at},snap:true,fov:34
    })
    view.camera(s,p,1/120);camera.updateMatrixWorld()
    const d=pad.r/40+beat.perfect*2.05+.57
    for(const side of [-1,1])for(let i=0;i<16;i++){
      const theta=i*Math.PI/8
      const x=(pad.x-600)/40+side*.64*d+.45*Math.cos(theta)
      const z=(pad.y-360)/40+.7684*d+.5625*Math.sin(theta)
      const q=new THREE.Vector3(x,.4,z).project(camera)
      assert.ok((1-Math.abs(q.x))*w/2>=18,w+' stick clipped by the edge')
      assert.ok((1+q.y)*h/2>=126,h+' stick behind the controls')
    }
  }
})
