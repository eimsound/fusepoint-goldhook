// Positions only. The buildings live in town.blend and the game pieces in party.blend.
import {districts,facade} from '../kit/town.js'
import {batch,place,commit,lacquer} from './sculpt.js'
import {mx,mz} from './actors.js'
import {TEAM} from './decals.js'

const SCENERY=new Set(['stand','rail','festoon','pole','deck','plaque','playhouse','pyro','barge','fort'])
const HUES=['#ff3a5e','#ff9a1f','#ffd83a','#3fd07a','#35b6ff','#b06aff']
const SIGNS={
  loot:[3.36,-12.15,3.25],bomb:[4.62,-10.44,3],ball:[4.35,-11.79,2.93],
  boss:[5.35,-13.11,3.32],rhythm:[5.36,-11.8,4.86]
}
// A continuous low parapet follows the same rounded rectangle as the physics.
function perimeter(add) {
  const sx=12.875,sz=6.875,r=2.54
  function rail(x,z,u,v){
    const a=Math.atan2(v-z,u-x),d=Math.hypot(u-x,v-z)
    add('rail',(x+u)/2,0,(z+v)/2,-a,[d/2,z+v>12?.58:1,1])
  }
  for(const k of [-1,1]){
    for(let i=0;i<13;i++)rail((i/6.5-1)*sx,k*(sz+r),((i+1)/6.5-1)*sx,k*(sz+r))
    for(let i=0;i<7;i++)rail(k*(sx+r),(i/3.5-1)*sz,k*(sx+r),((i+1)/3.5-1)*sz)
    for(const h of [-1,1])for(let i=0;i<3;i++){
      const t=i*Math.PI/6,a=(i+1)*Math.PI/6
      rail(k*(sx+r*Math.cos(t)),h*(sz+r*Math.sin(t)),k*(sx+r*Math.cos(a)),h*(sz+r*Math.sin(a)))
    }
  }
}

