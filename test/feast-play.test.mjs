import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3,Vector4} from '../dist/vendor/three.js'
import {createGame,step,snapshot} from '../dist/js/sim.js'
import {settings} from '../dist/js/room.js'
import {labels,response} from '../dist/js/feast/actions.js'
import {actSignal} from '../dist/js/feast/hud/signals.js'
import {routeCue,guidance} from '../dist/js/feast/hud/guidance.js'
import {marketSignal,prompt} from '../dist/js/feast/hud/market.js'
import {RULE,EXTRA,platter,worth,tradeSlot,destination} from '../dist/js/feast/market-rules.js'
import {PLATES,STOVES,WALK} from '../dist/js/feast/acts/dumpling.js'
import Rush,{HILL_GAP,DOOR_GAP,landingFor,pivotPass,turnAt} from '../dist/js/feast/acts/rush.js'
import NianView from '../dist/js/feast/views/nian.js'
import MarketView from '../dist/js/feast/views/market.js'

const roster=(n,people=n)=>Array.from({length:n},(_,i)=>({id:'p'+i,skin:i,name:'玩家'+i,bot:i>=people}))
function start(mode,n=2,seed=123,people=n,options={}){
  const s=createGame(roster(n,people),{modes:['feast'],acts:[mode],seed,...options})
  for(let t=0;t<800&&s.phase!=='play';t++)step(s)
  assert.equal(s.phase,'play')
  return s
}
function run(s,n,keys={}){for(let t=0;t<n;t++)step(s,keys)}
const place=(p,x,z,y=0)=>Object.assign(p,{x,z,y,vx:0,vy:0,vz:0,ground:y===0,tumble:0,inv:0,dash:0,dashCd:0,fireCd:0})
function clearMarket(s){
  s.items=[];s._.act.next=Infinity
  s._.act.orders=3;s._.act.golds=1;s._.act.pigs=2
}

test('market: no free sweeps at home even with a held button, and the homebound delivery still cashes in',()=>{
  for(const n of [2,6,10])for(const seed of [10,51,494]){
    const s=start('market',n,seed),p=s.players[0],home=p._.home
    run(s,70,{p0:{fire:true}})
    assert.equal(p.score,0);assert.deepEqual(p.stack,[])
    const k={x:Math.cos(home.a),y:Math.sin(home.a),fire:true}
    run(s,17,{p0:k});assert.ok(p.stack.length>0);assert.equal(p.score,0)
    run(s,18,{p0:{x:-k.x,y:-k.y}});assert.ok(p.score>0)
  }
})

test('market: four ordinary kinds earn one bonus, prizes do not replace the fourth kind',()=>{
  const goods=['fish','sausage','duck','wine'],s=start('market'),p=s.players[0]
  assert.equal(platter([...goods.slice(0,3),'gold','envelope','pig']),0)
  assert.equal(platter([...goods,'fish','bun']),RULE.mixed)
  assert.equal(worth([...goods,'gold']),15+RULE.mixed+EXTRA.gold)
  clearMarket(s);p.stack=goods;step(s)
  assert.equal(p.score,10+RULE.mixed)
  assert.equal(s.events.find(e=>e.type==='deliver').mixed,RULE.mixed)
})

test('market: an intentional jump into a counter can clear its canopy, a jump away stays ordinary',()=>{
  for(const jump of [true,false]){
    const s=start('market',6,123,1),p=s.players[0]
    run(s,40,{p0:{y:-1,fire:true}});run(s,42,{p0:{y:-1}})
    assert.ok(p.canVault)
    assert.equal(labels(s,p)[2],'翻摊')
    assert.equal(marketSignal(s,p,prompt(s,p)).id,'vault')
    const z=p.z
    step(s,{p0:{y:jump?-1:1,jump:true}})
    assert.equal(p.canVault,undefined)
    if(jump){
      run(s,36,{p0:{y:-1}})
      assert.ok(p.z<z-3)
    }else assert.ok(p.vy<11)
  }
})

