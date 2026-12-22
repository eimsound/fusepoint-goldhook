// Model only the PeerJS broker and data links. LocalNet, the adapter,
// snapshots and the game engine are the same code that ships to the browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { LocalNet } from '../dist/js/localnet.js';
import { peerChannel } from '../dist/js/peer.js';
import { doorOf } from '../dist/js/doors.js';

const broker=new Map();
class Pipe extends EventEmitter {
  constructor(peer,metadata) {
    super();
    this.peer=peer;
    this.metadata=metadata;
    this.dataChannel={bufferedAmount:0};
    this.open=false;
    this.packets=[];
  }
  send(raw) {
    assert.ok(this.open);
    this.packets.push(JSON.parse(raw));
    queueMicrotask(()=>{if(this.pair.open)this.pair.emit('data',raw)});
  }
  close(){
    if (!this.open) return;
    this.open=false;
    this.emit('close');
    this.pair.close();
  }
}
class MockPeer extends EventEmitter {
  constructor(id){
    super();
    this.id=id;
    this.links=[];
    queueMicrotask(()=>{
      if (this.destroyed) return;
      if (broker.has(id)) return this.emit('error',{type:'unavailable-id'});
      broker.set(id,this);
      this.emit('open',id);
    });
  }
  connect(to,{metadata}){
    const from=this;
    const incoming=new Pipe(from.id,metadata), outgoing=new Pipe(to,metadata);
    incoming.pair=outgoing;
    outgoing.pair=incoming;
    const server=broker.get(to);
    queueMicrotask(()=>{
      if (!server) return this.emit('error',{type:'peer-unavailable'});
      server.links.push(incoming);from.links.push(outgoing);
      outgoing.open=incoming.open=true;
      server.emit('connection',incoming);
      incoming.emit('open');
      outgoing.emit('open');
    });
    return outgoing;
  }
  destroy() {
    if (this.destroyed) return;
    this.destroyed=true;
    if (broker.get(this.id)===this) broker.delete(this.id);
    for (const link of this.links) link.close();
    this.emit('close');
  }
}
globalThis.Peer=MockPeer;
globalThis.location=new URL('https://feast.invalid/path/play.html?unrelated=abc');

test('Standalone direct room, ten players, host-only routing, network leave',async()=>{
  const clients=[];
  function add(){
    const c={errors:[]};
    c.net=new LocalNet(evt=>{
      if(evt.type==='room'){ c.me=evt.me;c.room=evt.room; }
      if(evt.type==='state') c.state=evt.state;
      if(evt.type==='error') c.errors.push(evt.message);
    },peerChannel);
    clients.push(c);
    return c;
  }
  try {
    const host=add();
    host.net.send({type:'create',settings:{bots:0,modes:['boss']},name:'房主',skin:0});
    await delay(10);
    const {code}=host.room;
    assert.equal(host.room.shareUrl,'https://feast.invalid/party.html?room='+code+'&peer=1');
    for(let i=1;i<10;i++) add().net.send({type:'join',name:'玩家'+i,skin:i,code});
    await delay(10);
    assert.ok(clients.every(c=>c.room?.players.length===10));
    assert.equal(broker.size,10);
    const extra=add();
    extra.net.send({type:'join',name:'第十一人',code});
    await delay(10);
    assert.match(extra.errors[0],/已满/);
    clients.pop();
    extra.net.close();
    const [hostPeer,guestPeer]=broker.values();
    // An envelope naming another sender must never act for the host.
    guestPeer.links[0].send(JSON.stringify({from:host.me,to:host.me,msg:{type:'start'}}));
    await delay(10);
    assert.equal(host.room.playing,false);
    host.net.send({type:'start'});
    await delay(50);
    assert.ok(clients.every(c=>c.state?.mode==='boss'));
    const spies=clients.filter(c=>c.state.spy);
    assert.equal(spies.length,1);
    assert.equal(spies[0].me,spies[0].state.spy);
    for(const link of hostPeer.links) {
      for (const {to,msg} of link.packets) {
        if (msg.type==='state') {
          assert.equal(to,link.metadata.id);
          assert.ok(!msg.state.spy || msg.state.spy===to);
        }
      }
    }
    const lost=clients[1];
    guestPeer.links[0].close();
    await delay(15);
    const seat=()=>host.room.players.find(p=>p.id===lost.me).bot;
    assert.equal(seat(),true);
    // A dropped phone walks back to its own seat in the running match.
    const mine=lost.me;
    await delay(500);
    assert.equal(lost.me,mine);
    assert.equal(seat(),false);
    assert.equal(lost.errors.length,0);
    const at=lost.state;
    await delay(200);
    assert.notEqual(lost.state,at);
    const thief=add();
    thief.net.ticket={code,id:mine,resume:'guess'};
    thief.net.comeBack();
    await delay(15);
    assert.match(thief.errors[0],/失效/);
    assert.equal(seat(),false);
    clients.pop();
    host.net.close();
    await delay(15);
    assert.ok(clients.slice(1).every(c=>c.errors.length===1&&/房主已离开/.test(c.errors[0])));
  } finally {
    for(const c of clients)c.net.close();
    await delay(300);
    assert.equal(broker.size,0);
  }
});

