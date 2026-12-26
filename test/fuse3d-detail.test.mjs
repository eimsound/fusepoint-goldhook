import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../dist/vendor/three.js'
import {MODELS} from '../dist/js/art/armory.js'
import {decode} from '../dist/js/kit/library.js'
import {CAST} from '../dist/js/kit/character.js'
import {GUNS,GRENADES,EQUIPMENT} from '../dist/js/fuse-arms.js'
import {EYES} from '../dist/js/fuse-terrain.js'
import {weaponModel,fitGun,iron,FieldItems} from '../dist/js/fuse3d/armory.js'
import {Operator} from '../dist/js/fuse3d/operator.js'
import {U} from '../dist/js/fuse3d/surface.js'

const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<=tol,a+' != '+b)
const matches=(a,b,tol=1e-6)=>assert.ok(a.distanceTo(b)<=tol,a.toArray()+' != '+b.toArray())
const v=(...xyz)=>new T.Vector3(...xyz)
const frame=1/60
const gun=(id,extra={})=>({x:20,y:23,angle:0,pitch:0,slot:GUNS[id]?.slot||4,gun:id,ammo:9,reloadMax:1,...extra})
function operator(skin=0){
  const scene=new T.Scene(),o=new Operator(scene,null,skin,0x75d5da)
  let time=0
  const tick=(q,n=1,pose)=>{
    for(let i=0;i<n;i++)o.update(q,frame,time+=frame,pose)
    scene.updateMatrixWorld(true)
  }
  return {scene,o,tick}
}

test('each catalog prop has its own detailed mesh, finite faces and a bounded number of draws',()=>{
  const catalog=[...Object.keys(GUNS),...Object.keys(EQUIPMENT)]
  assert.equal(catalog.length,44)
  const drawn=new Set(),palette=new Set(),a=v(),b=v(),c=v()
  let total=0,bytes=0
  for(const id of catalog){
    const m=weaponModel(id)
    assert.equal(m,weaponModel(id))
    assert.equal(m.id,id)
    const body=decode(m.body)
    assert.ok(!drawn.has(body));drawn.add(body)
    if(MODELS[id])assert.equal(body,decode(MODELS[id].body))
    let tris=0
    for(const key of ['body','mag','bolt'])if(m[key]){
      const g=decode(m[key]),ix=g.index.array,{position:p,color:t,uv}=g.attributes
      assert.equal(g.groups.length,0)
      assert.ok(g.userData.shared&&ix instanceof Uint16Array)
      bytes+=ix.byteLength
      for(const attr of Object.values(g.attributes)){
        assert.equal(attr.count,p.count)
        assert.ok(attr.array.every(Number.isFinite),id+' '+key)
        bytes+=attr.array.byteLength
      }
      for(let i=0;i<p.count;i++)palette.add(Math.round(uv.getX(i)*8))
      assert.ok(t.array.every(x=>x>=0&&x<=1))
      assert.ok(ix.every(q=>q<p.count))
      for(let j=0;j<ix.length;j+=3){
        a.fromBufferAttribute(p,ix[j]);b.fromBufferAttribute(p,ix[j+1]);c.fromBufferAttribute(p,ix[j+2])
        if(b.sub(a).cross(c.sub(a)).lengthSq()<1e-22)assert.fail(id+' degenerate '+key+' '+j)
      }
      tris+=ix.length/3
    }
    assert.ok(tris>800&&tris<15000,id+' '+tris)
    if(GUNS[id]?.slot===1||GUNS[id]?.slot===2){
      assert.ok(m.carry.userData.tris<tris*.5,id)
      assert.ok(m.handle.every(Number.isFinite))
    }
    total+=tris
  }
  assert.ok(total<340000&&bytes<12*1024*1024)
  assert.equal(palette.size,7)
  assert.equal(weaponModel('constructor'),undefined)
  assert.equal(weaponModel('absent'),undefined)
  assert.equal(Object.keys(MODELS).length,41)
})

