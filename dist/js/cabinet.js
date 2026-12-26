// Inspect the original bind pose or scrub through a character's idle.
import * as THREE from '../vendor/three.js'
import {CAST} from './cast.js'
import {heads} from './art/heads.js'
import {meshes as cast} from './art/cast.js'
import {meshes as beast} from './art/beast.js'
import {meshes as lantern} from './art/lantern.js'
import {meshes as party} from './art/party.js'
import {meshes as gather} from './art/gather.js'
import {EXHIBITS} from './gather/exhibits.js'
import {lacquer} from './classic/sculpt.js'
import {meshes as town} from './art/town.js'
import {decode} from './kit/library.js'
import {facade} from './kit/town.js'
import {costume,rig} from './kit/relatives.js'
import {applyIdle,IDLE_NAMES,IDLE_SECONDS} from './kit/idle.js'
import {LaughTrack} from './kit/laugh.js'

const $=s=>document.querySelector(s)
// Namespace new props so old bookmarks such as #orange keep working.
const workshop=items=>Object.fromEntries(Object.entries(items).map(([key,label])=>['lantern-'+key,label]))
const groups={
  角色:Object.fromEntries(CAST.map(c=>[c.id,c.name])),
  派对:{playhouse:'迎春戏楼',raceGate:'花灯赛门',horse:'竹马',carp:'锦鲤花灯',treasure:'聚宝盆',ingot:'金元宝',lucky:'压岁红包',cracker:'大鞭炮',pyro:'烟花箱',tangyuan:'芝麻汤圆',goal:'青瓷球门',cage:'金丝笼',tower:'烽火台',gun:'铜炮',guard:'虎卫',runner:'玉兔',chess:'象棋',barge:'画舫',lily:'荷花灯',pad:'擂台',drum:'花鼓',cake:'年糕',pao:'冲天炮',fort:'城墙',rail:'雪栏',festoon:'灯笼串',stand:'看台',pole:'旗杆',plaque:'金边匾',deck:'木台',nut:'弹丸',flame:'火苗',wick:'引信'},
  年街:{nian:'年兽',skyrocket:'冲天火箭',bell:'钟楼',home:'雪屋',courtyard:'四合院',inn:'客栈',balcony:'望楼',vermilion:'红棚',indigo:'蓝棚',gate:'牌楼',garden:'园墙',gables:'山墙',arcade:'长廊',theatre:'戏台',lantern:'灯笼',bench:'长凳',pine:'雪松',pit:'火盆',table:'木桌',post:'灯柱',snowman:'雪人',persimmon:'柿子树'},
  年货:{fish:'年年有鱼',gold:'金鲤鱼',bun:'一笼馒头',orange:'大吉大利',duck:'烤鸭',sausage:'腊肠',wine:'年酒',cabbage:'白菜',gift:'礼盒',envelope:'红包',trotter:'猪蹄',pig:'年猪',piglet:'小猪',granny:'姥姥',grannyArm:'衣袖',driver:'车夫',trike:'三轮车',wheel:'车轮',porcelain:'青花饭碗',wax:'红烛',stool:'方凳'},
  饺子:{pork:'鲜肉刀兵',prawn:'虾仁射手',pepper:'辣椒火兵',chef:'掌勺旗手',porkKing:'鲜肉大将',prawnKing:'虾仁大将',pepperKing:'辣椒大将'},
  爆破:workshop({brocade:'锦鲤步枪',cartridge:'弹壳',capsule:'能量匣',slide:'机匣滑套',knot:'如意结',mittenL:'左手套',mittenR:'右手套',brocadeSleeve:'锦缎袖口',hexCharge:'海克斯装置',beacon:'目标信标',paperLight:'灯箱'}),
  街区:workshop({sailboat:'逐浪帆船',sunshade:'市集帷幔',loggia:'街心拱廊',guyline:'吊灯缆绳',hold:'甲板货柜',holdLow:'甲板矮柜',souk:'集市拱廊',soukLow:'集市矮墙',villa:'花镇楼房',villaLow:'花镇花台',pilotHouse:'船桥',observatory:'观星台',campanile:'花钟楼',cypress:'柏树',palm:'椰树',bulwark:'船舷',sandstone:'砂岩围墙',gardenWall:'花园围墙',silkLights:'彩灯串',mooring:'系缆桩'}),
  饭桌:workshop({redPot:'红汤铜锅',jadePot:'清汤铜锅',garnish:'锅中配菜',steamer:'双层蒸笼',rice:'白米饭',teapot:'春水茶壶',cup:'茶盏',orange:'橘子盘',sauce:'酱油瓶',stove:'小火炉',mahjong:'三筒',porcelain:'金边盘',bao:'褶花包',koiDinner:'锦鲤',jiaozi:'水饺',roast:'烧鸭',broth:'小火锅',shrimp:'虾盘',shank:'肘子',baoTray:'小笼包',fruit:'金橘',rolls:'春卷',meatballs:'四喜丸子',crumbs:'盘底'}),
  春运:workshop({cloudEngine:'祥云号机车',jadeCoach:'绿皮车厢',expressHall:'末班车厢',expressWing:'夜车侧厢',expressDoor:'推拉车门',checkGate:'检票闸门',sweepPole:'旋转花杆',valise:'皮箱',rider:'滑行拉杆箱',stationBao:'大包子',lampPost:'站台灯',scarfman:'红围巾雪人',silkLamp:'宫灯',reveller:'小观众'}),
  庆典:workshop({disco:'花灯舞球',speaker:'舞台音箱',woofer:'低音振膜',festivalWheel:'礼炮轮',carriage:'炮架',salute:'礼炮',guardian:'守门石狮',fireDrum:'花鼓',censer:'香炉',battery:'烟花台',jars:'酒坛',crates:'年货箱',wick:'引线',powder:'火药袋',mortar:'发射筒',fireTube:'炮筒',shell:'礼花弹',skyBloom:'满天花'}),
  矿洞:workshop({grab:'双爪钩',nugget:'金矿',sycee:'金锭',garnet:'红宝石',coral:'珊瑚晶簇',silver:'铂金晶簇',lode:'铂金原矿',slate:'页岩',basalt:'化石',socket:'矿窝',scout:'勘探器',borer:'螺纹钻',rotor:'旋翼',satchel:'矿袋'}),
  工坊:{crane:'港口吊车',stack:'烟囱',warehouse:'仓库',office:'办公楼',pump:'泵房',works:'厂房',crate:'木箱',carbine:'步枪',shaft:'矿井入口',minecart:'矿车',rollers:'轮组',windlass:'绞盘',towbar:'牵引杆',orebasket:'矿篮'},
  ...EXHIBITS
}
const all=Object.fromEntries(Object.values(groups).flatMap(group=>Object.keys(group).map(k=>[k,k.startsWith('gather-')?gather[k.slice(7)]:cast[k]||beast[k]||town[k]||party[k]||lantern[k.slice(8)]])))
const canvas=$('canvas')
const context=canvas.getContext('webgl2',{antialias:false,alpha:true})
if(!context)$('#fail').hidden=false
else cabinet()

