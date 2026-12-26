// Authoritative playlist director, used by practice, the room server and P2P.
// A round owns its rule state. Carry only identity and points across the boundary.
import {ACTS} from './feast/index.js'
import {CARDS as GATHER_CARDS,GATHER,isGather} from './gather/cards.js'
import {mapChoice} from './fuse-map.js'

export const CLASSICS=['loot','bomb','ball','boss','zone','race','rhythm']
export const PROGRAM=[...ACTS.map(a=>a.id),...CLASSICS,'fuse','mine',...GATHER]
export const TURNS=[3,5,7,0]
export function poolFor(pool,order){
  // A fixed itinerary belongs to its host. Keep the canonical order for
  // random draws, so selecting the same set still gives the same seed.
  if(!Array.isArray(pool))return PROGRAM.slice()
  const list=order==='fixed'?[...new Set(pool)].filter(id=>PROGRAM.includes(id)):PROGRAM.filter(id=>pool.includes(id))
  return list.length?list:PROGRAM.slice()
}
export function scheduled(pool,order,turns){
  return order==='fixed'?pool.slice(0,turnsFor(pool,turns)):pool
}
export function turnsFor(pool,turns){
  const n=poolFor(pool).length
  const want=turns===0?n:TURNS.includes(turns)?turns:5
  return Math.min(n,want||n)
}
const identity=({id,name,skin,bot,points})=>({id,name,skin,bot,points:points||0})
const pick=(list,rng)=>list[Math.floor(rng()*list.length)]
const fresh=(list,avoid)=>{
  const next=list.filter(id=>!avoid?.includes(id))
  return next.length?next:list
}

