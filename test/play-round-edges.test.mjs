import test from 'node:test'
import assert from 'node:assert/strict'
import {BaseBattle} from '../dist/js/play/base.js'
import {Battle} from '../dist/js/duel.js'
import {createGame,step} from '../dist/js/sim.js'

function mounted(t,duel=false){
  const doc=new EventTarget(),win=new EventTarget(),nodes={}
  for(const name of ['battle','field','mobile','port','phase','hud','overlay','routeKey']){
    const node=nodes[name]=new EventTarget()
    node.style={setProperty(){}}
    node.closest=selector=>selector.includes('[data-pad]')&&node.kind?{dataset:{pad:node.kind}}:null
    node.hidden=name==='overlay'
  }
  doc.getElementById=k=>nodes[k]||null
  const globals={document:doc,addEventListener:win.addEventListener.bind(win),innerWidth:960,innerHeight:540}
  for(const [name,value] of Object.entries(globals)){
    const descriptor=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{configurable:true,value,writable:true})
    t.after(()=>descriptor?Object.defineProperty(globalThis,name,descriptor):delete globalThis[name])
  }
  const Type=duel?Battle:BaseBattle,p={id:'me',gun:'m4',slot:1,reload:0,draw:0,team:0,angle:0,x:100,y:100}
  const b=new Type({sound:{theme(){},scene(){}},prefs:{},onPhase(){},build(){},update(){}})
  b.active=true;b.phase='intro';b.me='me';b.angle=b.pitch=0
  b.fps=duel;b.touchMode=true;b.pads=()=>{}
  b.state={mode:duel?'fuse':'ink',players:[p],hex:duel,events:[],map:'deck',raid:{teams:[0,0],attacker:0,sites:[{x:620,y:130},{x:650,y:530}]},phase:'intro'}
  function start(){
    b.touchMode=false
    const next={...b.state,phase:'play',round:1,stage:1,rounds:4}
    if(duel){b.state=next;Battle.prototype.build.call(b,next,p)}else b.accept(next)
  }
  const emit=(host,type,data)=>host.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),data))
  const key=(code,on=true)=>emit(win,on?'keydown':'keyup',{code})
  const finger=(kind,pointerId,type='pointerdown',x=37,y=34)=>{
    nodes.battle.kind=kind
    emit(nodes.battle,type,{pointerId,pointerType:'touch',clientX:x,clientY:y})
  }
  return {b,start,key,finger,win,p}
}

for(const duel of [false,true]){
  const game=duel?'duel':'party'
  test(game+' moves on the first playable frame when the player holds a direction during countdown',t=>{
    const {b,start,key}=mounted(t,duel)
    key('KeyW');key('KeyD');key('KeyD',false);key('KeyJ');key('Space')
    start()
    const k=b.input()
    assert.ok((duel?k.x:-k.y)>.98,'forward follows the active camera')
    assert.ok(Math.abs(duel?k.y:k.x)<.001)
    assert.ok(!k.fire&&!k.jump&&!k.dash)
    key('KeyW',false)
    assert.ok(!b.input().x&&!b.input().y)
  })
  test(game+' discards opening motion on window blur',t=>{
    const {b,start,key,win}=mounted(t,duel)
    key('KeyW');win.dispatchEvent(new Event('blur'));start()
    assert.ok(!b.input().x&&!b.input().y)
  })
  test(game+' keeps the first finger in control when a second finger hits the same pad',t=>{
    const {b,finger}=mounted(t,duel);b.phase='play'
    finger('fire',1);b.spent()
    finger('fire',2);finger('fire',2,'pointerup');b.spent()
    assert.equal(b.input().fire,true)
    finger('fire',1,'pointerup');assert.equal(b.input().fire,false)
    finger('move',3);finger('move',3,'pointermove',98,34)
    finger('move',4);finger('move',4,'pointerup')
    assert.ok(Math.hypot(b.input().x,b.input().y)>.9)
  })
}

test('a system-cancelled grenade hold returns the pin and never becomes a throw',t=>{
  const {b,p,finger}=mounted(t,true)
  b.phase='play';p.gun='he';p.slot=4
  finger('fire',4);b.spent();p.pin=.9
  finger('fire',4,'pointercancel')
  const k=b.input()
  assert.equal(k.fire,false);assert.deepEqual(k.ops,['safe'])
  b.spent();assert.deepEqual(b.input().ops,[])
})

