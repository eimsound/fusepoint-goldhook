import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../dist/vendor/three.js'
import {Telegraphs,HAZARD} from '../dist/js/play/telegraph.js'
import {Fx} from '../dist/js/kit/fx.js'
import Boss,{lightningCues} from '../dist/js/classic/boss.js'
import {fieldCues} from '../dist/js/classic/guidance.js'
import {REACH,handTarget} from '../dist/js/classic/rules.js'
import {S,mx,mz} from '../dist/js/classic/actors.js'
import {createGame,step} from '../dist/js/sim.js'
import {coverIntact,inRoar,roarRadius,NIAN} from '../dist/js/feast/acts/nian.js'
import {chargeTip} from '../dist/js/feast/views/nian.js'
import {DISH,FLY,dishLanding} from '../dist/js/feast/acts/dumpling.js'
import {BED,inPath} from '../dist/js/feast/market-rules.js'
import {pose,buildCourse} from '../dist/js/feast/acts/rush.js'
import {openLane} from '../dist/js/feast/views/rush/telegraphs.js'
import {ticked} from '../dist/js/gather/rules.js'
import {ICE,shotPreview,eligibleBrush,STONE} from '../dist/js/gather/games/curling.js'
import {SCALE,panAt,bagAt,sackSpot,PANS} from '../dist/js/gather/games/weigh.js'
import {stallAt,STALL,STALLS} from '../dist/js/gather/games/stalls.js'
import {trace,grabRadius,RAIL} from '../dist/js/mine-field.js'
import {WINCH,activeHook,winch,BLAST,trailHits} from '../dist/js/mine.js'
import {combatFeedback} from '../dist/js/fuse-view.js'
import {hint as raidHint} from '../dist/js/fuse.js'
import {Footprints,fireFloor,floorAt} from '../dist/js/fuse3d/footprint.js'
import {Solid,PLAYER,SIGHT} from '../dist/js/solid.js'
import {FieldSignals} from '../dist/js/fuse3d/signals.js'
import {Hero} from '../dist/js/kit/character.js'
import {Operator} from '../dist/js/fuse3d/operator.js'
import {Fx as OreFx} from '../dist/js/mine3d/fx.js'
import {Ropes,ARC} from '../dist/js/mine3d/rope.js'
import {FieldItems} from '../dist/js/fuse3d/armory.js'
import {AREA,blastSlice,canReachCharge,utility} from '../dist/js/fuse-round.js'
import {game,seats,near} from './gather/helpers.mjs'

const dt=1/30
const batch=(cap=48)=>new Telegraphs(new T.Group(),cap)
const read=(c,key,i=0)=>{
  const a=c.geometry.attributes[key]
  return [...a.array.subarray(i*a.itemSize,(i+1)*a.itemSize)]
}
const boot=(mode,act,n=4)=>{
  const s=createGame(seats(n,0),{modes:[mode],acts:[act],seed:9463})
  for(let i=0;i<1200&&s.phase!=='play';i++)step(s)
  assert.equal(s.phase,'play')
  return s
}

test('portrait compression follows the ground transform, leaving measured radius and turn in rule coordinates',()=>{
  const c=batch(),q={x:4,z:2}
  c.begin(.69)
  c.disc(q,2.3,{style:'warn',progress:.41})
  c.box(q,1.24,.34,{angle:Math.PI/2})
  c.disc(q,.87,{upright:true,y:5})
  c.end(dt)
  assert.equal(c.geometry.instanceCount,3)
  assert.equal(c.mesh.material.uniforms.xScale.value,.69)
  near(read(c,'axes')[0],2.3);near(read(c,'axes')[1],2.3)
  near(read(c,'axes',1)[2],0);near(read(c,'axes',1)[3],1)
  assert.deepEqual(read(c,'origin',2),[4,5,2])
  assert.equal(read(c,'profile',2)[3],-1)
  assert.ok(c.mesh.material.depthTest&&!c.mesh.material.depthWrite)
  c.dispose()
})

test('a dash lane includes both caps, and a directional mark ends at the simulated endpoint',()=>{
  const c=batch(),a={x:-4,z:1},b={x:-1,z:5}
  c.begin();c.lane(a,b,.85,{style:'warn'});c.arrow(a,b);c.arrow(a,a);c.end(dt)
  assert.equal(c.n,2)
  near(read(c,'axes')[0],2.5+.85);near(read(c,'axes')[1],.85)
  near(read(c,'profile')[0],2.5)
  const [x,,z]=read(c,'origin',1),[r,,dx,dz]=read(c,'axes',1)
  near(x+r*dx,b.x);near(z+r*dz,b.z)
  near(x-r*dx,a.x);near(z-r*dz,a.z)
})

