// Shared by the simulation, the action buttons and the world markers.
// All timers are measured on the act clock, including in a resumed room.
export const GOODS={
  fish:'大鲤鱼',bun:'大馒头',orange:'砂糖橘',duck:'烤鸭',sausage:'腊肠',wine:'老白干',cabbage:'大白菜',gift:'点心匣',
  envelope:'红包',gold:'金鲤鱼',pig:'活猪'
}
export const KINDS=['fish','bun','orange','duck','sausage','wine','cabbage','gift']
export const EXTRA={envelope:5,gold:25,pig:15}
export const RULE={cap:8,order:20,repeatOrder:10,orderTime:17,seat:5,pad:2.2,fire:3.7,freeze:24,ice:5,last:16,park:12.4,leave:2.3,
  tug:1,tether:3.85,sweep:.65,sweepReach:4.2,reach:1.75,benchReach:2.1,windup:.55,impact:1.35,wallTime:11,mixed:6}
export function activeOrder(s,p){
  const order=s.act.order
  if(order&&s.t<order.end&&!order.done.includes(p.id))return order
}
export const BED={w:4.6,d:2.9,h:.88,lip:.2,front:5.4,back:2,side:1.9,fast:4}
export const inPath=(p,tri)=>Math.abs(tri.v)>BED.fast&&p.y<=1.2&&Math.abs(p.z)<=BED.side&&p.x-tri.x>=BED.back&&p.x-tri.x<=BED.front
export const benchBox=b=>({x:b.x,y:b.y,z:b.z,w:b.o?.6:2,h:.62,d:b.o?2:.6,kind:'bench'})
export const variety=stack=>new Set(stack.filter(kind=>KINDS.includes(kind))).size
export const platter=stack=>stack.length>=4&&variety(stack)>=4?RULE.mixed:0
export const worth=stack=>stack.reduce((n,kind,i)=>n+Math.min(i+1,RULE.cap)+(EXTRA[kind]||0),0)+platter(stack)
// Only a duplicate ordinary good is ever expendable. Valuables and the
// last sample of each ingredient can never be traded away inadvertently.
export function tradeSlot(p,kind){
  if(!kind||p.stack.length<(p.capacity??RULE.cap)||p.stack.includes(kind))return -1
  for(let i=p.stack.length-1;i>=0;i--){
    const k=p.stack[i]
    if(KINDS.includes(k)&&p.stack.indexOf(k)<i)return i
  }
  return -1
}
export const aboard=(p,tri)=>!!tri&&p.ground&&Math.abs(p.y-BED.h)<BED.lip&&
  Math.abs(p.x-tri.x)<BED.w/2+BED.lip&&Math.abs(p.z)<BED.d/2+BED.lip
export const takeCount=(p,q)=>Math.max(0,Math.min(q.stack.length>=5?2:1,q.stack.length-1,(p.capacity??RULE.cap)-p.stack.length))
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
export function nearbyBench(s,p){
  if(p.bench||p.down||p.ice>0||p.tumble>0||p.snatcher||s.players.some(q=>q.snatcher===p.id))return
  let best=RULE.benchReach,found
  for(const b of s.act.benches||[]){
    if(b.s!==0||Math.abs(p.y-b.y)>1)continue
    const d=distance(p,b)
    if(d<best){best=d;found=b}
  }
  return found
}
export function shoveAction(s,p){
  // Guard never turns into a dash while carrying anything or on the truck.
  if(!p||p.snatcher||p.guarding||p.stack.length||p.bench||aboard(p,s.act.tri))return ''
  const facing=q=>{
    const d=distance(p,q)
    return d<.08||((q.x-p.x)*Math.cos(p.a)+(q.z-p.z)*Math.sin(p.a))/d>.35
  }
  if(s.players.some(q=>q!==p&&q.ice>0&&distance(p,q)<2.8&&facing(q)))return '推冰'
  return s.act.benches?.some(b=>b.s===1&&distance(p,b)<2.4&&facing(b))?'拆凳':''
}
export function benchThreat(s,p){
  if(p.inv>0||p.down)return
  return s.players.find(q=>q!==p&&q.heave&&distance(q.heave,p)<RULE.impact&&Math.abs(p.y-q.heave.y)<1.2)?.heave
}

