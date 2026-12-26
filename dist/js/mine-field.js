// Coordinates are shared by the authoritative simulation and the aiming sight.
export const ORE={
  gold: {r:28,value:11,speed:355,name:'金块'},
  ruby: {r:22,value:19,speed:465,name:'红宝石'},
  rock: {r:33,value:2,speed:176,name:'原石'},
  crown:{r:39,value:29,speed:250,name:'铂金矿'},
  koi:  {r:30,value:44,speed:435,name:'勘探器'}
}
export const RAIL=127, REACH=460, EDGE={left:22,right:1178,bottom:691}
export const WINCH={enter:.72,exit:.28,buffer:.08}
export const SEAMS=[
  {name:'流金沙谷',tip:'金块成团，挖空一处就要换地方',orders:['gold','ruby','crown'],rubies:.22,crowns:5,rocks:4,scout:174,interval:7.6,shape:'cluster',lamp:'#ffc27a',fog:'#1a120c',sun:'#ffd7a0',ground:'#5a3218',wall:'#e8c49a'},
  {name:'赤晶洞穴',tip:'红宝石聚在晶簇旁，轻巧好拉',orders:['ruby','gold','crown'],rubies:.38,crowns:5,rocks:4,scout:194,interval:6.8,shape:'cluster',lamp:'#ff8aa0',fog:'#1a0c14',sun:'#ffb0c4',ground:'#4a2030',wall:'#d9a0b4'},
  {name:'铂金断层',tip:'中间断层空着，两侧才有铂金',orders:['crown','ruby','gold'],rubies:.21,crowns:7,rocks:6,scout:185,interval:7,shape:'fault',lamp:'#cfe4ff',fog:'#0b121c',sun:'#d7e8ff',ground:'#2a3344',wall:'#b7c6d8'},
  {name:'飞钻矿道',tip:'矿车和勘探器都会移动，要开车去拦',orders:['ruby','crown','gold'],rubies:.32,crowns:6,rocks:4,scout:242,interval:5.3,shape:'drift',lamp:'#7de7d6',fog:'#081614',sun:'#b8fff0',ground:'#1c3a36',wall:'#9fd4cc'},
  {name:'合伙金库',tip:'浅层金块、深层铂金，和搭档一起完成订单',orders:['gold','crown','ruby'],rubies:.28,crowns:5,rocks:5,scout:210,interval:6.3,shape:'layers',lamp:'#ff6b4a',fog:'#160c10',sun:'#ffd0a8',ground:'#4a2218',wall:'#e0b090'},
  {name:'黄金风暴',tip:'每第三次下钩，额外发射两支副钩',orders:['crown','gold','ruby'],rubies:.31,crowns:7,rocks:4,scout:228,interval:5.8,shape:'storm',lamp:'#e0b4ff',fog:'#120c1a',sun:'#f0d0ff',ground:'#3a2448',wall:'#d4b8e8'}
]
export const MINE_TIME=45,INTRO_TIME=4
export const mineRounds=s=>s.rounds||SEAMS.length
export const lastMine=s=>(s.stage||1)>=mineRounds(s)
export const stormMine=s=>lastMine(s)
export const rubyRock=s=>mineRounds(s)===3?(s.stage||1)>=2:s.stage===3
export const seam=s=>{
  const stage=s.stage||1,n=mineRounds(s)
  if(n===3)return SEAMS[stage>=3?5:stage-1]
  return SEAMS[stage-1]
}
const {sin,cos,sqrt,min,max,round,floor,abs,hypot}=Math
const sq=x=>x*x
const size=p=>p.augments?.includes('giant')?1.35:1
export const grabRadius=(p,o)=>(o.r+10)*size(p)
export const castSpeed=(p,h)=>708*sqrt(h?.pace||p.speed||1)
export function advanceScout(m,o,speed,dt){
  o.slow=max(0,(o.slow||0)-dt)
  o.x+=(o.dir||1)*speed*dt*(o.slow?.5:1)
  o.y=drift(m,o.x)
}
export function advanceDrift(m,o,dt){
  o.x+=(o.dir||1)*(o.pace||78)*dt
  if(o.x<70){o.x=70;o.dir=1}
  if(o.x>1130){o.x=1130;o.dir=-1}
  if(m&&Math.abs(o.y-drift(m,o.x))<clearance(o.r))o.y=Math.min(o.y,drift(m,o.x)-clearance(o.r)-2)
}

