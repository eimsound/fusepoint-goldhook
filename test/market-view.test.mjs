import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from '../dist/vendor/three.js'
import MarketView from '../dist/js/feast/views/market.js'
import {Marks} from '../dist/js/feast/views/market/air.js'
import {bake,SPAN,TEXELS} from '../dist/js/feast/views/market/surface.js'

test('Bounded light baking matches the full texture including overlaps, point paths and map edges',()=>{
  const lights=[[1,2,2.6,.6],[0,0,4.6,1.7],[-48,45,3.1,.41],[68,1,2,.8]]
  const paths=[[-60,0,60,0,3.1],[1,2,1,2,3.3],[5,7,-7,-6,1.9,.62]]
  const blocks=[{x:-1,z:0,w:5,d:3},{x:2,z:1,w:3,d:6},{x:47,z:-48,w:3,d:2}]
  const texture=bake(lights,paths,blocks),n=TEXELS,data=texture.image.data
  const {clamp,smoothstep}=THREE.MathUtils
  const expected=new Uint8Array(data.length)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=((i+.5)/n-.5)*SPAN,z=((j+.5)/n-.5)*SPAN
    let warm=0,walk=0,shade=0
    for(const [a,b,r,p] of lights){
      const q=((x-a)**2+(z-b)**2)/(r*r)
      if(q<9)warm+=p*Math.max(0,1/(1+q*2.6)-.041)
    }
    for(const [a,b,c,d,w,s=1] of paths){
      const u=c-a,v=d-b,f=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v||1),0,1)
      walk=Math.max(walk,(1-smoothstep(Math.hypot(x-a-u*f,z-b-v*f),w*.3,w*1.5))*s)
    }
    for(const o of blocks){
      const d=Math.hypot(Math.max(0,Math.abs(x-o.x)-o.w/2),Math.max(0,Math.abs(z-o.z)-o.d/2))
      if(d<1.3)shade=Math.max(shade,(1-d/1.3)**1.6)
    }
    expected.set([255*(1-Math.exp(-warm*.56)),255*walk,255*shade,255],(j*n+i)*4)
  }
  assert.deepEqual(data,expected)
  texture.dispose()
})

test('footprints stay in the GPU buffer while moving marks refresh and the oldest track wraps',()=>{
  const marks=new Marks({value:42},8),buffer=marks.mesh.instanceMatrix
  marks.begin()
  for(let i=0;i<4;i++)marks.footprint(i,2,.5,38+i)
  marks.put(1,6,0,8,2,0,'#ffa060')
  marks.end()
  assert.equal(marks.mesh.count,5)
  assert.equal(marks.kind.getY(3),41)
  const first=buffer.array.slice(0,64)
  buffer.onUploadCallback()
  marks.begin();marks.put(2,1,1,2,1,Math.PI/2,'#ffa060');marks.end()
  assert.deepEqual(buffer.array.slice(0,64),first)
  assert.deepEqual(buffer.updateRanges,[{start:64,count:16}])
  assert.equal(buffer.array[64+2],1)
  marks.begin();marks.footprint(19,20,0,42);marks.end()
  assert.equal(marks.mesh.count,4)
  assert.equal(buffer.updateRanges[0].start,0)
  assert.equal(buffer.array[12],19)
  assert.equal(marks.kind.getY(0),42)
  assert.equal(marks.kind.getY(1),39)
})

test('Market tables stay cached until a delivery lands or the stock changes',()=>{
  const table=[],self={id:'you',stack:[]},home=['you',0]
  const s={players:[self],items:[],act:{homes:[home],benches:[]}}
  let uploads=0
  const market=Object.assign(Object.create(MarketView.prototype),{
    level:{homes:[{x:0,z:0,tx:2,tz:3}]},land:{decor:[['bun',0,1,0,0,1]]},
    view:{stage:{camera:new THREE.Camera()}},piles:[[]],flights:[],pilesDirty:true,flying:new Uint16Array(1),
    pileSet:{begin(){table.length=0},put(kind){table.push(kind)},end(){uploads++}},
    goodsSet:{put(){}},marks:{put(){}},benches:{instanceMatrix:{}},fx:{burst(){}},sound:{play(){}}
  })
  const frame=(dt=1/60)=>market.trade(s,self,dt,0)
  frame();frame()
  assert.deepEqual(table,['bun'])
  assert.equal(uploads,1)
  home[1]=1
  market.flights.push({kind:'fish',home:0,x:0,y:1,z:0,i:0,t:0})
  frame();assert.equal(uploads,1)
  frame(.5);frame()
  assert.deepEqual(table,['bun','fish'])
  assert.equal(uploads,2)
  home[1]=26
  frame();frame()
  assert.equal(table.length,25) // one stall item plus the newest 24 deliveries
  home[1]=0
  frame();frame()
  assert.deepEqual(table,['bun'])
  assert.equal(uploads,4)
})

test('Carried goods follow the character without traversing the skeleton twice',()=>{
  const p={id:'you',x:2,y:0,z:0,stack:['fish']},group=new THREE.Group(),bone=new THREE.Bone()
  const item=MarketView.prototype.goods('fish'),at=[]
  group.add(item,bone);group.position.x=2;group.scale.setScalar(1.5);item.position.y=2
  bone.updateMatrix=()=>assert.fail('the renderer updates bones')
  const view={stage:{camera:new THREE.Camera()},heroes:new Map([[p.id,{group,at:p,pile:[item]}]])}
  const market=Object.assign(Object.create(MarketView.prototype),{
    view,ice:{instanceMatrix:{}},steps:new Map(),
    goodsSet:{put(kind,m){at.push([kind,...m.elements.slice(12,15)])}}
  })
  const frame=()=>market.people({players:[p]},p,1/60,0)
  frame();group.position.x=4;frame()
  view.first=true;frame()
  assert.deepEqual(at,[['fish',2,3,0],['fish',4,3,0]])
})
