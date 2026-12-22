import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from '../dist/vendor/three.js'
import {Fx} from '../dist/js/kit/fx.js'

test('Crowded bursts keep the newest particles in blend order and recycle expired slots',()=>{
  const fx=new Fx(new THREE.Scene()),cap=fx.data.at.length/4
  const flash=(from,n)=>{for(let i=from;i<from+n;i++)fx.burst('flash',i,0,0)}
  flash(0,cap*2+7);fx.update(.1)
  assert.equal(fx.geometry.instanceCount,cap)
  for(let i=0;i<cap;i++)assert.equal(fx.data.at[i*4],cap+7+i)
  const slots=new Set(fx.live)
  flash(0,3);fx.update(.1)
  assert.equal(fx.geometry.instanceCount,3)
  assert.deepEqual(fx.live.map(p=>p.x),[0,1,2])
  fx.burst('dust',0,1,0);fx.burst('gold',0,1,0);fx.update(.01)
  assert.ok(fx.live.every(p=>slots.has(p)&&Number.isFinite(p.x)))
  assert.equal(new Set(fx.live).size,fx.geometry.instanceCount)
  flash(0,cap);fx.clear()
  assert.equal(fx.mesh.visible,false)
  assert.equal(fx.geometry.instanceCount,0)
  fx.burst('dust',2,4,3);fx.update(.01)
  assert.ok(fx.live.length>0&&fx.live.every(p=>slots.has(p)))
  fx.update(2)
  assert.equal(fx.geometry.instanceCount,0)
  fx.dispose()
})

test('consecutive pickups reuse prepared numeric textures without painting during play',t=>{
  let paints=0
  const ctx={clearRect(){},measureText(){return {width:80}},strokeText(){},fillText(){paints++}}
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  t.after(()=>{delete globalThis.document})
  const fx=new Fx(new THREE.Scene()),renderer={initTexture(){}}
  for(let j=0;j<2;j++)for(let i=1;i<=8;i++)fx.primeText(renderer,'+'+i)
  assert.equal(fx.words.length,8)
  for(let i=1;i<=8;i++)fx.text('+'+i,0,0,0)
  assert.equal(paints,8)
  assert.equal(fx.words.filter(w=>w.mesh.visible).length,8)
  fx.dispose()
})

test('A primed pickup card stays hidden and reuses its canvas until the label changes',t=>{
  let paints=0,texture
  const ctx={clearRect(){},measureText(){return {width:80}},strokeText(){},fillText(){paints++}}
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  t.after(()=>{delete globalThis.document})
  const scene=new THREE.Scene(),fx=new Fx(scene),color='#fff3dc'
  fx.primeText({initTexture(map){texture=map}},'+1',color)
  const sprite=scene.children.find(o=>o.isSprite)
  assert.equal(sprite.visible,false)
  assert.equal(sprite.material.map,texture)
  assert.equal(texture.generateMipmaps,false)
  assert.equal(texture.minFilter,THREE.LinearFilter)
  const version=texture.version
  fx.text('+1',1,2,3,{color,life:.7});fx.update(.1)
  assert.equal(sprite.visible,true)
  assert.equal(sprite.position.x,1)
  assert.equal(texture.version,version)
  assert.equal(paints,1)
  fx.update(1)
  assert.equal(sprite.visible,false)
  fx.text('+1',0,0,0,{color:'#fff'})
  assert.equal(paints,2)
  for(let i=0;i<14;i++)fx.text('+'+i,i,0,0,{color})
  assert.equal(scene.children.filter(o=>o.isSprite&&o.visible).length,10)
  fx.clear()
  assert.ok(scene.children.every(o=>!o.visible))
  fx.dispose()
  assert.equal(scene.children.length,0)
})
