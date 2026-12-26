import test from 'node:test'
import assert from 'node:assert/strict'
import {GUNS,equip,fullGun} from '../dist/js/fuse-arms.js'
import {createGame,step} from '../dist/js/sim.js'
import {CUES} from '../dist/js/recording-cues.js'
import {Recordings} from '../dist/js/recordings.js'
import {Footsteps,roundClock,blastFx,markFx,noise,shotFx,WeaponActions} from '../dist/js/port-sound.js'

function mixer(rate=24000){
  const played=[],bank=Object.create(null),fx={bus:true}
  const node=(extra={})=>({
    ...extra,connect(target){this.next=target},disconnect(){this.off=true}
  })
  const ctx={
    state:'running',currentTime:0,sampleRate:rate,
    createBuffer(ch,n,hz){
      const data=new Float32Array(n)
      assert.equal(ch,1)
      return {data,sampleRate:hz,duration:n/hz,getChannelData(){return data}}
    },
    createGain:()=>node({gain:{value:0}}),
    createBiquadFilter:()=>node({frequency:{value:0}}),
    createStereoPanner:()=>node({pan:{value:0}}),
    createBufferSource(){return node({playbackRate:{value:1},start(t,...slice){
      const parts=[]
      for(let o=this;o!==fx;o=o.next){
        assert.ok(o&&parts.length<5,'the source must end on the SFX bus')
        parts.push(o)
      }
      const name=Object.keys(bank).find(k=>bank[k]===this.buffer)
      played.push({name,t,parts,slice,buffer:this.buffer,level:this.next.gain.value,speed:this.playbackRate.value,
        pan:parts.find(p=>p.pan)?.pan.value,cut:parts.find(p=>p.frequency)?.frequency.value})
    }})}
  }
  const sound={sfx:true,mode:'play',ctx,fx,bank,last:Object.create(null),voices:new Set()}
  function advance(dt=1){
    ctx.currentTime+=dt
    for(const src of [...sound.voices])src.onended()
  }
  return {sound,ctx,played,advance,names:()=>played.map(p=>p.name)}
}
const me={id:'p',x:0,y:0,elev:0}
const event=(gun,extra={})=>({gun,pid:me.id,x:0,y:0,kind:gun==='knife'?'blade':'normal',...extra})
const energy=a=>Math.sqrt(a.reduce((sum,v)=>sum+v*v,0)/a.length)
test('every weapon produces a short bounded and click-free effect at mobile and desktop rates',()=>{
  for(const rate of [8000,44100,96000]){
    const {sound,played,advance}=mixer(rate)
    const tones=new Set()
    for(const id of Object.keys(GUNS)){
      shotFx(sound,event(id),me,0)
      const {buffer:b,name,level,speed}=played.at(-1)
      tones.add(name)
      assert.ok(b.sampleRate<=32000&&b.sampleRate<=rate)
      assert.ok(b.duration>.1&&b.duration<.7)
      const peak=b.data.reduce((m,v)=>Math.max(m,Math.abs(v)),0)
      assert.ok(peak>.27&&peak<1,id)
      assert.ok(b.data[0]===0&&b.data.at(-1)===0)
      assert.ok(energy(b.data)*level>.008&&energy(b.data)*level<.16,id)
      assert.ok(speed>.7&&speed<1.4)
      advance()
    }
    assert.equal(played.length,Object.keys(GUNS).length)
    assert.ok(tones.size>=11)
    assert.ok(Object.values(sound.bank).reduce((sum,b)=>sum+b.data.byteLength,0)<620000)
    const one=played.find(p=>p.name==='report-stamped')
    shotFx(sound,event('ak'),me,0)
    assert.equal(played.at(-1).buffer,one.buffer)
  }
})
test('suppression changes the report, level and hearing distance',()=>{
  const {sound,advance,played}=mixer()
  shotFx(sound,event('m4'),me,0)
  advance();shotFx(sound,event('m4s'),me,0)
  assert.notEqual(played[0].buffer,played[1].buffer)
  assert.ok(energy(played[1].buffer.data)*played[1].level<energy(played[0].buffer.data)*played[0].level*.6)
  advance()
  for(const id of ['usp','mp5','m4s','m4'])shotFx(sound,event(id,{x:1050,pid:id}),me,0)
  assert.equal(played.length,3)
  assert.equal(played.at(-1).name,'report-rifle')
})
test('a wall removes direct level and high frequencies, with stereo bearing and elevation preserved',()=>{
  const {sound,played}=mixer()
  const wall=[{x:50,y:-6,w:12,h:140}]
  for(const [pid,x,y,walls] of [['left',100,-90,[]],['right',100,90,[]],['occluded',100,90,wall],['far',1000,900,[]]])
    shotFx(sound,event('ak',{x,y,pid}),me,0,walls)
  const [left,right,occluded,far]=played
  assert.ok(left.pan<0&&right.pan>0)
  assert.equal(left.level,right.level)
  assert.ok(occluded.level<right.level*.5&&occluded.cut<right.cut*.25)
  assert.ok(far.level<right.level*.2&&far.cut<right.cut)
  shotFx(sound,event('ak',{pid:'raised',x:100,y:90,fromZ:500}),me,Math.PI,[])
  assert.ok(played.at(-1).level<right.level&&played.at(-1).pan<0)
  shotFx(sound,event('ak',{pid:'invalid',x:NaN}),me,0)
  assert.equal(played.length,5)
})
test('a decoy remains at its source, simultaneous shooters survive, and extra pellets are quiet',()=>{
  const {sound,played}=mixer()
  shotFx(sound,event('ak',{kind:'decoy',x:30,y:200}),me,0)
  shotFx(sound,event('ak'),me,0)
  shotFx(sound,event('ak'),me,0)
  for(const kind of ['arc','fork','magic','pellet'])shotFx(sound,event('nova',{kind,pid:kind}),me,0)
  shotFx(sound,event('nova',{pid:'a',y:-120}),me,0)
  shotFx(sound,event('nova',{pid:'b',y:120}),me,0)
  assert.equal(played.length,4)
  assert.ok(played[0].pan>0&&played[0].level<played[1].level)
  assert.equal(played[1].pan,undefined)
  assert.ok(played[2].pan<0&&played[3].pan>0)
})
test('blade impact differs from a missed slash for the attacker only',()=>{
  const {sound,played,advance,names}=mixer()
  for(const opts of [{},{body:true},{heavy:true,body:true},{pid:'other',body:true},{pid:'other',x:320}]){
    shotFx(sound,event('knife',opts),me,0)
    advance()
  }
  assert.deepEqual(names(),['report-swipe','report-swipe-hit','report-chop-hit','report-swipe'])
  assert.equal(played[0].buffer,played[3].buffer)
})
test('the thrower hears a blast at the device, with occlusion and a separate short flash transient',()=>{
  const {sound,played,names,advance}=mixer()
  const e={kind:'he',pid:me.id,x:150,y:70,elev:10}
  blastFx(sound,e,me,0,[])
  advance()
  blastFx(sound,e,me,0,[{x:65,y:0,w:30,h:84}])
  blastFx(sound,{...e,kind:'flash'},me,0,[])
  advance()
  blastFx(sound,{...e,x:2680},me,0,[])
  blastFx(sound,{...e,kind:'other'},me,0,[])
  assert.deepEqual(names(),['blast-he','blast-he','blast-flash'])
  const [direct,wall,flash]=played
  assert.ok(direct.pan>0&&direct.pan===wall.pan)
  assert.ok(wall.level<direct.level*.5&&wall.cut<direct.cut*.25)
  assert.ok(flash.buffer.duration<direct.buffer.duration*.6)
  assert.notEqual(flash.buffer,direct.buffer)
})
test('remote volleys reserve headroom and every spatial node is released on completion',()=>{
  const {sound,played,advance}=mixer()
  for(let i=0;i<24;i++)shotFx(sound,event('awp',{pid:'q'+i,x:750,y:60}),me,0)
  assert.equal(played.length,7)
  shotFx(sound,event('ak'),me,0);markFx(sound,'tick')
  assert.equal(sound.voices.size,9)
  advance()
  assert.equal(sound.voices.size,0)
  for(const shot of played)assert.ok(shot.parts.every(part=>part.off))
  delete sound.ctx.createBiquadFilter;delete sound.ctx.createStereoPanner
  shotFx(sound,event('usp',{x:30,y:70,pid:'a'}),me,0)
  assert.equal(played.at(-1).parts.length,2)
})

