// Heads-up display, briefing, card draft and leaderboard of the party games.
import {meter} from '../play/signals.js'
import {classicEvent,classicSignal,instrument,drumMask} from './status.js'
import {MODES,CARDS} from '../sim.js'
import {heads} from '../art/heads.js'
import {CAST} from '../cast.js'
import {FESTIVAL,STEAL,actionsFor,distance,handTarget,REACH,canRibbon,guardedBag,expressRange,canSprint,canParry,jumpThreat,inspectReady,playSeconds} from './rules.js'
import {icon} from '../icons.js'
import {TEAM,TEAM_NAME} from './decals.js'
const $=id=>document.getElementById(id)
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const set=(e,s)=>{if(e&&e.textContent!==String(s))e.textContent=s}
const html=(e,s)=>{if(e&&e.raw!==s){e.raw=s;e.innerHTML=s}}
const face=(p,cls='')=>{const c=CAST[p.skin]||CAST[0];return `<i class="pFace ${cls}" data-cast="${c.id}" role="img" aria-label="${esc(c.name)}" style="--c:${c.coat};--t:${c.trim}"></i>`}
const svg=s=>`<svg viewBox="0 0 48 48" aria-hidden="true">${s}</svg>`
const R='#e2392b',D='#8e1712',G='#ffc850',O='#ff8a2a',W='#fff3dc',K='#3a1210'
const rocket=(x,y,a,s=1)=>`<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M-1 12v13" stroke="#b98a4a" stroke-width="2"/><rect x="-4" y="-8" width="8" height="20" rx="2" fill="${R}"/><path d="M-6-7 0-18 6-7z" fill="${G}"/><path d="M-4-2h8M-4 6h8" stroke="${G}" stroke-width="2"/></g>`
const PICTURE={
  turret:svg(`<rect x="8" y="20" width="26" height="20" rx="6" fill="${W}"/><path d="M8 25h26v6H8z" fill="${R}"/><circle cx="17" cy="35" r="1.8" fill="${K}"/><circle cx="26" cy="35" r="1.8" fill="${K}"/><path d="M19 37q2.500 2 5 0" stroke="${K}" stroke-width="1.500" fill="none"/><path d="m17 19 20-9 3 7-19 8z" fill="#58606a"/><path d="m35 10 4-2 4 9-4 2z" fill="${G}"/><circle cx="13" cy="41" r="4" fill="${D}"/><circle cx="29" cy="41" r="4" fill="${D}"/>`),
  barrage:svg(rocket(13,24,-24,.86)+rocket(35,24,24,.86)+rocket(24,20,0,1.05)),
  shield:svg(`<path d="M24 5c-3 0-4 3-4 4-7 2-9 9-9 16 0 6-2 9-4 11h34c-2-2-4-5-4-11 0-7-2-14-9-16 0-1-1-4-4-4z" fill="${G}"/><path d="M11 25h26M9 31h30" stroke="${D}" stroke-width="2"/><path d="M17 14q-3 5-2 9" stroke="${W}" stroke-width="2.500" fill="none"/><circle cx="24" cy="40" r="4" fill="${O}"/>`),
  charge:svg(`<path d="M24 2c4 5 9 4 12 9 6 0 8 6 7 12 4 6 0 11-3 15-3 6-9 6-16 7-7-1-13-1-16-7-4-4-6-10-3-15-1-7 2-11 7-12 4-4 8-4 12-9z" fill="${O}"/><path d="M24 8c4 3 13 6 13 17a13 13 0 0 1-26 0C11 14 20 11 24 8z" fill="${G}"/><circle cx="24" cy="26" r="11" fill="${D}"/><circle cx="24" cy="26" r="7.500" fill="none" stroke="${G}" stroke-width="2"/><path d="M24 15v22M13 26h22" stroke="${G}" stroke-width="2"/>`),
  rapid:svg(`<path d="M10 7q14 8 28 32" stroke="#c9a36a" stroke-width="2" fill="none"/>${[[13,9,-50],[20,15,-44],[27,23,-38],[33,32,-32]].map(([x,y,a],i)=>`<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-10" y="-3.500" width="9" height="7" rx="1.500" fill="${i%2?G:R}"/><rect x="1" y="-3.500" width="9" height="7" rx="1.500" fill="${i%2?R:G}"/></g>`).join('')}<path d="m40 36 2 4 4 1-4 2-1 4-3-3-4 1 2-4-2-4 4 1z" fill="${W}"/>`),
  boots:svg(`<path d="M15 8h13l1 14q9 2 12 8v6H12z" fill="${R}"/><path d="M14 7h15v6H14z" fill="${W}"/><path d="M11 35h31v4H11z" fill="${K}"/><path d="M3 42q8-4 14 0t14 0 14 0" stroke="${G}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M3 18h8M1 25h9M4 32h6" stroke="${O}" stroke-width="2.500" stroke-linecap="round"/>`),
  power:svg(`<path d="m24 2 5 7 9-2-1 9 8 4-6 7 4 8-9 1-1 9-9-3-8 5-3-9-9-1 3-9-5-7 8-4 0-9 8 1z" fill="${O}"/><path d="M14 20q0-3 3-3t3 2q1-3 4-3 2 0 3 3 1-2 3-2 3 0 3 3v3q3 0 3 4 0 9-10 10-11 0-12-9z" fill="#f3b98f"/><path d="M20 19v6m7-6v6m6-3v4M15 27h12q3 0 3 3" stroke="#9c5a3a" stroke-width="1.700" fill="none"/>`),
  bounce:svg(`<path d="M5 41h38" stroke="${D}" stroke-width="5"/><path d="M6 9 18 36 31 12l11 22" stroke="${G}" stroke-width="3" stroke-dasharray="5 3.500" fill="none"/><g transform="translate(30 13) rotate(24)">${'<rect x="-4" y="-7" width="8" height="15" rx="2" fill="'+R+'"/><path d="M-6-6 0-14 6-6z" fill="'+G+'"/>'}</g><path d="m14 31 4 6 5-5" stroke="${O}" stroke-width="3" fill="none"/>`),
  armor:svg(`<path d="M11 20 8 8l10 5h12l10-5-3 12q5 8 2 15-5 7-15 7T9 35q-3-7 2-15z" fill="#d79a52"/><path d="M16 29q8-6 16 0 2 8-8 9-10-1-8-9z" fill="${W}"/><path d="M12 17q5-3 9 1M36 17q-5-3-9 1" stroke="${K}" stroke-width="2" fill="none"/><path d="M14 23h6M28 23h6" stroke="${K}" stroke-width="3" stroke-linecap="round"/><path d="M21 29h6l-3 3z" fill="${K}"/><path d="M9 38h30v5H9z" fill="${R}"/><circle cx="24" cy="42" r="3" fill="${G}"/>`)
}
export const cardPicture=id=>PICTURE[id]||''
const GUARD='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 3 6q0 12 9 16 9-4 9-16z" fill="currentColor"/><path d="M12 6v12M7 10h10" stroke="#5a1410" stroke-width="2"/></svg>'
const RAID='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9q0 9 8 9 7 0 7-8l3-1-3-2q-1-4-4-3-3 1-3 5-3 2-8 0z" fill="currentColor"/><path d="m15 4 1-3 1 2 2-1-1 3M9 18l-1 4m5-4 1 4" stroke="currentColor" stroke-width="1.600" fill="none"/><circle cx="17" cy="7" r="1" fill="#5a1410"/></svg>'
const art=(s,i)=>s.mode==='zone'?i?RAID:GUARD:icon(FESTIVAL[s.mode].icons[i])
const CSS=`
${CAST.map(c=>`.pFace[data-cast="${c.id}"]{--portrait:url("data:image/png;base64,${heads[c.id]}")}`).join('')}
.pFace{display:inline-grid;place-items:center;width:1.9em;height:1.9em;border-radius:50%;flex:none;font-size:13px;background:var(--portrait) center/100% no-repeat,var(--c);image-rendering:pixelated;border:2px solid var(--t)}
.pTop{position:absolute;display:flex;justify-content:space-between}
.pMid{position:absolute;left:50%;transform:translateX(-50%)}
.pClock,.pTools{display:flex}
.pClock span{display:grid;place-items:center;align-self:stretch}
.pBar i{display:block;height:100%;transform-origin:left;background:var(--k)}
.pMoment{position:absolute;left:50%;top:calc(var(--roof) + var(--unit) + 9px);transform:translateX(-50%);padding:4px 10px;font:650 14px/1.32 system-ui,sans-serif;border-radius:10px;color:var(--amber);background:var(--panel);white-space:nowrap}
#hud[data-arena=boss] .pMoment{margin-top:10px}
.pAudio{position:absolute;clip-path:inset(50%);width:1px;height:1px;white-space:nowrap;overflow:hidden}
.pKeys{position:absolute;right:max(16px,env(safe-area-inset-right));display:flex;align-items:center}
.pKey i{display:grid;place-items:center}
.pKeys [hidden],#mobile button[hidden]{display:none}
#mobile button.aim{outline:3px solid #ffe276}
#mobile.rhythm #fireKey{right:auto;left:calc(var(--side) + 98px);width:69px;height:69px;bottom:calc(var(--bottom) + 15px)!important}
#mobile.rhythm #dashKey{right:var(--side);left:auto;width:90px;height:90px;bottom:var(--bottom)!important}
#mobile button.drum.cue{outline:3px solid #ffed93;outline-offset:2px}
#mobile button.drum:not(.cue){opacity:.72}
#mobile button.pressing{scale:.93;filter:brightness(1.35)}
.pVote{position:absolute;left:50%;top:calc(var(--roof) + var(--unit) + 16px);transform:translateX(-50%);width:min(95vw,545px);padding:9px;display:grid;gap:7px}
.pVote h3{margin:0;font-size:15px;text-align:center}
.pVote>div{display:grid;grid-template-columns:repeat(var(--columns,5),minmax(0,1fr));gap:6px}
.pVote button{display:grid;justify-items:center;align-content:center;gap:3px;padding:5px 2px;min-height:55px;font-size:13px;min-width:0;position:relative}
.pVote button b{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pVote button small{position:absolute;right:3px;top:4px;display:flex;gap:2px;flex-direction:column}
.pVote button small i{display:grid;place-items:center;background:#ffd383;color:#252020;font:750 10px/1 system-ui;width:13px;height:13px;border-radius:50%}
.pVote button small i[data-sample="2"]{background:#95caff}
.pVote.done{top:auto;bottom:max(35px,env(safe-area-inset-bottom));width:max-content;max-width:94vw;padding:8px 15px;pointer-events:none;display:flex;align-items:center;gap:9px}
.pVote.done b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pVote.done small{color:#ffd383;white-space:nowrap}
.pBoard{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(94vw,520px);max-height:92%;overflow:auto;padding:14px 16px;pointer-events:auto}
.pBoard h3{margin:0 0 8px;font-size:19px;text-align:center}
.pBoard button{position:absolute;top:3px;right:5px;width:40px;height:40px;color:#fff;background:transparent}
.pRow{display:grid;grid-template-columns:26px 30px minmax(0,1fr) auto 54px 60px;gap:8px;align-items:center;padding:4px 6px;border-radius:9px;font-size:14px;font-weight:650}
.pRow>b:last-child,.pRow>span:nth-last-child(2){text-align:right}
.pRow .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pRow .cs{display:flex;gap:2px;max-width:112px;flex-wrap:wrap}
.pRow .cs svg{width:19px;height:19px}
.pRow.head{color:#e8b98a;font-size:12px}
.pRow u{text-decoration:none}
#phase.intro{background:none;place-items:end center;padding-bottom:max(5vh,env(safe-area-inset-bottom))}
.pBrief{display:flex;align-items:center;gap:14px;padding:10px 18px;max-width:96vw}
.pBrief h1{margin:0}
.pBrief>svg{color:#ffd383}
.pBrief b{font:650 16px/1.2 system-ui;color:var(--role,#70ffdc)}
#phase.draft{background:linear-gradient(#14040a88,transparent 24%,transparent 45%,#14040ae0);backdrop-filter:none;display:block;padding:0}
.pDraft{position:absolute;inset:max(12px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));display:flex;flex-direction:column;justify-content:space-between;gap:12px}
.pDraft header{display:flex;justify-content:space-between;align-items:center;font:700 22px/1.2 system-ui}
.pDraft header b,.pDraft #count{color:white;background:#121922ed;border-radius:14px;padding:9px 14px}
.pDraft #count{font:750 24px/1.1 system-ui;color:#ffd383}
.pDeck{display:grid;grid-template-columns:repeat(3,minmax(0,224px));gap:12px;justify-content:center}
.pCard{position:relative;display:grid;justify-items:center;align-content:center;gap:6px;padding:12px 10px;border-radius:16px;white-space:normal;color:#281b19;background:#f9f6ee;border:none;transition:transform .16s}
.pCard svg{width:54px;height:54px}.pCard b{font-size:19px;line-height:1.1}.pCard em{font-style:normal;font-size:13px;line-height:1.4;font-weight:550;color:#51483e}
.pCard kbd{position:absolute;left:10px;top:10px;font:750 12px/1 monospace;color:#584743}
.pCard:hover,.pCard.on{transform:translateY(-5px)}
.pCard.on{background:#b2ffe3;box-shadow:inset 0 0 0 3px #70ffdc}
.pDeck.set .pCard:not(.on){opacity:.76}
@media(max-width:760px) and (orientation:portrait){
 .pBrief{padding:8px 14px;gap:10px}.pBrief b{font-size:14px}
 .pDeck{grid-template-columns:minmax(0,1fr);gap:8px;width:min(100%,400px);align-self:center}
 .pCard{grid-template-columns:54px minmax(0,1fr);justify-items:start;text-align:left;align-items:center;padding:8px 13px;gap:1px 12px;min-height:69px}
 .pCard svg{grid-row:1/3;width:50px;height:50px}.pCard b{font-size:17px}.pCard kbd{display:none}.pCard:hover,.pCard.on{transform:none}
 .pRow{grid-template-columns:18px 23px minmax(0,1fr) auto 37px 38px;gap:4px;font-size:12px;padding-inline:2px}
 .pRow .cs{max-width:47px}.pRow .cs svg{width:14px;height:14px}
}
@media(max-height:520px){
 .pVote{gap:4px;padding:6px 8px;width:min(70vw,515px)}
 .pVote button{min-height:44px;padding:3px 2px;font-size:12px;gap:1px}
 .pVote h3{font-size:13px}
 .pVote.done{bottom:10px}
 .pDraft header,.pDraft #count{font-size:18px}
 .pDeck{gap:8px}.pCard{padding:7px;gap:4px}.pCard b{font-size:16px}.pCard em{font-size:12px}.pCard svg{width:36px;height:36px}
 .pBoard{padding:8px 12px}.pBoard h3{font-size:16px;margin-bottom:3px}.pRow{padding:1px 6px;font-size:12px}.pRow .pFace{font-size:10px}
}
@media(prefers-reduced-motion:reduce){
 .pCard,.pCard.on,.pCard:hover,#mobile button.pressing{transition:none;transform:none;scale:1}
}
`
const by=(s,id)=>s.players.find(p=>p.id===id)
const fraction=(left,max)=>left>1e-6&&max?Math.min(1,left/max):0

// Both input schemes read the same action, target and recharge. A desktop
// cue only appears for a decision or an action already in progress.
export function controls(s,p,aim,feedback){
  const [a,b]=actionsFor(s,p)
  const first={name:a,cool:fraction(p.fireCd,p.fireMax)},second={name:b,cool:fraction(p.dashCd,p.dashMax)}
  const target=()=>handTarget(s,p,Math.cos(aim)||0,Math.sin(aim)||0)
  switch(s.mode){
    case 'loot':{
      if(expressRange(p,s.zones[0])){first.name='隔空存';first.ready=true}
      const q=target()
      second.ready=q?.bag&&!guardedBag(q)
      break
    }
    case 'bomb':{
      if(s.holder===p.id){
        const q=target()
        first.cool=fraction(s.passLock-s.t,.62)
        first.ready=q&&!(q.parry>0)
        if(canSprint(s,p)){second.cool=0;second.ready=true}
      }else{
        const h=by(s,s.holder)
        second.ready=h&&canParry(s,p)&&s.t>=s.passLock-.18&&distance(p,h)<=REACH.bomb
      }
      break
    }
    case 'ball':{
      const ball=s.ball,near=distance(p,ball)<REACH.ball
      if(ball.restartAt>s.t||s.t<ball.trapUntil&&ball.last!==p.id)break
      if(p.charge)first.name=near?'射门':'蓄力'
      first.ready=near&&p.charge>.65
      if(second.name==='抢断'&&p.cut>0)second.cool=fraction(p.cut,STEAL)
      second.ready=near&&!p.charge
      break
    }
    case 'boss':{
      second.ready=!!inspectReady(s,p)
      break
    }
    case 'zone':{
      const exists=s.squads.some(q=>q.owner===p.id)
      if(p.deployCd>0&&exists){
        if(first.name==='驻守')first.name='回防'
        if(second.name==='快攻')second.name='调兵'
      }
      const cool=!p.deployCd?0:exists?first.cool:fraction(p.deployCd,p.deployMax)
      first.ready=first.name==='抓贼'||first.name==='抢修'
      second.ready=second.name==='偷炮'
      first.cool=first.ready?0:cool
      second.cool=second.ready?0:cool
      break
    }
    case 'race':
      first.ready=canRibbon(s,p)
      if(p.wind>.05)first.name=first.ready?'甩带':'冲刺'
      second.ready=!!jumpThreat(s,p)
      break
    case 'rhythm':{
      const mask=drumMask(s,feedback),inside=distance(p,s.zones[0])<=s.zones[0].r
      for(const [i,key] of [first,second].entries()){
        key.cue=!!(mask&(1<<i))
        key.onBeat=key.cue&&inside&&Math.abs(s.beat.time)<=s.beat.perfect
        key.cool=0
      }
      break
    }
  }
  for(const key of [first,second]){
    if(s.voteTime||s.reveal||s.beat?.finished)key.name=''
    key.ready=!!(key.name&&key.ready&&!key.cool&&!(p.stun>0))
  }
  return [first,second]
}

export class Hud{
  constructor(){const e=this.style=document.createElement('style');e.textContent=CSS;document.head.append(e)}
  intro(s,p){
    const role=s.mode==='boss'&&s.players.length>=4?(s.spy===p.id?'内鬼':'好人'):s.teams?TEAM_NAME[p.team]:''
    const tint=s.teams?p.team?'#a6d3ff':'#ffa797':s.spy===p.id?'#ffa797':'#70ffdc'
    $('phase').innerHTML=`<section class="pBrief">${icon(s.mode,28)}<h1>${MODES[s.mode].name}</h1>${role?`<b style="--role:${tint}">${role}</b>`:''}<div class="n" id="count"></div></section>`
  }
  play(s,p,touch){
    const h=$('hud');h.classList.toggle('touch',touch);h.dataset.arena=s.mode
    const team=i=>s.teams?`<span id="${i?'pBlue':'pRed'}" class="${p.team===i?'mine':''}" role="img"></span>`:''
    const key=i=>`<div class="pKey" id="${i?'kDash':'kFire'}" hidden><i>${art(s,i)}</i><kbd>${i?'K':'J'}</kbd><span></span></div>`
    h.innerHTML=`<div class="pTop"><button class="pMe" data-act="scores" aria-label="排行榜" aria-controls="pBoard" aria-expanded="false">${face(p)}<b id="pScore"></b></button>
      <div class="pMid"><div class="pClock" id="pClock">${team(0)}<b id="timer" role="timer" aria-label="剩余秒数"></b>${team(1)}</div>${s.mode==='boss'?'<div class="pBar" id="pBar" role="meter" aria-label="年兽体力" aria-valuemin="0" aria-valuemax="100" hidden><i></i></div>':''}</div>
      <div class="pTools"><button id="pLens" data-act="lens" aria-label="切换视角" aria-keyshortcuts="V">${icon('full')}</button><button data-act="pause" aria-label="暂停">${icon('pause')}</button></div></div>
      <div class="pMoment" id="pMoment" role="status" hidden></div><div class="pAudio" id="pAudio" role="status" aria-atomic="true"></div>
      ${touch?'':`<div class="pKeys ${s.mode==='rhythm'?'drums':''}">${key(0)}${key(1)}</div>`}
      ${s.mode==='boss'?'<div class="pVote" id="pVote" hidden></div>':''}<div class="pBoard" id="pBoard" data-scroll role="region" aria-label="本场排名" data-act="scores" hidden><button data-act="scores" aria-label="关闭排行榜">${icon('x',20)}</button><div id="pRows"></div></div>`
    this.touch=touch;this.voteKey=null;this.feedback=this.notice=null;this.lastCue=''
  }
  pads(s,p){
    const [a,b]=actionsFor(s,p),cls=s.mode==='rhythm'?'drum':''
    $('mobile').classList.toggle('rhythm',s.mode==='rhythm')
    $('mobile').innerHTML=`<div id="joystick" data-pad="move" role="group" aria-label="移动"><span id="stick"></span></div><button data-pad="fire" class="${cls}" id="fireKey">${a}</button><button data-pad="dash" class="${cls}" id="dashKey">${b}</button>`
  }
  event(e,s,p){
    if(s.phase!=='play')return
    if(e.type==='judge'&&e.pid===p.id){
      if(e.beat!=null&&e.beat!==s.beat?.n&&e.text.startsWith('补'))return
      this.feedback={text:e.text,n:e.beat??s.beat?.n,end:(e.t??s.t)+.42}
    }
    const notice=classicEvent(s,p,e)
    if(notice)this.notice={...notice,end:(e.t??s.t)+.9}
  }
  tick(s,p,aim){
    const clock=$('pClock');if(!clock)return
    const sec=playSeconds(s),score=Math.round(p.score)
    let value=score+' 分'
    if(s.mode==='race'){
      const gap=q=>distance(q,s.zones[q.next-1])
      const rank=s.players.filter(q=>q.score>p.score||q.score===p.score&&gap(q)<gap(p)).length+1
      value='#'+rank
    }
    set($('pScore'),value);set($('timer'),sec)
    const me=$('pScore').parentElement
    if(me.value!==value){me.value=value;me.setAttribute('aria-label',value+'，排行榜')}
    clock.classList.toggle('hot',sec<=5)
    clock.hidden=!!s.reveal
    if(s.teams)for(const [i,id] of ['pRed','pBlue'].entries()){
      const team=$(id)
      if(team.textContent!==String(s.teams[i])){
        set(team,s.teams[i]);team.setAttribute('aria-label',TEAM_NAME[i]+s.teams[i]+(p.team===i?'，我方':''))
      }
    }
    if(s.mode==='boss'){
      meter($('pBar'),s.boss?s.boss.hp/s.boss.maxHp:null,s.boss?.hp/s.boss?.maxHp<.45?'#ff8064':'#ffd383')
      this.vote(s,p)
    }
    const cue=classicSignal(s,p)
    if(cue?.id!==this.lastCue){set($('pAudio'),cue?[cue.text,cue.time].filter(Boolean).join('，'):'');this.lastCue=cue?.id}
    const line=$('pMoment'),f=this.feedback
    const verdict=f&&s.t<f.end&&!f.text.startsWith('补')?f.text:''
    const text=verdict||instrument(s,p)||(this.notice?.end>s.t?this.notice.text:'')
    set(line,text);line.hidden=!text
    const slots=controls(s,p,aim,f)
    for(const [i,key] of slots.entries()){
      const el=$(this.touch?i?'dashKey':'fireKey':i?'kDash':'kFire')
      if(!el)continue
      const {name,cool,ready,cue,onBeat}=key
      el.hidden=!name||!this.touch&&!(cool||ready||cue||el.pressed)
      if(el.hidden)continue
      el.classList.toggle('intercept',ready)
      el.classList.toggle('cue',!!cue)
      el.classList.toggle('onBeat',!!onBeat)
      el.style.setProperty(this.touch?'--progress':'--cooldown',this.touch?Math.round(cool*360)+'deg':cool.toFixed(3))
      if(this.touch)set(el,name)
      else{
        el.setAttribute('aria-label',(i?'K ':'J ')+name)
        set(el.querySelector('span'),ready?name:'')
      }
    }
    if(!$('pBoard').hidden)this.fill(s,p)
  }
  vote(s,p){
    const el=$('pVote');el.hidden=!s.voteTime&&!s.reveal
    if(el.hidden)return
    if(s.reveal){
      if(this.voteKey==='done')return
      this.voteKey='done';el.classList.add('done')
      const spy=by(s,s.spy)
      if(!spy){el.hidden=true;return}
      const votes=s.players.filter(q=>q.vote===spy.id).length
      el.innerHTML=`<h3>${s.caught?'抓获':'逃脱'}</h3>${face(spy)}<b>${esc(spy.name)}</b><small>${votes} 票</small>`
      return
    }
    if(this.voteKey===null){
      const candidates=s.players.filter(q=>q.id!==p.id)
      const marks=q=>(s.samples||[]).map((group,i)=>group.includes(q.id)?`<i data-sample="${i+1}" role="img" aria-label="第 ${i+1} 次照妖">${i+1}</i>`:'').join('')
      el.innerHTML=`<h3>指认内鬼</h3><div style="--columns:${Math.min(5,candidates.length)}">${candidates.map(q=>`<button data-act="vote:${esc(q.id)}" aria-pressed="false">${face(q)}<b>${esc(q.name)}</b><small>${marks(q)}</small></button>`).join('')}</div>`
      this.voteKey=''
    }
    if((p.vote||'')===this.voteKey)return
    this.voteKey=p.vote||''
    // Keep keyboard focus and the pointer capture when the server confirms a vote.
    for(const button of el.querySelectorAll('button')){
      const chosen=button.dataset.act.slice(5)===p.vote
      button.classList.toggle('on',chosen);button.setAttribute('aria-pressed',String(chosen))
    }
  }
  draft(s,p,touch){
    const me=s.lastModeResult.find(r=>r.id===p.id)
    $('phase').innerHTML=`<section class="pDraft"><header><b>${me?`第 ${me.rank} 名　+${me.gain}`:MODES[s.mode].name}</b><div id="count"></div></header>
      <div class="pDeck" id="pDeck" role="group" aria-label="本轮选牌">${p.offers.map((id,i)=>`<button class="pCard" data-act="card:${i}" aria-pressed="false">${touch?'':`<kbd>${i+1}</kbd>`}${cardPicture(id)}<b>${CARDS[id].name}</b><em>${CARDS[id].desc}</em></button>`).join('')}</div></section>`
  }
  picked(i){
    const d=$('pDeck');if(!d||d.choice===i)return
    d.choice=i;d.classList.toggle('set',i>=0)
    for(const [k,e] of [...d.children].entries()){e.classList.toggle('on',k===i);e.setAttribute('aria-pressed',String(k===i))}
  }
  board(open,s,p){
    const b=$('pBoard');if(!b)return
    b.hidden=!open;$('pScore').parentElement.setAttribute('aria-expanded',String(open))
    if(open)this.fill(s,p)
  }
  fill(s,p){
    const sealed=s.mode==='boss'&&s.players.length>=4&&!s.reveal
    const rows=sealed?s.players:[...s.players].sort((a,b)=>b.points-a.points||b.score-a.score)
    const cards=q=>q.cards.map(id=>`<span role="img" aria-label="${CARDS[id].name}" title="${CARDS[id].name}　${CARDS[id].desc}">${cardPicture(id)}</span>`).join('')
    html($('pRows'),`<h3>排行榜 · ${s.relay?.turn||s.round} / ${s.relay?.total||s.total}</h3><div class="pRow head"><span></span><span></span><span>名字</span><span></span><span>本局</span><b>总分</b></div>${rows.map((q,i)=>`<div class="pRow ${q.id===p.id?'me':''}"><b>${sealed?'？':i+1}</b>${face(q)}<span class="nm">${s.teams?`<u style="color:${TEAM[q.team]}">● </u>`:''}${esc(q.name)}</span><span class="cs">${cards(q)}</span><span>${sealed&&q.id!==p.id?'？':Math.round(q.score)}</span><b>${q.points}</b></div>`).join('')}`)
  }
}
