// Everything drawn over a running act: score, ladder, timer, feed, name tags, speech
// bubbles, comic pop-ups, pointers to things off screen and the first-minute coaching.
// Plain DOM above the canvas. Positions change by transform only.
import * as THREE from '../../../vendor/three.js'
import {icon} from '../../icons.js'
const $=id=>document.getElementById(id)
const el=(tag,cls,html='')=>{const e=document.createElement(tag);e.className=cls;e.innerHTML=html;return e}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const from=(list,n)=>list[Math.abs(n)%list.length]
export const PHRASES=[['过年好！','laugh'],['红包拿来','smug'],['吃了没？','smile'],['你等着！','angry'],['哈哈哈哈','laugh'],['我错了','sad']]
// Every line is chosen by event number, so all ten screens tell the same joke.
const SHOVE=['撞飞','拱翻','坐飞','顶翻','一屁股送走'],OUCH=['哎哟','谁啊！','我的腰','有没有王法','新衣服！','飞喽'],GLOAT=['让让','没看见','不好意思啊','借过']
const COMBO=['','撞飞！','双响炮！','三连撞！','四喜丸子！','五福临门！','全村最强！']
import {steps,response} from '../actions.js'
import {MarketHud} from './market.js'
import {destination} from '../market-rules.js'
const CROWN='<svg class="crown" viewBox="0 0 24 24"><path d="M3 19 1.500 7l6 4.500L12 4l4.500 7.500 6-4.500L21 19z" fill="#ffd34d" stroke="#6b2c0c" stroke-width="1.800" stroke-linejoin="round"/></svg>'
const WHERE={home:'home',order:'star',fire:'fire'}

export class PlayHud{
  constructor(battle){this.b=battle;this.v=new THREE.Vector3();this.tags=new Map();this.pops=[];this.marks=new Map();this.known=new Set()}
  open(s,p,act){
    this.close();const b=this.b,touch=b.touchMode
    this.steps=steps(s,p);this.keyNames=''
    this.act=s.actId;this.rank=0;this.hits=[];this.said=0;this.passed=0;this.sec=null;this.scores=[];this.progress={}
    $('hud').innerHTML=`<div class="matchBar"><button class="matchSide" data-act="scores" aria-label="排行榜"><span class="rankBig"><b id="rank">1</b><i>名</i></span><span class="mine"><b id="personal">0</b><small>分</small></span></button>
      <div class="matchCenter"><strong id="timer"></strong><b id="hint"></b><i id="answerBar" hidden></i></div>
      <div class="matchTools"><button data-act="emotes" aria-label="喊话">${icon('emote')}</button><button data-act="pause" aria-label="暂停">${icon('pause')}</button></div></div>
      <div id="ladder" aria-hidden="true"></div><div id="feed" aria-live="off"></div>
      <div id="talk" hidden>${PHRASES.map(([t],i)=>`<button data-act="emote:${i}">${touch?'':`<kbd>${i+1}</kbd>`}${t}</button>`).join('')}</div>
      <div id="liveScores" hidden></div>${touch?'':`<div id="keys">${this.steps.map(([k,name,key])=>`<span data-key="${k}"><kbd>${key}</kbd>${name}</span>`).join('')}</div>`}`
    this.layer=el('div','world');this.sub=el('div','subtitle');this.sub.hidden=true;this.layer.append(this.sub);$('hud').prepend(this.layer)
    // data-act is reserved for clickable commands. A command on a parent
    // swallows all pointer presses on the joystick and action pads.
    $('hud').classList.toggle('touch',touch);$('hud').classList.remove('beast');$('hud').dataset.scene=s.actId
    this.answer='';this.answerBar=$('answerBar')
    this.nodes={timer:$('timer'),hint:$('hint'),rank:$('rank'),personal:$('personal'),ladder:$('ladder'),feed:$('feed')};this.rows=new Map()
    this.keys=Object.fromEntries([...document.querySelectorAll('#keys [data-key],#mobile [data-pad]')].map(e=>[e.dataset.key||e.dataset.pad,e]))
    if(this.act==='market')this.market=new MarketHud(this)
    if(!this.market&&s.t<3&&!this.coached?.has(s.actId)){this.coached??=new Set;this.coached.add(s.actId);this.coach={done:new Set(),x:p.x,z:p.z,until:8}}
    this.resize()
    this.here=this.market?0:s.t<2?4:0
  }
  resize(){
    this.w=innerWidth;this.h=innerHeight
    this.edge=this.h>this.w?0:this.h<480?150:230;this.shelf=this.h<480?130:215
    if(this.h>899&&this.w>1399){this.edge*=1.3;this.shelf*=1.3}
    // Measure all controls together. Learning to dash or jump must not force layout.
    if(this.coach){
      this.coach.rects=Object.fromEntries(Object.entries(this.keys).map(([k,e])=>[k,e.getBoundingClientRect()]))
      this.coach.now=null
    }
  }
  close(){
    clearTimeout(this.subT);clearTimeout(this.talkT)
    for(const t of this.tags.values())clearTimeout(t.timer)
    for(const m of [this.tags,this.marks])m.clear()
    this.coach?.tip?.remove()
    this.pops=[];this.coach=null;this.layer?.remove();this.layer=null
    this.keyGlow?.classList.remove('answerNow');this.keyGlow=null
    this.market=null
    delete $('hud').dataset.scene
    $('hud').classList.remove('sneak')
  }
  text(k,v){const e=this.nodes[k];v=String(v);if(e.textContent!==v){e.textContent=v;return true}}
  // Let bursts of points play one full pulse instead of restarting it on each tick.
  bump(e,cls){
    if(e.classList.contains(cls))return
    e.classList.remove('up','down','hop');e.classList.add(cls)
    e.onanimationend=ev=>{if(ev.target===e)e.classList.remove(cls)}
  }

