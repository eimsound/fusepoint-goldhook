import test from 'node:test'
import assert from 'node:assert/strict'
import {createFeast,stepFeast,snapshotFeast} from '../dist/js/feast/index.js'
import {response,steps} from '../dist/js/feast/actions.js'
import {RULE,GOODS,destination,nearbyBench,benchThreat} from '../dist/js/feast/market-rules.js'
import {ticket,special,prompt,result} from '../dist/js/feast/hud/market.js'
import {receiveInput,consumeInputs,trimFloats} from '../dist/js/room.js'

const step=(s,inputs={},ticks=1)=>{for(let i=0;i<ticks;i++)stepFeast(s,inputs)}
function start(n=2,seed=4){
  const people=Array.from({length:n},(_,i)=>({id:'p'+i,name:'亲戚'+i,skin:i}))
  const s=createFeast(people,{seed,acts:['market']})
  while(s.phase!=='play')step(s)
  return s
}
function street(){
  const s=start(3),[p,q,r]=s.players
  s.items=[];s._.act.next=Infinity
  for(const [player,x] of [[p,-1],[q,1],[r,6]])Object.assign(player,{x,y:0,z:0,a:0,stack:[]})
  return {s,p,q,r}
}
const snapshot=s=>JSON.parse(JSON.stringify(snapshotFeast(s,'p0'),trimFloats))
const fire={p0:{fire:true,ax:1}}
const tool={p0:{deploy:1,ax:1}}