// The sight and the real hook both follow the cart, including the speed
// ceiling that keeps the green window readable on shallow catches.
export function advanceReel(p,h,dt){
  h.secure=max(0,(h.secure||0)-dt)
  if(h.secure<1e-7)h.secure=0
  const o=h.cargo,dx=p.x-h.x,dy=RAIL-h.y,d=hypot(dx,dy)
  let speed=o?ORE[o.k].speed:1040
  if(o&&p.augments?.includes('leg'))speed=(speed+465)/2
  if(o&&p.gear?.includes('motor'))speed*=1.45
  if(h.pull>0)speed*=1.85
  const pace=p.speed||1,window=max(.51,.74/sqrt(pace))
  const rate=o&&!h.pull&&h.haul&&d>h.haul*WINCH.exit?min(speed*pace,h.haul/window):speed*pace
  const amount=(rate+max(0,dx/d*p.vx||0))*dt
  if(d<=amount+2)return true
  h.x+=dx/d*amount;h.y+=dy/d*amount
  return false
}
// The cart may close the gap before the winch does. Forecast both motions
// together when choosing the next pull or lining up a steal.
function projectReel(cart,h){
  const next=clampCart(cart.x+(cart.vx||0)/30)
  cart.vx=(next-cart.x)*30;cart.x=next
  return advanceReel(cart,h,1/30)
}
const clampCart=x=>min(1135,max(65,x))
export function pullDeadline(p,h){
  const cart={x:p.x,vx:p.vx,speed:p.speed,gear:p.gear,augments:p.augments},q={...h}
  let d=hypot(q.x-cart.x,q.y-RAIL)
  const limit=q.haul*WINCH.exit
  for(let i=0;i<120;i++){
    if(projectReel(cart,q))return i+1
    const next=hypot(q.x-cart.x,q.y-RAIL)
    if(next<limit)return i+(d-limit)/(d-next)
    d=next
  }
  return Infinity
}

// A long sight and many short cast steps accumulate different rounding
// errors at tangencies and exact reach. Count the same boundary in both.
const EPS=1e-7
function entry(x,y,dx,dy,r){
  const c=x*x+y*y-r*r
  if(c<=EPS)return 0
  const dot=x*dx+y*dy,disc=dot*dot-c
  return dot>0&&disc>=-EPS?dot-sqrt(max(0,disc)):Infinity
}
export function trace(s,p,hook,step=Infinity,angle=p.angle){
  const x=hook?.x??p.x,y=hook?.y??RAIL,dx=hook?.ux??sin(angle),dy=hook?.uy??cos(angle)
  const limit=max(0,min((p.reach||REACH)-(hook?.d||0),
    dx>0?(EDGE.right-x)/dx:dx<0?(EDGE.left-x)/dx:Infinity,dy>0?(EDGE.bottom-y)/dy:Infinity))
  let d=min(limit,step),ore,holder,lead
  for(const o of s.mine.ores){
    // The scout moves a substantial fraction of the screen during a shot.
    // Lead the sight at the same 30 Hz as the rules, without moving the ore.
    if(!hook&&(o.k==='koi'||o.pace)){
      const q={...o},travel=castSpeed(p)/30
      for(let t=0;t<d;t+=travel){
        if(o.k==='koi')advanceScout(s.mine,q,seam(s).scout,1/30)
        else advanceDrift(s.mine,q,1/30)
        if(q.x<0||q.x>1200)break
        const hit=entry(q.x-x-dx*t,q.y-y-dy*t,dx,dy,grabRadius(p,o))
        if(hit<=travel+EPS&&hit+t<=d+EPS){ore=o;d=min(d,t+hit);lead=q;break}
      }
      continue
    }
    const hit=entry(o.x-x,o.y-y,dx,dy,grabRadius(p,o))
    if(hit<=d+EPS){d=min(d,hit);ore=o;lead=null}
  }
  for(const other of s.players){
    if(other.id===p.id)continue
    for(const f of other.hooks){
      const o=f.cargo
      if(!o||o.stolen||f.pull>0||f.y<RAIL+100||o.k==='rock')continue
      if(!hook){
        // Forecast a moving interception under the carrier's current
        // inputs. A later turn, pull or recall can still evade the shot.
        const {x:cartX,vx,speed,gear,augments}=other
        const cart={x:cartX,vx,speed,gear,augments},q={...f},travel=castSpeed(p)/30
        for(let t=0;t<d;t+=travel){
          if(projectReel(cart,q)||q.y<RAIL+100)break
          if(q.queued&&hypot(q.x-cart.x,q.y-RAIL)<=q.haul*WINCH.enter)break
          if(q.secure>0)continue
          const hit=entry(q.x-x-dx*t,q.y-y-dy*t,dx,dy,grabRadius(p,o))
          if(hit<=travel+EPS&&hit+t<=d+EPS){d=min(d,t+hit);ore=o;holder={other,f};lead=q;break}
        }
        continue
      }
      if(f.secure>0)continue
      const hit=entry(f.x-x,f.y-y,dx,dy,grabRadius(p,o))
      if(hit<=d+EPS){d=min(d,hit);ore=o;holder={other,f};lead=null}
    }
  }
  return {ore,holder,lead,d,edge:step>=limit-1e-6}
}

