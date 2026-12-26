// Two songs, two blackouts per song. All players dance the same steps.
// Only private snapshots contain a role, a stakeout or an unsealed vote.
import {clamp,flat,shuffled,spawn,unit} from '../core.js'
import {combine} from '../cards.js'
import {CAST} from '../../cast.js'
import {TABLE,SEATS,PAY,FULL,resetPosition,blackout,nightTick,lightsOn,nightView,shadowVisible,nightHint,dancePoll} from './dance-night.js'
export {TABLE,PAY}

const verse=(bpm,ready,dance,dark,fly)=>({bpm,script:[
  ['ready',ready],['dance',dance],['dark',dark],['lit',5],
  ['ready',3],['dance',dance],['dark',dark],['lit',5],
  ['vote',16],['tally',3],['load',2],['fly',fly],['cheer',3]
]})
export const SONG=[verse(118,4,8,12,6),verse(132,6,10,13,7)]
export const TILE=1.25
export const DIR={L:[-1,0],R:[1,0],U:[0,-1],D:[0,1]}
export const MOVES={J:'跳',S:'鞠躬',F:'举手',L:'左',R:'右',U:'后',D:'前'}
const PHRASES=['LR','RL','UD','DU','JJ','FF','SS','JS','FJ','SF','LF','RJ','DS','UF']
export const CANNON={x:7.5,y:2.7,z:-2.4}
const LAND={x:0,z:2.4}
const EDGE=TABLE.z+TABLE.d/2,DISHES=18
const ROWS=[[],[1],[2],[2,1],[1,2,1],[3,2],[3,2,1],[2,3,2],[3,2,3],[2,3,4],[3,4,3]]
export const WINDOW=.2
export const PERFECT=.085
export const VOTE={dot:.48,reach:2.7}
export const voteReach=(p,v,dx,dz)=>v.tumble<=0&&(v.x-p.x)*dx+(v.z-p.z)*dz>flat(v,p)*VOTE.dot
export function voteAssist(players,p,angle){
  let distance=VOTE.reach,target
  for(const v of players){
    if(p.id===v.id||!voteReach(p,v,Math.cos(angle),Math.sin(angle)))continue
    const d=flat(p,v)
    if(d<distance){target=v;distance=d}
  }
  return target
}
const STILL=new Set(['ready','dance','lit','tally','cheer'])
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
  const spots=shuffled(formation(n),api.rng),thieves=shuffled(s.players.map(p=>p.id),api.rng).slice(0,n>=7?2:1)
  A.who={};A.book=[];A.grease=new Map()
  Object.assign(s.act,{night:0,runoff:null,thiefCount:thieves.length,dish:FULL,out:null,moves:[]})
  s.players.forEach((p,i)=>{
    const thief=thieves.includes(p.id)
    A.who[p.id]={role:thief?'thief':'good',mates:thief?thieves.filter(id=>id!==p.id):[],
      oil:0,ate:0,streak:0,res:[],vote:null,book:[]}
    p._.home=spots[i];p._.brain={}
    resetPosition(p)
    s.act.d[p.id]=[spots[i].x,spots[i].z,'',0]
  })
}

function choreograph(s,api,at,beats){
  let tune=''
  while(tune.length<beats/2){
    const next=api.pick(PHRASES)
    if(tune.slice(-2)!==next&&tune.at(-1)!==next[0])tune+=next
  }
  s.act.moves=Array.from({length:beats/2},(_,i)=>[at+2*i*spb(s),tune[i]])
  for(const p of s.players){
    const w=secret(s,p)
    w.res=[];w.judge='';p._.i=0;p._.brain.plan=null
  }
}

