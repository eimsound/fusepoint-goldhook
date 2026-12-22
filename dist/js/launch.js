import {Sound} from './industrial-audio.js'
import {Net} from './net.js'
import {LocalNet} from './localnet.js'
import {peerChannel} from './peer.js'
import {drawQR} from './qr.js'
import {MODES} from './sim.js'
import {GAMES} from './catalog.js'
import {TIERS,book} from './expansion.js'
import {RUNES} from './runes.js'
import {icon} from './icons.js'
const game=document.body.dataset.game,fps=game==='fuse',info=GAMES[game]
const $=id=>document.getElementById(id)
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const button=(act,t,style='',i='')=>`<button data-act="${act}" class="${style}">${i?icon(i):''}${t}</button>`
const circ=(act,i,label)=>`<button data-act="${act}" class="round" title="${label}" aria-label="${label}">${icon(i)}</button>`
const badge=k=>`<span class="badge ${k}">${icon(k)}</span>`
const SKINS=info.skins
const portrait=index=>{const s=SKINS[index]||SKINS[0];return `<span aria-hidden="true" class="portrait ${s.coat?'kin':''}" ${s.coat?`style="--coat:${s.coat};--trim:${s.trim}"`:''}>${s.coat?s.name[0]:s.code}</span>`}
const pick=arr=>arr[Math.random()*arr.length|0]
const shuffled=arr=>{let a=[...arr];for(let i=a.length-1;i;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const read=(k,def)=>{try{return JSON.parse(localStorage.getItem(game+':'+k))??def}catch{return def}}
function write(k,v){try{localStorage.setItem(game+':'+k,JSON.stringify(v))}catch{}}
const modes=info.modes, diff={easy:'休闲',normal:'标准',hard:'高手'}
const user=read('profile',{name:pick(['秋岚','砾石','灰隼','北岸','霜刃','夜航','逆流','山岬'])+String(10+Math.floor(Math.random()*90)),skin:0})
const prefs=read('prefs',{music:true,sfx:true,touch:false})
const stats=read('stats',{games:0,wins:0,rounds:0,best:0,xp:0,recents:[]})
stats.mastery??={}
function level(){
  const n=Math.floor(Math.sqrt(stats.xp/15))
  const titles=fps?['见习队员','斥候','突击手','观察员','护卫','先锋','队长','战术专家','精英','王牌']:['见习矿工','技术员','钻探工','领班','勘探员','工程师','矿务总监','地质专家','采矿专家','首席工程师']
  return {n:n+1,title:titles[Math.min(n,titles.length-1)],progress:stats.xp-15*n*n,need:15*(2*n+1)}
}
const sound=new Sound()
const query=new URLSearchParams(location.search)
const hosted=/^https?:$/.test(location.protocol)&&!document.body.hasAttribute('data-standalone')
let transport=query.get('peer')==='1'||!hosted?'peer':'server'
let config={bots:info.bots,difficulty:'normal',modes:[...modes],...read('config',{})}
if(!Array.isArray(config.modes)||!config.modes.length||config.modes.some(k=>!modes.includes(k)))config.modes=[...modes]
let edit,skin,screen='home',dialog='',room=null,net=null,me=null,connecting=false
let lastSolo, toastTimer, fieldGuide='modes',reconnect=false
let errorText='',joinCode='',lastSound
const host=()=>!!room&&me===room.host
const solo=()=>!room
const botNames=['沉舟','西岚','白昼','灰岩','猎风','月蚀','青铜','断崖','砾火','雾港']
const battle=info.make({sound,esc,send:input=>net?.send({type:'input',input}),touch:()=>prefs.touch,
  results:finish,onToast:toast,onPhase:s=>{
    if(dialog==='pause'&&room)hide()
    if(info.runes&&(s.phase==='draft'||s.phase==='result')){
      const own=s.lastModeResult.find(v=>v.id===me)
      if(own){
        const record=stats.mastery[s.mode]??={played:0,wins:0,best:0}
        record.played++;record.wins+=Number(fps?s.raid.teams[battle.person.team]>s.raid.teams[1-battle.person.team]:own.rank===1);record.best=Math.max(record.best,own.score)
        write('stats',stats)
      }
    }
  }})
function toast(msg,ms=2400){
  clearTimeout(toastTimer)
  $('toast').hidden=!msg
  $('toast').textContent=msg
  toastTimer=setTimeout(()=>$('toast').hidden=true,ms)
}
function show(which){
  screen=which
  for(const id of ['home','room','battle'])$(id).hidden=id!==which
  $('stage').hidden=which==='battle'
  if(which!=='battle'){battle.stop();sound.scene(which==='room'?'lobby':'menu')}
}
function panel(title,body,wide=false,close='close'){
  return `<section class="panel ${wide?'wide':''}"><header><h2>${title}</h2>${close?`<button class="close" aria-label="关闭" data-act="${close}">${icon('x')}</button>`:''}</header><div class="content">${body}</div></section>`
}
function modal(key,title,body,wide=false,close='close'){
  const el=$('overlay'),keep=dialog===key, pos=keep?el.scrollTop:0
  dialog=key;el.hidden=false;el.innerHTML=panel(title,body,wide,close)
  el.scrollTop=pos
  if(keep)el.firstElementChild.style.animation='none'
  el.setAttribute('role','dialog');el.setAttribute('aria-label',title)
  $(screen).inert=true
}
function hide(){
  
  if(connecting){connecting=false;disconnect()}
  $('overlay').hidden=true;$('overlay').replaceChildren()
  for(const id of ['home','room','battle']) $(id).inert=false
  if(dialog==='pause')battle.pause(false)
  dialog=''
}
function updateAudio(){
  sound.setMusic(prefs.music);sound.setSfx(prefs.sfx);write('prefs',prefs)
  $('tools').innerHTML=circ('mute',prefs.music||prefs.sfx?'sound':'mute',prefs.music||prefs.sfx?'静音':'打开声音')+circ('settings','gear','游戏设置')
}
function identity(){
  $('identity').innerHTML=button('profile',`<div class="avatar">${portrait(user.skin)}</div><span>${esc(user.name)}</span><small class="lv">Lv.${level().n}</small>${icon('edit',17)}`,'profile')
  
}
function home(){
  hide();show('home');identity()
  $('menu').innerHTML=button('quick',info.quick,'btn primary',info.icon)+button('create','创建房间','btn secondary','add')+button('join','加入房间','btn secondary','join')+button('custom','练习设置','custom','sliders')
  $('extras').innerHTML=button('guide',info.guide,'glass','book')+button('records','我的战绩','glass','medal')
}
function profile(){
  skin=user.skin
  modal('profile','个人资料',`<div class="setting"><label for="nickname">游戏昵称</label><span id="skinName" >${SKINS[skin].name}</span></div>
    <input id="nickname" maxlength="10" autocomplete="off" value="${esc(user.name)}" placeholder="输入群昵称">
    <div class="skinGrid">${SKINS.map((s,i)=>`<button class="skin ${i===skin?'chosen':''}" data-act="skin:${i}" title="${s.name}" aria-label="${s.name}">${portrait(i)}</button>`).join('')}</div>
    ${button('saveProfile','保存','btn','check')}`)
}
const toggle=(id,name)=>`<div class="setting">${name}<button class="switch ${prefs[id]?'on':''}" role="switch" aria-checked="${prefs[id]}" aria-label="${name}" data-act="toggle:${id}"></button></div>`
function settings(){
  modal('settings','游戏设置',`${toggle('music','环境音')}${toggle('sfx','动作音效')}${toggle('touch','始终显示触屏按键')}
    <p class="note">手机会自动显示摇杆和按键。平板连接键盘后也可以用方向键移动。</p>
    ${document.fullscreenEnabled?button('full',document.fullscreenElement?'退出全屏':'全屏游戏','btn blue','full'):''}${button('close','完成','btn')}`)
}
const entry=c=>`<div class="guide"><span class="badge t${c.tier||1}">${icon(c.icon||'star')}</span><div><h3>${c.name}</h3><p>${c.desc}</p></div></div>`
function guide(){
  if(!info.runes)return modal('guide',info.guideTitle,`<div class="group">${button('guideTab:modes','玩法',fieldGuide==='modes'?'selected':'')}${button('guideTab:1','卡牌',fieldGuide==='modes'?'':'selected')}</div>
    ${fieldGuide==='modes'?`<div class="stack soft"><h3>${info.name}</h3><div>${info.desc}</div><div><b>电脑　</b>${info.controls(false)}</div><div><b>手机　</b>${info.controls(true)}</div></div>`:''}
    <div class="modeGrid">${(fieldGuide==='modes'?info.rules():info.cards()).map(entry).join('')}</div>`,true)
  const deck=book(game)
  const effects=Object.entries(deck).filter(([k,c])=>c.tier===Number(fieldGuide)).map(([k,c])=>`<div class="guide"><span class="badge t${c.tier}">${icon(c.icon)}</span><div><h3>${c.name}</h3><p>${c.desc}</p></div></div>`).join('')
  const explanation=`<div class="stack soft">
    <h3>${MODES[game].name}</h3><div>${MODES[game].desc}</div>
    <div><b>电脑　</b>${info.controls(false)}。按住 Tab 查看排名。</div>
    <div><b>手机　</b>${info.controls(true)}</div>
    <div>每局四轮，分别对应 3、7、11、15 级。全场同阶三选一，每格可刷新一次，金色刷新会升一阶。已见过的选项不再发出。</div>
    <div>${fps?'射击视作普攻和主技能，冲刺是位移。双方累计引爆和防守成功次数决定队伍胜负，个人按作战分排名。':'下钩视作普攻和主技能，召回是位移。用矿石价值结算伤害类强化，入库触发击倒类强化。总分最高者获胜。'}</div>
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
    <div class="soft stack">${stats.recents.length?stats.recents.map(r=>`<div class="setting"><span>${r.room?'房间赛':'练习赛'} · ${r.total} 轮</span><span>第 ${r.rank} 名　${r.points} 分</span></div>`).join(''):'还没打完一场比赛。开一场练习赛试试身手！'}</div><p class="center note">战绩保存在当前浏览器</p>${button('close','知道了','btn')}`)
}
function setup(){
  const maxBots=room?10-room.players.filter(p=>!p.bot).length:9
  edit.bots=Math.max(room?0:1,Math.min(maxBots,edit.bots))
  modal('custom',room?'房间规则':'练习设置',`<div class="soft"><h3>${info.name} · ${info.rounds||edit.modes.length} ${info.runes?'轮':info.rounds?'幕':'局'}</h3><p class="note">${info.desc}</p></div>
    ${modes.length>1?`<div class="group wrap">${modes.map(k=>button('mode:'+k,MODES[k].name,edit.modes.includes(k)?'selected':'')).join('')}</div>`:''}
    <div class="setting">电脑玩家<div class="row">${button('bots:-1','','smallbtn','minus')}<b>${edit.bots} 人</b>${button('bots:1','','smallbtn','add')}</div></div>
    <div class="setting">电脑难度<div class="group">${Object.keys(diff).map(k=>button('difficulty:'+k,diff[k],edit.difficulty===k?'selected':'')).join('')}</div></div>
    ${button('apply',room?'保存规则':'开始比赛','btn','forward')}`,true)
}
function join(create=false){
  const select=hosted?['server','peer']:['peer','tabs']
  const labels={server:'服务器',peer:'好友直连',tabs:'本机多窗口'}
  const msgs={server:'和群友打开同一服务器地址，用 6 位房间号集合。',peer:'通过 PeerJS 公共服务建立直连，需要联网。所有人选「好友直连」，房主保持页面在前台。',tabs:'只限同一设备、同一浏览器的多个窗口联调。跨设备请选择好友直连。'}
  modal(create?'create':'join',create?'创建房间':'加入房间',`<div class="group">${select.map(k=>button('network:'+k,labels[k],transport===k?'selected':'')).join('')}</div>
    <p class="note">${msgs[transport]}</p>
    ${create?'':`<input id="code" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="输入 6 位房间号" maxlength="6" value="${esc(joinCode)}">`}
    <div class="row"><div style="width:60px;flex:none">${portrait(user.skin)}</div><input id="roomName" placeholder="游戏昵称" maxlength="10" value="${esc(user.name)}"></div>
    ${button('connect',create?'创建房间':'进入房间','btn',create?'plus':'join')}`)
}
function connect(create){
  const name=$('roomName')?.value.trim()
  if(!create){joinCode=$('code').value.trim();if(!/^\d{6}$/.test(joinCode))return toast('请输入 6 位房间号')}
  if(name){user.name=name;write('profile',user);identity()}
  openRoom(create)
}
function openRoom(create){
  disconnect();connecting=true;errorText=''
  modal('connecting',create?'正在建房':'正在加入',`<p class="center note">${transport==='peer'?'正在建立好友直连…':'正在连接房间…'}</p>${button('close','取消','pill')}`)
  const onEvent=msg=>{if(net===connection)receive(msg,create)}
  const connection=transport==='server'?new Net(onEvent):new LocalNet(onEvent,transport==='peer'?peerChannel:undefined)
  net=connection
}
function disconnect(){
  const old=net;net=null;old?.close()
  room=null;me=null;reconnect=false
}
function receive(m,create){
  if(m.type==='open')net.send({type:create?'create':'join',code:joinCode,...user,settings:config})
  else if(m.type==='room'){
    if(!m.room.settings.modes.every(k=>modes.includes(k))){disconnect();home();toast('房间玩法不同，请打开对应游戏');return}
    const oldHost=room?.host
    const arrival=!room||room.players.filter(p=>!p.bot).length<m.room.players.filter(p=>!p.bot).length
    if(reconnect){toast('已重新连接');reconnect=false}
    room=m.room;me=m.me
    if(arrival)sound.play('join')
    if(connecting||(!room.playing&&screen!=='room')){connecting=false;hide()}
    if(!room.playing)lobby()
    else if(oldHost!==room.host&&battle.phase==='result'&&host())$('phase').querySelector('.actions').innerHTML=button('lobby','返回房间','btn blue')+button('again','再来一局','btn','forward')
  } else if(m.type==='state'&&room){
    if(screen!=='battle'){hide();show('battle');battle.online(me,room.settings)}
    battle.accept(m.state)
  } else if(m.type==='reconnecting'){reconnect=true;toast(m.message,45000)}
  else if(m.type==='error'||m.type==='close'){
    errorText=m.message||errorText||'房间已断开'
    if(connecting){connecting=false;disconnect();if(m.message?.includes('连接不上房间服务器'))transport='peer';join(create)}
    else if(m.type==='close'){disconnect();home()}
    toast(errorText,4300)
  }
}
function lobby(){
  const r=room,local=host(),people=r.players.filter(p=>!p.bot).length
  const slots=Array.from({length:10},(_,i)=>r.players[i])
  const playlist=r.settings.modes.map(k=>MODES[k]?.name||info.name).join(' · ')
  const isLobby=screen==='room'
  show('room')
  $('room').innerHTML=panel('好友房间',`<div class="setting roomLine"><div class="row"><span>房间号</span><span class="roomCode">${esc(r.code)}</span>${button('copyCode','','smallbtn','copy')}</div>${button('invite','邀请好友','pill','join')}</div>
  <div class="roster">${slots.map(p=>p?`<button class="place ${me===p.id?'me':''}" data-act="${me===p.id?'profile':'player'}"><small>${p.bot?'电脑':p.id===r.host?'房主':me===p.id?'我':'好友'}</small>${portrait(p.skin)}<b>${esc(p.name)}</b></button>`:`<button class="place empty" data-act="invite">${icon('add')}邀请</button>`).join('')}</div>
  <div class="soft stack"><div class="setting"><b>${people} 位好友 · ${r.players.length-people} 位电脑 · ${diff[r.settings.difficulty]}</b>${button(local?'custom':'guide',local?'修改规则':'玩法手册','pill',local?'sliders':'book')}</div>
    <div class="note">${playlist}${r.settings.modes.includes('race')&&r.settings.course?'（自制赛道）':''}</div></div>
  <p class="note center">${transport==='tabs'?'本机多窗口测试':transport==='peer'?'好友直连 · 房主请保持页面在前台':'联机服务器'}　·　好友加入会优先使用空位，满员后替换电脑。</p>
  <div class="actions">${button('profile','编辑资料','btn blue','edit')}${local?button('start','开始比赛','btn','forward'):'<strong>等待房主开始比赛</strong>'}</div>`,true,'quit')
  if(isLobby)$('room').firstElementChild.style.animation='none'
  
}
function invite(){
  const link=!!room.shareUrl&&/^https?:\/\//.test(room.shareUrl)
  modal('invite','邀请好友',`<div class="roomCode center">${esc(room.code)}</div>
  ${link?' <canvas id="qr"></canvas><p class="center note">好友扫码打开游戏，或复制邀请链接。局域网房间需要连同一 Wi-Fi。</p>':`<div class="soft center">${transport==='peer'?'请好友打开同一份游戏文件，点击「加入房间」，选择「好友直连」并输入房间号。':'在本机同一浏览器再开一个窗口，选择「本机多窗口」并输入房间号。'}</div>`}
  ${button(link?'copyLink':'copyCode',link?'复制邀请链接':'复制房间号','btn','copy')}`)
  if(link)try{drawQR($('qr'),room.shareUrl)}catch{$('qr').hidden=true}
}
async function copy(text){
  try{await navigator.clipboard.writeText(text);toast('已复制')}catch{
    const field=document.createElement('input');field.value=text;document.body.append(field);field.select()
    let ok=false;try{ok=document.execCommand('copy')}catch{}field.remove()
    if(ok)toast('已复制');else prompt('复制给好友',text)
  }
}
function startPractice(options){
  hide();disconnect();show('battle');me='you'
  lastSolo=options
  const bots=shuffled(SKINS.map((_,i)=>i).filter(i=>i!==user.skin)).slice(0,options.bots)
  battle.practice(me,[{...user,id:me,bot:false},...bots.map(i=>({id:'bot'+i,bot:true,skin:i,name:botNames[i]}))],options)
}
function quick(){
  startPractice({...config,bots:Math.max(1,config.bots),difficulty:stats.games?config.difficulty:'easy'})
}
function pause(){
  if(dialog||screen!=='battle'||battle.state?.phase==='result')return
  if(!room)battle.pause(true);else battle.reset()
  const s=battle.state,now=info.runes||game==='party'?MODES[s.mode]:info
  modal('pause',room?'比赛进行中':'已暂停',`<div class="soft"><b>${now.name}</b><p class="note">${now.desc}</p></div>
    <p class="note">${info.controls(battle.touchMode)}　${room?'联机时比赛仍会继续。':''}</p>
    ${toggle('music','背景音乐')}${toggle('sfx','动作音效')}${button('close','继续比赛','btn','forward')}
    <div class="actions">${button('quit','退出比赛','pill')}${!room?button('again','重新开始','pill'):''}</div>`)
}
function finish(s){
  const sorted=[...s.players].sort((a,b)=>info.total(b)-info.total(a))
  const self=sorted.find(p=>p.id===me)
  const rank=p=>sorted.findIndex(q=>info.total(q)===info.total(p))+1
  const tally=s.raid?.teams
  const tied=fps&&tally[0]===tally[1]
  const win=fps?tally[self.team]>tally[1-self.team]:rank(self)===1
  const headline=fps?(tied?'平局':win?'我方胜利':'我方失利')+'　一队 '+tally[0]+' 比 '+tally[1]+' 二队':win?(game==='feast'?'主桌是你的了！':'你是本场冠军！'):'你获得了第 '+rank(self)+' 名'
  const before=level()
  stats.games++;stats.wins+=+win;stats.rounds+=s.total*(info.runes?4:1);stats.xp+=self.points;stats.best=Math.max(stats.best,self.points)
  stats.recents.unshift({room:!!room,total:info.runes?4:s.total,points:info.total(self),rank:rank(self)})
  stats.recents.length=Math.min(6,stats.recents.length)
  write('stats',stats)
  sound.play(win?'win':'lose')
  const body=`<div class="setting"><h3>${headline}</h3><b>个人第 ${rank(self)} 名 · ${info.total(self)} 分</b></div>
    <div class="reward">+${self.points} 经验　·　${level().n>before.n?'升级！':''}${info.runes?self.augments.map(id=>RUNES[id].name).join(' · '):esc(self.title||'')}</div>
    <div class="scoreList">${sorted.map(p=>`<div class="scoreRow ${p===self?'self':''}"><strong>${rank(p)===1?icon('medal'):rank(p)}</strong>${portrait(p.skin,rank(p)===1?'win':'idle')}<b>${esc(p.name)}${p===self?' · 我':''}</b><small>${!info.runes?esc(p.title||''):fps?(p.team?'二队':'一队')+' · '+p.kills+' 击倒':p.hauled+' 件 · 截胡 '+p.snatches}</small><strong>${info.total(p)}</strong></div>`).join('')}</div>
    <div class="actions">${room&&host()?button('lobby','返回房间','btn blue'):button('quit','返回主页','btn blue')}${room&&!host()?'<b>等待房主再开</b>':button('again','再来一局','btn','forward')}</div>`
  $('phase').innerHTML=panel('本场战绩',body,true,null)
  
}
function quit(){
  hide();disconnect();home()
  if(query.has('room'))try{history.replaceState(null,'',location.pathname)}catch{}
}
function action(act,arg,el){
  switch(act){
    case 'quick':quick();break
    case 'profile':profile();break
    case 'skin':
      skin=+arg
      document.querySelectorAll('.skin').forEach((s,i)=>s.classList.toggle('chosen',i===skin))
      $('skinName').textContent=SKINS[skin].name;break
    case 'saveProfile':
      user.name=$('nickname').value.trim()||SKINS[skin].name;user.skin=skin
      write('profile',user);identity();hide()
      net?.send({type:'profile',...user});break
    case 'mute':
      if(prefs.music||prefs.sfx){lastSound=[prefs.music,prefs.sfx];prefs.music=prefs.sfx=false}
      else [prefs.music,prefs.sfx]=lastSound||[true,true]
      updateAudio();break
    case 'toggle':prefs[arg]=!prefs[arg];el.classList.toggle('on',prefs[arg]);el.setAttribute('aria-checked',prefs[arg]);updateAudio();break
    case 'settings':settings();break
    case 'full':(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).then(hide).catch(()=>toast('当前浏览器不支持全屏'));break
    case 'guideTab':fieldGuide=arg;guide();break
    case 'guide':fieldGuide='modes';guide();break
    case 'records':records();break
    case 'custom':{
      const opt=room?room.settings:config
      edit={...opt,modes:opt.modes.slice()};setup();break
    }
    case 'bots':edit.bots+=+arg;setup();break
    case 'mode':edit.modes=modes.filter(k=>k===arg?!edit.modes.includes(k):edit.modes.includes(k));setup();break
    case 'difficulty':edit.difficulty=arg;setup();break
    case 'apply':
      if(!edit.modes.length)return toast('请至少选一种玩法')
      config=edit;write('config',config);hide()
      if(room)net.send({type:'settings',settings:edit})
      else startPractice(edit)
      break
    case 'create':join(true);break
    case 'join':joinCode='';join();break
    case 'network':
      if($('code'))joinCode=$('code').value
      if($('roomName').value.trim())user.name=$('roomName').value.trim()
      transport=arg;join(dialog==='create');break
    case 'connect':connect(dialog==='create');break
    case 'invite':invite();break
    case 'copyCode':copy(room.code);break
    case 'copyLink':copy(room.shareUrl);break
    case 'start':if(room.players.length<2)return toast('至少两位玩家，试试加入电脑');net.send({type:'start'});break
    case 'pause':pause();break
    case 'scores':battle.leaderboard(!battle.scoresOpen);break
    case 'reroll':battle.refresh(+arg);break
    case 'card':battle.choose(+arg);break
    case 'again':hide();if(room)net.send({type:'start'});else startPractice(lastSolo);break
    case 'lobby':net.send({type:'lobby'});break
    case 'quit':
      if((screen==='room'||screen==='battle'&&room&&battle.state?.phase!=='result')&&host()&&transport!=='server'&&room.players.some(p=>p.id!==me&&!p.bot)){
        modal('confirm','解散房间',`<p>房主离开后，所有好友都会退出当前房间。</p><div class="actions">${button('close','取消','btn blue')}${button('leave','确认退出','btn red')}</div>`)
      }else quit()
      break
    case 'leave':quit();break
    case 'close':hide();break
  }
}
document.addEventListener('pointerdown',()=>sound.unlock(),{capture:true})
document.addEventListener('click',e=>{
  if(e.target===$('overlay'))return hide()
  const el=e.target.closest('[data-act]')
  if(!el||el.disabled)return
  const [name,arg]=el.dataset.act.split(':')
  sound.play(name==='close'?'back':'click')
  action(name,arg,el)
})
document.addEventListener('keydown',e=>{
  if(e.repeat)return
  sound.unlock()
  if(e.key==='Escape'){if(dialog)hide();else if(screen==='battle')pause();else if(screen==='room')action('quit')}
  if(e.key==='Enter'&&e.target.tagName==='INPUT'){
    if(dialog==='profile')action('saveProfile')
    else if(['join','create'].includes(dialog))action('connect')
  }
})
document.addEventListener('input',e=>{if(e.target.id==='code')e.target.value=e.target.value.replace(/\D/g,'').slice(0,6)})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&screen==='battle'&&solo()&&!dialog)pause()})

updateAudio();home()
if(/^\d{6}$/.test(query.get('room')||'')){joinCode=query.get('room');join()}
