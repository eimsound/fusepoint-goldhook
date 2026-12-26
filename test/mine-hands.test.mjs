import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,snapshot} from '../dist/js/sim.js'
import {BRAKE,RAIL,ORE,appraisal,winch,activeHook,hint,minePlace,roundOre,roundHaul} from '../dist/js/mine.js'
import {available} from '../dist/js/mine-shop.js'
import {arrival,shopPage} from '../dist/js/mine-stop.js'

const run=(s,n,input={})=>{for(let j=0;j<n;j++)step(s,input)}
const skip=s=>{s.t+=s.left-.01;s.left=.01;step(s)}
function at(stage=1,n=2,phase='play',mineRounds=6){
  const s=createGame(Array.from({length:n},(_,i)=>({id:'p'+i,skin:i,name:'矿工'+i})),{modes:['mine'],seed:501,mineRounds})
  for(let i=0;i<40&&!(s.stage===stage&&s.phase===phase);i++)skip(s)
  assert.equal(s.phase,phase);assert.equal(s.stage,stage)
  return s
}
const ore=(k,x,y,id=33)=>({k,x,y,r:ORE[k].r,id})
const order=(s,cmd,i=0)=>step(s,{['p'+i]:{deal:s.deal,ops:cmd}})

test('braking slows the live swing, runs out and recovers, without changing the cast direction or recalling a held shot',()=>{
  const s=at(),t=at(),p=s.players[0]
  const angle=p.angle
  run(s,18,{p0:{dash:true}});run(t,18)
  assert.ok(p.steady&&p.brake<BRAKE.seconds)
  assert.ok(Math.abs(p.angle-angle)<Math.abs(t.players[0].angle-angle)*.48)
  const aimed=p.angle
  run(s,2,{p0:{dash:true,fire:true}})
  assert.equal(p.hooks.length,1)
  assert.equal(p.hooks[0].ux,Math.sin(aimed))
  assert.equal(p.dashCd,0)
  step(s);step(s,{p0:{dash:true}})
  assert.equal(p.hooks.length,0);assert.ok(p.dashCd>0)
  run(s,63,{p0:{dash:true}})
  assert.equal(p.brake,0);assert.equal(p.steady,false)
  run(s,90)
  assert.equal(p.brake,BRAKE.seconds)
})
test('a slightly early pull is attached to one load, locks only on green and never auto-pulls another hook',()=>{
  const s=at(),p=s.players[0]
  s.mine.ores=[];s.mine.count=0
  const h={mode:'reel',x:p.x,y:RAIL+312,haul:400,cargo:ore('gold',p.x,RAIL+312),ratio:1,value:11,bounty:true}
  const other={...h,id:31,ratio:.5,x:p.x,y:RAIL+315,cargo:ore('ruby',p.x,RAIL+315)}
  p.hooks=[h,other]
  step(s,{p0:{fire:true}})
  assert.equal(h.queued,true);assert.equal(h.pull,undefined);assert.equal(winch(p,h).ready,false)
  run(s,6,{p0:{fire:true}})
  assert.equal(h.pull,12);assert.equal(other.pull,undefined)
  assert.equal(h.queued,undefined)
})
test('an intercepted main hook does not pay the empty cast penalty on top of losing its cargo',()=>{
  const s=at(),[p,q]=s.players
  s.mine.ores=[];s.mine.count=0
  p.hooks=[{id:4,mode:'reel',x:600,y:340,cargo:ore('ruby',600,340),ratio:1,secure:0,value:19,haul:300}]
  q.hooks=[{id:5,x:600,y:324,ux:0,uy:1,d:197,mode:'cast',ratio:1}]
  p.fireCd=1.5;p.streak=4
  step(s)
  assert.equal(q.snatches,1);assert.equal(p.hooks[0].stripped,true);assert.equal(p.streak,0)
  for(let j=0;j<24&&p.hooks.length;j++)step(s)
  assert.equal(p.hooks.length,0);assert.ok(p.fireCd<=.18)
  assert.ok(!s.events.some(e=>e.pid===p.id&&e.type==='miss'))
})
test('the quoted preview applies the same depth threshold and bonus as an actual bank',()=>{
  const s=at(),p=s.players[0];p.gear=['lantern'];p.augments=['scope']
  const shallow={ore:ore('ruby',p.x,250),d:96},deep={ore:ore('gold',p.x,600),d:480}
  assert.equal(appraisal(p,shallow).value,19)
  assert.equal(appraisal(p,deep).value,Math.round(11*1.18+4))
  p.hooks=[{id:1,x:p.x,y:RAIL+1,mode:'reel',ratio:1,cargo:deep.ore,value:11*1.18}]
  const price=appraisal(p,deep).value
  step(s);assert.equal(p.score,price)
})

