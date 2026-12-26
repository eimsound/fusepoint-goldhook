import {teammatePlaying,noteHands} from './ice-help.js'
import {hideSeat} from './minds.js'
import {soloPlayer} from './solo.js'
import {at,count,distance,go,pick,place,pose,range,rowOf,shuffle,ticked,walk} from '../rules.js'

// Each prompt has a stage mark, an action pattern (hands / waist / both) and
// a silhouette clue. The actor and the audience never share the answer.
export const SKITS=[
  [['贴春联',0,'up','对联'],['拍蚊子',1,'up','蚊子'],['擦窗户',2,'sweep','窗棂']],
  [['包饺子',2,'bow','擀面杖'],['扫院子',1,'sweep','扫帚'],['给长辈拜年',0,'bow','红包']],
  [['挂灯笼',0,'up','灯笼'],['拌凉菜',2,'bow','筷子'],['放鞭炮',1,'both','鞭炮']],
  [['舞龙',1,'sweep','龙头'],['叠被子',0,'bow','棉被'],['端年糕',2,'up','蒸笼']],
  [['捡铜钱',1,'bow','铜钱'],['摇折扇',2,'sweep','折扇'],['换灯泡',0,'both','灯泡']]
]
export const marks=[at(-5,-2.6),at(0,-2.6),at(5,-2.6)]
export const answers=marks.map(q=>at(q.x,3.2))
export const ANSWER={x:2.39,z:1.86}
export const answerAt=p=>answers.findIndex(q=>Math.abs(p.x-q.x)<=ANSWER.x&&Math.abs(p.z-q.z)<=ANSWER.z)
export const STAGE_REACH=1.95
const actions={up:1,bow:2,both:3,sweep:5}
function gesture(a,seen=0,vx=a.vx){
  if(a.pose==='raise')seen|=Math.abs(vx)>1?5:1
  if(a.pose==='bend')seen|=2
  return seen
}
const performed=(seen,action)=>(seen&actions[action])===actions[action]
// With human spectators, their guesses decide it. If the only person
// is on stage, the computer audience still has to read the performance.
function audience(s){
  const watchers=s.players.filter(p=>p.i!==s.field.actor)
  const people=watchers.filter(p=>!p.bot)
  return people.length?people:watchers
}
export const mime={
  pace:.72,
  start(s){
    const f=s.field,n=s.players.length
    f.actor=(s.part-1)%n;f.q=s.part-1
    f.jury=audience(s).length;f.need=Math.floor(f.jury/2)+1;f.answered=0
    const shuffled=shuffle(s,[0,1,2])
    f.options=shuffled;f.clue=''
    s._.secret={key:pick(s,[0,1,2]),votes:range(n,()=>-1),withdrawn:range(n,()=>false)}
    for(const p of s.players){
      if(p.i===f.actor)place(p,at(0,-2.2))
      else place(p,at(rowOf(p.i,n,Math.min(2,13/n)),1.4),-Math.PI/2)
    }
  },
  critical(s,p){
    if(p.i===s.field.actor)return soloPlayer(s)!==p
    return s.time>=8-1e-6&&s._.secret.votes[p.i]<0&&!s._.secret.withdrawn[p.i]&&teammatePlaying(s,p)
  },
  tick(s,cmds,dt){
    const f=s.field,h=s._.secret
    // A held vote entering the stage is not a gesture. Mask the command
    // only; keep the original press duration until the player lets go.
    const actor=cmds[f.actor],elapsed=s.time+dt+1e-6
    h.rearm=actor.hj>elapsed||actor.hk>elapsed
    if(h.rearm)
      cmds[f.actor]={...actor,J:actor.J&&actor.hj<=elapsed,K:actor.K&&actor.hk<=elapsed}
    noteHands(s,cmds)
    for(const p of s.players){
      const c=cmds[p.i]
      if(p.i===f.actor){
        const before=p.x
        walk(p,c,dt,[-7.5,7.5,-4.7,-.35],5.5)
        if(c.J||c.K)pose(p,c.K&&(!c.J||c.hk<c.hj)?'bend':'raise',.52)
        const [,spot]=SKITS[f.q][f.options[h.key]]
        if(distance(p,marks[spot])<=STAGE_REACH)h.seen=gesture(p,h.seen,(p.x-before)/dt)
        if(!c.move)p.a=Math.PI/2
      }else{
        walk(p,c,dt,[-7.7,7.7,1,5.4],6.8)
        const answer=answerAt(p)
        if(c.k&&h.votes[p.i]>=0){h.votes[p.i]=-1;h.withdrawn[p.i]=true}
        else if(!c.k&&c.j&&answer>=0){h.votes[p.i]=answer;h.withdrawn[p.i]=false}
      }
    }
    // Private booths cannot bump each other out of an answer.
    const jury=audience(s)
    f.jury=jury.length;f.need=Math.floor(f.jury/2)+1
    f.answered=count(jury,p=>h.votes[p.i]>=0)
    if(ticked(s.time,dt,8)&&count(jury,p=>h.votes[p.i]===h.key)<f.need)
      f.clue=SKITS[f.q][f.options[h.key]][3]
  },
  end(s){
    const f=s.field,{votes,key}=s._.secret,n=count(audience(s),p=>votes[p.i]===key)
    s.reveal={name:SKITS[f.q][f.options[key]][0],n,need:f.need}
    return n>=f.need
  },
  view(s,me,v){
    if(s.phase==='play'||s.phase==='intro')for(const q of v.players){
      if(q.i!==s.field.actor&&q.i!==me?.i)hideSeat(q)
      // Each skit has a unique stage mark. Show the performance, but
      // keep a computer actor's destination private until it gets there.
      if(q.i===s.field.actor&&q.i!==me?.i)delete q.intent
    }
    if(!me)return
    if(me.i===s.field.actor){
      v.field.task=s._.secret.key
      v.field.rearm=!!s._.secret.rearm
      const [,,act]=SKITS[v.field.q][v.field.options[v.field.task]]
      v.field.performed=performed(s._.secret.seen,act)
    }
    else v.field.vote=s._.secret.votes[me.i]
  },
  bot(s,p,b){
    const f=s.field,skits=f.options.map(i=>SKITS[f.q][i])
    if(f.actor===p.i){
      const [,spot,action]=skits[f.task],q=marks[spot]
      if(!b.ready&&distance(p,q)>.23)return go(p,q)
      b.ready=true
      const phase=s.time%1.85,beat=phase<1.15
      const moving=action==='sweep'&&phase<1.6
      return {goal:q,x:moving?(phase<.8?.34:-.34):0,fire:beat&&(action==='up'||action==='sweep'||action==='both'&&phase<.56),
        dash:beat&&(action==='bow'||action==='both'&&phase>=.56)}
    }
    if(p.bot&&f.jury<s.players.length-1)return {}
    // Infer from the live actor's path and gestures, including a change of
    // direction. The visible prop at eight seconds is the only fallback.
    const a=s.players[f.actor]
    // In practice a prop cannot play the human's skit for them. Watch the
    // visible gestures at each mark from the opening beat, even a short tap.
    if(soloPlayer(s)===a){
      const seen=b.actions??=[0,0,0]
      for(const [i,[,spot,act]] of skits.entries()){
        if(distance(a,marks[spot])>STAGE_REACH)continue
        seen[i]=gesture(a,seen[i])
        if(performed(seen[i],act))b.guess=i
      }
      if(b.guess==null)return {}
    }
    if(a.pose==='raise')b.up=true
    if(a.pose==='bend')b.down=true
    if(Math.abs(a.vx)>1&&a.pose)b.moving=true
    if(s.time<3.2+p.i*.26)return {}
    const guess=b.guess??(f.clue?skits.findIndex(k=>k[3]===f.clue):
      skits.map(([,pos,act])=>distance(a,marks[pos])+(act==='sweep'&&!b.moving?2:0)+(act==='up'&&!b.up||act==='bow'&&!b.down?3:0))
        .map((v,i)=>({v,i})).sort((a,b)=>a.v-b.v)[0].i)
    if(f.vote===guess)return {}
    const q=answers[guess]
    const j=p.i>f.actor?p.i-1:p.i
    return go(p,at(q.x+rowOf(j%3,3,1.47),q.z+rowOf(Math.floor(j/3),3,1.21)),.49,{fire:true})
  }
}
