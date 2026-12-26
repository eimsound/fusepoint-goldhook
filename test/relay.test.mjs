import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,isPrivate,snapshot} from '../dist/js/sim.js'
import {PROGRAM,poolFor,turnsFor} from '../dist/js/relay.js'
import {settings,edition,roomPath,receiveInput,consumeInputs} from '../dist/js/room.js'

const seats=(n,humans=0)=>Array.from({length:n},(_,i)=>({id:'p'+i,skin:i,name:'玩家'+i,bot:i>=humans}))
const start=(pool,order='vote',humans=2,turns)=>createGame(seats(6,humans),{modes:['relay'],pool,order,turns,seed:23})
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
  assert.equal(settings({modes:['relay']}).turns,5)
  assert.equal(settings({modes:['relay'],turns:7}).turns,7)
  assert.equal(settings({modes:['relay'],turns:4}).turns,5)
  assert.deepEqual(poolFor([]),PROGRAM)
  assert.equal(PROGRAM.length,44)
  assert.equal(turnsFor(PROGRAM,5),5)
  assert.equal(turnsFor(['loot','mine'],5),2)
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

test('default party stops after five games, and a vote can keep a game out',()=>{
  assert.equal(createGame(seats(6),{modes:['relay'],seed:23}).total,5)
  const g=createGame(seats(6,2),{modes:['relay'],pool:classics,seed:23})
  assert.equal(g.total,5)
  assert.equal(snapshot(g,'p0').relay.total,5)
  until(g,breakTime)
  const skipped=g.ballot.options[1]
  until(g,s=>s.round===2,{p0:{turn:1,nextVote:0},p1:{turn:1,nextVote:0}})
  assert.notEqual(g.current,skipped)
  for(let turn=2;turn<5;turn++){
    until(g,breakTime)
    until(g,s=>s.round>turn)
  }
  until(g,s=>s.phase==='result')
  assert.equal(g.played.length,5)
  assert.equal(new Set(g.played).size,5)
})

test('the last party round pays double, and gold-hook is a three-round party game',()=>{
  const mine=start(['mine'])
  assert.equal(mine._.game.rounds,3)
  until(mine,s=>s.phase==='result')
  assert.equal(mine._.game,null)
  const g=createGame(seats(6),{modes:['relay'],pool:['loot','bomb'],turns:3,order:'random',seed:9})
  until(g,breakTime)
  assert.ok(g.lastModeResult.every(r=>r.gain>=3&&r.gain<=10))
  until(g,s=>s.phase==='result')
  assert.equal(g.played.length,2)
  for(const row of g.lastModeResult)assert.ok(row.gain>=6&&row.gain<=20)
})

test('football teams see party totals when the round is created',()=>{
  let g,seed=11
  do g=createGame(seats(6),{modes:['relay'],pool:['loot','ball'],turns:3,order:'random',seed:seed++})
  while(g.current!=='loot'&&seed<40)
  assert.equal(g.current,'loot')
  until(g,breakTime)
  until(g,s=>s.round===2)
  assert.equal(g.current,'ball')
  const ranked=[...g.players].sort((a,b)=>b.points-a.points)
  assert.ok(ranked[0].points>ranked[1].points)
  assert.notEqual(ranked[0].team,ranked[1].team)
})

test('humans who all vote cut the wait, and rematch avoids last night’s games',()=>{
  const g=start(classics)
  until(g,breakTime)
  const t0=g.left
  step(g,{p0:{turn:1,nextVote:0},p1:{turn:1,nextVote:1}})
  assert.ok(g.left<=1.5&&g.left<t0)
  const first=createGame(seats(6),{modes:['relay'],pool:classics,order:'random',turns:3,seed:4})
  until(first,s=>s.phase==='result')
  const again=createGame(seats(6),{modes:['relay'],pool:classics,order:'random',turns:3,seed:5,avoid:first.played})
  assert.ok(!first.played.includes(again.current))
})

test('ten players finish a full party, scoring once per game with no repeats',()=>{
  const g=createGame(seats(10),{modes:['relay'],turns:0,seed:45,map:'oasis'})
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
      // The last party round still doubles that payout.
      const last=turn===PROGRAM.length
      if(g.current==='nian')assert.ok(gain>=0&&gain<=(last?32:20))
      else assert.ok(gain>=(last?6:3)&&gain<=(last?20:10))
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
