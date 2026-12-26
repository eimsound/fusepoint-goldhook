import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,snapshot} from '../dist/js/sim.js'
import {trimFloats} from '../dist/js/room.js'
import {canStuff,labels,response} from '../dist/js/feast/actions.js'
import {liveActions} from '../dist/js/feast/hud/play.js'
import {BED,RULE,aboard,destination,worth} from '../dist/js/feast/market-rules.js'
import {DISH,FLY,POTS} from '../dist/js/feast/acts/dumpling.js'
import {NIAN,spitTargets} from '../dist/js/feast/acts/nian.js'
import {boardingWindow,landingFor} from '../dist/js/feast/acts/rush.js'
import {CHECK,SEATS} from '../dist/js/feast/acts/dance-night.js'

function play(act,n=2,seed=22){
  const people=Array.from({length:n},(_,skin)=>({id:'p'+skin,skin,name:'玩家'+skin}))
  const s=createGame(people,{modes:['feast'],acts:[act],seed})
  until(s,()=>s.phase==='play')
  return s
}
function until(s,done){
  for(let i=0;i<4200&&!done();i++)step(s)
  assert.ok(done())
}
function run(s,ticks,inputs={}){for(let i=0;i<ticks;i++)step(s,inputs)}
const place=(p,x,z,y=0)=>Object.assign(p,{x,z,y,ground:true,vx:0,vy:0,vz:0,inv:0,tumble:0,dash:0,dashCd:0,fireCd:0})
const wire=(s,p)=>JSON.parse(JSON.stringify(snapshot(s,p?.id),trimFloats))
function market(n){
  const s=play('market',n)
  s.items=[];s._.act.next=Infinity
  return s
}

test('pickup reach extends eligibility without overriding a closer player later in the roster',()=>{
  for(const act of ['dance','nian'])for(const reverse of [false,true]){
    const s=play(act,4)
    if(act==='dance')until(s,()=>s.act.step==='dark')
    const eligible=s.players.filter(p=>p.id!==s.act.beast)
    const [near,far]=reverse?eligible.reverse():eligible
    const x=act==='dance'?0:8,z=act==='dance'?4:0
    place(near,x-.61,z);place(far,x+.83,z)
    near._.mods.reach=1;far._.mods.reach=1.5
    s.items=[];s._.api.item(act==='dance'?'jar':'tube',x,0,z)
    step(s)
    assert.ok(s.events.some(e=>e.type==='pick'&&e.pid===near.id))
    if(act==='dance')assert.equal(wire(s,far).act.mine.oil,0)
    else assert.deepEqual(near.stack,['tube'])
  }
})

test('market reserves the two marked slots during a tug even on the initial press',()=>{
  for(const n of [2,6,10]){
    const s=market(n),[p,q]=s.players
    place(p,-1,0);place(q,1,0)
    p.stack=Array((p.capacity??RULE.cap)-2).fill('bun')
    q.stack=['duck','fish','bun','wine','gold']
    step(s);assert.equal(labels(s,p)[0],'偷两件')
    const loose=s._.api.item('orange',p.x,0,p.z)
    step(s,{p0:{fire:true}})
    assert.equal(wire(s,q).players[1].snatcher,p.id)
    run(s,30)
    assert.deepEqual(p.stack.slice(-2),['gold','wine'])
    assert.ok(s.items.includes(loose))
    assert.equal(q.stack.length,3)
  }
})

test('market highlights a reachable order on the way home, then returns to the home marker',()=>{
  const s=market(6),p=s.players[0]
  place(p,-2,0);p.stack=['bun']
  s.act.order={k:'fish',end:15,done:[]}
  const fish=s._.api.item('fish',1.5,0,0)
  step(s)
  const state=wire(s,p),self=state.players[0]
  assert.equal(self.request,fish.id)
  assert.equal(destination(state,self,state.level).key,'order')
  assert.equal(labels(state,self)[0],'揽货')
  step(s,{p0:{fire:true}})
  assert.deepEqual(p.stack,['bun','fish'])
  assert.equal(destination(s,p,s.level).key,'home')
})