test('market: a held sweep cannot spend a duplicate on a trade, a fresh press can',()=>{
  const s=start('market'),p=s.players[0]
  clearMarket(s);place(p,-2,0)
  p.stack=['gold','bun','pig','bun','orange','orange','gold','envelope']
  s.act.order={k:'fish',end:15,done:[]}
  const requested=s._.api.item('fish',1,0,0)
  const hold={p0:{fire:true}}
  run(s,6,hold)
  assert.equal(p.swap,requested.id);assert.equal(labels(s,p)[0],'换单')
  assert.equal(destination(s,p,s.level).key,'order')
  assert.equal(marketSignal(s,p,prompt(s,p)).id,'swap')
  assert.equal(tradeSlot(p,'fish'),5)
  assert.equal(tradeSlot({stack:Array(8).fill('gold')},'fish'),-1)
  assert.ok(!p.stack.includes('fish'))
  step(s);step(s,hold)
  assert.deepEqual(p.stack,['gold','bun','pig','bun','orange','fish','gold','envelope'])
  assert.equal(s.items.length,1);assert.equal(s.items[0].kind,'orange')
  assert.notEqual(s.items[0].id,requested.id)
  assert.equal(p.swap,undefined)
  const value=worth(p.stack)
  place(p,p._.home.x,p._.home.z);step(s)
  assert.equal(p.score,value+RULE.order)
})

test('market: order expiry prevents stale exchange and first sweep prioritises the requested item',()=>{
  const s=start('market'),p=s.players[0]
  clearMarket(s);place(p,-2,0)
  p.stack=Array(8).fill('fish');s.act.order={k:'bun',end:.07,done:[]}
  const order=s._.api.item('bun',1.6,0,0)
  step(s);assert.equal(p.swap,order.id);step(s);step(s,{p0:{fire:true}})
  assert.ok(!p.stack.includes('bun'));assert.equal(s.items[0].id,order.id)
  p.stack=[];s.act.order={k:'bun',end:10,done:[]}
  for(let j=0;j<4;j++)s._.api.item('fish',.6+j*.1,0,0)
  step(s);p.fireCd=0;step(s,{p0:{fire:true}})
  assert.equal(p.stack.length,3);assert.ok(p.stack.includes('bun'))
})

test('market: real roofs between the camera and the runner lift the camera even if the eye is outside',()=>{
  const p={x:0,y:0,z:0,stack:[]},view={snap:true,first:false}
  const block={kind:'house',x:-3.8,y:0,z:0,w:2.2,d:5,h:3.6}
  const act=Object.assign(Object.create(MarketView.prototype),{view,stage:{w:1280,h:720},dt:1/60,lift:0,reach:1,
    blocks:[block],land:{surf:{shared:{uMe:{value:new Vector4()}}}}})
  const {eye}=act.camera(p,{yaw:0,pitch:.42})
  for(let t=.1;t<1;t+=.025){
    const x=eye.x*t,y=1.45+(eye.y-1.45)*t
    assert.ok(Math.abs(x-block.x)>=block.w*.5||y>block.h)
  }
})

function war(){
  const s=start('dumpling',2),p=s.players[0],A=s._.act
  A.steam=[999,999];A.nextShow=9;A.flour=[18,18];A.units=[]
  return {s,p,A}
}
test('dumpling: a plate and a direct order on the same tick charge once, finish one trio and keep the chosen filling',()=>{
  const {s,p,A}=war(),plate=PLATES[2]
  place(p,plate.x,plate.z)
  step(s,{p0:{fire:true}})
  assert.equal(p.recipe,plate.k)
  assert.equal(A.units.length,1);assert.equal(A.units[0].k,plate.k)
  assert.ok(A.flour[p.team]>=15&&A.flour[p.team]<16)
  run(s,93)
  assert.equal(p._.stats.recruits,3);assert.equal(p._.stats.merges,1)
  place(p,-7,3);step(s,{p0:{fire:true}})
  assert.ok(A.units.some(u=>u.k===plate.k))
})

test('dumpling: the stove captures one personal order even if the flour is spent by a teammate',()=>{
  const {s,p,A}=war()
  place(p,STOVES[0].x+2.2,STOVES[0].z)
  run(s,79)
  assert.ok(p.voucher);assert.equal(labels(s,p)[0],'免单招兵')
  A.flour[p.team]=0
  step(s,{p0:{fire:true}})
  assert.equal(A.units.length,1);assert.ok(!p.voucher)
  assert.ok(A.flour[p.team]<.1);assert.equal(labels(s,p)[0],'集结')
})

