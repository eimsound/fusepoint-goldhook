// Synthesised voices for this act only: the beast, the battery and the crackers.
// Shared buttons, hits and music stay with the game's own sound system.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
export class NianSound{
  constructor(){this.next={};this.ear={x:0,z:0}}
  // Browsers only allow sound after a tap, which every player has made by now.
  get on(){
    let sfx=true;try{sfx=JSON.parse(localStorage.getItem('feast:prefs')||'{}').sfx!==false}catch{}
    if(!sfx)return null
    if(!this.ctx){
      const C=globalThis.AudioContext||globalThis.webkitAudioContext;if(!C)return null
      const c=this.ctx=new C(),n=c.sampleRate*2;this.buf=c.createBuffer(1,n,c.sampleRate);const d=this.buf.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1
      this.out=c.createDynamicsCompressor();this.out.threshold.value=-16;const g=c.createGain();g.gain.value=.55;this.out.connect(g).connect(c.destination)
      const wet=c.createConvolver(),len=c.sampleRate*1.5,ir=c.createBuffer(2,len,c.sampleRate);for(let k=0;k<2;k++){const a=ir.getChannelData(k);for(let i=0;i<len;i++)a[i]=(Math.random()*2-1)*Math.pow(1-i/len,3.2)}wet.buffer=ir;this.wet=c.createGain();this.wet.gain.value=.3;this.wet.connect(wet).connect(this.out)
    }
    if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{})
    return this.ctx.state==='running'?this.ctx:null
  }
  gain(at,vol,x,z,far=34){
    const c=this.ctx,g=c.createGain(),p=c.createStereoPanner(),d=x==null?0:Math.hypot(x-this.ear.x,z-this.ear.z);g.gain.value=0;p.pan.value=x==null?0:clamp((-(x-this.ear.x)*Math.sin(this.yaw||0)+(z-this.ear.z)*Math.cos(this.yaw||0))/16,-.8,.8)
    this.level=vol*clamp(1-d/far,.0,1)**1.4;g.connect(p);p.connect(this.out);p.connect(this.wet);void at;return g
  }
  env(g,t,attack,hold,release){const v=Math.max(.0001,this.level);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+attack);g.gain.setValueAtTime(v,t+attack+hold);g.gain.exponentialRampToValueAtTime(.0001,t+attack+hold+release)}
  noise(t,len,type,f0,f1,q,to){const s=this.ctx.createBufferSource(),f=this.ctx.createBiquadFilter();s.buffer=this.buf;s.loop=true;f.type=type;f.Q.value=q;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+len);s.connect(f).connect(to);s.start(t,Math.random());s.stop(t+len+.1);return s}
  tone(t,len,type,f0,f1,to){const o=this.ctx.createOscillator();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(16,f1),t+len);o.connect(to);o.start(t);o.stop(t+len+.1);return o}
  every(key,gap){const n=performance.now();if(n<(this.next[key]||0))return false;this.next[key]=n+gap;return true}
  play(kind,x,z){
    const c=this.on;if(!c)return
    const t=c.currentTime+.005,G=(v,far)=>this.gain(t,v,x,z,far)
    if(kind==='roar'||kind==='howl'){
      const L=kind==='howl'?1.5:.95,g=G(1.1,60);this.env(g,t,.06,L*.55,L*.5)
      // A growl is a low saw shaken by a fast rough wobble, shaped like an open mouth.
      const mouth=c.createBiquadFilter();mouth.type='bandpass';mouth.Q.value=1.1;mouth.frequency.setValueAtTime(260,t);mouth.frequency.linearRampToValueAtTime(kind==='howl'?1150:880,t+L*.3);mouth.frequency.linearRampToValueAtTime(240,t+L);const drive=c.createWaveShaper(),k=new Float32Array(257);for(let i=0;i<257;i++)k[i]=Math.tanh((i/128-1)*5);drive.curve=k;mouth.connect(drive).connect(g)
      for(const [f,d] of [[72,1],[108.5,1.02],[54,.98]]){const o=this.tone(t,L*1.05,'sawtooth',f*1.35,f*.72*d,mouth),lfo=c.createOscillator(),dep=c.createGain();lfo.frequency.value=27+Math.random()*9;dep.gain.value=f*.3;lfo.connect(dep).connect(o.frequency);lfo.start(t);lfo.stop(t+L+.2)}
      this.noise(t,L,'bandpass',500,1500,.7,mouth);const low=G(.7,60);this.env(low,t,.04,L*.4,L*.4);this.tone(t,L,'sine',64,34,low)
    }else if(kind==='inhale'){const g=G(.5);this.env(g,t,.3,.06,.08);this.noise(t,.45,'bandpass',300,1900,1.4,g)}
    else if(kind==='brace'){const g=G(.55);this.env(g,t,.02,.3,.15);this.noise(t,.5,'lowpass',500,160,5,g);this.tone(t,.5,'sawtooth',46,62,g)}
    else if(kind==='charge'){const g=G(.8);this.env(g,t,.03,.5,.2);this.noise(t,.7,'lowpass',240,110,3,g);for(let i=0;i<6;i++){const h=G(.6);this.env(h,t+i*.11,.004,.01,.09);this.tone(t+i*.11,.1,'sine',95,42,h)}}
    else if(kind==='spit'){const g=G(.6);this.env(g,t,.02,.1,.35);this.noise(t,.5,'bandpass',1400,260,.8,g)}
    else if(kind==='stomp'){if(!this.every('stomp',90))return;const g=G(.42,26);this.env(g,t,.004,.02,.15);this.tone(t,.18,'sine',82,36,g);this.noise(t,.1,'lowpass',420,120,1,g)}
    else if(kind==='pound'||kind==='crash'){const big=kind==='crash',g=G(big?1.5:1.05,60);this.env(g,t,.004,.08,big?1.2:.6);this.tone(t,big?1.1:.6,'sine',big?120:98,big?22:30,g);this.noise(t,big?1:.5,'lowpass',big?1800:1100,70,.8,g);if(big)this.gong(t,x,z)}
    else if(kind==='boom'||kind==='finale'){const big=kind==='finale',L=big?2.4:.9,g=G(big?1.6:1,60);this.env(g,t,.003,.06,L);this.noise(t,L,'lowpass',big?3600:2200,60,.6,g);this.tone(t,L*.6,'sine',95,24,g);if(big)for(let i=0;i<26;i++)this.pop(t+.4+Math.random()*2,x,z,.35)}
    else if(kind==='bloom'){if(!this.every('bloom',90))return;const g=G(.5,90);this.env(g,t+.12,.004,.02,.7);this.noise(t+.12,.7,'lowpass',900,90,.7,g);for(let i=0;i<7;i++)this.pop(t+.35+Math.random()*.6,x,z,.1)}
    else if(kind==='whistle'){const g=G(.2,60);this.env(g,t,.05,.45,.15);const o=this.tone(t,.65,'triangle',700,2600,g),l=c.createOscillator(),d=c.createGain();l.frequency.value=24;d.gain.value=60;l.connect(d).connect(o.frequency);l.start(t);l.stop(t+.7)}
    else if(kind==='fuse'){const g=G(.35,50);this.env(g,t,.05,1.2,.3);this.noise(t,1.6,'highpass',3600,6200,.8,g)}
    else if(kind==='smash'){const g=G(.75);this.env(g,t,.003,.03,.3);this.noise(t,.3,'bandpass',1300,340,.7,g);for(let i=0;i<4;i++){const h=G(.3);this.env(h,t+i*.05,.002,.01,.07);this.tone(t+i*.05,.08,'square',360+Math.random()*320,140,h)}}
    else if(kind==='butt'){const g=G(.9);this.env(g,t,.003,.02,.16);this.tone(t,.17,'sine',210,58,g);this.noise(t,.09,'lowpass',1600,300,1,g)}
    else if(kind==='sting'){if(!this.every('sting',60))return;const g=G(.24);this.env(g,t,.002,.008,.07);this.noise(t,.08,'bandpass',900,420,1.4,g)}
    else if(kind==='boing'){const g=G(.45);this.env(g,t,.01,.08,.3);const o=this.tone(t,.38,'triangle',170,560,g),l=c.createOscillator(),d=c.createGain();l.frequency.value=19;d.gain.value=70;l.connect(d).connect(o.frequency);l.start(t);l.stop(t+.45)}
    else if(kind==='toss'){const g=G(.6,60);this.env(g,t,.02,.35,.4);this.tone(t,.75,'triangle',220,1250,g);this.noise(t,.5,'bandpass',400,2400,1,g)}
    else if(kind==='yelp'){const g=G(.4);this.env(g,t,.01,.05,.16);const f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=1200;f.Q.value=2;f.connect(g);this.tone(t,.24,'sawtooth',520+Math.random()*260,240,f)}
    else if(kind==='ghost'){const g=G(.3);this.env(g,t,.12,.3,.5);const o=this.tone(t,.95,'sine',620,300,g),l=c.createOscillator(),d=c.createGain();l.frequency.value=6;d.gain.value=34;l.connect(d).connect(o.frequency);l.start(t);l.stop(t+1)}
    else if(kind==='flash'){const g=G(.24);this.env(g,t,.004,.02,.28);this.tone(t,.3,'sine',1700,2600,g)}
    else if(kind==='revive'||kind==='bless'){[523,659,784,1047].forEach((f,i)=>{const g=G(.26,60);this.env(g,t+i*.075,.008,.05,.45);this.tone(t+i*.075,.5,'triangle',f,f,g)})}
    else if(kind==='load'){if(!this.every('load',50))return;const g=G(.4);this.env(g,t,.002,.01,.1);this.tone(t,.12,'triangle',420+(this.step=((this.step||0)+1)%8)*62,700,g)}
    else if(kind==='stun'){for(let i=0;i<5;i++){const g=G(.14);this.env(g,t+i*.13,.01,.03,.1);this.tone(t+i*.13,.12,'sine',1500+i%2*420,1300,g)}}
    else if(kind==='drum'){const g=G(.5);this.env(g,t,.003,.02,.22);this.tone(t,.24,'sine',118,54,g);this.noise(t,.05,'lowpass',900,300,1,g)}
    else if(kind==='win'||kind==='lose')(kind==='win'?[392,523,659,784,1047]:[330,311,262,196]).forEach((f,i)=>{const g=G(.3);this.env(g,t+i*.14,.01,.1,.4);this.tone(t+i*.14,.5,'sawtooth',f,f,g)})
  }
  gong(t,x,z){for(const [f,v] of [[98,.5],[147,.32],[233,.24],[311,.18],[467,.12]]){const g=this.gain(t,v,x,z,60);this.env(g,t,.006,.05,2.2);this.tone(t,2.3,'sine',f*1.015,f,g)}}
  pop(t,x,z,v){const g=this.gain(t,v,x,z,30);this.env(g,t,.001,.004,.045);this.noise(t,.05,'highpass',1500,900,.6,g)}
  crackle(x,z){const c=this.on;if(c&&this.every('crackle',34))this.pop(c.currentTime+Math.random()*.02,x,z,.5)}
  dispose(){this.ctx?.close().catch(()=>{});this.ctx=null}
}
