import {at,distance,fx,go,grid,near,place,pose,range,shuffle,walk} from '../rules.js'

export const WINDOWS=[at(-7.8,0),at(7.8,0)]
export const basinAt=(s,p)=>s.field.basins[p.i]
export const rainSpot=(s,leak)=>at(leak.x+s.field.wind*1.72,leak.z)
export const ladderAt=(s,p)=>near(s.field.holes,p,1.4,h=>!h.fixed)
export function under(s,p){
  return near(s.field.holes.map(h=>h.fixed?null:rainSpot(s,h)),p,1.05)
}
const windFor=part=>part<=4?0:part===5?1:-1
const storm=(s,n)=>shuffle(s,range(10,i=>grid(i,5,2,2.57,5))).slice(0,n)
export const leaks={
  start(s){
    const f=s.field,n=s.players.length
    s.flood??=0;s.wet??=0;s.progress=3-s.wet
    f.wind=windFor(s.part)
    const positions=s._.storm||storm(s,n)
    s._.storm=s.part<s.parts?storm(s,n):null
    f.holes=positions.map(q=>({...q,fixed:false,fix:0,covered:false}))
    f.basins=s.players.map(()=>({held:true,x:0,z:0,fill:0}))
    for(const p of s.players)place(p,s._.shelter?.[p.i]||at((p.i-(n-1)/2)*1.35,0))
  },
  end(s){s._.shelter=s.players.map(p=>at(p.x,p.z))},
  critical:(s,p)=>s.players.length<=3&&!s.field.preview,
  tick(s,keys,dt){
    const f=s.field,working=new Set()
    for(const p of s.players){
      const k=keys[p.i],b=basinAt(s,p)
      walk(p,k,dt,[-8.7,8.7,-4.65,4.65],7.2)
      if(b.held){
        b.x=p.x;b.z=p.z
        if(near(WINDOWS,p,1.8)&&b.fill>0){b.fill=0;fx(s,'splash',p,0,p.i)}
        if(k.j){
          const pos=under(s,p)||p
          b.held=false;b.x=pos.x;b.z=pos.z;pose(p,'bend')
          fx(s,'step',b,0,p.i)
        }
      }else if(k.j&&distance(p,b)<1.9){
        b.held=true;pose(p,'bend');fx(s,'pick',p,0,p.i)
      }
      const h=ladderAt(s,p)
      if(h&&!b.held&&k.K&&!working.has(h)){
        working.add(h);h.fix=Math.min(2,h.fix+dt);pose(p,'hammer',.2)
        if(h.fix>=2-1e-6){h.fixed=true;fx(s,'repair',h,0,p.i)}
      }
    }
    let rate=-.5
    const used=new Set()
    for(const h of f.holes){
      h.covered=false
      if(h.fixed)continue
      if(!working.has(h))h.fix=0
      const b=near(f.basins,rainSpot(s,h),.98,q=>q.fill<6&&!used.has(q))
      if(b){b.fill=Math.min(6,b.fill+dt);used.add(b);h.covered=true}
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
    if(target.fixed)target=near(f.holes,p,Infinity,h=>!h.fixed&&distance(h,p)<3.1&&!s.players.some(q=>q.i!==p.i&&distance(q,h)<1.75))
    if(!target){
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
