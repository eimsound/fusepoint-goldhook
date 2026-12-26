import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,snapshot,step} from '../dist/js/sim.js'
import {Hud,controls} from '../dist/js/classic/hud.js'
import {classicEvent,drumMask,instrument} from '../dist/js/classic/status.js'
import {FESTIVAL,canCut,inspectReady,jumpThreat,playSeconds,REVEAL_TIME} from '../dist/js/classic/rules.js'
import {fieldCues} from '../dist/js/classic/guidance.js'
import Zone from '../dist/js/classic/zone.js'
import {mx,mz} from '../dist/js/classic/actors.js'

function live(mode,n=2){
  const seats=Array.from({length:n},(_,i)=>({id:'p'+i,skin:i,name:'队员'+i,bot:false}))
  const s=createGame(seats,{seed:307,modes:[mode]})
  for(let i=0;i<200&&s.phase==='intro';i++)step(s)
  assert.equal(s.phase,'play')
  return s
}
function run(s,n,k={}){for(let i=0;i<n;i++)step(s,k)}
const place=(p,x,y)=>Object.assign(p,{x,y,vx:0,vy:0})

test('the seven intros, desktop and touch layouts keep the right actions without briefing or permanent strips',t=>{
  const el=()=>({classList:{toggle(){}},dataset:{},innerHTML:''})
  const dom={phase:el(),hud:el(),mobile:el()}
  const old=globalThis.document
  globalThis.document={getElementById:id=>dom[id]}
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document})
  const hud=Object.create(Hud.prototype)
  for(const mode of Object.keys(FESTIVAL)){
    const s=live(mode,6),p=s.players[0]
    hud.intro(s,p)
    assert.match(dom.phase.innerHTML,/id="count"/)
    assert.doesNotMatch(dom.phase.innerHTML,/<p>|<small>|左键|右键|摇杆|WASD|第 .* 局/)
    if(mode==='boss')assert.match(dom.phase.innerHTML,s.spy===p.id?/内鬼/:/好人/)
    hud.play(s,p,false)
    assert.match(dom.hud.innerHTML,/id="kFire" hidden/)
    assert.match(dom.hud.innerHTML,/id="kDash" hidden/)
    for(const control of ['pause','scores','lens'])assert.ok(dom.hud.innerHTML.includes('data-act="'+control+'"'))
    assert.doesNotMatch(dom.hud.innerHTML,/id="hint"|pCards|pPlace|左键|右键|待机|排名保密|class="signal"/)
    assert.equal(dom.hud.innerHTML.includes('id="pBar"'),mode==='boss')
    assert.equal(instrument(s,p),'')
    hud.play(s,p,true);hud.pads(s,p)
    assert.doesNotMatch(dom.hud.innerHTML,/pKeys/)
    for(const action of ['move','fire','dash'])assert.ok(dom.mobile.innerHTML.includes('data-pad="'+action+'"'))
  }
})

test('loot resolves magnet contests once per packet independent of seat order and avoids false steal cues',()=>{
  for(const reverse of [false,true]){
    const s=live('loot'),[a,b]=s.players
    place(a,200,160);place(b,460,160);s.items=[]
    if(reverse)s.players.reverse()
    const near=s._.api.item(310,160,'coin'),tie=s._.api.item(330,160,'coin')
    step(s,{p0:{fire:true},p1:{fire:true}})
    assert.equal(near.x,292);assert.equal(tie.x,330)
    place(b,300,160);b.bag=5
    assert.equal(controls(s,a)[1].ready,false)
    b.magnet=0;b.shield=true
    assert.equal(controls(s,a)[1].ready,false)
    b.shield=false
    assert.equal(controls(s,a)[1].ready,true)
  }
})

test('a blocked bomb return does not consume a parry, a late tap resists the next actual pass',()=>{
  const s=live('bomb',3),p=s.players.find(q=>q.id===s.holder),[q,r]=s.players.filter(v=>v!==p)
  place(p,270,360);place(q,390,360);place(r,510,360)
  run(s,12)
  step(s,{[p.id]:{fire:true}})
  assert.equal(s.holder,q.id)
  step(s,{[p.id]:{dash:true},[r.id]:{dash:true}})
  assert.equal(p.dashCd,0);assert.equal(r.dashCd,0)
  assert.equal(controls(s,p)[1].name,'')
  run(s,18);r.dashCd=.12
  step(s,{[r.id]:{dash:true}})
  assert.equal(r.parry,0)
  run(s,2)
  step(s,{[q.id]:{fire:true}})
  assert.equal(s.holder,q.id)
  const success=s.events.find(e=>e.parried)
  assert.equal(classicEvent(s,r,success).id,'parry')
  assert.equal(classicEvent(s,r,{type:'shield',pid:r.id}),undefined)
})

