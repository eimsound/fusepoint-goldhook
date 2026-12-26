import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,snapshot,step} from '../dist/js/sim.js'
import {createRange,rangePanel,updateRange} from '../dist/js/fuse-range.js'
import {receiveInput,consumeInputs,settings} from '../dist/js/room.js'
import {GUNS,GRENADES,canShop,role} from '../dist/js/fuse-arms.js'
import {mapFor,clear,R} from '../dist/js/fuse-map.js'
import {citation} from '../dist/js/fuse-calls.js'
import {renderHUD} from '../dist/js/fuse-view.js'

const roster=[{id:'you',name:'玩家',skin:2,points:41},{id:'friend',name:'伙伴',skin:1}]
function range(options={}){
  const s=createRange('you',roster,{seed:841,...options})
  const room={game:s,tick:0,inputs:{}},[p,...targets]=s.players
  const aim=(q,head=false)=>{
    const x=q.x-p.x,y=q.y-p.y,d=Math.hypot(x,y)
    return {ax:x/d,ay:y/d,pitch:head?Math.atan2(5,d):0}
  }
  const tick=(key={})=>{
    receiveInput(room,'you',{deal:s.deal,ax:Math.cos(p.angle),ay:Math.sin(p.angle),...key})
    step(s,room.inputs,1/30)
    consumeInputs(room);room.tick++
  }
  const run=(n,key)=>{for(let i=0;i<n;i++)tick(key)}
  const op=(...ops)=>tick({ops})
  return {s,p,targets,r:s.range,tick,run,aim,op}
}

