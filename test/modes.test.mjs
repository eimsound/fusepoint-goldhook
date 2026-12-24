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
  assert.ok(s.fuse>=3&&s.fuse<=7);
  const a=s.players.find(p=>p.id===s.holder), b=s.players.find(p=>p!==a);
  advance(s,12);
  const remaining=s.fuse;
  onHit(s,s._.api,a,b,'fire');
  assert.equal(s.holder,b.id);
  assert.equal(s.fuse,remaining);
  onHit(s,s._.api,b,a,'dash');
  assert.equal(s.holder,b.id);
  move(b,{x:840,y:400}); move(a,{x:600,y:360});
  const before=a.score;
  s.fuse=.02;
  step(s);
  assert.equal(s.holder,null);
  assert.ok(a.score>=before);
  assert.ok(b.score<=before-5);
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

test('Pickpocketing takes forty percent of a heavy bag, at least two envelopes.',()=>{
  const s=round('loot');
  const [a,b]=s.players;
  s.items=[];
  move(a,{x:200,y:200}); move(b,{x:280,y:200});
  b.bag=10; a.bag=0;
  onHit(s,s._.api,a,b,'dash');
  assert.equal(a.bag,4);
  assert.equal(b.bag,6);
});

test('A parried late pass does not turn an earlier handoff into a late-pass bonus.',()=>{
  const s=round('bomb',3);
  const a=s.players.find(p=>p.id===s.holder), b=s.players.find(p=>p!==a), c=s.players.find(p=>p!==a&&p!==b);
  const stay=(p,x,y)=>Object.assign(p,{x,y,vx:0,vy:0});
  advance(s,12);
  s.fuse=4;
  stay(a,520,360); stay(b,640,360); stay(c,160,160);
  step(s,{[a.id]:{fire:true}});
  assert.equal(s.holder,b.id);
  advance(s,22);
  stay(a,160,140); stay(b,600,360); stay(c,700,360);
  s.fuse=1.2;
  step(s,{[c.id]:{dash:true}});
  step(s,{[b.id]:{fire:true},[c.id]:{dash:true}});
  assert.equal(s.holder,b.id);
  assert.ok(s.events.some(e=>String(e.text||'').includes('拍回去')));
  stay(a,160,140); stay(b,600,360); stay(c,160,580);
  const before=a.score;
  s.fuse=.02;
  step(s);
  assert.equal(s.holder,null);
  assert.equal(a.score,before+3);
});

test('A three-player cracker cannot be passed straight back to the last thrower.',()=>{
  const s=round('bomb',3);
  const a=s.players.find(p=>p.id===s.holder), b=s.players.find(p=>p!==a), c=s.players.find(p=>p!==a&&p!==b);
  advance(s,12);
  onHit(s,s._.api,a,b,'fire');
  assert.equal(s.holder,b.id);
  advance(s,22);
  onHit(s,s._.api,b,a,'fire');
  assert.equal(s.holder,b.id);
  onHit(s,s._.api,b,c,'fire');
  assert.equal(s.holder,c.id);
});

test('The first computer on a soccer or tower team keeps the goal or home tower.',()=>{
  const players=[
    {id:'you',name:'真人',skin:0,bot:false},
    {id:'bot1',name:'电脑甲',skin:1,bot:true},
    {id:'bot2',name:'电脑乙',skin:2,bot:true},
    {id:'bot3',name:'电脑丙',skin:3,bot:true},
    {id:'bot4',name:'电脑丁',skin:4,bot:true},
    {id:'bot5',name:'电脑戊',skin:5,bot:true}
  ];
  const ball=createGame(players,{modes:['ball'],seed:36});
  while(ball.phase==='intro') step(ball);
  const human=ball.players.find(p=>p.id==='you');
  const mates=ball.players.filter(p=>p.team===human.team);
  const keeper=mates.find(p=>p.bot)||mates[0];
  assert.ok(keeper.bot);
  const zone=createGame(players,{modes:['zone'],seed:36});
  while(zone.phase==='intro') step(zone);
  assert.equal(zone.zones[0].team,0);
  assert.equal(zone.zones[2].team,1);
  const red=zone.players.filter(p=>p.team===0);
  assert.ok((red.find(p=>p.bot)||red[0]).bot);
});

test('Charging wind during a race boost does not refill the meter.',()=>{
  const s=round('race',2);
  const p=s.players[0];
  p.tailwind=1; p.wind=0; p.vx=180; p.vy=0;
  advance(s,20,{p0:{x:1,fire:true}});
  assert.equal(p.wind,0);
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
