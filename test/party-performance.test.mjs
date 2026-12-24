import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from '../dist/vendor/three.js'
import {commitInstances} from '../dist/js/kit/buffer.js'
import {Ropes} from '../dist/js/mine3d/rope.js'
import {Ores} from '../dist/js/mine3d/ores.js'
import {MineScene} from '../dist/js/mine3d/scene.js'
import {settle} from '../dist/js/fuse-gl.js'
import {Mirror} from '../dist/js/fuse3d/ground.js'
import {createGame} from '../dist/js/sim.js'
import {PROGRAM} from '../dist/js/relay.js'
import {practiceFrame,practiceState} from '../dist/js/play/practice.js'
import {Ground} from '../dist/js/classic/ground.js'
import {nearSolids} from '../dist/js/feast/core.js'
import {costume} from '../dist/js/kit/relatives.js'
import {CAST} from '../dist/js/cast.js'
import {Stage} from '../dist/js/kit/engine.js'

test('ground compilation restores the display target and an old arena cannot paint into a new one',async()=>{
  const jobs=[],draws=[],screen={}
  let current=screen
  const renderer={
    extensions:{has:()=>true},toneMapping:THREE.CustomToneMapping,
    getRenderTarget:()=>current,setRenderTarget:target=>{current=target},
    compileAsync:()=>new Promise(resolve=>jobs.push(resolve)),render:()=>draws.push(current)
  }
  const stage={quality:'high',renderer}
  const create=()=>new Ground(stage,'void surface(vec2 p,inout S s){}')
  const first=create(),material=first.parts[0].m.material
  assert.equal(current,screen);assert.equal(renderer.toneMapping,THREE.CustomToneMapping)
  first.level.value=.25;first.dispose()
  const next=create()
  assert.equal(next.parts[0].m.material,material)
  assert.equal(next.level.value,1)
  jobs[0]();await first.pending;assert.equal(draws.length,0)
  jobs[1]();await next.pending
  assert.deepEqual(draws,next.parts.map(q=>q.rt))
  assert.equal(current,screen);assert.equal(renderer.toneMapping,THREE.CustomToneMapping)
  assert.equal(stage.groundMaterials[0].uniforms.tA.value,draws[0].textures[0])
  next.dispose()
  assert.equal(stage.groundMaterials[0].uniforms.tA.value,null)
  for(const {material} of stage.groundMaterials)material.dispose()
})

test('a delayed ground draw never blocks the main thread while waiting for the GPU',async t=>{
  let frames=0,removed=0
  const gl={SYNC_GPU_COMMANDS_COMPLETE:1,TIMEOUT_EXPIRED:2,fenceSync:()=>({}),flush(){},deleteSync(){removed++},
    clientWaitSync(_sync,flags,wait){assert.equal(flags,0);assert.equal(wait,0);return frames<3?2:3}}
  const ground=Object.assign(Object.create(Ground.prototype),{stage:{renderer:{getContext:()=>gl}}})
  const old=globalThis.requestAnimationFrame
  t.after(()=>{if(old)globalThis.requestAnimationFrame=old;else delete globalThis.requestAnimationFrame})
  globalThis.requestAnimationFrame=fn=>{frames++;queueMicrotask(fn)}
  await ground.finishBake()
  assert.equal(frames,3);assert.equal(removed,1)
})

test('shrink and refill use only active instances and rope vertices',()=>{
  const m=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),100)
  m.setColorAt(0,new THREE.Color())
  for(const count of [45,3,0,17]){
    const old=m.instanceMatrix.version
    commitInstances(m,count)
    assert.equal(m.visible,count>0)
    if(!count){assert.equal(old,m.instanceMatrix.version);continue}
    for(const attr of [m.instanceMatrix,m.instanceColor])
      assert.deepEqual(attr.updateRanges,[{start:0,count:count*attr.itemSize}])
  }
  const ropes=new Ropes(new THREE.Scene()),g=ropes.mesh.geometry
  for(const count of [10,1,0,4]){
    const version=g.attributes.position.version
    ropes.begin()
    for(let i=0;i<count;i++)ropes.draw(i,{x:i,y:0,z:1},{x:i+1,y:2,z:1},{color:new THREE.Color()})
    ropes.finish()
    if(!count){assert.equal(version,g.attributes.position.version);continue}
    const vertices=Math.max(...g.index.array.subarray(0,g.drawRange.count))+1
    for(const a of Object.values(g.attributes))assert.deepEqual(a.updateRanges,[{start:0,count:vertices*a.itemSize}])
  }
  ropes.dispose();m.geometry.dispose();m.material.dispose();m.dispose()
})

