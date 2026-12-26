import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,snapshot} from '../dist/js/sim.js'
import {receiveInput,consumeInputs,trimFloats} from '../dist/js/room.js'
import {activeHook,winch,hint,roundOre,roundHaul,start} from '../dist/js/mine.js'
import {ORE,RAIL,trace,drift,seam} from '../dist/js/mine-field.js'
import {miningReceipt} from '../dist/js/mine-stop.js'
import {moodFor} from '../dist/js/mine3d/mood.js'
import {Sight} from '../dist/js/mine3d/sight.js'
import {Watch} from '../dist/js/mine3d/watch.js'
import {hookPoint} from '../dist/js/mine3d/space.js'

const roster=(n,bots=false)=>Array.from({length:n},(_,i)=>({id:'p'+i,name:'车手'+i,skin:i,bot:bots&&i>0}))
function room(n=2,seed=16,party=false,bots=false,difficulty='normal'){
  const game=createGame(roster(n,bots),{seed,difficulty,modes:[party?'relay':'mine'],pool:['mine'],order:'fixed'})
  return {game,inputs:{},tick:0}
}
const view=r=>JSON.parse(JSON.stringify(snapshot(r.game,'p0'),trimFloats))
const tap=v=>({deal:v.deal,fire:true,ops:['hook:'+Math.round(v.t*1000)]})
function frame(r){
  step(r.game,r.inputs);consumeInputs(r);r.tick++
}
function press(r,id,v){
  receiveInput(r,id,tap(v))
  receiveInput(r,id,{deal:v.deal,fire:false})
}
function clear(n=2){
  const {game:s}=room(n)
  while(s.phase==='intro')step(s)
  s.mine.ores=[];s.mine.count=0
  return s
}
const ore=(k,x,y,id=78)=>({id,k,x,y,r:ORE[k].r})
const held=(id,x,d,haul,k='gold',ratio=1)=>({id,x,y:RAIL+d,mode:'reel',ratio,haul,secure:0,
  cargo:ore(k,x,RAIL+haul,id+50),value:ORE[k].value,bounty:true})
const shot=(id,d,pace=1)=>({id,x:600,y:RAIL+d,d,ux:0,uy:1,ratio:1,mode:'cast',pace})

test('moving gold leaves two real giant-claw paths to platinum in the fourth mine',()=>{
  for(const map of [1415,1655,2310])for(const side of [0,1]){
    const s=clear(1+map%10)
    let seed=17+map*731
    s._.api.rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    s.stage=4;s.half=2
    for(const p of s.players)p.augments=['giant']
    start(s,s._.api)
    const v=snapshot(s,'p0'),shafts=new Map()
    for(let x=65;x<=1135&&shafts.size<2;x++){
      const o=trace(v,{x,angle:0,augments:['giant']}).ore
      if(o?.k==='crown')shafts.set(o.id,x)
    }
    assert.equal(shafts.size,2)
    const [id,x]=[...shafts][side],p=s.players[0]
    p.x=x;p.angle=0
    step(s,{p0:{fire:true}})
    for(let i=0;i<21&&!p.hooks[0]?.cargo;i++)step(s)
    assert.equal(p.hooks[0].cargo?.id,id)
  }
})

test('room taps use the visible bearing at 0–4 ticks of delay, including a coalesced release',()=>{
  for(const [seed,n,delay] of [[8,1,1],[71,2,2],[117,5,3],[401,10,4],[822,7,4]]){
    function follow(wait){
      const r=room(n,seed)
      while(r.game.phase==='intro')frame(r)
      for(let i=0;i<13;i++)frame(r)
      const v=view(r)
      for(let i=0;i<wait;i++)frame(r)
      for(const p of v.players)press(r,p.id,v)
      frame(r)
      for(const [i,p] of r.game.players.entries()){
        assert.ok(Math.abs(p.hooks[0].ux-Math.sin(v.players[i].angle))<1e-5)
        assert.equal(p.casts,1)
      }
      const caught=new Map()
      for(let j=0;j<24;j++){
        for(const p of r.game.players)if(p.hooks[0]?.cargo)caught.set(p.id,p.hooks[0].cargo.id)
        frame(r)
      }
      assert.ok(caught.size>0)
      return [...caught].sort()
    }
    assert.deepEqual(follow(delay),follow(0))
  }
})

