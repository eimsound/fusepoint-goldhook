// The room owns every draw, receipt and bid. Tickets never change the score.
export const GOODS={
  motor:{name:'强力绞盘',price:9,icon:'gear',desc:'满载回收速度 +45%'},
  lens:{name:'鉴宝镜',price:8,icon:'eye',desc:'每颗红宝石 +8 分'},
  gold:{name:'镀金剂',price:9,icon:'star',desc:'每块黄金 +5 分'},
  guard:{name:'保险锁',price:7,icon:'shield',desc:'抓住宝物后防截胡 0.7 秒'},
  hammer:{name:'碎岩锤',price:6,icon:'mine',desc:'原石自动敲成红宝石'},
  tempo:{name:'节拍器',price:11,icon:'dash',desc:'快收成功额外 +5 分'},
  echo:{name:'回声钩',icon:'random',desc:'每两次出钩追加一支 70% 副钩'}
}
const stock=[
  ['lens','gold','guard','motor'],
  ['hammer','motor','tempo','gold'],
  ['guard','lens','motor','tempo'],
  ['gold','hammer','guard','lens'],
  ['tempo','motor','lens','gold']
]
export const equipped=(p,k)=>p.gear?.includes(k)
export const bidPrice=shop=>shop.leader==null?7:shop.price+2
export const available=(shop,p)=>p.tickets-(shop.leader===p.id?shop.price:0)
export function openShop(s){
  const {api}=s._
  delete s.mine
  const short=s.rounds===3
  const auction=short?s.stage===2:s.stage===3||s.stage===6
  s.phase='mineShop';s.t=0;s.left=auction?18:14
  s.deal=s.round*40+20+s.stage
  s.shop={stock:stock[Math.min(stock.length-1,Math.max(0,s.stage-2))],auction,price:0,leader:null}
  const high=Math.max(...s.players.map(p=>p.score))
  for(const p of s.players){
    const gain=Math.min(6,Math.floor(p.lastHaul/4)),aid=Math.min(4,Math.floor((high-p.score)/80))
    p.income=9+gain+aid
    p.tickets+=p.income
    p.gear=[];p.ready=false;p.roll=null
    p._.shopAt=.4+api.rng()*.8
    p._.bidLimit=7+Math.floor(api.rng()*9)
  }
}
function spin(p,api){
  if(p.roll)return
  const tiles=Array.from({length:3},()=>Math.floor(api.rng()*4))
  const prize=[0,9,5,2][new Set(tiles).size]
  p.roll={tiles,prize};p.tickets+=prize
}
function order(s,p,cmd){
  const shop=s.shop
  if(cmd==='edit'){p.ready=false;return}
  if(p.ready||typeof cmd!=='string')return
  if(cmd==='spin'){spin(p,s._.api);return}
  if(cmd==='done'){spin(p,s._.api);p.ready=true;return}
  // Absolute prices reject stale clicks, duplicate packets and same-tick bids.
  const price=bidPrice(shop)
  if(cmd==='bid:'+price&&shop.auction&&shop.leader!==p.id&&p.tickets>=price){
    shop.leader=p.id;shop.price=price
    s.left=Math.max(s.left,Math.min(2.5,22-s.t))
    return
  }
  for(const id of shop.stock){
    const price=GOODS[id].price
    if(cmd==='buy:'+id&&p.gear.length<2&&!equipped(p,id)&&available(shop,p)>=price){
      p.tickets-=price;p.gear.push(id)
    }
    if(cmd==='sell:'+id&&equipped(p,id)){
      p.tickets+=price;p.gear.splice(p.gear.indexOf(id),1)
    }
  }
}
function shopBot(s,p){
  if(s.t<p._.shopAt||p.ready)return
  const {api}=s._,shop=s.shop,price=bidPrice(shop)
  p._.shopAt=s.t+.55+api.rng()*.62
  if(!p.roll){order(s,p,'spin');return}
  if(shop.auction&&shop.leader!==p.id&&price<=p._.bidLimit&&price<=p.tickets&&s.t<5){
    order(s,p,'bid:'+price);return
  }
  if(shop.auction&&s.t<3.2)return
  const options=shop.stock.filter(k=>GOODS[k].price<=available(shop,p)&&!equipped(p,k))
  if(options.length&&p.gear.length<((s.rounds===3?s.stage===2:s.stage===6)?2:1))order(s,p,'buy:'+api.pick(options))
  order(s,p,'done')
}
export function tickShop(s,inputs){
  const {shop,players}=s
  if(s.left>1e-6)for(const p of players){
    const v=inputs[p.id]
    if(p.bot)shopBot(s,p)
    else if(v?.deal===s.deal&&Array.isArray(v.ops))for(const cmd of v.ops.slice(0,8))order(s,p,cmd)
  }
  if(s.left>1e-6&&(s.t<1||players.some(p=>!p.ready)))return false
  for(const p of players){
    spin(p,s._.api)
    if(shop.leader===p.id){
      p.tickets-=shop.price
      const extra=s._.api.pick(Object.keys(GOODS).filter(k=>k!=='echo'&&!equipped(p,k)))
      p.gear.push('echo',extra)
      s.receipt={name:p.name,price:shop.price,extra}
    }
    delete p.ready;delete p.roll
  }
  delete s.shop
  return true
}
