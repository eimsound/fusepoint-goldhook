import {icon} from '../icons.js'
import {CARDS,picture} from './cards.js'
import {actionState,outcome,previous,TEAM_NAMES} from './controls.js'
import {showPress} from '../play/press.js'
import {PURSE} from './games/auction.js'
import {claimPad} from '../play/intent.js'

const $=id=>document.getElementById(id)
const update=(el,value)=>{const t=String(value);if(el.textContent!==t)el.textContent=t}
const visible=(el,on)=>{
  const hidden=!on
  if(el&&el.hidden!==hidden)el.hidden=hidden
}
const attr=(el,key,value)=>{const t=String(value);if(el.getAttribute(key)!==t)el.setAttribute(key,t)}
const keys=['J','K'].map(key=>'<button type="button" data-act="gatherKey" id="g'+key+'" aria-keyshortcuts="'+key+'"><kbd>'+key+'</kbd><b></b></button>').join('')
const matches='<div class="gFit">'+['我','全幕'].map((name,i)=>'<div role="meter" aria-valuemin="0" aria-valuemax="100" aria-label="'+name+'" id="gFit'+i+'">'+name+'<b></b><i></i></div>').join('')+'</div>'

const prices=()=>'<div id="gBids" role="group" aria-label="选择报价">'+
  Array.from({length:PURSE+1},(_,i)=>'<button type="button" data-act="offerPrice:'+i+'" aria-label="出价 '+i+' 文">'+i+'</button>').join('')+'</div>'

