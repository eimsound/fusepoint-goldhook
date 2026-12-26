import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,snapshot,step} from '../../dist/js/sim.js'
import {at,distance,go,range} from '../../dist/js/gather/rules.js'
import {actionState} from '../../dist/js/gather/controls.js'
import {cellOf,cellPos,flagPit,path} from '../../dist/js/gather/games/fog.js'
import {hintedLetter,letterSpot,tileSpot} from '../../dist/js/gather/games/couplet.js'
import {stencil,WIDTH,HEIGHT,U,standAt} from '../../dist/js/gather/stencil.js'
import {PAPER_MIN} from '../../dist/js/gather/games/shadow.js'
import {PANS,sackSpot,balanced,candidates} from '../../dist/js/gather/games/weigh.js'
import {atCounter,carrying,orderFor,pantry,relayTarget,OUTLETS,STOVE,WARMER} from '../../dist/js/gather/games/kitchen.js'
import {rainSpot,WINDOWS,canDry} from '../../dist/js/gather/games/leaks.js'
import {trackFor,routeJob,FORKS,RAIL} from '../../dist/js/gather/games/tracks.js'
import {bank,BOWL,nextCatch,manualCatch} from '../../dist/js/gather/games/lids.js'
import {canPull,ownPost} from '../../dist/js/gather/games/lamps.js'
import {game,run,seats,near,press} from './helpers.mjs'

