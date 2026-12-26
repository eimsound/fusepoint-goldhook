import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,step,snapshot,isPrivate} from '../dist/js/sim.js';
import {trimFloats,receiveInput,consumeInputs} from '../dist/js/room.js';
import {hintFor} from '../dist/js/feast/index.js';
import act,{SONG,MOVES,DIR,PAY} from '../dist/js/feast/acts/dance.js';

import {SEATS,SEAT,seatAt,SIGHT,CHECK,BITE,SECOND_BITE,FULL} from '../dist/js/feast/acts/dance-night.js';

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

const ticks=(s,count,inputs={})=>{for(let i=0;i<count;i++)step(s,inputs,DT)};
const place=(p,x,z)=>Object.assign(p,{x,z,y:0,vx:0,vy:0,vz:0,ground:true,tumble:0,dash:0});
function serving(s,zone=0){
  until(s,'dark');
  const thief=s.players.find(q=>thieves(s).includes(q.id));
  const others=s.players.filter(q=>q!==thief);
  for(const [i,p] of others.entries())place(p,-5+i*1.2,4);
  place(thief,SEATS[zone].x,SEATS[zone].z);
  return {thief,others};
}
function steal(s){
  const {thief}=serving(s);
  ticks(s,Math.ceil(BITE*30),{[thief.id]:{fire:true}});
  assert.equal(secrets(s)[thief.id].ate,1);
}
function voting(s){steal(s);until(s,'vote')}

for(const n of [1,2,3,5,7,10])test(`dance: two verses with ${n} players fit the act and stay small`,()=>{
  const s=start(n,20+n,true),steps=[];
  let largest=0,last='';const rounds=[];
  for(let i=0;s.phase==='play'&&i<3000;i++){
    if(s.act.step!==last){
      steps.push(last=s.act.step);
      if(last==='cheer')rounds.push(s.act.out);
    }
    if(i%7===0)for(const p of s.players)largest=Math.max(largest,Buffer.byteLength(wire(s,p.id)));
    for(const p of s.players)assert.ok([p.x,p.y,p.z,p.vx,p.vy,p.vz,p.score].every(Number.isFinite));
    step(s,{},DT);
  }
  assert.equal(s.phase,'tally');
  assert.equal(rounds.length,2);
  assert.deepEqual(steps,SONG.flatMap((v,i)=>v.script.map(([name])=>name)
    .filter(name=>rounds[i].id||!['load','fly'].includes(name))
    .filter(name=>!rounds[i].safe||!['vote','tally'].includes(name))));
  for(const out of rounds)if(!out.id)assert.ok(out.tie||out.safe||!Object.keys(out.v).length);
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
      assert.equal(res.length,4);assert.ok(res.every(q=>q>0),late+' '+res);
      if(late===.08)assert.ok(res.slice(3).every(q=>q===2),'the judge adapts to a steady delay');
    }
  }
  const s=start(5,4),honest=s.players.find(p=>!thieves(s).includes(p.id));
  until(s,'dark',s=>{const all=follower(0)(s);if(s.t>4)delete all[honest.id];return all});
  assert.equal(secrets(s)[honest.id].streak,0);
  assert.ok(s.players.some(p=>secrets(s)[p.id].streak===4));
});
test('dance: mashing every button is worse than dancing',()=>{
  const s=start(4,11);
  until(s,'dark',s=>{
    const k=follower(0)(s),i=Math.round(s.t*30);
    k.p0={jump:i%6<3,dash:i%8<4,fire:i%10<5,x:Math.sin(i),y:Math.cos(i)};return k;
  });
  const res=secrets(s).p0.res;
  assert.ok(res.filter(q=>q>0).length<=2,'masher got '+res);
});
test('dance: everyone receives the same beat grid, three correct steps double only the first envelope',()=>{
  const s=start(6,8);
  for(const p of s.players){
    const view=snapshot(s,p.id);
    assert.deepEqual(view.act.moves,s.act.moves);
    assert.equal(view.act.mine.fake,undefined);
  }
  until(s,'dark',follower());
  for(const p of s.players){
    assert.ok(snapshot(s,p.id).act.mine.bonus);
    assert.equal(seatAt(p),-1);
  }
  const {thief,others}=serving(s),other=others[0],before=thief.score;
  place(other,SEATS[2].x,SEATS[2].z);ticks(s,10);
  assert.equal(thief.score-before,PAY.packet+1);
  assert.equal(secrets(s)[other.id].packets,4);
  place(thief,SEATS[1].x,SEATS[1].z);ticks(s,5);
  place(thief,SEATS[0].x,SEATS[0].z);ticks(s,5);
  assert.equal(thief.score-before,PAY.packet*2+1);
  assert.equal(secrets(s)[thief.id].ate,0);
  assert.equal(snapshot(s,other.id).players.find(q=>q.id===thief.id).score,null);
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
      assert.ok(!/"thief"|"alt"|"gain"|"who"/.test(text));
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
    if(!a.act.out){assert.equal(wire(a,watcher),wire(b,watcher));frames++;}
  }
  assert.ok(frames>850);
});
test('dance: darkness has no global radar, named silhouettes, rolling plate updates or positional sound',()=>{
  const s=start(8,12,true);until(s,'dark');
  let hidden=0,near=0;
  while(s.act.step==='dark'){
    step(s,{},DT);if(s.act.step!=='dark')break;
    assert.deepEqual(snapshot(s).act.eyes,[]);
    for(const me of s.players){
      const state=JSON.parse(wire(s,me.id));
      const expected=[];
      for(const q of s.players){
        if(q===me)continue;
        const dist=Math.hypot(q.x-me.x,q.z-me.z);
        if(dist<(q._.tiptoe?1.5:SIGHT)){near++;expected.push([Math.round(q.x*2)/2||0,Math.round(q.z*2)/2||0])}
        else hidden++;
        const p=state.players.find(p=>p.id===q.id);
        const frozen=JSON.parse(JSON.stringify({...s._.act.frozen[q.id],score:null},trimFloats));
        assert.deepEqual(p,frozen);
      }
      assert.deepEqual(state.act.eyes,expected.sort((a,b)=>a[0]-b[0]||a[1]-b[1]));
      assert.equal(state.act.seen,undefined);
      assert.equal(state.act.dish,FULL);
      assert.deepEqual(state.act.book,[]);
      assert.deepEqual(state.shots,[]);
      for(const e of state.events){
        assert.ok(!['crunch','burp'].includes(e.type));
        if(e.type!=='dark')assert.equal(e.pid,me.id);
      }
    }
  }
  assert.ok(near>100&&hidden>100);
});

