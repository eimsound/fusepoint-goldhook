import test from 'node:test'
import assert from 'node:assert/strict'
import {ACTS,createFeast,stepFeast,snapshotFeast,snapshotLocalFeast} from '../dist/js/feast/index.js'
import {FeastBattle} from '../dist/js/feast/battle.js'
import {CAST} from '../dist/js/cast.js'

const roster=Array.from({length:8},(_,skin)=>({id:'p'+skin,name:'玩家'+skin,skin}))
const advance=s=>{s.left=0;stepFeast(s)}

test('OC names keep the original skin ids and order',()=>{
  assert.deepEqual(CAST.slice(0,2).map(c=>[c.id,c.name]),[['twintail','Miro'],['braid','MIE']])
})

test('a reconnect waits for the matching layout even if multiple updates omit it',()=>{
  const b=Object.create(FeastBattle.prototype)
  const receive=(levelId,level,phase='play')=>{
    const s={phase,levelId,level}
    b.incoming(s);b.state=s
    return s.level
  }
  const market={},rush={}
  assert.equal(receive(1,market),market)
  assert.equal(receive(1),market)
  assert.equal(receive(2),undefined)
  assert.equal(receive(2),undefined)
  assert.equal(receive(2,rush),rush)
  assert.equal(receive(2),rush)
  assert.equal(receive(2,undefined,'draft'),undefined)
})

test('practice clones a filtered layout once per act and skips it during drafts',()=>{
  const s=createFeast(roster,{seed:7,acts:ACTS.map(a=>a.id)})
  let cached
  for(const act of ACTS){
    const draft=snapshotLocalFeast(s,'p0',cached)
    assert.equal(draft.phase,'draft')
    assert.ok(!('level' in draft))
    assert.ok([3,4].includes(draft.players[0].offers.length))
    assert.deepEqual(draft.players[1].offers,[])
    advance(s)
    const intro=structuredClone(snapshotLocalFeast(s,'p0',cached))
    assert.equal(intro.actId,act.id)
    assert.ok(intro.level)
    assert.deepEqual(intro,structuredClone(snapshotFeast(s,'p0')))
    cached=intro.levelId
    for(const phase of ['intro','play','tally']){
      assert.equal(s.phase,phase)
      assert.ok(!('level' in snapshotLocalFeast(s,'p0',cached)))
      for(let i=0;i<30*180&&s.phase===phase;i++)stepFeast(s)
    }
  }
  assert.equal(s.phase,'result')
})

test('market reports a sweep, jump and pickup immediately on a map refresh tick',()=>{
  const s=createFeast(roster,{seed:4,acts:['market']})
  advance(s);advance(s)
  const p=s.players[0]
  // Start just outside the delivery circle, where a sweep can pick up
  // the fish. Keep the refresh tick and the original event expectations.
  p.x+=3*Math.cos(p.a);p.z+=3*Math.sin(p.a)
  s._.api.item('fish',p.x,p.y,p.z)
  stepFeast(s,{p0:{fire:true,jump:true,ax:1}})
  const local=structuredClone(snapshotLocalFeast(s,p.id,s.levelId))
  for(const type of ['shine','jump','pick'])assert.ok(local.events.some(e=>e.pid===p.id&&e.type===type),type)
  const network=snapshotFeast(s,p.id)
  assert.ok(network.level)
  assert.deepEqual(network.events,[])
  assert.deepEqual(local.events,structuredClone(s.events))
  stepFeast(s,{},.2)
  assert.ok(!snapshotFeast(s,p.id).level)
  assert.ok(snapshotLocalFeast(s,p.id).level)
})

test('cached practice snapshots preserve the dance blackout and private roles',()=>{
  const s=createFeast(roster,{seed:5,acts:['dance']})
  advance(s);advance(s)
  for(let i=0;i<1800&&s.act.step!=='dark';i++)stepFeast(s)
  assert.equal(s.act.step,'dark')
  for(const {id} of roster){
    const local=structuredClone(snapshotLocalFeast(s,id,s.levelId))
    const publicView=structuredClone(snapshotFeast(s,id))
    delete publicView.level
    assert.deepEqual(local,publicView)
    assert.equal(local.act.mine.role,s._.act.who[id].role)
    assert.ok(local.act.eyes.length>0)
    assert.ok(!local._&&!local.players.some(p=>p._))
  }
})
