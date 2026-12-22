import test from 'node:test'
import assert from 'node:assert/strict'
import {protectMatch} from '../dist/js/shell/match-navigation.js'

function setup({api=true,fine=true}={}){
  const win=new EventTarget(),navigation=api?new EventTarget():undefined
  const entries=[null],notices=[]
  let index=0,dialog='',now=100
  const game={state:{phase:'play'},active:true,phase:'play'}
  const fire=(target,type,fields={})=>!target.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),fields))
  const move=step=>{
    index+=step
    if(navigation)navigation.currentEntry={key:String(index)}
    fire(win,'popstate')
  }
  const history={
    get state(){return entries[index]},
    pushState(state){
      entries.splice(++index,entries.length,state)
      if(navigation)navigation.currentEntry={key:String(index)}
    },
    back:()=>move(-1)
  }
  if(navigation)navigation.currentEntry={key:'0'}
  Object.assign(win,{history,navigation,document:new EventTarget(),matchMedia:()=>({matches:fine}),performance:{now:()=>now}})
  const sync=protectMatch({
    current:()=>game,dialog:()=>dialog,pause:()=>{dialog='pause'},resume:()=>{dialog=''},toast:msg=>notices.push(msg)
  },win)
  const drag=(x=40,buttons=2)=>{
    fire(win,'mousedown',{button:2})
    fire(win,'mousemove',{buttons,movementX:x,movementY:0})
    fire(win,'mouseup',{button:2})
  }
  const navigate=(fields={})=>fire(navigation,'navigate',{
    userInitiated:true,navigationType:'traverse',destination:{key:'0',sameDocument:true},...fields
  })
  return {sync,game,drag,navigate,history,notices,move,advance:ms=>{now+=ms},index:()=>index,
    dialog:()=>dialog,close:()=>{dialog='';sync()},blur:()=>fire(win,'blur')}
}

test('one right drag cancels only the immediate user traversal to the game menu',()=>{
  const t=setup()
  t.sync()
  assert.equal(t.navigate(),false)
  t.drag()
  for(const other of [{destination:{key:'5',sameDocument:true}},{destination:{key:'0',sameDocument:false}},
    {navigationType:'reload'},{userInitiated:false}])assert.equal(t.navigate(other),false)
  assert.equal(t.navigate(),true)
  assert.equal(t.navigate(),false)
  assert.equal(t.notices.length,1)
  assert.equal(t.index(),1)
  for(const clear of [()=>t.advance(300),t.blur,t.sync]){
    t.drag();clear();assert.equal(t.navigate(),false)
  }
  t.drag(10);assert.equal(t.navigate(),false)
  t.drag(100,1);assert.equal(t.navigate(),false)
})

test('a relay keeps a single history step through votes and switches to each new child controller',()=>{
  const t=setup()
  delete t.game.active
  for(let round=0;round<14;round++){
    t.game.state.phase='play'
    t.game.child={active:true,phase:'play'}
    t.sync();t.drag(65,3)
    assert.equal(t.index(),1)
    assert.equal(t.navigate(),true)
    t.game.state.phase='intermission'
    t.game.child=null
    t.sync();t.drag()
    assert.equal(t.navigate(),false)
  }
  t.game.state.phase='result';t.sync();t.sync()
  assert.equal(t.index(),0)
  assert.equal(t.dialog(),'')
})

test('normal Back pauses, Forward resumes and explicit resume restores protection without trapping Back',()=>{
  const t=setup()
  t.sync();t.move(-1)
  assert.equal(t.dialog(),'pause')
  assert.equal(t.index(),0)
  t.move(1)
  assert.equal(t.dialog(),'')
  t.move(-1);t.close()
  assert.equal(t.index(),1)
  t.drag();assert.equal(t.navigate(),true)
  t.move(-1)
  t.game.state=null;t.sync()
  assert.equal(t.index(),0)
})

test('Back still pauses without Navigation API, and touch-only pages and unavailable history stay usable',()=>{
  const t=setup({api:false})
  t.sync();t.drag();t.move(-1)
  assert.equal(t.dialog(),'pause')
  t.close();assert.equal(t.index(),1)
  const touch=setup({fine:false})
  touch.sync();touch.drag()
  assert.equal(touch.index(),0)
  assert.equal(touch.navigate(),false)
  const denied=setup()
  denied.history.pushState=()=>{throw new Error('unavailable')}
  denied.sync();denied.drag()
  assert.equal(denied.navigate(),false)
  denied.game.state=null;denied.sync()
  assert.equal(denied.index(),0)
})
