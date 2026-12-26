import {danger,special,task} from '../../play/signals.js'
import {DISH} from '../acts/dumpling.js'
import {flat} from '../core.js'
import {LAST} from '../acts/rush.js'
import {response} from '../actions.js'
const seconds=t=>Math.max(0,Math.ceil(t-1e-6))+' 秒'
const shows={gold:'金饺子',rain:'面粉雨',packet:'桌角面粉',spin:'转桌加速',steam:'蒸笼加兵'}

// No unseen players, hidden votes or event owners are queried here.
export function actSignal(s,p,cue){
  const a=s.act,[counter,progress]=response(s,p)
  switch(s.actId){
    case 'dumpling':
      if(a.win>=0)return special('pot',a.win===2?'平局':a.win===p.team?'我方获胜':'我方锅破了')
      if(counter)return danger('dish',counter==='dash'?'退菜':'跳开',null,progress)
      if(a.ev?.k==='chop'&&flat(p,a.ev)<4.5)return danger('chop','躲开筷子',null,a.ev.t/DISH.delay)
      if(p.boil&&p.boil>30*DISH.boil*.5)return danger('boil','离开锅沿',null,1-p.boil/(30*DISH.boil))
      if(a.ev&&shows[a.ev.k])return task(a.ev.k,shows[a.ev.k],seconds(a.ev.t))
      return
    case 'rush':{
      if(counter)return danger('hitch','起跳甩客',null,progress)
      if(p.hitch)return special('ride','已扒箱')
      if(a.done.includes(p.id))return
      const [from,end]=a.doors||[70,79.4]
      if(s.t>=end-LAST.call&&cue?.key==='jump'&&cue.marker?.label==='车门')return danger('leap','跳上车')
      if(s.t>=from&&cue?.key==='move'&&cue.marker?.label==='车门')return task('door','对准车门',seconds(end-s.t))
      if(cue?.marker?.label==='转弯跳')return danger('turn',cue.hint)
      if(cue?.key==='fire'&&cue.marker&&!p.glide)return special('glide','按住滑翔')
      if(cue?.key==='jump'&&cue.marker?.label==='落点')return danger('track',cue.hint,null,cue.progress)
      if(cue?.key==='dash')return danger('sweep','滑铲')
      if(cue?.key==='jump')return danger('jump',cue.hint)
      return
    }
    case 'dance':
      if(counter)return danger('grease','踮脚反抹',null,progress)
      return
    case 'nian':{
      const own=a.beast===p.id
      if(a.over)return special('result',a.over==='beast'?'年兽获胜':'村民获胜')
      if(own&&counter==='jump')return danger('recover','落地受身',null,progress)
      if(own&&a.recover)return special('ready','已受身')
      if(counter)return danger('counter',counter==='dash'?'吐回炮料':counter==='fire'?'塞嘴':'躲开反喷',null,progress)
      if(own&&a.snack)return danger('choke','冲撞冷却中')
      if(cue?.threat)return danger(cue.threat,cue.hint)
      if(!own&&!p.down&&a.move==='air'&&['jump','dash'].includes(cue?.key))return danger('dunk',cue.hint)
      if(a.fuse>0&&!p.down)return task('fuse',own?cue?.key==='jump'?'压顶灭火':'撞灭引线':'保护炮台',a.fuse.toFixed(1)+' 秒')
      if(a.move==='perch'&&!p.down)return task('perch',own?'守住门楼':'引下年兽',seconds(a.ml-a.mt))
      if(own&&a.smother>s.t)return special('snuffed','引线已灭')
      if(own&&a.load>=Math.ceil(a.need*.7))return special('full','炮台还差 '+(a.need-a.load)+' 件')
      return
    }
  }
}
