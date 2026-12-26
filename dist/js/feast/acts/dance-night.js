// Both sides use the same three serving areas. A witness sees a group at
// lights-on, never a stream of identities, a plate animation or a sound at a seat.
import {flat,shuffled} from '../core.js'

export const TABLE={x:0,z:-5.6,w:11.7,d:1.6,h:.95}
// Three adjacent rectangles include the entire walkable edge of the table.
// Their shared boundaries are deterministic even when standing on a seam.
export const SEAT={halfWidth:2,halfDepth:1.5,z:TABLE.z+TABLE.d/2+1.5}
export const SEATS=['左席','中席','右席'].map((name,i)=>({name,x:(i-1)*2*SEAT.halfWidth,z:SEAT.z}))
export const SIGHT=3.45,NEAR=2.5,DUCK=.55
export const CHECK=.6,BITE=.8,SECOND_BITE=1.4
export const PAY={perfect:2,good:1,combo:1,packet:1,watch:3,dish:3,vote:12,caught:3,escape:7,framed:3,safe:6}
export const FULL='1'.repeat(18)
// A poll and its runoff can both accept the same two names. Use a small
// public identifier, independent of the clocks rounded in room snapshots.
export const dancePoll=s=>s?.actId==='dance'&&s.phase==='play'&&s.act?.step==='vote'?
  2*s.act.loop+Number(!!s.act.runoff):0
const secret=(s,p)=>s._.act.who[p.id]
export const seatAt=p=>p.ground&&!p.tumble&&Math.abs(p.z-SEAT.z)<=SEAT.halfDepth&&Math.abs(p.x)<=3*SEAT.halfWidth?
  p.x<-SEAT.halfWidth?0:p.x>=SEAT.halfWidth?2:1:-1
const distanceToSeat=(p,at)=>Math.hypot(Math.max(0,Math.abs(p.x-at.x)-SEAT.halfWidth),Math.max(0,Math.abs(p.z-at.z)-SEAT.halfDepth))
export const shadowVisible=(observer,q)=>flat(observer,q)<(q._.tiptoe?1.5:SIGHT)
const names=(s,set)=>s.players.filter(p=>set.has(p.id)).map(p=>p.id)

export function resetPosition(p){
  Object.assign(p,p._.home,{a:Math.PI/2,y:0,vx:0,vy:0,vz:0,tumble:0,dash:0,ground:true,inv:0,fireCd:0,dashCd:0})
  Object.assign(p._,{buffer:0,dashBuffer:0,coyote:.1,step:null,was:null,held:null,dab:false,tiptoe:0})
}

export function blackout(s,api){
  const A=s._.act,a=s.act
  a.moves=[];a.dish=FULL;a.night++
  A.frozen={};A.incidents=[];A.dabs=[];A.stains=[]
  // The stage goes black between formations. The starting order of the
  // shadows is independent of the dancers and of the previous night.
  const order=shuffled(s.players,api.rng),front=Math.ceil(order.length/2)
  for(const [i,p] of order.entries()){
    const w=secret(s,p)
    A.frozen[p.id]={...p}
    resetPosition(p)
    const row=i<front?front:order.length-front
    p.x=((i%front)-(row-1)/2)*1.63;p.z=i<front?-.35:1.7
    // Three good steps make the first envelope this night worth double.
    Object.assign(w,{bonus:w.res.filter(q=>q>0).length>=3,packets:0,watch:-1,zone:-1,hold:0,serving:null,note:'',noteUntil:0,
      release:!!p._.input?.fire})
    Object.assign(p._,{tiptoe:0,dab:false,step:null})
    p._.brain.dark=null
  }
  // The jars are shared. Envelopes belong to the viewer, so nobody can
  // infer a route by watching pickups disappear on the other side of the hall.
  const side=api.rng()<.5?-1:1
  api.item('jar',side*4.85,0,.65)
  if(s.players.length>=7)api.item('jar',-side*4.85,0,.65)
  api.fx('dark',{x:0,z:0})
}

function note(s,w,text,seconds=1){
  w.note=text;w.noteUntil=s.t+seconds
}

