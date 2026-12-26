// 节拍擂台: a lacquered opera stage where a giant drum pops up somewhere new each bar.
import {nextDrum} from './rules.js'
import {drumMask} from './status.js'
import {Arena,Signs,mood,mx,mz,clamp} from './arena.js'
import {prop,batch,place,commit,clock} from './sculpt.js'
const RISE=.46
// Closed-form damped response. The drum arrives at the same height at the
// scoring instant at 30, 60 and 120 Hz, even through a delayed animation frame.
export function stepDrum(o,dt,live){
  const target=live?RISE:-1.1,drag=live?6.5:4.5,stiffness=live?190:60
  const omega=Math.sqrt(stiffness-drag*drag),decay=Math.exp(-drag*dt)
  const c=Math.cos(omega*dt),s=Math.sin(omega*dt)/omega
  const dy=o.y-target,v=o.v||0
  o.y=target+decay*(dy*c+(v+dy*drag)*s)
  o.v=decay*(v*c-(stiffness*dy+drag*v)*s)
  if(o.y< -1.1){o.y=-1.1;o.v=0}
}
export default class Rhythm extends Arena{
  static mood=mood({top:'#12082e',mid:'#5a1f6a',low:'#e0506a',fog:'#451a56',near:56,far:92,hills:'#3a1a50',sun:'#ffdcac',sunPower:1.92,sunAt:[-15,24,9],sky:'#82aad7',ground:'#5b2644',fill:.93,exposure:1.06})
  static drop=.82
  static warm='#ff8a4a'
  static ground=`void surface(vec2 p,inout S s){
    float d=field(p);
    if(d<.05){
      float row=floor(p.x/1.34);float w=f2(vec2(p.x*6.,p.y*.5+row*5.))*.65+n2(vec2(p.x*34.,p.y*1.7+row*2.))*.35;float j=smoothstep(.665,.64,abs(fract(p.x/1.34)-.5)*1.34);j*=smoothstep(4.1,4.08,abs(fract(p.y/8.2+h2(vec2(row,1.)))-.5)*8.2);
      s.c=mix(vec3(.073,.021,.035),vec3(.171,.054,.046),w)*(.8+.35*h2(vec2(row,5.)));s.c*=mix(.3,1.,j);s.r=mix(.8,.2+.3*w,j);s.h=j*.02+w*.008;
      // Gold ripples from the centre, as if the whole floor were a drum skin.
      float r=length(p),t=atan(p.y,p.x),g=0.;for(int i=1;i<6;i++){float R=float(i)*2.75;g=max(g,smoothstep(.035,.0,abs(r-R)-.02));g=max(g,smoothstep(.03,0.,abs(r-R-.18-.12*sin(t*float(i)*12.))-.012));}
      vec2 q=p*rot(.0);for(int i=0;i<8;i++){float a=float(i)*.7854+.39;vec2 c=vec2(cos(a),sin(a))*(mod(float(i),2.)<.5?4.15:6.9);vec2 u=(p-c)*rot(a);float e=1e3;for(int k=0;k<3;k++){vec2 v=u-vec2(float(k-1)*.46,k==1?.2:-.04);e=min(e,abs(length(v)-.34+.08*atan(v.y,v.x)));}g=max(g,smoothstep(.04,.015,e)*step(length(u),1.05)*.9);}
      g=max(g,smoothstep(.03,.0,abs(d+.55)-.05));g=max(g,smoothstep(.03,.0,abs(d+.82)-.018));float key=step(.5,fract(t*18.))*smoothstep(.02,0.,abs(d+.68)-.06);g=max(g,key*.8);
      inlay(s,vec3(.86,.55,.2),g*(.055+.035*step(.3,n2(p*9.))));litter(s,p,.009,vec3(.7,.06,.05));litter(s,p+7.,.006,vec3(.85,.6,.15));s.c*=mix(.6,1.,smoothstep(0.,-1.4,d));
    }else{ // Dark river with warm reflections.
      float w=f2(vec2(p.x*.7,p.y*1.6))*.6+f2(p*vec2(2.,5.))*.4;s.c=mix(vec3(.015,.02,.06),vec3(.06,.05,.14),w);s.r=.09;s.h=w*.16;for(int i=0;i<9;i++){vec2 c=vec2(sin(float(i)*4.7)*24.,-9.+cos(float(i)*3.1)*18.);float k=exp(-pow(length((p-c)*vec2(1.,.35))*.6,2.));s.l+=k*.35;}s.l+=smoothstep(3.,.2,d)*.35;}}`
  build(s){
    const z=s.zones[0],r=this.r=z.r/40
    this.pads=[0,1].map(()=>{const m=prop('pad');m.visible=false;this.live.add(m);return m})
    this.face=this.decal(r*2+.2,`
      float r=d/R;
      if(r>1.02)discard;
      vec3 skin=V.w<1.5?vec3(.47,.059,.047):V.w<2.5?vec3(.027,.135,.36):vec3(.52,.223,.038);
      float grain=.022*sin(p.x*41.+sin(p.y*9.))+.018*sin(p.y*48.+sin(p.x*7.));
      vec2 l=p/R-vec2(-.37,-.32);
      float gleam=max(0.,1.-dot(l,l));
      vec3 leather=skin*(.77+grain+.19*gleam-.26*smoothstep(.78,.92,r));
      leather+=vec3(.114,.062,.032)*gleam*gleam;
      put(o,paint(leather,edge(r-.94)*.95));
      put(o,paint(vec3(.063,.021,.006),band(r-.86,.025)*.81));
      o+=glow(vec3(1.,.78,.44)*(.28+.56*V.y+.10*gleam),band(d-R*.86,.032));
      float rivet=length(vec2((fract(ang(p)*20.+.5)-.5)*.29,r-.906));
      put(o,paint(vec3(.86,.51,.14),edge(rivet-.015)));`,{y:RISE+.02,order:1}).at(0,0,r)
    // The moving line crosses the rim at t=0. Both halves of the accepted
    // interval stay visible, even after the downbeat when a late tap counts.
    this.close=this.decal(r*2+9,`
      float u=V.x,speed=V.y,w=k*speed,ring_=R+u*speed;
      if(abs(d-R)>max(w+1.21,u*speed+.19))discard;
      float bright=step(abs(u),k),hands=V.z;
      vec3 c=V.w<1.5?vec3(1.,.25,.12):V.w<2.5?vec3(.25,.61,1.):vec3(1.,.76,.14);
      put(o,paint(vec3(.014,.008,.025),band(d-R,w+.08)*.73));
      put(o,paint(c,band(d-R,w)*(.23+.42*bright)));
      o+=glow(c*.86,band(d-R,.039));
      if(u>=-k&&u<=1.95){
        put(o,paint(vec3(.02,.0,.05),band(d-ring_,.132)*.86));
        o+=glow(mix(c,vec3(1.,.97,.8),bright),band(d-ring_,.064));
      }
      // Keep the stick silhouette beyond the scoring rim. Even with ten
      // people on the drum, the left, right and double beats remain distinct.
      float side=p.x<0.?1.:2.;
      if(hands>2.5||abs(hands-side)<.1){
        vec2 q=vec2(abs(p.x),p.y)-vec2(.64,.7684)*(R+w+.57);
        float d0=length(q*vec2(1.,.8));
        put(o,paint(vec3(.014,.008,.025),edge(d0-.45)*.94));
        put(o,paint(c,band(d0-.38,.037)));
        float stick=length(vec2(q.x,max(abs(q.y-.098)-.19,0.)))-.049;
        float tip=length(q-vec2(0.,-.18))-.128;
        put(o,paint(mix(c,vec3(1.,.96,.79),.68+.32*bright),edge(min(stick,tip))));
      }`,{y:.05,order:2})
    this.boom=this.decal(r*2+9,`float f=V.x;if(d<R-.23||d>R*(1.+f*.85)+.23)discard;o+=glow(C*.56*(1.-f),band(d-R*(1.+f*.85),.12*(1.-f)+.02));o+=glow(C*(1.-f)*.8,band(d-R*(1.+f*.5),.05));`,{color:'#ffcf5a',y:.06,order:2});this.wave=1
    this.ray=this.beam('#ffb04a',5);this.pad=0;this.pose=[{x:mx(z.x),z:mz(z.y),y:-1},{x:0,z:0,y:-1}];this.skin=0;this.n=s.beat?.n
    this.side=batch('drum',2);this.flames=batch('flame',40);this.live.add(this.side,this.flames)
    const sg=new Signs(['节拍擂台']);sg.put('节拍擂台',0,5.36,-11.6,4.4);this.root.add(sg.mesh(1.7))
  }
  // Seconds to the next downbeat, advanced locally between snapshots.
  left(s){return s.beat.time-Math.min(.12,this.actors?.age||0)}
  event(e,s,me){
    if(e.type==='judge'&&e.pid===me)this.feedback={n:e.beat??s.beat?.n,text:e.text}
  }
  height(p,a){
    const surface=this.pads[this.pad].position
    if(Math.hypot(a.x-surface.x,a.z-surface.z)>this.r+.1)return 0
    return Math.max(0,surface.y+.03)
  }
  // Step the support before placing feet. A second low-pass filter used to
  // leave everyone ankle-deep in the drum as it rose or dipped on impact.
  beforeActors(s,dt){
    const z=s.zones[0],b=s.beat
    if(!z||!b)return
    const x=mx(z.x),y=mz(z.y)
    if(b.n!==this.n||Math.hypot(this.pose[this.pad].x-x,this.pose[this.pad].z-y)>.3){
      this.pad=1-this.pad
      Object.assign(this.pose[this.pad],{x,z:y,y:-1,v:0})
      this.n=b.n;this.hit=false;this.skin=0;this.wave=1
      this.fx.burst('dust',x,.2,y,2.2)
    }
    const downbeat=!this.hit&&this.left(s)<=1e-6&&s.phase==='play'
    if(downbeat){
      this.hit=true;this.skin=1;this.wave=0;this.cheer=1
      this.stage.kick(.16);this.onBeat?.()
    }
    for(let i=0;i<this.pose.length;i++){
      const o=this.pose[i],live=i===this.pad,pad=this.pads[i]
      stepDrum(o,dt,live)
      pad.visible=live&&o.y>-.75
      const k=live?this.skin:0
      pad.position.set(o.x,o.y-k*.1,o.z)
      pad.scale.set(this.r,1-k*.12,this.r)
    }
    if(downbeat)this.cues.impact({x,z:y},this.r,{y:this.pads[this.pad].position.y+.07,life:.17})
  }
  update(s,p,dt,me){
    const z=s.zones[0],b=s.beat;if(!z||!b)return
    const x=mx(z.x),y=mz(z.y),u=s.phase==='play'?this.left(s):2,t=clock.value
    this.skin=Math.max(0,this.skin-dt*3.4);this.wave=Math.min(1,this.wave+dt*1.9)
    const top=Math.max(0,this.pads[this.pad].position.y)+.03,win=Math.abs(u)<=b.perfect?1:0,count=clamp(Math.floor((b.duration-u)/.5)+1,0,4),inside=Math.hypot(p.x-z.x,p.y-z.y)<=z.r
    this.actors.marks.put(0,x,y,this.r*1.25,{alpha:.78})
    this.face.at(x,y,this.r).v(u,win,count,b.note);this.face.mesh.position.y=top
    this.close.at(x,y,this.r,b.perfect).v(u,2.05,drumMask(s,this.feedback),b.note);this.close.mesh.position.y=top+.012
    this.hit&&this.wave<1?this.boom.at(x,y,this.r).v(this.wave,0,0,0):this.boom.hide();this.ray.at(x,y,this.r,inside?0:.22)
    // Flanking drums strike on every half second, louder on the downbeat.
    const half=((u%.5)+.5)%.5,thump=Math.pow(half/.5,3)*(u>1.5||u<0?1:.5);[-1,1].forEach((k,i)=>place(this.side,i,k*14.3,1.35,-10.6,{rx:Math.PI/2-.45,rz:-k*.2,s:[1+thump*.12,1-thump*.2,1+thump*.12]}));commit(this.side,2)
    let n=0;for(const q of s.players){const a=this.actors.pos(q.id),m=Math.min(q.id===me?3:this.stage.quality==='low'?0:1,Math.floor((q.streak||0)/2));if(!a||!m)continue;for(let i=0;i<m&&n<40;i++){const g=t*2.4+i/m*6.283;place(this.flames,n++,a.x+Math.cos(g)*.62,a.y+.12+Math.sin(t*9+i)*.05,a.z+Math.sin(g)*.62,{s:[.7,.75+.25*Math.sin(t*17+i*2),.7]})}}commit(this.flames,n)
  }
  targets(s){
    const z=s.zones[0],b=s.beat
    if(!z||!b||b.finished)return []
    const left=this.left(s)
    const marks=[{x:mx(z.x),z:mz(z.y),label:b.note===2?'右鼓':b.note===3?'双鼓':'左鼓',
      color:b.note===2?'#81caff':b.note===3?'#ffd24a':'#ff907a',big:true,
      progress:clamp(1-left/b.duration),hot:Math.abs(left)<=b.perfect}]
    const next=nextDrum(b)
    if(next)marks.push({x:mx(next.x),z:mz(next.y),label:'下拍',color:['','#ff907a','#81caff','#ffd24a'][next.note]})
    return marks
  }
}
