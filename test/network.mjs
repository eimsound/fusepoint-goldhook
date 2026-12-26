// Tests the actual browser client, HTTP upgrade, WebSocket framing/deflate,
// host migration, bot takeover, reconnection and authoritative gameplay.
// Use --memory in a restricted shell to replace only the TCP transport.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { get } from 'node:http';
import { duplexPair } from 'node:stream';
import { setTimeout as delay } from 'node:timers/promises';
import WebSocket from 'ws';
import { createPartyServer } from '../server.mjs';
import { Net } from '../dist/js/net.js';
import { GUNS, MATCH, price } from '../dist/js/fuse-arms.js';

let memory = process.argv.includes('--memory');
const marathon = process.argv.includes('--marathon');
const lobbyOnly = process.argv.includes('--lobby-only');
const {server,stop} = createPartyServer();
let origin = 'http://test.invalid:8787';
const opts = {};
const clients = [];
if (!memory) {
  try {
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    origin = 'http://127.0.0.1:'+server.address().port;
  } catch (err) {
    if (!['EACCES','EPERM'].includes(err.code)) throw err;
    console.log('Loopback unavailable, using in-memory HTTP/WebSocket transport.');
    memory=true;
  }
}
if (memory) {
  opts.createConnection = () => {
    const [client,host] = duplexPair();
    server.emit('connection',host);
    return client;
  };
}
globalThis.location = new URL(origin);
globalThis.WebSocket = class extends WebSocket {
  constructor(url) { super(url,{origin,closeTimeout:500,...opts}); }
};

async function waitFor(check,info='event',timeout=5000) {
  const start = Date.now();
  while (!check()) {
    if (Date.now()-start > timeout) throw Error('Timed out waiting for '+info);
    await delay(12);
  }
}
function client() {
  const c = {errors:[],updates:0,frames:0};
  c.net = new Net(evt=>{
    if (evt.type==='room') {
      c.me = evt.me;
      c.room = evt.room;
      c.updates++;
      if (!c.room.playing) c.state = null;
    }
    if (evt.type==='state') { c.state=evt.state; c.frames++; }
    if (evt.type==='error') c.errors.push(evt.message);
    if (evt.type==='reconnecting') c.reconnecting=true;
  });
  c.send = (type,fields={}) => c.net.send({type,...fields});
  clients.push(c);
  return c;
}
function readStatic(path) {
  return new Promise((resolve,reject)=>{
    get(origin+path,opts,res=>{
      res.resume();
      res.on('end',()=>resolve({code:res.statusCode,mime:res.headers['content-type']}));
    }).on('error',reject);
  });
}

// node test/network.mjs --memory --runes plays through both games, including
// the bare opening round, private rune hands, five shops and final recap.
async function runRunes() {
  const host=client();
  host.send('create',{name:'旺仔',skin:0,settings:{modes:['fuse','mine'],bots:0}});
  await waitFor(()=>host.room,'creation');
  const code=host.room.code;
  for(let i=1;i<10;i++) client().send('join',{name:'新年'+i,skin:i,code});
  await waitFor(()=>clients.every(c=>c.room?.players.length===10),'10 players');
  host.send('start');
  await waitFor(()=>clients.every(c=>c.state?.phase==='augment'),'starting');
  const start=Date.now(), rounds=new Set(), rerolls=new Set(),shops=new Set(),auctions=new Set();
  let shooting=false, grabbing=false, sighted=false;
  // Four full tactical rounds include the freeze and a possible late
  // plant. Allow six mining legs, nine drafts and all five shops too.
  const limit=4*(MATCH.shop+MATCH.limit+MATCH.blast+3)+6*(4+45+3)+9*16+5*18+10;
  while(Date.now()-start<limit*1000 && host.state.phase!=='result'){
    for(const [i,c] of clients.entries()){
      const s=c.state, p=s.players.find(k=>k.id===c.me), a=s.t+i*1.222;
      const input={x:Math.cos(a*.8),y:Math.sin(a*.92),fire:Math.sin(a*7)>.02,
        dash:Math.sin(a*2)>.94,ax:Math.cos(a),ay:Math.sin(a),
        pitch:.07*Math.sin(a),ads:s.t%3>.5,choice:-1,deal:s.deal,matchId:c.room.matchId};
      if(s.phase==='augment'){
        if(s.t<.35) input.reroll=i%3;
        else input.choice=i%3;
        if(p.rerolled)rerolls.add(s.deal);
      }
      if(s.mode==='fuse'&&s.phase==='intro'&&!p.ready){
        // Neither starter pistol has a scope. Equip a scoped rifle after
        // earning enough and use the same Ready action as the purchase UI.
        input.ops=p.money>=price(p,'scout')&&!p.guns[1]?['buy:scout','ready']:['ready'];
      }
      if(s.phase==='mineShop'){
        shops.add(s.deal)
        if(s.shop.auction)auctions.add(s.deal)
        const stock=s.shop.stock[i%4]
        input.ops=!p.roll?['spin']:s.shop.auction&&s.shop.leader==null?['bid:7']:
          s.t<.75?['buy:'+stock]:['done']
        assert.ok(p.tickets>=0)
      }
      if(s.phase==='play'){
        if(!rounds.has(s.deal))console.log('Playing',s.mode,s.stage+'/'+s.rounds,'with',s.players.length,'users');
        rounds.add(s.deal);
        assert.ok(p.augments.length>=s.stage-(s.mode==='mine'?1:0));
        if(s.mode==='mine'&&s.stage===1)assert.equal(p.augments.length+p.gear.length,0)
        if(s.mode==='mine'&&[3,6].includes(s.stage))assert.ok(s.players.some(q=>q.gear.includes('echo')||q.mark||q.x))
        if(s.mode==='fuse'){
          sighted ||= !!GUNS[p.gun]?.zoom&&p.ads&&Math.abs(p.pitch)>0;
          shooting ||= p.ammo<p.mag;
        }else if(s.mode==='mine')grabbing ||= p.hauled>0;
      }
      c.send('input',{input});
      assert.equal(c.errors.length,0);
    }
    await delay(50);
  }
  await waitFor(()=>clients.every(c=>c.state?.phase==='result'),'matching results');
  assert.ok(shooting&&grabbing&&sighted);
  assert.equal(rerolls.size,9);
  assert.equal(rounds.size,10);
  assert.equal(shops.size,5);
  assert.equal(auctions.size,2);
  for(const c of clients)assert.deepEqual(c.state.lastModeResult,host.state.lastModeResult);
  console.log('OK nine drafts, five shops, two auctions, hauling and identical results,',
    clients.reduce((sum,c)=>sum+c.frames,0),'delivered snapshots');
}

