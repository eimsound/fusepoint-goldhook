import test from 'node:test'
import assert from 'node:assert/strict'
import {createFeast,snapshotFeast,stepFeast} from '../dist/js/feast/index.js'
import {FeastBattle} from '../dist/js/feast/battle.js'
import {PlayHud,liveActions,contextualKey,phaseClock,racePosition} from '../dist/js/feast/hud/play.js'
import {cargoValue,marketSignal,prompt,result} from '../dist/js/feast/hud/market.js'
import {RULE,worth} from '../dist/js/feast/market-rules.js'
import {guidance,routeCue} from '../dist/js/feast/hud/guidance.js'
import {actSignal} from '../dist/js/feast/hud/signals.js'
import {DISH,FLY,STOVES,WALK,ladleLoad} from '../dist/js/feast/acts/dumpling.js'
import {FINISH,HILL_GAP,buildCourse} from '../dist/js/feast/acts/rush.js'
import {routeCues} from '../dist/js/feast/views/rush/telegraphs.js'
import {SEATS} from '../dist/js/feast/acts/dance-night.js'
import {Ledger} from '../dist/js/feast/views/dance/ledger.js'
import {NIAN,spitTargets} from '../dist/js/feast/acts/nian.js'

const roster=n=>Array.from({length:n},(_,skin)=>({id:'p'+skin,name:'亲戚'+skin,skin}))
const live=(id,n=2)=>{
  const s=createFeast(roster(n),{seed:132,acts:[id]})
  stepFeast(s,{},16)
  assert.equal(s.phase,'play')
  return s
}
const place=(p,x,z)=>Object.assign(p,{x,z,y:0,vx:0,vy:0,vz:0,tumble:0,inv:0,ground:true})
const battle=me=>Object.assign(Object.create(FeastBattle.prototype),{me,esc:t=>t,portrait:()=>'',sound:{play(){}}})
const cueFor=(s,p)=>actSignal(s,p,guidance(s,p))

