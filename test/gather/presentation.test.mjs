import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Color,Group,PerspectiveCamera,Vector3} from '../../dist/vendor/three.js'
import {meshes} from '../../dist/js/art/gather.js'
import {decode} from '../../dist/js/kit/library.js'
import {createGame,step,snapshot} from '../../dist/js/sim.js'
import {GATHER,CARDS} from '../../dist/js/gather/cards.js'
import {EXHIBITS} from '../../dist/js/gather/exhibits.js'
import {SETS,OUTFITS} from '../../dist/js/gather/direction.js'
import {GRADES} from '../../dist/js/play/focus.js'
import {actionState,outcome} from '../../dist/js/gather/controls.js'
import {gatherGuide} from '../../dist/js/gather/guide.js'
import {VIEWS} from '../../dist/js/gather/views/index.js'
import {Telegraphs} from '../../dist/js/play/telegraph.js'
import {layout,moveCamera} from '../../dist/js/gather/views/camera.js'
import {cast,animate} from '../../dist/js/gather/views/performers.js'
import {sackSpot,SCALE} from '../../dist/js/gather/games/weigh.js'
import {tileSpot} from '../../dist/js/gather/games/couplet.js'
import {PRINT,tile} from '../../dist/js/gather/games/print.js'
import {choices,BOOTH} from '../../dist/js/gather/games/minds.js'
import {game,snap,seats} from './helpers.mjs'

test('the cabinet, the GLB and all indexed game meshes describe the same festival workshop',()=>{
  const ids=Object.values(EXHIBITS).flatMap(tab=>Object.keys(tab)).map(k=>k.slice('gather-'.length))
  const binary=readFileSync(new URL('../../art/studio/gather.glb',import.meta.url))
  assert.equal(binary.readUInt32LE(0),0x46546c67)
  assert.equal(binary.readUInt32LE(8),binary.length)
  const library=JSON.parse(binary.toString('utf8',20,20+binary.readUInt32LE(12)))
  assert.deepEqual(library.nodes.filter(q=>q.mesh!=null).map(q=>q.name).sort(),ids.sort())
  assert.deepEqual(Object.keys(meshes).sort(),ids)
  assert.ok(ids.length>=72)
  for(const id of ids){
    const g=decode(meshes[id]),position=g.attributes.position,index=g.index.array
    assert.ok(g.boundingSphere.radius>0&&Number.isFinite(g.boundingSphere.radius),id)
    assert.equal(g.attributes.aTag.count,position.count)
    assert.ok(index.length>0&&index.length%3===0)
    assert.ok(index.every(n=>n<position.count),id+' index')
    assert.ok(position.array.every(Number.isFinite),id+' transform')
    const a=new Vector3(),b=new Vector3(),c=new Vector3()
    for(let i=0;i<index.length;i+=3){
      a.fromBufferAttribute(position,index[i]);b.fromBufferAttribute(position,index[i+1]);c.fromBufferAttribute(position,index[i+2])
      assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-20,id+' degenerate face')
    }
  }
})

test('all 30 HUDs and both control guides stay valid through private clues, role changes and scoring',()=>{
  for(const mode of GATHER){
    const roster=seats(10,0),g=createGame(roster,{modes:[mode],seed:7704})
    assert.ok(SETS[mode]&&VIEWS[mode]&&GRADES[mode]&&OUTFITS[mode])
    let rendered=0
    for(let tick=0;tick<3400&&g.phase!=='result';tick++){
      step(g)
      if(tick%24&&g.phase!=='recap')continue
      for(const q of roster){
        const s=snapshot(g,q.id),p=s.players.find(a=>a.id===q.id)
        if(s.phase==='recap'){
          assert.doesNotMatch(outcome(s,p),/undefined|NaN/,mode)
          continue
        }
        if(s.phase!=='play'&&s.phase!=='intro')continue
        const d=actionState(s,p)
        assert.ok(d.role&&d.j&&d.k&&d.tip,mode)
        assert.ok(Number.isFinite(d.clock)&&d.clock>=0,mode)
        assert.ok(d.bar==null||Number.isFinite(d.bar)&&d.bar>=0&&d.bar<=1,mode)
        for(const touch of [false,true])assert.doesNotMatch(gatherGuide(touch,mode,s,p),/undefined|NaN/,mode)
        assert.doesNotMatch(JSON.stringify(d),/undefined|NaN/,mode)
        rendered++
      }
      if(g.phase==='recap')break
    }
    assert.equal(g.phase,'recap',mode)
    assert.ok(rendered>90,mode)
  }
})