export function createRelay(players,settings,rng,create){
  const pool=poolFor(settings.pool,settings.order)
  const avoid=Array.isArray(settings.avoid)?settings.avoid.filter(id=>pool.includes(id)):[]
  const s={mode:'relay',round:0,total:turnsFor(pool,settings.turns),players:players.map(p=>({...identity(p),points:0})),played:[]}
  Object.defineProperty(s,'_',{value:{pool,rng,create,settings,avoid,ballots:new Map(),records:new Map(),closing:false}})
  const opening=fresh(pool,avoid)
  // When a small playlist was exhausted, the last game is still fresh
  // in everyone's memory. It can return after the first slot.
  const first=opening.length>1&&opening===pool&&avoid.length?opening.filter(id=>id!==avoid.at(-1)):opening
  begin(s,settings.order==='fixed'?pool[0]:pick(first,rng))
  return s
}
function begin(s,id){
  const {pool,rng,create,settings}=s._
  const feast=ACTS.some(a=>a.id===id)
  pool.splice(pool.indexOf(id),1)
  const next=create(s.players.map(identity),{
    seed:Math.floor(rng()*4294967296),difficulty:settings.difficulty,course:settings.course,
    modes:[feast?'feast':id],acts:[id],map:mapChoice(settings.map),
    party:true,replay:s._.avoid.includes(id),mineRounds:id==='mine'?3:undefined,
    nianPractice:id==='nian'&&s.total===1?settings.nianPractice:undefined
  })
  // Keep the scoreboard in the scene and let the trailing player play Nian.
  const points=new Map(s.players.map(p=>[p.id,p.points]))
  for(const p of next.players)p.points=points.get(p.id)??0
  s.round++;s.played.push(id);s.current=id
  s._.game=next;s.phase=next.phase;s.players=next.players
  s._.ballots.clear()
  delete s.ballot
}
// Both the last scheduled game and an early stop during the next-game
// ballot finish the same most recent result. The child's ordinary payout
// has already been added. Apply exactly one more copy on the real roster.
function finishRelay(s){
  if(s._.paid)return
  s._.paid=true
  const solo=isGather(s.current)&&s.round===1
  for(const p of s.players){
    const row=s.lastModeResult.find(r=>r.id===p.id)
    p.points+=row.gain;row.gain*=2
    if(solo){
      p.verdict=row.result
      p.title=row.result>0?'达标':row.result===0?'平局':'未达标'
    }
  }
  if(s.round===1&&s._.outcome)s.outcome=s._.outcome
  if(s.current==='dance')s.danceRecap=s._.recap
  s._.ballots.clear();delete s.ballot
  s.total=s.round;s.phase='result';s.left=0
}
// Keep the actual result of a standalone challenge. Rank points alone
// cannot tell us which team won, or whether a beast beat the village.
function outcome(id,g,roster){
  if(id==='nian')return {beast:g.act.beast,escaped:g.act.over==='beast'}
  if(id==='mine')return {receipts:Object.fromEntries(roster.map(({id,lastOre,lastIncome,cashout})=>[id,{lastOre,lastIncome,cashout}]))}
  const card=GATHER_CARDS[id]
  if(id==='carry')return {soups:Object.fromEntries(roster.map(p=>[p.id,g.field.tables[p.pair].soups]))}
  if(id==='snowball')return {size:g.field.ball.size,gates:g.field.gate}
  if(card&&card.type!=='team')return {goal:g.goal}
  const scores=id==='fuse'?g.raid.teams:card?g.scores:g.teams
  if(!scores&&id!=='dumpling')return
  let winner=-1
  if(id==='dumpling')winner=g.act.win===2?-1:g.act.win
  else if(card)winner=g.winner
  else if(scores[0]!==scores[1])winner=scores[0]>scores[1]?0:1
  const side=Object.fromEntries(roster.map(p=>[p.id,p.team]))
  return {side,scores:scores?.slice(),winner}
}
function settle(s){
  const {game,pool,rng,settings,avoid}=s._
  // Guests fill a pair or a team for this game alone. They never enter
  // the ballot, a later round's roster or the party standings.
  const roster=game.players.filter(p=>!p.helper)
  const present=new Set(roster.map(p=>p.id))
  s.lastModeResult=game.lastModeResult.filter(r=>present.has(r.id)).map(r=>({...r}))
  if(GATHER_CARDS[s.current]?.type==='all'){
    s.joint=(s.joint||0)+1
    s.cleared=(s.cleared||0)+Number(s.lastModeResult.every(q=>q.result>0))
  }
  const last=s._.closing||s.round>=s.total
  if(s.round===1)s._.outcome=outcome(s.current,game,roster)
  s._.recap=s.current==='dance'?game.act.recap:null
  s._.guesses=s.current==='dance'?game._.act.guesses:null
  const {records}=s._
  const byId=new Map(s.lastModeResult.map(r=>[r.id,r]))
  s.players=roster.map(p=>{
    const {rank,result}=byId.get(p.id)
    const rec=records.get(p.id)||{wins:0,best:Infinity}
    if(result!=null?result>0:rank===1)rec.wins++
    rec.best=Math.min(rec.best,rank)
    records.set(p.id,rec)
    return {...identity(p),score:p.score,
      title:s.joint===s.round?'一起通过 '+s.cleared+' 关':rec.wins?'拿下 '+rec.wins+' 局':'最佳名次 · 第 '+rec.best+' 名'}
  })
  s._.game=null
  if(last||!pool.length)return finishRelay(s)
  // Without a vote, take a uniform draw from the remaining unused games.
  const bag=fresh(pool,avoid)
  const choices=bag.slice(),options=[]
  const vote=settings.order!=='random'&&settings.order!=='fixed'&&pool.length>1
  const need=vote?Math.min(3,pool.length):1
  if(settings.order==='fixed')options.push(pool[0])
  while(choices.length&&options.length<need){
    options.push(choices.splice(Math.floor(rng()*choices.length),1)[0])
  }
  while(options.length<need){
    const extra=pool.filter(id=>!options.includes(id))
    if(!extra.length)break
    options.push(extra.splice(Math.floor(rng()*extra.length),1)[0])
  }
  s.ballot={options,counts:options.map(()=>0),vote,fixed:settings.order==='fixed'}
  s.phase='intermission';s.left=vote?8:3.5
}
export function stepRelay(s,inputs,dt,step){
  if(s.phase==='result')return
  const {game,ballots,rng}=s._
  if(Object.values(inputs).some(input=>input?.wrap))s._.closing=true
  if(game){
    step(game,inputs,dt)
    s.players=game.players;s.phase=game.phase
    if(game.phase==='result'||game.phase==='tally'&&game.mode==='feast')settle(s)
    return
  }
  if(s._.closing)return finishRelay(s)
  const {options,counts,vote}=s.ballot
  s.left=Math.max(0,s.left-dt)
  if(vote)for(const p of s.players){
    const input=inputs[p.id],i=input?.nextVote
    if(p.bot||input?.turn!==s.round||!Number.isInteger(i)||i<0||i>=options.length)continue
    const last=ballots.get(p.id)
    if(last===i)continue
    if(last!=null)counts[last]--
    ballots.set(p.id,i);counts[i]++
  }
  const humans=s.players.filter(p=>!p.bot)
  if(vote&&humans.length&&humans.every(p=>ballots.has(p.id))&&s.left>1.5)s.left=1.5
  if(s.left>1e-6)return
  const most=Math.max(...counts)
  const winners=options.filter((id,i)=>counts[i]===most)
  begin(s,pick(winners,rng))
}
export function snapshotRelay(s,viewer,snapshot){
  const {game,ballots}=s._
  const relay={turn:s.round,total:s._.closing?s.round:s.total,id:s.current}
  if(game)return {...snapshot(game,viewer),relay}
  const guesses=s.phase==='result'&&s.danceRecap&&s._.guesses?.get(viewer)
  return {...s,relay,events:[],myVote:ballots.get(viewer)??-1,...(guesses?{guesses}:{})}
}
