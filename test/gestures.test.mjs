import test from 'node:test'
import assert from 'node:assert/strict'

test('live game suppresses browser gestures at earliest pointer events without intercepting gameplay or menus',async t=>{
  const battle=new EventTarget(),phase={hidden:true},overlay={hidden:true}
  const elements={battle,phase,overlay}
  const doc=Object.assign(new EventTarget(),{documentElement:{},getElementById:id=>elements[id]})
  globalThis.document=doc
  if(!globalThis.navigator){globalThis.navigator={};t.after(()=>{delete globalThis.navigator})}
  t.after(()=>{delete globalThis.document})
  const {guard}=await import('../dist/js/shell/device.js')
  guard()

  battle.closest=()=>null
  const blocked=(type,data={},target=battle)=>!target.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),data))
  const received=[]
  battle.addEventListener('pointerdown',e=>received.push(e.button))
  for(const button of [0,2,1,3,4]){
    assert.equal(blocked('pointerdown',{button}),button!==0,'pointerdown button '+button)
    assert.equal(blocked('pointerup',{button}),button!==0,'pointerup button '+button)
    assert.equal(blocked('mousedown',{button}),button!==0,'mousedown button '+button)
    assert.equal(blocked('mouseup',{button}),button!==0,'mouseup button '+button)
  }
  assert.deepEqual(received,[0,2,1,3,4])
  for(const type of ['pointermove','mousemove']){
    for(const buttons of [0,1,2,3,4,8,16])assert.equal(blocked(type,{buttons}),buttons>1)
  }
  for(const type of ['wheel','auxclick','contextmenu','dblclick','dragstart','selectstart','gesturestart','gesturechange','gestureend','touchmove'])
    assert.equal(blocked(type),true,type)
  assert.equal(blocked('click'),false)
  assert.equal(blocked('keydown',{key:'Escape'}),false)

  battle.closest=selector=>selector==='[data-scroll]'?battle:null
  assert.equal(blocked('wheel'),false)
  assert.equal(blocked('touchmove',{touches:[{}]}),false)
  assert.equal(blocked('touchmove',{touches:[{},{}]}),true)
  assert.equal(blocked('wheel',{ctrlKey:true}),true)
  assert.equal(blocked('gesturestart'),true)
  battle.closest=()=>null

  // Non-primary drag that began inside #battle stays suppressed across boundary on document.
  assert.equal(blocked('pointerdown',{button:2,buttons:2}),true)
  assert.equal(blocked('pointermove',{buttons:2},doc),true)
  assert.equal(blocked('mousemove',{buttons:2},doc),true)
  assert.equal(blocked('pointerup',{button:2,buttons:0},doc),true)
  assert.equal(blocked('contextmenu',{},doc),true)
  assert.equal(blocked('auxclick',{button:2},doc),true)

  // Without an active #battle drag, document does not globally hijack events.
  doc.dispatchEvent(new Event('pointercancel'))
  assert.equal(blocked('pointermove',{buttons:2},doc),false)
  assert.equal(blocked('pointerup',{button:2},doc),false)
  assert.equal(blocked('contextmenu',{},doc),false)

  // Non-game states (menu/home, phase screen, pause/settings overlay) are never intercepted.
  for(const element of [phase,overlay,battle]){
    element.hidden=element===battle
    for(const type of ['wheel','touchmove','contextmenu','pointerdown','pointerup','mousedown'])
      assert.equal(blocked(type,{button:2}),false)
    assert.equal(blocked('contextmenu',{},doc),false)
    element.hidden=element!==battle
  }
  battle.closest=selector=>selector.includes('input')?{}:null
  assert.equal(blocked('pointerdown',{button:2}),false)
  assert.equal(blocked('contextmenu'),false)
  assert.equal(blocked('selectstart'),false)
})