// Record distance at the instant of the FIRST bite. Everyone at the seat
// counts equally, so the cook cannot distinguish a diner from a pickpocket.
// Never break a tie at the edge or sort the published list by proximity.
function take(s,w){
  const seat=SEATS[w.zone]
  const distances=s.players.map(p=>[p.id,distanceToSeat(p,seat)])
  const sorted=distances.map(([,d])=>d).sort((a,b)=>a-b)
  const closest=n=>distances.filter(([,d])=>d<=sorted[Math.max(2,n)-1]).map(([id])=>id)
  const size=Math.min(4,s.players.length-1)
  w.serving={zone:w.zone,count:1,groups:[closest(size),closest(3),closest(2)]}
  s._.act.incidents.push(w.serving)
}

function tend(s,api,p,dt){
  const m=p._,w=secret(s,p),zone=seatAt(p)
  const quiet=m.input?.dash&&p.ground&&p.tumble<=0
  m.tiptoe=quiet?m.tiptoe+dt:0
  m.slow=quiet?.48:1
  // A raised hand held through the cut must not use up the one stakeout
  // or start a theft at the first seat the dancer walks across.
  if(!m.input?.fire)w.release=false
  if(zone!==w.zone){w.zone=zone;w.hold=0}
  if(zone<0)return
  if(!(w.packets&(1<<zone))){
    const n=PAY.packet+Number(!w.packets&&w.bonus)
    w.packets|=1<<zone;p.score+=n
    note(s,w,'红包 +'+n,.75)
  }
  const extra=w.serving,watch=w.role==='good'
  if(w.release||!m.input?.fire||w.watch>=0||extra&&(extra.count>=2||zone!==extra.zone)){w.hold=0;return}
  w.hold+=dt/(watch?CHECK:extra?SECOND_BITE:BITE)
  if(w.hold<1-1e-6)return
  w.hold=0
  if(watch){
    w.watch=zone
    note(s,w,'已查'+SEATS[zone].name)
  }else{
    if(extra)extra.count++
    else take(s,w)
    w.ate++;api.stat(p,'eaten')
    note(s,w,extra?'夹满两盘':'再夹会留印',1.3)
  }
}

// Oil adds a footprint without removing a real one. Only the victim and
// the prankster get a warning. Nobody sees a marked name before the reveal.
function smudges(s,api){
  const A=s._.act
  const busy=p=>A.dabs.some(d=>d.from===p||d.to===p)
  function stain(face,by){
    if(A.grease.has(face.id))return
    A.grease.set(face.id,by.id)
    A.stains.push({id:face.id,x:face.x,z:face.z})
  }
  for(const p of s.players){
    if(!p._.dab)continue
    p._.dab=false
    const w=secret(s,p)
    if(!w.oil||busy(p)||s.act.until-s.t<.6)continue
    const q=api.near(p,s.players,q=>!busy(q)&&!A.grease.has(q.id)&&shadowVisible(p,q)&&Math.abs(q.y-p.y)<1.6,NEAR)
    if(!q){note(s,w,'没抹到',.6);continue}
    w.oil=0
    const other=secret(s,q)
    if(q._.dab&&other.oil&&!A.grease.has(p.id)){
      other.oil=0;q._.dab=false
      stain(p,q);stain(q,p)
      for(const who of [w,other])note(s,who,'双方沾油')
    }else A.dabs.push({from:p,to:q,at:s.t+DUCK})
  }
  A.dabs=A.dabs.filter(({from,to,at})=>{
    const duck=to._.tiptoe>0
    if(!duck&&s.t<at)return true
    const [winner,face]=duck?[to,from]:[from,to]
    stain(face,winner)
    note(s,secret(s,winner),duck?'反抹成功！':'抹上了！')
    note(s,secret(s,face),'沾油了')
    api.stat(winner,duck?'wipeBack':'smudges')
    return false
  })
}

