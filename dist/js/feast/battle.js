// Screens for 《开席！》 on top of the shared input loop: recipe draft, film poster,
// the running act (hud/play.js), the act tally and the banquet (hud/banquet.js).
import {BaseBattle} from '../play/base.js'
import {ACTS,createFeast,stepFeast,snapshotLocalFeast} from './index.js'
import {CARDS,FAMILIES,families} from './cards.js'
import {FeastView} from './view.js'
import {PlayHud} from './hud/play.js'
import {Banquet} from './hud/banquet.js'

import {dish,mark} from './hud/dishes.js'
import {art,POSTER} from './hud/posters.js'
const $=id=>document.getElementById(id)
const set=(id,s)=>{const e=$(id);if(e&&e.textContent!==String(s))e.textContent=s}
const TIERS=['','家常','拿手','绝活'],NUM=['','一','二','三','四','五']
import {steps} from './actions.js'
import {showPress} from '../play/press.js'
import {fixedInput,fieldGuide,ORIENT} from './controls.js'
import {marketGuide} from './market-rules.js'
export const feastGuide=(touch,mode,s,p)=>s?.actId==='market'?marketGuide(touch):s?steps(s,p).map(([,name,key])=>touch?name:key+name).join('　')+'。'+fieldGuide(s,p,touch)+(goalOf(s,p)||actOf(s.actId)?.line||''):touch?'左边走动，右侧按键随每幕切换':'WASD 移动，鼠标左右键随每幕切换动作，空格跳，数字键喊话'
// Shared body noises. Acts with their own instruments keep those to themselves.
const NOISE={slam:'slam',poke:'poke',dash:'dash',jump:'jump',land:'land',fire:'fire',pop:'pop',bonk:'bonk',boom:'boom',spill:'spill',clash:'clash',pick:'pick',score:'score',notice:'alert',emote:'pop'}
const EXTRA={
  rush:{goal:'cheer',kick:'bonk',boost:'dash',whack:'slam',boing:'jump',splash:'spill',flat:'slam',toss:'fire',board:'horn',lost:'aww',over:'horn'},
  dance:{dark:'gasp',lit:'gong',vote:'click',cannon:'cannon',truth:'gong',bump:'poke',splat:'land',cheer:'cheer'}
}
const OWN={market:['pick'],dumpling:['boom'],nian:['boom']}
const actOf=id=>ACTS.find(a=>a.id===id)||ACTS[0]
const goalOf=(s,p)=>{
  const poster=POSTER[s?.actId]
  if(!poster)return ''
  const beast=s.actId==='nian'&&s.act?.beast===p?.id
  return (beast&&poster.beast?poster.beast:poster.rule).join('，')
}

