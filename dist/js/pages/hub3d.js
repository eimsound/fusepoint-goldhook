import {village} from '../shell/village.js'
let skin=7
try{skin=JSON.parse(localStorage.getItem('club:profile'))?.skin??skin}catch{}
try{
  const start=()=>village.mount(document.querySelector('.hero .view')).then(()=>document.body.classList.add('live'))
  village.wear(skin);start()
  addEventListener('pagehide',()=>{village.dispose();document.body.classList.remove('live')})
  addEventListener('pageshow',e=>{if(e.persisted)start()})
}catch(err){console.warn('这台设备用画的就好',err)}
