import {at,distance,fx,go,grid,near,place,pose,range,shuffle,walk} from '../rules.js'
import {noteHands,teammatePlaying} from './ice-help.js'

export const RAIN={empty:1.8,fix:1.4,catch:.98,snap:1.05,reach:1.9,capacity:6,repair:2,
  backflow:7.5,unclog:1.1,dry:1.6,rate:.22}
export const WINDOWS=[at(-7.8,0),at(7.8,0)]
export const drainAt=(s,p)=>distance(p,WINDOWS[s.field.drain])<RAIN.empty
export const canDry=s=>s.wet>0&&!s.field.saved&&s.field.clear&&s.field.holes.every(h=>h.fixed)
export const basinAt=(s,p)=>s.field.basins[p.i]
export const rainSpot=(s,leak)=>at(leak.x+s.field.wind*1.72,leak.z)
export const ladderAt=(s,p)=>near(s.field.holes,p,RAIN.fix,h=>!h.fixed)
export function under(s,p){
  return near(s.field.holes.map(h=>h.fixed?null:rainSpot(s,h)),p,RAIN.snap)
}
const windFor=part=>part<=4?0:part===5?1:-1
const storm=(s,n)=>shuffle(s,range(10,i=>grid(i,5,2,2.57,5))).slice(0,n)
export const leaks={
  start(s){
    const f=s.field,n=s.players.length
    s.flood??=0;s.wet??=0;s.progress=3-s.wet
    f.wind=windFor(s.part)
    // The gutters alternate. A crew can choose to clear the next one
    // early or race there after patching the last broken tile.
    f.drain=(s.part-1)%2;f.clear=false;f.pump=0;f.saved=false
    const positions=s._.storm||storm(s,n)
    s._.storm=s.part<s.parts?storm(s,n):null
    f.holes=positions.map(q=>({...q,fixed:false,fix:0,covered:false}))
    f.basins=s.players.map(()=>({held:true,x:0,z:0,fill:0}))
    // The end seats at a full table used to spawn inside a drain. Keep
    // the opening row in the hall and preserve deliberate later positions.
    const spacing=Math.min(1.35,10.8/(n-1))
    for(const p of s.players)place(p,s._.shelter?.[p.i]||at((p.i-(n-1)/2)*spacing,0))
  },
  end(s){s._.shelter=s.players.map(p=>at(p.x,p.z))},
  critical:(s,p)=>!s.field.preview&&(s.players.length<=3||teammatePlaying(s,p)),
  tick(s,keys,dt){
    noteHands(s,keys)
    const f=s.field,working=new Set()
    let pumping=null
    const needPlayer=s.players.some(q=>!q.bot)
    for(const p of s.players){
      const k=keys[p.i],b=basinAt(s,p)
      walk(p,k,dt,[-8.7,8.7,-4.65,4.65],7.2)
      const drop=k.j&&b.held
      if(k.j&&!b.held&&distance(p,b)<RAIN.reach){
        b.held=true;pose(p,'bend');fx(s,'pick',p,0,p.i)
      }
      if(b.held){
        // A basin lifted from the floor is already in the carrier's
        // hands when this frame's draining and rain are evaluated.
        b.x=p.x;b.z=p.z
        if(near(WINDOWS,p,RAIN.empty)&&b.fill>0){b.fill=0;fx(s,'splash',p,0,p.i)}
        if(drop){
          const pos=under(s,p)||p
          b.held=false;b.x=pos.x;b.z=pos.z;pose(p,'bend')
          fx(s,'step',b,0,p.i)
        }
      }
      const h=ladderAt(s,p)
      if(k.K&&drainAt(s,p)&&(!needPlayer||!p.auto)&&(!f.clear||canDry(s))&&!pumping){
        pumping=p;pose(p,'hammer',.2)
      }
      if(h&&!b.held&&k.K&&!working.has(h)){
        working.add(h);h.fix=Math.min(RAIN.repair,h.fix+dt);pose(p,'hammer',.2)
        if(h.fix>=RAIN.repair-1e-6){h.fixed=true;fx(s,'repair',h,0,p.i)}
      }
    }
    // A second set of hands can take over the handle, but cannot make
    // the same second count twice. One picture per storm can be rescued.
    f.pump=pumping?f.pump+dt:0
    if(!f.clear&&f.pump>=RAIN.unclog-1e-6){
      f.clear=true;f.pump=0;s.flood=Math.max(0,s.flood-s.players.length)
      fx(s,'splash',WINDOWS[f.drain],1,pumping.i)
    }else if(canDry(s)&&f.pump>=RAIN.dry-1e-6){
      f.saved=true;f.pump=0;s.wet--;s.progress=3-s.wet
      fx(s,'repair',WINDOWS[f.drain],1,pumping.i)
    }
    let rate=f.clear?-.5:s.time>=RAIN.backflow-1e-6?RAIN.rate*s.players.length:0
    const used=new Set()
    for(const h of f.holes){
      h.covered=false
      if(h.fixed)continue
      if(!working.has(h))h.fix=0
      const b=near(f.basins,rainSpot(s,h),RAIN.catch,q=>q.fill<RAIN.capacity&&!used.has(q))
      if(b){b.fill=Math.min(RAIN.capacity,b.fill+dt);used.add(b);h.covered=true}
      else rate++
    }
    if(!f.preview&&s._.storm&&f.holes.every(h=>h.fixed)){
      // The rain pauses but the clock keeps its 15-second beat. The next
      // wet spots include the incoming crosswind, not the cracks above.
      const shift=windFor(s.part+1)*1.72
      f.preview=s._.storm.map(q=>at(q.x+shift,q.z))
    }
    s.flood=Math.max(0,s.flood+dt*rate)
    if(s.flood>=4*s.players.length-1e-6){
      s.flood=0;s.wet=Math.min(3,s.wet+1);s.progress=3-s.wet
      fx(s,'soak',at(0,0),s.wet)
    }
  },
  bot(s,p,b){
    const f=s.field,bowl=basinAt(s,p)
    if(s.time<.72+p.i*.098)return {}
    let target=f.holes[p.i]
    if(target.fixed){
      // People pick any crack they like. Cover their vacated ladder too,
      // even when it is on the far side of the hall. Never send every
      // available helper to the same remaining ladder.
      target=null
      const spare=s.players.filter(q=>q.auto&&f.holes[q.i].fixed)
      for(const [j,h] of f.holes.entries()){
        if(h.fixed||s.players[j].auto||s.players.some(q=>!q.auto&&distance(q,h)<1.75))continue
        const helper=near(spare,h)
        if(!helper)break
        if(helper.i===p.i){target=h;break}
        spare.splice(spare.indexOf(helper),1)
      }
    }
    if(!target){
      if(!s.players.some(q=>!q.bot)&&p.i===0&&(!f.clear||canDry(s)))return go(p,WINDOWS[f.drain],1.24,{dash:true,hold:true})
      // Empty a used bowl between repairs, leaving the ladder clear.
      if(!bowl.held&&bowl.fill>0)return go(p,bowl,1.1,{fire:true})
      if(bowl.fill>0)return go(p,near(WINDOWS,p),1.18)
      if(f.preview&&s.time>10+.16*p.i)return go(p,f.preview[p.i],.77)
      return go(p,at(f.holes[p.i].x,f.holes[p.i].z*.52),.64)
    }
    if(bowl.held){
      if(bowl.fill>5)return go(p,near(WINDOWS,p),1.33)
      return go(p,rainSpot(s,target),.65,{fire:true})
    }
    return go(p,target,.82,{dash:true,hold:true})
  }
}