// Maximum slope is .45. Multiplying by sqrt(1+slope²) gives a safe
// vertical separation from the whole path, even on its steep sections.
export const drift=(m,x)=>414+75*sin(x*.006+m.bend)
const clearance=r=>(r+ORE.koi.r+10)*1.1
const zone=x=>max(0,min(4,floor((x-65)/214)))
const solid=(m,k,x,y)=>({id:m.seq++,k,x,y,r:ORE[k].r})
const openingCount=n=>n%2?9:10
const openingX=(n,i)=>65+(i+.5)*1070/n
export function parking(n,i){
  const slots=openingCount(n)
  // With two or three carts the centre must be contestable from both sides.
  const index=n===2?3+3*i:n===3?2+2*i:floor((i+.5)*slots/n)
  return round(openingX(slots,index))
}

// Pick well-separated points in the poorest fifth of the mine first. Sampling
// within depth limits (instead of clipping at them) keeps the bottom irregular.
function place(m,rng,k,region,opening,holes){
  const r=ORE[k].r,deep=k==='crown',all=m.ores.concat(m.pending)
  const low=deep?418:k==='rock'?274:238,high=k==='rock'?560:RAIL+REACH+r-10
  let score=-Infinity,best
  for(let i=0;i<120;i++){
    if(i===32&&best)break
    const x=round(65+(i<32&&region!=null?region*214+rng()*214:rng()*1070))
    if(opening?.lanes.some(v=>abs(x-v)<(r+10)*1.35+1))continue
    const y=round(low+rng()*(high-low))
    if(opening?.starts.some(o=>o.y>=y-16&&abs(x-o.x)<(r+10)*1.35+1))continue
    if(abs(y-drift(m,x))<clearance(r))continue
    if(holes?.some(o=>sq(x-o.x)+sq(y-o.y)<sq(r+21)))continue
    if(!fitsShape(m,k,x,y))continue
    let gap=124
    for(const o of all){
      if(o.k==='koi')continue
      const dist=sq(o.x-x)+sq(o.y-y)
      if(dist<sq(r+o.r+15)){gap=0;break}
      gap=min(gap,sqrt(dist)-r-o.r)
    }
    if(!gap)continue
    const nest=m.seeds?.length?min(...m.seeds.map(c=>hypot(x-c.x,y-c.y))):80
    const merit=m.shape==='cluster'?min(70,gap)+(nest<110?36:0)+rng()*18:min(70,gap)+rng()*32
    if(merit>score){score=merit;best={x,y}}
  }
  if(best)return solid(m,k,best.x,best.y)
}
function poorest(m,rng){
  const wealth=Array.from({length:5},()=>rng()*12)
  for(const o of [...m.ores,...m.pending])if(o.k!=='koi')wealth[zone(o.x)]+=ORE[o.k].value
  if(m.shape==='fault')wealth[2]+=80
  if(m.shape==='sides'){wealth[2]+=50;wealth[1]+=18;wealth[3]+=18}
  return wealth.indexOf(min(...wealth))
}
function farRegion(s,rng){
  const m=s.mine,wealth=Array.from({length:5},()=>rng()*8)
  for(const o of [...m.ores,...m.pending])if(o.k!=='koi')wealth[zone(o.x)]+=ORE[o.k].value
  let best=0,score=-Infinity
  for(let i=0;i<5;i++){
    const cx=172+i*214
    const near=min(...s.players.map(p=>abs(p.x-cx)))
    const vein=m.vein===i?46:0
    const merit=near*.08+vein-wealth[i]*.35+rng()*10
    if(merit>score){score=merit;best=i}
  }
  return best
}
function fitsShape(m,k,x,y){
  if(m.shape==='fault'&&x>468&&x<732&&k!=='rock')return false
  if(m.shape==='sides'&&x>400&&x<800&&(k==='crown'||k==='ruby'))return false
  if(m.shape==='layers'&&k==='crown'&&y<430)return false
  if(m.shape==='layers'&&k==='gold'&&y>470)return false
  return true
}
function provision(s,rng,opening,holes){
  const m=s.mine,profile=seam(s),all=m.ores.concat(m.pending)
  const count=k=>all.reduce((n,o)=>n+(o.k===k),0)
  const k=count('crown')<profile.crowns?'crown':count('ruby')<round(profile.rubies*m.count)?'ruby':'gold'
  const region=opening?poorest(m,rng):farRegion(s,rng)
  const ore=place(m,rng,k,region,opening,holes)||
    (k!=='gold'&&place(m,rng,'gold',region,opening,holes))||place(m,rng,'ruby',null,opening,holes)
  if(ore&&profile.shape==='drift'&&ore.k==='gold'&&rng()<.45){
    const y=round(248+rng()*46)
    const clear=![...m.ores,...m.pending].some(q=>q!==ore&&Math.hypot(ore.x-q.x,y-q.y)<ore.r+q.r+15)
    if(clear&&abs(y-drift(m,ore.x))>=clearance(ore.r)){
      ore.pace=72+rng()*28;ore.dir=rng()<.5?1:-1;ore.y=y
      // An apparently clear shaft can close while the opening claw is
      // travelling. Start this nugget away from the shaft in that case.
      if(opening){
        const field={mine:{...m,ores:[ore]},players:[]}
        for(const x of opening.lanes)if(trace(field,{x,angle:0,augments:['giant']}).ore){
          ore.dir*=-1
          break
        }
      }
    }
  }
  return ore
}
function layout(s,rng){
  const n=s.players.length,slots=openingCount(n),profile=seam(s)
  const m=s.mine={order:profile.orders[0],ores:[],trails:[],pending:[],seq:1,count:22+round(n*1.1),bend:rng()*Math.PI*2,shape:profile.shape,vein:floor(rng()*5),veinAt:15}
  // Guaranteed first shots. Keep two shafts clear down to the rich layer.
  const lanes=[2+floor(rng()*2),slots-2-floor(rng()*2)].map(i=>round(openingX(slots,i-.5)))
  const opening={lanes,starts:[]}
  if(profile.shape==='cluster')m.seeds=Array.from({length:3},()=>({x:140+rng()*920,y:280+rng()*280}))
  for(let i=0;i<n;i++){
    const center=parking(n,i)
    const jitter=min(17,...lanes.map(v=>abs(center-v)-52))
    const x=round(center+(rng()*2-1)*jitter)
    const y=round(236+rng()*(min(370,drift(m,x)-clearance(ORE.gold.r)-1)-236))
    const home=solid(m,'gold',x,y)
    opening.starts.push({x:center,y,home})
    m.ores.push(home)
  }
  for(const lane of lanes){
    const x=lane+round(rng()*36-18),low=drift(m,x)+clearance(ORE.crown.r)+1
    m.ores.push(solid(m,'crown',x,round(low+rng()*(610-low))))
  }
  // Lay one premium deposit in the left, centre and right sections as well.
  for(const region of [0,2,4]){
    const o=place(m,rng,'crown',region,opening)
    if(o)m.ores.push(o)
  }
  for(let i=0;i<profile.rocks;i++){
    const o=place(m,rng,'rock',(i*3+s.stage)%5,opening)
    if(o)m.ores.push(o)
  }
  for(let i=0;i<m.count+4&&m.ores.length<m.count;i++){
    const o=provision(s,rng,opening)
    if(o)m.ores.push(o)
  }
  return opening
}
// A winning cart needs its own unobstructed opening. Trade complete
// starting spots in a crowded district instead of stacking two gold pieces.
function seatWinner(m,{starts,lanes},winner,rich){
  if(zone(starts[winner].x)===rich)return true
  const other=starts.findIndex(v=>zone(v.x)===rich)
  if(other>=0){
    const swap=starts[other]
    starts[other]=starts[winner];starts[winner]=swap
    return true
  }
  // Sparse rooms may have no cart in this district. Reuse visible gold
  // or move the winner's opening into a free pocket above the scout path.
  const seat=starts[winner],r=ORE.gold.r
  for(let i=0;i<214;i++){
    const x=172+rich*214+(i%2?-1:1)*Math.ceil(i/2)
    if(starts.some(v=>v!==seat&&abs(x-v.x)<78))continue
    const gold=m.ores.find(o=>o.k==='gold'&&!o.pace&&abs(o.x-x)<=17&&o.y<=370)
    if(gold&&!m.ores.some(o=>o.y<gold.y&&abs(o.x-x)<(o.r+10)*1.35+17)){
      seat.x=x;seat.home=gold
      return true
    }
    if(lanes.some(v=>abs(x-v)<(r+10)*1.35+1))continue
    for(const y of [min(seat.y,floor(drift(m,x)-clearance(r)-1)),236]){
      if(m.ores.some(o=>o!==seat.home&&(sq(x-o.x)+sq(y-o.y)<sq(r+o.r+15)||o.y<y&&abs(x-o.x)<(o.r+10)*1.35)))continue
      seat.x=seat.home.x=x;seat.home.y=y
      return true
    }
  }
  return false
}
export function buildField(s,rng){
  // A very tight draw can exhaust the pockets in one district. Redraw the
  // whole layout instead of squeezing an extra ore into an unsafe gap.
  const winner=s.players.findIndex(p=>p.prize==='seat')
  let opening
  for(let attempt=0;attempt<12;attempt++){
    opening=layout(s,rng)
    if(s.half===2)opening.starts.reverse()
    const {ores,count}=s.mine,wealth=[0,0,0,0,0]
    for(const o of ores)wealth[zone(o.x)]+=ORE[o.k].value
    const rocks=ores.filter(o=>o.k==='rock').length===seam(s).rocks
    const crowns=ores.filter(o=>o.k==='crown').length===seam(s).crowns
    const even=min(...wealth)>=count*1.4
    const shape=seam(s).shape
    const distinct=shape==='fault'?wealth[2]<=min(wealth[0],wealth[4]):
      shape==='sides'?wealth[0]+wealth[4]>wealth[2]*1.15:
      shape==='cluster'?max(...wealth)>=min(...wealth)*1.25:
      shape==='layers'?ores.filter(o=>o.k==='crown').every(o=>o.y>=418):
      even
    if(attempt<5&&!(ores.length===count&&rocks&&crowns&&distinct))continue
    if(winner<0||seatWinner(s.mine,opening,winner,wealth.indexOf(max(...wealth))))break
  }
  s.mine.count=s.mine.ores.length
  return opening.starts
}