test('dance: the same on-screen movement with or without a successful bite is identical until the cut',()=>{
  const a=start(6,29),b=start(6,29),{thief,others}=serving(a);
  serving(b);
  const [observer]=others;
  for(const s of [a,b])place(s.players.find(p=>p.id===observer.id),SEATS[0].x+1.2,SEATS[0].z);
  const hold={[thief.id]:{fire:true}};
  for(let i=0;i<100;i++){
    step(a,hold);step(b,{});
    assert.equal(wire(a,observer.id),wire(b,observer.id));
    assert.equal(wire(a),wire(b));
  }
  assert.equal(secrets(a)[thief.id].ate,2);assert.equal(secrets(b)[thief.id].ate,0);
  assert.equal(snapshot(a,thief.id).act.mine.bites,2);
  assert.ok(snapshot(a,observer.id).act.eyes.length>0);
  until(a,'lit');until(b,'lit');
  assert.equal(snapshot(a,observer.id).act.book[0].cases[0].lost,2);
  assert.equal(snapshot(b,observer.id).act.book[0].cases.length,0);
  for(const p of a.players){
    const [x,z]=a.act.d[p.id];
    assert.deepEqual([p.x,p.z,p.y,p.vx,p.vy,p.vz,p.tumble,p.fireCd],[x,z,0,0,0,0,0,0]);
  }
});

