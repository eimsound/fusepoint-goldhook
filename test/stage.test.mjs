import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from '../dist/vendor/three.js'
import {Stage} from '../dist/js/kit/engine.js'
import {rocket} from '../dist/js/kit/props.js'
import {pixelRatio} from '../dist/js/kit/pixel.js'
import {facade} from '../dist/js/kit/town.js'
import {createFeast,stepFeast} from '../dist/js/feast/index.js'
import {Arena} from '../dist/js/feast/views/nian/arena.js'

test('prewarm includes the instanced rocket even when the opening camera faces away',async()=>{
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(58,1,.1,400),shot=rocket()
  camera.position.z=-352
  const stage=Object.assign(Object.create(Stage.prototype),{
    scene,camera,renderer:{shadowMap:{needsUpdate:false}},focus:new THREE.Vector3(),batches:new Map()
  })
  const batch=()=>[...stage.batches.values()].find(b=>b.mesh.geometry===shot.geometry)
  scene.add(shot);stage.collect()
  assert.equal(batch(),undefined)
  scene.remove(shot)
  let compiled=false
  stage.renderer.compileAsync=async()=>{
    assert.equal(batch().mesh.count,1)
    compiled=true
  }
  await stage.warm(shot)
  assert.ok(compiled)
  assert.equal(stage.hold,0)
  stage.collect()
  assert.equal(batch().mesh.visible,false)
  camera.position.z=5;scene.add(shot)
  stage.collect()
  assert.equal(batch().mesh.count,1)
  assert.ok(batch().mesh.visible)
})

test('first draws use a one-pixel scissor and restore hidden objects and buffers even after a renderer error',()=>{
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera()
  const actor=new THREE.Group(),prop=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),4)
  const fx=new THREE.Mesh(new THREE.InstancedBufferGeometry(),new THREE.MeshBasicMaterial())
  actor.add(prop,fx);scene.add(actor);actor.visible=fx.visible=false;prop.count=fx.geometry.instanceCount=0
  const rect=new THREE.Vector4(2,4,800,600)
  let test=false,calls=0
  const renderer={
    shadowMap:{needsUpdate:false},getScissor:out=>out.copy(rect),getScissorTest:()=>test,
    setScissor:(x,y,w,h)=>x.isVector4?rect.copy(x):rect.set(x,y,w,h),setScissorTest:v=>test=v,
    render(s,c){
      calls++
      assert.equal(s,scene);assert.equal(c,camera)
      assert.ok(test&&actor.visible&&fx.visible&&!prop.frustumCulled)
      assert.equal(prop.count,1);assert.equal(fx.geometry.instanceCount,1)
      assert.deepEqual(rect.toArray(),[0,0,1,1])
      if(calls===2)throw Error('test draw')
    }
  }
  const stage=Object.assign(Object.create(Stage.prototype),{scene,camera,renderer,painted:0})
  assert.equal(stage.primeHidden([actor]),false)
  stage.painted=1
  assert.equal(stage.primeHidden([actor]),true)
  assert.throws(()=>stage.primeHidden([actor]),/test draw/)
  assert.equal(calls,2)
  assert.ok(!test&&!actor.visible&&!fx.visible&&prop.visible&&prop.frustumCulled)
  assert.equal(prop.count,0);assert.equal(fx.geometry.instanceCount,0)
  assert.deepEqual(rect.toArray(),[2,4,800,600])
})

test('isolated spikes preserve sharpness, sustained pressure sheds effects first and recovers',()=>{
  const stage=Object.assign(Object.create(Stage.prototype),{auto:true,pressure:0,slow:0,fast:0,scale:1})
  const frames=(n,dt)=>{for(let i=0;i<n;i++)stage.pace(dt)}
  frames(1,.5);frames(120,1/60)
  assert.equal(stage.pressure,0)
  frames(32,1/25)
  assert.equal(stage.pressure,1)
  assert.equal(stage.scale,1)
  frames(100,.18)
  assert.equal(stage.scale,.52)
  frames(60*45,1/60)
  assert.equal(stage.scale,1)
  assert.equal(stage.pressure,0)
  stage.auto=false
  frames(100,.18)
  assert.equal(stage.pressure,0)
})

test('full HD remains native and rotated screens use the same pixel budget',()=>{
  const canvas={style:{}}
  assert.equal(pixelRatio(canvas,1920,1080,'high'),1)
  assert.equal(pixelRatio(canvas,1080,1920,'high'),1)
  assert.equal(pixelRatio(canvas,3840,2160,'high'),.5)
  assert.equal(pixelRatio(canvas,1920,1080,'medium'),1280/1920)
  assert.equal(pixelRatio(canvas,1280,720,'low',.52),.5)
  assert.equal(canvas.style.imageRendering,'pixelated')
})

test('the Nian arena builds and cuts away the gate with no separate light geometry',t=>{
  const s=createFeast([{id:'a',name:'Miro',skin:0},{id:'b',name:'MIE',skin:1}],{seed:7,acts:['nian']})
  s.left=0;stepFeast(s)
  const scene=new THREE.Scene()
  // Use the headless texture path for buildings. Only the gate lettering needs a canvas.
  facade()
  const ink={fillRect(){},strokeRect(){},fillText(){},save(){},restore(){},translate(){},rotate(){}}
  globalThis.document={createElement:()=>({getContext:()=>ink})}
  t.after(()=>{delete globalThis.document})
  const arena=new Arena({scene},s.level,'high')
  arena.cutaway(true)
  assert.equal(arena.arch.visible,false)
  arena.cutaway(false)
  assert.ok(arena.arch.visible)
  arena.dispose()
  assert.equal(scene.children.length,0)
})
