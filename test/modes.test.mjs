import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,step,snapshot,MODES} from '../dist/js/sim.js';
import {onHit,onShot,tickMode,modeHint} from '../dist/js/modes.js';

function round(mode,count=4,seed=36) {
  const players=Array.from({length:count},(_,i)=>({id:'p'+i,name:'玩家'+i,skin:i,bot:false}));
  const s=createGame(players,{modes:[mode],seed});
  while(s.phase==='intro') step(s);
  return s;
}
function advance(s,frames,input={}) {
  for(let i=0;i<frames;i++) step(s,input);
}
function move(p,{x,y}) { Object.assign(p,{x,y}); }
function fire(s,p,target) {
  return onShot(s,s._.api,{x:target.x,y:target.y,vx:635,vy:0,owner:p.id,type:'fire'});
}

test('Holding more envelopes rewards a larger deposit. Loose items pay face value at timeout.',()=>{
  const s=round('loot');
  const [a,b]=s.players;
  s.items=[];
  move(a,s.zones[0]); move(b,{x:97,y:202});
  a.bag=5; b.bag=4;
  step(s);
  assert.equal(a.bag,0); assert.equal(a.score,13);
  assert.equal(b.bag,4); assert.equal(b.score,0);
  s.left=1/30; step(s);
  assert.equal(b.score,4);
});

test('Firecracker possession transfers on a valid hit, respects grace and preserves the countdown.',()=>{
  const s=round('bomb');
  assert.equal(s.fuse,5.5);
  const a=s.players.find(p=>p.id===s.holder), b=s.players.find(p=>p!==a);
  advance(s,12);
  const remaining=s.fuse;
  onHit(s,s._.api,a,b,'fire');
  assert.equal(s.holder,b.id);
  assert.equal(s.fuse,remaining);
  onHit(s,s._.api,b,a,'dash');
  assert.equal(s.holder,b.id);
  move(b,{x:840,y:400}); move(a,{x:600,y:360});
  s.fuse=.02;
  step(s);
  assert.notEqual(s.holder,b.id);
  assert.equal(a.score,7);
  assert.ok(s.events.some(e=>e.type==='burst'));
});

test('Shot impulse, goal attribution and kickoff reset respect soccer team direction.',()=>{
  const s=round('ball',5);
  const attacker=s.players.find(p=>p.team===0), defender=s.players.find(p=>p.team===1);
  const net=s.zones.find(z=>z.team===1);
  assert.equal(fire(s,attacker,s.ball),true);
  assert.ok(s.ball.vx>0);
  move(s.ball,net);
  tickMode(s,s._.api,1/30);
  assert.deepEqual(s.teams,[1,0]);
  assert.ok(attacker.score>defender.score);
  assert.equal(s.ball.x,600);
  const short=s.players.filter(p=>p.team===0).length===2?0:1;
  assert.ok(s.zones[short].r<s.zones[1-short].r);
});

test('The spy can heal, a teammate cannot, and the role is only disclosed after ballots close.',()=>{
  const s=round('boss',6);
  const spy=s.players.find(p=>p.id===s.spy);
  const crew=s.players.filter(p=>p!==spy);
  for(let i=0;i<6;i++) fire(s,crew[0],s.boss);
  const hp=s.boss.hp;
  onHit(s,s._.api,crew[1],crew[0],'fire');
  assert.equal(s.boss.hp,hp);
  onHit(s,s._.api,spy,crew[0],'fire');
  assert.ok(s.boss.hp>hp);
  assert.match(modeHint(s,spy),/你是内鬼/);
  assert.equal(snapshot(s,crew[0].id).spy,null);
  s.left=9; step(s);
  assert.equal(s.voteTime,true);
  for(const p of crew) onHit(s,s._.api,p,spy,'fire');
  assert.equal(snapshot(s,crew[0].id).players.find(p=>p.id===crew[1].id).vote,null);
  s.left=1.5; step(s);
  assert.equal(s.reveal,true); assert.equal(s.caught,true);
  assert.equal(snapshot(s,crew[0].id).spy,spy.id);
});

test('A contested tower stalls. A secured one earns team income and fires at an opposing player.',()=>{
  const s=round('zone');
  const a=s.players.find(p=>p.team===0), b=s.players.find(p=>p.team===1);
  const z=s.zones[1];
  for(const [i,p] of s.players.entries()) move(p,{x:75,y:90+110*i});
  move(a,z); move(b,{x:z.x+70,y:z.y});
  advance(s,62);
  assert.equal(z.team,-1); assert.equal(z.progress,0);
  move(b,{x:z.x+266,y:z.y});
  advance(s,75);
  assert.equal(z.team,0);
  assert.ok(s.teams[0]>0);
  assert.ok(s.shots.some(shot=>shot.type==='pet'&&shot.owner===a.id));
});

test('Skipping a race gate gives no credit, crossing the right gate refreshes dash and completes laps.',()=>{
  const s=round('race');
  const p=s.players[0];
  move(p,s.zones[2]); tickMode(s,s._.api,1/30);
  assert.equal(p.score,0); assert.equal(p.next,1);
  p.dashCd=2;
  for(let i=0;i<6;i++) { move(p,s.zones[i]);tickMode(s,s._.api,1/30); }
  assert.equal(p.next,1); assert.equal(p.lap,2);
  assert.equal(p.dashCd,0);
  assert.equal(p.score,33);
});

test('An on-beat press earns a perfect bonus. Holding fire and leaving the drum do not.',()=>{
  const s=round('rhythm');
  const [a,b,c]=s.players;
  move(a,{x:548,y:361}); move(b,{x:652,y:361}); move(c,{x:120,y:180});
  advance(s,59,{p1:{fire:true,ax:1}});
  advance(s,10,{p0:{fire:true,ay:1},p1:{fire:true,ax:1}});
  assert.equal(a.streak,1);
  assert.equal(a.score,b.score+3);
  assert.equal(c.streak,0);
  assert.equal(s.beat.n,2);
});

test('Successive modes reset their objectives, remain finite and expose a readable hint.',()=>{
  const players=Array.from({length:9},(_,i)=>({id:'npc'+i,name:'队员'+i,skin:i,bot:true}));
  const s=createGame(players,{modes:Object.keys(MODES).reverse(),seed:92});
  const maxFrames=30*(540+MODES.mine.duration+MODES.mine.rounds*22)
  for(let frame=0;s.phase!=='result'&&frame<maxFrames;frame++){
    step(s);
    if(frame%20) continue;
    const snap=snapshot(s,players[0].id);
    assert.ok(modeHint(snap,snap.players[0]));
    if(s.mode!=='boss') assert.equal(s.spy,undefined);
    if(s.mode!=='bomb') assert.equal(s.holder,undefined);
    if(s.mode!=='ball') assert.equal(s.ball,undefined);
    if(s.mode!=='rhythm') assert.equal(s.beat,undefined);
    for(const z of s.zones) assert.ok([z.x,z.y,z.r].every(Number.isFinite));
  }
  assert.equal(s.phase,'result');
});
