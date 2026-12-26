import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step} from '../dist/js/sim.js'
import {receiveInput,consumeInputs} from '../dist/js/room.js'
import {activeHook,appraisal,start,winch} from '../dist/js/mine.js'
import {ORE,RAIL,drift,trace} from '../dist/js/mine-field.js'
import {available} from '../dist/js/mine-shop.js'

const game=(n=2,rounds=6)=>createGame(Array.from({length:n},(_,i)=>({id:'p'+i,name:'车手'+i,skin:i})),
  {modes:['mine'],seed:73,mineRounds:rounds})
const skip=s=>{s.t+=s.left-.01;s.left=.01;step(s)}
function empty(n=2){
  const s=game(n)
  skip(s);s.mine.ores=[];s.mine.count=0
  return s
}
const ore=(k,x,y)=>({k,x,y,id:88,r:ORE[k].r})

test('priority seating preserves a separate opening gold for every cart, including giant claws',()=>{
  for(const seed of [6,10,11,16,19,32,35,38,46,99,2163,4690,4751,6730]){
    const n=1+seed%10,stage=[2,3,6][Math.floor(seed/20)%3],s=game(n,stage===2?3:6)
    const winner=s.players[Math.floor(seed/11)%n]
    let state=seed
    s._.api.rng=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
    s.half=1+Math.floor(seed/10)%2;s.stage=stage;winner.prize='seat'
    for(const p of s.players)p.augments=seed%4<2?[]:['giant']
    start(s,s._.api);skip(s)
    const zone=x=>Math.min(4,Math.floor((x-65)/214)),wealth=[0,0,0,0,0]
    for(const o of s.mine.ores){
      wealth[zone(o.x)]+=ORE[o.k].value
      assert.ok(Math.abs(o.y-drift(s.mine,o.x))>=(o.r+39)*1.1)
      assert.ok(!s.mine.ores.some(q=>q!==o&&Math.hypot(o.x-q.x,o.y-q.y)<o.r+q.r+15))
    }
    assert.equal(wealth[zone(winner.x)],Math.max(...wealth))
    const targets=s.players.map(p=>trace(s,p).ore)
    assert.equal(new Set(targets).size,n)
    assert.ok(targets.every(o=>o?.k==='gold'))
    step(s,Object.fromEntries(s.players.map(p=>[p.id,{fire:true}])))
    for(let i=0;i<12&&s.players.some(p=>!p.hooks[0]?.cargo);i++)step(s)
    for(const [i,p] of s.players.entries())assert.equal(p.hooks[0].cargo,targets[i])
  }
})

test('interception sights lead a reel, respect lock expiry and ignore cargo that will already be safe',()=>{
  for(const rotate of [false,true])for(const [x,y,secure,expected] of [[300,240,0,false],[600,420,.2,true],[600,420,.7,false]]){
    const s=empty(),[p,q]=s.players
    if(rotate)step(s)
    p.x=x;q.x=600
    const hx=x===300?460:600,cargo=ore('gold',hx,y+30)
    p.angle=Math.atan2(hx-x,y-RAIL)
    const h={id:55,x:hx,y,mode:'reel',haul:Math.hypot(hx-q.x,y-RAIL)+88,secure,cargo,ratio:1,value:11}
    q.hooks=[h]
    const hit=trace(s,p)
    assert.equal(!!hit.holder,expected)
    assert.equal(h.y,y);assert.equal(h.secure,secure)
    if(expected){assert.equal(hit.holder.f,h);assert.ok(hit.lead.y<y)}
    step(s,{p0:{fire:true}})
    for(let j=0;j<24&&p.hooks[0]?.mode==='cast';j++)step(s)
    assert.equal(!!p.snatches,expected)
    if(expected)assert.ok(Math.abs(p.hooks[0].d-hit.d)<1e-6)
  }
})

test('a recall resolves before a same-frame interception in either turn order',()=>{
  for(const rotate of [false,true]){
    const s=empty(),[p,q]=s.players
    if(rotate)step(s)
    p.hooks=[{id:1,mode:'cast',x:600,y:320,ux:0,uy:1,d:193,ratio:1}]
    q.hooks=[{id:2,mode:'reel',x:600,y:340,haul:350,cargo:ore('ruby',600,340),value:19,ratio:1}]
    step(s,{p1:{jump:true}})
    assert.equal(p.snatches,0)
    assert.equal(q.hooks.length,0)
    assert.ok(q.dashCd>0)
  }
})

test('a buffered recast after recall keeps the tapped sight, and a held press never casts twice',()=>{
  const s=empty(1),[p]=s.players
  for(let i=0;i<4;i++)step(s)
  step(s,{p0:{fire:true}});step(s,{p0:{dash:true}})
  const a=p.angle,item=ore('ruby',p.x+380*Math.sin(a),RAIL+380*Math.cos(a))
  s.mine.ores=[item]
  assert.equal(trace(s,p).ore,item);assert.ok(p.fireCd>0)
  const hold={p0:{fire:true}}
  for(let i=0;i<6&&!p.hooks.length;i++)step(s,hold)
  assert.equal(p.hooks[0].ux,Math.sin(a))
  for(let i=0;i<25&&p.hooks[0].mode==='cast';i++)step(s,hold)
  assert.equal(p.hooks[0].cargo,item)
  for(let i=0;i<70;i++)step(s,hold)
  assert.equal(p.casts,2);assert.equal(p.hauled,1)
})

