import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PortView} from '../dist/js/fuse-gl.js'
import {createGame,step} from '../dist/js/sim.js'
import {shipyard} from '../dist/js/port.js'
import {WALLS} from '../dist/js/fuse-map.js'

test('Port geometry has finite triangles, flat material assignments and unit normals',()=>{
  const m=shipyard()
  assert.equal(m.stack.length,1)
  assert.equal(m.n%30,0)
  assert.ok(m.n>500000)
  assert.equal(WALLS.length,12)
  const v=m.array
  assert.ok(v.every(Number.isFinite))
  for(let i=0;i<v.length;i+=30){
    assert.ok(Math.abs(Math.hypot(...v.subarray(i+3,i+6))-1)<1e-5)
    assert.equal(v[i+9],v[i+19]);assert.equal(v[i+9],v[i+29])
  }
})
// This verifies the submission stream, not the shader compiler or rendered pixels.
function recorder(){
  let vao,buf,tex,target,draws=0,depth=0
  const alloc=()=>({})
  const gl={
    createShader:alloc,createProgram:alloc,createBuffer:alloc,createVertexArray:alloc,createTexture:alloc,createFramebuffer:alloc,createRenderbuffer:alloc,
    getShaderParameter:()=>true,getProgramParameter:()=>true,checkFramebufferStatus:()=>true,FRAMEBUFFER_COMPLETE:true,isContextLost:()=>false,
    bindVertexArray(v){vao=v},bindBuffer(_,v){buf=v},bindTexture(_,v){tex=v},bindFramebuffer(_,v){target=v},
    framebufferTexture2D(a,b,c,t){target.tex=t},
    vertexAttribPointer(i){if(i===0)vao.buf=buf},
    bufferData(k,ar){assert.ok(ar.every(Number.isFinite));buf.len=ar.length/10;assert.equal(buf.len%3,0)},
    drawArrays(_,first,count){
      assert.notEqual(target?.tex,tex)
      assert.ok(!vao||vao.buf.len>=first+count)
      assert.ok(vao||count===3);draws++
    },
    getUniformLocation:(_,key)=>key,
    uniformMatrix3fv:(k,flag,v)=>assert.ok(!flag&&v.length===9&&v.every(Number.isFinite)),
    uniform3fv:(k,v)=>assert.ok(v.length===3&&v.every(Number.isFinite)),
    uniform4fv:(k,v)=>assert.equal(v.length,48),
    uniform2fv:(k,v)=>assert.ok(v.length===20&&v.every(Number.isFinite)),
    uniforms:()=>{},progress:()=>draws
  }
  return new Proxy(gl,{get(o,k){return k in o?o[k]:()=>{}}})
}
test('WebGL commands stay within bound buffers on death, respawn, ADS and resize',()=>{
  const g=recorder(),cv={getContext:()=>g,addEventListener(){}}
  const grad={addColorStop(){}},c=new Proxy({measureText:()=>({width:15}),createRadialGradient:()=>grad,createLinearGradient:()=>grad},{get(o,k){return o[k]??(()=>{})}})
  const hud={getContext:()=>c,clientWidth:1100,clientHeight:640}
  const view=new PortView(cv,hud)
  const game=createGame(Array.from({length:10},(_,i)=>({id:'p'+i,name:'测试'+i,bot:true,skin:i})),{modes:['fuse'],seed:993})
  step(game,{},5)
  const me=game.players[0]
  for(let i=0;i<9;i++){
    step(game,{},.53)
    if(i===4){hud.clientWidth=390;hud.clientHeight=790}
    const dead=me.dead
    if(i===3)me.dead=1
    view.render(game,me.id,.016,me.angle,i>=4,me.pitch||0,i===2)
    me.dead=dead
  }
  assert.ok(g.progress()>=70)
})

