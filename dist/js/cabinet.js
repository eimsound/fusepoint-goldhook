// Inspect the bind pose without going through the lobby or running a match.
import * as THREE from '../vendor/three.js'
import {CAST} from './cast.js'
import {heads} from './art/heads.js'
import {meshes as cast} from './art/cast.js'
import {meshes as beast} from './art/beast.js'
import {meshes as party} from './art/party.js'
import {lacquer} from './classic/sculpt.js'
import {meshes as town} from './art/town.js'
import {decode} from './kit/library.js'
import {facade} from './kit/town.js'
import {costume} from './kit/relatives.js'

const $=s=>document.querySelector(s)
const groups={
  角色:Object.fromEntries(CAST.map(c=>[c.id,c.name])),
  派对:{playhouse:'迎春戏楼',raceGate:'花灯赛门',horse:'竹马',carp:'锦鲤花灯',treasure:'聚宝盆',ingot:'金元宝',lucky:'压岁红包',cracker:'大鞭炮',pyro:'烟花箱',tangyuan:'芝麻汤圆',goal:'青瓷球门',cage:'金丝笼',tower:'烽火台',gun:'铜炮',guard:'虎卫',runner:'玉兔',chess:'象棋',barge:'画舫',lily:'荷花灯',pad:'擂台',drum:'花鼓',cake:'年糕',pao:'冲天炮',fort:'城墙',rail:'雪栏',festoon:'灯笼串',stand:'看台',pole:'旗杆',plaque:'金边匾',deck:'木台',nut:'弹丸',flame:'火苗',wick:'引信'},
  年街:{nian:'年兽',skyrocket:'冲天火箭',bell:'钟楼',home:'雪屋',courtyard:'四合院',inn:'客栈',balcony:'望楼',vermilion:'红棚',indigo:'蓝棚',gate:'牌楼',garden:'园墙',gables:'山墙',arcade:'长廊',theatre:'戏台',lantern:'灯笼',bench:'长凳',pine:'雪松',pit:'火盆',table:'木桌',post:'灯柱',snowman:'雪人',persimmon:'柿子树'},
  年货:{fish:'年年有鱼',gold:'金鲤鱼',bun:'一笼馒头',orange:'大吉大利',duck:'烤鸭',sausage:'腊肠',wine:'年酒',cabbage:'白菜',gift:'礼盒',envelope:'红包',trotter:'猪蹄',pig:'年猪',piglet:'小猪',granny:'姥姥',grannyArm:'衣袖',driver:'车夫',trike:'三轮车',wheel:'车轮',porcelain:'青花饭碗',wax:'红烛',stool:'方凳'},
  饺子:{pork:'鲜肉刀兵',prawn:'虾仁射手',pepper:'辣椒火兵',chef:'掌勺旗手',porkKing:'鲜肉大将',prawnKing:'虾仁大将',pepperKing:'辣椒大将'},
  工坊:{crane:'港口吊车',stack:'烟囱',warehouse:'仓库',office:'办公楼',pump:'泵房',works:'厂房',crate:'木箱',carbine:'步枪',shaft:'矿井入口',minecart:'矿车',rollers:'轮组',windlass:'绞盘',towbar:'牵引杆',orebasket:'矿篮'}
}
const all=Object.fromEntries(Object.values(groups).flatMap(group=>Object.keys(group).map(k=>[k,cast[k]||beast[k]||town[k]||party[k]])))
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
  const colours=facade(),silk=lacquer(),lines=new THREE.MeshBasicMaterial({
    wireframe:true,transparent:true,opacity:.52,color:0x28162c,depthWrite:false,side:THREE.DoubleSide
  })
  let mesh,grid,base=0,yaw=0,pitch=0,zoom=1,fit=1,spin=false,dirty=true,last=0
  const press=(b,on)=>b.setAttribute('aria-pressed',String(on))
  const wire=$('#wire'),roll=$('#spin'),angles=[...document.querySelectorAll('[data-angle]')]
  const mark=angle=>angles.forEach(b=>press(b,angle===+b.dataset.angle))
  function frame(t){
    if(spin){yaw+=Math.min(.1,(t-last)/1000)*.78;dirty=true}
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
    const k=Math.min(1,424/Math.max(w,h))
    renderer.setSize(Math.round(w*k),Math.round(h*k),false)
    const ratio=w/h
    const wide=Math.hypot(size.x,size.z)
    fit=Math.max(size.y*1.32+wide*.12,wide*1.09/ratio,.01)
    camera.top=fit/2;camera.bottom=-camera.top;camera.right=camera.top*ratio;camera.left=-camera.right
    dirty=true
  }
  function stop(){spin=false;press(roll,false)}
  function view(angle=0){
    stop();mark(angle)
    yaw=angle*Math.PI/180;pitch=0;zoom=1;dirty=true
  }
  function model(id,label){
    const g=decode(all[id])
    g.computeBoundingBox()
    g.boundingBox.getSize(size)
    if(mesh&&mesh.material!==colours&&mesh.material!==silk)mesh.material.dispose()
    root.clear()
    const mat=cast[id]?costume(CAST.findIndex(c=>c.id===id)):party[id]?silk:colours
    mat.polygonOffset=true;mat.polygonOffsetFactor=1;mat.polygonOffsetUnits=1
    mesh=new THREE.Mesh(g,mat)
    mesh.position.copy(g.boundingBox.getCenter(new THREE.Vector3())).negate()
    grid=new THREE.Mesh(g,lines);grid.visible=wire.getAttribute('aria-pressed')==='true'
    mesh.add(grid);root.add(mesh)
    base=(cast[id]||beast[id]||all[id].poseTags||['pig','piglet','granny','driver','cake','guard','runner'].includes(id))?-Math.PI/2:0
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
      b.onclick=()=>{
        for(const o of items.children)press(o,o===b)
        model(k,label)
        history.replaceState(null,'','#'+k)
      }
    }
    const selected=[...items.children].find(b=>b.dataset.id===id)
    const first=selected||items.firstChild
    first.click()
    items.scrollTop=0
  }
  for(const tab of Object.keys(groups)){
    const b=document.createElement('button')
    b.textContent=tab;b.onclick=()=>choose(tab)
    $('.tabs').append(b)
  }
  angles.forEach(b=>b.onclick=()=>view(+b.dataset.angle))
  wire.onclick=()=>{grid.visible=!grid.visible;press(wire,grid.visible);dirty=true}
  roll.onclick=()=>{spin=!spin;press(roll,spin);mark(null)}
  let tip
  canvas.onpointerdown=e=>{stop();canvas.setPointerCapture(e.pointerId);tip=e}
  canvas.onpointermove=e=>{
    if(tip?.pointerId!==e.pointerId)return
    yaw+=(e.clientX-tip.clientX)*.014
    pitch=THREE.MathUtils.clamp(pitch+(e.clientY-tip.clientY)*.012,-1.48,1.48)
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