export class HUD{
  constructor(battle){this.b=battle}
  clear(){
    this.resize?.disconnect();this.resize=this.bounds=null
    delete $('hud').dataset.gather;delete $('phase').dataset.gather
    delete $('mobile').dataset.gather
    this.nodes=null;this.last=0
  }
  phase(s,p){
    const {touchMode:touch,esc,portrait}=this.b
    const card=CARDS[s.mode],phase=$('phase')
    const root=$('hud')
    this.resize?.disconnect();this.resize=this.bounds=this.nodes=null
    phase.dataset.gather=s.mode
    root.dataset.gather=s.mode
    if(s.phase==='intro'){
      phase.innerHTML=`<section class="gBrief">${picture(s.mode)}
        <h1>${card.name}</h1><b id="gBeat" role="timer"></b></section>`
      this.last=4;return
    }
    if(s.phase==='recap'){
      const pair=card.type==='pair',team=card.type==='team'
      const text=p.verdict===0?'两队平手':team?p.verdict>0?'我方胜利':'对方胜利':p.verdict>0?pair?'搭档达标':'全员达标':'再接再厉'
      phase.innerHTML=`<section class="gRecap">
        ${s.mode==='album'?'<div class="csw-stage" id="gAlbum"></div>':''}
        <div><h2>${text}</h2><p>${esc(outcome(s,p))}</p>
        ${previous(s)?'<small>'+esc(previous(s))+'</small>':''}</div>
        </section>`
      return
    }
    phase.replaceChildren()
    root.innerHTML=`
      <div class="gTop">
        <button type="button" class="gSelf" data-act="scores" aria-expanded="false" aria-controls="gRank">
          ${portrait(p.skin)}<small id="gRole"></small>
        </button>
        <div class="gClock" role="group" aria-label="${card.name}">
          <div><span id="gGoal"></span><strong id="gClock" role="timer"></strong><span id="gGoal2"></span></div>
          <p id="gLine"></p>
          ${s.mode==='shadow'?matches:''}
          ${s.parts>1&&s.mode!=='auction'?'<div id="gRounds" role="img">'+'<i></i>'.repeat(s.parts)+'</div>':''}
          <small id="gReveal" role="status"></small>
        </div>
        <button data-slot="button" data-variant="ghost" type="button" class="gPause" data-act="pause" aria-label="暂停，查看玩法">${icon('pause',20)}</button>
      </div>
      ${touch?'':'<div class="gVerbs" role="group" aria-label="动作">'+keys+'</div>'}
      ${s.mode==='auction'?prices():''}
      <div id="gRank" data-scroll role="region" aria-label="本场积分" data-act="scores" hidden></div>`
    this.nodes={role:$('gRole'),goal:$('gGoal'),extra:$('gGoal2'),clock:$('gClock'),line:$('gLine'),rounds:$('gRounds'),reveal:$('gReveal'),
      j:$('gJ'),k:$('gK'),rank:$('gRank'),bids:$('gBids'),fit:s.mode==='shadow'?[$('gFit0'),$('gFit1')]:null}
    if(!touch)this.actions()
    this.last=0
  }
  touch(){
    const mobile=$('mobile')
    mobile.dataset.gather=this.b.state.mode
    mobile.innerHTML='<div id="joystick" data-pad="move" role="group" aria-label="移动"><span id="stick"></span></div>'+
      '<button type="button" data-slot="button" data-pad="dash" id="dashKey"><b></b></button>'+
      '<button type="button" data-slot="button" data-pad="fire" id="fireKey"><b></b></button>'
    if(this.nodes){this.nodes.j=$('fireKey');this.nodes.k=$('dashKey');this.nodes.move=$('joystick');this.actions()}
  }
  actions(){
    const b=this.b
    // Let layout report the actual safe areas, including wrapped questions
    // and the notch. Never read layout from a rendering or simulation tick.
    if(typeof ResizeObserver!=='undefined'){
      const controls=[...$('hud').querySelectorAll('.gSelf,.gPause,.gClock,#gReveal,.gVerbs,#gBids')]
      if(b.touchMode)controls.push(this.nodes.j,this.nodes.k,this.nodes.move)
      this.resize=new ResizeObserver(()=>{
        const areas=[]
        for(const node of controls){
          const {width:w,height:h,left,top}=node.getBoundingClientRect()
          if(!w||!h)continue
          areas.push({x:left+w/2,y:top+h/2,w,h})
        }
        this.bounds=areas
      })
      this.resize.observe($('hud'))
      for(const node of controls)this.resize.observe(node)
    }
    // Desktop buttons consume the pointer before it can select a puzzle
    // cell. BaseBattle already releases captured holds on up, cancel or blur.
    for(const [button,key,kind,tap] of [[this.nodes.j,'j','fire','tapFire'],[this.nodes.k,'k','dash','tapDash']]){
      const enabled=()=>b.active&&b.phase==='play'&&!b.paused&&$('overlay').hidden
      const press=()=>{b[tap]=true;b.inputChanged=true;b.onActionTap(key)}
      if(!b.touchMode)button.addEventListener('pointerdown',e=>{
        if(!enabled()||e.button!==0)return
        e.preventDefault()
        if(!claimPad(b.holds,e.pointerId,{kind}))return
        b[kind]=true;press()
        try{button.setPointerCapture(e.pointerId)}catch{}
      })
      button.addEventListener('click',e=>{
        e.stopPropagation()
        if(e.detail===0&&enabled())press()
      })
    }
  }
  board(on){
    const node=this.nodes?.rank
    if(!node)return
    const {state:s,me,portrait,esc}=this.b
    node.hidden=!on
    $('hud').querySelector('.gSelf')?.setAttribute('aria-expanded',String(on))
    if(!on)return
    const team=CARDS[s.mode].type==='team'
    node.innerHTML='<h3>本场积分<button type="button" data-act="scores" aria-label="关闭积分">'+icon('x',16)+'</button></h3>'+s.players.filter(p=>!p.helper).sort((a,b)=>b.points-a.points).map(p=>
      '<div class="'+(p.id===me?'self':'')+'">'+portrait(p.skin)+'<b>'+esc(p.name)+'</b><small>'+(team?TEAM_NAMES[p.team]+'队':p.bot?'电脑':'')+'</small><strong>'+p.points+'</strong></div>').join('')
  }
  pressed(a,b){
    showPress(this.nodes?.j,a);showPress(this.nodes?.k,b)
  }
  update(s,p){
    if(s.phase==='intro'){
      const next=Math.ceil(s.left)
      if(next!==this.last){
        if(next>0&&next<4)this.b.sound.play('count')
        this.last=next
      }
      update($('gBeat'),Math.max(1,Math.min(3,next)))
      return
    }
    const el=this.nodes
    if(s.phase!=='play'||!el)return
    const d=actionState(s,p),team=p.team!=null
    const guided=p.auto&&!p.bot
    const role=d.role===CARDS[s.mode].kind+'协作'||team&&d.role===TEAM_NAMES[p.team]+'队'?'':d.role
    update(el.role,guided?'托管':role)
    el.role.classList.toggle('guided',guided)
    attr(el.role.parentNode,'aria-label',d.role+(guided?'，托管中':'')+'，查看本场排名')
    update(el.goal,team?'朱 '+s.scores[0]:d.goal)
    update(el.extra,team?s.scores[1]+' 青':'')
    el.goal.classList.toggle('red',team);el.extra.classList.toggle('blue',team)
    el.goal.classList.toggle('mine',p.team===0);el.extra.classList.toggle('mine',p.team===1)
    const time=Math.max(0,Math.ceil(d.clock-1e-6))
    update(el.clock,time)
    attr(el.clock,'aria-label','剩余 '+time+' 秒')
    el.clock.classList.toggle('urgent',d.clock<=3)
    update(el.line,d.line)
    el.line.classList.toggle('warn',!!d.warn)
    attr(el.line.parentNode,'aria-description',d.tip)
    update(el.reveal,d.reveal)
    if(el.fit)el.fit.forEach((meter,i)=>{
      const [value,goal]=d.fit[i],now=Math.floor(100*value)
      if(meter.now===now)return
      meter.now=now
      update(meter.firstElementChild,now+'%')
      attr(meter,'aria-valuenow',now)
      attr(meter,'aria-valuetext',now+'%，目标 '+goal*100+'%')
      meter.style.setProperty('--level',now+'%')
      meter.style.setProperty('--min',goal*100+'%')
      meter.classList.toggle('ok',value>=goal)
    })
    if(el.rounds&&el.part!==s.part){
      el.part=s.part
      attr(el.rounds,'aria-label','第 '+s.part+' 轮，共 '+s.parts+' 轮')
      Array.from(el.rounds.children).forEach((dot,i)=>{
        dot.className=i===s.part-1?'now':i>=s.part?'':s.history[i]===0?'miss':s.history[i]===1?'ok':'past'
      })
    }
    visible(el.move,d.move)
    for(const [k,word,n] of [[el.j,d.j,1],[el.k,d.k,2]]){
      if(!k)continue
      update(k.lastElementChild,word)
      attr(k,'aria-label',word+(this.b.touchMode?'':n===1?'，J 或鼠标左键':'，K 或鼠标右键'))
      visible(k,!(s.mode==='auction'&&s.field.sealed||s.mode==='harvest'&&s.field.closed||s.mode==='stalls'&&s.field.totals))
      const muted=n===1?d.muteJ:d.muteK
      k.classList.toggle('inactive',!!muted)
      k.classList.toggle('ready',!muted&&d.ready===n)
    }
    if(el.bids){
      const key=[s.part,s.field.bids[p.i],s.bank[p.team],!!s.field.sealed].join('/')
      if(el.bidKey!==key){
        el.bidKey=key
        el.bids.hidden=!!s.field.sealed
        Array.from(el.bids.children).forEach((button,i)=>{
          button.disabled=i>s.bank[p.team]
          button.setAttribute('aria-pressed',String(i===s.field.bids[p.i]))
        })
      }
    }
  }
}