test('a cancelled warning never explodes and a late impact only shows its remaining lifetime',()=>{
  const c=batch()
  for(const progress of [.12,.44,.99]){
    c.begin();c.disc({x:1,z:3},1.75,{style:'warn',progress,color:HAZARD});c.end(dt)
    near(read(c,'axes')[0],1.75)
    near(read(c,'cue')[1],progress)
  }
  c.begin();c.end(dt)
  assert.ok(!c.mesh.visible)
  c.impact({x:1,z:3},1.75,{age:.8,life:.24})
  c.begin();c.end(dt);assert.equal(c.n,0)
  c.impact({x:1,z:3},1.75,{age:.19,life:.24})
  c.begin();c.end(dt);near(read(c,'cue')[1],.19/.24)
  assert.ok(read(c,'cue')[2]<.2)
  c.begin();c.end(dt);c.begin();c.end(dt);assert.equal(c.n,0)
  c.impact({x:1,z:3},1.75);c.clear();assert.equal(c.pulses.length,0)
})

test('decoration budgets drop under load without changing a single warning or contact',()=>{
  const frames=[]
  for(const [quality,pressure,cap] of [['high',0,224],['medium',0,144],['low',0,72],['high',3,72]]){
    const scene=new T.Scene(),fx=new Fx(scene,{quality,pressure}),c=new Telegraphs(scene)
    fx.inPlay=true
    for(let j=0;j<40;j++)fx.burst('boom',0,0,0,2)
    fx.update(.01)
    assert.equal(fx.geometry.instanceCount,cap)
    assert.ok(fx.live.every(p=>p.k.shape!=='ring'&&p.k.shape!=='paper'))
    c.impact({x:0,z:1},1.6)
    c.begin();c.sector({x:2,z:1},7.6,.4,Math.acos(.3),{style:'warn',progress:.41});c.end(dt)
    frames.push([read(c,'cue'),read(c,'axes'),read(c,'cue',1),c.n])
    c.dispose();fx.dispose()
  }
  for(const frame of frames)assert.deepEqual(frame,frames[0])
})

test('one crossing at a floating-point boundary triggers only once at typical simulation rates',()=>{
  for(const hz of [15,30,60,120,144])for(const cutoff of [6,8,9,10,13]){
    let hits=0,t=0
    for(let i=0;i<(cutoff+1)*hz;i++){hits+=+ticked(t,1/hz,cutoff);t+=1/hz}
    assert.equal(hits,1,hz+' Hz at '+cutoff)
  }
  for(const [id,type] of [['album','slide'],['stalls','turn']]){
    const s=game(id)
    for(let i=0;i<273;i++)step(s)
    assert.equal(s.events.filter(e=>e.type===type).length,1)
  }
})

test('the pass target obeys the thrower lock and the actual explosion records a different radius',()=>{
  const p={id:'a',x:600,y:360},q={id:'b',x:602,y:360},v={id:'c',x:730,y:360}
  const s={players:[p,q,v],mode:'bomb',phase:'play',holder:'a',thrower:'b',t:1,passLock:2}
  const c=batch(),actors={pos:id=>{const a=s.players.find(o=>o.id===id);return {x:mx(a.x),z:mz(a.y)}}}
  c.begin();fieldCues(actors,s,p,{cues:c});assert.equal(c.n,0)
  s.t=2;fieldCues(actors,s,p,{cues:c})
  assert.equal(handTarget(s,p),v);near(read(c,'axes')[0],REACH.bomb*S)
  near(read(c,'origin',1)[0],mx(v.x))
  const actual=boot('bomb')
  while(actual.t<8&&!actual.events.some(e=>e.type==='burst'))step(actual)
  const e=actual.events.find(e=>e.type==='burst')
  assert.equal(e.r,REACH.blast);near(e.t,actual.t)
  assert.notEqual(REACH.blast,REACH.bomb)
})

test('boss warnings land at the same point, radius and side as the expiring source, including overlapping lightning',()=>{
  const g=boot('boss',null,10)
  let aimed=0,hazards=0
  for(let i=0;i<240;i++){
    const old=g.zones.filter(q=>q.type==='warning'&&q.time<=dt).map(o=>({...o}))
    const t=g.t
    step(g)
    const bursts=g.events.filter(e=>e.t>t&&e.type==='burst'&&e.r)
    for(const b of bursts){
      assert.ok(old.some(o=>o.x===b.x&&o.y===b.y&&o.r===b.r&&o.caller===b.caller))
      if(b.caller)aimed++
      else hazards++
    }
  }
  assert.ok(hazards>=5&&aimed>3)
})

