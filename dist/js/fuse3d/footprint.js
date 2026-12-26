// The district maps contain stairs, split levels and ramps. Follow the
// collision floor near each effect, with an independent LOS sample per
// vertex. A door or a shattered panel invalidates the cached footprint.
import * as T from '../../vendor/three.js'
import {PLAYER,FLOOR} from '../solid.js'
import {EDGE_PAD} from '../play/telegraph.js'
import {clear} from '../fuse-map.js'
import {U} from './surface.js'

const RISE=1.5
export function floorAt(walls,x,z,y){
  const solid=walls.solid
  if(!solid)return y
  const h=solid.ray(x,y+RISE,z,0,-1,0,2*RISE,PLAYER)
  return solid.face>=0&&solid.ny>=FLOOR?y+RISE-h:null
}

// A fire cloud is a sphere tested against feet. No tongues of flame on
// the far side of a wall or floating over a drop, even on the harbour maps.
export function fireFloor(walls,fire,x,z){
  const y=floorAt(walls,x,z,fire.elev*U)
  if(y===null)return null
  const p={x:x/U,y:z/U,elev:y/U,hp:1}
  if(Math.hypot(p.x-fire.x,p.y-fire.y,p.elev-fire.elev)>=fire.radius||!clear(p,fire,0,walls))return null
  return y
}

export class Footprints{
  constructor(walls,capacity){
    this.walls=walls;this.cache=[]
    this.grid=16
    const side=this.grid+1
    this.pixels=new Float32Array(side*side*capacity*4)
    this.texture=new T.DataTexture(this.pixels,side,side*capacity,T.RGBAFormat,T.FloatType)
  }
  frame(a){
    this.solids=(a.broken||[]).join(',')+'|'+(a.doors||[]).map(q=>Math.round(q.f*8)).join(',')
  }
  write(i,v,s){
    const x=v.origin.getX(i),z=v.origin.getZ(i),r=v.axes.getX(i),d=v.axes.getY(i)
    const cos=v.axes.getZ(i),sin=v.axes.getW(i),line=v.profile.getX(i)
    const {source,kind,base,offset=0}=s
    const key=[this.solids,kind,base,offset,source.elev,x,z,r,d,cos,sin,line].join('/')
    if(key===this.cache[i])return
    this.cache[i]=key
    const size=this.grid+1,a=this.pixels,ground=base*U
    const p={x:0,y:0,elev:0,hp:1},q={...source}
    if(kind==='he')q.z=source.elev
    if(kind==='inferno')q.hp=1
    for(let row=0,n=i*size*size*4;row<size;row++)for(let col=0;col<size;col++,n+=4){
      const u=(col/this.grid*2-1)*(r+EDGE_PAD),w=(row/this.grid*2-1)*(d+EDGE_PAD)
      const X=x+u*cos-w*sin,Z=z+u*sin+w*cos
      const y=floorAt(this.walls,X,Z,ground)
      const delta=y===null?0:y-ground
      a[n]=delta
      a[n+2]=kind==='fire'||kind==='he'?delta+offset:0
      p.x=X/U;p.y=Z/U;p.elev=(ground+delta)/U
      if(kind==='earth'){
        const closest=Math.min(line,Math.max(-line,u))
        q.x=(x+closest*cos)/U;q.y=(z+closest*sin)/U
      }
      const blocked=y===null||Math.abs(delta)>=RISE
      const open=!blocked&&(kind==='earth'||kind==='inferno'?clear(q,p,0,this.walls):clear(p,q,0,this.walls))
      a[n+1]=open?1:0
    }
    this.texture.needsUpdate=true
  }
}