test('market truck pays riders on its bed, never the gate above it or a passing jump',()=>{
  for(const n of [2,6,10]){
    const s=market(n),[p,q]=s.players
    s.t=85-RULE.last;s.left=RULE.last
    until(s,()=>s.left<=1/30+.00001)
    const x=s.act.tri.x
    place(p,s.level.gates[1],0,4.5);place(q,x-1,0,BED.h)
    assert.ok(Math.abs(p.x-x)<BED.w/2)
    assert.equal(aboard({...q,ground:false},s.act.tri),false)
    p.stack=['fish'];q.stack=['fish']
    step(s)
    assert.equal(s.phase,'tally')
    assert.equal(p.score,0)
    assert.equal(q.score,2*worth(['fish'])+RULE.seat)
  }
})

function kitchen(n){
  const s=play('dumpling',n),A=s._.act
  const [p,q]=[0,1].map(t=>s.players.find(p=>p.team===t))
  const u=A.units.find(u=>u.t===p.team&&u.k===0)
  A.units=[u];A.flour=[0,0];A.steam=[999,999]
  return {s,A,p,q,u}
}
test('a stationary ladle cannot body-check a cook behind the painted arc',()=>{
  for(const n of [2,6,10])for(const facing of [-1,1]){
    const {s,A,p,q}=kitchen(n);A.units=[]
    place(p,-9,0);place(q,-10,0)
    step(s,{[p.id]:{dash:true,ax:facing}})
    assert.equal(q.tumble>0,facing<0)
    assert.equal(p.score,facing<0?2:0)
    assert.ok(p.swing)
  }
})

test('a hot dish uses the actual landing ring and impact tick, including the jump fallback',()=>{
  for(const offset of [0,2.2,2.5,3.5]){
    const {s,p,q,u}=kitchen(2)
    place(p,8,2);place(q,16,2+offset);Object.assign(u,{x:9,z:2})
    step(s,{[p.id]:{dash:true,ax:1}})
    const view=wire(s,q),self=view.players.find(v=>v.id===q.id)
    const [[,,x,z,ticks]]=view.act.landings
    const inside=Math.hypot(q.x-x/100,q.z-z/100)<DISH.hit
    assert.equal(!!self.hotDish,inside)
    if(inside){
      assert.equal(self.impact,ticks)
      assert.equal(response(view,self)[0],'dash')
      assert.equal(response(view,{...self,impact:1,dashCd:.09})[0],'jump')
    }
    run(s,ticks-1);assert.equal(q.tumble,0)
    step(s);assert.equal(q.tumble>0,inside)
  }
})

test('an early return reaches the advertised dish and a buffered tap survives the cooldown boundary',()=>{
  for(const ticks of [17,25,28])for(const cooldown of [0,.11]){
    const {s,p,q,u}=kitchen(2)
    place(p,8,2);place(q,17,2)
    // A long toss aimed at the far edge of the cook’s hit circle.
    Object.assign(u,{st:FLY,x:15-12*ticks/30,z:2,y:.1,vx:12,vz:0,vy:24*(ticks+1)/60-3/ticks,
      bomb:true,safe:true,by:s.players.indexOf(p)})
    step(s)
    q.dashCd=cooldown
    assert.equal(response(wire(s,q),q)[0],'dash')
    step(s,{[q.id]:{dash:true,ax:-1}})
    run(s,3)
    assert.equal(labels(s,q)[1],'退菜中')
    run(s,ticks)
    assert.equal(q._.stats.returns,1)
    assert.equal(q.tumble,0)
  }
})

