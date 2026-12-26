import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,OrthographicCamera,PerspectiveCamera,Plane,Raycaster,Vector2,Vector3} from '../../dist/vendor/three.js'
import {release} from '../../dist/js/kit/engine.js'
import {GATHER} from '../../dist/js/gather/cards.js'
import {SETS} from '../../dist/js/gather/direction.js'
import {Props} from '../../dist/js/gather/views/workshop.js'
import {scenery} from '../../dist/js/gather/views/village.js'
import {windows} from '../../dist/js/gather/views/decisions.js'
import {mistAt} from '../../dist/js/gather/views/haze.js'
import {breaker} from '../../dist/js/gather/views/breaker.js'
import {Marks} from '../../dist/js/gather/views/marks.js'
import {cast} from '../../dist/js/gather/views/performers.js'
import {surface} from '../../dist/js/gather/views/surface.js'
import {framing,layout,moveCamera} from '../../dist/js/gather/views/camera.js'
import {Overlay} from '../../dist/js/gather/views/overlay.js'
import {shadowCloth} from '../../dist/js/gather/views/cloth.js'
import {stencil,comparePapers,WIDTH,HEIGHT} from '../../dist/js/gather/stencil.js'
import {game,snap,near} from './helpers.mjs'

test('freezing every set preserves its real geometry, transforms and instance count',()=>{
  for(const mode of GATHER){
    const root=new Group(),back=new Props(root)
    scenery(mode,back)
    const placed=back.root.children.map(o=>{o.updateMatrix();return [o.geometry,o.matrix.elements]})
    back.freeze(SETS[mode].sky)
    let count=0
    for(const batch of back.root.children){
      assert.ok(batch.isInstancedMesh,mode)
      assert.ok(!batch.matrixAutoUpdate&&batch.geometry.userData.shared,mode)
      const expected=placed.filter(([g])=>g===batch.geometry)
      assert.equal(batch.count,expected.length,mode)
      for(let i=0;i<batch.count;i++){
        const transform=batch.instanceMatrix.array.subarray(i*16,i*16+16)
        assert.deepEqual(transform,Float32Array.from(expected[i][1]),mode)
      }
      count+=batch.count
    }
    assert.equal(count,placed.length,mode)
    release(root)
  }
})

test('contacts face the camera from above and skip the same prop carried aloft',()=>{
  const root=new Group(),props=new Props(root,SETS.couplet.mood.sunAt)
  props.begin();props.xScale=.71
  props.put('letter',2,.01,1)
  props.put('letter',2,1.23,1)
  props.end()
  const {geometry:g,center,axes}=props.contacts
  assert.equal(g.instanceCount,1)
  near(axes.getX(0),.83*.71)
  assert.ok(Math.abs(center.getX(0)-2*.71)<.2)
  const [a,b,c]=Array.from(g.index.array.slice(0,3),i=>{
    const u=g.attributes.position.getX(i),v=g.attributes.position.getY(i)
    return new Vector3(u*axes.getX(0)+v*axes.getZ(0),0,u*axes.getY(0)+v*axes.getW(0))
  })
  assert.ok(b.sub(a).cross(c.sub(a)).y>0)
  props.begin();props.end()
  assert.equal(props.contacts.mesh.visible,false)
  release(root)
})

test('30 Hz snapshots produce uninterrupted 120 Hz travel and reset transformed poses',()=>{
  const s=snap(game('album',2),0),p=s.players[0]
  const v={s,p,actors:new Map(),config:SETS.album,layout:{x:1,size:1},root:new Group()}
  const dt=1/120
  for(let frame=0;frame<120;frame++){
    const tick=Math.floor(frame/4)
    s.t=tick/30;p.x=tick*.2;p.vx=6;p.z=0;p.vz=0
    v.lag=(frame%4)*dt
    cast(v,dt)
    const q=v.actors.get(p.id).at
    near(q.x,6*frame*dt);assert.equal(q.floor,undefined);assert.equal(q.hide,false)
    q.x=33;q.floor=2;q.hide=true
  }
  s.players[1].hidden=true
  cast(v,dt)
  assert.equal(v.actors.size,1)
  v.cut=true;p.x=-4;v.lag=0;cast(v,dt)
  near(v.actors.get(p.id).at.x,-4)
  for(const h of v.actors.values())h.dispose()
})