test('extracting a magazine leaves the tube, grip and trigger guard with the right part',()=>{
  const box=id=>decode(weaponModel(id).mag).boundingBox
  assert.ok(box('mag7').max.x<0)
  assert.ok(box('tec').min.x>.06)
  for(const id of ['m249','negev']){
    assert.ok(box(id).min.x>.08,id)
    near(weaponModel(id).magX,.154)
  }
  for(const id of ['glock','usp','five','deagle','p250']){
    const bounds=box(id)
    assert.ok(bounds.min.y<-.115&&bounds.max.y>.01,id)
  }
  // No painted centre bead blocking the centre of the rear notch.
  for(const id of ['glock','usp','p250']){
    const m=weaponModel(id)
    for(const part of [m.body,m.bolt]){
      const p=decode(part).attributes.position
      for(let i=0;i<p.count;i++)if(p.getX(i)<-.035&&p.getY(i)>.071)
        assert.ok(Math.abs(p.getZ(i))>.004,id)
    }
  }
})

test('distinct utility silhouettes each use one removable ring, with or without a supplied pin mesh',()=>{
  const material=iron(),[body,mag,bolt,pin]=Array.from({length:4},()=>new T.Mesh(undefined,material))
  const profiles=new Set()
  for(const id of Object.keys(GRENADES)){
    const m=weaponModel(id)
    fitGun(m,body,mag,bolt)
    assert.equal(body.children.filter(x=>x.visible).length,1)
    const fixed=body.children[0]
    const part=body.geometry.boundingBox.getSize(v())
    profiles.add([part.x,part.y,part.z].map(x=>Math.round(x*1000)).join(','))
    fitGun(m,body,mag,bolt,pin)
    assert.ok(!fixed.visible&&!mag.visible&&!bolt.visible&&pin.visible)
    matches(pin.position,v(...m.pin))
    assert.equal(pin.geometry,fixed.geometry)
    assert.equal(body.children.length,1)
  }
  assert.equal(profiles.size,5)
  fitGun(weaponModel('ak'),body,mag,bolt,pin)
  assert.ok(!pin.visible&&mag.visible&&bolt.visible)
  assert.ok(body.children.every(x=>!x.visible))
  fitGun(undefined,body,mag,bolt,pin)
  assert.ok(mag.visible&&bolt.visible&&!pin.visible)
  material.dispose()
})

test('airborne smoke devices, live cover and an inexpensive field drop never share the wrong pool',()=>{
  const scene=new T.Scene(),items=new FieldItems(scene,true)
  const smoke={kind:'smoke',x:10,y:20,z:34,elev:6,radius:51}
  items.update({grenades:[smoke],clouds:[smoke],loot:[{x:7,y:1,elev:0,gun:{id:'awp'}}]},.1)
  const flying=items.pools.get('smoke').nodes[0],cover=items.pools.get('cloud').nodes[0]
  const loot=items.pools.get('awp').nodes[0]
  assert.equal(flying.children.length,1)
  assert.equal(flying.children[0].geometry,decode(weaponModel('smoke').body))
  assert.equal(cover.children[0].geometry,items.volume)
  assert.equal(cover.children[0].material,items.smoke)
  near(cover.position.y,(smoke.elev+EYES)*U);near(cover.scale.x,smoke.radius*U)
  assert.equal(loot.children.length,1)
  assert.equal(loot.children[0].geometry,weaponModel('awp').carry)
  items.update({clouds:[smoke]},.2)
  assert.ok(!flying.visible&&!loot.visible&&cover.visible)
  items.update({},.3);assert.ok(!cover.visible)
  items.dispose()
  assert.equal(scene.children.length,0)
})

function hand(o,side){
  const h=o.hero,b=h.bones
  if(!['naiwa','dou'].includes(h.cast.id))return o.root.worldToLocal(b['hand'+side].getWorldPosition(v()))
  const sign=side==='R'?1:-1,frog=h.cast.id==='naiwa',joint=b[(frog?'hug':'arm')+side]
  const tip=frog?v(.446,.178,sign*.195):v(.362,.023,sign*.186)
  return o.root.worldToLocal(tip.sub(joint.userData.rest).applyMatrix4(joint.matrixWorld))
}