test('a returned dumpling keeps its uniform but can only damage the original cook’s pot',()=>{
  for(const pot of [0,1]){
    const {s,A,q,u}=kitchen(2)
    Object.assign(u,{...POTS[pot],st:FLY,y:2.2,vy:-4,bomb:true,safe:true,returned:true,by:s.players.indexOf(q)})
    step(s)
    assert.equal(u.t,0)
    assert.equal(A.pot[1],A.max)
    assert.equal(A.pot[0]<A.max,pot===0)
    assert.equal(q.score>0,pot===0)
  }
})

test('the final three advertised return frames still work when the dish passes above the cook',()=>{
  for(const ticks of [1,2,3])for(const distance of [14,14.3,15]){
    const {s,p,q,u}=kitchen(2)
    place(p,8,2);place(q,distance,2);Object.assign(u,{x:9,z:2})
    step(s,{[p.id]:{dash:true,ax:1}})
    run(s,q.impact-ticks)
    const v=wire(s,q),viewer=v.players.find(v=>v.id===q.id)
    assert.equal(labels(v,viewer)[1],'退菜')
    assert.equal(response(v,viewer)[0],'dash')
    step(s,{[q.id]:{dash:true,ax:-1}})
    run(s,ticks)
    assert.equal(q._.stats.returns,1)
    assert.equal(q.tumble,0)
  }
})

test('leaving the warned radius cannot turn a retreating dish behind the cook into a free return',()=>{
  const {s,p,q,u}=kitchen(2)
  place(p,8,2);place(q,14,2);Object.assign(u,{x:9,z:2})
  step(s,{[p.id]:{dash:true,ax:1}})
  run(s,q.impact-2)
  assert.equal(q.hotDish,1)
  place(q,12.9,2)
  step(s,{[q.id]:{dash:true,ax:-1}})
  assert.ok(!q._.stats.returns)
  assert.ok(!u.returned)
})

test('the last kitchen tick can turn the result, then the victory toss locks all scores',()=>{
  const {s,A,p,q,u}=kitchen(2)
  A.pot[0]-=5
  s.left=2/30
  Object.assign(u,{...POTS[1],st:FLY,y:2.65,vy:-2,bomb:true,safe:true,by:s.players.indexOf(p)})
  step(s)
  assert.equal(s.act.win,-1)
  step(s)
  assert.equal(s.act.win,0)
  const atWin=s.players.map(p=>p.score)
  for(const chef of [p,q]){
    A.leads[s.players.indexOf(chef)].acc=.9
    s._.api.item('flour',chef.x,chef.y,chef.z)
  }
  run(s,125,{p0:{fire:true,dash:true},p1:{fire:true,dash:true}})
  assert.equal(s.phase,'tally')
  assert.deepEqual(s.players.map(p=>p.score),atWin)
})

test('a buffered turn jump uses the landing on takeoff, not the airborne button press',()=>{
  for(const seed of [2,8,22]){
    const s=play('rush',2,seed),p=s.players[0],c=s._.act.course
    place(p,c.cps[1].x,-60,.08)
    Object.assign(p,{ground:false,vy:-3,vz:-9});p._.coyote=0
    step(s,{p0:{jump:true,y:-1}})
    assert.ok(p.ground);assert.equal(p.crossTo,undefined)
    step(s,{p0:{y:-1}})
    assert.equal(wire(s,p).players[0].crossTo,1)
    run(s,24,{p0:{y:-1,fire:true}})
    assert.ok(Math.abs(p.x-landingFor(c,1).x)<1.6)
  }
})

test('the train only rescues a leap, never someone walking off the platform',()=>{
  for(const n of [2,6,10])for(const jump of [true,false]){
    const s=play('rush',n),p=s.players[0],c=s._.act.course
    s.t=77;s.left=3
    place(p,0,-365.5);p.vz=-9
    run(s,12,{p0:{y:-1,jump}})
    assert.equal(s.act.leap.includes(p.id),jump)
    assert.equal(s.act.done.includes(p.id),jump)
    const last=boardingWindow(c.train,c.doors,79.5)
    assert.ok(last.rescue&&last.half===7&&last.line===360)
  }
})

