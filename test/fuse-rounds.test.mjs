import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,snapshot} from '../dist/js/sim.js'
import {arcPreview,THROW,smokeBetween} from '../dist/js/fuse-round.js'
import {MATCH} from '../dist/js/fuse-arms.js'
import {receiveInput,consumeInputs,trimFloats} from '../dist/js/room.js'
import {renderHUD,combatFeedback} from '../dist/js/fuse-view.js'
import {createRange} from '../dist/js/fuse-range.js'
import {PortView} from '../dist/js/fuse-gl.js'
import {PerspectiveCamera,Vector3} from '../dist/vendor/three.js'

const seeds=[404,381,812]
const near=(a,b,d=.00001)=>assert.ok(Math.abs(a-b)<d,a+' vs '+b)
const roster=(n,bot=false)=>Array.from({length:n},(_,skin)=>({id:'p'+skin,name:'同伴'+skin,skin,bot}))
// Use the same packets as a room. Seeded rounds still go through the draft,
// freeze, shop and ready checks. Only the positions of the encounters are set.
function match(rules,{map='deck',hz=30,seed=seeds[0],n=2,buys={}}={}){
  const seats=roster(n)
  const s=createGame(seats,{modes:['fuse'],map,rules,rounds:4,seed,
    teams:Object.fromEntries(seats.map((p,i)=>[p.id,i%2]))})
  const room={game:s,inputs:{},tick:0}
  const tick=(inputs={})=>{
    for(const p of s.players)if(!p.bot)receiveInput(room,p.id,{deal:s.deal,...inputs[p.id]})
    step(s,room.inputs,1/hz);consumeInputs(room);room.tick++
  }
  const run=(ticks,inputs)=>{for(let i=0;i<ticks;i++)tick(inputs)}
  while(s.phase==='augment'&&room.tick<hz*3)tick(Object.fromEntries(seats.map(p=>[p.id,{choice:0}])))
  assert.equal(s.phase,'intro')
  tick(Object.fromEntries(seats.map(p=>[p.id,{ops:[...(buys[p.id]||[]),'ready']}])))
  while(s.phase==='intro'&&room.tick<hz*4)tick()
  assert.equal(s.phase,'play')
  const view=()=>JSON.parse(JSON.stringify(snapshot(s,'p0'),trimFloats))
  const [a,b,c,d]=s.players
  return {s,a,b,c,d,tick,run,view}
}

function reading(s,id='p0',w=1280,h=720){
  const labels=[],arcs=[]
  const ctx=new Proxy({measureText:text=>({width:text.length*9}),
    fillText(text){labels.push([text,this.fillStyle])},arc(...a){arcs.push(a)},
    createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})})
  const me=s.players.find(p=>p.id===id)
  renderHUD(ctx,s,id,w,h,me.angle,w<h,1/30,{f:560})
  return {labels,arcs}
}

