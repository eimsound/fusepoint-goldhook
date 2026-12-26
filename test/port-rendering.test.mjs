import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from '../dist/vendor/three.js'
import {basis,Cast,PortView} from '../dist/js/fuse-gl.js'
import {Mirror} from '../dist/js/fuse3d/ground.js'
import {createShared} from '../dist/js/fuse3d/surface.js'
import {DistrictWorld} from '../dist/js/fuse3d/district-world.js'
import {dress} from '../dist/js/fuse3d/district-art.js'

test('the puddle follows a fast turn, skips tiny steps and restores draw state on error',()=>{
  const camera=new T.PerspectiveCamera(),mirror=new Mirror(.34)
  const stable={},ground={mesh:{visible:true},u:{uMirrorM:{value:new T.Matrix4()},uMirror:{}}}
  let active=stable
  const r={shadowMap:{autoUpdate:true},getRenderTarget:()=>active,setRenderTarget:v=>active=v,clear(){},render(){}}
  mirror.resize(1920,1080)
  assert.ok(mirror.due(camera,0,[]))
  mirror.render(r,{},camera,ground)
  camera.position.x=.046
  assert.ok(!mirror.due(camera,1/120,[]))
  assert.ok(mirror.due(camera,2/120,[]))
  mirror.render(r,{},camera,ground)
  camera.rotation.y=.25
  assert.ok(mirror.due(camera,3/120,[]))
  const hide=[{visible:true},{visible:false}]
  r.render=()=>{throw Error('interrupted')}
  assert.throws(()=>mirror.render(r,{},camera,ground,hide),/interrupted/)
  assert.ok(ground.mesh.visible&&hide[0].visible&&!hide[1].visible&&r.shadowMap.autoUpdate)
  assert.equal(active,stable)
  mirror.dispose()
})

test('tactical markers reserve the sightline, reject smoke and cover, and keep the nearest teammate',()=>{
  const labels=[],dots=[]
  const c={save(){},restore(){},stroke(){},fillRect(){},fill(){},beginPath(){},lineTo(){},moveTo:(...p)=>dots.push(p),
    closePath(){},measureText:()=>({width:41}),fillText:name=>labels.push(name)}
  const v=Object.assign(Object.create(PortView.prototype),{ctx:c})
  const me={x:50,y:50,id:'self',team:0},ally={id:'A',team:0,x:154,y:65,name:'近处',hp:45,maxHp:100}
  const rear={...ally,id:'B',x:162,name:'远处'}
  const enemy={...ally,id:'C',team:1,y:50,name:'对手'}
  const paint=(players,clouds=[],walls=[])=>{
    labels.length=dots.length=0
    v.tags(players,me,1280,720,1.6,basis(0,0),walls,{raid:{clouds}})
  }
  paint([me,rear,ally])
  assert.deepEqual(labels,['近处'])
  assert.equal(dots.length,1)
  paint([enemy])
  assert.deepEqual(labels,['对手'])
  paint([enemy],[{kind:'smoke',x:80,y:50,elev:0,radius:40}])
  assert.equal(dots.length,0)
  paint([enemy],[],[{x:80,y:39,w:15,h:28}]);assert.equal(dots.length,0)
  paint([{...ally,y:50,elev:-18}]);assert.equal(dots.length,0)
  labels.length=dots.length=0
  v.tags([{...enemy,x:250}],me,1280,720,1.57,basis(0,.129),[],{raid:{}})
  assert.equal(dots.length,1);assert.equal(labels.length,0,'the label cannot cover the centre of the sight')
})

test('event age controls gun and sleeve highlights on the same clock as the muzzle',()=>{
  const scene=new T.Scene(),cast=new Cast(scene,new T.Scene(),createShared(),[],null,{rain:0})
  const m=new T.Vector3(1,1,1),p={id:'self',x:20,y:20,team:0}
  cast.eye=new T.Vector3()
  for(const [id,age] of [[1,0],[2,.035],[3,.12],[4,.24]]){
    const e={id,pid:p.id,type:'fire',x:20,y:20,tx:120,ty:100,t:1-age,body:true}
    cast.events({events:[e],t:1},[p],p,m,m,m)
    const power=cast.arms.material.userData.flash.value
    assert.ok(Math.abs(power-Math.max(0,1-age/.071))<1e-6)
    assert.equal(power,cast.arms.fabric.userData.flash.value)
  }
  cast.arms.fire(0)
  assert.equal(cast.arms.blast,0)
  cast.dispose()
})

test('district doors travel at the same rate at 60 and 120 Hz, and the first load step has an effect',()=>{
  function simulate(hz){
    const o={matrix:new T.Matrix4(),rest:new T.Matrix4()}
    const world={loaded:true,things:new Map(),leaves:new Map([[0,[o]]]),t:{doors:[{x:0,z:1,turn:Math.PI*.5}]}}
    dress(world,{doors:[{f:0}]},1/hz)
    for(let i=0;i<hz/15;i++)dress(world,{doors:[{f:1}]},1/hz)
    const last=world.swing[0]
    for(const f of [.7,.53,.08,-.21,-.62,-1,0]){
      dress(world,{doors:[{f}]},1/hz)
      assert.ok(Math.abs(world.swing[0]-Math.round(f*8)/8)<=1/16)
    }
    return last
  }
  assert.ok(Math.abs(simulate(60)-simulate(120))<1e-6)
  const w=Object.assign(Object.create(DistrictWorld.prototype),{scale:1,load:0,size(){}})
  for(let i=0;i<38;i++)w.watch(1/30)
  assert.equal(w.load,1);assert.equal(w.scale,.88)
})

test('nearby allies alone fade, and crossing teams or moving away restores opacity',()=>{
  const cast=new Cast(new T.Scene(),new T.Scene(),createShared(),[],null,{rain:0})
  const self={id:'me',x:10,y:12,skin:1,team:0},other={...self,id:'mate',x:30,skin:2}
  const actor=cast.member(other,self)
  assert.ok(actor.mesh.material.opacity<.1)
  assert.equal(actor.mesh.material.opacity,actor.gun.material.opacity)
  assert.ok(actor.mesh.material.depthTest)
  other.x=95;cast.member(other,self)
  assert.equal(actor.mesh.material.opacity,1)
  other.x=25;other.team=1;cast.member(other,self)
  assert.equal(actor.mesh.material.opacity,1)
  assert.equal(actor.mesh.material.transparent,false)
  assert.equal(cast.member(self,self).mesh.material.opacity,1)
  cast.dispose()
})