async function run() {
  if (process.argv.includes('--runes')) return runRunes();
  const js = await readStatic('/js/net.js');
  assert.equal(js.code,200);
  assert.match(js.mime,/javascript/);
  assert.equal((await readStatic('/server.mjs')).code,404);
  for (const mode of ['fuse','mine']) {
    const owner=client(), visitor=client();
    owner.send('create',{settings:{modes:[mode],bots:0}});
    await waitFor(()=>owner.room,'standalone room');
    const code=owner.room.code;
    const url=new URL(owner.room.shareUrl);
    assert.equal(url.pathname,'/'+mode+'.html');
    assert.equal(url.searchParams.get('room'),code);
    const other=mode==='fuse'?'mine':'fuse';
    visitor.send('join',{code,settings:{modes:[other]}});
    await waitFor(()=>visitor.errors.length,'mismatched game');
    assert.match(visitor.errors.pop(),/对应的游戏/);
    visitor.send('join',{code,settings:{modes:[mode]}});
    await waitFor(()=>visitor.room?.players.length===2,'matching game');
    owner.net.close();visitor.net.close();
    clients.splice(-2);
  }
  const first = client();
  first.send('create',{name:'一号',skin:0,settings:{bots:4,modes:['loot','ball']}});
  await waitFor(()=>first.room,'creation');
  const {code} = first.room;
  assert.match(code,/^\d{6}$/);
  assert.equal(new URL(first.room.shareUrl).searchParams.get('room'),code);
  assert.equal(new URL(first.room.shareUrl).pathname,'/party.html');
  assert.equal(first.room.host,first.me);
  assert.equal(first.room.players.length,5);
  assert.equal(first.room.players.filter(p=>p.bot).length,4);
  for (let i=1;i<10;i++) client().send('join',{name:'群友'+i,skin:i,code});
  const table=clients.slice();
  await waitFor(()=>table.every(c=>c.room?.players.filter(p=>!p.bot).length===10),'10 human seats');
  assert.equal(new Set(table.map(c=>c.me)).size,10);
  const extra=client();
  extra.send('join',{name:'第十一位',code});
  await waitFor(()=>extra.errors.length,'full room rejection');
  assert.match(extra.errors[0],/已满/);
  extra.net.close();
  const guest=clients[1];
  guest.send('settings',{settings:{bots:8,difficulty:'hard'}});
  await waitFor(()=>guest.errors.length,'host-only setting');
  assert.match(guest.errors.pop(),/房主/);
  guest.send('profile',{name:'换装了',skin:9});
  await waitFor(()=>first.room.players.some(p=>p.name==='换装了' && p.skin===9),'profile change');
  first.send('settings',{settings:{bots:0,difficulty:'easy',modes:['loot','ball']}});
  await waitFor(()=>table.every(c=>c.room.settings.difficulty==='easy'),'sync settings');
  console.log('OK HTTP assets, room, bot slots, 10 simultaneous clients, capacity, settings and profile');
  if (lobbyOnly) return;
  first.send('start');
  await waitFor(()=>table.every(c=>c.state?.mode==='loot' && c.state.phase==='intro'),'game intro');
  assert.ok(table.every(c=>c.state.players.length===10));
  const initial=guest.state.players.find(p=>p.id===guest.me);
  const saved=first.me, updates=first.updates;
  first.net.socket.close();
  await waitFor(()=>first.reconnecting && guest.room.host!==saved && guest.room.players.some(p=>p.id===saved && p.bot),'host migration');
  await waitFor(()=>first.updates>updates && !first.room.players.find(p=>p.id===saved)?.bot,'resume');
  assert.equal(first.me,saved);
  assert.equal(first.room.host,guest.room.host);
  const leader=table.find(c=>c.me===guest.room.host);
  assert.ok(leader);
  await waitFor(()=>table.every(c=>c.state?.phase==='play'),'start play');
  for (const [i,c] of table.entries()) {
    c.send('input',{input:{x:i%2 ? 1 : -1, y:0, ax:0, ay:1, fire:true, dash:false}});
  }
  await waitFor(()=>table.every(c=>c.state.players.find(p=>p.id===guest.me).x!==initial.x && c.state.shots.length===0 &&
    c.state.players.some(p=>c.state.mode==='loot'?p.magnet>0:p.charge>0)),'authoritative movement and mode-specific actions');
  assert.ok(table.every(c=>c.frames>=25));
  console.log('OK synchronized movement, party actions, host migration, bot takeover and automatic reconnection');
  leader.send('lobby');
  await waitFor(()=>table.every(c=>!c.room.playing),'back to lobby');
  const course=[[190,135],[550,110],[332,355],[990,160],[920,580],[270,580]].map(([x,y])=>({x,y}));
  leader.send('settings',{settings:{modes:['race'],course}});
  leader.send('start');
  await waitFor(()=>table.every(c=>c.state?.mode==='race'),'custom course');
  for (const c of table) {
    assert.deepEqual(c.room.settings.course,course);
    assert.deepEqual(c.state.zones.map(({x,y})=>({x,y})),course);
  }
  leader.send('lobby');
  await waitFor(()=>table.every(c=>!c.room.playing),'leave custom course');
  console.log('OK all 10 players received the host’s six custom gates');
  const modes = marathon ? ['boss','zone','race','rhythm','loot','bomb','ball'] : ['boss'];
  leader.send('settings',{settings:{modes}});
  leader.send('start');
  await waitFor(()=>table.every(c=>c.state?.mode==='boss'),'hidden roles');
  const spies=table.filter(c=>c.state.spy);
  assert.equal(spies.length,1);
  assert.equal(spies[0].state.spy,spies[0].me);
  assert.ok(table.every(c=>c.errors.length===0));
  console.log('OK rematch and private role redaction');
  if (!marathon) return;
  // Optional real-time soak. Ten continuous streams, drafts, all seven
  // rule sets, collaborative and competitive rounds, then final standings.
  const start = Date.now();
  const seen = new Set();
  while (Date.now()-start < 380000) {
    const state = leader.state;
    assert.ok(state);
    if (state.phase==='result') break;
    if (state.phase==='play' && !seen.has(state.mode)) {
      console.log('Playing',state.mode,'with',state.players.length,'users');
      seen.add(state.mode);
      assert.ok(state.players.every(p=>p.cards.length===state.round-1));
    }
    for (const [i,c] of table.entries()) {
      const t = (Date.now()-start) / 1000, a=i*.92+t*.88;
      c.send('input',{input:{x:Math.cos(a),y:Math.sin(a),ax:0,ay:0,
        fire:true,dash:Math.cos(a)>0.75,choice:state.phase==='draft' ? i%3 : -1}});
      assert.equal(c.errors.length,0);
    }
    await delay(50);
  }
  await waitFor(()=>table.every(c=>c.state?.phase==='result'),'all clients finish');
  assert.deepEqual([...seen],modes);
  for (const c of table) {
    assert.deepEqual(c.state.lastModeResult,leader.state.lastModeResult);
    assert.ok(c.state.players.every(p=>p.cards.length===6 && p.points>=21));
  }
  console.log('OK full match over',Math.floor((Date.now()-start)/1000),'seconds and',table.reduce((n,c)=>n+c.frames,0),'delivered snapshots');
}
try {
  await run();
  console.log('PASS '+(memory ? 'in-memory stream transport' : 'loopback TCP'));
} finally {
  for (const c of clients) c.net.close();
  await delay(120);
  stop();
}