// Only advertise a prize while somebody can still pick it up.
export function featured(s,level=s.level){
  const a=s.act
  if(a.tri)return
  const gold=s.items?.find(o=>o.kind==='gold')
  if(a.pig&&(!gold||s.t>=49))return {kind:'pig',at:a.pig}
  const stall=a.cornerUntil>s.t&&level?.stalls?.find(o=>o[4]===a.corner)
  if(stall){
    const at=s.items.find(o=>o.kind==='envelope'&&o.y<1.3&&Math.hypot(o.x-stall[0],o.z-stall[1])<1.5)
    if(at)return {kind:'envelope',at}
  }
  if(gold)return {kind:'gold',at:gold}
}

// The HUD and the ground chevrons must never point at competing goals.
export function destination(s,p,level){
  const {act}=s,n=p.stack.length
  if(!level||p.down||p.ice>0)return
  const home=level.homes?.[act.homes?.findIndex(([id])=>id===p.id)]
  if(act.tri){
    if(aboard(p,act.tri))return
    if(act.tri.v>4||act.tri.x<-4)return {key:'stop',icon:'race',label:'候车点',x:0,z:p.z<0?-3:3,y:1.8,color:'#ff9941'}
    return {key:'ride',icon:'race',label:'末班车',x:act.tri.x,z:0,y:2.7,color:'#ff6941'}
  }
  if(p.cold>.68&&level.fires?.length&&!(n&&home&&distance(p,home)<5)){
    let best=Infinity,near
    for(const [x,z] of level.fires){
      const d=Math.hypot(p.x-x,p.z-z)
      if(d<best){best=d;near={x,z}}
    }
    return {...near,key:'fire',icon:'fire',label:'烤火',y:1.9,color:'#ff8c31'}
  }
  if(p.swap!=null||p.request!=null){
    const o=s.items?.find(q=>q.id===(p.swap??p.request))
    if(o&&o.kind===activeOrder(s,p)?.k)return {key:'order',icon:'star',label:p.swap!=null?'可换单':GOODS[o.kind],x:o.x,z:o.z,y:o.y+1.25,color:'#ff8d42'}
  }
  if(n&&home)return {key:'home',icon:'home',label:'你家',x:home.x,z:home.z,y:2.2,color:'#ffcf4a'}
  if(p.bench||p.canGrab||p.snatcher||s.players?.some(q=>q.snatcher===p.id))return
  const order=activeOrder(s,p)?.k
  let nearest,best=Infinity
  for(const o of s.items||[]){
    if(order&&o.kind!==order||o.y>1.3)continue
    const d=distance(p,o)
    if(d<best){nearest=o;best=d}
  }
  if(!order||!nearest){
    const prize=featured(s,level)
    if(prize)return {key:prize.kind,icon:'star',label:GOODS[prize.kind],x:prize.at.x,z:prize.at.z,y:prize.at.y+1.3,color:'#89efff'}
  }
  if(nearest&&(order||!p.score))return {key:order?'order':'goods',icon:order?'star':'loot',
    label:order?GOODS[order]:'年货',x:nearest.x,z:nearest.z,y:nearest.y+1.25,color:order?'#ff8d42':'#56ebc9'}
}

export function marketGuide(touch){
  const [move,grab,guard,tool,jump]=touch?['摇杆','揽货','护货','拿板凳','跳']:['WASD','左键','右键','中键或 F','空格']
  return `${move} 走出金圈，靠近自动捡，按住${grab}每次最多揽三件。朝摊位起跳，借棚顶弹过去。四种普通货多得 6 分。满载可点换单，用重复货换指定货。跟金色箭头回家自动交货。贴近带两件以上货的人，点${touch?'偷货':'左键'}后跟紧 1 秒。有人偷你时按${guard}弹开。板凳旁按${tool}拿起，${touch?'点砸板凳':'左键'}砸飞对手、挡路 11 秒，也可${touch?'点放下':'再按中键或 F 放下'}。冻住连按${jump}。`
}