// Drive one seat from its actual information. No teleports, altered clocks,
// injected solutions or access to another player's private screen.
const play={
  fog(s,f,p,b,t){
    if(p.i===f.guide){
      const scout=s.players.find(q=>q!==p&&!f.arrived[q.i])
      if(!scout||t%9)return
      const route=path(f.tiles,cellOf(scout),f.tiles.indexOf(3))
      const j=route[Math.min(2,route.length-1)]
      if(j!=null&&j!==f.flags.at(-1))return {fire:true,ops:['cell:'+j]}
      return
    }
    if(flagPit(s,p))return {fire:true}
    if(b.corner&&distance(p,b.corner)>.28)return go(p,b.corner,.2)
    b.seen??=f.tiles.slice()
    f.tiles.forEach((v,j)=>{if(v>=0)b.seen[j]=v})
    const exit=b.seen.indexOf(3)
    const next=path(b.seen,cellOf(p),exit>=0?exit:f.flags.at(-1))[1]
    if(next!=null){b.corner=cellPos(next);return go(p,b.corner,.2)}
  },
  couplet(s,f,p){
    if(f.readers[p.i]){
      const j=f.hints.findIndex((k,i)=>!k&&!f.filled[i])
      if(j>=0)return go(p,letterSpot(j,f.filled.length),.68,{fire:true})
      return
    }
    const hand=f.hands[p.i]
    if(hand>=0){
      const spot=hintedLetter(f,p)
      if(spot)return go(p,spot,.55,{fire:true})
      if(f.hints.every((k,i)=>k||f.filled[i]))return go(p,tileSpot(hand,f.tiles.length),.58,{fire:true})
      return {dash:true}
    }
    const j=f.tiles.findIndex((v,i)=>v&&!f.hands.includes(i)&&f.hints.includes(v))
    if(j>=0)return go(p,tileSpot(j,f.tiles.length),.68,{fire:true})
  },
  shadow(s,f,p,b,t){
    if(!b.center){
      // Read the centroid of the empty cut, then use only the live fit
      // meter to try the eight faces. The stencil's saved pose is private.
      let x=0,y=0,n=0
      stencil(s.part,s.players.length).target.forEach((v,j)=>{
        if(v!==p.i+1)return
        x+=j%WIDTH-WIDTH/2;y+=Math.floor(j/WIDTH)-HEIGHT/2;n++
      })
      b.center=standAt(Math.round(x/n)/U,Math.round(y/n)/U)
      b.attempt=0
    }
    if(distance(p,b.center)>.15)return go(p,b.center,.1)
    if(f.fit[p.i]>.999||t%6)return
    return ++b.attempt%4===0?{dash:true}:{fire:true}
  },
  weigh(s,f,p){
    const possible=candidates(f.logs),pairs=f.logs.length?1:2
    if(f.voting){
      if(f.vote[p.i]!==possible[0])return go(p,sackSpot(possible[0]),.55,{fire:f.vote[p.i]<0,dash:f.vote[p.i]>=0})
      return
    }
    if(s.time<f.until||f.logs.length===2||possible.length===1)return
    const hand=f.bags.indexOf(p.i+2),left=f.bags.filter(q=>q===0).length,right=f.bags.filter(q=>q===1).length
    if(hand>=0)return go(p,PANS[Number(left>right)],.93,{fire:true})
    if(balanced(f)&&left>=pairs)return {dash:true}
    if(f.bags.filter(q=>q!==-1).length>=2*pairs)return
    const next=possible.find(j=>f.bags[j]===-1)
    if(next!=null)return go(p,sackSpot(next),.59,{fire:true})
  },
  print(s,f){
    const open=range(9).filter(j=>!f.found[j]&&f.stain[j]<=s.time)
    const diff=open.find(j=>f.stamps[j]&&f.stamps[j].value!==f.sheet[j])
    if(diff!=null)return {dash:true,ops:['cell:'+diff]}
    const next=open.find(j=>!f.sent[j])
    if(next!=null)return {fire:true,ops:['cell:'+next]}
  },
  kitchen(s,f,p){
    const work=orderFor(s,p)
    if(work==='pass')return {dash:true}
    const next={pot:STOVE,door:OUTLETS[f.door],warm:WARMER,rack:pantry(s),watch:STOVE}[work]
    if(next)return go(p,next,.55,{fire:work!=='watch'})
  },
  leaks(s,f,p){
    const own=f.holes[p.i]
    if(own.fixed&&(!f.clear||canDry(s)))return go(p,WINDOWS[f.drain],1.38,{dash:true,hold:true})
    const h=own.fixed?f.holes.find(h=>!h.fixed&&!h.fix):own
    if(!h)return f.preview?go(p,f.preview[p.i],.45):{}
    if(f.basins[p.i].held)return go(p,rainSpot(s,h),.64,{fire:true})
    return go(p,h,.64,{dash:true,hold:true})
  },
  tracks(s,f,p){
    const lane=trackFor(s,p),job=routeJob(lane,p,s.dispatcher===p.i&&lane.boxes.length===2)
    if(f.canSend)return go(p,FORKS[0],1.38,{dash:true})
    if(job?.change)return go(p,FORKS[job.fork],1.38,{fire:true})
    return f.wait?{x:.12}:go(p,FORKS[0],1.35)
  },
  lids(s,f,p){
    const b=nextCatch(s,p)
    if(!b||!manualCatch(s,b))return
    if(b.start+b.flight-s.time>.24)return go(p,b.to,.18)
    const q=bank(p)?BOWL:at(4,p.z),d=distance(p,q)||1
    return {x:.11*(q.x-p.x)/d,y:.11*(q.z-p.z)/d,fire:true,hold:true}
  },
  lamps(s,f,p){
    return f.up[p.i]===-1?go(p,f.source,.1,{fire:true,hold:true}):{fire:true,hold:true}
  }
}

function playRound(mode,n,seed,i,solo,idle=false){
  const roster=seats(n).map((p,j)=>({...p,bot:solo&&j!==i}))
  const g=createGame(roster,{modes:[mode],seed}),id=roster[i].id
  while(g.phase==='intro')step(g)
  let b={}
  for(let tick=0;tick<3000&&g.phase==='play';tick++){
    if(idle){step(g);continue}
    const s=snapshot(g,id),f=s.field,p=s.players[i]
    if(b.part!==s.part)b={part:s.part}
    const cmd=s.time<.06?{x:.1}:play[mode](s,f,p,b,tick)||{}
    const tap=cmd.hold||tick%3===0
    step(g,{[id]:{...cmd,fire:tap&&cmd.fire,dash:tap&&cmd.dash}})
  }
  assert.equal(g.phase,'recap')
  return g
}

