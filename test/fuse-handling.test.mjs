import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step} from '../dist/js/sim.js'
import {receiveInput,consumeInputs} from '../dist/js/room.js'
import {GUNS,fullGun,equip} from '../dist/js/fuse-arms.js'
import {FEEL,cone,calm} from '../dist/js/fuse-guns.js'

const near=(x,y,epsilon=1e-6)=>assert.ok(Math.abs(x-y)<epsilon,x+' vs '+y)
// Use the same two seats and the room input path. An isolated firing lane lets
// us compare the two rules with no augment, independent of the draft RNG.
function lane(gun,{rules='hex',map='de_dust2',hz=30}={}){
  const roster=[0,1].map(i=>({id:'p'+i,skin:i,name:'射手'+i,bot:false}))
  const s=createGame(roster,{modes:['fuse'],map,seed:4,rules,rounds:12,teams:{p0:0,p1:1}})
  const room={game:s,inputs:{},tick:0},[p,q]=s.players
  function tick(key={},other={}){
    receiveInput(room,'p0',{deal:s.deal,ax:1,...key})
    receiveInput(room,'p1',{deal:s.deal,...other})
    room.tick++
    step(s,room.inputs,1/hz);consumeInputs(room)
  }
  const ready={choice:0,ops:['ready']}
  while(s.phase!=='play'&&room.tick<hz*10)tick(ready,ready)
  assert.equal(s.phase,'play')
  p.augments=[];q.augments=[]
  q.inv=999
  p.guns[GUNS[gun].slot]=fullGun(gun)
  equip(p,GUNS[gun].slot,0)
  function run(n,key={}){for(let i=0;i<n;i++)tick(key)}
  return {s,p,q,tick,run}
}
const handling=p=>[p.x,p.y,p.elev,p.air,p.vx,p.vy,p.walk,p.ads,p.recoil,p.recoilX,p.recoilY,p.cone,p.gun,p.ammo,p.reserve,p.draw,p.reload,p.fireCd]

test('without an augment every weapon uses the same movement, zoom, recoil and trigger in both rules',()=>{
  for(const id of Object.keys(GUNS)){
    const a=lane(id,{rules:'classic'}),b=lane(id)
    for(let i=0;i<45;i++){
      const key={x:i<15?1:i<18?-1:0,ads:i<24,fire:i===1||i>=9&&i<23,jump:i===19,crouch:i>26,deploy:i===31?1:0}
      a.tick(key);b.tick(key)
      assert.deepEqual(handling(a.p),handling(b.p),id+' tick '+i)
    }
  }
})

test('right click cannot shrink a rifle cone without a scope, and scoping waits for a reload',()=>{
  for(const rules of ['classic','hex']){
    const a=lane('ak',{rules}),b=lane('ak',{rules}),c=lane('awp',{rules})
    a.run(16,{x:1});b.run(16,{x:1,ads:true})
    assert.deepEqual(handling(a.p),handling(b.p))
    assert.ok(!b.p.ads&&b.p.cone>.17)
    c.tick({ads:true});assert.ok(c.p.ads)
    c.p.ammo--;c.tick({deploy:1,ads:true});assert.ok(!c.p.ads&&c.p.reload>0)
  }
})

test('continuous fire never restarts a spray between ticks, even at a fractional fire interval',()=>{
  for(const hz of [30,60])for(const id of ['ak','m4','mp9','famas','negev']){
    const {p,tick,run}=lane(id,{hz}),w=GUNS[id]
    let shots=0
    const limit=Math.min(30,w.mag)
    for(let i=0;shots<limit&&i<hz*4;i++){
      const ammo=p.ammo
      tick({fire:true})
      if(p.ammo===ammo)continue
      const due=shots*60/w.rpm
      assert.ok(i/hz>=due-1e-6&&i/hz<due+1/hz+1e-6,id+' shot '+(shots+1)+' at '+i/hz)
      assert.equal(p.recoil,++shots,id+' spray at '+hz+' Hz')
    }
    assert.equal(shots,limit)
    run(2*hz)
    assert.ok(p.recoil<.05&&Math.abs(p.recoilX)+Math.abs(p.recoilY)<.002)
  }
})

