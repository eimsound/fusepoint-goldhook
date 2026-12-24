// Square dance crossed with social deduction. The choreography everybody may see
// lives in s.act. Roles, altered calls, votes and stolen dishes live in s._.act and
// leave the server only through view(), which hands each viewer their own secret.
import {clamp,flat,shuffled,spawn,unit} from '../core.js'
import {combine} from '../cards.js'
import {CAST} from '../../cast.js'

// The two verses. Beat k of a verse happens at s.act.beat.at + k*60/s.act.beat.bpm.
export const SONG=[
  {bpm:118,script:[['ready',4],['dance',16],['dark',8],['lit',2],['ready',2],['dance',12],['dark',10],['lit',2],['vote',16],['tally',4],['load',3],['fly',6],['cheer',2]]},
  {bpm:132,script:[['ready',6],['dance',16],['dark',10],['lit',2],['ready',2],['dance',14],['dark',12],['lit',2],['vote',18],['tally',4],['load',3],['fly',7],['cheer',2]]}
]
// Beats inside a dance on which a move is called. The second verse adds quick pairs.
const CALLS=[[0,2,4,6,8,10,12,14],[0,2,4,5,6,8,10,12,13,14]]
export const TILE=1.25
export const DIR={L:[-1,0],R:[1,0],U:[0,-1],D:[0,1]}
export const MOVES={J:'跳',S:'鞠躬',F:'举手',L:'左',R:'右',U:'后',D:'前'}
const PHRASES=['LR','RL','UD','DU','JJ','FF','SS','JS','FJ','SF','LF','RJ','DS','UF']
const ODD={L:'RJS',R:'LFS',U:'DFJ',D:'UJF',J:'SLR',S:'FJU',F:'SDL'}
export const TABLE={x:0,z:-5.6,w:11.7,d:1.6,h:.95}
export const CANNON={x:7.5,y:2.7,z:-2.4}
const LAND={x:0,z:2.4}
const EDGE=TABLE.z+TABLE.d/2,DISHES=18
const ROWS=[[],[1],[2],[2,1],[1,2,1],[3,2],[3,2,1],[2,3,2],[3,2,3],[2,3,4],[3,4,3]]
export const WINDOW=.2
const PERFECT=.085,REACH=1.75,BITE=.48,NEAR=2.5,GLOW=3
export const PAY={perfect:2,good:1,combo:2,packet:2,dish:3,vote:12,caught:3,escape:9,framed:5}
const STILL=new Set(['ready','dance','lit'])
const bare={L:1,R:1,U:1,D:1}

function formation(n){
  const rows=ROWS[n],out=[]
  rows.forEach((count,r)=>{
    const z=.9+(r-(rows.length-1)/2)*2*TILE
    for(let i=0;i<count;i++)out.push({x:(i-(count-1)/2)*2*TILE,y:0,z,a:Math.PI/2})
  })
  return out
}
const dishes=()=>Array.from({length:DISHES},(_,i)=>[(i%9-4)*1.27+(i<9?0:.2),i<9?EDGE-.4:EDGE-1.12])
const spb=s=>60/s.act.beat.bpm
const secret=(s,p)=>s._.act.who[p.id]
const eater=(s,p)=>secret(s,p).role!=='good'
// The list this dancer was told to follow. Bots use the same private copy as people.
function callsFor(s,id){
  const alt=s._.act.who[id]?.alt
  return alt?s.act.moves.map((m,i)=>alt[i]?[m[0],alt[i]]:m):s.act.moves
}

