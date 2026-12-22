import test from 'node:test'
import assert from 'node:assert/strict'
import {book,SPECIAL,SPECIAL_MODES} from '../dist/js/expansion.js'
import {RUNES,pool,CHANGE,LEVELS,TIERS} from '../dist/js/runes.js'
import {createGame,step,snapshot} from '../dist/js/sim.js'
import {icon} from '../dist/js/icons.js'

const modes=['mine','fuse']
function game(mode,seed,n=2,bots=0){
  const players=Array.from({length:n},(_,i)=>({id:'p'+i,name:'玩家'+i,skin:i,bot:i>=n-bots}))
  return createGame(players,{modes:[mode],seed})
}
function send(s,commands){
  const inputs={}
  commands.forEach((cmd,i)=>{if(cmd)inputs['p'+i]={deal:s.deal,...cmd}})
  step(s,inputs)
}
// Exercise both actual transitions and game-specific start/end hooks while
// skipping the middle of each play period in the randomized draft tests.
function finishStage(s){
  assert.equal(s.phase,'intro')
  s.left=.01
  step(s)
  assert.equal(s.phase,'play')
  assert.equal(s.left,SPECIAL_MODES[s.mode].halfTime)
  s.t=s.left-.01
  s.left=.01
  step(s)
}
function firstDraft(s){
  if(s.mode!=='mine')return
  assert.equal(s.stage,1)
  assert.equal(s.rounds,6)
  assert.ok(s.players.every(p=>!p.offers.length&&!p.augments.length&&!p.gear.length&&!p.tickets))
  finishStage(s)
  assert.equal(s.stage,2)
  assert.equal(s.phase,'augment')
}
function exitShop(s){
  if(s.mode!=='mine')return
  assert.equal(s.phase,'mineShop')
  s.t=1.1
  send(s,s.players.map(()=>({ops:['done']})))
  assert.equal(s.phase,'intro')
}

test('Both game guides expose the same 36 named runes, three transformations and 33 live effects',()=>{
  assert.deepEqual(LEVELS,[3,7,11,15])
  assert.deepEqual(TIERS.slice(1),['白银','黄金','棱彩'])
  assert.equal(pool.length,36)
  assert.deepEqual(pool,Object.keys(RUNES))
  assert.equal(new Set(pool.map(id=>RUNES[id].name)).size,36)
  assert.deepEqual(Object.keys(CHANGE).sort(),['chaos','transGold','transPrism'])
  const effects=pool.filter(id=>!CHANGE[id])
  assert.equal(effects.length,33)
  for(const tier of [1,2,3])assert.equal(pool.filter(id=>RUNES[id].tier===tier).length,12)
  for(const mode of modes){
    const guide=book(mode)
    assert.deepEqual(Object.keys(guide),pool)
    assert.deepEqual(Object.keys(SPECIAL[mode].EFFECTS).sort(),[...effects].sort())
    for(const id of pool){
      const {desc,...meta}=guide[id]
      assert.deepEqual(meta,RUNES[id])
      assert.match(meta.name,/\p{Script=Han}/u)
      if(meta.icon!=='star')assert.notEqual(icon(meta.icon),icon('star'),id+' falls back to the default icon')
      assert.match(desc,/\p{Script=Han}/u)
      assert.equal(desc,CHANGE[id]||SPECIAL[mode].EFFECTS[id])
    }
  }
})

test('A slot can be refreshed once, independently of other players, and malformed or stale inputs are ignored',()=>{
  const s=game('mine',714)
  firstDraft(s)
  const [a,b]=s.players
  const initial=[...a.offers],other=[...b.offers]
  for(const bad of [-1,3,.5,'0',true,NaN,null,undefined])send(s,[{choice:bad,reroll:bad}])
  send(s,[{deal:s.deal-1,choice:2,reroll:1}])
  send(s,[{deal:undefined,choice:2,reroll:1}])
  assert.equal(a.choice,-1)
  assert.deepEqual(a.offers,initial)
  assert.equal(a.rerolled,0)
  let mask=0
  for(const i of [2,0,1]){
    const before=[...a.offers]
    send(s,[{reroll:i}])
    mask|=1<<i
    assert.equal(a.rerolled,mask)
    assert.notEqual(a.offers[i],before[i])
    before[i]=a.offers[i]
    assert.deepEqual(a.offers,before)
    send(s,[{reroll:i}])
    assert.deepEqual(a.offers,before)
    assert.equal(a.choice,-1)
    assert.equal(b.rerolled,0)
    assert.deepEqual(b.offers,other)
  }
  assert.equal(new Set([...initial,...a.offers]).size,6)
})

