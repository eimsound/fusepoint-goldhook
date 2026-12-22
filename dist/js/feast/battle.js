// Screens for 《开席！》 on top of the shared input loop: recipe draft, film poster,
// the running act (hud/play.js), the act tally and the banquet (hud/banquet.js).
import {BaseBattle} from '../play/base.js'
import {ACTS,createFeast,stepFeast,snapshotFeast,hintFor} from './index.js'
import {CARDS,FAMILIES,families} from './cards.js'
import {FeastView} from './view.js'
import {PlayHud} from './hud/play.js'
import {Banquet} from './hud/banquet.js'
import {Booth} from '../shell/booth.js'
import {dish,mark} from './hud/dishes.js'
import {art,POSTER} from './hud/posters.js'
import {icon} from '../icons.js'
const $=id=>document.getElementById(id)
const set=(id,s)=>{const e=$(id);if(e&&e.textContent!==String(s))e.textContent=s}
const TIERS=['','家常','拿手','绝活'],NUM=['','一','二','三','四','五']
export const feastGuide=touch=>touch?'左边拖着走，右边拖着看。冲撞、放炮、跳各一个键':'WASD 走　右键冲撞　左键放炮　空格跳　数字键喊话'
// Shared body noises. Acts with their own instruments keep those to themselves.
const NOISE={slam:'slam',poke:'poke',dash:'dash',jump:'jump',land:'land',fire:'fire',pop:'pop',bonk:'bonk',boom:'boom',spill:'spill',clash:'clash',pick:'pick',score:'score',notice:'alert',emote:'pop'}
const EXTRA={
  rush:{goal:'cheer',kick:'bonk',boost:'dash',whack:'slam',boing:'jump',splash:'spill',flat:'slam',toss:'fire',board:'horn',lost:'aww',over:'horn'},
  dance:{dark:'gasp',lit:'gong',vote:'click',cannon:'cannon',truth:'gong',bump:'poke',crunch:'rim',burp:'laugh',splat:'land',cheer:'cheer'}
}
const OWN={market:['pick'],dumpling:['boom'],nian:['boom']},LOOK=new Set(['market','dumpling','nian'])
// Ten phones share one room, so in the dance nothing may sound louder on the thief's own.
const HUSH={crunch:.35,burp:.2}
const actOf=id=>ACTS.find(a=>a.id===id)||ACTS[0]