test('only the local range factory can activate a drill, even with range options or control messages in a room',()=>{
  const opts={modes:['fuse'],map:'deck',rounds:12,rules:'classic',range:true,seed:841}
  assert.equal(settings(opts).range,undefined)
  const s=createGame(roster,opts)
  assert.equal(s.range,undefined)
  const ready=Object.fromEntries(s.players.map(p=>[p.id,{deal:s.deal,ops:['ready']}]))
  for(let i=0;i<500&&s.phase!=='play';i++)step(s,ready)
  const p=s.players[0],team=s.raid.attacker
  step(s,{you:{deal:s.deal,ops:['range:move','range:side','range:supply','range:home']}})
  assert.equal(s.range,undefined);assert.equal(s.raid.attacker,team)
  assert.equal(p.money,800);assert.equal(p.inv,0)
  assert.equal(Object.keys(p.bag).length,0)
  for(let i=0;i<701;i++)step(s)
  assert.ok(!canShop(s,p))
})
test('an isolated range stays live beyond the round clock, never carrying or awarding party points',()=>{
  const {s,p,r,targets,run}=range()
  assert.equal(s.map,'deck');assert.equal(s.phase,'play')
  assert.equal(s.raid.carrier,null)
  assert.deepEqual(targets.map(q=>Math.round(Math.hypot(p.x-q.x,p.y-q.y)/20)),[6,15,30])
  assert.ok(targets.every(q=>q.team!==p.team&&clear(p,q,0,mapFor(s.map).walls)))
  assert.ok(!s.players.some(q=>q.id==='friend'))
  assert.equal(s.players.length,4)
  run(3900)
  assert.ok(s.t>125&&s.phase==='play'&&canShop(s,p))
  assert.equal(s.stage,1)
  assert.equal(s.raid.winner,-1)
  assert.equal(p.points,0);assert.equal(p.score,0)
  assert.equal(p.hp,p.maxHp);assert.ok(p.inv>0)
  assert.equal(r.shots,0)
  assert.deepEqual(s.lastModeResult,[])
  assert.equal(snapshot(s,'you')._,undefined)
})
test('a real headshot creates the normal kill badge and the same target can fall again',()=>{
  const {s,p,targets,r,tick,op,run,aim}=range(),q=targets[1]
  for(let i=1;i<=2;i++){
    tick({...aim(q,true),fire:true})
    assert.ok(q.dead)
    assert.equal(r.shots,i);assert.equal(r.hits,i)
    assert.equal(r.damage,100*i);assert.equal(r.kills,i);assert.equal(r.headshots,i)
    assert.equal(s.raid.feed[0].serial,i)
    assert.ok(citation(s,'you')?.head)
    assert.equal(p.score,0)
    run(40)
    assert.equal(q.dead,0);assert.equal(q.hp,100)
  }
  tick({ax:-1,ay:0,fire:true})
  assert.equal(r.shots,3);assert.equal(r.hits,2)
  assert.equal(r.marks.at(-1).hit,false)
  op('range:reset')
  assert.equal(r.shots+r.kills+r.hits+r.headshots+r.damage,0)
  assert.equal(r.marks.length,0);assert.equal(citation(s,'you'),null)
})
test('shotgun pellets count as a single accurate discharge, and a group plot stays bounded during a long spray',()=>{
  const {s,targets,r,tick,op,run,aim}=range()
  op('buy:nova');run(15)
  tick({...aim(targets[0]),fire:true})
  assert.ok(s.events.filter(e=>e.kind==='pellet').length>=1)
  assert.equal(r.shots,1);assert.equal(r.hits,1)
  assert.ok(r.damage>0)
  op('buy:negev');run(35)
  run(145,{fire:true,ax:-1,ay:0})
  assert.equal(r.marks.length,48);assert.ok(r.shots>48&&r.hits<=r.shots)
  assert.ok(r.marks.every(v=>Number.isFinite(v.x+v.y)))
})
test('moving targets strafe within clear lanes, stop on request and accept armour',()=>{
  const {s,p,targets,r,op,run,tick}=range(),start=targets.map(q=>[q.x,q.y])
  const walls=mapFor(s.map).walls
  op('range:move','range:armor')
  assert.ok(r.moving&&targets.every(q=>q.armor===100&&q.helmet))
  const moved=new Set()
  for(let j=0;j<220;j++){
    tick()
    for(const [i,q] of targets.entries()){
      assert.ok(clear(q,q,R-.01,walls))
      assert.ok(clear(p,q,0,walls))
      if(Math.hypot(q.x-start[i][0],q.y-start[i][1])>7)moved.add(i)
    }
  }
  assert.equal(moved.size,3)
  op('range:move');run(90)
  for(const [i,q] of targets.entries())assert.ok(Math.hypot(q.x-start[i][0],q.y-start[i][1])<1)
  op('range:armor');assert.ok(targets.every(q=>!q.helmet&&!q.armor))
})
test('both sides of the shop are available anywhere with a live magazine and unlimited reserve',()=>{
  const {s,p,r,op,tick,run}=range()
  const x=p.x,y=p.y,angle=p.angle
  run(32,{y:1});assert.ok(Math.hypot(p.x-x,p.y-y)>78)
  assert.ok(canShop(s,p))
  op('buy:m4');assert.equal(p.gun,'ak')
  op('range:side','buy:m4');assert.equal(role(s,p),1);assert.equal(p.gun,'m4')
  run(15);tick({fire:true});assert.equal(p.ammo,29)
  tick({deploy:1});assert.ok(p.reload>0)
  run(96);assert.equal(p.ammo,30);assert.equal(p.reserve,GUNS.m4.reserve)
  tick({fire:true});op('range:supply');assert.equal(p.ammo,p.mag)
  op('range:home')
  assert.equal(r.home,2);assert.equal(r.shots,2)
  assert.ok(Math.hypot(p.x-x,p.y-y)<.01)
  assert.ok(Math.abs(p.angle-angle)<.001)
  for(const w of Object.values(GUNS)){
    if(w.side>=0&&w.side!==r.side)op('range:side')
    if(w.id==='knife'||p.guns[w.slot]?.id===w.id)op('slot:'+w.slot)
    else op('buy:'+w.id)
    assert.equal(p.gun,w.id);assert.equal(p.money,16000)
  }
})
test('all five utilities remain available and the standard three pin-and-release throws retain distinct speeds',()=>{
  const {s,p,r,op,tick,run}=range()
  for(const id of Object.keys(GRENADES)){
    op('buy:'+id);assert.equal(p.slot,4);assert.equal(p.nade,id)
  }
  const speeds=[]
  for(const [power,buttons] of [['short',{ads:true}],['medium',{fire:true,ads:true}],['long',{fire:true}]]){
    op('buy:he');run(14)
    run(16,buttons)
    assert.equal(p.pin,1)
    assert.equal(p.throwPower,power)
    assert.equal(s.raid.grenades.length,0)
    tick()
    const g=s.raid.grenades[0]
    assert.ok(g&&p.throwing)
    speeds.push(Math.hypot(g.vx,g.vy))
    run(52);assert.equal(p.bag.he,1);assert.equal(p.slot,1)
    assert.equal(p.hp,100)
    assert.equal(r.shots,0);assert.equal(r.hits,0)
  }
  assert.ok(speeds[0]<speeds[1]&&speeds[1]<speeds[2])
})
test('the local controls and the actual canvas show the drill, live distances and traces without objective arrows',t=>{
  const {s,p,tick}=range()
  tick({fire:true})
  const html=rangePanel()
  for(const op of ['home','move','side','reset','armor','supply'])assert.ok(html.includes('data-range="'+op+'"'))
  assert.ok(!rangePanel(true).includes('<kbd>'))
  const fields=new Map()
  const get=id=>{
    if(!fields.has(id))fields.set(id,{textContent:'',querySelector:()=>null})
    return fields.get(id)
  }
  const old=globalThis.document
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document})
  globalThis.document={getElementById:get}
  updateRange({touchMode:false},s,p)
  assert.match(get('timer').textContent,/试枪场/)
  assert.equal(get('rgPercent').textContent,'100%')
  const labels=[]
  const c=new Proxy({fillText:value=>labels.push(value),measureText:()=>({width:36})},{get:(o,k)=>o[k]??(()=>{})})
  renderHUD(c,s,p.id,1280,720,p.angle,false,1/30,{f:560})
  for(const label of ['6 m','15 m','30 m','弹着 1'])assert.ok(labels.includes(label),label)
  assert.ok(!labels.includes('A')&&!labels.includes('B'))
})
