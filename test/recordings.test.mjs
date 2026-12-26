import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {PROGRAM} from '../dist/js/relay.js'
import {ACTS} from '../dist/js/feast/index.js'
import {SONG} from '../dist/js/feast/acts/dance.js'
import {Sound as Party} from '../dist/js/kit/sound.js'
import {Sound as Industrial} from '../dist/js/industrial-audio.js'
import {CUES} from '../dist/js/recording-cues.js'
import {TRACKS,PLAY_MUSIC,trackFor,playlistFor,Recordings,decodeClip} from '../dist/js/recordings.js'

const tick=()=>new Promise(resolve=>setImmediate(resolve))
const close=(a,b,epsilon=1e-6)=>assert.ok(Math.abs(a-b)<epsilon,a+' ≠ '+b)
const file=new URL('../dist/audio/recordings/',import.meta.url)
const clip=id=>readFileSync(new URL(id+'.mp3',file))
const media=id=>({id,duration:id==='beat'?64:id==='cues'?40.13428:52})
const param=()=>({value:1,setValueAtTime(v){this.value=v},linearRampToValueAtTime(v){this.value=v},
  setTargetAtTime(v){this.value=v},cancelScheduledValues(){}})
const node=()=>({gain:param(),connect(to){this.to=to;return to},disconnect(){this.to=null}})
function fixture(load=(_,id)=>media(id)){
  const bus=node(),fx=node(),sources=[]
  const ctx={currentTime:0,outputLatency:0,state:'running',createGain:node,
    createStereoPanner:()=>({...node(),pan:param()}),
    createBufferSource(){
      const source={...node(),playbackRate:param(),start(...args){this.args=args},
        stop(at=ctx.currentTime){assert.ok(this.args,'source was stopped before starting');this.stopAt=at}}
      sources.push(source)
      return source
    }}
  const mix=new Recordings(ctx,bus,fx,load)
  return {ctx,bus,fx,sources,mix}
}

test('all 44 modes resolve to packaged tracks, with quiet FPS play including relay and training',()=>{
  assert.deepEqual(Object.keys(PLAY_MUSIC).sort(),[...PROGRAM].sort())
  for(const id of PROGRAM){
    const track=trackFor('party','play',id)
    if(id==='fuse')assert.equal(track,null)
    else assert.ok(Object.hasOwn(TRACKS,track),id)
  }
  for(const page of ['fuse','mine','feast','party']){
    assert.equal(trackFor(page,'silent'),null)
    assert.equal(trackFor(page,'result'),'finale')
    const acts=page==='party'?PROGRAM:page==='feast'?ACTS.map(a=>a.id):[page]
    const required=new Set([trackFor(page,'menu'),'finale'])
    for(const act of acts)for(const scene of ['lobby','play']){
      const track=trackFor(page,scene,act)
      if(track)required.add(track)
    }
    assert.deepEqual(new Set(playlistFor(page)),required,page)
    assert.equal(playlistFor(page)[0],trackFor(page,'menu'))
  }
  assert.equal(trackFor('fuse','play'),null)
  assert.equal(trackFor('party','lobby','fuse'),'briefing')
  assert.equal(trackFor('mine','play'),'lanterns')
  assert.equal(trackFor('party','play','dance'),'beat')
  assert.equal(trackFor('party','play','rhythm'),'beat')
})

test('every real MP3 is present and each offline page includes exactly its own clips once',()=>{
  const names=['cues',...Object.keys(TRACKS)]
  assert.deepEqual(readdirSync(file).filter(x=>x.endsWith('.mp3')).sort(),names.map(k=>k+'.mp3').sort())
  const tags={}
  for(const name of names){
    const bytes=clip(name)
    assert.ok(bytes.length>150000&&bytes.length<1400000,name)
    assert.ok(bytes.toString('ascii',0,3)==='ID3'||bytes[0]===255)
    tags[name]=bytes.subarray(12000,12120).toString('base64')
  }
  for(const [page,base] of Object.entries({fuse:'Fusepoint',mine:'GoldHook',feast:'Feast',party:'NewYearParty'})){
    const offline=readFileSync(new URL('../standalone/'+base+'-3D.html',import.meta.url),'utf8')
    const packed=new Set(['cues',...playlistFor(page)])
    for(const name of names){
      const at=offline.indexOf(tags[name])
      assert.equal(at!==-1,packed.has(name),page+' / '+name)
      if(at!==-1)assert.equal(offline.indexOf(tags[name],at+1),-1,'duplicate '+page+' / '+name)
    }
  }
})