function enter(s,api){
  const A=s._.act,[step,beats]=A.script[A.i],a=s.act
  a.step=step;a.from=A.at;a.until=A.at+beats*spb(s)
  for(const p of s.players)p._.slow=STILL.has(step)?0:1
  if(step==='ready'&&!a.moves.length)choreograph(s,api,a.until,A.script[A.i+1][1])
  if(step==='dark')blackout(s,api)
  if(step==='lit'){
    lightsOn(s,api)
    if(A.script[A.i+1][0]==='ready')choreograph(s,api,a.until+A.script[A.i+1][1]*spb(s),A.script[A.i+2][1])
  }
  if(step==='vote'){
    for(const p of s.players){p.inv=0;p.dashCd=0;p._.votedDuringDash=false}
    api.fx('vote',{x:0,z:0})
  }
  if(step==='tally')s.act.out=count(s)
  if(step==='load'){const p=s.players.find(q=>q.id===a.out.id);A.grab={x:p.x,y:p.y,z:p.z}}
  if(step==='fly'){api.fx('cannon',{x:CANNON.x,y:CANNON.y,z:CANNON.z},{pid:a.out.id});A.told=A.landed=false}
  if(step==='cheer'&&!a.out.id){
    a.until=A.at+7*spb(s)
    truth(s,api)
  }
  // A clean table skips voting. Tied or empty ballots skip the cannon.
  // Keep the match clock in sync with the remaining music in each case.
  if(s.phase==='play'){
    const duration=(song,i=0)=>song.script.slice(i).reduce((t,[,n])=>t+n*60/song.bpm,0)
    s.left=a.until-s.t+duration(SONG[A.loop],A.i+1)+(A.loop===0?duration(SONG[1]):0)
  }
}
function advance(s,api){
  const A=s._.act
  A.at=s.act.until;A.i++
  if(A.i>=A.script.length){
    A.loop++
    if(A.loop>=SONG.length){s.left=0;return}
    A.i=0;A.script=SONG[A.loop].script
    s.act.loop=A.loop+1;s.act.beat={bpm:SONG[A.loop].bpm,at:A.at}
    deal(s,api)
  }
  if(A.script[A.i][0]==='vote'&&!A.book.some(page=>page.cases.length)){
    s.act.out={id:null,v:{},safe:true}
    A.i=A.script.length-1
  }else if(A.script[A.i][0]==='load'&&!s.act.out.id)A.i=A.script.length-1
  enter(s,api)
}
function count(s){
  const votes={},tally={}
  for(const p of s.players){
    const v=secret(s,p).vote
    if(v){votes[p.id]=v;tally[v]=(tally[v]||0)+1}
  }
  const most=Math.max(0,...Object.values(tally))
  const top=s.players.filter(p=>tally[p.id]===most)
  return {id:top.length===1?top[0].id:null,v:votes,tie:top.length>1,top:top.map(p=>p.id)}
}
function runoff(s,api){
  if(s.act.runoff)return false
  const ballot=count(s)
  if(!ballot.tie)return false
  const a=s.act
  a.runoff=ballot.top;a.from=a.until
  const extra=8*spb(s)
  a.until+=extra;s.left+=extra
  for(const p of s.players){
    const w=secret(s,p)
    w.firstVote=w.vote
    if(!a.runoff.includes(w.vote))w.vote=null
    p._.brain.when=null;p._.brain.cast=false
    p.dash=p.dashCd=p.tumble=0
    p._.dashBuffer=0
  }
  api.fx('vote',LAND)
  return true
}
function truth(s,api){
  const out=s.act.out,A=s._.act
  const ids=s.players.filter(p=>secret(s,p).ate>0).map(p=>p.id)
  out.guilty=ids.includes(out.id);out.thieves=ids
  const diners=s.players.filter(p=>ids.includes(p.id)).map(p=>p.name+' '+A.who[p.id].ate+' 盘')
  const result=out.guilty?'全桌抓到了':out.id?'全桌投错了':out.tie?'平票':'无人投票'
  A.recap.push(out.safe?'一盘没少，守住了':diners.join('、')+' · '+result)
  A.guesses??=new Map()
  out.smears=Object.fromEntries(A.grease)
  out.ate=Object.fromEntries(ids.map(id=>[id,A.who[id].ate]))
  for(const p of s.players){
    const w=secret(s,p)
    let n=0,why=''
    // The final notebook belongs to its owner. Keep it out of the
    // public act and never include the ballots of other players.
    if(!A.guesses.has(p.id))A.guesses.set(p.id,[])
    const target=w.vote&&s.players.find(q=>q.id===w.vote)
    A.guesses.get(p.id).push(out.safe?'':w.role==='thief'?
      w.ate?out.id===p.id?'你被抓了':'你躲过了':'你没动筷':
      target?'你投了'+target.name+(ids.includes(w.vote)?' ✓':' ×'):w.firstVote?'未复投':'未投票')
    if(p.id===out.id){
      api.stat(p,'launched')
      if(!out.guilty){n+=PAY.framed;why='冤枉费'}
    }
    if(w.role==='thief'){
      // The empty-handed cannot earn an escape bonus by doing nothing.
      if(w.ate&&p.id!==out.id){
        n+=w.ate*PAY.dish
        if(!out.guilty){n+=PAY.escape;why='逍遥法外';api.stat(p,'escaped')}
      }
    }else{
      if(out.safe){n+=PAY.safe;why='守住了'}
      if(ids.includes(w.vote)){n+=PAY.vote;why='火眼金睛';api.stat(p,'solved')}
      if(out.guilty)n+=PAY.caught
    }
    const smear=[...A.grease].find(([,by])=>by===p.id)
    if(smear&&ids.length&&(w.ate||ids.includes(smear[0]))){n+=2;why+=(why?' · ':'')+(w.ate?'抹油嫁祸':'抹中小偷')}
    api.score(p,n,why)
  }
  api.fx('truth',s.players.find(p=>p.id===out.id)||LAND,{pid:out.id})
}