test('a buffered cast preserves the actual lock while cart and scout keep moving',()=>{
  for(const moving of [false,true]){
    const s=clear(1),[p]=s.players
    p.angle=0;p.fireCd=.14;p.vx=300
    s.mine.bend=-p.x*.006
    const x=p.x-62,o=moving?{...ore('koi',x,drift(s.mine,x)),dir:1}:ore('ruby',p.x,460)
    s.mine.ores=[o]
    assert.equal(trace(s,p).ore,o)
    const before=p.x
    step(s,{p0:{fire:true,x:1}})
    for(let i=0;i<25&&!p.hooks[0]?.cargo;i++)step(s,{p0:{x:1}})
    assert.ok(p.x>before+40)
    assert.equal(p.hooks[0].cargo,o)
  }
})

test('a tap on the last green frame belongs to that load only, even after a new hook becomes active',()=>{
  const s=clear(1),[p]=s.players
  const a=held(1,p.x,117,400),b=held(2,p.x,235,400,'crown',.5)
  p.hooks=[a,b]
  const shown=snapshot(s,p.id),cmd=tap(shown)
  assert.equal(activeHook(p),a)
  for(let i=0;i<3;i++)step(s)
  assert.equal(activeHook(p),b)
  assert.ok(!winch(p,a).ready)
  step(s,{p0:cmd})
  assert.equal(a.pull,12)
  step(s);step(s,{p0:cmd})
  assert.equal(b.pull,undefined)
  const other=clear(1),q=other.players[0]
  q.hooks=[held(3,q.x,117,400)]
  const old=tap(snapshot(other,q.id))
  step(other,{p0:{dash:true}})
  for(let i=0;i<3;i++)step(other)
  step(other,{p0:old})
  assert.equal(q.casts,0)
})

test('foreign deals and future stamps are ignored, stale snapshots cannot restore an old swing',()=>{
  const s=clear(1),[p]=s.players,cmd=tap(snapshot(s,'p0'))
  step(s,{p0:{...cmd,deal:s.deal+1}});step(s)
  step(s,{p0:{...cmd,ops:['hook:48000']}});step(s)
  assert.equal(p.casts,0)
  for(let i=0;i<8;i++)step(s)
  const live=p.angle
  step(s,{p0:cmd})
  assert.equal(p.hooks[0].ux,Math.sin(live))
  const x=p.x
  step(s,{p0:{deal:s.deal-1,jump:true,x:1}})
  assert.equal(p.x,x)
  assert.equal(p.dashCd,0)
  assert.equal(p.hooks.length,1)
})

test('a contested ore goes to first contact by travel time, with rotating priority only on exact ties',()=>{
  for(const offset of [0,1])for(const [a,b,pace,winner] of [[18,3,1,1],[8,9,1.44,1],[10,10,1,offset]]){
    const s=clear(),[p,q]=s.players
    if(offset)step(s)
    const target=ore('gold',600,400)
    s.mine.ores=[target]
    p.hooks=[shot(1,235-a)]
    q.hooks=[shot(2,235-b,pace)]
    step(s)
    assert.equal(s.players[winner].hooks[0].cargo,target)
    assert.ok(s.players[1-winner].hooks[0].near)
    for(let i=0;i<58;i++)step(s)
    assert.equal(p.hauled+q.hauled,1)
    assert.equal(p.score+q.score,11)
  }
})

test('a claw losing one race can collect the second ore in the same segment',()=>{
  const s=clear(),[p,q]=s.players
  const left=ore('gold',564,400),right=ore('gold',636,410,79)
  s.mine.ores=[left,right]
  p.hooks=[{...shot(1,359-RAIL),x:564}]
  q.hooks=[shot(2,380-RAIL)]
  step(s)
  assert.equal(p.hooks[0].cargo,left)
  assert.equal(q.hooks[0].cargo,right)
  assert.equal(s.mine.ores.length,0)
})

test('the last protected frame and first exposed frame agree for regular and insured cargo',()=>{
  for(const frames of [6,21]){
    const s=clear(),[p,q]=s.players
    p.x=q.x=600
    const h=held(4,600,400,400,'crown')
    h.secure=frames/30
    q.hooks=[h]
    for(let i=0;i<frames-2;i++)step(s)
    p.hooks=[shot(5,h.y-RAIL-55)]
    step(s)
    assert.equal(p.snatches,0)
    step(s)
    assert.equal(p.snatches,1)
    assert.equal(h.cargo,null)
  }
})