test('a controller connected before the page opened can tap between two world ticks without losing the press',t=>{
  const {b}=mounted(t);b.phase='play';b.freeLook=false
  const nav=Object.getOwnPropertyDescriptor(globalThis,'navigator')
  const pad={mapping:'standard',buttons:Array.from({length:9},()=>({pressed:false})),axes:[0,0,0,0]}
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{getGamepads:()=>[pad]}})
  t.after(()=>nav?Object.defineProperty(globalThis,'navigator',nav):delete globalThis.navigator)
  b.poll(.01)
  pad.axes=[.12,.04,0,0]
  for(const i of [0,2,5])pad.buttons[i].pressed=true
  b.poll(.01)
  for(const i of [0,2,5])pad.buttons[i].pressed=false
  b.poll(.01)
  const k=b.input()
  assert.ok(!k.x&&!k.y)
  assert.ok(k.jump&&k.dash&&k.fire)
  b.spent()
  assert.ok(!b.input().jump&&!b.input().dash&&!b.input().fire)
})

for(const mode of ['zone','relay'])test(mode+' samples a single tower order only once across a slow frame',()=>{
  const s=createGame(Array.from({length:4},(_,i)=>({id:'p'+i,skin:i})),{modes:[mode],pool:['zone'],seed:67})
  for(let i=0;i<270&&s.phase!=='play';i++)step(s)
  const g=mode==='relay'?s._.game:s
  assert.equal(g.phase,'play')
  const p=g.players[0],order={deploy:1}
  step(s,{p0:order},.12)
  assert.ok(p.deployCd>5)
  assert.equal(p.fireCd,0)
  assert.equal(order.deploy,1)
  assert.ok(!g.events.some(e=>e.text==='回防！'))
})

for(const via of ['keyboard','mouse','touch'])test('mining preserves the frame seen at '+via+' press exactly once, across a newer room snapshot',t=>{
  const {b,key,finger}=mounted(t,true)
  b.fps=false;b.phase='play';b.state={...b.state,mode:'mine',hex:false,phase:'play',deal:7,t:10.2346}
  if(via==='keyboard')key('KeyJ')
  else if(via==='touch')finger('fire',1)
  else {
    const el=document.getElementById('battle')
    el.dispatchEvent(Object.assign(new Event('pointerdown',{cancelable:true}),{pointerType:'mouse',button:0,pointerId:5,clientX:218,clientY:157}))
  }
  b.state={...b.state,t:10.306}
  const k=b.input()
  assert.ok(k.fire)
  assert.equal(k.deal,7)
  assert.deepEqual(k.ops,['hook:10235'])
  assert.deepEqual(b.ops,[])
  assert.deepEqual(b.input().ops,k.ops)
  b.spent()
  assert.deepEqual(b.input().ops,[])
})

test('the wheel selects adjacent occupied weapons from a grenade and ignores horizontal scrolling',t=>{
  const {b,p}=mounted(t,true)
  b.phase='play';p.slot=4;p.guns={1:{},2:{},3:{},5:{}}
  b.cycle(-1);assert.deepEqual(b.ops,['slot:3']);b.spent()
  b.cycle(1);assert.deepEqual(b.ops,['slot:5']);b.spent()
  b.cycle(0);assert.deepEqual(b.ops,[])
  delete p.guns[5]
  b.cycle(1);assert.deepEqual(b.ops,['slot:1'])
})

test('a throw selection stays fixed from the first press, including before the first server frame',t=>{
  const {b,p,key}=mounted(t,true)
  b.phase='play';p.slot=4;p.gun='he'
  key('KeyV');key('KeyV',false)
  assert.equal(b.throwMode,'medium')
  key('KeyJ');key('KeyV');key('KeyV',false)
  assert.equal(b.throwMode,'medium')
  const k=b.input()
  assert.ok(k.fire&&k.ads)
  b.spent();key('KeyJ',false);b.cycleThrow()
  assert.equal(b.throwMode,'short')
})

test('losing touch capture during a held grenade cancels it without spoiling a normal release',t=>{
  const {b,p,finger}=mounted(t,true)
  b.phase='play';p.slot=4;p.gun='he'
  finger('fire',31);b.spent();p.pin=.6
  finger('fire',31,'lostpointercapture')
  assert.deepEqual(b.input().ops,['safe']);b.spent()
  finger('fire',32);b.spent()
  finger('fire',32,'pointerup');finger('fire',32,'lostpointercapture')
  assert.deepEqual(b.input().ops,[])
})

test('a completed cast cannot leave the mine canvas and floating score above the next choice or result',t=>{
  const {b,p}=mounted(t,true)
  const visible=[]
  b.phase='play';b.fps=false;b.draft=()=>{};b.results=()=>{}
  b.mine={show:on=>visible.push(on)}
  const s={mode:'mine',phase:'augment',stage:2,players:[p]}
  b.state=s
  Battle.prototype.build.call(b,s,p)
  Battle.prototype.build.call(b,{...s,phase:'result'},p)
  assert.deepEqual(visible,[false,false])
})