// One press counts for one call: whoever mashes every button dances everything wrong.
function perform(s,p,code){
  const m=p._,w=secret(s,p),told=s.act.moves,d=s.act.d[p.id]
  d[2]=code;d[3]=s.t
  if(DIR[code])m.step={x:DIR[code][0]*TILE,z:DIR[code][1]*TILE,until:s.t+Math.min(.4,spb(s)*.82)}
  const call=told[m.i];if(!call)return
  const late=s.t-m.lag-call[0]
  if(late<-WINDOW||late>WINDOW)return
  const correct=code===call[1],q=Math.abs(late)<=PERFECT?2:1
  if(correct)m.lag=clamp(m.lag+late*.2,-.03,p.bot?.03:.24)
  w.judge=correct?q===2?'完美':late<0?'稍早':'稍晚':'动作错了'
  mark(s,p,correct?q:0)
}
function mark(s,p,q){
  const w=secret(s,p)
  w.streak=q?w.streak+1:0
  if(q)p.score+=(q===2?PAY.perfect:PAY.good)+(w.streak%4===0?PAY.combo:0)
  w.res[p._.i++]=q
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
  const call=s.act.moves[m.i]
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
    if(call&&s.t-p._.lag>call[0]+WINDOW){secret(s,p).judge='漏拍了';mark(s,p,0)}
    p.dashCd=Math.max(p.dashCd,.035)
    glide(s,p)
  }
  for(const p of s.players)if(p._.step)for(const q of s.players){
    if(p===q||flat(p,q)>.98*(p.size+q.size)/2||s.t<(p._.bump||0))continue
    p._.bump=q._.bump=s.t+.6;api.fx('bump',{x:(p.x+q.x)/2,y:1.2,z:(p.z+q.z)/2})
  }
}

function accuse(s,a,v){
  if(s.act.step!=='vote'||!a||!v||a===v||s.act.runoff&&!s.act.runoff.includes(v.id))return
  secret(s,a).vote=v.id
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
  if(k>=.42&&!A.told){A.told=true;truth(s,api)}
}

const SKILL={easy:[.6,.18,.07,1.8],normal:[.76,.12,.055,1.05],hard:[.88,.06,.04,.5]}
function botDance(s,api,p){
  const b=p._.brain,told=s.act.moves,i=p._.i,call=told[i],[right,wrong,jitter]=SKILL[s.difficulty]
  if(!call)return {}
  if(b.plan?.i!==i||b.plan.t!==call[0]){
    const r=api.rng(),code=r<right?call[1]:r<right+wrong?api.pick(['J','S','F','L','R']):''
    b.plan={i,t:call[0],code,at:call[0]+(api.rng()+api.rng()-1)*jitter*2}
  }
  const {code,at}=b.plan
  if(!code||s.t<at||s.t>at+.12)return {}
  return DIR[code]?{x:DIR[code][0],y:DIR[code][1]}:{jump:code==='J',dash:code==='S',fire:code==='F'}
}

