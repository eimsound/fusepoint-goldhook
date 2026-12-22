import {attach} from '../launch.js'
import {ClassicBattle,classicGuide} from '../classic/battle.js'
import {FeastBattle,feastGuide} from '../feast/battle.js'
import {Battle,controlGuide} from '../duel.js'
import {village} from '../shell/village.js'
import {createGame,step,snapshot} from '../sim.js'
import {receiveInput,consumeInputs} from '../room.js'
import {PLAY} from '../catalog.js'
import {PROGRAM} from '../relay.js'
import {icon} from '../icons.js'

const $=id=>document.getElementById(id)
const query=new URLSearchParams(location.search)
const category=mode=>mode==='feast'?'feast':mode==='mine'||mode==='fuse'?'duel':'classic'

// Keep one controller per input scheme. Each renderer owns its GL state and
// canvas. The HUD and the input field stay mounted when a round changes.
export class PartyBattle{
  constructor(svc){
    this.svc=svc;this.controllers=new Map()
    this.ports=new Map()
    this.loop=t=>this.frame(t)
    addEventListener('keydown',e=>{
      if(!this.paused&&this.phase==='intermission'&&$('overlay').hidden&&!e.repeat&&/^Digit[123]$/.test(e.code))this.vote(+e.code[5]-1)
    })
    if(query.has('debug'))globalThis.relay=this
  }
  get person(){return this.state?.players.find(p=>p.id===this.me)}
  get scoresOpen(){return this.child?.scoresOpen}
  get touchMode(){return this.child?.touchMode}
  reset(){this.child?.reset();this.inputs={}}
  choose(i){this.child?.choose(i)}
  refresh(i){this.child?.refresh(i)}
  leaderboard(on){this.child?.leaderboard(on)}
  emote(i){this.child?.emote?.(i)}
  emotes(){this.child?.emotes?.()}
  pause(on){
    this.reset()
    if(!this.game)return
    this.paused=on
    if(this.child)this.child.paused=on
    this.svc.sound.scene(on?'silent':this.phase==='play'?'play':'lobby')
  }
  theme(kind){
    document.body.dataset.game=kind
    $('feastStyle').media=kind==='feast'?'all':'not all'
    if(kind!=='feast')this.svc.sound.theme('party')
  }
  retire(){
    this.child?.stop()
    this.child=null;this.turn=0;this.inputs={}
    this.theme('party')
    // The FPS and classic scene both draw labels on the shared 2D canvas.
    const c=$('field')
    c.width=c.width
    $('port').hidden=true
    for(const id of ['phase','hud','mobile']){$(id).hidden=true;$(id).replaceChildren()}
  }
  stop(){
    cancelAnimationFrame(this.raf);this.retire()
    this.game=this.state=null;this.phase='';this.paused=false
  }
  online(me,settings){
    this.stop();this.me=me;this.settings=settings;this.tick=0
  }
  practice(me,roster,settings){
    const one=query.get('mode')||query.get('act')
    if(PROGRAM.includes(one))settings={...settings,modes:['relay'],pool:[one]}
    this.online(me,settings)
    this.game=createGame(roster,settings)
    this.accept(structuredClone(snapshot(this.game,me)))
    this.last=performance.now();this.elapsed=0
    this.raf=requestAnimationFrame(this.loop)
  }
  frame(now){
    if(!this.game||this.phase==='result')return
    this.raf=requestAnimationFrame(this.loop)
    if(!this.paused)this.elapsed+=Math.min(.18,(now-this.last)/1000)
    this.last=now
    if(this.paused||this.elapsed<1/30)return
    while(this.elapsed>=1/30&&this.game.phase!=='result'){
      this.tick++;step(this.game,this.inputs,1/30);consumeInputs(this)
      this.elapsed-=1/30
    }
    this.accept(structuredClone(snapshot(this.game,this.me)))
  }
  submit(input){
    if(this.game)receiveInput(this,this.me,input)
    else this.svc.send(input)
  }
  open(s){
    const kind=category(s.mode)
    this.retire()
    this.theme(kind==='classic'?'party':s.mode)
    this.turn=s.relay?.turn||1
    let port=this.ports.get(kind)
    if(!port){
      port=this.ports.size?$('port').cloneNode(false):$('port')
      this.ports.set(kind,port)
    }
    if($('port')!==port)$('port').replaceWith(port)
    if(!this.controllers.has(kind)){
      const Controller={classic:ClassicBattle,feast:FeastBattle,duel:Battle}[kind]
      this.controllers.set(kind,new Controller({...this.svc,send:i=>this.submit(i)}))
    }
    this.child=this.controllers.get(kind)
    this.child.online(this.me,this.settings)
  }
  accept(s){
    const before=this.phase
    this.state=s;this.phase=s.phase
    if(s.phase==='result'||s.phase==='intermission'){
      if(before!==s.phase){
        this.retire();this.svc.onPhase(s)
        $('phase').className=s.phase;$('phase').hidden=false
        this.svc.sound.scene(s.phase==='result'?'result':'lobby')
        if(s.phase==='result'){this.svc.results(s);return}
        this.ballot(s)
      }
      if(s.phase==='intermission')this.tally(s)
      return
    }
    if(this.child==null||this.turn!==(s.relay?.turn||1))this.open(s)
    this.child.accept(s)
  }
  vote(i){
    const s=this.state
    if(this.paused||s?.phase!=='intermission'||!s.ballot.vote||!s.ballot.options[i])return
    this.submit({nextVote:i,turn:s.round})
  }
  ballot(s){
    const {portrait,esc,sound}=this.svc,{options,vote}=s.ballot
    sound.play('gong')
    const top=[...s.players].sort((a,b)=>b.points-a.points)
    const gain=p=>s.lastModeResult.find(r=>r.id===p.id).gain
    $('phase').innerHTML=`<section class="lanternBallot">
      <header><div><small>第 ${s.round} / ${s.total} 局　·　${PLAY[s.current].name}</small>
      <h1>${vote?'下一局玩什么？':'下一局已抽出'}</h1></div>
      <strong id="voteSecs"></strong><button class="round" data-act="pause" aria-label="暂停">${icon('pause')}</button></header>
      <div class="voteOptions">${options.map((id,i)=>`<button data-act="nextVote:${i}" ${vote?'':'disabled'}>
        <span>${icon(PLAY[id].icon,34)}</span><b>${PLAY[id].name}</b>
        <small>${PLAY[id].desc}</small><em></em></button>`).join('')}</div>
      <p>${vote?'点选即可投票，可改票。平票或无人投票时随机抽取。':'倒计时结束后自动出发'}</p>
      <div class="relayRank">${top.map(p=>`<div class="${p.id===this.me?'here':''}"><i>${top.findIndex(t=>t.points===p.points)+1}</i>${portrait(p.skin)}<b>${esc(p.name)}</b><em>+${gain(p)}</em><strong>${p.points} 分</strong></div>`).join('')}</div></section>`
  }
  tally(s){
    $('voteSecs').textContent=Math.ceil(s.left)
    $('phase').querySelectorAll('.voteOptions button').forEach((b,i)=>{
      const mine=s.myVote===i
      b.setAttribute('aria-pressed',String(mine))
      b.querySelector('em').textContent=s.ballot.vote?(mine?'已投 · ':'')+s.ballot.counts[i]+' 票':'即将开始'
    })
  }
}
const guide=(touch,mode)=>mode==='feast'?feastGuide(touch):category(mode)==='duel'?controlGuide(mode==='fuse',touch):classicGuide(touch)
attach({make:svc=>new PartyBattle(svc),controls:guide,backdrop:village})
