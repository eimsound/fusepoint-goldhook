import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step} from '../dist/js/sim.js'
import {start,tick,activeHook,winch} from '../dist/js/mine.js'
import {ORE,RAIL,REACH,trace,drift,refill,seam} from '../dist/js/mine-field.js'

function field(seed=17,n=4,stage=1){
  const players=Array.from({length:n},(_,i)=>({id:'p'+i,score:0,augments:[]}))
  const s={t:0,left:45,stage,half:stage%2?1:2,players}
  const api={rng:()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),
    fx(){},event(){},score(p,v){p.score+=v}}
  start(s,api)
  return {s,api,m:s.mine,p:players[0],frame(input={}){
    s.t+=1/30;s.left-=1/30;tick(s,api,{p0:input},1/30)
  }}
}
const ore=(k,x,y,id=42)=>({id,k,x,y,r:ORE[k].r})

test('seeded openings have space, reachable depths, clear starts and two open shafts',()=>{
  assert.deepEqual(field().m,field().m)
  assert.notDeepEqual(field(27).m,field().m)
  for(let i=0;i<Number(process.env.MINE_MAPS||400);i++){
    const n=1+i%10,stage=1+Math.floor(i/10)%6
    const {s,m}=field(17+i*731,n,stage),info='map '+i+', '+n+' miners, stage '+stage
    assert.equal(m.count,22+Math.round(n*1.1),info)
    assert.equal(m.ores.length,m.count,info)
    assert.equal(m.ores.filter(o=>o.k==='crown').length,seam(s).crowns,info)
    assert.equal(m.ores.filter(o=>o.k==='rock').length,seam(s).rocks,info)
    assert.equal(m.shape,seam(s).shape,info)
    for(const p of s.players)assert.equal(trace(s,p).ore?.k,'gold',info+' first swing')
    const wealth=[0,0,0,0,0]
    for(const o of m.ores){
      assert.ok(o.x-o.r>22&&o.x+o.r<1178&&o.y-o.r>RAIL+75,info)
      assert.ok(o.y-o.r<RAIL+REACH,info)
      if(!o.pace)assert.ok(Math.abs(o.y-drift(m,o.x))>=(30+o.r+9)*1.1,info)
      assert.ok(!m.ores.some(q=>q!==o&&Math.hypot(o.x-q.x,o.y-q.y)<o.r+q.r+15),info)
      wealth[Math.min(4,Math.floor((o.x-65)/214))]+=ORE[o.k].value
    }
    if(m.shape==='fault')assert.ok(wealth[2]<=Math.min(wealth[0],wealth[4])+8,info+' fault '+wealth)
    else if(m.shape==='sides')assert.ok(wealth[0]+wealth[4]>wealth[2],info+' sides '+wealth)
    else assert.ok(Math.min(...wealth)>=m.count,info+' wealth '+wealth)
    for(const augments of [[],['giant']]){
      for(const p of s.players)assert.equal(trace(s,{...p,augments,angle:0}).ore?.k,'gold',info)
      const seen=new Set()
      for(let x=65;x<=1135&&seen.size<2;x++){
        const o=trace(s,{x,angle:0,augments}).ore
        if(o?.k==='crown')seen.add(o.id)
      }
      assert.ok(seen.size>=2,info+' '+augments)
    }
  }
})
test('priority seat parks above the richest region without stacking carts',()=>{
  const players=Array.from({length:2},(_,i)=>({id:'p'+i,score:0,augments:[],prize:i?null:'seat'}))
  let seed=1
  const s={t:0,left:45,stage:3,half:1,players}
  const api={rng:()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),fx(){},event(){},score(){}}
  start(s,api)
  const wealth=[0,0,0,0,0]
  for(const o of s.mine.ores)wealth[Math.min(4,Math.floor((o.x-65)/214))]+=ORE[o.k].value
  const rich=wealth.indexOf(Math.max(...wealth))
  assert.equal(rich,4)
  assert.equal(Math.min(4,Math.floor((players[0].x-65)/214)),rich)
  assert.equal(players[0].x,Math.round(65+(rich+.5)*214))
  assert.notEqual(players[0].x,players[1].x)
  assert.ok(Math.abs(players[0].x-players[1].x)>=48)
  assert.equal(trace(s,players[0]).ore?.k,'gold')
  assert.equal(trace(s,players[1]).ore?.k,'gold')
  const crowd=Array.from({length:10},(_,i)=>({id:'p'+i,score:0,augments:[],prize:i===4?'seat':null}))
  seed=1
  const many={t:0,left:45,stage:3,half:1,players:crowd}
  start(many,api)
  const spots=crowd.map(p=>p.x)
  assert.equal(new Set(spots).size,spots.length)
  for(let i=0;i<spots.length;i++)for(let j=i+1;j<spots.length;j++)assert.ok(Math.abs(spots[i]-spots[j])>=40)
  const richMany=[0,0,0,0,0]
  for(const o of many.mine.ores)richMany[Math.min(4,Math.floor((o.x-65)/214))]+=ORE[o.k].value
  assert.equal(Math.min(4,Math.floor((crowd[4].x-65)/214)),richMany.indexOf(Math.max(...richMany)))
})