// Realistic W3C capture -> target -> bubble DOM hierarchy harness.
function createDom({api=true,fine=true}={}){
  class DomNode{
    constructor(tagName,{id='',attrs={},dataset={},ownerDocument=null}={}){
      this.tagName=tagName.toUpperCase()
      this.id=id
      this.attrs={...attrs}
      this.dataset={...dataset}
      this.parentNode=null
      this.children=[]
      this.hidden=false
      this.ownerDocument=ownerDocument
      this.style={}
      this.classList={
        _set:new Set(),
        add(c){this._set.add(c)},
        remove(c){this._set.delete(c)},
        toggle(c,on){if(on===undefined)on=!this._set.has(c);if(on)this._set.add(c);else this._set.delete(c)},
        contains(c){return this._set.has(c)}
      }
      this._listeners=new Map()
      this._captures=new Set()
      this.captureLog=[]
    }
    get parentElement(){return this.parentNode&&this.parentNode.tagName!=='#DOCUMENT'&&this.parentNode.tagName!=='#WINDOW'?this.parentNode:null}
    appendChild(child){
      child.parentNode=this
      this.children.push(child)
      return child
    }
    contains(node){
      for(let cur=node;cur;cur=cur.parentNode)if(cur===this)return true
      return false
    }
    getAttribute(name){return this.attrs[name]??null}
    setAttribute(name,val){this.attrs[name]=String(val)}
    hasAttribute(name){return name in this.attrs}
    matches(selector){
      return selector.split(',').some(raw=>{
        const part=raw.trim()
        if(!part)return false
        if(part.startsWith('#'))return this.id===part.slice(1)
        const attrMatch=part.match(/^\[([^=\]^]+)(?:(\^?=)["']?([^"'\]]+)["']?)?\]$/)
        if(attrMatch){
          const [,name,op,val]=attrMatch
          const actual=name.startsWith('data-')?this.dataset[name.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]??this.attrs[name]:this.attrs[name]
          if(actual===undefined||actual===null)return false
          if(!op)return true
          if(op==='=')return String(actual)===val
          if(op==='^=')return String(actual).startsWith(val)
        }
        return this.tagName===part.toUpperCase()
      })
    }
    closest(selector){
      for(let cur=this;cur&&cur.matches;cur=cur.parentNode)if(cur.matches(selector))return cur
      return null
    }
    addEventListener(type,fn,opts){
      const capture=typeof opts==='boolean'?opts:!!opts?.capture
      const once=typeof opts==='object'&&!!opts?.once
      let list=this._listeners.get(type)
      if(!list){list=[];this._listeners.set(type,list)}
      if(list.some(item=>item.fn===fn&&item.capture===capture))return
      list.push({fn,capture,once})
    }
    removeEventListener(type,fn,opts){
      const capture=typeof opts==='boolean'?opts:!!opts?.capture
      const list=this._listeners.get(type)
      if(!list)return
      const idx=list.findIndex(item=>item.fn===fn&&item.capture===capture)
      if(idx>=0)list.splice(idx,1)
    }
    setPointerCapture(id){this._captures.add(id);this.captureLog.push(['set',id])}
    hasPointerCapture(id){return this._captures.has(id)}
    releasePointerCapture(id){this._captures.delete(id);this.captureLog.push(['release',id])}
    dispatchEvent(evt){
      const path=[]
      for(let cur=this;cur;cur=cur.parentNode)path.unshift(cur)
      let stopProp=false,stopImm=false,prevented=false
      const origPrevent=evt.preventDefault?.bind(evt)
      Object.defineProperties(evt,{
        target:{value:this,configurable:true},
        defaultPrevented:{get:()=>prevented,configurable:true},
        composedPath:{value:()=>[...path].reverse(),configurable:true},
        preventDefault:{value:()=>{if(evt.cancelable){prevented=true;origPrevent?.()}},configurable:true},
        stopPropagation:{value:()=>{stopProp=true},configurable:true},
        stopImmediatePropagation:{value:()=>{stopProp=true;stopImm=true},configurable:true}
      })
      const invoke=(node,phase)=>{
        const list=[...(node._listeners.get(evt.type)||[])]
        Object.defineProperty(evt,'currentTarget',{value:node,configurable:true})
        Object.defineProperty(evt,'eventPhase',{value:phase,configurable:true})
        for(const item of list){
          if(stopImm)break
          if(phase===1&&!item.capture)continue
          if(phase===3&&item.capture)continue
          if(item.once)node.removeEventListener(evt.type,item.fn,item.capture)
          item.fn.call(node,evt)
        }
      }
      for(let i=0;i<path.length-1;i++){
        if(stopProp)break
        invoke(path[i],1)
      }
      if(!stopProp)invoke(this,2)
      if(!stopProp&&evt.bubbles){
        for(let i=path.length-2;i>=0;i--){
          if(stopProp)break
          invoke(path[i],3)
        }
      }
      return !prevented
    }
  }

  let now=100
  const win=new DomNode('#window')
  const doc=new DomNode('#document')
  doc.parentNode=win
  const html=new DomNode('html',{ownerDocument:doc})
  const body=new DomNode('body',{ownerDocument:doc})
  const gameRoot=new DomNode('div',{id:'game',ownerDocument:doc})
  const battle=new DomNode('div',{id:'battle',ownerDocument:doc})
  const port=new DomNode('canvas',{id:'port',ownerDocument:doc})
  const field=new DomNode('canvas',{id:'field',ownerDocument:doc})
  const hud=new DomNode('div',{id:'hud',ownerDocument:doc})
  const pauseBtn=new DomNode('button',{attrs:{'data-act':'pause'},dataset:{act:'pause'},ownerDocument:doc})
  const buyBtn=new DomNode('button',{id:'buyBtn',attrs:{'data-store':'open'},dataset:{store:'open'},ownerDocument:doc})
  const lensBtn=new DomNode('button',{id:'pLens',ownerDocument:doc})
  const fpsGuard=new DomNode('div',{id:'fpsGuard',ownerDocument:doc})
  const fpsGuardSpan=new DomNode('span',{ownerDocument:doc})
  const fpsGuardBtn=new DomNode('button',{attrs:{'data-act':'fpsProtect'},dataset:{act:'fpsProtect'},ownerDocument:doc})
  const noGL=new DomNode('div',{id:'noGL',ownerDocument:doc})
  const mobile=new DomNode('div',{id:'mobile',ownerDocument:doc})
  const fireKey=new DomNode('button',{id:'fireKey',attrs:{'data-pad':'fire'},dataset:{pad:'fire'},ownerDocument:doc})
  const editableInput=new DomNode('input',{id:'chatInput',ownerDocument:doc})
  const editableDiv=new DomNode('div',{id:'editableNote',attrs:{contenteditable:'true'},ownerDocument:doc})
  const phase=new DomNode('div',{id:'phase',ownerDocument:doc});phase.hidden=true
  const overlay=new DomNode('div',{id:'overlay',ownerDocument:doc});overlay.hidden=true
  const outside=new DomNode('div',{id:'outside',ownerDocument:doc})

  doc.appendChild(html);html.appendChild(body);body.appendChild(gameRoot)
  gameRoot.appendChild(battle);gameRoot.appendChild(overlay);gameRoot.appendChild(outside)
  battle.appendChild(port);battle.appendChild(field);battle.appendChild(hud);battle.appendChild(noGL)
  battle.appendChild(mobile);battle.appendChild(editableInput);battle.appendChild(editableDiv);battle.appendChild(phase)
  hud.appendChild(pauseBtn);hud.appendChild(buyBtn);hud.appendChild(lensBtn);hud.appendChild(fpsGuard)
  fpsGuard.appendChild(fpsGuardSpan);fpsGuard.appendChild(fpsGuardBtn)
  mobile.appendChild(fireKey)

  const byId={game:gameRoot,battle,port,field,hud,mobile,phase,overlay,outside,pLens:lensBtn,fireKey,buyBtn,fpsGuard,noGL}
  doc.documentElement=html
  doc.body=body
  doc.hidden=false
  doc.pointerLockElement=null
  doc.getElementById=id=>byId[id]||null
  doc.createElement=tag=>new DomNode(tag,{ownerDocument:doc})
  doc.head={append(){}}
  doc.exitPointerLock=()=>{
    if(doc.pointerLockElement){
      doc.pointerLockElement=null
      doc.dispatchEvent(new Event('pointerlockchange',{bubbles:false,cancelable:false}))
    }
  }

  const navigation=api?new EventTarget():undefined
  const entries=[null]
  let histIdx=0
  const history={
    get state(){return entries[histIdx]},
    pushState(state){
      entries.splice(++histIdx,entries.length,state)
      if(navigation)navigation.currentEntry={key:String(histIdx)}
    },
    back(){
      histIdx--
      if(navigation)navigation.currentEntry={key:String(histIdx)}
      win.dispatchEvent(new Event('popstate',{bubbles:false,cancelable:false}))
    }
  }
  if(navigation)navigation.currentEntry={key:'0'}
  Object.assign(win,{
    document:doc,history,navigation,
    matchMedia:()=>({matches:fine}),
    performance:{now:()=>now},
    navigator:{maxTouchPoints:0,userActivation:{isActive:false}},
    scrollTo(){}
  })

  const nonBubbling=new Set(['blur','pointerlockchange','pointerlockerror','visibilitychange'])
  const emit=(target,type,fields={})=>{
    const bubbles=fields.bubbles??!nonBubbling.has(type)
    const cancelable=fields.cancelable??(type!=='lostpointercapture'&&!nonBubbling.has(type))
    const evt=new Event(type,{bubbles,cancelable})
    for(const [k,v] of Object.entries(fields)){
      if(k==='bubbles'||k==='cancelable')continue
      if(k==='isTrusted')Object.defineProperty(evt,'isTrusted',{value:v,configurable:true})
      else evt[k]=v
    }
    return {evt,notPrevented:target.dispatchEvent(evt)}
  }

  return {
    win,doc,body,battle,field,port,hud,pauseBtn,buyBtn,lensBtn,fpsGuard,fpsGuardSpan,fpsGuardBtn,noGL,mobile,fireKey,
    editableInput,editableDiv,phase,overlay,outside,navigation,history,
    emit,advance:ms=>{now+=ms},now:()=>now,
    lock:on=>{
      doc.pointerLockElement=on?field:null
      doc.dispatchEvent(new Event('pointerlockchange',{bubbles:false,cancelable:false}))
    },
    installGlobals(t){
      const prev={
        window:globalThis.window,
        document:globalThis.document,
        addEventListener:globalThis.addEventListener,
        requestAnimationFrame:globalThis.requestAnimationFrame,
        performance:globalThis.performance,
        innerWidth:globalThis.innerWidth
      }
      globalThis.window=win
      globalThis.document=doc
      globalThis.addEventListener=win.addEventListener.bind(win)
      globalThis.requestAnimationFrame=()=>1
      globalThis.performance=win.performance
      globalThis.innerWidth=1280
      t.after(()=>{
        for(const [k,v] of Object.entries(prev)){
          if(v===undefined)delete globalThis[k]
          else globalThis[k]=v
        }
      })
    }
  }
}

