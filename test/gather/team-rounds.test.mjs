import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,step,snapshot} from '../../dist/js/sim.js'
import {at,clamp,distance,go,near as closest} from '../../dist/js/gather/rules.js'
import {petalPosition} from '../../dist/js/gather/games/ink.js'
import {ballAt,eligible,landing,ROOF,roofHeight} from '../../dist/js/gather/games/volley.js'
import {HOUSE,shotPreview,TEE} from '../../dist/js/gather/games/curling.js'
import {afterStrike,selected} from '../../dist/js/gather/games/bridge.js'
import {flags,headOf,tailOf} from '../../dist/js/gather/games/dragon.js'
import {middle} from '../../dist/js/gather/games/auction.js'
import {insuredSeats} from '../../dist/js/gather/games/harvest.js'
import {giftTarget} from '../../dist/js/gather/games/gifts.js'
import {STALLS,STALL} from '../../dist/js/gather/games/stalls.js'
import {TOWERS,STREET} from '../../dist/js/gather/games/windows.js'
import {auction,harvest,gifts,windows} from '../../dist/js/gather/views/decisions.js'
import {atTime,game,moveTo,near,press,run,seats,snap} from './helpers.mjs'

// Run the actual private view against a snapshot, retaining just the
// placements and signals that inform decisions.
function scene(view,s,viewer=0,cache={}){
  const props=[],tags=[],arrows=[],discs=[],noop=()=>{}
  const ps=s.players.map(p=>({...p,size:1}))
  view({s,p:s.players[viewer],f:s.field,cache,t:s.time,layout:{x:1},at:q=>ps[typeof q==='number'?q:q.i],
    paint:noop,link:noop,sheet:noop,pad:noop,glow:noop,tag:(q,text)=>tags.push(text),prop:(...args)=>props.push(args),
    cues:{impact:noop,box:noop,disc:(q,r,opts)=>discs.push(opts),arrow:(from,to)=>arrows.push([from.x,to.x])}})
  return {props,tags,arrows,discs}
}

test('ink lets an active wet brush paint after the wash, but a held defence never cancels it',()=>{
  for(const n of [4,6,10])for(const guard of [false,true]){
    const s=game('ink',n,91*n),a=s.players[0],b=s.players.find(q=>q.team!==a.team)
    const brick=s.field.gold,q=petalPosition(brick,0),paint={fire:true}
    for(const p of [a,b])moveTo(s,p.i,q)
    step(s,{[a.id]:paint})
    step(s,{[a.id]:paint,[b.id]:{fire:true,dash:true}})
    assert.equal(snap(s,a.i).field.spray[0].erase,a.i)
    if(guard)step(s,{[b.id]:paint})
    run(s,26,{[a.id]:paint,[b.id]:paint})
    const f=snap(s,b.i).field
    assert.equal(f.bricks[brick].petals[0],guard?a.i:b.i)
    assert.equal(f.spray.length,0)
    assert.equal(f.guard[a.i]>s.time,guard)
    while(s.time<15-1e-6)step(s)
    assert.notEqual(snap(s,a.i).field.gold,brick)
  }
})

test('volley sets land on either back line and a timed jump really contacts the ball above standing reach',()=>{
  for(const team of [0,1]){
    const s=game('volley',4,373+team),f=s.field,[a,b]=s.players.filter(p=>p.team===team)
    const d=team?1:-1,position=at(d*4,0)
    moveTo(s,a.i,position,team?0:Math.PI)
    moveTo(s,b.i,at(d*8.55,0))
    b.vx=d*7
    Object.assign(f.ball,{side:team,from:position,to:position,slide:0,start:-.95,duration:1})
    step(s,{[a.id]:{fire:true}})
    near(landing(snap(s,b.i).field.ball).x,d*8.55)
    assert.equal(f.last,a.i)
    const flight=f.ball
    Object.assign(flight,{from:b,to:at(b.x,b.z),height:roofHeight(b.x)+.38,arc:4,slide:0,start:s.time-.38,duration:1})
    assert.equal(eligible(s,b),false)
    for(let i=0;i<6&&f.ball===flight;i++)step(s,{[b.id]:{dash:true}})
    assert.equal(f.ball.fast,true)
    assert.equal(f.ball.side,1-team)
    const contact=ballAt(flight,f.ball.start).h
    assert.ok(contact>roofHeight(b.x)+ROOF.height)
    assert.ok(contact<b.y+ROOF.height)
  }
})

