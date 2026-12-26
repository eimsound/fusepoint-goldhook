import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../dist/vendor/three.js'
import {FrameBudget} from '../dist/js/kit/frame-budget.js'
import {Stage} from '../dist/js/kit/engine.js'
import {FrameMeter} from '../dist/js/play/frame-meter.js'
import {PlayerFocus} from '../dist/js/play/focus.js'
import {relative,costume} from '../dist/js/kit/relatives.js'

test('the display budget follows stable refresh, ignores pauses and sheds decoration before pixels',()=>{
  const s=Object.assign(Object.create(Stage.prototype),{scale:1,auto:true})
  const run=(n,hz)=>{for(let i=0;i<n;i++)s.pace(1/hz)}
  run(100,60);run(1,120);run(60,60)
  assert.equal(s.targetHz,60)
  run(30,90);assert.equal(s.targetHz,90)
  run(45,120);assert.equal(s.targetHz,120)
  s.pace(3);run(40,120)
  assert.equal(s.pressure,0)
  run(52,80)
  assert.equal(s.pressure,1);assert.equal(s.scale,1)
  run(52,80)
  assert.equal(s.pressure,2);assert.equal(s.scale,.88)
  run(120*16,120)
  assert.equal(s.pressure,0);assert.equal(s.scale,1)
  run(60*24,60)
  assert.equal(s.targetHz,60);assert.equal(s.scale,1)
  const fixed=new FrameBudget()
  for(let n=0;n<36;n++)fixed.sample(1/120,false)
  for(let n=0;n<320;n++)fixed.sample(1/40,false)
  assert.equal(fixed.hz,120);assert.equal(fixed.level,0)
})

test('the frame meter counts rendered intervals and includes a visible stall',()=>{
  const m=new FrameMeter()
  for(let i=0;i<120;i++)assert.equal(m.record(10+i*1000/120,1+i),false)
  assert.equal(m.record(1010,121),true)
  assert.equal(m.fps,120);assert.ok(Math.abs(m.p95-1000/120)<.001)
  m.reset()
  m.record(5,1)
  for(let i=1;i<121;i++)m.record(5+i*1000/120,1+Math.floor(i/2))
  assert.equal(m.fps,60)
  m.reset()
  for(let i=0;i<81;i++)m.record(10+i*10,1+i)
  m.record(1010,82)
  assert.equal(m.fps,81)
})

test('only changed instances are uploaded, even with floating transforms and coloured props',()=>{
  const stage=Object.assign(Object.create(Stage.prototype),{scene:new T.Scene(),camera:new T.PerspectiveCamera(50,1,.1,200),
    renderer:{shadowMap:{}},focus:new T.Vector3(),batches:new Map()})
  const geo=new T.BoxGeometry(),mat=new T.MeshBasicMaterial()
  geo.userData.shared=mat.userData.shared=true
  for(let i=0;i<12;i++){
    const o=new T.Mesh(geo,mat)
    o.userData.batch=true;o.userData.tint=new T.Color('#421bbd')
    o.rotation.y=i*.1;o.position.set(.1*i,.3,-10)
    stage.scene.add(o)
  }
  stage.collect()
  const m=[...stage.batches.values()][0].mesh
  const versions=()=>[m.instanceMatrix.version,m.instanceColor.version]
  // WebGLAttributes clears these ranges on a successful upload.
  m.instanceMatrix.clearUpdateRanges();m.instanceColor.clearUpdateRanges()
  const before=versions()
  stage.collect();assert.deepEqual(versions(),before)
  stage.scene.children[4].position.y+=.005
  stage.scene.children[6].userData.tint.r+=.002
  stage.collect()
  assert.deepEqual(m.instanceMatrix.updateRanges,[{start:64,count:16}])
  assert.deepEqual(m.instanceColor.updateRanges,[{start:18,count:3}])
  m.dispose();geo.dispose();mat.dispose()
})

test('portrait crop keeps the same geometry projection at both aspect ratios and after camera motion',()=>{
  for(const [w,h] of [[1280,720],[390,844]]){
    const camera=new T.PerspectiveCamera(46,w/h,.1,180)
    const f=new PlayerFocus({camera,w,h,quality:'high'})
    f.size.set(w*1.5,h*1.5)
    const centre=new T.Vector3(1,0,-1)
    let buffer
    for(const x of [-2,0,3]){
      camera.position.set(x,6,11);camera.lookAt(.5,1,0);camera.updateMatrixWorld()
      const eye=f.frameBody(centre,65,1.08,false)
      const u=f.uniforms.crop.value
      if(buffer)assert.equal(f.target,buffer)
      buffer=f.target
      assert.ok(buffer.width*buffer.height<f.size.x*f.size.y)
      for(const a of [new T.Vector3(.5,.2,-1),new T.Vector3(1.6,2,-1)]){
        const view=a.clone().project(camera),cut=a.clone().project(eye)
        assert.ok(Math.abs((cut.x*.5+.5)/u.z+u.x-(view.x*.5+.5))<1e-6)
        assert.ok(Math.abs((cut.y*.5+.5)/u.w+u.y-(view.y*.5+.5))<1e-6)
        assert.ok(Math.abs(cut.z-view.z)<1e-6)
      }
    }
    f.dispose()
  }
})