test('walking forward from every table teaches pickup, then walking back banks the cargo',()=>{
  for(const n of [2,5,10])for(const seed of [1,2,3,4,5,6,7,8]){
    const s=start(n,seed)
    const walk=dir=>Object.fromEntries(s.players.map(p=>[p.id,{x:dir*Math.cos(p._.home.a),y:dir*Math.sin(p._.home.a)}]))
    step(s,walk(1),17)
    for(const p of s.players){
      assert.equal(p.score,0)
      assert.ok(p.stack.length>0,n+' players, seed '+seed+' '+p.id)
      assert.equal(destination(s,p,s.level).key,'home')
    }
    step(s,walk(-1),18)
    for(const p of s.players)assert.ok(p.score>0,n+' players, seed '+seed+' '+p.id)
  }
})
test('hold to sweep repeatedly without stealing, then press once to take the marked stack',()=>{
  const {s,p,q}=street()
  q.stack=Array(5).fill('bun')
  q.x=5
  for(let i=0;i<4;i++)s._.api.item('fish',1.6+i*.1,0,0)
  step(s,fire)
  assert.equal(p.stack.length,3)
  q.x=-2.6
  step(s,fire,24)
  assert.equal(p.stack.length,4)
  assert.equal(p.canGrab,q.id)
  assert.equal(q.snatcher,undefined)
  assert.equal(steps(s,p)[1][1],'偷两件')
  assert.match(prompt(s,p,{held:true}).join(''),/松开再点/)
  step(s);step(s,fire)
  assert.equal(q.snatcher,p.id)
  assert.equal(prompt(s,p)[0],'attack')
  step(s,{},30)
  const taken=s.events.find(e=>e.outcome==='take')
  assert.equal(taken.count,2)
  assert.match(result(taken,p.id)[1],/偷到 2 件/)
  assert.match(result(taken,q.id)[1],/被偷走 2 件/)
  assert.equal(p.stack.length,6)
  assert.equal(q.stack.length,3)
})
test('the theft warning survives a level refresh and wins over an order, a bench and a score',()=>{
  const {s,p,q}=street()
  p.stack=['fish','bun'];s.t=1.94
  s.act.order={k:'fish',end:10,done:[]}
  step(s);step(s,{p1:{fire:true}})
  const wire=snapshot(s),self=wire.players[0]
  assert.ok(wire.level);assert.deepEqual(wire.events,[])
  assert.equal(self.snatcher,q.id)
  assert.equal(response(wire,self)[0],'dash')
  assert.equal(ticket(wire,self).kind,'ready')
  for(const touch of [false,true]){
    const cue=prompt(wire,self,{touch,feedback:{until:9,line:['win','旧消息']},bench:true})
    assert.equal(cue[0],'alarm');assert.equal(cue[2],touch?'护货':'右键');assert.ok(cue[4]>.98)
  }
  step(s,{},29)
  assert.ok(p.snatcher)
  step(s,{p0:{dash:true}})
  assert.equal(p.dash,0);assert.equal(p.guarding,true);assert.equal(p.stack.length,2)
  assert.equal(p.snatcher,undefined);assert.equal(p.tugEnd,undefined)
  assert.ok(q.tumble>0)
  assert.match(result(s.events.find(e=>e.outcome==='block'),p.id)[1],/护住/)
})
test('a third runner cannot hijack an active theft or force an unintended target switch',()=>{
  const {s,p,q,r}=street()
  p.stack=['duck','duck'];q.stack=['bun','fish']
  step(s);assert.equal(p.canGrab,q.id)
  r.x=-2;r.stack=['orange','fish']
  step(s);assert.equal(p.canGrab,q.id)
  step(s,fire);assert.equal(q.snatcher,p.id)
  assert.equal(r.canGrab,undefined)
  q.stack.pop()
  step(s);assert.equal(q.snatcher,undefined);assert.equal(q.stack.length,1)
  assert.equal(p.stack.length,2)
})
test('an order counts down in public, pays once per runner and expires before delivery on the deadline',()=>{
  const {s,p,q,r}=street()
  s.t=9;s._.api.item('duck',4,0,0)
  step(s)
  const wire=snapshot(s),order=wire.act.order
  assert.equal(order.end-wire.t,RULE.orderTime)
  assert.equal(ticket(wire,p).time,'17秒')
  assert.match(ticket(wire,p).text,new RegExp(GOODS[order.k]))
  assert.equal(destination(s,p,s.level).key,'order')
  const deliver=p=>{p.stack=[order.k];p.x=p._.home.x;p.z=p._.home.z;step(s)}
  deliver(q)
  assert.equal(q.score,21);assert.equal(ticket(s,q),undefined)
  assert.match(ticket(s,p).detail,/10/)
  deliver(q);assert.equal(q.score,22)
  deliver(p);assert.equal(p.score,11)
  s.t=s.act.order.end-1/30
  deliver(r)
  assert.equal(r.score,1);assert.equal(s.act.order,null)
  assert.equal(ticket(s,r),undefined)
})
test('a real prize has a marker, a removed prize has none, the truck takes precedence',()=>{
  const {s,p}=street()
  s.t=16;step(s)
  assert.equal(special(s,p).title,'事件')
  assert.equal(destination(s,p,s.level).key,'envelope')
  s.items=[]
  assert.equal(special(s,p),undefined)
  s.act.pig={x:2,y:0,z:2}
  assert.equal(destination(s,p,s.level).key,'pig')
  p.stack=['fish']
  assert.equal(destination(s,p,s.level).key,'home')
  s.act.tri={x:-9,v:12}
  assert.equal(destination(s,p,s.level).key,'stop')
  assert.equal(ticket(s,p),undefined)
  assert.match(special(s,p).text,/候车/)
  assert.match(prompt(s,p).join(''),/车头/)
  s.act.tri={x:0,v:0}
  assert.equal(destination(s,p,s.level).key,'ride')
  p.y=.88
  assert.equal(destination(s,p,s.level),undefined)
  assert.match(special(s,p).text,/留在车上/)
})
test('tool taps survive room sampling, never steal held fire, and put a bench down without a slam',()=>{
  const {s,p}=street(),b=s.act.benches[0]
  Object.assign(b,{x:p.x,z:p.z})
  step(s,fire,5)
  assert.equal(nearbyBench(s,p),b);assert.equal(p.bench,0)
  const room={game:s,tick:0,inputs:{}}
  receiveInput(room,p.id,{deploy:1,fire:true});receiveInput(room,p.id,{fire:true})
  step(s,room.inputs);consumeInputs(room)
  assert.equal(room.inputs.p0.deploy,0)
  step(s,room.inputs,24)
  assert.equal(p.bench,1);assert.equal(p.heave,undefined)
  step(s);step(s,tool)
  assert.equal(p.bench,0);assert.equal(b.s,0)
  assert.ok(!s.events.some(e=>e.type==='thud'))
})
test('the highlighted landing matches the actual area, with time to step clear',()=>{
  const {s,p,q}=street(),b=s.act.benches[0]
  Object.assign(b,{x:p.x,z:p.z})
  step(s,tool)
  const aim={...p.aim}
  step(s,fire)
  assert.equal(benchThreat(s,q),p.heave)
  assert.equal(prompt(s,q)[0],'alarm')
  assert.deepEqual([p.heave.x,p.heave.z],[aim.x,aim.z])
  step(s,{p1:{y:1}},Math.ceil(30*RULE.windup))
  assert.equal(q.tumble,0);assert.equal(b.s,1)
  assert.deepEqual([b.x,b.z],[aim.x,aim.z])
  assert.equal(s.events.find(e=>e.type==='thud').hit,0)
})
test('unrelated notices, rank changes, steals and slams never take over the local cue',()=>{
  for(const type of ['notice','slam','score','pick','tug','deliver','thud','spill'])
    assert.equal(result({type,pid:'p1',by:'p2',outcome:'take'},'p0'),undefined)
})
