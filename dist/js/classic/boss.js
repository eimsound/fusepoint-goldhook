// 年兽疑云: the temple square, one towering nian, and a traitor among relatives.
import * as THREE from '../../vendor/three.js'
import {Arena,Signs,mood,mx,mz,near,mix,clamp} from './arena.js'
import {Sculpt,clock,box,soft,ball,rod,cone,ring,lathe,tube} from './sculpt.js'
import {house,wall,tree,pine,lanternLine,lantern,stoneLion,curb,drum,outline} from './pieces.js'
import {Beast} from './beast.js'
import {WARNING} from './decals.js'
export default class Boss extends Arena{
  static mood=mood({top:'#120a26',mid:'#43264f',low:'#b04a3a',fog:'#35234a',near:54,far:90,hills:'#3a2140',sun:'#ffc99a',sunPower:2.2,sky:'#a48fe0',ground:'#7e3a2c',fill:1,weather:{snow:.3}})
  static ground=`void surface(vec2 p,inout S s){
    float d=field(p),r=length(p),t=atan(p.y,p.x);vec3 a=slab(p,vec2(1.45,1.45),0.);float j=smoothstep(.012,.05,a.x);
    s.c=mix(vec3(.05,.045,.05),mix(vec3(.25,.215,.21),vec3(.36,.30,.28),a.y)*(.72+.5*f2(p*1.9+a.z*8.)),j);s.r=mix(.95,.55+.3*a.z,j);s.h=j*.035+a.z*.012;
    if(r<7.05){ // A great bronze and stone wheel: trigrams around a yin and yang of clouds.
      float ringId=r<2.1?0.:r<4.?1.:r<6.4?2.:3.;float g=min(min(abs(r-2.1),abs(r-4.)),min(abs(r-6.4),abs(r-7.)));float n=ringId<1.5?8.:ringId<2.5?16.:32.;float sp=ringId<.5?1.:abs(fract(t/6.2832*n)-.5);sp=(.5-sp)*6.2832/n*r;if(ringId<.5)sp=1.;
      j=smoothstep(.01,.05,min(g,sp));vec3 base=ringId<.5?vec3(.30,.09,.07):ringId<1.5?vec3(.17,.17,.20):ringId<2.5?vec3(.35,.12,.09):vec3(.18,.17,.19);
      s.c=mix(vec3(.05,.04,.04),base*(.7+.55*f2(p*2.6)),j);s.h=j*.035;s.r=.5;
      float gold=smoothstep(.03,0.,min(abs(r-2.1),abs(r-6.4))-.055);
      vec2 q=p;float s1=length(q-vec2(0.,.95)),s2=length(q+vec2(0.,.95));float yy=step(0.,q.x);yy=s1<.95?0.:s2<.95?1.:yy;if(r<1.9){s.c=mix(s.c,mix(vec3(.62,.55,.44),vec3(.06,.05,.06),yy),.85);float e=min(s1,s2);if(e<.28)s.c=mix(vec3(.06,.05,.06),vec3(.62,.55,.44),s1<s2?0.:1.);}
      if(r>4.4&&r<6.){float sec=floor(t/6.2832*8.+.5),lt=(t-sec*6.2832/8.)*r;float row=floor((r-4.55)/.46);float bar=step(0.,row)*step(row,2.)*smoothstep(.02,.0,abs(fract((r-4.55)/.46)-.42)*.46-.1)*smoothstep(.02,0.,abs(lt)-.95);float br=step(.5,h2(vec2(sec+9.,row)));bar*=1.-br*smoothstep(.16,.13,abs(lt));gold=max(gold,bar);}
      inlay(s,vec3(.74,.48,.19),gold*.9);}
    // Claw marks and burnt cracks.
    for(int i=0;i<6;i++){vec2 c=vec2(sin(float(i)*4.1)*10.,cos(float(i)*2.3)*6.);vec2 q=(p-c)*rot(float(i)*1.9);for(int k=0;k<3;k++){float l=abs(q.y-.32*float(k)+.12*sin(q.x*2.))-.055*(1.-abs(q.x)/1.4);float m=smoothstep(.03,0.,l)*step(abs(q.x),1.4);s.h-=m*.05;s.c*=1.-.65*m;}}
    if(abs(p.x)<1.9&&p.y<-7.4){float f=smoothstep(1.9,1.86,abs(p.x));s.c=mix(s.c,vec3(.46,.035,.03)*(.8+.3*n2(p*vec2(30.,8.))),f);s.r=.95;float g=smoothstep(.03,0.,abs(abs(p.x)-1.62)-.05);inlay(s,vec3(.75,.5,.2),g);}
    puddle(s,p,.33);litter(s,p,.07,vec3(.62,.05,.03));snow(s,p,mix(.1,.84,smoothstep(-1.4,1.3,d)));}`
  scenery(b){
    curb(b,'stone',[[.15,0],[.15,.34],[.32,.4],[.6,.4],[.75,.34],[.75,0]],.15,.8,{snow:.7,c:'#9a8f8a'})
    outline(.6,2.35).forEach(([x,z])=>{if(z>8)return;b.add(rod(.13,.15,.72,8),'jade',x,.7,z,{c:'#cfc8ba'}).add(ball(.19,8),'jade',x,1.13,z,{c:'#cfc8ba',snow:.7})})
    // Temple: broad stairs, two storeys, bronze burner.
    for(let i=0;i<5;i++)b.add(box(9-i*.5,.28,.55),'stone',0,.14+i*.28,-10.9-i*.5,{snow:.35})
    b.add(box(19,1.4,8),'stone',0,.7,-17,{snow:.6});b.at(0,1.4,-16.6,{},()=>house(b,15,5.2,3.7,{lit:1.25}));b.at(0,6.7,-16.9,{},()=>house(b,10.5,3.8,2.2,{lit:1.4,door:false}))
    b.add(soft(3.6,1.1,.16,.05),'gold',0,5.35,-13.1,{rx:.14}).add(soft(3.36,.9,.2,.05),'red',0,5.35,-13.08,{rx:.14,c:'#6d1013'})
    for(const k of [-1,1]){
      b.at(k*5.9,0,-11.2,{ry:-k*.2},()=>stoneLion(b,1.45))
      b.at(k*14.2,0,-14.6,{},()=>house(b,6.4,4.4,2.7,{lit:1.1,door:false}))
      b.at(k*22.4,0,-3,{ry:-k*Math.PI/2},()=>house(b,13,4.6,3,{lit:1}))
      b.at(k*17.6,0,-9.6,{},()=>tree(b,k>0?31:44,5.6,{blossom:k>0?'#ff7a92':'#ffb24a',lanterns:4}))
      for(const [x,z] of [[8.6,-10.6],[16.7,-4.6],[16.7,.4],[16.7,5.4]])b.at(k*x,0,z,{},()=>{b.add(soft(.62,.3,.62,.05),'stone',0,.15,0,{snow:.5}).add(rod(.13,.17,1.15,8),'stone',0,.8,0).add(soft(.66,.12,.66,.03),'stone',0,1.4,0).add(soft(.4,.4,.4,.05),'light',0,1.65,0,{glow:1.7,c:'#ff9c3e'});for(const u of [-1,1])for(const v of [-1,1])b.add(box(.09,.44,.09),'stone',u*.22,1.66,v*.22);b.add(cone(.62,.42,4),'stone',0,2.06,0,{ry:.785,snow:.9}).light(0,0,3.3,1)})
      lanternLine(b,[k*1.8,6,-12.9],[k*13.4,5,-11.8],8,{sag:1.2,s:.66,light:2.2});lanternLine(b,[k*18.8,4.4,8],[k*18.9,4.4,-7],7,{sag:.9,s:.66,light:2.2})
      b.at(k*11.3,.75,-10.9,{rx:Math.PI/2},()=>drum(b,.8,.8));b.add(box(.9,.7,.7),'wood',k*11.3,.3,-10.9)
      for(let i=0;i<3;i++)b.at(k*(11+i*8),0,-25-i*2,{},()=>pine(b,6+i));b.at(k*11,0,-29,{},()=>house(b,11,5,3.4,{lit:.8,ribs:.8,door:false}))
    }
    b.at(0,0,-9.95,{},()=>{b.add(lathe([[.3,.55],[.62,.6],[.82,.9],[.78,1.25],[.92,1.34],[.86,1.4],[.7,1.3]],20),'brass');for(let i=0;i<3;i++){const a=i*2.094;b.add(rod(.09,.06,.7,7),'brass',Math.cos(a)*.5,.32,Math.sin(a)*.5)}for(const k of [-1,1])b.add(ring(.18,.05,12,5),'brass',k*.9,1.52,0);for(let i=0;i<7;i++)b.add(rod(.018,.018,.6,4),'red',(i-3)*.13,1.6,(i%2)*.14).add(ball(.03,5),'light',(i-3)*.13,1.92,(i%2)*.14,{glow:4,c:'#ff7a2a'})})
  }
  build(s){
    this.s=s
    this.beast=new Beast(this.live);this.b=null;this.clues=new Map();this.was=new Map();this.whisper=null;this.dim=1;this.show=0
    this.under=this.decal(6.4,`put(o,paint(vec3(.02,0.,.02),smoothstep(1.55,.5,d/R)*.72));float m=k;o+=glow(mix(vec3(1.,.6,.2),vec3(1.,.12,.04),m)*(1.+m*.6*sin(T*9.)),band(d-R,.045)*.9);`,{order:0})
    const cage=new Sculpt();for(let i=0;i<14;i++){const a=i/14*6.2832;cage.add(rod(.05,.05,2.5,7),'bamboo',Math.cos(a)*.95,1.25,Math.sin(a)*.95,{c:'#c9a04a'})}
    for(const y of [.12,1.25,2.45])cage.add(ring(.95,.075,28,6),'bamboo',0,y,0,{rx:Math.PI/2,c:'#a87c34'});for(let i=0;i<6;i++){const a=i/6*6.2832;cage.add(rod(.045,.045,1.08,6),'bamboo',Math.cos(a)*.48,2.67,Math.sin(a)*.48,{ry:-a,rz:1.12,order:'YXZ',c:'#c9a04a'})}cage.add(ring(.2,.05,16,6),'gold',0,3.12,0).add(ball(.13,8),'gold',0,2.9,0)
    this.cage=cage.mesh(this.paint);this.cage.visible=false;this.live.add(this.cage)
    this.spots=[];const sg=new Signs(['年兽庙']);sg.put('年兽庙',0,5.35,-12.95,2.9,{rx:.14});this.root.add(sg.mesh(1.6))
    const fans=[];for(const k of [-1,1]){for(let i=0;i<5;i++)fans.push([k*(17.9+(i%2)*.9),-3+i*1.75,-k*1.35]);for(let i=0;i<3;i++)fans.push([k*(12.7+i*1.1),-10.8,0])}
    this.crowd(fans)
  }
  update(s,p,dt,me){
    this.s=s;const t=clock.value,o=s.boss,k=near(9,dt);this.boss=o
    if(o){
      const x=mx(o.x),z=mz(o.y);this.b??={x,z};const vx=(x-this.b.x)*k/dt,vz=(z-this.b.z)*k/dt;this.b.x=mix(this.b.x,x,k);this.b.z=mix(this.b.z,z,k)
      const foe=s.players.reduce((a,q)=>!a||Math.hypot(q.x-o.x,q.y-o.y)<Math.hypot(a.x-o.x,a.y-o.y)?q:a,null),angry=o.hp/o.maxHp<.45
      if(angry&&!this.angry&&s.phase==='play'){this.beast.roar=1.2;this.stage.kick(.8);this.over.pop('年兽暴走了！',this.b.x,5.6,this.b.z,{size:28,color:'#ff6a3a',line:'#2a0504',life:1.6})}
      this.angry=angry;if(s.zones.length>(this.count||0)){this.beast.roar=1;this.fx.burst('dust',this.b.x,.2,this.b.z,2)}this.count=s.zones.length
      if(this.hp!=null&&o.hp<this.hp)this.beast.hurt=Math.min(1,this.beast.hurt+.5);if(this.hp!=null&&o.hp>this.hp){this.fx.burst('star',this.b.x,3.4,this.b.z,1.4);if(s.spy===me&&(p.suspect>0))this.whisper={text:'回血成功，别露馅',until:t+1.6}}this.hp=o.hp
      this.beast.update({x:this.b.x,z:this.b.z,face:s.phase==='intro'?Math.atan2(16-z,(s.round%2?13:-13)-x):foe?Math.atan2(foe.y-o.y,foe.x-o.x):Math.PI/2,speed:Math.hypot(vx,vz),angry},dt,t)
      if(angry&&(this.steam=(this.steam||0)-dt)<0){this.steam=.16;const a=this.beast.a;this.fx.burst('spark',this.b.x+Math.cos(a)*2.9,2.7,this.b.z+Math.sin(a)*2.9,.45)}
      this.under.at(this.b.x,this.b.z,o.r/40,angry?1:0)
    }else{this.under.hide();if(this.b){if(!this.beast.away){this.fx.burst(s.bossWon?'boom':'dust',this.b.x,2,this.b.z,3);this.fx.burst('gold',this.b.x,3,this.b.z,3);this.stage.kick(1);this.cheer=2}this.beast.leave(dt,s.bossWon)}}
    const list=s.zones.filter(z=>z.type==='warning'),pool=this.pool('warn',list.length,()=>this.decal(7,WARNING))
    list.forEach((z,i)=>pool[i].at(mx(z.x),mz(z.y),z.r/40,z.progress))
    // The square dims for the vote, leaving everyone in a pool of light.
    this.dim=mix(this.dim,s.voteTime?.28:s.reveal?.5:1,near(3,dt));const m=this.constructor.mood;this.stage.sun.intensity=m.sunPower*this.dim;this.stage.mood={...m,fill:m.fill*(.3+.7*this.dim)};this.stage.scene.environmentIntensity=(m.env??.5)*this.dim;this.ground.level.value=.35+.65*this.dim
    const lit=s.voteTime||s.reveal?s.players:[],spots=this.pool('spots',lit.length,()=>this.decal(4,`o+=glow(C*(.42+.1*sin(T*3.)),smoothstep(1.6,.1,d));o+=glow(C*.55,band(d-1.45,.025));`,{order:1}))
    lit.forEach((q,i)=>{const a=this.actors.pos(q.id);if(a)spots[i].at(a.x,a.z,1).color(s.reveal&&q.id===s.spy?'#ff4a2a':q.id===p.vote?'#ff8a3a':'#ffd9a0')})
    for(const q of s.players){
      const a=this.actors.pos(q.id);if(!a)continue
      if(q.suspect>.55&&!(this.was.get(q.id)>.55)){this.clues.set(q.id,(this.clues.get(q.id)||0)+1);this.over.pop('？！',a.x,2.7,a.z,{size:24,color:'#ff5a4a',line:'#fff2e0',life:.9})}
      this.was.set(q.id,q.suspect||0)
      if(q.suspect>0)this.actors.marks.put(1,a.x,a.z,1.5,{c:'#ff2a3a',alpha:clamp(q.suspect*2),y:.05})
      if(q.vote){const g=this.actors.pos(q.vote);if(g&&(s.voteTime||s.reveal))this.actors.streaks.put(a.x,1.5,a.z,g.x-a.x,0,g.z-a.z,q.id===me?.12:.07,q.id===me?'#ffd23f':'#ff8a6a',1.5,{line:1})}
    }
    if(s.reveal){
      const a=this.actors.pos(s.spy);this.show+=dt
      if(a){this.cage.visible=!!s.caught;const y=Math.max(a.y,9-this.show*this.show*26);this.cage.position.set(a.x,y,a.z);this.cage.rotation.y+=dt*(y>a.y?4:.5);if(s.caught&&y<=a.y&&!this.slam){this.slam=true;this.stage.kick(1);this.fx.burst('dust',a.x,.2,a.z,2.4);this.over.pop('逮住你了！',a.x,4.5,a.z,{size:28,color:'#ffe27a',life:1.6})}
        if(!s.caught&&!this.slam){this.slam=true;this.fx.burst('boom',a.x,1.5,a.z,1.8);this.over.pop('嘿嘿，没想到吧',a.x,3.6,a.z,{size:25,color:'#ffd0ff',line:'#4a1050',life:1.6})}}
    }
  }
  // Voters point at their suspect. At the reveal the traitor sulks or gloats.
  act(p,h){
    const s=this.s,spy=s.reveal&&p.id===s.spy;h.pose=s.reveal?spy?s.caught?'sad':'hips':s.caught?'cheer':'panic':s.voteTime&&p.vote&&Math.hypot(p.vx,p.vy)<30?'accuse':null;h.mood=s.boss&&this.angry&&Math.hypot(p.x-s.boss.x,p.y-s.boss.y)<200?'scared':null
  }
  turn(p){if(!(this.s?.voteTime&&p.vote))return this.s?.reveal?Math.PI/2:null;const a=this.actors.pos(p.id),b=this.actors.pos(p.vote);return a&&b?Math.atan2(b.z-a.z,b.x-a.x):null}
  // The traitor goes up in the air, clear of the crowd, caged or gloating.
  height(p){const s=this.s;return s?.reveal&&this.slam&&p.id===s.spy?1.9:0}
  focus(s,p,wide){return s.reveal?this.actors.pos(s.spy):s.boss?this.lean(p,this.b,wide):null}
  zoom(s){return 1}
  paintOver(s,p,o){
    if(!s.boss||!this.b)return
    const f=s.boss.hp/s.boss.maxHp,q=o.at(this.b.x,5.35,this.b.z),w=118*o.unit;if(q.out)return;q.y=Math.max(q.y,118)
    o.bar(q.x,q.y,w,f,this.angry?'#ff3a24':'#ffb02e');o.text(this.angry?'年兽 · 暴走':'年兽',q.x,q.y-12*o.unit,{size:14,color:this.angry?'#ff8a6a':'#ffe2a0'})
  }
  badge(p,x,y,o){if(p.suspect>0)o.text('！',x,y-4*o.unit,{size:26,color:'#ff3a3a',line:'#fff4e0',scale:1+.15*Math.sin(clock.value*18)})}
  targets(s,p){
    if(s.voteTime&&p.vote){const a=this.actors.pos(p.vote);return a?[{x:a.x,z:a.z,label:'票',color:'#ff8a3a'}]:[]}
    return this.b&&s.boss?[{x:this.b.x,z:this.b.z,y:2,label:'兽',color:'#ff5a3a',ink:'#fff',big:true}]:[]
  }
  dispose(){this.beast.dispose();super.dispose()}
}