test('dumpling: rally breaks a distant target lock and returns a soldier to ladle range without spawning another',()=>{
  const {s,p,A}=war();place(p,-7,0)
  step(s,{p0:{fire:true}});step(s)
  const u=A.units[0]
  Object.assign(u,{x:-1,z:0,y:0,vx:0,vy:0,vz:0,st:WALK,look:100,tgt:{pot:1,x:27,z:0,hp:1}})
  p.fireCd=0;A.flour[p.team]=0
  step(s,{p0:{fire:true}});assert.ok(p.rally>s.t);assert.equal(u.tgt,null)
  run(s,31)
  assert.equal(A.units.length,1)
  assert.ok(Math.hypot(u.x-p.x,u.z-p.z)<3.6)
  step(s,{p0:{dash:true,ax:1}})
  assert.equal(u.bomb,true)
})

test('rush: each turning jump reaches the mirrored platform but does not steer an outward jump',()=>{
  const signs=new Set()
  for(let seed=1;seed<=12;seed++){
    const s=start('rush',2,seed),p=s.players[0],c=s._.act.course
    const first=c.cps[1].x;signs.add(Math.sign(first))
    for(const [j,from] of [[1,60],[2,72]]){
      place(p,j===1?first:-first,-from);p.vz=-9;p.inv=3;p._.jump=false;p._.coyote=.1
      assert.equal(turnAt(from),j)
      assert.equal(routeCue(s,p,c).marker.label,'转弯跳')
      step(s,{p0:{y:-1,jump:true}})
      assert.equal(p.crossTo,j)
      run(s,25,{p0:{y:-1,fire:true}})
      assert.ok(Math.abs(p.x-landingFor(c,j).x)<1.5)
      assert.ok(p.y>=-.01)
    }
    place(p,first,-60);p._.jump=false;p._.coyote=.1
    step(s,{p0:{x:Math.sign(first),y:-1,jump:true}})
    assert.equal(p.crossTo,undefined)
  }
  assert.equal(signs.size,2)
})

test('rush: a hub calls for a sidestep, and both station gaps warn before the edge',()=>{
  const s=start('rush'),c=s._.act.course,p=s.players[0],hub=c.sweeps[0]
  place(p,hub.x,hub.z+2)
  assert.ok(Math.abs(pivotPass(c,p).x-hub.x)>1.55)
  assert.match(routeCue(s,p,c).hint,/绕立柱/)
  for(const gap of [HILL_GAP,DOOR_GAP]){
    place(p,0,-gap.call);const cue=routeCue(s,p,c)
    assert.equal(cue.key,'jump')
    assert.equal(actSignal(s,p,cue).kind,'danger')
  }
  place(p,0,-54);s.t=79
  assert.doesNotMatch(Rush.hint(s,p),/跳上去/)
  place(p,c.train.x+12,-365)
  assert.notEqual(actSignal(s,p,routeCue(s,p,c)).id,'leap')
  place(p,c.train.x,-365)
  assert.equal(actSignal(s,p,routeCue(s,p,c)).id,'leap')
})

test('rush: clearing security saves a checkpoint and the short hill restart is grounded',()=>{
  const s=start('rush'),p=s.players[0],c=s._.act.course
  place(p,0,-30);step(s)
  assert.ok(p._.security)
  place(p,10,-46,-3.5);step(s)
  assert.equal(-p.z,c.security.u)
  p._.cp=c.cps.findIndex(q=>q.u===243.4)
  place(p,3,-248,-3.5);p.glide=true;step(s)
  assert.equal(p.ground,true);assert.equal(p.glide,undefined)
  step(s,{p0:{jump:true,y:-1}});assert.ok(p.vy>0)
})

