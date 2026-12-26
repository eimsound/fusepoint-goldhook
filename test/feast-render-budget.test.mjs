import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from '../dist/vendor/three.js'
import {Stage,release} from '../dist/js/kit/engine.js'
import {NightProps,Strangers} from '../dist/js/feast/views/dance/effects.js'
import {SceneClip} from '../dist/js/feast/views/clip.js'
import {canopy} from '../dist/js/feast/views/market/village.js'
import {model} from '../dist/js/kit/town.js'
import {pulse} from '../dist/js/feast/views/tempo.js'
import {Batch,World,S} from '../dist/js/feast/views/rush/surface.js'
import {GroundLight} from '../dist/js/feast/views/nian/arena.js'
import {Bits} from '../dist/js/feast/views/dumpling/props.js'
import {Actors} from '../dist/js/feast/views/nian/actors.js'
import {Beast} from '../dist/js/feast/views/nian/beast.js'
import {Cloud,Ring} from '../dist/js/feast/views/nian/effects.js'
import NianView from '../dist/js/feast/views/nian.js'
import DanceView from '../dist/js/feast/views/dance.js'
import {stageFloor} from '../dist/js/feast/views/dance/set.js'
import {TILE} from '../dist/js/feast/acts/dance.js'
import {Soldiers} from '../dist/js/feast/views/dumpling/soldiers.js'
import {Builder} from '../dist/js/feast/views/market/surface.js'

const camera=()=>{
  const c=new THREE.PerspectiveCamera(52,16/9,.1,175)
  c.position.set(0,4,0);c.lookAt(0,1,-14);c.updateMatrixWorld()
  return c
}

test('rush keeps long crossing geometry in view and frees the station assembly arrays',()=>{
  const w=new World(),root=new THREE.Group(),mat=new THREE.MeshBasicMaterial()
  w.put(new THREE.BoxGeometry(3,1,52),{z:-108},S.paving)
  w.put(new THREE.BoxGeometry(4,1,5),{z:-137},S.paving)
  w.detail=true
  w.put(new THREE.BoxGeometry(2,3,2),{x:43,z:-12},S.brick)
  w.put(new THREE.BoxGeometry(2,3,2),{x:-5,z:-12},S.brick)
  w.lamp(-5,4,-12);w.build(root,mat)
  assert.equal(w.parts.size,0);assert.equal(w.lamps.length,0)
  w.cull(0,90,camera())
  assert.deepEqual(root.children.map(o=>o.visible),[true,false,false,true])
  assert.equal(root.children[3].castShadow,false)
  for(const o of root.children)o.geometry.dispose()
  mat.dispose()
})

test('rush packs both indexed and non-indexed mirrored faces with front winding',()=>{
  const g=new THREE.PlaneGeometry(2,2),b=new Batch()
  b.put(g,{},S.lit);b.put(g.toNonIndexed(),{sx:-1},S.lit)
  const v=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()]
  for(let i=0;i<b.idx.length;i+=3){
    for(let j=0;j<3;j++)v[j].fromArray(b.pos,b.idx[i+j]*3)
    assert.ok(v[1].sub(v[0]).cross(v[2].sub(v[0])).z>0)
  }
  g.dispose()
})

test('decorative trails at 120 and 144 Hz emit by time, including a real charge onset',()=>{
  for(const hz of [30,60,120,144]){
    let dust=0,puffs=0,scars=0,sparks=0
    const dt=1/hz,view=Object.assign(Object.create(NianView.prototype),{
      stage:{pressure:0},quality:'medium',beast:{mouth:{x:0,y:2,z:0}},
      fx:{puff(){puffs++},spark(){sparks++}},arena:{scar(){scars++}},
      glow:{position:new THREE.Vector3(),intensity:0}
    })
    view.t=0
    for(let i=0;i<3*hz;i++){
      if(pulse(view.t,dt,24,.12))dust++
      view.t+=dt;view.breath({move:'charge'},{x:0,y:0,z:0,a:0},dt)
      if(!i)assert.equal(puffs,1)
    }
    assert.equal(dust,72)
    assert.ok(puffs>=89&&puffs<=91)
    assert.equal(puffs,scars);assert.equal(sparks,scars)
  }
})

