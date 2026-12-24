// 节拍擂台: a lacquered opera stage where a giant drum pops up somewhere new each bar.
import {Arena,Signs,mood,mx,mz,near,mix,clamp} from './arena.js'
import {prop,batch,place,commit,clock} from './sculpt.js'
const RISE=.46
export default class Rhythm extends Arena{
  static mood=mood({top:'#12082e',mid:'#5a1f6a',low:'#e0506a',fog:'#451a56',near:56,far:92,hills:'#3a1a50',sun:'#ffd9b8',sunPower:2.1,sunAt:[-12,28,12],sky:'#c38cf5',ground:'#8a2f3e',fill:1.1,exposure:1.14})
  static drop=.82
  static warm='#ff8a4a'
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
  build(s){
    const z=s.zones[0],r=this.r=z.r/40
    this.pads=[0,1].map(()=>{const m=prop('pad');m.visible=false;this.live.add(m);return m})
    const FACE=`float a=ang(p),u=V.x,win=V.y;float rr=d/R;
      o+=glow(vec3(.62,.09,.06),0.);put(o,paint(vec3(.50,.035,.03),(band(d-R*.8,.05)+band(d-R*.72,.02))*.85));
      vec2 q=p;float yy=max(edge(length(q)-R*.40)-edge(length(q)-R*.36),0.);put(o,paint(vec3(.5,.035,.03),yy*.85));
      for(int i=0;i<4;i++){float g=float(i)*1.5708+.785;vec2 c=vec2(cos(g),sin(g))*R*.56;float on=step(float(i)+.5,V.z);vec3 L=i==0?vec3(1.,.2,.1):i==1?vec3(1.,.55,.1):i==2?vec3(1.,.85,.2):vec3(.3,1.,.5);float e=length(p-c)-R*.075;put(o,paint(mix(vec3(.3,.12,.08),L,on),edge(e)));o+=glow(L*on*1.3,smoothstep(R*.12,0.,e)*.6);}
      vec3 beatC=V.w<1.5?vec3(1.,.28,.18):V.w<2.5?vec3(.28,.62,1.):vec3(1.,.82,.22);
      o+=glow(beatC*.95*win,edge(d-R)*(.35+.3*sin(d*9.-T*30.)));o+=glow(beatC*1.1,edge(d-R*.92));`
    this.face=this.decal(r*2+.2,FACE,{y:RISE+.02,order:1}).at(0,0,r)
    // The rim is the target. The bright ring reaches it exactly on the beat, and the
    // gold band is as wide as the perfect window at the ring's own speed.
    this.close=this.decal(r*2+9,`float u=V.x,speed=V.y,w=.22*speed;float ring_=R+u*speed;float gap=abs(u);
      vec3 beatC=V.w<1.5?vec3(1.,.28,.18):V.w<2.5?vec3(.28,.62,1.):vec3(1.,.82,.22);
      put(o,paint(vec3(.05,.0,.06),edge(d-R-w)*(1.-edge(d-R+.02))*.62));o+=glow(beatC*(.55+1.6*V.z),edge(d-R-w)*(1.-edge(d-R+.0))*.6);o+=glow(beatC*1.6,band(d-R-w,.035)+band(d-R-.02,.05));
      vec3 c=mix(beatC,vec3(1.,.95,.6),smoothstep(.5,.0,gap));if(u>-.02&&u<1.9){put(o,paint(vec3(.02,.0,.05),band(d-ring_,.15)*.7));o+=glow(c*2.5,band(d-ring_,.085));o+=glow(c*.7,smoothstep(.8,0.,d-ring_)*step(ring_,d)*.55);}
      float t=fract(ang(p)*4.+.5);o+=glow(c*1.5,step(u,1.9)*edge(max(abs(t-.5)*TAU*d/4.-.09,abs(d-R-w-.28)-.17))*step(0.,u));`,{y:.05,order:2})
    this.boom=this.decal(r*2+9,`float f=V.x;o+=glow(C*2.2*(1.-f),band(d-R*(1.+f*.85),.12*(1.-f)+.02));o+=glow(C*(1.-f)*.8,band(d-R*(1.+f*.5),.05));`,{color:'#ffcf5a',y:.06,order:2});this.wave=1
    this.ray=this.beam('#ffb04a',5);this.pad=0;this.pose=[{x:mx(z.x),z:mz(z.y),y:-1},{x:0,z:0,y:-1}];this.skin=0;this.n=s.beat?.n
    this.side=batch('drum',2);this.flames=batch('flame',40);this.live.add(this.side,this.flames)
    const sg=new Signs(['节拍擂台']);sg.put('节拍擂台',0,5.36,-11.6,4.4);this.root.add(sg.mesh(1.7))
  }
  // Seconds to the next downbeat, advanced locally between snapshots.
  left(s){return s.beat.time-Math.min(.12,this.actors.age)}
  height(p,a){return this.pose.reduce((h,o)=>o.y>-.4&&Math.hypot(a.x-o.x,a.z-o.z)<this.r+.15?Math.max(h,o.y):h,0)}
  update(s,p,dt,me){
    const z=s.zones[0],b=s.beat;if(!z||!b)return
    const x=mx(z.x),y=mz(z.y),u=s.phase==='play'?this.left(s):2,t=clock.value
    if(b.n!==this.n||Math.hypot(this.pose[this.pad].x-x,this.pose[this.pad].z-y)>.3){this.pad=1-this.pad;Object.assign(this.pose[this.pad],{x,z:y,y:-1,v:0});this.n=b.n;this.hit=false;this.fx.burst('dust',x,.2,y,2.2)}
    this.pose.forEach((o,i)=>{const live=i===this.pad;o.v=((o.v||0)+((live?RISE:-1.1)-o.y)*(live?190:60)*dt)*Math.exp(-dt*(live?11:9));o.y=Math.max(-1.1,o.y+o.v*Math.min(dt,.05));this.pads[i].visible=o.y>-.75;const k=live?this.skin:0;this.pads[i].position.set(o.x,o.y-k*.1,o.z);this.pads[i].scale.set(this.r*(1+k*.02),1-k*.12,this.r*(1+k*.02))})
    if(!this.hit&&u<=0&&s.phase==='play'){this.hit=true;this.skin=1;this.wave=0;this.cheer=1;this.stage.kick(.22);for(let i=0;i<6;i++)this.fx.burst('gold',x+Math.cos(i*1.047)*this.r,.6,y+Math.sin(i*1.047)*this.r,.8);this.onBeat?.()}
    this.skin=Math.max(0,this.skin-dt*3.4);this.wave=Math.min(1,this.wave+dt*1.9)
    const top=Math.max(0,this.pose[this.pad].y)+.03,win=Math.abs(u)<=b.perfect?1:0,count=clamp(Math.floor((b.duration-u)/.5)+1,0,4),inside=Math.hypot(p.x-z.x,p.y-z.y)<=z.r
    this.face.at(x,y,this.r).v(u,win,count,b.note);this.face.mesh.position.y=top;this.close.at(x,y,this.r).v(u,2.05,win,b.note);this.close.mesh.position.y=.05
    this.wave<1?this.boom.at(x,y,this.r).v(this.wave,0,0,0):this.boom.hide();this.ray.at(x,y,this.r,inside?.25:.9)
    // Flanking drums strike on every half second, louder on the downbeat.
    const half=((u%.5)+.5)%.5,thump=Math.pow(half/.5,3)*(u>1.5||u<0?1:.5);[-1,1].forEach((k,i)=>place(this.side,i,k*14.3,1.35,-10.6,{rx:Math.PI/2-.45,rz:-k*.2,s:[1+thump*.12,1-thump*.2,1+thump*.12]}));commit(this.side,2)
    let n=0;for(const q of s.players){const a=this.actors.pos(q.id),m=Math.min(5,Math.floor((q.streak||0)/2));if(!a||!m)continue;for(let i=0;i<m&&n<40;i++){const g=t*2.4+i/m*6.283;place(this.flames,n++,a.x+Math.cos(g)*.62,a.y+.12+Math.sin(t*9+i)*.05,a.z+Math.sin(g)*.62,{s:[.7,.75+.25*Math.sin(t*17+i*2),.7]})}}commit(this.flames,n)
  }
  badge(q,x,y,o,me){if(q.streak>1)o.text('连'+q.streak,x,y,{size:q.streak>5?15:12,color:q.streak>5?'#ffd23f':'#ffb06a'})}
  paintOver(s,p,o){
    const z=s.zones[0],b=s.beat;if(!z||!b||s.phase!=='play')return
    const u=this.left(s),inside=Math.hypot(p.x-z.x,p.y-z.y)<=z.r,q=o.at(mx(z.x),.2,mz(z.y)-this.r-.7),n=Math.ceil(u/.5)
    const cue=['','红鼓','蓝鼓','双按！'][b.note]
    if(u>.22)o.text(cue,q.x,Math.max(96,q.y)+29*o.unit,{size:19,color:['','#ff9980','#85dbff','#ffe568'][b.note]})
    const word=Math.abs(u)<=b.perfect?'敲！':u>0?String(n):'';if(word)o.text(word,q.x,Math.max(96,q.y),{size:word==='敲！'?34:24,color:word==='敲！'?'#ffe27a':'#fff',line:'#6a0f3a',scale:1+.25*Math.pow(1-((u%.5)+.5)%.5*2,2),weight:900})
    if(!inside&&u<1.4){const a=o.at(mx(z.x),.2,mz(z.y));o.text('快上鼓！',a.x,a.y,{size:17,color:'#fff4d0',line:'#7a1410'})}
  }
  zoom(){return this.stage.h>this.stage.w*1.05?1.42:1}
  lean(p,t,wide){const z=this.pose?.[this.pad];return z?{x:z.x,z:z.z}:super.lean(p,t,wide)}
  focus(s,p,wide){const z=s.zones[0];return z?this.lean(p,{x:mx(z.x),z:mz(z.y)},wide):null}
  targets(s){const z=s.zones[0];return z?[{x:mx(z.x),z:mz(z.y),label:'鼓',color:s.beat?.note===2?'#5ab0ff':s.beat?.note===3?'#ffd24a':'#ff5a3a',big:true,hot:true}]:[]}
}
