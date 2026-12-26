import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,snapshot,step} from '../dist/js/sim.js'
import {ClassicBattle,defaultWide} from '../dist/js/classic/battle.js'
import {handTarget,inspectTarget,jumpThreat,passTarget,strikePoint,stolen,deposit} from '../dist/js/classic/rules.js'
import {fixedInput,ORIENT} from '../dist/js/feast/controls.js'
import {guidance,routeCue} from '../dist/js/feast/hud/guidance.js'
import {labels} from '../dist/js/feast/actions.js'
import {STOVES} from '../dist/js/feast/acts/dumpling.js'
import {SEATS} from '../dist/js/feast/acts/dance-night.js'
import {DIR} from '../dist/js/feast/acts/dance.js'
import {buildCourse} from '../dist/js/feast/acts/rush.js'

function live(mode,n=4){
  const group=Array.from({length:n},(_,i)=>({name:'玩家'+i,id:'p'+i,skin:i,bot:false}))
  const feast=['dumpling','rush','dance','nian'].includes(mode)
  const s=createGame(group,{seed:117,modes:[feast?'feast':mode],acts:[mode]})
  for(let i=0;i<600&&s.phase!=='play';i++)step(s,{})
  assert.equal(s.phase,'play')
  return s
}
function ticks(s,n,k={}){for(let i=0;i<n;i++)step(s,k)}
function xy(p,x,y){Object.assign(p,{x,y,vx:0,vy:0})}

test('the large pitch and tower overview give way to a player camera on GO',()=>{
  for(const id of ['ball','zone']){
    assert.equal(defaultWide(id,1366,768,'intro'),true)
    assert.equal(defaultWide(id,1366,768,'play'),false)
    for(const [w,h] of [[390,844],[844,390]])assert.equal(defaultWide(id,w,h,'intro'),false)
  }
  for(const id of ['race','rhythm','boss','loot','bomb'])assert.equal(defaultWide(id,1366,768),false)
})

test('loot preview, shield and transfer select the same loaded pocket even beside an empty one',()=>{
  const s=live('loot',3),[p,a,b]=s.players
  xy(p,240,200);xy(a,320,200);xy(b,240,305)
  s.items=[];a.bag=0;b.bag=9
  assert.equal(handTarget(s,p,1,0),b)
  step(s,{p0:{dash:true,ax:1}})
  assert.equal(p.bag,stolen(9))
  assert.ok(s.events.find(e=>e.pid===p.id&&e.from===b.id))
  assert.equal(deposit(5),13);assert.equal(deposit(10),26)
})

test('bomb accepts a late tap once, never sends to the previous carrier and keeps burning',()=>{
  const s=live('bomb',3),p=s.players.find(q=>q.id===s.holder),[a,b]=s.players.filter(q=>q!==p)
  xy(p,450,290);xy(a,580,290);xy(b,580,411)
  const fuse=s.fuse
  ticks(s,8);step(s,{[p.id]:{fire:true,ax:1}})
  assert.equal(s.holder,p.id)
  ticks(s,3);assert.equal(s.holder,a.id)
  assert.equal(handTarget(s,a,-1,0),b)
  ticks(s,21,{[a.id]:{fire:true,ax:-1}})
  assert.equal(s.holder,a.id)
  assert.ok(s.fuse<fuse)
})

test('a keeper can hold maximum power and change direction before releasing once',()=>{
  const s=live('ball',2),[p,q]=s.players
  xy(p,547,360);xy(q,965,80)
  ticks(s,39,{p0:{fire:true,ax:1}})
  assert.equal(p.charge,1);assert.equal(s.ball.vx,0)
  step(s,{p0:{ay:-1}})
  assert.equal(p.charge,0);assert.ok(s.ball.vy< -1000)
  assert.equal(s.events.filter(e=>e.type==='kick').length,1)
  const team=live('ball',6),teammate=passTarget(team,team.players[0])
  assert.equal(teammate.team,team.players[0].team)
  assert.notEqual(teammate.id,'p0')
})