test('dance: every standing spot along the table including both seams can interact',()=>{
  for(const z of [SEAT.z,SEAT.z-1.25,SEAT.z+1.4]){
    for(let i=-598;i<=598;i++){
      const x=i/100,at=seatAt({x,z,ground:true});
      assert.ok(at>=0&&at<=2);
      assert.ok(Math.abs(SEATS[at].x-x)<=SEAT.halfWidth);
    }
  }
  assert.equal(seatAt({x:0,z:0,ground:true}),-1);
  assert.equal(seatAt({x:0,z:SEAT.z,ground:false}),-1);
  assert.equal(seatAt({x:0,z:SEAT.z,ground:true,tumble:1}),-1);
});

test('dance: holding requires one continuous stay, only one seat and at most two dishes each night',()=>{
  const s=start(6,6),{thief:p}=serving(s);
  const k={[p.id]:{fire:true}},w=secrets(s)[p.id],bite=Math.ceil(BITE*30);
  ticks(s,30);assert.equal(w.ate,0);
  ticks(s,bite-2,k);assert.ok(w.hold>0);step(s,{});assert.equal(w.hold,0);
  ticks(s,bite-2,k);place(p,SEATS[2].x,SEATS[2].z);ticks(s,3,k);
  assert.equal(w.ate,0);
  ticks(s,bite-3,k);assert.equal(w.ate,1);
  place(p,SEATS[1].x,SEATS[1].z);ticks(s,12,k);assert.equal(w.hold,0);
  place(p,SEATS[2].x,SEATS[2].z);ticks(s,Math.ceil(SECOND_BITE*30)-1,k);
  assert.equal(w.ate,1);
  ticks(s,20,k);assert.equal(w.ate,2);
  assert.equal(s.act.dish,FULL);until(s,'lit');
  assert.equal(s.act.dish.split('0').length-1,2);
  const c=snapshot(s,p.id).act.book[0].cases[0];
  assert.equal(c.zone,2);assert.equal(c.lost,2);assert.ok(c.near.includes(p.id));
  next(s,'dark');assert.equal(snapshot(s,p.id).act.mine.bites,0);
  assert.equal(snapshot(s,p.id).act.mine.ate,2);assert.equal(s.act.dish,FULL);
});

test('dance: a correct stakeout narrows only my copy, never to one suspect, even point blank',()=>{
  const s=start(6,19),{thief:p,others}=serving(s,1),[a,b,c,d,e]=others;
  place(a,1.25,SEATS[1].z);place(b,-2,-2.85);place(c,3,-2);place(d,-4,1);place(e,4,3);
  const press={[p.id]:{fire:true},[a.id]:{fire:true}};
  ticks(s,Math.ceil(CHECK*30)-1,press);
  assert.equal(snapshot(s,a.id).act.mine.watch,-1);
  ticks(s,7,press);
  assert.equal(snapshot(s,a.id).act.mine.watch,1);
  assert.equal(snapshot(s,p.id).act.mine.watch,-1);
  assert.equal(secrets(s)[a.id].ate,0);
  const score=a.score;
  until(s,'lit');
  const read=id=>snapshot(s,id).act.book[0].cases[0].near;
  assert.equal(a.score-score,PAY.watch);
  assert.deepEqual(read(a.id),s.players.filter(q=>[p,a,b].includes(q)).map(q=>q.id));
  assert.deepEqual(read(e.id),s.players.filter(q=>[p,a,b,c].includes(q)).map(q=>q.id));
  assert.deepEqual(read(),read(e.id));
  assert.equal(snapshot(s,e.id).act.book[0].watch,-1);
  assert.equal(snapshot(s,a.id).act.book[0].watch,1);
  const old=JSON.stringify(snapshot(s,a.id).act.book);
  next(s,'dark');assert.equal(JSON.stringify(snapshot(s,a.id).act.book),old);
  assert.equal(snapshot(s,a.id).act.mine.watch,-1);
  assert.equal(snapshot(s,a.id).act.mine.packets,0);
});

