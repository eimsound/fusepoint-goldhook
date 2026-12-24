import test from 'node:test'
import assert from 'node:assert/strict'
import {protectMatch} from '../dist/js/shell/match-navigation.js'

function setup({api=true,fine=true}={}){
  const win=new EventTarget(),navigation=api?new EventTarget():undefined
  const entries=[null],notices=[]
  let index=0,dialog='',now=100
  const game={state:{phase:'play'},active:true,phase:'play',fps:true,canvas:new EventTarget()}
  const fire=(target,type,fields={})=>{
    const evt=new Event(type,{cancelable:true})
    for(const [k,v] of Object.entries(fields)){
      if(k==='isTrusted')Object.defineProperty(evt,'isTrusted',{value:v})
      else evt[k]=v
    }
    return !target.dispatchEvent(evt)
  }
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
  return {sync,game,win,fire,drag,navigate,history,notices,move,advance:ms=>{now+=ms},index:()=>index,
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

test('pointer-only and chorded right-drags protect traversal without double-counting paired moves',()=>{
  const t=setup()
  t.sync()
  // Pointer-only stream (when pointerdown is cancelled and mouse events are suppressed).
  t.fire(t.win,'pointerdown',{pointerType:'mouse',button:2,buttons:2})
  t.fire(t.win,'pointermove',{pointerType:'mouse',buttons:2,movementX:-45,movementY:0})
  t.fire(t.win,'pointerup',{pointerType:'mouse',button:2,buttons:0})
  assert.equal(t.navigate(),true)
  assert.equal(t.navigate(),false)

  // Paired pointermove + mousemove with 12px delta must not double-count as 24px.
  t.fire(t.win,'pointerdown',{pointerType:'mouse',button:2,buttons:2})
  t.fire(t.win,'mousedown',{button:2,buttons:2})
  t.fire(t.win,'pointermove',{pointerType:'mouse',buttons:2,movementX:-12,movementY:0})
  t.fire(t.win,'mousemove',{buttons:2,movementX:-12,movementY:0})
  t.fire(t.win,'pointerup',{pointerType:'mouse',button:2,buttons:0})
  t.fire(t.win,'mouseup',{button:2,buttons:0})
  assert.equal(t.navigate(),false)

  // Chorded right-drag (left held first, right joins via buttons=3, right releases via buttons=1).
  t.fire(t.win,'pointerdown',{pointerType:'mouse',button:0,buttons:1})
  t.fire(t.win,'pointermove',{pointerType:'mouse',buttons:3,movementX:-35,movementY:0})
  t.fire(t.win,'pointermove',{pointerType:'mouse',buttons:1,movementX:0,movementY:0})
  assert.equal(t.navigate(),true)

  // Unlocked pointermove falling back to clientX/clientY when movementX is zero.
  t.fire(t.win,'pointerdown',{pointerType:'mouse',button:2,buttons:2,clientX:300,clientY:200})
  t.fire(t.win,'pointermove',{pointerType:'mouse',buttons:2,movementX:0,movementY:0,clientX:250,clientY:200})
  t.fire(t.win,'pointerup',{pointerType:'mouse',button:2,buttons:0,clientX:250,clientY:200})
  assert.equal(t.navigate(),true)
})

test('pointer lock prioritizes gameplay keys, reacquires after loss, and skips buy menu and Esc',async()=>{
  const t=setup()
  let locks=0
  t.game.canvas.requestPointerLock=()=>{locks++;return Promise.resolve()}
  t.sync()

  // Escape, Tab, KeyB and modified keys never request pointer lock.
  for(const fields of [{code:'Escape'},{code:'Tab'},{code:'KeyB'},{code:'KeyW',ctrlKey:true}]){
    t.fire(t.win,'keydown',{isTrusted:true,repeat:false,...fields})
  }
  assert.equal(locks,0)

  // Buy menu open suppresses pointer lock requests.
  t.game.shopping=true
  t.fire(t.win,'keydown',{isTrusted:true,repeat:false,code:'KeyW'})
  assert.equal(locks,0)
  t.game.shopping=false

  // First gameplay key acquires pointer lock.
  t.fire(t.win,'keydown',{isTrusted:true,repeat:false,code:'KeyW'})
  await Promise.resolve()
  assert.equal(locks,1)
  t.win.document.pointerLockElement=t.game.canvas
  t.fire(t.win.document,'pointerlockchange')

  // After lock loss and resume sync with user activation, reacquisition runs cleanly.
  t.win.document.pointerLockElement=null
  t.fire(t.win.document,'pointerlockchange')
  t.win.navigator={userActivation:{isActive:true}}
  t.sync()
  await Promise.resolve()
  assert.equal(locks,2)
})
