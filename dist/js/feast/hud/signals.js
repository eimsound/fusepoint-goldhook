import {danger,special,task} from '../../play/signals.js'
import {nightHint} from '../acts/dance-night.js'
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
      if(p.rally>s.t)return task('rally',cue?.key==='dash'?'归队 · 可颠勺':'小兵集结',seconds(p.rally-s.t))
      if(p.voucher&&!p.full&&!p.fireCd)return special('voucher','占灶 · 下次招兵免单')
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
      if(s.t>end-LAST.call&&cue?.key==='jump'&&cue.marker?.label==='车门')return danger('leap','跳向车门')
      if(cue?.marker?.label==='转弯跳')return danger('turn',cue.hint)
      if(cue?.marker?.label==='绕柱'||cue?.marker?.label==='起跳点')return special('route',cue.hint)
      if(cue?.key==='fire'&&cue.marker?.label==='落点')return special('glide',cue.hint)
      if(cue?.key==='move'&&cue.marker?.label==='月台')return special('route',cue.hint)
      if(cue?.key==='jump'&&cue.marker?.label==='落点')return danger('track','跳过轨道',null,cue.progress)
      if(cue?.key==='dash')return danger('sweep','滑铲钻杆')
      if(cue?.key==='jump')return danger('jump',cue.hint)
      if(s.t>=from)return task('door','列车即将发车',seconds(end-s.t))
      return
    }
    case 'dance':
      if(counter)return danger('grease','踮脚反抹',null,progress)
      if(a.step==='dark')return task('dark',nightHint(a.mine),seconds(a.until-s.t),a.mine?.progress||null)
      if(a.step==='vote'){
        const target=s.players.find(q=>q.id===a.mine?.vote)
        return task('vote',target?(a.runoff?'复投 ':'已投 ')+target.name:a.runoff?'平票 · 重新投票':'点名投票',seconds(a.until-s.t))
      }
      if(a.step==='lit')return special('lit','开灯 · 已归位')
      return
    case 'nian':{
      const own=a.beast===p.id
      if(a.over)return special('result',a.over==='beast'?'年兽获胜':'村民获胜')
      if(own&&counter==='jump')return danger('recover','落地前点受身',null,progress)
      if(own&&a.recover)return special('ready','已准备受身')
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
      if(a.fuse>0)return task('fuse',own?cue?.key==='jump'?'压顶踩灭引线':'冲向炮台灭火':'保护炮台',a.fuse.toFixed(1)+' 秒')
      if(a.move==='perch')return task('perch',own?'守住门楼':'引下年兽',seconds(a.ml-a.mt))
      if(a.morph<1&&own)return special('beast','你是年兽')
      if(own&&a.smother>s.t)return special('snuffed','撞灭引线，顺利脱身')
      if(own&&a.move==='air')return special('air',a.jump>0?'被抛飞，等落地':'下落时可受身')
      if(own&&a.load>=Math.ceil(a.need*.7))return special('full','炮台快满 · 还差 '+(a.need-a.load)+' 件')
      return
    }
  }
}
