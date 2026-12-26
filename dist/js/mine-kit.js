import {icon} from './icons.js'
import {RUNES,TIERS} from './runes.js'
import {EFFECTS} from './mine.js'
import {GOODS,available} from './mine-shop.js'
import {stormMine,ORE} from './mine-field.js'

const $=id=>document.getElementById(id)
function show(el,text){
  if(el.textContent!==text)el.textContent=text
}
function entries(p){
  return [
    ...p.augments.map(k=>({...RUNES[k],id:'r-'+k,desc:EFFECTS[k]})),
    ...(p.gear||[]).map(k=>({...GOODS[k],id:'g-'+k,tier:0}))
  ]
}
function meter(id,p){
  if(id==='r-multi')return '副钩 +'+p.missions+'　任务 '+p.progress+'/'+(4+p.missions*3)
  if(id==='r-infinite')return '技能急速 +'+(60+p.hauled*3)
  if(!p.perkState)return ''
  if(id==='r-light')return '再出钩 '+(4-p.casts%4)+' 次触发'
  if(id==='g-echo')return '再出钩 '+(2-p.casts%2)+' 次触发'
  const value=p.perkState[id.slice(2)]||0,time=(value/10).toFixed(1)+' 秒'
  if(id==='r-hex'||id==='r-inferno')return value?'冷却剩余 '+time:'已就绪'
  if(id==='r-home')return value?'恢复还需 '+time:'移速加成生效中'
  if(id==='r-excite'||id==='r-shadow'||id==='r-beat')return value?'加速剩余 '+time:'等待触发'
  if(id==='r-tempo')return value+'/8 层 · 攻速 +'+value*8+'%'
  if(id==='r-dance')return value+'/24 层 · 移速 +'+value*2.5+'%'
  if(id==='r-oil')return '灼烧 '+value+' 层'
  return ''
}
function mission(s,p){
  if(s.phase!=='play')return ''
  const personal=p.mark?'指定悬赏 '+ORE[p.mark].name+' · 每件 +8':''
  if(stormMine(s))return (personal?personal+' ｜ ':'')+'黄金风暴 · 再出钩 '+(3-p.casts%3)+' 次追加两支副钩'
  const job=s.mine.jobs?.find(j=>j.ids.includes(p.id))
  if(!job)return personal
  const names=s.players.filter(q=>q!==p&&job.ids.includes(q.id)).map(q=>q.name)
  return '合伙订单 '+job.total+'/'+job.goal+' · '+(job.total>=job.goal?p.jobPaid?'已领取 +35 分':'入库一件领 35 分':names.join('、')||'独自完成')
}
export const kitButton=()=>'<button class="kitLink" data-mkit="all">'+icon('book',16)+' 我的装备</button>'
export function kitBar(p){
  const badges=entries(p).map(c=>`<button data-mkit="${c.id}" aria-label="${c.name}，${c.desc}" class="kitBadge t${c.tier}">${icon(c.icon,18)}</button>`).join('')
  if(!badges)return ''
  return `<aside id="kitBar" aria-label="我的装备">
    ${badges}
    <button data-mkit="all" class="kitAll" aria-label="查看我的全部装备">${icon('book',18)}</button>
    <div id="kitTip" hidden></div>
  </aside>`
}
export function closeKit(){
  $('kitPage')?.remove()
  if($('kitTip'))$('kitTip').hidden=true
}
function detail(c){
  return `<article id="kit-${c.id}" class="t${c.tier}">
    <i>${icon(c.icon,22)}</i><div><b>${c.name}</b><small>${c.tier?TIERS[c.tier]:'道具'}</small>
    <p>${c.desc}</p><strong data-meter="${c.id}"></strong></div></article>`
}
export function refreshKit(s,p){
  const page=$('kitPage'),tip=$('kitTip')
  if(tip&&!tip.hidden)show(tip.querySelector('strong'),meter(tip.dataset.id,p))
  if(!page)return
  const key=p.augments.join('.')+'|'+(p.gear||[]).join('.')
  if(page.dataset.key!==key){
    page.dataset.key=key
    const list=entries(p),runes=list.filter(c=>c.tier),gear=list.filter(c=>!c.tier)
    $('kitList').innerHTML='<div id="kitMission"></div>'+
      (runes.length?'<h3>海克斯 · 持续到终局</h3>'+runes.map(detail).join(''):'')+
      (gear.length?'<h3>商店装备 · 仅本轮有效</h3>'+gear.map(detail).join(''):'')+
      (list.length?'':'<p>暂无装备</p>')
  }
  const money=s.shop?available(s.shop,p):p.tickets||0
  show($('kitSummary'),'第 '+s.stage+' 轮 · '+Math.ceil(s.left)+' 秒　'+money+' 票')
  show($('kitMission'),mission(s,p))
  for(const e of page.querySelectorAll('[data-meter]'))show(e,meter(e.dataset.meter,p))
}
export function toggleKit(view,id){
  const page=$('kitPage')
  if(page&&(page.dataset.pick===id||id==='close')){closeKit();return}
  if(!page){
    const e=document.createElement('aside')
    e.id='kitPage';e.setAttribute('aria-label','当前海克斯和道具')
    e.innerHTML=`<header><div><b>我的装备</b><small id="kitSummary"></small></div><button data-mkit="close" aria-label="收起装备">${icon('x',20)}</button></header><div id="kitList" data-scroll></div>`
    $('battle').append(e)
  }
  if($('kitTip'))$('kitTip').hidden=true
  const compact=view.touchMode&&id!=='all',panel=$('kitPage')
  panel.dataset.pick=id
  panel.classList.toggle('compact',compact)
  panel.querySelector('header b').textContent=compact?(id.startsWith('g-')?'本轮道具':'本局海克斯'):'我的装备'
  refreshKit(view.state,view.person)
  const box=$('kitList'),row=$('kit-'+id)
  for(const e of box.querySelectorAll('article'))e.classList.toggle('focus',e===row)
  box.scrollTop=row?row.offsetTop-31:0
}
export function previewKit(view,target){
  const tip=$('kitTip')
  if(!tip||view.touchMode||$('kitPage'))return
  const id=target?.closest?.('[data-mkit]')?.dataset.mkit
  const c=id&&entries(view.person).find(q=>q.id===id)
  tip.hidden=!c
  if(!c)return
  tip.dataset.id=id
  tip.innerHTML=`<b>${c.name} · ${c.tier?'持续到终局':'仅本轮'}</b><span>${c.desc}</span><strong>${meter(id,view.person)}</strong>`
}