test('the roof camera mirrors the very first frame of a sideways dash',()=>{
  const s=play('rush'),p=s.players[0]
  place(p,0,-368.9);step(s)
  assert.deepEqual(s.act.done,[p.id])
  const x=p.x
  step(s,{p0:{dash:true,x:1}})
  assert.ok(p.x<x&&p.vx<0)
})

test('lights out retires a held dance gesture, and an oil attempt never jumps off the seat',()=>{
  for(const n of [4,6,10]){
    const s=play('dance',n),p=s.players[0],q=s.players[1]
    until(s,()=>s.act.step==='dance')
    while(s.act.step==='dance')step(s,{p0:{fire:true}})
    s.players.forEach((q,i)=>place(q,i-5,4))
    place(p,0,-3);place(q,1.2,-3)
    run(s,27,{p0:{fire:true}})
    const v=wire(s,p)
    assert.equal(v.act.mine.watch,-1);assert.equal(v.act.mine.bites,0)
    assert.equal(liveActions(v,p)[1][1],'松开再按')
    step(s)
    run(s,26,{p0:{fire:true}})
    const mine=wire(s,p).act.mine
    assert.ok(mine.watch===1||mine.bites===1)
    s._.act.who[p.id].oil=1
    step(s,{p0:{jump:true}})
    assert.ok(p.ground&&p.vy===0)
    assert.equal(wire(s,q).act.mine.duck,true)
    assert.equal(wire(s,s.players[2]).act.mine.duck,false)
  }
})

test('a four-person stakeout keeps two possible diners and never narrows the public copy',()=>{
  for(const stay of [true,false]){
    const s=play('dance',4)
    until(s,()=>s.act.step==='dark')
    const thief=s.players.find(p=>wire(s,p).act.mine.role==='thief')
    const [watcher,near,far]=s.players.filter(p=>p!==thief)
    place(thief,0,SEATS[1].z);place(watcher,1.2,SEATS[1].z)
    place(near,-2.8,-3);place(far,5,5)
    run(s,Math.ceil(CHECK*30),{[watcher.id]:{fire:true}})
    if(!stay)place(watcher,2,1)
    run(s,25,{[thief.id]:{fire:true}})
    until(s,()=>s.act.step==='lit')
    const page=p=>wire(s,p).act.book[0].cases[0].near
    assert.deepEqual(page(far),page())
    assert.equal(page().length,3)
    assert.equal(page(watcher).length,stay?3:2)
    assert.ok(page(watcher).includes(thief.id))
    assert.equal(page(watcher).filter(id=>id!==watcher.id).length,2)
  }
})

function village(n){
  const s=play('nian',n)
  run(s,102)
  s.items=[];s._.act.supply=999
  const b=s.players.find(p=>p.id===s.act.beast),crew=s.players.filter(p=>p!==b)
  place(b,0,-11)
  return {s,b,crew}
}
test('a gong reaches a beast on top of the battery while the far side remains sheltered',()=>{
  for(const atop of [false,true]){
    const {s,b,crew:[p]}=village(2)
    place(b,0,atop?0:3.2,atop?2.2:0);place(p,0,-5);p.stack=[]
    const hp=s.act.hp
    step(s,{[p.id]:{fire:true}})
    assert.equal(s.act.hp<hp,atop)
    assert.equal(s.events.find(e=>e.type==='clang').blocked,atop?undefined:'cover')
  }
})

test('a villager facing a motionless beast goes around the battery before the gong can hit',()=>{
  const {s,b,crew}=village(6),p=crew[0]
  crew.forEach((q,i)=>place(q,-8+i*3,13))
  place(b,0,-6);place(p,0,4);p.bot=true;p.stack=[]
  Object.assign(s.act,{move:'',mt:2})
  const hp=s.act.hp
  step(s)
  assert.equal(s.act.hp,hp)
  assert.ok(Math.abs(p.vx)>1&&p.vz<0)
  run(s,29)
  assert.ok(Math.abs(p.x)>=1.75&&p.z<0)
  assert.ok(s.act.hp<hp)
})

