// Authoritative playlist director, used by practice, the room server and P2P.
// A round owns its rule state. Carry only identity and points across the boundary.
import {ACTS} from './feast/index.js'
import {mapChoice} from './fuse-map.js'

export const CLASSICS=['loot','bomb','ball','boss','zone','race','rhythm']
export const PROGRAM=[...ACTS.map(a=>a.id),...CLASSICS,'fuse','mine']
export function poolFor(pool){
  const list=Array.isArray(pool)?PROGRAM.filter(id=>pool.includes(id)):[]
  return list.length?list:PROGRAM.slice()
}
const identity=({id,name,skin,bot})=>({id,name,skin,bot})
const pick=(list,rng)=>list[Math.floor(rng()*list.length)]

export function createRelay(players,settings,rng,create){
  const pool=poolFor(settings.pool)
  const s={mode:'relay',round:0,total:pool.length,players:players.map(p=>({...identity(p),points:0})),played:[]}
  Object.defineProperty(s,'_',{value:{pool,rng,create,settings,ballots:new Map(),records:new Map()}})
  begin(s,pick(pool,rng))
  return s
}
function begin(s,id){
  const {pool,rng,create,settings}=s._
  const feast=ACTS.some(a=>a.id===id)
  pool.splice(pool.indexOf(id),1)
  const next=create(s.players.map(identity),{
    seed:Math.floor(rng()*4294967296),difficulty:settings.difficulty,course:settings.course,
    modes:[feast?'feast':id],acts:[id],map:mapChoice(settings.map)
  })
  // Keep the scoreboard in the scene and let the trailing player play Nian.
  const points=new Map(s.players.map(p=>[p.id,p.points]))
  for(const p of next.players)p.points=points.get(p.id)
  s.round++;s.played.push(id);s.current=id
  s._.game=next;s.phase=next.phase;s.players=next.players
  s._.ballots.clear()
  delete s.ballot
}
function settle(s){
  const {game,pool,rng,settings}=s._
  s.lastModeResult=game.lastModeResult
  const {records}=s._
  const byId=new Map(s.lastModeResult.map(r=>[r.id,r]))
  s.players=game.players.map(p=>{
    const {rank}=byId.get(p.id)
    const rec=records.get(p.id)||{wins:0,best:Infinity}
    if(rank===1)rec.wins++
    rec.best=Math.min(rec.best,rank)
    records.set(p.id,rec)
    return {...identity(p),points:p.points,score:p.score,
      title:rec.wins?'拿下 '+rec.wins+' 局第一':'最佳名次 · 第 '+rec.best+' 名'}
  })
  s._.game=null
  if(!pool.length){s.phase='result';s.left=0;return}
  // Without a vote, take a uniform draw from the whole remaining pool.
  const choices=pool.slice(),options=[]
  const vote=settings.order!=='random'&&pool.length>1
  while(choices.length&&options.length<(vote?3:1)){
    options.push(choices.splice(Math.floor(rng()*choices.length),1)[0])
  }
  s.ballot={options,counts:options.map(()=>0),vote}
  s.phase='intermission';s.left=vote?8:3.5
}
export function stepRelay(s,inputs,dt,step){
  const {game,ballots,rng}=s._
  if(game){
    step(game,inputs,dt)
    s.players=game.players;s.phase=game.phase
    if(game.phase==='result'||game.phase==='tally'&&game.mode==='feast')settle(s)
    return
  }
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
  if(s.left>1e-6)return
  const most=Math.max(...counts)
  const winners=options.filter((id,i)=>counts[i]===most)
  begin(s,pick(winners,rng))
}
export function snapshotRelay(s,viewer,snapshot){
  const {game,ballots}=s._
  const relay={turn:s.round,total:s.total,id:s.current}
  if(game)return {...snapshot(game,viewer),relay}
  return {...s,relay,events:[],myVote:ballots.get(viewer)??-1}
}
