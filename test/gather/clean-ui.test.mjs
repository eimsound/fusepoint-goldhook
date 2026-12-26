import test from 'node:test'
import assert from 'node:assert/strict'
import {OrthographicCamera} from '../../dist/vendor/three.js'
import {CARDS,GATHER} from '../../dist/js/gather/cards.js'
import {GatheringBattle} from '../../dist/js/gather/battle.js'
import {actionState} from '../../dist/js/gather/controls.js'
import {Overlay} from '../../dist/js/gather/views/overlay.js'
import {mime} from '../../dist/js/gather/views/icebreak.js'
import {SKITS,marks} from '../../dist/js/gather/games/mime.js'
import {game,snap,endPart} from './helpers.mjs'

// Use the real HUD and input handlers. Only the layout engine is absent.
function mount(t){
  const win=new EventTarget(),doc=new EventTarget(),nodes={}
  function node(){
    const props=new Map(),classes=new Set()
    return Object.assign(new EventTarget(),{
      dataset:{},children:[],parentNode:{},firstElementChild:{},lastElementChild:{},
      classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k),
        toggle:(k,on)=>on?classes.add(k):classes.delete(k)},
      replaceChildren(){this.innerHTML=''},style:{setProperty:(k,v)=>props.set(k,v)},
      setAttribute:(k,v)=>props.set(k,v),getAttribute:k=>props.get(k)
    })
  }
  doc.getElementById=id=>nodes[id]||null
  for(const id of ['battle','port','field','phase','hud','mobile','overlay','gBeat'])nodes[id]=node()
  nodes.overlay.hidden=true
  globalThis.document=doc
  globalThis.addEventListener=win.addEventListener.bind(win)
  t.after(()=>{delete globalThis.document;delete globalThis.addEventListener})
  const b=new GatheringBattle({esc:String,portrait:()=>'',sound:{play(){}}})
  const render=(s,touch=false)=>{
    const p=s.players[0]
    Object.assign(b,{state:s,me:p.id,phase:s.phase,active:true,touchMode:touch})
    for(const id of ['gJ','gK','gRole','gGoal','gGoal2','gClock','gLine','gReveal','gFit0','gFit1','dashKey','fireKey','joystick']){
      nodes[id]=node();nodes[id].parentNode=node()
    }
    nodes.gBids=s.mode==='auction'?Object.assign(node(),{children:Array.from({length:13},node)}):null
    nodes.gRounds=s.parts>1?Object.assign(node(),{children:Array.from({length:s.parts},node)}):null
    b.hud.phase(s,p)
    if(touch&&s.phase==='play')b.hud.touch()
    b.hud.update(s,p)
    return b.hud.nodes
  }
  return {b,win,nodes,render}
}

test('all 30 openings leave the stage uncovered and both layouts keep the live actions and accessible cue',t=>{
  const {render,nodes}=mount(t)
  assert.equal(GATHER.length,30)
  for(const id of GATHER){
    const s=snap(game(id,6,135,1),0),d=actionState(s,s.players[0])
    render({...s,phase:'intro',left:2.17})
    assert.ok(nodes.phase.innerHTML.includes(CARDS[id].name))
    assert.doesNotMatch(nodes.phase.innerHTML,/<p>|<kbd>|gVerbs/)
    assert.equal(nodes.gBeat.textContent,'3')
    for(const touch of [true,false]){
      const el=render(s,touch)
      assert.doesNotMatch(nodes.hud.innerHTML,/gCue|gMove|gMedian|gTrack|WASD|全员协作/)
      assert.doesNotMatch(el.line.textContent,/按住|移到|跟着|再按|按下|undefined|NaN/,id)
      assert.equal(el.line.parentNode.getAttribute('aria-description'),d.tip)
      assert.equal(el.j.lastElementChild.textContent,d.j)
      assert.equal(el.k.lastElementChild.textContent,d.k)
      if(touch)assert.equal(!!el.move.hidden,!d.move)
      else assert.match(nodes.hud.innerHTML,/button[^>]+aria-keyshortcuts="K"/)
    }
  }
})

