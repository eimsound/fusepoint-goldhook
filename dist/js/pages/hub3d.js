import {village} from '../shell/village.js'
let skin=7
try{skin=JSON.parse(localStorage.getItem('club:profile'))?.skin??skin}catch{}
const view=document.querySelector('.hero .view'),live=on=>document.body.classList.toggle('live',on)
view.addEventListener('webglcontextlost',()=>live(false),true)
try{
  const start=()=>village.mount(view,{picky:true}).then(()=>live(true),()=>live(false))
  village.wear(skin);start()
  addEventListener('pagehide',()=>{village.dispose();live(false)})
  addEventListener('pageshow',e=>{if(e.persisted)start()})
}catch(err){console.warn('这台设备用画的就好',err)}