test('recipe choice keeps the timer and confirms the third family pip in the lock frame',t=>{
  const s=createFeast(roster(4),{seed:6,acts:['market']}),p=s.players[0],b=battle(p.id)
  p.cards=['soda','spring'];p.offers=['candy','glue','lard','ribs']
  const nodes={chosenCount:{}}
  nodes.phase={set innerHTML(html){
    this.html=html
    nodes.count={parentNode:{style:{setProperty(){}},classList:{toggle(){}}}}
  }}
  globalThis.document={getElementById:id=>nodes[id]}
  t.after(()=>{delete globalThis.document})
  b.draft(s,p)
  assert.match(nodes.phase.html,/跑得再快一成/)
  assert.equal(nodes.phase.html.match(/data-act="card:/g).length,4)
  assert.equal(nodes.count.textContent,11)
  p.choice=0
  b.draft(s,p)
  assert.equal(nodes.count.textContent,11,'locking and rebuilding in the same second keeps the clock')
  assert.equal(nodes.chosenCount.textContent,'1 / 4')
  assert.match(nodes.phase.html,/aria-pressed="true" disabled/)
  assert.equal(nodes.phase.html.match(/<u class="on">/g).length,3)
  assert.doesNotMatch(nodes.phase.html,/id="folk"|class="shelf"|<kbd>/)
})

test('all posters have one objective, the role card only names this viewer’s own accomplice',()=>{
  for(const id of ['market','dumpling','rush','dance','nian']){
    const s=createFeast(roster(8),{seed:19,acts:[id]})
    stepFeast(s,{},11)
    assert.equal(s.phase,'intro')
    for(const p of s.players){
      const v=snapshotFeast(s,p.id),html=battle(p.id).poster(v)
      assert.doesNotMatch(html,/class="ways"|class="tips"|<kbd>/)
      assert.equal(html.match(/<p>/g).length,1)
      if(id!=='dance')continue
      const mine=v.act.mine
      for(const q of s.players)assert.equal(html.includes(q.name),mine.mates.includes(q.id))
      assert.ok(html.includes(mine.role==='good'?'老实人':'偷吃鬼'))
    }
  }
})

test('market cash, capacity and theft feedback respect the local cargo and counter priority',()=>{
  const s=live('market'),[p,q]=s.players
  s.items=[];assert.equal(cargoValue(s,p),'')
  assert.equal(marketSignal(s,p,prompt(s,p)),undefined)
  p.stack=['fish','orange','bun','duck'];p.capacity=12
  assert.equal(cargoValue(s,p),'4/12 · '+worth(p.stack)+' 分')
  s.act.order={k:'fish',end:12,done:[]}
  p.snatcher=q.id;p.tugEnd=s.t+.5
  const alert=marketSignal(s,p,prompt(s,p))
  assert.equal(alert.kind,'danger');assert.equal(alert.ratio,.5)
  assert.deepEqual(result({type:'tug',outcome:'block',pid:p.id,by:q.id},p.id),['win','护住了'])
  assert.equal(result({type:'deliver',pid:q.id,v:10},p.id),undefined)
  assert.equal(result({type:'deliver',pid:p.id,v:36,bonus:20},p.id)[1],'订单 +36 分')
  s.act.tri={x:0,v:0};place(p,0,0);p.y=.88
  assert.equal(cargoValue(s,p),'到站 +'+(2*worth(p.stack)+RULE.seat))
})

test('dumpling brackets choose only the nearest three throwable soldiers used by the sweep',()=>{
  const s=live('dumpling'),p=s.players[0]
  place(p,-10,0)
  const A=s._.act,base=A.units.find(u=>u.o===0),unit=(id,d,mods={})=>({...base,id,x:p.x+d,z:p.z,k:0,st:WALK,...mods})
  A.units=[unit(1,3.5),unit(2,2.5),unit(3,2),unit(4,1.5),unit(5,.7,{st:FLY}),unit(6,1,{o:1}),unit(7,.6,{k:4}),unit(8,3.65)]
  assert.deepEqual(ladleLoad(A.units,p,0).map(u=>u.id),[4,3,2])
  stepFeast(s,{[p.id]:{dash:true,ax:1}})
  assert.deepEqual(A.units.filter(u=>u.bomb).map(u=>u.id),[2,3,4])
})

test('the kitchen indicates an active capture and warns of boiling before the pot ejects a cook',()=>{
  const s=live('dumpling'),p=s.players[0]
  Object.assign(p,STOVES[0]);s.act.st[0]=[-1,p.team?13:-13]
  assert.equal(guidance(s,p).progress,.65)
  p.boil=Math.ceil(30*DISH.boil*.75)
  assert.equal(cueFor(s,p).id,'boil')
  p.hotDish=1;p.impact=4
  assert.equal(cueFor(s,p).id,'dish')
})

test('rush position uses live order, keeps boarding order on the roof and never counts a rider twice',()=>{
  const s=live('rush',4),[p,q,r,t]=s.players
  place(p,0,-100);place(q,0,-130);place(r,0,-370);place(t,0,-88)
  s.act.done=[r.id]
  assert.deepEqual(racePosition(s,p),{rank:3,label:FINISH-100+' 米',progress:100/FINISH})
  s.act.done.push(p.id);p.z=-371
  assert.deepEqual(racePosition(s,p),{rank:2,label:'已上车',progress:1})
})

test('hill guidance paints a target on the actual elevated landing instead of the floor below',()=>{
  const s=live('rush'),p=place(s.players[0],3,-HILL_GAP.call),course=buildCourse(20)
  const calls=[],cues={arrow(){},box(){},disc(q,r,o){calls.push({q,r,o})}}
  const v={course,done:new Set(),rolls:[],view:{cues},floor(x,y,z){
    const slab=course.solids.find(q=>q.kind==='hill'&&Math.abs(q.z-z)<q.d/2)
    return slab?slab.y+slab.h:0
  }}
  routeCues(v,s,p,s.t,course.bun)
  const target=calls.find(e=>e.q.z===-HILL_GAP.land)
  assert.ok(target);assert.equal(target.q.x,p.x)
  assert.ok(Math.abs(target.o.y-.55)<.001)
  assert.ok(target.o.y>v.floor(p.x,3,-HILL_GAP.land))
})

test('a clear hill, a submerged suitcase and a lifted gate do not share a generic jump warning',()=>{
  const s=live('rush'),c=s._.act.course,p=place(s.players[0],0,-261)
  c.rollers=[]
  assert.notEqual(routeCue(s,p,c)?.key,'jump')
  const bag=c.boxes[0];place(p,bag.x,bag.z+1);bag.y=-1.3
  assert.notEqual(routeCue(s,p,c)?.key,'jump')
  bag.y=0;assert.equal(routeCue(s,p,c).key,'jump')
  const gate=c.gates[0].doors[2];place(p,gate.x,gate.z+2);gate.rise=false;gate.y=-2.1
  assert.equal(routeCue(s,p,c),undefined)
  gate.y=0;assert.equal(routeCue(s,p,c).key,'jump')
})

test('only the seated viewer sees a hold action, night timer and hidden ranking until the reveal',()=>{
  const s=live('dance',8),p=s.players[0]
  while(s.act.step!=='dark'&&s.t<20)stepFeast(s)
  assert.equal(s.act.step,'dark')
  Object.assign(p,SEATS[1])
  stepFeast(s,{[p.id]:{fire:true}})
  const v=snapshotFeast(s,p.id),m=v.act.mine
  assert.ok(m.progress>0)
  assert.match(liveActions(v,p)[1][1],/^按住/)
  assert.ok(contextualKey(v,p,'fire'))
  assert.equal(contextualKey({...v,act:{...v.act,mine:{...m,zone:-1}}},p,'fire'),false)
  assert.equal(phaseClock(v),Math.ceil(v.act.until-v.t))
  assert.equal(cueFor(v,p),undefined)
  assert.equal(snapshotFeast(s,s.players[1].id).act.mine.progress,0)
  const hud=Object.assign(new PlayHud({}),{scores:[],h:700,nodes:{rank:{},personal:{}}})
  hud.standings(v,v.players[0]);assert.equal(hud.nodes.rank.textContent,'？')
  v.act.out={guilty:false};hud.standings(v,v.players[0])
  assert.notEqual(hud.nodes.rank.textContent,'？','a reveal invalidates the cache even when the scores are unchanged')
})

test('ballot retains both nights in roster order, blocks self-votes and preserves only eligible runoff choices',t=>{
  const node=()=>({children:[],dataset:{},attrs:{},classList:{add(){}},append(...children){this.children.push(...children)},replaceChildren(){this.children=[]},setAttribute(k,v){this.attrs[k]=v}})
  globalThis.document={createElement:node};t.after(()=>{delete globalThis.document})
  const ledger=new Ledger(node(),()=>'')
  const players=roster(10),mine={vote:'p3',mates:['p7']}
  const book=[{watch:0,cases:[{near:['p3','p0','p8'],zone:0,lost:1}]},{watch:-1,cases:[{near:['p3','p6','p7'],zone:2,lost:2}]}]
  const s={players,act:{step:'vote',mine,loop:1,book}}
  ledger.update(s,'p0')
  assert.deepEqual([...ledger.buttons.keys()],players.map(q=>q.id))
  const chosen=ledger.buttons.get('p3')
  assert.equal(chosen.attrs['aria-pressed'],'true')
  assert.match(chosen.attrs['aria-description'],/第一夜左，第二夜右/)
  assert.equal(ledger.buttons.get('p0').disabled,true)
  s.act.runoff=['p3','p5'];ledger.update(s,'p0')
  assert.deepEqual([...ledger.buttons].filter(([,e])=>!e.disabled).map(([id])=>id),['p3','p5'])
  mine.vote='p5';ledger.update(s,'p0')
  assert.equal(ledger.buttons.get('p3').attrs['aria-pressed'],'false')
  assert.equal(ledger.buttons.get('p5').attrs['aria-pressed'],'true')
})

test('nian fire switches with the aim and the ground preview shares the actual projectile lead and ring limit',()=>{
  const s=live('nian'),a=s.act,b=s.players.find(v=>v.id===a.beast),p=s.players.find(v=>v!==b)
  place(b,0,0);place(p,5,0)
  assert.equal(liveActions(s,b,0)[1][1],'怒吼')
  assert.equal(liveActions(s,b,Math.PI)[1][1],'喷火')
  place(p,13,0);p.vz=2
  const predicted=spitTargets(s,b,0)
  assert.deepEqual(predicted,[{x:13,z:.9}])
  a.rage=true;a.ring=7
  const volleys=spitTargets(s,b,0)
  assert.equal(volleys.length,3)
  for(const q of volleys)assert.ok(Math.hypot(q.x-a.cx,q.z-a.cz)<=9.0001)
})

test('a committed spit keeps its label through windup and lands on the preview',()=>{
  const s=live('nian'),a=s.act,b=s.players.find(q=>q.id===a.beast),p=s.players.find(q=>q!==b)
  stepFeast(s,{},3.4)
  place(b,0,-10);place(p,13,-10);b.a=0
  const expected=spitTargets(s,b)
  stepFeast(s,{[b.id]:{fire:true,ax:1}})
  assert.equal(a.move,'spit')
  for(let i=0;i<15&&!a.lobs.length;i++){
    assert.equal(liveActions(s,b)[1][1],'喷火')
    stepFeast(s,{[b.id]:{ax:1}})
  }
  assert.deepEqual(a.lobs.map(({x,z})=>({x,z})),expected)
})

test('an intact shelter, a missed roar cone and an airborne villager suppress false danger cues',()=>{
  const s=live('nian'),a=s.act,b=s.players.find(v=>v.id===a.beast),p=s.players.find(v=>v!==b)
  Object.assign(a,{morph:1,move:'inhale',dir:0,ring:20,ringTo:20})
  place(b,0,0);place(p,5,0);b.a=0
  s.level={solids:[{id:99,x:3,z:0,w:1,d:1,h:2,kind:'pillar'}]}
  assert.equal(cueFor(s,p),undefined)
  a.worn.push(99);assert.equal(cueFor(s,p).id,'roar')
  b.a=Math.PI;assert.equal(cueFor(s,p),undefined)
  a.move='';a.waves=[{x:0,z:0,r:2,R:NIAN.wave}]
  assert.equal(cueFor(s,p).id,'wave')
  p.ground=false;assert.equal(cueFor(s,p),undefined)
})

test('a tied act score and a tied total both keep their shared position',()=>{
  const b=battle('p0'),players=roster(3).map((p,i)=>({...p,points:i===0?20:18}))
  const lastModeResult=players.map((p,i)=>({id:p.id,score:i===2?7:8,rank:i===2?3:1,gain:i===2?3:10}))
  const html=b.tally({actId:'market',players,lastModeResult,round:2,total:3,act:{}})
  assert.equal(html.match(/<strong>1<\/strong>/g).length,2)
  assert.deepEqual(b.rows.map(r=>r.newRank),[1,2,2])
})