function actor(id='m4'){
  const mix=mixer(),actions=new WeaponActions()
  const p={...me,gun:id,slot:GUNS[id]?.slot||4,ammo:0,reloadMax:1,reload:0}
  const s={phase:'play',t:0,stage:1,raid:{winner:-1},players:[p,{id:'rival'}]}
  const tick=(change={},dt=.1)=>{
    mix.advance(dt);s.t+=dt
    Object.assign(p,change)
    actions.update(mix.sound,s,p)
  }
  tick()
  return {...mix,s,p,tick,actions}
}
test('reload cues follow actual magazine contacts and cannot complete after an interrupted action',()=>{
  for(const [id,ammo,count] of [['m4',0,3],['m4',8,2],['deagle',0,3],['r8',0,3],['dual',0,4]]){
    const {tick,played,names}=actor(id)
    for(let j=0;j<20;j++)tick({ammo,reload:1-j/20})
    tick({reload:0,ammo:12})
    assert.equal(played.length,count,id+' '+names().join())
    assert.ok(names().includes('hands-release')&&names().includes('hands-seat'))
    if(id==='m4')assert.equal(names().includes('hands-rack'),ammo===0)
    if(id==='r8')assert.ok(names().includes('hands-drum'))
  }
  const {tick,names}=actor()
  tick({reload:.8})
  tick({reload:0,gun:'usp',slot:2})
  for(let i=0;i<30;i++)tick()
  assert.deepEqual(names(),['hands-release','hands-ready'])
})
test('each inserted shell clicks once, manual action cycles follow shots and cancel on a switch',()=>{
  const {tick,names}=actor('nova')
  for(let i=0;i<3;i++)for(const reload of [.91,.67,.29,.12])tick({ammo:i,reload})
  tick({reload:0,ammo:3})
  assert.deepEqual(names(),Array(3).fill('hands-shell'))
  tick({ammo:2});tick();tick()
  assert.equal(names().at(-1),'hands-rack')
  tick({ammo:1});tick({gun:'knife',slot:3});tick();tick()
  assert.equal(names().filter(k=>k==='hands-rack').length,1)
})
test('a frame skipped over the insertion is recoverable from a shell increment, but a cancellation is silent',()=>{
  const {tick,names}=actor('nova')
  tick({reload:.41,ammo:0})
  tick({reload:.98,ammo:1},.21)
  tick({reload:.42})
  tick({reload:0},.18)
  assert.deepEqual(names(),['hands-shell'])
})
test('empty trigger uses the real press edge and never fires on reload, death or round end',()=>{
  const {sound,actions,p,tick,names,s}=actor()
  const fire=on=>actions.trigger(sound,p,on)
  fire(true)
  for(let i=0;i<10;i++){tick();fire(true)}
  fire(false);fire(true)
  tick({reload:.93});fire(false);fire(true)
  tick({reload:0,dead:1});fire(false);fire(true)
  s.raid.winner=0;tick({dead:0});fire(false);fire(true)
  assert.deepEqual(names(),['hands-dry','hands-dry'])
})
test('pull, cancel, hold and release are local only, with no old action after a delayed packet',()=>{
  const {tick,p,s,names}=actor('he')
  Object.assign(s.players[1],{gun:'awp',reload:.8,pin:1,air:15,throwing:.15})
  tick()
  assert.deepEqual(names(),[])
  tick({pin:.28});tick({pin:.74});tick({pin:0})
  tick({pin:.31});tick({pin:1})
  for(let i=0;i<15;i++)tick()
  tick({pin:0,throwing:.36});tick({throwing:.1})
  tick({gun:'ak',slot:1,throwing:0})
  assert.deepEqual(names(),['hands-pin','hands-pin','hands-throw'])
  tick({gun:'smoke',slot:4},1)
  p.dead=1;tick()
  Object.assign(s.players[1],{pin:0,throwing:.3})
  tick()
  assert.equal(names().length,3)
})
test('one jump and one landing, no new remote or stair noise and no muted backlog',()=>{
  const {sound,tick,names,ctx,s}=actor()
  tick({air:.12});tick({air:0})
  for(const air of [4,9,13,16,10,4,0,0,0])tick({air})
  assert.deepEqual(names(),['hands-up','hands-land'])
  sound.sfx=false
  tick({reload:.8})
  shotFx(sound,event('m4'),me,0)
  markFx(sound,'tick')
  noise(sound,'door',me,me,0,[])
  ctx.state='suspended';sound.sfx=true
  tick({reload:.38})
  sound.mode='silent';ctx.state='running'
  tick({reload:.15})
  sound.mode='play';tick({reload:0})
  s.stage++;tick({gun:'knife',slot:3})
  assert.deepEqual(names(),['hands-up','hands-land'])
})

