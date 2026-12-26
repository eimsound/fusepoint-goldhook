import {icon} from './icons.js'
import {INTRO_TIME,SEAMS,seam,ORE} from './mine-field.js'
import {GOODS,available,bidPrice,CONTRACTS} from './mine-shop.js'
import {kitButton} from './mine-kit.js'

const $=id=>document.getElementById(id)
const set=(id,v)=>{const e=$(id);if(e.textContent!==String(v))e.textContent=v}
const accents=['#ffc863','#ff9295','#bde8ff','#7df1d6','#dfb1ff','#ffca59']
export const kit=p=>(p.gear||[]).map(k=>GOODS[k].name).join(' · ')

// The axle and wheels travel with the cart. Station marks use the same six
// stops for every player, including a reconnect halfway through the ride.
const trolley=`<svg class="pitCart" viewBox="0 0 116 76" aria-hidden="true">
  <g stroke="#30131c" stroke-width="3" stroke-linejoin="round">
    <path fill="#ed9f1d" d="M14 28 23 11 38 8 50 14 62 3 78 6 88 16 96 10 106 28Z"/>
    <path stroke="none" fill="#fff3b0" d="M23 12 38 9 33 18 16 25ZM52 15 63 4 77 8 65 14 62 23Z"/>
    <path fill="#9c412b" d="M11 23H106L95 57H26Z"/>
    <path fill="#cd6740" d="M20 33H98L94 44H26Z"/>
    <path fill="#eac185" d="M7 21H109V28H7ZM22 52H97V59H22Z"/>
    <path fill="#ffce63" d="M59 29 70 40 59 51 48 40Z"/>
    ${[34,85].map(x=>`<g class="pitWheel"><circle fill="#292637" cx="${x}" cy="63" r="11"/><circle stroke="#d0a36f" fill="none" cx="${x}" cy="63" r="7"/><path stroke="#d0a36f" d="M${x} 55v16m-8-8h16"/></g>`).join('')}
  </g></svg>`

export function arrival(s,p,esc){
  const profile=seam(s),job=s.mine.jobs?.find(j=>j.ids.includes(p.id))
  const partners=job?.ids.filter(id=>id!==p.id).map(id=>esc(s.players.find(q=>q.id===id)?.name||'')).filter(Boolean)
  const receipt=s.receipt
  return `<section class="pitEntry" style="--accent:${accents[Math.max(0,SEAMS.indexOf(seam(s)))]};--ride:${INTRO_TIME}s;--stop:${(s.stage-.5)/s.rounds*100}%">
    <div class="pitShade"></div>
    <div class="pitSign">
      <small>${s.stage} / ${s.rounds}</small>
      <h1>${profile.name}</h1>
      ${job?`<strong>${partners.join(' · ')}　订单 ${job.goal} 件 +35</strong>`:''}
      <div class="pitRoute"><div class="pitRail">${Array.from({length:s.rounds},(_,i)=>`<i class="${s.stage>i?'past':''}"></i>`).join('')}</div>${trolley}</div>
      ${receipt?`<small class="pitReceipt">${esc(receipt.name)} 用 ${receipt.price} 票拍下${receipt.lot==='bounty'?ORE[receipt.mark||profile.orders[0]].name+'悬赏':receipt.lot==='seat'?'优先矿位':'回声钩和'+(GOODS[receipt.extra]?.name||'装备')}</small>`:''}
      <b id="count"></b>
    </div>
  </section>`
}