const noop=()=>{}
// Use real view placement and perspective matrices. Only the final draw is
// suppressed: the same actor can be at a tower, a seat, a board or a boat.
function scene(mode){
  const config=SETS[mode]
  const stage={camera:new PerspectiveCamera(36,1,.5,180),mood:config.mood,sun:{color:new Color()},
    hemi:{},focus:new Vector3(),scene:{fog:{}}}
  return {stage,config,cues:new Telegraphs(new Group()),arm:new Vector3(),to:new Vector3(),look:new Vector3(),root:new Group(),actors:new Map(),
    land:{offset:{}},dt:1/30,lag:0,cache:{},prop:noop,link:noop,pad:noop,paint:noop,glow:noop,
    shade:noop,sheet:noop,rod:noop,extra:()=>({update:noop}),tag:noop,goal:noop,
    at(p){return this.ps[typeof p==='number'?p:p.i]}}
}
test('edge movement and compressed prop layouts keep the actual player inside the lens on five screens',()=>{
  for(const id of GATHER){
    const v=scene(id),g=game(id,5,586,1)
    for(let frame=0;frame<540&&g.phase==='play';frame++){
      const player=g.players[0],heading=Math.floor(frame/120)*Math.PI/2+.74
      step(g,{[player.id]:{x:Math.cos(heading),y:Math.sin(heading)}})
      if(g.phase!=='play'||frame%39)continue
      const s=snap(g,0),p=s.players[0]
      for(const [w,h] of [[1600,900],[390,844],[844,390],[768,1024],[900,900]]){
        const aspect=w/h,tall=aspect<.85,sizes=layout(s,p,aspect)
        const ps=s.players.map(a=>a.hidden?null:{...a,y:a.y||0,size:v.config.size*(a===p?sizes.size:.94)})
        Object.assign(v,{p,s,ps,layout:sizes,tall,f:s.field,now:s.time,snap:true,t:s.t})
        v.cues.begin(sizes.x)
        VIEWS[id](v)
        v.cues.end(v.dt)
        assert.ok(v.cues.n<v.cues.capacity,id+' gameplay cue capacity')
        for(const a of Object.values(v.cues.geometry.attributes)){
          if(a.isInstancedBufferAttribute)assert.ok(a.array.subarray(0,a.itemSize*v.cues.n).every(Number.isFinite),id+' cue geometry')
        }
        const actor=v.at(p),camera=v.stage.camera
        assert.ok(actor&&!actor.hide,id)
        camera.aspect=aspect;moveCamera(v,1/30)
        const size=actor.size*OUTFITS[id].scale
        for(const side of [-.62,.62])for(const y of [0,2.19]){
          const q=new Vector3(actor.x*sizes.x+side*size,actor.y+y*size,actor.z).project(camera)
          assert.ok(Math.abs(q.x)<.97&&Math.abs(q.y)<.88&&q.z<1,[id,w,h,frame,q.toArray()].join(' '))
        }
      }
    }
  }
})

