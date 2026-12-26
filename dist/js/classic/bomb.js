// 烫手鞭炮: a rooftop above the lit old town. One giant cracker, one shrinking circle.
import {Arena,Signs,mood,mx,mz,S,mix,clamp,near} from './arena.js'
import {lacquer,prop,clock} from './sculpt.js'
import {REACH} from './rules.js'
import {HAZARD} from '../play/telegraph.js'
export default class Bomb extends Arena{
  static mood=mood({top:'#0a0f2c',mid:'#33305f',low:'#a3504a',fog:'#2a2a55',near:54,far:92,hills:'#241a40',sun:'#ffdfb2',sunPower:2.25,sunAt:[17,24,9],sky:'#86bdd2',ground:'#775649',fill:.95,exposure:1.04,weather:{snow:.22}})
  static drop=6.5
  static ground=`void surface(vec2 p,inout S s){
    float d=field(p);
    if(max(abs(p.x)-17.,abs(p.y)-11.)>0.){vec3 a=cobble(p*.9);s.c=mix(vec3(.03,.03,.04),vec3(.13,.12,.14),smoothstep(.02,.14,a.x));s.h=a.x*.1;s.r=.5;s.l=.5*smoothstep(.55,.8,f2(p*.16));snow(s,p,.4);return;}
    vec3 a=slab(p,vec2(1.28,1.28),0.);float j=smoothstep(.01,.04,a.x);
    s.c=mix(vec3(.049,.07,.09),mix(vec3(.102,.158,.175),vec3(.148,.215,.216),a.y)*(.90+.17*f2(p*2.+a.z*7.)),j);s.r=mix(.95,.55+.3*a.z,j);s.h=j*.03+a.z*.01;
    // Soot rosettes from last night's show, and gold guide rings.
    for(int i=0;i<5;i++){vec2 c=vec2(sin(float(i)*2.4)*9.5,cos(float(i)*3.7)*5.2);vec2 q=p-c;float r=length(q),t=atan(q.y,q.x);float k=smoothstep(1.7,.1,r+.35*n2(vec2(t*4.,float(i)))+.2*sin(t*13.));s.c*=1.-.72*k;s.r=mix(s.r,.95,k);}
    float r=length(p);float g=max(smoothstep(.03,0.,abs(r-3.9)-.05),smoothstep(.03,0.,abs(r-1.1)-.05));g=max(g,smoothstep(.03,0.,abs(fract(atan(p.y,p.x)/6.2832*8.+.5)-.5)*r*.78-.03)*step(1.1,r)*step(r,3.9));inlay(s,vec3(.42,.33,.19),g*.53);
    puddle(s,p,.09);litter(s,p,.014+.022*f2(p*.35),vec3(.66,.045,.03));litter(s,p+40.,.016,vec3(.75,.5,.15));
    snow(s,p,mix(.12,.62,smoothstep(-.6,1.6,d)));}`
  build(s){
    this.safe=this.decal(46,`
      float sd=d-R;
      if(sd<-.44)discard;
      vec2 f=abs(p+V.xy)-vec2(12.875,6.875);
      float limit=length(max(f,0.))+min(max(f.x,f.y),0.)-2.125;
      if(limit>.08)discard;
      float inn=edge(limit),out_=smoothstep(-.04,.04,sd);
      // The roof outside the safe ring is a quiet, receding surface. Reserve
      // the moving red stripes for the actual explosion around the carrier.
      put(o,paint(vec3(.036,.006,.012),out_*inn*(.34+.16*smoothstep(.1,2.,sd))));
      if(abs(sd)<.44){
        float tooth=abs(fract(ang(p)*36.+.5)-.5);
        float notch=edge(tooth*1.85-(.41+sd))*step(sd,-.12);
        put(o,paint(vec3(.003,.019,.024),band(sd,.117)*inn*.9));
        put(o,paint(vec3(.44,1.,.72),band(sd,.049)*inn));
        o+=glow(vec3(.51,.93,.74)*.52,notch*inn);
      }`,{order:0})
    const paint=lacquer();this.mats.push(paint)
    this.bomb=prop('cracker',paint);this.live.add(this.bomb)
    this.wick=prop('wick');this.wick.position.y=1.12;this.bomb.add(this.wick)
    this.max=5.5;this.fuse=0;this.z={x:0,z:0,r:9.7};this.show=1;this.spark=0
    const signs=new Signs(['爆','竹','小心火烛']);signs.put('小心火烛',0,4.62,-10.24,2.5,{rx:-.2});this.root.add(signs.mesh(1.6))
  }
  stack(p){return p.id===this.holder?[1]:[]}
  act(p,h,t,dt){
    const hot=1-clamp(this.fuse/this.max),mine=p.id===this.holder,a=mine?null:this.actors.pos(this.holder)
    h.heat=mix(h.heat,mine?hot*.8:0,near(13,dt));h.mood=mine&&hot>.35||a&&hot>.45&&Math.hypot(a.x-h.at.x,a.z-h.at.z)<4.6?'scared':null
  }
  crown(p){return p.id===this.holder?1.35:0}
  update(s,p,dt){
    const z=s.zones[0],t=clock.value;if(!z)return
    this.z.x=mx(z.x);this.z.z=mz(z.y);this.z.r=z.r*S
    this.safe.at(this.z.x,this.z.z,this.z.r).v(this.z.x,this.z.z)
    if(s.fuse>this.fuse+.2){this.max=s.fuse;this.zip=0}
    if(this.holder!==s.holder){const from=this.actors.pos(this.holder);if(from&&s.holder){this.fly={x:from.x,z:from.z,t:0}}this.holder=s.holder}
    this.fuse=Math.max(0,s.fuse-Math.min(this.actors.age,1/30))
    const h=this.actors.heroes.get(s.holder),on=!!h&&s.holder!=null
    this.bomb.visible=on;if(!on)this.fly=null
    if(on){
      const f=clamp(this.fuse/this.max),hot=1-f,a=h.at,sw=1+Math.sin(this.fuse*(18+hot*6))*(.018+.082*hot*hot);let x=a.x,y=a.y+1.66*h.group.scale.y,q=a.z
      if(this.fly){this.fly.t+=dt/Math.min(.16,Math.max(.034,s.fuse*.36));const u=this.fly.t;if(u>=1)this.fly=null;else{x=mix(this.fly.x,x,u);q=mix(this.fly.z,q,u);y+=Math.sin(u*Math.PI)*2.2}}
      this.bomb.position.set(x,y,q);this.bomb.rotation.set(0,Math.sin(t*5)*.25,Math.sin(t*11)*.08*(1+hot*2)+(this.fly?this.fly.t*6.28:0));this.bomb.scale.set(1.12*sw,1.12*(2-sw),1.12*sw)
      this.bomb.material.color.setRGB(1+.57*hot,1+.13*hot,1-.24*hot)
      this.wick.scale.set(1,.18+f*.95,1)
      const carrier=s.players.find(q=>q.id===s.holder)
      if(carrier.sprint>0){
        const speed=Math.hypot(carrier.vx,carrier.vy)
        if(speed>10)this.cues.arrow({x:a.x-carrier.vx*.01,z:a.z-carrier.vy*.01},a,{width:.29,color:'#7affe1',style:'route'})
      }
      this.cues.disc({x:mx(carrier.x),z:mz(carrier.y)},REACH.blast*S,{style:'warn',color:HAZARD,progress:hot})
      if(this.fly)this.cues.arrow(this.fly,a,{width:.26,color:'#ff9960',alpha:1-this.fly.t})
      this.spark-=dt;if(this.spark<0){this.spark=.23-.1*hot;this.fx.burst('spark',x+.3*f,y+1.35+.5*f,q,.42+hot*.3)}
    }
    if(s.phase!=='play'&&(this.show-=dt)<0){this.show=7+Math.random()*5;this.fx.burst('boom',(Math.random()-.5)*46,4+Math.random()*6,-24-Math.random()*14,1.7)}
  }
  event(e){if(e.type==='burst'){const x=mx(e.x),z=mz(e.y);this.cheer=1.4;this.fx.burst('boom',x,1.4,z,1.22)}if(e.type==='score'&&e.text==='接棒')this.cheer=Math.max(this.cheer,.6)}
  badge(p,x,y,o,me){
    const a=this.actors.pos(p.id);if(!a)return
    if(p.id!==this.holder||this.fuse<=0)return
    const hot=this.fuse<1.6,q=o.at(a.x,3.95,a.z);let tx=q.x,ty=q.y-22*o.unit
    // Near the clock the number moves to the side of the cracker.
    if(ty<o.top){const side=o.at(a.x,2.6,a.z);tx=side.x+(side.x>o.w*.8?-1:1)*58*o.unit;ty=Math.max(o.top,side.y)}
    const mine=me===p.id
    o.text(this.fuse.toFixed(1),tx,ty,{size:hot?18:15,color:mine&&!hot?'#10252b':'#fff',chip:hot?'#a42d24':mine?'#70ffdc':'#241e1dec',line:null,weight:750})
  }
  targets(s,p){
    const out=[],h=this.actors.pos(s.holder);if(h&&s.holder!==p.id)out.push({x:h.x,y:2.2,z:h.z,label:this.fuse.toFixed(1),color:'#c13725',ink:'#fff',big:true,hot:this.fuse<1.5})
    if(Math.hypot(this.z.x-mx(p.x),this.z.z-mz(p.y))>this.z.r*.8)out.push({x:this.z.x,z:this.z.z,label:'圈',color:'#ffd05a'})
    return out
  }
}