test('the paper screen preserves each referee cell, all overlap edges and the hint deadline',()=>{
  const root=new Group(),land={},v={root,land}
  for(const n of [2,5,10])for(let part=1;part<=3;part++){
    const art=stencil(part,n)
    const players=art.parts.map((q,i)=>({...q.home,i}))
    const f={rotation:art.parts.map(q=>q.angle),flip:art.parts.map(q=>q.flip)}
    v.s={players,field:f,part,time:18.999}
    v.p=players.at(-1);v.f=f
    // Force overlap and an edge cut, with no new drawing rules.
    players[0].x=players[1].x;players[0].z=players[1].z
    v.p.x=7.76
    const mask=new Uint16Array(WIDTH*HEIGHT),bit=1<<v.p.i
    comparePapers(v.s,mask)
    shadowCloth(v)
    const {map,data,uniforms}=land.cloth
    assert.equal(data.byteLength,WIDTH*HEIGHT*4)
    assert.equal(uniforms.hints.value,false)
    for(let i=0;i<mask.length;i++){
      const req=art.target[i],mine=mask[i]&bit
      const expected=mask[i]?(req?(mine?5:4):6):req?(req===n?3:2):art.back[i]
      assert.equal(data[4*i],expected)
      const edges=[i%WIDTH?mask[i-1]:0,mask[i-WIDTH],(i+1)%WIDTH?mask[i+1]:0,mask[i+WIDTH]]
      const flags=edges.reduce((sum,m,j)=>sum+((m&bit)!==mine?1<<j:0),0)
      assert.equal(data[4*i+1],flags)
    }
    const old=map.version
    v.s.time=19;shadowCloth(v)
    assert.equal(uniforms.hints.value,true)
    assert.equal(map.version,old)
    v.p.x=0;shadowCloth(v)
    assert.equal(map.version,old+1)
  }
  assert.equal(root.children.filter(q=>q.name==='Village / shadow screen').length,1)
  let released=0
  land.cloth.map.addEventListener('dispose',()=>released++)
  release(root)
  assert.equal(released,1)
})

test('screen labels reuse static pixels, protect the ball and clear once when the phase ends',()=>{
  let measures=0,clears=0,text=0,y=0
  const c=new Proxy({
    measureText(){measures++;return {width:16}},clearRect(){clears++},fillText(){text++},translate(x,ty){y=ty}
  },{get:(target,k)=>target[k]??(()=>{})})
  const camera=new OrthographicCamera(-8,8,6,-6,.5,120)
  camera.position.z=10;camera.updateMatrixWorld()
  const hud=new Overlay({getContext:()=>c},{w:800,h:600,camera})
  const v={actors:new Map(),p:{id:1},s:{phase:'play'}}
  const origin={x:0,y:0,z:0}
  function draw(ball=false){
    hud.begin(false)
    if(ball)hud.reserve(origin,.42)
    hud.label(origin,'我',{priority:10,leader:false})
    hud.draw(v)
  }
  draw();draw()
  assert.equal(clears,1);assert.equal(text,1);assert.equal(measures,1)
  assert.equal(y,300)
  draw(true)
  assert.notEqual(y,300);assert.equal(text,2)
  hud.clear();hud.clear()
  assert.equal(clears,3)
  draw();assert.equal(text,3)
})

test('a narrow camera drops distant scenery, restores every colour and avoids redundant uploads',()=>{
  const root=new Group(),back=new Props(root)
  scenery('snowball',back);back.freeze('frost')
  const camera=new OrthographicCamera(-9,9,6,-6,.5,70)
  camera.position.set(0,22,9);camera.lookAt(0,0,9);camera.updateMatrixWorld()
  back.root.scale.x=.76
  back.cull(camera)
  const row=back.clusters.find(q=>q.batch.name.endsWith('t/pine'))
  assert.ok(row.batch.count>0&&row.batch.count<row.bounds.length)
  const uploaded=row.batch.instanceMatrix.version
  back.cull(camera)
  assert.equal(row.batch.instanceMatrix.version,uploaded)
  camera.position.x=120;camera.updateMatrixWorld()
  back.cull(camera)
  assert.equal(row.batch.visible,false)
  camera.position.x=0;camera.zoom=.1;camera.updateProjectionMatrix();camera.updateMatrixWorld()
  back.cull(camera)
  assert.equal(row.batch.visible,true)
  assert.equal(row.batch.count,row.bounds.length)
  assert.deepEqual(row.batch.instanceMatrix.array,row.matrices)
  assert.deepEqual(row.batch.instanceColor.array,row.colors)
  release(root)
})

test('the chase lens closes on a packed dragon scrum and releases at a full spread',()=>{
  const s=snap(game('dragon',10),0),p=s.players[0]
  for(const a of s.players){a.x=a.i%5;a.z=a.team*2}
  for(const aspect of [390/844,1,16/9]){
    const packed=framing(s,p,aspect)
    s.players[9].x=-9.5;s.players[9].z=6
    const open=framing(s,p,aspect)
    assert.ok(open.span>packed.span*1.12)
    assert.ok(packed.tilt>open.tilt)
    s.players[9].x=4;s.players[9].z=2
  }
})