function attachExtensionListeners(target,capture,types){
  const seen=[]
  for(const type of types){
    // Content-script style listener: intentionally ignores event.defaultPrevented!
    target.addEventListener(type,e=>{
      seen.push({type:e.type,button:e.button,buttons:e.buttons,target:e.target?.id||e.target?.tagName,defaultPrevented:e.defaultPrevented})
    },capture)
  }
  return seen
}

const GESTURE_SIGNAL_TYPES=['pointerdown','mousedown','pointermove','mousemove','pointerup','mouseup','contextmenu','auxclick']

test('realistic DOM hierarchy: standalone right-drag and left-first chords suppress extension bubble & preventable capture listeners while preserving Battle and protectMatch',async t=>{
  const dom=createDom()
  dom.installGlobals(t)
  const {guard}=await import('../dist/js/shell/device.js')
  const {Battle}=await import('../dist/js/duel.js')
  const {protectMatch}=await import('../dist/js/shell/match-navigation.js')

  // Content-script listeners registered BEFORE guard (document_start style).
  const earlyWinBubble=attachExtensionListeners(dom.win,false,GESTURE_SIGNAL_TYPES)
  const earlyDocBubble=attachExtensionListeners(dom.doc,false,GESTURE_SIGNAL_TYPES)
  const earlyDocCapture=attachExtensionListeners(dom.doc,true,['contextmenu','auxclick'])

  let dialog=''
  const notices=[]
  const b=new Battle({prefs:{look:1}})
  Object.assign(b,{angle:0,pitch:0,fps:true,active:true,phase:'play',state:{deal:1,phase:'play'}})

  // Register guard BEFORE protectMatch to also prove protectMatch stays order-independent.
  guard(dom.win)
  const sync=protectMatch({
    current:()=>b,dialog:()=>dialog,pause:()=>{dialog='pause'},resume:()=>{dialog=''},toast:m=>notices.push(m)
  },dom.win)
  sync()

  // Content-script listeners registered AFTER guard (document_end / document_idle style).
  const lateWinCapture=attachExtensionListeners(dom.win,true,['contextmenu','auxclick'])
  const lateDocCapture=attachExtensionListeners(dom.doc,true,['contextmenu','auxclick'])
  const lateWinBubble=attachExtensionListeners(dom.win,false,GESTURE_SIGNAL_TYPES)
  const lateDocBubble=attachExtensionListeners(dom.doc,false,GESTURE_SIGNAL_TYPES)

  const navigate=()=>!dom.navigation.dispatchEvent(Object.assign(new Event('navigate',{cancelable:true}),{
    userInitiated:true,navigationType:'traverse',destination:{key:'0',sameDocument:true}
  }))

  // 1) Standalone right-drag inside #field (both pointer stream and compatibility mouse events).
  dom.emit(dom.field,'pointerdown',{pointerType:'mouse',pointerId:1,button:2,buttons:2,clientX:300,clientY:200})
  dom.emit(dom.field,'contextmenu',{button:2,buttons:2})
  assert.equal(b.input().ads,true)
  assert.equal(dom.battle.hasPointerCapture(1),true)

  dom.emit(dom.field,'pointermove',{pointerType:'mouse',pointerId:1,buttons:2,movementX:-50,movementY:10,clientX:250,clientY:210})
  dom.emit(dom.field,'mousemove',{buttons:2,movementX:-50,movementY:10,clientX:250,clientY:210})
  assert.ok(b.angle<0,'Battle turned during right-drag')

  dom.emit(dom.field,'pointerup',{pointerType:'mouse',pointerId:1,button:2,buttons:0,clientX:250,clientY:210})
  dom.emit(dom.field,'mouseup',{button:2,buttons:0,clientX:250,clientY:210})
  dom.emit(dom.field,'contextmenu',{button:2,buttons:0})
  dom.emit(dom.field,'auxclick',{button:2,buttons:0})

  assert.equal(b.input().ads,false,'ADS released cleanly with no stuck button')
  assert.equal(dom.battle.hasPointerCapture(1),false,'capture released on right up')
  assert.equal(navigate(),true,'protectMatch saw right-drag and blocked mistaken Back')
  assert.equal(notices.length,1)

  // Every bubble extension (early & late) saw ZERO events; early/late capture saw ZERO contextmenu/auxclick.
  assert.deepEqual(earlyWinBubble,[])
  assert.deepEqual(earlyDocBubble,[])
  assert.deepEqual(lateWinBubble,[])
  assert.deepEqual(lateDocBubble,[])
  assert.deepEqual(earlyDocCapture,[])
  assert.deepEqual(lateDocCapture,[])
  assert.deepEqual(lateWinCapture,[])

  // 2) Left-first chord (hold left -> add right -> drag -> release right first -> release left).
  dom.advance(300)
  const angleBefore=b.angle
  dom.emit(dom.field,'pointerdown',{pointerType:'mouse',pointerId:2,button:0,buttons:1,clientX:200,clientY:200})
  dom.emit(dom.field,'mousedown',{button:0,buttons:1,clientX:200,clientY:200})
  assert.ok(b.input().fire&&!b.input().ads)

  dom.emit(dom.field,'pointermove',{pointerType:'mouse',pointerId:2,button:2,buttons:3,movementX:0,movementY:0,clientX:200,clientY:200})
  dom.emit(dom.field,'mousedown',{button:2,buttons:3,clientX:200,clientY:200})
  dom.emit(dom.field,'contextmenu',{button:2,buttons:3})
  assert.ok(b.input().fire&&b.input().ads)
  assert.equal(dom.battle.hasPointerCapture(2),true)

  dom.emit(dom.field,'pointermove',{pointerType:'mouse',pointerId:2,buttons:3,movementX:40,movementY:0,clientX:240,clientY:200})
  dom.emit(dom.field,'mousemove',{buttons:3,movementX:40,movementY:0,clientX:240,clientY:200})
  assert.ok(b.angle>angleBefore)

  // Release right first while keeping left held -> ADS off AND pointer capture released!
  b.spent()
  dom.emit(dom.field,'pointermove',{pointerType:'mouse',pointerId:2,button:2,buttons:1,movementX:0,movementY:0,clientX:240,clientY:200})
  dom.emit(dom.field,'mouseup',{button:2,buttons:1,clientX:240,clientY:200})
  dom.emit(dom.field,'contextmenu',{button:2,buttons:1})
  dom.emit(dom.field,'auxclick',{button:2,buttons:1})
  assert.equal(b.input().ads,false,'ADS released when right leaves chord')
  assert.equal(b.input().fire,true,'left fire stays active')
  assert.equal(dom.battle.hasPointerCapture(2),false,'capture released when right leaves chord')

  // Finally release left.
  dom.emit(dom.field,'pointerup',{pointerType:'mouse',pointerId:2,button:0,buttons:0,clientX:240,clientY:200})
  dom.emit(dom.field,'mouseup',{button:0,buttons:0,clientX:240,clientY:200})
  assert.ok(!b.input().fire&&!b.input().ads)

  // Bubble extensions saw ONLY the primary button=0 press/release, NEVER any right-button or chorded signals.
  for(const log of [earlyWinBubble,earlyDocBubble,lateWinBubble,lateDocBubble]){
    assert.deepEqual(log.map(e=>`${e.type}:${e.button}:${e.buttons}`),[
      'pointerdown:0:1','mousedown:0:1','pointerup:0:0','mouseup:0:0'
    ])
  }
  assert.deepEqual(earlyDocCapture,[])
  assert.deepEqual(lateDocCapture,[])
  assert.deepEqual(lateWinCapture,[])

  // 3) Left-first chord releasing LEFT first, then RIGHT.
  earlyWinBubble.length=earlyDocBubble.length=lateWinBubble.length=lateDocBubble.length=0
  dom.emit(dom.field,'pointerdown',{pointerType:'mouse',pointerId:3,button:0,buttons:1})
  dom.emit(dom.field,'mousedown',{button:0,buttons:1})
  dom.emit(dom.field,'pointermove',{pointerType:'mouse',pointerId:3,button:2,buttons:3,movementX:0,movementY:0})
  dom.emit(dom.field,'mousedown',{button:2,buttons:3})
  dom.emit(dom.field,'pointermove',{pointerType:'mouse',pointerId:3,buttons:3,movementX:20,movementY:0})
  dom.emit(dom.field,'mousemove',{buttons:3,movementX:20,movementY:0})
  b.spent()
  dom.emit(dom.field,'pointermove',{pointerType:'mouse',pointerId:3,button:0,buttons:2,movementX:0,movementY:0})
  dom.emit(dom.field,'mouseup',{button:0,buttons:2})
  assert.equal(b.input().fire,false)
  assert.equal(b.input().ads,true)
  dom.emit(dom.field,'pointerup',{pointerType:'mouse',pointerId:3,button:2,buttons:0})
  dom.emit(dom.field,'mouseup',{button:2,buttons:0})
  dom.emit(dom.field,'contextmenu',{button:2,buttons:0})
  dom.emit(dom.field,'auxclick',{button:2,buttons:0})
  assert.ok(!b.input().fire&&!b.input().ads)
  assert.equal(dom.battle.hasPointerCapture(3),false)
  for(const log of [earlyWinBubble,earlyDocBubble,lateWinBubble,lateDocBubble]){
    assert.equal(log.some(e=>e.button===2||e.type==='contextmenu'||e.type==='auxclick'||e.type==='mousemove'||e.type==='pointermove'),false)
  }
})

