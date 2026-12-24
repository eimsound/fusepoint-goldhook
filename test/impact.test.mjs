import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from '../dist/vendor/three.js'
import {Hero} from '../dist/js/kit/character.js'
import {FeastView} from '../dist/js/feast/view.js'
import Market from '../dist/js/feast/views/market.js'
import {RULE} from '../dist/js/feast/market-rules.js'
import Rush from '../dist/js/feast/views/rush.js'
import {createGame,step} from '../dist/js/sim.js'
import {CARDS} from '../dist/js/feast/cards.js'

const run=(h,p,frames,dt=1/60)=>{for(let i=0;i<frames;i++){p.x+=p.vx*dt;h.update(p,dt,i*dt)}}
test('a hit holds the figure in place, then it catches up with the match',()=>{
  const h=new Hero(0,{idle:false}),p={x:0,y:0,z:0,vx:15,vy:0,vz:0,a:0,ground:true,tumble:0,dash:0,inv:0}
  run(h,p,1);const at=h.group.position.x
  h.strike(.07,.05)
  run(h,p,3)
  assert.ok(Math.abs(h.group.position.x-at)<.06,'held at '+h.group.position.x)
  run(h,p,2)
  const gap=p.x-h.group.position.x
  assert.ok(gap>0&&gap<1.4)
  run(h,p,14)
  assert.ok(Math.abs(h.group.position.x-p.x)<.02,'still behind by '+(p.x-h.group.position.x))
  assert.equal(h.held>0,false);assert.equal(h.stuck,null)
  h.dispose()
})
test('a respawn during the pause does not drag the figure across the map',()=>{
  const h=new Hero(1,{idle:false}),p={x:0,y:0,z:0,vx:0,vy:0,vz:0,a:0,ground:true}
  run(h,p,1);h.strike(.03,.05);run(h,p,2);p.x=30;run(h,p,1)
  assert.equal(h.group.position.x,30);h.dispose()
})
test('slams pause both people, except riders, and never touch the simulation state',()=>{
  const calls=[],hero=id=>({at:{x:0,z:0},strike:(...a)=>calls.push([id,...a])})
  const view=Object.assign(Object.create(FeastView.prototype),{heroes:new Map([['a',hero('a')],['b',hero('b')]]),act:null})
  const hit=Object.freeze({type:'slam',pid:'b',by:'a'})
  view.impact(hit);assert.deepEqual(calls.map(c=>c[0]),['b','a']);assert.ok(calls[0][1]>=calls[1][1])
  view.act=Object.create(Rush.prototype);view.impact(hit);assert.equal(calls.length,2)
  view.act=null;view.heroes.get('b').at.ice=3;view.impact(hit);assert.deepEqual(calls.map(c=>c[0]),['b','a','a'])
})
test('party hits name the attacker so both sides can react',()=>{
  const s=createGame([0,1].map(i=>({id:'p'+i,name:'P'+i,skin:i})),{modes:['loot'],seed:3})
  while(s.phase!=='play')step(s,{},1/30)
  const [a,b]=s.players;b.inv=0;b.shield=false
  assert.ok(s._.api.hit(a,b,'fire',1,0))
  assert.equal(s.events.findLast(e=>e.type==='hit').by,a.id)
})
test('a parcel under theft stretches towards the thief and flies over when taken',()=>{
  const person=(id,x)=>{const group=new THREE.Group();group.position.x=x;return {id,x,y:0,z:0,size:1,stack:['fish'],h:{group,at:{x,y:0,z:0,a:0,stack:['fish']},pile:[],react(){},strike(){}}}}
  const owner=person('owner',0),thief=person('thief',2.4),people=[owner,thief]
  for(const p of people){const top=Market.prototype.goods('fish');top.position.y=1.72;p.h.pile.push(top);p.h.group.add(top)}
  const time={value:0},cords={count:0,instanceMatrix:{},setMatrixAt(){}},marks=[]
  const m=Object.assign(Object.create(Market.prototype),{view:{heroes:new Map(people.map(p=>[p.id,p.h]))},time,tugs:new Map(),grabs:new Map(),cords,marks:{put:(...a)=>marks.push(a)},sound:{play(){}},stage:{kick(){}},fx:{burst(){}}})
  m.tug({pid:'owner',by:'thief',outcome:'warn'},'owner')
  const top=owner.h.pile[0],pull=t=>{time.value=t;top.position.set(0,1.72,0);cords.count=0;m.loot(owner,owner.h,thief.h,1/60,0);return top.position.x}
  const early=pull(.05),late=pull(RULE.tug-.05)
  assert.ok(early>.1&&late>early*2&&late<2.4,early+' '+late)
  assert.equal(cords.count,1);assert.ok(marks[1][5-1]<marks[0][5-1],'the ring closes in')
  m.tug({pid:'owner',by:'thief',outcome:'take'},'owner')
  const got=thief.h.pile[0];m.loot(thief,thief.h,undefined,1/240,0)
  assert.ok(got.position.x<-1.5,'starts at its old owner')
  for(let i=0;i<40;i++){got.position.set(0,1.72,0);m.loot(thief,thief.h,undefined,1/60,0)}
  assert.equal(got.position.x,0);assert.equal(m.grabs.size,0)
})
test('no recipe reaches further than half again',()=>{
  for(const [id,c] of Object.entries(CARDS))assert.ok((c.mods.reach||1)<=1.5,id)
})
test('a flurry of hits pauses a figure once, at any frame rate',()=>{
  for(const fps of [30,60,120]){
    const h=new Hero(0,{idle:false}),p={x:0,y:0,z:0,vx:0,vy:0,vz:0,a:0,ground:true};let held=0
    for(let i=0;i<fps*.3;i++){h.strike(.075,.05);if(h.held>0)held++;h.update(p,1/fps,i/fps)}
    assert.ok(held/fps<=.09&&held/fps>=.05,fps+' fps held '+held/fps);h.dispose()
  }
})
test('somebody hit from across the map does not pause the thrower',()=>{
  const calls=[],hero=(id,x)=>({at:{x,z:0},strike:()=>calls.push(id)})
  const view=Object.assign(Object.create(FeastView.prototype),{heroes:new Map([['a',hero('a',0)],['b',hero('b',14)]]),act:null})
  view.impact({type:'slam',pid:'b',by:'a'});assert.deepEqual(calls,['b'])
})