test('a single trigger press is one pistol shot, three burst shots, or a charged shot after the hold',()=>{
  for(const id of ['glock','usp','deagle']){
    const {p,tick,run}=lane(id)
    run(20,{fire:true});assert.equal(p.ammo,GUNS[id].mag-1)
    tick();tick({fire:true});assert.equal(p.ammo,GUNS[id].mag-2)
  }
  for(const id of ['glock','famas']){
    const {p,tick,run}=lane(id)
    tick({ops:['burst'],fire:true});run(12)
    assert.equal(p.ammo,GUNS[id].mag-3)
    assert.equal(p.burstLeft,0)
  }
  const {p,tick,run}=lane('r8')
  run(3,{fire:true});tick()
  assert.equal(p.ammo,p.mag)
  run(7,{fire:true});assert.equal(p.ammo,p.mag-1)
})

test('a fresh pistol has no leftover rifle punch or reload and its draw time is the same in both rules',()=>{
  for(const rules of ['classic','hex']){
    const {p,tick,run}=lane('ak',{rules})
    run(26,{fire:true});assert.ok(p.recoilY>.1)
    const ammo=p.ammo
    tick({deploy:1});assert.ok(p.reload>0)
    tick({ops:['slot:2']})
    assert.equal(p.gun,'glock');assert.equal(p.reload,0)
    assert.equal(p.recoil,0);assert.equal(p.recoilX,0);assert.equal(p.recoilY,0)
    assert.equal(p.guns[1].ammo,ammo)
    near(p.draw,FEEL.glock.draw*.75-1/30)
    run(20);tick({fire:true});assert.equal(p.ammo,p.mag)
    tick();assert.equal(p.ammo,p.mag-1)
  }
})

test('the sidearm draws while the rifle bolt cycles, switching back cannot skip its recovery',()=>{
  const {p,tick}=lane('awp')
  tick({fire:true})
  const bolt=p.fireCd
  tick({ops:['slot:2']})
  near(p.fireCd,p.draw);assert.ok(p.fireCd<bolt)
  tick({ops:['slot:1']})
  assert.equal(p.gun,'awp')
  assert.ok(p.fireCd>=bolt-2/30-1e-6)
  assert.equal(p.ammo,p.mag-1)
})

test('tube shotguns feed one shell at a time without adding a tick to each insertion',()=>{
  for(const id of ['nova','xm','sawed']){
    const {p,tick}=lane(id),w=GUNS[id]
    p.ammo=0;tick({deploy:1})
    for(let i=1;i<=Math.ceil(w.reload*w.mag*30);i++){
      tick()
      assert.equal(p.ammo,Math.min(w.mag,Math.floor(i/(30*w.reload)+1e-6)),id+' at '+i)
      assert.equal(p.ammo+p.reserve,w.reserve)
    }
    assert.equal(p.reload,0)
  }
})

test('a loaded shell interrupts immediately and a tap just before the first shell is not lost',()=>{
  for(const id of ['nova','xm','sawed']){
    const {p,tick,run}=lane(id),w=GUNS[id]
    p.ammo=3;tick({deploy:1});run(3)
    tick({fire:true})
    assert.equal(p.ammo,2);assert.equal(p.reserve,w.reserve);assert.equal(p.reload,0)
    run(35);p.ammo=0;tick({deploy:1})
    run(Math.ceil(w.reload*30)-5)
    tick({fire:true});assert.equal(p.ammo,0);assert.equal(p.reserve,w.reserve)
    run(4)
    assert.equal(p.ammo,0);assert.equal(p.reserve,w.reserve-1)
    assert.ok(p.fireCd>0,'failed to fire '+id)
  }
})

