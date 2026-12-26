// One deterministic 30 Hz clock for practice, Node rooms and browser hosts.
// Author-only facts and the bot's short-term memory never enter snapshots.
import {CAST} from '../cast.js'
import {CARDS,seatsFor} from './cards.js'
import {clamp,circle,place,shuffle,pose,fx} from './rules.js'
import {boardTurn,lastCell} from './decision-input.js'

function seatList(roster,id){
  const people=roster.map(({id,name,skin,bot,points},i)=>({id,name,skin:skin??i,bot:!!bot,points:points||0,i,score:0}))
  const n=seatsFor(id,people.length)
  while(people.length<n){
    const i=people.length,skin=CAST.findIndex((_,j)=>people.every(p=>p.skin!==j))
    let key='guest-'+i
    while(people.some(p=>p.id===key))key+='0'
    people.push({id:key,name:CAST[skin].name,skin,bot:true,helper:true,points:0,i,score:0})
  }
  return people
}
function assignGroups(s,kind){
  // Shuffle within the two groups only. This pairs people first and divides
  // the human seats as evenly as possible even when bots outnumber them.
  const list=[...shuffle(s,s.players.filter(p=>!p.bot)),...shuffle(s,s.players.filter(p=>p.bot))]
  for(const [j,p] of list.entries()){
    if(kind==='team')p.team=j%2
    if(kind==='pair'){p.pair=Math.floor(j/2);p.side=j%2}
  }
}
export function createGather(roster,settings,rng,def){
  const mode=settings.modes[0],card=CARDS[mode]
  const s={mode,phase:'intro',t:0,time:0,left:3.6,span:card.seconds/card.parts,part:1,parts:card.parts,round:1,total:1,
    players:seatList(roster,mode),field:{},events:[],scores:[0,0],goal:card.goal,progress:0,history:[],lastModeResult:[]}
  Object.defineProperty(s,'_',{value:{
    rng,def,repeat:!!settings.replay,seq:0,difficulty:settings.difficulty||'normal',
    input:s.players.map(()=>({})),brains:s.players.map(()=>({})),idle:s.players.map(()=>0),
    cooldown:s.players.map(()=>({})),secret:{}
  }})
  assignGroups(s,card.type)
  startPart(s)
  return s
}
function startPart(s){
  s.time=0;s.field={};s._.secret={};s._.skip=false
  // An uninterrupted duty (e.g. guarding the same riverbank for nine
  // waves) must not lose its helper during the first seconds of each wave.
  if(!s._.def.sameDuty)s._.idle.fill(0)
  s._.brains=s.players.map(()=>({}))
  s._.cooldown=s.players.map(()=>({}))
  for(const p of s.players){
    place(p,circle(p.i,s.players.length,5.3,3))
    p.pose='';p.anim=0;p.auto=false
    delete p.intent
  }
  s._.def.start(s)
}
export function gatherSnapshot(s,viewer){
  const v={...s}
  if(s._.def.view){
    const me=s.players.find(p=>p.id===viewer)
    v.players=s.players.map(p=>({...p}))
    v.field={...s.field}
    s._.def.view(s,me,v)
  }
  return v
}
const axis=x=>Number.isFinite(x)?clamp(x,-1,1):0
function command(s,p,raw,dt){
  const {def,input,idle,brains,cooldown}=s._,i=p.i
  const prior=input[i]
  // A late packet cannot start a new action, but a key already held
  // through the reveal must stay held until the client releases it.
  if(raw?.deal>0&&raw.deal!==(boardTurn(s)||s.part))raw={fire:prior.J&&raw.fire,dash:prior.K&&raw.dash}
  const active=!!(raw?.fire||raw?.dash||raw?.ops?.length||Math.hypot(axis(raw?.x),axis(raw?.y))>.08)
  idle[i]=active?0:idle[i]+dt
  const auto=p.bot||idle[i]>=3-1e-6&&!!def.critical?.(s,p)
  if(p.auto!==auto){
    brains[i]={};cooldown[i]={}
    // Returning a job must not release a half-charged shot for its owner.
    prior.J=prior.K=false;prior.hj=prior.hk=0
  }
  p.auto=auto
  let value=raw||{}
  delete p.intent
  if(auto){
    const v=gatherSnapshot(s,p.id)
    const a=def.bot(v,v.players[i],brains[i])||{}
    const state=cooldown[i]
    const goal=a.goal
    if(goal&&Number.isFinite(goal.x+goal.z))p.intent=[+goal.x.toFixed(1),+goal.z.toFixed(1),a.dash?2:a.fire?1:0]
    // Show an intention before pressing. Never delay the release of a charge.
    const delay=s._.difficulty==='easy'?.37:s._.difficulty==='hard'?.15:.25
    const key=(name,want,held)=>{
      if(!want||held&&!a.hold){state[name]=0;return false}
      state[name]=(state[name]||0)+dt
      return !!held||state[name]>=delay-1e-6
    }
    value={...a,fire:key('j',a.fire,prior.J),dash:key('k',a.dash,prior.K)}
    // Helpers walk at a matchable pace. A human holding the other end of
    // a table, or racing a defender, can still lead rather than chase.
    const pace=def.pace??1
    if(pace!==1){
      const k=Math.min(1,pace/(Math.hypot(a.x||0,a.y||0)||1))
      value.x=(a.x||0)*k;value.y=(a.y||0)*k
    }
  }
  let x=axis(value.x),z=axis(value.y),len=Math.hypot(x,z)
  if(len>1){x/=len;z/=len}
  const J=!!value.fire,K=!!value.dash
  const cmd={x,z,move:len>.08,J,K,j:J&&!prior.J,k:K&&!prior.K,upJ:!!prior.J&&!J,upK:!!prior.K&&!K,
    hj:J?(prior.hj||0)+dt:0,hk:K?(prior.hk||0)+dt:0}
  if(!cmd.move)cmd.x=cmd.z=0
  if(value.ops?.length){
    const cell=lastCell(s.mode,value.ops)
    if(cell!=null)cmd.cell=cell
    def.input?.(s,cmd,value.ops,dt)
  }
  input[i]=cmd
  return cmd
}
function finish(s){
  const {def}=s._,kind=CARDS[s.mode].type
  s.phase='recap';s.left=3.6
  const verdict=kind==='team'?Math.sign(s.scores[0]-s.scores[1])||def.tiebreak?.(s)||0:0
  const passed=s.progress>=s.goal
  if(kind==='team')s.winner=verdict===0?-1:verdict>0?0:1
  s.lastModeResult=s.players.map(p=>{
    const result=kind==='team'?verdict*(p.team===0?1:-1):kind==='pair'?def.pass(s,p)?1:-1:passed?1:-1
    const gain=result>0?10:result<0?4:7
    p.score=kind==='team'?s.scores[p.team]:kind==='pair'?def.score(s,p):s.progress
    p.points+=gain;p.verdict=result
    pose(p,result>0?'cheer':result===0?'clap':'sad',4)
    return {id:p.id,gain,score:p.score,rank:1,result}
  })
  for(const row of s.lastModeResult)row.rank=1+s.lastModeResult.filter(q=>q.gain>row.gain).length
}
export function stepGather(s,inputs,dt){
  if(s.phase==='result')return
  if(s.phase==='intro'){
    s.left=Math.max(0,s.left-dt)
    if(s.left<1e-6){s.phase='play';s.left=CARDS[s.mode].seconds}
    return
  }
  if(s.phase==='recap'){
    s.left=Math.max(0,s.left-dt)
    if(s.left<1e-6)s.phase='result'
    return
  }
  const {def}=s._
  const keys=s.players.map(p=>command(s,p,inputs[p.id],dt))
  const prev=s.players.map(p=>{
    if(p.anim>0){p.anim=Math.max(0,p.anim-dt);if(p.anim===0)p.pose=''}
    return [p.x,p.z]
  })
  def.tick(s,keys,dt)
  for(const p of s.players){
    const [x,z]=prev[p.i]
    p.vx=clamp((p.x-x)/dt,-14,14);p.vz=clamp((p.z-z)/dt,-14,14)
  }
  s.t+=dt;s.time+=dt;s.left=Math.max(0,s.left-dt)
  if(s.time+1e-6<s.span&&!s._.skip)return
  if(def.extend?.(s)&&s.time<s.span+5-1e-6)return
  const result=def.end?.(s)
  if(typeof result==='boolean'){
    s.history.push(+result)
    if(result)s.progress++
    fx(s,result?'pass':'miss',{x:0,z:0},s.part)
  }
  if(s.part===s.parts){finish(s);return}
  s.part++
  s.left=(s.parts-s.part+1)*s.span
  startPart(s)
}
