import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,snapshot} from '../dist/js/sim.js'
import {aimTarget,hint,summary,EFFECTS,start as spawnMatch} from '../dist/js/fuse.js'
import {RUNES,CHANGE} from '../dist/js/runes.js'
import {W,H,WALLS,clear,raycast,R} from '../dist/js/fuse-map.js'

const roster=(count,bot=false)=>Array.from({length:count},(_,i)=>({id:'f'+i,skin:i,name:'队员'+i,bot}))
function run(g,n=1,keys={}){for(let i=0;i<n;i++)step(g,keys,1/30)}
function start(n=2,card='leg'){
  const g=createGame(roster(n),{modes:['fuse'],seed:81})
  assert.equal(g.phase,'augment')
  for(const p of g.players)p.offers[0]=card
  const choices=Object.fromEntries(g.players.map(p=>[p.id,{deal:g.deal,choice:0}]))
  for(let i=0;i<210&&g.phase!=='play';i++)step(g,choices)
  assert.equal(g.phase,'play')
  const a=g.players.find(q=>q.team===g.raid.attacker)
  const b=g.players.find(q=>q.team!==g.raid.attacker)
  return {g,a,b}
}
function lane(a,b){
  Object.assign(a,{x:525,y:169,angle:0})
  Object.assign(b,{x:805,y:169,angle:Math.PI})
}
function fire(g,a,keys={}){
  run(g,1,{[a.id]:{fire:true,ax:1,ay:0,...keys}})
}

test('Firework market shares collision geometry with sight rays and blocks dashes',()=>{
  assert.equal(raycast(80,200,1,0).d,90)
  assert.equal(raycast(80,200,-1,0).d,80)
  assert.equal(raycast(400,200,0,-1).d,79)
  assert.equal(clear({x:80,y:200},{x:400,y:200}),false)
  assert.equal(clear({x:20,y:50},{x:350,y:50}),true)
  const {g,a,b}=start()
  Object.assign(a,{x:80,y:200,angle:0});Object.assign(b,{x:280,y:200})
  assert.equal(aimTarget(g,a),null)
  run(g,8,{[a.id]:{dash:true,x:1,fire:true,ax:1,ay:0}})
  assert.equal(a.x,170-R)
  assert.equal(b.hp,b.maxHp)
})
test('An angled tracer clears a low crate and strikes the taller wall beyond',()=>{
  const d=Math.hypot(4,1),dx=-4/d,dy=1/d
  const low=raycast(1150,244,dx,dy,.2)
  const high=raycast(1150,244,dx,dy,.245)
  assert.equal(WALLS[low.index].height,59)
  assert.equal(WALLS[high.index].height,111)
  assert.ok(low.d<high.d)
  const {g,a}=start()
  Object.assign(a,{x:1150,y:244})
  fire(g,a,{ax:dx,ay:dy,pitch:Math.atan(.245),ads:true})
  const e=g.events.filter(e=>e.type==='fire').at(-1)
  assert.ok(Math.abs(e.tx-892)<.1 && e.tz>90 && e.tz<111)
})

