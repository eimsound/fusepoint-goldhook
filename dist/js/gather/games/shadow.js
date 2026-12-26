import {clamp,distance,fx,go,pick,place,pose,walk} from '../rules.js'
import {stencil,castPiece,comparePapers,WIDTH,HEIGHT,standAt,U} from '../stencil.js'
import {noteHands,teammatePlaying} from './ice-help.js'
export const PAPER_MIN=.5
const edge=z=>Math.min(8.25,7.94/(1+.065*z))

// Infer a fit from the ink outlines, not from the correct pose. Compare
// both faces and all quarter-turns against the visible cut on the cloth.
function tracePaper(s,i){
  const art=stencil(s.part,s.players.length)
  let count=0,x=0,y=0
  art.target.forEach((n,j)=>{
    if(n!==i+1)return
    x+=j%WIDTH-WIDTH/2;y+=Math.floor(j/WIDTH)-HEIGHT/2;count++
  })
  const point=standAt(Math.round(x/count)/U,Math.round(y/count)/U)
  let best=null
  for(const flip of [false,true])for(let angle=0;angle<4;angle++){
    let fit=0
    castPiece(art.parts[i],point,angle,flip,j=>{if(art.target[j]===i+1)fit++})
    if(!best||fit>best.fit)best={point,angle,flip,fit}
  }
  return best
}
export const shadow={
  pace:.54,
  start(s){
    const f=s.field,n=s.players.length,art=stencil(s.part,n)
    f.rotation=[];f.flip=[];f.held=0;f.ratio=0
    f.fit=s.players.map(()=>0)
    s._.secret.mask=new Uint16Array(WIDTH*HEIGHT)
    for(const p of s.players){
      const cut=art.parts[p.i]
      const x=cut.home.x+(s._.rng()<.5?-1:1)*(1.4+s._.rng()*1.65)
      const z=clamp(cut.home.z+(s._.rng()<.5?-1:1)*(1.15+s._.rng()*1.4),-4.3,4.3)
      place(p,{x:clamp(x,-edge(z),edge(z)),z},-Math.PI/2)
      f.rotation.push((cut.angle+pick(s,[1,2,3]))%4)
      f.flip.push(s._.rng()<.5)
    }
    // Large centre cuts can already clear their meter after a random
    // quarter turn. Move only those cuts outwards, preserving their pose
    // and the random sequence for the next act.
    const mask=s._.secret.mask
    f.ratio=comparePapers(s,mask,f.fit)
    for(const p of s.players)if(f.fit[p.i]>=PAPER_MIN){
      const home=art.parts[p.i].home
      const dir=Math.sign(p.x-home.x)||1,bound=edge(p.z)
      // The three-person butterfly has a single very broad pair of
      // wings. Test the actual projection again before settling it.
      for(const x of [p.x+dir*2.8,p.x+dir*3.9,-dir*(bound-.4)]){
        p.x=clamp(x,-bound,bound)
        f.ratio=comparePapers(s,mask,f.fit)
        if(f.fit[p.i]<PAPER_MIN)break
      }
    }
  },
  // In a duet, half of a missing ear can still leave the whole picture
  // well short of 80%. Keep assisting until the room can hold its pose.
  critical:(s,p)=>teammatePlaying(s,p)&&(s.field.fit[p.i]<PAPER_MIN||s.field.ratio<.8&&s.field.fit[p.i]<1),
  tick(s,keys,dt){
    noteHands(s,keys)
    const f=s.field
    for(const p of s.players){
      const i=p.i,c=keys[i]
      walk(p,c,dt,[-8.25,8.25,-4.45,4.45],3.95)
      // The hanging screen narrows the reachable strip near the lamp.
      // Keep the registration pin on the lit fabric in every pose.
      const bound=edge(p.z)
      p.x=clamp(p.x,-bound,bound)
      if(c.j||c.k){
        if(c.j)f.rotation[i]=(f.rotation[i]+1)%4
        if(c.k)f.flip[i]=!f.flip[i]
        fx(s,'turn',p,0,i);pose(p,'raise')
      }
      // Tiny magnetic catch at the registration pin lets a keyboard or a
      // thumb settle on the same sample without fighting sub-pixel jitter.
      const home=stencil(s.part,s.players.length).parts[i].home
      if(!c.move&&distance(p,home)<.21){p.x=home.x;p.z=home.z}
    }
    // A small ear or tail used to be optional at a large table. Keep the
    // whole silhouette test, plus a half-fit for each assigned shape.
    f.ratio=comparePapers(s,s._.secret.mask,f.fit)
    f.held=f.ratio>=.8&&f.fit.every(v=>v>=PAPER_MIN)?f.held+dt:0
    if(f.held>=1-1e-6)s._.skip=true
  },
  end:s=>s.field.held>=1-1e-6,
  bot(s,p,b){
    if(s.time<2.6+p.i*.58)return {}
    const f=s.field,i=p.i,{point,flip,angle}=b.fit??=tracePaper(s,i)
    return go(p,point,.145,{fire:f.rotation[i]!==angle,dash:f.rotation[i]===angle&&f.flip[i]!==flip})
  }
}
