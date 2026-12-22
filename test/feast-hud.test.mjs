import test from 'node:test'
import assert from 'node:assert/strict'
import {PlayHud} from '../dist/js/feast/hud/play.js'

test('standings skip unchanged snapshots, including after a pickup, but detect in-place score changes',()=>{
  let boards=0
  const hud=new PlayHud({scoresOpen:true,board(){boards++}})
  const p={id:'a',score:0,points:0,stack:[]},q={id:'b',score:1,points:2}
  const state={players:[p,q],t:1}
  Object.assign(hud,{scores:[],h:720,nodes:{rank:{},personal:{}},climb(){},bump(){}})
  hud.standings(state,p)
  assert.equal(hud.rank,2)
  p.stack.push('rice')
  const copy=structuredClone(state)
  hud.standings(copy,copy.players[0])
  assert.equal(boards,1)
  p.score=1
  hud.standings(state,p)
  assert.equal(hud.rank,1)
  assert.equal(hud.lead,q.id)
  p.points=3
  hud.standings(state,p)
  assert.equal(hud.lead,p.id)
  assert.equal(boards,3)
})

test('the home marker keeps its label while carrying goods and disappears on delivery',()=>{
  const hud=new PlayHud({level:{homes:[{x:3,z:2}]}})
  const p={id:'a',stack:['rice']},s={act:{homes:[['a',0]]}}
  let writes=0,removed=false
  const label={get textContent(){return this.value},set textContent(value){this.value=value;writes++}}
  hud.act='market'
  hud.marks.set('home',{lastChild:label,remove(){removed=true}})
  for(let i=0;i<30;i++)hud.beacons(s,p)
  assert.equal(writes,1)
  assert.equal(label.textContent,'你家')
  p.stack.length=0
  hud.beacons(s,p)
  assert.equal(removed,true)
  assert.equal(hud.marks.size,0)
})
