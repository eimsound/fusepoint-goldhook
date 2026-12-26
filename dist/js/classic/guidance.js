// Local action previews use the same selectors and distances as modes.js.
// Target brackets name a single recipient. Only a dashed line means reach.
import {REACH,MAGNET,BANK,TOWER,canRibbon,guardedBag,canParry,handTarget,strikePoint,inspectReady,distance,passTarget,shotTarget,canCut,rivalBall,jumpThreat,nextDrum} from './rules.js'
import {ACTION,AIM,READY,HAZARD,BLOCKED} from '../play/telegraph.js'
import {mx,mz,S} from './actors.js'

const at=q=>({x:mx(q.x),z:mz(q.y)})
export function fieldCues(actors,s,p,arena){
  if(s.phase!=='play'||s.voteTime||s.reveal)return
  const a=actors.pos(p.id),here=at(p),angle=actors.aim,c=arena.cues
  const point=(q,color,protectedNow=false)=>{
    const to=q.id==null?at(q):actors.pos(q.id)||at(q)
    c.disc(to,1.06,{style:protectedNow?'charge':'target',color})
    c.arrow(a,to,{style:'route',width:.21,color,alpha:.86})
  }
  switch(s.mode){
    case 'loot':
    case 'bomb':{
      const bomb=s.mode==='bomb'
      if(bomb&&p.id!==s.holder){
        const h=s.players.find(q=>q.id===s.holder)
        if(h&&distance(h,p)<=REACH.bomb&&p.parry<=0&&s.t>=s.passLock-.18&&canParry(s,p)){
          c.disc(a,1.19,{style:'target',color:p.dashCd>0?BLOCKED:READY})
        }
        return
      }
      if(!bomb&&p.bag){
        const z=s.zones[0]
        c.arrow(a,arena.z,{color:ACTION,style:'route',alpha:.71,width:.26})
        if(z.next)c.arrow(arena.z,at(z.next),{color:ACTION,width:.22,alpha:.8})
        if(p.bag>=BANK.minimum&&(!p.fireCd||p.magnet>MAGNET.unguarded))
          c.disc(arena.z,(z.r+BANK.extra)*S,{style:'range',color:READY,alpha:.86})
      }
      if(p.magnet>0){
        const guard=p.magnet>MAGNET.unguarded
        c.disc(here,MAGNET.reach*S,{style:'charge',color:guard?READY:ACTION,progress:p.magnet/MAGNET.span,alpha:.72})
        if(guard)c.disc(a,1.23,{style:'target',color:READY})
      }
      if(!bomb&&p.dashCd>0)return
      const locked=bomb&&s.t<s.passLock
      if(locked)return
      const target=handTarget(s,p,Math.cos(angle)||0,Math.sin(angle)||0)
      if(!(p.magnet>0)&&(bomb||target?.bag))c.disc(here,REACH[s.mode]*S,{color:AIM,alpha:bomb?.47:.42})
      if(target&&(bomb||target.bag)){
        const blocked=bomb?target.parry>0:guardedBag(target)
        point(target,blocked?HAZARD:READY,blocked)
      }
      return
    }
    case 'ball':{
      const b=s.ball,ball=arena.at||at(b),d=distance(p,b)
      if(b.restartAt>s.t||s.golden&&s.teams[0]!==s.teams[1])return
      if(b.passTo===p.id){
        c.arrow(ball,a,{color:READY,style:'route',width:.24,alpha:.87})
        c.disc(a,1.16,{style:'target',color:READY})
        return
      }
      if(d>=REACH.ball){
        if(d>310)c.arrow(a,ball,{color:ACTION,style:'route',width:.18,alpha:.53})
        else c.disc(here,REACH.ball*S,{color:AIM,alpha:.48})
        return
      }
      if(s.t<b.trapUntil&&b.last!==p.id){
        c.disc(ball,1.3,{style:'charge',color:BLOCKED,progress:b.trapUntil-s.t})
        return
      }
      const cut=canCut(s,p)&&!p.dashCd
      c.disc(here,REACH.ball*S,{color:cut?READY:ACTION,alpha:.63})
      if(cut)point(b,READY)
      if(!p.charge){
        const mate=!rivalBall(s,p)&&passTarget(s,p,Math.cos(angle)||0,Math.sin(angle)||0)
        if(mate&&!p.dashCd)point(mate,READY)
        return
      }
      const goal=at(shotTarget(s,p)),g=angle??Math.atan2(goal.z-mz(b.y),goal.x-mx(b.x))
      const length=2.6+p.charge*4.7
      c.arrow(ball,{x:ball.x+Math.cos(g)*length,z:ball.z+Math.sin(g)*length},
        {width:.22+.15*p.charge,color:p.charge>.65?READY:ACTION,y:.18})
      return
    }
    case 'boss':{
      if(!s.boss)return
      if(p.fireCd<=0){
        const hit=strikePoint(p,s.boss),to=at(hit)
        const color=hit.inRange?ACTION:BLOCKED
        c.disc(to,REACH.bolt*S,{color,alpha:hit.inRange?.8:.54})
        c.arrow(a,to,{color,alpha:.65,style:'route'})
      }
      const q=inspectReady(s,p)
      if(q)c.disc(at(q),q.r?S*q.r:1.08,{style:'target',color:READY})
      return
    }
    case 'zone':{
      const troop=s.squads.find(q=>q.owner===p.id)
      if(troop){
        c.disc(at(troop),.95,{style:'target',color:ACTION})
        if(troop.ttl>12||p.fireCd>p.fireMax-.65)c.arrow(at(troop),at({x:troop.targetX,y:troop.targetY}),{style:'route',alpha:.69})
      }
      for(const z of s.zones){
        if(z.gunner&&z.team===p.team&&distance(z,p)<=z.r)c.disc(a,1.15,{style:'charge',color:READY,progress:z.repair||0})
        if(z.raider&&z.team===p.team&&distance(z,p)<TOWER.guard*1.45)
          c.disc(at(z),TOWER.guard*S,{color:READY,alpha:.78})
        if(z.raider===p.id||z.raider&&z.team===p.team)c.arrow(a,at(z),{color:z.raider===p.id?READY:HAZARD,width:.29})
      }
      return
    }
    case 'race':{
      const gate=at(s.zones[p.next-1]),g=Math.atan2(gate.z-a.z,gate.x-a.x)
      const hazard=jumpThreat(s,p)
      const lead=Math.min(2.46,Math.hypot(gate.x-a.x,gate.z-a.z))
      if(p.returnUntil>s.t){
        c.arrow(a,gate,{style:'route',width:.36,y:.16,color:READY})
        c.disc(gate,s.zones[p.next-1].r*S,{style:'target',color:READY})
      }else c.arrow(a,{x:a.x+lead*Math.cos(g),z:a.z+lead*Math.sin(g)},{width:.32,y:.14,color:hazard?HAZARD:ACTION})
      if(p.wind>0)c.disc(a,1.54,{style:'charge',color:canRibbon(s,p)?READY:p.draft?AIM:ACTION,progress:p.wind,y:.11})
      return
    }
    case 'rhythm':{
      if(s.beat.finished)return
      const pad=s.zones[0],upcoming=nextDrum(s.beat)
      if(upcoming){
        const color=upcoming.note===3?ACTION:upcoming.note===2?'#83caff':'#ff9275'
        c.disc(at(upcoming),pad.r*S,{style:'range',color,alpha:.89})
        if(distance(p,pad)<=pad.r)c.arrow(at(pad),at(upcoming),{style:'route',color,width:.2,alpha:.57})
      }
      if(distance(p,pad)>pad.r)c.arrow(a,at(pad),{color:ACTION,style:'route',width:.24,y:.65})
      else if(Math.abs(arena.left(s))<=s.beat.perfect)c.disc(a,1.25,{style:'target',color:AIM,y:a.y+.08})
    }
  }
}
