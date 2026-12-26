// One scoreboard and one priority signal. The world layer is reserved for
// targeting and player-initiated messages.
// Plain DOM above the canvas. Positions change by transform only.
import * as THREE from '../../../vendor/three.js'
import {icon} from '../../icons.js'
const $=id=>document.getElementById(id)
const el=(tag,cls,html='')=>{const e=document.createElement(tag);e.className=cls;e.innerHTML=html;return e}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
import {SignalRail,special} from '../../play/signals.js'
import {actSignal} from './signals.js'
export const PHRASES=[['过年好！','laugh'],['红包拿来','smug'],['吃了没？','smile'],['你等着！','angry'],['哈哈哈哈','laugh'],['我错了','sad']]
import {Ledger} from '../views/dance/ledger.js'
import {steps,response} from '../actions.js'
import {guidance} from './guidance.js'
import {SWEEP} from '../acts/dumpling.js'
import {NIAN} from '../acts/nian.js'
import {FINISH} from '../acts/rush.js'
import {MarketHud} from './market.js'
import {destination} from '../market-rules.js'
export class PlayHud{
  constructor(battle){this.b=battle;this.v=new THREE.Vector3();this.tags=new Map();this.marks=new Map()}
  open(s,p,act){
    this.close();const b=this.b,touch=b.touchMode
    this.steps=steps(s,p);this.keyNames=''
    this.act=s.actId;this.rank=0;this.sec=null;this.scores=[];this.progress={}
    $('hud').innerHTML=`<div class="matchBar"><button class="matchSide" data-act="scores" aria-label="排行榜">${b.portrait(p.skin)}<span class="rankBig"><b id="rank">1</b><i>名</i></span><span class="mine"><b id="personal">0</b><small>分</small></span></button>
      <div class="matchCenter"><strong id="timer"></strong><b id="hint"></b><i id="answerBar" hidden></i></div>
      <div class="matchTools"><button data-act="emotes" aria-label="喊话">${icon('emote')}</button><button data-act="pause" aria-label="暂停">${icon('pause')}</button></div></div>
      <div id="talk" hidden>${PHRASES.map(([t],i)=>`<button data-act="emote:${i}">${touch?'':`<kbd>${i+1}</kbd>`}${t}</button>`).join('')}</div>
      <div id="liveScores" hidden></div>${touch?'':`<div id="keys">${this.steps.map(([k,name,key])=>`<span data-key="${k}"><kbd>${key}</kbd>${name}</span>`).join('')}</div>`}`
    this.layer=el('div','world');$('hud').prepend(this.layer)
    this.rail=new SignalRail($('hud'))
    // data-act is reserved for clickable commands. A command on a parent
    // swallows all pointer presses on the joystick and action pads.
    $('hud').classList.toggle('touch',touch);$('hud').classList.remove('beast');$('hud').dataset.scene=s.actId
    this.answer='';this.nextAlert=0;this.answerBar=$('answerBar')
    this.nodes={timer:$('timer'),hint:$('hint'),rank:$('rank'),personal:$('personal')}
    this.keys=Object.fromEntries([...document.querySelectorAll('#keys [data-key],#mobile [data-pad]')].map(e=>[e.dataset.key||e.dataset.pad,e]))
    if(this.act==='market')this.market=new MarketHud(this)
    if(this.act==='dance')this.ledger=new Ledger($('hud'),b.portrait)
    if(!this.market){
      this.aimTip=el('div','actAim','<i></i>');this.aimTip.hidden=true;this.layer.append(this.aimTip)
    }
    if(s.actId==='rush'){
      this.route=el('div','rushProgress','<span></span><div><i></i></div><b></b>')
      this.layer.append(this.route)
    }
    this.resize()
  }
  resize(){
    this.w=innerWidth;this.h=innerHeight
  }
  close(){
    clearTimeout(this.talkT)
    for(const t of this.tags.values())clearTimeout(t.timer)
    for(const m of [this.tags,this.marks])m.clear()
    this.layer?.remove();this.layer=null
    this.keyGlow?.classList.remove('answerNow');this.keyGlow=null
    this.ledger=null
    this.market=this.route=this.cue=this.aimTip=this.rail=null
    delete $('hud').dataset.scene
    $('hud').classList.remove('sneak')
  }
  text(k,v){const e=this.nodes[k];v=String(v);if(e.textContent!==v){e.textContent=v;return true}}
  // Repeated emotes share one short response.
  bump(e,cls){
    if(e.classList.contains(cls))return
    e.classList.remove('up','down','hop');e.classList.add(cls)
    e.onanimationend=ev=>{if(ev.target===e)e.classList.remove(cls)}
  }

