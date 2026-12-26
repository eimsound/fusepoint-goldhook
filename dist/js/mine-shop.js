import {seam} from './mine-field.js'
// The room owns every draw, receipt and bid. Tickets never change the score
// until leftover tickets cash out after the last round.
export const GOODS={
  motor:{name:'强力绞盘',price:9,icon:'gear',desc:'满载回收速度最高 +45%'},
  lens:{name:'鉴宝镜',price:8,icon:'eye',desc:'每颗红宝石 +8 分'},
  gold:{name:'镀金剂',price:9,icon:'star',desc:'每块黄金 +5 分'},
  guard:{name:'保险锁',price:7,icon:'shield',desc:'抓住宝物后防截胡 0.7 秒'},
  hammer:{name:'碎岩锤',price:6,icon:'mine',desc:'原石自动敲成红宝石'},
  tempo:{name:'节拍器',price:11,icon:'dash',desc:'快收成功额外 +5 分'},
  lantern:{name:'深井灯',price:8,icon:'star',desc:'铂金矿和深处宝物额外 +4 分'},
  boots:{name:'软底靴',price:7,icon:'race',desc:'矿车移速增加 40'},
  echo:{name:'回声钩',icon:'random',desc:'每两次出钩追加一支 50% 副钩'}
}
export const LOTS={
  echo:{name:'回声钩 + 随机装备',desc:'每两钩加一支 50% 副钩 · 仅赢家付款'},
  bounty:{name:'下轮指定悬赏',desc:'赢家指定下轮悬赏矿种，抓到多得 8 分'},
  seat:{name:'下轮优先矿位',desc:'赢家下轮停在最富的矿区上方'}
}
const SHELF=['motor','lens','gold','guard','hammer','tempo','lantern','boots']
const MATCH={2:'lens',3:'hammer',4:'motor',5:'gold',6:'tempo'}
export const CONTRACTS=['gold','ruby','crown']
const LOT_IDS=['echo','bounty','seat']
export const equipped=(p,k)=>p.gear?.includes(k)
export const bidPrice=shop=>shop.leader==null?7:shop.price+2
export const available=(shop,p)=>p.tickets-(shop.leader===p.id?shop.price:0)
// Three drums, four faces. Two stars pay 6, any triple pays 10, three stars
// pay 16, and every other roll is empty, so a 3-ticket spin is not a lock.
export function wheelPrize(tiles){
  if(tiles[0]===tiles[1]&&tiles[1]===tiles[2])return tiles[0]===1?16:10
  if(tiles.filter(face=>face===1).length===2)return 6
  return 0
}
function pickStock(s){
  const {api}=s._,need=MATCH[s.stage],pool=SHELF.filter(k=>k!==need)
  const stock=[need]
  while(stock.length<4&&pool.length)stock.push(pool.splice(Math.floor(api.rng()*pool.length),1)[0])
  return stock
}
function rankOf(s,p){
  return s.players.filter(q=>q.score>p.score).length
}
export function openShop(s){
  const {api}=s._
  delete s.mine
  const short=s.rounds===3
  const auction=short?s.stage===2:s.stage===3||s.stage===6
  s.phase='mineShop';s.t=0;s.left=auction?18:14
  s.deal=s.round*40+20+s.stage
  const lot=auction?LOT_IDS[Math.floor(api.rng()*LOT_IDS.length)]:null
  s.shop={stock:pickStock(s),auction,lot,price:0,leader:null}
  for(const p of s.players){
    const gain=Math.min(6,Math.floor(p.lastHaul/4)),aid=Math.min(6,rankOf(s,p))
    p.income=9+gain+aid
    p.tickets+=p.income
    p.gear=[];p.ready=false;p.roll=null
    p._.shopAt=.4+api.rng()*.8
    const behind=rankOf(s,p),wealth=p.tickets
    p._.bidLimit=Math.min(wealth,8+Math.floor(wealth/4)+behind*2+Math.floor(api.rng()*5))
  }
}
function spin(p,api){
  if(p.roll||p.tickets<3)return
  p.tickets-=3
  const tiles=Array.from({length:3},()=>Math.floor(api.rng()*4))
  const prize=wheelPrize(tiles)
  p.roll={tiles,prize};p.tickets+=prize
}
function order(s,p,cmd){
  const shop=s.shop
  if(cmd==='edit'){p.ready=false;return}
  if(p.ready||typeof cmd!=='string')return
  if(cmd==='spin'){if(available(shop,p)>=3)spin(p,s._.api);return}
  if(cmd.startsWith('mark:')){
    const kind=cmd.slice(5)
    if(shop.auction&&shop.lot==='bounty'&&shop.leader===p.id&&CONTRACTS.includes(kind))shop.mark=kind
    return
  }
  if(cmd==='done'){p.ready=true;return}
  const price=bidPrice(shop)
  if(cmd==='bid:'+price&&shop.auction&&shop.leader!==p.id&&p.tickets>=price){
    shop.leader=p.id;shop.price=price
    if(shop.lot==='bounty')shop.mark=seam(s).orders[0]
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
function shopBot(s,p,price){
  if(s.t<p._.shopAt)return
  const {api}=s._,shop=s.shop
  p._.shopAt=s.t+.55+api.rng()*.62
  if(shop.auction&&shop.leader!==p.id&&price<=p._.bidLimit&&price<=p.tickets&&s.t<15.5){
    p.ready=false
    // Bots saw the same offer as the humans. They cannot react to an
    // earlier seat's bid until the room publishes the new price.
    if(price!==bidPrice(shop))return
    order(s,p,'bid:'+price)
    if(shop.lot==='bounty')order(s,p,'mark:'+(equipped(p,'lens')||equipped(p,'hammer')?'ruby':equipped(p,'gold')?'gold':seam(s).orders[0]))
    return
  }
  if(p.ready)return
  if(!p.roll&&available(shop,p)>=8&&api.rng()<(rankOf(s,p)?.55:.28)){order(s,p,'spin');return}
  if(shop.auction&&s.t<4.2)return
  const affordable=k=>GOODS[k].price<=available(shop,p)&&!equipped(p,k)
  const options=shop.stock.filter(affordable)
  const slots=(s.rounds===3?s.stage===2:s.stage===6)?2:1
  if(options.length&&p.gear.length<slots){
    order(s,p,'buy:'+api.pick(options))
    if(p.gear.length<slots&&options.some(affordable))return
  }
  order(s,p,'done')
}
export function tickShop(s,inputs){
  const {shop,players}=s
  const previous=shop.price,offer=bidPrice(shop)
  if(s.left>1e-6)for(const p of players){
    const v=inputs[p.id]
    if(p.bot)shopBot(s,p,offer)
    else if(v?.deal===s.deal&&Array.isArray(v.ops))for(const cmd of v.ops.slice(0,8))order(s,p,cmd)
  }
  // Every ready press in this frame saw the previous price. Reopen
  // the other seats after processing them all, even if the bidder went first.
  if(shop.price!==previous)for(const p of players)if(p.id!==shop.leader)p.ready=false
  if(s.left>1e-6&&(s.t<1||players.some(p=>!p.ready)))return false
  for(const p of players){
    if(shop.leader===p.id){
      p.tickets-=shop.price
      if(shop.lot==='echo'||!shop.lot){
        const extra=s._.api.pick(Object.keys(GOODS).filter(k=>k!=='echo'&&!equipped(p,k)))
        p.gear.push('echo',extra)
        s.receipt={name:p.name,price:shop.price,lot:'echo',extra}
      }else{
        p.prize=shop.lot
        if(p.prize==='bounty')p.contract=shop.mark||seam(s).orders[0]
        s.receipt={name:p.name,price:shop.price,lot:shop.lot}
        if(p.contract&&p.contract!==seam(s).orders[0])s.receipt.mark=p.contract
      }
    }
    delete p.ready;delete p.roll
  }
  delete s.shop
  return true
}