test('a portrait ferry sees river under the full far edge, including when crouched in the bow',()=>{
  const s=snap(game('boat',10),0),p=s.players[0],config=SETS.boat
  const camera=new PerspectiveCamera(),stage={camera,mood:config.mood,scene:{fog:{}},focus:new Vector3()}
  const {mesh}=surface('boat',stage)
  mesh.updateMatrixWorld();mesh.geometry.computeBoundingBox()
  const ray=new Raycaster(),water=new Plane(new Vector3(0,1,0),-mesh.position.y)
  for(const aspect of [320/740,390/844,412/915,768/1024]){
    camera.aspect=aspect
    const size=layout(s,p,aspect)
    for(const z of [-3.45,0,3.46]){
      p.z=z
      const v={s,p,stage,layout:size,tall:true,snap:true,at:()=>({...p,size:config.size*size.size,y:0}),
        arm:new Vector3(),look:new Vector3(),to:new Vector3()}
      moveCamera(v,1/120)
      for(const x of [-1,0,1]){
        ray.setFromCamera(new Vector2(x,1),camera)
        const point=ray.ray.intersectPlane(water,new Vector3())
        assert.ok(point)
        const local=mesh.worldToLocal(point)
        assert.ok(Math.abs(local.x)<mesh.geometry.boundingBox.max.x)
        assert.ok(Math.abs(local.z)<mesh.geometry.boundingBox.max.z)
      }
    }
  }
  release(mesh)
})

test('the hazard reuses one crest on both banks and disappears when the gate advances',()=>{
  const v={land:{},root:new Group(),t:2}
  breaker(v,0,5)
  const mesh=v.land.breaker
  assert.equal(mesh.visible,false)
  breaker(v,1,3.52)
  assert.equal(mesh.visible,true)
  assert.equal(mesh.material.uniforms.rise.value,0)
  breaker(v,1,.15)
  assert.equal(mesh.material.uniforms.rise.value,1)
  const x=mesh.position.x
  breaker(v,-1,.15)
  assert.equal(mesh.position.x,-x)
  assert.equal(mesh.scale.x,-1)
  breaker(v,-1,-.39)
  assert.ok(mesh.material.uniforms.rise.value<.5)
  breaker(v,0,10)
  assert.equal(mesh.visible,false)
  assert.equal(v.root.children.length,1)
  release(v.root)
})

test('local heading marks keep the identity tab separate from ordinary progress and team shapes',()=>{
  const root=new Group(),marks=new Marks(root)
  marks.begin()
  const p={x:2,z:1}
  marks.put(p,1,'#88ead6',{self:true,heading:Math.PI/2})
  marks.put(p,1,'#88ead6',{self:true})
  marks.put(p,1,'#ffe798',{progress:.37,dash:4,rect:true})
  marks.end()
  assert.equal(marks.mesh.count,3)
  assert.equal(marks.shape.getX(0),-2)
  near(marks.shape.getZ(0),0);near(marks.shape.getW(0),-1)
  assert.equal(marks.shape.getX(1),-1)
  assert.equal(marks.shape.getX(2),1)
  near(marks.shape.getZ(2),.37);near(marks.shape.getW(2),4)
  release(root)
})

test('an empty tower stays dark and a matched public quota changes the lamp without stacked light cards',()=>{
  const s=snap(game('windows',10),0),p=s.players[0],f=s.field
  const noop=()=>{},world=[],cards=[]
  const v={s,p,f,t:1,layout:{x:1},cache:{},stage:{quality:'high'},cues:{disc:noop,arrow:noop,impact:noop},
    prop:(...args)=>world.push(args),glow:(...args)=>cards.push(args),pad:noop,tag:noop}
  function render(){
    const points=s.players.map(q=>({...q}))
    v.at=q=>points[q.i]
    world.length=cards.length=0
    windows(v)
    const panes=world.filter(([id])=>id==='towerLight').map(q=>q[6])
    assert.deepEqual(panes,world.filter(([id])=>id==='lampTower').map(q=>q[6]))
    return panes
  }
  assert.deepEqual(render(),['#000000','#000000','#000000'])
  assert.equal(cards.length,2)
  f.sent=s.players.map((q,i)=>[i%3,(i+1)%3])
  f.light=[7,7,6];f.quota=[7,7,null]
  const panes=render()
  assert.equal(cards.length,0)
  assert.equal(panes[0],panes[1])
  assert.notEqual(panes[0],panes[2])
  assert.notEqual(panes[2],'#000000')
  f.quota[2]=6
  assert.equal(render()[2],panes[0])
})

test('the hidden fog screen is attached for warmup and reused on the first change of role',()=>{
  const s=snap(game('fog',10),0),v={s,p:s.players[0],root:new Group(),land:{sec:{value:0}}}
  mistAt(v,true)
  const haze=v.land.haze
  assert.equal(haze.visible,false)
  assert.equal(haze.parent,v.root)
  mistAt(v,false)
  assert.equal(haze,v.land.haze)
  assert.equal(haze.visible,true)
  assert.ok(haze.material.uniforms.span.value>0)
  mistAt(v,true)
  assert.equal(haze.visible,false)
  release(v.root)
})
