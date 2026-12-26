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
import {aimedRoar} from '../acts/nian.js'
import {VOTE} from '../acts/dance.js'
import {FINISH} from '../acts/rush.js'
import {MarketHud} from './market.js'
import {destination} from '../market-rules.js'
const inputGlyph=key=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">${key==='jump'?
  '<rect x="1" y="6" width="22" height="12" rx="3"/><path d="M6 11v3h12v-3"/>':
  '<rect x="5" y="1.5" width="14" height="21" rx="7"/><path d="M5 10h14M12 2v8"/><path fill="currentColor" d="'+(key==='fire'?'M12 2a7 7 0 0 0-7 7v1h7z':'M12 2a7 7 0 0 1 7 7v1h-7z')+'"/>'}</svg>`
const canHoldSeat=m=>m?.zone>=0&&!m.release&&m.watch<0&&m.bites<2&&(!m.bites||m.zone===m.seat)
export function contextualKey(s,p,k){
  const a=s.act
  if(s.actId==='dance'&&a.step==='dark'){
    const m=a.mine
    return k==='fire'&&canHoldSeat(m)||k==='jump'&&!!m?.oil
  }
  if(s.actId==='market')return k==='fire'&&!!p.bench&&!p.heave
  if(s.actId==='dumpling')return k==='fire'&&!!p.voucher&&!p.full&&!p.fireCd
  return false
}
export function racePosition(s,p){
  const place=s.act.done.indexOf(p.id)
  if(place>=0)return {rank:place+1,label:'已上车',progress:1}
  const rank=1+s.players.filter(q=>q.id!==p.id&&(s.act.done.includes(q.id)||q.z<p.z)).length
  return {rank,label:Math.ceil(clamp(FINISH+p.z,0,FINISH))+' 米',progress:clamp(-p.z/FINISH,0,1)}
}
export function phaseClock(s){
  if(s.actId==='dance'&&['dark','lit','vote'].includes(s.act.step))return Math.max(0,Math.ceil(s.act.until-s.t-1e-6))
  return Math.ceil(s.left)
}
export function liveActions(s,p,bearing){
  const rows=steps(s,p),a=s.act
  if(s.actId==='nian'&&a.beast===p.id&&a.move!=='perch'){
    const roar=a.move==='inhale'||a.move==='roar'||a.move!=='spit'&&aimedRoar(s,p,bearing??p.a)
    rows[1][1]=roar?'怒吼':'喷火'
  }
  if(s.actId==='dance'&&a.step==='dark'&&canHoldSeat(a.mine))rows[1][1]='按住'+rows[1][1]
  return rows
}
export class PlayHud{
  constructor(battle){this.b=battle;this.v=new THREE.Vector3();this.tags=new Map();this.marks=new Map()}
  open(s,p){
    this.close();const b=this.b,touch=b.touchMode
    this.steps=liveActions(s,p);this.keyNames='';this.veiled=null
    this.act=s.actId;this.rank=0;this.sec=null;this.scores=[];this.progress={}
    $('hud').innerHTML=`<div class="matchBar"><button class="matchSide" data-act="scores" aria-label="排行榜" aria-expanded="false" aria-controls="liveScores">${b.portrait(p.skin)}<span class="rankBig"><b id="rank">1</b><i>名</i></span><span class="mine"><b id="personal">0</b><small>分</small></span></button>
      <div class="matchCenter"><strong id="timer" role="timer" aria-label="剩余秒数"></strong><b id="hint" hidden></b><i id="answerBar" hidden></i></div>
      <div class="matchTools"><button data-act="emotes" aria-label="喊话" aria-controls="talk" aria-expanded="false">${icon('emote')}</button><button data-act="pause" aria-label="暂停">${icon('pause')}</button></div></div>
      <div id="talk" hidden>${PHRASES.map(([t],i)=>`<button data-act="emote:${i}">${touch?'':`<kbd>${i+1}</kbd>`}${t}</button>`).join('')}</div>
      <div id="liveScores" data-scroll data-act="scores" role="region" aria-label="本场排名" hidden></div>${touch?'':`<div id="keys">${this.steps.slice(1).map(([k])=>`<span data-key="${k}" role="img">${inputGlyph(k)}<em></em></span>`).join('')}</div>`}`
    this.layer=el('div','world');$('hud').prepend(this.layer)
    this.rail=new SignalRail($('hud'))
    this.rail.parts[1].setAttribute('role','status')
    // data-act is reserved for clickable commands. A command on a parent
    // swallows all pointer presses on the joystick and action pads.
    $('hud').classList.toggle('touch',touch);$('hud').classList.remove('beast');$('hud').dataset.scene=s.actId
    this.answer='';this.nextAlert=0;this.answerBar=$('answerBar')
    this.nodes={timer:$('timer'),hint:$('hint'),rank:$('rank'),personal:$('personal'),side:$('hud').querySelector('.matchSide')}
    this.keys=Object.fromEntries([...document.querySelectorAll(touch?'#mobile [data-pad]':'#keys [data-key]')].map(e=>[e.dataset.key||e.dataset.pad,e]))
    if(this.act==='market')this.market=new MarketHud(this)
    if(this.act==='dance'){
      this.role=el('small','personalRole')
      this.nodes.side.append(this.role)
      this.ledger=new Ledger($('hud'),b.portrait)
      this.aimTip=el('div','actAim','<i></i>');this.aimTip.hidden=true;this.layer.append(this.aimTip)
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
    this.ledger=this.role=null
    this.market=this.cue=this.aimTip=this.rail=null
    delete $('hud').dataset.scene;delete $('hud').dataset.step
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
    const sec=phaseClock(s),n=this.nodes,a=s.act
    if(sec!==this.sec){
      this.sec=sec;this.text('timer',sec);n.timer.classList.toggle('urgent',sec<=(this.act==='dance'?3:15))
      if(sec===3&&Math.ceil(s.left)===3){this.b.sound.play('count');this.b.buzz(12)}
    }
    const next=liveActions(s,p,this.b.facingAim),sig=next.map(row=>row[1]).join()
    const [answer]=response(s,p)
    if(this.act==='dance'&&$('hud').dataset.step!==a.step){
      $('hud').dataset.step=a.step
      this.role.textContent=a.mine?.role==='thief'?'偷吃鬼':a.mine?.role==='good'?'老实人':''
      n.timer.setAttribute('aria-label',({dark:'熄灯',lit:'查席',vote:'投票'})[a.step]?.concat('剩余秒数')||'剩余秒数')
      $('hud').classList.toggle('sneak',a.step==='dark'||a.step==='vote')
    }
    if(answer!==this.answer){
      this.answer=answer
      this.keyGlow?.classList.remove('answerNow')
      this.keyGlow=this.keys[answer]
      this.keyGlow?.classList.add('answerNow')
      if(answer&&s.t>=(this.nextAlert||0)){this.nextAlert=s.t+2;this.b.sound.play('alert');this.b.buzz(16)}
    }
    if(!this.market){
      const c=this.cue=answer?null:guidance(s,p,this.b.view?.act?.course)
      const signal=actSignal(s,p,c)
      this.rail.paint(s.t,signal)
      let bar=null,status=''
      if(this.act==='rush'){
        const route=racePosition(s,p)
        this.text('rank',route.rank);status=route.label
        if(route.progress<1)bar=route.progress
      }else if(this.act==='dance'){
        if(a.step==='dark')status=a.mine?.note||(a.mine?.bonus&&!a.mine.packets?'红包 ×2':'')
        else if(a.step==='dance'&&a.mine?.res){
          const beats=[...a.mine.res].filter(q=>q!=='0').length
          status=beats>=3?'红包 ×2':''
        }
      }else if(c?.progress!=null){
        bar=c.progress;status=c.hint
      }else if(this.act==='nian'){
        status=p.down?'灯笼鬼':p.id!==a.beast&&p.stack.length?'零件 ×'+p.stack.length:''
      }
      this.answerBar.hidden=bar==null
      if(bar!=null)this.answerBar.style.transform='scaleX('+clamp(bar,0,1)+')'
      this.text('hint',status);n.hint.hidden=!status
      for(const [k,e] of Object.entries(this.keys)){
        const prompt=!answer&&k!=='move'&&c?.key===k&&(
          signal?.kind==='danger'||signal?.id==='glide'||signal?.id==='fuse'||
          this.act==='nian'&&c.hint==='投料'&&!p.fireCd||this.act==='dumpling'&&c.hint==='砸锅'&&!p.dashCd)
        e.classList.toggle('prompt',!!prompt)
      }
    }
    if(sig!==this.keyNames){
      this.keyNames=sig;this.steps=next
      for(const [k,name,code] of next){
        if(k==='move')continue
        const e=this.b.touchMode?document.getElementById(k+'Key'):this.keys[k]
        if(!e)continue
        this.keys[k]=e
        e.hidden=!name
        if(this.b.touchMode)e.textContent=name
        else{e.lastChild.textContent=name;e.setAttribute('aria-label',code+' '+name)}
      }
    }
    if(!this.b.touchMode){
      for(const [k,e] of Object.entries(this.keys))e.classList.toggle('situational',contextualKey(s,p,k))
    }
    const beast=this.act==='nian'&&a.beast===p.id
    $('hud').classList.toggle('beast',beast)
    this.standings(s,p)
    for(const k of this.market?['dash','fire']:['dash','fire','jump']){
      const hidden=k==='fire'&&next[1][1]==='塞嘴'||this.act==='dance'&&(['dance','ready'].includes(s.act.step)||s.act.step==='dark'&&k==='fire')
      const fraction=k==='jump'?(beast?a.jump:0):beast&&k==='dash'&&p.dashCd<=.045?0:p[k+'Cd']/(p[k+'Max']||1)
      const value=hidden?0:Math.round(Math.min(1,fraction||0)*360)
      if(this.progress[k]!==value){
        this.progress[k]=value
        if(this.b.touchMode)this.keys[k]?.style.setProperty('--progress',value+'deg')
        else{
          this.keys[k]?.style.setProperty('--cooldown',value/360)
          this.keys[k]?.classList.toggle('cooling',value>0)
        }
      }
    }
    this.ledger?.update(s,p.id)
    this.market?.update(s,p)
    this.beacons(s,p)
  }
  standings(s,p){
    // Snapshots may share mutable player objects. Remember the primitive scores.
    const short=this.h<480,prev=this.scores
    const veiled=s.actId==='dance'&&s.phase==='play'&&s.act?.out?.guilty==null
    let changed=prev.length!==s.players.length||this.short!==short||this.veiled!==veiled
    this.veiled=veiled
    this.short=short;prev.length=s.players.length
    for(let i=0;i<s.players.length;i++){
      const q=s.players[i],r=prev[i]??(prev[i]={})
      if(r.id===q.id&&r.score===q.score&&r.points===q.points)continue
      r.id=q.id;r.score=q.score;r.points=q.points;changed=true
    }
    if(!changed)return
    this.text('personal',p.score??'？')
    this.nodes.side?.setAttribute('aria-label','排行榜，我的得分 '+(p.score??'未知')+(this.role?.textContent?'，'+this.role.textContent:''))
    if(veiled){
      this.text('rank','？');this.rank=0;this.lead=null
      if(this.b.scoresOpen)this.b.board(true)
      return
    }
    const list=[...s.players].sort((a,b)=>b.score-a.score||b.points-a.points),rank=list.findIndex(q=>q.score===p.score)+1
    if(rank!==this.rank){if(this.act!=='rush')this.text('rank',rank);this.rank=rank}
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
    if(e.type==='clang'&&e.pid===p.id&&e.blocked)this.rail.announce(s.t,special('blocked',e.blocked==='far'?'太远':'被挡住了'))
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
    // The course already paints turns and landing points on the ground.
    if(list?.length&&this.act==='rush')list=[{...list[0],edge:true}]
    if(list?.length&&!this.market&&this.act!=='rush'&&Math.hypot(p.x-list[0].x,p.z-list[0].z)<3)list=null
    if(!list?.length&&!this.marks.size)return
    const seen=new Set()
    list?.forEach((m,i)=>{
      const key=m.key==='objective'?m.label:m.key||m.icon+i;seen.add(key);let e=this.marks.get(key)
      if(!e){e=el('div','marker',`<i></i><span>${icon(m.icon||'star',20)}</span><b></b>`);this.marks.set(key,e);this.layer.append(e)
        if(m.color){e.dataset.goal=key;e.style.setProperty('--goal',m.color)}}
      e.targetPoint=m
      if(e.lastChild.textContent!==(m.label||''))e.lastChild.textContent=m.label||''
    })
    for(const [k,e] of this.marks)if(!seen.has(k)){e.remove();this.marks.delete(k)}
  }
  // Only project positions at display rate. Text changes belong to the snapshot.
  point(cam){
    const wide=this.h<=520,pad=this.market?58:44
    const top=Math.min(this.h*.34,this.act==='dumpling'||this.act==='nian'?(wide?122:166):wide?90:120)
    const foot=this.b.touchMode?Math.min(216,this.h*.38):96
    for(const e of this.marks.values()){
      const m=e.targetPoint
      let [x,y,z]=this.spot(m.x,m.y??1,m.z,cam)
      if(!Number.isFinite(x+y+z)){e.hidden=true;continue}
      const cx=this.w/2,cy=this.h/2,out=z>1||x<pad||x>this.w-pad||y<top||y>this.h-foot
      e.hidden=!!m.edge&&z<=1&&x>12&&x<this.w-12&&y>12&&y<this.h-12
      if(e.hidden)continue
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
    const r=a.step==='vote'&&!p.dashCd?VOTE.reach:0
    this.aimTip.hidden=!r||p.tumble>0||a.over||a.win>=0
    if(this.aimTip.hidden)return
    const [x,y]=this.spot(h.x,h.y+.2,h.z,cam)
    const [tx,ty]=this.spot(h.x+r*Math.cos(g),h.y+.2,h.z+r*Math.sin(g),cam)
    this.aimTip.style.transform='translate('+tx.toFixed(1)+'px,'+ty.toFixed(1)+'px) rotate('+Math.atan2(ty-y,tx-x)+'rad)'
  }
  talk(open=$('talk')?.hidden){
    const t=$('talk')
    if(!t)return
    t.hidden=!open;clearTimeout(this.talkT)
    $('hud').querySelector('[data-act="emotes"]')?.setAttribute('aria-expanded',String(open))
    if(open)this.talkT=setTimeout(()=>this.talk(false),5000)
  }
}
