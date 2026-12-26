import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from '../dist/vendor/three.js'
import {createGame,step,snapshot} from '../dist/js/sim.js'
import {isGather} from '../dist/js/gather/cards.js'
import {PROGRAM} from '../dist/js/relay.js'
import {GRADES,PlayerFocus} from '../dist/js/play/focus.js'
import {SignalPolicy,special,danger,task} from '../dist/js/play/signals.js'
import {classicSignal,classicEvent,instrument} from '../dist/js/classic/status.js'
import {actSignal} from '../dist/js/feast/hud/signals.js'
import {marketSignal,prompt} from '../dist/js/feast/hud/market.js'
import {guidance} from '../dist/js/feast/hud/guidance.js'

test('only the festival modes opt into colour grading',()=>{
  assert.deepEqual(Object.keys(GRADES).sort(),PROGRAM.filter(x=>!['fuse','mine'].includes(x)).sort())
  for(const a of Object.values(GRADES))assert.ok(a.length===3&&a.every(n=>n>0&&n<=1))
})

test('a live warning preempts a timer and expires without replaying chatter',()=>{
  const slot=new SignalPolicy(),order=task('order','年货','7 秒',.4),alarm=danger('steal','护货',null,.6)
  slot.announce(0,special('gift','额外奖励'))
  assert.equal(slot.read(.1).id,'gift')
  assert.equal(slot.read(.2,order),order)
  assert.equal(slot.read(.3,alarm),alarm)
  assert.equal(slot.read(.4,order),order)
  assert.equal(slot.read(.5),null)
  slot.announce(1,special('other','额外奖励'))
  assert.equal(slot.read(1),null)
  slot.announce(7,special('other','额外奖励'))
  assert.equal(slot.read(7).id,'other')
  assert.equal(slot.read(10),null)
})

test('nearby threats resist one lost packet, deadlines and counters never linger',()=>{
  const slot=new SignalPolicy()
  slot.read(3,danger('lane','避开冲撞'))
  assert.equal(slot.read(3.07).id,'lane')
  assert.equal(slot.read(3.22),null)
  slot.read(4,danger('parry','退菜',null,.02))
  assert.equal(slot.read(4.01),null)
  slot.read(4.5,task('last','末班车','1 秒'))
  assert.equal(slot.read(4.55),null)
  slot.clear()
  assert.equal(slot.read(0),null)
})

test('no score, movement, taunt or ordinary notice opens a classic callout',()=>{
  const p={id:'me'}
  for(const mode of ['loot','bomb','ball','boss','zone','race','rhythm']){
    for(const type of ['score','kick','dash','pickup','notice','hit']){
      assert.equal(classicEvent({mode},p,{type,pid:p.id,text:'再来一次！'}),undefined)
    }
  }
  assert.equal(classicEvent({mode:'ball'},p,{type:'burst',x:50}).text,'蓝队进球')
})

test('each act prioritises a relevant personal counter over general events',()=>{
  const p={id:'p',x:0,y:0,z:0,stack:[],dashCd:0,hotDish:1,impact:9}
  const s={actId:'dumpling',act:{win:-1,ev:{k:'gold',t:4.5}},t:0,players:[p]}
  assert.equal(actSignal(s,p).kind,'danger')
  delete p.hotDish
  assert.equal(actSignal(s,p).time,'5 秒')
  s.actId='rush';s.act={doors:[0,8],done:[]};p.rider='other';p.depart=.4
  assert.equal(actSignal(s,p).id,'hitch')
  s.actId='dance';s.act={step:'dark',until:7,mine:{role:'good',duck:true,until:.3}}
  assert.equal(actSignal(s,p).id,'grease')
  s.actId='nian';s.act={beast:'p',snack:'other',ml:.62,mt:.4,fuse:1.2,morph:1}
  assert.equal(actSignal(s,p).kind,'danger')
  assert.equal(marketSignal(s,p,['alarm','被偷','护货','',.4]).kind,'danger')
})

