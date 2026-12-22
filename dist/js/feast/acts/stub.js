// Playable placeholder so the full match runs while an act is being built.
import {unit} from '../core.js'
export function stub(id,name,line,seconds){
  return {id,name,line,seconds,
    level(rng,count){
      const solids=[]
      for(let i=0;i<14;i++){
        const a=rng()*6.283,r=7+rng()*11
        solids.push({x:Math.cos(a)*r,y:0,z:Math.sin(a)*r,w:1.6+rng()*2,h:1+rng()*1.6,d:1.6+rng()*2,kind:'crate'})
      }
      const spawns=Array.from({length:Math.max(10,count)},(_,i)=>{const a=i*.6283;return {x:Math.cos(a)*4,y:0,z:Math.sin(a)*4,a}})
      return {w:44,d:44,floor:0,solids,spawns}
    },
    start(s,api){for(let i=0;i<20+s.players.length*2;i++)drop(s,api)},
    tick(s,api){if(s.items.length<18)drop(s,api)},
    onPick(s,api,p){api.score(p,1);return true},
    bot(s,api,p){
      const item=api.near(p,s.items),foe=api.near(p,s.players,q=>!q.down,6)
      if(foe&&p.dashCd<=0&&api.rng()<.03){const [x,z]=unit(foe.x-p.x,foe.z-p.z);return {x,y:z,ax:x,ay:z,dash:true}}
      return api.steer(p,item||{x:0,z:0},{fire:!!foe&&api.rng()<.04})
    },
    hint:()=>line
  }
}
function drop(s,api){
  const {w,d}=s._.level
  api.item(api.pick(['fish','bun','orange','envelope']),(api.rng()-.5)*(w-4),0,(api.rng()-.5)*(d-4))
}
