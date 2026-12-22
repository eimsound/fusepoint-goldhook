// The same skinned nian dances at both festivals. Translate party state into its poses.
import {Beast as Nian} from '../feast/views/nian/beast.js'
import {swing,near} from './actors.js'

export class Beast{
  constructor(scene){
    this.lion=new Nian(scene)
    this.lion.group.visible=false
    this.a=Math.PI/2;this.roar=0;this.hurt=0;this.away=0
  }
  update({x,z,face,speed,angry},dt,t){
    const l=this.lion
    this.away=0;this.a=swing(this.a,face,near(7,dt))
    l.group.visible=true;l.group.scale.setScalar(.91)
    if(this.hurt){l.hurt(this.hurt);this.hurt=0}
    this.roar=Math.max(0,this.roar-dt)
    const a=this.a,at={x,y:0,z,a,vx:speed*Math.cos(a),vz:speed*Math.sin(a)}
    l.update(at,{move:this.roar?'spit':'idle',mt:1-this.roar,ml:1,rage:angry},dt,t)
  }
  leave(dt,won){
    this.away+=dt
    const g=this.lion.group,f=Math.min(1,this.away/1.16)
    g.visible=f<1;g.scale.setScalar(.91*(1-f*f))
    g.rotation.y+=dt*(won?9:3)
    g.position.y=won?2*Math.sin(f*Math.PI):0
    if(!won)g.position.z-=dt*9
  }
  dispose(){this.lion.dispose()}
}