// A warning is intangible. When it matures, postpone any deposit that would
// intercept a cast already in flight, including giant claws and side hooks.
function inUse(players,o){
  for(const p of players)for(const h of p.hooks){
    const x=o.x-h.x,y=o.y-h.y
    if(sq(x)+sq(y)<sq(o.r+(h.cargo?.r||20)+14))return true
    if(h.mode==='cast'&&entry(x,y,h.ux,h.uy,grabRadius(p,o))<=p.reach-h.d+EPS)return true
  }
  return false
}
export function refill(s,rng,track){
  const m=s.mine
  if(!m.count||s.left<=1e-6){m.pending.length=0;return}
  for(let i=m.pending.length-1;i>=0;i--){
    const o=m.pending[i]
    if(o.at>s.t)continue
    if(inUse(s.players,o)){
      if(s.t-o.at>.9)m.pending.splice(i,1)
      continue
    }
    m.pending.splice(i,1);delete o.at;m.ores.push(o)
  }
  if(s.t<track.nextSpawn||s.left<1.6)return
  if(s.t>=(m.veinAt||0)){m.vein=floor(rng()*5);m.veinAt=s.t+15}
  // Refill far from parked carts so a mined pocket stays empty until someone drives over.
  const n=s.players.length,available=m.ores.filter(o=>o.k!=='koi').length
  const scarce=available<m.count*.48
  track.nextSpawn=s.t+(scarce?1.15:max(1.35,3.15-n*.18))
  track.holes=track.holes.filter(o=>s.t-o.at<4)
  const vacancies=m.count-m.pending.length-available
  const batch=min(vacancies,(scarce?3:1)+Math.ceil(n*(stormMine(s)?.7:.5)))
  for(let i=0;i<batch;i++){
    let o=provision(s,rng,null,track.holes)
    if(o&&s.players.some(p=>abs(o.x-p.x)<132))o=provision(s,rng,null,track.holes)
    if(o)m.pending.push({...o,at:s.t+1})
  }
}