// Two or three seats cannot hide a thief, so the table borrows a few relatives.
function fillTable(s){
  const A=s._.act
  if(s.players.length>=4)return
  A.seats=s.players.map(p=>p.id)
  const used=new Set(s.players.map(p=>p.skin)),spots=formation(5)
  while(s.players.length<5){
    const skin=[...CAST.keys()].find(i=>!used.has(i))??s.players.length
    used.add(skin)
    const p=spawn({id:'kin'+s.players.length,name:CAST[skin]?.name||'亲戚',skin,bot:true,cards:[],points:0},spots[s.players.length],combine([]))
    p.a=Math.PI/2;p._.lag=0;p._.seat=true;s.players.push(p)
  }
  s._.level={...s._.level,spawns:formation(s.players.length)};s.level=s._.level
}
function deal(s,api){
  const A=s._.act,n=s.players.length
  const spots=shuffled(formation(n),api.rng)
  s.players.forEach((p,i)=>{if(A.loop)p._.home={...spots[i]}})
  // The same person may steal twice. Last verse is no longer a free exclusion.
  const thieves=n<4?[]:shuffled(s.players.map(p=>p.id),api.rng).slice(0,n>=7?2:1)
  A.last=thieves;A.who={};A.saidCrumb=A.saidBurp=false
  for(const p of s.players){
    const thief=thieves.includes(p.id)
    A.who[p.id]={role:n<4?'any':thief?'thief':'good',mates:thief?thieves.filter(id=>id!==p.id):[],
      oil:0,alt:null,ate:0,gain:0,streak:0,res:[],vote:null,flare:0}
    Object.assign(p._,{pub:0,i:0,eat:0,trail:[],step:null})
    p._.brain={sus:{},seen:-1,heard:0,plan:null}
    s.act.d[p.id]=[p._.home.x,p._.home.z,'',0,0]
  }
  A.dabs=[];A.grease=new Map();s.act.oily=[]
  s.act.dish='1'.repeat(DISHES);s.act.crumbs=[];s.act.out=null;A.fed=false
}
function choreograph(s,api,at){
  const A=s._.act,{rng}=api,beats=CALLS[A.loop].filter(b=>b<A.script[A.i+(s.act.step==='lit'?2:1)][1]-1)
  let tune=''
  while(tune.length<beats.length){
    const next=api.pick(PHRASES)
    if(tune.slice(-2)!==next&&tune.at(-1)!==next[0])tune+=next
  }
  s.act.moves=beats.map((b,i)=>[at+b*spb(s),tune[i]])
  // Every dancer consumes the same random draws, so nothing about the sequence that
  // follows depends on who is the thief.
  for(const p of s.players){
    const w=secret(s,p),alt={},spots=shuffled(beats.map((_,i)=>i).slice(1),rng)
    for(const i of spots.slice(0,w.role==='any'?1:beats.length>7?3:2))alt[i]=api.pick(ODD[tune[i]])
    const slip=rng()
    // Honest dancers sometimes get one unmarked fake, so a stumble is only a hint.
    if(w.role==='good'){const keep=spots[0];w.alt=slip<.42&&alt[keep]?{[keep]:alt[keep]}:null}
    else w.alt=alt
    w.res=[];w.judge='';p._.i=0;p._.brain.plan=null;p._.brain.seen=-1
  }
}
function enter(s,api){
  const A=s._.act,[step,beats]=A.script[A.i],a=s.act
  a.step=step;a.from=A.at;a.until=A.at+beats*spb(s)
  for(const p of s.players)p._.slow=STILL.has(step)?0:1
  if(step==='ready'&&A.script[A.i+1][0]==='dance'&&!a.moves.length)choreograph(s,api,a.until)
  if(step==='dark'){
    a.moves=[];A.frozen={}
    for(const p of s.players){A.frozen[p.id]={...p};secret(s,p).flare=1;Object.assign(p._,{eat:0,trail:[],bites:0,tiptoe:0});p._.brain.dark=null}
    const n=Math.ceil(s.players.length*.7)+1
    // Half of the lucky envelopes lie by the table: a wonderful way to look guilty.
    for(let i=0;i<n;i++)api.item('envelope',(api.rng()-.5)*10.5,0,i%2?EDGE+.7+api.rng()*1.3:-1+api.rng()*6)
    // Only one or two oil jars drop, so a greasy mouth is actually worth reading.
    const jars=api.rng()<.4?2:1
    for(let i=0;i<jars;i++)api.item('jar',(i?1:-1)*(4.5+api.rng()*.5),0,.3+api.rng()*1.5)
    api.fx('dark',{x:0,z:0})
  }
  if(step==='lit'){
    s.items=[];s.shots=[]
    a.oily=[...A.grease.keys()]
    for(const p of s.players){
      p.vx=p.vz=p.dash=0
      for(const c of p._.trail)a.crumbs.push(c)
      if(p._.bites&&!(p._.tiptoe>.7))for(const k of [.35,.8])if(api.rng()<.62)A.burps.push({id:p.id,t:a.until+k*(A.script[A.i+1][0]==='vote'?5:7)})
      p._.brain.lit=true
    }
    a.crumbs=a.crumbs.slice(-12)
    if(a.crumbs.length&&!A.saidCrumb){A.saidCrumb=true;api.say('碎屑：有人从桌边走过来')}
    if(A.script[A.i+1][0]==='ready')choreograph(s,api,a.until+A.script[A.i+1][1]*spb(s))
    api.fx('lit',{x:0,z:0})
  }
  if(step==='vote'){a.moves=[];for(const p of s.players){p.inv=0;p.dashCd=0;p._.brain.when=null}api.fx('vote',{x:0,z:0})}
  if(step==='tally')count(s,api)
  if(step==='load'){const p=s.players.find(q=>q.id===a.out.id);A.grab={x:p.x,y:p.y,z:p.z}}
  if(step==='fly'){api.fx('cannon',{x:CANNON.x,y:CANNON.y,z:CANNON.z},{pid:a.out.id});A.told=false}
}
function advance(s,api){
  const A=s._.act
  A.at=s.act.until;A.i++
  if(A.i>=A.script.length){
    A.loop++
    if(A.loop>=SONG.length){A.over=true;s.left=0;return}
    A.i=0;A.script=SONG[A.loop].script
    s.act.loop=A.loop+1;s.act.beat={bpm:SONG[A.loop].bpm,at:A.at};s.act.moves=[]
    deal(s,api)
  }
  enter(s,api)
}
function count(s,api){
  const A=s._.act,votes={},tally={}
  for(const p of s.players){const v=secret(s,p).vote;if(v){votes[p.id]=v;tally[v]=(tally[v]||0)+1}}
  const most=Math.max(0,...Object.values(tally))
  let top=s.players.filter(p=>(tally[p.id]||0)===most)
  // At a tiny table everybody accuses everybody, so a tie goes to the bigger belly.
  if(top.length>1&&s.players.length<4){const m=Math.max(...top.map(p=>secret(s,p).ate));top=top.filter(p=>secret(s,p).ate===m)}
  s.act.out={id:api.pick(top).id,v:votes,tie:top.length>1}
}
const culprits=s=>{
  if(s.players.length>3)return s.players.filter(p=>secret(s,p).role==='thief')
  const most=Math.max(...s.players.map(p=>secret(s,p).ate))
  return most?s.players.filter(p=>secret(s,p).ate===most):[]
}
function truth(s,api){
  const out=s.act.out,bad=culprits(s),ids=bad.map(p=>p.id)
  out.guilty=ids.includes(out.id);out.thieves=ids
  out.smears=Object.fromEntries(s._.act.grease)
  out.ate=Object.fromEntries(s.players.filter(p=>secret(s,p).ate).map(p=>[p.id,secret(s,p).ate]))
  for(const p of s.players){
    const w=secret(s,p),mine=ids.includes(p.id)
    let n=w.gain+w.ate*PAY.dish,why=w.ate?'偷吃'+w.ate+'道':''
    if(p.id===out.id){
      if(out.guilty){n=w.gain;why='人赃并获'}else{n+=PAY.framed;why='冤枉费'}
      api.stat(p,'launched')
    }else if(mine&&!out.guilty){n+=PAY.escape;why='逍遥法外';api.stat(p,'escaped')}
    if(!mine){
      if(ids.includes(w.vote)){n+=PAY.vote;why='火眼金睛';api.stat(p,'solved')}
      if(out.guilty)n+=PAY.caught
    }
    // Award the trick only once the ballots are public. Votes and guilt
    // are still determined exclusively by the normal rules.
    const smear=[...s._.act.grease].find(([,by])=>by===p.id)
    if(smear&&(mine||ids.includes(smear[0]))){n+=2;why+=(why?' · ':'')+(mine?'抹油嫁祸':'抹中小偷')}
    w.gain=0;w.paid=true
    api.score(p,n,why)
  }
  api.fx('truth',s.players.find(p=>p.id===out.id),{pid:out.id})
}

