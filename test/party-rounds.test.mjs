import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,snapshot} from '../dist/js/sim.js'
import {canParry,passPossible,handTarget,passTarget,shotTarget,playSeconds,jumpThreat} from '../dist/js/classic/rules.js'
import {controls} from '../dist/js/classic/hud.js'
import {ClassicBattle} from '../dist/js/classic/battle.js'
import {FeastBattle} from '../dist/js/feast/battle.js'
import {trimFloats} from '../dist/js/room.js'
import {game as gatherGame} from './gather/helpers.mjs'

function round(mode,count=2,seed=37,course) {
  const roster=Array.from({length:count},(_,i)=>({id:'p'+i,name:'队员'+i,skin:i,bot:false}))
  const s=createGame(roster,{modes:[mode],seed,course})
  step(s,{},3.5)
  assert.equal(s.phase,'play')
  return s
}
function run(s,n,input={},hz=30){for(let i=0;i<n;i++)step(s,input,1/hz)}
const at=(p,x,y)=>Object.assign(p,{x,y,vx:0,vy:0})
const wire=(s,p=s.players[0])=>JSON.parse(JSON.stringify(snapshot(s,p.id)))
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)

test('opening packets stay distinct and all riders fit an equidistant grid, even on custom corners',()=>{
  const tracks=[null,...[280,1090].map(x=>[[110,100],[600,100],[110,620],[600,620],[1090,100],[x,x===280?100:620]].map(([x,y])=>({x,y})))]
  for(const n of [2,4,6,10])for(const seed of [27,36,112,117,143,406,750]){
    const loot=round('loot',n,seed)
    assert.equal(loot.items.length,9+n*3)
    for(const [i,item] of loot.items.entries()){
      assert.ok(loot.items.slice(0,i).every(q=>distance(item,q)>=42))
      assert.ok(loot.players.every(q=>distance(item,q)>70))
    }
    for(const course of tracks){
      const s=wire(round('race',n,seed,course)),first=s.zones[0]
      const start=distance(first,s.players[0])
      for(const [i,p] of s.players.entries()){
        assert.ok(p.x>=45&&p.x<=1155&&p.y>=45&&p.y<=675)
        assert.ok(Math.abs(distance(first,p)-start)<1e-6)
        assert.ok(s.players.slice(0,i).every(q=>distance(q,p)>=48))
      }
    }
  }
})

test('an automatic hand skips a protected target, a deliberate aim can still challenge one',()=>{
  for(const mode of ['loot','bomb'])for(const manual of [false,true]){
    const s=round(mode,3),p=s.players.find(v=>v.id===s.holder)||s.players[0]
    const [guard,open]=s.players.filter(q=>q!==p)
    at(p,200,140);at(guard,275,140);at(open,200,260);s.items=[]
    run(s,12)
    if(mode==='loot'){guard.bag=10;guard.magnet=.8;open.bag=8}
    else step(s,{[guard.id]:{dash:true}})
    const v=wire(s,p),me=v.players.find(q=>q.id===p.id)
    assert.equal(handTarget(v,me,manual?1:0,0).id,(manual?guard:open).id)
    assert.equal(controls(v,me,manual?0:undefined)[mode==='loot'?1:0].ready,!manual)
    step(s,{[p.id]:{[mode==='loot'?'dash':'fire']:true,ax:manual?1:0}})
    if(mode==='loot')assert.equal(p.bag,manual?0:3)
    else assert.equal(s.holder,manual?p.id:open.id)
  }
})

test('one contested bag goes to the closest hand, an exact tie cancels and a chain uses pre-grab counts',()=>{
  for(const reverse of [false,true])for(const kind of ['near','tie','chain']){
    const s=round('loot',3),[a,b,c]=s.players
    at(a,170,120);at(b,kind==='chain'?280:kind==='tie'?430:355,120);at(c,kind==='chain'?390:300,120)
    s.items=[];c.bag=10
    if(kind==='chain')b.bag=9
    if(reverse)s.players.reverse()
    step(s,{p0:{dash:true,ax:1},p1:{dash:true,ax:kind==='chain'?1:-1}})
    const expected=kind==='chain'?[3,10,6]:kind==='tie'?[0,0,10]:[0,4,6]
    assert.deepEqual([a.bag,b.bag,c.bag],expected,kind)
    assert.equal(wire(s).events.filter(e=>e.from).length,kind==='chain'?2:kind==='tie'?0:1)
  }
})