for(const mode of Object.keys(play))test(mode+' can be played from one private view, with assistants or unattended seats',()=>{
  for(const [n,seed,i,solo] of [[2,51,0,true],[6,702,5,false],[10,8164,9,true]]){
    const g=playRound(mode,n,seed,i,solo)
    const desc=[mode,n,seed,i,g.progress,g.goal].join(' ')
    assert.equal(g.players[i].verdict,1,desc)
    if(g.parts===3)assert.equal(g.progress,mode==='print'?9:3,desc)
    if(mode==='lids'&&solo){
      assert.equal(g.progress,9*Math.floor(n/2))
      assert.ok(g.t<80,'clean relays release the next wave')
    }
  }
  const unattended=playRound(mode,7,405,6,true,true)
  assert.equal(unattended.players[6].verdict,-1)
})

test('one button held at spawn cannot play through changing jobs, gutters or incoming throws',()=>{
  for(const [mode,key,people] of [['fog','dash',2],['couplet','fire',2],['leaks','dash',1],['lids','fire',1]]){
    const g=game(mode,10,702,people)
    for(let t=0;t<3000&&g.phase==='play';t++)step(g,{p0:{[key]:true}})
    assert.equal(g.phase,'recap',mode)
    assert.equal(g.players[0].verdict,-1,mode)
  }
})

function approach(g,goals){
  for(let tick=0;tick<135;tick++){
    const keys={}
    for(const [i,goal] of goals){
      const p=snapshot(g,'p'+i).players[i]
      if(distance(p,goal)>.25)keys[p.id]=go(p,goal,.2)
    }
    if(!Object.keys(keys).length)return
    step(g,keys)
  }
  assert.fail('failed to reach a visible station in '+g.mode)
}

test('two simultaneous rejected letters each retain their own private correction',()=>{
  const g=game('couplet',4),f=snapshot(g,'p0').field
  const slots=[0,1],words=snapshot(g,'p1').field.draft
  const tiles=[]
  for(const slot of slots)tiles.push(f.tiles.findIndex((v,j)=>v!==words[slot]&&!tiles.includes(j)))
  const together={p0:{fire:true},p2:{fire:true}}
  approach(g,tiles.map((j,k)=>[k*2,tileSpot(j,4)]))
  step(g,together)
  approach(g,slots.map((j,k)=>[k*2,letterSpot(j,4)]))
  step(g,together)
  for(const k of slots){
    const {error,hands}=snapshot(g,'p'+2*k).field
    assert.equal(error.i,2*k);assert.equal(error.at,k);assert.equal(error.need,null)
    assert.equal(hands[2*k],tiles[k])
  }
  assert.equal(snapshot(g,'p1').field.error.have,null)
})

test('large shadow pieces start visible, below their threshold, with a live initial meter',()=>{
  for(const n of [2,3,5,7,10])for(const seed of [15,21,59,136]){
    const g=game('shadow',n,seed),f=snapshot(g,'p0').field
    assert.ok(f.fit.every(v=>v<PAPER_MIN))
    const scores=[f.ratio,...f.fit]
    step(g)
    assert.deepEqual([g.field.ratio,...g.field.fit],scores)
  }
  const wings=game('shadow',3,80130)
  run(wings,1500)
  assert.equal(wings.part,3)
  assert.ok(snapshot(wings,'p2').field.fit[2]<PAPER_MIN)
})

test('an empty pan cannot instantly hand a new deposit to a later seat',()=>{
  const g=game('weigh',2)
  approach(g,[[0,sackSpot(0)]]);press(g,0)
  approach(g,[[0,PANS[0]],[1,PANS[0]]])
  step(g,{p0:{fire:true},p1:{fire:true}})
  assert.equal(g.field.bags[0],0)
  step(g);press(g,1)
  assert.equal(g.field.bags[0],3)
})

