import test from 'node:test'
import assert from 'node:assert/strict'
import {redundantInput} from '../dist/js/input-wire.js'
import {receiveInput,consumeInputs,expireInputs} from '../dist/js/room.js'
import {createGame,step} from '../dist/js/sim.js'

// Exercise the identical admission policy used by WebSocket and peer links.
const send=(link,k,now=0,bytes=25000)=>!redundantInput(link,{type:'input',input:k},bytes,now)

test('a busy link keeps movement starts, hard turns and braking without flooding the queue with drift',()=>{
  const link={}
  assert.equal(send(link,{x:1,y:0}),true)
  for(let n=1;n<6;n++)assert.equal(send(link,{x:.99,y:.01*n},n*30),false)
  assert.equal(send(link,{x:.02,y:1},180),true)
  assert.equal(send(link,{x:.01,y:-1},200),true)
  assert.equal(send(link,{x:0,y:0},210),true)
  assert.equal(send(link,{x:0,y:0},220),false)
  assert.equal(send(link,{x:0,y:0},230,100),true)
})

test('crouching or firing continuously still refreshes the server before its input expiry tick',()=>{
  const link={},room={game:{phase:'play',mode:'fuse'},inputs:{},tick:0}
  let sent=0
  for(;room.tick<96;room.tick++){
    const k={fire:true,crouch:true,ax:1,ay:0}
    if(send(link,k,1000*room.tick/30)){
      sent++;receiveInput(room,'u',k)
    }
    expireInputs(room)
    assert.equal(room.inputs.u?.fire,true)
    assert.equal(room.inputs.u?.crouch,true)
    consumeInputs(room)
  }
  assert.ok(sent>5&&sent<20,sent+' samples for a steady hold')
  assert.ok(send(link,{fire:false},3200))
})

test('a brief queue spike does not extend a keypress by 21 ticks on the host',()=>{
  const players=[{id:'u',name:'甲',skin:0},{id:'v',name:'乙',skin:1}]
  const room={game:createGame(players,{modes:['print'],seed:82}),inputs:{},tick:0}
  while(room.game.phase!=='play')step(room.game)
  const link={}
  const tick=(x,bytes)=>{
    if(send(link,{x},room.tick*1000/30,bytes))receiveInput(room,'u',{x})
    expireInputs(room);step(room.game,room.inputs);consumeInputs(room);room.tick++
  }
  for(let i=0;i<4;i++)tick(1,0)
  const x=room.game.players[0].x
  for(let i=0;i<19;i++)tick(0,25000)
  assert.ok(Math.abs(room.game.players[0].x-x)<.01)
})

test('a rematch carries its first input even if the previous page sent the same movement',()=>{
  const link={},k={x:1,turn:1,deal:1,matchId:'game-one'}
  assert.ok(send(link,k))
  assert.ok(!send(link,k,40))
  assert.ok(send(link,{...k,matchId:'game-two'},50))
})
test('a delayed emote cannot buy the third recipe of the next match or course',()=>{
  const players=[{id:'u',name:'甲',skin:0},{id:'v',name:'乙',skin:1}]
  const g=createGame(players,{modes:['relay'],pool:['market'],seed:77})
  const r={game:g,matchId:'new',inputs:{},tick:0}
  assert.equal(g.phase,'draft')
  const sample={matchId:'new',deal:1,turn:1,choice:2}
  for(const old of [{...sample,matchId:'previous'},{...sample,deal:3}]){
    receiveInput(r,'u',old);step(g,r.inputs);consumeInputs(r)
    assert.equal(g.players[0].choice,-1)
  }
  receiveInput(r,'u',{...sample,choice:0});step(g,r.inputs)
  assert.equal(g.players[0].choice,0)
})