test('Hosted direct invites open the right edition and reject the other one',async()=>{
  const clients=[];
  function connect(msg){
    return new Promise(resolve=>{
      const net=new LocalNet(evt=>{
        if(evt.type==='room'||evt.type==='error')resolve(evt);
      },peerChannel);
      clients.push(net);
      net.send(msg);
    });
  }
  try {
    for(const mode of ['mine','fuse']){
      const {room}=await connect({type:'create',settings:{bots:0,modes:[mode]}});
      const {code}=room;
      assert.equal(doorOf(code),mode);
      assert.equal(room.shareUrl,'https://feast.invalid/'+mode+'.html?room='+code+'&peer=1');
      const other=mode==='mine'?'fuse':'mine';
      const rejected=await connect({type:'join',code,settings:{modes:[other]}});
      assert.match(rejected.message,/对应的游戏/);
      const joined=await connect({type:'join',code,settings:{modes:[mode]}});
      assert.equal(joined.room.players.length,2);
      assert.equal(joined.room.shareUrl,room.shareUrl);
    }
  }finally{for(const net of clients)net.close();await delay(300)}
});

test('A guest whose first link is too slow gets a second try without asking',async()=>{
  let tries=0;const ids=[],heard=[];
  const net=new LocalNet(evt=>heard.push(evt.type),async(code,isHost,id)=>{
    ids.push(id);
    if(++tries===1)throw Object.assign(new Error('slow'),{code:'slow'});
    return {postMessage(){},close(){}};
  });
  net.send({type:'join',code:'172071'});
  await delay(10);
  assert.equal(tries,2);
  assert.notEqual(ids[0],ids[1]);
  assert.ok(!heard.includes('error'));
  net.close();
});

test('Collision retry hint, missing host, cancellation and file URL handling',async()=>{
  globalThis.location=new URL('file:///Users/player/feast.html');
  const host=await peerChannel('172071',true,'p12345');
  try {
    assert.equal(host.shareUrl,'');
    await assert.rejects(peerChannel('172071',true,'p12346'),{code:'collision'});
    await assert.rejects(peerChannel('172072',false,'p12347'),/没找到/);
    const controller=new AbortController();
    const opening=peerChannel('172073',true,'p12348',controller.signal);
    controller.abort();
    await assert.rejects(opening,/取消/);
  } finally {host.close();}
  assert.equal(broker.size,0);
});

test('When component CDNs fail the caller gets a user-facing message',async()=>{
  delete globalThis.Peer;
  globalThis.RTCPeerConnection=class {};
  const attempts=[];
  globalThis.document={
    createElement:()=>({remove(){}}),
    head:{appendChild(s){attempts.push(s.src);queueMicrotask(()=>s.onerror());}}
  };
  await assert.rejects(peerChannel('172079',true,'p12340'),/无法加载/);
  assert.equal(attempts.length,2);
  assert.ok(attempts.every(url=>url.includes('peerjs@1.5.5')));
});

