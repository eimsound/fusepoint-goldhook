import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EFFECTS,ORE,RAIL,start,tick,end,hint,summary} from '../dist/js/mine.js'
import {RUNES,CHANGE} from '../dist/js/runes.js'

function setup(augments=[],count=1,seed=72){
  const players=Array.from({length:count},(_,i)=>({id:'p'+i,name:'车手'+i,skin:i,bot:false,score:0,augments:i?[]:augments}))
  const s={mode:'mine',players,stage:1,half:1,round:1,t:0,left:22,difficulty:'normal',phase:'play',events:[]}
  const api={
    rng:()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),
    fx:(type,x,y,p,text)=>{const e={type,x,y,pid:p.id,text};s.events.push(e);return e},event:()=>{},
    score:(p,n)=>{p.score+=n}
  }
  const frame=(n=1,input={})=>{
    while(n--){s.t+=1/30;s.left-=1/30;tick(s,api,input,1/30)}
  }
  start(s,api)
  s.mine.ores=[];s.mine.count=0
  return {s,api,frame,p:players[0],q:players[1]}
}
const ore=(k,x,y,id=1)=>({id,k,x,y,r:ORE[k].r})
const out=(x,y,extra={})=>({id:4,x,y,ux:0,uy:1,mode:'cast',cargo:null,ratio:1,d:y-RAIL,...extra})
const held=(x,y,k)=>out(x,y,{mode:'reel',cargo:ore(k,x,y),secure:0,value:ORE[k].value})
function hit(g,kind='ruby',y=340){
  const {s,p,frame}=g
  p.hooks=[out(p.x,y-42)];s.mine.ores.push(ore(kind,p.x,y))
  frame();assert.equal(p.hooks[0].cargo?.k,kind)
}
test('All 33 eligible augments come from the shared rune set, with no extra keys',()=>{
  assert.deepEqual(Object.keys(EFFECTS).sort(),Object.keys(RUNES).filter(k=>!(k in CHANGE)).sort())
  assert.equal(Object.keys(EFFECTS).length,33)
})
test('Cart speed boosts, steady delivery even moving faster than a heavy load, and hit loss',()=>{
  const g=setup(['home','leg']);const {p,s,frame}=g
  frame(1,{p0:{x:1}});assert.equal(p.vx,700)
  hit(g,'rock')
  assert.match(hint(s,p),/召回/)
  frame(60,{p0:{x:1}});assert.equal(p.x,1135)
  assert.equal(p.hooks.length,0);assert.equal(p.score,2);assert.equal(p.hauled,0)
  p.hooks=[out(p.x,RAIL+3,{mode:'reel'})];frame()
  frame(1,{p0:{x:-1}});assert.equal(p.vx,-350)
  frame(184,{p0:{x:1}});assert.equal(p.vx,700)
})
test('Recall speed, cooldown, and delayed seismic path reward are distinct',()=>{
  const {p,s,frame}=setup(['earth','agile','shadow'])
  p.hooks=[held(500,400,'gold')]
  s.mine.ores.push(ore('crown',550,280))
  frame(1,{p0:{dash:true}})
  assert.equal(p.score,0);assert.equal(p.hooks.length,0);assert.ok(p.dashCd<1)
  frame(1,{p0:{x:1}});assert.ok(p.vx>490)
  frame(19);assert.equal(p.score,0)
  frame(3);assert.equal(p.score,18)
  frame(70);assert.equal(p.dashCd,0)
  assert.ok(s.events.some(e=>e.type==='boom'))
})
test('A contested treasure changes hands once but never chains through three owners',()=>{
  const {p,q,s,frame}=setup([],2)
  q.hooks=[held(600,412,'crown')]
  p.hooks=[out(601,389)]
  frame();assert.equal(p.snatches,1);assert.equal(q.hooks[0].cargo,null)
  assert.equal(p.hooks[0].cargo.k,'crown')
  q.hooks=[out(602,390)];p.hooks[0].secure=0
  frame();assert.equal(q.snatches,0)
  frame(75);assert.equal(p.hauled,1);assert.equal(p.score,29)
  assert.match(summary(s,p),/截胡 1/)
})
test('Power, giant, range and long-shot effects scale actual returned value',()=>{
  const g=setup(['power','giant','scope','scope2','far','sniper'])
  assert.equal(g.p.reach,685)
  g.p.fireCd=1.5;hit(g,'crown',605)
  assert.ok(g.p.fireCd<.35)
  assert.equal(g.p.hooks[0].secure,.27)
  assert.ok(g.p.hooks[0].value>49)
  g.frame(100);assert.ok(g.p.score>49)
})
test('Point-blank critical and stacking interactions include bracelet, glove, tempo, double and oil',()=>{
  const g=setup(['bracelet','crit','glove','tempo','double','oil'])
  hit(g,'ruby');assert.ok(g.p.hooks[0].value>43)
  g.frame();assert.ok(g.p.speed>1)
  g.frame(62);assert.equal(g.p.score,Math.round(19*2.3)+16)
  assert.ok(g.s.events.some(e=>e.type==='critical'))
})
test('Chain lightning, inferno and magic missiles have visible hits on separate timers',()=>{
  const g=setup(['hex','inferno','magic'])
  g.s.mine.ores.push({...ore('koi',690,350,2),base:350,dir:1})
  hit(g)
  assert.ok(g.s.mine.ores[0].slow>1)
  assert.ok(g.p.score>30)
  hit(g)
  for(const [key,n] of [['lightning',1],['inferno',1],['missiles',2]])assert.equal(g.s.events.filter(e=>e.type===key).length,n)
})
test('Both haste sources scale with takedowns, Q haste only affects cast, punch refunds both skills',()=>{
  const g=setup(['bread','haste','infinite','punch'])
  const {p,frame}=g
  assert.equal(p.fireMax,1.5/3.2);assert.equal(p.dashMax,2.6/2.2)
  const base=p.fireMax
  p.fireCd=.5;p.dashCd=2;hit(g);assert.equal(p.fireCd,0);assert.ok(p.dashCd<.8)
  frame(30);assert.ok(p.fireMax<base)
})
test('Volley, typhoon, twin, triple and mission progression stack without replacing the original hook',()=>{
  const g=setup(['light','typhoon','twin','triple','multi'])
  const {p,frame}=g
  p.casts=3
  frame(1,{p0:{fire:true}})
  assert.equal(p.hooks.length,9)
  assert.ok(p.speed>1);assert.equal(p.hooks.filter(h=>h.ratio===1).length,1)
  for(let i=0;i<4;i++)hit(g)
  assert.equal(p.missions,1)
  p.hooks=[];p.fireCd=0
  frame(1,{p0:{fire:true}});assert.equal(p.hooks.length,6)
})
test('Rapid attacks and attacks after casting or landing ore boost cadence and movement',()=>{
  const g=setup(['beat','swift','excite','dance'])
  const {p,frame}=g
  frame();assert.equal(p.speed,1.6)
  p.casts=1;frame(1,{p0:{fire:true}});assert.equal(p.hooks[0].boost,true)
  hit(g);frame(19,{p0:{x:1}})
  assert.ok(p.speed>2);assert.ok(p.vx>420)
})
test('Four stages retain scores and haul count across side switches, even for ten bots at each difficulty',()=>{
  for(const difficulty of ['easy','normal','hard']){
    const {s,api,frame}=setup([],10)
    const cards=Object.keys(EFFECTS)
    s.difficulty=difficulty
    for(const stage of [1,2,3,4]){
      s.stage=stage;s.half=(stage-1)%2+1;s.t=0;s.left=22
      s.players.forEach((p,i)=>{p.bot=true;p.augments=Array.from({length:stage},(_,j)=>cards[(i+8*j)%cards.length])})
      const old=s.players.map(p=>[p.score,p.hauled])
      start(s,api)
      assert.deepEqual(s.players.map(p=>[p.score,p.hauled]),old)
      for(let i=0;i<660;i++){
        frame()
        for(const p of s.players){
          assert.ok(Number.isInteger(p.score)&&p.score>=0)
          for(const h of p.hooks)assert.ok(Number.isFinite(h.x)&&Number.isFinite(h.y))
        }
      }
      end(s,api);assert.ok(s.players.every(p=>p.hauled>0&&p.score>0))
    }
  }
})
