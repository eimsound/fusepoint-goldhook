// 花灯竞速: everyone gallops a bamboo hobby horse through the lantern fair.
import * as THREE from '../../vendor/three.js'
import {Arena,Signs,mood,mx,mz,near,mix,clamp} from './arena.js'
import {batch,clock,TONE,place,commit} from './sculpt.js'
import {POSES} from '../kit/character.js'
import {coat} from './actors.js'
import {WARNING} from './decals.js'
// Hands on the reins, both legs swinging together like a child on a broomstick.
POSES.gallop=(T,b,t,h)=>{
  const r=Math.min(1,Math.hypot(h.vx,h.vz)/6),s=Math.sin(h.phase),q=Math.sin(h.phase-.8),c=Math.abs(Math.cos(h.phase))
  T.azL=T.azR=1.05+s*.12*r;T.axL=.05;T.axR=-.05;T.eL=T.eR=.45;T.lxL=.28;T.lxR=-.28;T.lzL=.15+s*1.05*r;T.lzR=.15+q*1.05*r;T.kL=-.25-Math.max(0,-s)*.9*r;T.kR=-.25-Math.max(0,-q)*.9*r
  T.y=c*.2*r;T.tz=-.12-.16*r;T.nz=.12+s*.1*r;T.mouth=r>.5?'laugh':'smile';T.bum=1+.12*c*r
}

