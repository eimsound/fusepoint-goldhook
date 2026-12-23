import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from '../dist/vendor/three.js'
import {Cast,EYE,aimCamera,focal,settle} from '../dist/js/fuse-gl.js'
import {crew} from '../dist/js/fuse3d/backdrop.js'
import {U,createShared} from '../dist/js/fuse3d/surface.js'
import {yard,lamps} from '../dist/js/fuse3d/yard.js'
import {operatorGeometry,freeOperators,Operator} from '../dist/js/fuse3d/operator.js'
import {surfaceAt,groundLevel} from '../dist/js/fuse3d/effects.js'
import {createGame,snapshot,step} from '../dist/js/sim.js'
import {aimTarget} from '../dist/js/fuse.js'
import {WALLS,SITES,W,H,raycast,MAPS} from '../dist/js/fuse-map.js'

const finite=a=>{for(const v of a)if(!Number.isFinite(v))return false;return true}
const roster=()=>Array.from({length:10},(_,i)=>({id:'p'+i,name:'测试'+i,bot:true,skin:i}))
const matrix=q=>({x:q.x,y:q.y,angle:0,vx:0,vy:0,...q})
function solid(name,g){
  const p=g.attributes.position,n=g.attributes.normal
  assert.ok(p.count>100,name);assert.ok(finite(p.array)&&finite(n.array),name)
  let flat=0;for(let i=0;i<n.count;i++)if(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)>2e-2)flat++
  assert.equal(flat,0,name+' has broken normals')
  if(g.index){let top=0;for(const i of g.index.array)top=Math.max(top,i);assert.ok(top<p.count,name)}
}
// Visits every triangle as three points.
function triangles(g,visit){
  const p=g.attributes.position,at=g.index?g.index.array:null,n=at?at.length:p.count,v=[0,1,2].map(()=>new THREE.Vector3())
  for(let i=0;i<n;i+=3){for(let k=0;k<3;k++)v[k].fromBufferAttribute(p,at?at[i+k]:i+k);visit(v)}
}

test('Harbour and operator geometry is finite with unit normals on every tier',()=>{
  for(const lean of [false,true]){
    const y=yard(lean);for(const k of ['shell','decals','low'])solid(k+(lean?' lean':''),y[k].geometry())
    const count=y.shell.geometry().index.count/3;assert.ok(count<(lean?90000:160000),'yard uses '+count+' triangles')
  }
  for(let i=0;i<10;i++){for(const lean of [false,true]){const g=operatorGeometry(i,lean);solid('operator '+i,g);assert.ok(g.index.count/3<(lean?6500:12500))}}
})

test('What you see in the yard is what stops a bullet',()=>{
  const g=yard(false).shell.geometry(),head=2,ray=new THREE.Ray(),hit=new THREE.Vector3(),list=[]
  triangles(g,v=>{
    if(Math.min(v[0].y,v[1].y,v[2].y)>head)return
    const lo=v[0].clone().min(v[1]).min(v[2]),up=v[0].clone().max(v[1]).max(v[2])
    list.push({t:v.map(q=>q.clone()),lo,up})
  })
  // Nothing solid may stand in the open below head height, apart from thin trim against a wall.
  const near=(x,z)=>WALLS.some(w=>x>w.x*U-.3&&x<(w.x+w.w)*U+.3&&z>w.y*U-.3&&z<(w.y+w.h)*U+.3)
  const loose=list.filter(({lo,up})=>{const x=(lo.x+up.x)/2,z=(lo.z+up.z)/2;return up.y>.16&&x>.45&&x<W*U-.45&&z>.45&&z<H*U-.45&&!near(x,z)})
  assert.equal(loose.length,0,'visible obstacle in the open at '+JSON.stringify(loose[0]?.lo))
  // Rays at chest height must meet steel where the simulation says so.
  let checked=0
  for(const wall of WALLS)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])for(const f of [.23,.47,.81]){
    const from={x:dx?wall.x+wall.w/2-dx*(wall.w/2+34):wall.x+wall.w*f,y:dy?wall.y+wall.h/2-dy*(wall.h/2+34):wall.y+wall.h*f}
    if(from.x<2||from.x>W-2||from.y<2||from.y>H-2)continue
    // Bulwarks may share a face. There is no open ground to look from there.
    if(WALLS.some(w=>w!==wall&&from.x>=w.x&&from.x<=w.x+w.w&&from.y>=w.y&&from.y<=w.y+w.h))continue
    const far=raycast(from.x,from.y,dx,dy);const want=typeof far==='number'?far:far.distance??far.d??far.t
    if(!(want<36))continue
    ray.origin.set(from.x*U,1.2,from.y*U);ray.direction.set(dx,0,dy);let best=Infinity
    for(const {t,lo,up} of list){
      if(up.y<1.2||lo.y>1.2||(dx?lo.z>ray.origin.z||up.z<ray.origin.z:lo.x>ray.origin.x||up.x<ray.origin.x))continue
      for(const o of [t,[t[0],t[2],t[1]]])if(ray.intersectTriangle(o[0],o[1],o[2],true,hit))best=Math.min(best,hit.distanceTo(ray.origin))
    }
    assert.ok(Math.abs(best-want*U)<.32,`wall ${WALLS.indexOf(wall)} (${dx},${dy},${f}) drawn at ${best.toFixed(2)} m, solid at ${(want*U).toFixed(2)} m`);checked++
  }
  assert.ok(checked>90,'only '+checked+' rays')
})