test('a majority of helpers cannot replace a human ballot or judge outgoing rubbings',()=>{
  const g=game('weigh',10,51,2)
  run(g,571)
  approach(g,[[0,sackSpot(4)],[1,sackSpot(4)]])
  step(g,{p0:{fire:true},p1:{fire:true}})
  while(g.part===1)step(g)
  assert.equal(g.reveal.answer,4)
  const art=game('print',10,51,2)
  for(let i=0;i<510;i++)step(art,i%6?{}:{p0:{fire:true,ops:['cell:'+(i/6%9)]}})
  assert.ok(snapshot(art,'p0').field.stamps.some(Boolean))
  assert.equal(art.progress,0)
})

test('a bot clerk breaking an early tie picks from the human ballot, never a third sack',()=>{
  const roster=seats(6,0)
  roster[1].bot=roster[5].bot=false
  const g=createGame(roster,{modes:['weigh'],seed:51})
  while(!g.field.voting)step(g)
  approach(g,[[1,sackSpot(3)],[5,sackSpot(5)]])
  step(g,{p1:{fire:true},p5:{fire:true}})
  assert.deepEqual(snapshot(g,'p0').field.leaders,[3,5])
  assert.ok(!snapshot(g,'p1').field.leaders)
  while(g.part===1)step(g)
  assert.ok([3,5].includes(g.reveal.answer))
})

test('simultaneous reports in both workshops share a find or both pay for their own miss',()=>{
  for(const different of [false,true]){
    const g=game('print',4)
    const a=snapshot(g,'p0').field.sheet,b=snapshot(g,'p1').field.sheet
    const j=a.findIndex((v,k)=>(v!==b[k])===different)
    const ops=['cell:'+j]
    step(g,{p0:{fire:true,ops},p1:{fire:true,ops}})
    step(g,{p0:{dash:true},p1:{dash:true}})
    assert.equal(g.progress,Number(different))
    for(const i of [0,1,2,3])assert.equal(snapshot(g,'p'+i).field.retry>0,!different&&i<2)
  }
})

test('a fresh counter deposit waits for a separate second hand',()=>{
  const g=game('kitchen',2)
  approach(g,[[0,pantry(g)]]);press(g,0)
  const plate=carrying(g.field,0)
  assert.equal(plate,g.field.dishes[0])
  approach(g,[[0,WARMER],[1,WARMER]])
  step(g,{p0:{fire:true},p1:{fire:true}})
  assert.equal(plate.where,'warm');assert.equal(plate.seal,false)
  step(g);press(g,1)
  assert.equal(carrying(g.field,1),plate);assert.ok(plate.seal)
})

function firstHotPlate(g){
  approach(g,[[0,pantry(g)]]);press(g,0)
  approach(g,[[0,STOVE]]);press(g,0)
  for(let t=0;t<120&&!atCounter(g.field,'pot');t++)step(g)
  assert.ok(atCounter(g.field,'pot'))
}

test('an unstamped hot plate can be parked, retrieved and aimed at either free partner',()=>{
  const g=game('kitchen',3)
  approach(g,[[1,at(-6,0)],[2,at(6,0)]])
  firstHotPlate(g);press(g,0)
  const plate=carrying(g.field,0)
  approach(g,[[0,at(WARMER.x,WARMER.z-.36)]])
  press(g,0)
  assert.equal(plate.where,'warm')
  press(g,0)
  assert.equal(plate.seal,false)
  const view=snapshot(g,'p0'),p=view.players[0],hud=actionState(view,p)
  assert.ok(relayTarget(view,p).i>=0,'facing the warmer still offers a handoff')
  assert.equal(hud.j,'保温');assert.equal(hud.muteJ,false)
  assert.equal(hud.muteK,false);assert.equal(hud.ready,2)
  for(const i of [1,2]){
    step(g,{p0:{x:i===1?-.2:.2}})
    assert.equal(relayTarget(g,g.players[0]).i,i)
  }
  press(g,0,'dash');run(g,13)
  assert.equal(carrying(g.field,2),plate);assert.ok(plate.seal)
})

