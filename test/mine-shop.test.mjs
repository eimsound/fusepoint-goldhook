import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,snapshot} from '../dist/js/sim.js'
import {available,bidPrice,GOODS,wheelPrize} from '../dist/js/mine-shop.js'
import {ORE,RAIL} from '../dist/js/mine-field.js'

function match(n=2){
  return createGame(Array.from({length:n},(_,i)=>({id:'p'+i,name:'车手'+i,skin:i})),{modes:['mine'],seed:501})
}
function expire(s){
  s.t+=s.left-.01;s.left=.01;step(s)
}
function shopAt(stage){
  const s=match()
  while(s.stage!==stage||s.phase!=='mineShop'){
    assert.notEqual(s.phase,'result')
    expire(s)
  }
  return s
}
const send=(s,...orders)=>step(s,Object.fromEntries(orders.map((ops,i)=>['p'+i,{ops,deal:s.deal}])))

test('six timed arrivals, five shops, two auctions and persistent perks survive idle clients',()=>{
  const s=match()
  for(let i=1;i<=6;i++){
    const [p]=s.players
    if(i===1){
      assert.deepEqual([p.augments,p.gear,p.offers,p.tickets],[[],[],[],0])
    }else{
      assert.equal(s.phase,'augment')
      assert.deepEqual(p.gear,[])
      assert.equal(p.perkState,undefined)
      const before=p.augments.slice()
      expire(s)
      assert.equal(s.phase,'mineShop')
      assert.equal(s.shop.auction,i===3||i===6)
      assert.equal(snapshot(s,p.id).mine,undefined)
      assert.deepEqual(p.augments.slice(0,before.length),before)
      assert.ok(p.augments.length>before.length)
      const tickets=p.tickets
      expire(s)
      assert.equal(p.tickets,tickets)
      assert.equal(s.shop,undefined)
    }
    assert.deepEqual([s.stage,s.phase,s.left],[i,'intro',4])
    assert.equal(p.casts,0)
    expire(s)
    assert.deepEqual([s.phase,s.left],['play',45])
    expire(s)
  }
  assert.equal(s.phase,'result')
})

test('paid wheel can come up empty and is not a guaranteed profit',()=>{
  const prizes=[]
  for(let a=0;a<4;a++)for(let b=0;b<4;b++)for(let c=0;c<4;c++)prizes.push(wheelPrize([a,b,c]))
  assert.equal(prizes.length,64)
  assert.ok(prizes.includes(0))
  assert.ok(prizes.includes(6)&&prizes.includes(10)&&prizes.includes(16))
  assert.ok(prizes.some(prize=>prize<3))
  assert.equal(wheelPrize([1,1,1]),16)
  assert.equal(wheelPrize([0,0,0]),10)
  assert.equal(wheelPrize([1,0,1]),6)
  assert.equal(wheelPrize([0,2,3]),0)
  assert.ok(prizes.reduce((sum,prize)=>sum+prize,0)/64<=3)
  assert.ok(prizes.filter(prize=>prize===0).length>=24)
  const s=shopAt(2),[p]=s.players
  p.tickets=9
  let empty=false
  for(let i=0;i<80&&!empty;i++){
    p.roll=null;p.tickets=9
    send(s,['spin'])
    assert.ok(p.roll)
    assert.equal(p.tickets,6+p.roll.prize)
    if(p.roll.prize===0)empty=true
  }
  assert.equal(empty,true)
  assert.ok(p.tickets<9)
})

test('ticket income rewards hauls and gives catch-up aid without spending score',()=>{
  const s=match(),[a,b]=s.players
  expire(s)
  a.hauled=32
  expire(s)
  a.score=470;b.score=100
  expire(s)
  assert.deepEqual([a.tickets,b.tickets],[15,10])
  const ware=s.shop.stock[0]
  send(s,['spin','spin','buy:'+ware],['buy:guard','sell:guard'])
  assert.equal(a.tickets,12+a.roll.prize-(a.gear.includes(ware)?GOODS[ware].price:0))
  assert.equal(b.tickets,10)
  assert.deepEqual([a.score,b.score],[470,100])
})