const curve=s=>new THREE.CatmullRomCurve3(s.zones.filter(z=>z.type==='gate').sort((a,b)=>a.n-b.n).map(z=>new THREE.Vector3(mx(z.x),0,mz(z.y))),true,'centripetal')
// Paint the streamer on the road, perpendicular to its owner's heading.
// The faded gold loop belongs to me. An approaching rival sees a coral bow.
const STREAMER=`
  vec2 q=rot(V.x)*p/R;
  float edgeY=abs(q.y),fade=smoothstep(0.,.23,k)*smoothstep(3.25,2.86,k);
  float fold=abs(q.x+.115*sin(7.*q.y+T*6.));
  float silk=band(fold,.135)*edge(edgeY-1.);
  float bow=band(length(vec2(q.x*1.7,abs(q.y)-.23))-.21,.08);
  float stitch=step(.52,fract(5.*q.y+T)) * silk;
  put(o,paint(C,fade*max(silk,bow)));
  o+=glow(vec3(1.,.85,.35),fade*(stitch*.65+bow+band(d-R,.025)*.55));
`
export default class Race extends Arena{
  static mood=mood({top:'#080a2c',mid:'#2a2468',low:'#8a3f7c',fog:'#241c56',near:56,far:92,hills:'#251c55',sun:'#c9b8ff',sunPower:1.75,sunAt:[-13,28,11],sky:'#8d8cf2',ground:'#6e3a5a',fill:1.15,exposure:1.16,weather:{snow:.45,fireworks:.2}})
  static warm='#ff9050'
  // A cobbled street is laid along this round's route, everything else is snow and ice.
  // Pass the route as data so changing gates never changes the shader source.
  static groundUniforms(s){
    const points=curve(s).getSpacedPoints(42)
    return {uWay:{value:points.map(p=>new THREE.Vector2(p.x,p.z))},uLegs:{value:points.length-1}}
  }
  static ground=`uniform vec2 uWay[43];uniform int uLegs;
    void surface(vec2 p,inout S s){float d=field(p),w=99.;for(int i=0;i<uLegs;i++)w=min(w,seg(p,uWay[i],uWay[i+1]));
      float n=f2(p*.9);s.c=vec3(.50,.58,.78)*(.8+.35*n);s.r=.85;s.h=n*.09+f2(p*3.)*.03+n2(p*15.)*.005;
      float ice=smoothstep(.55,.62,f2(p*.33+21.))*smoothstep(1.7,2.5,w)*smoothstep(.2,-.6,d);vec3 ic=mix(vec3(.09,.17,.34),vec3(.22,.36,.58),f2(p*1.3));float crack=smoothstep(.03,.0,abs(f2(p*1.1+4.)-.5));s.c=mix(s.c,ic+crack*.35,ice);s.r=mix(s.r,.07,ice);s.h=mix(s.h,0.,ice);
      float road=smoothstep(1.62,1.38,w+.22*(n-.5));if(road>0.){vec3 a=cobble(p*2.1);float j=smoothstep(.03,.16,a.x);vec3 c=mix(vec3(.035,.03,.05),mix(vec3(.17,.15,.22),vec3(.36,.30,.36),a.y)*(.8+.4*n),j);s.c=mix(s.c,c,road);s.r=mix(s.r,mix(.9,.34+.3*a.y,j),road);s.h=mix(s.h,j*.05*(1.-a.z*.4)-.03,road);}
      float kerb=smoothstep(.09,.05,abs(w-1.62));s.c=mix(s.c,vec3(.45,.40,.44)*(.7+.5*n),kerb);s.h+=kerb*.05;
      puddle(s,p,.3*road);litter(s,p,.05,vec3(.62,.05,.04));litter(s,p+3.,.02,vec3(.75,.5,.1));
      if(d>.05)snow(s,p,.86);float wall=smoothstep(.1,.0,abs(d-.05)-.06);s.c=mix(s.c,vec3(.4,.12,.12),wall);}`
  gates(s){return s.zones.filter(z=>z.type==='gate').sort((a,b)=>a.n-b.n)}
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
        float e=smoothstep(.1,.02,abs(abs(q.y)-.95));vec3 c=on*(vec3(1.,.74,.2)*2.1*a+vec3(1.,.5,.12)*(e*1.2+.1))+nxt*vec3(.75,.6,1.)*a*.4+(1.-on)*(1.-nxt)*vec3(.6,.6,1.)*a*.1;gl_FragColor=vec4(c,0.);${TONE}}`}))
    this.ribbon.renderOrder=1;this.live.add(this.ribbon)
    this.goal=this.decal(6.4,`float a=ang(p);put(o,paint(vec3(.32,.13,.0),edge(d-R)*.45));o+=glow(C*(.35+.25*sin(T*5.)),smoothstep(.2,1.,d/R)*edge(d-R));o+=glow(C*1.9,band(d-R+.06,.07));o+=glow(C*1.5,band(d-R*fract(1.-T*.8),.05));
      float s=smoothstep(.1,.0,abs(fract(a*12.+T*.3)-.5)-.16);o+=glow(C*1.3,s*band(d-R-.22,.07));`,{color:'#ffc02e',y:.05,order:2})
    this.after=this.decal(5,`float a=ang(p);o+=glow(C*.9,band(d-R+.05,.04)*step(.5,fract(a*14.)));`,{color:'#c7a4ff',y:.04});this.ray=this.beam('#ffb53a',5.4)
    this.horses=batch('horse',12);this.live.add(this.horses);this.h=0;this.passed=0;this.heading=new Map()
  }
  // A horse looks down the road, even while the mouse points somewhere else.
  turn(p){
    if(Math.hypot(p.vx,p.vy)>40&&!(p.stun>0))this.heading.set(p.id,Math.atan2(p.vy,p.vx))
    return this.heading.get(p.id)??p.angle
  }
  act(p,h){h.pose=p.dashing>0||h.tum>0?null:'gallop'}
  dress(p,h,dt,t){
    if(h.tum>0)return
    const a=h.at,v=Math.min(1,Math.hypot(p.vx,p.vy)/180);h.trot=(h.trot||0)+dt*(3+v*12)
    place(this.horses,this.h++,a.x,a.y+.1+Math.abs(Math.sin(h.trot))*.2*v,a.z,{ry:-a.a,rz:.12+Math.sin(h.trot)*.18*v+(p.dashing>0?.45:0),s:[1.42,1.42,1.6],c:coat(p)})
  }
  update(s,p,dt){
    commit(this.horses,this.h);this.h=0
    const gates=this.gates(s),g=gates[(p.next||1)-1],f=gates[(p.next||1)%6];if(!g)return
    this.goal.at(mx(g.x),mz(g.y),g.r/40);this.after.at(mx(f.x),mz(f.y),f.r/40);this.ray.at(mx(g.x),mz(g.y),g.r/40,.8+.2*Math.sin(clock.value*4));this.way.uL.value=(p.next+4)%6
    if(this.want!=null&&this.want!==p.next&&s.phase==='play'){const o=gates[this.want-1],x=mx(o.x),z=mz(o.y);this.fx.burst('gold',x,1.4,z,1.5);this.fx.burst('boom',x,3.4,z,.9);this.over.pop(p.next===1?'又跑一圈！':['驾！','漂亮！','冲冲冲！','稳！','得儿驾！'][this.passed++%5],x,2.9,z,{size:p.next===1?26:19,color:'#ffe58a'});this.cheer=Math.min(1.2,this.cheer+.4)}this.want=p.next
    const streamers=s.zones.filter(z=>z.type==='ribbon')
    const strips=this.pool('strips',streamers.length,()=>this.decal(3,STREAMER,{y:.076,order:3}))
    streamers.forEach((z,i)=>strips[i].at(mx(z.x),mz(z.y),z.r/40,s.t-z.start)
      .v(-z.angle,0,0,0).color(z.owner===p.id?'#d8a126':'#ff154b'))
    const list=s.zones.filter(z=>z.type==='warning'),pool=this.pool('warn',list.length,()=>this.decal(7,WARNING));list.forEach((z,i)=>pool[i].at(mx(z.x),mz(z.y),z.r/40,z.progress))
  }
  paintOver(s,p,o){
    this.gates(s).forEach((z,i)=>{const v=o.at(mx(z.x),4.15,mz(z.y)),next=z.n===p.next;if(v.out)return;o.text(String(z.n),v.x,Math.max(70,v.y),{size:next?25:15,color:next?'#fff':'#f2e6ff',chip:next?'#e2571a':'#2a1c58c8',line:null,weight:900,scale:next?1+.08*Math.sin(clock.value*7):1})})
    for(const z of s.zones)if(z.type==='ribbon'&&z.owner!==p.id&&Math.hypot(p.x-z.x,p.y-z.y)<235){
      const v=o.at(mx(z.x),.8,mz(z.y))
      if(!v.out)o.text(p.hop?'借风！':'跳！',v.x,v.y,{size:15,color:'#fff6b0',line:'#982039'})
    }
    for(const z of s.zones)if(z.type==='warning'){const v=o.at(mx(z.x),1.2,mz(z.y)+1.6);o.text('要炸！',v.x,v.y,{size:16,color:'#ffd0b0',line:'#8a0f0a'})}
  }
  badge(p,x,y,o,me){if(p.id!==me)o.text(`${p.lap}圈 ${p.next}号`,x,y+2*o.unit,{size:9.5,color:'#d9c9ff',weight:700})}
  targets(s,p){const g=this.gates(s),a=g[(p.next||1)-1],b=g[(p.next||1)%6];return a?[{x:mx(a.x),z:mz(a.y),label:String(a.n),color:'#ffb52e',big:true},{x:mx(b.x),z:mz(b.y),label:String(b.n),color:'#a78ae0',ink:'#fff'}]:[]}
}