test('a broken prop releases its baked contact shadow but not the lantern pool or its neighbour',()=>{
  const post={x:-15,z:-13,w:1,h:2.3,d:1},stall={x:-10,z:-13,w:3.1,h:2.7,d:2}
  const a=new GroundLight([post,stall]),ref=new GroundLight([post])
  const at=o=>2*(Math.floor((o.x+26)*256/52)+Math.floor((o.z+26)*256/52)*256)
  assert.ok(a.data[at(stall)+1]>100)
  const version=a.tex.version
  a.contact(stall,-1)
  assert.deepEqual(a.data,ref.data)
  assert.ok(a.data[at(post)]>0&&a.data[at(post)+1]>0)
  assert.ok(a.tex.version>version)
  a.tex.dispose();ref.tex.dispose()
})

test('the Nian particle buffer keeps delayed births, trims expired clouds and restarts cleanly',()=>{
  const c=new Cloud(new THREE.Scene(),8,false)
  const emit=(delay=0)=>c.emit(0,1,2,0,1,0,'#fff',1,.4,.5,{delay})
  emit();emit(1);c.update(.65,720)
  assert.ok(c.mesh.visible);assert.equal(c.geo.drawRange.count,2)
  c.update(.75,720);c.update(.02,720)
  assert.equal(c.mesh.visible,false);assert.equal(c.geo.drawRange.count,0)
  emit();c.update(.01,720)
  assert.ok(c.mesh.visible);assert.equal(c.geo.drawRange.count,1)
  c.dispose()
})

test('dumpling squads out of view still advance without occupying an instance, ring or health bar',()=>{
  const cam=camera(),root=new THREE.Group(),hero={value:new THREE.Vector4()}
  let marks=0,bars=0
  const soldiers=new Soldiers({root,hero,time:{value:0},marks:{put(){marks++}},bars:{put(){bars++}},bits:{burst(){}}})
  const frustum=()=>new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  const off={id:1,k:4,t:0,o:1,x:31,y:0,z:-14,st:0,hp:.6,a:0}
  const on={...off,id:2,x:0}
  soldiers.update([on,off],1,.05,0,cam,frustum())
  assert.equal(soldiers.sets[4].count,1);assert.equal(marks,1);assert.equal(bars,1)
  off.x=30;soldiers.update([on,off],1,.05,.05,cam,frustum())
  assert.ok(soldiers.all.get(off.id).x<31)
  cam.position.x=15;cam.lookAt(15,0,-24);cam.updateMatrixWorld()
  soldiers.update([on,off],1,.05,.1,cam,frustum())
  assert.equal(soldiers.sets[4].count,2);assert.equal(soldiers.ghosts.length,0)
  soldiers.dispose()
})

test('the night market keeps one atlas draw, skipping offscreen houses until the view changes',()=>{
  const b=new Builder(),g=new THREE.BoxGeometry(),cam=camera(),clip=new SceneClip()
  for(const x of [-5,5])for(const z of [-12,12])b.add('outer',g.clone(),'#fff',x,0,z)
  const mesh=new THREE.Mesh(b.merge('outer'),new THREE.MeshBasicMaterial()),geo=mesh.geometry
  const baseline=geo.index.array.slice()
  clip.geometry(mesh,b.map.get('outer'));clip.update(cam)
  assert.equal(geo.drawRange.count,g.index.count*2)
  assert.equal(geo.attributes.uv.count,g.attributes.position.count*4)
  const version=geo.index.version
  clip.update(cam);assert.equal(geo.index.version,version)
  cam.position.set(0,7,29);cam.lookAt(0,0,0)
  clip.update(cam)
  assert.equal(geo.drawRange.count,g.index.count*4)
  assert.deepEqual(geo.index.array,baseline)
  mesh.material.dispose();geo.dispose();g.dispose()
})

