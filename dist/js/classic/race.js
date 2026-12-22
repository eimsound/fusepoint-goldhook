// 花灯竞速: everyone gallops a bamboo hobby horse through the lantern fair.
import * as THREE from '../../vendor/three.js'
import {Arena,Signs,mood,mx,mz,near,mix,clamp} from './arena.js'
import {Sculpt,clock,place,commit,box,soft,ball,rod,cone,ring,pill,tube} from './sculpt.js'
import {house,tree,pine,lanternLine,lantern,stall,outline,snowman,gift} from './pieces.js'
import {POSES} from '../kit/character.js'
import {coat} from './actors.js'
import {WARNING} from './decals.js'
// Hands on the reins, both legs swinging together like a child on a broomstick.
POSES.gallop=(T,b,t,h)=>{
  const r=Math.min(1,Math.hypot(h.vx,h.vz)/6),s=Math.sin(h.phase),q=Math.sin(h.phase-.8),c=Math.abs(Math.cos(h.phase))
  T.azL=T.azR=1.05+s*.12*r;T.axL=.05;T.axR=-.05;T.eL=T.eR=.45;T.lxL=.28;T.lxR=-.28;T.lzL=.15+s*1.05*r;T.lzR=.15+q*1.05*r;T.kL=-.25-Math.max(0,-s)*.9*r;T.kR=-.25-Math.max(0,-q)*.9*r
  T.y=c*.2*r;T.tz=-.12-.16*r;T.nz=.12+s*.1*r;T.mouth=r>.5?'laugh':'smile';T.bum=1+.12*c*r
}
const HUES=['#ff3a5e','#ff9a1f','#ffd83a','#3fd07a','#35b6ff','#b06aff']
const curve=s=>new THREE.CatmullRomCurve3(s.zones.filter(z=>z.type==='gate').sort((a,b)=>a.n-b.n).map(z=>new THREE.Vector3(mx(z.x),0,mz(z.y))),true,'centripetal')
export default class Race extends Arena{
  static mood=mood({top:'#080a2c',mid:'#2a2468',low:'#8a3f7c',fog:'#241c56',near:46,far:112,sun:'#c9b8ff',sunPower:1.75,sunAt:[-13,28,11],sky:'#8d8cf2',ground:'#6e3a5a',fill:1.15,exposure:1.16,weather:{snow:.45,fireworks:.2}})
  static warm='#ff9050'
  // A cobbled street is laid along this round's route, everything else is snow and ice.
  static ground=s=>{
    const pts=curve(s).getSpacedPoints(42);pts.pop()
    return `const vec2 WAY[42]=vec2[42](${pts.map(p=>`vec2(${p.x.toFixed(2)},${p.z.toFixed(2)})`).join(',')});
    void surface(vec2 p,inout S s){float d=field(p),w=99.;for(int i=0;i<42;i++)w=min(w,seg(p,WAY[i],WAY[(i+1)%42]));
      float n=f2(p*.9);s.c=vec3(.50,.58,.78)*(.8+.35*n);s.r=.85;s.h=n*.09+f2(p*3.)*.03+n2(p*15.)*.005;
      float ice=smoothstep(.55,.62,f2(p*.33+21.))*smoothstep(1.7,2.5,w)*smoothstep(.2,-.6,d);vec3 ic=mix(vec3(.09,.17,.34),vec3(.22,.36,.58),f2(p*1.3));float crack=smoothstep(.03,.0,abs(f2(p*1.1+4.)-.5));s.c=mix(s.c,ic+crack*.35,ice);s.r=mix(s.r,.07,ice);s.h=mix(s.h,0.,ice);
      float road=smoothstep(1.62,1.38,w+.22*(n-.5));if(road>0.){vec3 a=cobble(p*2.1);float j=smoothstep(.03,.16,a.x);vec3 c=mix(vec3(.035,.03,.05),mix(vec3(.17,.15,.22),vec3(.36,.30,.36),a.y)*(.8+.4*n),j);s.c=mix(s.c,c,road);s.r=mix(s.r,mix(.9,.34+.3*a.y,j),road);s.h=mix(s.h,j*.05*(1.-a.z*.4)-.03,road);}
      float kerb=smoothstep(.09,.05,abs(w-1.62));s.c=mix(s.c,vec3(.45,.40,.44)*(.7+.5*n),kerb);s.h+=kerb*.05;
      puddle(s,p,.3*road);litter(s,p,.05,vec3(.62,.05,.04));litter(s,p+3.,.02,vec3(.75,.5,.1));
      if(d>.05)snow(s,p,.86);float wall=smoothstep(.1,.0,abs(d-.05)-.06);s.c=mix(s.c,vec3(.4,.12,.12),wall);}`}
  gates(s){return s.zones.filter(z=>z.type==='gate').sort((a,b)=>a.n-b.n)}
  scenery(b,s){
    // Low fence of bamboo with a rope of paper pennants.
    const rim=outline(.42,2.1);rim.forEach(([x,z],i)=>{b.add(rod(.055,.065,.95,7),'bamboo',x,.47,z,{c:'#c9a24e',snow:.6}).add(ball(.085,7),'red',x,.98,z);const [u,v]=rim[(i+1)%rim.length];b.add(tube([[x,.88,z],[(x+u)/2,.7,(z+v)/2],[u,.88,v]],.018,5,4),'cloth',0,0,0,{c:'#c2302a'})
      for(let k=1;k<5;k++){const f=k/5;b.add(cone(.1,.24,3),'paper',mix(x,u,f),.66-.1*Math.sin(f*3.14),mix(z,v,f),{rx:Math.PI,c:HUES[(i+k)%6],glow:.35,s:[1,1,.3],ry:-Math.atan2(v-z,u-x)})}})
    const gates=this.gates(s);this.heads=gates.map((z,i)=>{const a=gates[(i+5)%6],c=gates[(i+1)%6],u=Math.hypot(z.x-a.x,z.y-a.y)||1,v=Math.hypot(c.x-z.x,c.y-z.y)||1;return Math.atan2((z.y-a.y)/u+(c.y-z.y)/v,(z.x-a.x)/u+(c.x-z.x)/v)})
    gates.forEach((z,i)=>b.at(mx(z.x),0,mz(z.y),{ry:-this.heads[i]},()=>this.arch(b,z.r/40,HUES[i],i)))
    // Two giant festival lanterns: a carp and a rabbit.
    b.at(-9.4,0,-12.8,{ry:.35},()=>this.carp(b));b.at(9.4,0,-12.6,{ry:-.35},()=>this.rabbit(b));b.at(0,0,-16.6,{},()=>house(b,12,4.8,3.2,{lit:1.4}))
    for(const k of [-1,1]){
      b.at(k*16.6,0,-15.8,{},()=>house(b,8,4.6,2.9,{lit:1.2,door:false}));b.at(k*22.2,0,-4,{ry:-k*Math.PI/2},()=>house(b,12,4.6,2.9,{lit:1.3}))
      b.at(k*18,0,-7.4,{ry:-k*1.1},()=>stall(b,HUES[k>0?4:0]));b.at(k*17.9,0,-1.6,{ry:-k*Math.PI/2},()=>stall(b,HUES[k>0?1:5]));b.at(k*17.9,0,3.7,{ry:-k*Math.PI/2},()=>stall(b,HUES[k>0?3:1]))
      for(const z of [-1.6,3.7])for(let i=0;i<5;i++)lantern(b,k*17.4,2,z-1+i*.5,.3,{c:HUES[(i+(k>0?2:0))%6],glow:1.4,light:i===2?2.6:0})
      lanternLine(b,[k*1,6.1,-13.6],[k*17.4,5.2,-11.5],12,{sag:1.4,s:.56,light:2.1,colors:HUES});lanternLine(b,[k*19,4.6,9],[k*18.7,4.8,-9.8],11,{sag:.9,s:.56,light:2.2,colors:HUES});lanternLine(b,[k*3,5,-12.4],[k*15.4,4.1,-11],9,{sag:.7,s:.42,colors:[...HUES].reverse()})
      b.at(k*4.6,0,-12.2,{},()=>tree(b,k>0?23:8,4.7,{blossom:'#ff9ad0',lanterns:4}));b.at(k*17.7,0,8.4,{ry:-k*.6},()=>snowman(b,1,HUES[k>0?5:3]))
      for(let i=0;i<3;i++)gift(b,k*(13.4+i*.8),0,-11-(i%2)*.6,1,HUES[(i*2+(k>0?1:0))%6],i);for(let i=0;i<4;i++)b.at(k*(7+i*8),0,-26-(i%2)*3,{},()=>pine(b,6+i%3));b.at(k*11,0,-26,{},()=>house(b,10,5,3.2,{lit:.8,ribs:.8,door:false}))
    }
  }
  arch(b,r,c,i){
    const h=3.05
    for(const k of [-1,1]){b.add(rod(.11,.14,h,9),'red',0,h/2,k*r,{shade:(q,x,y)=>{if(Math.sin(y*7+k)>.35)q.set('#e9b14a')}}).add(soft(.5,.34,.5,.06),'stone',0,.17,k*r,{snow:.6}).add(ball(.17,10),'gold',0,h+.12,k*r)
      lantern(b,0,h-.5,k*(r+.42),.62,{c,glow:1.7,light:2.8});b.add(rod(.03,.03,.6,5),'gold',0,h-.12,k*(r+.24),{rx:Math.PI/2})}
    b.add(tube([[0,h-.05,-r],[0,h+.62,-r*.5],[0,h+.8,0],[0,h+.62,r*.5],[0,h-.05,r]],.09,18,7),'gold');b.add(tube([[0,h-.25,-r],[0,h+.36,-r*.5],[0,h+.52,0],[0,h+.36,r*.5],[0,h-.25,r]],.045,18,6),'light',0,0,0,{c,glow:1.8})
    for(let k=-2;k<3;k++)lantern(b,0,h+.17-Math.abs(k)*.15,k*r*.3,.34,{c:HUES[(i+k+6)%6],glow:1.5});for(let k=0;k<7;k++){const a=k/6*Math.PI;b.add(cone(.09,.34,5),'light',0,h+.86+Math.sin(a)*.28,-Math.cos(a)*.5,{rx:-Math.PI/2+a,c,glow:1.3})}b.add(ball(.2,12),'light',0,h+.92,0,{c:'#fff1c0',glow:1.5})
  }
  carp(b){
    const fin=(x,y,z,s,rz,c)=>b.add(cone(.7,1.5,4),'paper',x,y,z,{s:[s,s,.16],rz,c,glow:1})
    b.add(box(6,.5,2.2),'red',0,.25,0,{snow:.4}).add(ball(1.35,22,16),'scale',0,2.5,0,{c:'#ff5a2a',glow:.85,s:[1.55,1,.72]}).add(ball(1.02,18,12),'paper',1.35,2.5,0,{c:'#ffb35a',glow:1,s:[1,.95,.72]}).add(ring(.24,.09,14,7),'paper',2.4,2.42,0,{ry:Math.PI/2,c:'#ff7a4a',glow:1})
    for(const k of [-1,1])b.add(ball(.26,12),'china',1.75,2.9,k*.55,{glow:.8}).add(ball(.13,10),'dark',1.88,2.95,k*.72);fin(-2.4,3,0,1.2,.9,'#ffd24a');fin(-2.4,2,0,1.2,2.2,'#ffd24a');fin(-.2,3.9,0,1,.3,'#ffd24a');fin(.3,1.2,.4,.7,2.7,'#ffd24a')
    for(let i=0;i<5;i++)b.add(ring(.5,.08,14,5,3.14),'paper',(i-2)*1.1,.72,1.05,{c:'#4ac0ff',glow:1.1});b.light(0,2,5,1.2)
  }
  rabbit(b){
    b.add(box(5,.5,2.2),'red',0,.25,0,{snow:.4}).add(ball(1.2,20,14),'paper',-.2,1.7,0,{c:'#fff0e4',glow:.8,s:[1.2,1,.85]}).add(ball(.92,18,12),'paper',.7,3.05,.1,{c:'#fff0e4',glow:.85}).add(ball(.36,10),'paper',-1.65,1.8,0,{c:'#ffffff',glow:.9})
    for(const k of [-1,1])b.add(pill(.23,1.1,10),'paper',.55+k*.34,4.35,0,{c:'#fff0e4',glow:.85,rz:-k*.22}).add(pill(.11,.85,8),'paper',.56+k*.35,4.35,.17,{c:'#ff7a9a',glow:1,rz:-k*.22}).add(ball(.11,10),'dark',.7+k*.34,3.2,.88,{c:'#c2182a'}).add(ball(.16,8),'paper',.7+k*.55,2.9,.72,{c:'#ff9ab0',glow:.9}).add(ball(.34,10),'paper',.2+k*.75,.8,.7,{c:'#fff0e4',glow:.8,s:[1.2,.7,1.2]})
    b.add(ball(.08,8),'paper',.7,3,1,{c:'#ff5a7a',glow:1}).add(cone(.3,1.2,8),'paper',.9,1.75,1.05,{c:'#ff8a2a',glow:1,rz:2.4}).light(0,2,5,1.2)
  }
  build(s){
    const pts=curve(s).getSpacedPoints(160),n=pts.length,pos=[],uv=[],idx=[],gates=this.gates(s)
    // uv.x counts gates along the route, so the shader can light one leg.
    let leg=0;const mark=gates.map(z=>{let best=0,m=99;pts.slice(0,-1).forEach((p,i)=>{const d=Math.hypot(p.x-mx(z.x),p.z-mz(z.y));if(d<m){m=d;best=i}});return best});mark[0]=0;mark.push(n-1)
    pts.forEach((p,i)=>{while(leg<5&&i>=mark[leg+1])leg++;const q=pts[(i+1)%(n-1)],o=pts[(i-1+n-1)%(n-1)],a=Math.atan2(q.z-o.z,q.x-o.x),u=leg+(i-mark[leg])/(mark[leg+1]-mark[leg]);for(const k of [-1,1]){pos.push(p.x-Math.sin(a)*.62*k,.045,p.z+Math.cos(a)*.62*k);uv.push(u,k)}if(i<n-1){const v=i*2;idx.push(v,v+1,v+2,v+2,v+1,v+3)}})
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx)
    this.way={T:clock,uL:{value:0}}
    this.ribbon=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:this.way,
      vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 q;uniform float T,uL;void main(){float l=mod(q.x-uL+6.,6.),on=step(l,1.),nxt=step(1.,l)*step(l,2.);float f=fract(q.x*7.-abs(q.y)*.42-T*1.9);float a=smoothstep(.0,.08,f)*smoothstep(.52,.42,f)*smoothstep(1.,.86,abs(q.y));
        float e=smoothstep(.1,.02,abs(abs(q.y)-.95));vec3 c=on*(vec3(1.,.74,.2)*2.1*a+vec3(1.,.5,.12)*(e*1.2+.1))+nxt*vec3(.75,.6,1.)*a*.4+(1.-on)*(1.-nxt)*vec3(.6,.6,1.)*a*.1;gl_FragColor=vec4(c,0.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`}))
    this.ribbon.renderOrder=1;this.live.add(this.ribbon)
    this.goal=this.decal(6.4,`float a=ang(p);put(o,paint(vec3(.32,.13,.0),edge(d-R)*.45));o+=glow(C*(.35+.25*sin(T*5.)),smoothstep(.2,1.,d/R)*edge(d-R));o+=glow(C*1.9,band(d-R+.06,.07));o+=glow(C*1.5,band(d-R*fract(1.-T*.8),.05));
      float s=smoothstep(.1,.0,abs(fract(a*12.+T*.3)-.5)-.16);o+=glow(C*1.3,s*band(d-R-.22,.07));`,{color:'#ffc02e',y:.05,order:2})
    this.after=this.decal(5,`float a=ang(p);o+=glow(C*.9,band(d-R+.05,.04)*step(.5,fract(a*14.)));`,{color:'#c7a4ff',y:.04});this.ray=this.beam('#ffb53a',5.4)
    const m=new Sculpt(),coatC={tint:1,c:'#ffffff'}
    m.add(rod(.05,.05,1.75,8),'bamboo',-.15,.42,0,{rz:-Math.PI/2+.2,c:'#d9b25a'}).add(pill(.17,.34,10),'cloth',.86,.98,0,{...coatC,rz:-.62}).add(ball(.22,12),'cloth',1.08,1.24,0,{...coatC,s:[1.5,.95,.85],rz:-.35}).add(ball(.13,10),'cloth',1.32,1.14,0,{c:'#fff1dc',s:[1,.9,1]})
    for(const k of [-1,1])m.add(ball(.05,8),'china',1.12,1.36,k*.14).add(ball(.03,6),'dark',1.15,1.37,k*.17).add(cone(.06,.2,6),'cloth',.94,1.48,k*.1,coatC).add(tube([[1.3,1.1,k*.12],[.9,1.0,k*.22],[.45,1.05,k*.2]],.018,8,4),'red')
    for(let i=0;i<6;i++)m.add(cone(.09,.26,6),'cloth',.98-i*.09,1.44-i*.12,0,{rz:.9+i*.12,c:'#ffd257'});m.add(ring(.2,.035,14,5),'red',1.2,1.18,0,{ry:Math.PI/2,rz:.2}).add(ball(.055,7),'gold',.86,.74,0,{metal:.8});for(let i=0;i<4;i++)m.add(cone(.06,.4,5),'cloth',-1.02,.3+i*.03,(i-1.5)*.05,{rz:1.7+i*.1,c:'#ffd257'})
    this.horses=m.instanced(this.paint,12);this.live.add(this.horses);this.h=0;this.passed=0
    const fans=[];for(const k of [-1,1]){for(let i=0;i<6;i++)fans.push([k*(16.35+(i%2)*.25),-5.4+i*2.1,-k*1.4]);for(let i=0;i<3;i++)fans.push([k*(6.3+i*1.1),-10.9,0])}for(let i=0;i<5;i++)fans.push([(i-2)*1.1,-11.1-(i%2)*.4,0]);this.crowd(fans)
  }
  act(p,h){h.pose=p.dashing>0||h.tum>0?null:'gallop'}
  dress(p,h,dt,t){
    if(h.tum>0)return
    const a=h.at,v=Math.min(1,Math.hypot(p.vx,p.vy)/180);h.trot=(h.trot||0)+dt*(3+v*12)
    place(this.horses,this.h++,a.x,a.y+.06+Math.abs(Math.sin(h.trot))*.17*v,a.z,{ry:-a.a,rz:Math.sin(h.trot)*.16*v+(p.dashing>0?.45:0),c:coat(p)})
  }
  update(s,p,dt){
    commit(this.horses,this.h);this.h=0
    const gates=this.gates(s),g=gates[(p.next||1)-1],f=gates[(p.next||1)%6];if(!g)return
    this.goal.at(mx(g.x),mz(g.y),g.r/40);this.after.at(mx(f.x),mz(f.y),f.r/40);this.ray.at(mx(g.x),mz(g.y),g.r/40,.8+.2*Math.sin(clock.value*4));this.way.uL.value=(p.next+4)%6
    if(this.want!=null&&this.want!==p.next&&s.phase==='play'){const o=gates[this.want-1],x=mx(o.x),z=mz(o.y);this.fx.burst('gold',x,1.4,z,1.5);this.fx.burst('boom',x,3.4,z,.9);this.over.pop(p.next===1?'又跑一圈！':['驾！','漂亮！','冲冲冲！','稳！','得儿驾！'][this.passed++%5],x,2.9,z,{size:p.next===1?26:19,color:'#ffe58a'});this.cheer=Math.min(1.2,this.cheer+.4)}this.want=p.next
    const list=s.zones.filter(z=>z.type==='warning'),pool=this.pool('warn',list.length,()=>this.decal(7,WARNING));list.forEach((z,i)=>pool[i].at(mx(z.x),mz(z.y),z.r/40,z.progress))
  }
  paintOver(s,p,o){
    this.gates(s).forEach((z,i)=>{const v=o.at(mx(z.x),4.15,mz(z.y)),next=z.n===p.next;if(v.out||v.y<70)return;o.text(String(z.n),v.x,v.y,{size:next?25:15,color:next?'#fff':'#f2e6ff',chip:next?'#e2571a':'#2a1c58c8',line:null,weight:900,scale:next?1+.08*Math.sin(clock.value*7):1})})
    for(const z of s.zones)if(z.type==='warning'){const v=o.at(mx(z.x),1.2,mz(z.y)+1.6);o.text('要炸！',v.x,v.y,{size:16,color:'#ffd0b0',line:'#8a0f0a'})}
  }
  badge(p,x,y,o,me){if(p.id!==me)o.text(`${p.lap}圈 ${p.next}号`,x,y+2*o.unit,{size:9.5,color:'#d9c9ff',weight:700})}
  targets(s,p){const g=this.gates(s),a=g[(p.next||1)-1],b=g[(p.next||1)%6];return a?[{x:mx(a.x),z:mz(a.y),label:String(a.n),color:'#ffb52e',big:true},{x:mx(b.x),z:mz(b.y),label:String(b.n),color:'#a78ae0',ink:'#fff'}]:[]}
}