test('a desktop secondary press holds just K, cancels on lost capture and submits a single action per click',t=>{
  const {b,win,render}=mount(t)
  const {j,k}=render(snap(game('auction',4),0))
  const emit=(target,type,extra={})=>target.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{pointerId:8,pointerType:'mouse',button:0},extra))
  emit(k,'pointerdown')
  const held=b.input()
  assert.equal(held.dash,true)
  assert.equal(held.fire,false)
  assert.deepEqual(held.ops,['bid:1:k'])
  b.spent()
  assert.equal(b.input().dash,true)
  emit(win,'lostpointercapture')
  emit(k,'click',{detail:1})
  assert.equal(b.input().dash,false)
  assert.equal(b.input().ops,undefined)
  emit(j,'click',{detail:0})
  assert.deepEqual(b.input().ops,['bid:1:j'])
  b.spent();b.paused=true
  emit(k,'pointerdown')
  assert.equal(b.input().ops,undefined)
})

test('the two shadow meters retain both thresholds, mark individual success and reset after movement',t=>{
  const {b,render}=mount(t),s=snap(game('shadow',6),0),f=s.field
  f.fit[0]=.49;f.ratio=.80
  const el=render(s)
  assert.equal(el.line.textContent,'')
  assert.deepEqual(el.fit.map(m=>m.getAttribute('aria-valuetext')),['49%，目标 50%','80%，目标 80%'])
  assert.deepEqual(el.fit.map(m=>m.classList.contains('ok')),[false,true])
  f.fit[0]=.5;f.ratio=.29
  b.hud.update(s,s.players[0])
  assert.deepEqual(el.fit.map(m=>m.classList.contains('ok')),[true,false])
})

test('only an actor sees the private mark and the audience sees the same three choices for every key',()=>{
  const g=game('mime',6),noop=()=>{}
  function show(i){
    const s=snap(g,i),p=s.players[i],tags=[],targets=[]
    mime({s,p,f:s.field,cache:{},at:j=>s.players[j],tag:(_,text)=>tags.push(text),prop:noop,sheet:noop,
      cues:{disc:q=>targets.push(q),arrow:noop,impact:noop,box:noop}})
    return {tags,mark:targets.filter(q=>marks.includes(q)),hud:actionState(s,p)}
  }
  const first=show(1)
  for(const key of [0,1,2]){
    g._.secret.key=key
    const actor=show(0),[name,spot]=SKITS[g.field.q][g.field.options[key]]
    assert.deepEqual(actor.mark,[marks[spot]])
    assert.ok(actor.hud.line.includes(name))
    assert.deepEqual(show(1),first)
    assert.ok(first.tags.includes(name))
  }
})

test('a public result expires without covering the next question or exposing its live counts',t=>{
  const {render,b}=mount(t),g=game('minds',6)
  endPart(g)
  const s=snap(g,0),el=render(s)
  assert.ok(el.reveal.textContent)
  assert.match(el.line.textContent,/？/)
  assert.equal(s.field.counts,null)
  s.time=2;b.hud.update(s,s.players[0])
  assert.equal(el.reveal.textContent,'')
  assert.match(el.line.textContent,/？/)
})

test('measured controls displace a goal and the local marker is drawn without a text plaque',()=>{
  const camera=new OrthographicCamera(-8,8,6,-6,.5,120)
  camera.position.z=10;camera.updateMatrixWorld()
  const text=[],c=new Proxy({measureText:()=>({width:28}),fillText:t=>text.push(t)},{get:(o,k)=>o[k]??(()=>{})})
  const layer=new Overlay({getContext:()=>c},{w:800,h:600,camera})
  layer.begin(false,[{x:400,y:300,w:200,h:68}])
  layer.pin({x:4,z:0});layer.label({x:0,z:0},'目标',{priority:6,edge:true})
  layer.draw({actors:new Map(),p:{id:1},s:{phase:'play'}})
  assert.deepEqual(text,['目标'])
  assert.equal(layer.used,2)
  const q=layer.commands.find(q=>!q.marker)
  assert.ok(Math.abs(q.py-300)>34+q.bh/2||Math.abs(q.px-400)>100+q.bw/2)
})