test('embedded decoding is network-free and refuses missing entries instead of fetching externally',async t=>{
  const fetch=globalThis.fetch
  t.after(()=>{delete globalThis.GAME_AUDIO;globalThis.fetch=fetch})
  const calls=[],ctx={decodeAudioData:bytes=>Buffer.from(bytes)}
  globalThis.fetch=async url=>{calls.push(url);return {ok:true,arrayBuffer:async()=>new Uint8Array([1,2,3]).buffer}}
  const signal=new AbortController().signal
  assert.deepEqual(await decodeClip(ctx,'festival',signal),Buffer.from([1,2,3]))
  globalThis.GAME_AUDIO={cues:'AAEC/f7/'}
  assert.deepEqual(await decodeClip(ctx,'cues',signal),Buffer.from([0,1,2,253,254,255]))
  await assert.rejects(decodeClip(ctx,'festival',signal),/缺少/)
  assert.deepEqual(calls,['audio/recordings/festival.mp3'])
})

test('an intro preload is reused even when it completes after play, old decodes cannot restart muted music',async()=>{
  const pending=[]
  const {mix,ctx,sources}=fixture((_,id,signal)=>new Promise(resolve=>pending.push({id,signal,resolve})))
  mix.mix('festival',.5)
  mix.prime('beat')
  mix.mix('beat',.4)
  mix.sync(1.5,118)
  ctx.currentTime=.2
  assert.deepEqual(pending.map(p=>p.id),['cues','festival','beat'])
  assert.ok(pending[1].signal.aborted)
  pending[2].resolve(media('beat'));pending[1].resolve(media('festival'))
  await tick()
  assert.equal(sources.length,1)
  assert.equal(mix.active.id,'beat')
  close(sources[0].args[1],(1.5+.2+.012)*118/120)
  mix.mix('briefing',.37)
  mix.mix(null,0)
  assert.ok(pending.at(-1).signal.aborted)
  pending.at(-1).resolve(media('briefing'));await tick()
  assert.equal(sources.length,1)
  assert.equal(mix.active,null)
  mix.prime('chase')
  mix.destroy()
  assert.ok(pending[0].signal.aborted&&pending.at(-1).signal.aborted)
  for(const p of pending)p.resolve(media(p.id))
  await tick()
  assert.ok(!mix.reel&&!mix.spare)
})

test('the dance clock tolerates late packets and seeks on a tempo change, not on each frame',async()=>{
  const {mix,sources,ctx}=fixture()
  ctx.outputLatency=.032
  mix.mix('beat',.48)
  mix.sync(0,SONG[0].bpm)
  await tick()
  const first=mix.active
  assert.equal(first.duration,64)
  assert.equal(first.src.loopEnd,64)
  close(first.rate,118/120)
  close(first.offset,(first.at+.032)*118/120)
  for(let i=1;i<=200;i++){
    ctx.currentTime=i/15
    mix.sync(ctx.currentTime-(i%3)*.04,118)
  }
  close(mix.origin,-.032,.02)
  assert.equal(sources.length,1)
  mix.mix('beat',.48,'lit')
  assert.equal(mix.active.gain.gain.value,0)
  mix.mix('beat',.48,'dance')
  mix.sync(0,SONG[1].bpm)
  assert.equal(sources.length,2)
  close(mix.active.rate,132/120)
  close(first.src.stopAt,ctx.currentTime+.035)
  first.src.onended()
  assert.equal(mix.active.src,sources[1])
  mix.sync(65,120)
  close(mix.active.offset,1+.032+.012)
  assert.equal(mix.active.rate,1)
  assert.equal(sources.length,3)
})

