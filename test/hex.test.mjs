import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,snapshot} from '../dist/js/sim.js'
import {MAPS,HARBOURS,R,W,H,raycast,clear} from '../dist/js/fuse-map.js'
import {settings} from '../dist/js/room.js'
import {spotsFor,yard} from '../dist/js/fuse3d/yard.js'
import {U} from '../dist/js/fuse3d/surface.js'
import {meshes} from '../dist/js/art/lantern.js'
import {prop} from '../dist/js/kit/lantern.js'
import {oreMesh} from '../dist/js/mine3d/ores.js'

const play=(map,n=4,bot=false)=>{
  const seats=Array.from({length:n},(_,i)=>({id:'p'+i,skin:i,name:'选手'+i,bot}))
  const g=createGame(seats,{...settings({modes:['fuse'],map}),seed:62})
  assert.equal(g.hex,true)
  const choices=Object.fromEntries(g.players.map(p=>[p.id,{choice:0,deal:g.deal,ops:['ready']}]))
  for(let i=0;i<200&&g.phase!=='play';i++)step(g,choices)
  assert.equal(g.phase,'play')
  return g
}
const group=(g,attacking)=>g.players.filter(p=>(p.team===g.raid.attacker)===attacking)
const run=(g,n)=>{for(let i=0;i<n;i++)step(g)}

test('each original harbour has two reachable sites and uses the same layout for combat, props and minimap',()=>{
  const plans=new Set()
  for(const [id,{walls,sites}] of Object.entries(HARBOURS)){
    const g=play(id,10)
    const s=snapshot(g,'p0')
    assert.equal(s.map,id)
    assert.deepEqual(s.raid.sites,sites.map(z=>({...z,plant:0})))
    assert.deepEqual(spotsFor(id),sites.map(({name,x,y,r})=>({name,x:x*U,z:y*U,r:r*U})))
    plans.add(JSON.stringify(walls))
    assert.ok(yard(true,id).shell.idx.length>1500)
    for(const w of walls){
      const x=w.x-1,y=w.y+w.h/2
      assert.ok(!clear({x,y},{x:x+2,y},0,walls))
      assert.equal(raycast(x,y,1,0,0,walls).d,1)
    }
    const open=(a,b)=>clear(a,b,R,walls)
    for(const p of [...sites,...g.players])assert.ok(open(p,p),id+' invalid start or site')
    // Four-neighbour flood fill at half a player radius, independent of the bot navigator.
    const stack=[[50,360]],seen=new Set()
    while(stack.length){
      const [x,y]=stack.pop(),key=x+y*W
      if(x<R||x>W-R||y<R||y>H-R||seen.has(key)||!open({x,y},{x,y}))continue
      seen.add(key)
      for(const [dx,dy] of [[10,0],[0,10],[-10,0],[0,-10]])stack.push([x+dx,y+dy])
    }
    for(const z of sites)assert.ok(seen.has(Math.round(z.x/10)*10+Math.round(z.y/10)*10*W),id+' disconnected site')
  }
  assert.equal(plans.size,3)
})
test('one life per player, immediate pre-plant elimination, sides swap at half-time with augments kept',()=>{
  const g=play('oasis'),[a,b]=group(g,true),team=a.team,first=a.augments.slice()
  a.dead=1
  run(g,90)
  assert.ok(a.dead)
  assert.equal(g.raid.winner,-1)
  b.dead=1;step(g)
  assert.equal(g.raid.winner,1-team)
  run(g,94)
  assert.equal(g.phase,'augment')
  const picks=Object.fromEntries(g.players.map(p=>[p.id,{choice:1,deal:g.deal,ops:['ready']}]))
  for(let i=0;i<200&&g.phase!=='play';i++)step(g,picks)
  assert.equal(g.raid.attacker,team)
  assert.equal(g.stage,2)
  for(const q of group(g,true))q.dead=1
  run(g,95)
  const next=Object.fromEntries(g.players.map(p=>[p.id,{choice:2,deal:g.deal,ops:['ready']}]))
  for(let i=0;i<200&&g.phase!=='play';i++)step(g,next)
  assert.equal(g.phase,'play')
  assert.equal(g.stage,3)
  assert.equal(g.raid.attacker,1-team)
  assert.ok(g.players.every(p=>p.money===800&&!p.guns[1]&&!p.armor))
  assert.equal(a.dead,0)
  assert.deepEqual(a.augments.slice(0,first.length),first)
  assert.ok(a.augments.length>first.length)
})
for(const defuse of [true,false])test('a live charge survives the last attacker and '+(defuse?'can be defused':'detonates after forty seconds'),()=>{
  const g=play('bells',2),[a]=group(g,true),[b]=group(g,false),z=g.raid.sites[1]
  Object.assign(a,{x:z.x,y:z.y})
  assert.equal(g.raid.carrier,a.id)
  run(g,48);assert.equal(g.raid.planted,-1)
  for(let i=0;i<96;i++)step(g,{[a.id]:{use:true}})
  assert.equal(g.raid.planted,1)
  assert.equal(g.raid.fuse,40)
  a.dead=1
  if(defuse)Object.assign(b,{x:z.x,y:z.y})
  step(g)
  assert.equal(g.raid.winner,-1)
  for(let i=0;i<(defuse?300:1199);i++)step(g,{[b.id]:{use:true}})
  assert.equal(g.raid.winner,defuse?b.team:a.team)
  assert.equal(g.raid.teams[g.raid.winner],1)
})
test('bots play all four rounds on each district, without mutating the site data',()=>{
  for(const id of Object.keys(MAPS)){
    const before=JSON.stringify(MAPS[id]),g=play(id,10,true)
    for(let i=0;i<22500&&g.phase!=='result';i++)step(g)
    assert.equal(g.phase,'result')
    assert.equal(g.stage,4)
    assert.equal(g.raid.teams[0]+g.raid.teams[1],4)
    assert.equal(JSON.stringify(MAPS[id]),before)
  }
})
test('all exported props have valid indices, finite vertices and reusable animation tags',()=>{
  for(const name of Object.keys(meshes)){
    const g=prop(name)
    assert.ok(g.index.count>0&&g.index.count%3===0,name)
    assert.ok(g.index.array.every(i=>i<g.attributes.position.count),name)
    for(const key of ['position','color','normal','aTag'])assert.ok(g.attributes[key].array.every(Number.isFinite),name)
    assert.ok(g.boundingSphere.radius>0,name)
  }
  const grab=oreMesh('grab')
  assert.deepEqual(new Set(grab.attributes.jaw.array),new Set([-1,0,1]))
  assert.ok(!prop('grab').attributes.jaw)
})
