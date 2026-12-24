import test from 'node:test'
import assert from 'node:assert/strict'
import {ClassicBattle} from '../dist/js/classic/battle.js'

function setup(t){
  const win=new EventTarget(),battle=Object.assign(new EventTarget(),{closest:()=>null})
  const elements={battle,field:new EventTarget(),port:new EventTarget(),overlay:{hidden:true}}
  globalThis.document=Object.assign(new EventTarget(),{getElementById:id=>elements[id],createElement:()=>({}),head:{append(){}}})
  globalThis.addEventListener=win.addEventListener.bind(win)
  t.after(()=>{delete globalThis.document;delete globalThis.addEventListener})
  const game=new ClassicBattle({sound:{}}),state={mode:'ball',phase:'play',players:[{id:'me',x:100,y:100},{id:'other',x:100,y:200}]}
  const view={stage:{},actors:{heroes:new Map()},ground:(x,y)=>[x,y],render(s,me,dt,options){this.last=options}}
  Object.assign(game,{active:true,phase:'play',me:'me',state,view})
  function mouse(type,x,y,button=0){
    const target=type==='mouseup'?win:battle
    target.dispatchEvent(Object.assign(new Event(type),{pointerType:'mouse',button,clientX:x,clientY:y}))
  }
  return {game,mouse,battle,win}
}

test('clicking a name survives immediate blur, but never carries into another round',t=>{
  const {game,battle,win}=setup(t)
  game.state.voteTime=true
  battle.closest=selector=>selector.includes('vote:')?{dataset:{act:'vote:other'}}:null
  battle.dispatchEvent(new Event('click'))
  win.dispatchEvent(new Event('blur'))
  assert.equal(game.input().accuse,1)
  game.view=null;game.teardown()
  assert.equal(game.input().accuse,undefined)
})

const aim=({ax,ay})=>[ax,ay]
test('only the local actor supplies the idle voice and the draft stops it',t=>{
  const {game}=setup(t)
  const me={cast:{id:'naiwa'}},voices=[]
  game.view.actors.heroes.set('other',{cast:{id:'naiwa'}})
  game.view.actors.heroes.set('me',me)
  game.sound.idleVoice=actor=>voices.push(actor)
  game.draw(game.state,1/60)
  game.draw({...game.state,phase:'draft'},1/60)
  assert.equal(voices[0],me)
  assert.equal(voices[1],null)
})

test('a click, flick and second button aim immediately before the next draw',t=>{
  const {game,mouse}=setup(t)
  assert.deepEqual(aim(game.input()),[0,0])
  mouse('mousedown',200,100)
  const fire=game.input()
  assert.ok(fire.fire)
  assert.deepEqual(aim(fire),[1,0])
  mouse('pointermove',100,0)
  assert.deepEqual(aim(game.input()),[0,-1])
  game.draw(game.state,1/60)
  assert.equal(game.view.last.aim,-Math.PI/2)
  assert.equal(game.view.last.aimLine,true)
  mouse('mousedown',0,100,2)
  mouse('mouseup',0,100,2)
  const tap=game.input()
  assert.ok(tap.dash&&tap.fire)
  assert.deepEqual(aim(tap),[-1,0])
  game.spent()
  mouse('mouseup',0,100)
  assert.equal(game.input().dash,false)
  assert.equal(game.input().fire,false)
  game.reset()
  assert.deepEqual(aim(game.input()),[0,0])
})

test('manual aim keeps the centre dead zone and yields to assist, touch and votes',t=>{
  const {game,mouse}=setup(t)
  mouse('pointermove',200,100)
  assert.deepEqual(aim(game.input()),[1,0])
  mouse('pointermove',100,101)
  assert.deepEqual(aim(game.input()),[1,0])
  game.keys.add('KeyJ')
  assert.deepEqual(aim(game.input()),[0,0])
  game.keys.clear()
  game.touchMode=game.manual=true;game.drag=[-1,0]
  assert.deepEqual(aim(game.input()),[-1,0])
  game.state.voteTime=1;game.accuse={id:'other',left:1}
  const vote=game.input()
  assert.ok(vote.fire)
  assert.deepEqual(aim(vote),[0,1])
})

test('pointer-only right-click aims and dashes without mousedown while K and #pLens stay intact',t=>{
  const {game,battle,win}=setup(t)
  const emit=(target,type,fields)=>target.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),fields))
  emit(battle,'pointerdown',{pointerType:'mouse',pointerId:1,button:2,buttons:2,clientX:100,clientY:220})
  const first=game.input()
  assert.equal(first.dash,true)
  assert.deepEqual(aim(first),[0,1])
  game.spent()
  emit(win,'pointerup',{pointerType:'mouse',pointerId:1,button:2,buttons:0})
  assert.equal(game.input().dash,false)
  // KeyK fallback stays intact.
  emit(win,'keydown',{code:'KeyK'})
  assert.equal(game.input().dash,true)
  game.spent()
  emit(win,'keyup',{code:'KeyK'})
  assert.equal(game.input().dash,false)
  // Clicking #pLens never triggers fire/dash.
  battle.closest=s=>s.includes('#pLens')?{}:null
  emit(battle,'pointerdown',{pointerType:'mouse',pointerId:2,button:0,buttons:1,clientX:200,clientY:100})
  assert.equal(game.input().fire,false)
})

test('a quick ball flick keeps its direction through the real pointer release and the next simulation tick',t=>{
  const {game,battle}=setup(t)
  game.touchMode=true
  battle.closest=selector=>selector==='[data-pad]'?{dataset:{pad:'fire'}}:null
  for(const pointerType of ['touch','mouse']){
    const emit=(type,x)=>battle.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{
      pointerType,pointerId:3,button:0,buttons:type==='pointerup'?0:1,clientX:x,clientY:150
    }))
    emit('pointerdown',100);emit('pointermove',45);emit('pointerup',45)
    const kick=game.input()
    assert.equal(kick.fire,true)
    assert.deepEqual(aim(kick),[-1,0])
    game.spent()
    const release=game.input()
    assert.equal(release.fire,false)
    assert.deepEqual(aim(release),[-1,0])
    assert.deepEqual(aim(game.input()),[0,0])
  }
})
