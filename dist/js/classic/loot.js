// 年货夺金: a snowy courtyard, envelopes worn as a tower, a roaming treasure bowl.
import {Arena,mood,mx,mz,near,mix,clamp} from './arena.js'
import {Sculpt,place,commit,clock,box,soft,ball,rod,ring,lathe} from './sculpt.js'
import {house,wall,tree,pine,lanternLine,lantern,gift,ingot,envelope,snowman,stoneLion,crackers,curb,outline,stall} from './pieces.js'
import {Signs} from './arena.js'
const TOWER=14
export default class Loot extends Arena{
  static mood=mood({top:'#0a1434',mid:'#2c3f72',low:'#80546a',fog:'#26375f',fill:1.1,weather:{snow:.5,fireworks:.12}})
  static ground=`void surface(vec2 p,inout S s){
    float d=field(p);vec3 a=slab(p+vec2(.0,.3),vec2(1.15,.72),.5);float j=smoothstep(.012,.05,a.x);
    s.c=mix(vec3(.05,.055,.065),mix(vec3(.17,.19,.23),vec3(.30,.31,.34),a.y)*(.78+.45*f2(p*2.4+a.z*9.)),j);s.r=mix(.95,.62+.25*a.z,j);
    s.h=j*.035+a.z*.012+f2(p*5.)*.012*j;
    // Carved plaza with a coin and cloud ring at its heart.
    float c=length(p),t=atan(p.y,p.x);if(c<4.6){float seg=abs(fract(t/6.2832*24.)-.5)*c*.26;float g=smoothstep(.01,.045,min(seg,min(abs(c-3.1),abs(c-4.55))));
      if(c>3.1||c<3.){s.c=mix(vec3(.06,.05,.05),(c>3.1?vec3(.36,.16,.13):vec3(.34,.32,.30))*(.75+.5*f2(p*3.)),c>3.1?g:1.);s.h=(c>3.1?g:1.)*.03;s.r=.6;}
      float coin=max(smoothstep(.03,.0,abs(c-2.4)-.09),smoothstep(.03,0.,abs(max(abs(p.x),abs(p.y))-.72)-.07)*step(c,2.4));
      float cloud=smoothstep(.04,0.,abs(length(vec2(fract(t/6.2832*8.)-.5,(c-3.82)*.7)*vec2(2.6,1.))-.27)-.035)*step(3.2,c)*step(c,4.45);inlay(s,vec3(.78,.52,.2),max(coin,cloud));}
    float worn=smoothstep(1.6,-3.6,d);snow(s,p,mix(.86,.16,worn)+.1*sin(p.x*.7)*sin(p.y*.9));puddle(s,p,.36*worn);
    litter(s,p,.09*worn+.03,vec3(.62,.05,.03));
    if(d>1.2)snow(s,p+4.,.92);}`
  scenery(b){
    curb(b,'stone',[[.15,0],[.15,.26],[.3,.32],[.55,.32],[.7,.26],[.7,0]],.12,.8,{snow:.75})
    b.at(0,0,-15.2,{},()=>house(b,12.5,5,3.5,{lit:1}))
    b.add(soft(3.2,1,.16,.05),'red',0,3.35,-12.1,{c:'#7d1416',rx:.12}).add(soft(3.4,1.16,.1,.05),'gold',0,3.35,-12.2,{rx:.12})
    for(const k of [-1,1]){
      b.at(k*12.2,0,-15.4,{},()=>house(b,6.6,4,2.7,{lit:.9,door:false}))
      b.at(k*21.2,0,-3.6,{ry:-k*Math.PI/2},()=>house(b,11,4.4,2.8,{lit:.9}))
      b.at(k*18.2,0,8.6,{ry:-k*Math.PI/2},()=>wall(b,8,1.5))
      b.at(k*4.7,0,-11.1,{ry:-k*.25},()=>stoneLion(b,1.1))
      lantern(b,k*2.7,2.85,-12.4,1.15,{light:3.2});lantern(b,k*5.4,2.85,-12.4,.9,{light:2.6})
      crackers(b,k*3.95,3.2,-12.35,11,{s:1.15})
      lanternLine(b,[k*17,4.6,-10.4],[k*5.8,5,-12],5,{sag:1.1,s:.6,light:2,colors:['#ff3a22','#ffb02e']})
      lanternLine(b,[k*18.4,3.6,7.5],[k*18.4,4.2,-9],7,{sag:1,s:.6,light:2.4})
      b.at(k*16.8,0,-10,{},()=>tree(b,k>0?11:7,5.2,{lanterns:3}))
      b.at(k*16.7,0,5.6,{ry:-k*.7},()=>snowman(b,.95,k>0?'#d42a24':'#2f6fb0'))
      b.at(k*17.3,0,1.6,{ry:-k*Math.PI/2},()=>stall(b,k>0?'#c8322a':'#2f7a5c'))
      for(let i=0;i<5;i++)gift(b,k*(8.2+i*.8),0,-10.6-(i%2)*.7,.95+(i%3)*.2,['#d42a24','#2f7a5c','#e0a02c','#8a3a86','#d42a24'][i],i)
      gift(b,k*8.7,.5,-10.8,.8,'#e0a02c',.5);for(let i=0;i<3;i++)gift(b,k*17,0,3.7+i*.75,.8,['#e0a02c','#d42a24','#2f6fb0'][i],i*.6)
      ingot(b,k*7,0,-10.4,1.3,{ry:k*.4});ingot(b,k*7.5,.36,-10.5,1,{ry:-.6})
      for(let i=0;i<3;i++)b.at(k*(7+i*9),0,-22-i*2,{},()=>house(b,8,5,3,{lit:.7,ribs:.7,door:false}))
      for(let i=0;i<3;i++)b.at(k*(20+i*3),0,-13-i*3,{},()=>pine(b,5+i))
      for(const x of [6,12])b.at(k*x,0,10.7,{},()=>{b.add(soft(.36,.42,.36,.05),'stone',0,.2,0,{snow:.8});lantern(b,0,.72,0,.55,{light:2.6})})
    }
  }
  build(s){
    const signs=new Signs(['福','财','春','存','招财进宝']);signs.put('招财进宝',0,3.37,-12,2.9,{rx:-.12+.0,h:2.9})
    for(const k of [-1,1])signs.put('福',k*.33,2.12,-12.56,.34,{rz:Math.PI})
    this.root.add(signs.mesh(1.5))
    const e=new Sculpt();envelope(e,0,0,0,1);this.envelopes=e.instanced(this.paint,220);this.live.add(this.envelopes)
    const g=new Sculpt();ingot(g,0,0,0,1.25);this.ingots=g.instanced(this.paint,60);this.live.add(this.ingots)
    this.disc=this.decal(9,`
      float r=d/R,a=ang(p*rot(T*.12));put(o,paint(vec3(.42,.19,.03),edge(d-R)*.82));
      o+=glow(vec3(1.,.62,.14)*(.35+.5*k),smoothstep(1.,.2,r)*edge(d-R)*(.6+.4*sin(a*TAU*12.)));
      o+=glow(vec3(1.,.74,.26)*1.5,band(d-R+.05,.06));o+=glow(vec3(1.,.66,.2)*1.1,band(d-R*.8,.022)+band(d-R*.45,.022));
      float t=fract(a*16.)-.5;o+=glow(vec3(1.,.7,.25),edge(length(vec2(t*R*.36,d-R*.9))-.055));
      vec2 q=p*rot(T*.12);o+=glow(vec3(1.,.72,.26)*1.3,band(max(abs(q.x),abs(q.y))-R*.2,.035));
      o+=glow(vec3(1.,.66,.2)*(1.-fract(T*.7)),band(d-R*(1.+fract(T*.7)*.32),.035)*.8);`)
    this.ray=this.beam('#ffb84a',6)
    const bowl=new Sculpt();bowl.add(lathe([[.001,.1],[.42,.1],[.5,0],[.56,.08],[.95,.55],[1.06,1],[1.16,1.08],[1.08,1.12],[.96,1.02],[.001,.86]],26),'gold')
    for(let i=0;i<8;i++){const a=i*.785;bowl.add(ball(.09,8),'paper',Math.cos(a)*1.0,.72,Math.sin(a)*1.0,{c:'#d8261c',glow:.5})}
    for(const k of [-1,1])bowl.add(ring(.22,.06,14,6),'gold',k*1.18,.82,0)
    for(let i=0;i<9;i++)ingot(bowl,Math.cos(i*2.4)*.5*(i?1:0),.94+(i%3)*.14,Math.sin(i*2.4)*.5*(i?1:0),.95,{ry:i})
    this.bowl=bowl.mesh(this.paint);this.live.add(this.bowl);this.z={x:0,z:0};this.fill=0
    this.crowd([...[-13.6,-12.4,-10.8].map(x=>[x,-10.9]),...[10.9,12.1,13.4].map(x=>[x,-10.9]),...[-4,-2,0,2,4].flatMap(z=>[[-19.4,z-.5,1.4],[19.4,z-.5,-1.4]]),[-2.1,-11.6],[2.1,-11.6]])
  }
  stack(p){return p.bag>0?[1]:[]}
  sway(p){return clamp((p.bag-4)/TOWER,0,.9)}
  crown(p){return p.bag>0?Math.min(TOWER,p.bag)*.15+.2:0}
  update(s,p,dt){
    const t=clock.value,z=s.zones[0],k=near(12,dt);if(!z)return
    this.z.x=mix(this.z.x,mx(z.x),this.warm?k:1);this.z.z=mix(this.z.z,mz(z.y),this.warm?k:1);this.warm=true;this.fill=Math.max(0,this.fill-dt*1.5)
    this.disc.at(this.z.x,this.z.z,z.r/40,this.fill);this.ray.at(this.z.x,this.z.z,z.r/40,1+this.fill)
    const sq=1+Math.sin(this.fill*18)*.16*this.fill;this.bowl.position.set(this.z.x,3.5+Math.sin(t*1.8)*.14,this.z.z);this.bowl.rotation.y=t*.6;this.bowl.scale.set(1/sq,sq,1/sq)
    let n=0,g=0
    for(const o of s.items){
      const x=mx(o.x),q=mz(o.y),rich=o.value>1,fade=o.ttl<3&&Math.sin(o.ttl*18)<-.2?.45:1,bob=Math.sin(t*3.2+o.id*1.7)
      if(rich){if(g<60)place(this.ingots,g++,x,.32+bob*.07,q,{ry:t*1.4+o.id,rz:.16,s:1.3*fade});this.actors.marks.put(4,x,q,1.05,{c:'#ffb52e',a:clamp(o.ttl/9),b:1,alpha:.9})}
      else{if(n<120)place(this.envelopes,n++,x,.52+bob*.06,q,{ry:Math.sin(t*1.3+o.id)*.7,rx:-.42,s:1.12*fade});this.actors.marks.put(4,x,q,.62,{c:'#ff6a3a',alpha:.55})}
    }
    for(const v of s.players){
      const h=this.actors.heroes.get(v.id);if(!h||!v.bag)continue
      // The tower trails behind its owner and wobbles more as it grows.
      const m=Math.min(TOWER,v.bag),w=h.tow??={x:0,z:0};w.x=mix(w.x,-v.vx/205*.5,near(5,dt));w.z=mix(w.z,-v.vy/205*.5,near(5,dt))
      for(let i=0;i<m&&n<220;i++){const f=(i+1)/TOWER,sway=Math.sin(t*6+i*.35+v.x*.01)*.05*f*m*.12;place(this.envelopes,n++,h.at.x+w.x*f*1.5+sway,h.at.y+1.82+i*.15,h.at.z+w.z*f*1.5+sway*.6,{rx:Math.PI/2+w.z*.5*f,ry:i*2.1+h.at.a,rz:-w.x*.5*f,s:.98})}
    }
    commit(this.envelopes,n);commit(this.ingots,g)
  }
  event(e,s,me){
    if(e.type==='score'&&s.zones[0]&&/^\+\d+$/.test(e.text||'')){
      const p=s.players.find(q=>q.id===e.pid),z=s.zones[0]
      if(p&&!p.bag&&Math.hypot(e.x-z.x,e.y-z.y)<z.r+30){this.fill=1;this.cheer=Math.min(1.5,this.cheer+.3+Number(e.text)*.03);this.fx.burst('gold',mx(z.x),3.8,mz(z.y),2);this.fx.burst('gold',mx(e.x),1.6,mz(e.y),1.4)}
    }
    if(e.type==='notice'&&e.text.includes('外圈'))this.cheer=1
  }
  badge(p,x,y,o,me){if(p.bag)o.text('×'+p.bag,x,y-3*o.unit,{size:p.bag>=5?17:14,color:p.bag>=5?'#ffd23f':'#ffb7a0',weight:900})}
  paintOver(s,p,o){const z=s.zones[0];if(!z)return;const q=o.at(this.z.x,.3,this.z.z+z.r/40*.72);o.text('存钱',q.x,q.y,{size:15,color:'#ffe9ac',line:'#6a3206'})}
  targets(s,p){
    const out=[{x:this.z.x,z:this.z.z,label:'存',color:'#ffc23a',big:true,hot:p.bag>=5}]
    const rich=s.items.filter(o=>o.value>1).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0]
    if(rich)out.push({x:mx(rich.x),z:mz(rich.y),label:'宝',color:'#ffe28a'})
    return out
  }
}
