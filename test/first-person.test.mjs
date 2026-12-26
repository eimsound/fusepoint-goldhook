import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../dist/vendor/three.js'
import {Arms} from '../dist/js/fuse3d/carbine.js'
import {GUNS,GRENADES} from '../dist/js/fuse-arms.js'

const vector=()=>new T.Vector3()
const near=(a,b,d=.0001)=>assert.ok(Math.abs(a-b)<d,a+' differs from '+b)
const local=(v,o)=>v.clone().applyMatrix4(new T.Matrix4().copy(o.matrix).invert())
const finite=v=>v.toArray().every(Number.isFinite)
function rig(id='ak'){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,16/9,.02,12),a=new Arms(scene)
  const w=GUNS[id]
  const p={id:'viewer',gun:id,slot:w?.slot||4,ammo:w?.mag||1,mag:w?.mag||1,reserve:w?.reserve||0,
    reloadMax:w?.reload||0,reload:0,skin:0,air:0,vx:0,vy:0,pin:0,throwing:0}
  const tick=(n=1,{z=0,narrow=false,dt=1/60,yaw=0,pitch=0,steady=false}={})=>{
    for(let j=0;j<n;j++)a.update(p,dt,z,yaw,pitch,camera,narrow,steady)
  }
  const load=(t,n=1)=>{p.reload=(1-t)*p.reloadMax;tick(n)}
  tick()
  return {a,p,tick,load,camera,scene}
}

test('all weapons keep joint chains connected and wrist cuffs attached in both camera layouts',()=>{
  const {a,p,tick,scene}=rig()
  for(const id of [...Object.keys(GUNS),...Object.keys(GRENADES)]){
    const w=GUNS[id]
    Object.assign(p,{gun:id,slot:w?.slot||4,ammo:w?.mag||1,reloadMax:w?.reload||0,skin:(p.skin+1)%12})
    for(const narrow of [false,true]){
      tick(1,{narrow})
      for(const hand of [a.left,a.right]){
        assert.ok(hand.mesh.isSkinnedMesh)
        assert.equal(hand.mesh.skeleton.bones.length,17)
        assert.equal(hand.digits.length,5)
        assert.ok(hand.mesh.geometry.index.count/3<10000)
        assert.ok(hand.sleeve.geometry.index.count/3<5000)
        near(hand.sleeve.position.distanceTo(hand.wrist),0)
        near(hand.elbow.distanceTo(hand.wrist),.324,.004)
        assert.ok(finite(hand.elbow)&&finite(hand.quaternion))
        near(hand.quaternion.length(),1)
        for(const d of hand.digits){
          assert.equal(d.bones.length,3)
          for(let j=0;j<3;j++){
            const b=d.bones[j],end=d.bones[j+1]?.position||d.tip
            const tip=vector().set(d.lengths[j]*.001,0,0).applyMatrix4(b.matrix)
            near(tip.distanceTo(end),0)
            assert.ok(b.scale.x>.7&&b.scale.x<1.24,id+' '+d.name)
          }
        }
        hand.mesh.skeleton.update()
        const points=hand.mesh.geometry.attributes.position
        for(let i=0;i<points.count;i+=149)assert.ok(finite(hand.mesh.applyBoneTransform(i,vector().fromBufferAttribute(points,i))))
      }
    }
  }
  a.dispose();assert.equal(scene.children.length,0)
})

test('ADS stays on the optical axis while running, turning or changing elevation',()=>{
  for(const id of ['ak','glock','m4','sg','scout']){
    const {a,p,tick,camera}=rig(id)
    camera.position.set(119,3,-21);camera.rotation.set(-.17,2.6,0,'YXZ')
    camera.updateMatrixWorld()
    p.vx=133;p.vy=-25;p.air=12.7
    for(const narrow of [false,true]){
      for(const yaw of [3.13,-3.13,.83]){
        tick(1,{z:1,yaw,pitch:.31,narrow})
        const point=vector().set(.145,a.model.sight,0).applyMatrix4(a.gun.matrixWorld).project(camera)
        near(point.x,0,.002);near(point.y,0,.003)
      }
    }
    a.dispose()
  }
})