test('all cast members reach the grip and support hand without skewing the standing or crouched aim',()=>{
  for(const [skin,person] of CAST.entries()){
    const {o,tick,scene}=operator(skin)
    const q=gun('m4')
    tick(q,16)
    matches(hand(o,'R'),o.motion.right,.008)
    matches(hand(o,'L'),o.motion.left,.04)
    for(const pitch of [-.49,.32])for(const crouch of [0,1]){
      const angle=.74
      tick({...q,pitch,angle,crouch},2)
      const direction=v(1,0,0).transformDirection(o.gun.matrixWorld)
      const target=v(Math.cos(angle)*Math.cos(pitch),Math.sin(pitch),Math.sin(angle)*Math.cos(pitch))
      assert.ok(direction.dot(target)>.9999,person.id)
      matches(o.muzzle,v(...o.model.tip).applyMatrix4(o.gun.matrixWorld))
    }
    o.dispose();assert.equal(scene.children.length,0)
  }
})

test('equipment follows the loadout, armour and local reflection mask, and disposes the one material once',()=>{
  const {o,tick}=operator()
  const guns={1:{id:'awp'},2:{id:'usp'}},q=gun('usp',{armor:80,helmet:true,kit:true,guns})
  o.mesh.layers.set(4);o.mesh.layers.enable(2)
  const mask=o.mesh.layers.mask,h=o.harness
  tick(q)
  assert.ok(h.vest.visible&&h.kit.visible&&h.helmet.visible&&h.primary.visible&&!h.sidearm.visible)
  assert.equal(h.primary.geometry,weaponModel('awp').carry)
  for(const child of [...h.pieces,o.gun,o.bolt,o.mag,o.pin])assert.equal(child.layers.mask,mask)
  tick(gun('awp',{guns}))
  assert.ok(!h.vest.visible&&!h.kit.visible&&!h.helmet.visible&&!h.primary.visible&&h.sidearm.visible)
  assert.equal(h.sidearm.geometry,weaponModel('usp').carry)
  tick(gun('awp',{guns,work:1}),10)
  assert.ok(o.cargo.visible&&!o.gun.visible)
  tick(gun('awp',{guns}),12,{cheer:1})
  assert.ok(!o.cargo.visible&&!o.gun.visible)
  let disposed=0
  o.gun.material.addEventListener('dispose',()=>disposed++)
  o.dispose();assert.equal(disposed,1)
})

test('distant light-quality operators reuse GPU buffers without reducing near or shop geometry',()=>{
  const scene=new T.Scene(),o=new Operator(scene,null,0,0x75d5da,true)
  const camera=new T.PerspectiveCamera()
  o.update(gun('awp'),frame,0)
  scene.updateMatrixWorld(true)
  const g=o.gun.geometry,shop=decode(weaponModel('awp').body)
  assert.notEqual(g,shop)
  assert.equal(g.index,shop.index)
  assert.equal(g.attributes.position,shop.attributes.position)
  const view=x=>{
    camera.position.x=x;camera.updateMatrixWorld()
    o.gun.onBeforeRender(null,scene,camera,g)
  }
  view(15)
  assert.ok(g.drawRange.count<g.index.count*.55)
  assert.equal(shop.drawRange.count,Infinity)
  view(1)
  assert.equal(g.drawRange.count,Infinity)
  o.dispose()
})

test('pin pull, power-dependent wind-up and release are distinct with no second grenade in a hand',()=>{
  for(const i of [0,10,11]){
    const {o,tick}=operator(i)
    for(const id of Object.keys(GRENADES)){
      const q=gun(id)
      tick(q)
      assert.ok(o.pin.visible&&o.gun.visible)
      matches(o.pin.position,v(...o.model.pin))
      tick({...q,pin:.58})
      assert.ok(o.pin.position.z<-.02)
      tick({...q,pin:1,throwPower:'short'})
      assert.ok(!o.pin.visible&&o.gun.visible)
      const low=o.motion.right.y
      tick({...q,pin:1,throwPower:'long'})
      assert.ok(o.motion.right.y-low>.25)
      const launch=o.motion.right.clone()
      for(const throwing of [.36,.26,.17,.01]){
        tick({...q,pin:0,throwing,throwPower:'long'})
        assert.ok(!o.gun.visible&&!o.pin.visible&&!o.second.visible)
        if(throwing===.26)assert.ok(o.motion.right.x>launch.x+.14)
      }
      tick(gun('usp'))
      assert.ok(o.gun.visible&&!o.pin.visible&&o.mag.visible)
    }
    o.dispose()
  }
})

