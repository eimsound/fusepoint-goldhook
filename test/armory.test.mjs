import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,snapshot} from '../dist/js/sim.js'
import {equip,purchase,fullGun,GUNS,GRENADES,matchOver,payRound,roundSide,price} from '../dist/js/fuse-arms.js'
import {smokeBetween} from '../dist/js/fuse-round.js'
import {aimTarget} from '../dist/js/fuse.js'
import {MODELS} from '../dist/js/art/armory.js'
import {decode} from '../dist/js/kit/library.js'
import {receiveInput,consumeInputs,settings} from '../dist/js/room.js'
import {dealAugments} from '../dist/js/expansion.js'
import {Arms} from '../dist/js/fuse3d/carbine.js'
import {Operator} from '../dist/js/fuse3d/operator.js'
import {CAST} from '../dist/js/cast.js'
import {relative} from '../dist/js/kit/relatives.js'
import * as THREE from '../dist/vendor/three.js'
const advance=(s,n,cmd={})=>{for(let i=0;i<n;i++)step(s,cmd)}
const cmd=(s,...ops)=>({deal:s.deal,ops})
function draft(s,wait=70){
  for(let i=0;i<wait&&s.phase==='augment';i++)step(s,Object.fromEntries(s.players.map(p=>[p.id,{deal:s.deal,choice:0}])))
  assert.equal(s.phase,'intro')
}
function game(n=4,rounds=12,map='deck'){
  const roster=Array.from({length:n},(_,i)=>({id:'p'+i,name:'Player'+i,skin:i}))
  const s=createGame(roster,{...settings({modes:['fuse'],map,rounds,teams:{p0:0,p1:1,p2:0,p3:1}}),seed:673})
  draft(s)
  return s
}
function live(s){
  const keys=Object.fromEntries(s.players.map(p=>[p.id,cmd(s,'ready')]))
  for(let i=0;i<24&&s.phase==='intro';i++)step(s,keys)
  assert.equal(s.phase,'play')
}
test('Blender meshes, moving parts and pose transforms cover all purchasable weapons',()=>{
  assert.equal(Object.keys(GUNS).length,36)
  assert.equal(Object.keys(MODELS).length,41)
  const arms=new Arms(new THREE.Scene()),camera=new THREE.PerspectiveCamera()
  for(const id of [...Object.keys(GUNS),...Object.keys(GRENADES)]){
    const model=MODELS[id]
    assert.ok(model?.body&&model.tip.every(Number.isFinite),id)
    for(const key of ['body','mag','bolt'])if(model[key]){
      const geo=decode(model[key])
      assert.ok(geo.index.count>0&&geo.index.array.every(k=>k<geo.attributes.position.count))
      assert.ok(geo.attributes.normal.array.every(Number.isFinite))
      assert.ok(geo.attributes.color.array.every(v=>Number.isFinite(v)&&v>=0&&v<=1))
    }
    for(const t of [0,.49,1]){
      const p={gun:id,ammo:1,reload:t,reloadMax:1,slot:GUNS[id]?.slot||4}
      arms.update(p,1/30,t,.1,.1,camera,false)
      assert.ok(arms.muzzle.toArray().every(Number.isFinite),id)
      assert.equal(arms.body.geometry,decode(model.body))
    }
  }
  arms.dispose()
})
test('all twelve operators keep working grips and the FPS pose leaves the festival costume intact',()=>{
  const scene=new THREE.Scene()
  for(const [skin,person] of CAST.entries()){
    const op=new Operator(scene,null,skin,'#93c4de'),base=relative(skin)
    const count=base.index.count,binding=base.attributes.skinIndex.array.slice()
    for(const gun of Object.keys(MODELS)){
      const w=GUNS[gun],slot=w?.slot||4
      const q={skin,gun,slot,angle:.75,reloadMax:w?.reload||1}
      for(const t of [-1,0,1]){
        op.update({...q,pitch:t*.57,reload:t===1?q.reloadMax*.6:0,crouch:t===-1?1:0},1/30,2)
        scene.updateMatrixWorld(true);op.mesh.skeleton.update()
        assert.ok(op.mesh.skeleton.boneMatrices.every(Number.isFinite),person.id+' '+gun)
        assert.ok(op.muzzle.toArray().every(Number.isFinite))
        assert.equal(op.second.visible,gun==='dual')
        assert.equal(op.gun.geometry,decode(MODELS[gun].body))
      }
      if(person.id==='dou'||person.id==='naiwa')assert.ok(op.gun.position.x>.28)
    }
    if(person.id==='dou'){
      const g=op.mesh.geometry,bones=op.mesh.skeleton.bones
      assert.ok(g.index.count<count)
      for(const name of ['armL','armR']){
        const i=bones.indexOf(op.hero.bones[name])
        assert.ok(g.index.array.some(k=>g.attributes.skinIndex.getX(k)===i))
      }
      op.update({skin},1/30,3)
      assert.equal(op.mesh.geometry,base)
    }
    assert.equal(base.index.count,count)
    assert.deepEqual(base.attributes.skinIndex.array,binding)
    op.dispose()
  }
  assert.equal(scene.children.length,0)
})
test('team assignment, multiple queued buys, armour upgrades, undo and no stale transaction',()=>{
  const s=game(),[a,b]=s.players
  assert.deepEqual(s.players.map(p=>p.team),[0,1,0,1])
  assert.equal(a.money,800);assert.equal(a.gun,'glock');assert.equal(b.gun,'usp')
  const room={game:s,inputs:{},tick:0}
  receiveInput(room,a.id,cmd(s,'buy:vest'))
  receiveInput(room,a.id,cmd(s,'buy:decoy'))
  receiveInput(room,a.id,{deal:s.deal})
  step(s,room.inputs);consumeInputs(room);step(s,room.inputs)
  assert.equal(a.money,100);assert.equal(a.bag.decoy,1)
  assert.equal(price(a,'helmet'),350)
  step(s,{p0:cmd(s,'undo','undo')})
  assert.equal(a.money,800);assert.equal(a.armor,0);assert.equal(a.bag.decoy,undefined)
  step(s,{p0:{deal:s.deal-1,ops:['buy:deagle']}})
  assert.equal(a.money,800)
  a.money=16000
  for(const id of ['m4','kit','constructor','__proto__','free'])assert.equal(purchase(s,a,id),false)
  assert.equal(purchase(s,a,'ak'),true)
  assert.equal(a.money,13300);assert.equal(a.ammo,30)
  assert.equal(purchase(s,a,'ak'),false)
  assert.equal(purchase(s,b,'kit'),true)
  live(s)
  advance(s,500);assert.equal(purchase(s,a,'decoy'),true)
  advance(s,110)
  assert.equal(purchase(s,a,'awp'),false)
  assert.equal(s.raid.teams[0]+s.raid.teams[1],0)
})
test('every firearm consumes ammunition and obeys its trigger and reload policy',()=>{
  for(const w of Object.values(GUNS)){
    const s=game(),p=s.players[0]
    live(s);p.augments=[];p.guns[w.slot]=fullGun(w.id);equip(p,w.slot,0)
    const key={p0:{ax:1,ay:0,fire:true}}
    advance(s,w.charge?7:1,key)
    assert.ok(s.events.some(e=>e.type==='fire'&&e.gun===w.id),w.id)
    if(w.slot>=3)continue
    assert.equal(p.ammo,w.mag-1,w.id)
    assert.ok(p.recoil>0)
    if(w.mode==='semi'&&!w.charge){advance(s,14,key);assert.equal(p.ammo,w.mag-1,w.id)}
    advance(s,1,{p0:{deploy:1}})
    assert.ok(p.reload>0,w.id)
    advance(s,Math.ceil(w.reload*30)+3)
    assert.equal(p.ammo,w.mag,w.id)
    assert.equal(p.reserve,w.reserve-1,w.id)
    assert.equal(p.reload,0,w.id)
  }
})
test('burst, switching, throwing, smoke occlusion and smoke expiration',()=>{
  const s=game(),p=s.players[0]
  p.money=4000
  for(const id of ['smoke','he','flash','flash'])assert.ok(purchase(s,p,id))
  assert.ok(!purchase(s,p,'decoy'))
  live(s)
  step(s,{p0:{...cmd(s,'burst'),ax:1,fire:true}})
  advance(s,10)
  assert.equal(p.ammo,17)
  step(s,{p0:cmd(s,'slot:4')});advance(s,35)
  step(s,{p0:{ax:1,fire:true}})
  assert.equal(s.raid.grenades.length,0)
  assert.ok(p.pin>0)
  advance(s,10)
  assert.equal(s.raid.grenades.length,1)
  assert.equal(p.slot,4);assert.ok(p.throwing>0)
  advance(s,11)
  assert.equal(p.slot,2);assert.equal(p.ammo,17);assert.equal(p.bag.smoke,0)
  advance(s,50)
  const c=s.raid.clouds[0];assert.equal(c.kind,'smoke')
  assert.ok(smokeBetween(s,{x:c.x-100,y:c.y},{x:c.x+100,y:c.y}))
  advance(s,440);assert.equal(s.raid.clouds.length,0)
})
test('armour, head hit, drop and pickup conserve ammunition',()=>{
  const s=game(),[a,b]=s.players
  a.money=b.money=10000
  purchase(s,a,'ak');purchase(s,b,'helmet');purchase(s,b,'m4')
  live(s)
  Object.assign(a,{x:85,y:88,augments:[]});Object.assign(b,{x:155,y:88,augments:[]})
  step(s,{p0:{fire:true,ax:1}})
  assert.ok(b.hp>=70&&b.hp<78);assert.ok(b.armor<100)
  advance(s,20)
  step(s,{p0:{fire:true,ax:1,pitch:.09}})
  assert.ok(b.dead);assert.equal(a.headshots,1);assert.equal(a.money,7600)
  assert.equal(s.raid.loot[0].gun.id,'m4')
  a.x=b.x
  step(s,{p0:cmd(s,'take')})
  assert.equal(a.gun,'m4')
  assert.equal(s.raid.loot[0].gun.id,'ak')
  assert.equal(s.raid.loot[0].gun.ammo,28)
})
test('utility respects facing, smoke extinguishes flames and a late kill pays the throwing player',()=>{
  const s=game(),[a,b]=s.players
  live(s)
  Object.assign(a,{x:68,y:88,angle:Math.PI,augments:[]})
  Object.assign(b,{x:140,y:88,angle:Math.PI,augments:[],armor:0})
  equip(a,3,0)
  const explode=kind=>{
    s.raid.grenades.push({kind,owner:a.id,x:112,y:88,elev:0,z:17,vx:0,vy:0,vz:0,time:.001})
    step(s)
  }
  explode('flash')
  assert.ok(b.flash>2&&a.flash<.5)
  explode('decoy')
  assert.ok(s.events.some(f=>f.kind==='decoy'))
  const hp=b.hp
  explode('fire')
  assert.equal(b.hp,hp-10)
  explode('smoke');advance(s,12)
  assert.ok(!s.raid.clouds.some(c=>c.kind==='fire'))
  assert.equal(b.hp,hp-10)
  b.hp=5
  const money=a.money
  explode('he')
  assert.equal(a.money,money+300)
  assert.equal(s.raid.feed[0].gun,'he')
  assert.equal(a.gun,'knife')
})
test('crouch lowers the hurtbox, jumping clears a ground line, right button stabs without left',()=>{
  const s=game(),[a,b]=s.players
  live(s)
  Object.assign(a,{x:80,y:88,angle:0,augments:[]})
  Object.assign(b,{x:120,y:88,angle:Math.PI,augments:[],giant:1,armor:0})
  assert.equal(aimTarget(s,a,0,.14),b)
  advance(s,6,{p1:{crouch:true}})
  assert.equal(aimTarget(s,a,0,.14),null)
  advance(s,6)
  assert.equal(aimTarget(s,a,0,-.55),b)
  advance(s,8,{p1:{jump:true}})
  assert.ok(b.air>13)
  assert.equal(aimTarget(s,a,0,-.55),null)
  advance(s,18)
  assert.equal(b.air,0)
  equip(a,3,0)
  const hp=b.hp
  step(s,{p0:{ax:1,ads:true}})
  assert.equal(b.hp,hp-70)
})
test('each additional damage augment changes the simulated shot',()=>{
  const hit=n=>{
    const s=game(),[a,b]=s.players
    live(s)
    Object.assign(a,{x:85,y:88,augments:Array(n).fill('power')})
    Object.assign(b,{x:155,y:88,augments:[],armor:0})
    const hp=b.hp
    step(s,{p0:{ax:1,fire:true}})
    return hp-b.hp
  }
  const base=hit(0),up=hit(1),twice=hit(2)
  assert.ok(up>base&&twice>up)
  assert.ok(Math.abs(twice-base*1.4)<=1)
})
test('carried charge can be relayed, plant interrupted, retaken and defused using a kit',()=>{
  const s=game(),[a,b,c]=s.players
  purchase(s,b,'kit');live(s)
  assert.equal(s.raid.carrier,a.id)
  step(s,{p0:cmd(s,'bomb')})
  assert.equal(s.raid.carrier,null)
  Object.assign(c,{x:a.x,y:a.y});step(s)
  assert.equal(s.raid.carrier,c.id)
  const z=s.raid.sites[1]
  Object.assign(c,{x:z.x,y:z.y})
  advance(s,55,{p2:{use:true}});assert.ok(z.plant>.4);step(s);assert.equal(z.plant,0)
  advance(s,96,{p2:{use:true}});assert.equal(s.raid.fuse,40)
  assert.equal(s.raid.carrier,null);assert.ok(s.raid.charge)
  a.dead=c.dead=1;Object.assign(b,{x:z.x,y:z.y})
  advance(s,149,{p1:{use:true}});assert.equal(s.raid.winner,-1)
  step(s,{p1:{use:true}});assert.equal(s.raid.winner,1)
  assert.equal(b.defuses,1);assert.equal(b.money,4300);assert.equal(a.money,3300)
  advance(s,92);draft(s)
  assert.equal(s.raid.attacker,0);assert.equal(b.kit,true)
  assert.equal(a.augments.length>=2,true)
})
test('survivors carry gear, dead players reset, loss bonus caps and halves reset only money and gear',()=>{
  const s=game(),[a,b,c]=s.players
  a.money=10000;purchase(s,a,'ak');purchase(s,a,'helmet');live(s)
  a.augments=['power','power']
  b.dead=s.players[3].dead=1;step(s);advance(s,95);draft(s)
  assert.equal(a.gun,'ak');assert.equal(a.armor,100);assert.equal(b.gun,'usp')
  for(let i=0;i<6;i++)payRound(s,0,'清场获胜')
  assert.equal(b.earned,3400);assert.equal(b.money,16000)
  const picks=a.augments.slice()
  dealAugments(s,7);draft(s)
  assert.equal(s.raid.attacker,1);assert.equal(a.gun,'usp');assert.equal(a.money,800)
  assert.deepEqual(a.augments.slice(0,picks.length),picks)
  assert.equal(a.team,c.team)
})
test('competitive drafts always have alternatives through 24 rounds and overtime',()=>{
  const s=game(10,24)
  for(let i=1;i<=30;i++){
    if(i>1)dealAugments(s,i)
    for(let slot=0;slot<3;slot++){
      step(s,Object.fromEntries(s.players.map(p=>[p.id,{deal:s.deal,reroll:slot}])))
      if(i>1)for(const p of s.players)assert.equal(new Set(p.offers).size,3)
    }
    if(i>1)draft(s)
    assert.ok(s.players.every(p=>p.augments.length>=i&&p.augments.every(Boolean)))
    assert.equal(s.raid.attacker,roundSide(s,i))
    s.raid.teams=[Math.ceil(i/2),Math.floor(i/2)]
    assert.equal(matchOver(s),i===30)
    assert.doesNotThrow(()=>JSON.stringify(snapshot(s,'p0')))
  }
  s.stage=24;s.raid.teams=[13,11];assert.equal(matchOver(s),true)
})
