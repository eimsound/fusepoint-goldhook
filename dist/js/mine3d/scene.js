// The live match: reads rule state, stages it in the cave and acts out every
// catch, theft and explosion. It never writes to the state it is given.
import * as THREE from '../../vendor/three.js'
import {Stage} from '../kit/engine.js'
import {ORE,RAIL} from '../mine.js'
import {trace} from '../mine-field.js'
import {Sight} from './sight.js'
import {S,DIST,REST,wx,wy,clamp,mix,damp,smooth,frame,seat,clawSize,hookPoint} from './space.js'
import {detail} from './build.js'
import {Surfaces} from './surface.js'
import {Cave} from './cave.js'
import {Miner,WEIGHT} from './miner.js'
import {Ores} from './ores.js'
import {Ropes,CHAIN,CABLE,ARC} from './rope.js'
import {Fx,TINT} from './fx.js'
import {MOOD,moodFor} from './mood.js'
import {seam} from '../mine-field.js'
import {Watch} from './watch.js'
import {Labels} from './labels.js'
const {sin,cos,atan2,hypot,min,max,PI,abs}=Math
const GOLDROPE=new THREE.Color('#e9a83a'),ARCS=new THREE.Color('#8fc4ff'),FUSE=new THREE.Color('#c23a26'),HOT=new THREE.Color('#ff9a3a').multiplyScalar(2.2),GLOWME=new THREE.Color('#ffb14a'),PERK='giant'
const UI={vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  guide:`varying vec2 u;uniform float uLen,uOn,uTime,uWide;void main(){float y=(1.-u.y)*uLen,x=(u.x-.5)*uWide;float w=fwidth(x),d=abs(fract(y*2.3-uTime*.9)-.5);
    float a=smoothstep(.036+w,.036-w*.5,abs(x))*smoothstep(.3,.24,d)*smoothstep(.0,.5,y);vec2 p=vec2(x,uLen-.17-y);float r=length(p),c=smoothstep(w*1.6,0.,abs(r-.13)-.012)+smoothstep(w*1.4,0.,r-.035);
    a=max(a*mix(.95,.5,y/uLen),c);if(a*uOn<.01)discard;gl_FragColor=vec4(mix(vec3(1.,.72,.26),vec3(1.,.93,.7),c),a*uOn);
    #include <colorspace_fragment>
  }`,
  mark:`varying vec2 u;uniform float uOn;void main(){vec2 p=(u-.5)*2.;float a;vec3 k=vec3(1.,.76,.26);
    vec2 q=vec2(abs(p.x),p.y-.1);float w=fwidth(p.x)*1.5;a=smoothstep(w,-w,max(q.x*.82-(q.y+.5)*.62,q.y-.35));float e=smoothstep(w,-w,max(q.x*.82-(q.y+.5)*.62,q.y-.35)-.09);
    if(e<.01)discard;gl_FragColor=vec4(mix(vec3(.16,.07,.03),k*(1.1+.35*p.y),a),e);
    #include <colorspace_fragment>
  }`,
  bar:`varying vec2 u;uniform float uOn;void main(){vec2 p=abs(u-.5)*vec2(6.,1.);float d=length(max(p-vec2(2.62,.12),0.))-.32;if(d>0.)discard;float f=step(u.x,uOn);
    gl_FragColor=vec4(mix(vec3(.05,.035,.03),mix(vec3(1.,.5,.12),vec3(1.,.85,.35),u.y),f*step(d,-.09)),.96);
    #include <colorspace_fragment>
  }`}
