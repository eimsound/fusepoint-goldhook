import test from 'node:test';
import assert from 'node:assert/strict';
import {Sound,SOUNDS,RECIPE,sampleData} from '../dist/js/kit/sound.js';
import {Sound as Industrial} from '../dist/js/industrial-audio.js';

function silent(){
  const s=new Sound();
  s.ctx={state:'running',currentTime:0,createBuffer(_,n,rate){const d=new Float32Array(n);return {d,duration:n/rate,getChannelData:()=>d}}};
  return s;
}

test('The frog follows one laugh through slow frames, and releases it on mute or movement',()=>{
  const s=silent(),starts=[],stops=[]
  const param={setValueAtTime(){},linearRampToValueAtTime(){},setTargetAtTime(){},cancelScheduledValues(){}}
  s.fx={gain:param}
  s.ctx.createGain=()=>({gain:param,connect(){},disconnect(){}})
  s.ctx.createBufferSource=()=>({
    connect(){},disconnect(){},
    start(t,offset){starts.push(offset)},stop(t){stops.push(t)}
  })
  s.laugh.ctx=s.ctx
  s.laugh.clip={duration:8}
  const hero={cast:{id:'naiwa'},idleMix:1,idleTime:.45}
  s.idleVoice({cast:{id:'dou'},idleMix:1})
  assert.equal(starts.length,0)
  s.idleVoice(hero)
  const clock=hero.idleClock
  for(let i=1;i<=15;i++){
    s.ctx.currentTime=i*.18
    hero.idleTime+=.06
    s.idleVoice(hero)
    assert.ok(Math.abs(hero.idleClock()-(.45+s.ctx.currentTime))<.00001)
  }
  assert.deepEqual(starts,[.45])
  s.setSfx(false)
  assert.equal(clock(),undefined)
  s.idleVoice(hero)
  assert.equal(starts.length,1)
  assert.equal(stops.length,1)
  s.setSfx(true)
  hero.idleTime=3.85
  s.idleVoice(hero)
  assert.equal(starts[1],3.85)
  assert.equal(clock(),undefined)
  hero.idleMix=.6
  s.idleVoice(hero)
  assert.equal(stops.length,2)
  assert.equal(hero.idleClock(),undefined)
})

test('every fallback effect renders to a finite, audible, bounded buffer',()=>{
  const s=silent();let seconds=0;
  for(const name of Object.keys(RECIPE)){
    const {d,duration}=s._sample(name);let peak=0;
    for(const v of d){assert.ok(Number.isFinite(v),name);peak=Math.max(peak,Math.abs(v))}
    assert.ok(peak>.5&&peak<=1,name+' peak '+peak);seconds+=duration;
  }
  assert.ok(seconds<60,'the bank stays small on phones: '+seconds.toFixed(1)+' s');
});
test('sound preloading transfers the mix and never replaces a sample already used for input',t=>{
  const s=silent(),queue=[],oldWorker=globalThis.Worker
  globalThis.Worker=class {
    postMessage(list){queue.push(...list)}
    terminate(){this.closed=true}
  }
  t.after(()=>{if(oldWorker)globalThis.Worker=oldWorker;else delete globalThis.Worker})
  s._warm(['jump','dash'])
  const w=s.worker,jump=s._sample('jump'),dash=sampleData('dash')
  assert.deepEqual(queue,['jump','dash'])
  w.onmessage({data:{name:'jump',pcm:sampleData('jump')}})
  w.onmessage({data:{name:'dash',pcm:dash}})
  assert.equal(s.bank.jump,jump)
  assert.deepEqual(s.bank.dash.d,dash)
  w.onmessage({data:null})
  assert.ok(w.closed)
  assert.equal(s.worker,null)
  w.onmessage({data:{name:'land',pcm:dash}})
  assert.equal(s.bank.land,undefined)
})
test('blocked sound workers fall back to idle rendering and stop when the audio context is replaced',t=>{
  const s=silent(),ticks=[],oldWorker=globalThis.Worker,oldIdle=globalThis.requestIdleCallback
  globalThis.Worker=class {constructor(){throw Error('Unavailable')}}
  globalThis.requestIdleCallback=fn=>ticks.push(fn)
  t.after(()=>{
    if(oldWorker)globalThis.Worker=oldWorker;else delete globalThis.Worker
    if(oldIdle)globalThis.requestIdleCallback=oldIdle;else delete globalThis.requestIdleCallback
  })
  s._warm(['jump','dash'])
  assert.equal(s.bank.jump,undefined)
  ticks.shift()()
  assert.ok(s.bank.jump)
  s.ctx=silent().ctx
  ticks.shift()()
  assert.equal(s.bank.dash,undefined)
  assert.equal(ticks.length,0)
})
test('names used by the rules all make a sound',()=>{
  for(const name of ['slam','poke','bonk','dash','jump','land','fire','pop','boom','pick','spill','clash','score','freeze','cannon','roar','cheer','laugh','horn'])assert.ok(SOUNDS.has(name),name);
});
test('the standalone shooter and mine voice every cue their rules send',()=>{
  const s=new Industrial(),played=[],node=()=>({gain:{value:1},playbackRate:{value:1},connect(){},disconnect(){}});
  s.mine=true;s.fx=node();
  s.ctx={state:'running',currentTime:0,sampleRate:24000,createGain:node,
    createBuffer:(_,n)=>{const d=new Float32Array(n);return {d,getChannelData:()=>d}},
    createBufferSource:()=>({...node(),start(){played.push(this.buffer.d)}})};
  for(const name of ['pluck','bell','back','pickup','bank','steal','critical','throw','hit','shield','reload','boom','count','alert']){
    s.ctx.currentTime+=2;s.voices.clear();const n=played.length;s.play(name);
    assert.equal(played.length,n+1,name+' is silent');
    let peak=0;for(const v of played[n]){assert.ok(Number.isFinite(v),name);peak=Math.max(peak,Math.abs(v))}
    assert.ok(peak>.12&&peak<=1,name+' peak '+peak);
  }
});