for(const rules of ['classic','hex']){
  test(rules+' · barely late cuts fail, a last instant cut succeeds and a blast pays for all casualties',()=>{
    for(const hz of [30,60])for(const late of [true,false]){
      const {s,a,b,tick,run,view}=match(rules,{hz,buys:{p1:['buy:kit']}})
      const z=s.raid.sites[0]
      Object.assign(a,{x:z.x,y:z.y})
      run(Math.ceil(MATCH.plant*hz),{p0:{use:true}})
      assert.equal(view().raid.planted,0)
      Object.assign(b,{x:z.x+42,y:z.y})
      // A different display rate may leave a fraction of a physics tick.
      const left=MATCH.kit-(late?.5/hz:0)
      step(s,{},MATCH.blast-left)
      near(s.raid.fuse,left)
      run(MATCH.kit*hz-1,{p1:{use:true}})
      assert.equal(view().raid.winner,-1)
      const clock=reading(view(),'p1',390,844).labels.find(([line])=>line.includes('拆除 '))
      assert.equal(clock?.[1],late?'#ff9079':'#9edee8')
      assert.ok(clock[0].endsWith('0.1 s'))
      tick({p1:{use:true}})
      const end=view()
      assert.equal(end.raid.reason,late?'引爆成功':'拆除成功')
      assert.equal(end.players[1].defuses,Number(!late))
      if(late){
        assert.ok(end.players.every(p=>p.dead&&!p.survived))
        assert.equal(end.players[1].earned,1950)
        assert.ok(end.raid.feed.every(e=>e.gun==='core'))
      }else assert.ok(end.raid.service.close)
    }
  })

  test(rules+' · a plant must fit in the remaining round time, down to a fraction of a tick',()=>{
    for(const late of [true,false]){
      const {s,a,run,view}=match(rules)
      const z=s.raid.sites[1]
      Object.assign(a,{x:z.x,y:z.y})
      step(s,{},MATCH.limit-MATCH.plant+(late?1/60:0))
      run(96,{p0:{use:true}})
      assert.equal(view().raid.planted,late?-1:1)
      assert.equal(a.plants,Number(!late))
      if(late)assert.equal(s.raid.reason,'守住阵地')
      else near(s.raid.fuse,MATCH.blast)
    }
  })

  test(rules+' · a teammate running into the planter cannot carry them out of the zone',()=>{
    const {s,a,c,run,view}=match(rules,{n:4})
    const z=s.raid.sites[0]
    Object.assign(a,{x:z.x+z.r-2,y:z.y})
    Object.assign(c,{x:a.x-65,y:a.y})
    run(12,{p0:{use:true}})
    assert.ok(view().players[0].work)
    run(90,{p0:{use:true},p2:{x:1}})
    assert.equal(view().raid.planted,0)
    near(s.raid.charge.x,z.x+z.r-2)
    assert.ok(c.x<a.x)
  })

  test(rules+' · a pressed secondary button cannot pull the pin during a pistol switch',()=>{
    const {a,tick,run,view}=match(rules,{buys:{p0:['buy:flash']}})
    tick({p0:{ads:true}})
    tick({p0:{ops:['slot:4'],ads:true}})
    run(38)
    assert.equal(a.slot,4)
    assert.equal(a.bag.flash,1)
    assert.equal(view().raid.grenades.length,0)
    tick({p0:{ads:true}});run(15)
    assert.equal(view().raid.grenades.length,1)
    assert.equal(a.throwPower,'short')
  })

  test(rules+' · high throws clear the crate, a low throw bounces and the preview matches both',()=>{
    for(const hz of [30,60])for(const pitch of [0,.55]){
      const {a,s,tick,run,view}=match(rules,{hz,buys:{p0:['buy:he']}})
      Object.assign(a,{x:85,y:200})
      tick({p0:{ops:['slot:4']}})
      run(hz,{p0:{ax:1,fire:true,pitch}})
      const preview=arcPreview(s,a).at(-1)
      assert.ok(preview)
      tick({p0:{ax:1,pitch}})
      assert.equal(view().raid.grenades.length,1)
      run(Math.ceil(1.52*hz))
      const burst=view().events.find(e=>e.kind==='he'&&e.type==='burst')
      assert.ok(pitch?burst.x>248:burst.x<170,JSON.stringify(burst))
      near(preview.x,burst.x,.1)
    }
  })

  test(rules+' · switching to an empty item never steals rounds and the live shop closes exactly at 20 seconds',()=>{
    for(const hz of [30,60]){
      const {a,tick,run,view}=match(rules,{hz})
      tick({p0:{ax:1,fire:true}})
      run(2)
      tick({p0:{deploy:1}})
      tick({p0:{ops:['slot:5']}})
      assert.ok(a.reload>0)
      run(hz*MATCH.buy-7)
      tick({p0:{ops:['buy:decoy']}})
      assert.equal(a.bag.decoy,1)
      tick({p0:{ops:['buy:flash']}})
      const end=view().players[0]
      assert.equal(end.bag.flash,undefined)
      assert.equal(end.money,750)
      assert.equal(end.ammo,end.mag)
      assert.equal(end.reserve,59)
    }
  })

  test(rules+' · a jump throw retains body speed over a 2.6 metre drop',()=>{
    for(const hz of [30,60]){
      const {s,a,tick,view}=match(rules,{hz,map:'de_mirage',buys:{p0:['buy:he','slot:4']}})
      const x=Math.cos(a.angle),y=Math.sin(a.angle)
      // Sprint down the opening lane. The third jump crosses a ledge.
      const release=hz===30?104:199
      for(let i=0;i<release;i++)tick({p0:{x,y,ax:x,ay:y,fire:true,jump:i%(37*hz/30)===10*hz/30}})
      const floor=a.elev,height=floor+a.air
      tick({p0:{x,y,ax:x,ay:y}})
      assert.ok(a.air>0&&Math.abs(floor-a.elev)>50)
      const speed=(a.elev+a.air-height)*hz
      near(a.lift,speed)
      near(view().raid.grenades[0].vz,343*Math.sin(.17)+.72*Math.max(-140,Math.min(140,speed)),.01)
      assert.equal(s.raid.grenades.length,1)
    }
  })

  test(rules+' · a practice arc predicts a window break while keeping the pane intact until release',()=>{
    const {s,a,tick,run,view}=match(rules,{map:'de_nuke',buys:{p0:['buy:flash','slot:4']}})
    Object.assign(a,{x:2145.6,y:876,elev:154.916})
    const aim={ax:1,pitch:.0874}
    run(26,{p0:{...aim,fire:true}})
    const path=arcPreview(s,a)
    assert.ok(path.at(-1).x>2350)
    assert.deepEqual(arcPreview(s,a),path)
    assert.deepEqual(view().raid.broken,[])
    tick({p0:aim});run(10)
    assert.deepEqual(view().raid.broken,[4])
    run(38)
    const bang=view().events.find(e=>e.kind==='flash'&&e.type==='burst')
    near(bang.x,path.at(-1).x,.02)
    near(bang.elev,path.at(-1).z,.02)
  })

  test(rules+' · fire keeps its damage cadence at both simulation rates',()=>{
    for(const hz of [30,60]){
      const {s,a,b,tick,run,view}=match(rules,{hz,buys:{p0:['buy:fire','slot:4']}})
      Object.assign(a,{x:80,y:88});Object.assign(b,{x:130,y:88})
      run(hz,{p0:{ax:1,ads:true,pitch:-1.15}})
      tick({p0:{ax:1,pitch:-1.15}})
      const hits=[]
      for(let i=0;i<hz*3&&s.raid.winner<0;i++){
        const hp=b.hp
        tick()
        if(hp!==b.hp)hits.push(s.t)
      }
      assert.equal(hits.length,10)
      near(hits.at(-1)-hits[0],.24*9,1/hz)
      assert.equal(view().raid.feed[0].gun,'fire')
    }
  })

  test(rules+' · the same solid wall separates smoke from fire, including when viewed from above',()=>{
    const {s,a,b,tick,run,view}=match(rules,{buys:{
      p0:['buy:fire','slot:4'],p1:['buy:smoke','slot:4']
    }})
    Object.assign(a,{x:426,y:170});Object.assign(b,{x:526,y:170})
    const p0={ax:1,pitch:-1.15},p1={ax:-1,pitch:-1.15}
    run(25,{p0:{...p0,ads:true},p1:{...p1,ads:true}})
    tick({p0,p1});run(48)
    const clouds=view().raid.clouds
    const smoke=clouds.find(c=>c.kind==='smoke'),fire=clouds.find(c=>c.kind==='fire')
    assert.ok(fire&&smoke&&smoke.x-fire.x<98)
    assert.ok(fire.x<448&&smoke.x>504)
    assert.ok(smokeBetween(s,{x:smoke.x,y:170,elev:110},{x:smoke.x,y:170,elev:0}))
    run(180)
    assert.deepEqual(view().raid.clouds.map(c=>c.kind),['smoke'])
  })

  test(rules+' · charge, utility count and recharge follow live inventory in the HUD',()=>{
    const {a,tick,run,view}=match(rules,{buys:{p0:['buy:zeus','buy:he']}})
    tick({p0:{fire:true,ax:1}})
    assert.equal(a.gun,'glock')
    tick({p0:{ops:['slot:5']}});run(15)
    const cooling=reading(view()).labels.map(([line])=>line)
    assert.ok(cooling.includes('充能')&&cooling.some(line=>/^29\.\d s$/.test(line)))
    tick({p0:{ops:['slot:4']}});run(23,{p0:{fire:true}})
    tick()
    assert.ok(reading(view()).labels.some(([line])=>line==='高爆手雷 ×0'))
    run(900);tick({p0:{ops:['slot:5']}})
    assert.equal(a.ammo,1)
    assert.ok(!reading(view()).labels.some(([line])=>line==='充能'))
    const r=match(rules,{buys:{p0:['buy:r8']}})
    r.run(3,{p0:{fire:true}})
    assert.ok(reading(r.view()).arcs.some(([, ,radius])=>radius===16))
    r.tick()
    assert.equal(r.a.charge,0)
    assert.ok(!reading(r.view()).arcs.some(([, ,radius])=>radius===16))
  })
  test(rules+' · the first responder uses the full defuse radius, partners cover and can take over',()=>{
    const {s,a,b,c,d,run,tick,view}=match(rules,{n:4,buys:{p1:['buy:kit'],p3:['buy:kit']}})
    const z=s.raid.sites[0]
    Object.assign(a,{x:z.x,y:z.y})
    run(96,{p0:{use:true}})
    Object.assign(a,{x:85,y:210})
    Object.assign(c,{x:85,y:115})
    Object.assign(b,{x:z.x-42,y:z.y})
    Object.assign(d,{x:z.x+85,y:z.y})
    b.bot=true;tick()
    assert.equal(view().raid.channeler,b.id)
    d.bot=true
    for(let i=0;i<70;i++){
      tick()
      assert.equal(d.use,false)
      assert.equal(s.raid.channeler,b.id)
    }
    b.bot=false
    tick()
    assert.ok(s.raid.defuse<.02)
    for(let i=0;i<380&&s.raid.winner<0;i++)tick()
    assert.equal(s.raid.winner,d.team)
    assert.equal(d.defuses,1)
  })

  test(rules+' · a failed recommended purchase cannot cancel an active reload',()=>{
    const {a,tick,run,view}=match(rules,{buys:{p0:['buy:deagle']}})
    tick({p0:{fire:true,ax:1}})
    tick({p0:{deploy:1}})
    run(25)
    const before=a.reload
    tick({p0:{ops:['auto']}})
    assert.equal(a.gun,'deagle')
    assert.equal(a.money,100)
    near(a.reload,before-1/30)
    run(60)
    assert.equal(view().players[0].ammo,a.mag)
    assert.equal(a.reserve,20)
  })

  test(rules+' · every bot throw in seeded full matches requires both hands and a pulled pin',()=>{
    let thrown=0,plants=0,defuses=0
    for(const seed of seeds){
      const s=createGame(roster(10,true),{modes:['fuse'],rules,map:seed===404?'de_dust2':'deck',rounds:4,seed})
      const ready=new Map()
      for(let i=0;i<35000&&s.phase!=='result';i++){
        step(s)
        if(s.phase!=='play')continue
        if(s.t<.034){
          ready.clear()
          const {players}=snapshot(s,'p0')
          assert.equal(players.filter(p=>p.team===0).length,5)
          assert.ok(players.every(p=>p.hp>0&&p.money>=0&&p.money<=16000))
          assert.ok(players.every(p=>players.every(q=>p===q||Math.hypot(p.x-q.x,p.y-q.y)>13)))
        }
        for(const e of s.events)if(e.t===s.t&&e.type==='throw'){
          const p=snapshot(s,e.pid).players.find(p=>p.id===e.pid)
          const hand=ready.get(e.pid)
          assert.equal(hand?.nade,e.kind)
          assert.equal(hand.power,e.power)
          assert.ok(s.t-hand.at>=THROW.pin-1e-6)
          assert.equal(p.bag[e.kind],hand.total-1)
          assert.ok(p.throwing||p.dead)
          assert.ok(!s.events.some(q=>q.t===s.t&&q.pid===e.pid&&q.type==='fire'&&q.kind!=='decoy'))
          thrown++
        }
        for(const p of s.players){
          if(!p.pin)ready.delete(p.id)
          else if(!ready.has(p.id))ready.set(p.id,{at:s.t,nade:p.nade,power:p.throwPower,total:p.bag[p.nade]})
        }
      }
      assert.equal(s.phase,'result')
      assert.equal(s.raid.history.length,4)
      assert.deepEqual(s.raid.history.map(r=>r.attack),[0,0,1,1])
      plants+=s.raid.history.filter(r=>r.site>=0).length
      defuses+=s.raid.history.filter(r=>r.reason==='拆除成功').length
    }
    assert.ok(thrown>0&&plants>0&&defuses>0,JSON.stringify({thrown,plants,defuses}))
  })
}

