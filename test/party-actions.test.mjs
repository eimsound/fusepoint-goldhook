import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,snapshot} from '../dist/js/sim.js'
import {FESTIVAL,actionsFor} from '../dist/js/classic/rules.js'
import {steps,response} from '../dist/js/feast/actions.js'
import {RULE} from '../dist/js/feast/market-rules.js'
import {equip,fullGun} from '../dist/js/fuse-arms.js'
import {ORE,RAIL,winch} from '../dist/js/mine.js'
import {receiveInput,consumeInputs} from '../dist/js/room.js'
import Race from '../dist/js/classic/race.js'

function live(id,n=4){
  const roster=Array.from({length:n},(_,i)=>({id:'p'+i,skin:i,name:'亲戚'+i,bot:false}))
  const act=['market','dumpling','rush','dance','nian'].includes(id)
  const s=createGame(roster,{seed:117,modes:[act?'feast':id],acts:[id],map:'deck'})
  if(id==='fuse')for(const p of s.players)p.offers[0]='scope'
  for(let i=0;s.phase!=='play'&&i<960;i++)step(s,{})
  assert.equal(s.phase,'play')
  return s
}
function run(s,n,input={}){
  for(let i=0;i<n;i++)step(s,input)
}
const stay=(p,x,y)=>Object.assign(p,{x,y,vx:0,vy:0})
const feet=(p,x,z,y=0)=>Object.assign(p,{x,y,z,vx:0,vy:0,vz:0,ground:!y,tumble:0,inv:0})

