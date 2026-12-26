// Match director: draft → intro → play → tally for each act, then the banquet.
import {collide,hidden,makeApi,random,shuffled,spawn,updateBody,updateItems,updateShots} from './core.js'
import {combine,offer} from './cards.js'
import market from './acts/market.js'
import dumpling from './acts/dumpling.js'
import rush from './acts/rush.js'
import dance from './acts/dance.js'
import nian,{beastPay} from './acts/nian.js'

export const ACTS=[market,dumpling,rush,dance,nian]
export const FEAST={name:'开席！',desc:'全村就一张主桌。抢年货、带饺子兵、赶春运、抓偷吃鬼、斗年兽，按总分入席。最后一幕算两份。快席三幕，整席五幕，前面几幕会换顺序。'}
const TIMES={draft:11,intro:5,tally:6.5}
const DEFAULT={x:0,y:0,z:0,a:0}
const FINALE='nian'

function behind(s,p){
  const ahead=s.players.filter(q=>q.points>p.points).length
  return s.round===0?.35:ahead/Math.max(1,s.players.length-1)
}
function trailing(s,p){
  return s.round>0&&p.points===Math.min(...s.players.map(q=>q.points))
}
function lastAct(s){return s.total>1&&s.round===s.total}
function placeGain(rank,n){return Math.round(10-7*(rank-1)/Math.max(1,n-1))}
function beastGain(s){return beastPay(s)}
export function tableActs(settings={},rng=Math.random){
  if(Array.isArray(settings.acts)){
    const wanted=ACTS.filter(a=>settings.acts.includes(a.id))
    if(wanted.length)return wanted
  }
  const open=ACTS.filter(a=>a.id!==FINALE),finale=ACTS.find(a=>a.id===FINALE)
  const pool=settings.length==='quick'?shuffled(open,rng).slice(0,2):open
  return [...shuffled(pool,rng),finale]
}
function beginDraft(s){
  s.phase='draft';s.t=0;s.left=TIMES.draft;s.deal++
  s.items=[];s.shots=[];s.events=[];s.act={};s.private=false
  const next=s._.acts[s.round];s.next=next.id
  for(const p of s.players){
    p.offers=offer(p.cards,s._.api.rng,behind(s,p),s.next,trailing(s,p)?4:3);p.choice=-1;p.stack=[];p.score=0
    p._.pickAt=.6+s._.api.rng()*2.4
  }
}
function beginAct(s){
  const def=s._.def=s._.acts[s.round],{api}=s._
  s.round++;s.stage=s.round;s.mode='feast';s.actId=def.id
  s._.level=def.level(api.rng,s.players.length)
  s.level=s._.level;s.levelId++
  s._.act={};s.act={};s.items=[];s.shots=[];s.events=[];s.private=false
  const spots=shuffled(s._.level.spawns?.length?s._.level.spawns:[DEFAULT],api.rng)
  s.players=s.players.map((old,i)=>{
    const p=spawn(old,spots[i%spots.length],combine(old.cards));p.lastPick=old.lastPick||[]
    return p
  })
  s.phase='intro';s.t=0;s.left=TIMES.intro
  def.start(s,api)
}
function finishAct(s){
  const {api,def}=s._
  def.end?.(s,api)
  const order=[...s.players].sort((a,b)=>b.score-a.score)
  const times=lastAct(s)?2:1
  const beast=def.id==='nian'?s.players.find(p=>p.id===s.act.beast):null
  const folk=beast?order.filter(p=>p!==beast):order
  s.lastModeResult=order.map(p=>{
    const rank=order.findIndex(q=>q.score===p.score)+1
    let gain
    if(beast&&p===beast)gain=beastGain(s)
    else{
      const place=folk.findIndex(q=>q.score===p.score)+1
      gain=placeGain(place,folk.length)
    }
    gain*=times
    p.points+=gain
    if(rank===1)api.stat(p,'crowns')
    return {id:p.id,score:p.score,rank,gain}
  })
  s.finishedMode=def.id;s.private=false;s.shots=[]
  s.phase='tally';s.t=0;s.left=TIMES.tally
}
// Six phrases to shout during an act. They ride on the two draft fields, which mean
// nothing while an act is running, so talking adds no new message to the network.
function shout(s,api,p,k){
  if(!(k?.choice>=0)||s.t<(p._.hush||0))return
  p._.hush=s.t+1.6;api.fx('emote',p,{pid:p.id,n:k.choice+(k.reroll>=0?3:0)})
}
// Every title quotes that player's own number.
// Rare feats come first, because each player keeps only the first title won.
const TITLES=[
  ['launched',n=>'人间大炮·被轰上天'+n+'次'],['escaped',n=>'影帝·偷吃还溜了'+n+'次'],
  ['strikes',n=>'冰壶国手·拿人砸人'+n+'次'],['roasted',n=>'烤全羊·屁股着火'+n+'次'],
  ['pigs',n=>'抢猪冠军·扛走活猪'+n+'头'],['goals',n=>'汤圆射手·进了'+n+'个'],
  ['chopped',n=>'筷子夹过的菜·飞了'+n+'回'],['scalded',n=>'涮羊肉·下锅'+n+'次'],
  ['eaten',n=>'嘴角有油·偷吃'+n+'口'],['solved',n=>'村口柯南·猜中'+n+'次'],
  ['frozen',n=>'冰棍本棍·冻住'+n+'次'],['late',n=>'末班车没赶上·丢了'+n+'件'],
  ['delivered',n=>'春节快递员·送到'+n+'件'],['flung',n=>'饺子投掷手·扇飞'+n+'个'],
  ['falls',n=>'自由落体爱好者·掉下去'+n+'次'],['spilled',n=>'散财童子·撒了'+n+'件年货'],
  ['bonks',n=>'撞墙艺术家·撞了'+n+'回'],['slams',n=>'全村最强屁股·撞飞'+n+'人'],
  ['bullied',n=>'人形沙包·挨了'+n+'下'],['shots',n=>'行李投手·命中'+n+'发'],
  ['picked',n=>'仓鼠转世·捡了'+n+'件'],['crowns',n=>'别人家的孩子·赢了'+n+'幕'],
  ['dashes',n=>'停不下来·冲了'+n+'次']
]
function finish(s){
  const free=new Set(s.players)
  for(const [key,text] of TITLES){
    let best=null
    for(const p of free)if((p._.stats[key]||0)>(best?._.stats[key]||0))best=p
    if(best){best.title=text(best._.stats[key]);free.delete(best)}
  }
  for(const p of free)p.title='低调干饭人·总共'+p.points+'分'
  s.phase='result';s.t=0;s.left=0
}

