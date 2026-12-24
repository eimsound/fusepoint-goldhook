import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,step,snapshot,isPrivate} from '../dist/js/sim.js';
import {trimFloats} from '../dist/js/room.js';
import {hintFor} from '../dist/js/feast/index.js';
import act,{SONG,MOVES,DIR,TABLE,PAY} from '../dist/js/feast/acts/dance.js';

const DT=1/30;
const people=(n,bot)=>Array.from({length:n},(_,i)=>({id:'p'+i,name:'亲戚'+i,skin:i,bot}));
function start(n,seed=7,bot=false,options={}){
  const s=createGame(people(n,bot),{modes:['feast'],acts:['dance'],seed,...options});
  while(s.phase!=='play')step(s,{},DT);
  return s;
}
const until=(s,name,inputs=()=>({}),each=()=>{})=>{
  for(let i=0;i<30*95&&s.phase==='play'&&s.act.step!==name;i++){step(s,inputs(s),DT);each(s)}
  assert.equal(s.act.step,name);
};
const next=(s,name,...rest)=>{const now=s.act.from;while(s.phase==='play'&&s.act.from===now)step(s,{},DT);until(s,name,...rest)};
const wire=(s,id)=>JSON.stringify(snapshot(s,id),trimFloats);
const secrets=s=>s._.act.who;
const thieves=s=>s.players.filter(p=>secrets(s)[p.id].role==='thief').map(p=>p.id);
const press=code=>DIR[code]?{x:DIR[code][0],y:DIR[code][1]}:{jump:code==='J',dash:code==='S',fire:code==='F'};
// A dancer who follows the list on their own screen, `late` seconds behind the beat.
function follower(late=0,{list='own',only}={}){
  return s=>{
    const inputs={};
    for(const p of s.players){
      if(only&&p.id!==only)continue;
      const calls=list==='own'?snapshot(s,p.id).act.moves:s.act.moves;
      const call=calls.find(([t])=>s.t+DT>=t+late&&s.t+DT<t+late+.1);
      inputs[p.id]=call?press(call[1]):{};
    }
    return inputs;
  };
}