test('knife alternate attacks have their own recovery without scope slowdown, with a distinct rear strike',()=>{
  for(const [rear,heavy,damage] of [[false,false,40],[false,true,70],[true,false,120],[true,true,150]]){
    const {s,p,q,tick}=lane('knife',{map:'deck'})
    Object.assign(p,{x:80,y:88,angle:0})
    Object.assign(q,{x:120,y:88,angle:rear?0:Math.PI,inv:0,hp:200,armor:0})
    tick({fire:!heavy,ads:heavy})
    assert.equal(q.hp,200-damage)
    assert.equal(s.events.find(e=>e.kind==='blade')?.heavy,heavy)
    assert.equal(p.ads,false)
    near(p.fireCd,heavy?.84:.4)
  }
})

test('a missed stab still sends the heavy swing to the first-person view',()=>{
  const {s,tick}=lane('knife')
  tick({ads:true})
  const event=s.events.find(e=>e.kind==='blade')
  assert.ok(event.heavy&&!event.body)
})

test('counter-strafing restores accuracy on the braking tick, earlier than coasting',()=>{
  for(const map of ['deck','de_dust2']){
    const stop=lane('ak',{map}),coast=lane('ak',{map})
    for(const g of [stop,coast])g.run(16,{x:1})
    stop.run(3,{x:-1});coast.run(3)
    const base=cone({},calm(),GUNS.ak)
    near(stop.p.cone,base.spread+base.miss,.0001)
    assert.ok(coast.p.cone>stop.p.cone*5)
    coast.run(12)
    near(coast.p.cone,stop.p.cone)
  }
})

test('a takeoff preserves momentum and airborne crouching adds the same height on both floor types',()=>{
  for(const map of ['deck','de_dust2']){
    const g=lane('ak',{map})
    g.run(16,{x:1})
    const vx=g.p.vx,ground=g.p.cone
    g.tick({jump:true,y:1})
    near(g.p.vx,vx,.1)
    assert.ok(g.p.vy>0&&g.p.vy<17)
    assert.ok(g.p.cone>ground,'jump cone lags on '+map)
    for(const crouch of [false,true]){
      const {p,tick,run}=lane('ak',{map})
      tick();const still=p.cone
      tick({jump:true})
      let height=0
      for(let i=0;i<40&&p.air>0;i++){tick({crouch});height=Math.max(height,p.air)}
      assert.equal(p.air,0)
      near(height/20,crouch?1.65:1.42,.02)
      assert.ok(p.cone>still,'no landing recovery on '+map)
      run(15);near(p.cone,still)
    }
  }
})

test('jump input just before landing queues one hop, holding it down never repeats',()=>{
  for(const map of ['deck','de_dust2'])for(const held of [false,true]){
    const {p,tick}=lane('ak',{map})
    let starts=0
    for(let i=0;i<60;i++){
      const up=!!p.air
      tick({jump:held||i===0||i===21})
      if(!up&&p.air)starts++
    }
    assert.equal(starts,held?1:2)
  }
})

for(const rules of ['hex','classic']){
  test(rules+' recovers the chosen weapon after a throw, without losing a late swap',()=>{
    for(const desired of [0,1,2,3,4]){
      const {p,s,tick,run}=lane('ak',{rules,map:'deck'})
      p.bag={he:1,smoke:1}
      tick({ops:['slot:2']});run(30)
      tick({ops:['slot:4']});run(25,{fire:true})
      tick()
      assert.ok(p.throwing>0)
      tick({ops:desired?['slot:1','slot:'+desired,'slot:5']:[]})
      assert.equal(p.slot,4)
      run(11)
      assert.equal(p.slot,desired||2)
      if(desired===4)assert.equal(p.nade,'smoke')
      assert.equal(s.raid.grenades.length,1)
      assert.equal(p.bag.he,0)
    }
  })
  test(rules+' keeps the first shot when a reload or an empty interaction overlaps the trigger',()=>{
    const {p,tick,run}=lane('ak',{rules,map:'deck'})
    p.ammo=9
    tick({deploy:1,fire:true})
    assert.equal(p.ammo,8)
    run(8)
    tick({use:true,fire:true})
    assert.equal(p.ammo,7)
    tick({deploy:1})
    assert.ok(p.reload>0)
  })
}
