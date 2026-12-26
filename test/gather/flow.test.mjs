import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,isPrivate,step,snapshot} from '../../dist/js/sim.js'
import {settings,trimFloats} from '../../dist/js/room.js'
import {GAMES} from '../../dist/js/gather/index.js'
import {CARDS,GATHER,GROUPS,MIX,seatsFor} from '../../dist/js/gather/cards.js'
import {PROGRAM} from '../../dist/js/relay.js'
import {PLAY} from '../../dist/js/catalog.js'
import {VERBS} from '../../dist/js/verbs.js'
import {seats,game,run} from './helpers.mjs'

test('every gathering has its own rule, two controls, single-game entry and host itinerary',()=>{
  assert.equal(GATHER.length,30);assert.equal(new Set(PROGRAM).size,44)
  assert.deepEqual(GROUPS.flatMap(g=>g.ids),GATHER)
  assert.deepEqual(Object.keys(GAMES),GATHER)
  for(const [i,id] of GATHER.entries()){
    const row=CARDS[id]
    assert.equal(row.no,i+1)
    assert.equal(row.name,PLAY[id].name)
    assert.equal(row.verb,VERBS[id])
    assert.ok(row.rule&&row.j&&row.k)
    assert.ok(PROGRAM.includes(id))
    assert.ok(GAMES[id].start&&GAMES[id].tick&&GAMES[id].bot)
    assert.deepEqual(settings({modes:['relay'],pool:[id]}).pool,[id])
  }
})
for(const id of GATHER)test(id+' plays with 2, 5 and 10 seats through the real relay',()=>{
  const spec=CARDS[id]
  for(const n of [2,5,10]){
    const settings={modes:['relay'],pool:[id],seed:129+n}
    const players=seats(n,Math.max(1,n-2))
    const g=createGame(players,settings)
    const child=g._.game
    const k=seatsFor(id,n)
    assert.equal(child.players.length,k)
    if(spec.type==='team'){
      const first=g.players.filter(p=>p.team===0)
      assert.equal(first.length,k/2)
      assert.ok(Math.abs(first.filter(p=>!p.bot).length-g.players.filter(p=>!p.bot).length/2)<=.5)
    }
    if(spec.type==='pair'){
      const mixed=new Set()
      for(const q of child.players){
        const pair=child.players.filter(p=>p.pair===q.pair)
        assert.equal(pair.length,2)
        if(pair[0].bot!==pair[1].bot)mixed.add(q.pair)
      }
      assert.ok(mixed.size<=1)
    }
    assert.equal(isPrivate(g),!!GAMES[id].view)
    let inPlay=0,recap=false
    for(let tick=0;tick<3400&&g.phase!=='result';tick++){
      const keys={}
      if(g.phase==='play'){
        inPlay++
        for(let i=0;i<n;i++)if(!g.players[i].bot){
          const t=(tick+i*17)%105
          keys['p'+i]={x:Math.cos((t+i)/16),y:Math.sin((t-i)/14),fire:t<7||t>84,dash:t>25&&t<48}
        }
      }
      if(g.phase==='recap')recap=true
      step(g,keys)
      if(tick%83===0&&g.phase!=='result'){
        const v=snapshot(g,'p0')
        assert.equal(v.mode,id);assert.equal(v.relay.id,id)
        assert.ok(!Object.hasOwn(v,'_'))
        const packet=JSON.stringify(v,(key,value)=>{
          if(typeof value==='number'&&!Number.isFinite(value))assert.fail(id+' non-finite '+key)
          return trimFloats(key,value)
        })
        assert.ok(Buffer.byteLength(packet)<12288,id+' '+Buffer.byteLength(packet))
        for(const p of child.players)assert.ok(Number.isFinite(p.x+p.z+p.a+p.vx+p.vz))
      }
    }
    assert.equal(g.phase,'result');assert.ok(inPlay>30&&recap)
    assert.equal(g.players.length,n,'temporary guests leave before scoring')
    assert.equal(g.lastModeResult.length,n)
    if(spec.type==='all')assert.equal(new Set(g.players.map(p=>p.points)).size,1)
    for(const p of g.players){
      const row=g.lastModeResult.find(r=>r.id===p.id)
      assert.equal(row.gain,p.points)
      assert.equal(p.points,[8,14,20][row.result+1])
    }
  }
})

test('fixed host order is deterministic and the real roster survives fills, disconnects and votes',()=>{
  const chosen=settings({modes:['relay'],order:'fixed',pool:MIX,turns:0})
  const g=createGame(seats(5,1),{...chosen,seed:811})
  const points=new Map(g.players.map(p=>[p.id,0]))
  for(let i=0;i<MIX.length;i++){
    assert.equal(g.current,MIX[i]);assert.ok(g.players.length>=5)
    const p=g.players[0]
    p.bot=true;step(g);assert.ok(g._.game.players[0].bot);p.bot=false
    for(let frames=0;frames<4000&&g._.game;frames++)step(g)
    assert.equal(g.players.length,5)
    for(const row of g.lastModeResult){
      const gain=[4,7,10][row.result+1]*(i===MIX.length-1?2:1)
      points.set(row.id,points.get(row.id)+gain)
      assert.equal(g.players.find(p=>p.id===row.id).points,points.get(row.id))
    }
    if(i<MIX.length-1){
      assert.equal(g.ballot.vote,false)
      assert.deepEqual(g.ballot.options,[MIX[i+1]])
      while(g.phase==='intermission')step(g)
    }
  }
  assert.equal(g.phase,'result')
  assert.deepEqual(g.played,MIX)
})

test('idle takeover is local to a critical job and relinquishes immediately on a real input',()=>{
  const g=game('mime',3)
  run(g,89)
  assert.ok(g.players.every(p=>!p.auto))
  step(g)
  assert.equal(g.players[0].auto,true)
  assert.equal(g.players[1].auto,false)
  step(g,{p0:{x:1}})
  assert.equal(g.players[0].auto,false)
  assert.equal(g.players[0].bot,false)
  assert.ok(!g.players[0].intent)
  g.players[1].bot=true;run(g,4)
  assert.ok(g.players[1].auto)
  g.players[1].bot=false;step(g,{p1:{fire:true}})
  assert.ok(!g.players[1].auto)
})

test('every roster size gets just the required helpers. Mixed tables pair people first and balance both teams',()=>{
  for(const id of GATHER)for(let n=1;n<=10;n++){
    const spec=CARDS[id]
    const people=Math.max(1,n-1)
    const initial=seats(n,people)
    const s=createGame(initial,{modes:[id],seed:1459})
    const base=Math.max(n,spec.min)
    const total=base+(spec.even?base%2:0)
    assert.equal(s.players.length,total,id)
    assert.equal(s.players.filter(p=>p.helper).length,total-n)
    assert.equal(new Set(s.players.map(p=>p.id)).size,total)
    if(spec.type==='team'){
      const human=s.players.filter(p=>!p.bot&&p.team===0)
      assert.ok(Math.abs(2*human.length-people)<=1,id)
    }
    if(spec.type==='pair'){
      const pairCount=new Set(s.players.filter(p=>!p.bot).map(p=>p.pair))
      assert.equal(pairCount.size,Math.ceil(people/2),id)
    }
  }
})