test('realistic DOM hierarchy: outside drag continuation and trailing paired mouseup/contextmenu/auxclick never escape capture or bubble extensions',async t=>{
  const dom=createDom()
  dom.installGlobals(t)
  const {guard}=await import('../dist/js/shell/device.js')
  const {Battle}=await import('../dist/js/duel.js')
  const {protectMatch}=await import('../dist/js/shell/match-navigation.js')

  const earlyWinBubble=attachExtensionListeners(dom.win,false,GESTURE_SIGNAL_TYPES)
  const earlyDocBubble=attachExtensionListeners(dom.doc,false,GESTURE_SIGNAL_TYPES)
  const earlyDocCapture=attachExtensionListeners(dom.doc,true,GESTURE_SIGNAL_TYPES)

  const b=new Battle({prefs:{look:1}})
  Object.assign(b,{angle:0,pitch:0,fps:true,active:true,phase:'play',state:{deal:1,phase:'play'}})
  let dialog=''
  guard(dom.win)
  const sync=protectMatch({current:()=>b,dialog:()=>dialog,pause:()=>{dialog='pause'},resume:()=>{dialog=''},toast(){}},dom.win)
  sync()

  const lateWinCapture=attachExtensionListeners(dom.win,true,GESTURE_SIGNAL_TYPES)
  const lateDocCapture=attachExtensionListeners(dom.doc,true,GESTURE_SIGNAL_TYPES)
  const lateWinBubble=attachExtensionListeners(dom.win,false,GESTURE_SIGNAL_TYPES)
  const lateDocBubble=attachExtensionListeners(dom.doc,false,GESTURE_SIGNAL_TYPES)

  const navigate=()=>!dom.navigation.dispatchEvent(Object.assign(new Event('navigate',{cancelable:true}),{
    userInitiated:true,navigationType:'traverse',destination:{key:'0',sameDocument:true}
  }))

  // Case A: Standalone right-drag crosses outside #battle; pointerup clears dragActive -> paired mouseup/contextmenu/auxclick MUST STILL be suppressed!
  dom.emit(dom.field,'pointerdown',{pointerType:'mouse',pointerId:1,button:2,buttons:2,clientX:100,clientY:100})
  assert.equal(b.input().ads,true)
  earlyDocCapture.length=lateWinCapture.length=lateDocCapture.length=0

  dom.emit(dom.outside,'pointermove',{pointerType:'mouse',pointerId:1,buttons:2,movementX:-40,movementY:0,clientX:60,clientY:100})
  dom.emit(dom.outside,'mousemove',{buttons:2,movementX:-40,movementY:0,clientX:60,clientY:100})
  dom.emit(dom.outside,'pointerup',{pointerType:'mouse',pointerId:1,button:2,buttons:0,clientX:60,clientY:100})
  dom.emit(dom.outside,'mouseup',{button:2,buttons:0,clientX:60,clientY:100})
  dom.emit(dom.outside,'contextmenu',{button:2,buttons:0})
  dom.emit(dom.outside,'auxclick',{button:2,buttons:0})

  assert.equal(b.input().ads,false,'Battle released ADS on suppressed outside release')
  assert.equal(dom.battle.hasPointerCapture(1),false)
  assert.equal(navigate(),true,'protectMatch still blocks Back traversal after outside drag')
  for(const log of [earlyWinBubble,earlyDocBubble,earlyDocCapture,lateWinCapture,lateDocCapture,lateWinBubble,lateDocBubble]){
    assert.deepEqual(log,[])
  }

  // Case B: Left-first chord crosses outside #battle; chorded pointermove(buttons=1) -> paired outside mouseup(2,buttons=1) MUST NOT escape!
  dom.advance(300)
  dom.emit(dom.field,'pointerdown',{pointerType:'mouse',pointerId:2,button:0,buttons:1,clientX:100,clientY:100})
  dom.emit(dom.field,'mousedown',{button:0,buttons:1,clientX:100,clientY:100})
  dom.emit(dom.field,'pointermove',{pointerType:'mouse',pointerId:2,button:2,buttons:3,movementX:0,movementY:0,clientX:100,clientY:100})
  dom.emit(dom.field,'mousedown',{button:2,buttons:3,clientX:100,clientY:100})
  assert.ok(b.input().fire&&b.input().ads)
  for(const log of [earlyWinBubble,earlyDocBubble,earlyDocCapture,lateWinCapture,lateDocCapture,lateWinBubble,lateDocBubble])log.length=0

  dom.emit(dom.outside,'pointermove',{pointerType:'mouse',pointerId:2,buttons:3,movementX:-50,movementY:0,clientX:50,clientY:100})
  dom.emit(dom.outside,'mousemove',{buttons:3,movementX:-50,movementY:0,clientX:50,clientY:100})
  b.spent()
  dom.emit(dom.outside,'pointermove',{pointerType:'mouse',pointerId:2,button:2,buttons:1,movementX:0,movementY:0,clientX:50,clientY:100})
  dom.emit(dom.outside,'mouseup',{button:2,buttons:1,clientX:50,clientY:100})
  dom.emit(dom.outside,'contextmenu',{button:2,buttons:1})
  dom.emit(dom.outside,'auxclick',{button:2,buttons:1})

  assert.equal(b.input().ads,false,'ADS released on outside chorded release')
  assert.equal(b.input().fire,true,'left fire stays held after outside right release')
  assert.equal(dom.battle.hasPointerCapture(2),false,'capture released when right leaves chord outside')
  assert.equal(navigate(),true,'protectMatch still blocks Back traversal after outside chord drag')
  for(const log of [earlyWinBubble,earlyDocBubble,earlyDocCapture,lateWinCapture,lateDocCapture,lateWinBubble,lateDocBubble]){
    assert.deepEqual(log,[])
  }

  // Left release outside still finishes fire normally.
  dom.emit(dom.outside,'pointerup',{pointerType:'mouse',pointerId:2,button:0,buttons:0})
  dom.emit(dom.outside,'mouseup',{button:0,buttons:0})
  assert.equal(b.input().fire,false)

  // Case C: A fresh right-click starting OUTSIDE #battle immediately clears trailing window and passes through normally.
  for(const log of [earlyWinBubble,lateWinCapture])log.length=0
  const downRes=dom.emit(dom.outside,'pointerdown',{pointerType:'mouse',pointerId:3,button:2,buttons:2})
  const upRes=dom.emit(dom.outside,'pointerup',{pointerType:'mouse',pointerId:3,button:2,buttons:0})
  const menuRes=dom.emit(dom.outside,'contextmenu',{button:2,buttons:0})
  assert.equal(downRes.notPrevented,true)
  assert.equal(upRes.notPrevented,true)
  assert.equal(menuRes.notPrevented,true)
  assert.deepEqual(earlyWinBubble.map(e=>e.type),['pointerdown','pointerup','contextmenu'])
  assert.deepEqual(lateWinCapture.map(e=>e.type),['pointerdown','pointerup','contextmenu'])
})

