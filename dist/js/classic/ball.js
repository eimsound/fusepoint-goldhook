// 元宵足球: a swept snow pitch where the goals are two giant soup bowls.
import * as THREE from '../../vendor/three.js'
import {Arena,Signs,Banner,mood,mx,mz,near,mix,clamp} from './arena.js'
import {Sculpt,clock,box,soft,ball,rod,cone,ring,pill} from './sculpt.js'
import {house,wall,tree,pine,lanternLine,lantern,snowman,stall,outline,drum} from './pieces.js'
import {TEAM} from './decals.js'
const RAISE=[a=>Math.max(0,-Math.cos(a)),a=>Math.max(0,Math.cos(a))]
export default class Ball extends Arena{
  static mood=mood({top:'#0d1c44',mid:'#3c5690',low:'#9a7a9c',fog:'#3a5082',near:56,far:92,hills:'#33456f',sun:'#fff0da',sunPower:2.2,sky:'#a5c0ff',ground:'#6b6f92',fill:1.05,exposure:1.02,weather:{snow:.75}})
  static ground=`void surface(vec2 p,inout S s){
    float d=field(p),n=f2(p*1.1),fine=n2(p*17.);
    // Swept snow over packed ice, with broom arcs and boot tracks.
    float sweep=.5+.5*sin(p.x*2.09439);sweep=smoothstep(.2,.8,sweep+.25*(n-.5));
    s.c=mix(vec3(.52,.63,.80),vec3(.66,.76,.90),sweep)*(.86+.2*n);s.r=mix(.42,.72,sweep);s.h=n*.05+fine*.004+sin((p.y+sin(p.x*.8)*.5)*22.)*.0035*sweep;
    float ice=smoothstep(.6,.72,f2(p*.45+3.));s.c=mix(s.c,vec3(.30,.45,.66),ice*.55);s.r=mix(s.r,.1,ice*.8);s.h*=1.-ice*.8;
    for(int i=0;i<3;i++){vec2 q=p*rot(float(i)*1.1+.3)*1.6+float(i)*9.;vec2 id=floor(q),f=fract(q)-.5;if(h2(id+70.)<.3){f=f*rot(h2(id)*6.);f.x=abs(f.x)-.11;float t=length(f*vec2(1.7,1.));s.h-=.022*smoothstep(.16,.08,t);s.c*=1.-.13*smoothstep(.16,.08,t);}}
    // Beet-juice lines.
    vec3 red=vec3(.62,.07,.09);float w=.075,L=0.,ln=0.;
    L=max(L,smoothstep(w+.03,w,abs(d+.35)));float c=length(p);L=max(L,smoothstep(w+.03,w,abs(c-2.9)));L=max(L,smoothstep(w+.03,w,abs(p.x))*step(d,-.35));L=max(L,smoothstep(.34,.3,c));
    for(int k=0;k<2;k++){float side=k==0?-1.:1.;vec2 q=vec2((p.x-side*13.3)*-side,p.y);float a=length(q);L=max(L,smoothstep(w+.03,w,abs(a-5.6))*step(0.,q.x)*step(d,-.35));}
    ink(s,red*(.7+.6*fine),L*(.72+.28*step(.25,fine))*step(d,.1));
    float q=0.;vec2 e=p;float r=c,t=atan(p.y,p.x);q=smoothstep(.05,0.,abs(r-1.9-.32*sin(t*8.))-.05);ink(s,vec3(.70,.42,.14),q*.75);
    litter(s,p,.035,vec3(.68,.06,.05));
    if(d>.25){float k=smoothstep(.25,1.2,d);snow(s,p,.95);s.h+=k*.1;}}`
  scenery(b,s){
    outline(.95,.8).forEach(([x,z,a],i)=>{if(Math.abs(x)>14.6&&Math.abs(z)<4.4)return;const k=.8+.4*this.rng();b.add(ball(.5*k,9,6),'snow',x+Math.sin(a)*this.rng()*.3,.02,z-Math.cos(a)*this.rng()*.3,{s:[1.3,z>7?.55:.85,1.1],ry:i})})
    outline(.45,1.9).forEach(([x,z,a],i)=>{if(Math.abs(x)>14&&Math.abs(z)<4.4)return;b.add(rod(.07,.08,.62,7),'bamboo',x,.3,z,{c:i%2?'#c8362c':'#e8e2d6',snow:.5})})
    s.zones.forEach((g,i)=>this.bowl(b,mx(g.x),mz(g.y),g.r/40,i))
    b.at(0,0,-15.6,{},()=>house(b,14,5,3.1,{lit:1.1}))
    for(const k of [-1,1]){
      b.at(k*13,0,-16,{},()=>house(b,8,4.4,2.6,{lit:1,door:false}))
      b.at(k*23.6,0,-5.6,{ry:-k*Math.PI/2},()=>house(b,9,4.4,2.7,{lit:1}))
      b.at(k*22.6,0,5.4,{ry:-k*Math.PI/2},()=>wall(b,9,1.4))
      lanternLine(b,[k*1.2,5.2,-11.9],[k*15.6,4.8,-11.6],9,{sag:1.2,s:.62,light:2.4,colors:['#ff3a22','#ffb02e','#ff6a9a']})
      for(const x of [1.2,15.6])b.add(rod(.09,.12,5.2,8),'red',k*x,2.6,-11.7)
      b.at(k*18.6,0,-9.4,{},()=>tree(b,k>0?21:5,5,{blossom:'#ff8fb0',lanterns:2}))
      b.at(k*9.8,0,-12,{ry:0},()=>stall(b,k>0?'#2f6fb0':'#c8322a'))
      b.at(k*17,0,8.2,{ry:-k*.5},()=>snowman(b,1.05,TEAM[k>0?1:0]))
      b.at(k*5.6,.62,-11.2,{},()=>drum(b,.62,1,{c:k>0?'#2f62b8':'#c0241d'}))
      for(let i=0;i<4;i++)b.at(k*(8+i*7),0,-23-(i%2)*3,{},()=>pine(b,5.5+i%3))
      b.at(k*10,0,-27,{},()=>house(b,10,5,3,{lit:.7,ribs:.8,door:false}))
    }
    b.add(soft(2.3,1.02,.1,.04),'gold',0,4.35,-11.7).add(soft(2.14,.86,.14,.04),'red',0,4.35,-11.69,{c:'#7a1216'})
    // Bleachers for the crowd.
    for(let r=0;r<2;r++)b.add(box(15,.35+r*.35,.8),'plank',0,.18+r*.17,-10.9-r*.8,{snow:.35})
  }
  bowl(b,x,z,r,team){
    const pos=[],idx=[],col=[],n=56,rows=6,raise=RAISE[team]
    for(let i=0;i<=n;i++){
      const a=i/n*Math.PI*2,h=.13+1.75*Math.pow(raise(a),.8)
      for(let j=0;j<=rows*2;j++){const inner=j<=rows,t=inner?j/rows:2-j/rows,o=r+(inner?.02:.17)+t*t*h*.52;pos.push(Math.cos(a)*o,h*t,Math.sin(a)*o)}
    }
    const m=rows*2+1;for(let i=0;i<n;i++)for(let j=0;j<m-1;j++){const p=i*m+j,q=p+m;idx.push(p,p+1,q,q,p+1,q+1)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals()
    const tone=new THREE.Color(team?'#2c62c4':'#c22a22')
    b.add(g,'china',x,0,z,{shade:(c,px,py,pz)=>{const a=Math.atan2(pz,px),h=.13+1.75*Math.pow(raise(a),.8),v=py/h;if(v>.93||(v>.62&&v<.68)||(Math.abs(v-.4)<.15&&Math.sin(a*14)*Math.cos(v*16)>.25))c.copy(tone)}})
    const out=team?1:-1
    // A porcelain spoon and chopsticks lean on the rim.
    b.at(x+out*(r+1.0),0,z-1.2,{ry:out*.4,rz:-out*.62},()=>b.add(pill(.13,2.4,10),'china',0,1.9,0).add(ball(.55,14,9),'china',0,.55,0,{s:[1,1.25,.45]}).add(ring(.13,.03,12,5),'gold',0,3,0,{rx:Math.PI/2}))
    for(const k of [0,.35])b.add(rod(.05,.085,4.6,7),'red',x+out*(r+.9),1.7,z+1.3+k,{rz:-out*.55,rx:.12+k*.2,c:'#8f1f1a'}).add(rod(.055,.055,.6,7),'gold',x+out*(r+1.98),3.45,z+1.55+k*1.4,{rz:-out*.55,rx:.12+k*.2})
    for(const k of [-1,1]){const pz=z+k*(r*.93+.35),px=x+out*.4;b.add(rod(.11,.14,3.5,9),'red',px,1.75,pz,{c:team?'#2a56a8':'#b3211c'}).add(ball(.19,9),'gold',px,3.6,pz);lantern(b,px-out*.55,2.75,pz,.62,{light:2.4,c:team?'#4a8cff':'#ff3a22'});b.add(rod(.03,.03,.7,5),'gold',px-out*.3,3.25,pz,{rz:Math.PI/2})}
  }
  build(s){
    const m=new Sculpt()
    m.add(ball(.85,34,24),'china',0,0,0,{c:'#fbf6ea',rough:.13,shade:(c,x,y,z)=>{const k=.5+.5*y/.85;c.multiplyScalar(.93+.07*k)}})
    for(const k of [-1,1])m.add(ball(.115,12),'dark',.79,.16,k*.25,{rough:.1}).add(ball(.038,8),'china',.885,.2,k*.235,{glow:.6}).add(ball(.13,10),'skin',.735,-.1,k*.42,{c:'#ff9c9c',s:[.35,.75,1]})
    m.add(ring(.1,.028,12,6,Math.PI),'dark',.835,-.02,0,{ry:Math.PI/2,rz:Math.PI,c:'#7a2018'}).add(ball(.2,10),'dark',-.7,.36,-.1,{s:[.5,1,1],c:'#2a1c1a'}).add(ball(.12,8),'dark',-.6,-.45,.36,{s:[.7,1,1],c:'#2a1c1a'})
    for(let i=0;i<26;i++){const a=i*2.399,y=1-(i+.5)/13,r=Math.sqrt(1-y*y);if(Math.cos(a)*r>.45)continue;m.add(ball(.026,5),'dark',Math.cos(a)*r*.845,y*.845,Math.sin(a)*r*.845,{c:'#6a4a2e'})}
    this.ball=m.mesh(this.paint);this.live.add(this.ball);this.q=new THREE.Quaternion();this.axis=new THREE.Vector3();this.dq=new THREE.Quaternion();this.at=null;this.squash=0;this.puff=0
    this.soup=s.zones.map((g,i)=>this.decal(g.r/20+.4,`
      float w=vnoise(vec3(p*1.7,T*.45))+.5*vnoise(vec3(p*4.,T*.8));float in_=edge(d-R);
      put(o,paint(mix(C*.10,C*.34,w)*(.8+.4*smoothstep(R,0.,d)),in_*.95));
      o+=glow(C*.9+.12,in_*pow(max(0.,sin(d*7.-T*2.2+w*2.))*.6+w*.35,5.)*.8);o+=glow(mix(C,vec3(1.),.35)*(1.1+.5*k*sin(T*22.)),band(d-R+.07,.05));
      vec2 q=fract(p*.8+w*.1+vec2(T*.03,0.))-.5;o+=glow(vec3(1.,.9,.7)*.16,smoothstep(.09,.05,abs(length(q)-.2))*in_);o+=glow(C*1.4,k*in_*.7);`,{color:TEAM[i],y:.035}).at(mx(g.x),mz(g.y),g.r/40,0))
    this.touch=this.decal(3.2,`float r=.86+.05*sin(T*8.);put(o,paint(vec3(.0,.02,.07),smoothstep(1.1,.2,d)*.5));o+=glow(C*1.7,band(d-1.12-.05*sin(T*6.),.05));o+=glow(C*.6,smoothstep(1.3,1.,d)*smoothstep(.7,1.1,d));`,{order:2})
    this.flash=[0,0]
    this.flags=[0,1].map(i=>new Banner(this.live,2.1,1.3,{color:TEAM[i],x:i?15.6:-15.6,y:4.5,z:-11.7,ry:i?Math.PI:0}))
    const sg=new Signs(['元宵杯','红','蓝']);sg.put('元宵杯',0,4.35,-11.58,2.3);this.root.add(sg.mesh(1.7))
    const fans=[];for(let r=0;r<2;r++)for(let i=0;i<15;i++)fans.push([(i-7)*.98+(r%2)*.4,-10.95-r*.8,0,.35+r*.35])
    for(const k of [-1,1])for(let i=0;i<4;i++)fans.push([k*(16.4+i*.2),-6.6+i*.9,-k*1.1])
    this.crowd(fans)
  }
  focus(s,p,wide){return this.lean(p,this.at,wide)}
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
    const last=s.players.find(w=>w.id===o.last);this.touch.at(a.x,a.z,1).color(last?TEAM[last.team]:'#ffffff')
    s.zones.forEach((g,i)=>{this.flash[i]=Math.max(0,this.flash[i]-dt*.7);this.soup[i].at(mx(g.x),mz(g.y),g.r/40,this.flash[i])})
    this.flags.forEach((f,i)=>f.tint(TEAM[i],dt))
  }
  event(e,s){
    if(e.type==='burst'){const i=e.x<600?0:1;for(const p of s.players)this.actors.heroes.get(p.id)?.react(p.team===i?'sad':'happy',2)
      this.flash[i]=1;this.cheer=1.6;const x=mx(e.x),z=mz(e.y);for(const k of [1.5,2.2])this.fx.burst('boom',x,1.2,z,k);this.fx.burst('gold',x,2,z,2.6);this.over.pop('咕咚！',x,2.4,z,{size:32,color:'#fff',line:i?'#1d4fa8':'#a3201a',life:1.4,turn:.1})}
  }
  targets(s,p){
    const out=[],g=s.zones[1-p.team];if(this.at)out.push({x:this.at.x,z:this.at.z,label:'球',color:'#fff',big:true,hot:true});if(g)out.push({x:mx(g.x),z:mz(g.y),label:'攻',color:TEAM[1-p.team],ink:'#fff'})
    return out
  }
  paintOver(s,p,o){s.zones.forEach((g,i)=>{const mine=i===p.team,q=o.at(mx(g.x),.2,mz(g.y)+g.r/40*.62);o.text(mine?'守这碗':'往这踢',q.x,q.y,{size:13,color:'#fff',line:i?'#143a80':'#7a1410'})})}
}