test('the gateway hides both signs and its lintel as one unit, keeps the posts and restores the climbable roof',()=>{
  const hood=canopy(7.2,0,.73,4.39,3.14,4.5),hero=new THREE.Vector4(7,1.5,-.54,1)
  const gate=model('gate'),sign=new THREE.PlaneGeometry(3.3,.82).translate(0,3.62,0)
  const select=hood.select(gate,gate.index.array),label=hood.select(sign,sign.index.array)
  hood.update(hero,new THREE.Vector3(13,4,-.54))
  const lower=select()
  assert.ok(lower.length>0&&lower.length<gate.index.count)
  assert.equal(label(),null)
  for(let i=0;i<lower.length;i+=3){
    const p=gate.attributes.position
    assert.ok(Math.min(p.getY(lower[i]),p.getY(lower[i+1]),p.getY(lower[i+2]))<3.14)
  }
  hero.y=6
  hood.update(hero,new THREE.Vector3(13,8,-.54))
  assert.equal(select(),gate.index.array);assert.equal(label(),sign.index.array)
  sign.dispose()
})

test('a fixed crowd only uploads a new matrix and tint strip on visibility changes',()=>{
  const clip=new SceneClip(),cam=camera(),m=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),2)
  m.setMatrixAt(0,new THREE.Matrix4().makeTranslation(40,0,-14))
  m.setMatrixAt(1,new THREE.Matrix4().makeTranslation(0,0,-14))
  m.setColorAt(0,new THREE.Color('#ff0000'));m.setColorAt(1,new THREE.Color('#00ff00'))
  clip.instances(m);clip.update(cam)
  const color=new THREE.Color(),v=m.instanceMatrix.version
  m.getColorAt(0,color);assert.equal(color.getHex(),0x00ff00)
  assert.equal(m.count,1);clip.update(cam);assert.equal(m.instanceMatrix.version,v)
  cam.lookAt(40,0,-14);clip.update(cam);m.getColorAt(0,color)
  assert.equal(color.getHex(),0xff0000)
  m.dispose();m.geometry.dispose();m.material.dispose()
})

test('dance targets follow only the local beat and clear immediately in both blackouts',()=>{
  const {mesh,u}=stageFloor(TILE)
  const view=Object.assign(Object.create(DanceView.prototype),{set:{floor:u},level:{tile:TILE},res:''})
  const a={step:'dance',moves:[[1,'L']],d:{me:[2,.9],other:[-2,.9]}}
  for(const loop of [1,2]){
    a.loop=loop;a.step='dance'
    view.floor({phase:'play'},a,{},1,2,1/120,'me')
    assert.equal(u.home.value.x,2);assert.equal(u.goal.value.x,2-TILE)
    assert.equal(u.goal.value.w,1);assert.equal(u.accent.value,1)
    a.step='dark'
    view.floor({phase:'play'},a,{},1,2,1/120,'me')
    assert.equal(u.goal.value.w,0);assert.equal(u.home.value.w,0)
  }
  mesh.geometry.dispose();mesh.material.dispose()
})

test('foot contact and blink timing are independent of refresh rate, including a hit stop',()=>{
  const landings=[]
  for(const hz of [30,60,120,144]){
    const beast=new Beast(new THREE.Scene()),dt=1/hz,body={x:0,y:0,z:0,a:0,vx:5.2,vz:0}
    const run={move:'run'}
    let previous=null,hits=0
    for(let i=1;i<=hz*8;i++){
      body.x+=body.vx*dt
      beast.update(body,run,dt,i*dt,null)
      if(beast.landed){assert.notEqual(previous,beast.landed);hits++}
      previous=beast.landed
      if(i===hz)assert.ok(Math.abs(beast.blink-1)<1e-5)
    }
    beast.landed=beast.feet[0];beast.hurt(.7)
    beast.update(body,run,dt,8+dt,null)
    assert.equal(beast.landed,null)
    beast.dispose();landings.push(hits)
  }
  assert.ok(landings[0]>30)
  assert.equal(new Set(landings).size,1)
})