test('realistic DOM hierarchy: locked, unavailable, and denied pointer lock keep turning and ADS intact without double moves or extension leaks',async t=>{
  for(const mode of ['locked','unavailable','denied']){
    const dom=createDom()
    dom.installGlobals(t)
    const {guard}=await import('../dist/js/shell/device.js')
    const {Battle}=await import('../dist/js/duel.js')

    if(mode==='locked'){
      dom.field.requestPointerLock=()=>{dom.lock(true);return Promise.resolve()}
    }else if(mode==='unavailable'){
      dom.field.requestPointerLock=undefined
    }else{
      dom.field.requestPointerLock=()=>Promise.reject(new DOMException('Denied','NotAllowedError'))
    }

    const winBubble=attachExtensionListeners(dom.win,false,GESTURE_SIGNAL_TYPES)
    const docBubble=attachExtensionListeners(dom.doc,false,GESTURE_SIGNAL_TYPES)
    const earlyDocCapture=attachExtensionListeners(dom.doc,true,['contextmenu','auxclick'])

    guard(dom.win)
    const lateWinCapture=attachExtensionListeners(dom.win,true,['contextmenu','auxclick'])
    const b=new Battle({prefs:{look:1}})
    Object.assign(b,{angle:0,pitch:0,fps:true,active:true,phase:'play',state:{deal:1,phase:'play'}})

    dom.emit(dom.field,'pointerdown',{pointerType:'mouse',pointerId:1,button:2,buttons:2})
    await Promise.resolve()
    assert.equal(b.input().ads,true,mode+': ADS active')
    assert.equal(dom.doc.pointerLockElement===dom.field,mode==='locked',mode+': lock state')

    const a0=b.angle
    dom.emit(dom.field,'pointermove',{pointerType:'mouse',pointerId:1,buttons:2,movementX:100,movementY:0})
    dom.emit(dom.field,'mousemove',{buttons:2,movementX:100,movementY:0})
    const expectedDelta=.00165*100
    assert.ok(Math.abs((b.angle-a0)-expectedDelta)<1e-8,mode+': turned exactly once without double move')

    dom.emit(dom.field,'pointerup',{pointerType:'mouse',pointerId:1,button:2,buttons:0})
    dom.emit(dom.field,'mouseup',{button:2,buttons:0})
    dom.emit(dom.field,'contextmenu',{button:2,buttons:0})
    dom.emit(dom.field,'auxclick',{button:2,buttons:0})

    assert.equal(b.input().ads,false,mode+': ADS released')
    assert.deepEqual(winBubble,[],mode+': window bubble saw nothing')
    assert.deepEqual(docBubble,[],mode+': document bubble saw nothing')
    assert.deepEqual(earlyDocCapture,[],mode+': early document capture saw no contextmenu/auxclick')
    assert.deepEqual(lateWinCapture,[],mode+': late window capture saw no contextmenu/auxclick')
  }
})

