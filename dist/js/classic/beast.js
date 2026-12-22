// The nian: part lion dance, part temple statue, mostly mouth. Faces +x.
import * as THREE from '../../vendor/three.js'
import {Sculpt,uber,box,soft,ball,rod,cone,ring,pill,tube} from './sculpt.js'
const mix=(a,b,f)=>a+(b-a)*f,TAU=Math.PI*2
const FUR='#b81f1a',MANE='#ff8a1f',TIP='#ffd25a',TEAL='#1f7f78'
// A tuft is a bent cone whose tip fades to a second colour.
const tuft=(b,x,y,z,r,h,o={})=>b.add(cone(r,h,6).translate(0,h/2,0),'fur',x,y,z,{c:MANE,shade:(c,px,py)=>{const k=py/h;c.lerp(new THREE.Color(o.tip||TIP),k*k)},...o})
export class Beast{
  constructor(parent){
    this.mat=uber({ao:.35,rim:'#ff9a5a'});this.group=new THREE.Group();parent.add(this.group);this.body=new THREE.Group();this.group.add(this.body);this.meshes=[]
    const part=(fn,p,x=0,y=0,z=0)=>{const g=new THREE.Group(),b=new Sculpt();fn(b);const m=b.mesh(this.mat);g.add(m);g.position.set(x,y,z);p.add(g);this.meshes.push(m);return g}
    this.torso=part(b=>{
      b.add(ball(1,26,18),'fur',0,0,0,{c:FUR,s:[1.75,1.22,1.28]}).add(ball(1,24,16),'scale',.12,-.22,0,{c:'#e6a53a',s:[1.56,1.08,1.12]}).add(ball(.8,18,12),'fur',-1.05,.1,0,{c:FUR,s:[1.05,1.12,1.32]})
      for(let i=0;i<8;i++){const x=.95-i*.38,y=1.2-Math.pow((i-2.6)*.17,2)*1.1;tuft(b,x,y-.16,0,.24-.012*i,.78-.05*i,{rz:.5,tip:'#fff0a8'});for(const k of [-1,1])tuft(b,x-.12,y-.26,k*.3,.17,.5,{rz:.55,rx:k*.5})}
      for(const k of [-1,1]){for(let i=0;i<4;i++){const t=i*.42-.3;b.add(ring(.26,.07,14,6,4.4),'gold',-t*1.2,.2+Math.sin(i*2)*.12,k*1.19,{ry:k>0?0:Math.PI,rz:i,metal:.8})}
        for(let i=0;i<6;i++)tuft(b,.85,.35-i*.16,k*(1.02-i*.05),.19,.6,{rx:k*1.5,rz:.9+i*.1})}
    },this.body,0,2.05,0)
    this.head=part(b=>{
      for(let r=0;r<3;r++)for(let i=0;i<17+r;i++){const a=i/(17+r)*TAU+r*.2,R=.98+r*.1;tuft(b,-.18-r*.24,Math.cos(a)*R*.94,Math.sin(a)*R,.25,.74+.2*Math.cos(a*3+r),{rx:a,rz:.62+r*.2,c:r===1?'#e0341f':r?'#ff7a1a':MANE,tip:r===1?'#ff9a3a':TIP})}
      b.add(ball(1.02,26,18),'fur',.12,.1,0,{c:FUR,s:[1,.96,1.1]}).add(soft(1.05,.52,1.46,.22),'scale',.95,-.12,0,{c:'#d8342a'}).add(soft(1.12,.17,1.58,.08),'gold',.98,-.38,0).add(ball(.27,14),'gold',1.5,.12,0,{s:[.8,.72,1.25]})
      for(const k of [-1,1]){
        b.add(ball(.1,8),'dark',1.62,.07,k*.13).add(ball(.33,14,10),'jade',.86,.5,k*.44,{c:TEAL,s:[.75,1.12,1.12]}).add(ring(.34,.075,18,7),'gold',.96,.5,k*.45,{ry:Math.PI/2+k*.3})
        for(let i=0;i<5;i++)tuft(b,.82-i*.03,.86+i*.05,k*(.2+i*.16),.15,.5+.05*i,{rz:-.95+i*.1,rx:k*(.3+i*.22),c:'#f6f0e4',tip:'#ffffff'})
        b.add(cone(.24,.78,8),'fur',-.05,1.12,k*.72,{c:FUR,rx:k*.62,rz:.25}).add(cone(.13,.52,8),'paper',.05,1.1,k*.73,{c:'#ff9a8a',rx:k*.62,rz:.25})
        b.add(ball(.2,12),'cloth',.55,-.1,k*1.12,{c:'#ffd257'}).add(ball(.13,10),'cloth',.55,-.36,k*1.16,{c:'#d8261c'})
        b.add(tube([[.35,.92,k*.5],[.2,1.35,k*.86],[.42,1.7,k*1.02],[.62,1.95,k*.9]],.12,10,7),'china',0,0,0,{c:'#efe3c4',shade:(c,x,y)=>c.multiplyScalar(.72+.3*(y-.9))})
        for(let i=0;i<4;i++)b.add(cone(.085,i?.27:.55,7),'china',1.42-i*.24,i?-.55:-.66,k*(.5+i*.06),{rx:Math.PI,c:'#fff8e6'})
        b.add(tube([[1.4,-.05,k*.55],[1.9,.1,k*.95],[2.2,-.3,k*1.25]],.03,10,5),'gold')
      }
      b.add(cone(.21,1.05,12),'gold',.42,1.4,0,{rz:-.32});for(let i=0;i<5;i++)b.add(ring(.2-i*.034,.035,14,5),'brass',.32+i*.056,1.06+i*.17,0,{rx:Math.PI/2,ry:-.32})
      b.add(ball(.16,12),'light',.98,.94,0,{c:'#ff5a3a',glow:1.2}).add(ring(.17,.04,14,6),'gold',1,.94,0,{ry:Math.PI/2})
      b.add(soft(.9,.1,1.2,.04),'cloth',.86,-.45,0,{c:'#5a0d12'})
    },this.body,1.42,2.95,0)
    const eyes=(c,g)=>part(b=>{for(const k of [-1,1])b.add(ball(.25,16,12),'china',1,.5,k*.45,{c,glow:g}).add(ball(.105,10),'dark',1.21,.48,k*.43,{glow:0}).add(ball(.035,6),'china',1.29,.55,k*.4,{glow:1})},this.head)
    this.calm=eyes('#fff6d8',.35);this.rage=eyes('#ff3a1a',2.2)
    this.jaw=part(b=>{
      b.add(soft(1.0,.26,1.28,.12),'scale',.5,-.1,0,{c:'#c42a20'}).add(soft(1.06,.12,1.36,.05),'gold',.52,.02,0).add(soft(.92,.1,1.1,.04),'cloth',.5,.06,0,{c:'#5a0d12'}).add(soft(.78,.12,.5,.06),'skin',.58,.14,0,{c:'#ff6f7c',rz:.08})
      for(const k of [-1,1])for(let i=0;i<3;i++)b.add(cone(.075,i?.22:.42,7),'china',.94-i*.26,i?.14:.22,k*.52,{c:'#fff8e6'})
      for(let i=0;i<7;i++)tuft(b,.62-Math.abs(i-3)*.09,-.16,(i-3)*.17,.13,.62-Math.abs(i-3)*.07,{rz:Math.PI-.35,c:'#f3ead8',tip:'#ffffff'})
    },this.head,.42,-.52,0)
    this.tail=[part(b=>b.add(tube([[0,0,0],[-.5,.28,0],[-.9,.75,0]],.24,8,8),'fur',0,0,0,{c:FUR}),this.body,-1.72,2.35,0)]
    this.tail.push(part(b=>{b.add(tube([[0,0,0],[-.3,.45,0],[-.3,.95,0]],.17,8,8),'fur',0,0,0,{c:FUR});for(let i=0;i<9;i++){const a=i/9*TAU;tuft(b,-.3,.85,0,.2,1.05+.2*Math.sin(i*4),{rx:Math.sin(a)*.5,rz:.1+Math.cos(a)*.5})}tuft(b,-.3,.95,0,.26,1.5,{tip:'#fff3b0'})},this.tail[0],-.9,.75,0))
    this.legs=[[1.02,1],[1.02,-1],[-1.0,1],[-1.0,-1]].map(([x,k])=>part(b=>{
      b.add(ball(.5,14,10),'fur',0,-.1,0,{c:FUR,s:[1,1.25,.85]}).add(pill(.27,.55,10),'fur',.02,-.85,0,{c:FUR}).add(ring(.3,.075,16,6),'gold',.02,-1.1,0,{rx:Math.PI/2}).add(ball(.38,14,10),'fur',.14,-1.38,0,{c:'#8f1512',s:[1.25,.66,1.08]})
      for(let i=-1;i<2;i++)b.add(cone(.085,.3,7),'china',.58,-1.45,i*.2,{rz:-1.5,c:'#ffe9b8'});for(let i=0;i<5;i++)tuft(b,-.16,-.98,(i-2)*.11,.12,.46,{rz:1.7})
    },this.body,x,1.62,k*.86))
    this.step=0;this.a=Math.PI/2;this.roar=0;this.hurt=0;this.away=0;this.x=this.z=0
  }
  update({x,z,face,speed,angry},dt,t){
    this.a+=Math.atan2(Math.sin(face-this.a),Math.cos(face-this.a))*(1-Math.exp(-dt*3.2))
    this.roar=Math.max(0,this.roar-dt*1.15);this.hurt=Math.max(0,this.hurt-dt*4);this.step+=dt*(3.5+speed*.95)*(angry?1.3:1)
    const g=this.group,q=this.body,r=Math.sin(Math.min(1,this.roar*1.4)*Math.PI),st=this.step,bob=Math.abs(Math.sin(st))*.24
    g.position.set(x,0,z);g.rotation.set(0,-this.a,0);g.scale.setScalar(1.02+(angry?.07:0)+this.hurt*.03)
    q.position.y=bob*.6;q.rotation.z=Math.sin(st*2)*.035+r*.3;q.scale.set(1-this.hurt*.05,1+Math.sin(t*2.6)*.012-this.hurt*.06,1+this.hurt*.05)
    this.head.rotation.set(Math.sin(st)*.09,Math.sin(t*1.3)*.16,Math.sin(st*2+.6)*.06+r*.2-this.hurt*.1);this.head.position.y=2.95+Math.sin(st*2)*.06
    this.jaw.rotation.z=-(.12+.1*Math.max(0,Math.sin(st*2))+r*.75+(angry?.14:0))
    this.legs.forEach((l,i)=>{const s=Math.sin(st+(i===0||i===3?0:Math.PI));l.rotation.z=s*.42+(i<2?r*-.5:0);l.position.y=1.62+Math.max(0,Math.cos(st+(i===0||i===3?0:Math.PI)))*.2})
    this.tail[0].rotation.set(Math.sin(t*2.3)*.45,0,Math.sin(t*1.7)*.12);this.tail[1].rotation.set(Math.sin(t*2.3-.8)*.6,0,Math.sin(t*2.1)*.16)
    this.calm.visible=!angry;this.rage.visible=!!angry;this.mat.userData.u.uFlash.value=this.hurt*.22
    this.x=x;this.z=z
  }
  // Knocked over the rooftops, or trotting off with a full belly.
  leave(dt,won){
    this.away+=dt;const k=this.away,g=this.group;if(won){g.position.set(this.x-k*3,k*11-k*k*2.2,this.z-k*13);g.rotation.set(k*5,-this.a,k*7);g.scale.setScalar(Math.max(0,1-k*.22))}
    else{this.update({x:this.x,z:this.z-dt*9,face:-Math.PI/2,speed:9,angry:false},dt,k*3+9);g.position.y=Math.abs(Math.sin(k*5))*1.1}
    g.visible=k<2.6
  }
  dispose(){this.mat.dispose()}
}
