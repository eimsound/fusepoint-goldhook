import {GUNS,GRENADES,EQUIPMENT,CATALOG,canShop,buyTime,lossPay,price,reasonToSkip,role} from './fuse-arms.js'
import {mapFor} from './fuse-map.js'
import {RUNES} from './runes.js'
import {weaponModel} from './fuse3d/armory.js'
import {decode} from './kit/library.js'
import {inspect} from './fuse-inspect.js'
const groups={pistol:'手枪',smg:'冲锋枪',rifle:'步枪',sniper:'狙击',heavy:'重型',gear:'装备',grenade:'投掷物'}
const glyphs={vest:'⬟',helmet:'◒',kit:'✚'}
const thumbs=new Map()
// Project the same triangulated Blender asset into a small orthographic image.
// Cache a single immutable preview per item, without opening 41 GL contexts.
function thumbnail(id){
  if(thumbs.has(id))return thumbs.get(id)
  const model=weaponModel(id)
  if(!model)return '<em>'+glyphs[id]+'</em>'
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  canvas.width=510;canvas.height=150
  let x1=Infinity,y1=Infinity,x2=-Infinity,y2=-Infinity
  const faces=[]
  for(const part of [model.body,model.mag,model.bolt].filter(Boolean)){
    const g=decode(part),{position:p,color:c}=g.attributes,index=g.index.array
    const vertices=[]
    for(let i=0;i<p.count;i++){
      const x=p.getX(i)-p.getZ(i)*.125,y=-p.getY(i)+p.getZ(i)*.29
      x1=Math.min(x,x1);y1=Math.min(y,y1);x2=Math.max(x,x2);y2=Math.max(y,y2)
      vertices.push([x,y,p.getZ(i)+p.getX(i)*.125+p.getY(i)*.29])
    }
    for(let i=0;i<index.length;i+=3){
      const k=index[i],a=vertices[k],b=vertices[index[i+1]],d=vertices[index[i+2]]
      const rgb=[c.getX(k),c.getY(k),c.getZ(k)].map(v=>Math.min(255,Math.round(v**.45*282+9)))
      faces.push([(a[2]+b[2]+d[2])/3,a,b,d,'rgb('+rgb+')'])
    }
  }
  const s=Math.min(484/(x2-x1),134/(y2-y1))
  ctx.setTransform(s,0,0,s,255-(x1+x2)*s/2,75-(y1+y2)*s/2);ctx.lineWidth=.85/s
  ctx.lineJoin='round'
  for(const [,a,b,d,color] of faces.sort((a,b)=>a[0]-b[0])){
    ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(d[0],d[1]);ctx.closePath()
    ctx.fillStyle=ctx.strokeStyle=color;ctx.fill();ctx.stroke()
  }
  let html='<img draggable="false" alt="" src="'+canvas.toDataURL()+'">'
  if(id==='dual')html='<span class="pairThumb">'+html+html+'</span>'
  thumbs.set(id,html);return html
}
const help={vest:'抵消一部分躯干伤害，耐久上限 100。',helmet:'补满护甲并保护头部，满甲时只付头盔差价。',
  kit:'将拆除用时从 10 秒缩短到 5 秒。',he:'爆炸造成范围伤害，墙体可以阻挡。',flash:'干扰视野，转身背向闪光能缩短影响时间。',
  smoke:'遮挡视线和声呐以外的目标标记，熄灭附近火焰。',fire:'形成持续 6 秒的火区。',decoy:'制造枪声，干扰对方判断。'}