test('pausing, switching and changing volume resume the right position without stacking loops',async()=>{
  const calls=[]
  const {mix,ctx,bus,sources}=fixture((_,id)=>{calls.push(id);return media(id)})
  mix.mix('lanterns',.38)
  await tick()
  assert.equal(mix.active.gain.to,bus)
  ctx.currentTime=5.012
  mix.mix('lanterns',.29)
  assert.equal(mix.active.gain.gain.value,.29)
  mix.mix(null,0)
  close(sources[0].stopAt,5.067)
  ctx.currentTime=36
  mix.mix('lanterns',.4)
  close(mix.active.offset,5)
  assert.deepEqual(calls,['cues','lanterns'])
  mix.mix('finale',.5)
  await tick()
  assert.equal(mix.active.src.loop,false)
  mix.active.src.onended()
  mix.mix('finale',.4)
  assert.equal(sources.length,3,'results play once')
  assert.equal(mix.active,null)
})

test('the effect reel plays only the requested time range and limits crowds and duplicate events',async()=>{
  const {mix,sources,ctx,fx}=fixture()
  await tick()
  let prev=0
  for(const [id,[offset,duration]] of Object.entries(CUES)){
    assert.ok(offset-prev>.1&&duration>.05&&offset+duration<=mix.reel.duration,id)
    prev=offset+duration
    ctx.currentTime+=1
    assert.ok(mix.cue(id,.8,-1,.85))
    const v=sources.at(-1)
    assert.deepEqual(v.args,[ctx.currentTime,offset,duration],id)
    assert.equal(v.to.to.to,fx)
    assert.equal(v.to.to.pan.value,-.9)
    assert.ok(v.to.gain.value>0&&v.to.gain.value<=1)
    close(v.playbackRate.value,.85)
    mix.cue(id)
    assert.equal(sources.at(-1),v)
    v.onended()
  }
  assert.equal(sources.length,52)
  assert.equal(mix.voices.size,0)
  assert.equal(mix.cue('not-a-clip'),false)
  for(let i=0;i<21;i++){ctx.currentTime++;mix.cue('paper')}
  assert.equal(mix.voices.size,14)
  mix.silence()
  assert.equal(mix.voices.size,0)
  assert.ok(sources.slice(-14).every(src=>src.stopAt===ctx.currentTime))
})

test('failed music and effects can recover, without retrying the reel on every click',async()=>{
  const attempts={}
  const {ctx,mix}=fixture((_,id)=>{
    attempts[id]=(attempts[id]||0)+1
    return attempts[id]>1?media(id):null
  })
  mix.mix('briefing',.3);await tick()
  assert.equal(mix.active,null)
  mix.mix('briefing',.3);await tick()
  assert.equal(mix.active.id,'briefing')
  for(let i=0;i<50;i++)assert.equal(mix.cue('click'),false)
  assert.equal(attempts.cues,1)
  ctx.currentTime=10.1
  mix.cue('click');await tick()
  assert.equal(mix.cue('click'),true)
  assert.equal(attempts.cues,2)
})

for(const Mixer of [Party,Industrial])test((Mixer===Party?'relay':'dedicated')+' music and effects have independent gains and no music during live FPS',async()=>{
  const {ctx,fx,bus,mix}=fixture()
  const game=new Mixer()
  Object.assign(game,{ctx,fx,song:bus,duck:node(),recordings:mix,beds:[],mine:false})
  game.theme?.('fuse')
  game.scene('lobby');await tick()
  assert.equal(mix.active.id,'briefing')
  game.setMusic(true,.25)
  game.setSfx(true,.6)
  close(fx.gain.value,.6)
  game.play('click')
  assert.equal(mix.voices.size,1)
  game.setSfx(false,.6)
  assert.equal(fx.gain.value,0)
  assert.equal(mix.voices.size,0)
  assert.equal(mix.active.id,'briefing')
  game.setSfx(true,.6);game.scene('play');await tick()
  assert.equal(mix.active,null)
  game.scene('result');await tick()
  assert.equal(mix.active.id,'finale')
  assert.deepEqual(mix.active.src.args,[mix.active.at,0])
  game.scene('play')
  game.scene('result','retry');await tick()
  assert.equal(mix.active.id,'finale')
  assert.equal(mix.active.src.loop,false)
  assert.deepEqual(mix.active.src.args,[mix.active.at,6.974,5.25])
  game.setMusic(false,.25)
  assert.equal(mix.active,null)
  close(fx.gain.value,.6)
})
