import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step} from '../dist/js/sim.js'
import {R,mapFor,clear} from '../dist/js/fuse-map.js'
import {onSite} from '../dist/js/fuse-terrain.js'
import {dropBomb} from '../dist/js/fuse-round.js'

// Choose an identical loadout for everyone, then let the carrier's real bot
// controller play while its teammate and the other side hold their starts.
function live(map,seed=23,n=2){
  const roster=Array.from({length:n},(_,i)=>({id:'p'+i,name:'玩家'+i,skin:i,bot:false}))
  const s=createGame(roster,{modes:['fuse'],map,seed,rounds:12})
  for(let i=0;s.phase!=='play'&&i<400;i++){
    step(s,Object.fromEntries(s.players.map(p=>[p.id,{deal:s.deal,choice:0,ops:['ready']}])))
  }
  assert.equal(s.phase,'play')
  const p=s.players.find(q=>q.id===s.raid.carrier)
  p.bot=true
  return {s,p,a:s.raid}
}

test('the carrier walks the last step into Dust II A before trying to plant',()=>{
  const {s,p,a}=live('de_dust2',1)
  const z=a.sites[0]
  Object.assign(p,{x:1814,y:473,elev:z.elev})
  assert.ok(Math.hypot(z.x-p.x,z.y-p.y)<20&&!onSite(p,z))
  for(let i=0;i<150&&a.planted<0;i++){
    step(s)
    if(z.plant>0)assert.ok(onSite(p,z))
  }
  assert.equal(a.planted,0)
  assert.equal(p.plants,1)
  assert.ok(s.t>=3.2)
})

test('a carrier gives the point player a head start but still advances when left alone',()=>{
  for(const map of ['de_train','de_inferno','de_dust2','deck']){
    const {s,p,a}=live(map,23,4),x=p.x,y=p.y
    for(let i=0;i<210;i++)step(s)
    assert.ok(Math.hypot(p.x-x,p.y-y)>120,map+' still waiting at spawn')
    assert.equal(a.carrier,p.id)
  }
})

// Positions observed in full matches. A radius-20 shortcut at these corners
// used to send a radius-25 carrier back and forth until the round expired.
for(const [map,x,y,tx,ty] of [
  ['deck',528,472,517,243],['bells',685,307,879,632],['oasis',779,371,937,141],
  ['deck',930,506,944,245], // dropped flush against a crate by a smaller player
  ['bells',86,360,379.5,36] // only a narrow strip above the gate fits a giant
]){
  test('dropped core at '+map+' '+tx+','+ty+' is reachable for both body sizes',()=>{
    const {walls}=mapFor(map)
    for(const giant of [1,1.25,1]){
      const {s,p,a}=live(map)
      const q=s.players.find(q=>q!==p)
      Object.assign(q,{x:80,y:60,inv:30})
      Object.assign(p,{x:tx,y:ty})
      dropBomb(s,p)
      Object.assign(p,{x,y,giant})
      for(let i=0;i<300&&!a.carrier;i++){
        step(s)
        assert.ok(clear(p,p,R*giant-.01,walls),'clipped wall at '+p.x+','+p.y)
      }
      assert.equal(a.carrier,p.id,'stranded at '+p.x+','+p.y)
      assert.equal(a.bomb,null)
      assert.ok(Math.hypot(p.x-tx,p.y-ty)<41)
    }
  })
}
