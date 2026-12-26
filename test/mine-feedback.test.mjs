import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,snapshot} from '../dist/js/sim.js'
import {BRAKE,RAIL,hint,hookAction,activeHook,winch} from '../dist/js/mine.js'
import {minePayout,standings} from '../dist/js/play/results.js'

test('the thumb key distinguishes approach, prepress, green and expired quick-reel windows',()=>{
  const hook={mode:'reel',x:450,y:RAIL+185,haul:200,cargo:{k:'gold'}}
  const p={x:450,hooks:[hook]}
  const cue=()=>{const h=activeHook(p);return hookAction(p,h,winch(p,h))}
  assert.equal(cue(),'等绿圈')
  hook.y=RAIL+154;assert.equal(cue(),'可预按')
  hook.queued=true;assert.equal(cue(),'已预按')
  delete hook.queued
  hook.y=RAIL+114;assert.equal(cue(),'快收')
  hook.cargo.k='rock';assert.equal(cue(),'敲石')
  hook.y=RAIL+41;assert.equal(cue(),'回收中')
  p.hooks=[];p.fireCd=.3;assert.equal(cue(),'冷却中')
  p.fireCd=.05;assert.equal(cue(),'下钩')
})

test('a drained brake calls for release before it can be used again',()=>{
  const s=createGame([{id:'u',skin:1,name:'玩家'}],{modes:['mine'],seed:436})
  while(s.phase==='intro')step(s)
  const p=s.players[0]
  for(let i=0;i<Math.ceil(30*BRAKE.seconds)+3;i++)step(s,{u:{dash:true}})
  assert.equal(hint(s,p),'松开回充')
  step(s);assert.ok(p.brake>0);assert.notEqual(hint(s,p),'松开回充')
  step(s,{u:{dash:true}});assert.ok(p.steady)
})

test('the last party mine receipt reconciles ore, double placement and the party award',()=>{
  const players=Array.from({length:4},(_,i)=>({id:'p'+i,skin:i,name:'矿工'+i,bot:i>0}))
  const g=createGame(players,{modes:['relay'],pool:['mine'],seed:359})
  const m=g._.game
  for(let i=0;i<9300&&g.phase!=='result';i++)step(g)
  assert.equal(g.phase,'result')
  const s=snapshot(g,'p0')
  for(const player of s.players){
    const own=m.players.find(q=>q.id===player.id),receipt=minePayout(s,player)
    assert.equal(receipt,minePayout(m,own))
    assert.ok(receipt.startsWith('末轮 '+own.lastOre+' 矿分'))
    assert.equal(receipt.includes('双倍名次分'),own.lastIncome>0)
    assert.equal(receipt.includes('余票折分'),own.cashout>0)
    const sheet=standings(s,p=>p.points,player.id)
    assert.equal(sheet.value(player),own.roundBase+own.lastIncome+own.cashout)
    assert.equal(sheet.credit,'派对积分 +'+player.points)
  }
})
