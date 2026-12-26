// This file is also used by the landing page. Keep it free of simulation and
// rendering dependencies. Order follows the host's six five-game itineraries.
const rows=[
  ['album','全家福别眨眼','站进相框，摆好姿势','快门响之前，一个框里站一个人，摆好姿势！','站蹲','招手',2,5,3],
  ['minds','大家想到一块儿','先盲选，再改一次','先猜大家会去哪儿，再看一眼人群，改一次主意。','锁定','改选',2,6,4],
  ['mime','谁在演我','一人演，全村猜','一人演动作，其他人猜他在忙哪件年事。','举手','弯腰',3,5,3],
  ['thread','红线找搭子','看拼缝，牵红线','看得见别人的半幅画，唯独看不见自己的，帮他们牵线。','牵线','接受',4,1,0],
  ['seats','让个座呗','互换邻座，排好顺序','把全桌排成正确的顺序，每个人只能和邻座换。','前一席','后一席',3,4,3],
  ['carry','八仙桌过巷','双人抬桌，护好汤碗','一人抬一头，桌子转过去，汤也得留下来。','小步','定住',2,1,3],
  ['lion','醒狮上桩','一人选桩，一人蓄力','狮头选落点，狮尾给力，别把搭档留在上一根桩上。','报点','收回',2,1,8],
  ['kite','风筝借东风','地面送风，空中穿环','你把风送上去，我把风筝送进圈。','收线','放线',2,5,6],
  ['boat','一条船上','左右齐划，蹲下压浪','想往左拐就去右边划，看到浪头赶紧压船。','划桨','压船',2,1,6],
  ['snowball','雪球别散架','推雪过门，削到刚好','把小雪球滚成雪人肚子，别让它大到过不了门。','推球','削雪',2,1,5],
  ['fog','雾里赶集','塔上插旗，巷里探路','拿地图的人看不见队友脚下的坑，走路的人看不见终点。','插旗','撤回',2,3,2],
  ['couplet','对联修补铺','一人读稿，一人送字','你有字，我有字的位置，一起把风吹乱的春联贴回去。','捡放','举字',2,3,2],
  ['shadow','灯影戏班','转动纸偶，拼成剪影','幕布上缺一只兔耳朵，谁能把自己的扇子变成它？','旋转','翻面',2,3,2],
  ['weigh','福袋称重','称两次，找出重袋','一堆福袋里只有一袋偏重，把天平留给最有用的比较。','拿放','称重',2,3,2],
  ['print','年画捉错','隔墙传拓印，合力找错','两边看到的年画差了三处，隔墙给对面指一指。','拓印','报错',2,3,7],
  ['kitchen','流水席','传菜接力，趁热上桌','一桌人点了三道菜，每盘都得经两双手。','拿放','滑盘',2,1,0],
  ['leaks','漏雨的祠堂','接雨补瓦，救下年画','先拿盆接雨还是先爬梯补瓦，别让年画泡了水。','端放','补瓦',2,6,2],
  ['tracks','年货调度站','扳动道岔，送货进村','看清箱子上的村名，提前两道岔口给它铺路。','扳岔','刹车',2,6,0],
  ['lids','锅盖救援队','举盖接力，弹回汤圆','站到落点接住飞出来的汤圆，再把它弹给对面的人。','接弹','摊平',2,9,0],
  ['lamps','一夜鱼龙舞','牵起灯线，唤醒鱼龙','把灯从牌坊一路接到河边，亮起来的那段就能拆线再用。','挂线','解线',2,1,6],
  ['ink','彩墨争春','描花抢砖，刷掉敌墨','两个队友各画半圈，合起来就能印一朵大花。','描瓣','水刷',4,1,0],
  ['volley','屋脊排球','队友垫起，跃上扣杀','把大绣球垫给搭档，借屋檐的高度扣过网。','垫球','扣杀',4,1,0],
  ['curling','冰面推壶','蓄力出壶，队友擦冰','一人推壶，队友擦冰，最后一壶可以把对方撞出圈。','蓄力','取消',4,3,0],
  ['bridge','鹊桥拆招','白天搭桥，夜里攻防','白天搭桥，夜里看对面要拆哪块，撑到喜鹊飞过去。','铺板','移板',4,5,0],
  ['dragon','龙尾大作战','龙头咬旗，龙身护尾','龙头追别人的尾巴，龙身给自家尾巴挡路。','咬旗','急转',4,1,0],
  ['auction','压岁钱拍卖会','看准货值，合议出价','全队只有十二枚铜钱，先看后面的货，再决定这件出多少。','加一','减一',4,5,0],
  ['harvest','见好就收','再翻一张，还是收菜','多翻一张也许全桌加菜，也许连盘子都要端走。','继续','收菜',2,5,16],
  ['gifts','集市换年礼','互换礼物，帮人圆愿','你要的东西在我手里，我要的东西却在第三个人手里。','互换','心愿',3,3,2],
  ['stalls','三十六计赶大集','分兵摆摊，暗中调位','三个摊位都想要，对面猜你会把人派去哪一个？','报到','改派',4,5,0],
  ['windows','万家灯火','分配火种，点亮街巷','先各自认领一条街，最后把手里的火种留给最暗的那一家。','投火','收回',2,5,3]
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
