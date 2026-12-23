import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3,Vector4} from '../dist/vendor/three.js'
import {FeastView,follow} from '../dist/js/feast/view.js'
import Market from '../dist/js/feast/views/market.js'
import Rush from '../dist/js/feast/views/rush.js'
import Dumpling from '../dist/js/feast/views/dumpling.js'
import Nian from '../dist/js/feast/views/nian.js'

const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,`${actual} != ${expected}`)
const player=()=>({id:'me',x:3,y:0,z:-2,a:0,vx:0,vy:0,vz:0,ground:true,dash:0,size:1,stack:[]})
// Keep the actual camera and act methods, skip construction of scenery and WebGL.
function rig(Act,dt,tall=false){
  const stage={w:tall?430:1600,h:900,camera:new PerspectiveCamera(),focus:new Vector3(),steady:true}
  const view=Object.assign(Object.create(FeastView.prototype),{stage,heroes:new Map(),eye:new Vector3(),look:new Vector3(),snap:true})
  const act=view.act=Object.assign(Object.create(Act.prototype),{view,stage,dt})
  if(Act===Market)Object.assign(act,{lift:0,reach:1,blocks:[],land:{surf:{shared:{uMe:{value:new Vector4()}}}}})
  if(Act===Dumpling)Object.assign(act,{phase:'play',win:-1})
  if(Act===Rush)Object.assign(act,{s:{phase:'play'},done:new Set(),course:{train:{}},slide:1.3})
  if(Act===Nian){
    view.heroes.set('boss',{at:{x:8,y:0,z:2}})
    Object.assign(act,{s:{phase:'play',act:{beast:'boss',morph:1,lamps:[]}},solids:[],me:'me',punch:0})
  }
  return view
}

for(const [name,Act] of Object.entries({market:Market,rush:Rush,dumpling:Dumpling,nian:Nian})){
  test(`${name} aims on the first frame and stays put when the mouse stops`,()=>{
    for(const hz of [30,60,144])for(const tall of [false,true])for(const first of [false,true]){
      const dt=1/hz,p=player(),view=rig(Act,dt,tall),camera=view.stage.camera
      view.first=first
      view.camera(p,dt,{yaw:-Math.PI/2,pitch:.42})
      const fov=camera.fov
      p.dash=.24;p.vx=18
      for(const yaw of [1.1,3.25,-.43]){
        const aim={yaw,pitch:.64}
        view.camera(p,dt,aim)
        const dir=camera.getWorldDirection(new Vector3()),eye=camera.position.clone()
        close(Math.atan2(dir.z,dir.x),Math.atan2(Math.sin(yaw),Math.cos(yaw)))
        close(camera.fov,fov)
        for(let i=0;i<8;i++)view.camera(p,dt,aim)
        close(camera.position.distanceTo(eye),0)
        close(camera.getWorldDirection(new Vector3()).distanceTo(dir),0)
      }
    }
  })
}

test('First person eye height changes with size and jumps without tilting the horizon',()=>{
  const view=rig(Market,1/60),p=player(),camera=view.stage.camera
  view.first=true
  for(const size of [.65,1,1.6])for(const pitch of [-.35,.42,1.15]){
    p.size=size;p.y=2
    view.camera(p,1/60,{yaw:2,pitch})
    close(camera.position.y,p.y+1.45*size)
    close(camera.getWorldDirection(new Vector3()).y,Math.sin(.42-pitch))
  }
})

test('Picking up a tall stack eases the extra camera distance without slowing turns',()=>{
  const dt=1/60,view=rig(Market,dt),p=player(),camera=view.stage.camera
  const distance=()=>Math.hypot(camera.position.x-p.x,camera.position.z-p.z)
  view.camera(p,dt,{yaw:0,pitch:.42})
  const before=distance()
  p.stack=Array(8).fill('fish')
  const aim={yaw:Math.PI/2,pitch:.42}
  view.camera(p,dt,aim)
  const first=distance()
  close(camera.position.x,p.x)
  for(let i=0;i<60;i++)view.camera(p,dt,aim)
  assert.ok(first>before&&first-before<(distance()-before)*.2)
})

test('Tracking covers the gaps between snapshots, stops during packet loss and snaps to respawns',()=>{
  const dt=1/60,p={...player(),vx:18,vy:7},view=rig(Rush,dt),hero={at:{...p},pile:[],update(){}}
  const s={players:[p],items:[],shots:[]}
  view.heroes.set(p.id,hero)
  view.act.update=()=>{}
  Object.assign(view,{seen:new Set(),items:new Map(),shots:new Map(),fx:{update(){}}})
  Object.assign(view.stage,{clock:0,renderer:{getPixelRatio:()=>1},render(){}})
  for(let i=0;i<120;i++){
    view.render(s,p.id,dt,{yaw:0,pitch:.42})
    if(i===3)assert.ok(hero.at.x>p.x+.8)
    assert.ok(hero.at.x<=p.x+p.vx*.075+1e-8)
    close(hero.at.y,p.y)
  }
  close(hero.at.x,p.x+p.vx*.075)
  for(const local of [false,true])for(const destination of [{x:-24,z:18},{y:12}]){
    const at=follow(hero.at,{...player(),...destination},dt,0,local)
    for(const axis in destination)close(at[axis],destination[axis])
  }
})
