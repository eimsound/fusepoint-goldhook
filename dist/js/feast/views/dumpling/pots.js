// The two hotpots. They crack, lean, leak and finally tip over with the score.
import * as THREE from '../../../../vendor/three.js'
import {glow} from '../../../kit/materials.js'
import {POT,POTS} from '../../acts/dumpling.js'
import {ROW} from './paint.js'
import {Parts,ball,flatUv,rod,spin,tube} from './geo.js'
import {enamelMaterial,freeMaterial,seeThrough,soupMaterial} from './surfaces.js'

const TAU=Math.PI*2
export class Pots{
  constructor({root,k,time,bits,fx,hero}){
    Object.assign(this,{bits,fx});const ember=seeThrough(glow('#ff6a1f',2.6),hero)
    this.pots=POTS.map((at,t)=>{
      const side=t?-1:1,group=new THREE.Group(),pivot=new THREE.Group();group.position.set(at.x+side*2.3,0,at.z);pivot.add(group);root.add(group)
      const body=new THREE.Group();body.position.x=-side*2.3;group.add(body)
      const enamel=seeThrough(enamelMaterial(k.atlas,k.china.envMap),hero,true),parts=new Parts(),white='#ffffff'
      parts.add(enamel,flatUv(spin([[2.2,0],[2.42,.05],[2.42,.5],[2.3,.62],[2.05,.7]],64)),t?'#0d3f63':'#6b0d10')
      parts.add(enamel,spin([[2.05,.7],[2.62,.92],[2.98,1.35],[POT.r,1.9],[3.06,2.32]],72,t?ROW.blue:ROW.red),white)
      parts.add(k.gold,new THREE.TorusGeometry(3.03,.13,10,72),null,{at:[0,2.4,0],turn:[1.571,0,0]});parts.add(k.gold,new THREE.TorusGeometry(2.36,.08,8,64),null,{at:[0,.6,0],turn:[1.571,0,0]});parts.add(k.gold,new THREE.TorusGeometry(2.42,.07,8,64),null,{at:[0,.08,0],turn:[1.571,0,0]})
      parts.add(k.gold,spin([[2.93,2.42],[2.9,2.1],[2.5,1.2],[1.8,.84],[0,.8]],56));parts.add(k.gold,spin([[1.05,1.1],[.94,2.1],[.72,3.1],[.64,3.7],[.78,3.82],[.8,3.95],[.68,3.97],[.6,3.8]],36))
      for(const y of [2.62,3.3])parts.add(k.gold,new THREE.TorusGeometry(y<3?.86:.72,.05,7,32),null,{at:[0,y,0],turn:[1.571,0,0]})
      for(const s of [-1,1]){
        parts.add(k.gold,ball(.3,16,12),null,{at:[0,1.78,s*3.08],size:[1,1,.55]});parts.add(k.gold,new THREE.TorusGeometry(.42,.085,8,26),null,{at:[0,1.42,s*3.3],turn:[s*.16,0,0]})
        parts.add(k.gold,tube([[-.6,2.2,s*3],[-.5,2.75,s*3.2],[.5,2.75,s*3.2],[.6,2.2,s*3]],.095,18,8))
      }
      for(let i=0;i<3;i++){const a=i*TAU/3;parts.add(k.gold,ball(.34,14,10),null,{at:[Math.cos(a)*2.4,.2,Math.sin(a)*2.4],size:[1,.62,1]})}
      // Charcoal glows through the stove foot and up the chimney.
      for(let i=0;i<10;i++){const a=(i+.5)*TAU/10;parts.add(ember,ball(.2,12,8),null,{at:[Math.cos(a)*2.4,.32,Math.sin(a)*2.4],turn:[0,-a,0],size:[.18,.72,1.15]})}
      parts.add(ember,new THREE.CircleGeometry(.6,24),null,{at:[0,3.86,0],turn:[-1.571,0,0]});parts.build(body)
      const soup=seeThrough(soupMaterial(time,t?{base:'#e4cd8c',oil:'#f0dfa6',deep:'#c9ad66',boil:.75,scale:1.2}:{base:'#c42a12',oil:'#ff8a2c',deep:'#6b0a06',boil:.85,scale:1.2}),hero,true)
      const pool=new THREE.Mesh(new THREE.RingGeometry(.7,2.94,64,1),soup);pool.rotation.x=-Math.PI/2;pool.position.y=2.26;body.add(pool)
      const float=new THREE.Group(),bobs=new Parts();float.position.y=2.26;body.add(float)
      for(let i=0;i<22;i++){
        const a=i*2.399,r=1.25+(i*37%100)/100*1.35,at2=[Math.cos(a)*r,.02,Math.sin(a)*r],turn=[(i%3)*.2-.2,i*1.3,(i%4)*.15-.2]
        if(i%5===0)bobs.add(k.food,ball(.27,16,12),'#c99a6c',{at:at2,turn});else if(i%5===1){bobs.add(k.food,rod(.27,.27,.13,18),'#ffd34a',{at:at2,turn:[1.2,i,0]});bobs.add(k.food,rod(.11,.11,.15,10),'#fff2cc',{at:at2,turn:[1.2,i,0]})}
        else if(i%5===2)bobs.add(k.food,ball(.36,14,8),t?'#7cc05a':'#4f9a3c',{at:at2,turn,size:[1.5,.16,.8]});else if(i%5===3){bobs.add(k.food,ball(.28,16,10,0),'#e9d3b2',{at:at2,turn,size:[1,.45,1]});bobs.add(k.food,rod(.1,.12,.3,10),'#f7ead4',{at:[at2[0],-.1,at2[2]],turn})}
        else bobs.add(k.food,new THREE.TorusGeometry(.18,.075,8,16,4.2),t?'#ff9a6a':'#e02416',{at:at2,turn:[1.5,i,0]})
      }
      bobs.build(float)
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
