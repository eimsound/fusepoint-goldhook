import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,snapshot} from '../dist/js/sim.js'
import {BANK,MAGNET,actionsFor,deposit,canSprint,passTarget,TOWER,returning,nextDrum,instructions} from '../dist/js/classic/rules.js'
import {ClassicBattle} from '../dist/js/classic/battle.js'
import {instrument,classicSignal} from '../dist/js/classic/status.js'

function round(id,n=6,seed=8213){
  const players=Array.from({length:n},(_,i)=>({id:'p'+i,skin:i,name:'亲戚'+i,bot:false}))
  const s=createGame(players,{modes:[id],seed})
  for(let i=0;s.phase==='intro'&&i<150;i++)step(s)
  assert.equal(s.phase,'play')
  return s
}
function run(s,n,k={}){for(let i=0;i<n;i++)step(s,k)}
const at=(p,x,y)=>Object.assign(p,{x,y,vx:0,vy:0})
const wire=(s,id)=>JSON.parse(JSON.stringify(snapshot(s,id)))

test('loot separates loose packets from bank receipts and projects the actual path of the bowl',()=>{
  const s=round('loot',2),[p,q]=s.players
  at(p,200,150);at(q,1020,620);s.items=[];s._.api.item(p.x,p.y,'coin',3)
  step(s)
  assert.equal(p.score,0);assert.equal(p.bag,3)
  assert.equal(p.receipt,undefined)
  assert.match(s.events.find(e=>e.pid===p.id&&e.type==='score').text,/捡到 3 包/)
  const next=s.zones[0].next
  run(s,Math.round(BANK.lead*30))
  const z=s.zones[0]
  assert.ok(Math.hypot(z.x-next.x,z.y-next.y)<1e-6)
  at(p,z.x,z.y);step(s);assert.equal(p.receipt.remote,false)
  assert.equal(p.score,deposit(3))
})
test('an express deposit needs a bundle, the fresh magnet and the extended ring at the same time',()=>{
  for(const [bag,distance,time,paid] of [[10,126,MAGNET.span,26],[5,126,MAGNET.span,13],[4,126,MAGNET.span,0],[5,126,.35,0],[10,170,MAGNET.span,0]]){
    const s=round('loot',2),[p,q]=s.players
    at(p,600,360+distance);at(q,100,80);s.items=[];p.bag=bag;p.magnet=time
    step(s)
    assert.equal(p.score,paid)
    if(paid){
      assert.equal(p.bag,0)
      assert.equal(p.receipt.remote,true);assert.equal(p.receipt.extra,paid-2*bag)
      assert.match(instrument(s,p),/隔空存入/)
      assert.equal(s.events.filter(e=>e.bank).length,1)
    }else assert.equal(p.bag,bag)
  }
})
test('bomb opening does not weight seat zero and the handoff wait is not the fuse',()=>{
  const counts=Array(6).fill(0)
  for(let seed=1;seed<=300;seed++){
    const s=round('bomb',6,seed),i=s.players.findIndex(p=>p.id===s.holder)
    counts[i]++
    const warning=classicSignal(s,s.players[i])
    assert.match(warning.text,/再等 0.3|再等 0.4/);assert.match(warning.time,/引线/)
  }
  assert.ok(counts.every(n=>n>=28&&n<=75),counts.join('/'))
})
test('a fresh secondary at the end of a fuse buys one chase, never a second burst or a longer fuse',()=>{
  const s=round('bomb',3),p=s.players.find(p=>p.id===s.holder),[q,r]=s.players.filter(q=>q!==p)
  at(p,240,220);at(q,810,150);at(r,1070,640)
  run(s,15)
  s.fuse=1.92
  assert.equal(actionsFor(s,p)[1],'抢跑')
  step(s,{[p.id]:{dash:true,x:1}})
  assert.ok(s.sprintUsed&&p.sprint>0&&p.mult>1.12)
  assert.ok(s.fuse<1.92)
  run(s,3);at(q,p.x+130,p.y)
  step(s,{[p.id]:{fire:true}})
  assert.equal(s.holder,q.id);assert.equal(p.mult,1);assert.equal(p.sprint,0)
  assert.ok(!canSprint(s,q))
  step(s,{[q.id]:{dash:true}});assert.equal(q.sprint,0)
  run(s,100);assert.ok(s.holder)
  assert.equal(s.sprintUsed,false)
})
test('a field player is paid for occupying the safe circle during relight, not after leaving it',()=>{
  const s=round('bomb',3),p=s.players.find(p=>p.id===s.holder),[q,r]=s.players.filter(q=>q!==p)
  at(p,175,150);at(q,600,360);at(r,1070,640);s.fuse=.01
  step(s);assert.equal(s.holder,null)
  const before=q.score;run(s,29)
  assert.equal(q.score,before+1)
  at(q,70,90);run(s,15)
  assert.equal(q.score,before+1)
})
test('an automatic football pass prefers an open route, while a clear aim can choose a different teammate',()=>{
  const s=round('ball'),p=s.players[0],mates=s.players.filter(q=>q.team===p.team&&q!==p)
  const [a,b]=mates,foes=s.players.filter(q=>q.team!==p.team)
  const dir=p.team?-1:1
  at(p,600,360);at(a,600+dir*350,360);at(b,600+dir*205,198)
  foes.forEach((q,i)=>at(q,600+dir*(175+i*84),365))
  assert.match(instructions(s,p,true),/点传球自动找空位/)
  assert.doesNotMatch(instructions(s,p,true),/鼠标|右键| K /)
  assert.match(instructions(s,p,false),/右键传球，按 K/)
  assert.equal(passTarget(s,p),b)
  assert.equal(passTarget(s,p,dir,0),a)
  step(s,{p0:{dash:true}})
  assert.equal(s.ball.passTo,b.id)
  assert.match(instrument(s,b),/接应/)
})
test('a successful pass gives one short guarded first touch, then an ordinary shot and fair kickoff',()=>{
  const s=round('ball',4),p=s.players[0],q=s.players.find(v=>v!==p&&v.team===p.team)
  const [a,b]=s.players.filter(v=>v.team!==p.team)
  at(p,540,360);at(q,875,360);at(a,190,105);at(b,205,590)
  step(s,{p0:{dash:true}})
  run(s,13)
  assert.equal(s.ball.last,q.id)
  assert.ok(s.ball.trapUntil>s.t)
  assert.equal(s.ball.passTo,undefined)
  assert.match(instrument(s,q),/护球/)
  at(a,q.x-60,q.y-46)
  step(s,{[a.id]:{dash:true}})
  assert.equal(s.ball.last,q.id)
  step(s,{[q.id]:{fire:true}});step(s)
  assert.ok(!s.ball.trapUntil)
  const target=s.zones[1-p.team]
  at(s.ball,target.x,target.y);at(a,90,570);step(s)
  assert.equal(s.teams[p.team],1)
  assert.equal(s.ball.last,null)
  assert.ok(s.players.every(r=>r.team?r.x>800:r.x<400))
})
test('two simultaneous releases cannot kick the same ball twice, regardless of roster order',()=>{
  for(const reverse of [false,true]){
    const s=round('ball',2),[a,b]=s.players
    at(a,540,360);at(b,690,360)
    if(reverse)s.players.reverse()
    run(s,13,{p0:{fire:true,ax:1},p1:{fire:true,ax:-1}})
    step(s)
    assert.equal(s.ball.last,a.id);assert.ok(s.ball.vx>0)
    assert.equal(s.events.filter(e=>e.type==='kick').length,1)
  }
})

