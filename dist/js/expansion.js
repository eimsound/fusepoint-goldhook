import * as fuse from './fuse.js'
import {tactical,roundSide,MATCH} from './fuse-arms.js'
import * as mine from './mine.js'
import {SEAMS,MINE_TIME,INTRO_TIME} from './mine-field.js'
import {openShop,tickShop} from './mine-shop.js'
import {LEVELS,RUNES,pool,CHANGE,TIERS} from './runes.js'
export {TIERS}
export const SPECIAL={fuse,mine}
export const SPECIAL_MODES={
  fuse:{name:'海克斯爆破',duration:120,halfTime:30,desc:'每轮选一项强化，购买武器和护甲。一人一命，攻方在 A 或 B 安装晶核，守方拆除或守到超时。半场换边，强化保留。'},
  mine:{name:'金钩夺宝',rounds:SEAMS.length,duration:MINE_TIME*SEAMS.length,halfTime:MINE_TIME,desc:'六轮抢矿，每轮 45 秒。首轮空手开挖，第二轮起选海克斯、逛商店。绿区快收锁矿或敲开原石，最后 5 秒全场悬赏！'}
}
export const book=mode=>Object.fromEntries(pool.map(id=>[id,{...RUNES[id],desc:CHANGE[id]||SPECIAL[mode].EFFECTS?.[id]}]))
const valid=n=>Number.isInteger(n)&&n>=0&&n<3
const free=(p,tier)=>pool.filter(k=>RUNES[k].tier===tier&&!p._.seen.has(k))
// A repeated offer in a long match must grant a measurable second rank.
const scalable=new Set(['power','swift','leg','scope','hex','inferno','light','far','haste','scope2','bread','magic','oil','beat','infinite','punch','earth','agile','twin','triple','multi'])
function draw(p,tier,api){
  if(p._.longMatch){
    const choices=free(p,tier),fresh=choices.filter(k=>!p.augments.includes(k))
    const repeat=choices.filter(k=>scalable.has(k))
    const id=api.pick(fresh.length?fresh:repeat)
    p._.seen.add(id);return id
  }
  const id=api.pick(free(p,tier))
  if(!id)throw Error('empty draft pool: '+tier)
  p._.seen.add(id)
  return id
}
// Reserve all potential single-slot refreshes in later drafts, including those
// after a transmutation. No tier can be used more than twice in this small pool.
function schedule(api){
  let plan=[]
  for(let i=0;i<4;i++){
    const choices=[1,1,2,2,2,3].filter(t=>!(i===1&&t===1&&plan[0]===1)&&plan.filter(x=>x===t).length<(t>1&&plan.includes(t-1)&&plan.indexOf(t-1)<plan.indexOf(t)?1:2))
    plan.push(api.pick(choices))
  }
  return plan
}
const spare=(s,p,tier)=>free(p,tier).length-s._.plan.slice(s.stage).filter(x=>x===tier).length*6
// Classic rules skip the cards and open the shop at once.
function deploy(s,stage){
  s.stage=stage;s.half=1+roundSide(s,stage);s.deal=s.round*40+stage;s.level=s.tier=0
  s.events=[];s.shots=[];s.turrets=[];s.items=[]
  for(const p of s.players){
    if(stage===1){p.augments=[];p._.seen=new Set()}
    p.lastPick=[];p.offers=[];p.choice=-1
  }
  s.phase='intro';s.t=0;s.left=MATCH.shop
  fuse.start(s,s._.api)
}
export function dealAugments(s,stage){
  if(s.classic)return deploy(s,stage)
  const {api}=s._
  const long=tactical(s)&&s.rounds>4
  const mining=s.mode==='mine'
  if(stage===1&&!mining)s._.plan=long?Array.from({length:s.rounds+6},(_,i)=>i%6===5?3:api.pick([1,1,2,2,3])):schedule(api)
  if(mining&&stage===1){
    s.rounds=s._.mineRounds===3?3:SEAMS.length
    // A transformation into a twice-drafted tier needs to have an earlier
    // hand of that tier to draw from when all twelve offers are reserved.
    s._.plan=s.rounds===3?[0,2,3]:[0,...api.pick([[1,3,2,1,3],[2,1,2,1,3],[3,2,1,2,3],[2,1,3,1,2]])]
  }
  s.phase='augment';s.stage=stage;s.half=1+roundSide(s,stage);s.t=0;s.left=16
  s.events=[];s.shots=[];s.turrets=[];s.items=[]
  s.deal=s.round*40+stage;s.level=mining?Math.max(0,4*stage-5):LEVELS[stage-1]??(4*stage-1);s.tier=s._.plan[stage-1]
  delete s.receipt
  for(const p of s.players){
    if(stage===1){p.augments=[];p._.seen=new Set()}
    if(mining){p.gear=[];delete p.perkState}
    if(long){p._.longMatch=true;p._.seen.clear()}
    p.lastPick=[];p.choice=-1;p.rerolled=0;p.offers=[]
    if(mining&&stage===1){p.tickets=0;delete p.rerolled;continue}
    for(let i=0;i<3;i++)p.offers.push(draw(p,s.tier,api))
    // A silver reroll into gold can itself draw the prism transformation.
    // Never spend one of twelve reserved prisms before the first prism hand.
    const protectedPrism=mining&&s.tier===1&&spare(s,p,3)<=0&&!p._.seen.has('transPrism')&&free(p,3).length===12
    p.goldSlot=s.tier<3&&!protectedPrism&&(long||spare(s,p,s.tier+1)>0)&&api.rng()<.17?Math.floor(api.rng()*3):-1
    p._.pickAt=.3+api.rng()*.9
  }
  if(mining&&stage===1)mineIntro(s)
}
function mineIntro(s){
  s.phase='intro';s.t=0;s.left=INTRO_TIME
  s.deal=s.round*40+s.stage
  mine.start(s,s._.api)
}
export function market(s,inputs){
  if(tickShop(s,inputs))mineIntro(s)
}
function award(s,p,id){
  if(!CHANGE[id])return [id]
  const result=[],want=id==='transGold'?2:id==='transPrism'?3:0
  for(let i=0;i<(want?1:2);i++){
    const validCard=k=>!CHANGE[k]&&(!want||RUNES[k].tier===want)&&!p.augments.includes(k)&&!result.includes(k)
    // A granted effect is not a second offer. Prefer a fresh effect unless
    // necessary to keep all six future offers of its tier distinct.
    const all=pool.filter(validCard)
    if(!all.length&&tactical(s))all.push(...pool.filter(k=>scalable.has(k)&&(!want||RUNES[k].tier===want)&&!result.includes(k)))
    const fresh=all.filter(k=>!p._.seen.has(k)&&spare(s,p,RUNES[k].tier)>0)
    const old=all.filter(k=>p._.seen.has(k))
    const card=s._.api.pick(fresh.length?fresh:old.length?old:all)
    p._.seen.add(card); result.push(card)
  }
  return result
}
export function selectAugments(s,inputs){
  const game=SPECIAL[s.mode],{api}=s._
  for(const p of s.players){
    if(p.choice>=0)continue
    const cmd=inputs[p.id]||{}
    if(p.bot){
      if(s.t>=p._.pickAt)p.choice=Math.floor(api.rng()*3)
    }else if(cmd.deal===s.deal){
      const i=cmd.reroll
      if(valid(i)&&!(p.rerolled&(1<<i))){
        p.offers[i]=draw(p,s.tier+(i===p.goldSlot?1:0),api)
        p.rerolled|=1<<i
      }else if(valid(cmd.choice))p.choice=cmd.choice
    }
    if(s.left<=1e-6&&p.choice<0)p.choice=0
  }
  if(s.t<1.3||s.players.some(p=>p.choice<0))return
  for(const p of s.players){
    p.lastPick=award(s,p,p.offers[p.choice])
    p.augments.push(...p.lastPick)
    p.choice=-1;p.offers=[]
    delete p.rerolled;delete p.goldSlot
  }
  if(s.mode==='mine'){
    // Party gold-hook keeps one shop, then the storm round.
    if(s.rounds===3&&s.stage===3){mineIntro(s);return}
    openShop(s);return
  }
  s.phase='intro';s.t=0;s.left=tactical(s)?MATCH.shop:3.3
  game.start(s,api)
}