test('a solo stop has a protected first touch and never advertises a team steal',()=>{
  const s=live('ball'),[p,q]=s.players
  place(p,543,360);place(q,660,360);s.ball.last=q.id;s.ball.vx=-720
  assert.equal(canCut(s,p),false)
  assert.equal(controls(s,p)[1].name,'停球')
  step(s,{p0:{dash:true}})
  assert.equal(s.ball.last,p.id);assert.ok(s.ball.trapUntil>s.t)
  step(s,{p1:{dash:true}})
  assert.equal(s.ball.last,p.id);assert.equal(q.dashCd,0)
  assert.equal(controls(s,q)[1].ready,false)
  assert.equal(instrument(s,p),'护球')
  run(s,16)
  assert.equal(instrument(s,p),'')
})

test('only the receiving player gets the incoming pass line, aimed at their feet',()=>{
  const s=live('ball',4),p=s.players[0]
  place(p,180,370);s.ball.passTo=p.id
  const here={x:mx(p.x),z:mz(p.y)},arrows=[]
  const actors={pos:()=>here},arena={cues:{disc(){},arrow:(a,b)=>arrows.push([a,b])}}
  fieldCues(actors,s,p,arena)
  assert.deepEqual(arrows,[[{x:mx(s.ball.x),z:mz(s.ball.y)},here]])
  s.ball.passTo=s.players[1].id;arrows.length=0
  fieldCues(actors,s,p,arena)
  assert.notEqual(arrows[0][1],here)
})

test('co-op cleanse and its preview choose the first dangerous circle over a nearer one',()=>{
  const s=live('boss'),[p]=s.players
  place(p,180,140)
  const circle=(x,time)=>({type:'warning',x,y:140,r:100,time,duration:1})
  const early=circle(263,.01),late=circle(181,.8)
  s.zones.push(late,early)
  assert.equal(inspectReady(s,p),early)
  step(s,{p0:{dash:true}})
  assert.ok(!s.zones.includes(early)&&s.zones.includes(late))
  assert.equal(p.stun,0);assert.equal(p.score,2)
  const group=live('boss',6),crew=group.players.find(q=>q.id!==group.spy)
  group.players.forEach((q,i)=>place(q,650+i*20,180))
  assert.equal(inspectReady(group,crew),undefined)
  assert.equal(inspectReady(group,group.players.find(q=>q.id===group.spy)),undefined)
})

test('a buffered rally heals the existing squad once and cannot replace a lost one',()=>{
  for(const lost of [false,true]){
    const s=live('zone'),p=s.players[0]
    step(s,{p0:{fire:true}});step(s)
    const unit=s.squads.find(q=>q.owner===p.id)
    unit.hp=3;p.fireCd=.12
    step(s,{p0:{fire:true}})
    assert.equal(unit.hp,3)
    if(lost)unit.hp=0
    run(s,6,{p0:{fire:true}})
    if(lost)assert.equal(s.squads.length,0)
    else{assert.equal(unit.hp,5);assert.equal(s.squads[0],unit);assert.ok(p.fireCd>1)}
  }
})

test('a gate refresh honours a jump against a ribbon on the same tick, then prevents a double warning',()=>{
  const s=live('race'),[p,q]=s.players
  const gate=s.zones[0]
  place(p,gate.x,gate.y);place(q,600,360);p.dashCd=.64
  const ribbon={type:'ribbon',owner:q.id,x:p.x,y:p.y,r:48,start:-.4}
  s.zones.push(ribbon)
  step(s,{p0:{dash:true}})
  assert.equal(p.next,2);assert.ok(p.hop>0&&p.tailwind>0&&!p.snag)
  run(s,20)
  s.zones.push({...ribbon,start:s.t-.3})
  assert.equal(jumpThreat(s,p),undefined)
  const burst={type:'warning',x:p.x+153,y:p.y,r:100,time:.4}
  s.zones.push(burst);p.vx=240
  assert.equal(jumpThreat(s,p),burst)
  p.vx=-240
  assert.equal(jumpThreat(s,p),undefined)
})

