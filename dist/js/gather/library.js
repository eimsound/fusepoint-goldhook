import {GROUPS,CARDS,picture} from './cards.js'
import {icon} from '../icons.js'

// The three original navigation groups remain valid links without JS.
// Reuse their targets so the offline and hosted galleries share one path.
export function library(root){
  const old=[...root.children].filter(e=>e.tagName==='NAV')
  const party=old[0].querySelector('a').getAttribute('href').split('?')[0]
  const tabs=document.createElement('div'),space=document.createElement('div')
  tabs.className='libTabs';space.className='libItems'
  tabs.setAttribute('role','group');tabs.setAttribute('aria-label','选择玩法分类')
  const pages=GROUPS.map(({name,ids},i)=>{
    const list=document.createElement('nav')
    list.setAttribute('aria-label',name)
    list.innerHTML=ids.map(id=>{
      const g=CARDS[id]
      return '<a href="'+party+'?mode='+id+'">'+picture(id)+'<span><b>'+g.name+'</b></span>'+icon('forward',17)+'</a>'
    }).join('')
    return {name,list,first:ids[0],index:i+1}
  })
  for(const list of old){
    const title=list.previousElementSibling
    const links=[...list.children]
    let first
    for(const link of links){
      const id=new URL(link.href).searchParams.get('mode')||(/fuse/i.test(link.pathname.split('/').pop())?'fuse':'mine')
      const name=link.textContent
      first??=id
      link.innerHTML='<i class="oldIcon">'+icon(id,26)+'</i><span><b>'+name+'</b></span>'+icon('forward',17)
    }
    pages.push({name:title.textContent,list,first})
    title.remove()
  }
  const row=document.createElement('div')
  row.className='libSplit';row.append(tabs,space);root.append(row)
  root.classList.add('library')
  for(const [j,{name,list,first,index}] of pages.entries()){
    const button=document.createElement('button')
    button.type='button';button.dataset.slot='button';button.setAttribute('aria-controls','shelf'+j)
    button.innerHTML=icon(first,19)+'<span>'+name+'</span>'
    button.onclick=()=>{
      for(const [k,q] of pages.entries()){
        q.list.hidden=k!==j
        tabs.children[k].setAttribute('aria-pressed',String(k===j))
      }
      play.hidden=!index
      if(index){
        play.dataset.series=index
        play.firstElementChild.textContent='连玩这五关'
      }
      space.scrollTop=0
    }
    tabs.append(button)
    list.id='shelf'+j
    list.className='libraryList'
    space.append(list)
  }
  const group=document.createElement('footer')
  group.innerHTML='<button data-slot="button" type="button" data-series="mix">'+icon('random',17)+'推荐混搭</button>'+
    '<button data-slot="button" type="button" data-series="1"><span>连玩这五关</span>'+icon('forward',17)+'</button>'
  const play=group.lastElementChild
  for(const b of group.children)b.onclick=()=>location.assign(party+'?series='+b.dataset.series)
  space.append(group)
  // Opening the category isn't a gameplay choice and writes no preferences.
  tabs.addEventListener('keydown',e=>{
    const current=[...tabs.children].indexOf(e.target)
    if(current<0||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
    e.preventDefault()
    const n=pages.length,step=e.key==='ArrowUp'||e.key==='ArrowLeft'?-1:1
    const next=e.key==='Home'?0:e.key==='End'?n-1:(current+step+n)%n
    const target=tabs.children[next]
    target.focus();target.click()
  })
  tabs.firstElementChild.click()
}