test('ten lightning casts retain every hazard, the local rim and the next duet, with one allied afterglow',()=>{
  const c=batch(),bolts=Array.from({length:10},(_,i)=>({caller:'p'+i,x:600+i,y:360,r:96,time:(10-i)/15,progress:i/10}))
  const hazards=Array.from({length:5},(_,i)=>({type:'warning',x:250+100*i,y:460,r:104,progress:.7}))
  const s={phase:'play',t:3},arena={cues:c}
  c.begin();lightningCues(c,[...bolts,...hazards],'p3')
  for(const z of bolts)Boss.prototype.event.call(arena,{type:'burst',...z,t:3},s,'p3')
  c.end(dt)
  assert.equal(c.n,8)
  near(read(c,'origin',0)[0],mx(bolts[9].x))
  near(read(c,'origin',1)[0],mx(bolts[3].x))
  near(read(c,'cue',1)[2],1)
  hazards.forEach((z,i)=>{near(read(c,'origin',i+2)[0],mx(z.x));assert.equal(read(c,'cue',i+2)[0],3)})
  assert.equal(c.pulses.length,1);assert.equal(c.pulses[0].life,.13)
  c.dispose()
})

test('a market truck can only hit within its live rectangular nose, including the two exact ends',()=>{
  const tri={x:-3,v:9},p={y:0,z:0}
  for(const dx of [BED.front,BED.back])assert.ok(inPath({...p,x:tri.x+dx,z:BED.side},tri))
  assert.ok(!inPath({...p,x:tri.x+BED.front+.01},tri))
  assert.ok(!inPath({...p,x:tri.x+BED.back,y:1.21},tri))
  assert.ok(!inPath({...p,x:tri.x+BED.back},{...tri,v:BED.fast}))
})

test('the Nian roar covers the rear core and respects intact cover, and its charge stops at pillars',()=>{
  const b={x:0,z:0,size:NIAN.size,a:0}
  assert.ok(inRoar(b,{x:-2.19,z:0},roarRadius({})))
  assert.ok(!inRoar(b,{x:-2.21,z:0},roarRadius({})))
  assert.ok(!inRoar(b,{x:8,z:0},roarRadius({})))
  assert.ok(inRoar(b,{x:8,z:0},roarRadius({rage:true})))
  const pillar={id:6,kind:'pillar',x:8,z:0,w:1.2,d:1.2,h:5}
  assert.ok(coverIntact(pillar,{}));assert.ok(!coverIntact(pillar,{worn:[6]}))
  assert.ok(!coverIntact(pillar,{broken:[6]}))
  const level={w:52,d:52,solids:[pillar]}
  const tip=chargeTip(level,b,0,NIAN.charge)
  assert.ok(tip.x>5&&tip.x<6)
  assert.ok(chargeTip(level,b,0,.16).x<tip.x)
  pillar.brk=1
  assert.ok(chargeTip(level,b,0,NIAN.charge).x>12)
})

test('a flight forecast terminates at the real landing tick and rejects an intervening prop',()=>{
  const s=boot('feast','dumpling',4),A=s._.act
  Object.assign(A,{steam:[999,999],nextShow:9,flour:[0,0]})
  const u=A.units[0]
  A.units=[u]
  Object.assign(u,{x:1,z:0,vx:4,vy:3,vz:0,y:1.2,hp:1000,st:FLY,bomb:true,safe:true,by:u.o})
  const saved={...u},pred=dishLanding(A,u)
  assert.deepEqual(u,saved);assert.ok(pred.ticks>3)
  assert.equal(dishLanding({blocks:[{o:{x:pred.x,y:0,z:pred.z,h:15},r:4}]},u),undefined)
  for(let tick=1;tick<=pred.ticks;tick++){
    step(s)
    if(tick<pred.ticks){
      const dest=s.act.landings.find(q=>q[0]===u.id)
      near(dest[2]/100,pred.x,.006);assert.equal(dest[4],pred.ticks-tick)
    }
  }
  const e=s.events.find(e=>e.type==='plop')
  assert.ok(e);near(e.x,pred.x);near(e.z,pred.z);near(e.at,s.t)
  assert.ok(DISH.hit>DISH.plate)
})

