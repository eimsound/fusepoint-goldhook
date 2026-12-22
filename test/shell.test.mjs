import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {gunzipSync} from 'node:zlib';
import {get} from 'node:http';
import WebSocket from 'ws';
import {createPartyServer} from '../server.mjs';

async function withServer(run){
  const {server,stop}=createPartyServer();
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  try{await run(base)}finally{stop()}
}
const fetchRaw=(url,headers={})=>new Promise((ok,fail)=>get(url,{headers},res=>{
  const parts=[];res.on('data',d=>parts.push(d));res.on('end',()=>ok({status:res.statusCode,headers:res.headers,body:Buffer.concat(parts)}));
}).on('error',fail));
const socket=async base=>{
  const ws=new WebSocket(base.replace('http','ws')+'/ws',{origin:base}),got=[];let wake;
  ws.on('message',raw=>{got.push(JSON.parse(raw));wake?.()});await once(ws,'open');
  return {ws,send:m=>ws.send(JSON.stringify(m)),async until(test){for(;;){const m=got.find(test);if(m)return m;await new Promise(r=>wake=r)}}};
};
test('text assets are compressed, unchanged for the browser and revalidated for free',()=>withServer(async base=>{
  const plain=await fetchRaw(base+'/js/launch.js'),small=await fetchRaw(base+'/js/launch.js',{'accept-encoding':'gzip, br'});
  assert.equal(plain.headers['content-encoding'],undefined);
  assert.equal(small.headers['content-encoding'],'gzip');
  assert.ok(small.body.length<plain.body.length/2);
  assert.deepEqual(gunzipSync(small.body),plain.body);
  const again=await fetchRaw(base+'/js/launch.js',{'if-none-match':small.headers.etag});
  assert.equal(again.status,304);assert.equal(again.body.length,0);
}));
test('a room number leads to the right page and strangers are slowed down',()=>withServer(async base=>{
  const a=await socket(base);
  a.send({type:'create',name:'甲',skin:1,settings:{modes:['loot','race'],bots:2}});
  const {room}=await a.until(m=>m.type==='room');
  const found=JSON.parse((await fetchRaw(base+'/api/room/'+room.code)).body);
  assert.deepEqual(found,{path:'/party.html',playing:false,people:1});
  assert.equal((await fetchRaw(base+'/api/room/'+room.code+'1')).status,404);
  assert.equal((await fetchRaw(base+'/api/room/abc')).status,404);
  let last;for(let i=0;i<125;i++)last=await fetchRaw(base+'/api/room/000000');
  assert.equal(last.status,429);
  a.ws.close();
}));
test('a reloaded page takes its own seat back with its ticket',()=>withServer(async base=>{
  const a=await socket(base);
  a.send({type:'create',name:'甲',skin:1,settings:{modes:['feast'],bots:1}});
  const first=await a.until(m=>m.type==='room');
  a.ws.close();await once(a.ws,'close');
  const b=await socket(base);
  b.send({type:'resume',code:first.room.code,id:first.me,resume:first.resume});
  const again=await b.until(m=>m.type==='room');
  assert.equal(again.me,first.me);assert.equal(again.room.host,first.me);
  b.ws.close();
}));
