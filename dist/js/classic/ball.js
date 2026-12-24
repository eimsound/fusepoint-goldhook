// 元宵足球: a swept snow pitch where the goals are two giant soup bowls.
import * as THREE from '../../vendor/three.js'
import {Arena,Signs,Banner,mood,mx,mz,near,mix} from './arena.js'
import {prop,clock} from './sculpt.js'
import {TEAM} from './decals.js'
import {KICK} from './actors.js'
import {POSES} from '../kit/character.js'
// The right leg loads up behind the body while the other keeps running.
POSES.windup=(T,b,t,h)=>{
  const k=h.load||0,r=Math.min(1,Math.hypot(h.vx,h.vz)/6),s=Math.sin(h.phase)
  T.lzR=-.35-.95*k;T.kR=-.5-.75*k;T.lzL=.12+s*.8*r;T.kL=-.12-Math.max(0,-s)*.8*r
  T.tz=-.12-.2*k;T.twist=-.3*k;T.azL=.9+.5*k;T.axL=.45;T.azR=-.5-.5*k;T.axR=-.4;T.eL=T.eR=.35
  T.nz=.14;T.tilt=.9;T.mouth='grit';T.y=-.04*k+(k>.98?Math.sin(t*48)*.012:0);T.fast=20
}
// Contact comes first: the swing is already past the ball, then settles.
POSES.shoot=(T,b,t,h)=>{
  const k=Math.max(0,h.kick||0)/KICK,e=k*k*(3-2*k)
  T.lzR=1.65*e;T.kR=-.08;T.fR=.35*e;T.lzL=-.22*e;T.kL=-.2
  T.tz=.3*e;T.twist=.42*e;T.azR=1.25*e;T.axR=-.5;T.azL=-1.05*e;T.axL=.5;T.eL=T.eR=.25
  T.y=.26*e;T.mouth='laugh';T.brow=.5;T.fast=38
}
export default class Ball extends Arena{
  static mood=mood({top:'#0d1c44',mid:'#3c5690',low:'#9a7a9c',fog:'#3a5082',near:56,far:92,hills:'#33456f',sun:'#fff3d9',sunPower:2.02,sunAt:[-18,23,10],sky:'#96d6ee',ground:'#5e7d9c',fill:.89,exposure:1.0,weather:{snow:.75}})
  static ground=`void surface(vec2 p,inout S s){
    float d=field(p),n=f2(p*1.1),fine=n2(p*17.);
    // Swept snow over packed ice, with broom arcs and boot tracks.
    float sweep=.5+.5*sin(p.x*2.09439);sweep=smoothstep(.2,.8,sweep+.25*(n-.5));
    s.c=mix(vec3(.085,.272,.354),vec3(.146,.365,.437),sweep)*(.86+.2*n);s.r=mix(.42,.72,sweep);s.h=n*.05+fine*.004+sin((p.y+sin(p.x*.8)*.5)*22.)*.0035*sweep;
    float ice=smoothstep(.6,.72,f2(p*.45+3.));s.c=mix(s.c,vec3(.092,.246,.369),ice*.32);s.r=mix(s.r,.1,ice*.8);s.h*=1.-ice*.8;
    for(int i=0;i<3;i++){vec2 q=p*rot(float(i)*1.1+.3)*1.6+float(i)*9.;vec2 id=floor(q),f=fract(q)-.5;if(h2(id+70.)<.3){f=f*rot(h2(id)*6.);f.x=abs(f.x)-.11;float t=length(f*vec2(1.7,1.));s.h-=.022*smoothstep(.16,.08,t);s.c*=1.-.13*smoothstep(.16,.08,t);}}
    // Beet-juice lines.
    vec3 red=vec3(.73,.86,.88);float w=.052,L=0.,ln=0.;
    L=max(L,smoothstep(w+.03,w,abs(d+.35)));float c=length(p);L=max(L,smoothstep(w+.03,w,abs(c-2.9)));L=max(L,smoothstep(w+.03,w,abs(p.x))*step(d,-.35));L=max(L,smoothstep(.34,.3,c));
    for(int k=0;k<2;k++){float side=k==0?-1.:1.;vec2 q=vec2((p.x-side*13.3)*-side,p.y);float a=length(q);L=max(L,smoothstep(w+.03,w,abs(a-5.6))*step(0.,q.x)*step(d,-.35));}
    ink(s,red*(.7+.6*fine),L*(.72+.28*step(.25,fine))*step(d,.1));
    float q=0.;vec2 e=p;float r=c,t=atan(p.y,p.x);q=smoothstep(.05,0.,abs(r-1.9-.32*sin(t*8.))-.05);ink(s,vec3(.68,.78,.86),q*.32);
    litter(s,p,.009,vec3(.68,.06,.05));
    if(d>.25){float k=smoothstep(.25,1.2,d);snow(s,p,.95);s.h+=k*.1;}}`
  build(s){
    this.ball=prop('tangyuan');this.live.add(this.ball);this.q=new THREE.Quaternion();this.axis=new THREE.Vector3();this.dq=new THREE.Quaternion();this.at=null;this.squash=0;this.puff=0
    this.soup=s.zones.map((g,i)=>this.decal(g.r/20+.4,`
      float w=vnoise(vec3(p*1.7,T*.45))+.5*vnoise(vec3(p*4.,T*.8));float in_=edge(d-R);
      put(o,paint(mix(C*.10,C*.34,w)*(.8+.4*smoothstep(R,0.,d)),in_*.95));
      o+=glow(C*.9+.12,in_*pow(max(0.,sin(d*7.-T*2.2+w*2.))*.6+w*.35,5.)*.8);o+=glow(mix(C,vec3(1.),.35)*(1.1+.5*k*sin(T*22.)),band(d-R+.07,.05));
      vec2 q=fract(p*.8+w*.1+vec2(T*.03,0.))-.5;o+=glow(vec3(1.,.9,.7)*.16,smoothstep(.09,.05,abs(length(q)-.2))*in_);o+=glow(C*1.4,k*in_*.7);`,{color:TEAM[i],y:.035}).at(mx(g.x),mz(g.y),g.r/40,0))
    this.touch=this.decal(3.2,`float r=.86+.05*sin(T*8.);put(o,paint(vec3(.0,.02,.07),smoothstep(1.1,.2,d)*.5));o+=glow(C*1.7,band(d-1.12-.05*sin(T*6.),.05));o+=glow(C*.6,smoothstep(1.3,1.,d)*smoothstep(.7,1.1,d));`,{order:2})
    this.flash=[0,0]
    this.flags=[0,1].map(i=>new Banner(this.live,2.1,1.3,{color:TEAM[i],x:i?15.6:-15.6,y:4.5,z:-11.7,ry:i?Math.PI:0}))
    const sg=new Signs(['元宵杯','红','蓝']);sg.put('元宵杯',0,4.35,-11.58,2.3);this.root.add(sg.mesh(1.7))
  }
  act(p,h){h.load=p.charge||0;h.pose=h.tum>0?null:h.kick>0?'shoot':p.charge>.04?'windup':null}
  dress(p,h,dt){h.kick=Math.max(0,(h.kick||0)-dt)}
  update(s,p,dt){
    const o=s.ball;if(!o)return
    const age=Math.min(.09,this.actors.age),x=mx(o.x+o.vx*age),z=mz(o.y+o.vy*age),far=!this.at||Math.hypot(this.at.x-x,this.at.z-z)>4
    if(far)this.at={x,z,drop:this.at?1:0}
    const a=this.at,k=near(22,dt),px=a.x,pz=a.z;a.x=mix(a.x,x,k);a.z=mix(a.z,z,k);a.drop=Math.max(0,(a.drop||0)-dt*2.2)
    const dx=a.x-px,dz=a.z-pz,m=Math.hypot(dx,dz);if(m>1e-4&&!far){this.axis.set(dz/m,0,-dx/m);this.dq.setFromAxisAngle(this.axis,m/.85);this.q.premultiply(this.dq)}
    const v=Math.hypot(o.vx,o.vy);if(v>(this.v||0)+150){this.squash=1;this.fx.burst('dust',a.x,.3,a.z,1.4)}this.v=mix(this.v||0,v,.3)
    this.squash=Math.max(0,this.squash-dt*3);const q=1+Math.sin(this.squash*14)*.2*this.squash,s1=o.r/34
    this.ball.position.set(a.x,.85*s1*q+a.drop*a.drop*6+Math.abs(Math.sin(clock.value*7))*Math.min(.12,v*.00022),a.z);this.ball.quaternion.copy(this.q);this.ball.scale.set(s1*(2-q),s1*q,s1*(2-q))
    this.puff-=dt*v;if(this.puff<0&&v>120){this.puff=36;this.fx.burst('dust',a.x,.1,a.z,.45)}
    const last=s.players.find(w=>w.id===o.last);this.touch.at(a.x,a.z,s.t<o.trapUntil?1.22:1).color(s.t<o.trapUntil?'#fff0a8':last?TEAM[last.team]:'#ffffff')
    s.zones.forEach((g,i)=>{this.flash[i]=Math.max(0,this.flash[i]-dt*.7);this.soup[i].at(mx(g.x),mz(g.y),g.r/40,this.flash[i])})
    this.flags.forEach((f,i)=>f.tint(TEAM[i],dt))
  }
  event(e,s){
    if(e.type==='burst'){const i=e.x<600?0:1;for(const p of s.players)this.actors.heroes.get(p.id)?.react(p.team===i?'sad':'happy',2)
      this.flash[i]=1;this.cheer=1.6;const x=mx(e.x),z=mz(e.y);for(const k of [1.5,2.2])this.fx.burst('boom',x,1.2,z,k);this.fx.burst('gold',x,2,z,2.6);}
  }
  targets(s,p){
    const out=[],g=s.zones[1-p.team];if(this.at)out.push({x:this.at.x,z:this.at.z,label:'球',color:'#fff',big:true,hot:true});if(g)out.push({x:mx(g.x),z:mz(g.y),label:'攻',color:TEAM[1-p.team],ink:'#fff'})
    return out
  }
  paintOver(s,p,o){
    // A scrum can hide a white ball completely against the snow. Keep its
    // outline projected over the players only while it is contested.
    if(this.at&&s.players.filter(q=>Math.hypot(q.x-s.ball.x,q.y-s.ball.y)<94).length>=2){
      const q=o.at(this.at.x,.85,this.at.z),r=Math.max(9,Math.abs(o.at(this.at.x+.93,.85,this.at.z).x-q.x))
      const c=o.c;c.save();c.beginPath();c.arc(q.x,q.y,r,0,Math.PI*2)
      c.strokeStyle='#602013';c.lineWidth=4;c.stroke()
      c.strokeStyle='#fff5af';c.lineWidth=2;c.stroke();c.restore()
    }
    s.zones.forEach((g,i)=>{const mine=i===p.team,q=o.at(mx(g.x),.2,mz(g.y)+g.r/40*.62);if(!mine)o.text('攻',q.x,q.y,{size:14,color:'#fff',chip:i?'#245992':'#a43b35',line:null})})}
}
