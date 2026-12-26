import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,snapshot,isPrivate} from '../dist/js/sim.js'
import {standings,resultKey,recordResult} from '../dist/js/play/results.js'
import {createFeast} from '../dist/js/feast/index.js'
import {FeastBattle} from '../dist/js/feast/battle.js'
const roster=n=>Array.from({length:n},(_,i)=>({id:'p'+i,skin:i,name:'来客'+i,bot:true}))
const tally=p=>p.points
function round(id,n=6,seed=71429){
  const g=createGame(roster(n),{modes:['relay'],pool:[id],order:'fixed',seed,map:'deck'})
  for(let t=0;t<24000&&g.phase!=='result';t++)step(g)
  assert.equal(g.phase,'result',id)
  return g
}

test('a placement award cannot replace the actual score or scramble a gate-distance tie',()=>{
  const s={mode:'relay',total:1,current:'race',players:[{id:'a',points:12,score:77},{id:'b',points:12,score:77}],
    lastModeResult:[{id:'a',score:77,gain:12,rank:5},{id:'b',score:77,gain:12,rank:4}]}
  const v=standings(s,tally,'a')
  assert.equal(v.value(s.players[0]),77)
  assert.equal(v.rank(s.players[1]),4)
  assert.equal(v.players[0].id,'b')
  assert.equal(s.players[0].id,'a')
  assert.equal(v.credit,'派对积分 +12')
  s.total=2
  assert.equal(standings(s,tally,'a').value(s.players[0]),12)
})

test('dance keeps the original points, shows raw scores and only the viewer’s two revealed guesses',()=>{
  const g=round('dance')
  assert.equal(isPrivate(g),true)
  const shared=snapshot(g)
  assert.equal(shared.guesses,undefined)
  assert.equal(shared.danceRecap.length,2)
  const replies=new Set()
  for(const p of shared.players){
    const state=snapshot(g,p.id),v=standings(state,tally,p.id)
    replies.add(state.guesses.join('/'))
    assert.equal(state.guesses.length,2)
    assert.equal(v.value(p),p.score)
    assert.equal(p.points,g.lastModeResult.find(q=>q.id===p.id).gain)
    assert.ok(!JSON.stringify(state).includes('ballots'))
  }
  assert.ok(replies.size>1)
})

test('the team outcome survives the relay without adding the opponent to my own team',()=>{
  for(const id of ['dumpling','ball','zone','fuse','bridge','auction']){
    const g=round(id,4),s=snapshot(g,'p0')
    assert.ok(s.outcome.side,id)
    const other=g.players.find(q=>s.outcome.side[q.id]!==s.outcome.side.p0)
    const a=standings(s,tally,'p0'),b=standings(s,tally,other.id)
    assert.equal(a.verdict+b.verdict,0,id)
    assert.match(a.title,/我方胜利|我方失利|平局/)
    assert.notEqual(a.badge(other),a.badge(g.players[0]))
    if(['bridge','auction'].includes(id))assert.equal(a.verdict,g.players[0].verdict)
    if(s.outcome.scores)assert.ok(a.title.includes(' 比 '))
  }
})

test('a village and its beast have opposite verdicts, and both keep their own placement award',()=>{
  const s=snapshot(round('nian'),'p0')
  const beast=s.players.find(p=>p.id===s.outcome.beast),village=s.players.find(p=>p!==beast)
  const a=standings(s,tally,beast.id),b=standings(s,tally,village.id)
  assert.equal(a.verdict,-b.verdict)
  assert.equal(a.badge(beast),'年兽')
  assert.equal(b.badge(village),'村民')
  assert.equal(b.value(village),village.points)
  assert.equal(a.value(beast),beast.points)
})

test('solo recipe cards hide unreachable family sets without hiding a possible third card',t=>{
  const g=createFeast(roster(4),{acts:['dance'],seed:717})
  const doc={phase:{},count:{parentNode:{style:{setProperty(){}},classList:{toggle(){}}}}}
  globalThis.document={getElementById:id=>doc[id]}
  t.after(()=>delete globalThis.document)
  const b=Object.assign(Object.create(FeastBattle.prototype),{sound:{play(){}}})
  g.players[0].offers=['candy','lard','glue']
  b.draft(g,g.players[0])
  assert.doesNotMatch(doc.phase.innerHTML,/集齐三张|class="pips"/)
  assert.match(doc.phase.innerHTML,/跑得快一成半/)
  g.players[0].cards=['soda','spring'];g.deal++
  b.draft(g,g.players[0])
  assert.equal((doc.phase.innerHTML.match(/class="pips"/g)||[]).length,1)
  assert.match(doc.phase.innerHTML,/跑得再快一成/)
})

test('a room result counts once on reload but a real rematch with the same score still counts',()=>{
  const stats={games:0,wins:0,rounds:0,xp:0,best:0,recents:[]}
  const row={room:true,rank:1,points:20,total:3}
  const id=resultKey({matchId:'A'},'p1')
  assert.ok(recordResult(stats,id,row,true,20))
  assert.equal(recordResult(stats,id,row,true,20),false)
  assert.equal(stats.xp,20);assert.equal(stats.recents.length,1)
  assert.ok(recordResult(stats,resultKey({matchId:'B'},'p1'),row,true,20))
  assert.equal(stats.games,2);assert.equal(stats.rounds,6);assert.equal(stats.wins,2)
  assert.notEqual(id,resultKey({matchId:'A'},'p2'))
  assert.equal(resultKey(null,'p1'),null)
  for(let i=0;i<9;i++)assert.ok(recordResult(stats,null,{...row,room:false},false,6))
  assert.equal(stats.games,11);assert.equal(stats.recents.length,6);assert.equal(stats.best,20)
})

test('career rows distinguish team outcomes and failed co-op rounds from a tie for first place',async()=>{
  const {recentOutcome}=await import('../dist/js/play/results.js')
  assert.equal(recentOutcome({mode:'album',verdict:-1,rank:1}),'未达标')
  assert.equal(recentOutcome({mode:'carry',verdict:1}),'达标')
  assert.equal(recentOutcome({mode:'zone',verdict:1,rank:3}),'胜利')
  assert.equal(recentOutcome({mode:'curling',verdict:0}),'平局')
  assert.equal(recentOutcome({total:5,cleared:3,rank:1}),'通过 3/5')
  assert.equal(recentOutcome({rank:2}),'第 2 名')
})