test('a lowered optic clears the right-hand target and keeps the trigger in frame throughout bolt cycling',()=>{
  const {a,p,tick,camera}=rig(),point=vector()
  for(const [w,h] of [[390,844],[844,390],[798,751],[1280,720]]){
    const options={narrow:w<h}
    camera.aspect=w/h
    camera.fov=2*Math.atan(1/Math.min(.5+Math.min(w/h,1)*1.07,1.57))*180/Math.PI
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
    for(const weapon of Object.values(GUNS)){
      if(weapon.slot!==1)continue
      p.gun=weapon.id
      tick(2,options)
      const check=cycling=>{
        // At 798x751, (560,400) on the 30 m target lies at NDC (.40,-.065).
        // Check the whole upper silhouette, including the adjustment turret.
        const v=a.body.geometry.attributes.position
        let top=-Infinity
        for(let i=0;i<v.count;i++){
          point.fromBufferAttribute(v,i).applyMatrix4(a.body.matrixWorld).project(camera)
          top=Math.max(top,point.y)
        }
        assert.ok(top<-.10,[p.gun,w,top,cycling].join(' '))
        a.right.tip(0,point).project(camera)
        assert.ok(Math.abs(point.x)<.86&&point.y>-.88,p.gun)
      }
      check(false)
      if(weapon.mode==='bolt'){
        a.fire()
        for(let i=0;i<6;i++){tick(10,options);check(true)}
      }
    }
  }
  a.dispose()
})

test('trigger pad follows the shot, the slide returns and an empty pistol stays open',()=>{
  const {a,p,tick}=rig('glock')
  const index=()=>local(a.right.tip(0,vector()),a.gun)
  const finger=index(),z=a.gun.position.z
  near(finger.x,.043)
  a.fire();tick()
  assert.ok(index().x<finger.x-.004)
  assert.ok(a.bolt.position.x<-.018&&a.gun.position.z>z+.015)
  tick(18);near(a.bolt.position.x,0)
  p.ammo=0;tick();assert.ok(a.bolt.position.x<-.02)
  a.dispose()
})

test('takeoff, airtime, landing and braking have separate, decaying poses',()=>{
  for(const hz of [30,60,120]){
    const {a,p,tick}=rig(),options={dt:1/hz,steady:true}
    const rest=a.gun.position.y
    p.vx=140;tick(hz/2,options)
    assert.ok(a.motion.run>.94)
    p.vx=0;tick(Math.ceil(hz*.08),options)
    assert.ok(a.motion.brake>.28)
    p.air=3;tick(1,options);assert.equal(a.motion.phase,'takeoff')
    for(let i=0;i<hz*.21;i++){p.air+=.45;tick(1,options)}
    assert.equal(a.motion.phase,'air')
    for(let i=0;i<hz*.13;i++){p.air-=.7;tick(1,options)}
    assert.equal(a.motion.phase,'descent')
    p.air=0;tick(1,options);assert.equal(a.motion.phase,'land')
    assert.ok(a.gun.position.y<rest-.006)
    tick(hz,options);near(a.gun.position.y,rest,.003)
    assert.equal(a.motion.phase,'ground');a.dispose()
  }
})

