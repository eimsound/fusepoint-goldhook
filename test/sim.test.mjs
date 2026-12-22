import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame, step, snapshot, MODES, CARDS} from '../dist/js/sim.js';
import {receiveInput,consumeInputs,expireInputs} from '../dist/js/room.js';

const roster = (n,bot=true) => Array.from({length:n},(_,i)=>({
  id:'p'+i, name:'玩家'+i, skin:i, bot,
}));
function ticks(s,n,keys={}) {
  for(let i=0;i<n;i++) step(s,keys);
}
function live(mode='loot',count=2,bot=false,seed=173) {
  const game=createGame(roster(count,bot),{modes:[mode],seed});
  assert.equal(game.phase,'intro');
  ticks(game,105);
  assert.equal(game.phase,'play');
  return game;
}

test('Finite authoritative movement and a magnetic pickup, without private state in snapshots',()=>{
  const s=live();
  const [p,q]=s.players;
  Object.assign(p,{x:120,y:160});
  Object.assign(q,{x:345,y:160});
  s.items.length=0
  s._.api.item(282,160,'coin',3,22)
  step(s,{p0:{x:Infinity,y:NaN,ax:'far',ay:0,fire:true}});
  assert.equal(s.shots.length,0);
  assert.ok(p.magnet>0&&s.items[0].x<282);
  const snap=JSON.stringify(snapshot(s,'p0'));
  assert.ok(!snap.includes('"_":'));
  assert.ok(!snap.includes('NaN'));
  ticks(s,12,{p0:{fire:true}});
  assert.equal(s.shots.length,0);
  assert.equal(q.x,345);assert.equal(p.bag,3);
  ticks(s,90,{p0:{x:-1,y:-1,dash:true}});
  assert.ok(Math.hypot(p.x-85,p.y-85)<=61.001);
});

test('Pickpocketing steals carried envelopes and pushes the victim, without repeated stealing',()=>{
  const s=live();
  const [a,b]=s.players;
  s.items.length=0;
  Object.assign(a,{x:100,y:100});
  Object.assign(b,{x:218,y:100,bag:5});
  ticks(s,8,{p0:{x:1,dash:true}});
  assert.equal(a.bag,2);
  assert.equal(b.bag,3);
  assert.ok(a.dashCd>1.7);
  assert.ok(b.x>230);
  assert.equal(s.events.filter(e=>e.type==='hit').length,1);
});

test('Draft carries chosen upgrades, clears round scores and respects player identity',()=>{
  const s=createGame(roster(3,false),{modes:['loot','bomb'],seed:65});
  ticks(s,105);
  s.players[2].score=32;
  s.left=1/30;
  step(s);
  assert.equal(s.phase,'draft');
  assert.equal(s.lastModeResult[0].id,'p2');
  assert.equal(s.players[2].points,10);
  const card=s.players[0].offers[1];
  assert.ok(Object.hasOwn(CARDS,card));
  step(s,{p0:{choice:1},p1:{choice:9}});
  assert.equal(s.players[0].choice,1);
  assert.equal(s.players[1].choice,-1);
  ticks(s,239);
  assert.equal(s.phase,'intro');
  assert.equal(s.mode,'bomb');
  assert.equal(s.players[2].score,0);
  assert.equal(s.players[2].points,10);
  assert.equal(s.players[0].cards[0],card);
  assert.ok(s.players.every(p=>p.cards.length===1));
});

test('Only the insider knows their role. Voters do not see other ballots before reveal',()=>{
  const s=live('boss',8);
  assert.ok(s.spy);
  const other=s.players.find(p=>p.id!==s.spy);
  for(const p of s.players) { p.vote=other.id; p.clue=5; }
  assert.equal(snapshot(s,other.id).spy,null);
  assert.equal(snapshot(s,s.spy).spy,s.spy);
  assert.equal(snapshot(s).spy,null);
  const snap=snapshot(s,other.id);
  for(const p of snap.players){
    assert.equal(p.vote,p.id===other.id?other.id:null);
    assert.equal(p.clue,undefined);
  }
  s.reveal=true;
  assert.equal(snapshot(s,other.id).spy,s.spy);
  assert.ok(snapshot(s).players.every(p=>p.vote===other.id));
});