function mist(caster,gap=145){
  const s=round('boss')
  s.spy=caster;s.boss.hp-=20
  s.players.forEach((p,i)=>at(p,i<2?145+gap*i:505+i*88,i<2?95:615))
  step(s,{[caster]:{dash:true}})
  return s
}
test('boss: exchanging the healer and the contact cannot identify either through scores, labels, events or cooldowns',()=>{
  for(const gap of [82,145,198]){
    const a=mist('p0',gap),b=mist('p1',gap)
    const marked=a.players.filter(p=>p.suspect>0)
    assert.equal(marked.length,gap<115?4:3)
    assert.equal(a.boss.hp,a.boss.maxHp-16)
    assert.deepEqual(wire(a,'p2'),wire(b,'p2'))
    assert.deepEqual(wire(a),wire(b))
    assert.equal(wire(a,'p0').spy,'p0');assert.equal(wire(a,'p2').spy,null)
    for(const p of wire(a,'p2').players.filter(q=>q.id!=='p2')){
      assert.equal(p.score,0);assert.equal(p.dashCd,0)
    }
    for(let n=0;n<70;n++){
      const count=a.players.filter(q=>q.suspect>0).length
      assert.ok(count===0||count>=3)
      step(a)
    }
  }
})
test('boss: a personal investigation saves a private group and cannot restart a lone red marker',()=>{
  const s=mist('p0'),[spy,contact,inspector]=s.players
  at(inspector,145,211)
  const before=inspector.score
  step(s,{p2:{dash:true}})
  assert.equal(inspector.score,before+3)
  const v=wire(s,'p2')
  assert.equal(v.samples.length,1);assert.ok(v.samples[0].includes(spy.id)&&v.samples[0].includes(contact.id))
  assert.match(v.finding,/照妖/)
  assert.ok(!wire(s).samples)
  assert.deepEqual(wire(s,'p3').samples,[])
  assert.ok(!s.events.some(e=>e.text?.includes('身上有药味')))
  run(s,56);assert.equal(s.players.filter(p=>p.suspect>0).length,0)
  s.left=9;step(s)
  assert.equal(s.voteTime,true);assert.deepEqual(wire(s,'p2').samples,v.samples)
  step(s,{p2:{accuse:0,fire:true}})
  assert.equal(wire(s,'p2').players[2].vote,'p0')
  assert.equal(wire(s,'p4').players[2].vote,null)
})