test('the initial ore never respawns and newly placed ore grows once',()=>{
  const sizes=[],o=Object.assign(Object.create(Ores.prototype),{live:new Map(),put(...args){sizes.push(args[8])}})
  o.clear()
  const rock={id:1,k:'rock',x:10,y:20}
  for(let n=0;n<240;n++){
    o.item(rock,n/120,1/120,null);o.fresh=false
  }
  assert.ok(sizes.every(x=>x===1))
  o.item({...rock,id:2},2,1/120,null)
  assert.ok(sizes.at(-1)>0&&sizes.at(-1)<.1)
  o.item({...rock,id:2},2.4,.4,null)
  assert.equal(sizes.at(-1),1)
})

test('a stationary hook sample cancels the last throw velocity',()=>{
  const view=Object.assign(Object.create(MineScene.prototype),{tracks:new Map(),fresh:true})
  const read=x=>view.track('hook',x,0,1/30)
  for(let i=0;i<60;i++)read(0)
  assert.ok(read(30).vx>800)
  assert.equal(read(30).vx,0)
  view.fresh=false
  assert.ok(read(30).x<=30)
})

test('a local camera tracks between samples, never mutates rules, and respects walls',()=>{
  const prev=new Map(),p={id:'a',x:100,y:100,vx:300,vy:0}
  const pose=()=>settle(prev,p,'a',1/120,[])
  assert.notEqual(pose(),p)
  p.x=110
  const x=pose().x
  assert.ok(x>100&&x<110)
  const next=settle(prev,p,'a',1/60,[],1/30,false)
  assert.ok(next.x>110&&next.x<=120)
  assert.equal(p.x,110)
  const wall=[{x:119,y:80,w:20,h:70}]
  prev.clear();pose()
  assert.equal(settle(prev,p,'a',1/60,wall,1/30,false).x,p.x)
  p.x=450
  assert.equal(pose().x,450)
})

test('a stationary reflection can wait, a turn or zoom cannot',()=>{
  const mirror=new Mirror(.3),camera=new THREE.PerspectiveCamera()
  const draw=()=>mirror.render({shadowMap:{},setRenderTarget(){},render(){},clear(){}},{},camera,{mesh:{},u:{uMirrorM:{value:new THREE.Matrix4()},uMirror:{}}})
  mirror.resize(1280,720)
  assert.ok(mirror.due(camera,0,[]));draw()
  assert.ok(!mirror.due(camera,.01,[]))
  camera.rotation.y=.2
  assert.ok(mirror.due(camera,.012,[]));draw()
  camera.fov-=2
  assert.ok(mirror.due(camera,.016,[]));draw()
  assert.ok(mirror.due(camera,.06,[]))
  mirror.dispose()
})

function practice(mode){
  const seats=Array.from({length:6},(_,i)=>({id:'p'+i,name:'player'+i,skin:i,bot:i!==0}))
  const game=createGame(seats,{modes:['relay'],pool:[mode],seed:314})
  const room={game,me:'p0',tick:0,inputs:{},elapsed:0,turn:1,accept(s){
    if(s.mode==='feast'&&s.levelId===this.state?.levelId&&this.state?.level){
      assert.equal(s.level,undefined)
      s.level=this.state.level
    }
    this.state=s;this.child.phase=s.phase
  },child:{active:true,steer(){},input(){return {choice:0,deal:room.state.deal}},spent(){},paint(){}}}
  room.accept(practiceState(room))
  return room
}