test('A ready player is locked, bots choose on their own and everyone waits for the last human',()=>{
  const s=game('fuse',909,10,8)
  const a=s.players[0],before=[...a.offers]
  send(s,[{choice:1}])
  step(s,{},2)
  assert.equal(s.phase,'augment')
  assert.equal(a.choice,1)
  assert.equal(s.players[1].choice,-1)
  assert.ok(s.players.slice(2).every(p=>p.choice>=0&&p.choice<3))
  send(s,[{choice:0,reroll:2}])
  assert.deepEqual(a.offers,before)
  assert.equal(a.choice,1)
  const wire=JSON.parse(JSON.stringify(snapshot(s,a.id)))
  assert.equal(wire.players[0].choice,1)
  assert.equal(wire.players[0].rerolled,0)
  assert.deepEqual(wire.players[1].offers,[])
  assert.equal(wire.players[1].goldSlot,undefined)
  assert.equal(wire.players[0]._,undefined)
  assert.equal(wire._,undefined)
  send(s,[null,{choice:2}])
  assert.equal(s.phase,'intro')
  assert.ok(s.players.every(p=>p.augments.length>0&&p.offers.length===0))
})

test('All-ready keeps the minimum reveal time and an expired choice uses the current first offer',()=>{
  const s=game('mine',31)
  firstDraft(s)
  const deal=s.deal
  send(s,[{choice:0},{choice:1}])
  step(s,{},1.2)
  assert.equal(s.phase,'augment')
  step(s,{},.1)
  exitShop(s)
  assert.equal(s.phase,'intro')
  finishStage(s)
  assert.equal(s.phase,'augment')
  assert.notEqual(s.deal,deal)
  const [a,b]=s.players
  send(s,[{deal,choice:0},{deal,reroll:1}])
  assert.equal(a.choice,-1)
  assert.equal(b.rerolled,0)
  send(s,[{reroll:0}])
  const first=a.offers[0]
  const slot=b.offers.findIndex(id=>!CHANGE[id])
  const other=b.offers[slot]
  send(s,[null,{choice:slot}])
  step(s,{},s.left-.06)
  assert.equal(s.phase,'augment')
  step(s,{},.07)
  exitShop(s)
  assert.equal(s.phase,'intro')
  if(!CHANGE[first])assert.deepEqual(a.lastPick,[first])
  else assert.ok(a.lastPick.every(id=>!CHANGE[id]&&RUNES[id]))
  assert.deepEqual(b.lastPick,[other])
})

test('Replaying a mode resets the deck and active effects, with a new deal identity for every draft',()=>{
  const playlist=['mine','fuse','mine']
  const s=createGame([{id:'p0',name:'甲',skin:0},{id:'p1',name:'乙',skin:1}],{modes:playlist,seed:456})
  const deals=new Set(),seenBefore=new Set()
  let repeatedInNewGame=false
  for(const mode of playlist){
    assert.equal(s.mode,mode)
    assert.ok(s.players.every(p=>p.augments.length===0))
    const current=new Set()
    firstDraft(s)
    for(let stage=mode==='mine'?2:1;stage<=(mode==='mine'?6:4);stage++){
      assert.equal(s.phase,'augment')
      assert.equal(s.stage,stage)
      assert.ok(!deals.has(s.deal))
      deals.add(s.deal)
      for(const id of s.players[0].offers){
        if(seenBefore.has(id))repeatedInNewGame=true
        assert.ok(!current.has(id))
        current.add(id)
      }
      // Only one player refreshes and only on alternating stages.
      if(stage%2===0)send(s,[null,{reroll:1}])
      s.t=1.31
      send(s,[{choice:0},{choice:2}])
      assert.ok(s.players.every(p=>p.augments.length>=stage-(mode==='mine'?1:0)))
      exitShop(s)
      finishStage(s)
    }
    for(const id of current)seenBefore.add(id)
  }
  assert.equal(s.phase,'result')
  assert.equal(deals.size,14)
  assert.ok(repeatedInNewGame)
})

