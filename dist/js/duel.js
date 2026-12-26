import {drawn,dropMeter} from './play/frame-meter.js'
import {claimPad,openingDirection,resetForPhase} from './play/intent.js'
import {mapFor} from './fuse-map.js'
import {POWER} from './fuse-round.js'
import {closestLane,siteRoute} from './fuse.js'
import {createRange,rangePanel,updateRange} from './fuse-range.js'
const drills={KeyT:'move',KeyY:'armor',KeyN:'side',KeyU:'supply',KeyH:'home',KeyC:'reset'}
import {closeShowcase} from './fuse-inspect.js'
import {warmCalls,announce,silenceCalls} from './fuse-calls.js'
import {createGame,step,snapshot} from './sim.js'
import {book,SPECIAL} from './expansion.js'
import {TIERS} from './runes.js'
import {icon} from './icons.js'
import {winch,activeHook,hookAction,ORE,BRAKE,roundOre,roundHaul,mineOrder,minePlace} from './mine.js'
import {seam} from './mine-field.js'
import {arrival,kit,miningReceipt,shopPage,updateShop} from './mine-stop.js'
import {closeKit,kitButton,kitBar,refreshKit,toggleKit,previewKit} from './mine-kit.js'
import {MineView} from './mine-view.js'
import {shotFx,markFx,Footsteps,noise,WeaponActions,blastFx,roundClock} from './port-sound.js'
import {typed} from './fuse3d/handiwork.js'
import {PortView} from './fuse-gl.js'
import {captureMouse,createMouseControl,onSuppressedEvent,registerFpsHandler,releaseMouse} from './play/mouse.js'
const $=id=>document.getElementById(id)
const set=(id,s)=>{const e=$(id);if(e&&e.textContent!==String(s))e.textContent=s}
const clamp=(v,n=1)=>Math.max(-n,Math.min(n,v))
import {names,scorePanel,store} from './fuse-store.js'
import {canShop,buyTime,GUNS} from './fuse-arms.js'
import {loadDistrict,missing} from './fuse-terrain.js'
const roundText=s=>s.stage>s.rounds?'加时 '+(s.stage-s.rounds)+' / 6':'第 '+s.stage+' / '+(s.rounds||4)+' 轮'
const FPS_LOCK_NOTE='。桌面端按 Ctrl+W 蹲走前建议点「全屏防误关」（仅支持键盘锁的 HTTPS / localhost 全屏有效，按 Esc 可退出；不支持或窗口模式下 Ctrl+W 仍可能关页）'
export function controlGuide(fps,touch,classic=false){
  if(!fps)return touch?'空钩按住稳钩减慢摆动。下钩后松手，进绿区再按快收锁矿。召回会丢矿。':'A / D 移车　按住 K 稳钩　左键或 J 下钩　绿区再按　空格召回'
  const extra=classic?'':touch?'有位移或声呐强化时，可点冲刺或反侦。':'　对应强化解锁 K 冲刺、F 声呐或反侦'
  return (touch?'左侧移动，右侧拖动瞄准。切枪循环武器，投掷切换道具。点距离选择近中远，按住开火拉环，松手投出。停稳后长按互动装拆，点按开门。空中蹲可跳上高箱。点小地图下方切换路线。':
    'WASD 移动　左键或 J 开火　右键开镜或重击　R 换弹　1–5 切枪　B 购买　G 丢枪　X 丢晶核　E 拾取、开门或按住装拆　Z 换路线　V 切连发或投距　左键远投、右键近抛、双键中投，按住拉环，松手投出。空格跳　Ctrl 蹲　Shift 静步　停稳再开枪')+extra+(touch?'':FPS_LOCK_NOTE)
}
export class Battle{
  constructor(svc){
    Object.assign(this,svc)
    this.canvas=$('field');this.glCanvas=$('port');this.feet=new Footsteps();this.weaponActions=new WeaponActions();this.reset();this.bind()
  }
  reset(){
    this.weaponActions?.clear()
    const safe=this.phase==='play'&&this.person?.slot===4
    this.keys=new Set();this.openingKeys=null;this.holds=new Map();this.move={x:0,y:0}
    this.throwMode='long';this.tapAlt=this.scopeToggle=false
    this.mouse=this.mouseDash=this.mouseAds=this.fire=this.dash=this.tap=this.boost=this.ads=this.manual=false
    this.inputChanged=true;this.released=false;this.hookTime=null
    this.reload=0;this.choice=this.reroll=-1;this.scoresOpen=false
    this.ops=safe?['safe']:[];this.use=this.tapJump=this.crouch=false
    if($('liveScores'))$('liveScores').hidden=true
    if($('stick'))$('stick').style.transform=''
    this.mouseCtrl?.clear()
    releaseMouse(this.canvas)
  }
  stop(){
    closeShowcase(this)
    silenceCalls(this.sound)
    if(this.active&&!this.fps)closeKit()
    dropMeter(this);cancelAnimationFrame(this.raf);this.reset();this.shopping=false
    this.game=this.state=this.queued=null;this.active=this.paused=this.fps=false;this.phase='';this.lastEvent=0
    this.glCanvas.hidden=true;this.mine?.show(false)
    for(const id of ['phase','hud','mobile']){$(id).hidden=true;$(id).innerHTML=''}
    this.onGuardSync?.()
  }
  pause(on){
    if(on)dropMeter(this)
    if(on)silenceCalls(this.sound)
    if(this.game){this.paused=on;this.sound.scene(on?'silent':this.phase==='play'?'play':'lobby')}
    this.reset()
    this.onGuardSync?.()
  }
  online(me,settings,driven=false){
    this.stop()
    this.me=me;this.settings=settings;this.touchMode=this.touch()||matchMedia('(pointer:coarse)').matches
    this.active=true;this.elapsed=0;this.sinceSend=0;this.angle=this.pitch=0;this.prev=performance.now()
    this.driven=driven
    if(!driven)this.raf=requestAnimationFrame(t=>this.frame(t))
  }
  practice(me,roster,settings){
    this.online(me,settings)
    this.game=settings.range===true&&settings.modes?.[0]==='fuse'?createRange(me,roster,settings):createGame(roster,settings)
    this.accept(snapshot(this.game,me))
  }
  get person(){return this.state?.players?.find(p=>p.id===this.me)}
  choose(i){
    if(this.phase!=='augment'||this.person.choice>=0||this.reroll>=0||this.choice>=0)return
    this.choice=i;this.sinceSend=1
  }
  refresh(i){
    if(this.phase!=='augment'||this.person.choice>=0||this.reroll>=0||this.choice>=0||this.person.rerolled&(1<<i))return
    this.reroll=i;this.sinceSend=1
  }
  draft(s,p){
    const mask=p.rerolled
    if(this.reroll>=0&&(mask&(1<<this.reroll)))this.reroll=-1
    const key=s.deal+'-'+mask+'-'+p.choice
    if(this.drawKey!==key){
      this.drawKey=key
      const locked=p.choice>=0,cards=book(s.mode)
      const list=p.offers.map((id,i)=>{
        const c=cards[id],done=mask&(1<<i),hi=p.goldSlot===i,level=1+p.augments.filter(k=>k===id).length
        return `<article class="rune t${c.tier} ${p.choice===i?'picked':''}">
          <button class="rCard" data-act="card:${i}" aria-keyshortcuts="${i+1}" aria-pressed="${p.choice===i}" ${locked?'disabled':''}>
          <small><i aria-hidden="true">${'▰'.repeat(c.tier)}</i> ${TIERS[c.tier]}</small>
          <span class="rGem">${icon(c.icon,42)}</span>
          <span class="rInfo"><b>${c.name}${level>1?' ×'+level:''}</b><em>${c.desc}</em></span>
          ${p.choice===i?'<strong>✓</strong>':''}</button>
          <button class="rChange ${hi&&!done?'up':''}" data-act="reroll:${i}" ${locked||done?'disabled':''}>${icon(done?'check':'random',16)}${done?'已刷新':hi?'升阶刷新':'刷新'}</button></article>`
      }).join('')
      $('phase').innerHTML=`<section class="draftShell">
        <header><div><small>${s.hex?mapFor(s.map).name+'　·　':''}${roundText(s)}　·　Lv. ${s.level}</small><h1>${locked?'等待其他玩家':s.hex||s.mode==='mine'?'选择海克斯':'选择强化'}</h1></div>
        <div class="draftTime"><b id="count"></b><span id="ready"></span></div>
        <button class="phasePause" data-act="pause" aria-label="暂停">${icon('pause')}</button></header>
        <div class="draftCards">${list}</div>
        ${s.mode==='mine'?'<footer class="mineDraftFoot">'+(s.stage>1&&p.lastOre!=null?'<span>'+miningReceipt(p)+'</span>':'')+kitButton()+'</footer>':''}
      </section>`
    }
    set('ready',s.players.filter(q=>q.choice>=0).length+' / '+s.players.length)
  }
  build(s,p){
    closeKit();this.ride=[]
    const ph=$('phase'),hud=$('hud'),pad=$('mobile')
    resetForPhase(this,this.phase,s.phase);this.feet.clear();this.drawKey='';this.fps=s.mode==='fuse';this.phase=s.phase;this.stage=s.stage
    this.shopping=false;ph.onpointermove=ph.onpointerdown=ph.onfocusin=null
    ph.className=s.phase;ph.hidden=s.phase==='play';hud.hidden=s.phase!=='play';pad.hidden=hud.hidden||!this.touchMode
    // The mine owns a second canvas and its own layer for floating scores.
    // Neither is a child of #hud. Hide both before any interlude returns.
    if(s.phase!=='play'&&s.phase!=='intro')this.mine?.show(false)
    this.onPhase(s);this.clockCue=this.readyHook=null;this.dead=false;this.winner=-1;this.reloading=false
    if(s.phase==='result'){this.results(s);return}
    this.sound.theme?.(s.mode)
    this.sound.scene(s.phase==='play'?'play':'lobby')
    if(s.phase==='mineShop'){
      ph.innerHTML=shopPage(s,p);ph.scrollTop=0;this.sound.play('join')
      return
    }
    if(s.phase==='augment'){this.draft(s,p);if(this.fps)setTimeout(()=>this.prepare(),60);return}
    const fps=this.fps;this.mine?.show(!fps)
    if(fps){
      this.spoken=null
      if(this.prefs?.announcer!==false&&this.sound.sfx)warmCalls(this.sound)
    }
    this.angle=p.angle;this.pitch=p.pitch||0;this.home=s.range?.home
    this.glCanvas.hidden=!fps||this.noGL===true
    $('noGL')?.toggleAttribute('hidden',!fps||!this.noGL)
    if(s.phase==='intro'){
      if(s.hex){this.group=p.money<1050?'pistol':'rifle';this.inspect=null;store(this,true);return}
      if(!fps){
        ph.innerHTML=arrival(s,p,this.esc)
        this.ride=ph.getAnimations?.({subtree:true})||[]
        for(const motion of this.ride)motion.pause()
        this.sound.play('start')
        return
      }
      const role=p.team===s.raid.attacker?'进攻':'防守'
      ph.innerHTML=`<div class="brief"><small>${roundText(s)} · ${role}</small><b>${names(p.lastPick)}</b><i id="count"></i></div>`
      return
    }
    this.route=null;this.planAt=-1;this.lastSlot=0;this.currentSlot=p.slot
    if(s.hex)this.lane=closestLane(s,p)
    const side=fps?(s.hex?(s.stage>s.rounds?'加时 '+(s.stage-s.rounds)+' · ':s.stage+'/'+s.rounds+' · ')+(p.team===s.raid.attacker?'进攻':'防守'):roundText(s)):seam(s).name+' · '+s.stage+'/'+s.rounds
    const alive=id=>s.hex&&!s.range?`<span class="alive ${p.team===id?'ally':'rival'}" id="alive${id}" aria-label="${p.team===id?'我方':'对方'}存活"></span>`:''
    hud.innerHTML=`<div class="matchBar${fps?' combatBar':' mineBar'}">
      <button class="matchSide" data-act="scores" aria-label="排行榜" aria-expanded="false" aria-controls="liveScores" title="排行榜"><span>${side}</span><b id="personal"></b></button>
      ${fps?`<div class="matchCenter"><div class="fightClock">${alive(0)}<strong id="timer"></strong>${alive(1)}</div><b id="hint"></b></div>`:
        '<div class="matchCenter" id="mineClock"><div class="oreOrder"><strong id="timer"></strong><span id="contract"></span></div><b id="hint"></b><div id="mineBrake" hidden><i></i></div></div>'}
      <div class="matchTools">${s.hex?'<button id="buyBtn" data-store="open" aria-label="购买">B</button>':''}${fps&&!this.touchMode?'<div id="fpsGuard" hidden></div>':''}<button data-act="pause" aria-label="暂停">${icon('pause')}</button></div>
    </div>${s.hex?'<button id="routeKey" data-store="route" aria-keyshortcuts="Z" title="切换路线"></button>':''}<div id="liveScores" data-scroll data-act="scores" role="region" aria-label="本场排名" hidden></div>
    ${s.range?rangePanel(this.touchMode):!fps?kitBar(p):''}`
    if(s.hex)$('routeKey').style.setProperty('--radar-ratio',mapFor(s.map).walls.solid?1:.6)
    this.onGuardSync?.(true)
    pad.innerHTML=this.touchMode?`<div id="joystick" data-pad="move"><span id="stick"></span></div>
      ${s.hex?'<div class="armPad"><button data-pad="switch">切枪</button><button data-pad="grenade">投掷</button><button data-pad="use">互动</button><button data-pad="jump">跳</button><button data-pad="crouch">蹲</button><button id="dropKey" data-pad="drop">丢枪</button></div>':''}
      <button data-pad="fire" id="fireKey">${icon(fps?'scope':'mine')}${fps?'<span id="fireAction">开火</span>':'<span id="fireAction">下钩</span>'}</button>
      ${fps&&!p.canDash?'':`<button data-pad="dash" id="dashKey">${icon('dash',20)}<span id="dashTime"></span></button>`}
      ${fps?'<button id="reloadKey" data-pad="reload">换弹</button>'+(!p.canScan?'':'<button id="scanKey" data-pad="scan">声呐</button>')+'<button data-pad="ads" id="adsKey">开镜</button>':''}`:''
  }
  // Friends learn the map from the first state, so its files load right here.
  fetchMap(s){
    const first=!this.queued;this.queued=s
    if(!first)return
    const ph=$('phase'),id=s.map,due=()=>this.active&&this.queued
    ph.className='intro';ph.hidden=false
    ph.innerHTML='<div class="brief"><small>'+mapFor(id).name+'</small><b>正在读取地图</b><p>第一次打开需要多等几秒。</p></div>'
    loadDistrict(id).then(()=>{const next=due();this.queued=null;if(next)this.accept(next)},error=>{
      console.warn(error);if(!due())return
      this.onToast('地图没有读完，正在重试',4000);setTimeout(()=>{const next=due();this.queued=null;if(next)this.accept(next)},2500)
    })
  }
  accept(s){
    if(!this.active||!s)return
    if(s.map&&missing(s.map))return this.fetchMap(s)
    this.state=s
    const p=this.person
    if(!p){
      if(s.phase==='result'&&(s.phase!==this.phase||s.stage!==this.stage)){this.build(s,p);if(this.port)this.port.stale=true}
      return
    }
    if(s.phase!==this.phase||s.stage!==this.stage){this.build(s,p);if(this.port)this.port.stale=true}
    if(s.phase==='result')return
    const sec=Math.ceil(s.left)
    this.clockCue=roundClock(this.sound,s,this.clockCue)
    if(s.phase==='augment')this.draft(s,p)
    if(s.phase==='mineShop')updateShop(this,s,p)
    if(!this.fps)refreshKit(s,p)
    if(s.mode==='mine'&&s.phase==='intro'){
      for(const motion of this.ride)motion.currentTime=s.t*1000
      set('count',sec>3?'准备':sec)
      return
    }
    if(s.hex&&this.shopping){
      store(this,canShop(s,p))
      set('buyTime',s.phase==='intro'?sec:Math.ceil(buyTime(s)-s.t))
    }
    if(s.phase!=='play'){set('count',s.phase==='intro'?Math.min(3,sec):sec);return}
    if(this.touchMode&&s.hex)set('dropKey',s.raid.carrier===this.me?'丢包':'丢枪')
    if(this.fps){
      if(this.winner>=0&&s.raid.winner<0||this.dead&&!p.dead||p.aimLock&&this.assisted()){this.angle=p.angle;this.pitch=p.pitch||0}
      if(s.range&&this.home!==s.range.home){this.home=s.range.home;this.angle=p.angle;this.pitch=0}
      this.dead=!!p.dead;this.winner=s.raid.winner
      if(this.reloading&&!p.reload&&!p.dead&&!this.sound.bank)this.sound.play('reload')
      this.reloading=p.reload>0
    }
    const r=s.raid
    if(s.hex){
      announce(this,s,p)
      this.directions(s,p)
      if(p.dead||p.gun!==this.currentGun){this.scopeToggle=false;this.currentGun=p.gun}
      if(this.currentSlot!==p.slot){
        this.lastSlot=this.currentSlot;this.currentSlot=p.slot
      }
      $('buyBtn').hidden=!canShop(s,p)
      if(!s.range){
        const active=r.planted>=0&&r.winner<0
        const time=active?r.sites[r.planted].name+' · '+r.fuse.toFixed(1):Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')
        set('timer',time)
        $('timer').classList.toggle('armed',active)
        for(const team of [0,1])set('alive'+team,s.players.filter(q=>q.team===team&&!q.dead).length)
        set('personal',r.teams.join(' : '))
      }
    }else{
      set('timer',(r?r.teams[0]+'　':'')+sec+'s'+(r?'　'+r.teams[1]:''))
      set('personal',this.fps?p.score+' 分':roundOre(p)+' 分'+(roundOre(p)>0?' · #'+minePlace(s,p):''))
    }
    const aiming=s.hex&&p.slot===4&&!p.dead&&r.winner<0&&!p.pin&&!p.throwing&&!p.work
    const cue=SPECIAL[s.mode].hint(s,p,this.touchMode)
    if(!s.range||p.slot===4)set('hint',cue||(aiming&&!this.touchMode?POWER[this.throwMode].label:''))
    if(s.range)updateRange(this,s,p)
    if(!this.fps){
      const h=activeHook(p),w=winch(p,h)
      if(s.left<=1e-6)set('timer','收钩')
      set('contract',s.mine.rush?'全场悬赏':ORE[s.mine.order].name)
      const span=s.mine.rush?s.left/5:1-s.t%8/8
      $('contract').style.setProperty('--time',100*Math.max(0,span)+'%')
      $('contract').classList.toggle('rush',s.mine.rush)
      const brake=$('mineBrake')
      brake.hidden=p.hooks.length>0||p.brake>=BRAKE.seconds||s.left<=0
      if(!brake.hidden)brake.firstChild.style.transform='scaleX('+Math.max(0,Math.min(1,p.brake/BRAKE.seconds))+')'
      // The ring around the load is the timing gauge. Signal each newly
      // actionable hook once, even if both green windows overlap.
      if(w?.ready&&this.readyHook!==h.id)this.sound.play('pluck')
      this.readyHook=w?.ready?h.id:null
      $('mineClock').classList.toggle('ready',!!w?.ready)
      if(this.touchMode){
        set('fireAction',hookAction(p,h,w))
        $('fireKey').classList.toggle('pull',!!w)
        $('fireKey').classList.toggle('ready',!!w?.ready)
      }
    }else if(this.touchMode){
      // Classic rifles have no sight to look through, a blade has a heavy stab.
      const key=$('adsKey')
      if(key){
        key.hidden=!!s.hex&&!GUNS[p.gun]?.zoom&&p.slot!==3&&p.slot!==4
        key.disabled=!!(p.pin||p.throwing)
        set('adsKey',p.slot===4?POWER[this.throwMode].label:p.slot===3?'重击':this.scopeToggle?'退镜':'开镜')
        set('fireAction',p.slot===4?p.pin?'松手投':'拉环':'开火')
      }
      const ping=$('scanKey'),back=p.scan&&p.echoUntil>s.t
      if(ping){ping.disabled=!p.scan||!!p.dead;set('scanKey',back?'反侦':'声呐');ping.style.background=back?'#b33b17':''}
    }
    $('timer').classList.toggle('urgent',sec<=5)
    if(this.scoresOpen)this.leaderboard()
    if(this.touchMode){
      for(const k of ['dash','fire'])$(k+'Key')?.style.setProperty('--progress',clamp(p[k+'Cd']/(p[k+'Max']||1))*360+'deg')
      if(!this.fps&&!p.hooks.length){
        set('dashTime',p.brake<=1e-6?'松开':p.steady?p.brake.toFixed(1):'稳钩')
        $('dashKey').style.setProperty('--progress',(1-Math.min(1,p.brake/BRAKE.seconds))*360+'deg')
      }else set('dashTime',p.dashCd>.05?p.dashCd.toFixed(1):this.fps?'冲刺':'召回')
    }
    // The dead listen through the teammate they are watching.
    const ear=this.fps&&p.dead&&s.hex&&s.raid.winner<0&&s.players.find(q=>q.team===p.team&&!q.dead)||p,yaw=ear===p?this.angle:ear.angle
    const audible=this.fps&&this.sound.bank
    if(audible){this.feet.update(this.sound,s,ear,yaw);this.weaponActions?.update(this.sound,s,p);this.labour(s,ear,yaw)}
    for(const e of s.events){
      if(e.id<=this.lastEvent)continue
      this.lastEvent=e.id
      if(audible&&((e.type==='pin'||e.type==='throw')||Number.isFinite(e.t)&&s.t-e.t>.35))continue
      if(audible&&e.type==='hit'&&e.owner===this.me&&e.pid!==this.me)markFx(this.sound,e.fatal?'down':e.head?'dink':'tick')
      if(this.fps&&e.type==='fire'){if(audible)shotFx(this.sound,e,ear,yaw,mapFor(s.map).walls);else if(e.pid===this.me)this.sound.play('fire')}
      else if(e.type==='burst'){
        if(audible&&(e.kind==='he'||e.kind==='flash'))blastFx(this.sound,e,ear,yaw,mapFor(s.map).walls)
        else this.sound.play('boom')
      }
      else if(e.type==='door'||e.type==='shatter'){if(audible)noise(this.sound,e.type==='door'?'door':e.glass?'glass':'panel',e,ear,yaw,mapFor(s.map).walls)}
      else if(e.type==='pierce')continue
      else if(e.pid===this.me)this.sound.play(e.type==='winch'?'bell':e.type==='miss'?'back':e.type)
    }
  }
  // Every key pressed on the core and every wire cut is worth listening for.
  labour(s,ear,yaw){
    const walls=mapFor(s.map).walls,mem=this.hands||=new Map()
    for(const q of s.players){
      const now=q.work===1?typed(q.done):q.work===2?100+Math.floor(q.done*(q.kit?5:10)*1.35):-1,was=mem.get(q.id)??-1
      if(now>was&&now>0&&now!==100)noise(this.sound,q.work===1?'key':'snip',q,ear,yaw,walls,q.id===ear.id)
      mem.set(q.id,now)
    }
    if(s.raid.charge&&!this.armed)noise(this.sound,'armed',s.raid.charge,ear,yaw,walls)
    this.armed=!!s.raid.charge
  }
  // Frames a second, and the slowest one in twenty, for whoever wants to know.
  leaderboard(open=true){
    if(this.phase!=='play')return
    const board=$('liveScores')
    this.scoresOpen=open;board.hidden=!open
    $('hud')?.querySelector?.('.matchSide')?.setAttribute('aria-expanded',String(open))
    if(!open)return
    const order=[...this.state.players].sort(this.fps?(a,b)=>b.score-a.score:mineOrder)
    if(this.state.hex){
      const key=order.map(p=>[p.id,p.dead,p.score,p.money,p.assists].join('-')).join('.')
      if(board.dataset.key!==key){board.classList.add('armyScores');board.innerHTML=scorePanel(this);board.dataset.key=key}
      return
    }
    if(!this.fps){
      const key=order.map(p=>[p.id,roundOre(p),roundHaul(p)].join('-')).join('.')
      if(board.dataset.key===key)return
      board.dataset.key=key
      board.innerHTML='<span class="rankLine"><b>本轮排名</b><b>矿分</b><b>入库</b></span>'+
        order.map(p=>`<span class="rankLine ${p.id===this.me?'mine':''}"><span>${minePlace(this.state,p)}　${this.esc(p.name)}</span><b>${roundOre(p)}</b><b>${roundHaul(p)}</b></span>`).join('')+
        (this.state.stage>1?`<span class="gearLine">累计 ${this.person.roundBase} 分${this.state.stage===this.state.rounds?' · 双倍':''}</span>`:'')
      return
    }
    const key=order.map(p=>[p.id,p.score,p.kills,p.hauled].join('-')).join('.')
    if(board.dataset.key===key)return
    board.dataset.key=key
    board.innerHTML='<span class="rankLine"><b>排名</b><b>得分</b><b>'+(this.fps?'击倒':'入库')+'</b></span>'+
      order.map(p=>`<span class="rankLine ${p.id===this.me?'mine':''}"><span>${order.findIndex(q=>q.score===p.score)+1}　${this.fps?(p.team?'二队 · ':'一队 · '):''}${this.esc(p.name)}</span><b>${p.score}</b><b>${this.fps?p.kills:p.hauled}</b></span>`).join('')+
      `<span class="gearLine">${names(this.person.augments)||'首轮 · 基础装备'}${kit(this.person)?'<br>本轮　'+kit(this.person):''}</span>`
  }
  directions(s,p){
    const el=$('routeKey')
    if(!el)return
    const a=s.raid,forced=a.planted>=0||!!(a.bomb&&p.team===a.attacker)
    el.hidden=!!p.dead||a.winner>=0||!!s.range
    if(el.hidden){this.route=null;return}
    if(this.planAt<=s.t||this.route?.forced!==forced){
      this.route=siteRoute(s,p,this.lane)
      // Refresh before crossing a nearby corner at running speed.
      const turn=this.route?.points[0]
      this.planAt=s.t+(turn&&Math.hypot(turn.x-p.x,turn.y-p.y)<24?0:.09)
    }
    const line=this.route
    if(!line){el.hidden=true;return}
    const q=line.points[0]
    let mark=line.arrived?'到达':''
    if(q){
      const turn=Math.atan2(q.y-p.y,q.x-p.x)-this.angle
      const heading=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(turn*4/Math.PI)%8+8)%8]
      mark=heading+(q.jump?' 跳':q.duck?' 蹲':'')
    }
    el.disabled=forced
    el.title=forced?'当前目标':this.touchMode?'切换路线':'切换路线 [Z]'
    set('routeKey',mark+' '+line.name+(forced?'':' ⇄'))
  }
  switchRoute(){
    if(!this.route||this.route.forced)return
    this.lane=1-this.lane;this.planAt=-1
    this.directions(this.state,this.person)
  }
  assisted(){return !this.state?.hex&&this.person?.slot!==4&&(this.keys.has('KeyJ')||this.fire&&!this.manual&&!(this.ads||this.mouseAds))}
  cycleThrow(){
    if(this.person?.pin||this.person?.throwing||this.mouse||this.mouseAds||this.fire||this.tap||this.tapAlt||this.keys.has('KeyJ'))return
    this.throwMode=({long:'medium',medium:'short',short:'long'})[this.throwMode]||'long'
    this.inputChanged=true
  }
  secondary(down,touch=false){
    const scope=!!GUNS[this.person?.gun]?.zoom
    if(scope&&this.prefs?.toggleScope){
      if(down)this.scopeToggle=!this.scopeToggle
      return
    }
    if(touch)this.ads=down
    else this.mouseAds=down
    if(down&&(this.person?.slot===3||this.person?.slot===4))this.tapAlt=true
  }
  zooming(){return !this.person?.work&&(this.scopeToggle||this.ads||this.mouseAds)&&(!this.state?.hex||!!GUNS[this.person?.gun]?.zoom)}
  // The trigger can stay held while a bolt action or reload lowers the
  // sights. Keep input gain proportional to the lens the player sees.
  turnGain(touch=false){
    const scope=this.state?.hex&&GUNS[this.person?.gun]?.zoom
    const zoom=scope&&this.port?.zoom!=null?this.port.zoom:Number(!!this.zooming())
    const hip=touch?.0067:.003,aim=touch?.0035:scope?.00255/scope:.00165
    return (hip+(aim-hip)*zoom)*(this.prefs?.look||1)
  }
  command(cmd){
    if(this.ops.length<8)this.ops.push(cmd)
    this.inputChanged=true
  }
  pressTrigger(){
    this.tap=true
    // Keep the sample the player actually pressed against. A newer room
    // snapshot may arrive between this event and the next animation frame.
    if(!this.fps&&this.phase==='play'&&this.state.mode==='mine'&&Number.isFinite(this.state.t))
      this.hookTime??=Math.max(0,Math.round(1000*this.state.t))
  }
  cycle(dir=1){
    if(!dir)return
    const p=this.person,slots=(dir<0?[5,3,2,1]:[1,2,3,5]).filter(k=>p.guns?.[k])
    // Grenades have a dedicated button. From slot 4, scroll to the next
    // occupied number on that side, wrapping only at the end of the list.
    const next=slots.find(k=>(k-p.slot)*dir>0)??slots[0]
    if(next&&next!==p.slot)this.command('slot:'+next)
  }
  input(){
    const k=a=>Number(this.keys.has(a))
    let x=this.move.x+k('KeyD')-k('KeyA')+k('ArrowRight')-k('ArrowLeft')
    let y=this.move.y+k('KeyS')-k('KeyW')+k('ArrowDown')-k('ArrowUp')
    const c=Math.cos(this.angle),s=Math.sin(this.angle)
    if(this.fps){
      const n=Math.max(1,Math.hypot(x,y))
      ;[x,y]=[(-s*x-c*y)/n,(c*x-s*y)/n]
    }
    const assisted=this.assisted(),hex=!!this.state.hex
    if(this.shopping)return {ops:this.ops,deal:this.state.deal,ax:c,ay:s,pitch:this.pitch}
    let fire=!!(this.tap||this.fire||this.mouse||k('KeyJ')),ads=!!(this.scopeToggle||this.ads||this.mouseAds||this.tapAlt)
    if(hex&&this.person?.slot===4&&fire&&!ads){
      ads=this.throwMode==='short'||this.throwMode==='medium'
      fire=this.throwMode!=='short'
    }
    if(this.fps&&this.phase==='play')this.weaponActions?.trigger(this.sound,this.person,fire)
    const hook=!this.fps&&this.phase==='play'&&this.state.mode==='mine'&&this.tap&&this.hookTime!=null
    const ops=hook?[...this.ops,'hook:'+this.hookTime]:this.ops
    return {x:clamp(x),y:clamp(y),ax:assisted?0:c,ay:assisted?0:s,pitch:this.pitch,ads,deploy:this.reload,
      ops,jump:!!(this.tapJump||k('Space')),walk:!!(k('ShiftLeft')||k('ShiftRight')),crouch:!!(this.crouch||k('ControlLeft')||k('ControlRight')),use:!!(this.use||k('KeyE')),
      fire,dash:!!(this.boost||this.dash||this.mouseDash||!hex&&(k('Space')||k('ShiftLeft')||k('ShiftRight'))||k('KeyK')),
      choice:this.choice,reroll:this.reroll,deal:this.state.deal}
  }
  steer(dt){if(this.fps&&!this.state.hex)this.angle+=(Number(this.keys.has('KeyE'))-Number(this.keys.has('KeyQ')))*dt*3}
  spent(){this.reload=0;this.ops=[];this.hookTime=null;this.tapAlt=this.tapJump=this.tap=this.boost=this.inputChanged=false}
  frame(now){
    if(!this.active)return
    this.raf=requestAnimationFrame(t=>this.frame(t))
    const dt=Math.max(.001,Math.min((now-this.prev)/1000,.18));this.prev=now
    if(!this.state||this.paused||this.phase==='result')return
    if(this.phase==='play')this.steer(dt)
    if(this.game){
      this.elapsed+=dt
      let moved=false
      while(this.elapsed>=1/30&&this.phase!=='result'){
        step(this.game,{[this.me]:this.input()},1/30)
        this.spent();this.elapsed-=1/30;moved=true
        if(this.game.phase!==this.phase){this.accept(snapshot(this.game,this.me));moved=false}
      }
      if(moved)this.accept(snapshot(this.game,this.me))
    }else{
      this.sinceSend+=dt
      if(this.sinceSend>=1/30||this.inputChanged||this.tap||this.boost||this.reload){
        this.send(this.input());this.spent()
        this.sinceSend=this.sinceSend>=1/30?this.sinceSend%(1/30):0
      }
    }
    this.paint(dt,now)
  }
  paint(dt,now){
    this.drawBattle(dt)
    drawn(this,this.fps?this.port?.world:this.mine?.scene?.stage,now)
  }
  drawBattle(dt){
    if(!this.active||this.phase==='result'||this.phase==='mineShop')return
    if(!this.fps&&this.drawMine(dt))return
    if(this.phase!=='intro'&&this.phase!=='play')return
    const args=[this.state,this.me,dt,this.angle,this.touchMode,this.pitch,!!this.zooming()]
    if(!this.noGL){
      try{
        this.port??=new PortView(this.glCanvas,this.canvas,this.state.map,this.prefs)
        this.port.practice=!!(this.game||this.driven)
        this.port.route=this.route
        this.port.render(...args,false,this.game||this.driven?this.elapsed:undefined);return
      }
      catch(error){this.blocked(error)}
    }
  }
  // Builds the harbour behind the card screen so the round starts without a hitch.
  async prepare(){
    if(!this.active||!this.fps||this.noGL||this.phase!=='augment')return
    if(this.port?.warmed&&this.port.map===this.state.map&&this.port.quality===this.prefs?.quality)return
    const {map,deal}=this.state
    const current=()=>this.active&&this.fps&&this.phase==='augment'&&this.state.map===map&&this.state.deal===deal
    try{
      const view=this.port??=new PortView(this.glCanvas,this.canvas,map,this.prefs)
      // Let the card UI process clicks between scene construction, linking
      // and the first offscreen draw. Never paint a stale round after a switch.
      await new Promise(resolve=>requestAnimationFrame(resolve))
      if(!current())return
      const world=await view.compile(this.state,this.me)
      if(!world||!current()||view.world!==world)return
      view.warm(this.state,this.me);view.warmed=true
    }catch(error){if(current())this.blocked(error)}
  }
  blocked(error){
    console.warn('无法显示三维画面',error);this.glCanvas.hidden=this.noGL=true
    if($('noGL'))return
    const box=document.createElement('div');box.id='noGL';box.setAttribute('role','alert')
    box.style.cssText='position:absolute;inset:0;z-index:6;display:grid;place-content:center;gap:12px;padding:24px;text-align:center;background:#0b1014;color:#f0f0ea;font:16px/1.7 system-ui'
    box.innerHTML='<b style="font-size:22px">这台设备打不开 3D 画面</b><span>浏览器没有开启 WebGL 2，所以看不到战场。</span><span>请更新浏览器，或在设置里打开硬件加速，然后刷新页面。<br>也可以换一台手机，用同一个房间号加入。</span><button data-act="pause" style="justify-self:center;padding:10px 26px;border:0;border-radius:8px;background:#ff8a4c;color:#15100c;font:inherit;font-weight:700">返回菜单</button>'
    $('battle').append(box)
  }
  // Builds the mine behind the cards once they are on screen, then draws it.
  drawMine(dt){
    if(this.phase==='augment'&&(this.warm=(this.warm||0)+1)<4||this.noMine)return true
    try{
      this.mine??=new MineView(this.canvas,this.prefs)
      if(this.phase==='augment')this.mine.prepare(this.state,this.me)
      else this.mine.render(this.state,this.me,dt)
    }catch(error){console.error(error);this.noMine=true;this.onToast('这台设备画不出 3D 矿洞，请换个浏览器试试')}
    return true
  }
  bind(){
    const enabled=()=>this.active&&!this.paused&&$('overlay').hidden
    addEventListener('keydown',e=>{
      if(!enabled())return
      if(openingDirection(this,e))return
      if(!this.fps&&['play','augment','mineShop'].includes(this.phase)&&e.code==='KeyE'){
        e.preventDefault();if(!e.repeat)toggleKit(this,'all');return
      }
      if(this.phase==='mineShop'&&!e.repeat){
        const key=e.code,stock=this.state.shop.stock
        const btn=/^Digit[1-4]$/.test(key)?$('ware-'+stock[+key[5]-1]):key==='KeyR'?$('pitSpin'):key==='KeyB'?$('pitBid'):key==='Enter'?$('pitGo'):null
        if(btn&&!(key==='Enter'&&e.target?.closest?.('button'))){e.preventDefault();btn.click()}
        return
      }
      if(this.phase==='augment'&&/^Digit[123]$/.test(e.code)&&!e.repeat)this.choose(+e.code[5]-1)
      if(this.state?.range&&Object.hasOwn(drills,e.code)&&(!this.shopping||e.code==='KeyN')&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
        e.preventDefault()
        if(!e.repeat)this.command('range:'+drills[e.code])
        return
      }
      if(this.state?.hex&&this.shopping){
        if(e.code==='Enter'&&!e.target?.closest?.('button')){
          e.preventDefault()
          if(!e.repeat&&this.phase==='intro')this.command('ready')
        }
        if((e.code==='KeyB'||e.code==='Escape')&&this.phase==='play'){
          store(this,false)
          if(e.code==='KeyB'&&!this.touchMode&&this.fps)captureMouse(this.canvas,{source:'resume'})
        }
        return
      }
      if(this.phase!=='play')return
      if(this.state.hex){
        if(e.code==='KeyZ'){e.preventDefault();if(!e.repeat)this.switchRoute();return}
        if(e.code==='KeyB'){e.preventDefault();if(!e.repeat&&canShop(this.state,this.person)){this.reset();store(this,true)}return}
        if(/^Digit[1-5]$/.test(e.code)){e.preventDefault();if(!e.repeat)this.command('slot:'+e.code[5]);return}
        if(e.code==='KeyQ'){
          e.preventDefault()
          if(e.repeat)return
          const p=this.person,k=this.lastSlot
          if(p?.guns?.[k]||k===4&&Object.values(p?.bag||{}).some(Boolean))this.command('slot:'+k)
          else this.cycle()
          return
        }
        if(e.code==='KeyV'&&this.person?.slot===4){e.preventDefault();if(!e.repeat)this.cycleThrow();return}
        if(e.code==='KeyG'||e.code==='KeyX'||e.code==='KeyV'){e.preventDefault();if(!e.repeat)this.command({KeyG:'drop',KeyX:'bomb',KeyV:'burst'}[e.code]);return}
        if(!e.repeat&&e.code==='KeyE')this.command('take')
        if(!e.repeat&&e.code==='Space')this.tapJump=true
      }
      if(e.code==='Tab'){e.preventDefault();if(!this.state.range&&!e.repeat&&!this.scoresOpen)this.leaderboard();return}
      if(!/^(Key[WASDQERJKF]|Arrow(Up|Right|Down|Left)|Space|ShiftLeft|ShiftRight|ControlLeft|ControlRight)$/.test(e.code))return
      e.preventDefault();if(e.repeat)return
      this.keys.add(e.code);this.inputChanged=true
      if(e.code==='KeyJ')this.pressTrigger()
      if(e.code==='KeyR')this.reload=1
      if(e.code==='KeyF'&&this.fps)this.reload=2
      if(e.code==='KeyK'||!this.state.hex&&['Space','ShiftLeft','ShiftRight'].includes(e.code))this.boost=true
    })
    addEventListener('keyup',e=>{this.openingKeys?.delete(e.code);if(this.keys.delete(e.code))this.inputChanged=true;if(e.code==='Tab'&&this.active)this.leaderboard(false)})
    addEventListener('blur',()=>this.reset())
    const el=$('battle'),playing=()=>enabled()&&this.phase==='play'&&!this.shopping
    el.addEventListener('pointerover',e=>{if(playing()&&!this.fps)previewKit(this,e.target)})
    el.addEventListener('focusin',e=>{if(playing()&&!this.fps)previewKit(this,e.target)})
    el.addEventListener('focusout',()=>{if(playing()&&!this.fps)previewKit(this,null)})
    el.addEventListener('click',e=>{
      const badge=e.target.closest('[data-mkit]')
      if(enabled()&&!this.fps&&badge){
        toggleKit(this,badge.dataset.mkit)
        return
      }
      const trade=e.target.closest('[data-mshop]')
      if(enabled()&&this.phase==='mineShop'&&trade&&!trade.disabled){
        this.command(trade.dataset.mshop)
        this.sound.play('click')
        return
      }
      const drill=e.target.closest('[data-range]')?.dataset.range
      if(drill&&enabled()&&this.state?.range){this.command('range:'+drill);return}
      const item=e.target.closest('[data-store]')
      if(!enabled()||!item||!this.state?.hex)return
      const cmd=item.dataset.store
      if(cmd==='route'){this.switchRoute();return}
      if(cmd==='open'){this.reset();store(this,true);return}
      if(cmd==='close'){
        store(this,false)
        if(this.phase==='play'&&!this.touchMode&&this.fps){
          captureMouse(this.canvas,{source:e.detail===0&&!e.pointerType?'resume':'pointer'})
        }
        return
      }
      if(cmd.startsWith('group:')){this.group=cmd.slice(6);this.inspect=null;store(this,true);return}
      if(item.getAttribute('aria-disabled')!=='true')this.command(cmd)
    })
    this.canvas.addEventListener('wheel',e=>{
      if(playing()&&this.state?.hex){e.preventDefault();this.cycle(Math.sign(e.deltaY))}
    },{passive:false})
    const turn=e=>{
      const gain=this.turnGain()
      if(Number.isFinite(e.movementX))this.angle+=e.movementX*gain
      if(Number.isFinite(e.movementY))this.pitch=clamp(this.pitch+(this.prefs?.invert?1:-1)*e.movementY*gain,1.15)
    }
    // Keep #fpsGuard excluded from gameplay mouse/touch input.
    const ignoreMouse=target=>!!target?.closest?.('[data-act],[data-pad],[data-store],[data-range],#fpsGuard,#kitBar,#kitPage,#noGL')
    this.mouseCtrl=createMouseControl({
      el,canvas:this.canvas,playing,wantsLock:()=>this.fps,ignore:ignoreMouse,
      onButton:(button,down)=>{
        if(button===0){
          this.mouse=down
          if(down)this.pressTrigger()
        }else if(button===2){
          if(down){
            if(this.fps)this.secondary(true)
            else this.mouseDash=this.boost=true
          }else{
            this.mouseAds=this.mouseDash=false
          }
        }
        this.inputChanged=true
      },
      onMove:(e,locked,captured)=>{
        if(!this.fps)return
        if(locked)return turn(e)
        // Crossing from a menu into the canvas can deliver the entire
        // desktop pointer delta. Only a drag steers before pointer lock.
        if(this.state?.hex&&!captured&&!(e.buttons&3))return
        if((captured||e.target===this.canvas)&&((e.buttons&3)||!e.buttons&&!this.released))turn(e)
      }
    })
    registerFpsHandler(document,()=>playing()&&this.fps)
    const seen=new WeakSet()
    const mouseDown=e=>{
      if(seen.has(e))return
      seen.add(e)
      if(!playing()||ignoreMouse(e.target))return
      if(e.button!==0&&e.button!==2)return
      this.mouseCtrl.onPointerDown(e)
      if(this.fps)this.onPlayGesture?.()
    }
    const compatDown=e=>{
      if(seen.has(e))return
      seen.add(e)
      this.mouseCtrl.onMouseDown(e)
    }
    const lockedMove=e=>{
      if(seen.has(e))return
      seen.add(e)
      this.mouseCtrl.onLockedMouseMove(e)
    }
    this.canvas.addEventListener('mousemove',lockedMove)
    const motion=e=>{
      if(!playing())return
      const p=this.holds.get(e.pointerId)
      if(e.pointerType==='mouse'&&!p){
        if(seen.has(e))return
        seen.add(e)
        this.mouseCtrl.onPointerMove(e)
        return
      }
      if(!p)return
      const x=e.clientX-p.x,y=e.clientY-p.y,n=Math.max(32,Math.hypot(x,y))
      if(p.kind==='move'){
        this.move={x:x/n,y:y/n}
        if($('stick'))$('stick').style.transform=`translate(${x/n*27}px,${y/n*27}px)`
      }else if(this.fps&&(p.kind==='look'||p.kind==='fire')){
        const gain=this.turnGain(true)
        if(Math.abs(x)+Math.abs(y)>2)this.manual=true
        this.angle+=x*gain;this.pitch=clamp(this.pitch+(this.prefs?.invert?1:-1)*y*gain,1.15);p.x=e.clientX;p.y=e.clientY
      }
    }
    const release=e=>{
      if(seen.has(e))return
      seen.add(e)
      const cancelled=e.type==='pointercancel'||e.type==='lostpointercapture'&&e.pointerType!=='mouse'
      if(cancelled&&playing()&&this.person?.slot===4&&
        (this.holds.get(e.pointerId)?.kind==='fire'||e.pointerType==='mouse'&&(this.mouse||this.mouseAds))){
        this.tap=this.tapAlt=false;this.command('safe')
      }
      if(e.pointerType==='mouse'){
        if(e.type==='pointerup')this.mouseCtrl.onPointerUp(e)
        else if(e.type==='pointercancel')this.mouseCtrl.onPointerCancel(e)
        else if(e.type==='lostpointercapture')this.mouseCtrl.onLostPointerCapture(e)
      }
      const p=this.holds.get(e.pointerId);if(!p)return
      this.holds.delete(e.pointerId);this.inputChanged=true
      if(p.kind==='move'){this.move={x:0,y:0};if($('stick'))$('stick').style.transform=''}
      if(p.kind==='dash')this.dash=false
      if(p.kind==='ads')this.ads=false
      if(p.kind==='use')this.use=false
      if(p.kind==='crouch')this.crouch=false
      if(p.kind==='fire'){this.fire=false;this.manual=false}
    }
    const mouseUp=e=>{
      if(seen.has(e))return
      seen.add(e)
      this.mouseCtrl.onMouseUp(e)
    }
    el.addEventListener('pointerdown',e=>{
      if(!playing()||e.target.closest('[data-act],[data-store],[data-range],#fpsGuard,#kitBar,#kitPage,#noGL'))return
      let kind=e.target.closest('[data-pad]')?.dataset.pad
      if(e.pointerType==='mouse'){
        if(e.button!==0&&e.button!==2)return
        if(!kind){mouseDown(e);return}
      }
      if(!kind)kind=e.clientX<innerWidth*.45?'move':this.fps?'look':'fire'
      e.preventDefault()
      const p={kind,x:e.clientX,y:e.clientY}
      if(!claimPad(this.holds,e.pointerId,p))return
      this.inputChanged=true
      try{el.setPointerCapture(e.pointerId)}catch{}
      if(kind==='move'&&$('joystick')&&e.target.closest('[data-pad]')){
        const r=$('joystick').getBoundingClientRect();p.x=r.left+r.width/2;p.y=r.top+r.height/2;motion(e)
      }
      if(kind==='dash'){this.dash=true;this.boost=true}
      if(kind==='fire'){this.fire=true;this.pressTrigger();this.manual=false}
      if(kind==='ads'){if(this.person?.slot===4)this.cycleThrow();else this.secondary(true,true)}
      if(kind==='reload')this.reload=1
      if(kind==='scan')this.reload=2
      if(kind==='switch')this.cycle()
      if(kind==='grenade'){this.throwMode='long';this.command('slot:4')}
      if(kind==='jump')this.tapJump=true
      if(kind==='drop')this.command(this.state.raid.carrier===this.me?'bomb':'drop')
      if(kind==='crouch')this.crouch=true
      if(kind==='use'){this.use=true;this.command('take')}
    })
    el.addEventListener('pointermove',motion)
    for(const t of ['pointerup','pointercancel','lostpointercapture']){
      el.addEventListener(t,release)
      addEventListener(t,release)
    }
    el.addEventListener('mousedown',compatDown)
    el.addEventListener('mouseup',mouseUp)
    addEventListener('mouseup',mouseUp)
    onSuppressedEvent(document,e=>{
      if(seen.has(e))return
      if(e.type==='pointerdown'){
        if(e.pointerType==='mouse'&&this.fps)mouseDown(e)
      }else if(e.type==='mousedown'){
        if(this.fps)compatDown(e)
      }else if(e.type==='pointermove'){
        if(e.pointerType!=='mouse')return
        seen.add(e)
        if(this.fps&&playing())this.mouseCtrl.onPointerMove(e)
        else this.mouseCtrl.onExternalRelease(e)
      }else if(e.type==='mousemove'){
        if(this.fps)lockedMove(e)
      }else if(e.type==='pointerup'){
        if(e.pointerType==='mouse')release(e)
      }else if(e.type==='mouseup'){
        mouseUp(e)
      }
    })
    document.addEventListener('pointerlockchange',()=>{
      if(!this.active)return
      if(document.pointerLockElement===this.canvas){
        if(!playing()||!this.fps){releaseMouse(this.canvas);return}
        this.released=false
        this.mouseCtrl.onPointerLockChange()
      }else{
        this.released=true
        this.mouseCtrl.onPointerLockChange()
      }
    })
  }
}