test('outgoing and fresh magazines share the moving palm contact before returning to the well',()=>{
  for(const id of ['ak','m4','aug','glock','awp','mp7','bizon','p90','m249']){
    const {a,p,load}=rig(id)
    p.ammo=3
    const seat=()=>{
      a.mag.updateMatrix()
      return local(local(a.left.position,a.gun),a.mag)
    }
    load(.182);const hold=seat()
    load(.285);near(seat().distanceTo(hold),0,.001)
    assert.ok(a.mag.position.length()>.039,id)
    load(.34);assert.equal(a.mag.visible,false);assert.equal(a.loose.visible,true)
    load(.403);assert.ok(!a.loose.visible&&!a.mag.visible)
    load(.514);assert.ok(a.mag.visible);near(seat().distanceTo(hold),0,.001)
    load(.623);near(a.mag.position.length(),0)
    load(.82);near(a.bolt.position.x,0)
    p.ammo=0;load(.82)
    assert.ok(a.bolt.position.x<-.025,id)
    const grip=local(a.left.tip(0,vector()),a.gun)
    const handle=vector().fromArray(a.model.handle||(GUNS[id].slot===2?[-.04,.055,-.021]:[.009,.056,-.0475]))
    handle.applyMatrix4(a.bolt.matrix)
    assert.ok(grip.distanceTo(handle)<.012,id)
    a.dispose()
  }
})

test('bolt actions lift, travel with the support hand, return and re-seat before the next shot',()=>{
  for(const id of ['awp','scout']){
    const {a,tick}=rig(id)
    a.fire();tick(33)
    assert.ok(a.bolt.rotation.x>.38&&a.bolt.position.x<-.067,id)
    const point=vector().fromArray(a.model.handle||[.009,.056,-.0475]).applyMatrix4(a.bolt.matrix)
    assert.ok(local(a.left.tip(0,vector()),a.gun).distanceTo(point)<.012)
    tick(56);near(a.bolt.position.x,0);near(a.bolt.rotation.x,0)
    a.dispose()
  }
})

test('pump and support hand travel together, while each tube loading cycle inserts a fresh shell',()=>{
  for(const id of ['nova','mag7','sawed','xm']){
    const {a,p,tick,load}=rig(id)
    const under=()=>local(a.left.position,a.gun)
    const before=under()
    a.fire();tick(16)
    const slide=a.bolt.position.x
    if(id==='xm')near(slide,0)
    else assert.ok(slide<-.068)
    near(under().x-before.x,slide,.001)
    tick(32);near(a.bolt.position.x,0)
    if(id!=='mag7'){
      p.ammo=1
      for(let j=0;j<2;j++){
        load(.3,18)
        assert.ok(a.cartridge.visible)
        const first=a.cartridge.position.clone()
        load(.69)
        assert.ok(a.cartridge.position.x>first.x+.04&&a.cartridge.position.y>first.y+.04)
        near(a.mag.position.length(),0);load(.91);assert.equal(a.cartridge.visible,false)
        p.ammo++
      }
      p.reload=0;tick(18);assert.ok(!a.cartridge.visible&&a.load.lift<.01)
    }
    a.dispose()
  }
})

test('the revolver swings out a cylinder and dual pistols cycle independently',()=>{
  const r=rig('r8');r.load(.491)
  assert.ok(r.a.mag.position.z<-.083&&r.a.loader.visible)
  r.load(.953);assert.ok(!r.a.loader.visible);near(r.a.mag.position.length(),0)
  r.a.dispose()
  const d=rig('dual'),a=d.a
  d.p.ammo=29;a.fire();d.tick()
  assert.ok(a.offhand.children[2].position.x<-.02);near(a.bolt.position.x,0)
  d.p.ammo=28;a.fire();d.tick()
  assert.ok(a.bolt.position.x<-.02);near(a.offhand.children[2].position.x,0)
  d.load(.237);assert.ok(a.mag.position.y<a.offhand.children[1].position.y-.04)
  a.dispose()
})

test('grip-fed magazines withdraw along the well before tilting clear of the little finger',()=>{
  for(const id of ['mac','mp7','mp9','glock']){
    const {a,load}=rig(id)
    load(.20);near(a.mag.rotation.z,0)
    assert.ok(a.mag.position.x<0&&a.mag.position.y<-.025)
    load(.29);assert.ok(a.mag.rotation.z>.09)
    load(.58);near(a.mag.rotation.z,0)
    a.dispose()
  }
})

