import {danger,special,task} from '../play/signals.js'
import {distance,REACH,TOWER,deposit,guardTower,repairTower,jumpThreat,expressRange,canSprint,inspectTarget,nextDrum} from './rules.js'
const seconds=t=>Math.max(0,t).toFixed(1)+' 秒'

// Stable instruments. All action instructions stay in the briefing, pause
// guide and button captions. No scrolling commentary during ordinary play.
export function instrument(s,p){
  switch(s.mode){
    case 'loot':{
      const r=p.receipt
      if(r?.until>s.t)return (r.remote?'隔空存入 ':'存入 ')+r.n+' 包 +'+r.paid+(r.extra?'（含奖励 '+r.extra+'）':'')
      return p.bag?p.bag+' 包　可存 '+deposit(p.bag)+' 分':''
    }
    case 'bomb':return ''
    case 'ball':{
      const b=s.ball
      if(b.restartAt>s.t)return '回到半场 · 准备开球'
      if(b.passTo===p.id)return '接应传球'
      if(b.last===p.id&&s.t<b.trapUntil)return (p.charge?'蓄力 '+Math.round(p.charge*100)+'%':'护球')+' · '+seconds(b.trapUntil-s.t)
      return p.charge?Math.round(p.charge*100)+'%':p.team?'攻左碗':'攻右碗'
    }
    case 'boss':return s.finding||(s.boss?(s.spy===p.id?'内鬼　':'')+'年兽 '+Math.ceil(100*s.boss.hp/s.boss.maxHp)+'%':'')
    case 'zone':return s.squads.some(q=>q.owner===p.id)?'':p.deployCd>0?'换兵 '+Math.ceil(p.deployCd)+' 秒':''
    case 'race':return '第 '+p.lap+' 圈　→ '+p.next+' 号门'
    case 'rhythm':{
      if(s.beat.finished)return '收鼓'
      const next=nextDrum(s.beat)
      return ['','红鼓','蓝鼓','金鼓 · 双按'][s.beat.note]+(next?' → '+['','红','蓝','金'][next.note]:p.streak>1?'　连击 '+p.streak:'')
    }
    default:return ''
  }
}

export function classicSignal(s,p){
  switch(s.mode){
    case 'loot':
      if(!p.fireCd&&expressRange(p,s.zones[0]))return task('express','聚宝隔空存钱')
      return
    case 'bomb':{
      const holder=s.players.find(q=>q.id===s.holder)
      if(!holder)return
      if(holder===p){
        const locked=s.t<s.passLock
        const action=locked?'再等 '+seconds(s.passLock-s.t):p.sprint>0?'抢跑中 · 甩锅':canSprint(s,p)?'抢跑或甩锅':'你持炮 · 甩锅'
        return danger('pass',action,'引线 '+seconds(s.fuse))
      }
      const d=distance(p,holder)
      if(d<=REACH.blast&&s.fuse<=1)return danger('blast','离开爆炸圈')
      if(d<REACH.bomb&&s.t>=s.passLock-.12&&!(s.players.length>2&&p.id===s.thrower)&&!p.dashCd)return danger('parry','反拍')
      return
    }
    case 'ball':
      if(s.golden&&s.teams[0]===s.teams[1])return task('gold','金球决胜',Math.ceil(s.left)+' 秒')
      return
    case 'boss':{
      if(!s.boss||s.voteTime||s.reveal)return
      const zone=s.zones.find(q=>q.type==='warning'&&!q.caller&&distance(q,p)<=q.r)
      if(zone)return danger('red',s.players.length<4&&!p.dashCd?'消灾':'离开红圈',seconds(zone.time),zone.time/zone.duration)
      if(s.players.length>=4&&s.spy!==p.id&&!p.dashCd){
        const q=inspectTarget(s,p)
        if(q?.suspect>0)return task('inspect','可照妖留证',seconds(q.suspect))
      }
      return
    }
    case 'zone':{
      const guard=guardTower(s,p),raid=s.zones.find(z=>z.raider===p.id)
      if(guard)return danger('guard','抓贼',seconds(guard.trigger-s.t))
      if(raid)return task('raid','留在塔内',seconds(raid.trigger-s.t))
      const repair=repairTower(s,p)
      if(repair)return task('repair',repair.repair?'抢修中 · 别松手':'按住抢修夺回炮口',seconds(repair.restore-s.t),repair.repair||0)
      const swapped=s.zones.find(z=>z.gunner&&z.team===p.team&&distance(z,p)<TOWER.range)
      if(swapped)return danger('turn','己方炮塔倒戈',seconds(swapped.restore-s.t))
      return
    }
    case 'race':{
      const hit=jumpThreat(s,p)
      if(hit&&!p.dashCd)return danger('hop',hit.type==='ribbon'?'跳过彩带':'起跳避爆')
      if(p.returnUntil>s.t)return task('rejoin','折返 '+p.next+' 号门借风',seconds(p.returnUntil-s.t))
      return
    }
    case 'rhythm':return
  }
}
export function classicEvent(s,p,e){
  if(s.mode==='ball'&&e.type==='burst')return special('goal',e.x<600?'蓝队进球':'红队进球')
  if(s.mode==='loot'&&e.type==='notice'&&e.text==='金元宝落在外圈')return special('rich','外圈掉落金元宝')
  if(s.mode==='zone'&&e.type==='burst'&&e.pid===p.id)return special('gun','敌炮已倒戈')
  if(s.mode==='bomb'&&e.type==='shield'&&p.id===e.pid&&s.holder!==p.id&&!p.parry)return special('parry','反拍成功')
}
