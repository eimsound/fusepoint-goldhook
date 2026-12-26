import {attach} from '../launch.js'
import {exhibit} from '../gather/views/showcase.js'
import {PartyPhotos} from '../gather/photos.js'
import {GatheringBattle} from '../gather/battle.js'
import {gatherGuide} from '../gather/guide.js'
import {isGather,picture} from '../gather/cards.js'
import {ClassicBattle,classicGuide} from '../classic/battle.js'
import {FeastBattle,feastGuide} from '../feast/battle.js'
import {Battle,controlGuide} from '../duel.js'
import {village} from '../shell/village.js'
import {createGame} from '../sim.js'
import {receiveInput} from '../room.js'
import {practiceFrame,practiceState} from '../play/practice.js'
import {PLAY} from '../catalog.js'
import {icon} from '../icons.js'

const $=id=>document.getElementById(id)
const query=new URLSearchParams(location.search)
const category=mode=>isGather(mode)?'gather':mode==='feast'?'feast':mode==='mine'||mode==='fuse'?'duel':'classic'

// Keep one controller per input scheme. Each renderer owns its GL state and
// canvas. The HUD and the input field stay mounted when a round changes.
export class PartyBattle{
  constructor(svc){
    this.svc=svc;this.controllers=new Map()
    this.photos=new PartyPhotos()
    this.ports=new Map()
    this.loop=t=>this.frame(t)
    addEventListener('keydown',e=>{
      if(!this.paused&&this.phase==='intermission'&&$('overlay').hidden&&!e.repeat&&/^Digit[123]$/.test(e.code))this.vote(+e.code[5]-1)
    })
    if(query.has('debug'))globalThis.relay=this
  }
  exhibit({pool,order}){return pool?.length===1||order==='fixed'?exhibit(pool[0]):undefined}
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
    if(on)this.child?.frameMeter?.reset()
    this.paused=on
    if(this.child)this.child.paused=on
    this.svc.sound.scene(on?'silent':this.phase==='play'?'play':'lobby')
  }
  theme(kind){
    document.body.dataset.game=kind
    $('feastStyle').media=kind==='feast'?'all':'not all'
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
    cancelAnimationFrame(this.raf);this.retire();this.photos.reset()
    this.game=this.state=null;this.phase='';this.paused=false
  }
  online(me,settings){
    this.stop();this.me=me;this.settings=settings;this.tick=0
  }
  practice(me,roster,settings){
    this.online(me,settings)
    this.game=createGame(roster,settings)
    this.accept(practiceState(this))
    this.last=performance.now();this.elapsed=0
    this.raf=requestAnimationFrame(this.loop)
  }
  frame(now){
    if(!this.game||this.phase==='result')return
    this.raf=requestAnimationFrame(this.loop)
    const dt=Math.max(0,Math.min(.18,(now-this.last)/1000))
    this.last=now
    practiceFrame(this,dt,$('overlay').hidden,now)
  }
  submit(input){
    const command={...input,turn:this.state?.relay?.turn??this.turn}
    if(this.game)receiveInput(this,this.me,command)
    else this.svc.send(command)
  }
  open(s){
    const kind=category(s.mode)
    this.retire()
    this.theme(kind==='classic'||kind==='gather'?'party':s.mode)
    this.turn=s.relay?.turn||1
    let port=this.ports.get(kind)
    if(!port){
      port=this.ports.size?$('port').cloneNode(false):$('port')
      this.ports.set(kind,port)
    }
    if($('port')!==port)$('port').replaceWith(port)
    if(!this.controllers.has(kind)){
      const Controller={gather:GatheringBattle,classic:ClassicBattle,feast:FeastBattle,duel:Battle}[kind]
      const services={...this.svc,send:i=>this.submit(i)}
      if(kind==='gather')services.keepsakes=this.photos
      this.controllers.set(kind,new Controller(services))
    }
    this.child=this.controllers.get(kind)
    this.child.online(this.me,this.settings,!!this.game)
  }
  accept(s){
    const before=this.phase
    if(before==='result'&&s.phase!=='result')this.photos.reset()
    this.state=s;this.phase=s.phase
    if(s.phase==='result'||s.phase==='intermission'){
      if(before!==s.phase){
        this.retire();this.svc.onPhase(s)
        $('phase').className=s.phase;$('phase').hidden=false
        if(s.phase==='result'){this.svc.results(s);this.photos.mount($('phase'));return}
        this.svc.sound.scene('lobby')
        this.svc.sound.theme('party')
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
    this.tallyKey=''
    const {portrait,esc,sound}=this.svc,{options,vote}=s.ballot
    sound.play('gong')
    const top=[...s.players].sort((a,b)=>b.points-a.points)
    const gain=p=>s.lastModeResult.find(r=>r.id===p.id)?.gain||0
    const rank=p=>top.findIndex(t=>t.points===p.points)+1
    const me=top.find(p=>p.id===this.me)
    $('phase').innerHTML=`<section class="lanternBallot">
      <header><div><small>${s.round} / ${s.total}　${PLAY[s.current].name}</small>
      <h1>${vote?'投票选关':'下一关'}</h1></div>
      <strong id="voteSecs"></strong><button class="round" data-act="pause" aria-label="暂停">${icon('pause')}</button></header>
      <div class="voteOptions">${options.map((id,i)=>`<button data-act="nextVote:${i}" ${vote?'aria-keyshortcuts="'+(i+1)+'"':'disabled'}>
        <span>${picture(id)||icon(PLAY[id].icon,44)}</span><b>${PLAY[id].name}</b>
        ${vote?'<em></em>':''}</button>`).join('')}</div>
      <details class="voteStandings">
        <summary>${icon('medal',19)}${me?`第 ${rank(me)} 名 <em>+${gain(me)}</em><strong>${me.points} 分</strong>`:'排行榜'}</summary>
        <div class="relayRank">${top.map(p=>`<div class="${p===me?'here':''}"><i>${rank(p)}</i>${portrait(p.skin)}<b dir="auto" title="${esc(p.name)}">${esc(p.name)}</b><em>+${gain(p)}</em><strong>${p.points} 分</strong></div>`).join('')}</div>
      </details></section>`
  }
  tally(s){
    const key=Math.ceil(s.left)+'/'+s.myVote+'/'+s.ballot.counts.join(',')
    if(this.tallyKey===key)return
    this.tallyKey=key
    $('voteSecs').textContent=Math.ceil(s.left)
    if(!s.ballot.vote)return
    $('phase').querySelectorAll('.voteOptions button').forEach((b,i)=>{
      const mine=s.myVote===i
      b.setAttribute('aria-pressed',String(mine))
      b.querySelector('em').textContent=(mine?'✓ ':'')+s.ballot.counts[i]+' 票'
    })
  }
}
const guide=(touch,mode,s,p)=>isGather(mode)?gatherGuide(touch,mode,s,p):mode==='feast'?feastGuide(touch,mode,s,p):category(mode)==='duel'?controlGuide(mode==='fuse',touch):classicGuide(touch,mode,s,p)
attach({make:svc=>new PartyBattle(svc),controls:guide,backdrop:village})