export class FeastBattle extends BaseBattle{
  constructor(svc){super(svc,{create:createFeast,step:stepFeast,snapshot:snapshotFeast});this.play=new PlayHud(this)}
  practice(me,roster,settings){
    const act=new URLSearchParams(location.search).get('act')
    super.practice(me,roster,act?{...settings,acts:act.split(',')}:settings)
  }
<<<<<<< HEAD
  teardown(){this.play.close();this.endBanquet();this.view?.sweep();this.drawKey='';this.sound.urgent(false);this.play.taught=false;this.play.known.clear()}
  endBanquet(){this.feast?.dispose();this.feast=null}
=======
  // Level ids restart with every match, so the next one must not match the old map.
  teardown(){if(this.view){this.view.sweep();this.view.levelId=-1}this.drawKey=''}
>>>>>>> origin/cursor/new-year-party-d162
  toggleView(){if(this.view)this.view.first=!this.view.first}
  follows(){return LOOK.has(this.state?.actId)&&!this.view?.first}
  incoming(s){if(s.level)this.level=s.level;else if(s.levelId===this.state?.levelId)s.level=this.level}
  // ---- talking
  emote(i){if(this.phase!=='play'||i<0||i>5)return;this.choice=i%3;this.reroll=i>2?0:-1;this.play.talk(false)}
  emotes(){this.play.talk()}
  // ---- what just happened
  event(e,s,p){
    this.view?.event(e,this.me);this.play.event(e,s,p)
    const mine=e.pid===this.me,byMe=e.by===this.me,name=EXTRA[s.actId]?.[e.type]||!OWN[s.actId]?.includes(e.type)&&NOISE[e.type]
    if(name){
      const dx=e.x-p.x,dz=e.z-p.z,d=Math.hypot(dx,dz),near=mine||byMe||e.type==='notice',side=(-Math.sin(this.yaw)*dx+Math.cos(this.yaw)*dz)/(d||1)
      const quiet=!near&&['jump','land','pick','score','dash'].includes(e.type)
      if(s.actId==='dance'&&HUSH[e.type])this.sound.play(name,{far:HUSH[e.type]})
      else if(!quiet)this.sound.play(name,near?{step:p.stack.length}:{pan:side*Math.min(1,d/7),far:Math.min(1,d/26)})
    }
    if(mine){if(e.type==='slam')this.buzz([45,30,70]);else if(e.type==='poke'||e.type==='bonk')this.buzz(28);else if(e.type==='pick')this.buzz(8);else if(e.type==='spill')this.buzz([15,20,15,20,15])}
    else if(byMe&&e.type==='slam')this.buzz(35)
  }
  build(s,p){
<<<<<<< HEAD
    const ph=$('phase');this.drawKey='';this.endBanquet();if(s.phase!=='play')this.play.close()
    if(s.phase==='intro'||s.phase==='play')this.sound.theme(s.actId)
    this.sound.urgent(false);this.sound.part(this.part='')
    // Every act starts facing the way its spawn points look, so level.face needs no special case.
    if(s.phase==='intro'){this.yaw=p.a;this.camPitch=.42;ph.innerHTML=this.poster(s);this.sound.play('start')}
    else if(s.phase==='tally'){ph.innerHTML=this.tally(s);this.count(s);this.sound.play('gong')}
    else if(s.phase==='play')this.queue=true
=======
    const ph=$('phase'),act=ACTS.find(a=>a.id===(s.phase==='draft'?s.next:s.actId));this.drawKey=''
    // Start every act looking where the player faces, so both teams see their goal.
    if(s.phase==='intro'){this.yaw=p.a;this.camPitch=.42}
    if(s.phase==='intro')ph.innerHTML=`<div class="brief"><small>第 ${s.round} / ${s.total} 幕</small><b>${act.name}</b><p>${act.line}</p><em>${feastGuide(this.touchMode)}</em><i id="count"></i></div>`
    else if(s.phase==='tally')ph.innerHTML=`<div class="brief"><small>${act.name} · 本幕结算</small>${s.lastModeResult.slice(0,10).map(r=>{const q=s.players.find(v=>v.id===r.id);return `<span class="rankLine ${q.id===this.me?'mine':''}"><span>${r.rank}　${this.esc(q.name)}</span><b>${r.score}</b><b>+${r.gain}</b></span>`}).join('')}</div>`
    else if(s.phase==='play')$('hud').innerHTML=`<div class="matchBar"><button class="matchSide" data-act="scores"><span>第 ${s.round} / ${s.total} 幕 · ${act.name}</span><b id="personal"></b></button>
      <div class="matchCenter"><strong id="timer"></strong><b id="hint"></b></div>
      <div class="matchTools"><button data-act="scores" aria-label="排行榜">${icon('medal')}</button><button data-act="pause" aria-label="暂停">${icon('pause')}</button></div></div><div id="liveScores" hidden></div>`
>>>>>>> origin/cursor/new-year-party-d162
  }
  pads(){super.pads();$('dashKey').innerHTML=icon('dash',22)+'冲撞';$('fireKey').innerHTML=icon('fire',26)+'放炮';$('jumpKey').textContent='跳'}
  update(s,p){
    const sec=Math.ceil(s.left)
    if(s.phase==='draft')return this.draft(s,p)
    if(s.phase==='intro'){
      $('phase').firstChild.classList.toggle('leave',s.left<.6)
      const n=Math.min(3,sec);if(n!==this.beat){this.beat=n;if(s.left<=3&&n>0){set('count',n);$('count').parentNode.classList.add('go');const c=$('count');c.classList.remove('hop');void c.offsetWidth;c.classList.add('hop');this.sound.play('count')}}
      return
    }
    if(s.phase!=='play')return
    if(this.queue){this.queue=false;this.play.open(s,p,actOf(s.actId))}
    this.sound.urgent(sec<=15&&s.actId!=='dance')
    if(s.actId==='dance'&&s.act.step!==this.part){this.part=s.act.step;this.sound.part(this.part,s.act.loop);if(this.part==='tally'||this.part==='load')this.sound.play('roll')}
    if(s.act?.beat)this.sound.sync(s.t-s.act.beat.at,s.act.beat.bpm)
    this.play.update(s,p,hintFor(s,p))
  }
  // ---- recipes
  draft(s,p){
    const key=s.deal+':'+p.choice
    if(this.drawKey!==key){
      const again=this.drawKey.split(':')[0]===String(s.deal);this.drawKey=key
      const next=actOf(s.next),locked=p.choice>=0,have=families(p.cards),order=[...s.players].sort((a,b)=>b.points-a.points),last=s.round>0&&order.at(-1)===p
      const pips=(fam,plus)=>`<i class="pips">${[0,1,2].map(i=>`<u class="${i<(have[fam]||0)?'on':i===(have[fam]||0)&&plus?'new':''}"></u>`).join('')}</i>`
      $('phase').innerHTML=`<section class="kitchen ${again?'still':''} ${locked?'locked':''}"><header><div><small>第${NUM[s.round+1]}幕　${next.name}</small><h1>${locked?'等亲戚们选好':'挑一张祖传秘方'}</h1></div>${last&&!locked?'<em class="lucky">垫底有福<br>好菜先紧着你</em>':''}<div class="egg"><b id="count"></b></div></header>
        <div class="recipes">${p.offers.map((id,i)=>{const c=CARDS[id],n=have[c.fam]||0,full=n===2
          return `<button class="recipe fam-${c.fam} t${c.tier} ${p.choice===i?'picked':''}" style="--i:${i}" data-act="card:${i}" ${locked?'disabled':''}><span class="tier">${TIERS[c.tier]}</span><span class="pic">${dish(id)}</span><span class="what"><b>${c.name}</b><em>${c.desc}</em></span>
            <span class="trait ${full?'full':''}">${mark(c.fam)}<b>${FAMILIES[c.fam].name}</b>${pips(c.fam,true)}<small>${n>=3?'已经凑齐':full?'凑齐！'+FAMILIES[c.fam].desc.split('：')[1]:''}</small></span>${this.touchMode?'':`<kbd>${i+1}</kbd>`}${p.choice===i?'<span class="stamp">就它了</span>':''}</button>`}).join('')}</div>
        <footer><div class="shelf">${Object.entries(FAMILIES).map(([k,f])=>`<span class="fam-${k} ${have[k]>=3?'full':''}" title="${f.desc}">${mark(k)}<b>${f.name}</b>${pips(k)}</span>`).join('')}</div><div class="folk" id="folk"></div></footer></section>`
      if(!again)this.sound.play('card');else if(locked)this.sound.play('bank')
      this.folk=''
    }
    const sec=Math.ceil(s.left);if(sec!==this.sec){this.sec=sec;set('count',sec);const e=$('count').parentNode;e.style.setProperty('--turn',s.left/11);e.classList.toggle('urgent',sec<=4);if(sec<=4&&sec>0&&p.choice<0)this.sound.play('count')}
    const folk=s.players.map(q=>+(q.choice>=0)).join('');if(folk!==this.folk){this.folk=folk;$('folk').innerHTML=s.players.map(q=>`<span class="${q.choice>=0?'ready':''}">${this.portrait(q.skin)}</span>`).join('')}
  }
  // ---- film poster
  poster(s){
    const act=actOf(s.actId),p=POSTER[act.id]||POSTER.market,cast=s.players.filter(q=>q.id!==this.me).slice(0,innerWidth<innerHeight?3:4).map(q=>this.esc(q.name)).join('　')
    const keys=this.touchMode?[['左边拖','走'],['冲撞','撞飞人'],['放炮','打远的'],['跳','躲开']]:[['WASD','走'],['右键','冲撞'],['左键','放炮'],['空格','跳']]
    this.beat=9
    return `<section class="premiere" style="--ink:${p.ink};--sheet:${p.paper}"><div class="sheet">${art(act.id)}<div class="tagline">${p.shout}</div><div class="title"><h1>${[...act.name].map((c,i)=>`<i style="--i:${i}">${c}</i>`).join('')}</h1><p>领衔主演　<b>你</b>　${cast}</p><small>${p.crew}</small></div></div>
      <div class="rules"><small>第${NUM[s.round]}幕</small><p>${act.line.split(/(?<=[，。])/).map(c=>`<span>${c}</span>`).join('')}</p><div class="ways">${keys.map(([k,t])=>`<span><kbd>${k}</kbd>${t}</span>`).join('')}</div></div></section><div class="clap"><b id="count"></b></div>`
  }
  // ---- after an act: scores first, then everybody slides to the new standing
  tally(s){
    const act=actOf(s.actId),rows=s.lastModeResult.map(r=>({...r,p:s.players.find(q=>q.id===r.id)})).filter(r=>r.p),was=[...rows].sort((a,b)=>b.p.points-b.gain-(a.p.points-a.gain)),now=[...rows].sort((a,b)=>b.p.points-a.p.points),top=Math.max(10,now[0].p.points)
    const worst=[...rows].sort((a,b)=>a.score-b.score)[0],best=rows[0],joke=best.score===worst.score?'大家旗鼓相当，谁也别笑谁':`${this.esc(best.p.name)} 笑得最大声，${this.esc(worst.p.name)} 说地太滑`
    this.rows=rows.map(r=>({...r,a:was.indexOf(r),b:now.indexOf(r)}))
    return `<section class="tallyCard"><header><small>第${NUM[s.round]}幕散场</small><h1>${act.name}</h1><p>${joke}</p></header><div class="standings" style="--n:${rows.length}">${this.rows.map((r,i)=>`<div class="stand ${r.p.id===this.me?'self':''} ${r.rank===1?'first':''}" style="--y:${i};--was:${(r.p.points-r.gain)/top};--now:${r.p.points/top}"><strong>${i+1}</strong>${this.portrait(r.p.skin)}<b>${this.esc(r.p.name)}</b><span class="bar"><i></i><i class="more"></i></span><em class="got">${r.score} 分</em><em class="gain">+${r.gain}</em><em class="sum">${r.p.points-r.gain}</em><s class="${r.b<r.a?'up':r.b>r.a?'down':''}">${r.b<r.a?'▲'+(r.a-r.b):r.b>r.a?'▼'+(r.b-r.a):''}</s></div>`).join('')}</div>${s.round<s.total?'':'<footer>最后一幕打完了，准备开席</footer>'}</section>`
  }
  count(s){
    const card=$('phase').querySelector('.tallyCard'),rows=[...card.querySelectorAll('.stand')],live=()=>card.isConnected
    setTimeout(()=>{if(live()){card.classList.add('paid');this.sound.play('bank');rows.forEach((e,i)=>e.querySelector('.sum').textContent=this.rows[i].p.points)}},1700)
    setTimeout(()=>{if(!live())return;card.classList.add('moved');this.sound.play('card');rows.forEach((e,i)=>{const r=this.rows[i];e.style.setProperty('--y',r.b);e.querySelector('strong').textContent=r.b+1})},2900)
  }
  board(open){
    const el=$('liveScores');if(!el)return
    el.hidden=!open;if(!open)return
    el.innerHTML='<div class="rankLine head"><i></i><b>排名</b><em>本幕</em><em>总分</em></div>'+[...this.state.players].sort((a,b)=>b.score-a.score||b.points-a.points).map((p,i)=>`<div class="rankLine ${p.id===this.me?'mine':''}"><i>${i+1}</i><b>${this.portrait(p.skin)}${this.esc(p.name)}</b><em>${p.score}</em><em>${p.points}</em></div>`).join('')
  }
  // ---- the last supper
  banquet(s,actions){this.play.close();this.sound.urgent(false);this.stagehand();this.endBanquet();this.glCanvas.hidden=false;this.feast=new Banquet(this,s,actions)}
  finale(dt){this.feast?.update(dt)}
  skip(){this.feast?.skip()}
  stagehand(){
    if(this.view)return
    const q=new URLSearchParams(location.search).get('q')||({low:'low',high:'high'})[this.prefs.quality]
    this.view=new FeastView(this.glCanvas,q||undefined);this.view.sound=this.sound;this.booth=new Booth(this.view.stage)
  }
  draw(s,dt){
    this.glCanvas.hidden=false
    // The cards cover the canvas, a quiet moment to set up the stage and take portraits.
    if(s.phase==='draft'){if(s.t>.8){this.stagehand();this.booth.shoot()}return}
    this.stagehand()
    this.yaw=this.view.act?.yaw??this.yaw // an act seen from a fixed side keeps the pad aligned with the screen
<<<<<<< HEAD
    if(s.phase==='intro')this.booth.shoot()
=======
    this.view.sound=this.sound
>>>>>>> origin/cursor/new-year-party-d162
    this.view.render(s,this.me,dt,{yaw:this.yaw,pitch:this.camPitch})
    const turn=this.view.act?.takeYaw?.();if(turn!=null)this.yaw=turn
    if(s.phase==='play')this.play.frame(s,dt,this.view)
  }
}
