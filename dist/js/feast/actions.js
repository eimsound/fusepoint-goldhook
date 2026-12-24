// Captions are derived from the player's public state and visible role only.
// Leave the last piece alone. A player with a single item can still make
// a delivery even when the entire table piles in around the return trip.
export function withinReach(p,q,range=2.75){
  return q!==p&&q.stack?.length>=2&&!q.ice&&!q.down&&!q.tumble&&!q.inv&&
    Math.abs(q.y-p.y)<1.35&&Math.hypot(q.x-p.x,q.z-p.z)<range
}
export function canStuff(s,p){
  const a=s.act
  if(!p?.stack?.length||p.down||p.tumble>0||a.over||a.move!=='inhale'||a.snack||p.id===a.beast)return false
  const b=s.players.find(q=>q.id===a.beast)
  if(!b)return false
  const x=p.x-b.x,z=p.z-b.z,d=Math.hypot(x,z)
  return d<7.6&&d>0&&(x*Math.cos(a.dir)+z*Math.sin(a.dir))>.3*d
}
export function labels(s,p){
  const a=s?.act||{}
  switch(s?.actId){
    case 'market':{
      const heavy=p?.stack?.length>=3,face=q=>{
        const d=Math.hypot(q.x-p.x,q.z-p.z)
        return d<.08||((q.x-p.x)*Math.cos(p.a)+(q.z-p.z)*Math.sin(p.a))/d>.35
      }
      const shove=!heavy&&p&&s.players.some(q=>q.ice>0&&q!==p&&Math.hypot(p.x-q.x,p.z-q.z)<2.8&&face(q))
      const bench=!heavy&&p&&a.benches?.some(q=>q.s===1&&Math.hypot(p.x-q.x,p.z-q.z)<2.4&&face(q))
      return [p?.heave?'砸下':p?.bench?'摆凳':p?.canGrab?'偷一件':'揽货',p?.snatcher?'护货':shove?'推冰':bench?'拆凳':'扶稳',p?.ice>0?'挣脱':'跳']
    }
    case 'dumpling':return [a.fl?.[p?.team]<3?'鼓舞':'招兵',p?.hotDish===1&&p.dashCd<.12?'退菜':'颠勺','踩兵']
    case 'rush':return a.done?.includes(p?.id)?['扔行李','挤人','跳']:['滑翔','滑铲',p?.rider?'甩客':'起跳']
    case 'dance':
      if(a.step==='dark')return ['照贼',a.mine?.duck?'反抹':'踮脚',a.mine?.oil?'抹油':'跳']
      if(a.step==='vote')return ['欢呼','指认','跳']
      return ['举手','鞠躬','跳']
    case 'nian':
      if(p?.id&&a.beast===p.id)return ['吼/喷',a.snack?'吐回':'冲撞','压顶']
      if(canStuff(s,p))return ['塞嘴','顶撞','跳']
      if(p?.down)return ['晃眼','扑','飘高']
      return [p?.stack?.length&&Math.hypot(p.x,p.z)<=8&&a.load<a.need?'投料':'敲锣','顶撞','跳']
    default:return ['主动作','副动作','跳']
  }
}
// Remaining time for the local player's counter, using only their snapshot.
export function response(s,p){
  const a=s.act
  switch(s.actId){
    case 'dumpling':
      if(p.hotDish)return [p.hotDish===1&&p.dashCd<.12?'dash':'jump',p.impact/27]
      break
    case 'rush':
      if(p.rider)return ['jump',(p.depart-s.t)/.86]
      break
    case 'dance':
      if(a.step==='dark'&&a.mine?.duck)return ['dash',(a.mine.until-s.t)/.55]
      break
    case 'nian':
      if(a.snack===p.id)return ['move',(a.ml-a.mt)/.62]
      if(a.snack&&a.beast===p.id&&p.dashCd<=.05)return ['dash',(a.ml-a.mt)/.62]
      if(canStuff(s,p))return ['fire',1-a.mt/a.ml]
  }
  return ['',0]
}
export function steps(s,p){
  const [left,right,jump]=labels(s,p)
  return [['move','移动','WASD'],['fire',left,'左键'],['dash',right,'右键'],['jump',jump,'空格']]
}
