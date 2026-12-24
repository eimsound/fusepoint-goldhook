// Market noises, synthesised on the spot. Uses the game's own audio bus when the
// shell offers one, so mute and volume keep working.
export class MarketSound{
  constructor(view){this.view=view;this.ear={x:0,z:0};this.last={}}
  get ctx(){
    const c=this.view.sound?.ctx;if(c)return c.state==='running'?c:null
    if(!this.own){const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC)return null;try{this.own=new AC()}catch{return null}}
    if(this.own.state==='suspended')this.own.resume().catch(()=>{})
    return this.own.state==='running'?this.own:null
  }
  out(c,at){
    const g=c.createGain(),d=at?Math.hypot(at.x-this.ear.x,at.z-this.ear.z):0;g.gain.value=.9/(1+(d/9)**2)
    g.connect(this.view.sound?.ctx===c&&this.view.sound.fx||c.destination);setTimeout(()=>g.disconnect(),4000);return g
  }
  tone(c,to,f,t,dur,{type='sine',vol=.2,slide=1,attack=.006,filter}={}){
    const o=c.createOscillator(),g=c.createGain(),at=c.currentTime+t;o.type=type;o.frequency.setValueAtTime(f,at);if(slide!==1)o.frequency.exponentialRampToValueAtTime(Math.max(20,f*slide),at+dur)
    g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(vol,at+attack);g.gain.exponentialRampToValueAtTime(.0008,at+dur);o.connect(g)
    if(filter){const b=c.createBiquadFilter();b.type='bandpass';b.frequency.value=filter;b.Q.value=2.2;g.connect(b);b.connect(to)}else g.connect(to)
    o.start(at);o.stop(at+dur+.02)
  }
  hiss(c,to,t,dur,{freq=2000,q=.8,vol=.2,type='bandpass'}={}){
    if(!this.noise||this.noise.sampleRate!==c.sampleRate){this.noise=c.createBuffer(1,c.sampleRate,c.sampleRate);const d=this.noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
    const s=c.createBufferSource(),b=c.createBiquadFilter(),g=c.createGain(),at=c.currentTime+t;s.buffer=this.noise;s.loop=true;b.type=type;b.frequency.value=freq;b.Q.value=q
    g.gain.setValueAtTime(vol,at);g.gain.exponentialRampToValueAtTime(.0008,at+dur);s.connect(b);b.connect(g);g.connect(to);s.start(at,Math.random()*.5);s.stop(at+dur+.02)
  }
  play(name,at,n=0){
    const now=performance.now();if(now-(this.last[name]||0)<(name==='coin'?28:70)||this.view.sound?.sfx===false)return
    const c=this.ctx;if(!c)return;this.last[name]=now;const o=this.out(c,at),T=(...a)=>this.tone(c,o,...a),H=(...a)=>this.hiss(c,o,...a)
    if(name==='coin'){const f=523*2**([0,2,4,7,9,12,14,16,19,21,24][Math.min(10,n)]/12);T(f,0,.22,{type:'triangle',vol:.22});T(f*2.01,0,.12,{vol:.08})}
    // Rope under strain, one notch tighter each time, then the parcel pops free.
    else if(name==='tug')for(let i=0;i<4;i++){T(150*1.28**i,i*.13,.12,{type:'sawtooth',vol:.2+i*.04,slide:1.5,filter:700+i*260});H(i*.13,.05,{freq:1100+i*350,vol:.12,q:3})}
    else if(name==='snatch'){T(260,0,.13,{slide:3.4,vol:.34,type:'triangle'});H(0,.06,{freq:2400,vol:.24});T(1040,.09,.16,{vol:.14,type:'triangle'})}
    else if(name==='honk')for(const t of [0,.26]){const d=t?.55:.17;for(const f of [349,440,352])T(f,t,d,{type:'square',vol:.12,filter:900,attack:.012})}
    else if(name==='bell')for(let i=0;i<7;i++){T(1870,i*.055,.12,{vol:.09,type:'triangle'});T(2790,i*.055,.09,{vol:.05})}
    else if(name==='oink'){for(const t of [0,.16])T(230,t,.13,{type:'sawtooth',vol:.34,slide:.62,filter:760});T(620,.3,.24,{type:'sawtooth',vol:.2,slide:1.9,filter:1500});H(0,.1,{freq:700,vol:.1})}
    else if(name==='freeze'){for(let i=0;i<8;i++)T(1500+i*310,i*.035,.3,{vol:.05,type:'triangle'});H(0,.4,{freq:5200,vol:.09})}
    else if(name==='crack')H(0,.07,{freq:3400,vol:.32,q:2})
    else if(name==='shatter'){H(0,.28,{freq:4200,vol:.32});for(let i=0;i<9;i++)T(1900+Math.random()*3600,i*.028,.22,{vol:.06,type:'triangle'})}
    else if(name==='boing')T(150,0,.3,{slide:3.1,vol:.26,type:'triangle'})
    else if(name==='thud'){T(120,0,.2,{slide:.4,vol:.5});H(0,.09,{freq:900,vol:.3})}
    else if(name==='miss'){T(180,0,.08,{slide:.5,vol:.16,type:'triangle'});H(0,.05,{freq:700,vol:.12})}
    else if(name==='smash'){T(170,0,.14,{slide:.4,vol:.4});for(let i=0;i<4;i++)H(i*.045,.09,{freq:900+i*500,vol:.26,q:1.5})}
    else if(name==='pot')for(const t of [0,.17,.34])for(const f of [410,627,1013,1490])T(f*(1+t*.02),t,.32,{vol:.085,type:'triangle'})
    else if(name==='reward')[0,4,7,12,16].forEach((k,i)=>T(587*2**(k/12),i*.075,.34,{type:'triangle',vol:.19}))
    else if(name==='shine')for(let i=0;i<9;i++)T(1300*2**([0,4,7,12,7,12,16,19,24][i]/12),i*.06,.5,{vol:.07})
    else if(name==='sad')[0,-1,-2,-4].forEach((k,i)=>T(294*2**(k/12),i*.24,i===3?.8:.24,{type:'sawtooth',vol:.16,filter:620}))
    else if(name==='pick')T(660*2**(Math.min(12,n)*2/12),0,.13,{type:'triangle',vol:.2,slide:1.25})
    else if(name==='crackle')H(0,.018+Math.random()*.03,{freq:1200+Math.random()*2600,vol:.09,q:3})
    else if(name==='engine'){T(64+n*9,0,.17,{type:'sawtooth',vol:.17,slide:.8,filter:190});H(0,.05,{freq:320,vol:.06})}
  }
  dispose(){this.own?.close().catch(()=>{});this.own=null}
}