test('firecracker captions change sides immediately on a pass',()=>{
  const s=live('bomb',2),carrier=s.players.find(p=>p.id===s.holder),other=s.players.find(p=>p!==carrier)
  stay(carrier,530,360);stay(other,630,360)
  assert.deepEqual(actionsFor(s,carrier),['甩锅',''])
  assert.deepEqual(actionsFor(s,other),['','反拍'])
  run(s,14)
  step(s,{[carrier.id]:{fire:true}})
  assert.equal(s.holder,other.id)
  assert.deepEqual(actionsFor(s,carrier),['','反拍'])
})
test('a fresh magnet protects the bag for only part of its lifetime',()=>{
  for(const delay of [0,14]){
    const s=live('loot',2),[a,b]=s.players
    stay(a,200,230);stay(b,306,230);s.items=[];b.bag=5
    run(s,delay,{p1:{fire:true}})
    step(s,{p0:{dash:true},p1:{fire:true}})
    assert.equal(a.bag,delay?2:0)
    assert.equal(b.bag,delay?3:5)
    assert.ok(s.events.some(e=>e.pid===b.id&&e.duel?.includes(a.name)))
  }
})
test('interception beats a simultaneous shot in either seating order and expires',()=>{
  for(const reverse of [false,true]){
    const s=live('ball'),p=s.players[0],q=s.players.find(v=>v.team!==p.team)
    const [a,b]=reverse?[q,p]:[p,q]
    stay(a,545,360);stay(b,675,360)
    run(s,15,{[a.id]:{fire:true}})
    assert.equal(actionsFor(s,b)[1],'抢断')
    step(s,{[b.id]:{dash:true}})
    assert.equal(s.ball.last,b.id);assert.equal(s.ball.vx,0)
    assert.equal(a.charge,0);assert.ok(s.ball.trapUntil>s.t)
    run(s,3,{[a.id]:{dash:true}})
    assert.equal(s.ball.last,b.id)
    run(s,32)
    assert.ok(s.ball.trapUntil<s.t)
  }
})
test('a thief keeps the ball at their feet, then waits before stealing again',()=>{
  const s=live('ball'),a=s.players[0],b=s.players.find(v=>v.team!==a.team)
  for(const [i,q] of s.players.filter(q=>q!==a&&q!==b).entries())stay(q,120,80+i*560)
  stay(a,545,360);stay(b,675,360)
  run(s,15,{[a.id]:{fire:true}});step(s,{[b.id]:{dash:true}})
  const goal=s.zones[1-b.team],way=Math.sign(goal.x-b.x)
  run(s,20,{[b.id]:{x:way}})
  assert.ok(Math.hypot(s.ball.x-b.x,s.ball.y-b.y)<70,'the ball follows the thief')
  assert.ok(b.cut>0)
  // The rival wins it back. The thief sees the button recharge and cannot poke a pass instead.
  Object.assign(s.ball,{last:a.id,trapUntil:0,vx:0,vy:0,x:b.x+60,y:b.y});stay(a,b.x+118,b.y);a.charge=.3
  step(s,{});assert.equal(actionsFor(s,b)[1],'抢断')
  step(s,{[a.id]:{fire:true},[b.id]:{dash:true}})
  assert.equal(s.ball.last,a.id)
})
test('a tied football match goes to one golden goal and stops there',()=>{
  const s=live('ball'),far=()=>s.players.forEach((p,i)=>stay(p,600,i%2?60:660))
  far();s.left=1/30;step(s)
  assert.equal(s.phase,'play');assert.ok(s.golden&&s.left>10);assert.equal(s.ball.x,600)
  assert.ok(s.players.every(p=>p.team?p.x>800:p.x<400),'both teams kick off from their own half')
  run(s,40);far();Object.assign(s.ball,{x:s.zones[0].x,y:s.zones[0].y});step(s)
  assert.deepEqual(s.teams,[0,1]);assert.ok(s.left<=1.5)
  for(let i=0;i<60&&s.phase==='play';i++){Object.assign(s.ball,{x:s.zones[1].x,y:s.zones[1].y});step(s)}
  assert.notEqual(s.phase,'play');assert.deepEqual(s.teams,[0,1])
})
test('goals on the final tick count before overtime is decided',()=>{
  const last=teams=>{
    const s=live('ball');s.players.forEach((p,i)=>stay(p,600,i%2?60:660));s.teams=teams;s.left=1/30
    Object.assign(s.ball,{x:s.zones[1].x,y:s.zones[1].y,vx:0,vy:0});step(s);return s
  }
  const win=last([1,1]);assert.deepEqual(win.teams,[2,1]);assert.ok(!win.golden);assert.notEqual(win.phase,'play')
  const level=last([0,1]);assert.deepEqual(level.teams,[1,1]);assert.ok(level.golden);assert.equal(level.phase,'play');assert.ok(level.left>10)
})
test('a second tie after the golden goal period ends the match',()=>{
  const s=live('ball');s.left=1/30;step(s)
  for(let i=0;i<12*30+5&&s.phase==='play';i++){s.players.forEach((p,k)=>stay(p,600,k%2?60:660));Object.assign(s.ball,{x:600,y:360,vx:0,vy:0});step(s)}
  assert.notEqual(s.phase,'play')
})
test('the race horse follows the road instead of the mouse',()=>{
  const turn=Race.prototype.turn,arena={heading:new Map()},p={id:'a',vx:0,vy:200,angle:0}
  assert.equal(turn.call(arena,p),Math.PI/2)
  assert.equal(turn.call(arena,{...p,vy:0,angle:2}),Math.PI/2)
  assert.equal(turn.call(arena,{id:'b',vx:0,vy:0,angle:2}),2)
})
test('held lightning cannot vote, and a tapped name beats an overlapping bearing over the wire',()=>{
  const s=live('boss'),[p,q,r]=s.players
  stay(p,240,320);stay(q,400,320);stay(r,560,320)
  s.left=9.05
  run(s,45,{p0:{fire:true,ax:1}})
  assert.ok(s.voteTime);assert.ok(!p.vote)
  const room={tick:1,inputs:{},game:s}
  receiveInput(room,p.id,{fire:true,ax:1,accuse:2})
  receiveInput(room,p.id,{fire:false})
  step(s,room.inputs);consumeInputs(room)
  assert.equal(p.vote,r.id);assert.equal(room.inputs.p0.accuse,-1)
  assert.equal(snapshot(s,q.id).players[0].vote,null)
  step(s,{})
  step(s,{p0:{fire:true,ax:1}})
  assert.equal(p.vote,q.id)
})
test('a trailing racer earns wind by taking the right gate, with no shortcut in score',()=>{
  const s=live('race',2),[p,q]=s.players
  q.next=3;stay(q,600,360)
  stay(p,s.zones[1].x,s.zones[1].y);step(s,{})
  assert.equal(p.score,0);assert.equal(p.tailwind,0)
  stay(p,s.zones[0].x,s.zones[0].y);step(s,{})
  assert.equal(p.score,5);assert.equal(p.next,2)
  assert.ok(p.tailwind>0)
})
test('streamers let pursuers jump for wind, catch one grounded racer and never catch their maker',()=>{
  for(const jump of [true,false]){
    const s=live('race',2),[p,q]=s.players
    stay(p,315,335);stay(q,880,410)
    run(s,34,{p0:{x:1,fire:true}})
    step(s,{p0:{x:1}})
    const z=s.zones.find(v=>v.type==='ribbon')
    assert.equal(z.owner,p.id)
    stay(q,z.x,z.y)
    step(s,{p1:{dash:jump}})
    assert.ok(s.zones.includes(z))
    run(s,8)
    assert.ok(!s.zones.includes(z))
    assert.ok(!p.snag)
    if(jump)assert.ok(q.tailwind>.8&&!q.snag)
    else assert.ok(q.snag>0&&!q.tailwind)
    run(s,23)
    assert.ok(!q.snag)
  }
})
test('a late perfect shares the drum, and a single pulse hits only the unprotected spectator',()=>{
  const s=live('rhythm',3),[a,b,c]=s.players
  stay(a,540,360);stay(b,600,360);stay(c,669,360)
  run(s,57);step(s,{p0:{fire:true}});run(s,5)
  assert.equal(c.stun,0);assert.equal(b.stun,0)
  step(s,{p1:{fire:true}});run(s,3)
  assert.equal(a.score,6);assert.equal(b.score,6);assert.equal(c.score,2)
  assert.equal(b.stun,0);assert.ok(c.recover>s.t)
  assert.equal(s.events.filter(e=>e.type==='hit').length,1)
})
test('the top parcel can change hands, escape or be guarded at the last moment',()=>{
  for(const outcome of ['take','block','escape','tie']){
    const s=live('market',2),[p,q]=s.players
    s.items=[];s._.act.next=10
    feet(p,-1,0);feet(q,1,0);p.stack=['bun','fish'];q.stack=['gift','duck','orange']
    step(s,{})
    assert.equal(steps(s,p)[1][1],'偷一件')
    step(s,{p0:{fire:true},p1:{fire:outcome==='tie'}})
    if(outcome!=='tie'){
      assert.equal(q.snatcher,p.id)
      assert.equal(steps(s,q)[2][1],'护货')
      assert.equal(q.stack.length,3)
      assert.equal(response(s,q)[0],'dash')
      assert.ok(response(s,q)[1]>.99)
      run(s,Math.round(RULE.tug*30)-1)
      assert.ok(q.snatcher&&response(s,q)[1]<.04)
      if(outcome==='escape')feet(q,4,0)
      step(s,{p1:{dash:outcome==='block'}})
    }
    assert.equal(q.snatcher,undefined)
    assert.ok(s.events.some(e=>e.type==='tug'&&e.outcome===outcome),outcome)
    assert.equal(p.stack.length+q.stack.length,5)
    assert.equal(q.stack.length,outcome==='take'?2:3)
    if(outcome==='take')assert.equal(p.stack.at(-1),'orange')
    if(outcome==='block')assert.ok(p.tumble>0&&q.dash===0)
  }
})