function born(n=6,people=n,difficulty='normal'){
  const s=start('nian',n,127,people,{difficulty})
  run(s,90)
  const b=s.players.find(p=>p.id===s.act.beast),crew=s.players.filter(p=>p!==b)
  return {s,b,crew,A:s._.act,a:s.act}
}
test('nian: a villager can practise locally without overriding the lowest-place role in other matches or rooms',()=>{
  const opts={modes:['relay'],pool:['nian'],turns:0,order:'fixed',nianPractice:'villager'}
  for(const [options,humans,expected] of [[opts,1,true],[{...opts,nianPractice:'beast'},1,false],
      [{...opts,pool:['nian','loot']},1,false],[settings(opts),1,false],[opts,3,false]]){
    const s=createGame(roster(6,humans),{...options,seed:27})
    for(let i=0;i<700&&s.phase!=='play';i++)step(s)
    const v=snapshot(s,'p0')
    assert.equal(v.actId,'nian')
    assert.equal(v.players.find(p=>p.id===v.act.beast).bot,expected)
    assert.ok(!Object.hasOwn(v,'nianPractice'))
  }
  assert.equal(settings(opts).nianPractice,undefined)
  const s=start('nian',6,5,1,{nianPractice:'villager'})
  const p=s.players[0];assert.notEqual(s.act.beast,p.id)
  run(s,90);place(p,3,0);p.stack=['fuse'];const count=s.act.load
  step(s,{p0:{fire:true}});run(s,6)
  assert.ok(s.act.load>count)
})
test('nian: the first solo easy fuse allows a response after the transformation',()=>{
  const {s,b,a,crew}=born(6,1,'easy')
  assert.equal(b.id,'p0')
  assert.equal(a.load,0)
  place(crew[0],2.4,2.4);crew[0].stack=['fuse'];a.load=a.need-1
  const lead=guidance(s,b)
  assert.equal(lead.marker.label,'炮台')
  assert.equal(actSignal(s,b,lead).id,'full')
  step(s)
  assert.equal(a.fuse,2.4)
  assert.equal(actSignal(s,b,guidance(s,b)).id,'fuse')
})
test('nian: intercepting an active fuse avoids the wall stun, blundering into the idle battery does not',()=>{
  for(const lit of [false,true]){
    const {s,b,a,A}=born()
    place(b,0,-3);b.a=Math.PI/2;b.dash=.55;b._.dx=0;b._.dz=1;b._.mods.dash=1
    Object.assign(a,{load:a.need,fuse:lit?1.5:0,move:'charge',dir:Math.PI/2,mt:.25,ml:.72})
    A.px=b.x;A.pz=b.z
    run(s,3,{[b.id]:{y:1}})
    assert.equal(a.fuse,0);assert.ok(a.load<a.need)
    assert.equal(a.move,lit?'skid':'stun')
    assert.equal(!!b._.stats.snuffed,lit)
  }
})
test('nian: a descending beast spends a stomp on a timed recovery or lands stunned',()=>{
  for(const recover of [false,true]){
    const {s,b,a,A}=born()
    place(b,0,-11,2);b.vy=-10;b.tumble=1
    Object.assign(a,{move:'air',mt:.8,ml:0,jump:0});A.poundCd=0;A.vy=-10
    assert.equal(labels(s,b)[2],'受身')
    assert.equal(response(s,b)[0],'jump')
    assert.equal(actSignal(s,b).id,'recover')
    run(s,7,{[b.id]:{jump:recover}})
    assert.equal(a.move,recover?'land':'stun')
    assert.equal(b.tumble>0,!recover)
    assert.equal(a.jump>0,recover)
    assert.equal(!!b._.stats.recoveries,recover)
  }
})
test('nian: opening view keeps the giant, the battery and incoming villagers in frame',()=>{
  for(const [w,h] of [[390,844],[844,390],[1280,720],[780,744]]){
    const {s,b,crew}=born(6,1,'easy')
    const view=Object.assign(Object.create(NianView.prototype),{s,me:b.id,stage:{w,h,steady:true},punch:0,
      solids:s._.level.solids.filter(o=>o.kind==='tower'||o.kind==='pillar'),body:id=>({at:s.players.find(p=>p.id===id)})})
    const q=view.camera(b,{yaw:-Math.PI/2}),camera=new PerspectiveCamera(q.fov,w/h,.1,160)
    camera.position.copy(q.eye);camera.lookAt(q.look);camera.updateMatrixWorld()
    function visible({x,y,z},rise){
      const p=new Vector3(x,y+rise,z).project(camera)
      return Math.abs(p.x)<.95&&p.y>-.83&&p.y<.63&&p.z<1
    }
    assert.ok(visible(b,2.25));assert.ok(visible({x:0,y:0,z:0},1))
    assert.ok(crew.filter(p=>visible(p,1.15)).length>=3)
  }
})
