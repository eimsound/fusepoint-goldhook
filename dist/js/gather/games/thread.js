import {teammatePlaying,noteHands} from './ice-help.js'
import {soloPlayer} from './solo.js'
import {circle,distance,face,fx,place,pose,range,separate,shuffle,walk} from '../rules.js'

// Each pair has its long tooth in a different row. Compare only the
// five edges when reporting a failed match, never send a hidden motif.
export function tooth(id,row){
  const style=id>>1
  return ((row+style)%2?-1:1)*(row===style?19:10)
}
export function missedEdges(a,b){
  let bits=0
  for(let row=0;row<5;row++)if((a&1)===(b&1)||tooth(a,row)!==tooth(b,row))bits|=1<<row
  return bits
}
// Prefer the most nearly centred face, then the closer partner.
export const OFFER=6
const available=(f,i,j)=>i!==j&&f.links[j]<0&&f.offers[j]<0&&f.chosen[i]!==j
export function nominate(s,p){
  const focus=s.field.focus?.[p.i]
  if(focus>=0&&available(s.field,p.i,focus))return s.players[focus]
  let best=null,value=1.24
  for(const q of s.players){
    if(!available(s.field,p.i,q.i))continue
    const d=distance(p,q)
    const v=1-((q.x-p.x)*Math.cos(p.a)+(q.z-p.z)*Math.sin(p.a))/Math.max(d,.01)+d*.021
    if(v<value){value=v;best=q}
  }
  return best
}
function suggest(s,a,b){
  const f=s.field
  if(a===b||f.links[a]>=0||f.links[b]>=0||f.offers[a]>=0||f.offers[b]>=0)return false
  f.offers[a]=b;f.offers[b]=a;f.since[a]=f.since[b]=s.time;f.yes[a]=f.yes[b]=false
  for(const p of s.players)if([a,b].includes(f.chosen[p.i]))f.chosen[p.i]=-1
  fx(s,'call',s.players[b],a,b)
  return true
}
export const thread={
  start(s){
    const f=s.field,n=s.players.length
    s._.secret.back=shuffle(s,range(n))
    s.goal=n/2
    f.host=soloPlayer(s)?.i??-1
    f.links=range(n,()=>-1);f.offers=f.links.slice();f.chosen=f.links.slice()
    f.focus=f.links.slice()
    f.yes=range(n,()=>false);f.expire=range(n,()=>0);f.since=f.expire.slice();f.wrong=null
    for(const p of s.players){
      const q=circle(p.i,n,6.4,4.25)
      place(p,q,Math.atan2(-q.z,-q.x))
    }
  },
  critical:(s,p)=>teammatePlaying(s,p)&&s.field.offers[p.i]>=0&&!s.field.yes[p.i]&&s.time-s.field.since[p.i]>=3,
  tick(s,cmds,dt){
    noteHands(s,cmds)
    const f=s.field,back=s._.secret.back
    if(soloPlayer(s)?.i!==f.host)f.host=-1
    for(const p of s.players)walk(p,cmds[p.i],dt)
    separate(s.players,1.35)
    for(const p of s.players){
      const i=p.i,c=cmds[i]
      if(c.move)f.focus[i]=-1
      if(f.offers[i]<0&&c.K){
        // A stationary press cycles clock-wise through visible halves.
        // It works on a two-button gamepad and in a packed mobile view.
        if(c.k){
          const start=nominate(s,p)?.i??i
          for(let n=1;n<=s.players.length;n++){
            const q=(start+n)%s.players.length
            if(available(f,i,q)){f.focus[i]=q;break}
          }
        }
        if(c.hk>=.55)f.chosen[i]=f.focus[i]=-1
        continue
      }
      if(c.j&&f.offers[i]<0){
        const q=nominate(s,p)
        f.focus[i]=-1
        if(q){
          const a=f.chosen[i]
          if(a<0)f.chosen[i]=q.i
          else{
            if(suggest(s,a,q.i))f.expire[a]=f.expire[q.i]=s.t+OFFER
            f.chosen[i]=-1
          }
          pose(p,'point')
        }else f.chosen[i]=-1
      }
      const j=f.offers[i]
      if(j<0)continue
      if(c.k){f.yes[i]=true;pose(p,'clap')}
      const complete=f.yes[i]&&f.yes[j]
      if(complete||f.expire[i]<=s.t){
        if(complete){
          if((back[i]^1)===back[j]){
            f.links[i]=j;f.links[j]=i;s.progress++
            fx(s,'join',p,j,i)
          }else{
            f.wrong={a:i,b:j,edges:missedEdges(back[i],back[j]),until:s.time+1.4}
            fx(s,'mismatch',p,j,i)
          }
        }
        f.offers[i]=f.offers[j]=-1
        f.yes[i]=f.yes[j]=false
      }
    }
    if(f.wrong?.until<s.time)f.wrong=null
    const free=s.players.filter(p=>f.links[p.i]<0)
    if(free.length===2){
      const [a,b]=free.map(p=>p.i)
      if(suggest(s,a,b))f.expire[a]=f.expire[b]=s.t+61
    }
    if(!free.length)s._.skip=true
  },
  view(s,me,v){
    // Even a matched player can only see their own sealed painting when
    // it has actually opened. Names never encode pieces.
    const full=s.phase==='play'&&s.left<=10||s.phase==='recap'||s.phase==='result'
    v.field.back=s._.secret.back.map((q,i)=>full||s.field.links[i]>=0||me&&i!==me.i?q:-1)
  },
  bot(s,p,b){
    const f=s.field,i=p.i,offer=f.offers[i]
    if(offer>=0&&!f.yes[i]){
      if(!p.bot||s.time-f.since[i]>1.45+.11*(i%5))return {dash:true,goal:s.players[offer]}
      return {goal:s.players[offer]}
    }
    // One human can see every complete pair except their own. Leave
    // those proposals to the matchmaker and only accept on behalf of bots.
    if(f.host>=0)return {}
    const free=j=>j!==i&&f.links[j]<0&&f.offers[j]<0&&f.back[j]>=0
    if(s.time<4.5+(i%5)*1.65||f.offers.some(n=>n>=0)||f.wrong)return {}
    if(f.links[i]===-1&&f.links.some(k=>k!==-1)&&f.chosen[i]===-1&&s.time<8+i*.86)return {}
    let j
    const chosen=f.chosen[i]
    if(chosen>=0)j=f.back.indexOf(f.back[chosen]^1)
    else{
      const firsts=s.players.filter(q=>free(q.i)&&free(f.back.indexOf(f.back[q.i]^1))&&(f.back[q.i]&1)===0)
      j=firsts[i%firsts.length]?.i
    }
    const q=s.players[j]
    if(!q||!free(j))return {}
    if(s.time<(b.ready||0))return {goal:q}
    if(nominate(s,p)===q){
      if(b.target!==j){b.target=j;b.ready=s.time+.67;return {goal:q}}
      return {fire:true,goal:q}
    }
    const v=face(p,q)
    return {x:v.x*.35,y:v.y*.35,goal:q}
  }
}
