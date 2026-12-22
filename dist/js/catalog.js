// One entry per page, light enough to paint a menu at once. The heavy 3D half of a
// page lives in pages/<id>.js and calls attach() in launch.js when it has loaded.
import {MODES,CARDS} from './sim.js'
import {ACTS,FEAST} from './feast/index.js'
import {CARDS as FEAST_CARDS,FAMILIES} from './feast/cards.js'
import {CAST} from './cast.js'
import {PARTY_MODES} from './room.js'

const CODES=['01','02','03','04','05','06','07','08','09','10']
const numbered=label=>CODES.map(code=>({code,name:label+code}))
const family=CAST.map((c,i)=>({code:CODES[i],name:c.name,coat:c.coat,trim:c.trim}))
const duel={runes:true,rounds:4,guide:'强化图鉴',guideTitle:'强化图鉴 · 36 种',total:p=>p.score,start:'全员就位，开打'}
const feastRules=()=>ACTS.map(a=>({name:a.name,desc:a.line}))
const partyRules=()=>PARTY_MODES.map(k=>({name:MODES[k].name,desc:MODES[k].desc,icon:k}))
export const GAMES={
  feast:{name:FEAST.name,tag:'十人大乱斗，抢主桌',desc:FEAST.desc,modes:['feast'],bots:7,quick:'先练练手',icon:'star',skins:family,festive:true,
    rounds:ACTS.length,guide:'怎么玩',guideTitle:'怎么玩',rules:feastRules,start:'人齐了，开席！',host:'摆一桌',
    cards:()=>Object.values(FEAST_CARDS).map(c=>({...c,name:c.name+' · '+FAMILIES[c.fam].name})),total:p=>p.points},
  party:{name:'年味派对',tag:'七个小游戏，一局接一局',desc:'七个小游戏随便挑，一局接一局，按总分排名。',modes:[...PARTY_MODES],bots:5,quick:'先练练手',icon:'random',skins:family,festive:true,
    rounds:0,guide:'怎么玩',guideTitle:'怎么玩',rules:partyRules,start:'人齐了，开玩！',host:'攒个局',
    cards:()=>Object.values(CARDS).map(c=>({...c,icon:'star'})),total:p=>p.points},
  fuse:{...duel,name:MODES.fuse.name,tag:'雨港攻防，第一人称射击',desc:MODES.fuse.desc,modes:['fuse'],bots:7,quick:'单人练习',icon:'scope',skins:numbered('战术编号 '),host:'创建房间'},
  mine:{...duel,name:MODES.mine.name,tag:'深井采掘，多人夺矿',desc:MODES.mine.desc,modes:['mine'],bots:5,quick:'单人练习',icon:'mine',skins:numbered('工牌编号 '),host:'创建房间'}
}