test('curling previews both resting places after impact without moving the real stones',()=>{
  for(const n of [4,6,10]){
    const s=game('curling',n,42+n),f=s.field,p=s.players[f.thrower]
    f.stones.push({x:.31,z:HOUSE.z,spin:0,team:1-p.team,vx:0,vz:0})
    run(s,24,{[p.id]:{fire:true}})
    const v=snap(s,p.i),aim=shotPreview(v.field,v.field.power)
    assert.ok(aim.hit)
    assert.equal(f.stones[0].z,HOUSE.z)
    step(s)
    run(s,120)
    const [target,stone]=snap(s,p.i).field.stones
    near(distance(stone,aim.rest),0)
    near(distance(target,aim.struck.end),0)
    assert.ok(distance(target,aim.struck.from)>.5)
  }
})

test('a replacement call on release cancels the old throw and redirects a practice partner',()=>{
  const s=game('curling',4,4,1),f=s.field
  run(s,361)
  moveTo(s,0,HOUSE);press(s,0)
  for(let t=0;t<30&&f.power<.5;t++)step(s)
  assert.ok(f.charging&&f.power>=.5)
  moveTo(s,0,at(1.25,-3))
  step(s,{p0:{fire:true}})
  assert.equal(f.mode,'aim');assert.equal(f.power,0)
  const rival=s.players.find(p=>p.team!==f.team),other=snap(s,rival.i)
  assert.equal(other.field.markers[0],null)
  assert.equal(other.field.angle,0)
  run(s,35)
  assert.equal(f.mode,'slide')
  assert.ok(f.stones.at(-1).vx>0)
  assert.ok(f.power<.5)
})

test('bridge gives a contested plank to a live builder, the helper retargets and a cut shows exactly the lost span',()=>{
  const s=game('bridge',4,943),f=s.field,[bot,p]=s.players.filter(q=>q.team===0)
  bot.bot=true
  run(s,90)
  for(let i=0;i<90&&bot.intent?.[2]!==1;i++)step(s)
  const cell=selected(bot)
  assert.equal(cell,7)
  run(s,6)
  step(s,{[p.id]:{ops:['cell:7'],fire:true}})
  assert.equal(f.placed[p.i],7)
  assert.equal(f.placed[bot.i],-1)
  assert.equal(s._.input[bot.i].j,true)
  run(s,60)
  assert.equal(f.placed[bot.i],8)
  const preview=afterStrike(snap(s,p.i).field.board[0],6)
  assert.deepEqual([...preview.seen],[5])
  assert.equal(preview.furthest,1)
  assert.deepEqual(f.board[0].slice(5,9),[1,1,1,1])
})

test('practice starts with the human at the front regardless of roster order',()=>{
  for(const n of [4,6,10])for(const mode of ['bridge','dragon']){
    const roster=seats(n,0)
    roster.at(-1).bot=false
    const s=createGame(roster,{modes:[mode],seed:419*n})
    run(s,109)
    const p=s.players.at(-1),v=snap(s,p.i)
    assert.equal(mode==='dragon'?headOf(v,p.team).i:v.field.captains[p.team],p.i)
  }
})

test('practice guards can follow a revised defence only after walking and casting their own votes',()=>{
  for(const n of [6,10]){
    const s=game('bridge',n,875,1)
    run(s,720)
    const f=s.field,team=s.players[0].team
    assert.equal(s.part,2);assert.equal(f.night,true)
    assert.notEqual(f.captains[team],0)
    const guards=s.players.filter(q=>q.team===team&&q.bot&&q.i!==f.captains[team])
    const tiles=f.board[team].flatMap((b,i)=>b?[i]:[])
    const first=tiles[0],second=tiles.at(-1)
    assert.notEqual(first,second)
    press(s,0,'fire',{ops:['cell:'+first]});run(s,83)
    assert.ok(guards.every(q=>f.vote[q.i]===first))
    press(s,0,'dash',{ops:['cell:'+second]})
    assert.ok(guards.every(q=>f.vote[q.i]===first))
    run(s,84)
    assert.ok(guards.every(q=>f.vote[q.i]===second&&selected(q)===second))
    const other=snap(s,f.captains[1-team])
    assert.ok(guards.every(q=>other.field.vote[q.i]===-1))
    assert.equal(snap(s,0).field.approach,undefined)
  }
})