test('the live simulation initiates the pin, launches once and returns without a false equip cue',()=>{
  const roster=[0,1].map(i=>({id:'p'+i,skin:i,name:'Player '+i,bot:false}))
  const s=createGame(roster,{modes:['fuse'],map:'deck',rules:'classic',seed:5,rounds:12,teams:{p0:0,p1:1}})
  const [p]=s.players
  for(let i=0;i<320&&s.phase!=='play';i++){
    const ready={choice:0,ops:['ready'],deal:s.deal}
    step(s,{p0:ready,p1:ready})
  }
  assert.equal(s.phase,'play')
  p.guns[1]=fullGun('m4')
  p.bag.he=1;p.nade='he'
  assert.ok(equip(p,4,0))
  const {sound,names,advance}=mixer(),a=new WeaponActions()
  a.update(sound,s,p)
  for(let i=0;i<32;i++){
    const fire=i<14
    a.trigger(sound,p,fire)
    step(s,{p0:{deal:s.deal,ax:1,fire}})
    advance(1/30)
    a.update(sound,s,p)
  }
  assert.equal(p.slot,1)
  assert.deepEqual(names(),['hands-pin','hands-throw'])
})

async function withReel(mix){
  const reel={duration:40.13428}
  mix.sound.recordings=new Recordings(mix.ctx,{},mix.sound.fx,async()=>reel)
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(mix.sound.recordings.reel,reel)
  return reel
}

