import {village} from '../shell/village.js'
let skin=7
try{skin=JSON.parse(localStorage.getItem('club:profile'))?.skin??skin}catch{}
try{
  village.wear(skin);village.mount(document.querySelector('.hero .view'))
  document.body.classList.add('live')
  addEventListener('pagehide',()=>{village.dispose();document.body.classList.remove('live')})
  addEventListener('pageshow',e=>{if(e.persisted){village.mount(document.querySelector('.hero .view'));document.body.classList.add('live')}})
}catch(err){console.warn('这台设备用画的就好',err)}
