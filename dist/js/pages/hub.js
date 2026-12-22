// Front page: gameplay stills at once, the live village on big screens a moment later,
// and one box that takes any room number to the right game.
import {scene,SCENE_CSS} from '../shell/scenes.js'
import {VERBS} from '../verbs.js'
import {doorOf,served} from '../doors.js'
const $=id=>document.getElementById(id)
document.head.insertAdjacentHTML('beforeend','<style>'+SCENE_CSS+'</style>')
for(const el of document.querySelectorAll('[data-scene]'))el.insertAdjacentHTML('afterbegin',scene(el.dataset.scene))
for(const a of $('allGames').querySelectorAll('a')){
  const id=new URL(a.href).searchParams.get('mode')||(/fuse/i.test(a.pathname.split('/').pop())?'fuse':'mine')
  if(VERBS[id]){
    const small=document.createElement('small')
    small.textContent=VERBS[id]
    a.append(small)
  }
}
const code=$('code'),door=$('door')
const say=(title,more)=>{$('say').textContent=title;$('more').textContent=more}
function paint(){
  const v=code.value
  document.querySelector('.digits').innerHTML=Array.from({length:6},(_,i)=>`<i class="${i===v.length?'next':''}">${v[i]||''}</i>`).join('')
}
function refuse(title,more){
  say(title,more);door.className='shake';setTimeout(()=>door.className='',450);code.value='';paint();code.focus()
}
let asking=false
const server=document.body.hasAttribute('data-standalone')?Promise.resolve(false):served()
const allGames=$('allGames')
$('pickGame').onclick=()=>allGames.showModal()
$('closeGames').onclick=()=>allGames.close()
allGames.addEventListener('click',e=>{
  if(e.target!==allGames)return
  const box=allGames.getBoundingClientRect()
  if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)allGames.close()
})
async function enter(){
  if(asking)return
  const room=code.value;if(room.length<6)return refuse('还差几位','房间号是 6 位数字')
  asking=true;door.className='busy';say('敲门中','等一小下')
  if(!await server){asking=false;location.href=document.querySelector('[data-scene="'+doorOf(room)+'"]').closest('a').href+'?room='+room+'&peer=1&go=1';return}
  try{
    const res=await fetch('./api/room/'+room,{cache:'no-store'}),found=await res.json()
    if(!res.ok)refuse('没这间房',res.status===429?'敲太快了，歇几秒':'再看一眼号码')
    else{say('找到了',found.people+' 个人在里面');location.href='.'+found.path+'?room='+room+'&go=1'}
  }catch{refuse('没连上','看看网，再试一次')}
  asking=false
}
code.addEventListener('input',()=>{code.value=code.value.replace(/\D/g,'').slice(0,6);paint();if(code.value.length===6)enter()})
door.addEventListener('submit',e=>{e.preventDefault();enter()})
// Coming back with the back button restores the page exactly as it was left.
addEventListener('pageshow',()=>{code.value='';door.className='';say('有房间号？','哪个游戏都能进');paint()})
addEventListener('keydown',e=>{if(!allGames.open&&/^\d$/.test(e.key)&&document.activeElement!==code)code.focus()})
if(matchMedia('(min-width:1000px) and (min-height:560px)').matches&&!navigator.connection?.saveData)addEventListener('load',()=>{
  import('./hub3d.js').catch(()=>document.body.classList.remove('live'))
})