test('the displayed lead on a moving scout matches the actual catch',()=>{
  const {s,p,m,frame}=field(73,1)
  m.bend=-p.x*.006
  const x=p.x-64,scout={...ore('koi',x,drift(m,x)),dir:1}
  p.angle=0;m.count=0;m.ores=[scout]
  const hit=trace(s,p)
  assert.equal(hit.ore,scout)
  assert.ok(hit.lead.x>x+40)
  assert.equal(scout.x,x)
  frame({fire:true})
  for(let i=0;i<20&&!p.hooks[0].cargo;i++)frame()
  assert.equal(p.hooks[0].cargo,scout)
  assert.ok(Math.abs(scout.x-hit.lead.x)<1e-6)
  assert.ok(Math.abs(p.hooks[0].d-hit.d)<1e-6)
})
test('the sight and the cast select the first contact, even on a grazing shot',()=>{
  const {s,p,m,frame}=field()
  const a=ore('ruby',p.x+31.99,RAIL+106),b=ore('crown',p.x,RAIL+201,43)
  p.angle=0;m.ores=[b,a];m.count=0
  const hit=trace(s,p)
  assert.equal(hit.ore,a)
  frame({fire:true,x:1})
  for(let i=0;i<5&&!p.hooks[0].cargo;i++)frame()
  assert.equal(p.hooks[0].cargo,a)
  assert.ok(Math.abs(p.hooks[0].d-hit.d)<1e-6)
})
test('replenishment warns first, avoids cleared pockets and waits for outbound side hooks',()=>{
  const {s,p,m,api}=field()
  const holes=m.ores.splice(0,6).map(o=>({...o,at:1}))
  const track={nextSpawn:2.65,holes}
  s.t=2.64;refill(s,api.rng,track);assert.equal(m.pending.length,0)
  s.t=2.65;refill(s,api.rng,track)
  assert.ok(m.pending.length>=3)
  assert.equal(m.ores.length,m.count-6)
  for(const o of m.pending)assert.ok(!holes.some(q=>Math.hypot(o.x-q.x,o.y-q.y)<o.r+21))
  const target=m.pending[0]
  p.augments=['giant']
  p.hooks=[{mode:'cast',x:target.x+target.r+13,y:RAIL,ux:0,uy:1,d:0,ratio:.5}]
  s.t=3.66;refill(s,api.rng,track)
  assert.ok(m.pending.includes(target)&&!m.ores.includes(target))
  p.hooks=[];s.t=3.72;refill(s,api.rng,track)
  assert.ok(m.ores.includes(target)&&!m.pending.includes(target))
})
test('moving scouts keep clearance while ten miners dig and new veins appear',()=>{
  for(let stage=1;stage<=6;stage++){
    const {s,frame,m}=field(525,10,stage)
    for(const p of s.players)p.bot=true
    let visits=new Set(),warnings=0
    for(let i=0;i<1350;i++){
      frame()
      warnings+=m.pending.length
      const scout=m.ores.find(q=>q.k==='koi')
      if(!scout)continue
      visits.add(scout.id)
      for(const o of [...m.ores,...m.pending])if(o!==scout){
        assert.ok(Math.hypot(scout.x-o.x,scout.y-o.y)>=scout.r+o.r+9)
      }
    }
    assert.ok(warnings>0&&visits.size>=3)
    assert.equal(m.pending.length,0)
    assert.ok(m.rush)
  }
})
test('a well-timed hit converts a rock, while holding fire does not auto-win',()=>{
  for(const stage of [1,3])for(const hold of [false,true]){
    const {m,p,frame}=field(7,1,stage)
    m.ores=[ore('rock',p.x,280)];m.count=0;p.angle=0
    frame({fire:true})
    for(let i=0;i<60&&p.hooks.length;i++)frame({fire:hold||!!winch(p,activeHook(p))?.ready})
    assert.equal(p.score,hold?2:stage===3?19:11)
    assert.equal(p.hauled,hold?0:1)
  }
})
test('bounty locks on contact, and a ready side hook takes priority',()=>{
  const {s,p,m,frame}=field()
  s.t=7.78;m.ores=[ore('gold',p.x,252),ore('ruby',p.x+111,329,43)];m.count=0;p.angle=0
  frame({fire:true})
  for(let i=0;i<20&&!winch(p,p.hooks[0])?.ready;i++)frame()
  assert.equal(m.order,'ruby')
  const h=p.hooks[0]
  p.hooks.unshift({...h,id:22,y:RAIL+h.haul,ratio:.5})
  assert.equal(activeHook(p),h)
  frame({fire:true})
  assert.equal(h.pull,12)
})
test('the buzzer lets a launched hook bank once but never lets another cast begin',()=>{
  const s=createGame([{id:'a',name:'小金',skin:0},{id:'b',name:'小银',skin:1}],{modes:['mine'],seed:52})
  while(s.phase==='augment')step(s,{a:{deal:s.deal,choice:0},b:{deal:s.deal,choice:0}})
  s.left=.01;step(s)
  const [p,b]=s.players
  p.angle=0;s.t=44.95;s.left=.05
  s.mine.count=0;s.mine.ores=[ore('crown',p.x,580)]
  step(s,{a:{fire:true}})
  step(s,{b:{fire:true}})
  assert.equal(s.phase,'play')
  assert.equal(b.casts,0)
  for(let i=0;s.phase==='play'&&i<93;i++)step(s,{a:{fire:true},b:{fire:true}})
  assert.equal(s.phase,'augment')
  assert.equal(p.lastOre,29)
  assert.equal(p.score,24)
  assert.equal(p.casts,1)
  assert.equal(b.casts,0)
})
