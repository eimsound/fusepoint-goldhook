import test from 'node:test'
import assert from 'node:assert/strict'
import {BaseBattle} from '../dist/js/play/base.js'
import {Battle} from '../dist/js/duel.js'

function stubDom(t){
  const nodes={}
  const el=()=>Object.assign(new EventTarget(),{
    hidden:true,innerHTML:'',className:'',style:{},
    classList:{add(){},remove(){},toggle(){}},
    remove(){},querySelector(){return null},toggleAttribute(){},
    getAnimations(){return []},closest(){return null}
  })
  const doc=new EventTarget()
  doc.getElementById=id=>nodes[id]??=el()
  doc.pointerLockElement=null
  doc.exitPointerLock=()=>{}
  globalThis.document=doc
  globalThis.addEventListener=()=>{}
  globalThis.requestAnimationFrame=()=>1
  globalThis.cancelAnimationFrame=()=>{}
  globalThis.matchMedia=()=>({matches:false})
  t.after(()=>{
    delete globalThis.document
    delete globalThis.addEventListener
    delete globalThis.requestAnimationFrame
    delete globalThis.cancelAnimationFrame
    delete globalThis.matchMedia
  })
}

const finished=mode=>({
  phase:'result',round:1,mode,stage:1,left:0,events:[],
  players:[{id:'p0',name:'甲',skin:0,points:12,score:12}]
})

test('a late feast or party-game joiner sees the finished result and can take the next match',t=>{
  stubDom(t)
  const shown=[]
  const game=new BaseBattle({
    prefs:{look:1},touch:()=>false,sound:{scene(){}},onPhase(){},
    results(s){shown.push(s)},draw(){},build(){this.built=true},update(){}
  })
  game.online('late',{})
  game.accept(finished('feast'))
  assert.equal(shown.length,1)
  assert.equal(game.phase,'result')
  assert.equal(game.person,undefined)
  game.accept({phase:'play',round:1,mode:'feast',stage:1,events:[],players:[{id:'late',name:'迟到',skin:2}]})
  assert.equal(game.person.id,'late')
  assert.equal(game.phase,'play')
  assert.equal(game.built,true)
})

test('a late Fusepoint or Gold Hook joiner sees the finished result and can take the next match',t=>{
  stubDom(t)
  const shown=[]
  const game=new Battle({
    prefs:{look:1},touch:()=>false,sound:{scene(){},play(){}},onPhase(){},
    results(s){shown.push(s)}
  })
  game.online('late',{})
  game.accept(finished('mine'))
  assert.equal(shown.length,1)
  assert.equal(game.phase,'result')
  assert.equal(game.person,undefined)
  game.build=function(s){this.phase=s.phase;this.stage=s.stage;this.built=true}
  game.fps=true;game.ride=[]
  game.accept({phase:'intro',round:1,mode:'fuse',stage:2,left:3,events:[],players:[{id:'late',name:'迟到',skin:2,angle:0}]})
  assert.equal(game.person.id,'late')
  assert.equal(game.phase,'intro')
  assert.equal(game.built,true)
})
