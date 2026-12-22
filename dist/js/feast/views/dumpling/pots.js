// The two hotpots. They crack, lean, leak and finally tip over with the score.
import * as THREE from '../../../../vendor/three.js'
import {ornament} from '../../../kit/lantern.js'
import {POTS} from '../../acts/dumpling.js'
import {enamelMaterial,freeMaterial,seeThrough,soupMaterial} from './surfaces.js'

const TAU=Math.PI*2
export class Pots{
  constructor({root,k,time,bits,fx,hero}){
    Object.assign(this,{bits,fx})
    this.pots=POTS.map((at,t)=>{
      const side=t?-1:1,group=new THREE.Group(),pivot=new THREE.Group();group.position.set(at.x+side*2.3,0,at.z);pivot.add(group);root.add(group)
      const body=new THREE.Group();body.position.x=-side*2.3;group.add(body)
      const enamel=seeThrough(enamelMaterial(null,k.china.envMap),hero,true)
      body.add(ornament(t?'jadePot':'redPot',enamel))
      const soup=seeThrough(soupMaterial(time,t?{base:'#e4cd8c',oil:'#f0dfa6',deep:'#c9ad66',boil:.75,scale:1.2}:{base:'#c42a12',oil:'#ff8a2c',deep:'#6b0a06',boil:.85,scale:1.2}),hero,true)
      const pool=new THREE.Mesh(new THREE.RingGeometry(.7,2.94,64,1),soup);pool.rotation.x=-Math.PI/2;pool.position.y=2.26;body.add(pool)
      const float=ornament('garnish',k.food);float.position.y=2.26;body.add(float)
      const shape=new THREE.CircleGeometry(1,72),p=shape.attributes.position;for(let i=1;i<p.count;i++){const a=Math.atan2(p.getY(i),p.getX(i)),n=1+Math.sin(a*3+t)*.12+Math.sin(a*7)*.06+Math.cos(a*11)*.03;p.setXY(i,p.getX(i)*n,p.getY(i)*n)}
      const flood=new THREE.Mesh(shape,soup);flood.rotation.x=-Math.PI/2;flood.position.set(at.x+side*7,.035+t*.004,at.z);flood.visible=false;flood.receiveShadow=true;root.add(flood)
      return {t,side,at,group,body,enamel,soup,pool,float,flood,hp:100,shown:100,hit:0,fall:0,leak:0,anger:0}
    })
  }
  event(e){
    if(e.type==='erupt'){const p=this.pots[e.t];p.anger=1.6}
    if(e.type==='clang'||e.type==='ping'){const p=this.pots[e.t];p.hit=Math.max(p.hit,e.type==='clang'?1:.35)}
    if(e.type==='ko')this.pots[e.t].fall=.001
  }
  update(act,dt,t){
    for(const p of this.pots){
      const hp=act.hp?.[p.t]??100;if(hp<p.hp)p.hit=Math.max(p.hit,.3);p.hp=hp
      p.shown+=(hp-p.shown)*Math.min(1,dt*3);p.hit=Math.max(0,p.hit-dt*3.2);p.anger=Math.max(0,p.anger-dt)
      const hurt=1-p.shown/100,u=p.enamel.userData.u;u.uHurt.value=THREE.MathUtils.smoothstep(hurt,.08,.95);u.uHit.value=p.hit*.5;u.time.value=t
      if(act.win===1-p.t&&!p.fall)p.fall=.001
      const rattle=(p.hit*.045+hurt*hurt*.012+p.anger*.05)*(p.fall?0:1)
      let lean=hurt*.05
      if(p.fall){p.fall=Math.min(1,p.fall+dt*.95);const f=p.fall;lean=f<.55?.05+1.7*(f/.55)**2.4:1.75-Math.abs(Math.sin((f-.55)*14))*.18*(1-f)}
      p.group.rotation.z=-p.side*lean+Math.sin(t*43)*rattle;p.group.rotation.x=Math.cos(t*37)*rattle
      p.body.scale.set(1+p.anger*.03*Math.sin(t*30),1-p.anger*.05*Math.sin(t*30),1+p.anger*.03*Math.sin(t*30))
      const low=2.26-hurt*.62;p.pool.position.y=low+Math.sin(t*2.1)*.012;const w=1-hurt*.075;p.pool.scale.set(w,w,1);p.float.scale.set(w,1,w);p.float.position.y=low+Math.sin(t*2.3+p.t)*.03;p.float.rotation.y=t*.09
      p.soup.userData.u.uBoil.value=.7+p.anger*.6+hurt*.25;p.pool.visible=p.float.visible=p.fall<.4
      if(p.fall>.4){p.flood.visible=true;const s=9.5*(1-Math.exp(-(p.fall-.4)*4.2));p.flood.scale.set(s,s*.86,1)}
      // Leaks start as drips and end as small fountains.
      p.leak-=dt*(hurt>.25?hurt*5:0);if(p.leak<0&&!p.fall){
        p.leak=.5+Math.random()*.4;const a=Math.random()*TAU,x=p.at.x+Math.cos(a)*3.1,z=p.at.z+Math.sin(a)*3.1
        this.bits.burst(x,1+Math.random(),z,3,.55,p.t?['#f6e8b4','#fff4cf']:['#e2431c','#ff8a2c'],[Math.cos(a)*2.5,1,Math.sin(a)*2.5]);if(hurt>.6)this.fx.burst('dust',p.at.x,3.6,p.at.z,1.3)
      }
    }
  }
  dispose(){for(const p of this.pots){freeMaterial(p.soup);p.enamel.map=null;p.enamel.dispose()}}
}