test('A seeded game replays across room server and local practice',()=>{
  const a=live('loot',6,true,321);
  const b=live('loot',6,true,321);
  ticks(a,900); ticks(b,900);
  assert.deepEqual(JSON.stringify(snapshot(a)),JSON.stringify(snapshot(b)));
});

test('Ten players complete the full rotation, draft six unique builds, then freeze standings',()=>{
  const rotation=['loot','bomb','ball','boss','zone','race','rhythm'];
  assert.deepEqual(Object.keys(MODES).sort(),[...rotation,'mine','fuse'].sort());
  const g=createGame(roster(10),{modes:rotation,difficulty:'hard',seed:1007});
  const played=new Set();
  for(let i=0;i<30*370 && g.phase!=='result';i++){
    step(g);
    if(g.phase==='play') played.add(g.mode);
    if(i%25) continue;
    const snap=snapshot(g,'p0');
    assert.doesNotThrow(()=>JSON.stringify(snap));
    for(const p of snap.players){
      assert.ok(Number.isFinite(p.score));
      assert.ok(p.x>=23.9&&p.x<=1176.1);
      assert.ok(p.y>=23.9&&p.y<=696.1);
      assert.equal(new Set(p.cards).size,p.cards.length);
      assert.ok(p.fireCd>=0 && p.dashCd>=0);
    }
  }
  assert.equal(g.phase,'result');
  assert.deepEqual([...played],rotation);
  assert.equal(g.lastModeResult.length,10);
  assert.ok(g.players.every(p=>p.points>=21&&p.points<=70&&p.cards.length===6));
  const frozen=JSON.stringify(snapshot(g));
  ticks(g,1200);
  assert.equal(JSON.stringify(snapshot(g)),frozen);
});

test('A loadout changes initial score and action cooldowns without adding weapons',()=>{
  const players=roster(2,false);
  players[0].cards=['rapid','charge','barrage','bounce','turret'];
  const s=createGame(players,{modes:['loot'],seed:42});
  ticks(s,105);
  const [p,q]=s.players;
  Object.assign(p,{x:48,y:360});
  Object.assign(q,{x:475,y:665});
  step(s,{p0:{x:1,dash:true,ax:-1,fire:true}});
  assert.equal(s.turrets.length,0);
  assert.equal(s.shots.length,0);
  assert.equal(p.score,3);
  assert.ok(p.fireCd<1.7 && p.dashCd<1.5);
  assert.equal(p.dashing,0)
  p.bag=1
  p.x=s.zones[0].x;p.y=s.zones[0].y
  step(s,{})
  assert.equal(p.score,7)
  p.bag=1;step(s,{})
  assert.equal(p.score,9)
});

test('A shield blocks pickpocketing. The passive shield comes back after seven seconds',()=>{
  const players=roster(2,false);
  players[1].cards=['shield'];
  const s=createGame(players,{modes:['loot'],seed:70});
  ticks(s,105);
  const [p,q]=s.players;
  Object.assign(p,{x:75,y:160});
  Object.assign(q,{x:213,y:160,bag:5});
  s.items.length=0;
  step(s,{p0:{dash:true,ax:1}});
  ticks(s,8);
  assert.equal(q.shield,false);
  assert.equal(q.bag,5);
  assert.equal(q.x,213);
  ticks(s,211);
  assert.equal(q.shield,true);
});

test('Two simultaneous pickpockets cancel out. Neither opponent steals the other’s bag',()=>{
  const s=live();
  const [a,b]=s.players;
  s.items.length=0;
  Object.assign(a,{x:100,y:100,bag:4});
  Object.assign(b,{x:229,y:100,bag:4});
  ticks(s,8,{p0:{x:1,dash:true},p1:{x:-1,dash:true}});
  assert.equal(a.bag,4);
  assert.equal(b.bag,4);
  assert.equal(a.dashing,0);
  assert.equal(b.dashing,0);
  assert.ok(Math.abs(a.x+b.x-329)<1e-6);
});