test('realistic DOM hierarchy: BaseBattle and ClassicBattle get full down/move/up, inactive siblings never uncapture, and non-live/editable UI stays completely exempt',async t=>{
  const dom=createDom()
  dom.installGlobals(t)
  const {guard}=await import('../dist/js/shell/device.js')
  const {BaseBattle}=await import('../dist/js/play/base.js')
  const {ClassicBattle}=await import('../dist/js/classic/battle.js')

  const winBubble=attachExtensionListeners(dom.win,false,GESTURE_SIGNAL_TYPES)
  const docBubble=attachExtensionListeners(dom.doc,false,GESTURE_SIGNAL_TYPES)
  const earlyDocCapture=attachExtensionListeners(dom.doc,true,['contextmenu','auxclick'])

  guard(dom.win)
  const lateWinCapture=attachExtensionListeners(dom.win,true,['contextmenu','auxclick'])

  // Active BaseBattle + inactive sibling ClassicBattle sharing #battle (as in PartyBattle).
  const base=new BaseBattle({prefs:{look:1},send(){},draw(){}})
  Object.assign(base,{active:true,phase:'play',state:{deal:1}})
  const classic=new ClassicBattle({sound:{}})
  const view={stage:{},actors:{heroes:new Map()},ground:(x,y)=>[x,y],render(){}}
  Object.assign(classic,{active:false,phase:'',me:'me',state:{mode:'ball',phase:'play',players:[{id:'me',x:100,y:100}]},view})

  // BaseBattle right-drag acquires capture; an unrelated pointerup/mouseup must NOT let inactive classic release base's capture.
  const startYaw=base.yaw
  dom.emit(dom.field,'pointerdown',{pointerType:'mouse',pointerId:10,button:2,buttons:2})
  assert.equal(base.input().dash,true)
  assert.equal(dom.battle.hasPointerCapture(10),true)
  base.spent()
  // Another pointer releases (or chorded left release): inactive sibling must not uncapture pointerId 10!
  dom.emit(dom.field,'pointerup',{pointerType:'mouse',pointerId:10,button:0,buttons:2})
  assert.equal(dom.battle.hasPointerCapture(10),true,'inactive sibling did not steal/release active capture')
  dom.emit(dom.field,'pointermove',{pointerType:'mouse',pointerId:10,buttons:2,movementX:50,movementY:0})
  assert.ok(base.yaw>startYaw)
  dom.emit(dom.outside,'pointerup',{pointerType:'mouse',pointerId:10,button:2,buttons:0})
  dom.emit(dom.outside,'mouseup',{button:2,buttons:0})
  dom.emit(dom.outside,'contextmenu',{button:2,buttons:0})
  assert.equal(base.input().dash,false)
  assert.equal(dom.battle.hasPointerCapture(10),false)
  assert.equal(winBubble.filter(e=>e.button!==0).length,0)
  assert.equal(docBubble.filter(e=>e.button!==0).length,0)
  assert.deepEqual(earlyDocCapture,[])
  assert.deepEqual(lateWinCapture,[])

  // Switch active controller to ClassicBattle.
  base.active=false;base.phase=''
  classic.active=true;classic.phase='play'
  winBubble.length=docBubble.length=lateWinCapture.length=0

  dom.emit(dom.field,'pointerdown',{pointerType:'mouse',pointerId:11,button:2,buttons:2,clientX:200,clientY:100})
  assert.equal(classic.input().dash,true)
  assert.equal(classic.input().ax,1)
  classic.spent()
  dom.emit(dom.field,'pointerup',{pointerType:'mouse',pointerId:11,button:2,buttons:0,clientX:200,clientY:100})
  dom.emit(dom.field,'contextmenu',{button:2,buttons:0})
  assert.equal(classic.input().dash,false)
  assert.deepEqual(winBubble,[])
  assert.deepEqual(docBubble,[])
  assert.deepEqual(lateWinCapture,[])

  // Live HUD left-click still reaches document (used by launch.js [data-act] delegation).
  const docClicks=[]
  dom.doc.addEventListener('click',e=>docClicks.push(e.target.dataset.act))
  dom.emit(dom.pauseBtn,'click',{button:0})
  assert.deepEqual(docClicks,['pause'])

  // Non-live UI (pause overlay, buy store/phase, lobby) and editable UI are completely exempt.
  for(const scenario of ['overlay','phase','lobby','input','contenteditable']){
    winBubble.length=docBubble.length=lateWinCapture.length=0
    dom.battle.hidden=scenario==='lobby'
    dom.phase.hidden=scenario!=='phase'
    dom.overlay.hidden=scenario!=='overlay'
    const target=scenario==='input'?dom.editableInput:scenario==='contenteditable'?dom.editableDiv:dom.field
    const rDown=dom.emit(target,'pointerdown',{pointerType:'mouse',pointerId:20,button:2,buttons:2})
    const rMove=dom.emit(target,'pointermove',{pointerType:'mouse',pointerId:20,buttons:2,movementX:20})
    const rUp=dom.emit(target,'pointerup',{pointerType:'mouse',pointerId:20,button:2,buttons:0})
    const rMenu=dom.emit(target,'contextmenu',{button:2,buttons:0})
    const rAux=dom.emit(target,'auxclick',{button:2,buttons:0})
    assert.ok(rDown.notPrevented&&rMove.notPrevented&&rUp.notPrevented&&rMenu.notPrevented&&rAux.notPrevented,scenario+': not prevented')
    assert.deepEqual(winBubble.map(e=>e.type),['pointerdown','pointermove','pointerup','contextmenu','auxclick'],scenario+': window bubble intact')
    assert.deepEqual(lateWinCapture.map(e=>e.type),['contextmenu','auxclick'],scenario+': capture intact')
  }
})

