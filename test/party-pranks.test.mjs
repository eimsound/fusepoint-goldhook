import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,snapshot} from '../dist/js/sim.js'
import {actionsFor} from '../dist/js/classic/rules.js'
import {SEATS} from '../dist/js/feast/acts/dance-night.js'
import {labels,response} from '../dist/js/feast/actions.js'

function play(id,n=2){
  const roster=Array.from({length:n},(_,i)=>({id:'p'+i,skin:i,name:'玩家'+i,bot:false}))
  const s=createGame(roster,{seed:117,modes:[['zone','fuse'].includes(id)?id:'feast'],acts:[id],map:'deck'})
  if(id==='fuse')for(const p of s.players)p.offers[0]='scope'
  for(let i=0;s.phase!=='play'&&i<960;i++)step(s,{})
  assert.equal(s.phase,'play')
  return s
}
function run(s,n,keys={}){
  for(let i=0;i<n;i++)step(s,keys)
}
const place=(p,x,z)=>Object.assign(p,{x,y:0,z,vx:0,vy:0,vz:0,ground:true,tumble:0,inv:0,dash:0})
const move=(p,x,y)=>Object.assign(p,{x,y,vx:0,vy:0})
const saw=(s,move)=>s.events.some(e=>e.move===move)

for(const counter of [false,true])test('dumpling lands on '+(counter?'its own cook after a return':'the defending cook'),()=>{
  const s=play('dumpling'),[a,b]=s.players,A=s._.act
  place(a,8,2);place(b,17,2)
  const u=A.units.find(q=>q.o===0&&q.k===0)
  A.units=[u];Object.assign(u,{x:9,z:2})
  step(s,{p0:{dash:true,ax:1,ay:0}})
  assert.ok(u.bomb)
  run(s,13)
  assert.equal(b.hotDish,1)
  assert.equal(response(snapshot(s,b.id),b)[0],'dash')
  if(counter){
    step(s,{p1:{dash:true,ax:-1,ay:0}})
    assert.ok(saw(s,'serve'));assert.ok(u.returned);assert.equal(u.o,0)
    assert.equal(a.hotDish,2)
    run(s,24)
  }else run(s,11)
  assert.ok(saw(s,'splat'))
  assert.ok((counter?a:b).tumble>0)
  assert.equal((counter?b:a).tumble,0)
  assert.equal(u.t,a.team)
})

for(const jump of [true,false])test('rush suitcase '+(jump?'leaps free':'tows an overtaker'),()=>{
  const s=play('rush'),[a,b]=s.players
  place(a,0,-4);place(b,0,-5.6)
  run(s,2,{p0:{dash:true,y:-1},p1:{y:-1}})
  assert.equal(b.rider,a.id);assert.equal(a.hitch,b.id)
  assert.equal(labels(s,b)[2],'甩客');assert.equal(b.tumble,0)
  assert.equal(response(snapshot(s,b.id),b)[0],'jump')
  run(s,10,{p0:{y:-1},p1:{y:-1,jump}})
  if(!jump)run(s,17,{p0:{y:-1},p1:{y:-1}})
  assert.ok(saw(s,jump?'shake':'pass'))
  assert.equal(b.rider,undefined);assert.equal(a.hitch,undefined)
  assert.ok((jump?b:a)._.boost>0)
  assert.ok((jump?a:b)._.brake>s.t)
})

