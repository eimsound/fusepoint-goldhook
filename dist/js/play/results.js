import {CARDS} from '../gather/cards.js'

// A room may deliver its terminal frame again after a page reload. Keep
// only the public match and seat IDs with the existing recent scores.
export const resultKey=(room,me)=>room?.matchId&&me?room.matchId+'/'+me:null
export const credited=(stats,key)=>!!key&&stats.recents.some(r=>r.key===key)
export function recentOutcome(record){
  if(record.cleared!=null)return '通过 '+record.cleared+'/'+record.total
  if(record.verdict==null)return '第 '+record.rank+' 名'
  if(!record.verdict)return '平局'
  const card=CARDS[record.mode]
  const coop=card&&card.type!=='team'
  if(record.verdict>0)return coop?'达标':'胜利'
  return coop?'未达标':'失利'
}
export function recordResult(stats,key,row,win,xp){
  if(credited(stats,key))return false
  stats.games++;stats.wins+=+win;stats.rounds+=row.total
  stats.xp+=xp;stats.best=Math.max(stats.best,xp)
  stats.recents.unshift(key?{...row,key}:row)
  stats.recents.length=Math.min(6,stats.recents.length)
  return true
}
export function minePayout(s,me){
  const row=s.mode==='mine'?me:s.outcome?.receipts?.[me.id]
  if(row?.lastOre==null)return ''
  const parts=['末轮 '+row.lastOre+' 矿分']
  if(row.lastIncome)parts.push('双倍名次分 +'+row.lastIncome)
  if(row.cashout)parts.push('余票折分 +'+row.cashout)
  return parts.join(' · ')
}

// Points in a relay are a placement award. A player who practised one
// game should still recognise the score and the team they just played.
const sides={ball:['红队','蓝队'],zone:['红队','蓝队'],fuse:['一队','二队'],dumpling:['红汤队','清汤队']}
export function standings(s,total,me){
  const id=s.mode==='relay'&&s.total===1?s.current:null
  const card=CARDS[id],report=s.outcome
  const raw=!!id&&!card&&id!=='nian'
  const rows=raw?new Map(s.lastModeResult.map(r=>[r.id,r])):null
  const value=p=>rows?.get(p.id)?.score??total(p)
  const players=[...s.players].sort((a,b)=>raw?rows.get(a.id).rank-rows.get(b.id).rank:total(b)-total(a))
  const rank=p=>rows?.get(p.id)?.rank??players.findIndex(q=>total(q)===total(p))+1
  const self=players.find(p=>p.id===me)
  const view={players,rank,value,raw}
  if(!id||!self)return view
  if(raw)view.credit='派对积分 +'+total(self)
  if(!report)return view
  if(report.side){
    const t=report.side[me],names=sides[id]||['朱雀','青鸟']
    const score=report.scores
    view.verdict=report.winner<0?0:report.winner===t?1:-1
    view.title=(view.verdict===0?'平局':view.verdict===1?'我方胜利':'我方失利')+(score?'　'+score[t]+' 比 '+score[1-t]:'')
    view.badge=p=>names[report.side[p.id]]
  }else if(report.beast){
    view.verdict=(me===report.beast)===report.escaped?1:-1
    view.title=report.escaped?'年兽守住了':'村民击退年兽'
    view.badge=p=>p.id===report.beast?'年兽':'村民'
  }else if(id==='carry'){
    view.credit='过门 '+self.score+' / 3　剩 '+report.soups[me]+' 碗汤'
  }else if(id==='snowball'){
    view.credit='过门 '+report.gates+' / 2　雪球 '+report.size+' 格'
  }else if(card&&report.goal>0){
    view.credit=card.name+'　达成 '+self.score+' · 目标 '+report.goal
  }
  return view
}
