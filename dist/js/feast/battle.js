// HUD and screens for 《开席！》 on top of the shared input loop.
import {BaseBattle} from '../play/base.js'
import {ACTS,createFeast,stepFeast,snapshotFeast,hintFor} from './index.js'
import {CARDS,FAMILIES} from './cards.js'
import {FeastView} from './view.js'
import {icon} from '../icons.js'
const $=id=>document.getElementById(id)
const set=(id,s)=>{const e=$(id);if(e&&e.textContent!==String(s))e.textContent=s}
const TIERS=['','家常','拿手','绝活']
const SOUND={slam:'hit',poke:'hit',dash:'dash',pick:'pickup',score:'score',boom:'boom',spill:'steal',clash:'boom'}
export const feastGuide=touch=>touch?'左侧移动，右侧拖动转视角。开火、冲撞、跳各一个键。':'WASD 移动　左键开火　右键或 Shift 冲撞　空格跳　V 切换视角'
export class FeastBattle extends BaseBattle{
  constructor(svc){super(svc,{create:createFeast,step:stepFeast,snapshot:snapshotFeast})}
  practice(me,roster,settings){
    const act=new URLSearchParams(location.search).get('act')
    super.practice(me,roster,act?{...settings,acts:[act]}:settings)
  }
  // Level ids restart with every match, so the next one must not match the old map.
  teardown(){if(this.view){this.view.sweep();this.view.levelId=-1}this.drawKey=''}
  toggleView(){if(this.view)this.view.first=!this.view.first}
  incoming(s){if(s.level)this.level=s.level;else if(s.levelId===this.state?.levelId)s.level=this.level}
  event(e,s,p){
    this.view?.event(e,this.me)
    if(e.type==='notice'){this.onToast(e.text,1700);this.sound.play('alert')}
    else if(e.pid===this.me||e.by===this.me)this.sound.play(SOUND[e.type]||'click')
    else if(['slam','boom'].includes(e.type)&&Math.hypot(e.x-p.x,e.z-p.z)<12)this.sound.play(SOUND[e.type])
  }
  build(s,p){
    const ph=$('phase'),act=ACTS.find(a=>a.id===(s.phase==='draft'?s.next:s.actId));this.drawKey=''
    // Start every act looking where the player faces, so both teams see their goal.
    if(s.phase==='intro'){this.yaw=p.a;this.camPitch=.42}
    if(s.phase==='intro')ph.innerHTML=`<div class="brief"><small>第 ${s.round} / ${s.total} 幕</small><b>${act.name}</b><p>${act.line}</p><em>${feastGuide(this.touchMode)}</em><i id="count"></i></div>`
    else if(s.phase==='tally')ph.innerHTML=`<div class="brief"><small>${act.name} · 本幕结算</small>${s.lastModeResult.slice(0,10).map(r=>{const q=s.players.find(v=>v.id===r.id);return `<span class="rankLine ${q.id===this.me?'mine':''}"><span>${r.rank}　${this.esc(q.name)}</span><b>${r.score}</b><b>+${r.gain}</b></span>`}).join('')}</div>`
    else if(s.phase==='play')$('hud').innerHTML=`<div class="matchBar"><button class="matchSide" data-act="scores"><span>第 ${s.round} / ${s.total} 幕 · ${act.name}</span><b id="personal"></b></button>
      <div class="matchCenter"><strong id="timer"></strong><b id="hint"></b></div>
      <div class="matchTools"><button data-act="scores" aria-label="排行榜">${icon('medal')}</button><button data-act="pause" aria-label="暂停">${icon('pause')}</button></div></div><div id="liveScores" hidden></div>`
  }
  update(s,p){
    const sec=Math.ceil(s.left)
    if(s.phase==='draft'){this.draft(s,p);return}
    if(s.phase==='intro')set('count',Math.min(3,sec))
    if(s.phase!=='play')return
    if(sec!==this.sec&&sec<=5)this.sound.play('count');this.sec=sec
    set('timer',sec+'s');$('timer').classList.toggle('urgent',sec<=10)
    set('personal',p.score+' 分 · 第 '+(s.players.filter(q=>q.score>p.score).length+1)+' 名');set('hint',hintFor(s,p))
    if(this.touchMode)for(const k of ['dash','fire'])$(k+'Key')?.style.setProperty('--progress',Math.min(1,p[k+'Cd']/(p[k+'Max']||1))*360+'deg')
    if(this.scoresOpen)this.board(true)
  }
  draft(s,p){
    const key=s.deal+':'+p.choice
    if(this.drawKey!==key){
      this.drawKey=key;const next=ACTS.find(a=>a.id===s.next),locked=p.choice>=0
      $('phase').innerHTML=`<section class="draftShell"><header><div><small>下一幕　${next.name}</small><h1>${locked?'等亲戚们选好':'挑一张祖传秘方'}</h1></div><div class="draftTime"><b id="count"></b><span id="ready"></span></div></header>
        <div class="draftCards">${p.offers.map((id,i)=>{const c=CARDS[id];return `<article class="rune t${c.tier} ${p.choice===i?'picked':''}"><button class="rCard" data-act="card:${i}" ${locked?'disabled':''}><small>${TIERS[c.tier]} · ${FAMILIES[c.fam].name}</small><span class="rGem">${icon(c.icon,42)}</span><span class="rInfo"><b>${c.name}</b><em>${c.desc}</em></span><strong>${this.touchMode?'点按选择':'选择　[ '+(i+1)+' ]'}</strong></button></article>`}).join('')}</div>
        <footer>${next.line}${p.cards.length?'<br>已有　'+p.cards.map(c=>CARDS[c].name).join(' · '):''}</footer></section>`
    }
    set('count',Math.ceil(s.left));set('ready',s.players.filter(q=>q.choice>=0).length+' / '+s.players.length+' 已选')
  }
  board(open){
    const el=$('liveScores');if(!el)return
    el.hidden=!open;if(!open)return
    el.innerHTML='<span class="rankLine"><b>排名</b><b>本幕</b><b>总分</b></span>'+[...this.state.players].sort((a,b)=>b.score-a.score).map((p,i)=>`<span class="rankLine ${p.id===this.me?'mine':''}"><span>${i+1}　${this.esc(p.name)}</span><b>${p.score}</b><b>${p.points}</b></span>`).join('')
  }
  draw(s,dt){
    if(s.phase==='draft'){this.glCanvas.hidden=true;return}
    this.glCanvas.hidden=false
    this.view??=new FeastView(this.glCanvas,new URLSearchParams(location.search).get('q')||undefined)
    this.yaw=this.view.act?.yaw??this.yaw // an act seen from a fixed side keeps the pad aligned with the screen
    this.view.sound=this.sound
    this.view.render(s,this.me,dt,{yaw:this.yaw,pitch:this.camPitch})
  }
}
