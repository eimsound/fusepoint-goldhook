// This file is also used by the landing page. Keep it free of simulation and
// rendering dependencies. Order follows the host's six five-game itineraries.
const rows=[
  ['album','全家福别眨眼','站进相框，摆好姿势','先入框摆好姿势，招呼大家来合影！','站蹲','招手',2,5,3],
  ['minds','大家想到一块儿','先盲选，再改一次','先选一格，再看亮票人数改一次主意。','锁定','改选',2,6,4],
  ['mime','谁在演我','一人演，全村猜','一人演，观众独立猜，进答案区确认。','举手','弯腰',3,5,3],
  ['thread','红线找搭子','看拼缝，牵红线','自己看不见背后的画，找两张能拼上的帮别人牵线。','牵线','接受',4,1,0],
  ['seats','让个座呗','互换邻座，排好顺序','把全桌排成正确的顺序，每个人只能和邻座换。','前一席','后一席',3,4,3],
  ['carry','八仙桌过巷','双人抬桌，护好汤碗','桌尾出门再横挪，拐角定住一端转横，留两碗上席。','小步','定住',2,1,3],
  ['lion','醒狮上桩','一人选桩，一人蓄力','狮头报点，狮尾蓄力进绿区松手。跳到第八桩摘生菜。','报点','收回',2,1,8],
  ['kite','风筝借东风','地面送风，空中穿环','牵线左右走，送风手帮忙穿圈。五组过六圈。','收线','放线',2,5,6],
  ['boat','一条船上','左右齐划，蹲下压浪','船要往左就去右边划，浪来压船。八道水门过六道。','划桨','压船',2,1,6],
  ['snowball','雪球别散架','推雪过门，削到刚好','按住推球过两道限高门，滚到五格送上底座。','推球','削雪',2,1,5],
  ['fog','雾里赶集','塔上插旗，巷里探路','领路人在拐角插旗，探路人标坑。三张图过两张。','插旗','撤回',2,3,2],
  ['couplet','对联修补铺','一人读稿，一人送字','读稿人到空格亮字，送字人捡起同字贴好。三幅完成两幅。','捡放','举字',2,3,2],
  ['shadow','灯影戏班','转动纸偶，拼成剪影','每片对准一半，全幕拼到八成，稳住一秒。','旋转','翻面',2,3,2],
  ['weigh','福袋称重','称两次，找出重袋','两盘装同样多的袋子，最多称两次，暗投找出重袋。','拿放','称重',2,3,2],
  ['print','年画捉错','隔墙传拓印，合力找错','发拓印，对照两张图找不同。三幅找到七处。','拓印','报错',2,3,7],
  ['kitchen','流水席','传菜接力，趁热上桌','每桌都来帮把手。两人传菜，趁热上桌。','拿放','滑盘',2,1,0],
  ['leaks','漏雨的祠堂','接雨补瓦，救下年画','放盆、补瓦，别忘了去亮窗通沟！','端放','补瓦',2,6,2],
  ['tracks','年货调度站','扳动道岔，送货进村','移动发车，路线不对再扳岔。','扳岔','刹车',2,6,0],
  ['lids','锅盖救援队','举盖接力，弹回汤圆','红汤圆等你接，站在落点按住举盖。','接弹','摊平',2,9,0],
  ['lamps','一夜鱼龙舞','牵起灯线，唤醒鱼龙','从电源挂第一根线，站到亮圈接力。','挂线','解线',2,1,6],
  ['ink','彩墨争春','描花抢砖，刷掉敌墨','你描两瓣，队友补齐。看见水圈再点一次，护住花瓣。','描瓣','水刷',4,1,0],
  ['volley','屋脊排球','队友垫起，跃上扣杀','按住垫球，跑向落点接应。队友垫起后扣杀更快。','垫球','扣杀',4,1,0],
  ['curling','冰面推壶','蓄力出壶，队友擦冰','左右瞄准，蓄力松手推出。轮到队友时，标出目标再擦冰。','蓄力','取消',4,3,0],
  ['bridge','鹊桥拆招','白天搭桥，夜里攻防','先选一行搭向对岸，夜里轮流拆敌板、守己板。','铺板','移板',4,5,0],
  ['dragon','龙尾大作战','龙头咬旗，龙身护尾','龙头咬旗，龙身收紧挡路，龙尾缩旗自保。换位人人领队。','咬旗','急转',4,1,0],
  ['auction','压岁钱拍卖会','看准货值，合议出价','全队十二文。点数字报价，赢了才扣钱，同价就滚到下一件。','加一','减一',4,5,0],
  ['harvest','见好就收','再翻一张，还是收菜','每翻一张多两盘，翻到清桌全丢。存够十六盘就过关。','继续','收菜',2,5,16],
  ['gifts','集市换年礼','互换礼物，帮人圆愿','举起心愿，顺着绿线找礼物。双方同意才交换。','互换','心愿',3,3,2],
  ['stalls','三十六计赶大集','分兵摆摊，暗中调位','按住报到走进摊位，亮票后机动队员还能暗改一次。','报到','改派',4,5,0],
  ['windows','万家灯火','分配火种，点亮街巷','每人两枚，缺几枚投几枚。锁定后多余火种退回手中。','投火','收回',2,5,3]
]
export const GATHER=rows.map(r=>r[0])
export const GROUPS=['一起破冰','一起动手','拼线索','分工救场','两队过招','一起做决定'].map((name,i)=>({name,ids:GATHER.slice(i*5,i*5+5)}))
export const MIX=['album','carry','fog','curling','windows']
export const CARDS=Object.fromEntries(rows.map(([id,name,verb,rule,j,k,min,parts,goal],i)=>{
  const group=Math.floor(i/5),seconds=[60,75,75,90,75,75][group]
  const type=group===4||id==='auction'||id==='stalls'?'team':id==='carry'||id==='lion'?'pair':'all'
  const kind={team:'两队',pair:'搭档',all:'全员'}[type]
  return [id,{id,name,verb,rule,j,k,min,parts,goal,seconds,type,kind,no:i+1,group,even:type!=='all'||id==='thread'}]
}))
export const isGather=id=>typeof id==='string'&&Object.hasOwn(CARDS,id)
export const seatsFor=(id,n)=>{
  const card=CARDS[id],size=Math.max(card.min,n)
  return size+Number(card.even&&size%2!==0)
}

// Reusable playlists. A host can choose the suggested order, or switch to
// the existing vote/random modes without losing the selected games.
export const SERIES=[...GROUPS,{name:'推荐混搭',ids:MIX}]
export const findSeries=pool=>SERIES.find(g=>g.ids.length===pool?.length&&g.ids.every((id,i)=>pool[i]===id))
export function seriesFor(slug){
  if(slug==='mix')return SERIES.at(-1)
  if(/^[1-6]$/.test(slug))return GROUPS[Number(slug)-1]
}
export function picture(id){
  const index=GATHER.indexOf(id)
  if(index<0)return ''
  return '<i aria-hidden="true" class="villagePic" style="background-position:'+index%6*20+'% '+Math.floor(index/6)*25+'%"></i>'
}