for(const duck of [true,false])test('dance grease '+(duck?'backfires':'frames a neighbour')+' without leaking dark clues',()=>{
  const s=play('dance',4),[a,b,c,d]=s.players
  while(s.act.step!=='dark')step(s,{})
  s._.act.who[a.id].oil=1
  place(a,-4,0);place(b,-2.5,0);place(c,5,2);place(d,5,4)
  step(s,{p0:{jump:true}})
  assert.ok(snapshot(s,b.id).act.mine.duck)
  assert.equal(response(snapshot(s,b.id),b)[0],'dash')
  assert.equal(snapshot(s,c.id).act.mine.duck,false)
  assert.equal(snapshot(s,a.id).act.mine.oil,0)
  run(s,18,{p1:{dash:duck}})
  assert.equal(snapshot(s,c.id).act.oily,undefined)
  assert.deepEqual(snapshot(s,c.id).act.book,[])
  assert.equal(snapshot(s,c.id).act.mine.note,'')
  while(s.act.step==='dark')step(s,{})
  assert.equal(snapshot(s,c.id).act.oily,undefined)
  assert.deepEqual([...s._.act.grease.keys()],[(duck?a:b).id])
  assert.deepEqual(snapshot(s,c.id).act.book[0].cases,[])
  assert.ok(Object.values(s._.act.who).every(w=>w.vote===null))
})

test('two hands reaching for each other on one frame both leave oil, with attribution only at reveal',()=>{
  const s=play('dance',4),[a,b,c,d]=s.players
  while(s.act.step!=='dark')step(s,{})
  s._.act.who[a.id].oil=1;s._.act.who[b.id].oil=1
  place(a,-4,0);place(b,-2.5,0);place(c,5,2);place(d,5,4)
  step(s,{p0:{jump:true},p1:{jump:true}})
  assert.equal(snapshot(s,a.id).act.mine.oil,0)
  assert.equal(snapshot(s,b.id).act.mine.oil,0)
  assert.equal(snapshot(s,c.id).act.oily,undefined)
  assert.deepEqual(snapshot(s,c.id).act.book,[])
  assert.deepEqual(new Set(s._.act.grease.keys()),new Set([a.id,b.id]))
  const diner=s.players.find(q=>s._.act.who[q.id].role==='thief')
  run(s,30)
  place(diner,SEATS[2].x,SEATS[2].z)
  run(s,25,{[diner.id]:{fire:true}})
  while(s.act.step!=='vote'&&s.t<40)step(s,{})
  assert.equal(s.act.step,'vote')
  const page=snapshot(s,c.id).act.book[0].cases[0]
  assert.ok(page.near.includes(a.id)&&page.near.includes(b.id))
  assert.equal(snapshot(s,c.id).act.oily,undefined)
  const before=b.score
  s._.act.who[c.id].vote=a.id
  while(s.act.step!=='tally')step(s,{})
  assert.equal(snapshot(s,c.id).act.out.smears,undefined)
  while(s.act.out.guilty==null)step(s,{})
  assert.equal(snapshot(s,c.id).act.out.smears[a.id],b.id)
  const paid=s._.act.who[b.id].role==='thief'||s.act.out.thieves.includes(a.id)
  if(paid)assert.ok(b.score>=before+2)
})

test('a broken tow cannot award the acceleration after a rider changes lanes',()=>{
  const s=play('rush'),[a,b]=s.players
  place(a,0,-4);place(b,0,-5.6)
  run(s,2,{p0:{dash:true,y:-1},p1:{y:-1}})
  assert.equal(b.rider,a.id)
  run(s,32,{p0:{x:1},p1:{x:-1}})
  assert.equal(a.hitch,undefined);assert.equal(b.rider,undefined)
  assert.equal(a._.boost,0);assert.equal(b._.boost,0)
})

