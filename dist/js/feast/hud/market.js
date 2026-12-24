// The board is about the village. The one callout is always about you.
// Derive both from snapshots, so a dropped event or a pause can't hide a counter.
import {icon} from '../../icons.js'
import {RULE,GOODS,EXTRA,worth,aboard,nearbyBench,benchThreat,takeCount,destination,activeOrder,featured} from '../market-rules.js'

const corners=['西南','东北','西北','东南']
const remaining=(end,t)=>Math.max(0,Math.ceil(end-t-1e-6))
export function ticket(s,p){
  const order=activeOrder(s,p)
  if(!order||s.act.tri)return
  const have=p.stack.includes(order.k),seconds=remaining(order.end,s.t),first=!order.done.length
  return {kind:have?'ready':'order',title:'限时单',text:have?GOODS[order.k]+' 到手':'找 '+GOODS[order.k],
    detail:first?'首送 +'+RULE.order:'送回 +'+RULE.repeatOrder,time:seconds+'秒',ratio:(order.end-s.t)/RULE.orderTime}
}
export function special(s,p){
  const a=s.act
  if(a.tri){
    const on=aboard(p,a.tri)
    const coming=a.tri.v>4||a.tri.x<-4
    return {kind:'ride',title:'末班车',text:on?'留在车上':coming?'去候车点':'跳上车厢',detail:'货值翻倍 +5'}
  }
  const prize=featured(s)
  if(!prize)return
  const {kind,at}=prize
  if(kind==='pig')return {kind:'event',title:'事件',text:'绕到猪身后',detail:'扛回家 +'+EXTRA.pig}
  if(kind==='gold')return {kind:'event',title:'事件',text:at.y>3?'牌坊上有金鲤鱼':'金鲤鱼落地',detail:'送回 +'+EXTRA.gold}
  return {kind:'event',title:'事件',text:corners[a.corner]+'角红包摊',detail:'每个 +'+EXTRA.envelope}
}
export function result(e,me){
  const mine=e.pid===me,by=e.by===me
  if(!mine&&!by)return
  if(e.type==='tug'){
    const n=e.count||1
    switch(e.outcome){
      case 'block':return mine?['win','护住了，偷货的人被弹开']:['loss','对方护住了货']
      case 'escape':return mine?['win','甩开了，货还在']:['loss','对方跑远了']
      case 'take':return mine?['loss','被偷走 '+n+' 件']:['win','偷到 '+n+' 件，快送回家']
      case 'tie':return ['plain','同时出手，谁也没抢到']
    }
  }
  if(e.type==='deliver'&&mine)return ['win',e.bonus?'完成订单　+'+e.v+' 分（含奖励 '+e.bonus+'）':'交货 '+e.kinds.length+' 件　+'+e.v+' 分']
  if(e.type==='spill'&&mine)return ['loss','掉了 '+e.n+' 件，可以捡回来']
  if(e.type==='thud'&&mine)return ['tool',e.hit?'砸中 '+e.hit+' 人，板凳已挡路':'板凳挡路 '+RULE.wallTime+' 秒']
  if(e.type==='miss'&&mine)return ['plain','附近没货，往有货的摊位走']
  if(e.type==='smash'&&mine)return ['win','路障拆掉了']
}
export function prompt(s,p,{touch=false,feedback,bench,held=false}={}){
  const danger=benchThreat(s,p),victim=s.players.find(q=>q.snatcher===p.id)
  const guard=touch?'护货':'右键',fire=touch?'揽货':'左键',tool=touch?'拿板凳':'中键 / F'
  if(p.snatcher)return ['alarm','有人偷货！',guard,touch?'点按弹开':'立即护货',(p.tugEnd-s.t)/RULE.tug]
  if(p.ice>0)return ['ice','冻住了！',touch?'挣脱':'空格','连按破冰',p.ice/RULE.ice]
  if(danger)return ['alarm','快躲开红圈！',guard,'护住年货',danger.t/RULE.windup]
  if(victim)return ['attack','正在偷货','', '跟紧对方',1-(victim.tugEnd-s.t)/RULE.tug]
  if(p.heave)return ['tool','板凳落下，红圈内击飞','','',p.heave.t/RULE.windup]
  if(p.sway>.65)return ['warn','货快倒了',guard,'按住扶稳']
  if(feedback?.until>s.t&&feedback.line[0]!=='plain')return feedback.line
  if(p.tumble>0)return
  if(p.bench){
    if(!p.aim)return ['tool','前方放不下，换个方向']
    return ['tool','瞄准蓝圈',touch?'砸板凳':fire,'砸人挡路']
  }
  if(p.canGrab){
    const q=s.players.find(q=>q.id===p.canGrab)
    if(q){
      const verb=takeCount(p,q)>1?'偷两件':'偷一件'
      return ['attack','贴紧 '+[...(q.name||'对手')].slice(0,5).join(''),touch?verb:fire,held?'松开再点':touch?'':verb]
    }
  }
  if(s.act.tri){
    if(aboard(p,s.act.tri))return ['win','已上车',guard,'按住站稳']
    if(s.act.tri.v>4||s.act.tri.x<-4)return ['warn','车还没停，先躲开车头']
    return ['ride','末班车来了',touch?'跳':'空格','跳上车厢']
  }
  if(p.cold>.68&&destination(s,p,s.level)?.key==='fire')return ['ice','快冻住了，靠近火堆取暖']
  if(feedback?.until>s.t&&!p.stack.length)return feedback.line
  if(bench&&!p.stack.length)return ['tool','板凳能砸人、挡路',tool,touch?'':'拿起']
  if(p.stack.length>=(p.capacity??RULE.cap))return ['warn','装满了，跟金色箭头回家']
  if(!p.score){
    if(p.stack.length)return ['plain','跟金色箭头走，进自家金圈交货']
    return ['plain','靠近自动捡',fire,'按住揽得更远']
  }
}
const write=(e,value='')=>{if(e.textContent!==value)e.textContent=value}
function showTicket(row,data){
  row.hidden=!data
  if(!data)return
  if(row.dataset.kind!==data.kind)row.dataset.kind=data.kind
  const [title,text,detail,time,bar]=row.children
  write(title,data.title);write(text,data.text);write(detail,data.detail);write(time,data.time)
  if(data.ratio!=null)bar.style.transform='scaleX('+Math.min(1,data.ratio)+')'
  bar.hidden=data.ratio==null
}
const row='<div hidden><b></b><strong></strong><span></span><time></time><i></i></div>'
export class MarketHud{
  constructor(hud){
    this.hud=hud
    const root=document.createElement('div')
    root.className='marketHud'
    root.innerHTML=`<div class="marketBoard">${row}${row}</div>
      <div class="marketCue" role="status" hidden><span></span><strong></strong><kbd></kbd><b></b><i></i></div>
      <div class="marketTemp" hidden>寒气<i></i></div>`
    document.getElementById('hud').append(root)
    ;[this.board,this.cue,this.temp]=root.children
    this.tool=document.getElementById('benchKey')
    if(!hud.b.touchMode){
      this.putDown=document.createElement('span')
      this.putDown.innerHTML='<kbd>中键 / F</kbd>放下'
      document.getElementById('keys').append(this.putDown)
    }
    this.cargo=hud.nodes.hint
    this.cargo.innerHTML=icon('loot',17)+'<span></span>'
    this.icons={alarm:'shield',attack:'loot',plain:'forward',win:'check',loss:'x',ice:'fire',warn:'shield',ride:'race',tool:'dash'}
  }
  event(e,s,p){
    const line=result(e,p.id)
    if(line&&(line[0]!=='plain'||!(this.feedback?.until>s.t)))this.feedback={line,until:s.t+1.45}
  }
  update(s,p){
    const {hud,cargo,board,cue,temp}=this,b=hud.b,held=b.fire||b.mouseFire||b.keys?.has('KeyJ'),n=p.stack.length
    const v=worth(p.stack),on=aboard(p,s.act.tri)
    write(cargo.lastChild,on?'到站 +'+(2*v+RULE.seat)+' 分':n?n+' 件 · 货值 '+v:'空手')
    showTicket(board.firstChild,ticket(s,p))
    showTicket(board.lastChild,special(s,p))
    temp.hidden=p.cold<.45||p.ice>0||on
    if(!temp.hidden)temp.lastChild.style.setProperty('--cold',Math.round(100*p.cold)+'%')
    const bench=nearbyBench(s,p)
    if(this.putDown){
      this.putDown.hidden=!!p.heave||!p.bench&&!(bench&&n)
      write(this.putDown.lastChild,p.bench?'放下':'拿板凳')
    }
    if(this.tool){
      this.tool.hidden=!!p.heave||!p.bench&&!bench
      write(this.tool,p.bench?'放下':'拿板凳')
    }
    const line=prompt(s,p,{touch:b.touchMode,feedback:this.feedback,bench,held})
    const key=p.guarding?'dash':line?.[0]==='attack'&&p.canGrab?'fire':line?.[0]==='ice'&&p.ice>0?'jump':line?.[0]==='alarm'?'dash':''
    if(key!==this.hot){
      if(this.hot)hud.keys[this.hot]?.classList.remove('marketHot')
      this.hot=key
      if(key)hud.keys[key]?.classList.add('marketHot')
    }
    cue.hidden=!line
    if(!line)return
    const [kind,text,code,tip,ratio]=line,[badge,label,kbd,action,bar]=cue.children
    if(cue.dataset.kind!==kind){cue.dataset.kind=kind;badge.innerHTML=icon(this.icons[kind],21)}
    write(label,text);write(kbd,code);write(action,tip)
    kbd.hidden=!code;action.hidden=!tip;bar.hidden=ratio==null
    if(ratio!=null)bar.style.transform='scaleX('+Math.max(0,Math.min(1,ratio))+')'
  }
}