// One press counts for one call: whoever mashes every button dances everything wrong.
function perform(s,p,code){
  const m=p._,w=secret(s,p),told=callsFor(s,p.id),d=s.act.d[p.id]
  d[2]=code;d[3]=s.t
  if(DIR[code])m.step={x:DIR[code][0]*TILE,z:DIR[code][1]*TILE,until:s.t+Math.min(.4,spb(s)*.82)}
  const call=told[m.i];if(!call)return
  const late=s.t-m.lag-call[0]
  if(late<-WINDOW)return
  const own=code===call[1],common=code===s.act.moves[m.i][1],q=Math.abs(late)<=PERFECT?2:1
  if(own||common)m.lag=clamp(m.lag+late*.2,-.03,p.bot?.03:.24)
  w.judge=own||common?q===2?'完美':late<0?'稍早':'稍晚':'动作错了'
  mark(s,p,own||common?q:0,common?q:0)
}
function mark(s,p,own,shown){
  const w=secret(s,p),m=p._,d=s.act.d[p.id]
  const worth=(q,streak)=>q?(q===2?PAY.perfect:PAY.good)+(streak%4===0?PAY.combo:0):0
  w.streak=own?w.streak+1:0;d[4]=shown?d[4]+1:0
  const real=worth(own,w.streak),seen=worth(shown,d[4])
  // The public score only ever follows the public choreography.
  p.score+=seen;w.gain+=real-seen
  w.res[m.i]=own;w.last=s.t;m.i++
}
function actions(s,p){
  const k=p._.input||{},m=p._,was=m.was||{}
  const x=Number.isFinite(k.x)?k.x:0,z=Number.isFinite(k.y)?k.y:0,n=Math.hypot(x,z)
  const dir=n<(was.dir?.length?.32:.5)?'':Math.abs(x)>Math.abs(z)?x<0?'L':'R':z<0?'U':'D'
  const out=[]
  if(k.jump&&!was.jump)out.push('J')
  if(k.dash&&!was.dash)out.push('S')
  if(k.fire&&!was.fire)out.push('F')
  if(dir&&dir!==was.dir){out.push(dir);m.held=s.t}
  // Leaning on the stick a little early is how beginners step. Accept it once the
  // window opens, unless it is still the lean of the previous call.
  const call=callsFor(s,p.id)[m.i]
  if(!out.length&&dir&&m.held!=null&&call&&bare[call[1]]&&s.t-m.lag>=call[0]-WINDOW&&call[0]-m.held<.75){out.push(dir);m.held=null}
  if(!dir)m.held=null
  m.was={jump:!!k.jump,dash:!!k.dash,fire:!!k.fire,dir}
  return out
}
function glide(s,p){
  const m=p._
  if(p.tumble>0)return
  if(m.step&&s.t>=m.step.until)m.step=null
  const tx=m.home.x+(m.step?.x||0),tz=m.home.z+(m.step?.z||0),d=Math.hypot(tx-p.x,tz-p.z)
  // moveBody brakes a body without input, so ask for a little more than needed.
  const v=Math.min(m.step?12:9.5,d*13)/(p.ground?.65:.86),[x,z]=unit(tx-p.x,tz-p.z)
  p.vx=d>.01?x*v:0;p.vz=d>.01?z*v:0
}
function dance(s,api){
  for(const p of s.players){
    for(const code of actions(s,p))perform(s,p,code)
    const call=s.act.moves[p._.i]
    if(call&&s.t-p._.lag>call[0]+WINDOW){secret(s,p).judge='漏拍了';mark(s,p,0,0)}
    p.dashCd=Math.max(p.dashCd,.035)
    glide(s,p)
  }
  for(const p of s.players)if(p._.step)for(const q of s.players){
    if(p===q||flat(p,q)>.98*(p.size+q.size)/2||s.t<(p._.bump||0))continue
    p._.bump=q._.bump=s.t+.6;api.fx('bump',{x:(p.x+q.x)/2,y:1.2,z:(p.z+q.z)/2})
  }
}
// Anyone can stage a false clue once per song. Only the two participants
// get the warning. The marks surface at lights-on, the authors at reveal.
function smudges(s,api){
  const A=s._.act
  const busy=p=>A.dabs.some(d=>d.from===p||d.to===p)
  for(const p of s.players){
    if(!p._.dab)continue
    p._.dab=false
    const w=secret(s,p)
    if(!w.oil||busy(p)||s.act.until-s.t<.6)continue
    const q=api.near(p,s.players,q=>!busy(q)&&!A.grease.has(q.id)&&Math.abs(q.y-p.y)<1.6,NEAR)
    if(!q)continue
    w.oil=0
    // Two players trying to frame each other at once both wear the evidence.
    const other=secret(s,q)
    if(q._.dab&&other.oil&&!A.grease.has(p.id)){
      other.oil=0;q._.dab=false
      A.grease.set(p.id,q.id);A.grease.set(q.id,p.id)
      for(const who of [w,other]){who.note='撞个正着，都沾油了！';who.noteUntil=s.t+1.2}
    }else A.dabs.push({from:p,to:q,at:s.t+.55})
  }
  A.dabs=A.dabs.filter(d=>{
    const {from,to,at}=d
    const duck=to._.tiptoe>0
    if(!duck&&s.t<at)return true
    const [winner,face]=duck?[to,from]:[from,to]
    if(!A.grease.has(face.id))A.grease.set(face.id,winner.id)
    for(const p of [from,to]){
      const w=secret(s,p)
      w.note=p===winner?duck?'反抹成功！':'抹上了！':'嘴角全是油！'
      w.noteUntil=s.t+1.2
    }
    api.stat(winner,duck?'wipeBack':'smudges')
    return false
  })
}
function feastInTheDark(s,api,dt){
  for(const p of s.players){
    const m=p._,w=secret(s,p)
    const quiet=m.input?.dash&&p.ground&&p.tumble<=0
    m.tiptoe=quiet?m.tiptoe+dt:0
    m.slow=quiet?.48:1
    if(!eater(s,p)||p.tumble>0||p.y>1){m.eat=0;continue}
    let at=-1,best=REACH
    s._.level.dishes.forEach(([x,z],i)=>{const d=Math.hypot(p.x-x,p.z-z);if(s.act.dish[i]==='1'&&d<best){best=d;at=i}})
    m.eat=at<0?0:m.eat+dt
    if(m.eat>=BITE){
      const [x,z]=s._.level.dishes[at]
      m.eat=0;m.bites++;w.ate++;api.stat(p,'eaten')
      s.act.dish=s.act.dish.slice(0,at)+'0'+s.act.dish.slice(at+1)
      api.fx('crunch',{x,y:1.2,z},{n:at})
    }
    const last=m.trail.at(-1)
    if(!quiet&&m.bites&&p.z>EDGE+1.3&&m.trail.length<3&&(!last||Math.hypot(last[0]-p.x,last[1]-p.z)>1.1))
      m.trail.push([p.x+(api.rng()-.5)*.8,p.z+(api.rng()-.5)*.5])
  }
}
function burps(s,api){
  const A=s._.act
  A.burps=A.burps.filter(b=>{
    if(s.t<b.t)return true
    const p=s.players.find(q=>q.id===b.id),a=api.rng()*6.283,r=.7+api.rng()*1.7
    if(s.act.step==='dance'||s.act.step==='vote')api.fx('burp',{x:clamp(p.x+Math.cos(a)*r,-6,6),y:2,z:clamp(p.z+Math.sin(a)*r,EDGE+.5,6)})
    if(!A.saidBurp){A.saidBurp=true;api.say('打嗝：刚吃撑的人在附近')}
    return false
  })
}
function accuse(s,a,v){
  const w=secret(s,a)
  if(s.act.step!=='vote'||!a||!v||a===v)return
  w.vote=v.id
}
function ride(s,api){
  const A=s._.act,a=s.act,p=s.players.find(q=>q.id===a.out.id),u=clamp((s.t-a.from)/(a.until-a.from),0,1)
  p._.slow=0;p.inv=0;p.vx=p.vz=p.vy=0;p.dash=0
  if(a.step==='load'){
    const k=Math.min(1,u*1.35),e=k*k*(3-2*k)
    p.x=A.grab.x+(CANNON.x-A.grab.x)*e;p.z=A.grab.z+(CANNON.z-A.grab.z)*e
    p.y=A.grab.y+(CANNON.y-A.grab.y)*e+Math.sin(k*Math.PI)*3.4;p.ground=false;return
  }
  const k=Math.min(1,u/.86)
  p.x=CANNON.x+(LAND.x-CANNON.x)*k;p.z=CANNON.z+(LAND.z-CANNON.z)*k
  p.y=Math.max(0,CANNON.y*(1-k)+4*14*k*(1-k));p.tumble=k<1?.4:.55;p.ground=k>=1
  if(k>=1&&!A.landed){A.landed=true;api.fx('splat',p,{pid:p.id})}
  if(k>=.42&&!A.told){A.told=true;A.landed=false;truth(s,api)}
}