test('recorded shots use a single spatial source per shooter with the same wall, distance and panning rules',async()=>{
  const m=mixer(),reel=await withReel(m)
  const {sound,played,advance}=m
  for(const [gun,id] of Object.entries({glock:'nine',deagle:'bigShot',mp9:'shortAuto',m4:'rifleShot',
    ak:'woodShot',awp:'scopeShot',nova:'buckshot',m249:'heavyShot'})){
    advance()
    shotFx(sound,event(gun),me,0)
    assert.equal(played.at(-1).buffer,reel)
    assert.deepEqual(played.at(-1).slice,CUES[id])
  }
  advance()
  for(const [pid,y] of [['left',-80],['right',80]])shotFx(sound,event('ak',{pid,x:120,y}),me,0,[])
  const [left,right]=played.slice(-2)
  assert.ok(left.pan<0&&right.pan>0)
  assert.deepEqual(left.slice,right.slice)
  shotFx(sound,event('ak',{pid:'right',x:120,y:80}),me,0,[])
  assert.equal(played.length,10,'reject a duplicate from the same shooter only')
  advance()
  shotFx(sound,event('ak',{pid:'right',x:120,y:80}),me,0,[{x:46,y:0,w:24,h:84}])
  assert.ok(played.at(-1).cut<right.cut*.25&&played.at(-1).level<right.level*.5)
  advance()
  shotFx(sound,event('m4s'),me,0)
  assert.notEqual(played.at(-1).buffer,reel,'suppressor retains its quiet envelope')
  blastFx(sound,{kind:'he',x:120,y:-80},me,0,[])
  assert.deepEqual(played.at(-1).slice,CUES.burstFar)
  noise(sound,'glass',{x:60,y:10},me,0,[])
  assert.deepEqual(played.at(-1).slice,CUES.pane)
  assert.equal(sound.recordings.voices.size,0,'do not also play a centered cue')
  advance()
  assert.equal(sound.voices.size,0)
})

test('recorded shoes alternate on ground and the magazine and bolt follow separate contacts',async()=>{
  const m=actor('m4')
  await withReel(m)
  const {sound,played,tick,p,advance}=m
  for(let i=0;i<20;i++)tick({reload:1-i/20})
  assert.deepEqual(played.map(q=>q.slice),[CUES.magOut,CUES.magIn,CUES.bolt])
  const feet=new Footsteps()
  const s={t:0,players:[p]}
  Object.assign(p,{x:0,y:0,vx:170,vy:0})
  for(let j=0;j<6;j++){
    p.x+=48;p.walk=j>=3
    s.t+=.27;advance(.27)
    feet.update(sound,s,p,0)
  }
  assert.deepEqual(played.slice(3).map(q=>q.slice),[CUES.leftSole,CUES.rightSole])
  tick({air:12});tick({air:0})
  assert.deepEqual(played.at(-1).slice,CUES.landing)
})

test('the planted core owns the countdown in classic and hex, without double cues or ticks after defusing',()=>{
  for(const classic of [true,false]){
    const heard=[]
    const sound={sfx:true,play:id=>heard.push(id),recordings:{cue(id){heard.push(id);return true}}}
    const s={mode:'fuse',phase:'play',classic,hex:true,raid:{planted:-1,winner:-1}}
    let last
    const tick=t=>{
      s.left=s.raid.fuse=t
      last=roundClock(sound,s,last)
    }
    tick(3);tick(2.95)
    assert.deepEqual(heard,['count'])
    s.raid.planted=0
    for(let i=41;i>=0;i--)tick(i/10)
    assert.deepEqual(heard,['count','coreTick','coreTick','coreAlert','coreAlert','coreAlert'])
    s.raid.winner=1
    tick(2.5);tick(1.8);tick(.9)
    assert.equal(heard.length,6)
    s.raid.winner=-1;sound.sfx=false;tick(20)
    assert.equal(heard.length,6)
    sound.sfx=true;sound.recordings=null
    tick(10);tick(2.6)
    assert.deepEqual(heard.slice(-2),['count','alert'])
  }
})