test('the firecracker ring culls unobserved spans without changing the active radius or centre',()=>{
  const ring=new Ring(new THREE.Scene(),{}),cam=camera(),clip=new SceneClip()
  clip.draw.push(f=>ring.submit(f))
  const visible=[]
  for(const radius of [23,15,7.2]){
    ring.update(radius,radius-.8,1,0,0,null,1,-2)
    clip.update(cam)
    assert.ok(ring.posts.count>0&&ring.posts.count<26)
    assert.equal(ring.crackers.count,ring.posts.count*ring.per)
    assert.equal(ring.band.material.uniforms.r.value,radius)
    assert.equal(ring.band.material.uniforms.to.value,radius-.8)
    assert.deepEqual(ring.group.position.toArray(),[1,0,-2])
    for(const mesh of [ring.posts,ring.crackers]){
      const array=mesh.instanceMatrix.array
      for(let i=0;i<mesh.count;i++)assert.ok(Math.abs(Math.hypot(array[i*16+12],array[i*16+14])-radius)<1e-4)
    }
    visible.push(ring.posts.count)
    const version=ring.crackers.instanceMatrix.version
    clip.update(cam);assert.equal(ring.crackers.instanceMatrix.version,version)
  }
  assert.ok(visible.at(-1)>0)
  ring.dispose()
})

test('a busy kitchen preserves the soup projectile, trajectory and on-impact burst at every display rate',()=>{
  for(const hz of [30,60,120,144]){
    const bits=new Bits(new THREE.Group(),5)
    let hits=0
    bits.lob([0,1,0],[2,1,0],1,.3,'#f70',()=>{
      hits++
      bits.burst(2,1,0,2,1,['#ffeedd'])
    },3.4)
    bits.burst(0,0,0,12,1,['#fff'])
    assert.ok(bits.list[0].keep)
    for(let i=0;i<hz/2;i++)bits.update(1/hz)
    assert.ok(Math.abs(bits.list[0].y-4.4)<1e-5)
    for(let i=0;i<=hz/2;i++)bits.update(1/hz)
    assert.equal(hits,1)
    assert.equal(bits.list.filter(o=>o.age<.1).length,2)
    bits.mesh.dispose();bits.mesh.geometry.dispose();bits.dispose()
  }
})

test('all four dance steps stay in frame even in a corner seat at phone and desktop aspects',()=>{
  const view=Object.assign(Object.create(DanceView.prototype),{
    s:{act:{d:{}}},age:4,step:'dance',reach:3.75
  })
  for(const [w,h] of [[320,568],[390,844],[430,560],[840,890],[1000,736],[1280,720],[1920,800]]){
    view.stage={w,h,steady:false,clock:2}
    for(const x of [-3.75,0,3.75])for(const z of [-1.6,.9,3.4]){
      view.s.act.d.me=[x,z]
      const p={id:'me',x,z},pose=view.camera(p)
      const c=new THREE.PerspectiveCamera(pose.fov,w/h,.1,195)
      c.position.copy(pose.eye);c.lookAt(pose.look);c.updateMatrixWorld()
      for(const [dx,dz] of [[0,-TILE],[0,TILE],[-TILE,0],[TILE,0]]){
        for(const a of [-TILE/2,TILE/2])for(const b of [-TILE/2,TILE/2]){
          const v=new THREE.Vector3(x+dx+a,0,z+dz+b).project(c)
          assert.ok(Math.abs(v.x)<.95&&Math.abs(v.y)<.8)
        }
      }
      view.stage.clock+=2
      assert.deepEqual(view.camera({...p,x:x+TILE}).eye,pose.eye)
    }
  }
})

test('one Nian rocket snapshot draws a continuous model without repeating its trail on every paint',()=>{
  let sparks=0
  const actors=new Actors(new THREE.Scene(),'medium',{fire:{emit(){sparks++}}})
  const view={eye:new THREE.Vector3()},dt=1/120
  const s={items:[],players:[],shots:[{x:1,y:1,z:0,id:9,a:0}]}
  for(let i=1;i<=18;i++){
    if(i===10)s.shots[0].x+=1
    actors.begin(i*dt,dt,0);actors.borrow(view,s,dt);actors.end()
    assert.equal(actors.rockets.mesh.count,1)
    assert.equal(sparks,i<10?3:6)
  }
  s.shots.length=0
  actors.begin(19*dt,dt,0);actors.borrow(view,s,dt);actors.end()
  assert.equal(actors.rockets.mesh.visible,false);assert.equal(actors.last.size,0)
  actors.dispose()
})

