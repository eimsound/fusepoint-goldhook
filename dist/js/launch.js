import {Sound} from './industrial-audio.js'
import {Sound as Festive} from './kit/sound.js'
import {playlistFor,TRACKS} from './recordings.js'
import {Net} from './net.js'
import {LocalNet} from './localnet.js'
import {peerChannel} from './peer.js'
import {drawQR} from './qr.js'
import {MODES} from './sim.js'
import {roomPath} from './room.js'
import {doorOf,served} from './doors.js'
import {GAMES,PLAY} from './catalog.js'
import {CARDS as GATHER_CARDS,GROUPS,findSeries,isGather,picture,seriesFor,seatsFor} from './gather/cards.js'
import {GUIDE as GATHER_GUIDE} from './gather/guide.js'
import {marketGuide} from './feast/market-rules.js'
import {poolFor,PROGRAM,CLASSICS,turnsFor} from './relay.js'
import {MAPS,mapChoice,mapPool,W,H} from './fuse-map.js'
import {readyMap} from './fuse-ready.js'
import {TIERS,book} from './expansion.js'
import {RUNES} from './runes.js'
import {icon} from './icons.js'
import {scene,SCENE_CSS} from './shell/scenes.js'
import {buzz,canBuzz,canFull,enterFull,guard,isFull,keepAwake,toggleFull} from './shell/device.js'
import {protectMatch} from './shell/match-navigation.js'
import {protectFpsKeys} from './shell/keyboard-lock.js'
const game=document.body.dataset.game,fps=game==='fuse',info=GAMES[game]
const $=id=>document.getElementById(id)
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const button=(act,t,style='',i='')=>`<button data-act="${act}" class="${style}">${i?icon(i):''}${t}</button>`
const circ=(act,i,label)=>`<button data-act="${act}" class="round" title="${label}" aria-label="${label}">${icon(i)}</button>`
const badge=k=>`<span class="badge ${k}">${icon(k)}</span>`
import {portraits} from './shell/booth.js'
portraits(document.documentElement)
const SKINS=info.skins
const portrait=index=>{const s=SKINS[index]||SKINS[0];return `<span aria-hidden="true" class="portrait ${s.coat?'kin':''}" ${s.coat?`style="--coat:${s.coat};--trim:${s.trim};--face:var(--face${+index||0},none)"`:''}>${s.coat?'':s.code}</span>`}
const pick=arr=>arr[Math.random()*arr.length|0]
const shuffled=arr=>{let a=[...arr];for(let i=a.length-1;i;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const read=(k,def,scope=game)=>{try{return JSON.parse(localStorage.getItem(scope+':'+k))??def}catch{return def}}
function write(k,v,scope=game){try{localStorage.setItem(scope+':'+k,JSON.stringify(v))}catch{}}
const modes=info.modes,diff={easy:'手下留情',normal:'正常发挥',hard:'六亲不认'}
const funnyName=()=>pick(['干饭','抢座','蹭饭','守岁','抢红包','包饺子','剥蒜','嗑瓜子','掌勺','劝酒','打麻将','放炮仗'])+pick(['冠军','大王','积极分子','小能手','钉子户','第一名','气氛组','传人'])
// Name, face and preferences follow the player through all four games.
const firstVisit=!read('profile',null,'club')&&!read('profile',null)
const user=read('profile',null,'club')||read('profile',{name:funnyName(),skin:Math.random()*SKINS.length|0})
if(!SKINS[user.skin])user.skin=0
const prefs={music:true,sfx:true,announcer:true,followRecoil:true,toggleScope:false,touch:false,buzz:true,look:1,invert:false,steady:true,quality:'auto',...read('prefs',{}),...read('prefs',{},'club')}
const levels={music:'musicVolume',sfx:'fxVolume'}
for(const [id,fallback] of [['musicVolume',.8],['fxVolume',1]]){
  if(!Number.isFinite(prefs[id])||prefs[id]<.01||prefs[id]>1)prefs[id]=fallback
}
const saveUser=()=>write('profile',user,'club')
if(firstVisit)saveUser()
const stats=read('stats',{games:0,wins:0,rounds:0,best:0,xp:0,recents:[]})
stats.mastery??={}
function level(){
  const n=Math.floor(Math.sqrt(stats.xp/15))
  const titles=info.festive?['小孩那桌','剥蒜学徒','端盘子的','掌勺帮手','嗑瓜子选手','牌桌常客','红包猎手','酒桌老将','半个主桌','全村主桌']:fps?['见习队员','斥候','突击手','观察员','护卫','先锋','队长','战术专家','精英','王牌']:['见习矿工','技术员','钻探工','领班','勘探员','工程师','矿务总监','地质专家','采矿专家','首席工程师']
  return {n:n+1,title:titles[Math.min(n,titles.length-1)],progress:stats.xp-15*n*n,need:15*(2*n+1)}
}
const sound=info.festive?new Festive():new Sound()
const query=new URLSearchParams(location.search)
const route=game==='party'&&(query.get('mode')||query.get('act'))
const single=PROGRAM.includes(route)?route:null
const series=game==='party'&&!single&&seriesFor(query.get('series'))
let tab=single&&isGather(single)?GATHER_CARDS[single].group:0
const hosted=/^https?:$/.test(location.protocol)&&!document.body.hasAttribute('data-standalone')
let transport=query.get('peer')==='1'||!hosted?'peer':'server',afar=false
// On a plain web host nobody runs rooms, so the players' own devices do.
const settled=hosted?served().then(ok=>{if(!ok){afar=true;if(transport==='server')transport='peer'}}):Promise.resolve()
let config={bots:info.bots,difficulty:'normal',modes:[...modes],...read('config',{})}
if(!Array.isArray(config.modes)||!config.modes.length||config.modes.some(k=>!modes.includes(k)))config.modes=[...modes]
if(fps){
  const n=Number(query.get('rounds')||config.rounds)
  config.rounds=[4,12,24].includes(n)?n:12
  config.rules=(query.get('rules')||config.rules)==='classic'?'classic':'hex'
  config.teams=config.teams||{}
}
if(fps||game==='party')config.map=mapChoice(query.get('map')||config.map)
if(game==='party'){
  config.pool=single?[single]:series?series.ids.slice():poolFor(config.pool)
  config.order=series?'fixed':['random','fixed'].includes(config.order)?config.order:'vote'
  config.turns=series?0:[0,3,5,7].includes(Number(config.turns))?Number(config.turns):5
}
if(game==='feast')config.length=config.length==='quick'?'quick':'full'
let edit,skin,screen='home',dialog='',room=null,net=null,me=null,connecting=false
// This choice belongs to the local practice sheet, never a saved playlist
// or a room. The normal comeback rule still applies in a mixed match.
let nianPractice='beast'
const soloNian=()=>!room&&game==='party'&&edit?.pool?.length===1&&edit.pool[0]==='nian'
let lastSolo,toastTimer,fieldGuide='modes',reconnect=false,seated=new Set(),queueTimer
let errorText='',joinCode='',lastSound
let seat=null,invited=''
let battle=null,backdrop=null,set=null,mounted=false,controls=()=>'',waiting=null
const host=()=>!!room&&me===room.host
const solo=()=>!room
const botNames=SKINS.map(s=>s.name)
const syncMatch=protectMatch({current:()=>screen==='battle'?battle:null,dialog:()=>dialog,pause,resume:hide,toast})
const fpsKeys=protectFpsKeys({current:()=>screen==='battle'?battle:null,dialog:()=>dialog,enterFull,onChange:renderFpsGuard,toast})
function fpsGuardView(st,inline=false){
  if(!st||st.state==='off')return null
  // Keep the full explanation in the pause and store panels. The live
  // shortcut sits under the corner controls, away from the objective.
  if(!inline){
    if(st.state==='ready')return null
    if(st.state==='locked')return {cls:'ok',html:`<span>${icon('shield',14)}防误关已开 · Esc 退出</span>`}
    if(st.state==='locking')return {cls:'busy',html:`<span>正在开启防误关…</span>`}
    const retry=st.state==='denied'
    const action=retry||st.state==='windowed'
      ?`<button data-act="fpsProtect" aria-label="${retry?'重试':''}全屏防误关">${icon('full',13)}${retry?'重试':'全屏防误关'}</button>`:''
    return {cls:'warn',html:`<span>Ctrl+W 可能关页</span>${action}`}
  }
  if(st.state==='locked')return {cls:'ok',html:`<span>${icon('shield',15)}已全屏防误关（按 Esc 可退出）</span>`}
  if(st.state==='ready')return {cls:'ok',html:`<span>${icon('shield',15)}已全屏 · 回到实战后自动启用防误关（Esc 可退出）</span>`}
  if(st.state==='locking')return {cls:'busy',html:`<span>${icon('shield',15)}正在启用全屏防误关…</span>`}
  if(st.state==='windowed')return {cls:'warn',html:`<span>窗口模式按 Ctrl+W 会关闭标签页</span><button data-act="fpsProtect">${icon('full',15)}全屏防误关</button>`}
  if(st.state==='denied')return {cls:'warn',html:`<span>${st.reason==='fullscreen'?'未能进入全屏，Ctrl+W 仍可能关闭标签页':'按键锁未获授权，Ctrl+W 仍可能关闭标签页'}</span><button data-act="fpsProtect">${icon('full',15)}重试全屏防误关</button>`}
  if(st.state==='insecure')return {cls:'warn',html:`<span>非 HTTPS / localhost 无法锁定 Ctrl+W，蹲走请勿按 Ctrl+W</span>`}
  return {cls:'warn',html:`<span>当前浏览器不支持键盘锁，全屏下 Ctrl+W 仍可能关闭标签页</span>`}
}
function paintFpsGuard(el,view,base){
  if(!el)return
  if(!view){el.hidden=true;el.innerHTML='';return}
  el.hidden=false;el.className=base+' '+view.cls;el.innerHTML=view.html
}
function renderFpsGuard(st){
  paintFpsGuard($('fpsGuard'),fpsGuardView(st,false),'fpsGuard')
  paintFpsGuard($('fpsStoreGuard'),fpsGuardView(st,true),'fpsInlineGuard')
  paintFpsGuard($('fpsPauseGuard'),fpsGuardView(st,true),'fpsInlineGuard')
}
const services={sound,esc,portrait,send:input=>net?.send({type:'input',input}),touch:()=>prefs.touch,prefs,buzz:p=>{if(prefs.buzz)buzz(p)},
  results:finish,onToast:toast,onCrash:crashed,onGuardSync:force=>fpsKeys.sync(force),onPlayGesture:()=>fpsKeys.onGesture(),onPhase:s=>{
    if(dialog==='pause'&&room)hide()
    syncMatch()
    fpsKeys.sync()
    if(info.runes&&(s.phase==='draft'||s.phase==='result')){
      const own=s.lastModeResult.find(v=>v.id===me)
      if(own){
        const record=stats.mastery[s.mode]??={played:0,wins:0,best:0}
        record.played++;record.wins+=Number(fps?s.raid.teams[battle.person.team]>s.raid.teams[1-battle.person.team]:own.rank===1);record.best=Math.max(record.best,own.score)
        write('stats',stats)
      }
    }
  }}
// Called by pages/<id>.js once the 3D half of the page is here. backdrop is an object
// with mount(element) and dispose(), and optionally pose(name), wear(skin), crowd(players, me).
export function attach(parts){
  if(parts.controls)controls=parts.controls
  if(parts.make)battle=parts.make(services)
  // On the way back into a match the menu scene would only be built to be thrown away.
  if(parts.backdrop){backdrop=parts.backdrop;if(screen!=='battle'&&!connecting)stage(true)}
  if(battle&&waiting){const go=waiting;waiting=null;if(dialog==='loading')hide();go()}
}
function whenReady(go){
  if(battle)return go()
  waiting=go;modal('loading','马上就好',`<div class="busy" aria-hidden="true"></div><p class="center note">正在搬桌椅、挂灯笼，第一次打开会久一点。</p>`,false,null)
  setTimeout(()=>{if(waiting===go&&dialog==='loading')modal('loading','网有点慢',`<p class="center note">东西还没搬完。可以再等等，或者重新打开页面。</p>${button('reload','重新打开','btn','random')}`,false,null)},25000)
}
// The drawn poster stays until the canvas behind it holds a real picture: more than one
// colour, read in the same frame it was painted.
function painted(view,done){
  const c=document.createElement('canvas');c.width=c.height=8;const g=c.getContext('2d',{willReadFrequently:true})
  const look=()=>{
    if(!mounted)return
    const from=view.querySelector('canvas');let a=null
    if(from?.width){g.clearRect(0,0,8,8);g.drawImage(from,0,0,8,8);a=g.getImageData(0,0,8,8).data}
    if(a){let lo=255,hi=0;for(let i=0;i<a.length;i+=4){const v=a[i]+a[i+1]+a[i+2];lo=Math.min(lo,v);hi=Math.max(hi,v)}if(hi-lo>24)return done()}
    requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
}
function stage(on){
  if(!backdrop||on===mounted)return
  mounted=on
  try{
    if(on){const view=$('stage').querySelector('.view'),live=()=>{if(mounted)document.body.classList.add('live')},shown=set=backdrop.mount(view,{sound,exhibit:battle?.exhibit?.(config)})
      view.addEventListener('webglcontextlost',()=>document.body.classList.remove('live'),true)
      if(shown?.then)shown.then(live,()=>{backdrop=null;mounted=false});else painted(view,live)
      backdrop.wear?.(user.skin);poseStage()}
    else{(set?.dispose?set:backdrop).dispose();set=null;document.body.classList.remove('live')}
  }catch(err){console.warn('背景已停用',err);backdrop=null;document.body.classList.remove('live')}
}
function poseStage(){backdrop?.pose?.(['profile','door'].includes(dialog)?'mirror':screen==='room'?'crowd':'home');if(screen==='room'&&room)backdrop?.crowd?.(room.players,me)}
function toast(msg,ms=2400,busy=false){
  clearTimeout(toastTimer)
  const el=$('toast');el.hidden=!msg;el.textContent=msg;el.classList.toggle('busyToast',busy)
  toastTimer=setTimeout(()=>el.hidden=true,ms)
}
function show(which){
  screen=which;document.body.dataset.screen=which
  for(const id of ['home','room','battle'])$(id).hidden=id!==which
  $('stage').hidden=which==='battle'
  stage(which!=='battle');poseStage()
  keepAwake(which!=='home')
  if(which!=='battle'){
    battle?.stop();syncMatch();fpsKeys.sync()
    sound.scene(which==='room'?'lobby':'menu')
    sound.theme?.(game)
  }
}
function panel(title,body,wide=false,close='close'){
  return `<section class="panel ${wide?'wide':''}"><header><h2>${title}</h2>${close?`<button class="close" aria-label="关闭" data-act="${close}">${icon('x')}</button>`:''}</header><div class="content">${body}</div></section>`
}
function modal(key,title,body,wide=false,close='close'){
  const el=$('overlay'),keep=dialog===key,pos=keep?el.scrollTop:0
  const optionList=keep?el.querySelector('.gOptions.older'):null
  const optionY=optionList?.scrollTop
  const focused=optionList?.contains(document.activeElement)?document.activeElement.dataset.act:null
  dialog=key;el.hidden=false;el.dataset.kind=key;el.innerHTML=panel(title,body,wide,close)
  el.scrollTop=pos
  if(optionY!=null){
    const list=el.querySelector('.gOptions.older')
    if(list){
      list.scrollTop=optionY
      if(focused)Array.from(list.children).find(q=>q.dataset.act===focused)?.focus({preventScroll:true})
    }
  }
  if(keep)el.firstElementChild.style.animation='none'
  el.setAttribute('role','dialog');el.setAttribute('aria-label',title)
  $(screen).inert=true;poseStage()
}
function hide(){
  if(connecting){connecting=false;disconnect()}
  if(sound.preview){sound.preview=null;sound.setMusic(prefs.music,prefs.musicVolume)}
  clearInterval(queueTimer);waiting=null
  $('overlay').hidden=true;$('overlay').replaceChildren()
  for(const id of ['home','room','battle'])$(id).inert=false
  // Quit also closes the pause panel. Wait for the destination screen before rearming.
  const wasPause=dialog==='pause'
  if(wasPause)battle?.pause(false)
  const mirror=['profile','door'].includes(dialog)
  dialog='';if(mirror)backdrop?.wear?.(user.skin)
  if(wasPause)queueMicrotask(()=>{syncMatch();fpsKeys.sync(true)})
  else if(screen==='battle')fpsKeys.sync(true)
  poseStage()
}
function updateAudio(){
  sound.setMusic(prefs.music,prefs.musicVolume);sound.setSfx(prefs.sfx,prefs.fxVolume);write('prefs',prefs,'club')
  write('prefs',prefs)
  if(dialog==='settings'&&$('previewMusic'))$('previewMusic').disabled=!prefs.music
  if(dialog==='settings'||dialog==='pause')for(const id of Object.keys(levels)){
    const slider=$(levels[id])
    if(!slider)continue
    const value=prefs[id]?Math.round(prefs[levels[id]]*100):0
    slider.value=value;slider.setAttribute('aria-valuetext',value+'%')
    $(id+'Level').textContent=value+'%'
    const sw=$(id+'Switch')
    sw.classList.toggle('on',!!prefs[id]);sw.setAttribute('aria-checked',!!prefs[id])
  }
  const on=prefs.music||prefs.sfx
  if($('tools').dataset.audio===String(on))return
  $('tools').dataset.audio=on
  $('tools').innerHTML=`<a class="round" href="${hosted?'./':'index.html'}" title="所有游戏" aria-label="所有游戏">${icon('home')}</a>`+circ('mute',on?'sound':'mute',on?'静音':'打开声音')+(canFull?circ('full','full','全屏'):'')+circ('settings','gear','游戏设置')
}
function identity(){
  $('identity').innerHTML=button('profile',`<span class="avatar">${portrait(user.skin)}</span><span>${esc(user.name)}</span><small class="lv">Lv.${level().n}</small>${icon('edit',17)}`,'profile')
}
import {VERBS} from './verbs.js'
function home(){
  hide();show('home');identity()
  if(single||series){
    const selected=config.pool.length===1?PLAY[config.pool[0]].name:null
    const title=selected||findSeries(config.pool)?.name||info.name
    const stamp=document.querySelector('.wordmark')
    stamp.style.setProperty('--glyphs',[...title].length)
    stamp.classList.add('gWordmark')
    document.title=title+' · 年味派对'
    document.querySelector('.wordmark small').textContent=selected?'年味派对 · 单项玩法':series?'年味派对 · 团建专场':'年味派对 · 自选玩法'
    document.querySelector('.wordmark h1').innerHTML=[...title].map(c=>'<i>'+esc(c)+'</i>').join('')
    document.querySelector('.wordmark p').textContent=selected?VERBS[config.pool[0]]:findSeries(config.pool)?'五关连玩 · '+PLAY[config.pool[0]].name+' 开场':'已选 '+config.pool.length+' 个玩法'
  }
  $('menu').innerHTML=button('create',info.host,'btn primary','plus')+button('join','输房间号','btn secondary','join')+button('quick',info.quick,'btn secondary',info.icon)+(fps?button('classic','经典 CS','btn secondary','scope'):'')+button('custom','练习设置',fps?'btn secondary':'custom','sliders')
  $('extras').innerHTML=(fps?button('range','试枪场','glass','scope'):'')+button('guide',info.guide,'glass','book')+button('records','我的战绩','glass','medal')
}
// The picker doubles as the front door for friends who scanned a code.
function profile(door=false){
  skin=user.skin
  const taken=new Map((room?.players||[]).filter(p=>p.id!==me&&!p.bot).map(p=>[p.skin,p.name]))
  modal(door?'door':'profile',door?'欢迎，先挑个人':info.festive?'你是哪位亲戚':'个人资料',`${door?`<p class="doorCode">${icon('join',18)}正要进 <b>${esc(joinCode)}</b> 号房间</p>`:''}
    <div class="skinGrid">${SKINS.map((s,i)=>`<button class="skin ${i===skin?'chosen':''} ${taken.has(i)?'taken':''}" data-act="skin:${i}" aria-label="${s.name}">${portrait(i)}${s.coat?`<small>${taken.has(i)?esc(taken.get(i)):s.name}</small>`:''}</button>`).join('')}</div>
    <div class="nameRow"><input id="nickname" maxlength="10" autocomplete="off" enterkeyhint="done" value="${esc(user.name)}" aria-label="游戏昵称" placeholder="大家怎么叫你">${button('dice','','smallbtn','random')}</div>
    ${button(door?'enter':'saveProfile',door?'进门坐下':'就是我了','btn',door?'join':'check')}`)
}
const toggle=(id,name)=>`<div class="setting"><span>${name}</span><button class="switch ${prefs[id]?'on':''}" role="switch" aria-checked="${prefs[id]}" aria-label="${name}" data-act="toggle:${id}"></button></div>`
function volumeRow(id,name){
  const value=prefs[id]?Math.round(prefs[levels[id]]*100):0
  return `<div class="setting audioLevel"><label for="${levels[id]}">${name}</label>
    <input type="range" id="${levels[id]}" data-volume="${id}" min="0" max="100" value="${value}" aria-label="${name}音量" aria-valuetext="${value}%">
    <output id="${id}Level" for="${levels[id]}">${value}%</output>
    <button id="${id}Switch" class="switch ${prefs[id]?'on':''}" role="switch" aria-checked="${prefs[id]}" aria-label="${name}" data-act="toggle:${id}"></button></div>`
}
const audioControls=()=>volumeRow('music','音乐')+volumeRow('sfx','音效')
function previewMusic(){
  if(screen!=='home')return ''
  const choices=playlistFor(game).map(id=>`<option value="${id}" ${id===sound.preview?'selected':''}>${TRACKS[id]}</option>`).join('')
  return `<label class="setting"><span>试听配乐</span><select id="previewMusic" ${prefs.music?'':'disabled'}>${choices}</select></label>`
}
const slider=()=>`<label class="setting"><span>转视角快慢</span><input type="range" id="lookSpeed" min="0.4" max="2.2" step="0.1" value="${prefs.look}" aria-label="转视角快慢"></label>`
function settings(){
  modal('settings','游戏设置',`${audioControls()}${previewMusic()}${canBuzz?toggle('buzz','手机震动'):''}
    ${game==='mine'?'':slider()+toggle('invert','上下视角反过来')}${toggle('steady','减少镜头晃动')}${fps||game==='party'?toggle('announcer','击杀播报')+toggle('followRecoil','准星跟随后坐')+toggle('toggleScope','点按开镜与退镜'):''}${toggle('fps','显示帧率')}
    <div class="setting"><span>画面</span><div class="group">${[['auto','自动'],['low','省电'],['medium','均衡'],['high','清晰']].map(([k,n])=>button('quality:'+k,n,prefs.quality===k?'selected':'')).join('')}</div></div>
    ${toggle('touch','始终显示触屏按键')}
    ${canFull?button('full',isFull()?'退出全屏':'全屏游戏','btn blue','full'):'<p class="note center">苹果手机想全屏，用分享菜单里的「添加到主屏幕」打开。</p>'}${button('close','好了','btn','check')}`)
}
const entry=c=>`<div class="guide"><span class="badge t${c.tier||1}">${icon(c.icon||'star')}</span><div><h3>${c.name}</h3><p>${c.desc}</p></div></div>`
function guide(){
  const pool=room?.settings?.pool??config.pool
  if(game==='party'&&pool?.length===1&&isGather(pool[0])){
    const id=pool[0],a=GATHER_CARDS[id]
    return modal('guide',a.name+'怎么玩',`<div class="gGuide">
      ${picture(id)}<strong>${a.kind} · ${a.min}～10 人 · ${a.seconds} 秒</strong>
      <h3>${a.rule}</h3><p>${GATHER_GUIDE[id]}</p>
      <small>${['auction','seats','harvest'].includes(id)?'':'WASD 或摇杆移动。'}J 或左键${a.j}，K 或右键${a.k}。手机点动作键，换岗后按钮会变。</small>
    </div>`)
  }
  if(game==='party'&&pool?.length===1&&pool[0]==='dance')return modal('guide','谁偷吃了怎么玩',`<div class="stack soft">
    <div><b>两晚一投</b>　每轮熄灯两次，这两晚身份不变。第二轮重新发牌。满 7 人有两名偷吃鬼，人少会补电脑亲戚。</div>
    <div><b>领红包</b>　亮灯时等口令进白框再按。跟对三拍，首个红包翻倍。熄灯后站位打乱，用 WASD 或摇杆走到桌前，左、中、右席各能领一次。</div>
    <div><b>老实人</b>　选一席，按住左键、J 或「查席」。查中得 3 分，有机会缩小范围。每晚只能查一席。</div>
    <div><b>偷吃鬼</b>　混进人群，按住左键、J 或「夹菜」。吃一盘先松手，继续按会再夹一盘，也更容易露馅。被抓会丢掉夹菜分。</div>
    <div><b>看脚印</b>　开灯后全员归位。每次偷吃都会记下动筷时离那一席最近的几个人。捡油罐后贴身按空格或「抹油」可混入假脚印，按住右键、K 或「踮脚」能反抹。</div>
    <div><b>点名投票</b>　对照两列脚印，点名字投票或改票，也能右键冲撞投票。老实人投中加 12 分。平票时入围票保留，再平就不开炮。</div>
  </div>`)
  if(single==='market'&&!room)return modal('guide','抢年货怎么玩',`<div class="stack soft">
    <div><b>先跑一趟</b>　普通货一次交三件基础得 6 分，五件得 15 分。货越多越怕急转弯，按住护货能扶稳。</div>
    <div><b>操作</b>　${marketGuide(prefs.touch||matchMedia('(pointer:coarse)').matches)}</div>
    <div><b>限时订单</b>　姥姥点菜后 17 秒内把指定年货送回家。首位额外得 20 分，其他人额外得 10 分，每人限一次。</div>
    <div><b>特殊事件</b>　红包、活猪、金鲤鱼分别多值 5、15、25 分。最后 16 秒跳上三轮车，结束时在车上得 5 分，随身货物再算双倍。留在场上的货不计分。</div>
  </div>`)
  if(!info.runes)return modal('guide',info.guideTitle,`<div class="group">${button('guideTab:modes','玩法',fieldGuide==='modes'?'selected':'')}${button('guideTab:1',game==='feast'?'祖传秘方':'强化卡',fieldGuide==='modes'?'':'selected')}</div>
    ${fieldGuide==='modes'?`<div class="stack soft"><div>${info.desc}</div><div><b>电脑　</b>${controls(false)}</div><div><b>手机　</b>${controls(true)}</div></div>`:''}
    ${game==='party'&&fieldGuide==='modes'?GROUPS.map(g=>'<details class="gShelf"><summary>'+g.name+'</summary>'+g.ids.map(id=>'<div>'+picture(id)+'<span><b>'+PLAY[id].name+'</b><p>'+GATHER_GUIDE[id]+'</p></span></div>').join('')+'</details>').join(''):''}
    <div class="modeGrid">${(fieldGuide==='modes'?info.rules().filter(q=>!isGather(q.icon)):info.cards()).map(entry).join('')}</div>`,true)
  const deck=book(game)
  const effects=Object.entries(deck).filter(([k,c])=>c.tier===Number(fieldGuide)).map(([k,c])=>`<div class="guide"><span class="badge t${c.tier}">${icon(c.icon)}</span><div><h3>${c.name}</h3><p>${c.desc}</p></div></div>`).join('')
  const explanation=`<div class="stack soft">
    <h3>${MODES[game].name}</h3><div>${MODES[game].desc}</div>
    <div><b>电脑　</b>${controls(false)}。按住 Tab 查看排名。</div>
    <div><b>手机　</b>${controls(true)}</div>
    ${game==='mine'?'<div><b>看准星</b>　金色圈标出先碰到的矿，青色圈提示截胡或拦截。金块 11 分，红宝石 19 分，铂金矿 29 分，勘探器 44 分。带星的虚线圈会提前 1 秒预告新矿。</div><div><b>敲原石</b>　直接拉回得 2 分，绿区敲开能取金，第三轮能取红宝石。连抓每件多加 2 分，最多加 8 分。最后一钩只要在倒计时结束前出手就能拉完。</div>':''}
    <div>${fps?'海克斯爆破每轮三选一，可逐格刷新，强化跨半场叠加。经典 CS 没有海克斯、冲刺和声呐。短赛 4 轮，打完两轮换边。标准和竞技分别为 12 轮抢 7、24 轮抢 13，平分加赛 6 轮。':'首轮用基础钩。第 2 至 6 轮开挖前各选一次海克斯，每格可刷新一次，金色刷新会升一阶。海克斯持续到终局。商店每次可买两件单轮装备，转轮花 3 票，余票保留。第 3、6 轮开挖前有竞拍，只有赢家付款。'}</div>
    <div>${fps?'每半场以 $800 开局，上限 $16000。清场或守住得 $3250，引爆或拆除得 $3500。失利补偿从 $1900 起每输一轮加 $500，封顶 $3400，赢一轮只退一档。下包后被拆，进攻方每人多得 $600。每击倒一名进攻方，防守方每人得 $50。时间耗尽时存活的进攻方没有补偿。开打后 20 秒内可在出生点购买。按住 E 安装，40 秒后引爆，爆炸会伤人。拆除 10 秒，有工具减半。进攻 115 秒。两种规则的计时、经济与枪械相同。':'下钩视作普攻和主技能，召回是位移。用矿石价值结算伤害类强化，入库触发击倒类强化。总分最高者获胜。'}</div>
    ${fps?'':'<div><b>我的装备</b>　电脑悬停图标看效果，按 E 展开全部。手机点图标查看，点书本打开清单。查看时比赛继续。准星分数包含装备与连击，快收和暴击另算。</div><div><b>商店操作</b>　再次点按已购装备可退货。键盘 1 至 4 选购，R 转轮，B 出价，回车准备或返回修改。</div>'}
    <div class="note">${fps?'射程和移速按场内距离计算。':'距离和速度按矿区坐标计算。'}100 技能急速可让基础冷却时间减半。</div>
  </div>`
  modal('guide',info.guideTitle,`<div class="group">${button('guideTab:modes','规则',fieldGuide==='modes'?'selected':'')}${[1,2,3].map(t=>button('guideTab:'+t,TIERS[t],+fieldGuide===t?'selected':'')).join('')}</div>${fieldGuide==='modes'?explanation:'<div class="modeGrid">'+effects+'</div>'}`,true)
}
function records(){
  const lv=level()
  modal('records','我的战绩',`<div class="career"><div class="setting"><b>Lv.${lv.n} · ${lv.title}</b><span>${lv.progress} / ${lv.need} 经验</span></div><div class="xpbar"><i style="width:${100*lv.progress/lv.need}%"></i></div></div>
    <div class="stats">${[[stats.games,'完赛'],[stats.wins,fps?'胜利':'夺冠'],[stats.rounds,'回合'],[stats.xp,'总积分']].map(([n,k])=>`<span><strong>${n}</strong>${k}</span>`).join('')}</div>
    <div class="stack"><h3>单局最高　${(info.runes?stats.mastery[game]?.best:stats.best)||0} 分</h3>
    <div class="mastery">${(info.runes?modes:[]).map(k=>{const v=stats.mastery[k];return `<div class="row ${v?.wins?'won':''}">${badge(k)}<div><b>${MODES[k].name}</b><small>${v?v.wins+' 胜 / '+v.played+' 场':'待挑战'}</small></div></div>`}).join('')}</div></div>
    <div class="soft stack">${stats.recents.length?stats.recents.map(r=>`<div class="setting"><span>${r.room?'房间赛':'练习赛'} · ${r.total} 轮</span><span>第 ${r.rank} 名　${r.points} 分</span></div>`).join(''):'还没打完一局。先练练手，亲戚来了好显摆。'}</div><p class="center note">战绩只存在这台设备上</p>${button('close','知道了','btn')}`)
}
// Use the supplied district thumbnails and keep diagrams for the original arenas.
function mapSelector(){
  const notes={deck:'双侧通道 · 集装箱',oasis:'交错小巷 · 集市',bells:'中庭绕后 · 拱廊'}
  const random=edit.map==='random'
  const pool=mapPool(edit.rules==='classic')
  const cards=Object.entries(MAPS).filter(([id])=>pool.includes(id)).map(([id,m])=>{
    if(m.imported)return `<button class="districtCard" data-act="map:${id}" aria-pressed="${edit.map===id}">
      <img src="data:image/webp;base64,${m.preview}" alt=""><b>${m.name}</b>
      <small>${id==='de_dust2'?'DUST II':id.slice(3).toUpperCase()}</small></button>`
    const walls=m.walls.map(o=>`<rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" rx="12" fill="${o.kind==='crate'?'#c78759':'#ffdd99'}"/>`).join('')
    const sites=m.sites.map(({x,y,r,name})=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${name==='A'?'#f7b938':'#59dbc8'}"/><text x="${x}" y="${y+34}" text-anchor="middle" fill="#341825" font-size="101" font-weight="900">${name}</text>`).join('')
    return `<button data-act="map:${id}" aria-pressed="${edit.map===id}">
      <svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${walls}${sites}</svg>
      <b>${m.name}</b><small>${notes[id]}</small>
    </button>`
  }).join('')
  return `<div class="setting"><span>爆破地图</span><button class="randomMap" data-act="map:random" aria-pressed="${random}">${icon('random',18)} 随机选图</button></div>
    <div class="mapCards">${cards}</div>
    <small class="mapCredit">九图完整版 · 整理自 ETO-ze / dust2-web · 原地图归 Valve 及各创作者所有</small>`
}
function gameOptions(){
  const group=(action,items,key)=>'<div class="group wrap">'+items.map(([id,label])=>button(action+':'+id,label,key===id?'selected':'')).join('')+'</div>'
  if(fps){
    const roster=room?room.players.filter(p=>!p.bot):[{id:'you',name:'我的队伍'}]
    const teams=roster.map((p,i)=>`<div class="setting"><span>${esc(p.name)}</span>${group('squad'+i,[[-1,'自动'],[0,'一队 · 先攻'],[1,'二队 · 先守']],edit.teams?.[p.id]??-1)}</div>`).join('')
    const classic=edit.rules==='classic'
    return `<div class="setting"><span>规则</span>${group('rules',[['hex','海克斯爆破'],['classic','经典 CS']],edit.rules||'hex')}</div>
      <small class="note">${classic?'没有海克斯、冲刺和声呐，只比枪法、道具和经济。':'沿用经典规则，每轮多选一张海克斯。'}</small>
      <div class="setting"><span>赛制</span>${group('rounds',[[4,'短赛 4 轮'],[12,'标准 12 轮'],[24,'竞技 24 轮']],edit.rounds||12)}</div>
      <small class="note">${edit.rounds===4?'两轮换边，平分不加赛。':'半场换边，平分加赛 6 轮。'+(classic?'':'换边保留海克斯。')} 队伍满员后自动平衡。</small>${teams}${mapSelector()}`
  }
  const maps=edit.pool?.includes('fuse')?`<details class="poolLine"><summary><b>爆破地图</b>　${MAPS[edit.map]?.name||'随机选图'}</summary>${group('map',[['random','随机'],...Object.entries(MAPS).map(([id,m])=>[id,m.name])],edit.map||'random')}</details>`:''
  if(game==='feast')return `<div class="setting"><span>席面</span>${group('length',[['quick','快席三幕'],['full','整席五幕']],edit.length||'full')}</div>
    <small class="note">${edit.length==='quick'?'约五分钟。前面两幕随机抽、随机排，年兽压轴。最后一幕算两份。':'约八分钟。前四幕换顺序，年兽压轴。最后一幕算两份。'}</small>`
  if(game!=='party')return maps
  const role=soloNian()?`<div class="setting"><span>练习身份</span>${group('nianSide',[['beast','年兽'],['villager','村民']],nianPractice)}</div>`:''
  const turns=edit.pool.length?turnsFor(edit.pool,edit.turns):0
  const source=room?room.players.filter(p=>!p.bot).length:1
  const n=source+edit.bots
  const needs=Math.max(n,...edit.pool.filter(isGather).map(id=>seatsFor(id,n)))-n
  const set=findSeries(edit.pool)
  const headline=set&&edit.order==='fixed'&&turns===5?set.name+' · '+turns+' 局':'已选 '+edit.pool.length+' / '+PROGRAM.length+' 项'
  const about=!edit.pool.length?'选一项或一组即可开始':needs?'部分关卡会临时补 '+needs+' 位电脑，结束后离场。':''
  const list=tab===GROUPS.length?PROGRAM.filter(id=>!isGather(id)):GROUPS[tab].ids
  const options=[...GROUPS.map(g=>g.name),'原有玩法']
  return `${role}<div class="gPlan">
    <div class="gPresets"><b>选玩法</b><strong>${headline}</strong><div>
      ${button('preset:all','全选')}${button('preset:classic','经典七关')}${button('playlist:mix','推荐混搭')}${button('preset:clear','清空')}</div></div>
    <div class="gTabs" role="group" aria-label="玩法分类">${options.map((name,i)=>'<button data-act="shelf:'+i+'" data-slot="button" aria-pressed="'+(tab===i)+'">'+name+'</button>').join('')}</div>
    <div class="gOptions${tab===GROUPS.length?' older':''}">${list.map(id=>{
      const g=PLAY[id],picked=edit.pool.includes(id)
      return '<button data-act="pool:'+id+'" data-slot="button" aria-pressed="'+picked+'">'+(picture(id)||icon(g.icon,21))+'<span><b>'+g.name+'</b>'+(isGather(id)?'<small>'+g.tag+'</small>':'')+'</span><i>'+icon('check',15)+'</i></button>'
    }).join('')}</div>
    <div class="gRun"><span>${about}</span>${tab<GROUPS.length?button('playlist:'+(tab+1),'只玩这五关','runThese','forward'):''}</div>
  </div>
  <div class="poolLine"><b>打几局</b>${group('turns',[['3','3 局'],['5','5 局'],['7','7 局'],['0','全部']],String(edit.turns??5))}</div>
  <div class="poolLine"><b>依次开局</b>${group('order',[['vote','大家投票'],['random','随机抽取'],['fixed','按顺序']],edit.order)}</div>
  ${edit.pool.length&&edit.order==='fixed'?'<small class="gSummary">'+edit.pool.slice(0,Math.min(turns,7)).map(id=>PLAY[id].name).join(' → ')+(turns>7?' …':'')+'</small>':''}${maps}`
}
function setup(){
  const maxBots=room?10-room.players.filter(p=>!p.bot).length:9
  edit.bots=Math.max(room?0:1,Math.min(maxBots,edit.bots))
  modal('custom',room?'房间规则':'练习设置',`<div class="soft"><h3>${fps&&edit.rules==='classic'?'经典 CS':info.name} · ${fps?edit.rounds||12:game==='feast'?(edit.length==='quick'?3:5):game==='party'?(edit.pool.length?turnsFor(edit.pool,edit.turns):0):info.rounds||edit.pool?.length||0} ${info.runes?'轮':info.rounds||game==='feast'?'幕':'局'}</h3><p class="note">${fps&&edit.rules==='classic'?'九张 CS 地图，五对五攻防。攒钱买枪，进 A 或 B 下包，守方拆除或守到时间耗尽。':info.desc}</p></div>
    ${gameOptions()}
    <div class="setting"><span>${info.festive?'电脑亲戚':'电脑玩家'}</span><div class="row">${button('bots:-1','','smallbtn','minus')}<b class="amount">${edit.bots} 位</b>${button('bots:1','','smallbtn','add')}</div></div>
    <div class="setting"><span>电脑脾气</span><div class="group">${Object.keys(diff).map(k=>button('difficulty:'+k,diff[k],edit.difficulty===k?'selected':'')).join('')}</div></div>
    ${button('apply',room?'就这么定':'开始','btn','forward')}`,true)
  if(game==='party')$('overlay').querySelector('[data-act=apply]').disabled=edit.pool.length===0
}
const LINKS={server:'服务器',peer:'好友直连',tabs:'本机多窗口'}
function network(){
  const select=hosted&&!afar?['server','peer']:['peer','tabs']
  const msgs={server:'和群友打开同一个网址，用房间号集合。',peer:afar?'大家的设备直接连在一起，房主别切走页面，也别锁屏。':'经公共服务牵线，两边直接连，需要能上网。所有人都选「好友直连」，房主别切走页面。',tabs:'只限同一设备、同一浏览器的多个窗口。跨设备请选好友直连。'}
  return `<details class="wires" ${transport==='server'||afar&&transport==='peer'?'':'open'}><summary>联机方式：${LINKS[transport]}</summary><div class="group">${select.map(k=>button('network:'+k,LINKS[k],transport===k?'selected':'')).join('')}</div><p class="note">${msgs[transport]}</p></details>`
}
function join(create=false){
  modal(create?'create':'join',create?info.host:'进哪个房间',`${create?'':`<label class="codeBox"><input id="code" inputmode="numeric" pattern="[0-9]*" autocomplete="off" enterkeyhint="go" maxlength="6" value="${esc(joinCode)}" aria-label="6 位房间号"><span class="digits" aria-hidden="true"></span></label>`}
    ${button('connect',create?'建好房间':'进门','btn',create?'plus':'join')}${network()}`)
  if(!create){digits();setTimeout(()=>$('code')?.focus(),60)}
}
function digits(){
  const v=$('code')?.value??'',row=document.querySelector('.digits')
  if(row)row.innerHTML=Array.from({length:6},(_,i)=>`<i class="${i===v.length?'next':''}">${v[i]||''}</i>`).join('')
}
function connect(create){
  if(!create){joinCode=$('code').value.trim();if(!/^\d{6}$/.test(joinCode))return toast('房间号是 6 位数字')}
  if(create)return openRoom(true)
  enter()
}
// Ask which game the number belongs to, so nobody has to know in advance.
async function enter(){
  await settled
  if(transport!=='server'){
    if(hosted&&transport==='peer'&&doorOf(joinCode)!==game){location.href='./'+doorOf(joinCode)+'.html?room='+joinCode+'&peer=1&go=1';return}
    return openRoom(false)
  }
  modal('connecting','敲门中',`<div class="busy" aria-hidden="true"></div>${button('close','算了','pill')}`)
  const code=joinCode
  try{
    const res=await fetch('./api/room/'+code,{cache:'no-store'}),found=await res.json()
    if(dialog!=='connecting')return
    if(!res.ok){join();return toast(found.message||'没找到这个房间',4000)}
    if(!location.pathname.endsWith(found.path)){location.href='.'+found.path+'?room='+code+'&go=1';return}
    if(found.playing)return queueUp(code,found.people)
  }catch{if(dialog!=='connecting')return}
  openRoom(false)
}
function queueUp(code,people){
  modal('queue','里面正打着呢',`<div class="busy" aria-hidden="true"></div><p class="center">${people} 个人正在兴头上。<br>这局打完，门一开就自动进去。</p>${button('close','不等了','pill')}`)
  clearInterval(queueTimer)
  if(transport==='peer'){queueTimer=setTimeout(()=>{if(dialog==='queue')openRoom(false,null,true)},4000);return}
  queueTimer=setInterval(async()=>{
    try{const res=await fetch('./api/room/'+code,{cache:'no-store'});if(dialog!=='queue')return;if(res.status===404){hide();toast('房间已经散了');return}
      if(res.ok&&!(await res.json()).playing&&dialog==='queue'){clearInterval(queueTimer);openRoom(false)}}catch{}
  },2500)
}
function openRoom(create,ticket=null,quiet=false){
  disconnect();connecting=true;errorText=''
  if(!quiet)modal('connecting',ticket?'正在回座位':create?'正在摆桌子':'正在进门',`<div class="busy" aria-hidden="true"></div><p class="center note">${transport==='peer'?'正在和好友牵线…':'马上就好'}</p>${button('close','算了','pill')}`)
  const onEvent=msg=>{if(net===connection)receive(msg,create,ticket)}
  const connection=transport==='server'?new Net(onEvent,ticket):new LocalNet(onEvent,transport==='peer'?peerChannel:undefined,ticket)
  net=connection
}
function disconnect(){
  const old=net;net=null;old?.close()
  room=null;me=null;reconnect=false;seated=new Set();forgetSeat()
}
// A tab remembers its seat, so a reload or a change of game keeps the player in the room.
const SEAT='club:seat'
const rememberSeat=()=>{try{if(net?.ticket)sessionStorage.setItem(SEAT,JSON.stringify({...net.ticket,via:transport,at:Date.now()}))}catch{}}
const forgetSeat=()=>{try{sessionStorage.removeItem(SEAT)}catch{}}
function oldSeat(){
  try{const s=JSON.parse(sessionStorage.getItem(SEAT));if(s&&Date.now()-s.at<42000)return {code:s.code,id:s.id,resume:s.resume,via:s.via}}catch{}
  return null
}
function receive(m,create,ticket){
  if(m.type==='open'){if(!ticket)net.send({type:create?'create':'join',code:joinCode,...user,settings:config})}
  else if(m.type==='room'){
    if(!m.room.settings.modes.every(k=>modes.includes(k)||game==='party'&&CLASSICS.includes(k))){
      if(transport==='server'){rememberSeat();net=null;toast('房主换游戏了，跟上！',9000,true);location.replace('.'+roomPath(m.room.settings)+'?room='+m.room.code);return}
      disconnect();home();toast('房间玩的是别的游戏，请打开对应的那个');return
    }
    const oldHost=room?.host
    const arrival=!room||room.players.filter(p=>!p.bot).length<m.room.players.filter(p=>!p.bot).length
    if(reconnect){toast('回来了，接着玩');reconnect=false}
    room=m.room;me=m.me;rememberSeat()
    if(arrival)sound.play('join')
    if(connecting||(!room.playing&&screen!=='room')){connecting=false;hide()}
    if(!room.playing)lobby()
    else if(oldHost!==room.host&&battle?.phase==='result'&&host())$('phase').querySelector('.actions').innerHTML=button('lobby','返回房间','btn blue')+button('again','再来一局','btn','forward')
  }else if(m.type==='state'&&room){
    if(!battle){if(dialog!=='loading')whenReady(()=>{});return}
    if(screen!=='battle'){hide();show('battle');battle.online(me,room.settings)}
    battle.accept(m.state)
  }else if(m.type==='reconnecting'){battle?.reset?.();reconnect=true;toast(info.festive?'信号断了，电脑先替你抢着，正在往回赶':m.message,45000,true)}
  else if(m.type==='error'||m.type==='close'){
    errorText=m.message||errorText||'房间已断开'
    if(connecting){
      connecting=false;disconnect()
      if(ticket){home();if(invited){joinCode=invited;profile(true)}toast('刚才的座位没了，重新进一下房间');return}
      if(m.message?.includes('正在对战')&&transport!=='tabs')return queueUp(joinCode,'好几')
      if(m.message?.includes('连接不上房间服务器'))transport='peer'
      join(create)
    }
    // Someone who put the phone away too long lands at the door of the same room.
    else if(m.type==='close'){const code=transport==='server'&&room?.code;disconnect();home();if(code){joinCode=code;profile(true)}}
    toast(errorText,4300)
  }
}
const shareable=()=>!!room?.shareUrl&&/^https?:\/\//.test(room.shareUrl)
function lobby(){
  const r=room,local=host(),people=r.players.filter(p=>!p.bot),bots=r.players.length-people.length,link=shareable()
  const slots=Array.from({length:10},(_,i)=>r.players[i])
  const playlist=r.settings.pool?turnsFor(r.settings.pool,r.settings.turns)+' 局 · '+(r.settings.pool.length===1?(PLAY[r.settings.pool[0]]?.name||'单项'):r.settings.order==='fixed'?(findSeries(r.settings.pool)?.name||'按顺序'):r.settings.order==='random'?'随机抽取':'投票选关'):fps?(r.settings.rules==='classic'?'经典 CS · ':'')+(MAPS[r.settings.map]?.name||'随机地图')+' · '+(r.settings.rounds||4)+' 轮':game==='feast'?(r.settings.length==='quick'?'快席三幕':'整席五幕'):r.settings.modes.map(k=>MODES[k]?.name||info.name).join(' · ')
  const owner=r.players.find(p=>p.id===r.host)
  show('room')
  $('room').innerHTML=`<section class="lobby">
    <header><button class="round" data-act="quit" aria-label="离开房间">${icon('back')}</button><h2>${esc(owner?.name||'好友')}的局</h2><div class="row">${canFull?circ('full','full','全屏'):''}${circ('settings','gear','游戏设置')}</div></header>
    <div class="ticket">${link?`<button class="qrThumb" data-act="invite" aria-label="放大二维码"><canvas id="miniQr"></canvas></button>`:''}
      <div class="ticketMain"><small>${link?'扫码，或打开网址输入房间号':'房间号'}</small><button class="roomCode" data-act="copyCode" aria-label="房间号 ${esc(r.code)}，点按复制">${[...r.code].map(d=>`<i>${esc(d)}</i>`).join('')}</button>
      <div class="row">${link?button('share',navigator.share?'发给群友':'复制邀请','pill','copy')+button('invite','大二维码','pill','qr'):button('copyCode','复制房间号','pill','copy')}</div></div></div>
    <div class="roster">${slots.map(p=>p?`<button class="place ${me===p.id?'me':''} ${p.bot?'bot':''} ${seated.has(p.id)?'':'arrive'}" data-act="${me===p.id?'profile':'player:'+p.skin}">${portrait(p.skin)}<b>${esc(p.name)}</b><small>${p.id===r.host?'房主':me===p.id?'我':p.bot?'电脑':'到了'}</small></button>`:`<button class="place empty" data-act="${link?'invite':'copyCode'}">${icon('add')}<small>空位</small></button>`).join('')}</div>
    <div class="lobbyRules"><div class="games" role="group" aria-label="换游戏">${transport==='server'?Object.entries(GAMES).map(([k,g])=>`<button data-act="${local?'swap:'+k:'swapAsk'}" class="${k===game?'selected':''}" aria-pressed="${k===game}">${g.name}</button>`).join(''):''}</div>
      <div class="setting"><span class="note">${people.length} 人到场${bots?'，'+bots+' 位电脑凑数':''} · ${diff[r.settings.difficulty]}${game==='party'||fps||game==='feast'?'<br>'+playlist:''}</span>${button(local?'custom':'guide',local?'改规则':'怎么玩','pill',local?'sliders':'book')}</div></div>
    <footer class="actions">${local?button('start',people.length>1?`${people.length} 人到齐，${info.start.split('，').pop()}`:info.start.split('，').pop(),'btn primary','forward'):`<strong class="wait"><span class="dots" aria-hidden="true"></span>就等 ${esc(owner?.name||'房主')} 一声令下</strong>`}</footer>
    ${transport==='server'?'':`<p class="note center">${transport==='peer'?`${afar?'':LINKS.peer+' · '}房主别切走页面，也别锁屏`:LINKS.tabs}</p>`}</section>`
  if(link)try{drawQR($('miniQr'),r.shareUrl)}catch{document.querySelector('.qrThumb').hidden=true}
  seated=new Set(r.players.map(p=>p.id))
  backdrop?.crowd?.(r.players,me)
}
function invite(){
  const link=shareable()
  modal('invite','喊人来',`<div class="roomCode big">${[...room.code].map(d=>`<i>${esc(d)}</i>`).join('')}</div>
  ${link?`<canvas id="qr"></canvas><p class="center note">手机相机扫一下就进门。${transport==='peer'?'不在同一个 Wi-Fi 也能来。':'同一个 Wi-Fi 才能连上家里的电脑。'}</p>`:`<div class="soft center">${transport==='peer'?'请好友打开同一份游戏文件，点「输房间号」，选「好友直连」。':'在本机同一浏览器再开一个窗口，选「本机多窗口」并输入房间号。'}</div>`}
  ${button(link?'share':'copyCode',link?navigator.share?'发给群友':'复制邀请':'复制房间号','btn','copy')}`)
  if(link)try{drawQR($('qr'),room.shareUrl)}catch{$('qr').hidden=true}
}
async function share(){
  if(!shareable())return copy(room.code)
  const text=`${user.name} 喊你来玩${info.name}，房间号 ${room.code}`
  if(navigator.share)try{await navigator.share({title:info.name,text,url:room.shareUrl});return}catch(err){if(err?.name==='AbortError')return}
  copy(text+'\n'+room.shareUrl)
}
async function copy(text){
  try{await navigator.clipboard.writeText(text);toast('已复制，粘到群里吧')}catch{
    // Plain http on a home network has no clipboard API.
    const field=document.createElement('textarea');field.value=text;field.style.cssText='position:fixed;top:0;opacity:0';document.body.append(field);field.select()
    let ok=false;try{ok=document.execCommand('copy')}catch{}field.remove()
    if(ok)toast('已复制，粘到群里吧');else prompt('长按复制，发给好友',text)
  }
}
function startPractice(options){
  whenReady(async()=>{
    lastSolo=options
    let chosen=options
    try{
      const wait=setTimeout(()=>modal('loading','正在读取地图','<div class="busy" aria-hidden="true"></div><p class="center note">第一次打开这张图需要多等几秒。</p>',false,null),120)
      try{if(!options.range)chosen=await readyMap(options)}finally{clearTimeout(wait)}
    }catch(error){console.warn(error);hide();toast('地图没有读完，请检查网络或 fuse-maps 文件夹',5000);return}
    hide();disconnect();show('battle');me='you'
    const bots=shuffled(SKINS.map((_,i)=>i).filter(i=>i!==user.skin)).slice(0,options.bots)
    battle.practice(me,[{...user,id:me,bot:false},...bots.map(i=>({id:'bot'+i,bot:true,skin:i,name:botNames[i]}))],chosen)
  })
}
function quick(){
  startPractice({...config,bots:Math.max(1,config.bots),difficulty:stats.games?config.difficulty:'easy'})
}
// Straight into a competitive round, on the chosen map when it is one of the nine.
function classic(){
  startPractice({...config,rules:'classic',rounds:config.rounds||12,bots:9,difficulty:stats.games?config.difficulty:'easy'})
}
function pause(){
  if(dialog||screen!=='battle'||!battle.state||battle.state.phase==='result')return
  if(!room)battle.pause(true);else battle.reset()
  const s=battle.state,now=PLAY[s.relay?.id]||MODES[s.mode]||info
  const wrap=game==='party'&&s.relay&&s.relay.turn<s.relay.total&&(!room||host())
  const between=s.mode==='relay'&&s.phase==='intermission'
  const hint=between?(s.ballot.vote?'选一项投票，倒计时内可以改选。':'倒计时结束后进入下一关。'):
    controls(battle.touchMode,s.mode,s,battle.person)
  modal('pause',room?'歇口气':'已暂停',`<div class="soft"><b>${s.range?'试枪场':s.classic?'经典 CS':now.name}</b><p class="note">${s.range?(battle.touchMode?'点工具栏切换移动靶和护甲，点 B 试装备。':'T 横移靶　Y 靶护甲　N 换阵营　U 补满　H 回位　C 清零　B 试装备')+'<br>':''}${hint}${room?'<br>大家还在打，歇完赶紧回来。':''}</p></div>
    <div id="fpsPauseGuard" class="fpsInlineGuard" hidden></div>
    ${audioControls()}${s.mode==='fuse'?toggle('announcer','击杀播报')+toggle('followRecoil','准星跟随后坐')+toggle('toggleScope','点按开镜与退镜'):''}${s.mode==='fuse'||s.actId==='market'?slider()+toggle('invert','上下视角反过来'):''}${toggle('steady','减少镜头晃动')}
    ${button('close','接着玩','btn','forward')}
    <div class="actions">${wrap?button('wrap',between?'现在结算，刚才一局双倍':'打完这局就结算','pill'):''}${button('quit',s.range?'返回主页':'不玩了','pill')}${!room?button('again','重新开始','pill'):''}</div>`)
  fpsKeys.sync(true)
}
function crashed(kind){
  battle?.stop();syncMatch();fpsKeys.sync();rememberSeat()
  modal('crash',kind==='lost'?'显卡打了个盹':'画面卡住了',`<p class="center">${room?'座位给你留着，电脑先替你打。':'这局没法接着画了。'}<br>点一下，马上回来。</p>${button('reload','重新入席','btn','random')}`,false,null)
}
function finish(s){
  const sorted=[...s.players].sort((a,b)=>info.total(b)-info.total(a))
  const self=sorted.find(p=>p.id===me)
  const place=p=>sorted.findIndex(q=>info.total(q)===info.total(p))+1
  if(!self){
    sound.scene('result','retry')
    const actions=`<div class="actions">${room&&host()?button('lobby','返回房间','btn blue'):button('quit',room?'离开房间':'返回主页','btn blue')}${room&&!host()?'<b class="wait"><span class="dots" aria-hidden="true"></span>等房主再开，下一局就能入席</b>':button('again','再来一局','btn','forward')}</div>`
    $('phase').innerHTML=panel('本场战绩',`<div class="setting"><h3>这桌刚打完</h3><b>下一局就能入席</b></div>
      <div class="scoreList">${sorted.map(p=>`<div class="scoreRow"><strong>${place(p)}</strong>${portrait(p.skin)}<b>${esc(p.name)}</b><small>${esc(p.title||'')}</small><strong>${info.total(p)}</strong></div>`).join('')}</div>${actions}`,true,null)
    return
  }
  const rank=p=>sorted.findIndex(q=>info.total(q)===info.total(p))+1
  const tally=s.raid?.teams
  const tied=fps&&tally[0]===tally[1]
  const verdict=self.verdict
  const joint=s.joint===s.total&&s.joint>1
  const win=verdict!=null?verdict>0:joint?s.cleared===s.total:fps?tally[self.team]>tally[1-self.team]:rank(self)===1
  sound.scene('result',win||battle.banquet?'':'retry')
  const headline=verdict!=null?(verdict===0?'平局':verdict>0?'挑战成功':'未达标，再试一局'):joint?'一起通过 '+s.cleared+' / '+s.total+' 关':fps?(tied?'平局':win?'我方胜利':'我方失利')+'　一队 '+tally[0]+' 比 '+tally[1]+' 二队':win?'今天你最大！':'你拿了第 '+rank(self)+' 名'
  const before=level()
  stats.games++;stats.wins+=+win;stats.rounds+=info.runes?s.stage:s.total;stats.xp+=self.points;stats.best=Math.max(stats.best,self.points)
  stats.recents.unshift({room:!!room,total:info.runes?s.stage:s.total,points:info.total(self),rank:rank(self)})
  stats.recents.length=Math.min(6,stats.recents.length)
  write('stats',stats)
  const actions=`<div class="actions">${room&&host()?button('lobby','返回房间','btn blue'):button('quit',room?'离开房间':'返回主页','btn blue')}${room&&!host()?'<b class="wait"><span class="dots" aria-hidden="true"></span>等房主再开</b>':button('again','再来一局','btn','forward')}</div>`
  if(battle.banquet)return battle.banquet(s,actions)
  sound.play(win?'win':tied||verdict===0?'card':'lose')
  const recap=s.danceRecap?.map((text,i)=>'第 '+(i+1)+' 轮 · '+esc(text)).join('<br>')
  const body=`<div class="setting"><h3>${headline}</h3><b>${verdict!=null||joint?'':'个人第 '+rank(self)+' 名 · '}${info.total(self)} 分</b></div>
    ${recap?`<div class="soft">${recap}</div>`:''}
    ${game==='mine'&&self.lastOre!=null?`<div class="soft">末轮 ${self.lastOre} 矿分 · 双倍名次分 +${self.lastIncome} · 余票折分 +${self.cashout}</div>`:''}
    ${fps&&s.raid?.history?`<div class="armHistory">${s.raid.history.map((r,i)=>`<span class="${r.team===self.team?'won':''}" title="${r.reason}">${i+1} ${r.team===self.team?'胜':'负'}</span>`).join('')}</div><small>击倒 / 阵亡 / 助攻　·　爆头 ${self.headshots}　安装 ${self.plants}　拆除 ${self.defuses}</small>`:''}
    <div class="reward">+${self.points} 经验　·　${level().n>before.n?'升级！':''}${info.runes?self.augments.map(id=>RUNES[id].name).join(' · '):esc(self.title||'')}</div>
    <div class="scoreList">${sorted.map(p=>`<div class="scoreRow ${p===self?'self':''}"><strong>${p.verdict!=null?(p.verdict>0?icon('check'):p.verdict===0?'平':'—'):joint?icon('join'):rank(p)===1?icon('medal'):rank(p)}</strong>${portrait(p.skin)}<b>${esc(p.name)}${p===self?' · 我':''}</b><small>${!info.runes?esc(p.title||''):fps?(p.team?'二队':'一队')+' · '+p.kills+' / '+p.deaths+' / '+p.assists:p.hauled+' 件 · 截胡 '+p.snatches}</small><strong>${info.total(p)}</strong></div>`).join('')}</div>${actions}`
  $('phase').innerHTML=panel('本场战绩',body,true,null)
}
// Leaving a live match restores its menu entry asynchronously. Neither entry
// should rejoin the old room when the player refreshes the menu.
function clearRoomLink(){
  if(screen==='home'&&query.has('room')&&location.search)try{history.replaceState(null,'',location.pathname)}catch{}
}
if(query.has('room'))addEventListener('popstate',clearRoomLink)
function quit(){
  hide();disconnect();home();clearRoomLink()
}
function action(act,arg,el){
  switch(act){
    case 'quick':quick();break
    case 'classic':classic();break
    case 'range':
      if(fps&&!room)startPractice({...config,range:true,map:'deck',rules:'classic',teams:{},bots:0})
      break
    case 'rules':edit.rules=arg;if(arg==='classic'){edit.rounds=edit.rounds||12;if(!mapPool(true).includes(edit.map))edit.map='random'}setup();break
    case 'profile':profile();break
    case 'skin':
      skin=+arg
      document.querySelectorAll('.skin').forEach((s,i)=>s.classList.toggle('chosen',i===skin))
      backdrop?.wear?.(skin,true);services.buzz(12);break
    case 'dice':$('nickname').value=funnyName();break
    case 'saveProfile':case 'enter':
      user.name=$('nickname').value.trim()||SKINS[skin].name;user.skin=skin
      saveUser();identity()
      if(act==='enter'){enter();break}
      hide();net?.send({type:'profile',...user});break
    case 'player':backdrop?.poke?.(+arg);break
    case 'mute':
      if(prefs.music||prefs.sfx){lastSound=[prefs.music,prefs.sfx];prefs.music=prefs.sfx=false}
      else [prefs.music,prefs.sfx]=lastSound||[true,true]
      updateAudio();break
    case 'toggle':prefs[arg]=!prefs[arg];el.classList.toggle('on',prefs[arg]);el.setAttribute('aria-checked',prefs[arg]);updateAudio();if(arg==='buzz')services.buzz(30);break
    case 'quality':prefs.quality=arg;write('prefs',prefs,'club');settings();break
    case 'settings':settings();break
    case 'full':toggleFull().then(()=>{if(dialog==='settings')hide();fpsKeys.sync(true)}).catch(()=>toast('这个浏览器不让全屏'));break
    case 'fpsProtect':fpsKeys.enable();break
    case 'guideTab':fieldGuide=arg;guide();break
    case 'guide':fieldGuide='modes';guide();break
    case 'records':records();break
    case 'custom':{
      const opt=room?room.settings:config
      nianPractice='beast'
      edit={...opt,modes:opt.modes.slice()}
      if(game==='party')Object.assign(edit,{modes:['relay'],pool:poolFor(opt.pool),order:opt.order||'vote',turns:[0,3,5,7].includes(Number(opt.turns))?Number(opt.turns):5})
      if(game==='party'){
        const first=edit.pool[0],preset=findSeries(edit.pool)
        tab=isGather(first)?GATHER_CARDS[first].group:edit.pool.length===PROGRAM.length?0:GROUPS.length
        if(preset&&preset.name==='推荐混搭')tab=0
      }
      setup();break
    }
    case 'bots':edit.bots+=+arg;setup();break
    case 'nianSide':
      if(soloNian()){nianPractice=arg==='villager'?'villager':'beast';setup()}
      break
    case 'rounds':edit.rounds=+arg;setup();break
    case 'length':edit.length=arg==='quick'?'quick':'full';setup();break
    case 'squad0':case 'squad1':case 'squad2':case 'squad3':case 'squad4':
    case 'squad5':case 'squad6':case 'squad7':case 'squad8':case 'squad9':{
      const id=room?room.players.filter(p=>!p.bot)[Number(act.slice(5))]?.id:'you'
      if(!id)break
      edit.teams={...edit.teams}
      if(+arg<0)delete edit.teams[id]
      else edit.teams[id]=+arg
      setup();break
    }
    case 'map':edit.map=arg;setup();break
    case 'order':edit.order=arg;setup();break
    case 'turns':edit.turns=+arg;setup();break
    case 'wrap':
      hide()
      if(room)net.send({type:'input',input:{wrap:true}})
      else battle.submit({wrap:true})
      break
    case 'shelf':tab=Number(arg);setup();break
    case 'playlist':{
      const g=seriesFor(arg)
      if(!g)return
      edit.pool=g.ids.slice();edit.order='fixed';edit.turns=0
      setup();break
    }
    case 'preset':
      edit.pool=arg==='clear'?[]:arg==='classic'?[...CLASSICS]:[...PROGRAM]
      if(arg==='classic')tab=GROUPS.length
      if(arg==='all'){edit.turns=5;edit.order='vote'}
      setup();break
    case 'pool':edit.pool=PROGRAM.filter(k=>k===arg?!edit.pool.includes(k):edit.pool.includes(k));setup();break
    case 'nextVote':battle.vote?.(+arg);break
    case 'difficulty':edit.difficulty=arg;setup();break
    case 'apply':
      if(!edit.modes.length||edit.pool?.length===0)return toast('至少留一个玩法')
      config=edit;if(!single&&!series)write('config',config);hide()
      if(room)net.send({type:'settings',settings:edit})
      else startPractice(soloNian()?{...edit,nianPractice}:edit)
      break
    case 'swap':
      if(arg===game)break
      net.send({type:'settings',settings:{...room.settings,modes:GAMES[arg].modes,bots:room.settings.bots}});break
    case 'swapAsk':toast('换游戏得房主来点');break
    case 'create':settled.then(()=>{if(transport==='server'||afar)openRoom(true);else join(true)});break
    case 'join':settled.then(()=>{joinCode='';join()});break
    case 'network':
      if($('code'))joinCode=$('code').value
      transport=arg;join(dialog==='create');break
    case 'connect':connect(dialog==='create');break
    case 'invite':invite();break
    case 'share':share();break
    case 'copyCode':copy(room.code);break
    case 'start':if(room.players.length<2)return toast('一个人开不了席，加几位电脑亲戚吧');net.send({type:'start'});break
    case 'pause':pause();break
    case 'scores':battle.leaderboard(!battle.scoresOpen);break
    case 'reroll':battle.refresh(+arg);break
    case 'card':battle.choose(+arg);break
    case 'emote':battle.emote?.(+arg);break
    case 'emotes':battle.emotes?.();break
    case 'skip':battle.skip?.();break
    case 'again':hide();if(room)net.send({type:'start'});else startPractice({...lastSolo,avoid:battle?.state?.played});break
    case 'lobby':net.send({type:'lobby'});break
    case 'quit':
      if((screen==='room'||screen==='battle'&&room&&battle.state?.phase!=='result')&&host()&&transport!=='server'&&room.players.some(p=>p.id!==me&&!p.bot)){
        modal('confirm','解散房间',`<p>房主一走，所有好友都会退出当前房间。</p><div class="actions">${button('close','再坐会儿','btn blue')}${button('leave','散了吧','btn red')}</div>`)
      }else quit()
      break
    case 'leave':quit();break
    case 'reload':rememberSeat();location.reload();break
    case 'close':hide();break
  }
}
// iOS only counts the end of a touch as permission to make sound.
for(const t of ['pointerdown','pointerup','touchend'])document.addEventListener(t,()=>sound.unlock(),{capture:true,passive:true})
document.addEventListener('click',e=>{
  if(e.target===$('overlay'))return ['crash','loading','connecting','queue','door'].includes(dialog)||hide()
  const el=e.target.closest('[data-act]')
  if(!el||el.disabled)return
  const [name,arg]=el.dataset.act.split(':')
  sound.unlock();sound.play(name==='close'?'back':'click')
  action(name,arg,el)
})
document.addEventListener('keydown',e=>{
  if(e.repeat)return
  sound.unlock()
  if(e.key==='Escape'&&!dialog&&$('kitPage')){$('kitPage').remove();return}
  if(e.key==='Escape'){if(dialog&&!['crash','loading'].includes(dialog))hide();else if(screen==='battle')pause();else if(screen==='room')action('quit')}
  if(e.key==='Enter'&&e.target.tagName==='INPUT'){
    if(dialog==='profile')action('saveProfile')
    else if(dialog==='door')action('enter')
    else if(['join','create'].includes(dialog))action('connect')
  }
})
document.addEventListener('input',e=>{
  if(e.target.id==='previewMusic'){
    sound.preview=e.target.value
    sound.setMusic(prefs.music,prefs.musicVolume)
  }
  if(e.target.id==='code'){e.target.value=e.target.value.replace(/\D/g,'').slice(0,6);digits();if(e.target.value.length===6&&(transport==='server'||afar)){e.target.blur();action('connect')}}
  if(e.target.id==='lookSpeed'){prefs.look=+e.target.value;write('prefs',prefs,'club')}
  const id=e.target.dataset.volume
  if(Object.hasOwn(levels,id)){
    const value=Number(e.target.value)
    // A zero drag mutes, and the switch restores the last nonzero setting.
    prefs[id]=value>0
    if(value>0)prefs[levels[id]]=value/100
    updateAudio()
  }
})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&screen==='battle'&&solo()&&!dialog)pause()})
addEventListener('pagehide',()=>{if(room)rememberSeat()})

document.head.insertAdjacentHTML('beforeend','<style>'+SCENE_CSS+'</style>')
$('stage').querySelector('.art').insertAdjacentHTML('afterbegin',scene(game))
guard();updateAudio()
seat=oldSeat()
if(seat?.via==='server'&&!hosted)seat=null
invited=/^\d{6}$/.test(query.get('room')||'')?query.get('room'):''
home()
if(seat&&(!invited||seat.code===invited)){transport=seat.via||'server';openRoom(false,seat)}
else if(invited){joinCode=invited;if(query.get('go')==='1'&&!firstVisit)enter();else profile(true)}