  update(s,p){
    if(!this.layer)return
    const sec=Math.ceil(s.left),n=this.nodes
    if(sec!==this.sec){
      this.sec=sec;this.text('timer',sec);n.timer.classList.toggle('urgent',sec<=15)
      if(sec===3){this.b.sound.play('count');this.b.buzz(12)}
    }
    const next=steps(s,p),sig=next.map(row=>row[1]).join()
    const [answer]=response(s,p)
    if(s.actId==='dance')$('hud').classList.toggle('sneak',s.act.step==='dark'||s.act.step==='vote')
    if(answer!==this.answer){
      this.answer=answer
      this.keyGlow?.classList.remove('answerNow')
      this.keyGlow=this.keys[answer]
      this.keyGlow?.classList.add('answerNow')
      this.answerBar.hidden=!answer||!!this.market
      if(answer&&s.t>=(this.nextAlert||0)){this.nextAlert=s.t+2;this.b.sound.play('alert');this.b.buzz(16)}
    }
    if(this.route){
      const done=s.act.done.includes(p.id),rank=s.players.filter(q=>q!==p&&(s.act.done.includes(q.id)||p.z>q.z)).length+1
      const label=done?'第 '+(1+s.act.done.indexOf(p.id))+' 个上车':'第 '+rank+' 名'
      const gap=done?'车顶':Math.ceil(clamp(FINISH+p.z,0,FINISH))+' 米'
      if(this.route.firstChild.textContent!==label)this.route.firstChild.textContent=label
      if(this.route.lastChild.textContent!==gap)this.route.lastChild.textContent=gap
      this.route.children[1].firstChild.style.transform='scaleX('+(done?1:clamp(-p.z/FINISH,0,1))+')'
    }
    if(!this.market){
      const c=this.cue=answer?null:guidance(s,p,this.b.view?.act?.course)
      const signal=actSignal(s,p,c)
      this.rail.paint(s.t,signal)
      const key=answer||c?.key
      // Put a timed counter in the signal, never over the character.
      const bar=signal?.ratio==null?c?.progress:null
      this.answerBar.hidden=bar==null
      if(bar!=null)this.answerBar.style.transform='scaleX('+clamp(bar,0,1)+')'
      const status=this.act==='dumpling'&&bar!=null?c.hint.split('，')[0]:
        this.act==='dance'&&s.act.step==='dark'&&s.act.mine?.note?s.act.mine.note:
        this.act==='nian'&&p.down?'灯笼鬼':this.act==='nian'&&p.id!==s.act.beast&&p.stack.length?'零件 ×'+p.stack.length:''
      this.text('hint',status);n.hint.hidden=!status
      for(const [k,e] of Object.entries(this.keys)){
        // Standing near a routine interaction does not make it an emergency.
        const signalKey=signal?.kind==='danger'&&key===k&&k!=='move'
        e.classList.toggle('prompt',!!signalKey)
      }
    }
    if(sig!==this.keyNames){
      this.keyNames=sig;this.steps=next
      for(const [k,name] of next){
        if(k==='move')continue
        const e=this.b.touchMode?document.getElementById(k+'Key'):this.keys[k]
        if(!e)continue
        this.keys[k]=e
        if(this.b.touchMode)e.textContent=name
        else if(e.lastChild)e.lastChild.textContent=name
      }
    }
    $('hud').classList.toggle('beast',this.act==='nian'&&s.act.beast===p.id)
    this.standings(s,p)
    for(const k of this.market?['dash','fire']:['dash','fire','jump']){
      const hidden=k==='fire'&&next[1][1]==='塞嘴'||this.act==='dance'&&(['dance','ready'].includes(s.act.step)||s.act.step==='dark'&&k==='fire')
      const fraction=k==='jump'?(s.act.beast===p.id?s.act.jump:0):p[k+'Cd']/(p[k+'Max']||1)
      const value=hidden?0:Math.round(Math.min(1,fraction||0)*360)
      if(this.progress[k]!==value){
        this.progress[k]=value
        if(this.b.touchMode)this.keys[k]?.style.setProperty('--progress',value+'deg')
        else this.keys[k]?.style.setProperty('--cooldown',value/360)
      }
    }
    this.ledger?.update(s,p.id)
    this.market?.update(s,p)
    this.beacons(s,p)
  }
  standings(s,p){
    // Snapshots may share mutable player objects. Remember the primitive scores.
    const short=this.h<480,prev=this.scores
    let changed=prev.length!==s.players.length||this.short!==short
    this.short=short;prev.length=s.players.length
    for(let i=0;i<s.players.length;i++){
      const q=s.players[i],r=prev[i]??(prev[i]={})
      if(r.id===q.id&&r.score===q.score&&r.points===q.points)continue
      r.id=q.id;r.score=q.score;r.points=q.points;changed=true
    }
    if(!changed)return
    this.text('personal',p.score??'？')
    const veiled=s.actId==='dance'&&s.phase==='play'&&s.act?.out?.guilty==null
    if(veiled){
      this.text('rank','？');this.rank=0;this.lead=null
      if(this.b.scoresOpen)this.b.board(true)
      return
    }
    const list=[...s.players].sort((a,b)=>b.score-a.score||b.points-a.points),rank=list.findIndex(q=>q.score===p.score)+1
    if(rank!==this.rank){this.text('rank',rank);this.rank=rank}
    this.lead=list[0].score>0?list[0].id:null
    if(this.b.scoresOpen)this.b.board(true)
  }
  event(e,s,p){
    if(!this.layer)return
    if(this.market&&e.type!=='emote'){this.market.event(e,s,p);return}
    if(e.type==='emote'){
      const [text,mood]=PHRASES[e.n]||PHRASES[0]
      if(!s.players.find(q=>q.id===e.pid)?.bot&&!(s.actId==='dance'&&s.act.step==='dark'))this.say(e.pid,text,1.6,true)
      this.b.view?.heroes.get(e.pid)?.react?.(mood,2)
    }
    if(e.type==='general'&&e.pid===p.id)this.rail.announce(s.t,special('general','三饺合体'))
    if(e.type==='board'&&e.pid===p.id)this.rail.announce(s.t,special('aboard','已上车'))
    if(e.type==='rage')this.rail.announce(s.t,special('rage','年兽暴怒'))
    if(e.type==='revive'&&e.who===p.id)this.rail.announce(s.t,special('revive','已获救'))
  }
  say(id,text,time,loud){
    const t=this.tag(id);clearTimeout(t.timer);t.bubble.textContent=text;t.bubble.hidden=false;this.bump(t.bubble,'hop');t.bubble.classList.toggle('loud',!!loud)
    t.timer=setTimeout(()=>t.bubble.hidden=true,time*1000)
  }
  tag(id){
    let t=this.tags.get(id)
    if(!t){t=el('div','tag','<div class="bubble" hidden></div><span></span>');t.bubble=t.firstChild;t.name=t.lastChild;t.label='';this.layer.append(t);this.tags.set(id,t)}
    return t
  }
  // World point to screen pixels. z above 1 means behind the camera.
  spot(x,y,z,cam){const v=this.v.set(x,y,z).project(cam);return [(v.x*.5+.5)*this.w,(-v.y*.5+.5)*this.h,v.z]}