test('Operators fill their hit box and wear their head at headshot height',()=>{
  const scene=new THREE.Scene(),shared=createShared()
  for(let skin=0;skin<10;skin++){
    const o=new Operator(scene,shared,skin,'#2fd4cc');for(let i=0;i<40;i++)o.update(matrix({x:100,y:100}),1/60,i/60)
    scene.updateMatrixWorld(true);o.mesh.skeleton.update()
    const g=o.mesh.geometry.attributes.position,v=new THREE.Vector3();let top=0,wide=0,low=9,face=0
    for(let i=0;i<g.count;i++){
      v.fromBufferAttribute(g,i);o.mesh.applyBoneTransform(i,v);v.applyMatrix4(o.root.matrix)
      top=Math.max(top,v.y);low=Math.min(low,v.y);if(v.y>.2&&v.y<1.5)wide=Math.max(wide,Math.abs(v.z-5));if(v.y>1.66&&v.y<2.1)face++
    }
    assert.ok(low>-.05&&low<.08,'feet of '+skin+' at '+low);assert.ok(top>1.95&&top<2.75,'height of '+skin+' is '+top)
    assert.ok(wide<.9,'width of '+skin+' is '+wide);assert.ok(face>150,'head of '+skin+' is not at 1.66 m');o.dispose()
  }
  freeOperators()
})

test('The centre of the picture is exactly where the simulation shoots',()=>{
  const game=createGame(roster(),{modes:['fuse'],seed:12});for(let i=0;i<900&&game.phase!=='play';i++)step(game,{},1/30)
  const s=game,[p]=s.players,q=s.players.find(o=>o.team!==p.team),camera=new THREE.PerspectiveCamera(),spot=new THREE.Vector3()
  for(const o of s.players)if(o!==p&&o!==q)o.dead=1
  Object.assign(p,{x:300,y:360,dead:0});Object.assign(q,{x:340,y:500,dead:0,inv:0})
  for(const [w,h] of [[1280,720],[390,844],[844,390]])for(const z of [6,20,30,39]){
    const a=Math.atan2(q.y-p.y,q.x-p.x),b=Math.atan2(z-EYE,Math.hypot(q.x-p.x,q.y-p.y))
    aimCamera(camera,p,a,b,focal(0,w,h,false),w/h);spot.set(q.x*U,z*U,q.y*U).project(camera)
    assert.ok(Math.abs(spot.x)<1e-5&&Math.abs(spot.y)<1e-5,`${w}x${h} off by ${spot.x}, ${spot.y}`)
    assert.ok(aimTarget(s,p,a,b),'centre misses at height '+z)
  }
  // Just above the hat and well beside the shoulder there is nothing to hit.
  const a=Math.atan2(q.y-p.y,q.x-p.x);assert.ok(!aimTarget(s,p,a,.35));assert.ok(!aimTarget(s,p,a+.3,0))
})

