import test from 'node:test';
import assert from 'node:assert/strict';
import {Sound,SOUNDS,SCORE} from '../dist/js/kit/sound.js';

function silent(){
  const s=new Sound();
  s.ctx={state:'running',currentTime:0,createBuffer(_,n,rate){const d=new Float32Array(n);return {d,duration:n/rate,getChannelData:()=>d}}};
  return s;
}
test('every instrument renders to a finite, audible, bounded buffer',()=>{
  const s=silent();let seconds=0;
  for(const name of Object.keys(SCORE.RECIPE)){
    const {d,duration}=s._sample(name);let peak=0;
    for(const v of d){assert.ok(Number.isFinite(v),name);peak=Math.max(peak,Math.abs(v))}
    assert.ok(peak>.5&&peak<=1,name+' peak '+peak);seconds+=duration;
  }
  assert.ok(seconds<60,'the bank stays small on phones: '+seconds.toFixed(1)+' s');
});
test('melodies and drum patterns are whole bars of known notes',()=>{
  for(const [id,t] of Object.entries(SCORE.THEMES)){
    for(const line of [t.tune,t.lead,t.bass].filter(Boolean)){
      assert.equal(line.length%8,0,id);assert.ok([...line].every(c=>'-.'.includes(c)||SCORE.NOTE[c]),id+' '+line);
    }
    for(const line of [...t.beat,...t.heavy]){assert.equal(line.length,16,id);assert.ok([...line].every(c=>c==='.'||SCORE.KIT[c]),id+' '+line)}
  }
  for(const id of ['menu','lobby','market','dumpling','rush','dance','nian','party','result'])assert.ok(SCORE.THEMES[id]);
  assert.equal(SCORE.THEMES.dance.bpm,118);
});
test('the dance beat follows the act clock and ignores late packets',()=>{
  const s=silent();s.mode='play';s.act='dance';
  s.sync(0);assert.equal(s.origin,0);
  for(let i=1;i<200;i++){s.ctx.currentTime=i/15;s.sync(i/15-(i%3)*.04)}
  assert.ok(Math.abs(s.origin)<.02,'origin '+s.origin);
  const at=[];s._note=(_,step,when)=>at.push([step,when]);s.step=null;s._run();
  for(const [step,when] of at)assert.ok(Math.abs(when-s.origin-step*60/118/4)<1e-6);
  assert.ok(at.length);
});
test('names used by the rules all make a sound',()=>{
  for(const name of ['slam','poke','bonk','dash','jump','land','fire','pop','boom','pick','spill','clash','score','freeze','cannon','roar','cheer','laugh','horn'])assert.ok(SOUNDS.has(name),name);
});
test('held notes start before they are told to stop, at the live tempo',()=>{
  const s=silent(),param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){}}),stops=[];
  s.ctx.createGain=()=>({gain:param(),connect(){},disconnect(){}});
  s.ctx.createBufferSource=()=>{let on=false;return {playbackRate:param(),connect(){},disconnect(){},start(){on=true},stop(at){assert.ok(on,'stop before start');stops.push(at)}}};
  s.layers={lead:{}};s._hit('suona',1,.5,1,'lead',.2);
  assert.equal(stops.length,1);assert.ok(stops[0]>1.2&&stops[0]<1.3);
  s.mode='play';s.act='dance';s.sync(0,132);
  const at=[];s._note=(_,step,when)=>at.push([step,when]);s._run();
  assert.ok(at.length);for(const [step,when] of at)assert.ok(Math.abs(when-s.origin-step*60/132/4)<1e-6);
});
