import {icon} from '../icons.js'
import {CARDS} from './cards.js'

// Only the stage canvas, immediately after rendering. No camera permission,
// HUD, other tabs, uploads or persistent browser storage. At most eight frames
// per playlist (five shutters and three possible group portraits).
export function photograph(stage){
  const {width,height}=stage
  if(!width||!height)return
  const scale=Math.min(1,1056/Math.max(width,height))
  const shot=document.createElement('canvas')
  shot.width=Math.round(width*scale);shot.height=Math.round(height*scale)
  shot.getContext('2d').drawImage(stage,0,0,shot.width,shot.height)
  return shot
}

export class PartyPhotos{
  constructor(){this.frames=new Map()}
  remember(mode,n,canvas){
    if(!canvas)return
    const title=CARDS[mode].name+(mode==='album'?' · 第 '+n+' 张':'')
    this.frames.set(mode+n,{title,canvas})
  }
  reset(){
    this.dialog?.close()
    this.dialog?.remove()
    this.dialog=null;this.frames.clear()
  }
  mount(parent){
    const target=parent?.querySelector('.scoreList')
    if(!target||!this.frames.size)return
    const open=document.createElement('button')
    open.type='button';open.className='gPhotosOpen'
    open.innerHTML=icon('album',19)+'看合影 <b>'+this.frames.size+' 张</b>'+icon('forward',17)
    open.onclick=()=>this.show(parent)
    target.before(open)
  }
  show(parent){
    const photos=[...this.frames.values()]
    if(!photos.length||this.dialog?.open)return
    const dialog=this.dialog=document.createElement('dialog')
    dialog.className='gPhotoViewer'
    dialog.setAttribute('aria-labelledby','photoTitle')
    dialog.innerHTML='<header><h2 id="photoTitle"></h2><button type="button" aria-label="关闭相册">'+icon('x',20)+'</button></header>'+
      '<figure></figure><footer><button type="button" aria-label="上一张">'+icon('back',21)+'</button>'+
      '<span aria-live="polite"></span><button type="button" aria-label="下一张">'+icon('forward',21)+'</button>'+
      '<a>保存这张</a></footer>'
    parent.append(dialog)
    const [close,prev,next]=dialog.querySelectorAll('button')
    const save=dialog.querySelector('a')
    let index=photos.length-1
    const display=i=>{
      index=(i+photos.length)%photos.length
      const {title,canvas}=photos[index]
      dialog.querySelector('h2').textContent=title
      dialog.querySelector('figure').replaceChildren(canvas)
      canvas.setAttribute('aria-label',title)
      dialog.querySelector('span').textContent=(index+1)+' / '+photos.length
      save.download=title+'.png'
      save.href=canvas.toDataURL('image/png')
    }
    close.onclick=()=>dialog.close()
    prev.onclick=()=>display(index-1)
    next.onclick=()=>display(index+1)
    if(photos.length===1)prev.hidden=next.hidden=true
    dialog.onkeydown=e=>{
      if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
        e.preventDefault();display(index+(e.key==='ArrowRight'?1:-1))
      }
      e.stopPropagation()
    }
    dialog.onclose=()=>{
      if(this.dialog===dialog)this.dialog=null
      dialog.remove()
    }
    display(index);dialog.showModal()
  }
}