test('A full match animates through death, respawn, objectives and frame drops without bad numbers',()=>{
  const shared=createShared(),scene=new THREE.Scene(),gun=new THREE.Scene(),cast=new Cast(scene,gun,shared,lamps(),null,{rain:.3})
  const game=createGame(roster(),{modes:['fuse'],seed:993}),camera=new THREE.PerspectiveCamera(),right=new THREE.Vector3(),up=new THREE.Vector3(),muzzle=new THREE.Vector3()
  const plant=[new THREE.Vector4(),new THREE.Vector4()],ground={u:{uPlant:{value:plant}}},prev=new Map();let frames=0,shots=0,falls=0,lit=0,busy=0,was=false
  while(game.phase!=='result'&&frames<12000){
    const dt=[1/60,.04,.001,.18][frames++%4];if(frames%2)step(game,{},.05)
    // During the card screen everyone else arrives without a position or an aim.
    const s=snapshot(game,'p0');if(s.phase==='result')break
    const players=s.players.map(q=>settle(prev,q,'p0',dt)),p=players[0],[w,h]=frames%600<300?[1280,720]:[390,844],a=p.angle||0
    aimCamera(camera,p,a,p.pitch||0,focal(frames%90<30?1:0,w,h,p.dashing>0),w/h);cast.arms.update(p,dt,frames%90<30?1:0,a,p.pitch||0,camera,w<h)
    right.setFromMatrixColumn(camera.matrixWorld,0);up.setFromMatrixColumn(camera.matrixWorld,1);muzzle.copy(cast.arms.muzzle)
    cast.update(s,players,p,dt,{camera,muzzle,right,up,ground})
    const f=cast.fx.sprites,n=f.n*4;busy=Math.max(busy,f.n);shots+=s.events.filter(e=>e.type==='fire').length;falls+=p.dead&&!was?1:0;was=!!p.dead;lit+=cast.charge.root.visible?1:0
    assert.ok(finite(muzzle.toArray())&&finite(shared.uBlast.value.toArray())&&finite(shared.uAlarm.value.toArray())&&finite(plant.flatMap(v=>v.toArray())),'light at frame '+frames)
    assert.ok(finite(f.a.subarray(0,n))&&finite(f.b.subarray(0,n))&&finite(f.c.subarray(0,n)),'particles at frame '+frames)
    for(const o of cast.crew.values())assert.ok(finite(o.muzzle.toArray())&&o.m.every(m=>finite(m.elements)),'pose at frame '+frames+' bone '+o.m.findIndex(m=>!finite(m.elements))+' '+o.muzzle.toArray())
    if(p.dead)assert.equal(cast.arms.root.visible,false)
  }
  assert.equal(game.phase,'result');assert.ok(shots>100&&falls>0&&lit>0);assert.ok(busy<1400,'particle pool overflowed');assert.equal(cast.crew.size,10)
  cast.dispose();assert.equal(cast.crew.size,0)
})

test('Impacts pick the wall that was hit and the menu crew stays on its pad',()=>{
  for(const w of WALLS){
    assert.deepEqual(surfaceAt(w.x*U-.01,1.2,(w.y+w.h/2)*U),[-1,0,0]);if(w.y+w.h<H)assert.deepEqual(surfaceAt((w.x+w.w/2)*U,1.2,(w.y+w.h)*U+.01),[0,0,1])
  }
  assert.deepEqual(surfaceAt(20,.01,18),[0,1,0])
  assert.equal(groundLevel(20,3,18,'deck'),0)
  // Imported districts sit well above zero, and effects must land on their floors.
  for(const [id,map] of Object.entries(MAPS).filter(([,map])=>map.imported))for(const z of map.walls.sites)
    assert.ok(Math.abs(groundLevel(z.x*.05,z.elev*.05+.6,z.y*.05,id)-z.elev*.05)<.05,id+' '+z.name)
  for(let t=0;t<15;t+=.25){const list=crew(t);assert.equal(list.length,8);for(const p of list)assert.ok(finite([p.x,p.y,p.vx,p.vy,p.angle])&&Math.hypot(p.x-SITES[1].x,p.y-SITES[1].y)<110)}
})