test('Pitch changes the projected impact, head bonus and ground miss; ADS slows movement',()=>{
  const {g,a,b}=start()
  lane(a,b)
  fire(g,a,{pitch:.1})
  assert.equal(b.hp,b.maxHp)
  assert.equal(aimTarget(g,a),null)
  run(g,7)
  fire(g,a,{pitch:.018,ads:true})
  assert.equal(b.hp,65)
  assert.equal(a.ads,true)
  assert.equal(aimTarget(g,a),b)
  assert.equal(g.events.filter(e=>e.type==='hit').at(-1).head,true)
  const shot=g.events.filter(e=>e.type==='fire').at(-1)
  assert.ok(shot.tz>33&&shot.tz<=42)
  run(g,7)
  fire(g,a,{pitch:-.6})
  assert.equal(b.hp,65)
  assert.ok(g.events.filter(e=>e.type==='fire').at(-1).tz<1e-6)
  run(g,7)
  fire(g,a)
  assert.equal(b.hp,43)
  const x=a.x
  run(g,1,{[a.id]:{x:1,ads:true}})
  const moved=a.x-x
  run(g,1,{[a.id]:{x:1}})
  assert.ok(moved>0&&a.x-x-moved>moved)
})
test('Assisted fire, manual reload, knockout and respawn',()=>{
  const {g,a,b}=start()
  lane(a,b)
  fire(g,a,{ax:0})
  assert.equal(a.aimLock,b.id)
  assert.equal(b.hp,78)
  run(g,1,{[a.id]:{deploy:1}})
  assert.ok(a.reload>0)
  run(g,36)
  assert.equal(a.ammo,a.mag)
  run(g,22,{[a.id]:{fire:true,ax:1}})
  assert.equal(a.kills,1)
  assert.ok(b.dead>0)
  run(g,83)
  assert.equal(b.dead,0)
  assert.equal(b.hp,b.maxHp)
  assert.ok(b.inv>0)
})
test('Late plant grants a full fuse, defuse is interruptible and teams swap at halftime',()=>{
  const {g,a,b}=start()
  g.left=2.1
  const z=g.raid.sites[1],team=a.team
  Object.assign(a,{x:z.x,y:z.y})
  run(g,47)
  assert.equal(g.raid.planted,1)
  assert.ok(g.left>7.9&&g.raid.overtime)
  assert.match(hint(snapshot(g,b.id),b),/加时/)
  Object.assign(a,{x:z.x-123,y:z.y});Object.assign(b,{x:z.x,y:z.y})
  run(g,25)
  const before=g.raid.defuse
  fire(g,a)
  run(g,6)
  assert.ok(g.raid.defuse<before)
  run(g,78)
  assert.equal(b.defuses,1)
  assert.equal(g.raid.teams[b.team],1)
  run(g,45)
  assert.equal(g.phase,'augment')
  assert.equal(g.half,2)
  const pts=b.score
  for(let i=0;i<650&&g.phase!=='play';i++)step(g)
  assert.equal(g.phase,'play')
  assert.equal(a.team,team)
  assert.equal(g.raid.attacker,b.team)
  assert.equal(b.score,pts)
  assert.ok(a.augments.length>=2)
})
test('A held festival site detonates; each side resets and only keeps earned points',()=>{
  const {g,a,b}=start()
  const z=g.raid.sites[0]
  Object.assign(a,{x:z.x,y:z.y})
  run(g,298)
  assert.equal(g.raid.teams[a.team],1)
  assert.equal(g.raid.winner,a.team)
  assert.equal(a.plants,1)
  assert.ok(a.score>b.score)
  run(g,42)
  assert.equal(g.raid.planted,-1)
  assert.equal(g.raid.defuse,0)
  assert.ok(g.raid.sites.every(z=>!z.plant))
})
test('Automatic attackers reach sites and full seeded matches finish for ten participants',()=>{
  const g=createGame(roster(10,true),{modes:['fuse'],seed:2004,difficulty:'normal'})
  const stages=new Map()
  for(let i=0;i<6300&&g.phase!=='result';i++){
    step(g)
    if(g.phase!=='play'||i%8)continue
    stages.set(g.stage,[g.level,g.raid.attacker])
    for(const p of g.players){
      assert.ok(p.x>=R&&p.x<=W-R&&p.y>=R&&p.y<=H-R)
      assert.ok(!WALLS.some(w=>p.x>w.x-R&&p.x<w.x+w.w+R&&p.y>w.y-R&&p.y<w.y+w.h+R))
      assert.ok(Number.isFinite(p.hp)&&p.hp>=0&&p.hp<=p.maxHp)
    }
  }
  assert.equal(g.phase,'result')
  assert.deepEqual([...stages.values()],[[3,0],[7,1],[11,0],[15,1]])
  assert.ok(g.raid.teams[0]+g.raid.teams[1]>=4)
  assert.ok(g.players.some(p=>p.plants>0))
  assert.ok(g.players.some(p=>p.kills>0))
  assert.ok(g.players.every(p=>p.augments.length>=4))
  assert.match(summary(g,g.players[0]),/击倒/)
})

function equip(keys,n=2){
  const {g}=start(n)
  for(const p of g.players)p.augments=keys.slice()
  spawnMatch(g,g._.api)
  const a=g.players.find(q=>q.team===g.raid.attacker)
  const b=g.players.find(q=>q.team!==g.raid.attacker)
  lane(a,b)
  return {g,a,b}
}