test('busy partners allow a distant slide, but the same cook cannot slide a plate back in place',()=>{
  const g=game('kitchen',3)
  approach(g,[[1,pantry(g)],[2,pantry(g)]])
  firstHotPlate(g);press(g,1);press(g,2);press(g,0)
  const plate=carrying(g.field,0)
  assert.equal(relayTarget(g,g.players[0]).i,-1)
  press(g,0,'dash');run(g,13)
  assert.equal(plate.where,'warm')
  approach(g,[[0,WARMER]]);press(g,0)
  assert.equal(relayTarget(g,g.players[0]),null)
  const hud=actionState(g,g.players[0])
  assert.equal(hud.muteK,true);assert.equal(hud.ready,1)
  press(g,0,'dash');assert.equal(carrying(g.field,0),plate)
  press(g,0);assert.equal(plate.where,'warm')
})

test('the last cook at a ten-seat table can clear a sequence of unstamped dishes',()=>{
  const g=playRound('kitchen',10,73,9,false)
  assert.equal(g.progress,14);assert.equal(g.players[9].verdict,1)
})

test('a slide cannot trigger unseen cooking and the last hot frame still serves',()=>{
  const g=game('kitchen',3)
  approach(g,[[0,pantry(g)]]);press(g,0)
  const plate=carrying(g.field,0)
  approach(g,[[0,at(-2,STOVE.z)],[1,STOVE]])
  step(g,{p0:{x:.2,dash:true}})
  assert.equal(plate.to,1)
  run(g,13);step(g,{p1:{fire:true}})
  assert.equal(carrying(g.field,1),plate)
  step(g);press(g,1)
  assert.equal(plate.where,'pot')
  for(let i=0;i<120&&!atCounter(g.field,'pot');i++)step(g)
  press(g,1)
  approach(g,[[1,OUTLETS[g.field.door]]])
  for(let t=0;t<181&&plate.hot>1/30+1e-6;t++)step(g,{p1:{x:t%2?.1:-.1}})
  assert.ok(plate.hot>0&&plate.hot<=1/30+1e-6)
  step(g,{p1:{fire:true}})
  assert.equal(g.progress,1)
})

test('a brake just past the first crossing preserves the queue and costs one operator',()=>{
  const g=game('tracks',2),lane=g.field.lanes[0],[first,next]=lane.boxes
  approach(g,[[1,FORKS[1]]])
  while(!first.route.length)step(g)
  const gap=first.age-next.age
  step(g,{p0:{dash:true},p1:{dash:true}})
  assert.equal(g.field.cool[0],0);assert.equal(g.field.cool[1],6)
  assert.ok(next.wait>1.9)
  run(g,59)
  near(first.lag,RAIL.brake);near(next.lag,RAIL.brake)
  near(first.age-next.age,gap)
  assert.equal(next.route.length,0)
})

test('a missed first catch leaves time to see the result before the next playable wave',()=>{
  const g=game('lids',2,51,1)
  run(g,20,{p0:{y:-1}})
  run(g,60)
  assert.equal(g.field.balls[0].done,-1)
  assert.equal(g.part,1)
  run(g,45)
  assert.equal(g.part,2)
  assert.equal(g.progress,0)
})

test('a hook behind the source can pull along the live span and the real action button agrees',()=>{
  const g=game('lamps',5,33,1)
  step(g,{p0:{fire:true}})
  const s=snapshot(g,'p0'),p=s.players[0],post=ownPost(s,p),hud=actionState(s,p)
  assert.equal(s.field.up[0],-2)
  assert.ok(distance(p,post)>s.field.limit&&canPull(s,p))
  assert.equal(hud.j,'拢线');assert.equal(hud.muteJ,false);assert.equal(hud.ready,1)
  run(g,48,{p0:{fire:true}})
  near(distance(g.players[0],post),0)
})
