// 烫手鞭炮: a rooftop above the lit old town. One giant cracker, one shrinking circle.
import {Arena,Signs,mood,mx,mz,near,mix,clamp} from './arena.js'
import {lacquer,prop,clock} from './sculpt.js'
const PANIC=['快跑！','别过来！','要炸了！','救命！'],HOT=['烫烫烫！','谁要？','接着！','不是我的！']
export default class Bomb extends Arena{
  static mood=mood({top:'#0a0f2c',mid:'#33305f',low:'#a3504a',fog:'#2a2a55',near:54,far:92,hills:'#241a40',sun:'#ffd3a8',sunPower:2.1,sky:'#8f9be6',ground:'#7a3f30',weather:{snow:.22}})
  static drop=6.5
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
    const paint=lacquer();this.mats.push(paint)
    this.bomb=prop('cracker',paint);this.live.add(this.bomb)
    this.wick=prop('wick');this.wick.position.y=1.12;this.bomb.add(this.wick)
    this.max=5.5;this.fuse=0;this.z={x:0,z:0,r:9.7};this.show=1;this.spark=0
    const signs=new Signs(['爆','竹','小心火烛']);signs.put('小心火烛',0,4.62,-10.24,2.5,{rx:-.2});this.root.add(signs.mesh(1.6))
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
    this.thrower=s.thrower
    this.fuse=Math.abs(s.fuse-this.fuse)>.25?s.fuse:Math.max(0,mix(this.fuse-dt,s.fuse,.2))
    const h=this.actors.heroes.get(s.holder),on=!!h&&s.holder!=null
    this.bomb.visible=on;if(!on)this.blast.hide()
    if(on){
      const f=clamp(this.fuse/this.max),hot=1-f,a=h.at,sw=1+Math.sin(t*(9+hot*30))*(.03+.13*hot*hot);let x=a.x,y=a.y+1.88,q=a.z
      if(this.fly){this.fly.t+=dt*4.2;const u=this.fly.t;if(u>=1)this.fly=null;else{x=mix(this.fly.x,x,u);q=mix(this.fly.z,q,u);y+=Math.sin(u*Math.PI)*2.2}}
      this.bomb.position.set(x,y,q);this.bomb.rotation.set(0,Math.sin(t*5)*.25,Math.sin(t*11)*.08*(1+hot*2)+(this.fly?this.fly.t*6.28:0));this.bomb.scale.set(1.12*sw,1.12*(2-sw),1.12*sw)
      this.bomb.material.color.setScalar(1+(hot>.5?Math.max(0,Math.sin(t*(12+hot*28)))*1.6*hot:0))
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
    const a=this.actors.pos(p.id);if(!a)return
    if(this.thrower===p.id&&p.id!==this.holder){const q=o.at(a.x,3.55,a.z);o.text('刚甩过',q.x,q.y,{size:14,color:'#ffd0b0',line:'#7a1410'})}
    if(p.id!==this.holder||this.fuse<=0)return
    const hot=this.fuse<1.6,q=o.at(a.x,3.95,a.z);let tx=q.x,ty=q.y-22*o.unit
    // Under the clock and hint the number would vanish, so it moves beside the cracker.
    if(ty<o.top){const side=o.at(a.x,2.6,a.z);tx=side.x+(side.x>o.w*.8?-1:1)*58*o.unit;ty=Math.max(o.top,side.y)}
    o.text(this.fuse>1.5?'…':this.fuse.toFixed(1),tx,ty,{size:hot?27:21,color:hot?'#ff5a3a':'#ffe08a',line:'#3a0806',scale:hot?1.1+.12*Math.sin(clock.value*22):1,weight:900})
  }
  targets(s,p){
    const out=[],h=this.actors.pos(s.holder);if(h&&s.holder!==p.id)out.push({x:h.x,y:2.2,z:h.z,label:'炮',color:'#ff4a2a',ink:'#fff',big:true,hot:this.fuse<1.5})
    if(Math.hypot(this.z.x-mx(p.x),this.z.z-mz(p.y))>this.z.r*.8)out.push({x:this.z.x,z:this.z.z,label:'圈',color:'#ffd05a'})
    return out
  }
}