test('All 33 gameplay runes have descriptions and are present in the common draft',()=>{
  const ids=Object.keys(RUNES).filter(id=>!(id in CHANGE))
  assert.equal(ids.length,33)
  assert.deepEqual(Object.keys(EFFECTS).sort(),ids.sort())
  for(const id of ids)assert.ok(EFFECTS[id].length>0&&EFFECTS[id].length<=37,id)
})
test('Damage, haste, growth and power runes stack and alter cooldown and body size',()=>{
  const {g,a,b}=equip(['power','giant','swift','bread','haste','agile'])
  assert.equal(a.maxHp,135)
  assert.equal(a.giant,1.25)
  assert.ok(a.fireMax<.05&&a.dashMax<.81)
  fire(g,a)
  assert.equal(b.hp,105)
  const dash=equip(['punch'])
  dash.a.dashCd=2
  fire(dash.g,dash.a)
  assert.ok(dash.a.dashCd<.75)
  assert.equal(dash.a.fireCd,0)
})
test('Long distant shots respect range, bonus damage, true missiles and cooldown refunds',()=>{
  for(const [perks,amount] of [[[],0],[['scope'],0],[['scope2'],22],[['scope2','magic'],28],[['scope2','far','sniper'],39]]){
    const {g,a,b}=equip(perks)
    // The long lane between the west crates, now that no aisle crosses the deck.
    Object.assign(a,{x:320,y:20});Object.assign(b,{x:320,y:700})
    assert.equal(a.range,perks.includes('scope2')?750:perks.includes('scope')?675:600)
    fire(g,a,{ax:0,ay:1})
    assert.equal(100-b.hp,amount,perks.toString())
    if(perks.includes('sniper'))assert.ok(a.fireCd<.05)
  }
})
test('Chain and area projectiles jump between visible enemies only',()=>{
  const {g,a,b}=equip(['hex','inferno','triple','typhoon'],6)
  const friends=g.players.filter(p=>p!==a&&p.team===a.team)
  const foes=g.players.filter(p=>p!==b&&p.team===b.team)
  Object.assign(friends[0],{x:620,y:169})
  Object.assign(foes[0],{x:805,y:220})
  Object.assign(foes[1],{x:805,y:105})
  fire(g,a)
  assert.equal(b.hp,41)
  assert.equal(foes[0].hp,29)
  assert.equal(foes[1].hp,41)
  for(const q of foes)assert.ok(q.slow>1)
  assert.equal(friends[0].hp,100)
})
test('Guaranteed critical shots repeat on-hit effects, stack speed and can crit with skills',()=>{
  const {g,a,b}=equip(['tempo','bracelet','glove','double','oil','hex'])
  assert.equal(a.crit,1)
  fire(g,a)
  assert.equal(b.hp,39)
  assert.equal(b.burn,2)
  assert.equal(a.tempo,2)
  run(g,16)
  assert.equal(b.hp,35)
  assert.ok(a.fireMax<.17)
  assert.equal(equip(['crit']).a.crit,.5)
})
test('Takedown buff and infinite haste scale, dance and beat empower repeated attacks',()=>{
  const {g,a,b}=equip(['excite','infinite','dance','beat'])
  fire(g,a)
  const cd=a.fireMax
  run(g,6)
  assert.ok(a.fireMax<cd&&a.dance===1)
  fire(g,a)
  assert.equal(b.hp,49)
  b.hp=1
  run(g,6);fire(g,a);run(g,1)
  assert.equal(a.kills,1)
  assert.ok(a.fireMax<.07&&a.rush)
  assert.ok(a.dashMax<2.7/1.6)
})
test('Every fourth attack and completed shot quests add bolts, twin attacks apply half-effect oil',()=>{
  const {g,a,b}=equip(['multi','light'])
  for(let i=1;i<=13;i++){
    b.hp=100
    fire(g,a)
    if(i===4)assert.equal(b.hp,42)
    if(i===12)assert.equal(a.multishot,1)
    if(i===13)assert.equal(b.hp,66)
    run(g,i===10?37:7)
  }
  const t=equip(['oil','twin'])
  fire(t.g,t.a)
  assert.equal(t.b.hp,67)
  assert.equal(t.b.burn,2)
  run(t.g,16)
  assert.equal(t.b.hp,64)
})
test('Movement buffs, slow resistance and trail blast react to damage and a dash',()=>{
  const {g,a,b}=equip(['earth','shadow','leg','home'])
  const x=a.x
  run(g,1,{[a.id]:{x:1,ads:true}})
  assert.ok(a.x-x>12)
  fire(g,b,{ax:-1})
  const at=a.x
  run(g,1,{[a.id]:{x:1,ads:true}})
  assert.ok(a.x-at<7&&a.x-at>6.8)
  Object.assign(b,{x:640,y:218-25})
  run(g,6,{[a.id]:{x:1,dash:true}})
  assert.equal(g.raid.trails.length,1)
  assert.equal(b.hp,100)
  const after=a.x
  run(g,1,{[a.id]:{x:1}})
  assert.ok(a.x-after>11)
  run(g,17)
  assert.equal(b.hp,54)
  assert.equal(g.raid.trails.length,0)
  run(g,1,{[a.id]:{x:Infinity,ay:NaN,pitch:Infinity,dash:true}})
  assert.ok([a.x,a.y,a.pitch,a.angle].every(Number.isFinite))
})