function inhale(){
  const s=play('nian',3)
  run(s,100)
  const b=s.players.find(p=>p.id===s.act.beast)
  const [p,q]=s.players.filter(v=>v!==b)
  s._.level.solids=s._.level.solids.filter(o=>!o.brk);s.items=[]
  place(b,0,-15);place(p,0,-11);place(q,1,-9)
  b.a=Math.PI/2;b.fireCd=0;b.dashCd=.04
  p.stack=['tube'];q.stack=['fuse'];p.fireCd=1
  run(s,6,{[b.id]:{fire:true,ay:1}})
  assert.equal(s.act.move,'inhale');assert.equal(labels(s,p)[0],'塞嘴')
  return {s,b,p,q}
}
for(const spit of [false,true])test('nian spends one part even on simultaneous taps, then '+(spit?'spits back':'burps'),()=>{
  const {s,b,p,q}=inhale()
  step(s,{[p.id]:{fire:true},[q.id]:{fire:true}})
  assert.equal(s.act.snack,p.id);assert.equal(p.stack.length,0);assert.equal(q.stack.length,1)
  assert.equal(labels(s,b)[1],'吐回')
  assert.equal(response(snapshot(s,b.id),b)[0],'dash')
  if(spit){
    step(s,{[b.id]:{dash:true}})
    assert.equal(s.act.lobs.length,1);assert.ok(saw(s,'spit'))
    assert.ok(b.dashCd>1);run(s,25);assert.ok(p.hp<4)
  }else{
    run(s,20);assert.ok(saw(s,'burp'));assert.ok(s.act.hp<s.act.max);assert.equal(s.act.move,'stun')
  }
  assert.equal(s.act.snack,undefined)
})
test('a held gong cannot spend an ingredient on an inhale',()=>{
  const {s,p}=inhale()
  p._.fire=true
  run(s,6,{[p.id]:{fire:true}})
  assert.equal(p.stack.length,1);assert.equal(s.act.snack,undefined)
})

for(const guard of ['late','same','none','left'])test('tower gun takeover, defender '+guard,()=>{
  const s=play('zone'),[a,b]=s.players,z=s.zones[1]
  z.team=b.team;z.owner=b.id
  move(a,z.x+47,z.y);move(b,z.x-85,z.y)
  assert.equal(actionsFor(s,a)[1],'偷炮')
  step(s,{p0:{deploy:2},p1:{deploy:guard==='same'?1:0}})
  if(guard!=='same'){
    assert.equal(z.raider,a.id);assert.equal(actionsFor(s,b)[0],'抓贼')
    if(guard==='left')move(a,z.x+195,z.y)
    run(s,9)
    if(guard==='late')step(s,{p1:{fire:true}})
  }
  if(guard==='none'){
    run(s,24)
    assert.equal(z.gunner,a.id);assert.equal(z.team,b.team)
    assert.ok(s.shots.some(q=>q.owner===a.id))
    run(s,103);assert.equal(z.gunner,undefined)
  }else{
    assert.equal(z.raider,undefined);assert.equal(z.gunner,undefined)
    if(guard!=='left')assert.ok(s.events.some(e=>e.duel?.includes('抓到')))
  }
})

for(const reverse of [true,false])test('sonar plants a false echo and returns the old source, reverse seats '+reverse,()=>{
  const s=play('fuse'),[a,b]=reverse?[...s.players].reverse():s.players
  move(a,525,169);move(b,710,169)
  step(s,{[a.id]:{deploy:2}})
  assert.deepEqual(a.pulse.dots,[[710,169]])
  assert.ok(b.echoUntil>s.t)
  move(a,545,169);move(b,780,169)
  step(s,{[b.id]:{deploy:2,ax:-1}})
  assert.deepEqual(b.pulse.dots,[[525,169]])
  assert.notDeepEqual(a.pulse.dots,[[710,169]])
  assert.notDeepEqual(a.pulse.dots,[[780,169]])
  assert.equal(b.scan,false);assert.equal(a.echoUntil,undefined)
  run(s,82)
  assert.equal(a.pulse,undefined);assert.equal(b.pulse,undefined)
})
test('simultaneous or late sonar uses never get a free counter',()=>{
  for(const late of [false,true]){
    const s=play('fuse'),[a,b]=s.players
    move(a,525,169);move(b,710,169)
    step(s,{p0:{deploy:2},p1:{deploy:late?0:2}})
    if(late){run(s,40);step(s,{p1:{deploy:2}})}
    assert.deepEqual(a.pulse.dots,[[710,169]])
    assert.ok(!b.pulse.back&&!a.pulse.back)
    assert.equal(b.echoUntil,undefined);assert.equal(a.echoUntil,undefined)
  }
})