function cabinet(){
  const renderer=new THREE.WebGLRenderer({canvas,context,alpha:true,antialias:false})
  const stage=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,100)
  camera.position.z=45
  const root=new THREE.Group(),size=new THREE.Vector3()
  stage.add(root)
  const painted=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false})
  const colours=facade(),silk=lacquer(),lines=new THREE.MeshBasicMaterial({
    wireframe:true,transparent:true,opacity:.52,color:0x28162c,depthWrite:false,side:THREE.DoubleSide
  })
  let mesh,grid,base=0,yaw=0,pitch=0,zoom=1,fit=1,spin=false,dirty=true,last=0
  const press=(b,on)=>b.setAttribute('aria-pressed',String(on))
  const wire=$('#wire'),roll=$('#spin'),angles=[...document.querySelectorAll('[data-angle]')]
  const motion=$('#motion'),play=$('#play'),scrub=$('#scrub')
  const voice=$('#voice'),laugh=new LaughTrack()
  let audioCtx,muted=false
  function unlockLaugh(){
    if(actor?.id!=='naiwa'||muted)return
    const Audio=window.AudioContext||window.webkitAudioContext
    if(!Audio){voice.disabled=true;voice.textContent='声音不可用';return}
    audioCtx??=new Audio()
    if(audioCtx.state!=='running')audioCtx.resume().catch(()=>{})
    laugh.prepare(audioCtx)
    press(voice,true);voice.textContent='关闭笑声'
  }
  voice.onclick=()=>{
    muted=voice.getAttribute('aria-pressed')==='true'
    if(muted){
      laugh.stop();press(voice,false);voice.textContent='开启笑声'
    }else{
      unlockLaugh();seek(0);playback(true)
    }
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)laugh.stop()})
  const auto=!matchMedia('(prefers-reduced-motion:reduce)').matches
  let actor,playing=auto,seconds=0
  function playback(on){
    playing=on
    if(!on)laugh.stop()
    play.textContent=on?'Ⅱ 暂停':'▶ 播放'
  }
  function seek(value){
    seconds=value
    scrub.value=Math.round(seconds*30)
    applyIdle(actor.bone,actor.id,seconds)
    dirty=true
  }
  play.onclick=()=>{if(!playing)unlockLaugh();playback(!playing)}
  scrub.oninput=()=>{playback(false);seek(Number(scrub.value)/30)}
  $('#bind').onclick=()=>{
    playback(false);seconds=0;scrub.value=0
    for(const b of actor.skeleton.bones)b.rotation.set(0,0,0)
    dirty=true
  }
  const mark=(angle,tilt=0)=>angles.forEach(b=>press(b,angle===+b.dataset.angle&&tilt===Number(b.dataset.pitch||0)))
  function frame(t){
    const dt=Math.min(.1,(t-last)/1000)
    if(spin){yaw+=dt*.78;dirty=true}
    if(actor&&playing&&!document.hidden){
      const next=(seconds+dt)%IDLE_SECONDS
      const clock=actor.id==='naiwa'&&!muted&&audioCtx?laugh.play(audioCtx,audioCtx.destination,next,.85):null
      seek((clock?.()??next)%IDLE_SECONDS)
    }
    if(dirty){
      root.rotation.set(pitch,base+yaw,0,'XYZ')
      camera.zoom=zoom;camera.updateProjectionMatrix()
      renderer.render(stage,camera)
      dirty=false
    }
    last=t
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!h||!w)return
    const k=Math.min(devicePixelRatio||1,1280/Math.max(w,h))
    renderer.setSize(Math.round(w*k),Math.round(h*k),false)
    const ratio=w/h
    const wide=Math.hypot(size.x,size.z)
    fit=Math.max(size.y*1.32+wide*.12,wide*1.09/ratio,.01)
    camera.top=fit/2;camera.bottom=-camera.top;camera.right=camera.top*ratio;camera.left=-camera.right
    dirty=true
  }
  function stop(){spin=false;press(roll,false)}
  function view(angle=0,tilt=0){
    stop();mark(angle,tilt)
    yaw=angle*Math.PI/180;pitch=tilt*Math.PI/180;zoom=1;dirty=true
  }
  function model(id,label){
    laugh.stop()
    voice.hidden=id!=='naiwa'
    const g=decode(all[id])
    g.computeBoundingBox()
    g.boundingBox.getSize(size)
    if(mesh&&mesh.material!==colours&&mesh.material!==silk&&mesh.material!==painted)mesh.material.dispose()
    actor?.skeleton.dispose()
    root.clear()
    const skin=CAST.findIndex(c=>c.id===id)
    actor=cast[id]?{...rig(skin),id}:null
    const workshopItem=id.startsWith('lantern-')||id.startsWith('gather-')
    const mat=actor?costume(skin):party[id]?silk:workshopItem?painted:colours
    mat.polygonOffset=true;mat.polygonOffsetFactor=1;mat.polygonOffsetUnits=1
    const Model=actor?THREE.SkinnedMesh:THREE.Mesh
    mesh=new Model(g,mat)
    mesh.position.copy(g.boundingBox.getCenter(new THREE.Vector3())).negate()
    grid=new Model(g,lines);grid.visible=wire.getAttribute('aria-pressed')==='true'
    mesh.add(grid);root.add(mesh)
    motion.hidden=!actor
    if(actor){
      mesh.add(actor.bone.body)
      for(const layer of [mesh,grid]){
        layer.bind(actor.skeleton,new THREE.Matrix4())
        layer.frustumCulled=false
      }
      $('#action').textContent=IDLE_NAMES[id]
      seconds=0;scrub.value=0
      playback(playing)
    }
    base=(cast[id]||beast[id]||(!workshopItem&&all[id].poseTags)||['pig','piglet','granny','driver','cake','guard','runner'].includes(id))?-Math.PI/2:0
    $('#name').textContent=label
    $('#tri').textContent=g.userData.tris.toLocaleString('zh-CN')+' 三角面'
    $('#counter').textContent='NO. '+String(Object.keys(all).indexOf(id)+1).padStart(2,'0')+' / '+Object.keys(all).length
    view()
    if(!cast[id]){yaw=base===0?-.47:.47;pitch=.26;mark(null)}
    resize()
  }
  function choose(tab,id){
    const items=$('#items')
    items.replaceChildren()
    for(const key of $('.tabs').children)press(key,key.textContent===tab)
    for(const [k,label] of Object.entries(groups[tab])){
      const b=document.createElement('button')
      b.dataset.id=k
      if(heads[k]){
        const image=new Image()
        image.src='data:image/png;base64,'+heads[k];image.alt=''
        b.append(image)
      }else{
        const note=document.createElement('small')
        note.textContent='#'+String(Object.keys(all).indexOf(k)+1).padStart(2,'0')
        b.append(note)
      }
      b.append(label);items.append(b)
      b.onclick=e=>{
        for(const o of items.children)press(o,o===b)
        model(k,label)
        if(e.isTrusted)unlockLaugh()
        history.replaceState(null,'','#'+k)
      }
    }
    const selected=[...items.children].find(b=>b.dataset.id===id)
    const first=selected||items.firstChild
    first.click()
    items.scrollTop=0
    if(selected)selected.scrollIntoView({block:'nearest'})
  }
  for(const tab of Object.keys(groups)){
    const b=document.createElement('button')
    b.textContent=tab;b.onclick=()=>choose(tab)
    $('.tabs').append(b)
  }
  angles.forEach(b=>b.onclick=()=>view(+b.dataset.angle,Number(b.dataset.pitch||0)))
  wire.onclick=()=>{grid.visible=!grid.visible;press(wire,grid.visible);dirty=true}
  roll.onclick=()=>{spin=!spin;press(roll,spin);mark(null)}
  let tip
  canvas.onpointerdown=e=>{stop();canvas.setPointerCapture(e.pointerId);tip=e}
  canvas.onpointermove=e=>{
    if(tip?.pointerId!==e.pointerId)return
    yaw+=(e.clientX-tip.clientX)*.014
    pitch=THREE.MathUtils.clamp(pitch+(e.clientY-tip.clientY)*.012,-Math.PI/2,Math.PI/2)
    tip=e;mark(null);dirty=true
  }
  canvas.onlostpointercapture=()=>{tip=null}
  canvas.ondblclick=()=>view()
  canvas.onwheel=e=>{e.preventDefault();zoom=THREE.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.45,3.4);dirty=true}
  if(matchMedia('(pointer:coarse)').matches)$('#hint').textContent='滑动旋转　·　轻点正面复位'
  const id=location.hash.slice(1)
  choose(Object.keys(groups).find(k=>Object.hasOwn(groups[k],id))||'角色',Object.hasOwn(all,id)?id:'deepseek')
  new ResizeObserver(resize).observe($('#stage'))
  // TextureLoader sets map.image asynchronously. Draw once it is decoded.
  THREE.DefaultLoadingManager.onLoad=()=>{dirty=true}
  renderer.setAnimationLoop(frame)
}
