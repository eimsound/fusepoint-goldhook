import test from 'node:test'
import assert from 'node:assert/strict'
import {meshes, joints} from '../dist/js/art/cast.js'
import {decode} from '../dist/js/kit/library.js'
import {CAST} from '../dist/js/cast.js'
import {rig} from '../dist/js/kit/relatives.js'

test('Every packed costume retains nonzero geometry and UV area on every triangle',()=>{
  for(const [id,record] of Object.entries(meshes)){
    const g=decode(record),index=g.index.array,{position:p,uv:t}=g.attributes
    const png=Buffer.from(record.paint,'base64')
    assert.equal(png.readUInt32BE(16)*750,record.sheetWidth*png.readUInt32BE(20),id)
    for(let i=0;i<index.length;i+=3){
      const a=index[i],b=index[i+1],c=index[i+2]
      const u=t.getX(a)-t.getX(c),v=t.getY(a)-t.getY(c)
      const det=u*(t.getY(b)-t.getY(c))-v*(t.getX(b)-t.getX(c))
      assert.ok(Math.abs(det)>1e-11,`${id} collapsed UV at triangle ${i/3}`)
      const x=p.getX(a)-p.getX(c),y=p.getY(a)-p.getY(c),z=p.getZ(a)-p.getZ(c)
      const l=p.getX(b)-p.getX(c),m=p.getY(b)-p.getY(c),n=p.getZ(b)-p.getZ(c)
      assert.ok(y*n!==z*m||z*l!==x*n||x*m!==y*l,`${id} collapsed geometry at triangle ${i/3}`)
      assert.ok(Math.min(p.getY(a),p.getY(b),p.getY(c))>=0,id+' extends below the floor')
    }
  }
})

test('Each outfit binds the elbow and wrist at its own guide coordinates',()=>{
  for(const [i,{id}] of CAST.entries()){
    const {skeleton,bone}=rig(i)
    bone.body.updateMatrixWorld(true)
    for(const [j,[name]] of joints.entries()){
      if(name==='mood')continue
      const world=bone[name].matrixWorld,bind=skeleton.boneInverses[j]
      assert.ok(world.clone().multiply(bind).elements.every((x,i)=>Math.abs(x-(i%5===0?1:0))<1e-6),id+' '+name)
      const anchor=meshes[id].anchors[name]
      if(anchor)assert.ok(anchor.every((x,k)=>Math.abs(x-world.elements[12+k])<1e-6),id+' '+name)
    }
    skeleton.dispose()
  }
})
