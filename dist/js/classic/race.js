// 花灯竞速: everyone gallops a bamboo hobby horse through the lantern fair.
import * as THREE from '../../vendor/three.js'
import {Arena,mood,mx,mz,clamp} from './arena.js'
import {batch,clock,TONE,place,commit,lacquer} from './sculpt.js'
import {POSES} from '../kit/character.js'
import {coat} from './actors.js'
import {HAZARD,ACTION} from '../play/telegraph.js'
import {RIBBON} from './rules.js'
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
  float edgeY=abs(q.y),fade=clamp(k,.22,1.);
  float fold=abs(q.x+.115*sin(7.*q.y+T*6.));
  float silk=band(fold,.135)*edge(edgeY-1.);
  float bow=band(length(vec2(q.x*1.7,abs(q.y)-.23))-.21,.08);
  float stitch=step(.52,fract(5.*q.y+T)) * silk;
  put(o,paint(C,fade*max(silk,bow)));
  o+=glow(vec3(1.,.85,.35),fade*(stitch*.65+bow+band(d-R,.025)*.55));
`
export default class Race extends Arena{
  static mood=mood({top:'#080a2c',mid:'#2a2468',low:'#8a3f7c',fog:'#241c56',near:56,far:92,hills:'#251c55',sun:'#d8dfff',sunPower:1.86,sunAt:[-18,25,13],sky:'#89b6df',ground:'#6c5065',fill:.97,exposure:1.05,weather:{snow:.45,fireworks:.2}})
  static warm='#ff9050'
  // A cobbled street is laid along this round's route, everything else is snow and ice.
  // Pass the route as data so changing gates never changes the shader source.
  static groundUniforms(s){
    const points=curve(s).getSpacedPoints(42)
    return {uWay:{value:points.map(p=>new THREE.Vector2(p.x,p.z))},uLegs:{value:points.length-1}}
  }
  static ground=`uniform vec2 uWay[43];uniform int uLegs;
    void surface(vec2 p,inout S s){float d=field(p),w=99.;for(int i=0;i<uLegs;i++)w=min(w,seg(p,uWay[i],uWay[i+1]));
      float n=f2(p*.9);s.c=vec3(.212,.297,.405)*(.92+.12*n);s.r=.85;s.h=n*.09+f2(p*3.)*.03+n2(p*15.)*.005;
      float ice=smoothstep(.55,.62,f2(p*.33+21.))*smoothstep(1.7,2.5,w)*smoothstep(.2,-.6,d);vec3 ic=mix(vec3(.09,.17,.34),vec3(.22,.36,.58),f2(p*1.3));float crack=smoothstep(.03,.0,abs(f2(p*1.1+4.)-.5));s.c=mix(s.c,ic+crack*.35,ice);s.r=mix(s.r,.07,ice);s.h=mix(s.h,0.,ice);
      float road=smoothstep(1.62,1.38,w+.22*(n-.5));if(road>0.){vec3 a=cobble(p*2.1);float j=smoothstep(.03,.16,a.x);vec3 c=mix(vec3(.036,.075,.101),mix(vec3(.065,.099,.128),vec3(.124,.164,.188),a.y)*(.8+.4*n),j);s.c=mix(s.c,c,road);s.r=mix(s.r,mix(.9,.34+.3*a.y,j),road);s.h=mix(s.h,j*.05*(1.-a.z*.4)-.03,road);}
      float kerb=smoothstep(.09,.05,abs(w-1.62));s.c=mix(s.c,vec3(.35,.265,.2)*(.84+.27*n),kerb);s.h+=kerb*.05;
      float runner=1.-smoothstep(.025,.089,abs(w-.62+.06*(n-.5)));
      s.c*=1.-.24*runner;s.h-=runner*.015;
      float bank=exp(-abs(w-1.83)*3.7);
      s.c+=bank*vec3(.054,.075,.1);s.h+=bank*.11;
      puddle(s,p,.3*road);litter(s,p,.05,vec3(.62,.05,.04));litter(s,p+3.,.02,vec3(.75,.5,.1));
      if(d>.05)snow(s,p,.86);float wall=smoothstep(.1,.0,abs(d-.05)-.06);s.c=mix(s.c,vec3(.4,.12,.12),wall);}`
  gates(s){
    if(this.zoneList!==s.zones){
      this.zoneList=s.zones
      this.gateList=s.zones.filter(z=>z.type==='gate').sort((a,b)=>a.n-b.n)
    }
    return this.gateList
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
      fragmentShader:`varying vec2 q;uniform float T,uL;void main(){float l=mod(q.x-uL+6.,6.);if(l>2.)discard;float on=step(l,1.),nxt=1.-on;float f=fract(q.x*4.+abs(q.y)*.32-T*.65);float a=smoothstep(.0,.08,f)*smoothstep(.52,.42,f)*smoothstep(1.,.86,abs(q.y));
        float e=smoothstep(.1,.02,abs(abs(q.y)-.95));vec3 c=on*(vec3(1.,.61,.135)*.45*a+vec3(1.,.5,.12)*(e*.45+.03))+nxt*vec3(.75,.6,1.)*a*.09;gl_FragColor=vec4(c,0.);${TONE}}`}))
    this.ribbon.material.forceSinglePass=true;this.ribbon.renderOrder=1;this.live.add(this.ribbon)
    this.goal=this.decal(6.4,`if(d>R+.37)discard;float a=ang(p);put(o,paint(vec3(.32,.13,.0),edge(d-R)*.45));o+=glow(C*.17,smoothstep(.2,1.,d/R)*edge(d-R));o+=glow(C*.9,band(d-R+.06,.07));o+=glow(C*.13,band(d-R*.8,.035));
      float s=smoothstep(.1,.0,abs(fract(a*12.+T*.3)-.5)-.16);o+=glow(C*1.3,s*band(d-R-.22,.07));`,{color:'#ffc02e',y:.05,order:2})
    this.after=this.decal(5,`if(abs(d-R)>.2)discard;float a=ang(p);o+=glow(C*.9,band(d-R+.05,.04)*step(.5,fract(a*14.)));`,{color:'#c7a4ff',y:.04});this.ray=this.beam('#ffb53a',5.4)
    const paint=lacquer();paint.color.setRGB(.62,.68,.79);this.mats.push(paint)
    this.horses=batch('horse',12);this.horses.material=paint
    this.mount=batch('horse',1);this.live.add(this.horses,this.mount)
    this.h=this.owned=0;this.passed=0;this.heading=new Map()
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
    const size=h.local?1.02:Math.min(.95,h.visualScale)
    place(h.local?this.mount:this.horses,h.local?this.owned++:this.h++,a.x,a.y+.1+Math.abs(Math.sin(h.trot))*.2*v,a.z,{ry:-a.a,rz:.12+Math.sin(h.trot)*.18*v+(p.dashing>0?.45:0),s:[1.16*size,1.21*size,1.28*size],c:coat(p)})
  }
  update(s,p,dt){
    if(p.tailwind>0&&!this.boost){
      const a=this.actors.pos(p.id)
      this.fx.burst('gold',a.x,.65,a.z,.8)
    }
    this.boost=p.tailwind>0
    commit(this.horses,this.h);commit(this.mount,this.owned);this.h=this.owned=0
    const gates=this.gates(s),g=gates[(p.next||1)-1],f=gates[(p.next||1)%6];if(!g)return
    this.goal.at(mx(g.x),mz(g.y),g.r/40);this.after.at(mx(f.x),mz(f.y),f.r/40);this.ray.at(mx(g.x),mz(g.y),g.r/40,.19);this.way.uL.value=(p.next+4)%6
    if(this.want!=null&&this.want!==p.next&&s.phase==='play'){const o=gates[this.want-1],x=mx(o.x),z=mz(o.y);this.cues.impact({x,z},o.r/40);this.fx.burst('gold',x,1.4,z,1);this.cheer=Math.min(1.2,this.cheer+.4)}this.want=p.next
    const streamers=s.zones.filter(z=>z.type==='ribbon')
    const strips=this.pool('strips',streamers.length,()=>this.decal(3,STREAMER,{y:.076,order:3}))
    streamers.forEach((z,i)=>{
      const pos={x:mx(z.x),z:mz(z.y)},own=z.owner===p.id,age=s.t-z.start
      const progress=clamp(age/RIBBON.arm)
      strips[i].at(pos.x,pos.z,z.r/40,own?.52:progress).v(-z.angle,0,0,0).color(own?ACTION:'#ff3155')
      if(!own)this.cues.disc(pos,z.r/40,{style:age<RIBBON.arm?'warn':'live',color:HAZARD,progress,alpha:p.hop>0?.62:.93})
    })
    for(const z of s.zones)if(z.type==='warning'){
      this.cues.disc({x:mx(z.x),z:mz(z.y)},z.r/40,{style:'warn',color:HAZARD,progress:z.progress})
    }
  }
  paintOver(s,p,o){
    const gate=this.gates(s)[p.next-1]
    if(!gate)return
    const v=o.at(mx(gate.x),3.9,mz(gate.y))
    if(!v.out&&v.y>64&&v.y<o.h-38)o.text(String(gate.n),v.x,v.y,{size:16,color:'#15202a',chip:'#ffcf66',line:null,weight:850})
  }
  targets(s,p){
    const g=this.gates(s),a=g[(p.next||1)-1],b=g[(p.next||1)%6]
    if(a&&p.returnUntil>s.t)return [{x:mx(a.x),z:mz(a.y),label:'回'+a.n,color:'#78efce',ink:'#12242a',big:true}]
    return a?[{x:mx(a.x),z:mz(a.y),label:String(a.n),color:'#ffb52e',big:true},{x:mx(b.x),z:mz(b.y),label:String(b.n),color:'#a78ae0',ink:'#fff'}]:[]}
}