const SKILL={easy:[.6,.18,.07,.2],normal:[.76,.12,.055,.34],hard:[.88,.06,.04,.5]}
function botDance(s,api,p){
  const b=p._.brain,told=callsFor(s,p.id),i=p._.i,call=told[i],[right,wrong,jitter]=SKILL[s.difficulty]
  watch(s,api,p,told)
  if(!call)return {}
  if(b.plan?.i!==i||b.plan.t!==call[0]){
    const r=api.rng(),code=r<right?call[1]:r<right+wrong?api.pick(['J','S','F','L','R']):''
    b.plan={i,t:call[0],code,at:call[0]+(api.rng()+api.rng()-1)*jitter*2}
  }
  const {code,at}=b.plan
  if(!code||s.t<at||s.t>at+.12)return {}
  return DIR[code]?{x:DIR[code][0],y:DIR[code][1]}:{jump:code==='J',dash:code==='S',fire:code==='F'}
}
// Bots only know what a person at the screen could see: who moved differently from
// the call on their own screen, who stood where when the lights came back, and burps.
function watch(s,api,p,told){
  const b=p._.brain,eye=SKILL[s.difficulty][3],i=b.seen+1,call=told[i]
  if(call&&s.t>call[0]+.3){
    b.seen=i
    for(const q of s.players){
      if(q===p||api.rng()>eye)continue
      const d=s.act.d[q.id],moved=Math.abs(d[3]-call[0])<.32
      if(!moved)b.sus[q.id]=(b.sus[q.id]||0)+.15
      else if(d[2]!==call[1])b.sus[q.id]=(b.sus[q.id]||0)+1
    }
  }
  for(const e of s.events)if(e.type==='burp'&&e.id>b.heard){
    b.heard=e.id
    for(const q of s.players)if(q!==p&&flat(q,e)<2)b.sus[q.id]=(b.sus[q.id]||0)+.5
  }
}
function botDark(s,api,p){
  const b=p._.brain,w=secret(s,p),left=s.act.until-s.t
  const plan=b.dark??={wait:.15+api.rng()*.5,flare:api.rng()<.45?left*(.2+api.rng()*.6):-1,want:w.role==='good'?0:w.role==='any'?Math.floor(api.rng()*4):1+Math.floor(api.rng()*3),
    late:api.rng()<.22?.7+api.rng()*.7:api.rng()*.5-.12,shy:w.role==='good'&&api.rng()<.2,spot:{x:(api.rng()-.5)*9,z:-1.5+api.rng()*6}}
  // Now and then somebody cannot stop eating and is still there when the lights return.
  if(plan.late>.7&&plan.want&&!plan.glutton){plan.glutton=true;plan.want=9}
  if(s.act.until-s.act.from-left<plan.wait||plan.shy)return {}
  const dab=s._.act.dabs.find(d=>d.to===p)
  if(dab&&left>0&&dab.at-s.t<.3&&api.rng()<SKILL[s.difficulty][3]*.35)return {dash:true}
  if(!w.oil&&s.t>s.act.from+2.1){const jar=api.near(p,s.items,o=>o.kind==='jar',7);if(jar)return api.steer(p,jar)}
  if(w.oil&&left>.7&&p.ground&&api.near(p,s.players,q=>!w.mates.includes(q.id),2.15)&&api.rng()<.012)return {jump:true}
  if(w.flare&&plan.flare>0&&left<plan.flare){plan.flare=-1;const t=api.rng()*6.283;return {ax:Math.cos(t),ay:Math.sin(t),fire:true}}
  if(plan.want>p._.bites){
    const home=Math.hypot(p.x-p._.home.x,p.z-p._.home.z)/6.4
    if(left>home+.3-plan.late){
      let best=Infinity,to=null
      s._.level.dishes.forEach(([x],i)=>{const d=Math.abs(x-p.x);if(s.act.dish[i]==='1'&&d<best){best=d;to={x,z:EDGE+.55}}})
      if(to)return flat(p,to)<.4?{}:api.steer(p,to)
    }
    plan.want=0
  }
  if(p._.bites)return api.steer(p,p._.home,{dash:left>1.9||left<.85})
  // Some honest bots cannot resist a table-side envelope and may still be there at lights-on.
  if(w.role==='good'&&!plan.greedyTable&&api.rng()<.012)plan.greedyTable=true
  if(plan.greedyTable){
    const treat=api.near(p,s.items,o=>o.kind==='envelope'&&o.z>EDGE,9)
    if(treat&&left>.35)return api.steer(p,treat)
  }
  return api.steer(p,api.near(p,s.items,o=>o.kind==='envelope',5)||plan.spot)
}
function botVote(s,api,p){
  const b=p._.brain,w=secret(s,p),others=s.players.filter(q=>q!==p&&!w.mates.includes(q.id))
  if(!others.length)return {}
  if(b.when==null){
    b.when=s.t+.8+api.rng()*3.2
    let best=-1
    for(const q of others){const n=(b.sus[q.id]||0)+api.rng()*1.5;if(n>best){best=n;b.target=q.id}}
  }
  if(w.vote===b.target||w.vote&&s.t>s.act.until-1.6)return api.steer(p,{x:Math.cos(s.t*.7+p.skin)*5,z:1+Math.sin(s.t*.9+p.skin*2)*3.4})
  const q=s.players.find(v=>v.id===b.target)
  if(s.t<b.when||!q)return api.steer(p,{x:p._.home.x*.8,z:p._.home.z})
  const [x,z]=unit(q.x+q.vx*.12-p.x,q.z+q.vz*.12-p.z)
  return flat(p,q)<3.4&&p.dashCd<=0?{x,y:z,ax:x,ay:z,dash:true}:api.steer(p,q)
}