test('A deployment press and release arriving together survive exactly one server tick',()=>{
  const room={game:live('zone'),inputs:{},tick:1};
  const command=deploy=>receiveInput(room,'p0',{deploy,x:.3});
  for(const invalid of [-1,0,3,1.5,'1',true,undefined]) {
    command(invalid);
    assert.equal(room.inputs.p0.deploy,0);
  }
  command(1); command(0); command(undefined);
  assert.equal(room.inputs.p0.deploy,1);
  assert.equal(room.inputs.p0.x,.3);
  consumeInputs(room);
  assert.equal(room.inputs.p0.deploy,0);
  command(1); command(2); command(0);
  assert.equal(room.inputs.p0.deploy,2);
  room.tick+=22;
  expireInputs(room);
  assert.equal(room.inputs.p0,undefined);
});

test('A room deployment survives a quick release, respects cooldown and replaces the old unit',()=>{
  const room={game:live('zone'),inputs:{},tick:1};
  const g=room.game;
  const send=deploy=>{
    receiveInput(room,'p0',{deploy});
    receiveInput(room,'p0',{deploy:0});
    step(g,room.inputs);
    consumeInputs(room);
    room.tick++;
    return structuredClone(snapshot(g,'p0'));
  };
  const first=send(1);
  assert.equal(first.squads.length,1);
  assert.equal(first.squads[0].owner,'p0');
  assert.equal(first.squads[0].type,1);
  assert.ok(first.players[0].deployCd>6.9);
  assert.equal(send(2).squads[0].type,1);
  ticks(g,210);
  const next=send(2);
  assert.equal(next.squads.length,1);
  assert.equal(next.squads[0].type,2);
  assert.ok(next.squads[0].maxHp<first.squads[0].maxHp);
  ticks(g,207);
  assert.ok(g.players[0].deployCd>0 && g.players[0].deployCd<.1);
  send(1); // A touch during the HUD's 100 ms grace period waits for readiness.
  assert.ok(g.players[0].deployCd<.1);
  ticks(g,3);
  assert.equal(g.squads[0].type,1);
  assert.ok(g.players[0].deployCd>6.9);
  const other=live('loot');
  step(other,{p0:{deploy:1}});
  assert.equal(other.squads,undefined);
});

test('The spy can heal beside a rival while a villager calls down lightning',()=>{
  const s=live('boss',4);
  const spy=s.players.find(p=>p.id===s.spy);
  const ally=s.players.find(p=>p!==spy);
  Object.assign(spy,{x:160,y:50});
  Object.assign(ally,{x:160,y:210});
  for(const p of s.players) if(p!==spy && p!==ally) Object.assign(p,{x:810,y:520});
  s.boss.hp-=9
  const hp=s.boss.hp
  step(s,{[spy.id]:{dash:true},[ally.id]:{fire:true}});
  assert.equal(s.boss.hp,hp+4)
  assert.ok(spy.suspect>0)
  assert.ok(s.zones.some(z=>z.caller===ally.id))
  assert.equal(s.shots.length,0)
});

test('Mixed inputs, odd teams, bot takeover and a full playlist work with one to ten seats',()=>{
  const order=['zone','boss','loot','rhythm','ball','bomb','race'];
  for(const count of [1,2,3,4,5,7,9,10]) {
    const seats=roster(count);
    seats[0].bot=false;
    const g=createGame(seats,{modes:order,difficulty:count%2?'normal':'easy',seed:count});
    for(let i=0;i<3200 && g.phase!=='result';i++){
      g.players[0].bot=i>450&&i<620;
      step(g,{p0:{x:Math.cos(i/4),y:Math.sin(i/4),dash:i%11===1,fire:i%5<3,choice:0}},.125);
      if(i%100) continue;
      const snap=structuredClone(snapshot(g,'p0'));
      assert.ok(snap.players.every(p=>Number.isFinite(p.score+p.x+p.y)));
      assert.ok(snap.shots.every(q=>Number.isFinite(q.x+q.y+q.ttl)));
      assert.ok(snap.events.length<=44);
      assert.ok(snap.turrets.length<=count);
      assert.equal('_' in snap.players[0],false);
    }
    assert.equal(g.phase,'result');
    assert.ok(g.players.every(p=>p.title&&p.title.length<=10));
  }
});