test('the portrait preserves live paint, skinning and depth, restores alpha and releases only its own GPU resources',()=>{
  const camera=new THREE.PerspectiveCamera(50,16/9,.1,100)
  camera.position.set(0,0,10);camera.updateMatrixWorld()
  let width=800,draws=0,copies=0,active=null,alpha=.75,worldDraws=0
  const world=new THREE.Scene()
  const renderer={
    info:{autoReset:true},getDrawingBufferSize:v=>v.set(width,450),copyFramebufferToTexture(){copies++},
    setClearAlpha:a=>{alpha=a},getClearAlpha:()=>alpha,
    setRenderTarget:t=>{active=t},getRenderTarget:()=>active,render(scene){
      if(scene===world){assert.equal(active,focus.surface);worldDraws++;return}
      if(active)assert.equal(alpha,0);draws++
    }
  }
  const stage={camera,renderer,w:800,h:450,painted:1}
  const geometry=new THREE.BoxGeometry(),mesh=new THREE.SkinnedMesh(geometry,new THREE.MeshBasicMaterial())
  mesh.bind(new THREE.Skeleton([new THREE.Bone()]),new THREE.Matrix4())
  const focus=new PlayerFocus(stage),hero={mesh,group:new THREE.Group()}
  let disposed=false
  geometry.addEventListener('dispose',()=>{disposed=true})
  focus.capture(renderer,world,camera)
  focus.draw('loot',{},hero,{label:false})
  assert.equal(focus.surface.texture.internalFormat,'RGBA8')
  assert.equal(focus.surface.texture.colorSpace,THREE.SRGBColorSpace)
  assert.equal(focus.uniforms.picture.value,focus.surface.texture)
  assert.equal(focus.body.skeleton,mesh.skeleton)
  assert.equal(focus.body.geometry,geometry)
  assert.equal(focus.body.material,mesh.material)
  assert.equal(focus.target.depthBuffer,true)
  assert.ok(focus.uniforms.composite.value>.8)
  assert.equal(alpha,.75)
  assert.equal(draws,2)
  focus.draw('loot',{},hero,{label:false})
  assert.equal(copies,0,'the scene is already in the texture')
  assert.equal(draws,2,'do not grade a held warm-up frame twice')
  assert.equal(worldDraws,1)
  stage.painted++;width=640
  focus.capture(renderer,world,camera)
  focus.draw('market',{},hero,{first:true})
  assert.equal(draws,3,'no body pass in first person')
  assert.equal(focus.surface.width,640,'the scene follows the resized drawing buffer')
  assert.ok(focus.target.width<640,'the portrait is cropped and reused in first person')
  assert.equal(renderer.info.autoReset,true)
  assert.equal(active,null)
  stage.painted++
  const beast={skin:mesh,group:hero.group}
  focus.draw('nian',{},hero,{beast})
  assert.equal(focus.pin,undefined,'the unique giant already has its own health bar')
  stage.painted++
  renderer.render=()=>{throw Error('interrupted')}
  assert.throws(()=>focus.capture(renderer,world,camera),/interrupted/)
  assert.equal(active,null)
  assert.throws(()=>focus.draw('ball',{},hero,{label:false}),/interrupted/)
  assert.equal(renderer.info.autoReset,true)
  assert.equal(alpha,.75)
  assert.equal(active,null)
  focus.dispose()
  assert.equal(disposed,false)
  assert.equal(focus.target,null)
  mesh.skeleton.dispose();geometry.dispose();mesh.material.dispose()
})

test('all 12 live modes produce well-formed HUD data through a ten-player round',()=>{
  const seats=Array.from({length:10},(_,i)=>({id:'p'+i,skin:i,name:'玩家'+i,bot:true}))
  for(const mode of PROGRAM.filter(k=>k in GRADES&&!isGather(k))){
    const feast=['market','dumpling','dance','rush','nian'].includes(mode)
    const g=createGame(seats,{modes:[feast?'feast':mode],acts:[mode],seed:9463})
    const slots=seats.map(()=>new SignalPolicy())
    let frames=0
    for(let n=0;n<5000&&g.phase!=='result';n++){
      step(g,{})
      if(g.phase!=='play'||n%9)continue
      for(const i of [0,4,8]){
        const s=snapshot(g,seats[i].id),p=s.players.find(q=>q.id===seats[i].id)
        const current=mode==='market'?marketSignal(s,p,prompt(s,p)):feast?
          actSignal(s,p,guidance(s,p,g._.act.course)):classicSignal(s,p)
        if(!feast)assert.doesNotMatch(instrument(s,p),/NaN|undefined/)
        const signal=slots[i].read(s.t,current)
        if(signal){
          assert.ok(['danger','task','event'].includes(signal.kind))
          assert.ok(signal.text&&!/undefined|NaN/.test(signal.text),mode+' '+signal.text)
          if(signal.ratio!=null)assert.ok(Number.isFinite(signal.ratio))
        }
        frames++
      }
    }
    assert.equal(g.phase,'result',mode)
    assert.ok(frames>100,mode)
  }
})
