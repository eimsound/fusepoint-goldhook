// Floor cues use the same instanced marks as the characters. They stay attached
// to the field in either lens, even when a nameplate is off screen.
import {REACH,WIND,handTarget,strikePoint,inspectTarget,distance,passTarget,canCut,rivalBall,jumpThreat} from './rules.js'
import {mx,mz,S} from './actors.js'

const amber='#ffd078',mint='#81daff',red='#ff633e'
export function fieldCues(actors,s,p,arena){
  if(s.phase!=='play'||s.voteTime||s.reveal)return
  const a=actors.pos(p.id),angle=actors.aim
  const ring=(o,r,color,alpha=.9,y=.082)=>actors.marks.put(6,o.x,o.z,r/.88,{c:color,alpha,y})
  const at=q=>({x:mx(q.x),z:mz(q.y)})
  const link=(from,to,color,width=.065,h=.21)=>{
    const dx=to.x-from.x,dz=to.z-from.z,d=Math.hypot(dx,dz)
    if(d<.6)return
    actors.streaks.put(from.x,h,from.z,dx,0,dz,width,color,1,{line:1})
  }
  const point=(q,tint,alpha=1)=>{
    if(!q)return
    const to=actors.pos(q.id)||at(q)
    ring(to,1.08,tint,alpha);link(a,to,tint)
  }
  switch(s.mode){
    case 'loot':
    case 'bomb':{
      const bomb=s.mode==='bomb'
      if(bomb&&p.id!==s.holder){
        const h=s.players.find(q=>q.id===s.holder)
        if(h&&distance(h,p)<=REACH.bomb)ring(a,1.25,p.parry>0?mint:red)
        return
      }
      if(!bomb&&p.bag>=5)link(a,arena.z,amber,.058)
      if(!bomb&&p.dashCd>0)return
      const locked=bomb&&s.t<s.passLock
      if(bomb||p.magnet<=0)ring(a,REACH[s.mode]*S,locked?'#fff':amber,locked?.18:.40)
      const target=handTarget(s,p,Math.cos(angle)||0,Math.sin(angle)||0)
      if(target&&!locked&&(bomb||target.bag))point(target,(bomb?target.parry>0:target.magnet>.48)?red:mint)
      return
    }
    case 'ball':{
      const b=s.ball,ball=arena.at||at(b),near=distance(p,b)<REACH.ball
      if(!near){if(distance(p,b)>310)link(a,ball,'#cfb482',.036);return}
      if(s.t<b.trapUntil&&b.last!==p.id){ring(ball,1.3,red);return}
      const cut=canCut(s,p)
      ring(a,REACH.ball*S,cut?mint:amber,.58)
      if(cut&&!p.dashCd)point(b,mint)
      if(!p.charge){
        const mate=!rivalBall(s,p)&&passTarget(s,p)
        if(mate&&!p.dashCd)ring(actors.pos(mate.id)||at(mate),1.13,'#97fcff',.84)
        return
      }
      const goal=at(s.zones[1-p.team]),g=angle??Math.atan2(goal.z-ball.z,goal.x-ball.x)
      const x=Math.cos(g),z=Math.sin(g),length=3+p.charge*6
      const to={x:ball.x+x*length,z:ball.z+z*length},color=p.charge>.67?mint:amber
      link(ball,to,color,.095,.42)
      for(const side of [-1,1])actors.streaks.put(to.x,.42,to.z,-x*.87+z*.44*side,0,-z*.87-x*.44*side,.13,color,1.4)
      return
    }
    case 'boss':{
      if(!s.boss)return
      if(p.fireCd<=0){
        const hit=strikePoint(p,s.boss),to=at(hit)
        ring(to,REACH.bolt*S,hit.inRange?amber:red,.8)
        link(a,to,hit.inRange?amber:red)
      }
      if(!p.dashCd){
        const q=inspectTarget(s,p)
        if(q)ring(at(q),q.r?S*q.r:1.08,mint)
      }
      return
    }
    case 'zone':{
      const troop=s.squads.find(q=>q.owner===p.id)
      if(troop){
        ring(at(troop),.95,amber)
        if(troop.ttl>12||p.fireCd>p.fireMax-.65)link(at(troop),at({x:troop.targetX,y:troop.targetY}),amber)
      }
      for(const z of s.zones)if(z.raider===p.id||z.raider&&z.team===p.team)link(a,at(z),z.raider===p.id?mint:red,.13)
      return
    }
    case 'race':{
      const gate=s.zones[p.next-1],g=Math.atan2(mz(gate.y)-a.z,mx(gate.x)-a.x)
      const hazard=jumpThreat(s,p)
      if(hazard)ring(at(hazard),hazard.r*S,red)
      // A short chevron stays visible in the scrum and turns at the gate.
      actors.marks.put(5,a.x,a.z,2.3,{c:hazard?red:amber,turn:-Math.PI/2-g,y:.14})
      if(p.wind>0)actors.marks.put(3,a.x,a.z,1.66,{c:p.wind>=WIND?mint:amber,a:p.wind,y:.11})
      return
    }
    case 'rhythm':{
      const pad=s.zones[0]
      if(distance(p,pad)>pad.r)link(a,at(pad),amber,.092,.65)
      else ring(a,1.25,Math.abs(s.beat.time)<=s.beat.perfect?mint:amber,.94,a.y+.08)
    }
  }
}