test('a last-moment grab remembers the intended pocket, never a new passer-by',()=>{
  for(const leave of [true,false]){
    const s=round('loot',3),[a,b,c]=s.players
    s.items=[]
    at(a,300,110);at(b,400,110);at(c,300,240)
    b.bag=7;c.bag=10;a.dashCd=.1
    step(s,{p0:{dash:true,ax:1}})
    assert.equal(a.bag,0)
    if(leave)at(b,480,110)
    at(c,350,110)
    run(s,4)
    assert.equal(c.bag,10)
    assert.equal(a.bag,leave?0:2)
    assert.equal(b.bag,leave?7:5)
  }
})

test('a locked final fuse consumes no impossible parry and its thrower clears through relight',()=>{
  const s=round('bomb',3),p=s.players.find(v=>v.id===s.holder),[q,r]=s.players.filter(v=>v!==p)
  at(p,250,360);at(q,350,360);at(r,440,360)
  run(s,15);s.fuse=.3;step(s,{[p.id]:{fire:true}})
  assert.equal(s.holder,q.id)
  run(s,4)
  assert.equal(canParry(s,r),false)
  step(s,{[r.id]:{dash:true}})
  assert.equal(r.dashCd,0)
  run(s,8)
  const v=wire(s,r)
  assert.equal(v.holder,null);assert.equal(v.thrower,null)
  assert.ok(v.passLock<=v.t)
})

test('a last-sample throw and its rounded room cue agree on both sides of the handoff lock',()=>{
  for(const hz of [30,60,120])for(const open of [false,true]){
    const s=round('bomb',3,4),p=s.players.find(q=>q.id===s.holder),[q,r]=s.players.filter(v=>v!==p)
    at(p,250,360);at(q,405,360);at(r,560,360)
    run(s,hz/2,{},hz)
    s.fuse=.62+1/hz+(open?.001:-.001)
    step(s,{[p.id]:{fire:true,ax:1}},1/hz)
    assert.equal(s.holder,q.id)
    run(s,Math.floor(hz*.54),{},hz)
    const v=JSON.parse(JSON.stringify(snapshot(s,q.id),trimFloats))
    assert.equal(passPossible(v),open)
    assert.equal(controls(v,v.players.find(player=>player.id===q.id))[0].name,open?'甩锅':'')
    assert.equal(canParry(s,r),open)
    step(s,{[q.id]:{fire:true,ax:1}},1/hz)
    run(s,Math.ceil(hz*.1),{},hz)
    assert.equal(q._.stats.pass,open?1:0)
    assert.equal(s.events.find(e=>e.text?.includes('引爆鞭炮')).pid,open?r.id:q.id)
  }
})

test('a broom held across either end of curling must rearm before the opening throw',()=>{
  for(const n of [4,6,10]){
    const s=gatherGame('curling',n,73)
    for(const part of [1,2]){
      while(s.time<22)step(s)
      const p=s.players.filter(p=>p.team===part%2)[part*2%(n/2)],hold={[p.id]:{fire:true}}
      while(s.part===part)step(s,hold)
      run(s,5,hold)
      const f=s.field
      assert.equal(f.thrower,p.i)
      assert.ok(f.cancel&&!f.charging&&!f.power)
      step(s)
      assert.equal(f.mode,'aim');assert.equal(f.stones.length,0)
      run(s,5,hold);step(s)
      assert.equal(f.mode,'slide');assert.equal(f.stones.length,1)
    }
  }
})

