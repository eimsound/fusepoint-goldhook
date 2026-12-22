// 烫手鞭炮: a rooftop above the lit old town. One giant cracker, one shrinking circle.
import {Arena,Signs,mood,mx,mz,near,mix,clamp} from './arena.js'
import {Sculpt,clock,box,soft,ball,rod,cone,ring,tube} from './sculpt.js'
import {house,roof,lanternLine,lantern,crackers,outline,gift,snowman} from './pieces.js'
const PANIC=['快跑！','别过来！','要炸了！','救命！'],HOT=['烫烫烫！','谁要？','接着！','不是我的！']
export default class Bomb extends Arena{
  static mood=mood({top:'#0a0f2c',mid:'#33305f',low:'#a3504a',fog:'#2a2a55',near:54,far:92,hills:'#241a40',sun:'#ffd3a8',sunPower:2.1,sky:'#8f9be6',ground:'#7a3f30',weather:{snow:.22}})
  static drop=6.5
  static deck='#6d3a2c'
  static ground=`void surface(vec2 p,inout S s){
    float d=field(p);
    if(max(abs(p.x)-17.,abs(p.y)-11.)>0.){vec3 a=cobble(p*.9);s.c=mix(vec3(.03,.03,.04),vec3(.13,.12,.14),smoothstep(.02,.14,a.x));s.h=a.x*.1;s.r=.5;s.l=.5*smoothstep(.55,.8,f2(p*.16));snow(s,p,.4);return;}
    vec3 a=slab(p,vec2(.86,.86),0.);float j=smoothstep(.01,.04,a.x);
    s.c=mix(vec3(.05,.04,.045),mix(vec3(.30,.135,.10),vec3(.40,.20,.14),a.y)*(.72+.5*f2(p*2.+a.z*7.)),j);s.r=mix(.95,.55+.3*a.z,j);s.h=j*.03+a.z*.01;
    // Soot rosettes from last night's show, and gold guide rings.
    for(int i=0;i<5;i++){vec2 c=vec2(sin(float(i)*2.4)*9.5,cos(float(i)*3.7)*5.2);vec2 q=p-c;float r=length(q),t=atan(q.y,q.x);float k=smoothstep(1.7,.1,r+.35*n2(vec2(t*4.,float(i)))+.2*sin(t*13.));s.c*=1.-.72*k;s.r=mix(s.r,.95,k);}
    float r=length(p);float g=max(smoothstep(.03,0.,abs(r-3.9)-.05),smoothstep(.03,0.,abs(r-1.1)-.05));g=max(g,smoothstep(.03,0.,abs(fract(atan(p.y,p.x)/6.2832*8.+.5)-.5)*r*.78-.03)*step(1.1,r)*step(r,3.9));inlay(s,vec3(.7,.46,.18),g*.8);
    puddle(s,p,.3);litter(s,p,.3+.3*f2(p*.35),vec3(.66,.045,.03));litter(s,p+40.,.05,vec3(.75,.5,.15));
    snow(s,p,mix(.12,.62,smoothstep(-.6,1.6,d)));}`
  scenery(b){
    // The firecracker fuse box that hems the field.
    outline(.42,.36).forEach(([x,z,a],i)=>{b.add(rod(.13,.13,.31,8),'red',x,.14,z,{rz:Math.PI/2,ry:-a,c:i%6===5?'#e0a63a':i%2?'#c9221b':'#a81a16',snow:.25});if(i%2)b.add(rod(.02,.02,.12,4),'dark',x,.3,z)})
    for(const [x,z,w,ry] of [[0,-10.8,34,0],[-16.8,0,22,Math.PI/2],[16.8,0,22,Math.PI/2],[0,10.8,34,0]]){
      const h=z>5?.45:.8;b.at(x,0,z,{ry},()=>{b.add(box(w,h,.4),'brick',0,h/2,0,{c:'#70625f'}).add(box(w+.3,.16,.6),'stone',0,h+.06,0,{snow:.95}).add(box(w,6.5,.36),'brick',0,-3.3,0,{c:'#5b4b4a'})})
    }
    const post=(x,z)=>{b.add(rod(.1,.13,4,8),'red',x,2,z).add(ball(.16,8),'gold',x,4.05,z)}
    for(const x of [-15.6,-7.8,0,7.8,15.6])post(x,-10.4);for(const k of [-1,1])for(const z of [-4,3])post(k*16.4,z)
    b.add(soft(2.9,.92,.1,.04),'gold',0,4.62,-10.36,{rx:-.2}).add(soft(2.72,.76,.14,.04),'red',0,4.62,-10.34,{rx:-.2,c:'#6d1013'})
    for(let i=0;i<4;i++)lanternLine(b,[-15.6+i*7.8,3.9,-10.4],[-7.8+i*7.8,3.9,-10.4],4,{sag:.8,s:.6,light:2.2,colors:['#ff3a22','#ffb02e']})
    for(const k of [-1,1]){lanternLine(b,[k*15.6,3.9,-10.4],[k*16.4,3.9,-4],3,{sag:.6,s:.6,light:2.2});lanternLine(b,[k*16.4,3.9,-4],[k*16.4,3.9,3],3,{sag:.7,s:.6,light:2.4})
      for(const x of [3.9,11.7])crackers(b,k*x,3.0,-10.3,14,{s:1.1})
      for(let i=0;i<4;i++)b.at(k*(9.2+i*1.15),0,-9.9-(i%2)*.1,{ry:i},()=>{b.add(soft(.95,.6,.75,.05),'plank',0,.3,0,{c:'#9a5c33'});for(let j=0;j<6;j++)b.add(rod(.085,.085,.66,7),'red',-.3+(j%3)*.3,.72,(j>2?.18:-.18),{c:j%2?'#d4271e':'#e0a63a'}).add(cone(.1,.16,7),'gold',-.3+(j%3)*.3,1.13,(j>2?.18:-.18))})
      b.at(k*15.6,0,8.7,{ry:-k*.6},()=>gift(b,0,0,0,1.1,'#2f7a5c'));b.at(k*15.4,0,-8.6,{ry:-k*.8},()=>snowman(b,.85,'#2f6fb0'))
      // Chimneys and a water jar, so the terrace feels lived in.
      b.at(k*6.2,0,-10,{},()=>b.add(rod(.42,.3,.8,14),'stone',0,.4,0,{c:'#4a6a72',rough:.3,snow:.3}))
    }
    // The old town below, falling away into haze.
    const town=[[-27,-3,9,6],[27,-4,9,6],[-26,-14,9,6],[26,-14.5,9,6],[-13,-19,10,6],[1,-20,11,7],[14.5,-19,9,6],[-25,-27,10,6],[-9,-30,11,7],[8,-31,11,7],[24,-28,10,6],[-28,7,9,6],[28,7,9,6],[0,-43,14,8],[-20,-41,12,7],[20,-42,12,7]]
    town.forEach(([x,z,w,d],i)=>b.at(x,-6.5+(i%3)*.8,z,{ry:Math.abs(x)>24?-Math.sign(x)*Math.PI/2:0},()=>house(b,w,d,3.6+(i%2)*.8,{lit:1.25,ribs:i<7?.4:.8,door:false})))
    // The gate tower that anchors the skyline.
    b.at(0,-6.5,-32,{},()=>{b.add(box(15,8,7),'brick',0,4,0,{c:'#6d5a58'});b.at(0,8,0,{},()=>house(b,11,5,3,{lit:1.6}));b.at(0,13,0,{},()=>house(b,8,4,2.2,{lit:1.6}))})
  }
  build(s){
    this.safe=this.decal(46,`
      vec2 f=abs(p+V.xy);float field=length(max(f-vec2(12.875,6.875),0.))+min(max(f.x-12.875,f.y-6.875),0.)-2.125;float inn=edge(field);
      float out_=smoothstep(-.1,.35,d-R);float n=vnoise(vec3((p+V.xy)*.9,T*.5))*.6+vnoise(vec3((p+V.xy)*2.3,T*.8))*.4;
      put(o,paint(vec3(.13,.012,.02)*(.6+n),out_*inn*(.6+.2*n)));
      float h=smoothstep(.42,.5,abs(fract((p.x+p.y)*.55-T*.25)-.5));o+=glow(vec3(1.,.13,.05)*.32,h*out_*inn);
      o+=glow(vec3(1.,.8,.42)*.16,(1.-out_)*smoothstep(R*.4,R,d));
      float dash=smoothstep(.2,.24,abs(fract(ang(p)*floor(R*7.)+T*.35)-.5));
      o+=glow(vec3(1.,.74,.3)*2.1,band(d-R,.07)*inn);o+=glow(vec3(1.,.42,.12)*1.6,band(d-R-.2,.05)*dash*inn);`,{order:0})
    this.blast=this.decal(8,`
      float hot=1.-k,pulse=.5+.5*sin(T*(6.+hot*hot*34.));put(o,paint(vec3(.8,.05,.01),edge(d-R)*(.10+.32*hot*pulse)));
      o+=glow(vec3(1.,.28,.06)*(1.+1.6*pulse*hot),band(d-R+.05,.055));o+=glow(vec3(1.,.7,.2)*2.,band(d-R*(1.-k),.05)*step(.02,k));
      float t=abs(fract(ang(p)*24.)-.5);o+=glow(vec3(1.,.35,.1),edge(max(t*d*.26-.05,abs(d-R+.25)-.09))*.9);`,{order:2})
    const m=new Sculpt()
    m.add(rod(.4,.4,1.05,18),'red',0,.52,0,{c:'#e0261c',rough:.3}).add(ring(.4,.05,20,6),'gold',0,.1,0,{rx:Math.PI/2}).add(ring(.4,.05,20,6),'gold',0,.94,0,{rx:Math.PI/2}).add(rod(.36,.4,.08,18),'gold',0,1.08,0).add(rod(.36,.36,.04,18),'dough',0,1.13,0,{c:'#c9b38a'})
    for(const k of [-1,1])m.add(ball(.1,10),'china',k*.15,.62,.36).add(ball(.05,8),'dark',k*.14,.6,.45).add(box(.18,.035,.04),'dark',k*.16,.76,.4,{rz:k*-.45})
    m.add(ball(.1,9),'dark',0,.36,.37,{s:[1,.8,.5]})
    this.bomb=m.mesh(this.paint);this.live.add(this.bomb)
    const w=new Sculpt();w.add(tube([[0,0,0],[.02,.2,0],[.12,.4,.03],[.3,.52,0]],.035,10,5),'dough',0,0,0,{c:'#d8c48f'});this.wick=w.mesh(this.paint);this.wick.position.y=1.12;this.bomb.add(this.wick)
    this.max=5.5;this.fuse=0;this.z={x:0,z:0,r:9.7};this.show=1;this.spark=0
    const signs=new Signs(['爆','竹','小心火烛']);signs.put('小心火烛',0,4.62,-10.24,2.5,{rx:-.2});this.root.add(signs.mesh(1.6))
    this.crowd([[-13.5,-9.7],[-12,-9.9],[-5,-9.8],[-3.8,-9.6],[-2.2,-9.9],[2,-9.8],[3.4,-9.6],[4.9,-9.9],[12.2,-9.8],[13.7,-9.6],[-15.7,-6,1.3],[-15.6,-2,1.4],[-15.7,1,1.5],[15.7,-6,-1.3],[15.6,-2,-1.4],[15.7,1,-1.5]])
  }
  stack(p){return p.id===this.holder?[1]:[]}
  act(p,h){
    const hot=1-clamp(this.fuse/this.max),mine=p.id===this.holder,a=mine?null:this.actors.pos(this.holder)
    h.heat=mix(h.heat,mine?hot*.8:0,.2);h.mood=mine&&hot>.35||a&&hot>.45&&Math.hypot(a.x-h.at.x,a.z-h.at.z)<4.6?'scared':null
  }
  crown(p){return p.id===this.holder?1.35:0}
  update(s,p,dt){
    const z=s.zones[0],k=near(10,dt),t=clock.value;if(!z)return
    this.z.x=mix(this.z.x,mx(z.x),k);this.z.z=mix(this.z.z,mz(z.y),k);this.z.r=mix(this.z.r,z.r/40,k)
    this.safe.at(this.z.x,this.z.z,this.z.r).v(this.z.x,this.z.z)
    if(s.fuse>this.fuse+.2){this.max=s.fuse;this.zip=0}
    if(this.holder!==s.holder){const from=this.actors.pos(this.holder);if(from&&s.holder){this.fly={x:from.x,z:from.z,t:0}}this.holder=s.holder}
    this.fuse=Math.abs(s.fuse-this.fuse)>.25?s.fuse:Math.max(0,mix(this.fuse-dt,s.fuse,.2))
    const h=this.actors.heroes.get(s.holder),on=!!h&&s.holder!=null
    this.bomb.visible=on;if(!on)this.blast.hide()
    if(on){
      const f=clamp(this.fuse/this.max),hot=1-f,a=h.at,sw=1+Math.sin(t*(9+hot*30))*(.03+.13*hot*hot);let x=a.x,y=a.y+1.88,q=a.z
      if(this.fly){this.fly.t+=dt*4.2;const u=this.fly.t;if(u>=1)this.fly=null;else{x=mix(this.fly.x,x,u);q=mix(this.fly.z,q,u);y+=Math.sin(u*Math.PI)*2.2}}
      this.bomb.position.set(x,y,q);this.bomb.rotation.set(0,Math.sin(t*5)*.25,Math.sin(t*11)*.08*(1+hot*2)+(this.fly?this.fly.t*6.28:0));this.bomb.scale.set(1.12*sw,1.12*(2-sw),1.12*sw)
      this.paint.userData.u.uFlash.value=hot>.5?Math.max(0,Math.sin(t*(12+hot*28)))*.55*hot:0
      this.wick.scale.set(1,.18+f*.95,1);this.blast.at(a.x,a.z,125/40,f)
      this.spark-=dt;if(this.spark<0){this.spark=.05;this.fx.burst('spark',x+.3*f,y+1.35+.5*f,q,.42+hot*.3)}
      if(s.phase==='play'&&hot>.55&&(this.yell=(this.yell||0)-dt)<0){
        this.yell=.8;const near_=s.players.filter(v=>v.id!==s.holder&&Math.hypot(v.x-s.players.find(c=>c.id===s.holder).x,v.y-s.players.find(c=>c.id===s.holder).y)<170)[0],who=near_&&Math.random()<.6?near_.id:s.holder,b=this.actors.pos(who),list=who===s.holder?HOT:PANIC
        if(b)this.over.pop(list[Math.random()*list.length|0],b.x+(Math.random()-.5),who===s.holder?4.6:3,b.z,{color:'#fff',line:'#8a1c10',size:15,turn:(Math.random()-.5)*.35})
      }
    }
    if((this.show-=dt)<0){this.show=.7+Math.random()*1.1;this.fx.burst('boom',(Math.random()-.5)*46,4+Math.random()*6,-24-Math.random()*14,1.7)}
  }
  event(e){if(e.type==='burst'){const x=mx(e.x),z=mz(e.y);this.cheer=1.4;for(const s of [1.5,2.1])this.fx.burst('boom',x,1.4,z,s);this.over.pop('嘭！！',x,3,z,{size:34,color:'#ffd23f',line:'#a3160c',life:1.2,turn:-.12})}if(e.type==='score'&&e.text==='接棒')this.cheer=Math.max(this.cheer,.6)}
  badge(p,x,y,o,me){
    if(p.id!==this.holder||this.fuse<=0)return
    const hot=this.fuse<1.6,q=o.at(this.actors.pos(p.id).x,3.95,this.actors.pos(p.id).z);o.text(this.fuse.toFixed(1),q.x,q.y-22*o.unit,{size:hot?27:21,color:hot?'#ff5a3a':'#ffe08a',line:'#3a0806',scale:hot?1.1+.12*Math.sin(clock.value*22):1,weight:900})
  }
  targets(s,p){
    const out=[],h=this.actors.pos(s.holder);if(h&&s.holder!==p.id)out.push({x:h.x,y:2.2,z:h.z,label:'炮',color:'#ff4a2a',ink:'#fff',big:true,hot:this.fuse<1.5})
    if(Math.hypot(this.z.x-mx(p.x),this.z.z-mz(p.y))>this.z.r*.8)out.push({x:this.z.x,z:this.z.z,label:'圈',color:'#ffd05a'})
    return out
  }
}
