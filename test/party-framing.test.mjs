import assert from 'node:assert/strict'
import test from 'node:test'
import {PerspectiveCamera,Vector3,Group,Matrix4} from '../dist/vendor/three.js'
import {ClassicView} from '../dist/js/classic/view.js'
import {composition,LENSES} from '../dist/js/classic/framing.js'
import {Overlay} from '../dist/js/classic/overlay.js'
import {Hero} from '../dist/js/kit/character.js'
import {Actors as NianActors} from '../dist/js/feast/views/nian/actors.js'
import {lightHero,PORTRAITS} from '../dist/js/play/portrait.js'
import {PROGRAM} from '../dist/js/relay.js'

function lens(w,h,at){
  const stage={w,h,camera:new PerspectiveCamera(34,w/h,1,180),focus:new Vector3(),steady:true}
  return Object.assign(Object.create(ClassicView.prototype),{
    eye:new Vector3(),look:new Vector3(),stage,actors:{pos:()=>at},snap:true,fov:34
  })
}
const frame=(view,at,y)=>new Vector3(at.x,y,at.z).project(view.stage.camera)
const xy=(x,z)=>({x:x*40+600,y:z*40+360})
function shot(mode,at){
  const p={id:'local',team:0,next:3,bag:5,...xy(at.x,at.z)}
  const goal={...xy(-at.x,-at.z),type:'gate',n:3,id:'carrier'}
  return {mode,phase:'play',players:[p,goal],zones:[goal],holder:goal.id,ball:goal,boss:goal}
}
function aim(view,s){
  view.camera(s,s.players[0],1/60)
  view.stage.camera.updateMatrixWorld()
}

test('all seven follow lenses contain the head and feet even with a remote objective across the field',()=>{
  for(const mode of ['ball','loot','bomb','boss','zone','race','rhythm']){
    for(const [w,h] of [[1600,900],[390,844],[844,390],[360,800],[768,1024]]){
      for(const x of [-14,0,14])for(const z of [-8,0,8]){
        const at={x,z,vx:7,vz:-7},view=lens(w,h,at),s=shot(mode,at)
        aim(view,s)
        const head=frame(view,at,2.2),feet=frame(view,at,0),id=[mode,w,h,x,z].join('/')
        for(const q of [head,feet]){
          assert.ok(Math.abs(q.x)<.76&&Math.abs(q.y)<.77&&q.z<1,id+' '+q.toArray())
        }
        assert.ok((head.y-feet.y)/2>(w<h?.064:.097),id+' player too small')
        assert.deepEqual(view.stage.focus.toArray(),[x,0,z])
      }
    }
  }
})

test('a cross, a formation reset and a rotation do not tug the camera away from its owner',()=>{
  const at={x:-11,z:0,vx:0,vz:0},view=lens(1600,900,at),s=shot('ball',at)
  s.ball=xy(-11,0);aim(view,s)
  const start=view.span
  s.ball=xy(14,0);aim(view,s)
  assert.ok(view.span>start&&view.span<start+LENSES.ball.extra*.12)
  Object.assign(at,{x:12,z:7});aim(view,s)
  assert.ok(Math.abs(frame(view,at,1).x)<.6,'snap on reset')
  Object.assign(view.stage,{w:390,h:844});view.stage.camera.aspect=390/844
  aim(view,s)
  assert.ok(Math.abs(frame(view,at,1).x)<.6)
  const full=composition(s,s.players[0],at,390/844,true)
  assert.equal(full.x,0);assert.ok(full.span>view.span*2)
})

test('the gate ahead, nearest capture point and actual carrier steer their respective cameras',()=>{
  const at={x:0,z:0,vx:0,vz:0},s=shot('race',at),p=s.players[0]
  s.zones=[{...xy(-4,0),type:'gate',n:1},{...xy(6,0),type:'gate',n:3}]
  assert.ok(composition(s,p,at,1.5).x>0)
  s.mode='zone';assert.ok(composition(s,p,at,1.5).x<0)
  s.mode='bomb';Object.assign(s.players[1],xy(3,0))
  assert.ok(composition(s,p,at,1.5).x>0)
  s.holder=p.id;assert.ok(composition(s,p,at,1.5).x<0)
})