test('a near miss checks the swept edge of both claw sizes, not just sampled endpoints',()=>{
  for(const giant of [false,true]){
    const waits=[]
    for(const gap of [23.7,24.3]){
      const s=clear(1),[p]=s.players
      p.angle=0;p.augments=giant?['giant']:[]
      s.mine.ores=[ore('gold',p.x+38*(giant?1.35:1)+gap,RAIL+200)]
      step(s,{p0:{fire:true}})
      for(let i=0;i<45&&p.hooks.length;i++)step(s)
      assert.equal(p.hauled,0)
      assert.equal(s.events.find(e=>e.type==='miss')?.text,gap<24?'差一点':'空钩')
      waits.push(p.fireCd)
    }
    assert.ok(Math.abs(waits[1]-waits[0]-.9)<1e-6)
  }
})

test('a buffered winch locks on the crossing frame before theft, never a frame earlier',()=>{
  for(const d of [295,306])for(const offset of [0,1]){
    const s=clear(),[p,q]=s.players
    if(offset)step(s)
    p.x=q.x=600
    const h=held(4,600,d,400)
    p.hooks=[h];q.hooks=[shot(5,d-64)]
    step(s,{p0:{fire:true}})
    assert.equal(q.snatches,Number(d===306))
    assert.equal(h.pull,d===295?12:undefined)
    assert.equal(!!h.cargo,d===295)
  }
})

test('a stripped hook gives one theft reaction without a second empty-cast reaction on return',()=>{
  const s=clear(),[p,q]=s.players,w=new Watch()
  p.x=q.x=600
  p.hooks=[shot(1,193)];q.hooks=[held(2,600,213,340,'ruby')]
  w.read(snapshot(s,q.id).players)
  const reactions=[]
  for(let i=0;i<28;i++){
    step(s)
    reactions.push(...w.read(snapshot(s,q.id).players).filter(e=>e.pid===q.id).map(e=>e.type))
  }
  assert.deepEqual(reactions,['stolen'])
  assert.ok(!q.hooks.length)
})

test('green priority accounts for weight, distance and the minimum time allowed on a shallow catch',()=>{
  const s=clear(1),[p]=s.players
  const heavy=held(1,p.x,200,500,'rock'),short=held(2,p.x,70,140,'ruby',.5)
  p.hooks=[heavy,short]
  assert.ok(winch(p,heavy).remaining<winch(p,short).remaining)
  assert.equal(activeHook(p),short)
  assert.equal(hint(s,p),'快收 +6')
  step(s,{p0:{fire:true}})
  assert.equal(short.pull,12);assert.equal(heavy.pull,undefined)
  step(s);step(s,{p0:{fire:true}})
  assert.equal(heavy.cargo.k,'gold')
})

test('a shallow side hook keeps its ring on the claw and quotes the rounded increase in banked points',()=>{
  const s=clear(1),[p]=s.players
  const h=held(9,p.x,28,75,'gold',.5)
  h.bounty=false;p.hooks=[h]
  const sight=new Sight({ownerDocument:{createElement:()=>({style:{setProperty(){}}})},prepend(){}})
  const me={...p,raw:p},scene={view:{scale:1,w:1200,h:720},screen:(x,y)=>[x,y]}
  sight.draw(scene,s,me)
  assert.equal(sight.reticle.y,hookPoint(me,h).y)
  assert.equal(hint(s,p),'快收 +2')
  step(s,{p0:{fire:true}})
  for(let i=0;i<8&&p.hooks.length;i++)step(s)
  assert.equal(p.score-Math.round(11*.5),2)
  assert.equal(s.events.find(e=>e.type==='winch')?.text,'快收 +2')
})

test('rock conversion retains the original strike, gear, and one set of on-hit effects',()=>{
  const s=clear(1),[p]=s.players
  p.augments=['power','magic'];p.gear=['gold','tempo'];p.angle=0
  s.mine.ores=[ore('rock',p.x,330)]
  step(s,{p0:{fire:true}})
  for(let i=0;i<25&&!winch(p,activeHook(p))?.ready;i++)step(s)
  const hit=p.score
  assert.ok(hit>0)
  step(s,{p0:{fire:true}})
  assert.equal(p.hooks[0].cargo.k,'gold')
  assert.equal(p.score,hit)
  for(let i=0;i<50&&p.hooks.length;i++)step(s)
  assert.equal(p.score-hit,Math.round(11*1.2+5+5))
  assert.equal(p.hauled,1)
})