test('live FPS canvas window-capture blocks document capture ignoring defaultPrevented across locked, denied, and mixed chords without duplicate motion',async t=>{
  for(const lockMode of ['locked','denied']){
    for(const order of ['guard-first','protect-first']){
      const dom=createDom()
      dom.installGlobals(t)
      const {guard}=await import('../dist/js/shell/device.js')
      const {Battle}=await import('../dist/js/duel.js')
      const {protectMatch}=await import('../dist/js/shell/match-navigation.js')

      if(lockMode==='locked'){
        dom.field.requestPointerLock=()=>{dom.lock(true);return Promise.resolve()}
      }else{
        dom.field.requestPointerLock=()=>Promise.reject(new DOMException('Denied','NotAllowedError'))
      }

      // Document-capture content script registered BEFORE page scripts (document_start), ignoring defaultPrevented!
      const earlyDocCapture=attachExtensionListeners(dom.doc,true,GESTURE_SIGNAL_TYPES)
      const earlyDocBubble=attachExtensionListeners(dom.doc,false,GESTURE_SIGNAL_TYPES)
      const earlyWinBubble=attachExtensionListeners(dom.win,false,GESTURE_SIGNAL_TYPES)

      let dialog='',gestures=0
      const notices=[]
      const b=new Battle({prefs:{look:1},onPlayGesture:()=>{gestures++}})
      Object.assign(b,{angle:0,pitch:0,fps:true,active:true,phase:'play',state:{deal:1,phase:'play'}})

      const mountProtect=()=>protectMatch({
        current:()=>b,dialog:()=>dialog,pause:()=>{dialog='pause'},resume:()=>{dialog=''},toast:m=>notices.push(m)
      },dom.win)
      let sync
      if(order==='guard-first'){guard(dom.win);sync=mountProtect()}
      else{sync=mountProtect();guard(dom.win)}
      sync()

      const lateWinCapture=attachExtensionListeners(dom.win,true,GESTURE_SIGNAL_TYPES)
      const lateDocCapture=attachExtensionListeners(dom.doc,true,GESTURE_SIGNAL_TYPES)
      const lateDocBubble=attachExtensionListeners(dom.doc,false,GESTURE_SIGNAL_TYPES)
      const lateWinBubble=attachExtensionListeners(dom.win,false,GESTURE_SIGNAL_TYPES)
      const allExt=[earlyDocCapture,earlyDocBubble,earlyWinBubble,lateWinCapture,lateDocCapture,lateDocBubble,lateWinBubble]
      const clearExt=()=>{for(const l of allExt)l.length=0}
      const navigate=()=>!dom.navigation.dispatchEvent(Object.assign(new Event('navigate',{cancelable:true}),{
        userInitiated:true,navigationType:'traverse',destination:{key:'0',sameDocument:true}
      }))
      const label=`${lockMode}/${order}`

      // 1) Standalone right-drag trajectory (pointerdown + pointermove + paired mousemove + pointerup + mouseup + contextmenu + auxclick).
      dom.emit(dom.field,'pointerdown',{pointerType:'mouse',pointerId:1,button:2,buttons:2,clientX:300,clientY:200})
      await Promise.resolve()
      assert.equal(b.input().ads,true,label+': ADS active')
      assert.equal(gestures,1,label+': onPlayGesture fired once on direct-routed pointerdown')
      assert.equal(dom.doc.pointerLockElement===dom.field,lockMode==='locked',label+': lock state')
      assert.equal(dom.battle.hasPointerCapture(1),lockMode!=='locked',label+': capture active when unlocked')

      const a0=b.angle
      dom.emit(dom.field,'pointermove',{pointerType:'mouse',pointerId:1,button:-1,buttons:2,movementX:-60,movementY:0,clientX:240,clientY:200})
      dom.emit(dom.field,'mousemove',{button:0,buttons:2,movementX:-60,movementY:0,clientX:240,clientY:200})
      assert.ok(Math.abs((b.angle-a0)-(-60*.00165))<1e-8,label+': single-delta turn with zero duplicate motion')

      dom.emit(dom.field,'pointerup',{pointerType:'mouse',pointerId:1,button:2,buttons:0,clientX:240,clientY:200})
      dom.emit(dom.field,'mouseup',{button:2,buttons:0,clientX:240,clientY:200})
      dom.emit(dom.field,'contextmenu',{button:2,buttons:0})
      dom.emit(dom.field,'auxclick',{button:2,buttons:0})
      assert.equal(b.input().ads,false,label+': ADS released')
      assert.equal(dom.battle.hasPointerCapture(1),false,label+': capture released')
      assert.equal(navigate(),true,label+': protectMatch saw direct-routed right-drag')
      for(const log of allExt)assert.deepEqual(log,[],label+': standalone right-drag zero leaks to capture/bubble')

      // 2) Left-first chord (unlocked compatibility mousedown/mousemove/mouseup), releasing LEFT while RIGHT is still held!
      dom.lock(false)
      dom.advance(300)
      clearExt()
      dom.emit(dom.field,'pointerdown',{pointerType:'mouse',pointerId:2,button:0,buttons:1,clientX:200,clientY:200})
      dom.emit(dom.field,'mousedown',{button:0,buttons:1,clientX:200,clientY:200})
      await Promise.resolve()
      assert.ok(b.input().fire&&!b.input().ads,label+': left-first primary fires')

      // Right joins (test mousedown BEFORE pointermove as real Chrome may order them).
      dom.emit(dom.field,'mousedown',{button:2,buttons:3,clientX:200,clientY:200})
      dom.emit(dom.field,'pointermove',{pointerType:'mouse',pointerId:2,button:2,buttons:3,movementX:0,movementY:0,clientX:200,clientY:200})
      await Promise.resolve()
      assert.ok(b.input().fire&&b.input().ads,label+': chord adds ADS')
      assert.equal(dom.battle.hasPointerCapture(2),lockMode!=='locked',label+': capture acquired on chord when unlocked')

      const a1=b.angle
      dom.emit(dom.field,'pointermove',{pointerType:'mouse',pointerId:2,button:-1,buttons:3,movementX:50,movementY:0,clientX:250,clientY:200})
      dom.emit(dom.field,'mousemove',{button:0,buttons:3,movementX:50,movementY:0,clientX:250,clientY:200})
      assert.ok(Math.abs((b.angle-a1)-(50*.00165))<1e-8,label+': chord turned once without duplicate motion')

      // Release LEFT while RIGHT stays held -> mouseup(0, buttons=2) must NOT leak to docCapture OR docBubble OR winBubble!
      b.spent()
      dom.emit(dom.field,'pointermove',{pointerType:'mouse',pointerId:2,button:0,buttons:2,movementX:0,movementY:0,clientX:250,clientY:200})
      dom.emit(dom.field,'mouseup',{button:0,buttons:2,clientX:250,clientY:200})
      assert.ok(!b.input().fire&&b.input().ads,label+': left release clears fire, keeps ADS')

      // Release RIGHT -> clears ADS and capture.
      dom.emit(dom.field,'pointerup',{pointerType:'mouse',pointerId:2,button:2,buttons:0,clientX:250,clientY:200})
      dom.emit(dom.field,'mouseup',{button:2,buttons:0,clientX:250,clientY:200})
      dom.emit(dom.field,'contextmenu',{button:2,buttons:0})
      dom.emit(dom.field,'auxclick',{button:2,buttons:0})
      assert.ok(!b.input().fire&&!b.input().ads,label+': both buttons cleared')
      assert.equal(dom.battle.hasPointerCapture(2),false)
      for(const log of allExt){
        assert.deepEqual(log.map(e=>`${e.type}:${e.button}:${e.buttons}`),['pointerdown:0:1','mousedown:0:1'],
          label+': left-first chord (left-up while right held) only saw initial primary press')
      }

      // 3) Left-first chord releasing RIGHT first (mouseup before trailing pointermove(button=2,buttons=1)), then LEFT.
      dom.lock(false)
      dom.advance(300)
      clearExt()
      dom.emit(dom.field,'pointerdown',{pointerType:'mouse',pointerId:3,button:0,buttons:1,clientX:200,clientY:200})
      dom.emit(dom.field,'mousedown',{button:0,buttons:1,clientX:200,clientY:200})
      dom.emit(dom.field,'pointermove',{pointerType:'mouse',pointerId:3,button:2,buttons:3,movementX:0,movementY:0,clientX:200,clientY:200})
      dom.emit(dom.field,'mousedown',{button:2,buttons:3,clientX:200,clientY:200})
      dom.emit(dom.field,'pointermove',{pointerType:'mouse',pointerId:3,button:-1,buttons:3,movementX:-40,movementY:0,clientX:160,clientY:200})
      dom.emit(dom.field,'mousemove',{button:0,buttons:3,movementX:-40,movementY:0,clientX:160,clientY:200})
      b.spent()
      dom.emit(dom.field,'mouseup',{button:2,buttons:1,clientX:160,clientY:200})
      dom.emit(dom.field,'pointermove',{pointerType:'mouse',pointerId:3,button:2,buttons:1,movementX:0,movementY:0,clientX:160,clientY:200})
      dom.emit(dom.field,'contextmenu',{button:2,buttons:1})
      dom.emit(dom.field,'auxclick',{button:2,buttons:1})
      assert.ok(b.input().fire&&!b.input().ads,label+': right release clears ADS, keeps fire')
      assert.equal(dom.battle.hasPointerCapture(3),false)
      dom.emit(dom.field,'pointerup',{pointerType:'mouse',pointerId:3,button:0,buttons:0,clientX:160,clientY:200})
      dom.emit(dom.field,'mouseup',{button:0,buttons:0,clientX:160,clientY:200})
      assert.ok(!b.input().fire&&!b.input().ads)
      for(const log of allExt){
        assert.deepEqual(log.map(e=>`${e.type}:${e.button}:${e.buttons}`),['pointerdown:0:1','mousedown:0:1','pointerup:0:0','mouseup:0:0'],
          label+': left-first chord (right-up first) saw zero secondary events')
      }

      // 4) Right-first chord (right down -> left down -> drag -> left up -> right up) sees ZERO events anywhere.
      dom.lock(false)
      dom.advance(300)
      clearExt()
      dom.emit(dom.field,'pointerdown',{pointerType:'mouse',pointerId:4,button:2,buttons:2,clientX:200,clientY:200})
      dom.emit(dom.field,'pointermove',{pointerType:'mouse',pointerId:4,button:0,buttons:3,movementX:0,movementY:0,clientX:200,clientY:200})
      dom.emit(dom.field,'mousedown',{button:0,buttons:3,clientX:200,clientY:200})
      assert.ok(b.input().fire&&b.input().ads,label+': right-first chord fires + ADS')
      dom.emit(dom.field,'pointermove',{pointerType:'mouse',pointerId:4,button:-1,buttons:3,movementX:30,movementY:0,clientX:230,clientY:200})
      dom.emit(dom.field,'mousemove',{button:0,buttons:3,movementX:30,movementY:0,clientX:230,clientY:200})
      b.spent()
      dom.emit(dom.field,'pointermove',{pointerType:'mouse',pointerId:4,button:0,buttons:2,movementX:0,movementY:0,clientX:230,clientY:200})
      dom.emit(dom.field,'mouseup',{button:0,buttons:2,clientX:230,clientY:200})
      assert.ok(!b.input().fire&&b.input().ads)
      dom.emit(dom.field,'pointerup',{pointerType:'mouse',pointerId:4,button:2,buttons:0,clientX:230,clientY:200})
      dom.emit(dom.field,'mouseup',{button:2,buttons:0,clientX:230,clientY:200})
      dom.emit(dom.field,'contextmenu',{button:2,buttons:0})
      dom.emit(dom.field,'auxclick',{button:2,buttons:0})
      assert.ok(!b.input().fire&&!b.input().ads)
      for(const log of allExt)assert.deepEqual(log,[],label+': right-first chord zero leaks to capture/bubble')
    }
  }
})