test('the podium returns the shadow and floor lighting to centre after a tracking shot',()=>{
  const v=lens(844,390,{x:-6,z:5,vx:0,vz:0})
  aim(v,shot('zone',{x:-6,z:5}))
  v.arena={root:new Group()};v.stand=new Group();v.confetti=1
  Object.assign(v.actors,{marks:{begin(){}},streaks:{begin(){}},m:{rocket:{},nut:{},cake:{}},bell:{},finish(){}})
  v.party({players:[],lastModeResult:[]},'local',1/60)
  assert.deepEqual(v.stage.focus.toArray(),[0,0,0])
})

test('same-bearing goals and towers remain separate on the edge of a phone',()=>{
  const c={save(){},translate(){},scale(){},beginPath(){},arc(){},lineTo(){},closePath(){},stroke(){},fill(){},restore(){}}
  const o=Object.assign(Object.create(Overlay.prototype),{c,w:390,h:844,unit:.8,pointers:[],at:()=>({x:1050,y:390}),text(){}})
  for(let i=0;i<3;i++)o.arrow({big:i===0},{left:30,top:150,right:30,bottom:210})
  assert.equal(o.pointers.length,3)
  for(const p of o.pointers){
    assert.equal(p.x,360);assert.ok(p.y>150&&p.y<634)
    for(const q of o.pointers)if(p!==q)assert.ok(Math.abs(p.y-q.y)>p.r+q.r)
  }
})

test('light and presentation scale belong to each live rig, preserve paint and never change the player state',()=>{
  assert.deepEqual(Object.keys(PORTRAITS).sort(),PROGRAM.filter(id=>!['fuse','mine'].includes(id)).sort())
  const stage={mood:{sunAt:[-15,23,10]}}
  const p=Object.freeze({x:0,y:0,z:0,vx:0,vy:0,vz:0,a:0,ground:true,size:1.1,inv:.85})
  for(const id of Object.keys(PORTRAITS)){
    const local=new Hero(0,{idle:false}),other=new Hero(0,{idle:false})
    const map=local.mesh.material.map
    lightHero(local,stage,id,true,p);lightHero(other,stage,id,false,p)
    const before=local.mesh.material.onBeforeCompile
    for(let i=0;i<15;i++){
      lightHero(local,stage,id,true,p)
      local.update(p,1/60,i/60)
      assert.equal(local.group.visible,true,id)
    }
    assert.equal(local.mesh.material.onBeforeCompile,before)
    assert.equal(local.mesh.material.map,map)
    assert.equal(local.group.scale.x,p.size*PORTRAITS[id].scale)
    assert.equal(other.visualScale,1)
    assert.notEqual(local.portrait,other.portrait)
    assert.equal(local.portrait.z,1)
    lightHero(local,stage,id,true,{...p,inv:0},true)
    assert.equal(local.portrait.z,0)
    assert.ok(local.portrait.w<1&&local.portrait.w>0)
    local.dispose();other.dispose()
  }
})

test('a second lantern in the batch cannot overwrite the local ghost colour, animation or scale',()=>{
  const cast=new NianActors(new Group(),'medium',{fire:{emit(){}}})
  const at=Object.freeze({x:2,y:1,z:4,a:0,vx:3,vz:4,skin:0})
  cast.begin(2.5)
  cast.ghost(at,at,0,true)
  const {localTint,localInfo}=cast.ghosts.mesh.material.uniforms
  const colour=localTint.value.clone()
  cast.ghost(at,{skin:5},.85)
  cast.end()
  assert.deepEqual(localTint.value,colour)
  assert.equal(localInfo.value.z,5)
  assert.equal(localInfo.value.w,1)
  assert.equal(cast.ghosts.info.getW(1),0)
  const matrix=new Matrix4()
  const size=i=>{
    cast.ghosts.mesh.getMatrixAt(i,matrix)
    return matrix.getMaxScaleOnAxis()
  }
  assert.ok(size(0)>size(1))
  cast.dispose()
})