test('a moving scout uses its predicted contact depth for the lantern quote and payout',()=>{
  const s=empty(1),[p]=s.players
  s.mine.bend=-p.x*.006+.12;p.gear=['lantern'];p.angle=0
  const x=p.x-64,scout={...ore('koi',x,drift(s.mine,x)),dir:1}
  s.mine.ores=[scout]
  const hit=trace(s,p)
  assert.ok(scout.y<418&&hit.lead.y>=418)
  assert.equal(appraisal(p,hit).value,48)
  step(s,{p0:{fire:true}})
  for(let j=0;j<70&&p.hooks.length;j++)step(s)
  assert.equal(p.score,48)
})

test('a simultaneous outbid and ready press always gives the previous leader another turn',()=>{
  for(const first of [0,1]){
    const s=game(2,3)
    for(let i=0;i<5&&s.phase!=='mineShop';i++)skip(s)
    assert.equal(s.phase,'mineShop')
    const p=s.players[first],q=s.players[1-first],cmd=(...ops)=>({deal:s.deal,ops})
    s.t=17.6;s.left=.4
    step(s,{[p.id]:cmd('bid:7','bid:7')})
    step(s,{[q.id]:cmd('bid:9','bid:9','done'),[p.id]:cmd('done','done')})
    assert.equal(s.phase,'mineShop');assert.equal(s.left,2.5)
    assert.equal(s.shop.leader,q.id);assert.equal(q.ready,true);assert.equal(p.ready,false)
    assert.equal(available(s.shop,q),0);assert.equal(available(s.shop,p),9)
    step(s,{[p.id]:cmd('done')})
    assert.equal(s.phase,'intro');assert.equal(q.tickets,0);assert.equal(p.tickets,9)
  }
})

test('the last cast lands at exact reach in both directions, but misses just past it',()=>{
  for(const a of [-1.10,-.93,-.48,.48,.93,1.10])for(const gap of [0,.001]){
    const s=empty(1),[p]=s.players,d=p.reach+ORE.ruby.r+10+gap
    s.left=.05;s.t=44.95;p.angle=a
    s.mine.ores=[ore('ruby',p.x+d*Math.sin(a),RAIL+d*Math.cos(a))]
    assert.equal(!!trace(s,p).ore,!gap)
    step(s,{p0:{fire:true}})
    for(let i=0;i<95&&s.phase==='play';i++)step(s,{p0:{jump:true,fire:true}})
    assert.equal(s.phase,'augment');assert.equal(p.casts,1)
    assert.equal(p.lastOre,gap?0:19)
  }
})

for(const rounds of [3,6])for(const n of [1,10])test(`room controls complete ${rounds} stages with ${n} human ${n===1?'seat':'seats'}`,()=>{
  const s=game(n,rounds),room={game:s,inputs:{},tick:0}
  let shops=0,auctions=0,stages=0,recalls=0,previous=''
  while(s.phase!=='result'&&room.tick<13000){
    if(previous!==s.phase){
      if(s.phase==='mineShop'){shops++;auctions+=Number(s.shop.auction)}
      if(s.phase==='play')stages++
      if(previous==='play')assert.ok(s.players.every(p=>p.lastHaul>0))
      previous=s.phase
    }
    for(const [i,p] of s.players.entries()){
      const cmd={deal:s.deal}
      if(s.phase==='play'){
        const ready=winch(p,activeHook(p))?.ready
        cmd.x=s.t<.7?0:Math.floor(s.t/3+i)%2===0?-1:1
        cmd.fire=!!ready||!p.hooks.length&&p.fireCd<=.10&&(!p.casts||!!trace(s,p).ore||s.left<1)
        cmd.dash=!p.hooks.length&&!cmd.fire&&p.brake>.1&&room.tick%15<=3
        cmd.jump=p.casts===2&&!!p.hooks.length&&!p.dashCd
        if(cmd.jump)recalls++
      }else if(s.phase==='mineShop'){
        const item='buy:'+s.shop.stock[0]
        cmd.ops=s.shop.auction&&i===0&&s.shop.leader==null?['bid:7','bid:7','done']:[item,item,'done']
      }else if(s.phase==='augment')cmd.choice=i%3
      receiveInput(room,p.id,cmd)
    }
    step(s,room.inputs);consumeInputs(room);room.tick++
  }
  assert.equal(s.phase,'result')
  assert.deepEqual([stages,shops,auctions,recalls],[rounds,rounds===3?1:5,rounds===3?1:2,n*rounds])
  assert.ok(s.players.every(p=>p.lastHaul>0&&p.score>0&&p.tickets>=0&&p.hooks.length===0))
})
