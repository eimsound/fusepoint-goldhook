import test from 'node:test'
import assert from 'node:assert/strict'
import {ClassicBattle} from '../dist/js/classic/battle.js'

function setup(t){
  const win=new EventTarget(),battle=Object.assign(new EventTarget(),{closest:()=>null})
  const elements={battle,field:new EventTarget(),port:new EventTarget(),overlay:{hidden:true}}
  globalThis.document=Object.assign(new EventTarget(),{getElementById:id=>elements[id],createElement:()=>({}),head:{append(){}}})
  globalThis.addEventListener=win.addEventListener.bind(win)
  t.after(()=>{delete globalThis.document;delete globalThis.addEventListener})
  const game=new ClassicBattle({sound:{}}),state={phase:'play',players:[{id:'me',x:100,y:100},{id:'other',x:100,y:200}]}
  const view={ground:(x,y)=>[x,y],render(s,me,dt,options){this.last=options}}
  Object.assign(game,{active:true,phase:'play',me:'me',state,view})
  function mouse(type,x,y,button=0){
    const target=type==='mouseup'?win:battle
    target.dispatchEvent(Object.assign(new Event(type),{pointerType:'mouse',button,clientX:x,clientY:y}))
  }
  return {game,mouse}
}

const aim=({ax,ay})=>[ax,ay]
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