export function nightTick(s,api,dt){
  for(const p of s.players)tend(s,api,p,dt)
  smudges(s,api)
  // Events may outlive the blackout. Never replay a hidden jump or pickup
  // with a name and coordinates on the first lit frame.
  for(const e of s.events)e._.dark=true
}

function report(s,watch,viewer){
  const A=s._.act,cases=[]
  for(const [zone,at] of SEATS.entries()){
    const incidents=A.incidents.filter(e=>e.zone===zone)
    if(!incidents.length)continue
    const near=new Set()
    let lost=0
    for(const e of incidents){
      lost+=e.count
      // Public pages always show at least three names. A stakeout can
      // narrow a small table or a second helping further, provided that
      // ruling out the witness still leaves two possible diners.
      const checked=watch===zone
      const tight=checked&&(e.count===2||s.players.length===4)
      const group=tight&&e.groups[2].filter(id=>id!==viewer).length>=2?2:checked?1:e.count-1
      for(const id of e.groups[group])near.add(id)
    }
    for(const mark of A.stains){
      if(!A.incidents.some(e=>flat(mark,SEATS[e.zone])<flat(mark,at)))near.add(mark.id)
    }
    cases.push({zone,lost,near:names(s,near)})
  }
  return {cases,watch}
}

export function lightsOn(s,api){
  const A=s._.act
  s.items=[];s.shots=[]
  const page=report(s,-1)
  A.book.push(page)
  const plates=FULL.split('')
  for(const {zone,lost} of page.cases){
    for(let i=0;i<lost;i++)plates[zone*3+i%3+9*Math.floor(i/3)]='0'
  }
  s.act.dish=plates.join('')
  // Make the cut before transmitting any lit state. Home positions are
  // public from the dance, independent of where anyone ended the night.
  for(const p of s.players){
    const w=secret(s,p)
    w.book.push(w.watch<0?page:report(s,w.watch,p.id))
    if(page.cases.some(c=>c.zone===w.watch))p.score+=PAY.watch
    resetPosition(p)
  }
  api.fx('lit',{x:0,z:0})
}

export function nightView(state,s,me,w){
  const A=s._.act,a=state.act
  if(w){
    const dab=A.dabs.find(d=>d.to===me)
    Object.assign(a.mine,{zone:w.zone,packets:w.packets,bonus:w.bonus,watch:w.watch,bites:w.serving?.count||0,
      seat:w.serving?.zone??-1,progress:Math.round(w.hold*100)/100,...(w.release?{release:true}:{}),
      oil:s.t<=a.until-.6?w.oil:0,duck:!!dab,until:dab?.at,wiping:A.dabs.some(d=>d.from===me),note:w.noteUntil>s.t?w.note:''})
  }
  // No global radar. Nearby unnamed shadows are rounded and never keep
  // stable identities. Even point-blank contact cannot turn on a name tag.
  a.eyes=[]
  state.players=state.players.map((p,i)=>{
    if(p.id===me?.id)return p
    const q=s.players[i]
    if(me&&shadowVisible(me,q))a.eyes.push([Math.round(q.x*2)/2,Math.round(q.z*2)/2])
    return {...A.frozen[p.id],score:null}
  })
  a.eyes.sort((m,n)=>m[0]-n[0]||m[1]-n[1])
}

// Desktop captions, touch pads and the personal countdown use one rule.
export function nightAction(m={}){
  if(m.release)return '松开再按'
  if(m.role==='thief')return m.bites>=2?'已夹满':m.bites?'再夹':'夹菜'
  return m.watch>=0?'已查过':'查席'
}
export function nightHint(m={}){
  if(m.duck)return '有人抹油！按踮脚反抹'
  if(m.wiping)return '正在抹油'
  if(m.release)return nightAction(m)
  if(m.watch>=0||m.bites>=2){
    if(m.oil)return '靠近黑影抹油'
    return m.packets===7?'踮脚藏身防抹油':'去别席领红包'
  }
  if(m.bites&&m.zone!==m.seat)return '回'+SEATS[m.seat].name+'再夹一盘'
  const action=nightAction(m)
  return (m.zone<0?'到桌边按住':m.progress>0?'继续按住':'按住')+action
}
