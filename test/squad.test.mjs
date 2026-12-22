import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,step,snapshot} from '../dist/js/sim.js';
import {onDeploy,onShot} from '../dist/js/modes.js';

function game(n=2,bot=false,settings={}) {
  const roster=Array.from({length:n},(_,i)=>({id:'p'+i,name:'玩家'+i,skin:i,bot}));
  const s=createGame(roster,{modes:['zone'],seed:372,...settings});
  while(s.phase==='intro') step(s);
  return s;
}
function tick(s,n) {for(let i=0;i<n;i++) step(s)}
function park(s) {
  s.players.forEach((p,i)=>Object.assign(p,{x:55,y:70+100*i}));
}

test('Deployment obeys the cooldown, replaces rather than duplicates, and expires',()=>{
  const s=game();
  const [a]=s.players;
  assert.equal(onDeploy(s,s._.api,a,3),false);
  step(s,{p0:{deploy:1}});
  assert.equal(s.squads.length,1);
  assert.equal(s.squads[0].type,1);
  assert.equal(s.squads[0].owner,a.id);
  assert.ok(a.deployCd>6.9);
  step(s,{p0:{deploy:2}});
  assert.equal(s.squads[0].type,1);
  tick(s,209);step(s,{p0:{deploy:2}});
  assert.equal(s.squads.length,1);
  assert.equal(s.squads[0].type,2);
  tick(s,391);
  assert.equal(s.squads.length,0);
});

test('A guard intercepts hostile shots without absorbing allied projectiles',()=>{
  const s=game();
  const [a,b]=s.players;
  step(s,{p0:{deploy:1}});
  const guard=s.squads[0];
  const hit=owner=>onShot(s,s._.api,{owner:owner.id,x:guard.x+37,y:guard.y});
  assert.equal(hit(a),false);
  assert.equal(guard.hp,7);
  for(let i=0;i<7;i++) assert.equal(hit(b),true);
  assert.equal(hit(b),false);
  step(s);
  assert.equal(s.squads.length,0);
});

test('Runner takes an unattended tower for its owner and continues toward the next one',()=>{
  const s=game(); park(s);
  const a=s.players[0], z=s.zones[0];
  Object.assign(a,{x:z.x-147,y:z.y});
  step(s,{p0:{deploy:2}});
  tick(s,94);
  assert.equal(z.team,a.team);
  assert.equal(z.owner,a.id);
  assert.ok(a.score>=3);
  tick(s,45);
  assert.ok(s.squads[0].x>z.x+z.r);
});

test('Opposing squads fight autonomously and both land simultaneous strikes',()=>{
  const s=game();
  for(const [i,p] of s.players.entries()) Object.assign(p,{x:545+110*i,y:s.zones[1].y});
  step(s,{p0:{deploy:1},p1:{deploy:2}});
  park(s); tick(s,10);
  assert.ok(s.squads.every(q=>q.hp===q.maxHp-1 && q.attack>0));
  tick(s,68);
  assert.deepEqual(s.squads.map(q=>q.type),[1]);
});

test('Ten bots issue orders without exceeding the unit cap, and squads clear on rotation',()=>{
  const s=game(10,true,{modes:['zone','loot']});
  const heard=new Set();
  for(let i=0;i<1200 && s.phase==='play';i++){
    step(s);
    assert.ok(s.squads.length<=10);
    assert.equal(new Set(s.squads.map(q=>q.owner)).size,s.squads.length);
    for(const q of s.squads) {
      heard.add(q.owner);
      assert.ok([q.x,q.y,q.hp,q.targetX,q.targetY,q.ttl].every(Number.isFinite));
    }
  }
  assert.equal(heard.size,10);
  assert.equal(s.phase,'draft');
  tick(s,245);
  assert.equal(s.mode,'loot');
  assert.equal(snapshot(s,'p1').squads,undefined);
});

test('An edited race starts near its last gate and preserves the exact six-point order',()=>{
  const course=[[150,145],[555,111],[1040,120],[1040,610],[600,602],[129,618]].map(([x,y])=>({x,y}));
  const s=game(4,false,{modes:['race'],course});
  assert.deepEqual(s.zones.map(({x,y})=>({x,y})),course);
  for(const p of s.players) {
    assert.equal(p.next,1);
    assert.ok(Math.hypot(p.x-course[5].x,p.y-course[5].y)<155);
  }
});