export function arrange(arena,s){
  const mode=s.mode,sites=[],lights=[],fans=[],groups=new Map()
  const town=(...row)=>sites.push(row)
  function add(key,x,y,z,ry=0,scale=1,color){
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push([x,y,z,{ry,s:scale,c:color}])
  }
  const roof=mode==='bomb',river=mode==='rhythm',drop=roof?-6.5:river?-.82:0
  perimeter(add)
  // Separate playable apron and background. The front row stays below the lens.
  if(roof||river){
    for(let i=-4;i<=4;i++)for(let j=-3;j<=3;j++){
      if(Math.abs(i)===4||Math.abs(j)===3)add('deck',4*i,0,4*j)
    }
  }
  const facades=['home','inn','courtyard','balcony','bell','arcade','home']
  for(let i=-4;i<=4;i++){
    town(facades[(i+7)%7],i*7.7,drop,-22.5-(i%2)*1.3,0,1.08)
    if(arena.rich)town(facades[(i+11)%7],i*8.4+2,drop,-30,.08,1.39)
  }
  for(const k of [-1,1]){
    for(let j=-2;j<=1;j++){
      const z=1+j*7.36
      town(facades[2+j+(k>0?2:0)],k*23.1,drop,z,-k*1.57)
      town(j%2?'persimmon':'pine',k*19.83,drop,z-2,0,1.1)
    }
    for(const x of [5,11]){
      add('festoon',k*x,4.1,-12.42)
      lights.push([x*k,-10.42,4.7,1.5])
    }
    for(const x of [2,8,14])add('pole',k*x,0,-12.42,0,.8)
    // Strings on the far side only. A string at the near edge would cover players.
    for(const z of [-6,0,6]){
      add('festoon',k*18.1,3.6,z,Math.PI/2)
      lights.push([k*16.7,z,3.8,1.25])
    }
    for(const z of [-9,-3,3,9])add('pole',k*18.1,0,z,0,.71)
    if(!river&&!roof){
      for(const z of [-6,-1.7,3,7.4]){
        if(mode==='ball'&&Math.abs(z)<5)continue
        town(k>0?'indigo':'vermilion',k*18.98,0,z,-k*Math.PI/2,1.03)
      }
    }
    for(let j=0;j<6;j++){
      const x=k*(5.55+j*1.19)
      fans.push([x,mode==='zone'?-15.12:-10.59,-.16*k,mode==='zone'?3.29:0])
      if(mode!=='zone'&&!(mode==='ball'&&j>0&&j<5))fans.push([k*16.53,-6.1+j*2.4,-k*1.54,0])
      if(!roof&&!river)fans.push([k*(j+.55)*2.12,12.8,Math.PI,0])
    }
    town('pine',k*15.68,drop,-13.3,.12*k,1.31)
    town('persimmon',k*13.69,drop,-15.2,.16*k,1.48)
    if(!river&&!roof)town('snowman',k*13.72,0,-10.84,-k*.43,.87)
  }
  const sign=SIGNS[mode]
  if(sign)add('plaque',0,sign[0],sign[1],0,[sign[2],1,1])
  switch(mode){
    case 'loot':
      town('gate',0,0,-12.86)
      for(const k of [-1,1]){
        town('inn',k*8.67,0,-15.53)
        for(let i=0;i<3;i++){
          town('gift',k*(3.2+i*.65),0,-10.78-i%2*.44,.12*k,1.31)
          add('ingot',k*(3.2+i*.65),.91,-10.78-i%2*.44,.17*k,.85)
        }
        add('treasure',k*12.3,.05,-12.74,0,1.05)
      }
      break
    case 'bomb':
      town('gate',0,0,-11.19,0,[.96,1.26,1])
      for(const k of [-1,1]){
        for(const x of [3,7,12.8])add('pyro',x*k,0,-11.49,-.25*k)
        for(const z of [-4,3])add('pyro',k*16.43,0,z,-k*1.52)
        town('bell',k*9.8,drop,-17.2,0,1.34)
        town('balcony',k*2.8,drop,-18.3)
      }
      break
    case 'ball':
      town('gate',0,0,-12.57,0,[1.14,1.22,1])
      s.zones.forEach((g,i)=>{
        add('goal',mx(g.x),0,mz(g.y),i?0:Math.PI,g.r/84,TEAM[i])
        add('pole',i?15.6:-15.6,0,-11.7)
      })
      fans.length=0
      for(const k of [-1,1]){
        town('arcade',k*9.17,0,-16.47)
        for(let i=0;i<3;i++){
          const x=k*(2.08+i*4)
          add('stand',x,0,-10.5)
          for(let j=0;j<4;j++)for(let r=0;r<2;r++)fans.push([x+j*.99-1.51+r*.19,-10.49-r*.96,-k*.05,.36+r*.36])
        }
      }
      break
    case 'boss':
      add('playhouse',0,0,-15.5)
      for(const k of [-1,1]){
        town('bell',k*9.08,0,-16.39,0,1.12)
        for(const x of [2.69,4.03])add('drum',x*k,.62,-11.41)
      }
      break
    case 'zone':
      for(let i=-4;i<=4;i++)add('fort',4*i,0,-15.06)
      town('gate',0,0,-14.83,0,1.09)
      for(const k of [-1,1]){
        town('bell',k*16.53,0,-15.08)
        for(const x of [4.4,10.2])add('pole',x*k,0,-11.7)
        for(const [x,z,n] of [[16.9,-6.3,1],[17.1,-3.6,1],[17,3.4,2],[16.9,6.2,1]]){
          for(let j=0;j<n;j++)add('chess',k*x,.57*j,z,0,1,TEAM[k>0?1:0])
        }
      }
      for(const z of s.zones)add('tower',mx(z.x),0,mz(z.y)-1.75)
      break
    case 'race':{
      const gates=arena.gates(s),n=gates.length
      gates.forEach((z,i)=>{
        const a=gates[(i+n-1)%n],c=gates[(i+1)%n],u=Math.hypot(z.x-a.x,z.y-a.y)||1,v=Math.hypot(c.x-z.x,c.y-z.y)||1
        const heading=Math.atan2((z.y-a.y)/u+(c.y-z.y)/v,(z.x-a.x)/u+(c.x-z.x)/v)
        add('raceGate',mx(z.x),0,mz(z.y),-heading,[1,1,z.r/64],HUES[i%HUES.length])
      })
      town('gate',0,0,-13.6)
      for(const k of [-1,1]){
        town('arcade',k*8.86,0,-16)
        add('carp',k*3.05,3.4,-10.72,k>0?Math.PI:0,1.22)
        add('carp',k*17.42,3.05,-3.42,.68*k,1.46)
      }
      break
    }
    case 'rhythm':
      add('playhouse',0,0,-14.19)
      for(const k of [-1,1]){
        add('barge',k*9.66,-.38,-15.98,-.22*k)
        for(let i=0;i<8;i++)add('lily',k*(17.9+arena.rng()*1.73),-.8,i*2.13-7.73)
      }
      break
  }
  // Keep the architecture and the gold spectator benches in cooler shade.
  // The playable collectibles, gates, towers and goal rims retain full light.
  const street=facade(),shade=lacquer(),first=arena.root.children.length
  street.color.setRGB(.64,.7,.79);shade.color.setRGB(.56,.625,.725)
  arena.mats.push(street,shade)
  districts(arena.root,sites)
  for(let i=first;i<arena.root.children.length;i++)arena.root.children[i].material=street
  for(const [key,list] of groups){
    const m=batch(key,list.length)
    if(SCENERY.has(key))m.material=shade
    list.forEach((args,i)=>place(m,i,...args))
    commit(m,list.length);m.computeBoundingSphere();m.frustumCulled=true
    arena.root.add(m)
  }
  arena.crowd(fans)
  return lights
}