test('the lens includes the outer puzzle, weighing and vote edges including in the in-app browser',()=>{
  const targets={
    couplet:()=>[0,5].map(j=>[tileSpot(j,6).x,5.01,.25,1.04]),
    weigh:()=>[0,5].map(j=>[sackSpot(j).x,3.1,.08,SCALE.bag]),
    print:()=>[6,8].map(j=>[tile(j).x,tile(j).z+PRINT.d/2,.11,PRINT.w/2]),
    minds:()=>choices.map(q=>[q.x,q.z+BOOTH.offset+BOOTH.z,.079,BOOTH.x]),
    thread:({players})=>players.map(q=>[q.x,q.z,2.69,0,.79])
  }
  for(const [id,get] of Object.entries(targets)){
    const v=scene(id),s=snap(game(id,6),0),p=s.players[0]
    for(const [w,h] of [[798,751],[900,900],[390,844],[768,1024],[1366,768],[844,390]]){
      const aspect=w/h,camera=v.stage.camera
      const ps=s.players.map(a=>({...a,y:0,size:1}))
      Object.assign(v,{p,s,ps,tall:aspect<.85,f:s.field,layout:layout(s,p,aspect),snap:true})
      camera.aspect=aspect;moveCamera(v,1/30)
      for(const [x,z,y,half,unscaled=0] of get(s))for(const sign of [-1,1]){
        const point=new Vector3((x+sign*half)*v.layout.x+sign*unscaled,y,z).project(camera)
        assert.ok(Math.abs(point.x)<.985,[id,w,h,point.x].join(' '))
      }
    }
    v.cues.dispose()
  }
})

test('tower, puzzle and seat offsets do not accumulate over repeated renders of a stationary frame',()=>{
  for(const id of ['fog','print','shadow','couplet','seats','stalls']){
    const g=game(id,4),s=snap(g,0),p=s.players[0]
    const v=Object.assign(scene(id),{s,p,f:s.field,layout:layout(s,p,.46),tall:true,t:1,now:1,cut:true})
    v.at=q=>v.actors.get(typeof q==='number'?s.players[q]?.id:q.id)?.at
    const expected=[]
    for(const dt of [1/30,1/60,1/120,1/20]){
      cast(v,dt);VIEWS[id](v);animate(v,dt)
      const hero=v.actors.get(p.id)
      v.cut=false
      assert.ok(hero.group.visible)
      assert.equal(hero.simAt.x,p.x)
      assert.equal(hero.simAt.z,p.z)
      expected.push(hero.group.position.toArray())
    }
    for(const pos of expected)assert.deepEqual(pos,expected[0],CARDS[id].name)
    for(const hero of v.actors.values())hero.dispose()
  }
})

test('a jump changes both sets of controls through aim, flight, catch and alternating roles',()=>{
  const g=game('lion',2),q=g.field.lions[0]
  const see=side=>{
    const i=g.players.find(p=>p.side===side).i
    const s=snap(g,i)
    return actionState(s,s.players[i])
  }
  assert.equal(see(0).j,'报点')
  assert.equal(see(1).muteJ,true)
  q.marked=true
  assert.equal(see(0).move,false)
  assert.equal(see(1).ready,1)
  q.state='air';q.to=1
  assert.equal(see(0).tip,'飞向第 2 根桩')
  assert.ok(see(1).muteJ&&see(1).muteK)
  q.state='edge'
  assert.equal(see(0).k,'咬住')
  assert.equal(see(0).ready,2);assert.equal(see(1).ready,0)
  q.state='caught'
  assert.equal(see(1).j,'翻上');assert.equal(see(1).ready,1)
  q.head=1;q.state='ready';q.marked=false
  assert.equal(see(1).j,'报点')
  assert.equal(see(0).j,'蓄力')
})

test('auction lots and pinned weighing records centre their labels even on a fresh HUD canvas',async()=>{
  const {glyph}=await import('../../dist/js/gather/views/sheets.js')
  const marks=[]
  const c={textAlign:'start',textBaseline:'alphabetic',fillText(text,x,y){marks.push([text,x,y,this.textAlign,this.textBaseline])}}
  glyph(c,32,24,'招财猫 2',12)
  c.textAlign='left';c.textBaseline='top'
  glyph(c,94,28,'2·4·5',13)
  for(const mark of marks){
    assert.deepEqual(mark.slice(3),['center','middle'])
    assert.ok(Number.isFinite(mark[1]+mark[2]))
  }
})
