// 炮塔争夺: a giant lacquered xiangqi board. Red holds the left bank, blue the right.
import * as THREE from '../../vendor/three.js'
import {Arena,Signs,Banner,mood,mx,mz,near,mix,clamp} from './arena.js'
import {Sculpt,clock,place,commit,box,soft,ball,rod,cone,ring,pill,lathe,tube} from './sculpt.js'
import {house,tree,pine,lanternLine,lantern,curb,drum,roof} from './pieces.js'
import {swing} from './actors.js'
import {TEAM} from './decals.js'
// Towers stand at the back of their ring, so nobody fighting over one is hidden.
const GREY='#d8cdb8',TOP=2.45,BACK=1.75
const piece=(b,x,z,r=.95,ry=0,c='#e9cf9c')=>b.at(x,0,z,{ry},()=>b.add(lathe([[.001,0],[r*.86,0],[r,.16],[r,.38],[r*.88,.56],[.001,.56]],26),'dough',0,0,0,{c,rough:.38,shade:(k,px,y,pz)=>k.multiplyScalar(.82+.18*Math.sin(px*9+Math.sin(pz*5)))}).add(ring(r*.72,.028,30,5),'red',0,.565,0,{rx:Math.PI/2}))
export default class Zone extends Arena{
  static mood=mood({top:'#1a1742',mid:'#7a3f6e',low:'#f08a5a',fog:'#6a3f62',near:56,far:92,hills:'#54305a',sun:'#ffcf9a',sunPower:2.7,sunAt:[-19,24,9],sky:'#b9a4ee',ground:'#8a4a34',fill:1,weather:{snow:.3}})
  static warm='#ffa050'
  static stars=.5
  static ground=`void surface(vec2 p,inout S s){
    float d=field(p);
    if(d<.02){ // Honey-coloured planks under old lacquer.
      float row=floor(p.y/1.12);float w=f2(vec2(p.x*.55+row*7.,p.y*7.))*.7+n2(vec2(p.x*2.2+row*3.,p.y*38.))*.3;float j=abs(fract(p.y/1.12)-.5)*1.12;j=smoothstep(.56,.53,j);
      float butt=abs(fract(p.x/7.3+h2(vec2(row,3.)))-.5)*7.3;j*=smoothstep(3.65,3.63,butt);
      s.c=mix(vec3(.42,.235,.105),vec3(.74,.50,.26),w)*(.86+.28*h2(vec2(row,8.)));s.c*=mix(.32,1.,j);s.r=mix(.8,.36+.25*w,j);s.h=j*.03+w*.012;
      // Team stain on each bank.
      float bank=smoothstep(1.35,15.,abs(p.x));s.c=mix(s.c,s.c*(p.x<0.?vec3(1.22,.66,.52):vec3(.66,.82,1.18)),.25+.55*bank);
      vec2 g=vec2(2.7,1.95);float ax=abs(p.x);float l=9.;
      if(ax<13.6&&abs(p.y)<7.95){float gx=abs(fract((ax-1.35)/g.x+.5)-.5)*g.x,gy=abs(fract(p.y/g.y+.5)-.5)*g.y;if(ax>1.30)l=min(l,max(gx,0.));if(ax>1.30)l=min(l,gy);l=min(l,abs(abs(p.y)-7.8));
        vec2 q=vec2(ax-9.45,p.y);if(ax>8.1&&ax<13.5&&abs(p.y)<1.95){vec2 u=vec2((ax-10.8)/2.7,p.y/1.95);l=min(l,abs(abs(u.x)-abs(u.y))*1.55);}
        // Corner ticks where cannons and soldiers start.
        vec2 c=vec2((ax-1.35)/g.x,p.y/g.y);vec2 cell=floor(c+.5);vec2 o=abs(c-cell)*g;bool mark=(cell.x==1.&&mod(cell.y,2.)==0.)||(cell.x==2.&&abs(cell.y)==3.);if(mark&&max(o.x,o.y)<.62&&min(o.x,o.y)>.16)l=min(l,min(abs(o.x-.2),abs(o.y-.2)));}
      l=min(l,abs(rr(p,vec2(14.15,8.25),1.4))-.03);
      ink(s,vec3(.10,.028,.018),smoothstep(.055,.025,l)*.92);s.h-=smoothstep(.06,.02,l)*.012;
      if(ax<1.3&&abs(p.y)<7.75){float w2=f2(vec2(p.x*1.6,p.y*.8+sin(p.x*3.)));float wave=abs(fract(p.y*.55+sin(p.x*2.4)*.16+w2*.3)-.5);s.c=mix(vec3(.05,.17,.24),vec3(.13,.36,.42),w2);s.r=.12;s.h=w2*.02;inlay(s,vec3(.76,.6,.34),smoothstep(.05,.02,wave)*.75);}
      s.c*=mix(.62,1.,smoothstep(-.0,-.75,d));puddle(s,p,.16);litter(s,p,.03,vec3(.62,.05,.03));float dust=smoothstep(-2.2,.2,d);snow(s,p,dust*.62);
    }else{vec3 a=slab(p,vec2(1.7,1.1),.5);float j=smoothstep(.01,.06,a.x);s.c=mix(vec3(.05,.045,.06),mix(vec3(.21,.19,.22),vec3(.33,.29,.30),a.y)*(.75+.5*f2(p*1.7)),j);s.h=j*.04;s.r=.85;snow(s,p,mix(.52,.92,smoothstep(.6,6.,d)));litter(s,p,.05,vec3(.6,.05,.03));}}`
  scenery(b,s){
    curb(b,'red',[[.08,0],[.08,.2],[.2,.3],[.44,.3],[.56,.2],[.56,0]],.06,.7,{c:'#6b1a14',snow:.35});curb(b,'gold',[[.18,.305],[.18,.34],[.3,.34],[.3,.305]],.06,.7)
    // Fortress wall with crenels, gate house and beacon towers.
    b.add(box(46,3.1,2.4),'brick',0,1.55,-15.4,{c:'#7c7378'});b.add(box(46,.22,2.7),'stone',0,3.2,-15.4,{snow:.6});for(let i=0;i<30;i++)b.add(box(.9,.72,.44),'brick',(i-14.5)*1.55,3.66,-14.35,{c:'#7c7378',snow:.9})
    b.add(box(8.4,4.4,3.6),'brick',0,2.2,-15.2,{c:'#6f666c'}).add(box(8.8,.24,4),'stone',0,4.45,-15.2,{snow:.5});b.at(0,4.5,-15.6,{},()=>house(b,6.8,2.6,2.2,{lit:1.4}))
    b.add(new THREE.CylinderGeometry(1.5,1.5,.3,24,1,false,Math.PI/2,Math.PI),'dark',0,1.7,-13.36,{rx:Math.PI/2,c:'#2b1414'}).add(box(3,1.75,.3),'dark',0,.87,-13.36,{c:'#2b1414'})
    for(const k of [-1,1]){
      b.add(box(1.32,2.5,.18),'red',k*.7,1.3,-13.2).add(ring(.1,.025,12,5),'gold',k*.2,1.4,-13.06);for(let i=0;i<9;i++)b.add(ball(.06,6),'gold',k*(.34+(i%3)*.34),.6+(i/3|0)*.6,-13.1)
      const c=k>0?'#2a56a8':'#b3211c'
      b.at(k*17.8,0,-14.6,{},()=>{b.add(box(4.6,5.2,4.4),'brick',0,2.6,0,{c:'#6f666c'}).add(box(5,.24,4.8),'stone',0,5.2,0,{snow:.6});for(const x of [-1.8,1.8])for(const z of [-1.7,1.7])b.add(rod(.13,.15,2.2,8),'red',x,6.3,z,{c});b.add(soft(3.6,1.5,3.4,.1),'window',0,6.1,0,{glow:1.5,c:'#ffae52'});b.at(0,7.3,0,{},()=>roof(b,5.6,5.4,1.8));b.light(0,3.2,4.4,.8)})
      b.at(k*20,0,-2,{ry:-k*Math.PI/2},()=>{b.add(box(20,2.6,1.6),'brick',0,1.3,-1.6,{c:'#7c7378'}).add(box(20,.2,1.9),'stone',0,2.65,-1.6,{snow:.6});for(let i=0;i<13;i++)b.add(box(.9,.6,.4),'brick',(i-6)*1.55,3.05,-.85,{c:'#7c7378',snow:.9})})
      // Captured pieces are stacked on the sidelines, leftovers of an epic game.
      const wood='#e6c993';for(const [x,z,r,n] of [[16.9,-6.3,1.05,1],[17.1,-3.6,1.05,1],[17,3.4,1.05,2],[16.9,6.2,1.05,1]])for(let i=0;i<n;i++)b.at(0,i*.57,0,{},()=>piece(b,k*x,z,r,i,wood))
      b.at(k*7.1,.72,-11.2,{rx:Math.PI/2},()=>drum(b,.92,1.1,{c}));b.add(box(1.3,.5,.9),'wood',k*7.1,.1,-11.2)
      for(const x of [4.4,10.2]){b.add(rod(.05,.07,4.6,7),'wood',k*x,2.3,-11.7).add(cone(.1,.4,7),'gold',k*x,4.75,-11.7);b.at(k*x,0,-11.7,{},()=>b.add(cone(.42,.55,7),'stone',0,.2,0,{snow:.7}))}
      lanternLine(b,[k*1.6,5.4,-12.9],[k*15.4,5.2,-12.2],9,{sag:1.1,s:.6,light:2.2,colors:k>0?['#5a93ff','#ffb648']:['#ff3a22','#ffb648']})
      b.at(k*18.6,0,9.2,{},()=>tree(b,k>0?17:3,4.6,{lanterns:2}));b.at(k*13,0,-11.6,{ry:-k*.3},()=>this.cannon(b,c))
      for(let i=0;i<4;i++)b.at(k*(6+i*8),0,-25-(i%2)*3,{},()=>pine(b,6+i));b.at(k*13,0,-27,{},()=>house(b,11,5,3.4,{lit:.7,ribs:.8,door:false}))
    }
    s.zones.forEach(z=>this.tower(b,mx(z.x),mz(z.y)-BACK))
  }
  cannon(b,c){b.add(rod(.28,.4,2,14),'iron',0,.95,.2,{rx:1.1}).add(ring(.3,.07,16,6),'gold',0,1.42,1.08,{rx:-.47});for(const k of [-1,1])b.add(ring(.52,.09,18,6),'wood',k*.5,.56,0,{ry:Math.PI/2}).add(rod(.05,.05,1,5),'wood',k*.5,.56,0).add(rod(.05,.05,1,5),'wood',k*.5,.56,0,{rx:Math.PI/2});b.add(box(.7,.2,1.6),'red',0,.6,-.3,{c,rx:-.15})}
  tower(b,x,z){
    b.at(x,0,z,{},()=>{
      for(const i of [-1,1])for(const j of [-1,1]){b.add(tube([[i*.72,TOP-.1,j*.72],[i*.86,1.2,j*.86],[i*1.02,0,j*1.02]],.075,6,7),'wood',0,0,0,{c:'#8a4526'}).add(rod(.15,.19,.2,8),'stone',i*1.02,.1,j*1.02)}
      for(const [w,y] of [[1.62,TOP-.55]])for(const k of [-1,1])b.add(box(w,.08,.08),'beam',0,y,k*.78).add(box(.08,.08,w),'beam',k*.78,y,0)
      b.add(soft(1.9,.16,1.9,.05),'plank',0,TOP,0,{c:'#a5683a'}).add(rod(.62,.7,.18,20),'brass',0,TOP+.15,0)
      for(const k of [-1,1])b.add(soft(1.98,.26,.1,.03),'red',0,TOP+.14,k*.93).add(soft(.1,.26,1.98,.03),'red',k*.93,TOP+.14,0)
      b.add(rod(.045,.06,3.2,8),'wood',-.86,TOP+1.5,-.86).add(cone(.09,.34,8),'gold',-.86,TOP+3.25,-.86);lantern(b,.86,TOP-.42,.86,.42,{light:2});lantern(b,-.86,TOP-.42,.86,.42)
    })
  }
  build(s){
    const gun=new Sculpt();gun.add(soft(.62,.34,.7,.08),'red',-.05,.12,0,{tint:1,c:'#ffffff'}).add(rod(.19,.3,1.25,14),'iron',.34,.42,0,{rz:-1.35}).add(ring(.22,.06,16,6),'gold',.92,.55,0,{ry:Math.PI/2}).add(ring(.27,.045,16,6),'gold',.2,.39,0,{ry:Math.PI/2}).add(ball(.3,12),'iron',-.26,.3,0).add(ball(.09,8),'gold',-.58,.34,0)
    for(const k of [-1,1])gun.add(rod(.3,.3,.1,16),'wood',0,.16,k*.42,{rx:Math.PI/2}).add(ball(.08,8),'gold',0,.16,k*.48).add(ball(.07,8),'china',.52,.62,k*.15).add(ball(.035,6),'dark',.58,.63,k*.15)
    this.guns=gun.instanced(this.paint,3);this.live.add(this.guns);this.aimAt=s.zones.map(()=>Math.PI/2);this.kick=s.zones.map(()=>0)
    this.rings=s.zones.map((z,i)=>this.decal(z.r/20+.9,`
      float a=ang(p),r=d/R;put(o,paint(C*.22,edge(d-R)*.55));o+=glow(C*.55,smoothstep(.45,1.,r)*edge(d-R)*.75);
      float hatch=smoothstep(.42,.5,abs(fract((p.x+p.y)*.9-T*.5)-.5));o+=glow(D*.5,hatch*edge(d-R)*step(.001,k)*arc(p,k));
      o+=glow(mix(C,vec3(1.),.12)*1.5,band(d-R+.06,.06));
      put(o,paint(vec3(.03,.02,.03),band(d-R-.2,.13)*.75));float seg=smoothstep(.0,.05,abs(fract(a*24.)-.5)-.04);o+=glow(D*2.,band(d-R-.2,.095)*arc(p,k)*seg);
      o+=glow(C*V.x*1.6,band(d-R*(1.-V.x)*1.05,.09));`,{color:GREY,y:.03}).at(mx(z.x),mz(z.y),z.r/40,0))
    this.flags=s.zones.map(z=>new Banner(this.live,1.75,1.1,{color:GREY,x:mx(z.x)-.82,y:TOP+1.2,z:mz(z.y)-.86-BACK}))
    for(const k of [-1,1])for(const x of [4.4,10.2])new Banner(this.live,1.6,2.2,{color:TEAM[k>0?1:0],x:k*x,y:3.3,z:-11.7,ry:k>0?.12:-.12})
    this.owner=s.zones.map(z=>z.team);this.pulse=s.zones.map(()=>0)
    this.guards=this.guard().instanced(this.paint,12);this.runners=this.runner().instanced(this.paint,12);this.live.add(this.guards,this.runners);this.units=new Map()
    const words=['楚河','汉界','帅','将','车','马','炮','兵','卒','象'],sg=new Signs(words,{color:'#a3160f'}),bl=new Signs(words,{color:'#16488f'})
    const flat={rx:-Math.PI/2};[['车',16.9,-6.3,0],['马',17.1,-3.6,0],['炮',17,3.4,1],['兵',16.9,6.2,0]].forEach(([w,x,z,n])=>{sg.put(w,-x,.59+n*.57,z,1.35,flat);bl.put(w,x,.59+n*.57,z,1.35,flat)})
    this.root.add(sg.mesh(1.1),bl.mesh(1.1))
    const river=new Signs(['楚河','汉界'],{color:'#ffe0a0',size:256});river.put('楚河',0,.02,-6.2,2.5,flat).put('汉界',0,.02,6.2,2.5,flat);const rm=river.mesh(.9);rm.renderOrder=-1;rm.material.depthWrite=false;this.root.add(rm)
    const fans=[];for(let i=0;i<22;i++){const x=(i-10.5)*1.12;if(Math.abs(x)>4.4)fans.push([x*1.35,-14.9,0,3.3])}for(const k of [-1,1])for(let i=0;i<4;i++)fans.push([k*18.9,-1.5+i*1.05,-k*1.4]);this.crowd(fans)
  }
  // Guard: a door god as wide as he is tall behind the family wok lid.
  guard(){
    const b=new Sculpt();b.add(pill(.42,.3,14),'cloth',0,.72,0,{tint:1,c:'#ffffff',s:[1,1,1.15]}).add(ring(.44,.07,20,6),'gold',0,.66,0,{rx:Math.PI/2}).add(ball(.34,14),'skin',.03,1.36,0,{c:'#f0a884'}).add(ball(.2,10),'fur',.26,1.17,0,{c:'#231a1c',s:[.7,1.3,1.3]})
    b.add(ball(.36,14,8),'gold',-.03,1.48,0,{s:[1,.85,1]}).add(cone(.09,.42,8),'cloth',-.03,1.94,0,{tint:1,c:'#ffffff'});for(const k of [-1,1])b.add(ball(.05,7),'dark',.32,1.42,k*.13).add(box(.05,.05,.2),'dark',.33,1.53,k*.14,{rx:k*.5}).add(ball(.2,10),'gold',0,.98,k*.5,{s:[1,.8,.8]}).add(pill(.13,.16,8),'dark',.04,.2,k*.2).add(box(.05,.5,.4),'cloth',-.42,1.65,k*.32,{tint:1,c:'#ffffff',rx:k*.4})
    b.add(lathe([[.001,.14],[.3,.12],[.56,.03],[.62,0],[.56,-.02],[.001,.06]],22),'iron',.62,.82,0,{rz:-Math.PI/2,c:'#8b9096'}).add(rod(.09,.09,.16,10),'wood',.8,.82,0,{rz:-Math.PI/2}).add(ring(.6,.04,24,5),'cloth',.62,.82,0,{ry:Math.PI/2,tint:1,c:'#ffffff'})
    return b
  }
  // Raider: a furious rooster with a cracker strapped to its back.
  runner(){
    const b=new Sculpt();b.add(ball(.38,14),'fur',-.02,.72,0,{c:'#fff4e2',s:[1.18,1,.86]}).add(ball(.24,12),'fur',.34,1.16,0,{c:'#fff4e2'}).add(pill(.16,.3,10),'fur',.22,.95,0,{c:'#fff4e2',rz:-.5}).add(cone(.09,.26,8),'gold',.64,1.14,0,{rz:-Math.PI/2,c:'#ff9d2e',metal:0})
    for(let i=0;i<4;i++)b.add(ball(.09-.008*i,8),'paper',.44-i*.12,1.4-Math.abs(i-1)*.04,0,{c:'#e2261c'});b.add(ball(.08,8),'paper',.52,.98,0,{c:'#e2261c',s:[.7,1.4,.8]}).add(ring(.24,.06,16,6),'cloth',.27,.98,0,{rx:Math.PI/2,ry:-.5,tint:1,c:'#ffffff'})
    for(const k of [-1,1]){b.add(ball(.055,7),'dark',.5,1.22,k*.13).add(box(.12,.035,.03),'dark',.5,1.31,k*.14,{rz:-.5}).add(ball(.24,10),'cloth',-.06,.74,k*.3,{tint:1,c:'#ffffff',s:[1.25,.75,.4],rz:.3}).add(rod(.03,.03,.36,5),'gold',.02,.22,k*.15,{metal:0,c:'#ff9d2e'}).add(box(.24,.04,.16),'gold',.08,.03,k*.15,{metal:0,c:'#ff9d2e'})
      for(let i=0;i<3;i++)b.add(pill(.055,.42,7),'cloth',-.5-i*.03,.98+i*.12,k*(.06+i*.05),{rz:1-i*.32,tint:1,c:i===1?'#ffd98a':'#ffffff'})}
    b.add(rod(.11,.11,.5,10),'red',-.12,1.12,0,{rz:Math.PI/2}).add(rod(.115,.115,.06,10),'gold',-.12,1.12,0,{rz:Math.PI/2}).add(ball(.05,6),'light',-.42,1.2,0,{glow:4,c:'#ffb347'});return b
  }
  update(s,p,dt){
    const t=clock.value
    s.zones.forEach((z,i)=>{
      const x=mx(z.x),y=mz(z.y),held=z.team>=0,taking=z.capturing>=0&&z.progress>0
      if(z.team!==this.owner[i]){if(held){this.pulse[i]=1;this.cheer=1.2;this.fx.burst('boom',x,TOP+1.4,y-BACK,1.8);this.fx.burst('gold',x,TOP+1,y-BACK,2);if(z.team===p.team&&s.phase==='play')this.over.pop('这塔归咱了！',x,TOP+2.4,y,{size:22,color:'#ffe9a0',life:1.4})}this.owner[i]=z.team}
      this.pulse[i]=Math.max(0,this.pulse[i]-dt*1.2)
      const d=this.rings[i].at(x,y,z.r/40,taking?z.progress:0).color(held?TEAM[z.team]:GREY).v(this.pulse[i]);d.u.D.value.set(taking?TEAM[z.capturing]:GREY)
      const f=this.flags[i];f.tint(held?TEAM[z.team]:taking?TEAM[z.capturing]:GREY,dt);f.mesh.position.y=mix(f.mesh.position.y,held?TOP+(taking?2.3-1.5*z.progress:2.3):TOP+.75+(taking?z.progress*1.5:0),near(7,dt))
      let foe=null,best=328;if(held)for(const q of [...s.players,...(s.squads||[])]){const m=Math.hypot(q.x-z.x,q.y-z.y);if(q.team!==z.team&&m<best){best=m;foe=q}}
      this.aimAt[i]=swing(this.aimAt[i],foe?Math.atan2(foe.y-z.y,foe.x-z.x):Math.PI/2+Math.sin(t*.7+i)*.7,near(6,dt))
      for(const o of s.shots)if(!this.seen?.has(o.id)&&Math.hypot(o.x-z.x,o.y-z.y)<46&&held){this.kick[i]=1;this.fx.burst('dust',x+Math.cos(this.aimAt[i])*1.1,TOP+.7,y-BACK+Math.sin(this.aimAt[i])*1.1,.7)}
      this.kick[i]=Math.max(0,this.kick[i]-dt*4);const k=this.kick[i],g=this.aimAt[i]
      place(this.guns,i,x-Math.cos(g)*k*.28,TOP+.22,y-BACK-Math.sin(g)*k*.28,{ry:-g,rz:k*.2,s:1.12,c:held?TEAM[z.team]:'#9a9088'})
    })
    this.seen=new Set(s.shots.map(o=>o.id));commit(this.guns,3)
    let a=0,r=0;const live=new Set()
    for(const q of s.squads||[]){
      const id=q.owner+':'+q.type,x=mx(q.x),z=mz(q.y),guard=q.type===1;live.add(id)
      let u=this.units.get(id);if(!u||Math.hypot(u.x-x,u.z-z)>5){u={x,z,a:Math.atan2(q.vy,q.vx),step:0,hp:q.hp,hurt:0,born:0};this.units.set(id,u);this.fx.burst('dust',x,.2,z,1.4);this.fx.burst('gold',x,1,z,.8)}
      const v=Math.hypot(q.vx,q.vy)/40;u.x=mix(u.x,x,near(14,dt));u.z=mix(u.z,z,near(14,dt));u.born=Math.min(1,u.born+dt*3.5);if(q.hp<u.hp)u.hurt=1;u.hp=q.hp;u.hurt=Math.max(0,u.hurt-dt*4)
      const face=q.attack>0?Math.atan2(q.targetY-q.y,q.targetX-q.x):v>.3?Math.atan2(q.vy,q.vx):u.a;u.a=swing(u.a,face,near(9,dt));u.step+=dt*(v*(guard?2.6:4)+1)
      const jab=q.attack>0?Math.sin(clamp(q.attack/.24)*Math.PI):0,walk=Math.min(1,v/2),s1=(guard?1.22:1.15)*(1+Math.sin(u.born*9)*(1-u.born)*.5)*Math.max(.05,u.born),fade=q.ttl<2&&Math.sin(q.ttl*22)<-.3?.86:1
      place(guard?this.guards:this.runners,guard?a++:r++,u.x+Math.cos(u.a)*jab*.5,Math.abs(Math.sin(u.step))*(guard?.1:.22)*walk,u.z+Math.sin(u.a)*jab*.5,{ry:-u.a,rx:Math.sin(u.step)*(guard?.12:.2)*walk+Math.sin(u.hurt*20)*.2*u.hurt,rz:-jab*.4-(guard?0:.1*walk),s:s1*fade,c:TEAM[q.team]})
      const m=this.actors.marks;m.put(0,u.x,u.z,.95);m.put(3,u.x,u.z,guard?1.02:.86,{c:TEAM[q.team],a:clamp(q.ttl/13)})
    }
    for(const [id,u] of this.units)if(!live.has(id)){this.fx.burst('dust',u.x,.4,u.z,1.6);this.fx.burst('star',u.x,1,u.z,.8);this.units.delete(id)}
    commit(this.guards,a);commit(this.runners,r)
  }
  paintOver(s,p,o,me){
    for(const q of s.squads||[]){const u=this.units.get(q.owner+':'+q.type);if(!u)continue;const v=o.at(u.x,q.type===1?2.45:2.05,u.z);if(!v.out)o.bar(v.x,v.y,34*o.unit,q.hp/q.maxHp,q.owner===me?'#ffd23f':TEAM[q.team])}
    s.zones.forEach((z,i)=>{const v=o.at(mx(z.x),.1,mz(z.y)+z.r/40*.8);if(v.out)return;const mine=z.team===p.team,taking=z.capturing>=0&&z.progress>0
      const text=taking?(z.capturing===p.team?'正在占 ':'被抢 ')+Math.round(z.progress*100)+'%':z.team<0?'空塔':mine?'咱的塔 +1/秒':'对面的塔';o.text(text,v.x,v.y,{size:12.5,color:taking&&z.capturing!==p.team?'#ffb0a0':'#fff6e2',line:z.team<0?'#3a2a1c':z.team?'#123c80':'#7a1410'})})
  }
  targets(s,p){return s.zones.map(z=>({x:mx(z.x),z:mz(z.y),label:'塔',color:z.team<0?'#e6dcc8':TEAM[z.team],ink:z.team<0?'#3a2a1c':'#fff',hot:z.team===p.team&&z.progress>0}))}
}