test('a delayed snapshot keeps two pistol volleys distinct',()=>{
  const {s,a,b,tick,run,view}=match('classic')
  Object.assign(a,{x:82,y:88});Object.assign(b,{x:152,y:88})
  tick({p0:{ax:1,fire:true}});run(4);tick({p0:{ax:1,fire:true}})
  const hits=s.events.filter(e=>e.type==='hit'&&e.owner===a.id)
  assert.equal(hits.length,2)
  const hud={time:10,last:-1}
  combatFeedback(hud,view(),a)
  assert.equal(hud.amount,hits.at(-1).amount)
})

test('recoil follow carries the burst to the centre of the optic and respects the preference',()=>{
  const s=createRange('p0',[],{seed:404}),p=s.players[0]
  step(s,{p0:{deal:s.deal,ops:['buy:sg']}})
  for(let i=0;i<40;i++)step(s,{p0:{ax:-1,ads:true,fire:i>28}})
  assert.equal(p.gun,'sg')
  assert.ok(p.ads&&p.recoilY>.02)
  // Use the real camera matrices, with WebGL submission disabled.
  const camera=new PerspectiveCamera(),muzzle=new Vector3()
  const view=Object.assign(Object.create(PortView.prototype),{
    setMap(){},fit(){},ctx:{clearRect(){}},prev:new Map(),deal:s.deal,zoom:1,w:1280,h:720,
    right:new Vector3(),up:new Vector3(),muzzle,
    cast:{arms:{update(){},muzzle},update(){},fx:{boom:0}},
    world:{camera,gunCamera:new PerspectiveCamera(),look:{},render(){}}
  })
  for(const followRecoil of [true,false]){
    view.prefs={followRecoil}
    view.render(snapshot(s,p.id),p.id,1/30,p.angle,false,p.pitch,true,true)
    const share=followRecoil?1:.45
    near(camera.rotation.x,p.pitch+share*p.recoilY)
    near(camera.rotation.y,-Math.PI/2-p.angle-share*p.recoilX)
  }
})