test('a ticket gate under the floor can still be closing, and one that is lowering still blocks until passable',()=>{
  const course=buildCourse(419),door=course.gates[0].doors[0]
  const state=k=>{const t=(k-door.phase+2)*door.period;pose(course,t);return openLane(door,t)}
  assert.equal(state(.001),'closed')
  assert.equal(state(.2),'open')
  assert.equal(state(.54),'closing')
  assert.equal(state(.59),'closed')
})

test('the unswept stone preview stops at first contact without moving a resting stone',()=>{
  const s=game('curling',4),f=s.field,p=s.players[f.thrower]
  f.angle=0;f.power=.6;f.charging=true
  f.stones=[{x:0,z:1,spin:0,team:1-f.team,vx:0,vz:0}]
  const before=structuredClone(f)
  const aim=shotPreview(f,.6)
  assert.deepEqual(f,before)
  assert.ok(aim.hit&&!aim.out)
  s._.input[p.i].J=true
  for(let j=0;j<90&&!s.events.some(e=>e.type==='clink');j++)step(s)
  const contact=s.events.find(e=>e.type==='clink')
  assert.ok(contact);near(aim.x,contact.x);near(aim.z,contact.z)
  near(Math.hypot(contact.x,contact.z-f.stones[0].z),STONE*2)
  const brush=s.players.find(q=>q.team===p.team&&q!==p),last=f.stones.at(-1)
  last.vx=1;last.vz=0;brush.x=last.x-ICE.slack-.01;brush.z=last.z
  assert.ok(!eligibleBrush(f,brush));brush.x+=.02;assert.ok(eligibleBrush(f,brush))
})

test('nearest station, sack and stall retain the round boundary in a narrow layout',()=>{
  for(const [q,r,select] of [[PANS[0],SCALE.pan,panAt],[sackSpot(0),SCALE.bag,bagAt],[STALLS[0],STALL.reach,stallAt]]){
    assert.equal(select({x:q.x,z:q.z+r-.001}),0)
    assert.equal(select({x:q.x,z:q.z+r+.001}),-1)
  }
})

test('giant and regular claw rings coincide with first contact; the winch saves the last eligible frame first',()=>{
  const o={x:600,y:400,r:28,k:'gold'}
  for(const augments of [[],['giant']]){
    const p={id:'self',x:600,angle:0,augments,hooks:[]}
    const shot=trace({mine:{ores:[o]},players:[p]},p)
    near(shot.d,o.y-RAIL-grabRadius(p,o))
  }
  const p={x:0,hooks:[.81,.72,.28,.27].map(t=>({x:200*t,y:RAIL,cargo:o,haul:200}))}
  assert.equal(activeHook(p),p.hooks[2]);assert.ok(winch(p,p.hooks[1]).ready)
  assert.ok(winch(p,p.hooks[2]).ready);assert.ok(!winch(p,p.hooks[3]).ready)
  p.hooks[2].pull=5
  assert.equal(activeHook(p),p.hooks[1])
  p.hooks[1].pull=5
  assert.equal(activeHook(p),p.hooks[0])
  const trail={x:12,y:13,ex:12,ey:170}
  assert.ok(trailHits(trail,{...o,x:12+BLAST.trail+o.r,y:100}))
  assert.ok(!trailHits(trail,{...o,x:12+BLAST.trail+o.r+.01,y:100}))
  assert.equal(WINCH.enter+WINCH.exit,1)
})

test('simultaneous hits collapse into one reading; burn and fall damage never track an unseen attacker',()=>{
  const me={id:'a'},hud={last:0,time:1}
  const s={t:4,events:[
    {id:1,type:'hit',t:3,pid:'a',owner:'b',bearing:1},
    {id:2,type:'hit',t:4,pid:'a',owner:'b',bearing:2.1},
    {id:3,type:'hit',t:4,pid:'a',owner:'b',bearing:2.14},
    {id:4,type:'hit',t:4,pid:'a',bearing:null},
    {id:5,type:'hit',t:4,pid:'b',owner:'a',amount:18},
    {id:6,type:'hit',t:4,pid:'b',owner:'a',amount:17,fatal:true}
  ]}
  combatFeedback(hud,s,me)
  assert.equal(hud.amount,35);assert.equal(hud.kill,1);assert.equal(hud.directions.length,1)
  near(hud.directions[0].angle,2.14)
  hud.time+=.41;combatFeedback(hud,s,me)
  assert.equal(hud.directions.length,0);assert.equal(hud.amount,35)
})