test('auction reservations cannot be spent through another shop action on either side of a simultaneous bid',()=>{
  const s=at(3,2,'mineShop'),[p,q]=s.players
  p.tickets=7;q.tickets=9
  order(s,['bid:7','spin','buy:'+s.shop.stock[0]])
  assert.equal(available(s.shop,p),0);assert.equal(p.roll,null);assert.deepEqual(p.gear,[])
  order(s,['bid:9','spin'],1)
  assert.equal(available(s.shop,p),7);assert.equal(available(s.shop,q),0);assert.equal(q.roll,null)
  skip(s);assert.equal(q.tickets,0);assert.equal(p.tickets,7)
})

test('only the current high bidder sets the personal contract, which affects payout for exactly the purchased stage',()=>{
  const s=at(3,2,'mineShop'),[p,q]=s.players
  s.shop.lot='bounty';p.tickets=q.tickets=16
  order(s,['bid:7','mark:ruby'])
  assert.equal(s.shop.mark,'ruby')
  order(s,['mark:crown'],1);assert.equal(s.shop.mark,'ruby')
  order(s,['bid:9','mark:gold'],1)
  order(s,['mark:ruby']);assert.equal(s.shop.mark,'gold')
  order(s,['mark:invalid'],1);assert.equal(s.shop.mark,'gold')
  assert.match(shopPage(s,q),/mark:gold/)
  skip(s)
  assert.equal(p.mark,undefined);assert.equal(q.mark,'gold')
  assert.match(arrival(s,q,x=>x,false),/金块悬赏/)
  skip(s);q.augments=[]
  const item=ore('gold',q.x,260),before=q.score
  assert.equal(appraisal(q,{ore:item,d:120}).value,19)
  q.hooks=[{mode:'reel',x:q.x,y:RAIL+1,cargo:item,ratio:1,value:11}]
  step(s);assert.equal(q.score-before,19)
  skip(s);assert.equal(q.mark,undefined)
})
for(const rounds of [3,6])test('round-only standings, shared ties and ticket exchange in the '+rounds+'-stage finale',()=>{
  const s=at(rounds,4,'play',rounds)
  for(const [i,p] of s.players.entries()){
    p.roundBase=100-i*23;p.haulStart=i*7
    p.score=p.roundBase+[19,52,19,19][i];p.hauled=p.haulStart+[1,2,1,2][i]
    p.tickets=11
  }
  const check=snapshot(s,'p0')
  assert.deepEqual(check.players.map(roundOre),[19,52,19,19])
  assert.deepEqual(check.players.map(roundHaul),[1,2,1,2])
  assert.deepEqual(check.players.map(p=>minePlace(check,p)),[3,1,3,2])
  skip(s);assert.equal(s.phase,'result')
  assert.deepEqual(s.players.map(p=>p.lastIncome),[48,96,48,72])
  assert.deepEqual(s.players.map(p=>p.tickets),[1,1,1,1])
  for(const p of s.players)assert.equal(p.score,p.roundBase+p.lastIncome+5)
  const score=s.players.map(p=>p.score)
  step(s);assert.deepEqual(s.players.map(p=>p.score),score)
})
test('an empty round is never won by lexicographic seat order',()=>{
  const s=at(1,5)
  skip(s);assert.ok(s.players.every(p=>p.lastIncome===0&&p.score===0))
})

test('simultaneous green windows select the nearer deadline in both HUD and actual pull, regardless of array order',()=>{
  for(const reverse of [false,true]){
    const s=at(),p=s.players[0]
    s.mine.ores=[];s.mine.count=0
    const later={id:99,mode:'reel',x:p.x,y:RAIL+245,haul:400,cargo:ore('gold',p.x,RAIL+245),ratio:1,value:11,bounty:true}
    const due={...later,id:100,y:RAIL+121,ratio:.5,cargo:ore('ruby',p.x,RAIL+121)}
    p.hooks=reverse?[due,later]:[later,due]
    assert.equal(activeHook(p),due)
    assert.equal(hint(s,p),'快收 +6')
    step(s,{p0:{fire:true}})
    assert.equal(due.pull,12)
    assert.equal(later.pull,undefined)
    assert.equal(activeHook(p),later)
    assert.ok(s.events.some(e=>e.type==='winch'&&e.pid===p.id))
    p.hooks=[due]
    assert.equal(hint(s,p),'','the event at the cargo already shows the bonus')
  }
})

test('a buffered hook keeps its own press and leaves another eligible hook available',()=>{
  const s=at(),p=s.players[0]
  const h={mode:'reel',x:p.x,y:RAIL+312,haul:400,cargo:ore('ruby',p.x,RAIL+312),ratio:1,value:19,queued:true}
  const second={...h,y:RAIL+380,queued:false}
  p.hooks=[h,second]
  assert.equal(activeHook(p),h)
  second.y=RAIL+310
  assert.equal(activeHook(p),second)
  assert.ok(h.queued)
  assert.equal(winch(p,second).ready,false)
})