test('a perched beast only spits on input, with the same aim as the marker even at roar distance',()=>{
  const {s,b,crew:[p,q]}=village(3)
  const cooldown=b.fireMax
  s.act.hp=s.act.max*.65
  until(s,()=>s.act.move==='perch')
  step(s);place(p,0,-12);place(q,12,0)
  run(s,48)
  assert.equal(s.act.move,'perch')
  assert.equal(s.act.lobs.length,0)
  assert.deepEqual(liveActions(wire(s,b),b,Math.PI/2).slice(1).map(row=>row[1]),['喷火','',''])
  const expected=spitTargets(s,b,Math.PI/2)
  step(s,{[b.id]:{fire:true,ay:1}})
  assert.deepEqual(s.act.lobs.map(({x,z})=>({x,z})),expected)
  assert.equal(b.fireCd,NIAN.perchCd)
  run(s,5,{[b.id]:{fire:true,ay:1}})
  assert.equal(s.act.lobs.length,1)
  until(s,()=>s.act.move!=='perch')
  assert.equal(b.fireMax,cooldown)
})

test('battery shares simultaneous deliveries, an aimed throw gets ahead of passive loading',()=>{
  for(const n of [2,6,10]){
    const {s,crew}=village(n)
    for(const [i,p] of crew.entries()){
      const a=i*Math.PI*2/crew.length
      place(p,Math.cos(a)*2.85,Math.sin(a)*2.85)
      p.stack=Array(8).fill('tube')
    }
    run(s,crew.length*3)
    assert.equal(s.act.load,crew.length)
    assert.ok(crew.every(p=>p.stack.length===7))
    const thrower=crew.at(-1)
    place(thrower,0,-6)
    step(s,{[thrower.id]:{fire:true}})
    assert.equal(thrower.stack.length,6)
    assert.equal(s.act.load,crew.length+1)
  }
})

test('one thrown part per villager survives a salvo, leaving the throw circle withdraws it',()=>{
  for(const n of [2,6,10])for(const withdraw of [false,true]){
    const {s,crew}=village(n)
    s.level.solids=s.level.solids.filter(o=>!o.brk)
    s.act.fuse=.02;s.act.load=s.act.need;step(s)
    assert.equal(s.act.shots,1)
    const taps={}
    for(const [i,p] of crew.entries()){
      const a=i*Math.PI*2/crew.length
      place(p,5.9*Math.cos(a),5.9*Math.sin(a));p.stack=['tube']
      taps[p.id]={fire:true}
    }
    step(s,taps)
    const v=wire(s,crew[0])
    assert.equal(labels(v,v.players.find(p=>p.id===crew[0].id))[0],'投料中')
    if(withdraw)place(crew[0],11,0)
    run(s,60)
    assert.equal(s.act.load,crew.length-Number(withdraw))
    assert.ok(crew.every((p,i)=>p.stack.length===Number(withdraw&&i===0)&&!p.feedUntil))
  }
})

test('intact cover blocks feeding through a drum even on compact updates, worn cover does not',()=>{
  const {s,b,crew:[p]}=village(2)
  const drum=s.level.solids.find(o=>o.kind==='drum')
  place(b,drum.x,drum.z-3.2);place(p,drum.x,drum.z+2.2)
  b.a=Math.PI/2;p.stack=['tube']
  Object.assign(s.act,{move:'inhale',dir:b.a,mt:.2,ml:.74})
  let v=wire(s,p)
  assert.equal(v.level,undefined)
  assert.equal(canStuff(v,p),false)
  assert.equal(canStuff(s,p),false)
  s.act.worn.push(drum.id)
  v=wire(s,p)
  assert.equal(canStuff(v,p),true)
  step(s,{[p.id]:{fire:true}})
  assert.equal(s.act.snack,p.id);assert.equal(p.stack.length,0)
})
