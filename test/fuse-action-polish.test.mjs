import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,snapshot} from '../dist/js/sim.js'
import {receiveInput,consumeInputs,trimFloats} from '../dist/js/room.js'
import {equip,fullGun,GUNS,MATCH} from '../dist/js/fuse-arms.js'
import {THROW} from '../dist/js/fuse-round.js'
import {createRange} from '../dist/js/fuse-range.js'

// Drive the room, including down and up packets that land in the same tick.
function arena(rules,hz,id='ak',map='deck'){
  const seats=['a','b'].map((id,skin)=>({id,name:id,skin}))
  const s=createGame(seats,{modes:['fuse'],rules,rounds:12,map,seed:4,teams:{a:0,b:1}})
  const room={game:s,inputs:{},tick:0},[p,q]=s.players
  const tick=(key={},other={})=>{
    for(const k of Array.isArray(key)?key:[key])receiveInput(room,p.id,{deal:s.deal,ax:1,...k})
    receiveInput(room,q.id,{deal:s.deal,ax:-1,...other})
    room.tick++;step(s,room.inputs,1/hz);consumeInputs(room)
  }
  const run=(n,...inputs)=>{for(let i=0;i<n;i++)tick(...inputs)}
  const ready={ops:['ready'],choice:0}
  while(s.phase!=='play'&&room.tick<hz*10)tick(ready,ready)
  assert.equal(s.phase,'play')
  p.augments=[];q.augments=[];q.inv=999
  p.guns[GUNS[id].slot]=fullGun(id);equip(p,GUNS[id].slot,0)
  const z=s.raid.sites[0],onSite=who=>Object.assign(who,{x:z.x,y:z.y})
  const view=()=>JSON.parse(JSON.stringify(snapshot(s,p.id),trimFloats))
  return {s,p,q,tick,run,z,onSite,view}
}