  frame(s,dt,view){
    if(!this.layer||!view)return
    const cam=view.stage.camera,me=this.b.me;cam.updateMatrixWorld()
    if(this.w!==innerWidth||this.h!==innerHeight)this.resize()
    const self=this.market&&s.players.find(p=>p.id===me)
    if(this.aimTip)this.aim(s,view,cam)
    const focus=self&&(self.snatcher||s.players.find(q=>q.snatcher===me)?.id||self.canGrab)
    for(const p of s.players){
      const target=p.id===focus,t=this.tags.get(p.id)||(target?this.tag(p.id):null)
      if(!t)continue
      const at=view.heroes.get(p.id)?.at||p
      const [x,y,z]=this.spot(at.x,(at.y||0)+1.95*(p.size||1)+(p.stack?.length||0)*.3,at.z,cam)
      const visible=(target||!t.bubble.hidden)&&z<1&&x>30&&x<this.w-30&&y>90&&y<this.h-44&&!(this.act==='dance'&&s.act.step==='dark')
      if(t.shown!==visible){t.shown=visible;t.style.visibility=visible?'visible':'hidden'}
      if(!visible)continue
      t.name.hidden=!target
      if(target){
        t.name.textContent=p.name
        t.name.className=self.snatcher?'thief':'prey'
      }
      t.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`
    }
    for(const [id,t] of this.tags)if(!s.players.some(p=>p.id===id)){t.remove();this.tags.delete(id)}
    if(this.marks.size)this.point(cam)
  }
  // Acts can list beacons. The market home is worth pointing at whenever goods are carried.
  beacons(s,p){
    let list=this.cue?.marker?[this.cue.marker]:s.act?.beacons
    if(this.act==='market'&&p){
      const m=destination(s,p,this.b.level)
      if(m){
        const metres=Math.ceil(Math.hypot(m.x-p.x,m.z-p.z))
        if(Number.isFinite(metres))m.label+=' '+metres+' 米'
        list=[m]
      }
    }
    if(list?.length&&!this.market&&this.act!=='rush'&&Math.hypot(p.x-list[0].x,p.z-list[0].z)<3)list=null
    if(!list?.length&&!this.marks.size)return
    const seen=new Set()
    list?.forEach((m,i)=>{
      const key=m.key||m.icon+i;seen.add(key);let e=this.marks.get(key)
      if(!e){e=el('div','marker',`<i></i><span>${icon(m.icon||'star',20)}</span><b></b>`);this.marks.set(key,e);this.layer.append(e)
        if(m.color){e.dataset.goal=key;e.style.setProperty('--goal',m.color)}}
      e.targetPoint=m
      if(e.lastChild.textContent!==(m.label||''))e.lastChild.textContent=m.label||''
    })
    for(const [k,e] of this.marks)if(!seen.has(k)){e.remove();this.marks.delete(k)}
  }
  // Only project positions at display rate. Text changes belong to the snapshot.
  point(cam){
    const pad=this.market?56:46,top=this.market?Math.min(172,this.h*.32):Math.min(this.h*.31,this.act==='dumpling'||this.act==='nian'?161:100),foot=this.b.touchMode?Math.min(190,this.h*.32):96
    for(const e of this.marks.values()){
      const m=e.targetPoint
      let [x,y,z]=this.spot(m.x,m.y??1,m.z,cam);const cx=this.w/2,cy=this.h/2,out=z>1||x<pad||x>this.w-pad||y<top||y>this.h-foot
      if(out){
        let dx=x-cx,dy=y-cy;if(z>1){dx=-dx;dy=-dy;if(Math.abs(dy)<40)dy=80}
        const k=Math.min((cx-pad)/Math.max(1,Math.abs(dx)),(dy<0?cy-top:this.h-foot-cy)/Math.max(1,Math.abs(dy)));x=cx+dx*k;y=cy+dy*k;e.firstChild.style.transform=`rotate(${Math.atan2(dy,dx)}rad)`
      }
      e.classList.toggle('out',out);e.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`
    }
  }
  // Project one heading at the action's actual range. No identities or
  // aim assists are drawn on the dark dance floor.
  aim(s,view,cam){
    const p=this.b.person,a=s.act,h=view.heroes.get(p.id)?.at||p
    const g=this.b.facingAim??p.a
    const r=this.act==='dumpling'&&!p.dashCd?SWEEP:
      this.act==='nian'&&a.beast===p.id&&!a.move?NIAN.roarRange-.8:
      this.act==='dance'&&a.step==='vote'&&!p.dashCd?3:0
    this.aimTip.hidden=!r||p.tumble>0||a.over||a.win>=0
    if(this.aimTip.hidden)return
    const [x,y]=this.spot(h.x,h.y+.2,h.z,cam)
    const [tx,ty]=this.spot(h.x+r*Math.cos(g),h.y+.2,h.z+r*Math.sin(g),cam)
    this.aimTip.style.transform='translate('+tx.toFixed(1)+'px,'+ty.toFixed(1)+'px) rotate('+Math.atan2(ty-y,tx-x)+'rad)'
  }
  talk(open=$('talk')?.hidden){const t=$('talk');if(t){t.hidden=!open;clearTimeout(this.talkT);if(open)this.talkT=setTimeout(()=>{t.hidden=true},5000)}}
}
