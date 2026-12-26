// Keep live text for outcomes that the field cannot show on its own.
// The per-seat cues below also give nonvisual players a short announcement.
import {danger,special,task} from '../play/signals.js'
import {distance,REACH,TOWER,guardTower,repairTower,jumpThreat,expressRange,canSprint,canParry,passPossible,inspectTarget} from './rules.js'
const seconds=t=>Math.max(0,t).toFixed(1)+' 秒'

export function instrument(s,p){
  switch(s.mode){
    case 'loot':{
      const r=p.receipt
      return r?.until>s.t?(r.remote?'隔空存入':'存入')+' +'+r.paid:''
    }
    case 'ball':{
      const b=s.ball
      if(b.passTo===p.id)return '接应'
      if(b.last===p.id&&s.t<b.trapUntil)return '护球'
      if(s.golden&&b.restartAt>s.t)return '金球'
      return ''
    }
    case 'boss':return s.voteTime||s.reveal?'':s.finding||''
    default:return ''
  }
}

export function classicSignal(s,p){
  switch(s.mode){
    case 'loot':
      if(!p.fireCd&&expressRange(p,s.zones[0]))return task('express','隔空存')
      if(p.bag)return task('bag'+p.bag,p.bag+' 包')
      return
    case 'bomb':{
      const holder=s.players.find(q=>q.id===s.holder)
      if(!holder)return
      if(holder===p){
        if(!passPossible(s))return danger('blast',canSprint(s,p)?'可抢跑':'即将引爆','引线 '+seconds(s.fuse))
        const locked=s.t<s.passLock
        const action=locked?'再等 '+seconds(s.passLock-s.t):canSprint(s,p)?'可抢跑':'持炮'
        return danger(locked?'lock':canSprint(s,p)?'sprint':'pass',action,'引线 '+seconds(s.fuse))
      }
      const d=distance(p,holder)
      if(d<=REACH.blast&&s.fuse<=1)return danger('blast','爆炸范围内')
      if(d<=REACH.bomb&&s.t>=s.passLock-.18&&canParry(s,p)&&!p.dashCd)return danger('parry','反拍')
      return
    }
    case 'ball':
      if(s.golden&&s.teams[0]===s.teams[1])return task('gold','金球决胜')
      return
    case 'boss':{
      if(!s.boss||s.voteTime||s.reveal)return
      const zone=s.zones.find(q=>q.type==='warning'&&!q.caller&&distance(q,p)<=q.r)
      if(zone)return danger('red',s.players.length<4&&!p.dashCd?'消灾':'红圈',seconds(zone.time))
      if(s.players.length>=4&&s.spy!==p.id&&!p.dashCd&&inspectTarget(s,p)?.suspect>0)return task('inspect','照妖')
      return
    }
    case 'zone':{
      const guard=guardTower(s,p),raid=s.zones.find(z=>z.raider===p.id)
      if(guard)return danger('guard','抓贼',seconds(guard.trigger-s.t))
      if(raid)return task('raid','偷炮中',seconds(raid.trigger-s.t))
      const repair=repairTower(s,p)
      if(repair)return task('repair','抢修',seconds(repair.restore-s.t))
      if(s.zones.some(z=>z.gunner&&z.team===p.team&&distance(z,p)<TOWER.range))return danger('turn','炮塔倒戈')
      return
    }
    case 'race':
      if(!p.dashCd&&jumpThreat(s,p))return danger('hop','腾跳')
      if(p.returnUntil>s.t)return task('rejoin','折返 '+p.next+' 号门',seconds(p.returnUntil-s.t))
      return task('gate'+p.next,p.next+' 号门')
    case 'rhythm':
      if(!s.beat.finished)return task('beat'+s.beat.n,['','红鼓','蓝鼓','双鼓'][s.beat.note])
  }
}
export function classicEvent(s,p,e){
  if(s.mode==='ball'&&e.type==='burst')return special('goal',e.x<600?'蓝队进球':'红队进球')
  if(e.pid!==p.id)return
  if(s.mode==='zone'&&e.type==='burst')return special('gun','偷炮成功')
  if(s.mode==='bomb'&&e.type==='shield'&&e.parried)return special('parry','反拍 +2')
  if(s.mode==='race'&&e.type==='shield'&&e.text==='越带借风！')return special('wind','借风')
}

// Only a fresh local hit changes the highlighted hand. A delayed judgement
// from the last pad must never light a stick on the new one.
export function drumMask(s,feedback){
  if(s.beat.finished)return 0
  if(feedback?.n===s.beat.n){
    if(feedback.text==='补蓝鼓')return 2
    if(feedback.text==='补红鼓')return 1
    if(feedback.text==='完美'||feedback.text==='敲错鼓')return 0
  }
  return s.beat.note
}