export function miningReceipt(p){
  if(p.lastOre==null)return ''
  return p.lastPlace?'#'+p.lastPlace+' · '+p.lastOre+' 矿分　+'+p.lastIncome:'上轮 0 矿分'
}
export function shopPage(s,p){
  const shop=s.shop
  const cards=shop.stock.map((id,i)=>{
    const g=GOODS[id]
    return `<button class="pitItem ${id}" data-mshop="buy:${id}" id="ware-${id}">
      <small aria-hidden="true">${i+1}</small><i>${icon(g.icon,37)}</i><b>${g.name}</b><span>${g.desc}</span><strong id="cost-${id}">${g.price} 票</strong>
    </button>`
  }).join('')
  return `<section class="pitShop">
    <header><div><small>第 ${s.stage}/${s.rounds} 轮 · ${seam(s).name}</small><h1>矿道商店</h1></div>
      <div class="pitWallet"><strong id="wallet"></strong><span id="cashNote"></span></div>
      <b id="count"></b><button data-act="pause" aria-label="暂停">${icon('pause',19)}</button></header>
    <div class="pitInfo"><span>${miningReceipt(p)}</span>${kitButton()}</div>
    <div class="pitShelf">${cards}</div>
    <div class="pitPerks">
      <div class="pitSlots"><div><b>幸运转轮</b><span>双星 +6　三同 +10　三星 +16</span></div>
        <div id="pitDrums"><i>?</i><i>?</i><i>?</i></div>
        <button id="pitSpin" data-mshop="spin" title="两星 6 票，三同 10 票，三星 16 票">转 3 票</button></div>
      ${shop.auction?`<div class="pitBid"><div><b>竞拍 · ${(shop.lot==='bounty'?'下轮指定悬赏':shop.lot==='seat'?'下轮优先矿位':'回声钩 + 随机装备')}</b><span>${shop.lot==='bounty'?'每件 +8':shop.lot==='seat'?'富矿起点':'每两钩 +1 副钩'}</span><em id="bidLead"></em>
          ${shop.lot==='bounty'?`<div id="pitMarks" role="group" aria-label="指定悬赏" hidden>${CONTRACTS.map(k=>`<button data-mshop="mark:${k}" data-mark="${k}" aria-pressed="false">${ORE[k].name}</button>`).join('')}</div>`:''}</div>
        <button id="pitBid" data-mshop=""></button></div>`:
      ''}
    </div>
    <footer><div><b id="bag"></b></div><button id="pitGo" data-mshop="done">准备开挖</button></footer>
  </section>`
}
export function updateShop(view,s,p){
  const {shop}=s,coins=available(shop,p),owned=shop.leader===p.id
  const ready=s.players.filter(q=>q.ready).length
  set('wallet',coins+' 矿票')
  set('cashNote',owned?'竞拍预留 '+shop.price+' 票':'本轮到账 +'+p.income)
  for(const id of shop.stock){
    const bought=p.gear.includes(id),btn=$('ware-'+id),price=GOODS[id].price
    btn.disabled=p.ready||!bought&&(coins<price||p.gear.length>=2)
    btn.classList.toggle('bought',bought)
    btn.setAttribute('aria-pressed',String(bought))
    btn.dataset.mshop=(bought?'sell:':'buy:')+id
    set('cost-'+id,bought?'退回 '+price+' 票':price+' 票')
  }
  const drums=$('pitDrums')
  if(p.roll&&!drums.classList.contains('spun')){
    drums.classList.add('spun')
    drums.innerHTML=p.roll.tiles.map(i=>'<i>'+icon(['mine','star','dash','medal'][i],20)+'</i>').join('')
    view.sound.play(p.roll.prize===16?'bank':'score')
  }
  set('pitSpin',p.roll?(p.roll.prize?('+'+p.roll.prize+' 票'):'空手'):'转 3 票')
  $('pitSpin').disabled=!!p.roll||p.ready||coins<3
  if(shop.auction){
    const price=bidPrice(shop),btn=$('pitBid')
    const leader=s.players.find(q=>q.id===shop.leader)
    set('bidLead',leader?(owned?'我':leader.name)+' · '+shop.price+' 票':'')
    set('pitBid',owned?'领先中':'出价 '+price+' 票')
    btn.disabled=owned||p.ready||coins<price
    btn.dataset.mshop='bid:'+price
    if(shop.lot==='bounty'){
      const row=$('pitMarks')
      row.hidden=!owned
      for(const option of row.children){
        option.disabled=p.ready
        option.setAttribute('aria-pressed',String(option.dataset.mark===shop.mark))
      }
    }
  }
  set('bag','装备 '+p.gear.length+'/2　·　'+ready+'/'+s.players.length+' 人就绪')
  set('pitGo',p.ready?'修改':'就绪')
  $('pitGo').dataset.mshop=p.ready?'edit':'done'
}