export class MineScene{
  constructor(canvas,quality){
    const s=this.stage=new Stage(canvas,{quality,mood:MOOD,environment:false});s.sky.visible=false;this.quality=''
    const low=s.quality==='low',lite=s.quality!=='high';detail.k=lite?.62:.8;this.surfaces=new Surfaces(s.renderer,low);s.scene.environment=this.surfaces.env.texture;s.scene.environmentIntensity=lite?.85:.66
    this.cave=new Cave(s.scene,this.surfaces,{low,lite,lights:low?1:2});this.ores=new Ores(s.scene,this.surfaces);this.ropes=new Ropes(s.scene);this.fx=new Fx(s.scene,this.surfaces,low)
    this.flash=new THREE.PointLight('#ffb765',0,11,1.6);this.flash.visible=!low;s.scene.add(this.flash)
    this.miners=new Map();this.tracks=new Map();this.grips=new Map();this.ghosts=[];this.arcs=[];this.rockets=[];this.fuses=new Map();this.watch=new Watch();this.labels=new Labels(canvas)
    const ui=(shader,w,h)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.ShaderMaterial({vertexShader:UI.vertexShader,fragmentShader:shader,transparent:true,depthTest:false,depthWrite:false,uniforms:{uLen:{value:1},uOn:{value:1},uTime:this.surfaces.time,uWide:{value:.5}}}));m.renderOrder=9;m.frustumCulled=false;s.scene.add(m);return m}
    this.guide=ui(UI.guide,.5,1);this.mark=ui(UI.mark,.44,.44);this.bar=ui(UI.bar,1.1,.13);this.guide.geometry.translate(0,-.5,0)
    this.sight=new Sight(this.labels.root)
    this.reduced=globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches
    this.still=this.reduced;this.at=new Map();this.top=new THREE.Vector3()
    this.cam={x:0,y:0};this.v=new THREE.Vector3();this.w=new THREE.Vector3();this.seen=0;this.tune()
  }
  // Stage may step quality down mid-match. Follow it, and fit its shadow box to the cave.
  tune(){
    const s=this.stage;if(this.quality===s.quality)return
    const first=!this.quality,low=s.quality==='low';this.quality=s.quality;const c=s.sun.shadow;Object.assign(c.camera,{left:-17,right:17,top:11,bottom:-12,near:1,far:60});c.camera.updateProjectionMatrix();c.bias=-.0006;c.normalBias=.03;c.radius=2.2
    if(low&&!first&&!this.surfaces.low){this.surfaces.cheapen();this.cave.cheapen();this.fx.low=true;this.flash.visible=false}
  }
  // One hidden frame with everybody on stage, so no shader compiles mid-match.
  warm(state,id){this.crew(state,id);this.stage.render(.001)}
  show(on){this.stage.canvas.style.display=this.labels.root.style.display=on?'block':'none'}
  reset(){
    this.sample=null;this.at.clear()
    this.watch.reset();this.ores.clear();this.tracks.clear();this.grips.clear();this.fuses.clear();this.fx.clear();this.labels.clear();this.ghosts.length=this.arcs.length=this.rockets.length=0;this.focus=undefined;this.seen=0
  }
  // Follows a value that arrives in steps, without lagging behind fast hooks.
  track(key,x,y,dt,rate=45,jump=190){
    let a=this.tracks.get(key);if(!a||hypot(x-a.tx,y-a.ty)>jump){a={x,y,tx:x,ty:y,vx:0,vy:0,age:0};this.tracks.set(key,a)}
    a.age+=dt;a.tick=this.tick
    // A stationary snapshot cancels the previous velocity immediately.
    if(this.fresh||x!==a.tx||y!==a.ty){
      const e=max(a.age,.016);a.vx=(x-a.tx)/e;a.vy=(y-a.ty)/e
      a.age=0;a.tx=x;a.ty=y
    }
    const lead=min(a.age,.034)*clamp((.12-a.age)/.06),f=damp(rate,dt);a.x=mix(a.x,x+a.vx*lead,f);a.y=mix(a.y,y+a.vy*lead,f);return a
  }
  camera(state,me,dt){
    const s=this.stage;s.resize();const {w,h}=s,f=frame(w,h),hooks=me.hooks||[]
    const {scale,y:top}=f,width=w/scale
    const hx=hooks.reduce((n,o)=>n+o.x,0)/(hooks.length||1),target=hooks.length?clamp((me.x+hx)*.5,me.x-width*.35,me.x+width*.35):me.x,fit=x=>width>1200?600:clamp(x,width/2-14,1214-width/2),center=fit(target)
    // Narrow screens meet the whole crew first: a ride along the carts to your own.
    const far=state.phase==='intro'&&!this.still?[...this.at.values()].reduce((a,p)=>abs(p.x-me.x)>abs(a.x-me.x)?p:a,me):null,ride=far?smooth(.7,2.9,state.left??0):0
    this.focus=far?mix(center,fit(far.x),ride):this.focus===undefined?center:mix(this.focus,center,damp(9,dt));this.view={scale,top,w,h,width,portrait:f.portrait}
    const c=s.camera,H=h/scale*S;this.cam.x=wx(this.focus);this.cam.y=wy((h/2-top)/scale);c.fov=2*Math.atan(H/2/DIST)*180/PI;c.position.set(this.cam.x,this.cam.y,DIST);c.rotation.set(0,0,0);c.updateProjectionMatrix();s.focus.set(0,0,0)
    this.fat=clamp(.74/scale,1,1.35)
  }
  screen(x,y){const v=this.view;return [(x-this.focus)*v.scale+v.w/2,y*v.scale+v.top]}
  crew(state,meId){
    const seen=new Set();let lane=0
    for(const p of state.players){
      seen.add(p.id);let m=this.miners.get(p.id);if(m&&m.skin!==p.skin){m.dispose();m=null}
      if(!m){m=new Miner(this.surfaces,p.skin||0);m.skin=p.skin;m.name=p.name;this.miners.set(p.id,m);this.stage.scene.add(m.mesh)}
      m.lane=p.id===meId?.1:-.34-lane++*.135
    }
    for(const [id,m] of this.miners)if(!seen.has(id)){m.dispose();this.miners.delete(id)}
  }
  act(m,e,me){
    const own=e.pid===me.id,who=this.miners.get(e.pid),X=wx(e.x),Y=wy(e.y),k=e.o?.k,fx=this.fx;if(!who)return
    if(e.type==='cast'){if(e.main)who.recoil();return}
    if(e.type==='catch'){fx.catch(X,Y,k,own);const a=this.grips.get(e.hid);if(a)a.pluck=1;if(e.main)who.yank(clamp((e.x-(this.at.get(e.pid)?.x??e.x))/300,-1,1),WEIGHT[k]);if(own&&!this.still)this.stage.kick(.12+WEIGHT[k]*.18);if(e.stolen){who.play('gloat',1,1)}return}
    if(e.type==='bank'){this.ghosts.push({o:e.o,pid:e.pid,age:0,own,value:ORE[k].value});return}
    if(e.type==='empty'){if(e.main)who.play('empty',1.15);fx.dust(who.mesh.position.x,wy(RAIL)-.3,3,.28);return}
    if(e.type==='drop'){if(e.main||k){fx.boom(X,Y,own?1:.6,TINT[k||'dirt']);this.burst(X,Y,own?1:.5);who.play('boom',1);if(own&&!this.still)this.stage.kick(.5);this.cave.gust=max(this.cave.gust,own?1:.4)}return}
    if(e.type==='stolen'){
      const thief=this.miners.get(e.by),dir=(this.at.get(e.by)?.x??0)-(this.at.get(e.pid)?.x??0);who.play('robbed',1.7,Math.sign(dir)||1);thief?.play('gloat',1.35,-Math.sign(dir)||1);const mine=own||e.by===me.id;fx.steal(X,Y,mine);if(mine&&!this.still)this.stage.kick(.42)
      const names=[[e.by,'gold'],[e.pid,'sad']];if(mine)for(const [id,tone] of names){const q=this.at.get(id);if(q&&id!==me.id)this.labels.show(this.miners.get(id)?.name||'',q.x,-8,{tone,life:1.6,size:15,rise:6,follow:()=>this.at.get(id)?.x})}
    }
  }
  burst(x,y,power){this.flash.position.set(x,y,1.6);this.flashPower=max(this.flashPower||0,power*60)}
  event(e,me){
    const own=e.pid===me.id,X=wx(e.x),Y=wy(e.y),fx=this.fx,say=(tone,o)=>{if(own&&e.text)this.labels.show(e.text,e.x,e.y,{tone,...o})}
    switch(e.type){
      case 'score':if(own)this.labels.score(Number(e.text),this.at.get(me.id)?.x??e.x,RAIL-62);break
      case 'winch':say('gold',{size:19,rise:34,life:.6});if(own)fx.bank(X,Y,'gold',true,6);break
      case 'miss':say('sad',{size:15,rise:26,life:.48});break
      case 'critical':say('hot',{size:19,rise:30});this.stage.kick(own&&!this.still?.2:0);for(let i=0;i<(own?6:2);i++)fx.glint(X+(Math.random()-.5)*1.2,Y+(Math.random()-.5)*1.2,'#ffcf5a');break
      case 'steal':say('gold',{size:21,rise:26});break
      case 'hit':say('sad',{size:20,rise:26});if(e.text==='震爆')fx.boom(X,Y,own?.7:.4);break
      case 'shield':say('gold',{size:18,rise:24});if(own)fx.bank(X,Y,'gold',true,8);break
      case 'inferno':fx.boom(X,Y,own?1.5:.8);this.burst(X,Y,own?1:.5);if(own&&!this.still)this.stage.kick(.4);break
      case 'lightning':this.arcs.push({points:[[e.x,e.y],...(e.arcs||[])],age:0,own});this.burst(X,Y,.4);break
      case 'missiles':for(const k of [-1,0,1])this.rockets.push({x0:e.ex??e.x,y0:RAIL,x1:e.x,y1:e.y,k,age:-abs(k)*.04,own});break
    }
  }
  extras(state,me,dt,t){
    const {fx,ropes,cam}=this,a=this.v,b=this.w,live=new Set()
    for(const q of state.mine.trails||[]){
      live.add(q.id);this.fuses.set(q.id,q);const own=q.owner===me.id,f=clamp(1-q.time/.75),p0=seat(a,q.x,q.y,.3,cam),p1=seat(b,q.ex,q.ey,.3,cam)
      ropes.draw('t'+q.id,p0,p1,{kind:ARC,color:HOT,width:(own?.13:.07)*(.5+f),tension:1,dt});ropes.draw('f'+q.id,p0,p1,{kind:CABLE,color:FUSE,width:.05,tension:1,dt})
      const x=mix(p0.x,p1.x,f),y=mix(p0.y,p1.y,f);for(let i=0;i<3;i++)fx.scrape(x,y,i%2?1:-1);fx.glow(x,y,.7,HOT)
    }
    for(const [id,q] of this.fuses)if(!live.has(id)){this.fuses.delete(id);const n=max(2,Math.round(hypot(q.ex-q.x,q.ey-q.y)/75)),own=q.owner===me.id;for(let i=1;i<=n;i++)fx.boom(wx(mix(q.x,q.ex,i/n)),wy(mix(q.y,q.ey,i/n)),own?.8:.45);this.burst(wx(q.ex),wy(q.ey),1);if(own&&!this.still)this.stage.kick(.6);this.cave.gust=1}
    this.arcs=this.arcs.filter(q=>{q.age+=dt;if(q.age>.34)return false;for(let i=1;i<q.points.length;i++){ropes.draw(q,seat(a,...q.points[i-1],.7,cam),seat(b,...q.points[i],.7,cam),{kind:ARC,color:ARCS,width:q.own?.12:.06,tension:1,dt:0});fx.glow(b.x,b.y,q.own?.5:.3,ARCS,.6)}return true})
    this.rockets=this.rockets.filter(q=>{q.age+=dt;const f=q.age/.33;if(f<0)return true;if(f>=1){fx.boom(wx(q.x1),wy(q.y1),q.own?.42:.25);return false}
      const at=v=>[wx(mix(q.x0,q.x1,v)+sin(v*PI)*q.k*74),wy(mix(q.y0,q.y1,v))],[x,y]=at(f),[u,v]=at(f-.05);fx.glow(x,y,.55,HOT);for(let i=0;i<2;i++)fx.add({x:mix(x,u,Math.random()),y:mix(y,v,Math.random()),vx:(u-x)*9,vy:(v-y)*9,g:4,size:.03,rot:.4,life:.22,c:HOT});return true})
  }
  render(state,id,dt){
    const t=this.surfaces.time.value+=dt;this.tick=(this.tick||0)+1;this.tune()
    if(this.look!==state.stage){
      this.look=state.stage
      this.stage.setMood(moodFor(state.stage))
      this.cave.dress(seam(state))
    }
    this.fresh=this.sample!==state
    if(this.fresh){
      this.sample=state;this.at.clear()
      for(const p of state.players)this.at.set(p.id,{...p,hooks:(p.hooks||[]).map(h=>({...h,raw:h})),raw:p})
      this.crew(state,this.at.has(id)?id:state.players[0].id)
    }
    const me=this.at.get(id)||this.at.values().next().value
    for(const p of this.at.values()){
      p.x=this.track('c'+p.id,p.raw.x,RAIL,dt,34,300).x
      for(const h of p.hooks){
        const q=this.track('h'+h.id,h.raw.x,h.raw.y,dt,h.mode==='cast'?60:38)
        h.x=q.x;h.y=q.y
      }
    }
    this.camera(state,me,dt)
    if(this.fresh&&state.phase==='play')for(const e of this.watch.read(state.players))this.act(state,e,me)
    for(const e of state.events||[])if(e.id>this.seen){this.seen=e.id;this.event(e,me)}
    const {ores,ropes,fx,cam}=this,a=this.v,b=this.w;ores.begin();ropes.begin()
    for(const o of state.mine.ores){const q=o.k==='koi'?this.track('k'+o.id,o.x,o.y,dt,24):o;ores.item(o.k==='koi'?{...o,x:q.x,y:q.y}:o,t,dt,cam)
      if(o.k==='koi'&&Math.random()<dt*14)fx.puff(wx(q.x)-(o.dir||1)*.5,wy(q.y),'#8a7a6a',1)
      else if(o.k!=='rock'&&Math.random()<dt*.22)fx.glint(wx(o.x)+(Math.random()-.5)*o.r*S,wy(o.y)+Math.random()*o.r*S*.6,o.k==='ruby'?'#ff9aae':o.k==='crown'?'#dff0ff':'#fff0b8')}
    for(const p of this.at.values()){
      const m=this.miners.get(p.id),own=p===me,main=p.hooks.find(h=>h.ratio===1)||p.hooks[0],giant=p.augments?.includes(PERK),load=main?.cargo&&(p.hooks.find(h=>h.cargo)||main)
      seat(m.mesh.position,p.x,RAIL,m.lane,cam);m.mesh.scale.setScalar((giant?1.12:1)*(own?1.06:1));m.line??=m.color
      const hp=main&&hookPoint(p,main),len=main?hypot(hp.x-p.x,hp.y-RAIL):REST
      m.update(p,{hook:hp,mode:main?.mode,cargo:!!load,weight:load?WEIGHT[load.cargo.k]:0,length:len},dt,t,m.lane,fx)
      const top=m.b.sheave.getWorldPosition(this.top);top.z=.95
      const tone=own?GOLDROPE:m.line,line=(key,h)=>{
        let g=this.grips.get(key);const pt=h?hookPoint(p,h):{x:p.x+sin(p.angle)*REST,y:RAIL+cos(p.angle)*REST},side=h&&h.ratio!==1
        if(!g){const from=!h&&m.lastTip;g={x:from?from.x:pt.x,y:from?from.y:pt.y,gap:0,open:.2,free:from?0:1};this.grips.set(key,g)}g.tick=this.tick
        if(h){g.x=pt.x;g.y=pt.y}else{g.free=min(1,g.free+dt*6);const f=g.free>=1?1:damp(24,dt);g.x=mix(g.x,pt.x,f);g.y=mix(g.y,pt.y,f)}
        const dx=g.x-p.x,dy=g.y-RAIL,ang=atan2(dx,dy),r=h?.cargo?ORE[h.cargo.k].r:0,size=(h?clawSize(giant,r||28):giant?1.45:1)*(side?.74:1)*(r?1:min(this.fat,1.12)),load=r?WEIGHT[h.cargo.k]:0
        g.gap=mix(g.gap,r*.8,damp(22,dt));g.open=mix(g.open,r?clamp(r/46-.16*size,.1,.62):h?.mode==='cast'?.42:h?-.16:.12+sin(t*2+p.x)*.03,damp(24,dt))
        const jit=r?sin(t*41+p.x)*load*.7:0,cx=g.x-sin(ang)*g.gap+jit,cy=g.y-cos(ang)*g.gap;ores.claw(cx,cy,.42,ang,size*(own?1.06:.94),g.open,tone,cam,sin(t*3+p.x)*.18)
        seat(a,cx-sin(ang)*33*size,cy-cos(ang)*33*size,.42,cam)
        ropes.draw(key,top,a,{kind:own&&!side?CHAIN:CABLE,color:tone,width:(own?.082:.04)*(side?.7:1)*this.fat,tension:!h?.55:h.mode==='cast'?.12:r?.72+load*.28:.4,dt,t,pluck:g.pluck||0});g.pluck=0
        if(h)m.lastTip={x:g.x,y:g.y};else m.lastTip=null
        if(h?.cargo){const o=h.cargo;ores.item(o,t,dt,cam,{x:g.x,y:g.y,angle:ang,shake:.03+load*.05});if(Math.random()<dt*(6+load*16))fx.crumbs(wx(g.x),wy(g.y)-.2,1)}
      }
      if(p.hooks.length)for(const h of p.hooks)line('h'+h.id,h);else line('i'+p.id,null)
    }
    this.ghosts=this.ghosts.filter(q=>{const p=this.at.get(q.pid),m=this.miners.get(q.pid);if(!p||!m)return false;q.age+=dt;const f=clamp(q.age/.26),h=RAIL+6-sin(f*PI*.62)*78
      ores.item(q.o,t,dt,cam,{x:p.x+f*18,y:h,angle:f*3,shake:0,z:mix(.42,.75,f),scale:1-f*.55})
      if(f<1)return true;const rock=q.o.k==='rock';m.play(rock?'empty':'cheer',rock?.6:.75+min(.5,q.value/60));fx.bank(wx(p.x),wy(RAIL)+.95,q.o.k,q.own,q.value);if(q.own&&!rock&&!this.still)this.stage.kick(.1+q.value/200);return false})
    ores.finish(t,dt,cam);this.extras(state,me,dt,t);ropes.finish();this.interface(state,me,dt,t)
    for(const map of [this.tracks,this.grips])for(const [k,v] of map)if(v.tick!==this.tick)map.delete(k)
    this.flashPower=max(0,(this.flashPower||0)-dt*260);this.flash.intensity=this.flashPower;this.cave.update(t,dt);this.cave.uniforms.uPx.value=this.stage.renderer.getPixelRatio()*this.view.scale/S*DIST
    fx.update(dt);this.labels.update(dt,(x,y)=>this.screen(x,y),this.view);this.stage.render(dt)
  }
  interface(state,me,dt,t){
    const {guide,mark,bar,cam}=this,free=!me.hooks.length&&state.phase==='play'&&state.left>1e-6
    const hit=free?trace(state,me.raw):null,dx=sin(me.angle),dy=cos(me.angle),end=hit?.d||0,z=.5
    this.sight.draw(this,state,me,hit)
    guide.visible=free&&end>71;if(guide.visible){const from=REST+20;seat(guide.position,me.x+dx*from,RAIL+dy*from,z,cam);guide.rotation.z=me.angle;const k=(DIST-z)/DIST,l=(end-from)*S*k;guide.scale.set(this.fat,l,1);guide.material.uniforms.uLen.value=l/this.fat;guide.material.uniforms.uOn.value=me.fireCd>.08?.3:.92}
    const m=this.miners.get(me.id);seat(mark.position,me.x,RAIL-112-sin(t*5)*4,1.2,cam);mark.scale.setScalar(this.fat);bar.visible=me.fireCd>0&&free;if(bar.visible){seat(bar.position,me.x,RAIL+17,1.25,cam);bar.scale.setScalar(this.fat);bar.material.uniforms.uOn.value=clamp(1-me.fireCd/(me.fireMax||1))}
    this.fx.glow(m.mesh.position.x,m.mesh.position.y+.9,3.1,GLOWME,.24,.02,-1.4)
    mark.visible=state.phase==='intro'
    if(state.phase==='intro'||state.t<1.6)this.labels.names([...this.at.values()].filter(p=>state.phase==='intro'||abs(p.x-me.x)>82).map(p=>({id:p.id,name:p.name,x:p.x,own:p===me})),state.phase==='intro'?1:1-state.t/1.6)
    else this.labels.names(null)
  }
  dispose(){for(const m of this.miners.values())m.dispose();for(const o of [this.cave,this.ores,this.ropes,this.fx,this.labels])o.dispose();for(const m of [this.guide,this.mark,this.bar]){m.geometry.dispose();m.material.dispose()}this.surfaces.dispose();this.stage.dispose()}
}
