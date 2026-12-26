// Both the ray renderer and the authoritative simulation use this same floor plan.
// Keep map data immutable during play. Different rooms may run on different maps.
import {DISTRICTS,terrainRay,terrainClear} from './fuse-terrain.js'
export const W=1200, H=720, R=20
export const WALLS=[]
function box(x,y,w,h,kind) {
  const height=kind==='crate'?59:kind==='gate'?83:111
  WALLS.push({x,y,w,h,kind,height})
}
function pair(x,y,w,h,kind) {box(x,y,w,h,kind);box(x,H-y-h,w,h,kind)}
pair(170,148,78,115,'crate')
pair(365,0,83,121,'wall')
pair(448,62,56,152,'wall')
pair(585,44,72,72,'crate')
pair(646,218,100,72,'gate')
pair(965,158,72,124,'crate')
box(397,282,100,156,'gate')
box(530,318,64,84,'crate')
box(818,289,74,142,'wall')

export const SITES=[{name:'A',x:850,y:155,r:78},{name:'B',x:850,y:565,r:78}]

function town(name,spots,plan){
  return {name,sites:spots.map(([x,y],i)=>({x,y,name:i?'B':'A',r:78})),
    walls:plan.map(([x,y,w,h,kind='wall'])=>({x,y,w,h,kind,height:kind==='crate'?59:kind==='gate'?83:111}))}
}
export const HARBOURS={
  deck:{name:'花火号甲板',walls:WALLS,sites:SITES},
  oasis:town('流金沙城',[[914,140],[786,563]],[
    [186,0,104,168],[178,330,113,132,'gate'],[299,572,117,90,'crate'],
    [388,122,107,213],[454,415,162,74,'gate'],[601,0,87,155,'gate'],
    [611,229,108,111,'crate'],[556,489,60,128],[700,400,60,72,'crate'],[694,658,143,62],[758,118,68,171],
    [827,338,109,110],[958,514,80,133,'crate'],[1010,209,61,94,'crate']
  ]),
  bells:town('花钟小镇',[[764,173],[930,565]],[
    [165,193,102,88,'crate'],[165,450,126,188],[333,56,93,166,'gate'],
    [360,306,167,94],[411,498,110,100,'crate'],[528,0,130,98],
    [559,192,94,96,'crate'],[470,656,72,64,'crate'],[620,412,108,238],[739,274,159,88,'gate'],
    [870,0,110,193],[995,263,64,138,'crate'],[805,470,62,126,'crate']
  ])
}
export const MAPS={...DISTRICTS,...HARBOURS}
const known=id=>typeof id==='string'&&Object.hasOwn(MAPS,id)
export const mapFor=id=>known(id)?MAPS[id]:MAPS.deck
export const mapChoice=id=>known(id)?id:'random'
// The classic rules belong on the nine imported maps.
export const mapPool=classic=>Object.keys(classic?DISTRICTS:MAPS)

// x/y identify the normal axis of the first wall hit, not its tangent.
// dx,dy must have unit length for d to measure world distance.
// A rising tracer may pass above low cover and hit a taller wall behind it.
// The top rail of the perimeter fence reaches 59 units.
export function raycast(x,y,dx,dy,slope=0,walls=WALLS,elev) {
  if(walls.solid)return terrainRay(walls,x,y,dx,dy,slope,elev)
  const eye=32+(elev||0)
  const ix=dx===0?Infinity:1/dx, iy=dy===0?Infinity:1/dy
  const endX=((dx<0?0:W)-x)*ix,endY=((dy<0?0:H)-y)*iy
  let d=Math.min(endX,endY), axis=endX<endY?'x':'y',index=-1
  if(eye+slope*d>59)d=Infinity
  for(let i=0;i<walls.length;i++){
    const w=walls[i]
    if(!dx&&(x<w.x||x>w.x+w.w)||!dy&&(y<w.y||y>w.y+w.h))continue
    const nearX=dx?(w.x+(dx<0?w.w:0)-x)*ix:-Infinity
    const nearY=dy?(w.y+(dy<0?w.h:0)-y)*iy:-Infinity
    // A downward ray can clear the front edge and still hit the lid.
    const top=slope<0?(w.height-eye)/slope:-Infinity
    const entry=Math.max(nearX,nearY,top)
    if(entry>=d||entry<0||eye+entry*slope>w.height+1e-6)continue
    if(dx&&entry>(w.x+(dx<0?0:w.w)-x)*ix)continue
    if(dy&&entry>(w.y+(dy<0?0:w.h)-y)*iy)continue
    index=i;d=entry;axis=entry===top?'z':nearX>nearY?'x':'y'
  }
  return {d,index,axis}
}

// Segment against expanded rectangles. With padding zero this is line of sight,
// otherwise it's a collision-free path for an actor of the specified radius.
export function clear(a,b,pad=0,walls=WALLS){
  if(walls.solid)return terrainClear(walls,a,b,pad)
  const dx=b.x-a.x,dy=b.y-a.y
  // Movement always uses the footprint. An airborne projectile or a
  // launched player may have a genuine line of sight over a low crate.
  if(!pad&&(a.z!=null||b.z!=null||a.air||b.air||a.elev||b.elev)){
    const height=p=>p.z??((p.elev||0)+(p.air||0)+(p.hp==null?10:32-(p.crouch||0)*10))
    const za=height(a),zb=height(b),d=Math.hypot(dx,dy)
    if(d>.001&&Math.max(za,zb)>59)return raycast(a.x,a.y,dx/d,dy/d,(zb-za)/d,walls,za-32).d>=d
  }
  const minX=Math.min(a.x,b.x),maxX=Math.max(a.x,b.x)
  const minY=Math.min(a.y,b.y),maxY=Math.max(a.y,b.y)
  for(const w of walls){
    const l=w.x-pad,r=w.x+w.w+pad,t=w.y-pad,bt=w.y+w.h+pad
    if(maxX<l||minX>r||maxY<t||minY>bt)continue
    if(dx===0||dy===0)return false
    const enter=Math.max(((dx>0?l:r)-a.x)/dx,((dy>0?t:bt)-a.y)/dy)
    const exit=Math.min(((dx>0?r:l)-a.x)/dx,((dy>0?bt:t)-a.y)/dy)
    if(enter<=exit)return false
  }
  return true
}
