import {teammatePlaying,noteHands} from './ice-help.js'
import {soloPlayer} from './solo.js'
import {at,count,go,near,place,range,shuffle,ticked,walk} from '../rules.js'

export const QUESTIONS=[
  ['半夜饿了先开哪口锅？','饺子','汤圆','火锅'],
  ['门口下起糖果雨，拿什么接？','小碗','大伞','木箱'],
  ['雪人出门会带上什么？','火炉','围巾','扫帚'],
  ['月亮来拜年，送它哪件礼物？','灯笼','纸鸢','桂花糕'],
  ['小龙赶集迷了路，去哪里等？','戏台','牌坊','茶馆'],
  ['年兽当厨子，招牌菜是什么？','红烧鱼','辣椒','烤鸭'],
  ['哪位最适合去敲新年钟？','小猫','小猪','鸭子'],
  ['天亮前靠什么叫醒村长？','扇子','大鼓','鞭炮'],
  ['只能带一样东西去冰湖，带什么？','雪铲','冰壶','热茶']
]
export const choices=[at(-5.6,-.6),at(0,-.6),at(5.6,-.6)]
// The painted area is centred slightly downstage of its pot. Only the
// six-second timeout may choose a pot for someone still in an aisle.
export const BOOTH={x:2.46,z:2.03,offset:.72,reveal:6}
export const choiceOf=p=>choices.findIndex(q=>Math.abs(p.x-q.x)<=BOOTH.x&&Math.abs(p.z-q.z-BOOTH.offset)<=BOOTH.z)
const distanceFromDoor=p=>Math.hypot(p.x,p.z-3.4)
const closest=p=>choices.indexOf(near(choices,p))
export function countsOf(votes){return range(3,i=>count(votes,v=>v===i))}
export function hideSeat(p){
  for(const k of Object.keys(p))if(!['id','name','skin','bot','i','points','score','team','helper'].includes(k))delete p[k]
  p.hidden=true
}
export const minds={
  critical:(s,p)=>s.time>=6.4&&s.field.counts?.some(Boolean)&&s._.secret.votes[p.i]<0&&teammatePlaying(s,p),
  start(s){
    if(!s._.quiz)s._.quiz=shuffle(s,range(QUESTIONS.length)).slice(0,6)
    const f=s.field,n=s.players.length
    f.q=s._.quiz[s.part-1];f.need=Math.ceil(n*.75);f.counts=null
    s._.secret={votes:range(n,()=>-1),revised:range(n,()=>false)}
    f.lead=soloPlayer(s)?.i??-1
    for(const p of s.players)place(p,at(0,3.4),-Math.PI/2)
  },
  tick(s,cmds,dt){
    noteHands(s,cmds)
    const f=s.field,{votes,revised}=s._.secret
    if(soloPlayer(s)?.i!==f.lead)f.lead=-1
    for(const p of s.players){
      const i=p.i,c=cmds[i]
      if((f.counts&&!revised[i])||(!f.counts&&votes[i]<0))walk(p,c,dt,[-8,8,-3.6,4.4],7)
      const cell=choiceOf(p)
      if(cell<0)continue
      if(!f.counts&&c.j&&votes[i]<0)votes[i]=cell
      if(f.counts&&c.k&&!revised[i]&&cell!==votes[i]){votes[i]=cell;revised[i]=true}
    }
    if(ticked(s.time,dt,BOOTH.reveal)){
      for(const p of s.players)if(votes[p.i]<0&&distanceFromDoor(p)>.8)votes[p.i]=closest(p)
      f.counts=countsOf(votes)
    }
  },
  end(s){
    const counts=countsOf(s._.secret.votes)
    s.reveal={counts,q:s.field.q}
    return Math.max(...counts)>=s.field.need
  },
  view(s,me,v){
    for(const q of v.players)if(q.i!==me?.i)hideSeat(q)
    if(me){v.field.mine=s._.secret.votes[me.i];v.field.changed=s._.secret.revised[me.i]}
  },
  bot(s,p){
    const f=s.field,helpers=s.players.filter(q=>q.bot)
    if(p.bot&&helpers.length<s.players.length&&(f.lead>=0||helpers.length>=f.need)){
      // A mix of followers and holdouts leaves a deciding vote. The
      // followers read only the published, frozen poll, never live changes.
      const index=helpers.findIndex(q=>q.i===p.i)
      const loyal=index>=f.need-1,favourite=(f.q+s.part)%3
      if(f.counts){
        const leader=f.counts.indexOf(Math.max(...f.counts))
        if(loyal||f.changed||f.mine===leader||s.time<6.6+index*.13)return {}
        return go(p,choices[leader],.35,{dash:true})
      }
      if(f.mine>=0||s.time<.5+(index%4)*.19)return {}
      const split=index>0&&index%3===2
      return go(p,choices[(favourite+(loyal?1:split?2:0))%3],.34,{fire:true})
    }
    if(f.counts){
      const best=Math.max(...f.counts),want=f.counts.indexOf(best)
      if(!p.bot)return go(p,choices[want],.35,{dash:true})
      if(f.changed||f.mine===want||s.time<6.74+((p.i+s.part)%6)*.295)return {}
      // A minority stays with its first choice. A single player can
      // still swing a near tie by making the one allowed revision.
      if(s.players.length>3&&(p.i+2*s.part+f.q)%5===0)return {}
      return go(p,choices[want],.35,{dash:true})
    }
    if(f.mine>=0||s.time<.55+(p.i%4)*.21)return {}
    const n=(f.q*7+s.part+Math.floor(p.i/3))%3
    return go(p,choices[n],.34,{fire:true})
  }
}