test('dance: crowding helps a thief blend in and tied distances cannot evict the real diner',()=>{
  const s=start(6,6),{thief:p,others}=serving(s,1);
  for(const [i,q] of others.entries())place(q,Math.cos(i*1.257)*1.44,SEATS[1].z+Math.sin(i*1.257)*1.44);
  ticks(s,72,{[p.id]:{fire:true}});
  assert.equal(secrets(s)[p.id].ate,2);
  until(s,'lit');
  const ids=snapshot(s).act.book[0].cases[0].near;
  assert.ok(ids.length>=4);assert.ok(ids.includes(p.id));
  assert.deepEqual(ids,s.players.filter(q=>ids.includes(q.id)).map(q=>q.id));
});

test('dance: two thieves may take the same or different seats, reports merge without duplicating identities',()=>{
  for(const zone of [0,2]){
    const s=start(9,32),{thief:p}=serving(s);
    const other=s.players.find(q=>q!==p&&thieves(s).includes(q.id));
    assert.deepEqual(snapshot(s,p.id).act.mine.mates,[other.id]);
    place(other,SEATS[zone].x+1.1,SEATS[zone].z);
    ticks(s,78,{[p.id]:{fire:true},[other.id]:{fire:true}});
    until(s,'lit');
    const reports=snapshot(s).act.book[0].cases;
    assert.equal(reports.length,zone?2:1);
    assert.equal(reports.reduce((n,c)=>n+c.lost,0),4);
    assert.equal([...s.act.dish].filter(c=>c==='0').length,4);
    for(const c of reports){
      assert.ok(c.near.length>=3);assert.equal(c.near.length,new Set(c.near).size);
      assert.ok(c.near.includes(c.zone?other.id:p.id));
      if(zone===0)assert.ok(c.near.includes(other.id));
    }
  }
});

function ballot(n,seed,choose){
  const s=start(n,seed);voting(s);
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
  for(const q of s.players){
    const state=snapshot(s,q.id);
    assert.ok(state.players.every(p=>p.vote===undefined));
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
  until(s,'tally');
  const before=Object.fromEntries(s.players.map(p=>[p.id,p.score]));
  until(s,'cheer');
  assert.equal(s.act.out.guilty,false);
  for(const p of s.players){
    const got=p.score-before[p.id];
    assert.equal(got,bad.includes(p.id)?PAY.dish+PAY.escape:p.id===s.act.out.id?PAY.framed:0);
  }
});
test('dance: a head-on clash does not lock a vote',()=>{
  const s=start(5,14);voting(s);
  s.players.forEach((v,i)=>Object.assign(v,{x:-5+i*1.3,z:5.4,vx:0,vz:0}));
  const [p,q]=s.players;Object.assign(p,{x:-2,z:-1});Object.assign(q,{x:2,z:-1});
  step(s,{},DT);step(s,{[p.id]:{x:1,y:0,dash:true},[q.id]:{x:-1,y:0,dash:true}},DT);
  for(let i=0;i<8;i++)step(s,{},DT);
  assert.equal(secrets(s)[p.id].vote,null);assert.equal(secrets(s)[q.id].vote,null);
});
test('dance: a later slam replaces the earlier vote',()=>{
  const s=start(5,8);voting(s);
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
  steal(s);until(s,'cheer');
  assert.equal(s.act.out.thieves.length,1);
});
test('dance: scores stay hidden until the cannon tells the truth',()=>{
  const s=start(5,11);voting(s);
  for(const me of s.players){
    const state=snapshot(s,me.id);
    for(const q of state.players)if(q.id!==me.id)assert.equal(q.score,null);
    assert.equal(typeof state.players.find(q=>q.id===me.id).score,'number');
  }
  until(s,'cheer');
  for(const q of snapshot(s,'p0').players)assert.equal(typeof q.score,'number');
});
test('dance: the second verse redeals once, clearing each notebook and vote',()=>{
  const s=start(5,4);until(s,'cheer');next(s,'ready');
  assert.equal(s.act.loop,2);
  assert.match(hintFor(snapshot(s,'p0'),s.players[0]),/重新发牌/);
  assert.deepEqual(snapshot(s,'p0').act.book,[]);assert.equal(s.act.out,null);assert.equal(s.act.night,0);
  next(s,'dance');next(s,'dark');next(s,'lit');next(s,'ready');
  assert.equal(s.act.loop,2);
  assert.doesNotMatch(hintFor(snapshot(s,'p0'),s.players[0]),/重新发牌/);
});
test('dance: holding still with no theft skips a baseless vote and never rewards a passive thief',()=>{
  const s=start(6,4),bad=thieves(s);
  until(s,'cheer',()=>({}),s=>assert.ok(!['vote','tally','load','fly'].includes(s.act.step)));
  assert.equal(s.act.out.safe,true);assert.equal(s.act.out.id,null);
  assert.deepEqual(s.act.out.thieves,[]);
  for(const p of s.players)assert.equal(p.score,bad.includes(p.id)?0:PAY.safe);
  next(s,'ready');assert.ok(s.left>39&&s.left<46);
});

