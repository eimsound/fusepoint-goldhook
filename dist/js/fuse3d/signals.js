// First-person effects use world depth, the room's sight checks and the
// viewer's current floor. No screen-space target is created behind cover.
import * as THREE from '../../vendor/three.js'
import {Telegraphs,HAZARD,ACTION,READY,AIM} from '../play/telegraph.js'
import {mapFor,clear} from '../fuse-map.js'
import {AREA,TRAIL_TIME,smokeBetween,blastSlice,eyes,canReachCharge} from '../fuse-round.js'
import {Footprints} from './footprint.js'
import {U} from './surface.js'

const point=o=>({x:o.x*U,z:o.y*U})
const end=o=>({x:o.tx*U,z:o.ty*U})
const floor=o=>(o.elev||0)*U+.042
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)<445

export class FieldSignals{
  constructor(scene,map){
    const walls=this.walls=mapFor(map).walls
    const flat=Array.isArray(walls),capacity=64
    this.cues=new Telegraphs(scene,capacity,flat?{max:walls.length,barriers:true,platform:new THREE.Vector2()}:
      {surface:new Footprints(walls,capacity)})
    this.cues.mesh.layers.set(1)
    if(flat)this.cues.cover(walls.map(o=>({x:(o.x+o.w/2)*U,z:(o.y+o.h/2)*U,w:o.w*U,d:o.h*U})),()=>true)
  }
  visible(s,me,q){
    return !me.dead&&!(me.flash>.35)&&near(me,q)&&clear(me,q,0,this.walls)&&!smokeBetween(s,me,q)
  }
  seesTrail(s,me,line){
    if(this.visible(s,me,line))return true
    // A dash can cross an opening while both ends are behind cover.
    const dx=line.tx-line.x,dy=line.ty-line.y
    const steps=Math.max(2,Math.ceil(Math.hypot(dx,dy)/36))
    for(let i=steps;i>0;i--)if(this.visible(s,me,{x:line.x+dx*i/steps,y:line.y+dy*i/steps,elev:line.elev}))return true
    return false
  }
  // Only a detonation event can leave an imprint. The radius of an HE
  // sphere on a player's plane changes if the explosion is above them.
  burst(s,me,e,age){
    const visible=e.kind==='earth'?this.seesTrail(s,me,e):this.visible(s,me,e.kind==='he'?{...e,z:e.elev}:e)
    if(!visible)return
    const q=point(e),c=this.cues,owner=s.players.find(p=>p.id===e.pid)
    const he=e.kind==='he'
    const surface={kind:e.kind,source:e,base:(he?me:e).elev||0,offset:he?(eyes(me)+21-e.elev)*U:0}
    const opt={age,cover:1,surface,color:owner?.team===me.team?ACTION:HAZARD,y:floor(e)}
    if(e.kind==='earth')c.impact(q,AREA.earth*U,{...opt,end:end(e)})
    if(e.kind==='inferno')c.impact(q,AREA.inferno*U,opt)
    if(he)c.impact(q,(c.surface?AREA.he:blastSlice({z:e.elev},me))*U,{...opt,y:floor(me)})
  }
  update(s,me,fx,dt){
    const c=this.cues,a=s.raid
    if(s.phase!=='play'||a?.winner>=0||!a||me.dead||me.flash>.35){c.clear();return}
    c.surface?.frame(a)
    c.begin()
    const canSee=q=>this.visible(s,me,q)
    for(const q of a.trails||[]){
      if(!this.seesTrail(s,me,q))continue
      const friendly=q.team===me.team
      c.lane(point(q),end(q),AREA.earth*U,{style:friendly?'charge':'warn',color:friendly?ACTION:HAZARD,
        surface:{source:q,kind:'earth',base:q.elev||0},cover:1,alpha:friendly?.42:.93,progress:1-q.ttl/TRAIL_TIME,y:floor(q)})
    }
    for(const q of a.clouds||[]){
      if(q.kind!=='fire'||!canSee(q))continue
      const owner=s.players.find(p=>p.id===q.owner),friendly=owner?.team===me.team
      c.disc(point(q),q.radius*U,{style:friendly?'range':'live',color:friendly?AIM:HAZARD,
        surface:{source:q,kind:'fire',base:q.elev||0},progress:Math.min(1,q.ttl),alpha:friendly?.53:.94,y:floor(q),cover:1})
    }
    for(const g of a.grenades||[]){
      if(!canSee(g))continue
      // The short wake ends at the device. A bounce changes the wake on
      // the same tick. A decoy doesn't identify itself to the enemy.
      const x=g.x*U,y=g.z*U,z=g.y*U
      const speed=Math.hypot(g.vx,g.vy,g.vz)
      const length=Math.min(.059,28/Math.max(1,speed))*U
      if(speed>36)fx.sprites.put(1,x-g.vx*length,y-g.vz*length,z-g.vy*length,.82,x,y,z,.024,2.3,1.85,.76)
      if(g.kind==='he'&&g.time<.55&&s.players.find(q=>q.id===g.owner)?.team!==me.team){
        // Moving grenades have no locked landing point. Mark the object
        // itself until it bursts, never a speculative damage circle.
        const k=1-g.time/.55
        fx.sprites.put(2,x,y+.13,z,.8,0,0,0,.18+.115*k,3.3,1.2,.25)
      }
    }
    if(a.charge&&a.attacker!==me.team&&canSee(a.charge)){
      const inReach=canReachCharge(me,a.charge,this.walls)
      c.disc(point(a.charge),AREA.defuse*U,{style:inReach?'charge':'range',color:inReach?READY:AIM,
        surface:{source:a.charge,kind:'charge',base:a.charge.elev||0},progress:a.defuse||1,alpha:inReach?1:.72,y:floor(a.charge),cover:1})
    }
    c.end(dt)
  }
  clear(){this.cues.clear()}
  dispose(){this.cues.dispose()}
}
