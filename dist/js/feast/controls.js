// The race runs towards -z. Table, dance floor and village all keep +x to
// screen right. Only the market rotates the input basis with the camera.
import {POTS,SWEEP} from './acts/dumpling.js'
export const ORIENT=-Math.PI/2
export function fixedInput(s,p,k,cursor){
  const a=s.act,walking=Math.hypot(k.x,k.y)>.08
  const face=(x,z)=>{
    const len=Math.hypot(x,z)
    k.ax=len>.05?x/len:0;k.ay=len>.05?z/len:0
    return k
  }
  const toward=q=>face(q.x-p.x,q.z-p.z)
  if(s.actId==='rush'){
    // On the roof the simulation already mirrors motion and leads a throw.
    if(a.done.includes(p.id))return face(0,0)
    return walking?face(k.x,k.y):face(0,-1)
  }
  if(s.actId==='dance'){
    if(a.step==='dark'||a.step==='vote'){
      if(cursor)return toward(cursor)
      if(walking)return face(k.x,k.y)
    }
    return face(0,0)
  }
  if(s.actId==='dumpling'){
    if(cursor)return toward(cursor)
    if(walking)return face(k.x,k.y)
    const rival=closest(s,p,q=>q.team!==p.team&&!q.down,SWEEP)
    if(rival)return toward(rival)
    return toward(POTS[1-p.team])
  }
  if(s.actId==='nian'){
    if(a.beast!==p.id){
      const beast=s.players.find(q=>q.id===a.beast)
      return walking||!beast?face(k.x,k.y):toward(beast)
    }
    if(cursor)return toward(cursor)
    if(walking)return face(k.x,k.y)
    const q=closest(s,p,q=>!q.down,28)
    return q?toward(q):face(Math.cos(p.a),Math.sin(p.a))
  }
  return k
}
export function closest(s,p,accept,range=Infinity){
  let found
  for(const q of s.players){
    if(q.id===p.id||!accept(q))continue
    const d=Math.hypot(q.x-p.x,q.z-p.z)
    if(d<range){found=q;range=d}
  }
  return found
}

export function fieldGuide(s,p,touch){
  switch(s.actId){
    case 'dumpling':return (touch?'摇杆定颠勺方向，停下自动朝对手或敌锅。':'鼠标指向桌面，右键颠勺。K 顺移动方向出勺。')+'踩盘选馅，离开后仍按此馅招兵。'
    case 'rush':return (touch?'摇杆向上':'按 W')+'前进，见转弯跳就起跳，按住滑翔。绕开立柱再滑铲。'
    case 'dance':return '口令进框再按。三席各有红包，每晚选一席'+(touch?'按住主键':'按住左键或 J')+'查席或夹菜，贪吃会留下更清楚的脚印。踮脚可反抹油。'
    case 'nian':return p?.id===s.act?.beast?(touch?'摇杆定方向，停下自动朝最近的村民。':'鼠标指向猎物，近吼远喷。')+'撞灭引线免晕。被抛起后下落时按受身。':'离年兽八米内才能顶撞，停下顶撞会朝向年兽。'
    default:return ''
  }
}
