import assert from 'node:assert/strict'
import {createGame,step,snapshot} from '../../dist/js/sim.js'
import {place} from '../../dist/js/gather/rules.js'
export const seats=(n,people=n)=>Array.from({length:n},(_,i)=>({id:'p'+i,name:'玩家'+(i+1),skin:i,bot:i>=people}))
export function game(id,n=4,seed=9463,humans=n){
  const g=createGame(seats(n,humans),{modes:[id],seed})
  for(let i=0;i<240&&g.phase==='intro';i++)step(g)
  assert.equal(g.phase,'play')
  return g
}
export const snap=(g,i)=>structuredClone(snapshot(g,g.players[i]?.id))
export function run(g,ticks,keys={}){
  for(let i=0;i<ticks;i++)step(g,keys)
}
export function press(g,i,action='fire',extra={}){
  const key=g.players[i].id
  step(g,{[key]:{[action]:true,...extra}})
  step(g)
}
export function atTime(g,t){
  g.time=t;g.t=(g.part-1)*g.span+t;g.left=g.span*(g.parts-g.part+1)-t
}
export const moveTo=(g,i,q,angle)=>place(g.players[i],q,angle)
export function endPart(g){
  atTime(g,g.span-1/30)
  step(g)
}
export const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b)
