import test from 'node:test'
import assert from 'node:assert/strict'
import {canSeat,roster,CAP} from '../dist/js/room.js'
import {LocalNet} from '../dist/js/localnet.js'

function full(){
  const list=Array.from({length:CAP},(_,skin)=>({id:'p'+skin,wire:'p'+skin,ws:true,skin,name:'来客'+skin,key:'hold'}))
  return {people:new Map(list.map(p=>[p.id,p])),settings:{bots:3},game:{phase:'play',players:list.map(p=>({...p}))}}
}

test('a match reserves its own seats, and settlement admits friends only up to the capacity',()=>{
  const room=full()
  room.people.get('p4').ws=null
  assert.ok(canSeat(room,'p4'))
  assert.ok(!canSeat(room,'late'))
  room.game.phase='result'
  assert.ok(canSeat(room,'p4'))
  assert.ok(canSeat(room,'late'))
  room.people.set('late',{id:'late',ws:true})
  assert.ok(!canSeat(room,'p4'))
  assert.ok(!canSeat(room))
  assert.ok(canSeat(room,'p5'),'refreshing an active tab uses the same seat')
  assert.equal(roster(room).length,CAP)
  room.people.delete('late')
  assert.ok(canSeat(room,'p4'),'an available bot slot may be taken')
})

test('a local rematch cannot admit eleven after a guest fills an offline seat at results',()=>{
  const room=Object.assign(Object.create(LocalNet.prototype),full(),{
    id:'p0',seats:new Map(),gone:new Map(),inputs:{},announce(){},deliver(){},
    post(wire,msg){this.error=msg.message}
  })
  room.game.phase='result'
  room.handle('p4',{type:'lost'})
  room.people.set('late',{id:'late',ws:true,wire:'late'})
  room.admit('newlink',{seat:'p4',resume:'hold'})
  assert.match(room.error,/房间已满/)
  assert.equal(room.people.size,CAP)
  assert.ok(!room.seats.has('newlink'))
  assert.ok(room.gone.has('p4'))
  room.people.delete('late');room.error=null
  room.admit('newlink',{seat:'p4',resume:'hold'})
  assert.equal(room.error,null)
  assert.equal(room.seats.get('newlink'),'p4')
  assert.equal(room.people.size,CAP)
})