test('grenade event, flash suppression, fire extinction and the visible defuse boundary use the same clock',()=>{
  const me={id:'a',team:0,x:90,y:110,elev:0},other={id:'b',team:1,x:92,y:112}
  const s={phase:'play',map:'deck',players:[me,other],raid:{winner:-1,attacker:1,grenades:[],clouds:[],trails:[]}}
  const scene=new T.Scene(),v=new FieldSignals(scene,s.map)
  const q={x:110,y:110,elev:0,owner:'b',kind:'fire',radius:AREA.fire,ttl:2,next:0}
  s.raid.clouds.push(q)
  v.update(s,me,{},dt);assert.equal(v.cues.n,1);near(read(v.cues,'axes')[0],AREA.fire/20)
  s.raid.clouds.push({...q,kind:'smoke',radius:AREA.smoke})
  utility(s,{},dt,()=>false)
  v.update(s,me,{},dt);assert.equal(v.cues.n,0)
  assert.ok(!s.raid.clouds.some(o=>o.kind==='fire'))
  s.raid.clouds=[];s.raid.charge=q
  me.x=q.x-AREA.defuse;assert.ok(canReachCharge(me,q,[]));me.x-=.01;assert.ok(!canReachCharge(me,q,[]))
  me.flash=1;v.update(s,me,{},dt);assert.equal(v.cues.n,0)
  near(blastSlice({z:21},me),AREA.he)
  near(blastSlice({z:21+AREA.he},me),0)
  const items=new FieldItems(scene,true)
  items.update({clouds:[q]},1)
  assert.ok(items.fire.visible&&items.fire.count>0)
  items.update({clouds:[]},1+dt);assert.equal(items.fire.count,0)
  v.dispose();items.dispose()
})

test('a deck wall blocks a world cue, including at the start of an observed round',()=>{
  const me={id:'me',team:0,x:136,y:177,elev:0}
  const s={map:'deck',phase:'play',players:[me],raid:{winner:-1,clouds:[],trails:[]}}
  const display=new FieldSignals(new T.Scene(),'deck')
  assert.equal(display.visible(s,me,{x:260,y:177,elev:0}),false)
  assert.equal(display.visible(s,me,{x:155,y:177,elev:0}),true)
  display.dispose()
})

test('the disarm prompt obeys the exact inclusive reach, floor difference and wall check',()=>{
  const p={id:'d',team:0,x:100,y:200,elev:0}
  const charge={x:145,y:200,elev:0}
  const a={charge,planted:0,attacker:1,winner:-1,sites:[{name:'A'}],fuse:30,loot:[]}
  const g={map:'deck',hex:true,rounds:12,t:50,phase:'play',raid:a,players:[p]}
  assert.match(raidHint(g,p),/按住 E 拆除/)
  assert.equal(raidHint(g,p,true),'长按拆除 10s')
  p.kit=true
  assert.equal(raidHint(g,p,true),'长按拆除 5s')
  p.work=2;assert.equal(raidHint(g,p),'');p.work=0
  p.x-=.01;assert.doesNotMatch(raidHint(g,p),/按住 E/)
  p.x=120;p.elev=30;assert.doesNotMatch(raidHint(g,p),/按住 E/)
  p.elev=0;p.x=168;charge.x=171;assert.doesNotMatch(raidHint(g,p),/按住 E/)
})

test('a floor patch follows a slope, rejects drops and walls, and refreshes when cover breaks',()=>{
  // Ramp y = x/5, and a pane at x = 1. The ray mask drops the pane after shatter.
  const xyz=new Float32Array([
    -5,-1,-5, 5,1,-5, -5,-1,5,   5,1,5, 5,1,-5, -5,-1,5,
    1,-1,-4, 1,3,-4, 1,-1,4,     1,3,4, 1,3,-4, 1,-1,4
  ])
  const walls={solid:new Solid(xyz,new Uint8Array([PLAYER,PLAYER,SIGHT,SIGHT]),null,new Uint8Array([0,0,1,1]))}
  const source={x:0,y:0,elev:0,radius:AREA.fire}
  near(floorAt(walls,-2,0,0),-.4)
  assert.equal(floorAt(walls,-7,0,0),null)
  assert.equal(fireFloor(walls,source,2,0),null)
  near(fireFloor(walls,source,-2,0),-.4)
  const surface=new Footprints(walls,4),c=new Telegraphs(new T.Scene(),4,{surface})
  const draw=broken=>{
    surface.frame({broken});c.begin()
    c.disc({x:0,z:0},AREA.fire/20,{style:'live',surface:{source,kind:'fire',base:0}})
    c.end(dt)
  }
  draw([])
  const north=(surface.grid/2*(surface.grid+1)+surface.grid/2+5)*4
  assert.equal(surface.pixels[north+1],0)
  const version=surface.texture.version
  draw([]);assert.equal(surface.texture.version,version)
  walls.solid.gone=new Uint8Array([0,1])
  draw([1]);assert.equal(surface.pixels[north+1],1)
  assert.ok(surface.texture.version>version)
  near(surface.pixels[north],surface.pixels[north+2])
  near(fireFloor(walls,source,2,0),.4)
  c.dispose()
})