test('all relay practice modes enter live play with their own controller state',()=>{
  assert.equal(PROGRAM.length,14)
  for(const mode of PROGRAM){
    const r=practice(mode)
    for(let i=0;i<900&&r.state.phase!=='play';i++)practiceFrame(r,1/30,true)
    assert.equal(r.state.phase,'play',mode)
    assert.equal(r.state.relay.id,mode)
    if(r.state.mode==='feast')assert.ok(r.state.level,mode)
    practiceFrame(r,.08,true)
    assert.ok(r.child.elapsed>=0&&r.child.elapsed<1/30)
  }
})

test('local taps survive a short frame, fire once across catch-up, and pause cleanly',()=>{
  const r=practice('loot'),seen=[]
  while(r.state.phase!=='play')practiceFrame(r,1/30,true)
  let fire=true,paints=0
  r.child.input=()=>{seen.push(fire);return {fire}}
  r.child.spent=()=>{fire=false}
  r.child.paint=()=>paints++
  practiceFrame(r,.005,true)
  assert.equal(seen.length,0);assert.equal(paints,1)
  practiceFrame(r,.1,true)
  assert.deepEqual(seen,[true,false,false]);assert.equal(paints,2)
  r.paused=true;practiceFrame(r,.15,true)
  assert.equal(seen.length,3);assert.equal(paints,2)
})

test('nearSolids matches full solid scan including dynamic dish solids',()=>{
  const solids=Array.from({length:28},(_,i)=>({kind:'slab',x:0,y:0,z:-100+i*10,w:10,h:1,d:4}))
  const dish={kind:'dish',x:3,y:0,z:-98,w:3,h:1,d:3}
  solids.push(dish)
  const level={solids}
  const got=[]
  nearSolids(level,-99,1,o=>{got.push(o)})
  assert.ok(got.includes(solids[0]))
  assert.ok(got.includes(dish))
  assert.ok(!got.includes(solids[20]))
  // Moving dynamic dish into a far Z-strip stays discoverable.
  dish.z=160
  const moved=[]
  nearSolids(level,160,1,o=>{moved.push(o)})
  assert.ok(moved.includes(dish))
  assert.ok(!moved.includes(solids[0]))
  const box={kind:'box',x:1,y:0,z:-96,w:2,h:1,d:1.2}
  solids.push(box)
  const boxed=[]
  nearSolids(level,-96,1,o=>{boxed.push(o)})
  assert.ok(boxed.includes(box))
  box.z=140
  const boxMoved=[]
  nearSolids(level,140,1,o=>{boxMoved.push(o)})
  assert.ok(boxMoved.includes(box))
})

test('all cast costumes share one shader program cache key',()=>{
  const keys=new Set()
  for(let i=0;i<CAST.length;i++){
    const m=costume(i)
    assert.equal(typeof m.customProgramCacheKey,'function')
    keys.add(m.customProgramCacheKey())
  }
  assert.equal(keys.size,1)
})

test('Stage.collect skips GPU uploads when batched static transforms are unchanged',()=>{
  const scene=new THREE.Scene()
  const camera=new THREE.PerspectiveCamera(50,1,0.1,100)
  camera.position.set(0,5,10);camera.lookAt(0,0,0);camera.updateMatrixWorld()
  const g=new THREE.BoxGeometry(1,1,1);g.userData.shared=true
  const m=new THREE.MeshBasicMaterial();m.userData.shared=true
  const mesh=new THREE.Mesh(g,m);mesh.userData.batch=true;scene.add(mesh)
  const stage=Object.create(Stage.prototype)
  stage.scene=scene;stage.camera=camera;stage.batches=new Map();stage.focus=new THREE.Vector3()
  stage.renderer={shadowMap:{enabled:false}};stage.sun={shadow:{camera:{right:0}}}
  stage.collect(false)
  const batch=[...stage.batches.values()][0]
  const vMat1=batch.mesh.instanceMatrix.version,vCol1=batch.mesh.instanceColor.version
  stage.collect(false)
  assert.equal(batch.mesh.instanceMatrix.version,vMat1)
  assert.equal(batch.mesh.instanceColor.version,vCol1)
  mesh.position.x=2;stage.collect(false)
  assert.ok(batch.mesh.instanceMatrix.version>vMat1)
  assert.equal(batch.mesh.instanceColor.version,vCol1)
  g.dispose();m.dispose();batch.mesh.dispose()
})