test('a gamepad tap released before sampling keeps assisted aim, then yields back to the mouse',t=>{
  const pad={mapping:'standard',buttons:Array.from({length:9},()=>({pressed:false})),axes:[0,0,0,0]}
  for(const [name,value] of Object.entries({navigator:{getGamepads:()=>[pad]},document:{getElementById:()=>null}})){
    const old=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{value,configurable:true})
    t.after(()=>old?Object.defineProperty(globalThis,name,old):delete globalThis[name])
  }
  const battle=(Type,state)=>Object.assign(Object.create(Type.prototype),{state,phase:'play',me:'p0',
    keys:new Set(),pad:{x:0,y:0},move:{x:0,y:0},yaw:-Math.PI/2,play:{}})
  const tap=(b,i)=>{
    pad.buttons[i].pressed=true;b.poll(.01)
    pad.buttons[i].pressed=false;b.poll(.01)
    const k=b.input();b.spent()
    return k
  }
  const s=round('ball'),[p,q]=s.players,dir=p.team?-1:1,b=battle(ClassicBattle,s)
  at(p,600-dir*62,360);at(q,410,200)
  b.pointer=[1,1];b.view={ground:()=>[p.x-dir*300,p.y]}
  const press=tap(b,2);step(s,{p0:press})
  const release=b.input();step(s,{p0:release})
  assert.deepEqual([press.ax,release.ax],[0,0])
  assert.ok(s.ball.vx*dir>450)
  assert.equal(b.input().ax,-dir)
  const f=battle(FeastBattle,{phase:'play',actId:'dumpling',players:[{id:'p0',x:0,z:0,team:0}]})
  f.cursor={x:1,y:1};f.view={ground:()=>({x:-5,z:0})}
  f.move.x=1
  const swipe=tap(f,5)
  assert.ok(swipe.dash&&swipe.ax>.99)
  assert.equal(f.input().ax,-1)
})

test('pressing both buttons cannot spend a sprint on a thrower who no longer holds the cracker',()=>{
  for(const parry of [true,false]){
    const s=round('bomb'),p=s.players.find(q=>q.id===s.holder),q=s.players.find(v=>v!==p)
    at(p,300,360);at(q,430,360);run(s,12);s.fuse=1.9
    step(s,{[p.id]:{fire:true,dash:true},[q.id]:{dash:parry}})
    assert.equal(s.holder,parry?p.id:q.id)
    assert.equal(s.sprintUsed,parry)
    assert.equal(p.sprint>0,parry)
    assert.equal(s.events.filter(e=>e.type==='dash').length,parry?1:0)
    if(!parry){step(s,{[q.id]:{dash:true}});assert.ok(q.sprint>0)}
  }
})

test('protected and charged football touches stay inside every rail and rounded corner',()=>{
  for(const dash of [false,true])for(const side of [-1,1])for(const end of [-1,1]){
    const s=round('ball'),[a,b]=s.players,ball=s.ball
    at(b,600,360)
    const cx=600+side*515,cy=360+end*275
    at(a,cx+side*10,cy+end*10);at(ball,cx+side*34,cy+end*34)
    for(let i=0;i<12;i++){
      step(s,{p0:{fire:!dash,dash,x:side,y:end}})
      const x=ball.x-Math.min(1115,Math.max(85,ball.x)),y=ball.y-Math.min(635,Math.max(85,ball.y))
      assert.ok(Math.hypot(x,y)<=85-ball.r+1e-6)
      assert.ok(distance(ball,a)>=53-1e-6)
    }
  }
})

test('a close full-power shot rebounds off the keeper before travelling through their centre',()=>{
  for(const hz of [30,60,120])for(const reverse of [false,true]){
    const s=round('ball'),[p,q]=s.players
    at(p,540,360);at(q,660,360)
    if(reverse)s.players.reverse()
    run(s,hz,{p0:{fire:true,ax:1}},hz)
    step(s,{},1/hz)
    const v=wire(s,p)
    assert.equal(v.ball.last,q.id)
    assert.ok(v.ball.vx<0&&v.ball.x<=q.x-58+1e-6)
    assert.equal(v.events.filter(e=>e.type==='kick').length,1)
    assert.equal(v.events.filter(e=>e.type==='shield'&&e.pid===q.id).length,1)
  }
})

test('assisted shots look for a gap in the goal while a manual kick stays on its bearing',()=>{
  for(const manual of [true,false]){
    const s=round('ball',6),p=s.players[0],goal=s.zones[1-p.team],dir=p.team?-1:1
    const defenders=s.players.filter(q=>q.team!==p.team)
    at(p,600-dir*60,360);at(defenders[0],goal.x-dir*154,360)
    s.players.filter(q=>q!==p&&q!==defenders[0]).forEach((q,i)=>at(q,400+i*80,100))
    const aim=shotTarget(wire(s),p)
    assert.ok(aim.y!==goal.y&&distance(aim,goal)<goal.r)
    run(s,26,{p0:{fire:true,ax:manual?dir:0}})
    step(s)
    assert.equal(Math.abs(s.ball.vy)<1e-6,manual)
    run(s,25)
    assert.equal(s.teams[p.team],manual?0:1)
  }
})