test('smoke grenades and deployed clouds never share geometry, material or lifetime',()=>{
  const scene=new T.Scene(),items=new FieldItems(scene,true)
  const device={x:41,y:90,z:26,kind:'smoke'},cloud={kind:'smoke',elev:6,x:67,y:125,radius:AREA.smoke}
  const screen=items.pools.get('cloud').nodes[0]
  assert.equal(screen.visible,false)
  items.update({grenades:[device],clouds:[cloud]},.5)
  const shell=items.pools.get('smoke').nodes[0]
  assert.notEqual(screen,shell)
  assert.equal(shell.visible,true);assert.equal(screen.visible,true)
  assert.equal(screen.children[0].material,items.smoke)
  assert.equal(screen.children[0].geometry,items.volume)
  assert.notEqual(shell.children[0].geometry,items.volume)
  near(screen.scale.x,AREA.smoke/20);near(screen.position.y,(cloud.elev+32)/20)
  items.update({clouds:[cloud]},1)
  assert.equal(shell.visible,false);assert.equal(screen.visible,true)
  items.update({clouds:[],grenades:[device]},1.5)
  assert.equal(shell.visible,true);assert.equal(screen.visible,false)
  items.dispose();assert.equal(scene.children.length,0)
})

test('a fading operator does not spawn a ghost lantern while the lantern role retains it',()=>{
  const scene=new T.Scene(),soldier=new Operator(scene,{},0,'#ff5740')
  const ghost=new Hero(0,{idle:false}),p={x:0,y:0,z:0,vx:0,vy:0,vz:0,a:0,angle:0,ground:true}
  ghost.ghost=.8;ghost.update(p,dt,1);assert.ok(ghost.lamp.visible)
  soldier.dead=1.5;soldier.update(p,dt,1.6)
  assert.ok(soldier.hero.ghost>.5);assert.equal(soldier.hero.lamp,undefined)
  soldier.dispose();ghost.dispose()
})

test('the same Gold Hook discharge keeps its silhouette while the trailing light fades',()=>{
  const rope=new Ropes(new T.Scene()),key={},a=new T.Vector3(1,2,.7),b=new T.Vector3(3,4,.7)
  const paint=alpha=>{
    rope.begin();rope.draw(key,a,b,{kind:ARC,dt:0,tension:1,color:new T.Color(0x99ddee),alpha});rope.finish()
    return [rope.pos.slice(0,138),rope.side.slice(0,92)]
  }
  const [one,c]=paint(1),[two,d]=paint(.24)
  assert.deepEqual(one,two);assert.ok(d[1]<c[1]);assert.ok(d[1]<d.at(-1))
  near((two[0]+two[3])/2,a.x);near((two[133]+two[136])/2,b.y)
  rope.dispose()
})

test('nearby returning claws share a dust puff but retain separate catches and separate distant plumes',()=>{
  const mat=new T.MeshBasicMaterial(),stage=new T.Group()
  const fx=new OreFx(stage,{sheet:{texture:null},solid:()=>mat},false)
  fx.dust(1,1,3)
  const one=fx.list.length;assert.ok(one>0)
  for(let i=0;i<20;i++)fx.dust(1.1,1.17,3)
  assert.equal(fx.list.length,one)
  fx.dust(2,1,3);assert.equal(fx.list.length,one*2)
  const before=fx.list.length
  fx.catch(1,1,'gold',true);fx.catch(1,1,'gold',true)
  assert.ok(fx.list.length>before+2)
  fx.update(.28)
  const settled=fx.list.length
  fx.dust(1,1,3);assert.equal(fx.list.length,settled+one)
  fx.clear();assert.equal(fx.plumes.length,0)
  fx.dispose();mat.dispose()
})