for(const rules of ['classic','hex'])for(const hz of [30,60]){
  const label=rules+' '+hz+' Hz · '
  test(label+'a quick toss during draw remembers the press and release, with the full pin time',()=>{
    for(const [power,key] of [['long',{fire:true}],['short',{ads:true}],['medium',{fire:true,ads:true}]]){
      const {s,p,tick,run}=arena(rules,hz)
      p.bag={flash:2}
      tick({ops:['slot:4']});tick([key,{}])
      let pulled=0
      for(let i=0;i<hz&&!p.throwing;i++){
        tick()
        if(!pulled&&p.pin)pulled=s.t
      }
      assert.ok(pulled&&p.throwing>0)
      assert.ok(s.t-pulled+1/hz>=THROW.pin-1e-6)
      assert.equal(s.events.find(e=>e.type==='throw')?.power,power)
      run(Math.ceil(THROW.follow*hz)+1)
      assert.equal(p.slot,1);assert.equal(p.bag.flash,1)
      assert.equal(s.raid.grenades.length,1)
    }
  })
  test(label+'stowing the grenade or losing control cancels even a buffered toss',()=>{
    for(const op of ['safe','slot:2',null]){
      const {s,p,tick,run}=arena(rules,hz)
      p.bag={he:1}
      tick({ops:['slot:4']});tick([{fire:true},{}])
      if(op)tick({ops:[op]})
      else step(s,{},1/hz)
      run(hz)
      assert.equal(s.raid.grenades.length,0);assert.equal(p.bag.he,1)
      assert.equal(p.pin,0)
      if(op==='slot:2'){tick({ops:['slot:4']});run(hz);assert.equal(p.bag.he,1)}
    }
  })
  test(label+'releasing a rifle trigger or a scope after the swap cannot toss a grenade',()=>{
    for(const key of [{fire:true},{ads:true}]){
      const {s,p,tick,run}=arena(rules,hz,'awp')
      p.bag={he:1}
      tick(key);tick({...key,ops:['slot:4']});run(hz)
      assert.equal(p.slot,4);assert.equal(p.bag.he,1)
      tick([{fire:true},{}]);run(Math.ceil(THROW.pin*hz))
      assert.equal(s.raid.grenades.length,1)
    }
  })
  test(label+'a held R8 trigger charges once after draw, releasing early cancels it',()=>{
    for(const held of [true,false]){
      const {p,tick,run}=arena(rules,hz,'r8')
      tick({ops:['slot:3']});tick({ops:['slot:2']})
      run(hz/2,{fire:true});assert.equal(p.charge,0)
      run(hz*2,{fire:held})
      assert.equal(p.ammo,p.mag-Number(held));assert.equal(p.charge,0)
    }
  })
  test(label+'dropping a hot rifle frees the sidearm but picking it back up does not reset the bolt',()=>{
    const {p,tick,run}=arena(rules,hz,'awp')
    tick({fire:true})
    const bolt=p.fireCd
    tick({ops:['drop']})
    assert.equal(p.gun,'glock');assert.equal(p.fireCd,p.draw)
    run(Math.ceil(p.draw*hz));tick({fire:true})
    assert.equal(p.ammo,p.mag-1)
    tick({ops:['take']})
    assert.equal(p.gun,'awp')
    assert.ok(p.fireCd>=bolt-.5)
    assert.equal(p.ammo,p.mag-1)
  })
  test(label+'an empty rifle with reserve ammo starts a new reload on demand after a swap',()=>{
    const {p,tick,run}=arena(rules,hz)
    p.ammo=1;tick({fire:true})
    assert.ok(p.reload>0)
    tick({ops:['slot:2']});tick({ops:['slot:1']});run(hz)
    assert.equal(p.ammo,0)
    tick([{fire:true},{}]);assert.ok(p.reload>0)
    run(Math.ceil(GUNS.ak.reload*hz)+1)
    assert.equal(p.ammo,p.mag);assert.equal(p.reserve,GUNS.ak.reserve-p.mag)
  })
  test(label+'planting prevents a reload and discards stale burst rounds',()=>{
    const {s,p,tick,run,z,onSite,view}=arena(rules,hz,'glock')
    onSite(p)
    tick({ops:['burst'],fire:true});assert.equal(p.burstLeft,2)
    run(hz*2,{use:true})
    const before=z.plant
    tick({use:true,deploy:1})
    assert.ok(z.plant>before);assert.equal(p.reload,0)
    assert.equal(view().players[0].work,1)
    run(hz*2,{use:true})
    assert.equal(s.raid.planted,0)
    assert.equal(p.ammo,p.mag-1);assert.equal(p.burstLeft,0)
  })
  test(label+'a defuse interrupts reload and holds its progress through competing inputs',()=>{
    const {s,q,tick,run,z,onSite}=arena(rules,hz)
    onSite(q);q.ammo=4;q.kit=true
    Object.assign(s.raid,{planted:0,fuse:40,charge:{x:z.x,y:z.y,elev:0}})
    tick({}, {deploy:1});assert.ok(q.reload>0)
    run(hz*MATCH.kit-1,{}, {use:true,deploy:1,fire:true})
    assert.equal(q.work,2);assert.equal(q.ammo,4);assert.equal(q.reload,0)
    assert.equal(s.raid.winner,-1)
    tick({}, {use:true})
    assert.equal(s.raid.winner,q.team)
  })
  test(label+'a real jump interrupts the plant and a held jump cannot repeat after landing',()=>{
    const {p,tick,run,z,onSite}=arena(rules,hz,'awp')
    onSite(p);run(hz,{use:true,ads:true})
    assert.ok(z.plant>0);assert.equal(p.ads,false)
    tick({jump:true,use:true})
    assert.ok(p.air>0);assert.equal(p.work,0);assert.equal(z.plant,0)
    run(hz,{jump:true,use:true})
    assert.equal(p.air,0);assert.ok(z.plant>0&&z.plant<.2)
  })
}

test('a second room tap in the following tick is distinct from a held trigger',()=>{
  const {p,tick,run}=arena('classic',30,'dual')
  tick([{fire:true},{}]);tick([{fire:true},{}]);run(20)
  assert.equal(p.ammo,p.mag-2)
})

test('one packet spanning several physics steps never repeats a released trigger',()=>{
  for(const id of ['dual','glock','ak','r8']){
    const {s,p}=arena('classic',30,id)
    const room={game:s,inputs:{},tick:1}
    for(const fire of [true,false])receiveInput(room,p.id,{deal:s.deal,fire})
    step(s,room.inputs,.21)
    assert.equal(p.mag-p.ammo,id==='r8'?0:1,id)
    assert.equal(p.charge,0)
  }
})

test('returning to the practice line clears a press stored during a grenade draw',()=>{
  const s=createRange('me'),p=s.players[0]
  const tick=key=>step(s,{me:{deal:s.deal,...key}})
  tick({ops:['slot:4']});tick({fire:true});tick({ops:['range:home']})
  for(let i=0;i<30;i++)tick({})
  assert.equal(p.slot,4);assert.equal(p.pin,0)
  assert.equal(s.raid.grenades.length,0)
})

test('a jump tapped near the end of a grounded dash is carried into the first free step',()=>{
  for(const hz of [30,60])for(const map of ['deck','de_dust2']){
    const {p,tick,run}=arena('hex',hz,'ak',map)
    p.augments=['agile'];p.canDash=true
    tick({dash:true});run(Math.floor(.1*hz)-1)
    assert.ok(p.dashing>0)
    tick([{jump:true},{}]);run(Math.floor(.13*hz))
    assert.ok(p.air>0,map+' at '+hz+' Hz')
    run(hz);assert.equal(p.air,0)
  }
})