test('box, top, drum, cylinder, tube and twin reloads move their own parts along separate paths',()=>{
  const {o,tick}=operator()
  for(const id of ['m4','tec','mag7','m249','p90','bizon','r8','nova','dual']){
    const q=gun(id)
    tick({...q,reload:id==='dual'?.84:.74})
    if(id==='p90')assert.ok(o.mag.position.y>.06)
    else if(id==='bizon')assert.ok(o.mag.position.x>.04)
    else if(id==='nova'){
      near(o.mag.position.length(),0)
      assert.ok(o.harness.shell.visible)
    }else if(id==='r8')assert.ok(o.mag.position.z<-.07)
    else assert.ok(o.mag.position.y<-.05,id)
    tick({...q,reload:.61})
    if(!['r8','nova','dual'].includes(id))assert.ok(!o.mag.visible,id)
    if(id==='dual'){
      tick({...q,reload:.37})
      assert.ok(o.second.children[0].position.y<-.06)
      near(o.mag.position.length(),0)
    }
    if(id==='r8')assert.ok(o.mag.rotation.x>.5)
    tick({...q,reload:.18})
    if(!['nova','dual'].includes(id))assert.ok(o.bolt.position.x<-.035)
    tick(q)
    assert.ok(o.mag.visible&&!o.harness.shell.visible)
    near(o.mag.position.length(),0);near(o.bolt.position.length(),0)
  }
  o.dispose()
})

test('an alternating muzzle, a delayed pump and a blade swing follow the fire event',()=>{
  const {o,tick}=operator()
  for(const ammo of [8,7]){
    o.fire();tick(gun('dual',{ammo}))
    const fired=ammo%2?o.second:o.gun
    matches(o.muzzle,v(...o.model.tip).applyMatrix4(fired.matrixWorld))
    assert.ok((ammo%2?o.second.children[1]:o.bolt).position.x<0)
  }
  tick(gun('nova'),60);o.fire();tick(gun('nova'),15)
  assert.ok(o.bolt.position.x<-.058);near(o.mag.position.length(),0)
  tick(gun('knife'),30)
  const rest=o.motion.right.clone()
  o.fire();tick(gun('knife'),6)
  assert.ok(o.motion.right.distanceTo(rest)>.2)
  o.dispose()
})

test('a jump preserves the simulated feet plane, bends the legs and lands once before settling',()=>{
  for(const skin of [0,10,11]){
    const {o,tick}=operator(skin),q=gun('ak',{elev:3})
    tick(q,25)
    const shin=o.hero.bones.shinL.rotation.z
    for(const air of [2,6,10,14,16]){
      tick({...q,air})
      near(o.root.position.y,(3+air)*U)
      assert.ok(o.motion.flight&&o.hero.wasAir)
    }
    assert.ok(o.hero.bones.shinL.rotation.z<shin-.25)
    tick({...q,air:9});tick({...q,air:3});tick(q)
    assert.ok(o.motion.landing>.3&&!o.hero.wasAir)
    near(o.root.position.y,.15)
    tick(q,28)
    assert.ok(o.motion.landing<.01)
    o.fall(1);tick(q,106);assert.ok(!o.root.visible)
    o.rise();tick(q)
    assert.ok(o.root.visible)
    o.dispose()
  }
})

test('normal graphics keep the full weapon to ten metres and preserve the shared close-up',()=>{
  const scene=new T.Scene(),o=new Operator(scene,null,0,0x75d5da,false,true)
  const camera=new T.PerspectiveCamera()
  o.update(gun('awp'),frame,0);scene.updateMatrixWorld(true)
  const g=o.gun.geometry,shop=decode(weaponModel('awp').body)
  for(const distance of [8,16,7]){
    camera.position.setFromMatrixPosition(o.gun.matrixWorld);camera.position.x+=distance
    camera.updateMatrixWorld();o.gun.onBeforeRender(null,scene,camera,g)
    assert.equal(g.drawRange.count,distance>10?g.userData.outlineCount:Infinity)
    assert.equal(shop.drawRange.count,Infinity)
  }
  o.dispose()
})