test('dragon pennants stay distinct, full length and reachable at the fence',()=>{
  for(const x of [-1,1])for(const z of [-1,1]){
    const s=game('dragon',4,738),a=headOf(s,0),b=headOf(s,1)
    atTime(s,63);s.field.rotate=74
    const tail=tailOf(s,1)
    moveTo(s,tail.i,at(x*9.5,z*6.3))
    moveTo(s,b.i,at(x*7.95,z*5.8))
    moveTo(s,a.i,at(x*9.5,z*4.4),z*Math.PI/2)
    moveTo(s,tailOf(s,0).i,at(x*8,z*3.85))
    const tips=flags(snap(s,a.i),1)
    assert.equal(tips.length,2)
    for(const [i,q] of tips.entries()){
      near(distance(tail,q),i?1.84:.78)
      assert.ok(Math.abs(q.x)<=9.5&&Math.abs(q.z)<=6.3)
    }
    step(s,{[a.id]:{fire:true}})
    assert.deepEqual(s.scores,[1,0])
    assert.equal(headOf(s,1),tail)
  }
})

test('mixed auction teams can agree on a final price or a deliberate zero without showing their bid',()=>{
  for(const n of [6,8,10]){
    const s=game('auction',n,252*n,4),f=s.field,team=s.players.filter(q=>q.team===0)
    const [a,b]=team.filter(q=>!q.bot),rival=s.players.find(q=>q.team===1)
    const bid=price=>({ops:['bid:1:'+price]})
    run(s,294)
    step(s,{[a.id]:bid(12),[b.id]:bid(0)})
    assert.notEqual(middle(snap(s,a.i),0).value,12)
    step(s,{[a.id]:bid(0)})
    assert.ok(team.every(q=>f.bids[q.i]===0))
    const ask={[a.id]:bid(11),[b.id]:bid(11)}
    step(s,ask)
    assert.ok(team.every(q=>f.bids[q.i]===11))
    const other=snap(s,rival.i)
    const mine=scene(auction,snap(s,a.i),a.i)
    const theirs=scene(auction,other,rival.i)
    assert.ok(mine.tags.some(t=>t.includes('12 → 1 文')))
    assert.ok(!theirs.tags.some(t=>t.startsWith('朱雀')&&t.includes('→')))
    for(const q of team){
      assert.equal(other.field.bids[q.i],null)
      assert.equal(other.players[q.i].pose,'')
    }
    run(s,2)
    step(s,{[a.id]:bid(9),[b.id]:bid(9)})
    assert.equal(f.sealed[0],9)
    assert.equal(s.bank[0],3)
    assert.equal(s.sales.length,1)
  }
})

test('harvest shows the actual insured seats, banks exactly two plates and does not flip another card by banking',()=>{
  for(const n of [4,7,10]){
    const s=game('harvest',n,342),f=s.field
    const all=key=>Object.fromEntries(s.players.map(p=>[p.id,{[key]:true}]))
    run(s,23,all('dash'))
    const covered=insuredSeats(snap(s,0))
    assert.deepEqual(covered,[0,1])
    const waiting=scene(harvest,snap(s,2),2)
    assert.equal(waiting.props.filter(([name])=>name==='guardSigil').length,2)
    assert.ok(waiting.discs.some(d=>d.style==='warn'))
    run(s,67,all('fire'))
    assert.deepEqual(s.used.flatMap((yes,i)=>yes?[i]:[]),covered)
    assert.equal(s.progress,2)
    assert.equal(f.cards,4)
    if(f.bust){
      assert.equal(f.saved,2)
      continue
    }
    const stamp=f.flipped
    run(s,90,all('dash'))
    assert.equal(f.closed,true)
    assert.equal(f.cards,4);assert.equal(f.flipped,stamp)
    assert.equal(f.saved,4);assert.equal(s.progress,4)
  }
})

test('a crossing guest cannot take the invitation shown for someone else, and a mutual invite still needs acceptance',()=>{
  const s=game('gifts',4,857),f=s.field
  for(const [i,x] of [0,1.4,-1.52,7].entries())moveTo(s,i,at(x,0))
  const v=snap(s,0)
  assert.equal(giftTarget(v,v.players[0]).i,1)
  step(s,{p0:{x:-1,fire:true},p1:{x:1},p2:{x:1}})
  assert.equal(f.offer[0],1)
  assert.equal(f.offer[2],-1)
  press(s,0,'dash')
  for(const [i,x] of [0,1.61,2.79,7].entries())moveTo(s,i,at(x,0))
  const before=f.box.slice()
  step(s,{p0:{fire:true},p1:{fire:true},p2:{fire:true}})
  assert.deepEqual(f.offer,[-1,2,1,-1])
  assert.deepEqual(f.box,before)
  step(s);press(s,f.from[1]?2:1)
  assert.equal(f.box[1],before[2]);assert.equal(f.box[2],before[1])
})

