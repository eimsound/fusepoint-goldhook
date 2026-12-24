import {danger,special,task} from '../../play/signals.js'
import {flat} from '../core.js'
import {NIAN} from '../acts/nian.js'
import {LAST} from '../acts/rush.js'
import {response} from '../actions.js'
const seconds=t=>Math.max(0,Math.ceil(t-1e-6))+' 秒'
const shows={gold:'击破金饺子',rain:'面粉雨',packet:'桌角捡面粉',spin:'转桌加速',steam:'蒸笼加兵'}

// No unseen players, hidden votes or event owners are queried here.
export function actSignal(s,p,cue){
  const a=s.act,[counter,progress]=response(s,p)
  switch(s.actId){
    case 'dumpling':
      if(a.win>=0)return special('pot',a.win===2?'平局':a.win===p.team?'我方获胜':'我方锅破了')
      if(counter)return danger('dish',counter==='dash'?'退菜':'跳开',null,progress)
      if(a.ev?.k==='chop'&&flat(p,a.ev)<4.5)return danger('chop','躲开筷子',null,a.ev.t/1.75)
      if(a.ev&&shows[a.ev.k]){
        if(a.ev.k==='gold'||a.ev.k==='packet'||a.ev.k==='rain')return task(a.ev.k,shows[a.ev.k],seconds(a.ev.t))
        return special(a.ev.k,shows[a.ev.k])
      }
      if(a.rush)return special('rush','面粉翻倍')
      return
    case 'rush':{
      if(counter)return danger('hitch','起跳甩客',null,progress)
      if(p.hitch)return special('ride','已扒箱')
      const [from,end]=a.doors||[70,79.4]
      if(a.done.includes(p.id))return
      if(s.t>end-LAST.call&&-p.z>362)return danger('leap','跳向车门')
      if(cue?.key==='jump'&&cue.marker?.label==='落点')return danger('track','跳过轨道',null,cue.progress)
      if(cue?.key==='dash')return danger('sweep','滑铲钻杆')
      if(s.t>=from)return task('door','列车即将发车',seconds(end-s.t))
      return
    }
    case 'dance':
      if(counter)return danger('grease','踮脚反抹',null,progress)
      if(a.step==='dark')return task('dark',a.mine?.role==='good'?'关灯 · 找线索':'关灯 · 偷吃',seconds(a.until-s.t))
      if(a.step==='vote'){
        const target=s.players.find(q=>q.id===a.mine?.vote)
        return task('vote',target?'已投 '+target.name:'冲撞投票',seconds(a.until-s.t))
      }
      if(a.step==='lit')return special('lit','开灯 · 看线索')
      return
    case 'nian':{
      const own=a.beast===p.id
      if(a.over)return special('result',a.over==='beast'?'年兽获胜':'村民获胜')
      if(counter)return danger('counter',counter==='dash'?'吐回炮料':counter==='fire'?'塞嘴':'躲开反喷',null,progress)
      if(own&&a.snack)return danger('choke','冲撞冷却中')
      if(!own&&!p.down){
        if(Math.hypot(p.x-a.cx,p.z-a.cz)>a.ring-1)return danger('ring','回到圈内')
        if(a.lobs.some(q=>q.T-q.t<.7&&flat(p,q)<NIAN.lobSize+.5))return danger('lob','躲火球')
        if(cue?.key==='jump'&&a.waves.length)return danger('wave','跳过冲击波')
        if(a.move==='inhale'&&flat(p,s.players.find(q=>q.id===a.beast))<NIAN.roarRange*1.2)return danger('roar','躲到掩体后')
        if((a.move==='brace'||a.move==='charge')&&cue?.key==='move'&&!cue.marker)return danger('lane','侧移避开冲撞')
        if(a.move==='air')return danger('dunk','跳起顶撞')
      }
      if(a.fuse>0)return task('fuse',own?'扑灭引线':'保护炮台',a.fuse.toFixed(1)+' 秒')
      if(a.move==='perch')return task('perch',own?'守住门楼':'引下年兽',seconds(a.ml-a.mt))
      if(a.morph<1&&own)return special('beast','你是年兽')
      return
    }
  }
}