export class FeastBattle extends BaseBattle{
  constructor(svc){super(svc,{create:createFeast,step:stepFeast,snapshot:snapshotLocalFeast});this.play=new PlayHud(this)}
  practice(me,roster,settings){
    const act=new URLSearchParams(location.search).get('act')
    super.practice(me,roster,act?{...settings,acts:act.split(',')}:settings)
  }
  // Level ids restart with every match, so the next one must not match the old map.
  teardown(){
    this.facing=null;this.level=null;this.play.close();this.endBanquet();this.view?.clearLevel()
    this.drawKey='';this.sound.urgent(false)
  }
  endBanquet(){this.feast?.dispose();this.feast=null}
  toggleView(){if(this.view&&this.freeLook){this.view.first=!this.view.first;this.view.snap=true}}
  follows(){return this.freeLook&&!this.view?.first}
  reset(){
    super.reset()
    this.cursor=this.stepTap=this.facingAim=this.ballot=null;this.autoTap=false
  }
  bind(){
    super.bind()
    const field=$('battle')
    const live=()=>this.active&&!this.paused&&!this.freeLook&&this.phase==='play'&&$('overlay').hidden
    field.addEventListener('click',e=>{
      const button=e.target.closest('[data-act^="danceBallot:"]')
      if(!button||button.disabled||!live()||this.state.actId!=='dance'||this.state.act.step!=='vote')return
      const i=Number(button.dataset.act.split(':')[1])
      this.ballot={i,from:this.state.act.from};this.inputChanged=true
    })
    const dancing=()=>live()&&this.state?.actId==='dance'&&['ready','dance'].includes(this.state.act.step)
    const point=e=>{
      if(!live()||this.touchMode||e.pointerType&&e.pointerType!=='mouse'||e.target.closest('[data-act]'))return
      this.cursor={x:e.clientX,y:e.clientY}
    }
    for(const type of ['pointerdown','mousedown','pointermove'])field.addEventListener(type,point)
    // A quick flick can start and finish before the next 30 Hz sample.
    field.addEventListener('pointermove',()=>{
      if(dancing()&&Math.hypot(this.move.x,this.move.y)>=.5)this.stepTap=[this.move.x,this.move.y]
    })
    addEventListener('keydown',e=>{
      if(e.repeat||!live())return
      if(['KeyK','KeyJ','ShiftLeft','ShiftRight'].includes(e.code))this.autoTap=true
      if(!dancing())return
      const d={KeyW:[0,-1],KeyS:[0,1],KeyA:[-1,0],KeyD:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.code]
      if(d)this.stepTap=d
    })
  }
  input(){
    const k=super.input(),s=this.state,p=this.person
    if(!p||this.freeLook||s.phase!=='play')return k
    if(this.ballot&&s.actId==='dance'&&s.act.step==='vote'&&s.act.from===this.ballot.from)k.accuse=this.ballot.i
    if(this.stepTap&&s.actId==='dance'&&['ready','dance'].includes(s.act.step)&&Math.hypot(k.x,k.y)<.5)[k.x,k.y]=this.stepTap
    this.stepTap=null
    for(const key of ['fire','dash','jump'])showPress(this.play.keys?.[key],k[key])
    const manual=this.cursor&&!this.touchMode&&!this.autoTap&&!this.keys.has('KeyK')&&!this.keys.has('KeyJ')&&!this.pad.fire&&!this.pad.dash
    this.autoTap=false
    const cursor=manual&&this.view?.ground(this.cursor,p)
    fixedInput(s,p,k,cursor)
    this.facingAim=k.ax||k.ay?Math.atan2(k.ay,k.ax):s.actId==='dance'?null:p.a
    return k
  }
  spent(){super.spent();this.ballot=null}
  incoming(s){
    // A reconnect can miss the opening layout packet. Never attach the previous
    // act's map to the new one while waiting for its periodic refresh.
    if(s.levelId!==this.state?.levelId)this.level=null
    if(s.level)this.level=s.level
    else if(this.level&&s.phase!=='draft')s.level=this.level
  }
  // ---- talking
  emote(i){if(this.phase!=='play'||i<0||i>5)return;this.choice=i%3;this.reroll=i>2?0:-1;this.play.talk(false)}
  emotes(){this.play.talk()}
  // ---- what just happened
  event(e,s,p){
    const age=typeof e.at==='number'?Math.max(0,s.t-e.at):0
    if(age>.36)return
    if(this.view?.levelId===s.levelId&&this.view?.act)this.view.event(e,this.me,age)
    this.play.event(e,s,p)
    if(e.type==='notice')return
    const mine=e.pid===this.me,byMe=e.by===this.me,name=EXTRA[s.actId]?.[e.type]||!OWN[s.actId]?.includes(e.type)&&NOISE[e.type]
    if(name){
      const dx=e.x-p.x,dz=e.z-p.z,d=Math.hypot(dx,dz),near=mine||byMe||e.type==='notice',side=(-Math.sin(this.yaw)*dx+Math.cos(this.yaw)*dz)/(d||1)
      const quiet=!near&&['jump','land','pick','score','dash'].includes(e.type)
      if(!quiet)this.sound.play(name,near?{step:p.stack.length}:{pan:side*Math.min(1,d/7),far:Math.min(1,d/26)})
    }
    if(mine){if(e.type==='slam')this.buzz([45,30,70]);else if(e.type==='poke'||e.type==='bonk')this.buzz(28);else if(e.type==='pick')this.buzz(8);else if(e.type==='spill')this.buzz([15,20,15,20,15])}
    else if(byMe&&e.type==='slam')this.buzz(35)
  }
  build(s,p){
    const ph=$('phase');this.drawKey='';this.endBanquet();if(s.phase!=='play')this.play.close()
    if(s.phase==='intro'||s.phase==='play')this.sound.theme(s.actId)
    this.sound.urgent(false);this.sound.part(this.part='')
    // Retire first person when the next act owns the lens, including reconnects.
    if(s.phase==='intro'||s.phase==='play'){
      this.freeLook=s.actId==='market'
      if(!this.freeLook&&this.view)this.view.first=false
      if(this.facing!==s.levelId){this.facing=s.levelId;this.yaw=this.freeLook?p.a:ORIENT;this.camPitch=.42}
    }
    if(s.phase==='intro'){ph.innerHTML=this.poster(s);this.sound.play('start')}
    else if(s.phase==='tally'){ph.innerHTML=this.tally(s);this.count(s);this.sound.play('gong')}
    else if(s.phase==='play')this.queue=true
  }
  useTool(){
    if(this.state?.actId!=='market')return false
    this.deploy=1;this.inputChanged=true
    return true
  }
  pads(){
    super.pads()
    if(this.state.actId==='market')$('mobile').insertAdjacentHTML('beforeend','<button id="benchKey" data-pad="tool" hidden>拿板凳</button>')
    for(const [key,name] of steps(this.state,this.person))if(key!=='move')$(key+'Key').textContent=name
  }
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
    this.play.update(s,p)
  }
  // ---- recipes
  draft(s,p){
    const key=s.deal+':'+p.choice
    if(this.drawKey!==key){
      const again=this.drawKey.split(':')[0]===String(s.deal);this.drawKey=key
      const next=actOf(s.next),locked=p.choice>=0,have=families(p.cards),last=s.round>0&&p.points===Math.min(...s.players.map(q=>q.points))
      const pips=(fam,plus)=>`<i class="pips">${[0,1,2].map(i=>`<u class="${i<(have[fam]||0)?'on':i===(have[fam]||0)&&plus?'new':''}"></u>`).join('')}</i>`
      $('phase').innerHTML=`<section class="kitchen ${again?'still':''} ${locked?'locked':''}"><header><div><small>${s.relay?`第 ${s.relay.turn} / ${s.relay.total} 局`:`第${NUM[s.round+1]}幕`}　${next.name}</small><h1>${locked?'等亲戚们选好':'挑一张祖传秘方'}</h1></div>${last&&!locked?'<em class="lucky">垫底有福<br>四选一</em>':''}<div class="egg"><b id="count"></b></div></header>
        <div class="recipes ${p.offers.length>3?'four':''}">${p.offers.map((id,i)=>{const c=CARDS[id],n=have[c.fam]||0,full=n===2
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
    const act=actOf(s.actId),p=POSTER[act.id]||POSTER.market,me=s.players.find(q=>q.id===this.me)
    const keys=steps(s,me).map(([key,name,code])=>[this.touchMode?{move:'摇杆',fire:'主键',dash:'副键',jump:'跳键'}[key]:code,name])
    const goal=(act.id==='nian'&&s.act.beast===this.me&&p.beast?p.beast:p.rule)
    const twice=s.total>1&&s.round===s.total
    const mine=s.act.mine
    const hold=this.touchMode?'按住主键':'按住左键或 J '
    const identity=act.id==='dance'&&mine?(mine.role==='good'?
      '你是老实人。走到桌边，'+hold+'查一席。查中得 3 分，有机会缩小范围。':
      '你是偷吃鬼。到桌边'+hold+'夹菜。多夹一盘，脚印更清楚。'+(mine.mates.length?'同伙是'+mine.mates.map(id=>this.esc(s.players.find(q=>q.id===id)?.name||'')).join('、')+'。':'')):''
    this.beat=9
    return `<section class="premiere" style="--ink:${p.ink};--sheet:${p.paper}"><div class="sheet">${art(act.id)}<div class="tagline">${p.shout}</div><div class="title"><h1>${[...act.name].map((c,i)=>`<i style="--i:${i}">${c}</i>`).join('')}</h1></div></div>
      <div class="rules"><small>${s.relay?`第 ${s.relay.turn} / ${s.relay.total} 局`:`第${NUM[s.round]}幕`}${twice?' · 算两份':''}</small><p>${goal.map(c=>`<span>${c}</span>`).join('，')}</p><em class="tips">${identity||fieldGuide(s,me,this.touchMode)||act.line}</em><div class="ways">${keys.map(([k,t])=>`<span><kbd>${k}</kbd>${t}</span>`).join('')}</div></div></section><div class="clap"><b id="count"></b></div>`
  }
  // ---- after an act: scores first, then everybody slides to the new standing
  tally(s){
    const recap=s.act.recap?.map((text,i)=>'第 '+(i+1)+' 轮 · '+this.esc(text)).join('<br>')
    const act=actOf(s.actId),rows=s.lastModeResult.map(r=>({...r,p:s.players.find(q=>q.id===r.id)})).filter(r=>r.p),was=[...rows].sort((a,b)=>b.p.points-b.gain-(a.p.points-a.gain)),now=[...rows].sort((a,b)=>b.p.points-a.p.points),top=Math.max(10,now[0].p.points)

    this.rows=rows.map(r=>({...r,a:was.indexOf(r),b:now.indexOf(r)}))
    return `<section class="tallyCard"><header><small>第${NUM[s.round]}幕散场${s.total>1&&s.round===s.total?' · 算两份':''}</small><h1>${act.name}</h1></header>${recap?`<div class="center">${recap}</div>`:""}<div class="standings" style="--n:${rows.length}">${this.rows.map((r,i)=>`<div class="stand ${r.p.id===this.me?'self':''} ${r.rank===1?'first':''}" style="--y:${i};--was:${(r.p.points-r.gain)/top};--now:${r.p.points/top}"><strong>${i+1}</strong>${this.portrait(r.p.skin)}<b>${this.esc(r.p.name)}</b><span class="bar"><i></i><i class="more"></i></span><em class="got">${r.score} 分</em><em class="gain">+${r.gain}</em><em class="sum">${r.p.points-r.gain}</em><s class="${r.b<r.a?'up':r.b>r.a?'down':''}">${r.b<r.a?'▲'+(r.a-r.b):r.b>r.a?'▼'+(r.b-r.a):''}</s></div>`).join('')}</div>${s.round<s.total?'':'<footer>最后一幕打完了，准备开席</footer>'}</section>`
  }
  count(s){
    const card=$('phase').querySelector('.tallyCard'),rows=[...card.querySelectorAll('.stand')],live=()=>card.isConnected
    setTimeout(()=>{if(live()){card.classList.add('paid');this.sound.play('bank');rows.forEach((e,i)=>e.querySelector('.sum').textContent=this.rows[i].p.points)}},1700)
    setTimeout(()=>{if(!live())return;card.classList.add('moved');this.sound.play('card');rows.forEach((e,i)=>{const r=this.rows[i];e.style.setProperty('--y',r.b);e.querySelector('strong').textContent=r.b+1})},2900)
  }
  board(open){
    const el=$('liveScores');if(!el)return
    el.hidden=!open;if(!open)return
    const hide=this.state.actId==='dance'&&this.state.phase==='play'&&this.state.act?.out?.guilty==null
    const rows=hide?[...this.state.players]:[...this.state.players].sort((a,b)=>b.score-a.score||b.points-a.points)
    el.innerHTML='<div class="rankLine head"><i></i><b>排名</b><em>本幕</em><em>总分</em></div>'+rows.map((p,i)=>`<div class="rankLine ${p.id===this.me?'mine':''}"><i>${hide?'？':i+1}</i><b>${this.portrait(p.skin)}${this.esc(p.name)}</b><em>${hide&&p.id!==this.me?'？':p.score??'？'}</em><em>${p.points}</em></div>`).join('')
  }
  // ---- the last supper
  banquet(s,actions){this.play.close();this.sound.urgent(false);this.stagehand();this.endBanquet();this.glCanvas.hidden=false;this.feast=new Banquet(this,s,actions)}
  finale(dt){this.feast?.update(dt)}
  skip(){this.feast?.skip()}
  stagehand(){
    if(this.view&&this.want===this.prefs.quality)return
    this.want=this.prefs.quality
    const q=[new URLSearchParams(location.search).get('q'),this.want].find(t=>['high','medium','low'].includes(t))
    if(!this.view)this.view=new FeastView(this.glCanvas,q)
    else this.view.stage.configure(q)
    this.view.sound=this.sound
  }
  draw(s,dt){
    this.glCanvas.hidden=false
    // The cards cover the canvas, a quiet moment to set up the stage and take portraits.
    if(s.phase==='draft'){if(s.t>.8)this.stagehand();return}
    if(!s.level)return
    this.stagehand()
    this.view.stage.steady=this.prefs.steady!==false
    this.view.facingAim=this.facingAim
    this.view.render(s,this.me,dt,{yaw:this.yaw,pitch:this.camPitch,age:this.game||this.driven?this.elapsed:undefined})
    this.sound.idleVoice?.(s.phase==='play'?this.view.heroes.get(this.me):null)
    if(s.phase==='play')this.play.frame(s,dt,this.view)
  }
}
