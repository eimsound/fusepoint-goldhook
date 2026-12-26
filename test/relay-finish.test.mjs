import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,snapshot} from '../dist/js/sim.js'
import {readyMap} from '../dist/js/fuse-ready.js'
import {mapPool} from '../dist/js/fuse-map.js'
import {receiveInput,consumeInputs} from '../dist/js/room.js'

const seats=n=>Array.from({length:n},(_,i)=>({id:'p'+i,skin:i,name:'亲戚'+i,bot:i>0}))
const start=(pool,n=4,settings={})=>createGame(seats(n),{modes:['relay'],pool,order:'fixed',turns:0,map:'bells',seed:73,...settings})
function advance(s,until,keys=()=>({})){
  for(let tick=0;tick<16000&&!until(s);tick++)step(s,keys(s,tick))
  assert.ok(until(s),s.current+' '+s.phase)
}
const gap=s=>s.phase==='intermission',done=s=>s.phase==='result'
const wrap={p0:{wrap:true}}
test('the latest game is paid twice whether the host wraps during it or at the following ballot',()=>{
  for(const between of [false,true]){
    const s=start(['loot','bomb','ball'])
    advance(s,gap)
    const first=new Map(s.players.map(p=>[p.id,p.points]))
    advance(s,s=>s.round===2)
    if(between){
      advance(s,gap)
      assert.equal(s.current,'bomb')
      assert.ok(s.lastModeResult.every(r=>r.gain<=10))
    }
    step(s,wrap)
    assert.equal(snapshot(s,'p0').relay.total,2)
    advance(s,done,()=>wrap)
    assert.equal(s.total,2);assert.equal(s.ballot,undefined)
    for(const row of s.lastModeResult){
      assert.ok(row.gain>=6&&row.gain<=20&&!(row.gain%2))
      assert.equal(s.players.find(p=>p.id===row.id).points,first.get(row.id)+row.gain)
    }
    const snap=structuredClone(snapshot(s,'p0'))
    for(let i=0;i<12;i++)step(s,wrap)
    assert.deepEqual(snapshot(s,'p0'),snap)
  }
  const normal=start(['loot','bomb'])
  advance(normal,done)
  const before=structuredClone(snapshot(normal,'p0'))
  step(normal,wrap);assert.deepEqual(snapshot(normal,'p0'),before)
})
test('a host ending at the first break keeps solo failure, excluding borrowed seats, even through the room input latch',()=>{
  for(const [id,n] of [['album',6],['thread',3]]){
    const s=start([id,'windows'],n)
    advance(s,gap)
    assert.equal(s.players.length,n)
    const room={game:s,tick:0,inputs:{}}
    receiveInput(room,'p0',{wrap:true});receiveInput(room,'p0',{fire:false})
    step(s,room.inputs);consumeInputs(room)
    assert.ok(done(s));assert.equal(s.total,1)
    assert.equal(s.lastModeResult.length,n)
    for(const p of s.players){
      assert.equal(p.verdict,-1);assert.equal(p.points,8)
      assert.equal(p.title,'未达标');assert.equal(p.helper,undefined)
    }
  }
})
test('a ballot stop preserves the previous dance recap and drops sealed next-game votes',()=>{
  const s=start(['dance','loot','ball'],5)
  advance(s,gap)
  assert.equal(s.danceRecap,undefined)
  step(s,wrap)
  const result=snapshot(s,'p0')
  assert.equal(result.danceRecap.length,2)
  assert.equal(result.myVote,-1);assert.equal(result.ballot,undefined)
})
test('a saved district never loads for an unrelated game, but a selected shooter retains its map and four rounds',async()=>{
  const id=mapPool(true)[0],loads=[],record=async id=>loads.push(id)
  for(const settings of [{modes:['relay'],pool:['loot'],map:id},{modes:['relay'],pool:['loot','bomb','ball','fuse'],order:'fixed',turns:3,map:id},{modes:['feast'],map:id},{modes:['mine'],map:id}]){
    const chosen=await readyMap(settings,record)
    assert.equal(chosen,settings)
  }
  assert.deepEqual(loads,[])
  const relay=await readyMap({modes:['relay'],pool:['fuse','loot'],map:id},record)
  assert.equal(relay.map,id);assert.deepEqual(loads,[id])
  const g=start(['loot','fuse','thread'],5)
  advance(g,s=>s.current==='fuse')
  const entering=g.players.map(p=>p.points)
  assert.equal(g._.game.rounds,4);assert.equal(g._.game.map,'bells')
  const seen=new Set()
  advance(g,gap,s=>{
    seen.add(s._.game.stage)
    return {p0:{choice:0,deal:s._.game.deal,fire:true,x:1}}
  })
  assert.deepEqual([...seen],[1,2,3,4])
  const expected=g.players.map((p,i)=>entering[i]+g.lastModeResult.find(q=>q.id===p.id).gain)
  assert.deepEqual(g.players.map(p=>p.points),expected)
  advance(g,s=>s.current==='thread')
  assert.deepEqual(g.players.slice(0,5).map(p=>p.points),expected)
  assert.equal(g.players.length,6)
  assert.ok(g.players.every(p=>!p.dead&&!p.guns&&!p.augments))
})
test('a disconnected seat retains one prior vote, returns under the same id and can revise without duplicating points',()=>{
  const s=createGame(seats(4).map((p,i)=>({...p,bot:i>1})),{modes:['relay'],pool:['loot','bomb','ball','race'],order:'vote',seed:73})
  advance(s,gap)
  const room={game:s,tick:0,inputs:{}},vote=i=>{
    receiveInput(room,'p0',{turn:1,nextVote:i});step(s,room.inputs);consumeInputs(room)
  }
  vote(1);s.players[0].bot=true;vote(2)
  assert.deepEqual(s.ballot.counts,[0,1,0])
  s.players[0].bot=false
  assert.equal(snapshot(s,'p0').myVote,1)
  vote(0);assert.deepEqual(s.ballot.counts,[1,0,0])
  assert.equal(snapshot(s,'p1').myVote,-1)
  step(s,wrap)
  assert.equal(s.players[0].points,s.lastModeResult.find(p=>p.id==='p0').gain)
  assert.ok(!s.players[0].bot)
})