export function createFeast(roster,settings={}){
  if(!Array.isArray(roster)||!roster.length||roster.length>10)throw new RangeError('每局支持 1 到 10 位玩家')
  const rng=random(settings.seed??Math.random()*4294967296)
  const acts=tableActs(settings,rng)
  const s={mode:'feast',phase:'draft',round:0,stage:0,total:acts.length,acts:acts.map(a=>a.id),length:settings.length==='quick'?'quick':'full',deal:0,levelId:0,
    difficulty:['easy','normal','hard'].includes(settings.difficulty)?settings.difficulty:'normal',
    t:0,left:0,players:[],items:[],shots:[],events:[],act:{},private:false,lastModeResult:[]}
  hidden(s,{acts,seq:0,def:acts[0],level:{w:20,d:20,solids:[],floor:0},act:{}})
  if(settings.nianPractice==='villager'&&acts.length===1&&acts[0].id==='nian'&&roster.filter(p=>!p.bot).length===1)
    s._.villagerPractice=true
  s._.api=makeApi(s,rng,()=>s._.def)
  s.players=roster.map(q=>spawn({...q,cards:[],points:0},DEFAULT,combine([])))
  beginDraft(s)
  return s
}
function draft(s,inputs){
  for(const p of s.players){
    if(p.choice>=0)continue
    const c=inputs[p.id]?.choice
    if(p.bot){if(s.t>=p._.pickAt)p.choice=Math.floor(s._.api.rng()*p.offers.length)}
    else if(Number.isInteger(c)&&c>=0&&c<p.offers.length)p.choice=c
  }
  if(s.left>1e-6&&(s.t<1.4||s.players.some(p=>p.choice<0)))return
  for(const p of s.players){
    const id=p.offers[Math.max(0,p.choice)]
    p.lastPick=id?[id]:[]
    if(id)p.cards=[...p.cards,id]
    p.offers=[];p.choice=-1
  }
  beginAct(s)
}
export function stepFeast(s,inputs={},dt=1/30){
  if(!Number.isFinite(dt)||dt<=0||s.phase==='result')return s
  const n=Math.ceil(dt*30-1e-9)||1
  for(let i=0;i<n&&s.phase!=='result';i++)tick(s,inputs,dt/n)
  return s
}
function tick(s,inputs,dt){
  const {api}=s._
  s.t+=dt;s.left=Math.max(0,s.left-dt)
  s.events=s.events.filter(e=>(e._.ttl-=dt)>0)
  if(s.phase==='draft')return draft(s,inputs)
  if(s.phase==='intro'){
    if(s.left<=1e-6){s.phase='play';s.t=0;s.left=s._.def.seconds}
    return
  }
  if(s.phase==='tally'){
    if(s.left<=1e-6){if(s.round>=s.total)finish(s);else beginDraft(s)}
    return
  }
  const def=s._.def
  for(const p of s.players){
    const k=p.bot?def.bot(s,api,p)||{}:inputs[p.id]||{}
    p._.input=k
    if(!p.bot)shout(s,api,p,k)
    updateBody(s,api,p,k,dt)
  }
  collide(s,api,dt);updateShots(s,api,dt);updateItems(s,api,dt)
  def.tick(s,api,dt,inputs)
  if(s.left<=1e-6)finishAct(s)
}
// Late or resumed clients need the layout during the intro and every two seconds.
export function snapshotFeast(s,viewer){
  return snapshotFor(s,viewer,s.phase==='intro'||s.t%2<.07)
}
// Practice already has the layout after the first frame of each act. Omit it
// before filtering so the market keeps events even on a network refresh tick.
export function snapshotLocalFeast(s,viewer,cachedLevelId){
  return snapshotFor(s,viewer,s.levelId!==cachedLevelId)
}
function snapshotFor(s,viewer,includeLevel){
  const state={...s}
  if(!includeLevel||s.phase==='draft'||!s.level)delete state.level
  if(s.phase==='draft')state.players=s.players.map(p=>p.id===viewer?p:{...p,offers:[],choice:p.choice<0?-1:0})
  return s._.def.view&&(s.phase==='intro'||s.phase==='play')?s._.def.view(state,viewer,s)||state:state
}
export const hintFor=(s,p)=>{
  const def=ACTS.find(a=>a.id===s.actId)
  return def?.hint(s,p)||def?.line||''
}
export const isPrivateFeast=s=>s.private||s.phase==='draft'