test('keyboard goal assist ignores a stale mouse aim on key-up, quick touch flicks keep their bearing',t=>{
  globalThis.document={getElementById:()=>null}
  t.after(()=>{delete globalThis.document})
  const b=Object.assign(Object.create(ClassicBattle.prototype),{keys:new Set(['KeyJ']),phase:'play',state:live('ball',2),
    me:'p0',pointer:[1,1],view:{ground:()=>[200,120]},pad:{x:0,y:0},move:{x:0,y:0},yaw:ORIENT})
  const aim=()=>{const {ax,ay}=b.input();return [ax,ay]}
  assert.deepEqual(aim(),[0,0])
  b.keys.clear();assert.deepEqual(aim(),[0,0])
  b.touchMode=true;b.releaseAim=[0,1];b.tapFire=true
  assert.deepEqual(aim(),[0,1]);b.spent()
  assert.deepEqual(aim(),[0,1]);assert.deepEqual(aim(),[0,0])
})

test('boss landing preview uses the real radius and inspection never uses secret roles',()=>{
  const s=live('boss'),p=s.players.find(q=>q.id!==s.spy)
  xy(p,130,360)
  const at=strikePoint(p,s.boss)
  assert.equal(at.inRange,false)
  step(s,{[p.id]:{fire:true}})
  const zone=s.zones.find(z=>z.caller===p.id)
  assert.deepEqual([zone.x,zone.y],[at.x,at.y])
  const view=snapshot(s,p.id)
  assert.equal(view.spy,null)
  assert.equal(inspectTarget(view,p)?.id,inspectTarget(s,p)?.id)
  const small=live('boss',2)
  const red={type:'warning',x:small.players[0].x,y:small.players[0].y,r:88}
  small.zones.push({...red,caller:'p1'},red)
  assert.equal(inspectTarget(small,small.players[0]),red)
})

test('a tower takeover does not silently spend the deployment cooldown',()=>{
  const s=live('zone'),p=s.players[0],tower=s.zones.find(z=>z.team===1-p.team)
  xy(p,tower.x,tower.y+55)
  step(s,{p0:{dash:true}})
  assert.equal(tower.raider,p.id)
  assert.equal(p.deployCd,0)
  assert.ok(!s.squads.some(q=>q.owner===p.id))
})

test('a race jump can be buffered near readiness and the cue ignores a trailing ribbon',()=>{
  const s=live('race',2),p=s.players[0]
  xy(p,400,300);xy(s.players[1],900,300)
  const ribbon={type:'ribbon',owner:'p1',x:490,y:300,r:48,start:0}
  s.zones.push(ribbon);p.vx=230
  assert.equal(jumpThreat(s,p),ribbon)
  ribbon.x=310;assert.equal(jumpThreat(s,p),undefined)
  p.dashCd=.12
  step(s,{p0:{dash:true}});assert.equal(p.hop,0)
  ticks(s,3);assert.ok(p.hop>0)
  ticks(s,15,{p0:{x:1}});assert.ok(p.vx>0)
  ticks(s,2,{p0:{x:-1}});assert.ok(p.vx<0)
})

test('rhythm feedback is per tap, supports a split gold chord and never confirms a wrong chord',()=>{
  const s=live('rhythm',2),p=s.players[0]
  xy(p,600,360);s.beat.note=3
  const messages=()=>s.events.filter(e=>e.type==='judge').map(e=>e.text)
  step(s,{p0:{fire:true}})
  assert.deepEqual(messages(),['早了'])
  ticks(s,55);step(s,{p0:{fire:true}})
  assert.deepEqual(messages(),['补蓝鼓'])
  step(s,{p0:{dash:true}});assert.equal(messages().at(-1),'完美')
  ticks(s,11);assert.equal(p.score,5)
  const other=live('rhythm',2)
  xy(other.players[0],600,360);ticks(other,59);step(other,{p0:{fire:true,dash:true}})
  assert.deepEqual(other.events.filter(e=>e.type==='judge').map(e=>e.text),['敲错鼓'])
})

test('dumpling ladle faces the pointer while moving sideways, and the stove meter mirrors the kitchen',()=>{
  const s=live('dumpling'),p=s.players[0]
  const k=fixedInput(s,p,{x:0,y:-1,dash:true},{x:p.x+4,z:p.z})
  step(s,{p0:k})
  assert.equal(p._.dx,1);assert.equal(p._.dz,0);assert.ok(p.vz<0)
  Object.assign(p,STOVES[0],{dash:0})
  s.act.st[0]=[-1,p.team?12:-12]
  assert.equal(guidance(s,p).progress,.6)
})