test('boarding and looking backwards restores station chunks behind the previous camera',()=>{
  const world=new World(),root=new THREE.Group(),mat=new THREE.MeshBasicMaterial()
  const box=new THREE.BoxGeometry(3,2,2)
  for(const z of [-40,40,150])world.put(box,{z},S.paving)
  world.build(root,mat)
  const cam=camera()
  world.cull(0,90,cam)
  assert.deepEqual(root.children.map(o=>o.visible),[true,false,false])
  cam.lookAt(0,1,35);cam.updateMatrixWorld()
  world.cull(0,90,cam)
  assert.deepEqual(root.children.map(o=>o.visible),[false,true,false])
  for(const o of root.children)o.geometry.dispose()
  box.dispose();mat.dispose()
})

test('dance warms the same hidden jar and anonymous meshes once, reuses them across nights and releases them on exit',t=>{
  const saved=globalThis.document,ink={fillRect(){},fillText(){},strokeText(){}}
  globalThis.document={createElement:()=>({getContext:()=>ink})}
  t.after(()=>{if(saved)globalThis.document=saved;else delete globalThis.document})
  const scene=new THREE.Scene(),root=new THREE.Group(),strangers=new Strangers()
  scene.add(root);root.add(strangers.body,strangers.eyes)
  const effects=new NightProps(root,strangers)
  const meshes=[effects.jars,effects.halos,strangers.body,strangers.eyes]
  const ids=meshes.map(m=>[m.id,m.material.id,m.geometry.id])
  const stage=Object.assign(Object.create(Stage.prototype),{scene,camera:camera(),painted:0,hold:0})
  let primes=0,clipped=false,privateDisposals=0
  effects.jars.material.addEventListener('dispose',()=>privateDisposals++)
  stage.renderer={
    shadowMap:{needsUpdate:false},getScissor:v=>v.set(0,0,390,844),getScissorTest:()=>false,
    setScissorTest:on=>{clipped=on},setScissor(){},
    render(){
      primes++;assert.ok(clipped)
      assert.ok(meshes.every(m=>m.visible&&m.count===1))
      assert.equal(strangers.tracks.length,0)
    }
  }
  const s={phase:'intro',act:{night:0,step:'ready'},items:[]}
  effects.update(stage,s,0,false)
  assert.equal(primes,0)
  stage.painted=1
  effects.update(stage,s,.5,false);effects.update(stage,s,.75,false)
  assert.equal(primes,1);assert.equal(clipped,false)
  assert.ok(meshes.every(m=>!m.visible&&m.count===0))
  s.phase='play'
  for(const night of [1,2]){
    s.act={night,step:'dark'}
    s.items=[{id:3,x:4.85,y:0,z:.65,kind:'jar'},{id:4,x:-4.85,y:0,z:.65,kind:'jar'}]
    effects.update(stage,s,6.1333,true)
    assert.equal(effects.jars.count,2);assert.equal(effects.halos.count,2)
    assert.ok(meshes.slice(2).every(m=>!m.visible))
    assert.deepEqual(meshes.map(m=>[m.id,m.material.id,m.geometry.id]),ids)
    s.items.shift();effects.update(stage,s,7,true)
    assert.equal(effects.jars.count,1);assert.equal(effects.halos.count,1)
    assert.ok(Math.abs(effects.jars.instanceMatrix.array[12]+4.85)<1e-5)
    s.act.step='lit';effects.update(stage,s,12,false)
    assert.ok(meshes.every(m=>!m.visible&&m.count===0))
    s.act.step='ready';effects.update(stage,s,14,false)
  }
  assert.equal(primes,1)
  release(root)
  assert.equal(scene.children.length,0);assert.equal(privateDisposals,1)
  const next=new THREE.Group(),late=new NightProps(next,strangers)
  late.update(stage,{phase:'play',act:{night:1,step:'dark'},items:[]},8,true)
  assert.equal(late.prime,null);assert.equal(primes,1)
  release(next)
})