test('live FPS window-capture never swallows touch, primary-only, controls, store, #fpsGuard, editables, non-FPS modes or navigation',async t=>{
  const dom=createDom()
  dom.installGlobals(t)
  const {guard}=await import('../dist/js/shell/device.js')
  const {Battle}=await import('../dist/js/duel.js')

  const docCapture=attachExtensionListeners(dom.doc,true,GESTURE_SIGNAL_TYPES)
  const docBubble=attachExtensionListeners(dom.doc,false,GESTURE_SIGNAL_TYPES)

  const b=new Battle({prefs:{look:1}})
  Object.assign(b,{angle:0,pitch:0,fps:true,active:true,phase:'play',state:{deal:1,phase:'play'}})
  guard(dom.win)

  // 1) Touch pointer events are never swallowed by mouse gesture interception.
  dom.emit(dom.field,'pointerdown',{pointerType:'touch',pointerId:7,button:0,buttons:1,clientX:100,clientY:100})
  dom.emit(dom.field,'pointermove',{pointerType:'touch',pointerId:7,button:-1,buttons:1,clientX:130,clientY:100})
  dom.emit(dom.field,'pointerup',{pointerType:'touch',pointerId:7,button:0,buttons:0,clientX:130,clientY:100})
  assert.deepEqual(docCapture.map(e=>e.type),['pointerdown','pointermove','pointerup'],'touch reaches document capture')
  assert.deepEqual(docBubble.map(e=>e.type),['pointerdown','pointermove','pointerup'],'touch reaches document bubble')

  // 2) Control UI targets (#fpsGuard text & button, #buyBtn, pauseBtn, #noGL) are NOT swallowed, not prevented, and do not start ADS/fire.
  for(const target of [dom.fpsGuard,dom.fpsGuardSpan,dom.fpsGuardBtn,dom.buyBtn,dom.pauseBtn,dom.noGL]){
    docCapture.length=docBubble.length=0
    const rDown=dom.emit(target,'pointerdown',{pointerType:'mouse',pointerId:8,button:2,buttons:2})
    const rUp=dom.emit(target,'pointerup',{pointerType:'mouse',pointerId:8,button:2,buttons:0})
    const rMenu=dom.emit(target,'contextmenu',{button:2,buttons:0})
    assert.ok(rDown.notPrevented&&rUp.notPrevented&&rMenu.notPrevented,(target.id||target.tagName)+': not prevented')
    assert.deepEqual(docCapture.map(e=>e.type),['pointerdown','pointerup','contextmenu'],(target.id||target.tagName)+': reaches docCapture')
    assert.equal(b.input().ads,false,(target.id||target.tagName)+': never triggers ADS')
  }
  // Virtual pad button ([data-pad="fire"]) is NOT swallowed at window capture (reaches docCapture and Battle pad handler).
  docCapture.length=docBubble.length=0
  dom.emit(dom.fireKey,'pointerdown',{pointerType:'mouse',pointerId:80,button:2,buttons:2,clientX:10,clientY:10})
  dom.emit(dom.fireKey,'pointerup',{pointerType:'mouse',pointerId:80,button:2,buttons:0,clientX:10,clientY:10})
  assert.deepEqual(docCapture.map(e=>e.type),['pointerdown','pointerup'],'fireKey reaches docCapture unswallowed')
  b.reset()

  // 3) Canvas right-drag that crosses OVER #fpsGuard and releases over #fpsGuard IS suppressed and releases ADS cleanly.
  docCapture.length=docBubble.length=0
  dom.emit(dom.field,'pointerdown',{pointerType:'mouse',pointerId:9,button:2,buttons:2,clientX:300,clientY:300})
  assert.equal(b.input().ads,true)
  dom.emit(dom.fpsGuardBtn,'pointermove',{pointerType:'mouse',pointerId:9,button:-1,buttons:2,movementX:10,movementY:-200})
  dom.emit(dom.fpsGuardBtn,'pointerup',{pointerType:'mouse',pointerId:9,button:2,buttons:0})
  dom.emit(dom.fpsGuardBtn,'mouseup',{button:2,buttons:0})
  dom.emit(dom.fpsGuardBtn,'contextmenu',{button:2,buttons:0})
  assert.equal(b.input().ads,false,'ADS released when canvas drag ends over #fpsGuard')
  assert.deepEqual(docCapture,[],'canvas drag ending over #fpsGuard never leaks to docCapture')

  // 4) Non-FPS mode (Gold Hook: b.fps=false) keeps normal DOM dispatch inside #battle (reaches docCapture), while stopping bubble (including left-up while right held).
  b.fps=false
  dom.advance(300)
  docCapture.length=docBubble.length=0
  dom.emit(dom.field,'pointerdown',{pointerType:'mouse',pointerId:10,button:0,buttons:1})
  dom.emit(dom.field,'mousedown',{button:0,buttons:1})
  dom.emit(dom.field,'pointermove',{pointerType:'mouse',pointerId:10,button:2,buttons:3})
  dom.emit(dom.field,'mousedown',{button:2,buttons:3})
  dom.emit(dom.field,'mouseup',{button:0,buttons:2})
  dom.emit(dom.field,'pointerup',{pointerType:'mouse',pointerId:10,button:2,buttons:0})
  dom.emit(dom.field,'mouseup',{button:2,buttons:0})
  assert.ok(docCapture.some(e=>e.type==='mousedown'&&e.button===2),'non-FPS keeps normal DOM dispatch inside #battle')
  assert.equal(docBubble.some(e=>e.button===2||(e.buttons&30)!==0),false,'non-FPS still stops secondary & left-up-while-right-held bubble')
  b.spent()
  assert.equal(b.input().dash,false)
  assert.equal(b.input().fire,false)

  // 5) Buy store open (b.shopping=true) restores normal DOM dispatch even if #phase was still hidden.
  b.fps=true;b.shopping=true
  dom.advance(300)
  docCapture.length=docBubble.length=0
  dom.emit(dom.field,'pointerdown',{pointerType:'mouse',pointerId:11,button:2,buttons:2})
  dom.emit(dom.field,'pointerup',{pointerType:'mouse',pointerId:11,button:2,buttons:0})
  assert.ok(docCapture.some(e=>e.type==='pointerdown'&&e.button===2),'shopping disables FPS window-capture direct routing')
})
