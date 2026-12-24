import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import WebSocket from 'ws'
import {createPartyServer} from '../server.mjs'
import {createGame,step} from '../dist/js/sim.js'
import {roster} from '../dist/js/room.js'
import {LocalNet} from '../dist/js/localnet.js'

test('a finished party lists the latecomer in the room roster',()=>{
  const game=createGame([{id:'p0',name:'甲',skin:0,bot:false},{id:'b0',name:'乙',skin:1,bot:true}],{modes:['relay'],pool:['loot'],seed:3})
  for(let i=0;i<8000&&game.phase!=='result';i++)step(game)
  assert.equal(game.phase,'result')
  const room={game,settings:{bots:1},people:new Map([
    ['p0',{id:'p0',name:'甲',skin:0,ws:true}],
    ['late',{id:'late',name:'迟到',skin:2,ws:true}]
  ])}
  assert.ok(roster(room).some(p=>p.id==='late'&&!p.bot))
})

test('friends can join a party on the result screen, but not mid-round',async()=>{
  const {server,stop}=createPartyServer()
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const base='http://127.0.0.1:'+server.address().port
  const open=async()=>{
    const ws=new WebSocket(base.replace('http','ws')+'/ws',{origin:base})
    const got=[]
    ws.on('message',raw=>got.push(JSON.parse(raw)))
    await once(ws,'open')
    return {ws,got,send:m=>ws.send(JSON.stringify(m)),
      async until(test,ms=8000){
        const start=Date.now()
        while(Date.now()-start<ms){
          const hit=got.find(test)
          if(hit)return hit
          await new Promise(r=>setTimeout(r,20))
        }
        throw Error('timeout')
      }}
  }
  try{
    const host=await open()
    host.send({type:'create',name:'房主',skin:0,settings:{modes:['relay'],pool:['loot'],bots:1,turns:3}})
    const {room}=await host.until(m=>m.type==='room')
    host.send({type:'start'})
    await host.until(m=>m.type==='state')
    const mid=await fetch(base+'/api/room/'+room.code).then(r=>r.json())
    assert.equal(mid.playing,true)
    const blocked=await open()
    blocked.send({type:'join',code:room.code,name:'早到',skin:3,settings:{modes:['relay']}})
    const err=await blocked.until(m=>m.type==='error')
    assert.match(err.message,/正在对战/)
    blocked.ws.close()
    await host.until(m=>m.type==='state'&&m.state.phase==='result',70000)
    const done=await fetch(base+'/api/room/'+room.code).then(r=>r.json())
    assert.equal(done.playing,false)
    const late=await open()
    late.send({type:'join',code:room.code,name:'迟到',skin:4,settings:{modes:['relay']}})
    const joined=await late.until(m=>m.type==='room')
    assert.ok(joined.room.players.some(p=>p.name==='迟到'&&!p.bot))
    const shown=await late.until(m=>m.type==='state'&&m.state.phase==='result')
    assert.equal(shown.state.phase,'result')
    late.ws.close()
    host.ws.close()
  }finally{
    stop()
  }
})

test('a latecomer in a finished local room receives the result snapshot',async()=>{
  const clients=[]
  function add(){
    const c={got:[]}
    c.net=new LocalNet(evt=>c.got.push(evt))
    clients.push(c)
    return c
  }
  async function until(c,test,ms=8000){
    const start=Date.now()
    while(Date.now()-start<ms){
      const hit=c.got.find(test)
      if(hit)return hit
      await new Promise(r=>setTimeout(r,20))
    }
    throw Error('timeout')
  }
  try{
    const host=add()
    host.net.send({type:'create',name:'房主',skin:0,settings:{modes:['relay'],pool:['loot'],bots:1,turns:3}})
    const {room}=await until(host,m=>m.type==='room')
    host.net.send({type:'start'})
    await until(host,m=>m.type==='state'&&m.state.phase==='result',70000)
    const late=add()
    late.net.send({type:'join',code:room.code,name:'迟到',skin:4,settings:{modes:['relay']}})
    const joined=await until(late,m=>m.type==='room')
    assert.ok(joined.room.players.some(p=>p.name==='迟到'&&!p.bot))
    const shown=await until(late,m=>m.type==='state'&&m.state.phase==='result')
    assert.equal(shown.state.phase,'result')
  }finally{
    for(const c of clients)c.net.close()
  }
})