// All bots approach a serving area before collecting the other envelopes.
// No bot knows another diner's role or station. A pair only know their own ally.
function botDark(s,api,p){
  const b=p._.brain,w=secret(s,p),left=s.act.until-s.t
  const plan=b.dark??={at:s.t+.12+api.rng()*.6,order:shuffled([0,1,2],api.rng),greedy:api.rng()<.47,oil:api.rng()<.25}
  if(s.t<plan.at)return {}
  if(s._.act.dabs.some(d=>d.to===p&&d.at-s.t<.25)&&api.rng()<.1)return {dash:true}
  if(w.oil&&left>.7&&p.ground&&api.near(p,s.players,q=>shadowVisible(p,q),2.15)&&api.rng()<.06)return {jump:true}
  if(plan.oil&&!w.oil&&s.t<s.act.from+1.5){
    const jar=api.near(p,s.items,()=>true,5)
    if(jar)return api.steer(p,jar)
  }
  const duty=w.role==='good'?w.watch<0:!w.serving||plan.greedy&&w.serving.count<2
  if(duty){
    const zone=w.serving?.zone??plan.order[0]
    return w.zone===zone?{fire:true}:api.steer(p,SEATS[zone])
  }
  const next=plan.order.find(i=>!(w.packets&(1<<i)))
  if(next!=null)return api.steer(p,SEATS[next])
  if(plan.oil&&!w.oil&&left>1){
    const jar=api.near(p,s.items,()=>true,7)
    if(jar)return api.steer(p,jar)
  }
  const target=w.oil&&api.near(p,s.players,q=>shadowVisible(p,q),4)
  return api.steer(p,target||p._.home)
}

function botVote(s,api,p){
  const b=p._.brain,w=secret(s,p)
  b.when??=s.t+(s.act.runoff ? .5+api.rng()*1.6 : 1.2+api.rng()*4.6)
  if(b.cast||s.t<b.when)return {}
  b.cast=true
  // Compare the two records available to this viewer. There is no
  // privileged read of who took a dish, who stood where, or how others voted.
  let best=-1,accuse=-1
  s.players.forEach((q,i)=>{
    if(p===q||w.mates.includes(q.id)||s.act.runoff&&!s.act.runoff.includes(q.id))return
    let weight=api.rng()*SKILL[s.difficulty][3]
    for(const page of w.book){
      const matches=page.cases.filter(c=>c.near.includes(q.id))
      if(matches.length)weight+=Math.max(...matches.map(c=>1+(c.zone===page.watch ? .3 : 0)+(c.lost>1?.15:0)))
    }
    if(weight>best){best=weight;accuse=i}
  })
  return {accuse}
}

