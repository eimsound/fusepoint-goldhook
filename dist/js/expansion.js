import * as fuse from './fuse.js'
import * as mine from './mine.js'
import {LEVELS,RUNES,pool,CHANGE,TIERS} from './runes.js'
export {TIERS}
export const SPECIAL={fuse,mine}
export const SPECIAL_MODES={
  fuse:{name:'海克斯爆破',duration:120,halfTime:30,desc:'四轮攻守互换，每轮三选一强化，一人一命。攻方进 A 或 B 下包，8 秒后引爆。守方须进圈拆包。'},
  mine:{name:'金钩夺宝',duration:88,halfTime:22,desc:'左右移车，看准摆钩下钩。召回能甩掉重物，钩中对手正在拉回的宝物还能截走。四轮累计宝物价值。'}
}
export const book=mode=>Object.fromEntries(pool.map(id=>[id,{...RUNES[id],desc:CHANGE[id]||SPECIAL[mode].EFFECTS?.[id]}]))
const valid=n=>Number.isInteger(n)&&n>=0&&n<3
const free=(p,tier)=>pool.filter(k=>RUNES[k].tier===tier&&!p._.seen.has(k))
function draw(p,tier,api){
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
export function dealAugments(s,stage){
  const {api}=s._
  if(stage===1)s._.plan=schedule(api)
  s.phase='augment';s.stage=stage;s.half=1+(stage-1)%2;s.t=0;s.left=16
  s.events=[];s.shots=[];s.turrets=[];s.items=[]
  s.deal=s.round*5+stage;s.level=LEVELS[stage-1];s.tier=s._.plan[stage-1]
  for(const p of s.players){
    if(stage===1){p.augments=[];p._.seen=new Set()}
    p.lastPick=[];p.choice=-1;p.rerolled=0;p.offers=[]
    for(let i=0;i<3;i++)p.offers.push(draw(p,s.tier,api))
    p.goldSlot=s.tier<3&&spare(s,p,s.tier+1)>0&&api.rng()<.17?Math.floor(api.rng()*3):-1
    p._.pickAt=.3+api.rng()*.9
  }
}
function award(s,p,id){
  if(!CHANGE[id])return [id]
  const result=[],want=id==='transGold'?2:id==='transPrism'?3:0
  for(let i=0;i<(want?1:2);i++){
    const validCard=k=>!CHANGE[k]&&(!want||RUNES[k].tier===want)&&!p.augments.includes(k)&&!result.includes(k)
    // A granted effect is not a second offer. Prefer a fresh effect unless
    // necessary to keep all six future offers of its tier distinct.
    const all=pool.filter(validCard)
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
  s.phase='intro';s.t=0;s.left=3.3
  game.start(s,api)
}
