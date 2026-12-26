import test from 'node:test'
import assert from 'node:assert/strict'
import {settings} from '../dist/js/room.js'
import {createGame,step,snapshot} from '../dist/js/sim.js'
import {PROGRAM,poolFor} from '../dist/js/relay.js'
import {readyMap} from '../dist/js/fuse-ready.js'
const players=()=>[0,1,2,3].map(i=>({id:'p'+i,skin:i,name:'客'+i,bot:i!==0}))
const fixed=pool=>({modes:['relay'],pool,order:'fixed',turns:3,map:'bells',seed:39})

test('a custom sequence survives room edits without admitting duplicates, unknown games or mutating the source',()=>{
  const input=Object.freeze(['windows','ball','unknown','windows',null,'dance','album'])
  const expected=['windows','ball','dance','album']
  const room=settings(fixed(input))
  assert.deepEqual(room.pool,expected)
  assert.deepEqual(settings({bots:3},room).pool,expected)
  assert.deepEqual(poolFor(input,'random'),PROGRAM.filter(k=>expected.includes(k)))
  assert.deepEqual(poolFor(['bad'],'fixed'),PROGRAM)
  assert.deepEqual(settings({...fixed(input),order:'unexpected'}).pool,poolFor(input))
})

test('the fixed route and every transition match the preview, even across game families',()=>{
  const pool=Object.freeze(['windows','ball','dance','album'])
  for(const config of [fixed(pool),settings(fixed(pool))]){
    const game=createGame(players(),{...config,seed:39})
    const next=[]
    for(let t=0;t<18000&&game.phase!=='result';t++){
      const voting=game.phase==='intermission'
      step(game)
      if(!voting&&game.phase==='intermission'){
        const snap=snapshot(game,'p0')
        assert.equal(snap.ballot.vote,false)
        assert.equal(snap.ballot.options.length,1)
        next.push(snap.ballot.options[0])
      }
    }
    assert.equal(game.phase,'result')
    assert.deepEqual(game.played,pool.slice(0,3))
    assert.deepEqual(next,pool.slice(1,3))
  }
})

test('only reachable bomb maps are loaded when fixed slots cross the round cutoff',async()=>{
  const calls=[],load=id=>calls.push(id)
  const later=fixed(['windows','album','fog','fuse'])
  const early=fixed(['fuse','loot','bomb','ball'])
  assert.equal(await readyMap(later,load),later)
  assert.deepEqual(calls,[])
  assert.equal((await readyMap(early,load)).map,'bells')
  assert.deepEqual(calls,['bells'])
})

test('even after the whole pool was played, a rematch avoids an immediate repeat unless the order is fixed',()=>{
  const pool=['ball','loot','race']
  for(const order of ['random','vote'])for(const seed of [777777,1,1443,5332,33411,97733,100000,1234567]){
    const opt={...fixed(pool),order,seed,avoid:['race','loot','ball']}
    const s=createGame(players(),opt)
    assert.notEqual(s.current,'ball',order+' '+seed)
    assert.equal(createGame(players(),opt).current,s.current)
  }
  assert.equal(createGame(players(),{...fixed(pool),avoid:['race','loot','ball']}).current,'ball')
  assert.equal(createGame(players(),{...fixed(['ball']),order:'random',avoid:['ball']}).current,'ball')
})