for(const mode of modes)test(mode+' drafts survive 256 seeds with all slots refreshed, repeated tiers and all three transformations',()=>{
  const offered=new Set(),selected=new Set(),repeated=new Set(),upgrades=new Set()
  for(let run=0;run<256;run++){
    const seed=Math.imul(run,0x9e3779b9)>>>0
    const n=mode==='mine'?1+run%10:2+run%9
    const s=game(mode,seed,n)
    const seen=s.players.map(()=>new Set()),tiers=[],deals=new Set()
    firstDraft(s)
    for(let stage=mode==='mine'?2:1;stage<=(mode==='mine'?6:4);stage++){
      const context=mode+' seed '+seed+' stage '+stage
      assert.equal(s.phase,'augment',context)
      assert.equal(s.stage,stage)
      assert.equal(s.level,mode==='mine'?4*stage-5:LEVELS[stage-1])
      assert.equal(s.half,1+(stage-1)%2)
      assert.ok(!deals.has(s.deal))
      deals.add(s.deal)
      if(tiers.includes(s.tier))repeated.add(s.tier)
      tiers.push(s.tier)
      assert.ok(tiers.filter(t=>t===s.tier).length<=2,context)
      const record=(i,id,tier)=>{
        assert.equal(RUNES[id]?.tier,tier,context+' unexpected card '+id)
        assert.ok(!seen[i].has(id),context+' duplicate offer '+id+' for p'+i)
        seen[i].add(id)
        offered.add(id)
      }
      const before=s.players.map((p,i)=>{
        assert.equal(p.choice,-1)
        assert.equal(p.rerolled,0)
        assert.equal(p.offers.length,3)
        assert.ok([-1,0,1,2].includes(p.goldSlot))
        for(const id of p.offers)record(i,id,s.tier)
        return [...p.augments]
      })
      for(let slot=0;slot<3;slot++){
        send(s,s.players.map(()=>({reroll:slot})))
        s.players.forEach((p,i)=>{
          const enhanced=slot===p.goldSlot
          if(enhanced)upgrades.add(s.tier)
          record(i,p.offers[slot],s.tier+Number(enhanced))
          assert.equal(p.rerolled,(1<<(slot+1))-1)
        })
      }
      // Prefer a conversion whenever available to exercise deck reservations
      // with the maximum number of single-slot refreshes in future stages.
      const commands=s.players.map((p,i)=>{
        const convert=p.offers.findIndex(id=>CHANGE[id])
        return {choice:convert<0?(i+stage+run)%3:convert}
      })
      const choices=s.players.map((p,i)=>p.offers[commands[i].choice])
      s.t=1.31
      send(s,commands)
      exitShop(s)
      assert.equal(s.phase,'intro',context)
      s.players.forEach((p,i)=>{
        const chosen=choices[i]
        selected.add(chosen)
        assert.equal(p.lastPick.length,chosen==='chaos'?2:1)
        if(!CHANGE[chosen])assert.equal(p.lastPick[0],chosen)
        for(const id of p.lastPick){
          assert.ok(RUNES[id]&&!CHANGE[id],context+' unresolved transformation')
          if(chosen==='transGold')assert.equal(RUNES[id].tier,2)
          if(chosen==='transPrism')assert.equal(RUNES[id].tier,3)
          seen[i].add(id)
        }
        assert.deepEqual(p.augments,[...before[i],...p.lastPick])
        assert.equal(new Set(p.augments).size,p.augments.length,context)
        assert.equal(p.choice,-1)
        assert.equal(p.offers.length,0)
        assert.equal(p.rerolled,undefined)
        assert.equal(p.goldSlot,undefined)
      })
      finishStage(s)
    }
    assert.equal(s.phase,'result')
  }
  assert.deepEqual(offered,new Set(pool))
  assert.deepEqual(selected,new Set(pool))
  assert.deepEqual(repeated,new Set([1,2,3]))
  assert.deepEqual(upgrades,new Set([1,2]))
})