export default {
  id:'dance',name:'谁偷吃了',line:'亮灯跟拍，摸黑到桌边领红包。按住查席或夹菜，对照两晚脚印点名投票。',seconds:90,
  level(rng,count){
    return {w:12.5,d:13,floor:0,solids:[{...TABLE,y:0,kind:'table'}],spawns:formation(clamp(count,1,10)),dishes:dishes(),tile:TILE}
  },
  start(s,api){
    s.private=true
    s.act={loop:1,step:'ready',from:0,until:0,beat:{bpm:SONG[0].bpm,at:0},moves:[],d:{}}
    s._.act={loop:0,i:0,at:0,script:SONG[0].script,recap:[]}
    for(const p of s.players){p.a=Math.PI/2;p._.lag=p.bot?0:.05}
    fillTable(s);deal(s,api);enter(s,api)
  },
  tick(s,api,dt){
    const a=s.act
    if(a.step==='ready'||a.step==='dance')dance(s,api)
    if(a.step==='dark')nightTick(s,api,dt)
    if(a.step==='vote'){
      for(const p of s.players){
        p.inv=0
        const {accuse:i,poll}=p._.input||{}
        if(poll>0&&poll!==dancePoll(s))continue
        if(Number.isInteger(i)&&i>=0&&i<s.players.length)accuse(s,p,s.players[i])
      }
    }
    if(a.step==='load'||a.step==='fly')ride(s,api)
    if(s.t>=a.until-1e-6){
      if(a.step==='vote'&&runoff(s,api))return
      advance(s,api)
    }
  },
  end(s){
    s.act.moves=[];s.act.recap=s._.act.recap
    if(s._.act.seats)s.players=s.players.filter(p=>s._.act.seats.includes(p.id))
  },
  onHit(s,api,a,v,kind){
    const {step}=s.act
    if(step==='vote'){
      // One dash can touch several people in a packed square. Only the
      // first contact chooses a name. A new dash can still revise the vote.
      if(a&&kind==='slam'){
        if(a._.votedDuringDash||s.act.runoff&&!s.act.runoff.includes(v.id))return false
        a._.votedDuringDash=true;accuse(s,a,v)
      }
      return
    }
    return false
  },
  prepare(s,api,p,k){
    if(s.act.step==='dark'&&k.jump&&!p._.jump)p._.dab=true
    if(!p.dash)p._.votedDuringDash=false
    if(s.act.step==='vote'&&p.dash>0&&!p._.votedDuringDash){
      const q=api.near(p,s.players,v=>(!s.act.runoff||s.act.runoff.includes(v.id))&&voteReach(p,v,p._.dx,p._.dz),VOTE.reach)
      if(q){
        const [x,z]=unit(q.x-p.x,q.z-p.z),n=Math.hypot(p._.dx*.62+x*.38,p._.dz*.62+z*.38)||1
        p._.dx=(p._.dx*.62+x*.38)/n;p._.dz=(p._.dz*.62+z*.38)/n
      }
    }
  },
  canDash(s){return s.act.step==='vote'},
  canJump(s,p){return s.act.step!=='dark'||!secret(s,p).oil||s.act.until-s.t<.6},
  onFire(s,api,p){
    if(['load','fly','cheer','tally','vote'].includes(s.act.step))api.fx('cheer',{x:p.x,y:p.y+2,z:p.z},{pid:p.id})
    return true
  },
  canPick(s,p,o){return o.kind==='jar'&&s.act.step==='dark'&&!secret(s,p).oil&&s.act.until-s.t>=.6},
  onPick(s,api,p){
    const w=secret(s,p)
    w.oil=1;w.note='油罐 +1';w.noteUntil=s.t+1
    return true
  },
  bot(s,api,p){
    const {step}=s.act
    if(step==='ready'||step==='dance')return botDance(s,api,p)
    if(step==='dark')return botDark(s,api,p)
    if(step==='vote')return botVote(s,api,p)
    if(step==='lit'||step==='tally'||p.id===s.act.out?.id)return {}
    return {fire:api.rng()<.03,jump:api.rng()<.05}
  },
  hint(s,p){
    const a=s.act,w=a.mine||{}
    switch(a.step){
      case 'ready':return a.loop===2&&Math.abs(a.from-a.beat.at)<.05?'重新发牌，看清身份':'口令进白框时按键'
      case 'dance':return '跟对三拍，首个红包翻倍'
      case 'dark':return w.duck?nightHint(w):w.note||nightHint(w)
      case 'lit':return '近席脚印可能混入油印'
      case 'vote':return w.vote?'已投票，点名字改票':'对比两晚脚印，点名投票'
      case 'tally':return a.out?.id?'开票了':'无人出局'
      case 'load':return '塞进大炮'
      case 'fly':return a.out?.guilty==null?'到底偷没偷':'真相大白'
      default:return a.out?.safe?'菜齐了，守住了':'真相大白'
    }
  },
  view(state,id,s){
    const A=s._.act,w=A.who[id],me=s.players.find(p=>p.id===id),a=state.act={...s.act}
    a.book=w?.book||A.book
    if(w)a.mine={lag:me._.lag,role:w.role,mates:w.mates,ate:w.ate,streak:w.streak,res:w.res.join(''),judge:w.judge,vote:w.vote,firstVote:w.firstVote}
    const open=a.out?.guilty!=null
    state.players=s.players.map(p=>open?p:p===me?{...p,score:p.score+w.ate*PAY.dish}:{...p,score:null})
    if(a.step==='dark')nightView(state,s,me,w)
    state.events=s.events.filter(e=>!e._.dark||e.type==='dark'||me&&e.pid===id).map(e=>{
      if(a.step==='vote'&&e.by!=null&&e.by!==id){const {by,...rest}=e;return rest}
      return e
    })
    return state
  }
}
