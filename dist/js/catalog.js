// One entry per page. The shell in launch.js reads everything game-specific here.
import {MODES,CARDS} from './sim.js'
import {Battle,controlGuide} from './duel.js'
import {FeastBattle,feastGuide} from './feast/battle.js'
import {ClassicBattle,classicGuide} from './classic/battle.js'
import {ACTS,FEAST} from './feast/index.js'
import {CARDS as FEAST_CARDS,FAMILIES} from './feast/cards.js'
import {CAST} from './cast.js'
import {PARTY_MODES} from './room.js'

const CODES=['01','02','03','04','05','06','07','08','09','10']
const numbered=label=>CODES.map(code=>({code,name:label+code}))
const family=CAST.map((c,i)=>({code:CODES[i],name:c.name,coat:c.coat,trim:c.trim}))
const duel={runes:true,rounds:4,guide:'强化图鉴',guideTitle:'强化图鉴 · 36 种',total:p=>p.score,gain:p=>p.points}
const feastRules=()=>ACTS.map(a=>({name:a.name,desc:a.line}))
const partyRules=()=>PARTY_MODES.map(k=>({name:MODES[k].name,desc:MODES[k].desc}))
export const GAMES={
  fuse:{...duel,name:MODES.fuse.name,desc:MODES.fuse.desc,modes:['fuse'],bots:7,quick:'快速出击',icon:'scope',skins:numbered('战术编号 '),
    controls:t=>controlGuide(true,t),make:svc=>new Battle(svc)},
  mine:{...duel,name:MODES.mine.name,desc:MODES.mine.desc,modes:['mine'],bots:5,quick:'开始采掘',icon:'mine',skins:numbered('工牌编号 '),
    controls:t=>controlGuide(false,t),make:svc=>new Battle(svc)},
  party:{name:'年味派对',desc:'七个小游戏随便挑，一局接一局，按总分排名。',modes:[...PARTY_MODES],bots:5,quick:'马上开玩',icon:'random',skins:family,
    rounds:0,guide:'玩法手册',guideTitle:'玩法手册',rules:partyRules,cards:()=>Object.values(CARDS).map(c=>({...c,icon:'star'})),
    controls:classicGuide,total:p=>p.points,gain:p=>p.points,make:svc=>new ClassicBattle(svc)},
  feast:{name:FEAST.name,desc:FEAST.desc,modes:['feast'],bots:7,quick:'马上开席',icon:'star',skins:family,
    rounds:ACTS.length,guide:'玩法手册',guideTitle:'玩法手册',rules:feastRules,
    cards:()=>Object.values(FEAST_CARDS).map(c=>({...c,name:c.name+' · '+FAMILIES[c.fam].name})),
    controls:feastGuide,total:p=>p.points,gain:p=>p.points,make:svc=>new FeastBattle(svc)}
}