function invade(){
  const s=round('zone',2),[p,q]=s.players,z=s.zones[1]
  Object.assign(z,{team:q.team,owner:q.id})
  at(p,z.x+47,z.y);at(q,z.x-95,z.y)
  return {s,p,q,z}
}
test('a defender can stop a simultaneous raid without also sending or replacing a unit',()=>{
  for(const reverse of [false,true]){
    const {s,p,q,z}=invade()
    if(reverse)s.players.reverse()
    step(s,{p0:{dash:true},p1:{fire:true}})
    assert.ok(!z.raider&&!z.gunner)
    assert.ok(s.events.some(e=>e.duel?.includes('抓到')))
    assert.equal(s.squads.length,0)
    assert.equal(p.deployCd,0);assert.equal(q.deployCd,0)
  }
})
test('a turned tower stops paying, releases on a continuous repair and never charges two actions for one press',()=>{
  const {s,q,z}=invade()
  step(s,{p0:{dash:true}});run(s,33)
  assert.ok(z.gunner)
  q.inv=2
  assert.equal(actionsFor(s,q)[0],'抢修')
  assert.match(instructions(s,q,false),/J 或 1/)
  const initial=z.restore,paid=s.teams[q.team]
  run(s,12,{p1:{fire:true}})
  assert.ok(z.repair>0&&z.repair<1)
  assert.equal(classicSignal(s,q).id,'repair')
  step(s);assert.equal(z.repair,0)
  run(s,13)
  assert.equal(Math.round(s.t*30),60)
  assert.equal(s.teams[q.team],paid+s.zones.filter(v=>v!==z&&v.team===q.team).length)
  run(s,Math.ceil(TOWER.repair*30),{p1:{fire:true}})
  assert.equal(z.gunner,undefined)
  assert.ok(s.t<initial)
  assert.equal(z.team,q.team)
  assert.ok(!q.deployCd&&!s.squads.length)
  assert.ok(s.events.some(e=>e.text==='修好了！'))
})
test('keyboard number buttons are held controls on towers, with no sticky surrogate press',t=>{
  globalThis.document={getElementById:()=>null}
  t.after(()=>{delete globalThis.document})
  const {s}=invade()
  const b=Object.assign(Object.create(ClassicBattle.prototype),{keys:new Set(['Digit1']),phase:'play',state:s,
    me:'p0',pad:{x:0,y:0},move:{x:0,y:0},yaw:-Math.PI/2})
  assert.ok(b.input().fire)
  b.spent();assert.ok(b.input().fire)
  b.keys.clear();assert.ok(!b.input().fire)
  b.keys.add('Digit2');assert.ok(b.input().dash)
})
test('a missed gate lends speed only toward the proper gate, with no free points or repeated loans',()=>{
  const s=round('race',2),[p,q]=s.players,gate=s.zones[0]
  at(q,85,80)
  Object.assign(gate,{x:600,y:360})
  at(p,600,470);step(s)
  run(s,39,{p0:{x:1}})
  assert.equal(p.next,1);assert.equal(p.score,0)
  assert.equal(classicSignal(s,p).id,'rejoin')
  assert.ok(!returning(s,p,1,0));assert.ok(returning(s,p,-1,0))
  const until=p.returnUntil
  run(s,8,{p0:{x:-1}})
  assert.ok(p.vx< -245)
  assert.equal(p.returnUntil,until)
  run(s,120);assert.equal(p.returnUntil,undefined)
  at(p,600,475);run(s,42,{p0:{x:1}})
  assert.equal(p.returnUntil,undefined)
  at(p,gate.x,gate.y);step(s)
  assert.equal(p.next,2);assert.equal(p.score,5)
})
test('equal gate scores are ranked by remaining distance without fractional scores',()=>{
  const s=round('race',2),[a,b]=s.players
  const gate=s.zones[0];Object.assign(gate,{x:600,y:360})
  a.score=b.score=10
  at(a,810,360);at(b,705,360)
  s.left=1/30;step(s)
  assert.equal(s.lastModeResult[0].id,b.id)
  assert.equal(a.score,10);assert.equal(b.score,10)
})
test('the next drum preview is exact, reachable and never overlaps a live pad, including at ten seats',()=>{
  for(const n of [2,6,10]){
    const s=round('rhythm',n),z=s.zones[0]
    let count=0
    for(let t=0;t<1200&&s.phase==='play';t++){
      const preview=nextDrum(s.beat),prev=s.beat.n
      if(preview){
        const d=Math.hypot(preview.x-z.x,preview.y-z.y)
        assert.ok(d>z.r*2&&d<=330.01)
      }
      step(s)
      if(prev!==s.beat.n){
        assert.ok(preview)
        assert.deepEqual([z.x,z.y,s.beat.note],[preview.x,preview.y,preview.note])
        count++
      }
    }
    assert.equal(count,17)
    assert.equal(s.beat.n,18);assert.ok(s.beat.finished)
  }
})
test('standing through a downbeat does not build a combo and walking in late needs a real tap',()=>{
  for(const type of ['hold','late','perfect']){
    const s=round('rhythm',2),[p,q]=s.players
    at(q,100,100)
    at(p,type==='hold'?600:820,360)
    p.streak=3
    run(s,61);at(p,600,360)
    step(s,{p0:{fire:type==='perfect'}})
    run(s,6)
    assert.equal(p.streak,type==='perfect'?4:0)
    assert.equal(p.score,type==='perfect'?6:type==='hold'?2:0)
    if(type==='perfect')assert.ok(p.recover>s.t)
  }
})