test('pressing a cooling steal on release cannot strand a charged shot',()=>{
  const s=round('ball',4),p=s.players[0],q=s.players.find(v=>v.team!==p.team)
  // Inside the steal radius but outside the straight shooting lane.
  at(p,530,360);at(q,670,430)
  run(s,12,{p0:{fire:true,ax:1}})
  s.ball.last=q.id;p.cut=1
  assert.equal(controls(s,p)[1].name,'抢断')
  step(s,{p0:{dash:true}})
  assert.equal(p.charge,0)
  assert.equal(s.ball.last,p.id)
  assert.equal(s.events.filter(e=>e.type==='kick').length,1)
  assert.ok(s.ball.vx>650)
})

test('a deliberate pass leads a running teammate and catches at their feet instead of behind',()=>{
  for(const hz of [30,60,120]){
    const s=round('ball',4),p=s.players[0],q=s.players.find(v=>v.team===p.team&&v!==p)
    at(p,535,180);at(s.ball,600,180);at(q,1020,100)
    s.players.filter(v=>v.team!==p.team).forEach((o,i)=>at(o,240,230+i*230))
    const move={[q.id]:{y:1}}
    run(s,hz*.4,move,hz)
    step(s,{p0:{dash:true,ax:1},...move},1/hz)
    assert.equal(s.ball.passTo,q.id)
    for(let i=0;i<hz*1.5&&s.ball.last!==q.id;i++)step(s,move,1/hz)
    const v=wire(s,q)
    assert.equal(v.ball.last,q.id)
    assert.ok(v.ball.trapUntil>v.t)
    assert.ok(Math.hypot(v.ball.x-q.x,v.ball.y-q.y)<70)
  }
})

test('a long cross stays live to reception and an aimed pass beats a slightly safer lane',()=>{
  const s=round('ball',6),p=s.players[0],dir=p.team?-1:1
  const [a,b]=s.players.filter(q=>q.team===p.team&&q!==p)
  at(p,600,360);at(a,600+dir*350,360);at(b,600+dir*230,291)
  const rivals=s.players.filter(q=>q.team!==p.team)
  rivals.forEach((r,i)=>at(r,600+dir*(180+i*80),400))
  assert.equal(passTarget(s,p),b);assert.equal(passTarget(s,p,dir,0),a)
  at(p,180,165);at(s.ball,225,165);at(a,1000,165);at(b,250,550)
  rivals.forEach((r,i)=>at(r,400+120*i,450))
  step(s,{p0:{dash:true,ax:1}})
  for(let i=0;i<51&&s.ball.passTo;i++)step(s)
  assert.equal(s.ball.last,a.id)
  assert.ok(s.ball.trapUntil>s.t)
})

test('an own goal cannot create an assist for the last opponent to touch the ball',()=>{
  const s=round('ball',4),attacker=s.players.find(p=>p.team===0),defender=s.players.find(p=>p.team===1)
  s.players.forEach((p,i)=>at(p,340+100*i,80))
  s.ball.last=attacker.id
  at(defender,1060,360);at(s.ball,998,360)
  step(s,{[defender.id]:{fire:true,ax:1}});run(s,5)
  assert.deepEqual(s.teams,[1,0])
  assert.ok(s.events.some(e=>e.text?.includes('乌龙')))
  assert.deepEqual(s.players.filter(p=>p.team===0).map(p=>p.score),[18,18])
})

test('the combat clock reserves voting time, resolves the last bolt and credits actual damage once',()=>{
  for(const count of [2,4,10]){
    const s=round('boss',count),p=s.players[0]
    assert.equal(playSeconds(wire(s,p)),count<4?42:33)
    s.left=(count<4?0:9)+.02;s.boss.hp=1
    for(const q of s.players)s.zones.push({caller:q.id,type:'warning',x:600,y:360,r:96,time:.01,duration:.68})
    step(s)
    assert.equal(s.bossWon,true)
    assert.equal(s.players.reduce((n,q)=>n+q.score,0),count<4?count*14+1:1)
    assert.equal(s.events.filter(e=>e.type==='score'&&e.text.includes('−')).length,1)
    if(count>=4){
      const v=wire(s,s.players.find(q=>q.id!==s.spy))
      assert.ok(v.voteTime);assert.equal(v.spy,null);assert.equal(playSeconds(v),8)
    }
  }
})

