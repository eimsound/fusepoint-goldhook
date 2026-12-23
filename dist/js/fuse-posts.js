// Guard posts beside each bomb site, derived from the floor plan so an edited
// wall never leaves a sentry staring at bricks.
import {W,H,R,mapFor,clear,raycast} from './fuse-map.js'

const {hypot,cos,sin,atan2,PI,min}=Math
const plans=new WeakMap(),GRID=20,APART=85
// side 0 holds a planted charge against rivals from the east, side 1 waits for
// the attack from the west.
function survey(map,side){
  const {walls,sites}=mapFor(map),open=(x,y,pad)=>clear({x,y},{x,y},pad,walls)
  // Places the rivals can be standing in while they approach.
  const lanes=[]
  for(let x=side?GRID*2:W*.6;x<(side?W*.6:W-R);x+=GRID*2)for(let y=GRID*2;y<H;y+=GRID*2)if(open(x,y,R))lanes.push({x,y})
  return sites.map(z=>{
    const found=[]
    for(let x=GRID*2;x<W-R;x+=GRID)for(let y=GRID*2;y<H-R;y+=GRID){
      const p={x,y},far=hypot(x-z.x,y-z.y)
      if(far<45||far>210||(side?x<z.x-70:x>z.x+70)||!open(x,y,R+6)||!clear(p,z,0,walls))continue
      const seen=lanes.filter(q=>(side?q.x<x-60:q.x>x+60)&&clear(p,q,0,walls))
      if(!seen.length)continue
      let cover=0
      for(let i=0;i<8;i++)if(raycast(x,y,cos(i*PI/4),sin(i*PI/4),0,walls).d<56)cover++
      found.push({x,y,seen,score:min(cover,3)*.35-seen.length/lanes.length*3-far/600})
    }
    found.sort((a,b)=>b.score-a.score)
    const posts=[]
    for(const p of found){
      if(posts.length===5)break
      if(posts.some(q=>hypot(p.x-q.x,p.y-q.y)<APART))continue
      // Face the lane where an attacker shows up first.
      const near=p.seen.sort((a,b)=>hypot(a.x-p.x,a.y-p.y)-hypot(b.x-p.x,b.y-p.y)).slice(0,12)
      posts.push({x:p.x,y:p.y,look:atan2(near.reduce((n,q)=>n+q.y-p.y,0),near.reduce((n,q)=>n+q.x-p.x,0))})
    }
    return posts.length?posts:[{x:z.x+(side?35:-35),y:z.y,look:side?PI:0}]
  })
}
export function holds(map,site,side=1){
  const {walls}=mapFor(map)
  if(!plans.has(walls))plans.set(walls,[survey(map,0),survey(map,1)])
  return plans.get(walls)[side][site]
}