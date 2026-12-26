import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EFFECTS,ORE,RAIL,start,tick,end,hint,summary,appraisal} from '../dist/js/mine.js'
import {RUNES,CHANGE} from '../dist/js/runes.js'
import {readFileSync,readdirSync} from 'node:fs'
import {S,DIST,REST,wx,wy,seat,frame as framing,clawSize,hookPoint} from '../dist/js/mine3d/space.js'
import {Watch} from '../dist/js/mine3d/watch.js'

function setup(augments=[],count=1,seed=72){
  const players=Array.from({length:count},(_,i)=>({id:'p'+i,name:'车手'+i,skin:i,bot:false,score:0,augments:i?[]:augments}))
  const s={mode:'mine',players,stage:1,half:1,round:1,t:0,left:45,difficulty:'normal',phase:'play',events:[]}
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
  frame(184,{p0:{x:1}});assert.equal(p.vx,0)
  frame(1,{p0:{x:-1}});assert.equal(p.vx,-700)
})
test('Recall speed, cooldown, and delayed seismic path reward are distinct',()=>{
  const {p,s,frame}=setup(['earth','agile','shadow'])
  p.hooks=[held(500,400,'gold')]
  s.mine.ores.push(ore('crown',550,280))
  frame(1,{p0:{dash:true}})
  assert.equal(p.score,0);assert.equal(p.hooks.length,0);assert.ok(p.dashCd<1)
  frame(1,{p0:{x:1}});assert.ok(p.vx>490)
  frame(19);assert.equal(p.score,0)
  frame(3);assert.equal(p.score,24)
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
test('a green pull locks contested cargo before the other hook lands, in either turn order',()=>{
  for(const rotate of [false,true]){
    const {p,q,frame}=setup([],2)
    if(rotate)frame()
    q.x=600
    q.hooks=[{...held(600,412,'crown'),haul:490}]
    p.hooks=[out(601,389)]
    frame(1,{p1:{fire:true}})
    assert.ok(q.hooks[0].pull>0)
    assert.equal(p.snatches,0)
    assert.equal(q.hooks[0].cargo.k,'crown')
    frame(60)
    assert.equal(q.hauled,1)
  }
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
  assert.ok(g.p.score>20)
  assert.deepEqual(g.p.perkState,{hex:30,inferno:30})
  hit(g)
  for(const [key,n] of [['lightning',1],['inferno',1],['missiles',2]])assert.equal(g.s.events.filter(e=>e.type===key).length,n)
  g.frame(29)
  assert.deepEqual(g.p.perkState,{hex:20,inferno:20})
})
test('shop equipment changes the actual lock, winch, rock, ore and quick-pull outcomes',()=>{
  const g=setup(),{s,p,frame}=g
  p.gear=['hammer','lens','guard']
  s.mine.ores=[ore('rock',p.x,380)]
  assert.deepEqual(appraisal(p,{ore:s.mine.ores[0],d:210}),{k:'ruby',value:27})
  p.hooks=[out(p.x,338)]
  frame()
  assert.equal(p.hooks[0].cargo.k,'ruby')
  assert.equal(p.hooks[0].secure,.7)
  frame(60);assert.equal(p.score,27)
  p.gear=['gold','tempo'];p.streak=0
  assert.match(hint(s,p),/快收 \+17/)
  p.hooks=[{...held(p.x,RAIL+100,'gold'),haul:200,bounty:true}]
  frame(1,{p0:{fire:true}})
  assert.equal(p.hooks[0].pull,17)
  frame(30);assert.equal(p.score,27+11+5+17)
  for(const motor of [false,true]){
    p.gear=motor?['motor']:[]
    p.hooks=[{...held(p.x,RAIL+410,'crown'),haul:410}]
    frame(3)
    assert.ok(Math.abs(RAIL+410-p.hooks[0].y-25*(motor?1.45:1))<1e-6)
  }
})
test('sight and actual main hook agree on deterministic bonuses before a critical or quick pull',()=>{
  const g=setup(['giant','power','beat','far'])
  const {p,s,frame}=g
  p.gear=['gold'];p.casts=1;p.streak=5
  const item=ore('gold',p.x,510)
  s.mine.ores=[item];p.angle=0
  const estimate=appraisal(p,{ore:item,d:item.y-RAIL-(item.r+10)*1.35})
  frame(1,{p0:{fire:true}})
  frame(80)
  assert.ok(p.score>30)
  assert.equal(p.score,estimate.value)
})
test('An empty main hook costs extra cooldown, and a near miss is cheaper',()=>{
  const miss=setup()
  miss.p.hooks=[out(miss.p.x,RAIL+3,{mode:'reel'})]
  miss.frame()
  assert.ok(miss.p.fireCd>=.9)
  assert.ok(miss.s.events.some(e=>e.text==='空钩'))
  const close=setup()
  close.s.mine.ores.push(ore('gold',close.p.x+40,RAIL+80))
  close.p.hooks=[{...out(close.p.x,RAIL+70),mode:'cast'}]
  close.frame(40)
  assert.ok(close.s.events.some(e=>e.text==='差一点'||e.text==='空钩'))
})
test('sixth-round bonus and auction echo trigger at distinct intervals and can stack',()=>{
  for(const [casts,ratios] of [[1,[1]],[2,[1,.5]],[3,[1,.55,.55]],[6,[1,.5,.55,.55]]]){
    const {p,s,frame}=setup()
    s.stage=6;p.gear=['echo'];p.casts=casts-1
    frame(1,{p0:{fire:true}})
    assert.deepEqual(p.hooks.map(h=>h.ratio),ratios)
  }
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
  frame();assert.equal(p.speed,1.45)
  p.casts=1;frame(1,{p0:{fire:true}});assert.equal(p.hooks[0].boost,true)
  hit(g);frame(19,{p0:{x:1}})
  assert.ok(p.speed>2);assert.ok(p.vx>420)
})
test('Six stages retain scores and haul count across side switches, even for ten bots at each difficulty',()=>{
  for(const difficulty of ['easy','normal','hard']){
    const {s,api,frame}=setup([],10)
    const cards=Object.keys(EFFECTS)
    s.difficulty=difficulty
    for(const stage of [1,2,3,4,5,6]){
      s.stage=stage;s.half=(stage-1)%2+1;s.t=0;s.left=45
      s.players.forEach((p,i)=>{p.bot=true;p.augments=Array.from({length:stage-1},(_,j)=>cards[(i+8*j)%cards.length])})
      const old=s.players.map(p=>[p.score,p.hauled])
      start(s,api)
      assert.deepEqual(s.players.map(p=>[p.score,p.hauled]),old)
      for(let i=0;i<1350;i++){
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
test('A drawn claw reaches exactly as far as the rules grab, with and without the giant card',()=>{
  for(const giant of [false,true])for(const kind of ['gold','ruby','rock','crown']){
    const {r}=ORE[kind],grab=(r+10)*(giant?1.35:1),half=10*clawSize(giant,r)
    assert.ok(Math.abs(r+half-grab)<1e-9)
    for(const [gap,caught] of [[-2,true],[2,false]]){
      const g=setup(giant?['giant']:[]),y=400,d=grab+gap
      g.p.hooks=[out(g.p.x+d,y,{ux:0,uy:0})];g.s.mine.ores.push(ore(kind,g.p.x,y))
      g.frame();assert.equal(!!g.p.hooks[0]?.cargo,caught,kind+' '+gap)
    }
  }
})
test('Hooks are drawn on their rule position and depth never shifts anything on screen',()=>{
  const p={x:300,angle:.4}
  assert.deepEqual(hookPoint(p,out(380,420)),{x:380,y:420})
  const rest=hookPoint(p,out(300,RAIL,{mode:'reel'}))
  assert.ok(Math.abs(Math.hypot(rest.x-p.x,rest.y-RAIL)-REST)<1e-9)
  const cam={x:2.5,y:-1},v={set(x,y,z){Object.assign(this,{x,y,z});return this}}
  for(const z of [-4,.42,2]){
    seat(v,410,350,z,cam);const k=DIST/(DIST-z)
    assert.ok(Math.abs(cam.x+(v.x-cam.x)*k-wx(410))<1e-9&&Math.abs(cam.y+(v.y-cam.y)*k-wy(350))<1e-9)
  }
  assert.equal(S*50,1)
})
test('Phones and desktops frame the rail and the deepest ore on screen',()=>{
  for(const [w,h] of [[390,844],[844,390],[1280,720],[360,640]]){
    const f=framing(w,h);assert.ok(f.y+(RAIL-90)*f.scale>=0,w+'x'+h);assert.ok(f.y+691*f.scale<=h,w+'x'+h)
  }
})
test('Catch, theft, delivery and a dropped load are each acted out once',()=>{
  const w=new Watch(),cargo=ore('gold',500,300,8),hook=(id,extra)=>({id,x:500,y:300,mode:'reel',ratio:1,cargo:null,...extra})
  const see=(a,b,dash=0)=>w.read([{id:'a',hooks:a,dashCd:dash},{id:'b',hooks:b,dashCd:0}]).map(e=>e.type+':'+e.pid+(e.by?'>'+e.by:''))
  assert.deepEqual(see([],[]),[])
  assert.deepEqual(see([hook(1)],[]),['cast:a'])
  assert.deepEqual(see([hook(1,{cargo})],[hook(2)]),['catch:a','cast:b'])
  assert.deepEqual(see([hook(1,{cargo})],[hook(2)]),[])
  assert.deepEqual(see([hook(1)],[hook(2,{cargo:{...cargo,stolen:true}})]),['stolen:a>b','catch:b'])
  assert.deepEqual(see([],[]),['empty:a','bank:b'])
  see([hook(3,{cargo})],[]);assert.deepEqual(see([],[],2),['drop:a'])
})
test('The mine draws itself: no photos, models, sounds or remote files',()=>{
  const dir=new URL('../dist/js/mine3d/',import.meta.url),files=[...readdirSync(dir).map(f=>new URL(f,dir)),new URL('../dist/js/mine-view.js',import.meta.url),new URL('../dist/js/mine.js',import.meta.url)]
  assert.ok(files.length>10)
  for(const f of files)assert.doesNotMatch(readFileSync(f,'utf8'),/\.(jpe?g|png|webp|gltf|glb|mp3|ogg|woff2?)\b|https?:|TextureLoader/,f.pathname)
})