for(const n of [1,2,3,5,7,10])test(`dance: two verses with ${n} players fit the act and stay small`,()=>{
  const s=start(n,20+n,true),steps=[];
  let largest=0,last='';
  for(let i=0;s.phase==='play'&&i<3000;i++){
    if(s.act.step!==last)steps.push(last=s.act.step);
    if(i%7===0)for(const p of s.players)largest=Math.max(largest,Buffer.byteLength(wire(s,p.id)));
    for(const p of s.players)assert.ok([p.x,p.y,p.z,p.vx,p.vy,p.vz,p.score].every(Number.isFinite));
    step(s,{},DT);
  }
  assert.equal(s.phase,'tally');
  assert.deepEqual(steps,SONG.flatMap(v=>v.script.map(([name])=>name)));
  assert.ok(largest<12000,'snapshot is '+largest+' bytes');
});
test('dance: roles scale with the table, and a short table borrows relatives',()=>{
  for(const [n,count] of [[4,1],[6,1],[7,2],[10,2]])for(let seed=1;seed<9;seed++){
    const s=start(n,seed),first=thieves(s);
    assert.equal(first.length,count);
    until(s,'cheer');next(s,'ready');
    const second=thieves(s);
    assert.equal(second.length,count);
  }
  for(const n of [1,2,3]){
    const s=start(n,15+n);
    assert.equal(s.players.length,5);
    assert.equal(thieves(s).length,1);
    assert.ok(s.players.filter(p=>p._.seat).length===5-n);
  }
});
test('dance: calls are published well ahead on the beat grid',()=>{
  const s=start(5,3);
  let lead=9,seen='';
  for(let i=0;i<30*80&&s.phase==='play';i++){
    const key=JSON.stringify(s.act.moves);
    if(s.act.moves.length&&key!==seen){
      seen=key;lead=Math.min(lead,s.act.moves[0][0]-s.t);
      const {bpm,at}=s.act.beat;
      for(const [t,code] of s.act.moves){
        assert.ok(MOVES[code]);
        const beat=(t-at)*bpm/60;assert.ok(Math.abs(beat-Math.round(beat))<1e-6,'on the grid');
      }
    }
    step(s,{},DT);
  }
  assert.ok(lead>1.7,'warning is '+lead);
});
test('dance: a 0.15 s network delay still scores, wrong and missing moves break the streak',()=>{
  for(const late of [-.12,0,.08,.15]){
    const s=start(5,4);until(s,'dark',follower(late));
    for(const p of s.players){
      const res=secrets(s)[p.id].res;
      assert.equal(res.length,8);assert.ok(res.every(q=>q>0),late+' '+res);
      if(late===.08)assert.ok(res.slice(3).every(q=>q===2),'the judge adapts to a steady delay');
    }
  }
  const s=start(5,4),honest=s.players.find(p=>!thieves(s).includes(p.id));
  until(s,'dark',s=>{const all=follower(0)(s);if(s.t>4)delete all[honest.id];return all});
  assert.equal(secrets(s)[honest.id].streak,0);
  assert.ok(s.players.some(p=>secrets(s)[p.id].streak===8));
});
test('dance: mashing every button is worse than dancing',()=>{
  const s=start(4,11);
  until(s,'dark',s=>{
    const k=follower(0)(s),i=Math.round(s.t*30);
    k.p0={jump:i%6<3,dash:i%8<4,fire:i%10<5,x:Math.sin(i),y:Math.cos(i)};return k;
  });
  const res=secrets(s).p0.res;
  assert.ok(res.filter(q=>q>0).length<=4,'masher got '+res);
});
test('dance: only the thief receives altered calls and is paid for them in secret',()=>{
  let altered=0;
  for(let seed=1;seed<7;seed++){
    const s=start(6,seed),[thief]=thieves(s),shared=JSON.stringify(s.act.moves);
    for(const p of s.players){
      const view=snapshot(s,p.id),mine=JSON.stringify(view.act.moves);
      if(p.id===thief){assert.notEqual(mine,shared);assert.ok(view.act.mine.fake.includes('1'));altered++}
      else assert.equal(view.act.mine.fake,undefined);
    }
    until(s,'dark',follower(0));
    const p=s.players.find(q=>q.id===thief),other=s.players.find(q=>q.id!==thief);
    const own=snapshot(s,thief).players.find(q=>q.id===thief).score,shown=snapshot(s,other.id).players.find(q=>q.id===thief).score;
    assert.ok(own>p.score);assert.equal(shown,null);
    assert.ok(s.act.d[thief][4]<8,'the crowd sees a stumble');
  }
  assert.equal(altered,6);
});
// Moving every secret from one person to another must not change one byte for a bystander.
test('dance: a bystander snapshot never depends on who the thief is',()=>{
  const s=start(8,5,true);
  let checked=0;
  for(let i=0;s.phase==='play'&&i<2700;i++){
    step(s,{},DT);
    if(s.phase!=='play'||i%5||s.act.out?.thieves)continue;
    const who=secrets(s),[a]=thieves(s),b=s.players.find(p=>!thieves(s).includes(p.id)).id;
    const others=s.players.filter(p=>p.id!==a&&p.id!==b&&!who[p.id].mates.includes(a)).map(p=>p.id);
    const before=others.map(id=>wire(s,id)),public_=wire(s,undefined);
    [who[a],who[b]]=[who[b],who[a]];
    assert.deepEqual(others.map(id=>wire(s,id)),before);
    assert.equal(wire(s,undefined),public_);
    [who[a],who[b]]=[who[b],who[a]];
    for(const id of others){
      const state=JSON.parse(wire(s,id)),text=JSON.stringify(state);
      assert.equal(state.act.mine.role,'good');
      assert.equal(state.act.mine.fake,undefined);
      assert.ok(!/thief|"alt"|"gain"|"who"/.test(text));
      assert.ok(state.act.moves.length===s.act.moves.length);
      for(const p of state.players)assert.ok(!('mine' in p)&&!('role' in p)&&!('vote' in p));
    }
    checked++;
  }
  assert.ok(checked>300);
});
test('dance: two games that differ only in the thief look the same to everybody else',()=>{
  const a=start(6,9),b=start(6,9),[x]=thieves(a),y=a.players.find(p=>p.id!==x).id;
  const who=secrets(b);[who[x],who[y]]=[who[y],who[x]];
  const watcher=a.players.find(p=>p.id!==x&&p.id!==y).id;
  const crowd=follower(0,{list:'crowd'});
  let frames=0;
  while(a.phase==='play'&&!a.act.out){
    step(a,crowd(a),DT);step(b,crowd(b),DT);
    assert.equal(wire(a,watcher),wire(b,watcher));frames++;
  }
  assert.ok(frames>1000);
});
test('dance: the dark hides names, positions, scores and event owners',()=>{
  const s=start(8,12,true);until(s,'dark');
  const [thief]=thieves(s);
  let hidden=0,revealed=0;
  while(s.act.step==='dark'){
    step(s,{},DT);if(s.act.step!=='dark')break;
    for(const me of s.players){
      const state=snapshot(s,me.id),eyes=state.act.eyes;
      assert.equal(eyes.length+state.act.seen.length,s.players.length-1);
      assert.deepEqual(eyes,[...eyes].sort((m,n)=>m[0]-n[0]||m[1]-n[1]));
      for(const q of state.players){
        if(q.id===me.id)continue;
        const real=s.players.find(p=>p.id===q.id),close=Math.hypot(real.x-me.x,real.z-me.z)<2.5;
        if(state.act.seen.includes(q.id)){revealed++;assert.ok(close||s.shots.some(b=>Math.hypot(b.x-real.x,b.z-real.z)<3))}
        else{hidden++;assert.ok(!close);assert.deepEqual({...q,score:s._.act.frozen[q.id].score},s._.act.frozen[q.id])}
        assert.equal(q.score,null);
      }
      for(const e of state.events)if(e._===undefined)for(const k of ['pid','by'])if(k in e)assert.equal(e[k],me.id);
      for(const b of state.shots)assert.ok(b.owner===null||b.owner===me.id);
    }
  }
  assert.ok(hidden>1000&&revealed>10);assert.ok(thief);
});
test('dance: a thief at the table empties it, an honest visitor goes hungry',()=>{
  const s=start(5,6),[thief]=thieves(s);until(s,'dark');
  const honest=s.players.find(p=>p.id!==thief),p=s.players.find(q=>q.id===thief);
  Object.assign(p,{x:-3,z:TABLE.z+1.35});Object.assign(honest,{x:3,z:TABLE.z+1.35});
  let crunch=0;until(s,'lit',()=>({}),s=>{for(const e of s.events)if(e.type==='crunch'){crunch++;assert.ok(!('pid' in e))}});
  const gone=s.act.dish.split('0').length-1;
  assert.ok(gone>=2,'ate '+gone);assert.equal(secrets(s)[thief].ate,gone);assert.equal(secrets(s)[honest.id].ate,0);assert.ok(crunch);
  assert.equal(snapshot(s,honest.id).act.mine.ate,0);
  const burps=new Set();
  until(s,'tally',()=>({}),s=>{for(const e of s.events)if(e.type==='burp'){burps.add(e.id);assert.ok(!('pid' in e))}});
  for(const id of burps)assert.ok(id>0);
});
function ballot(n,seed,choose){
  const s=start(n,seed);until(s,'vote');
  const bad=thieves(s);
  for(const p of s.players){
    const target=choose(s,p,bad);if(!target)continue;
    const q=s.players.find(v=>v.id===target);
    // Stand everybody else aside so that the first contact is the intended one.
    s.players.forEach((v,i)=>{Object.assign(v,{x:-5.5+i*1.2,z:5.4,vx:0,vz:0,vy:0,y:0,tumble:0,dash:0,dashCd:0,ground:true})});
    Object.assign(p,{x:-1.5,z:-1});Object.assign(q,{x:.2,z:-1});
    step(s,{},DT);step(s,{[p.id]:{x:1,y:0,dash:true}},DT);
    for(let i=0;i<8;i++)step(s,{},DT);
    if(s.act.step==='vote')assert.equal(secrets(s)[p.id].vote,target);
  }
  return {s,bad};
}
test('dance: the last slam is a vote only its owner can see, then the truth pays',()=>{
  const {s,bad}=ballot(5,8,(s,p,bad)=>bad.includes(p.id)?s.players.find(q=>q!==p).id:bad[0]);
  for(const p of s.players)for(const q of s.players){
    const state=snapshot(s,q.id);
    assert.equal(state.act.mine.vote,secrets(s)[q.id].vote);assert.equal(state.act.out,null);
    for(const e of state.events)assert.ok(e.by==null||e.by===q.id);
  }
  until(s,'tally');
  assert.equal(s.act.out.id,bad[0]);assert.equal(s.act.out.v[s.players.find(p=>!bad.includes(p.id)).id],bad[0]);
  assert.ok(!('thieves' in s.act.out)&&!('guilty' in s.act.out),'the truth waits for the cannon');
  const before=Object.fromEntries(s.players.map(p=>[p.id,p.score]));
  let top=0;until(s,'cheer',()=>({}),s=>{top=Math.max(top,s.players.find(p=>p.id===bad[0]).y)});
  assert.ok(top>12,'flew to '+top);
  assert.equal(s.act.out.guilty,true);
  for(const p of s.players)assert.equal(p.score-before[p.id],bad.includes(p.id)?0:PAY.vote+PAY.caught);
});
test('dance: a wrong launch pays the thief and consoles the victim',()=>{
  const {s,bad}=ballot(5,8,(s,p,bad)=>s.players.find(q=>q!==p&&!bad.includes(q.id)).id);
  secrets(s)[bad[0]].ate=2;until(s,'tally');
  const before=Object.fromEntries(s.players.map(p=>[p.id,p.score])),gain=secrets(s)[bad[0]].gain;
  until(s,'cheer');
  assert.equal(s.act.out.guilty,false);
  for(const p of s.players){
    const got=p.score-before[p.id];
    assert.equal(got,bad.includes(p.id)?gain+2*PAY.dish+PAY.escape:p.id===s.act.out.id?PAY.framed:0);
  }
});
test('dance: a head-on clash does not lock a vote',()=>{
  const s=start(5,14);until(s,'vote');
  s.players.forEach((v,i)=>Object.assign(v,{x:-5+i*1.3,z:5.4,vx:0,vz:0}));
  const [p,q]=s.players;Object.assign(p,{x:-2,z:-1});Object.assign(q,{x:2,z:-1});
  step(s,{},DT);step(s,{[p.id]:{x:1,y:0,dash:true},[q.id]:{x:-1,y:0,dash:true}},DT);
  for(let i=0;i<8;i++)step(s,{},DT);
  assert.equal(secrets(s)[p.id].vote,null);assert.equal(secrets(s)[q.id].vote,null);
});
test('dance: a later slam replaces the earlier vote',()=>{
  const s=start(5,8);until(s,'vote');
  const [p,a,b]=s.players;
  s.players.forEach((v,i)=>Object.assign(v,{x:-5.5+i*1.2,z:5.4,vx:0,vz:0,vy:0,y:0,tumble:0,dash:0,dashCd:0,ground:true}));
  Object.assign(p,{x:-1.5,z:-1});Object.assign(a,{x:.2,z:-1});
  step(s,{},DT);step(s,{[p.id]:{x:1,y:0,dash:true}},DT);
  for(let i=0;i<8;i++)step(s,{},DT);
  assert.equal(secrets(s)[p.id].vote,a.id);
  s.players.forEach((v,i)=>Object.assign(v,{x:-5.5+i*1.2,z:5.4,vx:0,vz:0,vy:0,y:0,tumble:0,dash:0,dashCd:0,ground:true}));
  Object.assign(p,{x:-1.5,z:1});Object.assign(b,{x:.2,z:1});p.dashCd=0;
  step(s,{},DT);step(s,{[p.id]:{x:1,y:0,dash:true}},DT);
  for(let i=0;i<8;i++)step(s,{},DT);
  assert.equal(secrets(s)[p.id].vote,b.id);
});
test('dance: fewer than four seats still hide one thief among five',()=>{
  const s=start(3,15);
  assert.equal(s.players.length,5);assert.equal(thieves(s).length,1);
  until(s,'cheer');
  assert.equal(s.act.out.thieves.length,1);
});
test('dance: scores stay hidden until the cannon tells the truth',()=>{
  const s=start(5,11);until(s,'vote');
  for(const me of s.players){
    const state=snapshot(s,me.id);
    for(const q of state.players)if(q.id!==me.id)assert.equal(q.score,null);
    assert.equal(typeof state.players.find(q=>q.id===me.id).score,'number');
  }
  until(s,'cheer');
  for(const q of snapshot(s,'p0').players)assert.equal(typeof q.score,'number');
});
test('dance: the second verse only cries wolf on the first ready',()=>{
  const s=start(5,4);until(s,'cheer');next(s,'ready');
  assert.equal(s.act.loop,2);
  assert.match(hintFor(snapshot(s,'p0'),s.players[0]),/换人偷了/);
  next(s,'dance');next(s,'dark');next(s,'lit');next(s,'ready');
  assert.equal(s.act.loop,2);
  assert.doesNotMatch(hintFor(snapshot(s,'p0'),s.players[0]),/换人偷了/);
});
test('dance: oil is scarce, and crumbs or burps get a spoken clue',()=>{
  const s=start(6,6);until(s,'dark');
  const jars=s.items.filter(o=>o.kind==='jar');
  assert.ok(jars.length===1||jars.length===2);
  assert.ok(Object.values(secrets(s)).every(w=>w.oil===0));
  const said=[];
  Object.assign(s.players.find(q=>q.id===thieves(s)[0]),{x:3,z:TABLE.z+1.35});
  until(s,'vote',()=>({}),u=>{for(const e of u.events)if(e.type==='notice')said.push(e.text)});
  assert.ok(said.some(text=>/碎屑|打嗝/.test(text)),said.join('|'));
});
test('dance: bots dance imperfectly, steal, and catch thieves about as often as people guess',()=>{
  let right=0,wrong=0,ate=0,hits=0,calls=0;
  for(let seed=1;seed<=24;seed++){
    const s=start(seed%2?5:10,seed,true);let seen=false;
    while(s.phase==='play'){
      step(s,{},DT);
      if(s.act.step==='tally'&&!seen){seen=true;for(const w of Object.values(secrets(s))){calls+=w.res.length;hits+=w.res.filter(q=>q>0).length;ate+=w.ate}}
      if(s.act.step==='cheer'&&seen){seen=false;if(s.act.out.guilty)right++;else wrong++}
    }
  }
  assert.ok(hits/calls>.6&&hits/calls<.95,'bots hit '+hits/calls);
  assert.ok(ate>40);assert.ok(right>8&&wrong>8,right+' right, '+wrong+' wrong');
});
test('dance: bots never look at the hidden role',()=>{
  // Two identical tables, except that another person holds the thief card. The bots
  // who hold no card must press exactly the same keys until the thief acts differently.
  const a=start(6,31,true),b=start(6,31,true),[x]=thieves(a),y=a.players.find(p=>p.id!==x).id;
  const who=secrets(b);[who[x],who[y]]=[who[y],who[x]];
  for(const s of [a,b])for(const id of [x,y])s.players.find(p=>p.id===id).bot=false;
  while(a.act.step!=='tally'){
    const crowd=follower(0,{list:'crowd'}),pick=s=>{const k=crowd(s);return {[x]:k[x],[y]:k[y]}};
    step(a,pick(a),DT);step(b,pick(b),DT);
    for(const p of a.players)assert.deepEqual(p._.input,b.players.find(q=>q.id===p.id)._.input);
  }
});
test('dance: the act stays private and every hint is short',()=>{
  const s=start(8,17,true);
  while(s.phase==='play'){
    assert.equal(isPrivate(s),true);
    for(const p of s.players)assert.ok([...hintFor(snapshot(s,p.id),p)].length<=15);
    step(s,{},DT);
  }
  assert.equal(isPrivate(s),false);
  assert.ok(!('mine' in snapshot(s,'p0').act));
  assert.equal(act.id,'dance');
});