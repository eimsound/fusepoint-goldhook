import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step} from '../dist/js/sim.js'
import {renderHUD} from '../dist/js/fuse-view.js'
import {knowsWork,ACTION_RANGE} from '../dist/js/fuse-round.js'
import {roundReason} from '../dist/js/fuse-arms.js'
import {Battle} from '../dist/js/duel.js'

function opening(rules='classic',map='deck'){
  const roster=[0,1,2,3].map(i=>({id:'p'+i,name:'队员'+i,skin:i}))
  const g=createGame(roster,{modes:['fuse'],map,rules,rounds:4,seed:75,teams:{p0:0,p1:1,p2:0,p3:1}})
  while(g.phase!=='play'&&g.phase!=='result')step(g)
  return g
}

function draw(s,id,w=1280,h=720,angle=0){
  const labels=[],stack=[];let x=0,y=0
  const c=new Proxy({
    save(){stack.push([x,y])},restore(){[x,y]=stack.pop()},
    translate(dx,dy){x+=dx;y+=dy},
    measureText:str=>({width:str.length*10}),createRadialGradient:()=>({addColorStop(){}}),
    fillText(word,dx,dy){labels.push({word,x:x+dx,y:y+dy})}
  },{get:(o,k)=>o[k]??(()=>{})})
  renderHUD(c,s,id,w,h,angle,w<h,1/30,{f:h*.75})
  return labels
}

for(const rules of ['classic','hex'])test(rules+' shares wire work with allies and only nearby rivals',()=>{
  const s=opening(rules),a=s.raid,[attacker,defender,friend]=s.players
  assert.equal(attacker.team,a.attacker)
  const work=person=>draw(s,person.id).map(x=>x.word).filter(x=>/区  (?:正在)?(?:安装|拆除)/.test(x))
  Object.assign(attacker,{x:150,y:140,elev:0})
  Object.assign(friend,{x:1100,y:140,elev:0})
  Object.assign(defender,{x:attacker.x+ACTION_RANGE+1,y:140,elev:0})
  Object.assign(a.sites[0],{plant:.4,channeler:attacker.id})
  assert.equal(work(attacker).length,1);assert.equal(work(friend).length,1)
  assert.deepEqual(work(defender),[])
  defender.x--
  assert.equal(work(defender).length,1)
  defender.elev=50
  assert.equal(knowsWork(s,defender,attacker.id),false)
  Object.assign(a.sites[0],{plant:1})
  Object.assign(a,{planted:0,defuse:.3,channeler:defender.id,charge:{x:defender.x,y:140,elev:50}})
  assert.equal(work(defender).length,1);assert.deepEqual(work(attacker),[])
  attacker.x+=50;assert.equal(work(attacker).length,1)
})

test('the two site diamonds and their distance readings remain outside the radar and route key',()=>{
  const s=opening('classic','de_mirage')
  const p=s.players[0]
  for(const z of s.raid.sites)Object.assign(z,{x:p.x-400,y:p.y-250})
  for(const [w,h] of [[1280,720],[960,540],[568,320],[390,844],[320,568],[320,480]]){
    const small=h<530,port=w<h
    const radar=small?100:port?109:Math.min(196,Math.max(123,w*.149))
    const right=(small?13:port?10:24)+radar,bottom=(small?55+31:port?124+36:88+36)+radar
    const markers=draw(s,p.id,w,h).filter(m=>/^\d+ m$/.test(m.word))
    assert.equal(markers.length,2,w+' x '+h)
    for(const point of markers){
      const y=point.y-(port||small?20:22)
      assert.ok(point.x-23>right||y-14>bottom,JSON.stringify({point,right,bottom}))
      assert.ok(point.y<h-6&&point.x<=w-23)
    }
    assert.ok(Math.abs(markers[0].y-markers[1].y)>=42)
  }
})

test('the losing squad sees the reason from its own side, while economics keep the original event',()=>{
  const g=opening()
  for(const [reason,loss] of [['引爆成功','晶核被引爆'],['拆除成功','对方已拆除'],['守住阵地','未及时安装']]){
    Object.assign(g.raid,{reason,winner:0})
    assert.equal(roundReason(reason,false),loss)
    assert.ok(draw(g,'p1').some(v=>v.word==='失利 · '+loss))
    assert.ok(draw(g,'p0').some(v=>v.word==='胜利 · '+reason))
    assert.equal(g.raid.reason,reason)
  }
})

test('jump and crouch route steps keep their direction even when the player is facing a wall',t=>{
  const key={},g=opening(),p=g.players[0]
  globalThis.document={getElementById:id=>id==='routeKey'?key:null}
  t.after(()=>delete globalThis.document)
  const b=Object.assign(Object.create(Battle.prototype),{planAt:Infinity,angle:0})
  for(const [gesture,label] of [['jump','跳'],['duck','蹲']]){
    b.route={forced:false,name:'A',points:[{x:p.x,y:p.y-70,[gesture]:true}]}
    b.directions(g,p)
    assert.equal(key.textContent,'← '+label+' A ⇄')
  }
})