test('shop accepts only current deals, stocked items and affordable distinct purchases',()=>{
  const s=shopAt(2),[p]=s.players
  step(s,{p0:{deal:s.deal-1,ops:['buy:motor','spin','done']}})
  assert.equal(p.roll,null);assert.equal(p.ready,false)
  const missing=['hammer','echo','boots','lantern','tempo','motor','gold','guard'].find(id=>!s.shop.stock.includes(id))
  send(s,['buy:'+missing,'buy:echo','buy:lens','buy:lens','buy:gold','sell:motor','bid:7'])
  assert.deepEqual(p.gear,s.shop.stock.includes('lens')?['lens']:[])
  assert.equal(p.tickets,s.shop.stock.includes('lens')?1:9)
  assert.equal(s.shop.leader,null)
  send(s,['sell:lens','sell:lens'])
  assert.equal(p.tickets,9)
  p.tickets=50
  const first=s.shop.stock[0],second=s.shop.stock[1],third=s.shop.stock[2]
  send(s,['buy:'+first,'buy:'+second,'buy:'+third,'done','sell:'+first])
  assert.deepEqual(p.gear,[first,second])
  send(s,['edit','sell:'+second,'buy:'+third])
  assert.deepEqual(p.gear,[first,third])
  const balance=p.tickets
  s.t=2;send(s,['done'],['done'])
  assert.equal(p.tickets,balance)
  assert.deepEqual(p.gear,[first,third])
  expire(s);expire(s)
  assert.deepEqual(p.gear,[])
})

test('simultaneous bids reserve once, outbids release funds, only winner pays and gets unique equipment',()=>{
  const s=shopAt(3),[a,b]=s.players
  a.tickets=12;b.tickets=26
  send(s,['bid:7','bid:9','buy:hammer'],['bid:7','bid:15'])
  assert.equal(s.shop.leader,a.id)
  assert.equal(available(s.shop,a),5);assert.equal(a.gear.length,0)
  assert.equal(bidPrice(s.shop),9)
  s.t=17.6;s.left=.4
  const [one,two]=s.shop.stock
  send(s,[],['bid:9','buy:'+one,'buy:'+two])
  assert.equal(available(s.shop,a),12)
  assert.equal(available(s.shop,b),26-9-GOODS[one].price-GOODS[two].price)
  assert.equal(s.left,2.5)
  send(s,['spin'],['spin'])
  const bank=a.tickets,balance=b.tickets,lot=s.shop.lot
  send(s,['done'],['done'])
  assert.equal(a.tickets,bank)
  assert.equal(b.tickets,balance-9)
  if(lot==='echo'){
    assert.equal(b.gear.length,4)
    assert.equal(new Set(b.gear).size,4)
    assert.ok(b.gear.includes('echo'))
    assert.deepEqual(s.receipt,{name:b.name,price:9,lot:'echo',extra:b.gear.at(-1)})
  }else{
    assert.equal(b.prize,lot)
    assert.deepEqual(s.receipt,{name:b.name,price:9,lot})
  }
  expire(s);expire(s)
  assert.equal(s.receipt,undefined)
})

test('partner orders pair opposite ranks, share the award once and count only actual ore',()=>{
  const s=match(5)
  while(s.stage<5||s.phase!=='mineShop')expire(s)
  s.players.forEach((p,i)=>{p.score=100-i*5;p.augments=[]})
  expire(s);expire(s)
  const [a,b]=s.mine.jobs,[p,,,,partner]=s.players
  assert.deepEqual(a,{ids:['p0','p4'],goal:28,total:0})
  assert.deepEqual(b,{ids:['p1','p2','p3'],goal:42,total:0})
  const deliver=k=>{
    p.hooks=[{mode:'reel',x:p.x,y:RAIL+1,ratio:1,cargo:{k},value:ORE[k].value}]
    step(s)
  }
  partner.hauled++ // the partner contributed to the previous 27
  a.total=27;deliver('rock');assert.equal(a.total,27)
  deliver('gold')
  assert.deepEqual([a.total,p.score,partner.score],[28,148,115])
  deliver('ruby');assert.equal(partner.score,115)
  assert.equal(b.total,0)
})