test('rush follows mirrored landing lanes and sends neutral roof aim for auto throw',()=>{
  const s=live('rush'),p=s.players[0]
  const signs=new Set()
  for(let seed=1;seed<=30;seed++){
    const c=buildCourse(seed)
    Object.assign(p,{z:-42,vz:-9,ground:true})
    const q=routeCue(s,p,c)
    assert.equal(q.key,'jump')
    assert.equal(q.marker.x,c.cps[1].x)
    signs.add(Math.sign(q.marker.x))
  }
  assert.equal(signs.size,2)
  s.act.done.push(p.id)
  const k=fixedInput(s,p,{x:1,y:0,fire:true},{x:0,z:0})
  assert.equal(k.ax,0);assert.equal(k.ay,0)
})

test('dance gives only the acting viewer the judgement, night job and hold progress',()=>{
  const s=live('dance'),p=s.players[0],view=()=>snapshot(s,p.id)
  const [time,code]=view().act.moves[0]
  const k=DIR[code]?{x:DIR[code][0],y:DIR[code][1]}:{fire:code==='F',dash:code==='S',jump:code==='J'}
  while(s.t+1/30<time)step(s,{})
  step(s,{p0:k})
  assert.equal(view().act.mine.judge,'完美')
  assert.notEqual(snapshot(s,'p1').act.mine.judge,'完美')
  while(s.act.step!=='dark'&&s.t<16)step(s,{})
  const stealing=view().act.mine.role==='thief'
  assert.equal(labels(view(),p)[0],stealing?'夹菜':'查席')
  Object.assign(p,{x:SEATS[0].x,z:SEATS[0].z})
  ticks(s,10,{p0:{fire:true}})
  assert.ok(view().act.mine.progress>0)
  assert.equal(snapshot(s,'p1').act.mine.progress,0)
  ticks(s,15,{p0:{fire:true}})
  assert.equal(labels(view(),p)[0],stealing?'再夹':'已查过')
  assert.equal(view().act.mine.watch,stealing?-1:0)
})

test('nian distinguishes a stationary ram, a rescue, an in-range ghost and a vertical beast aim',()=>{
  const s=live('nian',3),a=s.act,b=s.players.find(q=>q.id===a.beast),p=s.players.find(q=>q!==b)
  ticks(s,100);Object.assign(b,{x:0,z:-14});Object.assign(p,{x:0,z:-10,stack:[]})
  const k=fixedInput(s,p,{x:0,y:0,dash:true})
  assert.equal(k.ay,-1);assert.equal(k.ax,0)
  a.lamps=[{x:0,z:-10,k:.45}]
  assert.equal(guidance(s,p).progress,.45)
  p.down=true;assert.equal(guidance(s,p).key,'fire')
  const aim=fixedInput(s,b,{x:0,y:0,fire:true},{x:0,z:0})
  assert.equal(aim.ay,1);assert.ok(Number.isFinite(aim.ax))
})

test('a stationary first touch never toe-pokes the ball before the charge begins',()=>{
  const s=live('ball',2),[p,q]=s.players
  xy(p,545,360);xy(q,1050,100)
  ticks(s,8)
  assert.equal(s.ball.x,600);assert.equal(s.ball.vx,0)
  ticks(s,28,{p0:{fire:true,ax:-1}});step(s,{})
  assert.ok(s.ball.vx< -1000)
  assert.equal(s.events.filter(e=>e.type==='kick').length,1)
  const running=live('ball',2)
  xy(running.players[0],545,360);xy(running.players[1],950,360)
  step(running,{p0:{x:1}})
  assert.ok(running.ball.vx>300)
})

test('one dance vote cannot pass through the first suspect, a later dash can change it',()=>{
  const s=live('dance',5),[p,q,r]=s.players
  while(s.act.step!=='dark'&&s.t<12)step(s,{})
  const thief=s.players.find(v=>snapshot(s,v.id).act.mine.role==='thief')
  Object.assign(thief,{x:SEATS[2].x,z:SEATS[2].z})
  ticks(s,25,{[thief.id]:{fire:true}})
  while(s.act.step!=='vote'&&s.t<40)step(s,{})
  assert.equal(s.act.step,'vote')
  const lineUp=()=>s.players.forEach((v,i)=>Object.assign(v,{x:i*1.4-3,z:0,y:0,inv:0,dashCd:0,tumble:0,ground:true,vx:0,vy:0,vz:0}))
  lineUp();step(s,{p0:{dash:true,ax:1}});ticks(s,9)
  assert.equal(snapshot(s,p.id).act.mine.vote,q.id)
  lineUp();[q.x,r.x]=[r.x,q.x]
  step(s,{p0:{dash:true,ax:1}})
  assert.equal(snapshot(s,p.id).act.mine.vote,r.id)
})