test('all twelve party key pairs are different and no classic player fires or dashes',()=>{
  const pairs=new Set()
  for(const mode of Object.keys(FESTIVAL)){
    const s=live(mode),p=s.players[0]
    pairs.add(actionsFor(s,p).join('/'))
    run(s,5,{p0:{fire:true,dash:true}})
    assert.ok(!p.dashing,mode)
    assert.ok(s.shots.every(q=>mode==='zone'&&q.type==='pet'),mode)
  }
  for(const mode of ['market','dumpling','rush','dance','nian']){
    const s=live(mode),p=s.players[0]
    pairs.add(steps(s,p).slice(1,3).map(row=>row[1]).join('/'))
    step(s,{p0:{fire:true}})
    assert.equal(s.shots.length,0,mode)
  }
  assert.equal(pairs.size,12)
})
test('bomb parry cancels the handoff in either seat order and the fuse keeps burning',()=>{
  for(const dir of [0,1]){
    const s=live('bomb',2),p=s.players[dir],q=s.players[1-dir]
    run(s,14)
    s.holder=p.id;stay(p,400,315);stay(q,520,315)
    const fuse=s.fuse,score=q.score
    step(s,{[p.id]:{fire:true},[q.id]:{dash:true}})
    assert.equal(s.holder,p.id);assert.equal(q.score,score+2);assert.ok(s.fuse<fuse)
    run(s,16)
    step(s,{[p.id]:{fire:true}})
    assert.equal(s.holder,q.id)
  }
})
test('football stays near a charging striker and carries their shot direction through release',()=>{
  const s=live('ball',2),[p,q]=s.players
  stay(p,548,360);stay(q,900,200)
  run(s,18,{p0:{fire:true,ax:1}})
  assert.ok(p.charge>.7);assert.ok(Math.abs(s.ball.vx)<1)
  step(s,{p0:{y:-1}})
  assert.equal(p.charge,0);assert.ok(s.ball.vx>850&&Math.abs(s.ball.vy)<1)
})
test('a lone striker gets a real trap instead of a pass to nobody',()=>{
  const s=live('ball',2),[p,q]=s.players
  stay(p,528,360);stay(q,890,145)
  s.ball.vx=-700
  assert.equal(actionsFor(s,p)[1],'停球')
  step(s,{p0:{dash:true}})
  assert.equal(s.ball.vx,0)
  assert.equal(s.ball.vy,0)
  assert.ok(p.dashCd>0)
})
test('a received pass rewards both teammates',()=>{
  const s=live('ball'),p=s.players[0],q=s.players.find(v=>v.team===p.team&&v!==p)
  stay(p,538,360);stay(q,890,360)
  for(const [i,f] of s.players.filter(v=>v.team!==p.team).entries())stay(f,250,170+i*135)
  step(s,{p0:{dash:true}})
  assert.equal(s.ball.last,p.id)
  const base=p.score
  run(s,16)
  assert.equal(s.ball.last,q.id);assert.ok(p.score>=base+2&&q.score>=2)
})
test('two overlapping lightning calls combine after a delay, without revealing the spy',()=>{
  const s=live('boss'),[a,b]=s.players.filter(p=>p.id!==s.spy),before=s.boss.hp
  stay(a,500,310);stay(b,700,400)
  step(s,{[a.id]:{fire:true},[b.id]:{fire:true}})
  assert.equal(s.boss.hp,before);assert.equal(s.zones.filter(z=>z.caller).length,2)
  assert.equal(snapshot(s,a.id).spy,null)
  run(s,21)
  assert.equal(s.boss.hp,before-7)
})
test('a small group without a spy can cancel a nearby red circle',()=>{
  const s=live('boss',3),p=s.players[0]
  assert.equal(actionsFor(s,p)[1],'消灾')
  s.zones.push({type:'warning',x:p.x,y:p.y,r:100,time:.01,duration:.1})
  step(s,{p0:{dash:true}})
  assert.equal(p.score,2)
  assert.equal(p.stun,0)
  assert.equal(s.zones.length,0)
})
test('a close covert heal leaves multiple suspects including the two contacts and keeps the role secret',()=>{
  const s=live('boss',5),p=s.players.find(v=>v.id===s.spy),q=s.players.find(v=>v!==p)
  stay(p,340,160);stay(q,420,160)
  for(const [i,v] of s.players.filter(v=>v!==p&&v!==q).entries())stay(v,820+i*80,500)
  s.boss.hp-=10
  step(s,{[p.id]:{dash:true}})
  const publicState=snapshot(s,q.id)
  assert.equal(publicState.spy,null)
  const marked=publicState.players.filter(v=>v.suspect>0).map(v=>v.id)
  assert.ok(marked.includes(p.id)&&marked.includes(q.id))
  assert.ok(marked.length>=3,'the contact must still see at least two other suspects')
})
test('a commander rallies an existing defender during deployment cooldown',()=>{
  const s=live('zone'),p=s.players[0]
  step(s,{p0:{fire:true}})
  const q=s.squads.find(v=>v.owner===p.id)
  assert.equal(q.type,1)
  q.hp-=2;step(s,{})
  step(s,{p0:{dash:true}})
  assert.equal(q.hp,q.maxHp-1)
  assert.equal(s.squads.filter(v=>v.owner===p.id).length,1)
  assert.ok(p.deployCd>0&&p.fireCd>0)
})
test('race drafting builds more wind, release spends it and a jump clears a trap',()=>{
  const gain=d=>{
    const s=live('race',2),[a,b]=s.players
    stay(a,310,310);stay(b,310+d,310)
    run(s,10,{p0:{x:1,fire:true},p1:{x:1}})
    return s
  }
  const s=gain(86),p=s.players[0]
  assert.ok(p.wind>gain(300).players[0].wind)
  s.zones.push({type:'warning',x:p.x,y:p.y,r:100,time:.01,duration:.1})
  step(s,{p0:{x:1,dash:true}})
  assert.ok(p.tailwind>0&&p.hop>0);assert.equal(p.wind,0);assert.equal(p.stun,0)
})
test('a golden beat needs both hands and a wrong colour breaks the streak',()=>{
  const hit=(note,keys)=>{
    const s=live('rhythm',2),p=s.players[0]
    stay(p,600,360);s.beat.note=note
    run(s,59)
    step(s,{p0:keys});run(s,9)
    return p.score
  }
  assert.equal(hit(3,{fire:true,dash:true}),5)
  assert.equal(hit(3,{fire:true}),2)
  assert.equal(hit(2,{fire:true}),0)
  assert.equal(hit(2,{dash:true}),5)
})
test('market can sweep goods and brace an unstable stack without moving',()=>{
  const s=live('market'),p=s.players[0]
  s.items=[];feet(p,0,0);p.stack=['fish','bun','duck'];p.sway=.8
  s._.api.item('orange',2.7,0,0)
  step(s,{p0:{fire:true,dash:true}})
  assert.ok(p.stack.includes('orange'));assert.ok(p.sway<.75)
  assert.equal(p.dash,0);assert.equal(s.shots.length,0)
})
test('summoning at the cook costs flour and recruits a real unit',()=>{
  const s=live('dumpling'),p=s.players[0],a=s._.act
  feet(p,-5,-6);a.units=[];a.flour[p.team]=9
  step(s,{p0:{fire:true}})
  assert.ok(a.flour[p.team]<7);assert.ok(a.units.some(u=>u.o===0))
  assert.equal(s.shots.length,0)
})
test('a suitcase glides only while falling and cannot slide in midair',()=>{
  const s=live('rush'),p=s.players[0]
  feet(p,0,-12,4);p.vy=-11
  step(s,{p0:{fire:true,dash:true}})
  assert.ok(p.vy<0&&p.vy>-6);assert.equal(p.dash,0)
  const speed=p.vy;step(s,{})
  assert.ok(p.vy<speed)
})
test('the same gesture is a bow on stage and tiptoe in the dark, not an attack',()=>{
  const s=live('dance'),p=s.players[0]
  assert.equal(steps(s,p)[2][1],'鞠躬')
  for(let i=0;i<1200&&s.act.step!=='dark';i++)step(s,{})
  assert.equal(steps(s,p)[2][1],'踮脚')
  step(s,{p0:{dash:true}})
  assert.ok(p._.slow<.6&&p._.tiptoe>0);assert.equal(p.dash,0)
  step(s,{})
  assert.equal(p._.slow,1)
})
test('villagers relay a part from outside the dais and then switch back to the gong',()=>{
  const s=live('nian')
  while(s.act.morph<1)step(s,{})
  const p=s.players.find(q=>q.id!==s.act.beast),load=s.act.load
  feet(p,7,0);p.stack=['part'];p.fireCd=0
  assert.equal(steps(s,p)[1][1],'投料')
  run(s,4,{[p.id]:{fire:true}})
  assert.equal(s.act.load,load+1);assert.equal(steps(s,p)[1][1],'敲锣')
})
test('mine pays the bounty only for a fresh press inside the sweet spot',()=>{
  const s=live('mine',2),p=s.players[0]
  s.mine.ores=[];s.mine.count=0;s.mine.order='gold'
  const h={mode:'reel',x:p.x,y:RAIL+200,cargo:{k:'gold'},haul:400,ratio:1,value:ORE.gold.value}
  p.hooks=[h];assert.ok(winch(p,h).ready)
  step(s,{p0:{fire:true}});assert.equal(h.pull,12)
  run(s,14);assert.equal(p.score,ORE.gold.value+12)
  p.hooks=[{...h,cargo:{k:'gold'},pull:0,y:RAIL+340,value:ORE.gold.value,done:false}]
  run(s,6,{p0:{fire:true}})
  assert.equal(p.hooks[0].pull,-1)
})
test('a sonar ping records the old position only once and skips a stationary scoped player',()=>{
  const s=live('fuse'),p=s.players[0],[q,r]=s.players.filter(v=>v.team!==p.team)
  q.guns[1]=fullGun('awp');equip(q,1,0)
  stay(p,525,169);stay(q,805,169);stay(r,710,169)
  step(s,{[p.id]:{deploy:2},[q.id]:{ads:true,ax:-1}})
  assert.deepEqual(p.pulse.dots,[[710,169]])
  stay(r,770,169);step(s,{[p.id]:{deploy:2}})
  assert.deepEqual(p.pulse.dots,[[710,169]])
  run(s,82)
  assert.equal(p.pulse,undefined);assert.equal(p.scan,false)
})