export default {
  id:'dance',name:'谁偷吃了',line:'跟拍跳舞，关灯偷吃。贴身跳起抹油，踮脚抹回去。开灯撞人投票',seconds:90,
  level(rng,count){
    return {w:12.5,d:13,floor:0,solids:[{...TABLE,y:0,kind:'table'}],spawns:formation(clamp(count,1,10)),dishes:dishes(),tile:TILE}
  },
  start(s,api){
    s.private=true
    s.act={loop:1,step:'ready',from:0,until:0,beat:{bpm:SONG[0].bpm,at:0},moves:[],d:{},dish:'',crumbs:[],out:null}
    s._.act={loop:0,i:0,at:0,script:SONG[0].script,last:[],who:{},burps:[],frozen:{},over:false}
    for(const p of s.players){p.a=Math.PI/2;p._.lag=p.bot?0:.05}
    fillTable(s);deal(s,api);enter(s,api)
  },
  tick(s,api,dt){
    const A=s._.act,a=s.act
    if(A.over){s.left=0;return}
    if(a.step==='ready'||a.step==='dance')dance(s,api)
    if(a.step==='lit')for(const p of s.players){p.dashCd=Math.max(p.dashCd,.035);p._.was=null}
    if(a.step==='dark'){
      feastInTheDark(s,api,dt);smudges(s,api)
      for(const e of s.events)e._.dark??=true
    }else for(const e of s.events)e._.dark??=false
    if(a.step==='vote'){
      for(const e of s.events)if(e.type==='clash'&&!e._.done)e._.done=true
      for(const p of s.players)p.inv=0
      if(s.t<a.until-2*spb(s)&&s.t>a.from+3&&s.players.length>1&&s.players.every(p=>secret(s,p).vote))
        a.until=a.beat.at+Math.ceil((s.t-a.beat.at)/spb(s)+.8)*spb(s)
    }
    if(a.step==='tally'||a.step==='cheer')for(const p of s.players)p.dashCd=Math.max(p.dashCd,.035)
    if(a.step==='load'||a.step==='fly')ride(s,api)
    burps(s,api)
    if(s.t>=a.until-1e-6)advance(s,api)
  },
  end(s){
    s.act.moves=[]
    if(s._.act.seats)s.players=s.players.filter(p=>s._.act.seats.includes(p.id))
  },
  onHit(s,api,a,v,kind){
    const {step}=s.act
    if(step==='vote'){
      // One dash can touch several people in a packed square. Only the
      // first contact chooses a name. A new dash can still revise the vote.
      if(a&&kind==='slam'){
        if(a._.votedDuringDash)return false
        a._.votedDuringDash=true;accuse(s,a,v)
      }
      return
    }
    if(step!=='dark')return false
  },
  // In the dark everybody owns exactly one slow rocket, which lights up what it passes.
  prepare(s,api,p,k){
    if(s.act.step==='dark'&&k.jump&&!p._.jump)p._.dab=true
    if(!p.dash)p._.votedDuringDash=false
    if(s.act.step==='vote'&&p.dash>0&&!p._.votedDuringDash){
      const q=api.near(p,s.players,v=>v.tumble<=0&&
        (v.x-p.x)*p._.dx+(v.z-p.z)*p._.dz>flat(v,p)*.48,2.7)
      if(q){
        const [x,z]=unit(q.x-p.x,q.z-p.z),n=Math.hypot(p._.dx*.62+x*.38,p._.dz*.62+z*.38)||1
        p._.dx=(p._.dx*.62+x*.38)/n;p._.dz=(p._.dz*.62+z*.38)/n
      }
    }
  },
  canDash(s){return s.act.step==='vote'},
  onFire(s,api,p,[x,z]){
    const w=secret(s,p)
    if(s.act.step==='dark'&&w.flare){w.flare=0;api.shoot(p,x,z,{speed:10.5,life:1.25,y:1.5,kind:'flare'});api.fx('fire',p,{pid:p.id})}
    else if(['load','fly','cheer','tally','vote'].includes(s.act.step))api.fx('cheer',{x:p.x,y:p.y+2,z:p.z},{pid:p.id})
    return true
  },
  onPick(s,api,p,o){
    if(s.act.step!=='dark')return false
    if(o?.kind==='jar'){
      const w=secret(s,p)
      if(w.oil)return false
      w.oil=1;return true
    }
    p.score+=PAY.packet;return true
  },
  bot(s,api,p){
    const {step}=s.act,b=p._.brain
    if(b.lit&&step!=='dark'){
      b.lit=false
      for(const id of s.act.oily)if(id!==p.id&&s._.act.grease.get(id)!==p.id&&!(b.oily??=new Set()).has(id)){
        b.oily.add(id);b.sus[id]=(b.sus[id]||0)+.95
      }
      for(const q of s.players)if(q!==p){
        const d=q.z-EDGE,seen=api.rng()
        if(d<1.6&&seen<.75)b.sus[q.id]=(b.sus[q.id]||0)+1.1
        else if(d<2.8&&seen<.5)b.sus[q.id]=(b.sus[q.id]||0)+.4
      }
    }
    if(step==='ready'||step==='dance')return botDance(s,api,p)
    if(step==='dark')return botDark(s,api,p)
    if(step==='vote')return botVote(s,api,p)
    if(step==='lit')return {}
    if(p.id===s.act.out?.id)return {}
    return {fire:api.rng()<.03,jump:api.rng()<.05}
  },
  hint(s,p){
    const a=s.act,w=a.mine||{},sly=w.role&&w.role!=='good'
    switch(a.step){
      case 'ready':return a.loop===2&&Math.abs(a.from-a.beat.at)<.05&&s.t-a.from<1.6?'换人偷了，看清身份':'口令进白框时按键'
      case 'dance':return w.role==='thief'?'带记号的是假口令':w.streak>=2?'连中 '+w.streak+' 拍，留意谁跳错':'口令进白框时按，连拍要松手'
      case 'dark':
        if(w.duck)return '有人抹油！按踮脚反抹'
        if(w.note)return w.note
        if(w.wiping)return '正在抹油，别被发现'
        if(w.oil&&a.seen?.length)return '贴身跳起抹油嫁祸，踮脚能反抹'
        if(!w.oil)return '地上有油罐，捡到才能抹'
        return sly?'到桌边偷吃，按住踮脚不留印':'捡红包，照贼只有一次机会'
      case 'lit':return a.oily?.length?'油嘴可能是被陷害的！':'灯亮了，都别动'
      case 'vote':return w.vote?'已投 '+(s.players.find(q=>q.id===w.vote)?.name||'对方')+'，再撞改票':'冲撞你怀疑的人'
      case 'tally':return '开票了'
      case 'load':return '塞进大炮'
      case 'fly':
        if(a.out?.smears?.[a.out.id]){
          const name=id=>s.players.find(q=>q.id===id)?.name||''
          return '是'+name(a.out.smears[a.out.id])+'给'+name(a.out.id)+'抹的油！'
        }
        return a.out?.guilty==null?'他到底偷没偷':a.out.guilty?'抓对了':a.out.thieves?.length?'冤枉好人了':'根本没人偷吃'
      default:return '下一首更快'
    }
  },
  view(state,id,s){
    const A=s._.act,w=A.who[id],me=s.players.find(p=>p.id===id),a=state.act={...s.act}
    if(w){
      a.moves=callsFor(s,id)
      a.mine={role:w.role,mates:w.mates,ate:w.ate,streak:w.streak,res:w.res.join(''),judge:w.judge,vote:w.vote,flare:w.flare}
      if((w.role==='thief'||w.role==='any')&&a.moves.length)
        a.mine.fake=a.moves.map((m,i)=>m[1]!==s.act.moves[i]?.[1]?'1':'0').join('')
      if(a.step==='dark'){
        const dab=A.dabs.find(d=>d.to===me)
        Object.assign(a.mine,{bite:Math.round(me._.eat/BITE*100)/100,oil:s.t<=a.until-.6?w.oil:0,duck:!!dab,until:dab?.at,wiping:A.dabs.some(d=>d.from===me),note:w.noteUntil>s.t?w.note:''})
      }
    }
    const open=a.out?.guilty!=null
    const veil=p=>open?p:{...p,score:null}
    const own=p=>{const gain=(w?.gain||0)+(w?.paid?0:(w?.ate||0)*PAY.dish);return gain?{...p,score:p.score+gain}:p}
    if(a.step!=='dark')state.players=s.players.map(p=>p===me?own(p):veil(p))
    else{
      // Strangers in the dark are sent as a sorted, nameless list of eyes. Only bodies
      // within arm's reach or beside a burning rocket keep their name.
      const seen=q=>me&&flat(me,q)<NEAR||s.shots.some(b=>flat(b,q)<GLOW)
      const eyes=[];a.seen=[]
      state.players=s.players.map(q=>{
        if(q===me)return own(q)
        if(seen(q)){a.seen.push(q.id);return veil({...q,score:A.frozen[q.id].score})}
        eyes.push([Math.round(q.x*10)/10,Math.round(q.z*10)/10,Math.round(q.y*10)/10]);return veil(A.frozen[q.id])
      })
      a.eyes=eyes.sort((m,n)=>m[0]-n[0]||m[1]-n[1])
      state.shots=s.shots.map(b=>b.owner===id?b:{...b,owner:null})
    }
    state.events=s.events.map(e=>{
      if(e._.dark){
        const {pid,by,...rest}=e
        if(pid===id&&id!=null)rest.pid=pid
        if(by===id&&id!=null)rest.by=by
        return rest
      }
      if(a.step==='vote'&&e.by!=null&&e.by!==id){const {by,...rest}=e;return rest}
      return e
    })
    return state
  }
}
