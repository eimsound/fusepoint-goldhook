// One live order, one destination. The cargo readout briefly acknowledges
// personal outcomes without ever replacing a counter or its deadline.
import {danger,special as feature,task} from '../../play/signals.js'
import {icon} from '../../icons.js'
import {RULE,GOODS,EXTRA,worth,aboard,nearbyBench,benchThreat,takeCount,activeOrder,featured} from '../market-rules.js'

const corners=['西南','东北','西北','东南']
const remaining=(end,t)=>Math.max(0,Math.ceil(end-t-1e-6))
export function ticket(s,p){
  const order=activeOrder(s,p)
  if(!order||s.act.tri)return
  const have=p.stack.includes(order.k),seconds=remaining(order.end,s.t),first=!order.done.length
  return {kind:have?'ready':'order',text:GOODS[order.k]+(have?' ✓':''),
    detail:(first?'首送 +':'送回 +')+(first?RULE.order:RULE.repeatOrder),time:seconds+'秒',ratio:(order.end-s.t)/RULE.orderTime}
}
export function special(s,p){
  const a=s.act
  if(a.tri){
    const on=aboard(p,a.tri)
    const coming=a.tri.v>4||a.tri.x<-4
    return {kind:'ride',title:'末班车',text:on?'留在车上':coming?'去候车点':'跳上车厢',detail:'货值翻倍 +'+RULE.seat}
  }
  const prize=featured(s)
  if(!prize)return
  const {kind}=prize
  return {kind:'event',title:'事件',text:kind==='envelope'?corners[a.corner]+'角红包':GOODS[kind],detail:'+'+EXTRA[kind]}
}
export function result(e,me){
  const mine=e.pid===me,by=e.by===me
  if(!mine&&!by)return
  if(e.type==='tug'){
    const n=e.count||1
    switch(e.outcome){
      case 'block':return mine?['win','护住了']:['loss','被弹开']
      case 'escape':return mine?['win','甩开了']:['loss','跟丢了']
      case 'take':return mine?['loss','被偷走 '+n+' 件']:['win','偷到 '+n+' 件']
      case 'tie':return ['plain','平手']
    }
  }
  if(e.type==='deliver'&&mine)return ['win',(e.bonus?'订单':e.mixed?'四样齐':'交货')+' +'+e.v+' 分']
  if(e.type==='spill'&&mine)return ['loss','掉了 '+e.n+' 件']
  if(e.type==='thud'&&mine&&e.hit)return ['tool','砸中 '+e.hit+' 人']
  if(e.type==='smash'&&mine)return ['win','已拆凳']
}
export function prompt(s,p,{touch=false,held=false}={}){
  const threat=benchThreat(s,p),victim=s.players.find(q=>q.snatcher===p.id)
  const guard=touch?'护货':'右键',fire=touch?'揽货':'左键'
  if(p.snatcher)return ['alarm','护货',guard,'',(p.tugEnd-s.t)/RULE.tug]
  if(p.ice>0)return ['ice','连按挣脱',touch?'挣脱':'空格','',p.ice/RULE.ice]
  if(threat)return ['alarm','躲板凳',guard,'',threat.t/RULE.windup]
  if(victim)return ['attack','跟紧对手','','',1-(victim.tugEnd-s.t)/RULE.tug]
  if(p.sway>.65&&!p.guarding)return ['warn','按住护货',guard]
  if(p.tumble>0||p.heave||p.bench)return
  if(p.canGrab){
    const q=s.players.find(q=>q.id===p.canGrab)
    if(q)return ['attack',held?'松开再点':takeCount(p,q)>1?'偷两件':'偷一件',fire]
  }
  if(p.swap!=null)return ['trade',held?'松开再点换单':'换单',fire]
  if(s.act.tri){
    if(aboard(p,s.act.tri))return
    if(s.act.tri.v>4||s.act.tri.x<-4)return ['warn','躲开车头']
    return ['ride','跳上车厢']
  }
  if(p.canVault)return ['vault','翻摊']
}
const write=(e,value='')=>{if(e.textContent!==value)e.textContent=value}
export function marketSignal(s,p,line){
  const [kind,text,,,ratio]=line||[]
  if(kind==='alarm'||kind==='ice'||kind==='warn'&&p.sway>.65)return danger(kind,text,null,ratio)
  if(kind==='attack'&&ratio!=null)return danger('hold',text,null,ratio)
  const order=ticket(s,p)
  if(kind==='trade')return task('swap',text+' · '+(order?.text||'订单'),order?.time,order?.ratio)
  if(kind==='attack'&&text==='松开再点')return feature('retap',text)
  if(order)return task('order',order.text+'  '+order.detail,order.time,order.ratio)
  if(kind==='vault')return feature('vault',text)
  if(s.act.tri){
    if(aboard(p,s.act.tri))return
    return feature('ride','末班车 · 货值翻倍 +'+RULE.seat)
  }
  if(p.stack.length||p.bench||p.canGrab)return
  const bonus=special(s,p)
  if(bonus)return feature(bonus.kind,bonus.text+' '+bonus.detail)
}
export function cargoValue(s,p){
  const on=aboard(p,s.act.tri),n=p.stack.length
  if(on)return '到站 +'+(2*worth(p.stack)+RULE.seat)
  if(!n)return ''
  return n+'/'+(p.capacity??RULE.cap)+' · '+worth(p.stack)+' 分'
}
export class MarketHud{
  constructor(hud){
    this.hud=hud
    const root=document.createElement('div')
    root.className='marketHud'
    root.innerHTML='<div class="marketTemp" hidden>寒气<i></i></div>'
    document.getElementById('hud').append(root)
    this.temp=root.firstChild
    this.tool=document.getElementById('benchKey')
    if(!hud.b.touchMode){
      this.putDown=document.createElement('span')
      this.putDown.innerHTML='<kbd>F</kbd>放下'
      document.getElementById('keys').append(this.putDown)
    }
    this.cargo=hud.nodes.hint
    this.cargo.innerHTML=icon('loot',17)+'<span></span>'
    this.cargo.setAttribute('role','status')
  }
  event(e,s,p){
    const line=result(e,p.id)
    if(line)this.feedback={line,until:s.t+1.05,count:p.stack.length}
  }
  update(s,p){
    const {hud,cargo,temp}=this,b=hud.b,held=b.fire||b.mouseFire||b.keys?.has('KeyJ')||b.pad?.fire
    const on=aboard(p,s.act.tri)
    if(this.feedback&&(s.t>=this.feedback.until||p.stack.length!==this.feedback.count||on))this.feedback=null
    const value=this.feedback?.line[1]||cargoValue(s,p)
    cargo.hidden=!value
    const tone=this.feedback?.line[0]||''
    if(cargo.dataset.tone!==tone)cargo.dataset.tone=tone
    write(cargo.lastChild,value)
    temp.hidden=p.cold<.45||p.ice>0||on
    if(!temp.hidden)temp.lastChild.style.setProperty('--cold',Math.round(100*p.cold)+'%')
    const bench=nearbyBench(s,p)
    const tool=this.putDown||this.tool
    if(tool){
      tool.hidden=!!p.heave||!p.bench&&!bench
      write(this.putDown?tool.lastChild:tool,p.bench?'放下':'拿板凳')
    }
    const line=prompt(s,p,{touch:b.touchMode,held}),kind=line?.[0]
    const key=p.guarding||kind==='alarm'||kind==='warn'&&p.sway>.65?'dash':
      kind==='trade'||kind==='attack'&&p.canGrab?'fire':kind==='ice'||kind==='vault'?'jump':p.request!=null&&!p.fireCd?'fire':''
    if(key!==this.hot){
      if(this.hot)hud.keys[this.hot]?.classList.remove('marketHot')
      this.hot=key
      if(key)hud.keys[key]?.classList.add('marketHot')
    }
    const signal=marketSignal(s,p,line)
    // A vault has no timer. Its action pad already becomes the vault button.
    hud.rail.paint(s.t,signal?.id==='vault'?null:signal)
  }
}
