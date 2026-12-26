import {DUCK,nightAction} from './acts/dance-night.js'
import {canReturn} from './acts/dumpling.js'
import {canStuff,canRecover,NIAN,RECOVER_HEIGHT} from './acts/nian.js'
import {RULE,shoveAction,takeCount} from './market-rules.js'
export {canStuff,canRecover,RECOVER_HEIGHT}
// Captions are derived from the player's public state and visible role only.
// Leave the last piece alone. A player with a single item can still make
// a delivery even when the entire table piles in around the return trip.
export function withinReach(p,q,range=2.75){
  return q!==p&&q.stack?.length>=2&&!q.ice&&!q.down&&!q.tumble&&!q.inv&&
    Math.abs(q.y-p.y)<1.35&&Math.hypot(q.x-p.x,q.z-p.z)<range
}
export function labels(s,p){
  const a=s?.act||{}
  switch(s?.actId){
    case 'market':{
      const target=p?.canGrab&&s.players.find(q=>q.id===p.canGrab)
      const stealing=s.players.some(q=>q.snatcher===p?.id)
      const left=stealing?'偷货中':p?.heave?'落凳中':p?.bench?'砸板凳':p?.swap!=null?'换单':target?takeCount(p,target)>1?'偷两件':'偷一件':'揽货'
      return [left,p?.guarding?'护货中':p?.snatcher?'护货':shoveAction(s,p)||'护货',p?.ice>0?'挣脱':p?.canVault?'翻摊':'跳']
    }
    case 'dumpling':return [p?.full?'集结':p?.voucher?'免单招兵':a.fl?.[p?.team]<3?'集结':'招兵',p?.returning?'退菜中':canReturn(p)?'退菜':'颠勺','踩兵']
    case 'rush':return a.done?.includes(p?.id)?['扔行李','挤人','跳']:['滑翔','滑铲',p?.rider?'甩客':'起跳']
    case 'dance':
      if(a.step==='dark')return [nightAction(a.mine),a.mine?.duck?'反抹':'踮脚',a.mine?.oil?'抹油':'跳']
      if(a.step==='vote')return ['欢呼','撞人投票','跳']
      if(['tally','load','fly','cheer'].includes(a.step))return ['欢呼','','跳']
      return ['举手','鞠躬','跳']
    case 'nian':
      if(p?.id&&a.beast===p.id&&a.move==='perch')return ['喷火','','']
      if(p?.id&&a.beast===p.id)return ['吼/喷',a.snack?'吐回':'冲撞',canRecover(s,p)?'受身':'压顶']
      if(canStuff(s,p))return ['塞嘴','顶撞','跳']
      if(p?.down)return ['晃眼','扑','飘高']
      return [p?.stack?.length&&Math.hypot(p.x,p.z)<=NIAN.feed&&a.load<a.need?p.feedUntil>s.t?'投料中':'投料':'敲锣','顶撞','跳']
    default:return ['主动作','副动作','跳']
  }
}
// Remaining time for the local player's counter, using only their snapshot.
export function response(s,p){
  const a=s.act
  switch(s.actId){
    case 'market':
      if(p.snatcher)return ['dash',(p.tugEnd-s.t)/RULE.tug]
      break
    case 'dumpling':
      if(p.hotDish)return [canReturn(p)?'dash':'jump',p.impact/27]
      break
    case 'rush':
      if(p.rider)return ['jump',(p.depart-s.t)/.86]
      break
    case 'dance':
      if(a.step==='dark'&&a.mine?.duck)return ['dash',(a.mine.until-s.t)/DUCK]
      break
    case 'nian':
      if(canRecover(s,p))return ['jump',Math.max(0,p.y/RECOVER_HEIGHT)]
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