test('dance: a click goes through room input latching, is private, rejects self and permits a revision',()=>{
  const s=start(6,7);voting(s);
  const room={game:s,inputs:{},tick:0};
  const send=i=>{receiveInput(room,'p0',{accuse:i});receiveInput(room,'p0',{});step(s,room.inputs);consumeInputs(room)};
  for(const invalid of [0,-1,6,9,10,.5,'2']){send(invalid);assert.equal(secrets(s).p0.vote,null)}
  send(2);assert.equal(room.inputs.p0.accuse,-1);
  assert.equal(snapshot(s,'p0').act.mine.vote,'p2');assert.equal(snapshot(s,'p3').act.mine.vote,null);
  assert.equal(snapshot(s).act.out,null);
  send(3);assert.equal(secrets(s).p0.vote,'p3');
  until(s,'tally');assert.equal(s.act.out.id,'p3');
  assert.deepEqual(s.act.out.v,{p0:'p3'});
  send(4);assert.equal(s.act.out.id,'p3');
});

test('dance: no votes never launch a random player, ties get a restricted runoff and may remain tied',()=>{
  for(const mode of ['abstain','revote','tied']){
    const s=start(6,11);voting(s);
    if(mode!=='abstain'){
      const tie={p0:{accuse:2},p1:{accuse:3}};
      step(s,tie);
      for(let i=0;i<300&&!s.act.runoff;i++)step(s);
      assert.deepEqual(s.act.runoff,['p2','p3']);
      assert.equal(s.act.step,'vote');assert.equal(s.act.out,null);
      assert.equal(snapshot(s,'p0').act.mine.vote,'p2');
      assert.equal(snapshot(s,'p0').act.mine.firstVote,'p2');
      step(s,{p0:{accuse:4}});assert.equal(secrets(s).p0.vote,'p2');
      if(mode==='revote')step(s,{p1:{accuse:2}});
    }
    until(s,'tally');
    assert.equal(s.act.out.id,mode==='revote'?'p2':null);
    assert.equal(s.act.out.tie,mode==='tied');
    assert.equal(s.act.out.thieves,undefined);
    until(s,'cheer',()=>({}),s=>{if(mode!=='revote')assert.ok(!['load','fly'].includes(s.act.step))});
    assert.equal(s.act.out.thieves.length,1);
  }
});

test('dance: both revealed verdicts survive the single-game relay results screen',()=>{
  const s=createGame(people(6,true),{seed:39,modes:['relay'],pool:['dance'],order:'fixed'});
  for(let i=0;i<3600&&s.phase!=='result';i++){
    step(s);
    if(s.phase!=='result')assert.equal(snapshot(s,'p0').danceRecap,undefined);
  }
  assert.equal(s.phase,'result');
  assert.equal(snapshot(s,'p0').danceRecap.length,2);
  for(const line of s.danceRecap)assert.match(line,/抓到了|投错了|平票|守住了|无人投票/);
});

test('dance: bots dance imperfectly, steal, and both catch and miss thieves across seeds',()=>{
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
  while(a.act.step!=='cheer'){
    const crowd=follower(0,{list:'crowd'}),pick=s=>{const k=crowd(s);return {[x]:k[x],[y]:k[y]}};
    step(a,pick(a),DT);step(b,pick(b),DT);
    if(a.act.step!=='cheer')for(const p of a.players)assert.deepEqual(p._.input,b.players.find(q=>q.id===p.id)._.input);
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