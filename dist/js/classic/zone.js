import {TOWER} from './rules.js'
import {HAZARD,READY} from '../play/telegraph.js'
// 炮塔争夺: a giant lacquered xiangqi board. Red holds the left bank, blue the right.
import {Arena,Signs,Banner,mood,mx,mz,near,mix,clamp} from './arena.js'
import {batch,place,commit,clock} from './sculpt.js'
import {swing} from './actors.js'
import {TEAM} from './decals.js'
// Towers stand at the back of their ring, so nobody fighting over one is hidden.
const GREY='#d8cdb8',TOP=2.45,BACK=1.75
export default class Zone extends Arena{
  static mood=mood({top:'#1a1742',mid:'#7a3f6e',low:'#f08a5a',fog:'#6a3f62',near:56,far:92,hills:'#54305a',sun:'#ffe5b8',sunPower:2.21,sunAt:[-22,24,12],sky:'#9cbbd8',ground:'#826046',fill:.93,exposure:1.025,weather:{snow:.3}})
  static warm='#ffa050'
  static stars=.5
  static ground=`void surface(vec2 p,inout S s){
    float d=field(p);
    if(d<.02){ // Honey-coloured planks under old lacquer.
      float row=floor(p.y/1.12);float w=f2(vec2(p.x*.55+row*7.,p.y*7.))*.7+n2(vec2(p.x*2.2+row*3.,p.y*38.))*.3;float j=abs(fract(p.y/1.12)-.5)*1.12;j=smoothstep(.56,.53,j);
      float butt=abs(fract(p.x/7.3+h2(vec2(row,3.)))-.5)*7.3;j*=smoothstep(3.65,3.63,butt);
      s.c=mix(vec3(.19,.121,.071),vec3(.368,.254,.153),w)*(.92+.16*h2(vec2(row,8.)));s.c*=mix(.74,1.,j);s.r=mix(.8,.36+.25*w,j);s.h=j*.03+w*.012;
      // Team stain on each bank.
      float bank=smoothstep(1.35,15.,abs(p.x));s.c=mix(s.c,s.c*(p.x<0.?vec3(1.11,.82,.74):vec3(.77,.94,1.12)),.19+.47*bank);
      vec2 g=vec2(2.7,1.95);float ax=abs(p.x);float l=9.;
      if(ax<13.6&&abs(p.y)<7.95){float gx=abs(fract((ax-1.35)/g.x+.5)-.5)*g.x,gy=abs(fract(p.y/g.y+.5)-.5)*g.y;if(ax>1.30)l=min(l,max(gx,0.));if(ax>1.30)l=min(l,gy);l=min(l,abs(abs(p.y)-7.8));
        vec2 q=vec2(ax-9.45,p.y);if(ax>8.1&&ax<13.5&&abs(p.y)<1.95){vec2 u=vec2((ax-10.8)/2.7,p.y/1.95);l=min(l,abs(abs(u.x)-abs(u.y))*1.55);}
        // Corner ticks where cannons and soldiers start.
        vec2 c=vec2((ax-1.35)/g.x,p.y/g.y);vec2 cell=floor(c+.5);vec2 o=abs(c-cell)*g;bool mark=(cell.x==1.&&mod(cell.y,2.)==0.)||(cell.x==2.&&abs(cell.y)==3.);if(mark&&max(o.x,o.y)<.62&&min(o.x,o.y)>.16)l=min(l,min(abs(o.x-.2),abs(o.y-.2)));}
      l=min(l,abs(rr(p,vec2(14.15,8.25),1.4))-.03);
      ink(s,vec3(.10,.028,.018),smoothstep(.055,.025,l)*.42);s.h-=smoothstep(.06,.02,l)*.012;
      if(ax<1.3&&abs(p.y)<7.75){float w2=f2(vec2(p.x*1.6,p.y*.8+sin(p.x*3.)));float wave=abs(fract(p.y*.55+sin(p.x*2.4)*.16+w2*.3)-.5);s.c=mix(vec3(.05,.17,.24),vec3(.13,.36,.42),w2);s.r=.12;s.h=w2*.02;inlay(s,vec3(.76,.6,.34),smoothstep(.05,.02,wave)*.75);}
      s.c*=mix(.62,1.,smoothstep(-.0,-.75,d));puddle(s,p,.05);litter(s,p,.03,vec3(.62,.05,.03));float dust=smoothstep(-2.2,.2,d);snow(s,p,dust*.62);
    }else{vec3 a=slab(p,vec2(1.7,1.1),.5);float j=smoothstep(.01,.06,a.x);s.c=mix(vec3(.05,.045,.06),mix(vec3(.21,.19,.22),vec3(.33,.29,.30),a.y)*(.75+.5*f2(p*1.7)),j);s.h=j*.04;s.r=.85;snow(s,p,mix(.52,.92,smoothstep(.6,6.,d)));litter(s,p,.05,vec3(.6,.05,.03));}}`
  build(s){
    this.seen=new Set();this.liveUnits=new Set()
    this.guns=batch('gun',s.zones.length);this.live.add(this.guns);this.aimAt=s.zones.map(()=>Math.PI/2);this.kick=s.zones.map(()=>0)
    this.rings=s.zones.map((z,i)=>this.decal(z.r/20+.9,`
      if(d>R+.34)discard;
      float a=ang(p),r=d/R,h=dot(vec2(-.58,-.81),p/R);
      float raised=smoothstep(.79,.92,r);
      float sheen=max(0.,1.-abs(h-.31)*2.12);
      vec3 lacquer=C*(.19+.16*raised+.09*h)+vec3(.035,.028,.018)*sheen;
      put(o,paint(vec3(.007,.002,.009),smoothstep(.27,.0,d-R)*.53));
      put(o,paint(lacquer,edge(d-R)*.84));
      put(o,paint(C*.63+vec3(.1,.08,.035),band(r-.88,.012)*.71));
      float hatch=smoothstep(.42,.5,abs(fract((p.x+p.y)*.9-T*.5)-.5));o+=glow(D*.5,hatch*edge(d-R)*step(.001,k)*arc(p,k));
      float rim=band(d-R,.052);
      put(o,paint(vec3(.016,.012,.028),band(d-R,.108)*.91));
      o+=glow(mix(C,vec3(1.),.25)*.86,rim);
      if(V.y>-.5){
        vec2 pt=p-vec2(0.,R*.72);
        float crest=V.y<.5?length(pt):max(abs(pt.x),abs(pt.y));
        put(o,paint(vec3(.05,.034,.048),edge(crest-.29)));
        put(o,paint(vec3(1.,.93,.72),band(crest-.18,.046)));
      }
      put(o,paint(vec3(.03,.02,.03),band(d-R-.2,.13)*.75));float seg=smoothstep(.0,.05,abs(fract(a*24.)-.5)-.04);o+=glow(D*1.1,band(d-R-.2,.095)*arc(p,k)*seg);
      o+=glow(C*V.x*1.6,band(d-R*(1.-V.x)*1.05,.09));`,{color:GREY,y:.03}).at(mx(z.x),mz(z.y),z.r/40,0))
    this.flags=s.zones.map(z=>new Banner(this.live,1.75,1.1,{color:GREY,x:mx(z.x)-.82,y:TOP+1.2,z:mz(z.y)-.86-BACK}))
    for(const k of [-1,1])for(const x of [4.4,10.2])new Banner(this.live,1.6,2.2,{color:TEAM[k>0?1:0],x:k*x,y:3.3,z:-11.7,ry:k>0?.12:-.12})
    this.owner=s.zones.map(z=>z.team);this.pulse=s.zones.map(()=>0)
    this.guards=batch('guard',12);this.runners=batch('runner',12);this.live.add(this.guards,this.runners);this.units=new Map()
    const words=['楚河','汉界','帅','将','车','马','炮','兵','卒','象'],sg=new Signs(words,{color:'#a3160f'}),bl=new Signs(words,{color:'#16488f'})
    const flat={rx:-Math.PI/2};[['车',16.9,-6.3,0],['马',17.1,-3.6,0],['炮',17,3.4,1],['兵',16.9,6.2,0]].forEach(([w,x,z,n])=>{sg.put(w,-x,.59+n*.57,z,1.35,flat);bl.put(w,x,.59+n*.57,z,1.35,flat)})
    this.root.add(sg.mesh(1.1),bl.mesh(1.1))
    const river=new Signs(['楚河','汉界'],{color:'#ffe0a0',size:256});river.put('楚河',0,.02,-6.2,2.5,flat).put('汉界',0,.02,6.2,2.5,flat);const rm=river.mesh(.9);rm.renderOrder=-1;rm.material.depthWrite=false;this.root.add(rm)
  }
  update(s,p,dt){
    const t=clock.value,targets=s.squads?.length?s.players.concat(s.squads):s.players
    s.zones.forEach((z,i)=>{
      const x=mx(z.x),y=mz(z.y),held=z.team>=0,taking=z.capturing>=0&&z.progress>0
      if(z.team!==this.owner[i]){if(held){this.pulse[i]=1;this.cheer=1.2;this.cues.impact({x,z:y},z.r/40,{color:TEAM[z.team]});this.fx.burst('gold',x,TOP+1,y-BACK,1.38)}this.owner[i]=z.team}
      this.pulse[i]=Math.max(0,this.pulse[i]-dt*1.2)
      this.actors.marks.put(0,x+.1,y-BACK-.12,1.28,{alpha:.92})
      const d=this.rings[i].at(x,y,z.r/40,taking?z.progress:0).color(held?TEAM[z.team]:GREY).v(this.pulse[i],z.team,0,0);d.u.D.value.set(taking?TEAM[z.capturing]:GREY)
      const f=this.flags[i];f.tint(held?TEAM[z.team]:taking?TEAM[z.capturing]:GREY,dt);f.mesh.position.y=mix(f.mesh.position.y,held?TOP+(taking?2.3-1.5*z.progress:2.3):TOP+.75+(taking?z.progress*1.5:0),near(7,dt))
      const gunTeam=z.gunner?1-z.team:z.team
      if(z.raider||z.gunner){
        const alert=z.raider?z.team===p.team:gunTeam!==p.team
        const progress=z.raider?1-(z.trigger-s.t)/TOWER.turn:(z.restore-s.t)/TOWER.restore
        this.cues.disc({x,z:y},z.r/40,{style:alert?'warn':'charge',color:alert?HAZARD:READY,progress})
      }
      let foe=null,best=TOWER.range*TOWER.range
      if(held)for(const q of targets){
        if(q.team===gunTeam)continue
        const m=(q.x-z.x)**2+(q.y-z.y)**2
        if(m<best){best=m;foe=q}
      }
      this.aimAt[i]=swing(this.aimAt[i],foe?Math.atan2(foe.y-z.y,foe.x-z.x):Math.PI/2+Math.sin(t*.7+i)*.7,near(6,dt))
      if(held)for(const o of s.shots)if(!this.seen.has(o.id)&&(o.x-z.x)**2+(o.y-z.y)**2<46**2){this.kick[i]=1;this.fx.burst('dust',x+Math.cos(this.aimAt[i])*1.1,TOP+.7,y-BACK+Math.sin(this.aimAt[i])*1.1,.7)}
      this.kick[i]=Math.max(0,this.kick[i]-dt*4);const k=this.kick[i],g=this.aimAt[i]
      place(this.guns,i,x-Math.cos(g)*k*.28,TOP+.22,y-BACK-Math.sin(g)*k*.28,{ry:-g,rz:k*.2,s:z.raider?1.15+.1*Math.sin(t*15):1.12,c:held?TEAM[gunTeam]:'#9a9088'})
    })
    this.seen.clear()
    for(const o of s.shots)this.seen.add(o.id)
    commit(this.guns,s.zones.length)
    let a=0,r=0;const live=this.liveUnits;live.clear()
    for(const q of s.squads||[]){
      const id=q.owner+':'+q.type,x=mx(q.x),z=mz(q.y),guard=q.type===1;live.add(id)
      let u=this.units.get(id);if(!u||Math.hypot(u.x-x,u.z-z)>5){u={x,z,a:Math.atan2(q.vy,q.vx),step:0,hp:q.hp,hurt:0,born:0};this.units.set(id,u);this.fx.burst('dust',x,.2,z,1.4);this.fx.burst('gold',x,1,z,.8)}
      const lead=Math.min(this.actors.age,1/30)/40
      const v=Math.hypot(q.vx,q.vy)/40;u.x=mix(u.x,x+q.vx*lead,near(14,dt));u.z=mix(u.z,z+q.vy*lead,near(14,dt));u.born=Math.min(1,u.born+dt*3.5);if(q.hp<u.hp)u.hurt=1;u.hp=q.hp;u.hurt=Math.max(0,u.hurt-dt*4)
      const face=q.attack>0?Math.atan2(q.targetY-q.y,q.targetX-q.x):v>.3?Math.atan2(q.vy,q.vx):u.a;u.a=swing(u.a,face,near(9,dt));u.step+=dt*(v*(guard?2.6:4)+1)
      const jab=q.attack>0?Math.sin(clamp(q.attack/.24)*Math.PI):0,walk=Math.min(1,v/2),s1=(guard?1.22:1.15)*(1+Math.sin(u.born*9)*(1-u.born)*.5)*Math.max(.05,u.born),fade=q.ttl<2&&Math.sin(q.ttl*22)<-.3?.86:1
      place(guard?this.guards:this.runners,guard?a++:r++,u.x+Math.cos(u.a)*jab*.5,Math.abs(Math.sin(u.step))*(guard?.1:.22)*walk,u.z+Math.sin(u.a)*jab*.5,{ry:-u.a,rx:Math.sin(u.step)*(guard?.12:.2)*walk+Math.sin(u.hurt*20)*.2*u.hurt,rz:-jab*.4-(guard?0:.1*walk),s:s1*fade,c:TEAM[q.team]})
      const m=this.actors.marks;m.put(0,u.x,u.z,.95);m.put(3,u.x,u.z,guard?1.02:.86,{c:TEAM[q.team],a:clamp(q.ttl/13)})
    }
    for(const [id,u] of this.units)if(!live.has(id)){this.fx.burst('dust',u.x,.4,u.z,1.6);this.fx.burst('star',u.x,1,u.z,.8);this.units.delete(id)}
    commit(this.guards,a);commit(this.runners,r)
  }
  paintOver(s,p,o,me){
    const h=this.actors.pos(me)
    const head=h&&o.at(h.x,h.y+2.5,h.z),feet=h&&o.at(h.x,h.y,h.z)
    const overlaps=(v,w)=>head&&Math.abs(v.x-head.x)<(feet.y-head.y)*.57+w*o.unit/2&&
      v.y>=head.y-26*o.unit&&v.y<=feet.y+8*o.unit
    for(const q of s.squads||[]){
      if(q.owner!==me||q.hp>=q.maxHp)continue
      const u=this.units.get(q.owner+':'+q.type)
      if(!u)continue
      const v=o.at(u.x,q.type===1?2.45:2.05,u.z)
      if(!v.out&&!overlaps(v,34))o.bar(v.x,v.y,34*o.unit,q.hp/q.maxHp,'#ffd23f')
    }
    s.zones.forEach((z,i)=>{const v=o.at(mx(z.x),.1,mz(z.y)+z.r/40*.8);if(v.out)return;const taking=z.capturing>=0&&z.progress>0
      if(overlaps(v,46)){
        const side=o.at(mx(z.x)+(v.x<head.x?-1:1)*z.r/40*.81,.16,mz(z.y))
        if(side.out||overlaps(side,46))return
        v.x=side.x;v.y=side.y
      }
      if(taking&&!z.raider&&!z.gunner)o.bar(v.x,v.y,46*o.unit,z.progress,TEAM[z.capturing])
      if(z.gunner&&z.team===p.team)o.text('倒戈',v.x,v.y,{size:12,color:'#fff',line:null,chip:'#942e28'})
    })
  }
  targets(s,p){return s.zones.map(z=>({x:mx(z.x),z:mz(z.y),label:'塔',color:z.team<0?'#e6dcc8':TEAM[z.team],ink:z.team<0?'#3a2a1c':'#fff',hot:z.team===p.team&&z.progress>0}))}
}
