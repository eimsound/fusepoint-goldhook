import {icon} from '../icons.js'
import {CARDS,picture} from './cards.js'
import {actionState,outcome,previous,TEAM_NAMES} from './controls.js'
import {clamp} from './rules.js'
import {showPress} from '../play/press.js'
import {middle,PURSE} from './games/auction.js'

const $=id=>document.getElementById(id)
const update=(el,value)=>{const t=String(value);if(el.textContent!==t)el.textContent=t}
const visible=(el,on)=>{
  const hidden=!on
  if(el&&el.hidden!==hidden)el.hidden=hidden
}
const caption=(slot,code,word)=>'<span id="'+slot+'"><kbd>'+code+'</kbd><b>'+word+'</b></span>'
const keys=(j,k,touch)=>touch?caption('gK','左',k)+caption('gJ','右',j):
  caption('gJ','左键 / J',j)+caption('gK','右键 / K',k)
// A two-column odometer for the team's actual (median) bid. Other numbers
// stay still; a clock never fires an animation every frame.
const counter='<span class="rct-num" aria-hidden="true">'+[10,1].map(()=>'<i class="rct-col"><i class="rct-strip">'+
  Array.from({length:10},(_,i)=>'<span>'+i+'</span>').join('')+'</i></i>').join('')+'</span>'

const prices=()=>'<div id="gBids" role="group" aria-label="选择报价">'+
  Array.from({length:PURSE+1},(_,i)=>'<button type="button" data-act="offerPrice:'+i+'" aria-label="出价 '+i+' 文">'+i+'</button>').join('')+'</div>'

export class HUD{
  constructor(battle){this.b=battle}
  clear(){
    delete $('hud').dataset.gather;delete $('phase').dataset.gather
    delete $('mobile').dataset.gather
    this.nodes=null;this.last=0;this.sheet=false
  }
  phase(s,p){
    const {touchMode:touch,esc,portrait}=this.b
    const card=CARDS[s.mode],d=actionState(s,p),phase=$('phase')
    const root=$('hud')
    this.nodes=null
    phase.dataset.gather=s.mode
    root.dataset.gather=s.mode
    if(s.phase==='intro'){
      phase.innerHTML=`<section class="gBrief">
        <div class="gSeal">${picture(s.mode)}</div>
        <h1>${card.name}</h1><p>${card.rule}</p>
        <div class="gVerbs">${keys(esc(d.j),esc(d.k),touch)}</div>
        <b id="gBeat"></b></section>`
      this.last=4;return
    }
    if(s.phase==='recap'){
      const pair=card.type==='pair',team=card.type==='team'
      const text=p.verdict===0?'两队平手':team?p.verdict>0?'我方胜利':'对方胜利':p.verdict>0?pair?'搭档达标':'全员达标':'再接再厉'
      phase.innerHTML=`<section class="gRecap">
        ${s.mode==='album'?'<div class="csw-stage" id="gAlbum"></div>':''}
        <div><h2>${text}</h2><p>${esc(outcome(s,p))}</p>
        ${previous(s)?'<small>'+esc(previous(s))+'</small>':''}
        ${s.history.length?'<div class="gRecord">'+s.history.map(v=>'<i class="'+(v?'ok':'miss')+'">'+icon(v?'check':'x',17)+'</i>').join('')+'</div>':''}</div>
        </section>`
      return
    }
    phase.replaceChildren()
    root.innerHTML=`
      <div class="gTop">
        <button type="button" class="gSelf" data-act="scores" aria-label="查看本场排名">
          ${portrait(p.skin)}<span><b>${card.name}</b><small id="gRole"></small></span>
        </button>
        <div class="gClock">
          <div><span id="gGoal"></span><strong id="gClock"></strong><span id="gGoal2"></span></div>
          <p id="gLine"></p><i id="gTrack" hidden></i>
        </div>
        <button data-slot="button" data-variant="ghost" type="button" class="gPause" data-act="pause" aria-label="暂停，查看玩法">${icon('pause',20)}</button>
      </div>
      <div class="gBottom${touch?' touch':''}">
        <p id="gCue"></p>
        ${s.mode==='auction'?'<div class="gMedian"><span>队价</span>'+counter+'<span>文</span></div>':''}
        ${touch?'':'<div class="gVerbs"><em id="gMove"><kbd>WASD</kbd>移动</em>'+keys('','',false)+'</div>'}
      </div>
      ${s.mode==='auction'?prices():''}
      <div id="gRank" role="region" aria-label="本场积分" data-act="scores" hidden></div>`
    this.nodes={role:$('gRole'),goal:$('gGoal'),extra:$('gGoal2'),clock:$('gClock'),line:$('gLine'),track:$('gTrack'),tip:$('gCue'),move:$('gMove'),
      j:$('gJ'),k:$('gK'),rank:$('gRank'),bids:$('gBids'),digits:root.querySelectorAll('.rct-col')}
    this.last=0
  }
  touch(){
    const mobile=$('mobile')
    mobile.dataset.gather=this.b.state.mode
    mobile.innerHTML='<div id="joystick" data-pad="move"><span id="stick"></span></div>'+
      '<button type="button" data-slot="button" data-pad="dash" id="dashKey"><b></b></button>'+
      '<button type="button" data-slot="button" data-pad="fire" id="fireKey"><b></b></button>'
    if(this.nodes){this.nodes.j=$('fireKey');this.nodes.k=$('dashKey');this.nodes.move=$('joystick')}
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
    update(el.role,d.role)
    el.role.classList.toggle('guided',p.auto&&!p.bot)
    update(el.goal,team?'朱 '+s.scores[0]:d.goal)
    update(el.extra,team?s.scores[1]+' 青':s.parts>1&&!d.line.startsWith('第 ')?s.part+' / '+s.parts:'')
    el.goal.classList.toggle('red',team);el.extra.classList.toggle('blue',team)
    const time=Math.max(0,Math.ceil(d.clock-1e-6))
    update(el.clock,time)
    el.clock.classList.toggle('urgent',d.clock<=3)
    update(el.line,d.line)
    visible(el.track,d.bar!=null)
    if(d.bar!=null&&el.bar!==d.bar){
      el.bar=d.bar;el.track.style.transform='scaleX('+clamp(d.bar)+')'
    }
    update(el.tip,d.tip)
    el.tip.classList.toggle('warn',!!d.warn)
    visible(el.move,d.move)
    for(const [k,word,n] of [[el.j,d.j,1],[el.k,d.k,2]]){
      if(!k)continue
      update(k.lastElementChild,word)
      const muted=n===1?d.muteJ:d.muteK
      k.classList.toggle('inactive',!!muted)
      k.classList.toggle('ready',!muted&&d.ready===n)
    }
    if(el.digits.length){
      const value=middle(s,p.team).value
      const key=[s.part,s.field.bids[p.i],s.bank[p.team],!!s.field.sealed].join('/')
      if(el.bidKey!==key){
        el.bidKey=key
        el.bids.hidden=!!s.field.sealed
        Array.from(el.bids.children).forEach((button,i)=>{
          button.disabled=i>s.bank[p.team]
          button.setAttribute('aria-pressed',String(i===s.field.bids[p.i]))
        })
      }
      if(el.bid===value)return
      el.bid=value
      el.digits.forEach((digit,i)=>{
        digit.toggleAttribute('data-on',i>0||value>=10)
        digit.firstChild.style.transform='translateY(-'+(i?value%10:Math.floor(value/10))*10+'%)'
      })
    }
  }
}