  update(s,p,hint){
    if(!this.layer)return
    const sec=Math.ceil(s.left),n=this.nodes
    if(sec!==this.sec){
      this.sec=sec;this.text('timer',sec);n.timer.classList.toggle('urgent',sec<=15)
      if(sec<=5&&sec>0){this.b.sound.play('count',{pitch:sec===1?1.4:1});this.b.buzz(12)
        if(!this.market){const big=el('div','last',String(sec));this.layer.append(big);setTimeout(()=>big.remove(),900)}
      }
    }
    const next=steps(s,p),sig=next.map(row=>row[1]).join()
    const [answer,remaining]=response(s,p)
    if(s.actId==='dance')$('hud').classList.toggle('sneak',s.act.step==='dark'||s.act.step==='vote')
    if(answer!==this.answer){
      this.answer=answer
      this.keyGlow?.classList.remove('answerNow')
      this.keyGlow=this.keys[answer]
      this.keyGlow?.classList.add('answerNow')
      this.answerBar.hidden=!answer||!!this.market
      if(answer){this.b.sound.play('alert');this.b.buzz(16)}
    }
    if(answer&&!this.market)this.answerBar.style.transform='scaleX('+clamp(remaining,0,1)+')'
    if(!this.market)this.text('hint',answer&&!this.b.touchMode?next.find(row=>row[0]===answer)[2]+' · '+hint:hint)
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
    $('hud').classList.toggle('beast',!!p.down||this.act==='nian'&&s.act.beast===p.id)
    this.standings(s,p)
    for(const k of ['dash','fire']){
      const value=k==='fire'&&next[1][1]==='塞嘴'?0:Math.round(Math.min(1,p[k+'Cd']/(p[k+'Max']||1))*360)
      if(this.progress[k]!==value){
        this.progress[k]=value
        if(this.b.touchMode)this.keys[k]?.style.setProperty('--progress',value+'deg')
        else this.keys[k]?.style.setProperty('--cooldown',value/360)
      }
    }
    this.market?.update(s,p)
    this.beacons(s,p)
    if(!this.market)this.teach(s,p)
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
    const n=this.nodes
    if(this.text('personal',p.score??'？'))this.bump(n.personal,'hop')
    const veiled=s.actId==='dance'&&s.phase==='play'&&s.act?.out?.guilty==null
    if(veiled){
      this.text('rank','？');this.rank=0;this.climb([],p);this.lead=null
      if(this.b.scoresOpen)this.b.board(true)
      return
    }
    const list=[...s.players].sort((a,b)=>b.score-a.score||b.points-a.points),rank=list.findIndex(q=>q.score===p.score)+1
    if(rank!==this.rank){
      this.text('rank',rank)
      if(!this.market&&this.rank&&s.t>4){
        const up=rank<this.rank;this.bump(n.rank.parentNode,up?'up':'down')
        if(s.t>this.passed){
          const other=up?list[rank]:list[rank-2];this.passed=s.t+2.5
          if(other&&other.id!==p.id)this.line(up?`你超过了 ${this.who(other)}`:`${this.who(other)} 把你超了`,up?'good':'bad')
          if(up&&rank===1&&!s.private){this.b.sound.play('gong',{gain:.7});this.big('你是第一！',this.w/2,this.h*.4,'gold')}
        }
      }
      this.rank=rank
    }
    if(!this.market)this.climb(list,p)
    this.lead=!this.market&&list[0].score>0?list[0].id:null
    if(this.b.scoresOpen)this.b.board(true)
  }
  // Top three and the player. Rows glide to their new place.
  climb(list,p){
    const mine=list.indexOf(p),top=this.h<480?2:3,show=list.slice(0,mine>top?top:top+1);if(mine>top)show.push(p)
    const seen=new Set()
    show.forEach((q,i)=>{
      seen.add(q.id);let r=this.rows.get(q.id)
      if(!r){r=el('div','step'+(q===p?' me':''),`<i></i>${this.b.portrait(q.skin)}<b>${this.b.esc(q.name)}</b><em></em>`);if(q.team!=null)r.dataset.team=q.team;r.at=-1;this.rows.set(q.id,r);this.nodes.ladder.append(r)}
      const place=list.indexOf(q)+1
      if(r.at!==i||r.place!==place){r.at=i;r.place=place;r.style.transform=`translateY(${i*29}px)`;r.firstChild.textContent=place}
      if(r.score!==q.score){r.score=q.score;r.lastChild.textContent=q.score}
    })
    for(const [id,r] of this.rows)if(!seen.has(id)){r.remove();this.rows.delete(id)}
  }
  who(p){return p.id===this.b.me?'你':`${this.b.portrait(p.skin)}<b>${this.b.esc(p.name)}</b>`}
  line(html,cls=''){
    const f=this.nodes?.feed;if(!f)return
    const e=el('p',cls,html);f.append(e);while(f.children.length>4)f.firstChild.remove()
    setTimeout(()=>{e.classList.add('gone');setTimeout(()=>e.remove(),300)},3600)
  }
  // Notices read like film subtitles, clear of thumbs and of the acts' own banners.
  subtitle(text){
    if(!this.sub)return
    this.sub.hidden=false;this.sub.textContent=text;this.bump(this.sub,'hop');clearTimeout(this.subT);this.subT=setTimeout(()=>{if(this.sub)this.sub.hidden=true},2300)
  }
  event(e,s,p){
    if(!this.layer)return
    const me=this.b.me,find=id=>s.players.find(q=>q.id===id),victim=find(e.pid),by=find(e.by)
    if(this.market&&e.type!=='emote'){
      this.market.event(e,s,p)
      return
    }
    if(e.type==='notice')this.subtitle(e.text)
    if(e.type==='trick'&&victim&&by){
      const cue={
        serve:['给','退菜','退回去！'],splat:['把飞饺扣在','头上','馅儿都出来了！'],
        hitch:['扒住了','的箱子','有人扒箱！'],shake:['甩掉了','','甩掉啦！'],pass:['借着','的箱子反超','借个车！'],pull:['拽着','上了末班车','接住我！'],
        stuff:['给','塞了炮料','呜呜呜！'],burp:['让','打了个响嗝','嗝！'],spit:['把炮料吐回','脚下','小心脚下！']
      }[e.move]
      if(cue){
        const [verb,end,bubble]=cue
        this.line(this.who(by)+' <u>'+verb+'</u> '+this.who(victim)+end,by.id===me?'good':victim.id===me?'bad':'')
        this.say(['serve','pass','shake'].includes(e.move)?by.id:victim.id,bubble,e.move==='hitch'?.85:1.12,true)
        if(victim.id===me||by.id===me)this.b.sound.play(['serve','pass','shake','pull'].includes(e.move)?'bell':'bonk')
      }
    }
    if(e.type==='slam'&&victim){
      if(by){
        if(!s.events.some(q=>q.move==='splat'&&q.by===e.by&&q.pid===e.pid))this.line(`${this.who(by)} <u>${from(SHOVE,e.id)}</u> ${this.who(victim)}`,by.id===me?'good':victim.id===me?'bad':'')
        if(by.id===me){
          this.hits=this.hits.filter(t=>s.t-t<5);this.hits.push(s.t);const n=Math.min(6,this.hits.length)
          this.pop(COMBO[n],e.x,e.y+1.2,e.z,'combo c'+n,1.1)
          if(n>1)this.b.sound.play(n>2?'cheer':'bell',{pitch:1+n*.06})
        }
      }
      if(victim.id===me)this.hurt()
      if(this.act!=='market'&&this.act!=='dance'&&e.id%2===0)this.say(victim.id,from(OUCH,e.id),1.1)
      else if(by?.bot&&e.id%5===0)this.say(by.id,from(GLOAT,e.id),1.2)
    }
    if(e.type==='emote'&&victim){
      const [text,mood]=PHRASES[e.n]||PHRASES[0];this.say(victim.id,text,2.4,true)
      this.b.view?.heroes.get(victim.id)?.react?.(mood,2)
    }
    if(e.type==='score'&&e.pid===me){const m=/^\+?(-?\d+)\s*(.*)$/.exec(e.text||'');if(m)this.pop(`${m[1]>0?'+':''}${m[1]}${m[2]?`<small>${this.b.esc(m[2])}</small>`:''}`,e.x,e.y+.4,e.z,m[1]>0?'gain':'loss',1.2)}
  }
  hurt(){const e=el('div','ouch');this.layer.append(e);setTimeout(()=>e.remove(),500)}
  pop(html,x,y,z,cls,life){
    if(this.pops.length>9)this.pops.shift().e.remove()
    const e=el('div','pop',`<span class="${cls}">${html}</span>`);e.style.opacity=0;this.layer.append(e);this.pops.push({e,x,y,z,t:life,rise:0})
  }
  big(text,x,y,cls){const e=el('div','pop big',`<span class="combo ${cls}">${text}</span>`);e.style.transform=`translate(${x}px,${y}px)`;this.layer.append(e);setTimeout(()=>e.remove(),1500)}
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
    this.here=Math.max(0,this.here-dt)
    const self=this.market&&s.players.find(p=>p.id===me)
    const focus=self&&(self.snatcher||s.players.find(q=>q.snatcher===me)?.id||self.canGrab)
    const quiet=this.act==='dance'||this.act==='nian'&&s.act.morph<1
    for(const p of s.players){
      const hero=view.heroes.get(p.id),at=hero?.at||p,t=this.tag(p.id),size=p.size||1
      const [x,y,z]=this.spot(at.x,(at.y||0)+(p.down?1:1.95*size+(p.stack?.length||0)*.3),at.z,cam),d=cam.position.distanceTo(this.v.set(at.x,at.y||0,at.z))
      const talking=!t.bubble.hidden,mine=p.id===me,on=z<1&&x>-60&&x<this.w+60&&y>-20&&y<this.h+40&&!(mine&&view.first)
      const shelf=x<this.edge&&y<this.shelf||y<64,named=on&&!shelf&&!quiet&&d<34&&!(this.act==='nian'&&p.id===s.act.beast)&&(!mine||this.here>0)
      const target=!!this.market&&p.id===focus,showName=target||named&&(!this.market||d<12&&!focus)
      const visible=on&&(showName||talking)&&!(this.market&&y<Math.max(122,this.h*.16+78)&&Math.abs(x-this.w/2)<190)
      if(t.shown!==visible){t.shown=visible;t.style.visibility=visible?'visible':'hidden'}
      if(!visible)continue
      const label=mine?'here':p.name+(p.id===this.lead?'*':'')
      if(t.label!==label){t.label=label;t.name.className=mine?'here':'';t.name.innerHTML=mine?'你在这儿':(p.id===this.lead?CROWN:'')+this.b.esc(p.name);if(p.team!=null)t.dataset.team=p.team}
      if(this.market){
        t.name.classList.toggle('prey',target&&!self.snatcher)
        t.name.classList.toggle('thief',target&&!!self.snatcher)
      }
      const opacity=target?1:showName?clamp((34-d)/9,0,1):0
      if(t.alpha!==opacity){t.alpha=opacity;t.name.style.opacity=opacity}
      t.style.transform=`translate(${x.toFixed(1)}px,${clamp(y,talking?70:24,this.h-20).toFixed(1)}px) scale(${clamp(1.22-d*.022,.66,1).toFixed(3)})`
    }
    for(const [id,t] of this.tags)if(!s.players.some(p=>p.id===id)){t.remove();this.tags.delete(id)}
    if(this.pops.length)this.pops=this.pops.filter(q=>{
      q.t-=dt;if(q.t<=0){q.e.remove();return false}
      q.rise+=dt*.9;const [x,y,z]=this.spot(q.x,q.y+q.rise,q.z,cam);q.e.style.opacity=z<1?1:0
      q.e.style.transform=`translate(${clamp(x,70,this.w-70).toFixed(1)}px,${clamp(y,110,this.h-130).toFixed(1)}px)`;return true
    })
    if(this.marks.size)this.point(cam)
  }
  // Acts can list beacons. The market home is worth pointing at whenever goods are carried.
  beacons(s,p){
    let list=s.act?.beacons
    if(this.act==='market'&&p){
      const m=destination(s,p,this.b.level)
      if(m){
        const metres=Math.ceil(Math.hypot(m.x-p.x,m.z-p.z))
        if(Number.isFinite(metres))m.label+=' '+metres+' 米'
        list=[m]
      }
    }
    if(!list?.length&&!this.marks.size)return
    const seen=new Set()
    list?.forEach((m,i)=>{
      const key=m.key||m.icon+i;seen.add(key);let e=this.marks.get(key)
      if(!e){e=el('div','marker',`<i></i><span>${icon(WHERE[m.icon]||m.icon||'star',20)}</span><b></b>`);this.marks.set(key,e);this.layer.append(e)
        if(this.market&&m.color){e.dataset.goal=key;e.style.setProperty('--goal',m.color)}
      }
      e.targetPoint=m
      if(e.lastChild.textContent!==(m.label||''))e.lastChild.textContent=m.label||''
    })
    for(const [k,e] of this.marks)if(!seen.has(k)){e.remove();this.marks.delete(k)}
  }
  // Only project positions at display rate. Text changes belong to the snapshot.
  point(cam){
    const pad=this.market?56:46,top=this.market?Math.min(172,this.h*.32):108,foot=this.b.touchMode?Math.min(190,this.h*.32):96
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
  // Ten seconds of coaching, one control at a time, stuck to the control itself.
  teach(s,p){
    const c=this.coach;if(!c)return
    if(Math.hypot(p.x-c.x,p.z-c.z)>2)c.done.add('move')
    if(this.b.dash||this.b.mouseDash||p.dash>0||p.dashCd>.1)c.done.add('dash');if(this.b.fire||this.b.mouseFire||p.fireCd>0)c.done.add('fire');if(!p.ground&&p.vy>1)c.done.add('jump')
    for(const [k] of this.steps)if(c.done.has(k)&&!this.known.has(k)){this.known.add(k);this.keys[k]?.classList.add('learnt');this.keys[k]?.classList.remove('learn');if(s.t<c.until)this.b.sound.play('card',{gain:.6})}
    const next=s.t<c.until&&this.steps.find(([k])=>!c.done.has(k))
    if(next?.[0]===c.now)return
    c.now=next?.[0];c.tip?.remove();for(const e of Object.values(this.keys))e.classList.remove('learn')
    if(!next){this.coach=null;this.taught=true;for(const e of Object.values(this.keys))e.classList.remove('learnt');return}
    const [k,say]=next,key=this.keys[k];if(!key)return
    const r=c.rects[k],tip=c.tip=el('div','coach',say),right=r.left+r.width/2>this.w*.6
    key.classList.add('learn');tip.style.bottom=this.h-r.top+16+'px'
    if(right&&this.b.touchMode)tip.style.right=Math.max(12,this.w-r.right)+'px';else{tip.style.left=r.left+r.width/2+'px';tip.classList.add('mid')}
    tip.classList.toggle('right',right&&this.b.touchMode);$('battle').append(tip)
  }
  talk(open=$('talk')?.hidden){const t=$('talk');if(t){t.hidden=!open;clearTimeout(this.talkT);if(open)this.talkT=setTimeout(()=>{t.hidden=true},5000)}}
}