test('all costumes keep UVs, joint weights and finite seam normals with filtered distance paint',()=>{
  for(let i=0;i<12;i++){
    const g=relative(i),a=g.attributes
    assert.equal(a.normal.count,a.uv.count)
    assert.equal(a.position.count,a.skinWeight.count)
    for(const n of a.normal.array)assert.ok(Number.isFinite(n))
    const v=a.normal.version
    assert.equal(relative(i).attributes.normal.version,v)
    const m=costume(i)
    assert.equal(m.map.minFilter,T.LinearMipmapLinearFilter)
    assert.equal(m.map.magFilter,T.NearestFilter)
    m.dispose()
  }
})

test('a monitor change to 90 Hz or jittered 60 Hz cannot lower resolution indefinitely',()=>{
  const budget=new FrameBudget()
  const run=(hz,n,shake=0)=>{for(let i=0;i<n;i++)budget.sample(1/hz+(i%2?shake:-shake),true)}
  run(120,72);run(90,180)
  assert.equal(budget.hz,90);assert.equal(budget.level,0)
  run(120,48)
  assert.equal(budget.hz,120)
  run(60,900,.00185)
  assert.equal(budget.hz,60);assert.equal(budget.level,0)
  run(120,84)
  for(let i=0;i<200;i++)budget.sample(i%2?1/120:1/60,true)
  assert.equal(budget.hz,120);assert.ok(budget.level>0)
})

test('hidden, duplicate and reversed callbacks do not inflate the frame meter',t=>{
  const doc=new EventTarget(),old=globalThis.document
  globalThis.document=doc
  t.after(()=>{if(old===undefined)delete globalThis.document;else globalThis.document=old})
  const m=new FrameMeter()
  for(let i=0;i<60;i++)m.record(i*1000/120,i+1)
  doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'))
  assert.equal(m.n,0)
  m.record(1500,66);assert.equal(m.prev,undefined)
  doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'))
  for(let i=0;i<=120;i++)m.record(2000+i*1000/120,67+i)
  assert.equal(m.fps,120)
  m.record(3000,189);assert.equal(m.n,0)
  m.record(3010,190);m.record(0,191);assert.equal(m.n,0)
  m.dispose()
  m.record(5,192);doc.dispatchEvent(new Event('visibilitychange'));assert.equal(m.n,1)
})

test('warming and collecting before a draw preserve both dirty ranges',async()=>{
  const stage=Object.assign(Object.create(Stage.prototype),{scene:new T.Scene(),camera:new T.PerspectiveCamera(50,1,.1,200),
    renderer:{shadowMap:{},compileAsync:async()=>{}},focus:new T.Vector3(),batches:new Map()})
  const g=new T.BoxGeometry(),m=new T.MeshBasicMaterial()
  g.userData.shared=m.userData.shared=true
  const pair=[0,1].map(x=>{
    const o=new T.Mesh(g,m)
    o.userData.batch=true;o.userData.tint=new T.Color('#c23357')
    o.position.set(x,0,-10);stage.scene.add(o);return o
  })
  stage.collect()
  const mesh=[...stage.batches.values()][0].mesh
  mesh.instanceMatrix.clearUpdateRanges();mesh.instanceColor.clearUpdateRanges()
  pair[0].position.y=1;pair[0].userData.tint.r=.012
  await stage.warm()
  pair[1].position.y=-1;pair[1].userData.tint.g=.91
  stage.collect()
  assert.deepEqual(mesh.instanceMatrix.updateRanges,[{start:0,count:32}])
  assert.deepEqual(mesh.instanceColor.updateRanges,[{start:0,count:6}])
  g.dispose();m.dispose();mesh.dispose()
})

test('DPR changes resize a stable CSS viewport and an oversized portrait shrinks on battery mode',t=>{
  const old=globalThis.devicePixelRatio
  t.after(()=>{if(old===undefined)delete globalThis.devicePixelRatio;else globalThis.devicePixelRatio=old})
  const ratios=[],camera=new T.PerspectiveCamera(46,1,.1,180)
  const s=Object.assign(Object.create(Stage.prototype),{observer:{},canvas:{clientWidth:900,clientHeight:500,style:{}},
    camera,renderer:{setDrawingBufferSize:(w,h,r)=>ratios.push(r)},quality:'high',pressure:0,scale:1})
  globalThis.devicePixelRatio=1;s.resize();s.resize()
  globalThis.devicePixelRatio=2;s.resize()
  assert.deepEqual(ratios,[1,2])
  const f=new PlayerFocus(s),p=new T.Vector3(0,0,-11)
  f.size.set(1800,1000);f.frameBody(p,91,1,false)
  const hi=f.target.width
  s.quality='low';f.size.set(896,498);f.frameBody(p,58,1,false)
  assert.ok(f.target.width<=320&&f.target.width<hi)
  f.dispose()
})

test('a burst of high-refresh misses reduces decorative work without reallocating the frame',()=>{
  const b=new FrameBudget()
  for(let i=0;i<48;i++)b.sample(1/120,true)
  for(let i=0;i<40;i++)b.sample(i%2?1/120:1/60,true)
  assert.equal(b.hz,120);assert.equal(b.level,1)
})
