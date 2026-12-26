// One entry per page, light enough to paint a menu at once. The heavy 3D half of a
// page lives in pages/<id>.js and calls attach() in launch.js when it has loaded.
import {MODES,CARDS} from './sim.js'
import {ACTS,FEAST} from './feast/index.js'
import {POSTER} from './feast/hud/posters.js'
import {CARDS as FEAST_CARDS,FAMILIES} from './feast/cards.js'
import {CAST} from './cast.js'
import {CARDS as GROUP_GAMES,isGather} from './gather/cards.js'
import {PROGRAM} from './relay.js'

const family=CAST.map((c,i)=>({code:String(i+1).padStart(2,'0'),name:c.name,coat:c.coat,trim:c.trim}))
const duel={runes:true,rounds:4,guide:'强化图鉴',guideTitle:'强化图鉴 · 36 种',total:p=>p.score,start:'全员就位，开打'}
const feastRules=()=>ACTS.map(a=>({name:a.name,desc:(POSTER[a.id]?.rule.join('，')||'')+'。'+a.line}))
const TEAM=new Set(['ball','zone','dumpling','fuse'])
const LONG=new Set(['mine','fuse'])
export const PLAY=Object.fromEntries(PROGRAM.map(k=>{
  if(isGather(k)){
    const g=GROUP_GAMES[k],pace=g.seconds+' 秒',kind=g.kind
    return [k,{name:g.name,desc:g.rule,icon:k,pace,kind,tag:pace+' · '+kind}]
  }
  const act=ACTS.find(a=>a.id===k)
  const base=act?{name:act.name,desc:(POSTER[k]?.rule.join('，')||act.line),icon:'star'}:{name:MODES[k].name,desc:MODES[k].desc,icon:k}
  const pace=LONG.has(k)?'长局':'约 1 分钟'
  const kind=k==='dance'?'找内鬼':TEAM.has(k)?'分队':'个人'
  return [k,{...base,pace,kind,tag:pace+' · '+kind}]
}))
const partyRules=()=>Object.values(PLAY)
export const GAMES={
  feast:{name:FEAST.name,tag:'十人大乱斗，抢主桌',desc:FEAST.desc,modes:['feast'],bots:7,quick:'先练练手',icon:'star',skins:family,festive:true,
    rounds:ACTS.length,guide:'怎么玩',guideTitle:'怎么玩',rules:feastRules,start:'人齐了，开席！',host:'摆一桌',
    cards:()=>Object.values(FEAST_CARDS).map(c=>({...c,name:c.name+' · '+FAMILIES[c.fam].name})),total:p=>p.points},
  party:{name:'年味派对',tag:'44 个小游戏，投票选出今晚这几局',desc:'默认打 5 局，最后一局双倍。团建关达标或获胜得 10 分，平局 7 分，未达标 4 分。可以投票选关、随机抽取或按顺序玩。',modes:['relay'],bots:5,quick:'先练练手',icon:'random',skins:family,festive:true,
    rounds:0,guide:'怎么玩',guideTitle:'怎么玩',rules:partyRules,start:'人齐了，开玩！',host:'攒个局',
    cards:()=>Object.values(CARDS).map(c=>({...c,icon:'star'})),total:p=>p.points},
  fuse:{...duel,name:MODES.fuse.name,tag:'十二张地图，经济攻防，逐轮强化',desc:MODES.fuse.desc,modes:['fuse'],bots:9,quick:'单人练习',icon:'scope',skins:family,host:'创建房间'},
  mine:{...duel,rounds:MODES.mine.rounds,name:MODES.mine.name,tag:'六轮夺宝，商店竞拍',desc:MODES.mine.desc,modes:['mine'],bots:5,quick:'单人练习',icon:'mine',skins:family,host:'创建房间'}
}