test('a gold chord may close over the last sample, without granting a fresh late hit or stale cue',()=>{
  for(const split of [true,false]){
    const s=live('rhythm'),[p,q]=s.players
    place(p,600,360);place(q,100,100);s.beat.note=3
    run(s,65)
    step(s,{p0:{fire:split}})
    if(split){
      const hit=s.events.find(e=>e.type==='judge')
      assert.equal(drumMask(s,{n:hit.beat,text:hit.text}),2)
      assert.equal(controls(s,p,undefined,{n:hit.beat,text:hit.text})[0].cue,false)
    }
    step(s,{p0:{fire:!split,dash:true}})
    assert.equal(p.score,split?5:2)
    assert.equal(drumMask(s,{n:1,text:'补蓝鼓'}),s.beat.note)
    assert.equal(s.beat.n,2)
  }
})

test('ballots keep both private samples at the correct seats and retain focus through confirmation',t=>{
  const s=live('boss',6),p=s.players.find(q=>q.id!==s.spy)
  s.left=9;step(s)
  const v=snapshot(s,p.id),me=v.players.find(q=>q.id===p.id)
  assert.equal(v.spy,null)
  assert.equal(playSeconds(v),Math.ceil(v.left-REVEAL_TIME))
  assert.ok(controls(v,me).every(q=>!q.name))
  const [a,b,c]=v.players.filter(q=>q!==me)
  a.name='<标记>'
  v.samples=[[me.id,a.id,b.id],[a.id,c.id]]
  const buttons=[a,b,c].map(q=>({dataset:{act:'vote:'+q.id},classList:{toggle(){}},setAttribute(key,x){this[key]=x}}))
  let writes=0
  const el={classList:{add(){}},querySelectorAll:()=>buttons,set innerHTML(value){writes++;this.content=value}}
  const old=globalThis.document
  globalThis.document={getElementById:()=>el}
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document})
  const hud=Object.assign(Object.create(Hud.prototype),{voteKey:null})
  hud.vote(v,me)
  assert.equal(writes,1);assert.doesNotMatch(el.content,/<标记>|点名字|年兽逃走|pSample/)
  const tiles=el.content.split('</button>')
  assert.match(tiles[0],/&lt;标记&gt;/)
  assert.match(tiles[0],/data-sample="1".*data-sample="2"/)
  assert.doesNotMatch(tiles[1],/data-sample="2"/)
  assert.doesNotMatch(tiles[2],/data-sample="1"/)
  me.vote=b.id;hud.vote(v,me)
  assert.equal(writes,1);assert.equal(buttons[1]['aria-pressed'],'true')
  me.vote=c.id;hud.vote(v,me)
  assert.equal(writes,1);assert.equal(buttons[1]['aria-pressed'],'false')
  assert.equal(buttons[2]['aria-pressed'],'true')
  s.left=REVEAL_TIME+.01;step(s)
  const end=snapshot(s,p.id)
  assert.ok(end.reveal);assert.equal(playSeconds({...end,voteTime:true}),0)
  hud.vote(end,me);assert.equal(writes,2);assert.match(el.content,/抓获|逃脱/)
})

test('home towers are quiet until threatened, then lead the edge markers with their remaining window',()=>{
  const s=live('zone'),p=s.players[0],home=s.zones.find(z=>z.team===p.team)
  const targets=()=>Zone.prototype.targets(s,p)
  assert.equal(targets().length,2)
  home.raider='p1';home.trigger=s.t+.63
  const [mark]=targets()
  assert.equal(mark.hot,true);assert.equal(mark.label,'!')
  assert.equal(mark.x,mx(home.x));assert.equal(mark.z,mz(home.y))
  assert.equal(mark.progress,.6)
})

test('a late judgement cannot light a hand on another pad or reopen an old moment',()=>{
  const s=live('rhythm'),[p]=s.players
  const hud=Object.create(Hud.prototype)
  hud.event({type:'judge',beat:1,text:'补蓝鼓',pid:p.id,t:1.94},s,p)
  assert.equal(drumMask(s,hud.feedback),2)
  s.beat.n++;s.beat.note=1
  hud.event({type:'judge',beat:1,text:'补红鼓',pid:p.id,t:2.13},s,p)
  assert.equal(hud.feedback.text,'补蓝鼓')
  assert.equal(drumMask(s,hud.feedback),1)
  hud.event({type:'judge',beat:2,text:'完美',pid:'p1',t:3.96},s,p)
  assert.equal(drumMask(s,hud.feedback),1)
})
