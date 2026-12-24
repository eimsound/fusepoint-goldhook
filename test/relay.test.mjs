import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,isPrivate,snapshot} from '../dist/js/sim.js'
import {PROGRAM,poolFor} from '../dist/js/relay.js'
import {settings,edition,roomPath,receiveInput,consumeInputs} from '../dist/js/room.js'

const seats=(n,humans=0)=>Array.from({length:n},(_,i)=>({id:'p'+i,skin:i,name:'玩家'+i,bot:i>=humans}))
const start=(pool,order='vote',humans=2)=>createGame(seats(6,humans),{modes:['relay'],pool,order,seed:23})
function until(s,done,inputs={}){
  for(let i=0;i<15000&&!done(s);i++)step(s,inputs)
  assert.ok(done(s),s.current+' stuck in '+s.phase)
}
const breakTime=s=>s.phase==='intermission'
const classics=['loot','ball','bomb','zone','rhythm']

test('room rules preserve map and party settings and filter unknown or duplicate games',()=>{
  const clean=settings({modes:['relay','feast'],map:'bells',pool:['mine','wrong','mine','fuse'],order:'random'})
  assert.deepEqual(clean.pool,['fuse','mine'])
  assert.equal(edition(clean),'party')
  assert.equal(roomPath(clean),'/party.html')
  assert.equal(settings({bots:2},clean).order,'random')
  assert.equal(settings({bots:2},clean).map,'bells')
  assert.equal(settings({modes:['fuse'],map:'constructor'}).map,'random')
  assert.equal(settings({modes:['relay'],order:'unexpected'}).order,'vote')
  assert.deepEqual(poolFor([]),PROGRAM)
  assert.equal(PROGRAM.length,14)
})

test('the host accepts one changeable vote per human and ignores old packets and bot votes',()=>{
  const game=start(classics),room={game,inputs:{},tick:0}
  until(game,breakTime)
  assert.equal(game.ballot.options.length,3)
  assert.equal(isPrivate(game),true)
  const cast=(id,nextVote,turn=game.round)=>{
    receiveInput(room,id,{nextVote,turn})
    step(game,room.inputs);consumeInputs(room);room.tick++
  }
  cast('p0',1);cast('p0',1);cast('p1',0,0);cast('p2',2)
  assert.deepEqual(game.ballot.counts,[0,1,0])
  cast('p0',2);cast('p1',2);cast('p1',17)
  assert.deepEqual(game.ballot.counts,[0,0,2])
  assert.equal(snapshot(game,'p0').myVote,2)
  const viewer=snapshot(game,'p2')
  assert.equal(viewer.myVote,-1)
  assert.ok(!JSON.stringify(viewer).includes('ballots'))
  const winner=game.ballot.options[2]
  until(game,s=>s.round===2,room.inputs)
  assert.equal(game.current,winner)
  until(game,breakTime)
  step(game,room.inputs)
  assert.deepEqual(game.ballot.counts,[0,0,0])
})

test('equal votes draw from the leaders, abstentions and random order use the match seed',()=>{
  for(const order of ['vote','random']){
    const a=start(classics,order),b=start(classics,order)
    for(const s of [a,b]){
      until(s,breakTime)
      assert.equal(s.ballot.options.length,order==='vote'?3:1)
      const candidates=s.ballot.options.slice(0,2)
      until(s,g=>g.round===2,{p0:{turn:1,nextVote:0},p1:{turn:1,nextVote:1}})
      assert.ok(candidates.includes(s.current))
      until(s,g=>g.round===3)
    }
    assert.deepEqual(a.played,b.played)
  }
})

test('individual game snapshots in a party keep private cards and roles private',()=>{
  for(const id of ['fuse','mine','market','boss']){
    const game=start([id])
    if(id==='mine'){
      assert.equal(isPrivate(game),false)
      assert.equal(snapshot(game,'p0').phase,'intro')
      until(game,g=>g.phase==='augment')
    }
    if(id==='boss')until(game,g=>g.phase==='play')
    const s=snapshot(game,'p0')
    assert.equal(isPrivate(game),true)
    assert.deepEqual(s.relay,{id,turn:1,total:1})
    if(id==='boss'){
      const v=game.players.find(p=>p.id!==game._.game.spy)
      assert.equal(snapshot(game,v.id).spy,null)
    }else{
      assert.equal(s.players.find(p=>p.id==='p0').offers.length,3)
      assert.deepEqual(s.players.find(p=>p.id==='p1').offers,[])
    }
    assert.ok(!Object.hasOwn(s,'_'))
  }
})

test('ten players finish a full party, scoring once per game with no repeats',()=>{
  const g=createGame(seats(10),{modes:['relay'],seed:45,map:'oasis'})
  const score=new Map(g.players.map(p=>[p.id,0]))
  for(let turn=1;turn<=PROGRAM.length;turn++){
    assert.equal(g.round,turn)
    const s=snapshot(g,'p0')
    assert.equal(s.relay.turn,turn)
    assert.equal(s.relay.id,g.current)
    if(g.current==='fuse')assert.equal(s.map,'oasis')
    until(g,x=>breakTime(x)||x.phase==='result')
    assert.equal(g.lastModeResult.length,10)
    for(const {id,gain} of g.lastModeResult){
      // Nian scores the beast on its own table, so a win can pay more than 10.
      if(g.current==='nian')assert.ok(gain>=0&&gain<=20)
      else assert.ok(gain>=3&&gain<=10)
      score.set(id,score.get(id)+gain)
    }
    for(const p of g.players){
      assert.equal(p.points,score.get(p.id),g.current+' '+p.id)
      assert.equal(p.id,'p'+p.skin)
      assert.equal(p.name,'玩家'+p.skin)
    }
    if(turn===PROGRAM.length)break
    assert.ok(g.ballot.options.every(k=>!g.played.includes(k)))
    until(g,x=>x.round>turn)
  }
  assert.equal(g.phase,'result')
  assert.deepEqual(new Set(g.played),new Set(PROGRAM))
})