test('the last swap stays visible for its animation before the next deal',()=>{
  const s=game('gifts',4,73)
  for(const [i,x] of [-5,-3,3,5].entries())moveTo(s,i,at(x,0))
  const f=s.field
  f.box=[f.wish[1],f.wish[0],f.wish[3],f.wish[2]]
  step(s,{p0:{fire:true},p2:{fire:true}})
  step(s,{p1:{fire:true},p3:{fire:true}})
  assert.ok(snap(s,0).field.packed.every(Boolean))
  run(s,5)
  const boxes=()=>scene(gifts,snap(s,0)).props.filter(([id])=>id==='present')
  assert.equal(boxes().length,4)
  assert.ok(boxes().every(q=>q[2]>.45))
  run(s,9)
  assert.ok(boxes().every(q=>q[2]===.035))
  assert.equal(s.part,1)
  run(s,10)
  assert.equal(s.part,2);assert.deepEqual(s.history,[1])
})

test('stall registration starts on the lit mat, but a hold through the reveal cannot register in another round',()=>{
  for(const n of [4,6,10]){
    const s=game('stalls',n,48*n),q=STALLS[1]
    moveTo(s,0,at(q.x+STALL.reach-.04,q.z))
    step(s,{p0:{x:1,fire:true}})
    assert.equal(s.field.seat[0],1)
    run(s,449,{p0:{fire:true}})
    assert.equal(s.part,2)
    moveTo(s,0,q)
    run(s,6,{p0:{fire:true}})
    assert.equal(snap(s,0).field.rearm,true)
    assert.equal(s.field.seat[0],-1)
    step(s)
    press(s,0)
    assert.equal(s.field.seat[0],1)
  }
})

test('windows accepts the visible edge, and a lock refund travels from the overfilled tower even if it was the first deposit',()=>{
  const s=game('windows',3,562),f=s.field
  f.quota=[1,2,3];s._.secret.quota=f.quota.slice()
  const q=TOWERS[0]
  moveTo(s,0,at(q.x+STREET.reach-.05,q.z));moveTo(s,1,q)
  step(s,{p0:{x:1,fire:true},p1:{fire:true}})
  assert.deepEqual(f.sent,[[0],[0],[]])
  step(s);moveTo(s,0,TOWERS[2]);press(s,0)
  assert.deepEqual(f.sent[0],[0,2])
  const cache={},render=()=>scene(windows,snap(s,0),0,cache)
  atTime(s,STREET.lock-1/30);render()
  step(s)
  assert.deepEqual(f.sent[0],[2])
  assert.deepEqual(render().arrows,[[TOWERS[0].x,TOWERS[2].x]])
  assert.deepEqual(f.light,[1,0,1])
})

test('a live delivery beats a stale helper destination before lock without wasting another ember',()=>{
  const s=game('windows',2,9,0),f=s.field
  s.players[1].bot=false
  f.quota=[1,2,1];s._.secret.quota=f.quota.slice()
  atTime(s,3)
  moveTo(s,0,at(TOWERS[0].x-.86,TOWERS[0].z-1.125))
  moveTo(s,1,TOWERS[0])
  run(s,7)
  step(s,{p1:{fire:true}})
  assert.equal(s._.input[0].j,true)
  assert.deepEqual(f.sent,[[],[0]])
  run(s,100)
  assert.equal(f.sent[0].length,2)
  assert.equal(f.light[0],1)
  assert.equal(s.events.filter(q=>q.type==='return').length,0)
})

test('curling practice is winnable by drawing and calling takeouts from the visible house, across three team sizes',()=>{
  for(const n of [4,6,10])for(const seed of [859,1706]){
    const s=game('curling',n,seed,1)
    let calls=0,takeouts=0
    for(let tick=0;tick<2300&&s.phase==='play';tick++){
      const view=snapshot(s,'p0'),p=view.players[0],f=view.field
      let key={}
      if(f.mode==='aim'&&f.team===p.team){
        const enemy=closest(f.stones,HOUSE,2.1,q=>q.team!==p.team&&!q.out)
        const aim=enemy?Math.atan2(enemy.x,TEE.z-enemy.z):0
        if(f.thrower===0){
          key={x:clamp((aim-f.angle)*60,-1,1),fire:f.power<(enemy?.65:.49)}
          if(!key.fire&&enemy)takeouts++
        }else if(!f.markers[0]){
          const target=enemy?at((TEE.z+8.9)*Math.tan(aim),-8.9):HOUSE
          key=go(p,target,.1,{fire:true})
          if(key.fire){calls++;if(enemy)takeouts++}
        }
      }
      step(s,{p0:key})
    }
    assert.equal(s.phase,'recap')
    assert.ok(calls>=3&&takeouts>=1)
    assert.equal(s.players[0].verdict,1,n+' seats, seed '+seed)
  }
})
