// 节拍擂台: a lacquered opera stage where a giant drum pops up somewhere new each bar.
import * as THREE from '../../vendor/three.js'
import {Arena,Signs,mood,mx,mz,near,mix,clamp} from './arena.js'
import {Sculpt,clock,place,commit,box,soft,ball,rod,cone,ring,lathe,tube} from './sculpt.js'
import {house,roof,lanternLine,lantern,curb,drum,outline,crackers} from './pieces.js'
const RISE=.46,LAMPS=['#ff3a22','#ff9a1f','#ffd83a','#5cff8a']
export default class Rhythm extends Arena{
  static mood=mood({top:'#12082e',mid:'#5a1f6a',low:'#e0506a',fog:'#451a56',near:56,far:92,hills:'#3a1a50',sun:'#ffd9b8',sunPower:2.1,sunAt:[-12,28,12],sky:'#c38cf5',ground:'#8a2f3e',fill:1.1,exposure:1.14})
  static warm='#ff8a4a'
  static deck='#7a4630'
  static ground=`void surface(vec2 p,inout S s){
    float d=field(p);
    if(d<.05){
      float row=floor(p.x/1.34);float w=f2(vec2(p.x*6.,p.y*.5+row*5.))*.65+n2(vec2(p.x*34.,p.y*1.7+row*2.))*.35;float j=smoothstep(.665,.64,abs(fract(p.x/1.34)-.5)*1.34);j*=smoothstep(4.1,4.08,abs(fract(p.y/8.2+h2(vec2(row,1.)))-.5)*8.2);
      s.c=mix(vec3(.17,.025,.03),vec3(.42,.075,.06),w)*(.8+.35*h2(vec2(row,5.)));s.c*=mix(.3,1.,j);s.r=mix(.8,.2+.3*w,j);s.h=j*.02+w*.008;
      // Gold ripples from the centre, as if the whole floor were a drum skin.
      float r=length(p),t=atan(p.y,p.x),g=0.;for(int i=1;i<6;i++){float R=float(i)*2.75;g=max(g,smoothstep(.035,.0,abs(r-R)-.02));g=max(g,smoothstep(.03,0.,abs(r-R-.18-.12*sin(t*float(i)*12.))-.012));}
      vec2 q=p*rot(.0);for(int i=0;i<8;i++){float a=float(i)*.7854+.39;vec2 c=vec2(cos(a),sin(a))*(mod(float(i),2.)<.5?4.15:6.9);vec2 u=(p-c)*rot(a);float e=1e3;for(int k=0;k<3;k++){vec2 v=u-vec2(float(k-1)*.46,k==1?.2:-.04);e=min(e,abs(length(v)-.34+.08*atan(v.y,v.x)));}g=max(g,smoothstep(.04,.015,e)*step(length(u),1.05)*.9);}
      g=max(g,smoothstep(.03,.0,abs(d+.55)-.05));g=max(g,smoothstep(.03,.0,abs(d+.82)-.018));float key=step(.5,fract(t*18.))*smoothstep(.02,0.,abs(d+.68)-.06);g=max(g,key*.8);
      inlay(s,vec3(.86,.55,.2),g*(.55+.45*step(.3,n2(p*9.))));litter(s,p,.035,vec3(.7,.06,.05));litter(s,p+7.,.02,vec3(.85,.6,.15));s.c*=mix(.6,1.,smoothstep(0.,-1.4,d));
    }else{ // Dark river with warm reflections.
      float w=f2(vec2(p.x*.7,p.y*1.6))*.6+f2(p*vec2(2.,5.))*.4;s.c=mix(vec3(.015,.02,.06),vec3(.06,.05,.14),w);s.r=.09;s.h=w*.16;for(int i=0;i<9;i++){vec2 c=vec2(sin(float(i)*4.7)*24.,-9.+cos(float(i)*3.1)*18.);float k=exp(-pow(length((p-c)*vec2(1.,.35))*.6,2.));s.l+=k*.35;}s.l+=smoothstep(3.,.2,d)*.35;}}`
  scenery(b){
    curb(b,'red',[[0,-.9],[0,.12],[.12,.24],[.42,.24],[.55,.12],[.55,-1.3]],.05,.7,{c:'#8a1c18'});curb(b,'gold',[[.12,.245],[.12,.3],[.24,.3],[.24,.245]],.05,.7)
    outline(.34,2.35).forEach(([x,z],i)=>{b.add(soft(.26,.62,.26,.05),'red',x,.5,z,{c:'#7a1412'}).add(ball(.17,9),'light',x,.94,z,{c:LAMPS[i%4],glow:1.7});if(i%2)b.light(x,z,2.1,.7)})
    // Opera front: painted columns, layered eaves, moon gate.
    b.add(box(17,1.2,6),'stone',0,.3,-14.4,{c:'#5b3b46'});for(const x of [-7.4,-3.9,3.9,7.4])b.add(rod(.26,.3,6,12),'red',x,3.6,-12,{shade:(c,px,y,pz)=>{const a=Math.atan2(pz,px);if(Math.abs(Math.sin(y*1.7+a))<.2)c.set('#efb445')}}).add(rod(.42,.5,.4,12),'stone',x,1.05,-12)
    b.add(box(16.4,.5,.5),'beam',0,6.4,-12,{c:'#1f6f68'}).add(box(16.4,.16,.56),'gold',0,6.1,-12);b.at(0,6.7,-14.2,{},()=>roof(b,19,8,2.9,{look:'tile'}));b.at(0,9.3,-14.6,{},()=>roof(b,9,4.6,1.9))
    b.add(box(15,5.4,.3),'plaster',0,3.6,-15.6,{c:'#5d1730'}).add(ring(2.55,.2,44,8),'gold',0,3.9,-15.3).add(rod(2.5,2.5,.1,40),'light',0,3.9,-15.38,{rx:Math.PI/2,c:'#ffd9a0',glow:1.25})
    b.add(soft(5.4,1.15,.2,.05),'gold',0,5.35,-11.75).add(soft(5.1,.92,.24,.05),'red',0,5.35,-11.74,{c:'#65101a'})
    for(let k=-1;k<2;k+=2){
      for(let i=0;i<5;i++)b.add(rod(.32-.03*i,.42-.03*i,4.6,9),'cloth',k*(4.6+i*.55),3.7,-12.7-i*.05,{c:i%2?'#a51a2a':'#c9283a'});b.add(ring(.34,.09,12,6),'gold',k*5.6,2.5,-12.3,{rx:Math.PI/2,s:[2.4,1,1]})
      // Drum and gong stands flank the stage.
      b.at(k*11.4,0,-11.6,{},()=>{for(const x of [-1.25,1.25])b.add(rod(.1,.12,3.4,8),'red',x,1.7,0).add(ball(.16,8),'gold',x,3.45,0);b.add(rod(.09,.09,2.9,8),'red',0,3.1,0,{rz:Math.PI/2}).add(rod(.03,.03,.5,4),'cloth',-.45,2.8,0).add(rod(.03,.03,.5,4),'cloth',.45,2.8,0)
        b.add(lathe([[.001,.05],[.18,.13],[.28,.05],[.86,.05],[.98,0],[.95,-.14],[.9,-.12]],30),'brass',0,1.75,0,{rx:Math.PI/2})})
      b.at(k*19.4,-.9,-4.6,{ry:-k*Math.PI/2},()=>this.boat(b));b.at(k*20.4,-.9,4,{ry:-k*(Math.PI/2+.25)},()=>this.boat(b,.86))
      b.at(k*15.8,-.6,-20,{},()=>house(b,9.4,4.6,3,{lit:1.4,door:false}));b.at(k*27,-.6,-18,{},()=>house(b,9,4.6,3,{lit:1.3,door:false}));lantern(b,k*7.4,4.7,-11.4,1.05,{light:3});lantern(b,k*3.9,4.7,-11.4,.8,{light:2.4});crackers(b,k*8.9,4.9,-11.7,13,{s:1.2})
      lanternLine(b,[k*8.6,6.2,-11.8],[k*18.6,4.2,-6.4],8,{sag:.9,s:.6,colors:LAMPS});lanternLine(b,[k*18.6,4.2,-6.4],[k*18.8,3.6,7],8,{sag:.8,s:.6,colors:LAMPS});for(const [x,z] of [[18.6,-6.4],[18.8,7]])b.add(rod(.09,.13,6,7),'red',k*x,1.2,z)
      for(let i=0;i<9;i++){const a=i*2.4+k;this.lily(b,k*(17+(i%3)*2.3),-.86,-8+i*2.1+(i%2),.5+(i%3)*.12)}
    }
  }
  boat(b,s=1){b.at(0,0,0,{s},()=>{b.add(ball(1,20,10),'wood',0,.1,0,{s:[3.4,.62,1.15]}).add(box(5.4,.12,1.7),'plank',0,.42,0);for(const x of [-1.4,1.4])for(const z of [-.7,.7])b.add(rod(.06,.07,1.8,6),'red',x,1.3,z);b.at(0,2.15,0,{},()=>roof(b,3.8,2.3,.8,{snow:.7}));for(let i=0;i<4;i++)lantern(b,(i-1.5)*.95,1.72,1.02,.36,{c:LAMPS[i],glow:1.5});b.light(0,1.4,3.6,1)})}
  lily(b,x,y,z,s){b.at(x,y,z,{s},()=>{for(let i=0;i<8;i++){const a=i*.785;b.add(cone(.17,.6,5),'paper',Math.cos(a)*.3,.12,Math.sin(a)*.3,{ry:-a,rz:-.85,order:'YXZ',c:'#ff8ab4',glow:.55,s:[1,1,.5]})}b.add(ball(.15,8),'light',0,.2,0,{c:'#ffe08a',glow:2.4})})}
  build(s){
    const z=s.zones[0],r=this.r=z.r/40,b=new Sculpt()
    b.add(lathe([[r*.95,-.62],[r*1.015,-.3],[r*.98,-.02],[r*.955,.0]],64),'red',0,0,0,{c:'#c4231c'}).add(rod(r*.955,r*.955,.05,64),'dough',0,-.02,0,{c:'#f1d9ac',shade:(c,x,y,q)=>{const d=Math.hypot(x,q)/r;c.multiplyScalar(d<.05?.86:1)}}).add(ring(r*.965,.055,72,6),'gold',0,0,0,{rx:Math.PI/2})
    for(let i=0;i<36;i++){const a=i/36*Math.PI*2;b.add(ball(.075,7,5),'gold',Math.cos(a)*r*1.0,-.13,Math.sin(a)*r*1.0)}
    this.pads=[0,1].map(()=>{const m=b.mesh(this.paint);m.visible=false;this.live.add(m);return m})
    const FACE=`float a=ang(p),u=V.x,win=V.y;float rr=d/R;
      o+=glow(vec3(.62,.09,.06),0.);put(o,paint(vec3(.50,.035,.03),(band(d-R*.8,.05)+band(d-R*.72,.02))*.85));
      vec2 q=p;float yy=max(edge(length(q)-R*.40)-edge(length(q)-R*.36),0.);put(o,paint(vec3(.5,.035,.03),yy*.85));
      for(int i=0;i<4;i++){float g=float(i)*1.5708+.785;vec2 c=vec2(cos(g),sin(g))*R*.56;float on=step(float(i)+.5,V.z);vec3 L=i==0?vec3(1.,.2,.1):i==1?vec3(1.,.55,.1):i==2?vec3(1.,.85,.2):vec3(.3,1.,.5);float e=length(p-c)-R*.075;put(o,paint(mix(vec3(.3,.12,.08),L,on),edge(e)));o+=glow(L*on*1.3,smoothstep(R*.12,0.,e)*.6);}
      o+=glow(vec3(1.,.68,.22)*.95*win,edge(d-R)*(.35+.3*sin(d*9.-T*30.)));o+=glow(vec3(.45,1.,.6)*1.2*V.w,edge(d-R)*V.w);`
    this.face=this.decal(r*2+.2,FACE,{y:RISE+.02,order:1}).at(0,0,r)
    // The rim is the target. The bright ring reaches it exactly on the beat, and the
    // gold band is as wide as the perfect window at the ring's own speed.
    this.close=this.decal(r*2+9,`float u=V.x,speed=V.y,w=.22*speed;float ring_=R+u*speed;float gap=abs(u);
      put(o,paint(vec3(.05,.0,.06),edge(d-R-w)*(1.-edge(d-R+.02))*.62));o+=glow(vec3(1.,.72,.2)*(.55+1.6*V.z),edge(d-R-w)*(1.-edge(d-R+.0))*.6);o+=glow(vec3(1.,.8,.35)*1.6,band(d-R-w,.035)+band(d-R-.02,.05));
      vec3 c=mix(vec3(.35,.85,1.),vec3(1.,.95,.6),smoothstep(.5,.0,gap));if(u>-.02&&u<1.9){put(o,paint(vec3(.02,.0,.05),band(d-ring_,.15)*.7));o+=glow(c*2.5,band(d-ring_,.085));o+=glow(c*.7,smoothstep(.8,0.,d-ring_)*step(ring_,d)*.55);}
      float t=fract(ang(p)*4.+.5);o+=glow(c*1.5,step(u,1.9)*edge(max(abs(t-.5)*TAU*d/4.-.09,abs(d-R-w-.28)-.17))*step(0.,u));`,{y:.05,order:2})
    this.boom=this.decal(r*2+9,`float f=V.x;o+=glow(C*2.2*(1.-f),band(d-R*(1.+f*.85),.12*(1.-f)+.02));o+=glow(C*(1.-f)*.8,band(d-R*(1.+f*.5),.05));`,{color:'#ffcf5a',y:.06,order:2});this.wave=1
    this.ray=this.beam('#ffb04a',5);this.pad=0;this.pose=[{x:mx(z.x),z:mz(z.y),y:-1},{x:0,z:0,y:-1}];this.skin=0;this.n=s.beat?.n
    this.lamps=[];const sd=new Sculpt();drum(sd,1.05,1.25,{c:'#c0241d'});this.side=sd.instanced(this.paint,2);this.live.add(this.side)
    const fl=new Sculpt();fl.add(cone(.2,.62,8),'light',0,.31,0,{c:'#ff7a1a',glow:1.7}).add(cone(.11,.38,8),'light',0,.24,.0,{c:'#fff0a0',glow:2.6});this.flames=fl.instanced(this.paint,40,{cast:false,receive:false});this.live.add(this.flames)
    const sg=new Signs(['节拍擂台']);sg.put('节拍擂台',0,5.36,-11.6,4.4);this.root.add(sg.mesh(1.7))
    const fans=[];for(let i=0;i<9;i++)fans.push([(i-4)*1.05,-12.6-(i%2)*.5,0,.9]);for(const k of [-1,1]){for(let i=0;i<4;i++)fans.push([k*(19.2-(i%2)*.4),-6.4+i*1.15,-k*1.4,-.4]);for(let i=0;i<3;i++)fans.push([k*20.2,2.9+i*1.1,-k*1.4,-.4])}this.crowd(fans)
  }
  // Seconds to the next downbeat, advanced locally between snapshots.
  left(s){return s.beat.time-Math.min(.12,this.actors.age)}
  height(p,a){return this.pose.reduce((h,o)=>o.y>-.4&&Math.hypot(a.x-o.x,a.z-o.z)<this.r+.15?Math.max(h,o.y):h,0)}
  update(s,p,dt,me){
    const z=s.zones[0],b=s.beat;if(!z||!b)return
    const x=mx(z.x),y=mz(z.y),u=s.phase==='play'?this.left(s):2,t=clock.value
    if(b.n!==this.n||Math.hypot(this.pose[this.pad].x-x,this.pose[this.pad].z-y)>.3){this.pad=1-this.pad;Object.assign(this.pose[this.pad],{x,z:y,y:-1,v:0});this.n=b.n;this.hit=false;this.fx.burst('dust',x,.2,y,2.2)}
    this.pose.forEach((o,i)=>{const live=i===this.pad;o.v=((o.v||0)+((live?RISE:-1.1)-o.y)*(live?190:60)*dt)*Math.exp(-dt*(live?11:9));o.y=Math.max(-1.1,o.y+o.v*Math.min(dt,.05));this.pads[i].visible=o.y>-.75;const k=live?this.skin:0;this.pads[i].position.set(o.x,o.y-k*.1,o.z);this.pads[i].scale.set(1+k*.02,1-k*.12,1+k*.02)})
    if(!this.hit&&u<=0&&s.phase==='play'){this.hit=true;this.skin=1;this.wave=0;this.cheer=1;this.stage.kick(.22);for(let i=0;i<6;i++)this.fx.burst('gold',x+Math.cos(i*1.047)*this.r,.6,y+Math.sin(i*1.047)*this.r,.8);this.onBeat?.()}
    this.skin=Math.max(0,this.skin-dt*3.4);this.wave=Math.min(1,this.wave+dt*1.9)
    const top=Math.max(0,this.pose[this.pad].y)+.03,win=Math.abs(u)<=b.perfect?1:0,count=clamp(Math.floor((b.duration-u)/.5)+1,0,4),inside=Math.hypot(p.x-z.x,p.y-z.y)<=z.r
    this.face.at(x,y,this.r).v(u,win,count,inside&&win?.25:0);this.face.mesh.position.y=top;this.close.at(x,y,this.r).v(u,2.05,win,0);this.close.mesh.position.y=.05
    this.wave<1?this.boom.at(x,y,this.r).v(this.wave,0,0,0):this.boom.hide();this.ray.at(x,y,this.r,inside?.25:.9)
    // Flanking drums strike on every half second, louder on the downbeat.
    const half=((u%.5)+.5)%.5,thump=Math.pow(half/.5,3)*(u>1.5||u<0?1:.5);[-1,1].forEach((k,i)=>place(this.side,i,k*14.3,1.35,-10.6,{rx:Math.PI/2-.45,rz:-k*.2,s:[1+thump*.12,1-thump*.2,1+thump*.12]}));commit(this.side,2)
    let n=0;for(const q of s.players){const a=this.actors.pos(q.id),m=Math.min(5,Math.floor((q.streak||0)/2));if(!a||!m)continue;for(let i=0;i<m&&n<40;i++){const g=t*2.4+i/m*6.283;place(this.flames,n++,a.x+Math.cos(g)*.62,a.y+.12+Math.sin(t*9+i)*.05,a.z+Math.sin(g)*.62,{s:[.7,.75+.25*Math.sin(t*17+i*2),.7]})}}commit(this.flames,n)
  }
  badge(q,x,y,o,me){if(q.streak>1)o.text('连'+q.streak,x,y,{size:q.streak>5?15:12,color:q.streak>5?'#ffd23f':'#ffb06a'})}
  paintOver(s,p,o){
    const z=s.zones[0],b=s.beat;if(!z||!b||s.phase!=='play')return
    const u=this.left(s),inside=Math.hypot(p.x-z.x,p.y-z.y)<=z.r,q=o.at(mx(z.x),.2,mz(z.y)-this.r-.7),n=Math.ceil(u/.5)
    const word=Math.abs(u)<=b.perfect?'敲！':u>0?String(n):'';if(word)o.text(word,q.x,Math.max(96,q.y),{size:word==='敲！'?34:24,color:word==='敲！'?'#ffe27a':'#fff',line:'#6a0f3a',scale:1+.25*Math.pow(1-((u%.5)+.5)%.5*2,2),weight:900})
    if(!inside&&u<1.4){const a=o.at(mx(z.x),.2,mz(z.y));o.text('快上鼓！',a.x,a.y,{size:17,color:'#fff4d0',line:'#7a1410'})}
  }
  targets(s){const z=s.zones[0];return z?[{x:mx(z.x),z:mz(z.y),label:'鼓',color:'#ffb52e',big:true,hot:true}]:[]}
}
