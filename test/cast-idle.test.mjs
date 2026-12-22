import test from 'node:test'
import assert from 'node:assert/strict'
import {Hero,CAST} from '../dist/js/kit/character.js'
import {rig} from '../dist/js/kit/relatives.js'
import {IDLE_NAMES,IDLE_SECONDS,sampleIdle,applyIdle} from '../dist/js/kit/idle.js'

const frames=30*IDLE_SECONDS
const still={x:0,z:0,ground:true}
const near=(a,b)=>Math.abs(a-b)<1e-6

test('Every costume has a distinct seamless idle with planted feet and fixed bone lengths',()=>{
  const turns=new Set()
  assert.deepEqual(Object.keys(IDLE_NAMES),CAST.map(c=>c.id))
  for(const [i,{id}] of CAST.entries()){
    const {bone,skeleton}=rig(i)
    assert.deepEqual(sampleIdle(id,0),sampleIdle(id,IDLE_SECONDS))
    const trace=[]
    for(let f=0;f<frames;f++){
      applyIdle(bone,id,f/30)
      bone.body.updateMatrixWorld(true)
      skeleton.update()
      const m=skeleton.boneMatrices
      assert.ok(m.every(Number.isFinite))
      for(const [j,b] of skeleton.bones.entries()){
        assert.ok(b.position.distanceTo(b.userData.rest)<1e-8)
        assert.deepEqual(b.scale.toArray(),[1,1,1])
        if(/^(foot|leg|shin|hips)/.test(b.name)){
          for(let k=0;k<16;k++)assert.ok(near(m[j*16+k],+(k%5===0)),id+' moved '+b.name)
        }
      }
      trace.push(bone.head.rotation.toArray().slice(0,3))
    }
    turns.add(JSON.stringify(trace))
    for(const [f,angles] of trace.entries()){
      const previous=trace[(f+frames-1)%frames]
      assert.ok(angles.every((v,i)=>Math.abs(v-previous[i])<.1),id+' jumped at '+f)
    }
    skeleton.dispose()
  }
  assert.equal(turns.size,CAST.length)
})

test('In-game grounded poses match the gallery including hands, face and loose accessories',()=>{
  for(const [i,{id}] of CAST.entries()){
    const hero=new Hero(i),gallery=rig(i)
    const {skinIndex:index,skinWeight:weight}=hero.mesh.geometry.attributes
    const driven=new Set()
    for(let j=0;j<weight.count;j++){
      if(weight.getX(j)>0)driven.add(index.getX(j))
      if(weight.getY(j)>0)driven.add(index.getY(j))
    }
    for(let f=0;f<frames+15;f++){
      hero.update(still,1/30,f/30)
      if(f<15)continue
      assert.equal(hero.idleMix,1)
      applyIdle(gallery.bone,id,hero.idleTime)
      hero.group.updateMatrixWorld(true)
      gallery.bone.body.updateMatrixWorld(true)
      for(const j of driven){
        const g=gallery.skeleton.bones[j],b=hero.mesh.skeleton.bones[j]
        assert.ok(g.matrixWorld.elements.every((v,k)=>near(v,b.matrixWorld.elements[k])),id+' '+b.name)
      }
    }
    hero.dispose()
    gallery.skeleton.dispose()
  }
})

test('Belly laugh closes the eyelids and draws in both arms, then releases the jaw',()=>{
  const loud=sampleIdle('naiwa',1.31),quiet=sampleIdle('naiwa',7.6)
  assert.ok(loud.laugh[2]<-.8&&loud.lidL[2]<-2.3&&loud.lidR[2]<-2.3)
  assert.ok(loud.hugL[1]<-.1&&loud.hugR[1]>.1)
  assert.ok(loud.head[2]>.3&&loud.torso[2]>.2)
  for(const name of ['laugh','lidL','lidR','hugL','hugR'])assert.ok(quiet[name].every(x=>x===0))
})

test('Movement, hits, manual poses and tasks take priority and clear idle wrist rotations',()=>{
  const qwen=CAST.findIndex(c=>c.id==='qwen')
  for(const p of [{vx:3},{ground:false,vy:4},{dash:.5},{tumble:.4},{down:true},{stack:[1]},{fireCd:.5},{pose:'cheer'}]){
    const h=new Hero(qwen)
    h.idleTime=1
    for(let f=1;f<=60;f++)h.update({...still,a:.65},1/60,f/60)
    assert.equal(h.idleMix,1)
    assert.ok(near(h.body.rotation.y,-.65))
    assert.ok(Math.abs(h.bones.handR.rotation.x)>.01)
    h.pose=p.pose
    for(let f=1;f<=12;f++)h.update({...still,...p},1/60,1+f/60)
    assert.equal(h.idleMix,0)
    assert.ok(near(h.bones.handR.rotation.x,0)&&near(h.bones.handR.rotation.y,0))
    h.dispose()
  }
  const actor=new Hero(qwen,{idle:false})
  for(let f=1;f<=60;f++)actor.update(still,1/60,f/60)
  assert.equal(actor.idleMix,0)
  actor.dispose()
})