test('a stunned commander cannot send, rally or catch through a hit',()=>{
  for(const action of ['send','rally','catch']){
    const s=round('zone'),[p,q]=s.players,home=s.zones.find(z=>z.team===p.team)
    if(action==='rally'){
      step(s,{p0:{fire:true}});step(s)
      s.squads[0].hp=3
    }
    if(action==='catch'){
      at(p,home.x-66,home.y);at(q,home.x+66,home.y)
    }
    p.stun=.18
    step(s,{p0:{fire:true},p1:{dash:action==='catch'}})
    assert.equal(s.squads.length,action==='rally'?1:0)
    if(action==='rally')assert.equal(s.squads[0].hp,3)
    if(action==='catch')assert.equal(home.raider,q.id)
  }
})

test('a second deliberate attack during a takeover can still dispatch a runner',()=>{
  const s=round('zone'),[p,q]=s.players,z=s.zones.find(t=>t.team===q.team)
  at(p,z.x+40,z.y);at(q,z.x-90,z.y)
  run(s,4,{p0:{dash:true}})
  assert.equal(z.raider,p.id);assert.equal(s.squads.length,0)
  step(s)
  assert.equal(controls(s,p)[1].name,'快攻')
  step(s,{p0:{dash:true}})
  assert.equal(s.squads.length,1)
  assert.equal(s.squads[0].type,2)
  assert.equal(z.raider,p.id)
})

test('a rider pushing a rail cannot bank wind and expiring streamers do not prompt jumps',()=>{
  const s=round('race'),p=s.players[0]
  at(p,1176,360);run(s,36,{p0:{x:1,fire:true}})
  assert.equal(p.wind,0)
  step(s,{p0:{x:1}})
  assert.equal(s.zones.length,6)
  at(p,400,300);p.vx=230
  const ribbon={type:'ribbon',owner:'p1',x:490,y:300,r:48,start:s.t-3.2}
  s.zones.push(ribbon)
  assert.equal(jumpThreat(s,p),undefined)
  ribbon.start=s.t-.45
  assert.equal(jumpThreat(s,p),ribbon)
})

test('a boosted rider clipping a gate or streamer between two outside endpoints is counted once',()=>{
  for(const gate of [true,false])for(const hit of [true,false]){
    const s=round('race'),[p,q]=s.players
    at(p,400,300);at(q,900,300);p.tailwind=2
    run(s,20,{p0:{x:1}})
    const z=gate?s.zones[0]:{type:'ribbon',owner:q.id,r:48,start:s.t-.4}
    if(!gate)s.zones.push(z)
    Object.assign(z,{x:p.x+6,y:p.y+z.r+(hit?-.1:.1)})
    assert.ok(distance(p,z)>z.r)
    step(s,{p0:{x:1}})
    assert.ok(distance(p,z)>z.r)
    if(gate)assert.equal(p.next,hit?2:1)
    else assert.equal(!!p.snag,hit)
  }
})

test('a gold chord can straddle the opening sample, never two early hits or a repeated hand',()=>{
  for(const hz of [30,60,120])for(const early of [false,true])for(const same of [false,true]){
    const s=round('rhythm'),[p,q]=s.players
    at(p,600,360);at(q,90,80);s.beat.note=3
    run(s,Math.floor((2-s.beat.perfect)*hz)-1-(early?1:0),{},hz)
    step(s,{p0:{fire:true}},1/hz);step(s,{p0:{[same?'fire':'dash']:true}},1/hz)
    run(s,Math.ceil(.53*hz),{},hz)
    assert.equal(p.score,!early&&!same?5:2)
  }
})

test('drumming a single accepted colour repeatedly emits just one perfect judgement',()=>{
  const s=round('rhythm'),[p,q]=s.players
  at(p,600,360);at(q,90,80);run(s,58)
  for(let i=0;i<3;i++){step(s,{p0:{fire:true}});step(s)}
  assert.deepEqual(wire(s).events.filter(e=>e.type==='judge').map(e=>e.text),['完美'])
})
