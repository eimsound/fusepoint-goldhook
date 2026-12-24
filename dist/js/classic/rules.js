// These are action slots on the wire. Each event interprets its own buttons.
// For example a tap, a release after charging and an alternating drum pattern
// have different rules even on clients using the same pair of mouse buttons.
export const FESTIVAL={
  loot:{title:'存一笔，别把大包背太久',desc:'聚宝起手能护包。近身掏包会拿走对方包里的四成，至少两个。同时互掏会扑空。金圈存钱，满五再奖三分。',left:'聚宝',right:'掏包',icons:['loot','star'],cd:[2.4,2.1]},
  bomb:{title:'压秒甩锅，反手拍回',desc:'留在圈内赚分，带炮时圈里不加分。点一下才能甩锅，三人以上不能立刻甩回上家。空手看准时机反拍。',left:'甩锅',right:'反拍',icons:['bomb','shield'],cd:[.38,2.6]},
  ball:{title:'传出空位，蓄力射门',desc:'按住蓄力，松开射门。右键传队友，对方带球时贴球抢断，断下后有一秒护球。打平就踢金球，先进先赢。全是真人时留个人守碗。',left:'蓄力踢',right:'传球',icons:['ball','forward'],cd:[.38,.65]},
  boss:{title:'引雷劈年兽，找出内鬼',desc:'满 4 人才有内鬼。在年兽脚下落雷，金圈连响能合击。偷补会沾上药味，贴身时两人都沾。最后点名字投票，面板不写次数。',left:'引雷',right:'照妖',icons:['dash','scope'],cd:[1.35,3.2]},
  zone:{title:'偷换炮口，提防埋伏',desc:'自家塔开局就归自己。站圈占塔，派兵守塔或快攻。进敌圈按快攻偷换炮口，倒戈期间这座塔不能被占。守方靠近按驻守，把贼弹出圈。',left:'驻守',right:'快攻',icons:['shield','race'],cd:[2.2,2.2]},
  race:{title:'跟车攒风，松手出弯',desc:'按顺序过门，落后两门会借风。加速时不能再攒风。蓄满松手甩带。跳过彩带会提速，踩中减速。结束时离下个门更近的人排前面。',left:'压弯',right:'腾跳',icons:['race','forward'],cd:[.12,1.7]},
  rhythm:{title:'看鼓色，听重拍',desc:'上鼓按颜色踩点，金鼓双按。完美拍震开没踩准的人，和别人一起完美还能多得一分。鼓面会跟着这一拍变色。',left:'红鼓',right:'蓝鼓',icons:['rhythm','rhythm'],cd:[.14,.14]}
}
// Seconds before the same player may steal the football again.
export const STEAL=3
export const beatName=(note,touch)=>note===3?'金鼓 · 双按':note===2?(touch?'蓝鼓':'蓝鼓 · 右'):(touch?'红鼓':'红鼓 · 左')
// The defender sees the same opportunity that the room will adjudicate.
export function rivalBall(s,p){
  const b=s.ball
  if(!b||!p||s.t<b.trapUntil||Math.hypot(p.x-b.x,p.y-b.y)>=107)return false
  const foe=s.players.find(q=>q.id===b.last)
  return !!(foe&&foe.team!==p.team&&(Math.hypot(b.vx,b.vy)>110||Math.hypot(foe.x-b.x,foe.y-b.y)<107))
    ||s.players.some(q=>q.team!==p.team&&q.charge>0&&Math.hypot(q.x-b.x,q.y-b.y)<107)
}
export const canCut=(s,p)=>!(p?.cut>0)&&rivalBall(s,p)
export const guardTower=(s,p)=>s.zones.find(z=>z.raider&&z.team===p.team&&Math.hypot(p.x-z.x,p.y-z.y)<=216)
export const stealTower=(s,p)=>s.zones.find(z=>z.team===1-p.team&&!z.raider&&!z.gunner&&!(z.sealed>s.t)&&Math.hypot(p.x-z.x,p.y-z.y)<=z.r)
export function actionsFor(s,p){
  const rule=FESTIVAL[s.mode]
  if(s.mode==='zone'&&p&&s.zones?.length)return [guardTower(s,p)?'抓贼':'驻守',stealTower(s,p)?'偷炮':'快攻']
  if(s.mode==='ball'&&p&&!s.players.some(q=>q.id!==p.id&&q.team===p.team))return ['蓄力踢','停球']
  if(s.mode==='ball'&&rivalBall(s,p))return ['蓄力踢','抢断']
  if(s.mode==='bomb'&&s.phase==='play')return s.holder===p.id?['甩锅','']:['','反拍']
  if(s.mode==='boss'){
    if(s.players.length<4)return ['引雷','消灾']
    if(s.voteTime||s.reveal)return ['指认','']
    if(p&&s.spy===p.id)return ['引雷','偷补']
  }
  return [rule.left,rule.right]
}
export function briefing(s,p){
  const [,right]=actionsFor(s,p)
  if(right==='停球')return {title:'先停球，再找角度',desc:'靠近元宵，停球阻断对方射门。按住蓄力，松手朝瞄准方向射门。'}
  if(right==='消灾')return {title:'躲开红圈，合力引雷',desc:'金圈落雷，连响加伤。靠近危险红圈，用消灾提前清掉它，加两分。'}
  return FESTIVAL[s.mode]
}
export function instructions(s,p,touch){
  const [a,b]=actionsFor(s,p),rule=briefing(s,p)
  if(s.mode==='boss'&&s.voteTime)return '点名字投票，也可以指向嫌疑人后按指认'
  if(s.mode==='bomb')return touch?'带炮时点一下甩锅，空手时点反拍。留在圈里得分，带炮不加分。':'带炮靠近别人，点左键或 J 甩锅，按住不会连甩。空手按右键或 K 反拍。'
  const actions=touch?'左侧移动，点'+a+'或'+b:'WASD 移动　左键'+a+'　右键'+b
  return actions+'。'+rule.desc
}