test('the pin follows the hooked index and every grenade disappears on the release tick, at all strengths',()=>{
  for(const id of Object.keys(GRENADES)){
    const arcs=[]
    for(const power of ['short','medium','long']){
      const {a,p,tick}=rig(id)
      p.throwPower=power
      for(const pin of [.49,.62,.8,1,1]){
        p.pin=pin;tick()
        assert.ok(a.body.visible&&a.gun.visible)
        if(a.model.pin){
          assert.ok(a.pin.visible)
          const grasp=a.pin.position.clone().applyMatrix4(a.gun.matrix)
          assert.ok(a.left.tip(0,vector()).distanceTo(grasp)<.015,id+' '+pin)
        }
      }
      const wind=a.right.position.clone()
      p.pin=0
      for(let f=0;f<12;f++){
        p.throwing=.36-f*.03;tick(1,{dt:.03})
        assert.ok(!a.gun.visible&&!a.body.visible&&!a.pin.visible&&!a.offhand.visible)
        if(f===5)arcs.push(wind.distanceTo(a.right.position))
      }
      a.dispose()
    }
    assert.ok(arcs[2]>arcs[1]&&arcs[1]>arcs[0])
  }
})

test('device and palms stay in frame during a held throw on phones, tablets and desktop',()=>{
  const point=vector()
  for(const [w,h] of [[390,844],[844,390],[798,751],[1280,720]]){
    const {a,p,camera,tick}=rig('he')
    camera.aspect=w/h
    camera.fov=2*Math.atan(1/Math.min(.5+Math.min(w/h,1)*1.07,1.57))*180/Math.PI
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
    for(const gun of Object.keys(GRENADES))for(const power of ['short','medium','long']){
      Object.assign(p,{gun,throwPower:power})
      for(const t of [0,.24,.54,.82,1]){
        p.pin=t;tick(1,{narrow:w<h})
        for(const hand of [a.left,a.right]){
          point.copy(hand.position).project(camera)
          assert.ok(Math.abs(point.x)<.86&&Math.abs(point.y)<.8,gun+' '+w+' '+t)
        }
        const v=a.body.geometry.attributes.position
        for(let i=0;i<v.count;i+=7){
          point.fromBufferAttribute(v,i).applyMatrix4(a.body.matrixWorld).project(camera)
          assert.ok(Math.abs(point.x)<.82&&Math.abs(point.y)<.93,gun+' '+w+' '+power+' '+t)
        }
      }
    }
    a.dispose()
  }
})

test('dealing with a charge moves the index to the keypad, and switching lowers the old gun first',()=>{
  const {a,p,tick}=rig('ak')
  p.work=1;p.done=.421;tick(45)
  assert.ok(a.craft.pack.visible&&!a.gun.visible)
  assert.ok(a.right.tip(0,vector()).distanceTo(a.craft.target)<.004)
  p.work=2;tick(5);assert.ok(a.craft.tool.root.visible&&!a.craft.pack.visible)
  p.work=0;tick(24)
  p.gun='glock';p.slot=2;p.draw=.31
  tick();assert.equal(a.id,'ak')
  tick(6);assert.equal(a.id,'glock')
  const low=a.gun.position.y
  p.draw=0;tick(12)
  assert.ok(a.gun.position.y>low+.2)
  p.dead=true;tick();assert.equal(a.root.visible,false)
  a.dispose()
})

test('long weapon draws keep moving throughout the actual draw cooldown',()=>{
  for(const [gun,seconds] of [['glock',.75],['awp',.95],['cz',1.37]]){
    const {a,p,tick}=rig('ak'),w=GUNS[gun]
    Object.assign(p,{gun,slot:w.slot,mag:w.mag,ammo:w.mag,reloadMax:w.reload})
    const y=[]
    for(let i=0;i<=60*seconds;i++){
      p.draw=seconds-i/60
      tick()
      if(a.id===gun)y.push(a.gun.position.y)
    }
    const at=f=>y[Math.floor((y.length-1)*f)]
    assert.ok(at(.43)>at(.02)+.1,gun)
    assert.ok(at(.77)>at(.43)+.07,gun)
    p.draw=0;tick()
    near(a.stow,0)
    a.dispose()
  }
})
