import {at,circle,count,fx,place,pose,shuffle,ticked} from '../rules.js'
function close(s,bust){
  const f=s.field
  if(!bust)s.progress+=f.plates
  f.saved=bust?0:f.plates;f.closed=true;f.bust=bust;f.leave=s.time+1.55
  fx(s,bust?'spill':'serve',at(0,0),f.saved)
}
export function resolveDraw(s){
  const f=s.field,n=s.players.length
  if(f.closed)return
  for(let j=0;j<n;j++){
    const i=(s.part-1+f.poll+j)%n
    if(f.requests[i]&&!s.used[i]&&f.plates>0){
      s.used[i]=true;f.plates--;s.progress++;s.insured++
      fx(s,'safe',s.players[i],1,i)
    }
  }
  f.poll++
  const yes=count(f.vote,v=>v===1)
  f.last=yes;f.vote.fill(0);f.requests.fill(false)
  if(yes<=n/2)return close(s,false)
  const more=s._.secret.deck.pop()
  f.cards--
  if(!more)return close(s,true)
  f.plates+=2;f.wins++
  fx(s,'flip',at(0,0),2)
  if(f.wins===4)close(s,false)
}
export const harvest={
  start(s){
    s.used??=s.players.map(()=>false)
    s.insured??=0
    s.field.hold=s.players.map(()=>0)
    const f=s.field
    Object.assign(f,{plates:2,wins:0,cards:5,closed:false,poll:0,vote:s.players.map(()=>0),requests:s.players.map(()=>false)})
    s._.secret.deck=shuffle(s,[true,true,true,true,false])
    for(const p of s.players){
      const q=circle(p.i,s.players.length,6.55,4.3)
      place(p,q,Math.atan2(-q.z,-q.x))
    }
  },
  tick(s,keys,dt){
    const f=s.field
    if(f.closed){if(s.time+dt>=f.leave)s._.skip=true;return}
    for(const p of s.players){
      const i=p.i,c=keys[i]
      if(c.j||c.k){
        f.vote[i]=c.j?1:-1;pose(p,c.j?'raise':'bend')
      }
      f.hold[i]=c.K&&!s.used[i]&&!f.requests[i]?Math.min(1,c.hk/.72):0
      if(f.hold[i]===1){
        f.requests[i]=true;f.vote[i]=-1;pose(p,'hold',.5)
      }
      if(f.requests[i])f.vote[i]=-1
    }
    if(ticked(s.time,dt,(f.poll+1)*3))resolveDraw(s)
  },
  bot(s,p){
    const f=s.field,i=p.i
    if(f.closed)return {}
    const reserve=f.wins>=1&&s.progress+f.plates>=16
    const greedy=s.progress+f.plates+(5-s.part)*4<16||f.wins===1&&(i+s.part)%4===0
    const yes=!reserve&&(f.wins===0||greedy&&f.wins<3)
    if(s.time-f.poll*3<.6+.09*i)return {}
    if(f.vote[i]===1||f.vote[i]===-1&&s.used[i])return {}
    return {fire:yes,dash:!yes,hold:true,goal:at(0,0)}
  }
}
