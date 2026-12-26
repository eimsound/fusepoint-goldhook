// 年货夺金: a snowy courtyard, envelopes worn as a tower, a roaming treasure bowl.
import {Arena,mood,mx,mz,near,mix,clamp} from './arena.js'
import {batch,prop,clock,place,commit} from './sculpt.js'
import {Signs} from './arena.js'
const TOWER=14
export default class Loot extends Arena{
  static mood=mood({top:'#0a1434',mid:'#2c3f72',low:'#80546a',fog:'#364d67',sun:'#fff0cd',sunAt:[-19,24,12],sunPower:2.08,sky:'#93c4de',ground:'#6b5440',fill:.94,exposure:1.04,weather:{snow:.5,fireworks:.12}})
  static ground=`void surface(vec2 p,inout S s){
    float d=field(p);vec3 a=slab(p+vec2(.0,.3),vec2(1.46,.97),.5);float j=smoothstep(.012,.05,a.x);
    s.c=mix(vec3(.055,.077,.085),mix(vec3(.085,.159,.178),vec3(.125,.20,.225),a.y)*(.92+.14*f2(p*2.4+a.z*9.)),j);s.r=mix(.95,.62+.25*a.z,j);
    s.h=j*.035+a.z*.012+f2(p*5.)*.012*j;
    // Carved plaza with a coin and cloud ring at its heart.
    float c=length(p),t=atan(p.y,p.x);if(c<4.6){float seg=abs(fract(t/6.2832*24.)-.5)*c*.26;float g=smoothstep(.01,.045,min(seg,min(abs(c-3.1),abs(c-4.55))));
      if(c>3.1||c<3.){s.c=mix(vec3(.06,.05,.05),(c>3.1?vec3(.134,.166,.177):vec3(.135,.165,.165))*(.75+.5*f2(p*3.)),c>3.1?g:1.);s.h=(c>3.1?g:1.)*.03;s.r=.6;}
      float coin=max(smoothstep(.03,.0,abs(c-2.4)-.09),smoothstep(.03,0.,abs(max(abs(p.x),abs(p.y))-.72)-.07)*step(c,2.4));
      float cloud=smoothstep(.04,0.,abs(length(vec2(fract(t/6.2832*8.)-.5,(c-3.82)*.7)*vec2(2.6,1.))-.27)-.035)*step(3.2,c)*step(c,4.45);inlay(s,vec3(.48,.37,.22),max(coin,cloud)*.55);}
    float worn=smoothstep(1.6,-3.6,d);snow(s,p,mix(.86,.16,worn)+.1*sin(p.x*.7)*sin(p.y*.9));puddle(s,p,.08*worn);
    litter(s,p,.018*worn+.008,vec3(.62,.05,.03));
    if(d>1.2)snow(s,p+4.,.92);}`
  build(s){
    const signs=new Signs(['福','财','春','存','招财进宝']);signs.put('招财进宝',0,3.36,-11.99,2.9,{rx:.12})
    for(const k of [-1,1])signs.put('福',k*.33,2.12,-12.56,.34,{rz:Math.PI})
    this.root.add(signs.mesh(1.5))
    this.envelopes=batch('lucky',220);this.ingots=batch('ingot',60);this.live.add(this.envelopes,this.ingots)
    this.disc=this.decal(9,`
      if(d>R+.23)discard;
      float r=d/R,a=ang(p);
      vec2 light=vec2(-.7,.7);
      float relief=dot(light,p)/R;
      float sheen=exp(-pow(abs(relief-.22)*3.8,2.));
      vec3 bronze=mix(vec3(.18,.062,.013),vec3(.49,.22,.035),r);
      bronze+=vec3(.35,.24,.086)*(.7*sheen+.26*relief+.1);
      put(o,paint(vec3(.016,.011,.01),smoothstep(.23,.05,d-R)*.91));
      put(o,paint(bronze,edge(d-R)*.93));
      put(o,paint(vec3(.043,.019,.006),band(d-R,.114)));
      o+=glow(vec3(1.,.69,.215)*(.87+.36*relief),band(d-R,.061));
      float t=fract(a*16.)-.5;
      o+=glow(vec3(1.,.72,.28)*.7,edge(length(vec2(t*R*.36,d-R*.88))-.048));
      float stamp=max(abs(p.x),abs(p.y))-R*.23;
      put(o,paint(vec3(.052,.024,.009),band(stamp,.069)*.75));
      o+=glow(vec3(1.,.77,.33),band(stamp,.032));
      o+=glow(vec3(1.,.72,.26)*k,band(d-R*(.86-.43*k),.052));`)
    this.ray=this.beam('#ffb84a',6)
    this.bowl=prop('treasure');this.live.add(this.bowl);this.z={x:0,z:0};this.fill=0;this.takes=[]
  }
  stack(p){return p.bag>0?[1]:[]}
  sway(p){return clamp((p.bag-4)/TOWER,0,.9)}
  crown(p){return p.bag>0?Math.min(TOWER,p.bag)*.117+.29:0}
  update(s,p,dt){
    const t=clock.value,z=s.zones[0];if(!z)return
    this.z.x=mx(z.x);this.z.z=mz(z.y);this.fill=Math.max(0,this.fill-dt*1.5)
    this.disc.at(this.z.x,this.z.z,z.r/40,this.fill);this.ray.at(this.z.x,this.z.z,z.r/40,.31+this.fill*.43)
    const sq=1+Math.sin(this.fill*18)*.16*this.fill;this.bowl.position.set(this.z.x,2.87+Math.sin(t*1.8)*.105,this.z.z)
    this.bowl.rotation.y=t*.45;this.bowl.scale.set(.78/sq,.78*sq,.78/sq)
    let n=0,g=0
    for(const o of s.items){
      const x=mx(o.x),q=mz(o.y),rich=o.value>1,fade=clamp(o.ttl/.92,.55,1),bob=Math.sin(t*3.2+o.id*1.7)
      if(rich){if(g<60)place(this.ingots,g++,x,.32+bob*.07,q,{ry:t*1.4+o.id,rz:.16,s:1.3*fade});this.actors.marks.put(4,x,q,1.05,{c:'#ffb52e',a:clamp(o.ttl/9),b:1,alpha:.9})}
      else{if(n<120)place(this.envelopes,n++,x,.52+bob*.06,q,{ry:Math.sin(t*1.3+o.id)*.7,rx:-.42,s:1.12*fade});this.actors.marks.put(4,x,q,.62,{c:'#ff6a3a',alpha:.55})}
    }
    for(const v of s.players){
      const h=this.actors.heroes.get(v.id);if(!h||!v.bag)continue
      // The tower trails behind its owner and wobbles more as it grows.
      const m=Math.min(TOWER,v.bag),w=h.tow??={x:0,z:0};w.x=mix(w.x,-v.vx/205*.5,near(5,dt));w.z=mix(w.z,-v.vy/205*.5,near(5,dt))
      const head=h.at.y+1.69*h.group.scale.y+.04
      const fat=Math.min(1.09,.9+Math.max(0,v.bag-TOWER)*.022)
      for(let i=0;i<m&&n<220;i++){
        const f=(i+1)/TOWER,sway=Math.sin(t*6+i*.35+v.x*.01)*.006*f*m
        place(this.envelopes,n++,h.at.x+w.x*f+sway,head+i*.117,h.at.z+w.z*f+sway*.6,
          {rx:Math.PI/2+w.z*.3*f,ry:i*.37+h.at.a,rz:-w.x*.3*f,s:fat})
      }
    }
    for(let i=this.takes.length-1;i>=0;i--){
      const q=this.takes[i],dest=this.actors.pos(q.to),u=q.age+=dt/.32
      if(!dest||u>=1){this.takes.splice(i,1);continue}
      const x=mix(q.x,dest.x,u),z=mix(q.z,dest.z,u),y=1.8+Math.sin(u*Math.PI)*1.8
      if(n<220)place(this.envelopes,n++,x,y,z,{rz:u*6.28,ry:u*3,s:1.26})
      this.actors.streaks.put(x,y,z,(q.x-dest.x)*.4,-.25,(q.z-dest.z)*.4,.16,'#ffae43',1.5)
    }
    commit(this.envelopes,n);commit(this.ingots,g)
  }
  event(e,s,me){
    if(e.from&&(e.from===me||e.pid===me)){
      const from=this.actors.pos(e.from)
      if(from)this.takes.push({x:from.x,z:from.z,to:e.pid,age:0})
    }
    if(e.type==='score'&&s.zones[0]&&e.bank){
      const p=s.players.find(q=>q.id===e.pid),z=s.zones[0]
      if(p){this.fill=1;this.cheer=Math.min(1.5,this.cheer+.3+Number(e.text)*.03);if(e.pid===me)this.cues.impact({x:mx(z.x),z:mz(z.y)},z.r/40);this.fx.burst('gold',mx(e.x),1.6,mz(e.y),e.pid===me?1.26:.59)}
    }
    if(e.type==='notice'&&e.text.includes('外圈'))this.cheer=1
  }
  badge(p,x,y,o,me){
    if(p.id!==me&&p.bag>=5)o.text('×'+p.bag,x,y+12*o.unit,{size:12,color:'#ffdf91',chip:'#2c231ed9',line:null})
  }
  targets(s,p){
    const out=p.bag?[{x:this.z.x,z:this.z.z,label:'存',color:'#ffc23a',big:true,hot:p.bag>=5}]:[]
    let rich,best=Infinity
    for(const item of s.items)if(item.value>1){
      const d=(item.x-p.x)**2+(item.y-p.y)**2
      if(d<best){rich=item;best=d}
    }
    if(rich)out.push({x:mx(rich.x),z:mz(rich.y),label:'宝',color:'#ffe28a'})
    return out
  }
}