const mode={auto:'全自动',semi:'半自动',pump:'泵动',bolt:'栓动'}
function detail(id,p){
  const w=GUNS[id]
  const traits=w?[mode[w.mode],w.quiet?'消音':'',w.burst?'V 切三连发':'',w.zoom?w.zoom+' 倍镜':'',w.tube?'逐发装填':'',w.charge?'蓄力':''].filter(Boolean).join(' · '):''
  const cost=price(p,id)
  const blurb=GRENADES[id]?help[id]+' 按住拉环，松手投出。':traits||help[id]
  return `<div class="storeHero" id="turntable">${thumbnail(id)}
    <div class="turnControls"><small>拖动旋转</small><button data-look="parts" aria-pressed="false">分解</button><button data-look="zoom">放大</button><button data-look="reset">复位</button></div>
    </div><div class="armName"><b>${CATALOG[id].name}</b><strong>$${cost}</strong></div><small>${blurb}</small>`+
    (w?`<div class="armStats">${[['伤害',w.damage+(w.pellets>1?' × '+w.pellets:'')],['射速',w.rpm+' RPM'],['弹量',w.mag+' / '+w.reserve],['穿甲',Math.round(w.penetration*100)+'%']].map(([label,v])=>'<span>'+label+'<strong>'+v+'</strong></span>').join('')}</div>`:'')
}
function inventory(p){
  return [p.guns[1],p.guns[2],p.guns[5]].filter(Boolean).map(g=>GUNS[g.id].name)
    .concat(p.armor?[(p.helmet?'头盔 + ':'')+'护甲 '+p.armor]:[],p.kit?['拆除工具']:[],
      Object.entries(p.bag).filter(([,n])=>n).map(([k,n])=>GRENADES[k].name+(n>1?' ×'+n:''))).join('　')
}
export function store(b,show){
  const s=b.state,p=b.person,el=document.getElementById('phase')
  const on=show&&canShop(s,p),changed=b.shopping!==on
  b.shopping=on
  if(!on){el.classList.remove('buyScreen');if(b.phase==='play'){el.innerHTML='';el.hidden=true}if(changed)b.onGuardSync?.(true);return}
  if(document.pointerLockElement)document.exitPointerLock?.()
  const intro=s.phase==='intro',ct=role(s,p),ready=s.players.filter(q=>q.ready||q.bot).length
  const key=[s.map,s.stage,ct,intro,!!s.range,b.group,p.money,p.armor,p.helmet,p.kit,p.refunds,p.slot,p.ready,ready,inventory(p)].join('/')
  if(el.dataset.store===key&&el.classList.contains('buyScreen')){if(changed)b.onGuardSync?.(true);return}
  el.dataset.store=key;el.classList.add('buyScreen');el.hidden=false
  const cat=b.group||'pistol'
  const list=Object.keys(CATALOG).filter(id=>{
    const w=CATALOG[id]
    if(w.side>=0&&w.side!==ct||id==='knife')return false
    if(cat==='grenade')return !!GRENADES[id]
    if(cat==='gear')return !GRENADES[id]&&!!EQUIPMENT[id]||w.group==='gear'
    return w.group===cat||cat==='heavy'&&w.group==='shotgun'
  }).sort((a,c)=>price(p,a)-price(p,c))
  const inspected=list.includes(b.inspect)?b.inspect:list.includes(p.gun)?p.gun:list[0]
  const map=mapFor(s.map).name,rs=s.rounds
  const stage=s.range?'试枪场':s.stage>rs?'加时 '+(s.stage-rs)+'/6':'第 '+s.stage+' / '+rs+' 轮'
  const roleText=ct?'防守方':s.raid.carrier===p.id?'进攻方 · 携带晶核':'进攻方'
  const team=p.team?'二队':'一队'
  const use=b.touchMode?'长按互动':'按住 E '
  const tip=s.range?'点击装备立即切换 · 备弹和投掷物无限':ct?'靠近晶核，'+use+'拆除。':'带晶核进 A 或 B，停稳后'+use+'安装。'
  const rule=s.range?'试用免费':s.raid.halfStart?'换边 · 资金与装备重置':s.stage>1?'上轮结算 +$'+p.earned:'每人一命'
  const left=()=>Math.ceil(intro?s.left:buyTime(s)-s.t)
  el.innerHTML=`<section class="armory" aria-label="武器商店">
   <header><div><small>${map}　/　${stage}　/　${team} · ${roleText}</small><h1>${s.range?'试用装备':'购买装备 <i>'+s.raid.teams.join('　∶　')+'</i>'}</h1></div>
    <div class="balance"><small>${rule}</small><strong>$${p.money}</strong></div>${s.range?'<button class="rangeSide" data-range="side">换阵营</button>':'<div class="armTime"><strong id="buyTime">'+left()+'</strong><small>'+(intro?'开局':'购买')+'倒计时</small></div>'}</header>
   <nav>${Object.entries(groups).map(([k,name])=>`<button data-store="group:${k}" aria-pressed="${k===cat}">${name}</button>`).join('')}</nav>
   <div class="armBody"><div class="armList ${list.length<=3?'shortList':''}">${list.map(id=>{
     const why=reasonToSkip(s,p,id)
     return `<button class="armCard" data-ware="${id}" data-focus="${id===inspected}" data-store="buy:${id}" aria-disabled="${!!why}" data-own="${why==='已装备'}"><span>${CATALOG[id].name}</span>${thumbnail(id)}<footer><b>$${price(p,id)}</b><small>${why||(s.range?'试用':'购买')}</small></footer></button>`
   }).join('')}</div>
   <aside><div id="itemInfo">${detail(inspected,p)}</div><div class="armLoad"><small>当前装备</small>${inventory(p)}</div></aside></div>
   <div class="armActions"><div><b>${p.lastPick.map(id=>RUNES[id].name).join(' · ')}</b><small>${tip}</small>${b.touchMode?'':'<div id="fpsStoreGuard" class="fpsInlineGuard" hidden></div>'}</div>
   ${s.range?'':'<button data-store="undo" '+(intro&&p.refunds?'':'disabled')+'>撤销</button><button data-store="auto">推荐购买</button>'}
   <button class="go" data-store="${intro?'ready':'close'}">${intro?(p.ready?'已就绪 '+ready+'/'+s.players.length:'就绪 ↵'):'关闭 B'}</button></div>
  </section>`
  b.onGuardSync?.(true)
  b.inspect=inspected
  inspect(b,inspected)
  const display=e=>{
    const item=e.target.closest('[data-ware]')?.dataset.ware
    if(!item||b.inspect===item)return
    b.inspect=item
    const panel=document.getElementById('itemInfo')
    panel.innerHTML=detail(item,p)
    for(const node of el.querySelectorAll('[data-ware]'))node.dataset.focus=String(node.dataset.ware===item)
    inspect(b,item)
  }
  el.onfocusin=display
  el.onpointerover=display
}
export function names(ids){
  const counts=new Map()
  for(const id of ids||[])counts.set(id,(counts.get(id)||0)+1)
  return [...counts].map(([key,n])=>RUNES[key].name+(n>1?' ×'+n:'')).join(' · ')
}
export function scorePanel(b){
  const {raid:r,players}=b.state
  return [0,1].map(team=>{
    const list=players.filter(p=>p.team===team).sort((a,c)=>c.score-a.score)
    const heading=(team?'二队':'一队')+' · '+(team===r.attacker?'进攻':'防守')+(list[0]?' · 失利补偿 $'+lossPay(list[0].streak):'')
    return `<div class="armyRow head"><strong>${heading}　${r.teams[team]}</strong><span>击倒 / 阵亡 / 助攻</span><span>资金</span><span>得分</span></div>`+
      list.map(p=>`<div class="armyRow ${p.id===b.me?'self':''}"><b>${p.dead?'× ':p.id===r.carrier&&p.team===b.person.team?'◆ ':''}${b.esc(p.name)}</b><span>${p.kills} / ${p.deaths} / ${p.assists}</span><span>${p.team===b.person.team?'$'+p.money:'—'}</span><span>${p.score}</span></div>`).join('')
  }).join('')+'<div class="gearLine">'+names(b.person.augments)+'</div>'
}
