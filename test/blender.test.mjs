import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from '../dist/vendor/three.js'
import {CAST} from '../dist/js/cast.js'
import {meshes as cast,joints} from '../dist/js/art/cast.js'
import {meshes as party} from '../dist/js/art/party.js'
import {Arena} from '../dist/js/classic/arena.js'
import {arrange} from '../dist/js/classic/pieces.js'
import {createGame,snapshot} from '../dist/js/sim.js'
import Race from '../dist/js/classic/race.js'
import {meshes as town} from '../dist/js/art/town.js'
import {meshes as beast,joints as beastJoints} from '../dist/js/art/beast.js'
import {heads} from '../dist/js/art/heads.js'
import {decode} from '../dist/js/kit/library.js'
import {pixelRatio} from '../dist/js/kit/pixel.js'
import {Hero} from '../dist/js/kit/character.js'
import {Beast} from '../dist/js/feast/views/nian/beast.js'
import {Operator} from '../dist/js/fuse3d/operator.js'
import {Miner} from '../dist/js/mine3d/miner.js'

test('Every selectable costume has a unique Blender skin and portrait',()=>{
  assert.equal(new Set(CAST.map(c=>c.id)).size,12)
  assert.deepEqual(CAST.map(c=>c.id),Object.keys(cast))
  assert.notEqual(cast.naiwa,cast.dou)
  for(const c of CAST){
    const entry=cast[c.id]
    assert.ok(entry.paint.startsWith('iVBORw0K')&&heads[c.id].startsWith('iVBORw0K'))
    assert.ok(decode(entry).userData.tris<6000)
  }
})

test('Blender draws reference valid vertices and normalized skin weights',()=>{
  for(const [models,skeleton] of [[cast,joints],[town,null],[party,null],[beast,beastJoints]]){
    for(const [name,record] of Object.entries(models)){
      const g=decode(record),a=g.attributes
      assert.equal(g,decode(record))
      assert.ok(g.index.count>0&&g.index.count%3===0,name)
      assert.ok(g.index.array.every(i=>i<a.position.count),name)
      assert.ok(g.boundingSphere.radius>0&&Number.isFinite(g.boundingSphere.radius),name)
      for(const key of ['normal','color','uv'])assert.equal(a[key].count,a.position.count,name)
      if(!skeleton)continue
      assert.ok(a.skinIndex.array.every(i=>i<skeleton.length),name)
      for(let i=0;i<a.position.count;i++)
        assert.ok(Math.abs(a.skinWeight.getX(i)+a.skinWeight.getY(i)-1)<1e-6,name)
    }
  }
})

test('Port and mine players share the festival mesh but retain independent poses',()=>{
  const scene=new THREE.Scene()
  for(const i of CAST.keys()){
    const hero=new Hero(i),op=new Operator(scene,null,i,0xba3359),miner=new Miner(null,i)
    assert.equal(hero.mesh.geometry,op.mesh.geometry)
    assert.equal(hero.mesh.geometry,miner.hero.mesh.geometry)
    assert.notEqual(hero.mesh.skeleton,op.mesh.skeleton)
    assert.notEqual(hero.mesh.material.userData.state,miner.hero.mesh.material.userData.state)
    hero.update({x:0,z:0,vx:3,vy:0,vz:1,a:.7},1/30,1)
    hero.group.updateMatrixWorld(true)
    hero.mesh.skeleton.update()
    assert.ok(hero.mesh.skeleton.boneMatrices.every(Number.isFinite))
    hero.dispose();op.dispose();miner.dispose()
  }
  assert.equal(scene.children.length,0)
})

test('The Nian rig tracks a target through its attack poses',()=>{
  const scene=new THREE.Scene(),lion=new Beast(scene)
  for(const move of ['brace','charge','air','dunk','spit','dead']){
    lion.update({x:1,z:0,a:0,vx:2,vz:1},{move,mt:.3,ml:1,rage:true},1/30,3,{x:2,z:1})
    scene.updateMatrixWorld(true);lion.skeleton.update()
    assert.ok(lion.skeleton.boneMatrices.every(Number.isFinite),move)
  }
  lion.dispose()
  assert.equal(scene.children.length,0)
})

test('Each dumpling has distinct animation channels for feet, hands and team colours',()=>{
  const units=Object.values(town).filter(record=>record.poseTags)
  assert.equal(units.length,7)
  for(const record of units){
    const g=decode(record),a=g.attributes.aTag
    const parts=new Set()
    let team=false
    for(let i=0;i<a.count;i++){
      parts.add(a.getX(i));team||=a.getY(i)===1
    }
    assert.deepEqual(parts,new Set([0,1,2,3,4]))
    assert.ok(team)
  }
})

test('The pixel pass preserves aspect ratio and tier-specific filtering on both orientations',()=>{
  const canvas={style:{}}
  for(const [tier,target] of [['high',1920],['medium',1280],['low',896]]){
    for(const [x,y] of [[1920,1080],[1080,1920]]){
      const dpr=pixelRatio(canvas,x,y,tier)
      assert.equal(Math.round(dpr*Math.max(x,y)),target)
      assert.equal(Math.round(dpr*Math.min(x,y)),target*9/16)
      assert.ok(pixelRatio(canvas,x,y,tier,.8)<dpr)
      assert.ok(pixelRatio(canvas,x,y,tier,.1)*Math.max(x,y)>=640)
      assert.equal(canvas.style.imageRendering,tier==='low'?'pixelated':'auto')
    }
  }
  assert.equal(pixelRatio(canvas,1280,720,'high'),1)
  assert.ok(pixelRatio(canvas,1800,1800,'high')**2*1800**2<=1920*1080+1)
})

test('The seven party stages use Blender scenery and the same cast as the players',()=>{
  const roster=CAST.slice(0,8).map(({name},skin)=>({name,skin,id:'p'+skin,bot:true}))
  const keys={loot:'treasure',bomb:'pyro',ball:'goal',boss:'playhouse',zone:'tower',race:'raceGate',rhythm:'barge'}
  for(const [mode,key] of Object.entries(keys)){
    const state=snapshot(createGame(roster,{modes:[mode],seed:13}),'p0')
    const arena=Object.assign(Object.create(Arena.prototype),{
      root:new THREE.Group(),stage:{quality:'high',camera:new THREE.PerspectiveCamera(),mood:{sunAt:[-15,27,13]}},rich:true,fanOffset:3,mats:[],cheer:1,rng:()=>.4,
      gates:Race.prototype.gates,decals:[],ground:{dispose(){}}
    })
    arrange(arena,state)
    arena.tick(1/30)
    const item=arena.root.getObjectByName('Blender / '+key)
    assert.equal(item.geometry,decode(party[key]),mode)
    assert.ok(item.instanceMatrix.array.every(Number.isFinite),mode)
    assert.equal(arena.fans.length,CAST.length,mode)
    for(const {mesh} of arena.fans){
      const skin=Number(mesh.name.split(' / ')[1])
      assert.equal(mesh.geometry,decode(cast[CAST[skin].id]),mode)
      assert.equal(mesh.material.map.magFilter,THREE.NearestFilter)
      assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
    }
    arena.dispose()
  }
})
