// Coordinates are shared by the authoritative simulation and the aiming sight.
export const ORE={
  gold: {r:28,value:11,speed:355,name:'金块'},
  ruby: {r:22,value:19,speed:465,name:'红宝石'},
  rock: {r:33,value:2,speed:176,name:'原石'},
  crown:{r:39,value:29,speed:250,name:'铂金矿'},
  koi:  {r:30,value:44,speed:435,name:'勘探器'}
}
export const RAIL=127, REACH=460, EDGE={left:22,right:1178,bottom:691}
export const SEAMS=[
  {name:'流金沙谷',tip:'金块密集，练好快收能连抓',orders:['gold','ruby','crown'],rubies:.22,crowns:5,rocks:4,scout:174,interval:7.6},
  {name:'赤晶洞穴',tip:'红宝石丰富，轻巧好拉',orders:['ruby','gold','crown'],rubies:.38,crowns:5,rocks:4,scout:194,interval:6.8},
  {name:'铂金断层',tip:'铂金增多，原石能敲出红宝石',orders:['crown','ruby','gold'],rubies:.21,crowns:7,rocks:6,scout:185,interval:7},
  {name:'飞钻矿道',tip:'勘探器加速穿行，提前拦截拿 44 分',orders:['ruby','crown','gold'],rubies:.32,crowns:6,rocks:4,scout:242,interval:5.3},
  {name:'合伙金库',tip:'和搭档一起完成订单，每人加 35 分',orders:['gold','crown','ruby'],rubies:.28,crowns:5,rocks:5,scout:210,interval:6.3},
  {name:'黄金风暴',tip:'每第三次下钩，额外发射两支副钩',orders:['crown','gold','ruby'],rubies:.31,crowns:7,rocks:4,scout:228,interval:5.8}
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
const {sin,cos,sqrt,min,max,round,floor,abs}=Math
const sq=x=>x*x
const size=p=>p.augments?.includes('giant')?1.35:1
export const castSpeed=p=>708*sqrt(p.speed||1)
export function advanceScout(m,o,speed,dt){
  o.slow=max(0,(o.slow||0)-dt)
  o.x+=(o.dir||1)*speed*dt*(o.slow?.5:1)
  o.y=drift(m,o.x)
}

// First entry of a ray into a grab disc. Also handles point contacts at t=0.
function entry(x,y,dx,dy,r){
  const c=x*x+y*y-r*r
  if(c<=0)return 0
  const dot=x*dx+y*dy,disc=dot*dot-c
  return dot>0&&disc>=0?dot-sqrt(disc):Infinity
}
export function trace(s,p,hook,step=Infinity,angle=p.angle){
  const x=hook?.x??p.x,y=hook?.y??RAIL,dx=hook?.ux??sin(angle),dy=hook?.uy??cos(angle)
  const limit=max(0,min((p.reach||REACH)-(hook?.d||0),
    dx>0?(EDGE.right-x)/dx:dx<0?(EDGE.left-x)/dx:Infinity,dy>0?(EDGE.bottom-y)/dy:Infinity))
  const scale=size(p)
  let d=min(limit,step),ore,holder,lead
  for(const o of s.mine.ores){
    // The scout moves a substantial fraction of the screen during a shot.
    // Lead the sight at the same 30 Hz as the rules, without moving the ore.
    if(!hook&&o.k==='koi'){
      const q={...o},travel=castSpeed(p)/30
      for(let t=0;t<d;t+=travel){
        advanceScout(s.mine,q,seam(s).scout,1/30)
        if(q.x<0||q.x>1200)break
        const hit=entry(q.x-x-dx*t,q.y-y-dy*t,dx,dy,(o.r+10)*scale)
        if(hit<=travel&&hit+t<=d){ore=o;d=t+hit;lead=q;break}
      }
      continue
    }
    const hit=entry(o.x-x,o.y-y,dx,dy,(o.r+10)*scale)
    if(hit<=d){d=hit;ore=o;lead=null}
  }
  for(const other of s.players){
    if(other.id===p.id)continue
    for(const f of other.hooks){
      const o=f.cargo
      if(!o||o.stolen||f.pull>0||f.secure>0||f.y<RAIL+100||o.k==='rock')continue
      const hit=entry(f.x-x,f.y-y,dx,dy,(o.r+10)*scale)
      if(hit<=d){d=hit;ore=o;holder={other,f};lead=null}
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
    let gap=124
    for(const o of all){
      if(o.k==='koi')continue
      const dist=sq(o.x-x)+sq(o.y-y)
      if(dist<sq(r+o.r+15)){gap=0;break}
      gap=min(gap,sqrt(dist)-r-o.r)
    }
    if(!gap)continue
    const merit=min(70,gap)+rng()*32
    if(merit>score){score=merit;best={x,y}}
  }
  if(best)return solid(m,k,best.x,best.y)
}
function poorest(m,rng){
  const wealth=Array.from({length:5},()=>rng()*12)
  for(const o of [...m.ores,...m.pending])if(o.k!=='koi')wealth[zone(o.x)]+=ORE[o.k].value
  return wealth.indexOf(min(...wealth))
}
function provision(s,rng,opening,holes){
  const m=s.mine,profile=seam(s),all=m.ores.concat(m.pending)
  const count=k=>all.reduce((n,o)=>n+(o.k===k),0)
  const k=count('crown')<profile.crowns?'crown':count('ruby')<round(profile.rubies*m.count)?'ruby':'gold'
  const region=poorest(m,rng)
  return place(m,rng,k,region,opening,holes)||
    (k!=='gold'&&place(m,rng,'gold',region,opening,holes))||place(m,rng,'ruby',null,opening,holes)
}
function layout(s,rng){
  const n=s.players.length,slots=openingCount(n),profile=seam(s)
  const m=s.mine={order:profile.orders[0],ores:[],trails:[],pending:[],seq:1,count:26+round(n*1.3),bend:rng()*Math.PI*2}
  // Guaranteed first shots. Keep two shafts clear down to the rich layer.
  const lanes=[2+floor(rng()*2),slots-2-floor(rng()*2)].map(i=>round(openingX(slots,i-.5)))
  const opening={lanes,starts:[]}
  for(let i=0;i<n;i++){
    const center=parking(n,i)
    const jitter=min(17,...lanes.map(v=>abs(center-v)-52))
    const x=round(center+(rng()*2-1)*jitter)
    const y=round(236+rng()*(min(370,drift(m,x)-clearance(ORE.gold.r)-1)-236))
    opening.starts.push({x:center,y})
    m.ores.push(solid(m,'gold',x,y))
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
}
export function buildField(s,rng){
  // A very tight draw can exhaust the pockets in one district. Redraw the
  // whole layout instead of squeezing an extra ore into an unsafe gap.
  for(let attempt=0;attempt<6;attempt++){
    layout(s,rng)
    const {ores,count}=s.mine,wealth=[0,0,0,0,0]
    for(const o of ores)wealth[zone(o.x)]+=ORE[o.k].value
    if(ores.length===count&&min(...wealth)>=count*2&&
      ores.filter(o=>o.k==='rock').length===seam(s).rocks&&
      ores.filter(o=>o.k==='crown').length===seam(s).crowns)return
  }
  s.mine.count=s.mine.ores.length
}

// A warning is intangible. When it matures, postpone any deposit that would
// intercept a cast already in flight, including giant claws and side hooks.
function inUse(players,o){
  for(const p of players)for(const h of p.hooks){
    const x=o.x-h.x,y=o.y-h.y
    if(sq(x)+sq(y)<sq(o.r+(h.cargo?.r||20)+14))return true
    if(h.mode==='cast'&&entry(x,y,h.ux,h.uy,(o.r+10)*size(p))<=p.reach-h.d)return true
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
  // Several extra hooks per cart are possible by round four. Split crowded
  // games into smaller waves and respond to actual depletion, not just time.
  const n=s.players.length,available=m.ores.filter(o=>o.k!=='koi').length
  const scarce=available<m.count*.52
  track.nextSpawn=s.t+(scarce?.95:max(1.16,2.85-n*.22))
  track.holes=track.holes.filter(o=>s.t-o.at<4)
  const vacancies=m.count-m.pending.length-available
  const batch=min(vacancies,(scarce?4:2)+Math.ceil(n*(stormMine(s)?.95:.72)))
  for(let i=0;i<batch;i++){
    const o=provision(s,rng,null,track.holes)
    if(o)m.pending.push({...o,at:s.t+1})
  }
}