test('the shadow recall clears an early cast delay and never auto-fires the next hook',()=>{
  const s=clear(1),[p]=s.players
  p.augments=['shadow']
  step(s,{p0:{fire:true}})
  step(s,{p0:{fire:true,dash:true,x:1}})
  assert.equal(p.fireCd,0);assert.equal(p.vx,510)
  step(s,{p0:{fire:true,dash:true}})
  assert.equal(p.hooks.length,0)
  step(s);step(s,{p0:{fire:true}})
  assert.equal(p.casts,2)
})

test('bots bid against the displayed price only and can fill both slots in the last shop',()=>{
  const r=room(5,12,true,true),s=r.game._.game
  while(s.phase!=='mineShop')frame(r)
  for(const p of s.players){p.tickets=50;p._.shopAt=0;p._.bidLimit=50}
  frame(r)
  assert.equal(view(r).shop.price,7)
  s.t=6
  for(const p of s.players){p._.shopAt=0;p._.bidLimit=0;p.roll={tiles:[0,1,2],prize:0}}
  for(let i=0;i<50;i++)frame(r)
  for(const p of s.players.filter(p=>p.bot)){
    assert.equal(p.gear.length,2)
    assert.equal(new Set(p.gear).size,2)
    assert.equal(p.ready,true)
    assert.ok(p.tickets>=0)
  }
})

for(const [n,party,seed,difficulty] of [[2,false,901,'easy'],[5,true,192,'normal'],[10,true,393,'hard']]){
  test((party?'party':'standalone')+' · '+n+' seats · a scoreless opening can recover through the shop and the storm',()=>{
    const r=room(n,seed,party,true,difficulty),g=party?r.game._.game:r.game
    const rounds=party?3:6,stages=[],shops=[]
    let prev='',lastTotal=0
    while(r.game.phase!=='result'&&r.tick<13500){
      const s=snapshot(r.game,'p0'),p=s.players[0]
      assert.equal(s.rounds,rounds)
      if(prev!==s.phase){
        if(s.phase==='play'){
          stages.push(s.stage)
          assert.equal(p.roundBase,lastTotal)
          assert.equal(roundOre(p),0);assert.equal(roundHaul(p),0)
          if(s.stage===rounds)assert.equal(moodFor(seam(s)).sky,moodFor(6).sky)
        }
        if(s.phase==='augment'){
          const v=view(r),self=v.players[0]
          assert.ok(miningReceipt(self))
          assert.ok(v.players.slice(1).every(q=>!q.offers.length))
          assert.equal(v.mine,undefined)
          lastTotal=self.score
          if(v.stage===2){assert.equal(self.lastIncome,0);assert.equal(lastTotal,0)}
          else assert.ok(self.lastHaul>0&&self.lastIncome>0)
        }
        if(s.phase==='mineShop'){
          shops.push(s.stage)
          if(s.stage===2)assert.equal(p.income,9+Math.min(6,n-1))
        }
        prev=s.phase
      }
      const cmd={deal:s.deal}
      if(s.phase==='augment')cmd.choice=0
      if(s.phase==='mineShop')cmd.ops=['buy:'+s.shop.stock[0],'done']
      if(s.phase==='play'&&s.stage>1){
        cmd.x=s.t<.6?0:Math.floor(s.t/2.3)%2===0?-1:1
        const pull=winch(p,activeHook(p))?.ready
        if(pull||!p.hooks.length&&p.fireCd<=.12&&trace(s,p).ore)Object.assign(cmd,tap(s))
      }
      receiveInput(r,p.id,cmd)
      frame(r)
    }
    assert.equal(r.game.phase,'result')
    assert.deepEqual(stages,Array.from({length:rounds},(_,i)=>i+1))
    assert.deepEqual(shops,party?[2]:[2,3,4,5,6])
    const final=view(r),p=g.players[0]
    assert.ok(p.lastHaul>0&&p.lastIncome>=24)
    assert.equal(p.score,lastTotal+p.lastIncome+p.cashout)
    assert.equal(final.players.find(q=>q.id===p.id).score,p.score)
    assert.equal(final.lastModeResult.length,n)
    assert.ok(g.players.every(q=>!q.hooks.length&&q.tickets>=0))
  })
}
