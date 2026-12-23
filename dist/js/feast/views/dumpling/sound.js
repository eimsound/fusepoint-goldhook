// Kitchen percussion, all synthesised. The shared mixer has no gongs or suonas.
const GAP={recruit:.05,smack:.05,plop:.06,whomp:.09,thud:.12,splash:.09,clang:.15,ping:.09,pea:.07,stove:.1,general:.25,erupt:.5,chop:.2,douse:.15,sweep:.08,boing:.1,show:.5,ko:1,gold:.07,spit:.15,scald:.2}
export class Kitchen{
  constructor(view){this.view=view;this.last={}}
  open(){
    const Ctx=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Ctx||navigator.userActivation&&!navigator.userActivation.hasBeenActive)return null
    if(!this.ctx){
      const c=this.ctx=new Ctx(),lim=c.createDynamicsCompressor();this.out=c.createGain();this.out.gain.value=.34;this.out.connect(lim).connect(c.destination)
      const n=this.noise=c.createBuffer(1,c.sampleRate,c.sampleRate),d=n.getChannelData(0);let s=77;for(let i=0;i<d.length;i++){s=(Math.imul(s,1664525)+1013904223)|0;d[i]=s/2147483648}
    }
    if(this.ctx.state==='suspended')this.ctx.resume();return this.ctx
  }
  tone(f0,f1,at,life,gain,type='sine',attack=.004){
    const c=this.ctx,o=c.createOscillator(),g=c.createGain(),t=c.currentTime+at;o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+life)
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(gain*this.vol,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+life);o.connect(g).connect(this.out);o.start(t);o.stop(t+life+.02);return o
  }
  hiss(at,life,gain,freq,q=.8,to=freq,type='bandpass'){
    const c=this.ctx,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain(),t=c.currentTime+at;s.buffer=this.noise;s.loop=true;f.type=type;f.Q.value=q;f.frequency.setValueAtTime(freq,t);f.frequency.exponentialRampToValueAtTime(to,t+life)
    g.gain.setValueAtTime(gain*this.vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+life);s.connect(f).connect(g).connect(this.out);s.start(t,Math.random()*.5);s.stop(t+life+.02)
  }
  gong(at,f,life,gain){for(const [r,k] of [[1,1],[1.48,.6],[2.02,.55],[2.74,.35],[3.61,.25],[5.2,.13]])this.tone(f*r*1.03,f*r*.985,at,life*(1-.1*r),gain*k,'sine',.006);this.hiss(at,.18,gain*.8,2600,.6,900)}
  // A nasal reed with a small scoop, close enough to a village suona.
  suona(notes,at,gain){for(const [f,start,life] of notes){for(const [m,k,type] of [[1,1,'sawtooth'],[2,.35,'square'],[3.01,.18,'sawtooth']]){const o=this.tone(f*m*.94,f*m,at+start,life,gain*k,type,.02),l=this.ctx.createOscillator(),g=this.ctx.createGain();l.frequency.value=6.4;g.gain.value=f*m*.012;l.connect(g).connect(o.frequency);l.start(this.ctx.currentTime+at+start+.07);l.stop(this.ctx.currentTime+at+start+life)}}}
  play(name,distance=0,big=false){
    const now=performance.now()/1000;if(now-(this.last[name]||0)<(GAP[name]||.05)||distance>30)return
    if(this.view.sound?.sfx===false||!this.open())return
    this.last[name]=now;this.vol=1/(1+distance*distance*.012);const r=.92+Math.random()*.16
    switch(name){
      case 'recruit':this.tone(320*r,760*r,0,.12,.4,'sine');this.tone(760*r,1050*r,.05,.09,.2,'triangle');break
      case 'smack':this.hiss(0,.07,.7,1700,.7,500);this.tone(230*r,80,0,.13,.6);this.tone(300*r,900*r,.03,.24,.16,'triangle');break
      case 'plop':this.tone(420*r,110,0,.13,.5);this.hiss(0,.08,.3,700,.8,250);break
      case 'whomp':this.tone(150*r,42,0,.24,.75);this.hiss(0,.12,.4,420,.7,140);break
      case 'thud':this.tone(110,30,0,.5,1.2);this.hiss(0,.35,.8,260,.5,80);this.tone(66,28,.02,.7,.8,'triangle');break
      case 'splash':this.hiss(0,.42,.6,900,.6,2800);this.tone(500*r,150,0,.16,.35);this.tone(280*r,620*r,.1,.12,.2);break
      case 'clang':this.gong(0,410*r,.7,.3);this.tone(120,60,0,.12,.6);break
      case 'ping':this.tone(1340*r,1300*r,0,.22,.14);this.tone(2210*r,2170*r,0,.14,.08);break
      case 'pea':this.tone(900*r,420*r,0,.05,.13,'square');break
      case 'stove':this.hiss(0,.5,.4,500,.7,2200);[523,659,784].forEach((f,i)=>this.tone(f,f,.06+i*.07,.24,.22,'triangle'));break
      case 'douse':this.hiss(0,.6,.6,3600,.6,500);this.tone(420*r,95,.02,.4,.35,'triangle');break
      case 'sweep':this.hiss(0,.2,.5,700*r,.9,2600);break
      case 'general':this.gong(.0,big?118:150,big?2.2:1.2,big?.5:.24);if(big)this.suona([[587,.1,.16],[659,.26,.14],[880,.4,.5]],0,.13);break
      case 'erupt':this.tone(50,140,0,.9,.9,'sawtooth',.3);this.hiss(.1,1.5,.9,300,.5,3000);this.gong(.25,95,1.7,.4);break
      case 'chop':this.tone(95,26,0,.6,1.3);this.hiss(0,.2,1,1500,.5,200);this.tone(780,640,0,.14,.35,'triangle');break
      case 'boing':this.tone(170*r,520*r,0,.1,.35);this.tone(520*r,240*r,.1,.22,.28);break
      case 'show':this.gong(0,165,1.3,.32);this.suona([[784,0,.13],[880,.13,.13],[1175,.27,.42]],.05,.1);break
      case 'gold':this.tone(1568*r,1568*r,0,.3,.18,'triangle');this.tone(2093*r,2093*r,.03,.34,.14);break
      case 'spit':this.tone(210,620,0,.22,.35);this.hiss(0,.25,.25,1200,.8,2600);break
      case 'scald':this.hiss(0,.7,.55,4200,.6,1800);this.tone(700,1500,.02,.24,.3,'triangle');break
      case 'ko':this.gong(0,82,3,.7);this.hiss(.2,2,.8,220,.5,1600);this.suona([[587,.5,.18],[784,.68,.18],[880,.86,.18],[1175,1.06,.8]],0,.13);break
    }
  }
  dispose(){this.ctx?.close();this.ctx=null}
}
