// Festive sound world for 《开席！》 and 《年味派对》. Every instrument is rendered
// once into a small buffer, then a step sequencer and the game only schedule those
// buffers, so phones never synthesise inside the audio graph. Same outer interface
// as Sound in industrial-audio.js, plus theme, urgent, sync and options on play.
import {LaughTrack} from './laugh.js'
const RATE=24000,TAU=Math.PI*2
const {sin,exp,min,max,pow,floor,random,abs}=Math
const noise=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)|0)/2147483648)
const SEMI=new Float32Array(129)
for(let i=0;i<129;i++)SEMI[i]=pow(2,(i-64)/12)
const semi=n=>n>=-64&&n<=64&&n===(n|0)?SEMI[n+64]:pow(2,n/12)

// --- Offline instruments. Each receives a pad to paint into. ---
function pad(seconds,seed=7){
  const d=new Float32Array(Math.ceil(seconds*RATE)),rng=noise(seed)
  const o={d,rng,
    // Swept sine with optional second partial and vibrato.
    tone(at,len,f0,f1,level,{curve=1,vib=0,rate=6,attack=.004,decay=4,shape=0}={}){
      const s=floor(at*RATE),n=min(d.length-s,floor(len*RATE));if(n<=0)return o
      const invN=1/n,invR=1/RATE,tauR=TAU*invR,invAtk=1/(attack*RATE),ratio=f1/f0,lin=curve===1,same=f0===f1
      const fStep=lin&&!same?pow(ratio,invN):1,decayStep=exp(-decay*invN),vibK=TAU*rate*invR,shapeK=1+shape*4
      let ph=0,f=f0,env=1
      for(let i=0;i<n;i++){
        if(!same)f=lin?(i?f*fStep:f0):f0*pow(ratio,pow(i*invN,curve))
        const freq=vib?f*(1+vib*sin(vibK*i)):f;ph+=tauR*freq
        const w=shape?Math.tanh(sin(ph)*shapeK)*.8:sin(ph)
        const atk=i*invAtk<1?i*invAtk:1,tail=n-i<90?(n-i)/90:1
        d[s+i]+=w*level*atk*env*tail;env*=decayStep
      }
      return o
    },
    // Filtered noise whose band slides from f0 to f1.
    hiss(at,len,f0,f1,level,{q=1.2,attack=.003,decay=4}={}){
      const s=floor(at*RATE),n=min(d.length-s,floor(len*RATE));if(n<=0)return o
      const damp=1/q,invN=1/n,invAtk=1/(attack*RATE),fStep=f0===f1?1:pow(f1/f0,invN),decayStep=exp(-decay*invN),piR=Math.PI/RATE,lim=.45*RATE
      let ic1=0,ic2=0,f=f0,env=1
      for(let i=0;i<n;i++){
        const g=Math.tan((f<lim?f:lim)*piR)
        const band=(ic1+g*(rng()-ic2))/(1+g*(g+damp)),lo=ic2+g*band;ic1=2*band-ic1;ic2=2*lo-ic2
        const atk=i*invAtk<1?i*invAtk:1,tail=n-i<90?(n-i)/90:1
        d[s+i]+=band*level*atk*env*tail;f*=fStep;env*=decayStep
      }
      return o
    },
    metal(at,len,base,ratios,level,{glide=1,decay=4.5}={}){
      ratios.forEach((r,i)=>o.tone(at,len*(1-.5*i/ratios.length),base*r,base*r*glide,level/(1+i*.55),{decay:decay+i*.6,curve:.45}))
      return o
    },
    // A sung vowel: buzzy pulse through three resonators. mouth is [f1,f2] pairs over time.
    sing(at,len,f0,f1,level,mouth,{growl=0,rate=5.5,vib=.012,decay=1.2,attack=.04,air=.05,scoop=0}={}){
      const s=floor(at*RATE),n=min(d.length-s,floor(len*RATE));if(n<=0)return o
      const invN=1/n,invR=1/RATE,invAtk=1/(attack*RATE),fStep=f0===f1?1:pow(f1/f0,invN),decayStep=exp(-decay*invN),scoopStep=exp(-24*invR)
      const vibK=TAU*rate*invR,tauR=TAU*invR,mLen=mouth.length-1,mMax=mLen-.001
      const r0=.978,r1=.985,r2=.985,r02=r0*r0,r12=r1*r1,r22=r2*r2,c2=2*r2*Math.cos(tauR*2900)
      let z0=0,z1=0,z2=0,z3=0,z4=0,z5=0,ph=0,f=f0,env=1,sc=scoop,c0=0,c1=0
      for(let i=0;i<n;i++){
        if((i&15)===0){
          const m=min(mMax,i*invN*mLen),mi=m|0,a=mouth[mi],b=mouth[mi+1]||a,k=m-mi
          c0=2*r0*Math.cos(tauR*(a[0]+(b[0]-a[0])*k));c1=2*r1*Math.cos(tauR*(a[1]+(b[1]-a[1])*k))
        }
        const t=i*invR,freq=f*(vib?1+vib*sin(vibK*i):1)*(scoop?1-sc:1);ph+=freq*invR;if(ph>=1)ph-=ph|0
        const src=(1-2*ph)*.6+(ph<.16?.7:0)+rng()*air
        const y0=src*(1-r0)+c0*z0-r02*z1;z1=z0;z0=y0
        const y1=src*(1-r1)+c1*z2-r12*z3;z3=z2;z2=y1
        const y2=src*(1-r2)+c2*z4-r22*z5;z5=z4;z4=y2
        const atk=i*invAtk<1?i*invAtk:1,tail=n-i<600?(n-i)/600:1
        const gr=growl?1-growl*.5*(1+sin(TAU*(27+9*sin(t*7))*t)):1
        d[s+i]+=(y0+y1+y2*.35)*level*atk*env*tail*gr
        f*=fStep;env*=decayStep;sc*=scoopStep
      }
      return o
    },
    // Karplus-Strong string, the plucked zither and the pipa.
    string(at,len,hz,level,{bright=.5,damp=.996}={}){
      const s=floor(at*RATE),n=min(d.length-s,floor(len*RATE)),size=max(2,RATE/hz-.5),N=floor(size),frac=size-N,line=new Float32Array(N+1);let lp=0
      for(let i=0;i<=N;i++){lp+=(rng()-lp)*(.25+bright*.7);line[i]=lp}
      for(let i=0,p=0;i<n;i++){
        const q=(p+1)%(N+1),r=(p+2)%(N+1),v=line[q]*(1-frac)+line[p]*frac
        d[s+i]+=v*level*min(1,(n-i)/400);line[p]=(v*.52+(line[q]*(1-frac)+line[r]*frac)*.48)*damp;p=q
      }
      return o
    },
    echo(...list){const src=d.slice();for(const [at,g] of list){const s=floor(at*RATE);for(let i=0;i+s<d.length;i++)d[i+s]+=src[i]*g}return o}
  }
  return o
}
const AH=[800,1250],OH=[480,850],EH=[560,1900],EE=[320,2300],OO=[340,700],CHEER=[AH,AH,EH]
const CYM=[1,1.34,1.79,2.13,2.61,3.17],GONG=[1,1.47,2.09,2.56,3.1]
function crowd(len,make,count=11,seed=31){
  const p=pad(len,seed)
  for(let i=0;i<count;i++)make(p,i,(p.rng()+1)/2)
  return p.echo([.031,.22],[.067,.14])
}
const RECIPE={
  // Percussion
  drum:()=>pad(.7).tone(0,.62,168,58,1,{curve:.35,decay:5}).hiss(0,.05,900,400,.7).tone(0,.09,330,180,.35),
  tap:()=>pad(.24).tone(0,.2,310,205,.75,{curve:.4,decay:6}).hiss(0,.06,2200,1400,.6),
  rim:()=>pad(.12).tone(0,.09,1180,1120,.7,{decay:7}).tone(0,.05,1960,1900,.35,{decay:7}).hiss(0,.012,3500,3000,.5),
  temple:()=>pad(.22).tone(0,.2,620,560,.8,{decay:6}).tone(0,.1,1270,1200,.28,{decay:7}),
  clap:()=>pad(.2,19).hiss(0,.02,1700,1500,.8).hiss(.012,.02,1800,1500,.8).hiss(.025,.15,1700,1100,.9,{decay:6}),
  cymbal:()=>pad(.9,11).hiss(0,.85,5200,4300,.55,{q:.7,decay:6}).metal(0,.7,910,CYM,.17,{glide:.985}),
  choke:()=>pad(.16,12).hiss(0,.14,5200,3900,.6,{q:.7,decay:7}).metal(0,.12,960,CYM,.16),
  // The big gong falls, the small one rises: the two jokes of the opera pit.
  gong:()=>pad(2.3,13).metal(0,2.2,196,GONG,.5,{glide:.82,decay:4}).hiss(0,.35,1500,600,.3,{decay:5}).metal(.004,.6,640,CYM,.07),
  bell:()=>pad(.8,14).metal(0,.75,690,GONG,.42,{glide:1.17,decay:5}).hiss(0,.03,3200,2600,.35),
  // Pitched samples, played at other notes by rate.
  pluck:()=>pad(1.5,21).string(0,1.5,440,.95,{bright:.72,damp:.995}).tone(0,.05,880,870,.12).echo([.043,.13],[.089,.08]),
  bass:()=>pad(.9,22).string(0,.9,110,.9,{bright:.2,damp:.993}).tone(0,.7,110,110,.6,{decay:4,shape:.5}),
  suona:()=>pad(1.5,23).sing(0,1.5,440,440,2.3,[[980,2100],[1150,2500],[1080,2350]],{vib:.011,rate:6.2,decay:.35,attack:.018,air:.03,scoop:.07}).tone(0,1.45,440,440,.14,{shape:1,vib:.011,rate:6.2,decay:.4}),
  sheng:()=>{const p=pad(2.6,24);for(const r of [1,1.5,2,3])p.tone(0,2.6,220*r,220*r,.2/r,{shape:.5,vib:.003,rate:4.6,decay:.5,attack:.35});return p},
  // Slapstick
  slam:()=>pad(.75,41).tone(0,.22,190,48,1,{curve:.4,decay:4}).hiss(0,.06,1500,700,1.1).hiss(.004,.13,500,260,.8).tone(.05,.6,150,330,.42,{vib:.3,rate:15,decay:4.4,shape:.3}),
  poke:()=>pad(.34,42).hiss(0,.05,2600,900,1).tone(0,.07,420,160,.6).tone(.05,.22,760,1240,.24,{vib:.05,rate:24}),
  bonk:()=>pad(.9,43).tone(0,.11,540,470,.9,{decay:6}).metal(.002,.6,760,CYM,.22,{glide:.97,decay:5}).tone(.12,.65,980,760,.13,{vib:.09,rate:9,decay:3}),
  dash:()=>pad(.36,44).hiss(0,.34,420,1900,.75,{attack:.06,decay:2.4}).tone(.015,.17,96,74,.34,{shape:1,vib:.22,rate:31,decay:2.2}),
  jump:()=>pad(.26,45).tone(0,.24,230,620,.62,{curve:.7,decay:3,shape:.15,vib:.06,rate:26}),
  land:()=>pad(.18,46).tone(0,.15,130,58,.75,{decay:5}).hiss(0,.08,700,300,.55),
  fire:()=>pad(.42,47).hiss(0,.4,1500,4200,.42,{attack:.02,decay:2.6}).tone(0,.34,820,2700,.3,{curve:.75,decay:2.4,vib:.03,rate:34}),
  pop:()=>pad(.12,48).hiss(0,.07,2400,900,1).tone(0,.05,520,170,.5),
  boom:()=>{const p=pad(1.15,49).tone(0,.5,125,34,1,{curve:.35,decay:4}).hiss(0,.6,800,160,1.2,{decay:5});for(let i=0;i<9;i++)p.hiss(.08+i*.075+p.rng()*.03,.035,3300,1700,.75-.05*i);return p.echo([.06,.2])},
  cannon:()=>pad(1.9,50).tone(0,.6,105,28,1.2,{curve:.3,decay:4}).hiss(0,.7,620,110,1.5,{decay:4.6}).tone(.16,1.65,1900,420,.24,{curve:1.3,vib:.02,rate:8,decay:1.6,attack:.2}),
  spill:()=>{const p=pad(1.05,51);for(let i=0;i<11;i++){const t=i*.055+abs(p.rng())*.05;p.tone(t,.11,1150-i*62+p.rng()*150,880-i*52,.34,{decay:6}).hiss(t,.018,2700,2000,.35)}return p.tone(0,.75,1250,230,.2,{curve:1.2,vib:.025,rate:11,decay:1.6})},
  freeze:()=>{const p=pad(1.1,52);[2093,2637,3136,3951,4699].forEach((f,i)=>p.tone(i*.045,.75,f,f*.995,.2,{decay:5}));for(let i=0;i<8;i++)p.hiss(.05+i*.06+p.rng()*.02,.016,5200,4100,.5);return p},
  roar:()=>pad(1.7,53).sing(0,1.65,78,58,4,[OO,OH,AH,AH,OH],{growl:.85,vib:.05,rate:7,decay:.7,attack:.12,air:.35}).sing(.02,1.6,117,86,2,[OO,AH,AH,OH],{growl:.6,vib:.06,decay:.9,attack:.16,air:.3}).hiss(.05,1.4,260,170,.5,{attack:.2,decay:1.6}),
  horn:()=>pad(1.35,54).tone(0,1.3,311,308,.3,{shape:1,attack:.05,decay:.8}).tone(0,1.3,370,366,.26,{shape:1,attack:.05,decay:.8}).tone(0,1.3,466,461,.18,{shape:1,attack:.05,decay:.8}).hiss(0,1.2,1900,1700,.12,{attack:.06,decay:1}),
  // People
  cheer:()=>crowd(1.5,(p,i,r)=>p.sing(i*.016+r*.09,.95+r*.4,190+i*34+r*40,240+i*36,.5,CHEER,{vib:.02,decay:1.5,air:.18})),
  aww:()=>crowd(1.3,(p,i,r)=>p.sing(r*.07,1.05,300+i*24,150+i*13,.55,[AH,OH,OO],{decay:1.1,air:.1}),9,33),
  gasp:()=>crowd(.75,(p,i,r)=>p.sing(r*.04,.4,230+i*40,340+i*50,.42,[OH,AH],{decay:2.4,air:.4}),9,35),
  laugh:()=>crowd(1.5,(p,i,r)=>{for(let k=0;k<6;k++)p.sing(r*.12+k*(.15+r*.03),.12,(250+i*46)*(1.12-k*.045),(215+i*40)*(1-k*.045),.8,[AH,AH],{decay:2.2,attack:.012,air:.25})},7,37),
  // Interface
  click:()=>pad(.09,61).tone(0,.07,1180,1000,.5,{decay:7}).hiss(0,.01,3300,2800,.4),
  back:()=>pad(.12,62).tone(0,.1,760,540,.5,{decay:6}),
  card:()=>pad(.6,63).hiss(0,.09,2600,4200,.5,{attack:.03}).string(.05,.55,587,.55,{bright:.8}).string(.11,.48,880,.5,{bright:.8}),
  join:()=>pad(.75,64).tone(0,.1,620,560,.5,{decay:6}).string(.06,.6,587,.55).string(.15,.6,740,.55).string(.24,.5,880,.6),
  count:()=>pad(.16,65).tone(0,.13,880,860,.6,{decay:6}).tone(0,.05,1760,1700,.25),
  alert:()=>pad(.8,66).metal(0,.75,740,GONG,.4,{glide:1.12}).metal(.13,.6,830,GONG,.34,{glide:1.12}),
  score:()=>pad(.55,67).metal(0,.5,1568,[1,2.01,3.9],.34,{decay:5}).metal(.06,.45,2093,[1,2.01,3.9],.3,{decay:5}),
  bank:()=>{const p=pad(1.05,68).metal(.02,.9,2093,[1,2.4,3.9],.34,{decay:5});for(let i=0;i<7;i++)p.tone(.05+i*.045,.12,1700+i*180,1650+i*180,.22,{decay:6});return p.tone(0,.09,170,80,.8)},
  win:()=>fanfare([[0,0,.16],[.16,0,.16],[.32,5,.3],[.64,4,.16],[.8,5,.16],[.96,9,.85]],1.9,71),
  lose:()=>fanfare([[0,5,.3],[.32,4,.3],[.64,3,.3],[.96,1.6,.95]],2,72,true),
  start:()=>pad(1.7,73).metal(0,1.6,220,GONG,.5,{glide:.88}).tone(0,.4,168,58,.9,{curve:.35}).hiss(0,.6,5200,4300,.4,{q:.7,decay:6}),
  roll:()=>{const p=pad(1.7,74);for(let i=0;i<26;i++)p.tone(i*.055,.13,250+p.rng()*14,180,.12+i*.017,{decay:5}).hiss(i*.055,.03,1900,1300,.1+i*.014);return p.metal(1.45,.25,900,CYM,.2)}
}
// Comedy suona: a proud entrance, or the sad slide after everything fell over.
function fanfare(notes,len,seed,sad){
  const p=pad(len,seed)
  for(const [at,n,l] of notes){
    const f=587*semi(n),end=sad&&l>.5?f*.72:f
    p.sing(at,l,f,end,1.9,[[980,2100],[1150,2500],[1080,2350]],{vib:sad?.03:.012,rate:6.4,decay:.4,attack:.015,air:.03,scoop:.07}).tone(at,l,f*.95,end,.13,{shape:1,curve:.15,decay:.5})
    if(!sad)p.tone(at,.2,190,70,.5,{curve:.4}).hiss(at,.1,5000,4200,.22,{q:.7})
  }
  return p.echo([.052,.16],[.11,.09])
}
const ALIAS={go:'start',hit:'slam',pickup:'pick',steal:'spill',shoot:'fire',rocket:'fire',inferno:'boom',burst:'boom',goal:'cheer',critical:'slam',shield:'bell',lightning:'boom',missiles:'fire',reload:'rim',ready:'card',clash:'cymbal',explode:'boom',firework:'boom',train:'horn',bus:'horn',ghost:'aww',drumroll:'roll',vote:'gong',serve:'bank',merge:'card'}
const COOL={pick:.03,slam:.09,poke:.05,pop:.05,fire:.06,boom:.12,jump:.07,land:.09,dash:.08,spill:.2,score:.07,bank:.2,bonk:.12,cheer:.9,aww:.9,gasp:.8,laugh:1.1,roar:.9,horn:1,freeze:.3,count:.3,alert:.3,win:1,lose:1,start:.6,gong:.4,roll:1.2,cannon:.5}
const LEVEL={slam:.62,poke:.4,bonk:.5,dash:.34,jump:.2,land:.26,fire:.24,pop:.22,boom:.6,cannon:.8,spill:.5,freeze:.42,roar:.8,horn:.42,cheer:.5,aww:.46,gasp:.4,laugh:.5,click:.3,back:.3,card:.42,join:.42,count:.36,alert:.42,score:.26,bank:.4,win:.62,lose:.58,start:.6,roll:.46,gong:.6,cymbal:.3,bell:.36,rim:.35,clap:.4,pick:.42,drum:.6,temple:.4,tap:.4}
const DUCK={slam:.72,boom:.6,cannon:.35,roar:.4,win:.25,lose:.3,start:.5,horn:.55,roll:.5,laugh:.65,cheer:.7,gong:.6}

// --- Score. Keyboard rows are octaves of the pentatonic 1 2 3 5 6:
// zxcvb low, 12356 middle, qwety high. - holds, . rests. One character is an eighth.
const NOTE={}
;['zxcvb','12356','qwety'].forEach((row,o)=>[...row].forEach((ch,i)=>NOTE[ch]=[i,o-1]))
const MAJOR=[0,2,4,7,9],MINOR=[0,3,5,7,10]
const HOOK='5-653-5-6-q-653-2-35231-2---2.355-653-5-6-q-w-q65-6535231---1...'
const ANSWER='..q-..w-..q-6-5-..5-..3-2-5-2---..q-..w-..e-w-q-..6-q-6-1---....'
// Drum lines are sixteenths over one or two bars. D drum, t tap, r rim, m temple block,
// c clap, h choked cymbal, C open cymbal, G gong, g small gong.
const THEMES={
  menu:{bpm:86,key:-3,scale:MAJOR,tune:HOOK,lead:'',bass:'z---v---b---v---x---v---x-v-x---',beat:['r...m...r..m....','r...m...r.r.m...'],heavy:['................'],mix:{pluck:.8,bass:.5,beat:.4,heavy:0,lead:0,pad:.6}},
  lobby:{bpm:104,key:0,scale:MAJOR,tune:'5.6.5.3.2.3.2...5.6.q.6.5.3.5...',lead:'',bass:'z.v.z.v.b.v.b.v.x.v.x.v.z.v.z...',beat:['m..rm..rm..rm.rr'],heavy:['D.......t.t.....'],mix:{pluck:.65,bass:.5,beat:.55,heavy:.3,lead:0,pad:0}},
  market:{bpm:112,key:0,scale:MAJOR,swing:.14,tune:HOOK,lead:ANSWER,bass:'z.v.z.v.b.v.b.v.x.v.x.v.x.v.v.x.z.v.z.v.b.v.x.v.z.v.x.v.z.v.z...',beat:['r.m.r.mmr.m.r.m.','r.m.r.mmr.mrm.rr'],heavy:['D...t..tD.D.t...','D...t..tD.D.t.hh'],mix:{pluck:.85,bass:.65,beat:.55,heavy:.6,lead:.34,pad:0}},
  dumpling:{bpm:120,key:-2,scale:MAJOR,tune:'5.556.5.3.335...6.66q.6.5---....5.556.5.3.23q...6.5.3.2.1---1...',lead:'5---6---5-3-5---6---q---5-------5---6---q---w---q-6-5-3-1-------',bass:'z.z.v.v.z.z.v.v.b.b.v.v.z.z.v.v.',beat:['t.ttt.ttt.ttt.t.','t.ttt.ttttttt.tt'],heavy:['D...D...D.D.D..h','D...D...D.D.D.CC','G...D...D.D.D..h'],mix:{pluck:.7,bass:.7,beat:.5,heavy:.85,lead:.32,pad:0}},
  rush:{bpm:152,key:2,scale:MAJOR,tune:'556535356q.653.5223523121.2.2.355565353566qwq6.565352312q.1.1...',lead:'',bass:'zvzvzvzvbvbvbvbvxvxvxvxvzvzvzvzv',beat:['rtttrtttrtttrttt','rtttrtttrtttrrtt'],heavy:['D..D..D.D..D..h.','D..D..D.D.D.D.hC'],mix:{pluck:.75,bass:.7,beat:.55,heavy:.75,lead:0,pad:0}},
  dance:{bpm:118,key:0,scale:MAJOR,tune:'q.q.6.5.6.6.5.3.5.5.3.2.3...5...q.q.6.5.6.6.q.w.e.w.q.6.q...q...',lead:'q-q-6-5-6---5-3-5-5-3-2-3---5---q-q-6-5-6---q-w-e-w-q-6-q-------',bass:'.z.z.z.z.b.b.b.b.x.x.x.x.v.v.v.v',beat:['..h...h...h...h.','..h...h...h.h.hh'],heavy:['D...D.c.D...D.c.','D...c...D...c.t.'],mix:{pluck:.55,bass:.85,beat:.5,heavy:.95,lead:.42,pad:0}},
  nian:{bpm:132,key:-5,scale:MINOR,tune:'z.z.3.z.2.z.1...z.z.3.5.3.2.1...z.z.6.z.5.z.3.5.2.3.2.1.z...z...',lead:'1-------3---2---1-------------..5-------6---5---3---2---1-------',bass:'z.zzz.zzz.zzz.zzx.xxx.xxz.zzz.zz',beat:['t..tt..tt..tt.t.'],heavy:['D..D..D.D..D..D.','G..D..D.D..D.DDD'],mix:{pluck:.6,bass:.9,beat:.55,heavy:1,lead:.36,pad:.3}},
  party:{bpm:126,key:2,scale:MAJOR,tune:HOOK,lead:ANSWER,bass:'z.v.z.v.b.v.b.v.x.v.x.v.x.v.v.x.',beat:['r.hmr.hmr.hmr.hm'],heavy:['D...c..tD.D.c...'],mix:{pluck:.8,bass:.7,beat:.5,heavy:.7,lead:.3,pad:0}},
  result:{bpm:108,key:0,scale:MAJOR,tune:HOOK,lead:HOOK,bass:'z.v.z.v.b.v.b.v.x.v.x.v.x.v.v.x.',beat:['r.m.r.m.r.m.r.mm'],heavy:['D...t.t.D.D.t.h.','G...t.t.D.D.t.CC'],mix:{pluck:.8,bass:.6,beat:.5,heavy:.62,lead:.3,pad:.35}}
}
const KIT={D:['drum',.8,'heavy'],t:['tap',.36,'beat'],r:['rim',.26,'beat'],m:['temple',.34,'beat'],c:['clap',.5,'heavy'],h:['choke',.26,'heavy'],C:['cymbal',.36,'heavy'],G:['gong',.5,'heavy'],g:['bell',.4,'heavy']}
// How loud each layer is in the sections of the dance. The dark tiptoes, the lights kill the band.
const PARTS={ready:{pluck:0,lead:0,heavy:.8},dance:{},dark:{pluck:.4,bass:.75,beat:.35,heavy:0,lead:0},lit:{pluck:0,bass:0,beat:0,heavy:0,lead:0},vote:{pluck:.25,lead:0,beat:1.5,heavy:1.15},tally:{pluck:0,bass:0,beat:0,heavy:0,lead:0},load:{pluck:0,bass:0,beat:0,heavy:0,lead:0},fly:{pluck:0,lead:0,heavy:0,beat:0},cheer:{lead:1.4,heavy:1.1}}
const SCENE={menu:.5,lobby:.5,play:.46,result:.52,silent:0}
const WARM=['click','back','pluck','drum','rim','temple','tap','bass','card','join','dash','jump','fire','slam','poke','pop','spill','score','land','count','choke','cymbal','clap','suona','gong','boom','bonk','alert','bank','start','cheer','laugh','win','lose','sheng','aww','gasp','roll','freeze','horn','roar','cannon','bell']

// Workers send normalized PCM, leaving the main thread only the short copy
// into an AudioBuffer. A sound requested before it is ready uses the same mix.
export function sampleData(name){
  const make=RECIPE[name];if(!make)return null
  const {d}=make();let peak=.001
  for(let i=0;i<d.length;i++)peak=max(peak,abs(d[i]))
  const k=.92/peak
  for(let i=0;i<d.length;i++)d[i]*=k
  return d
}
export class Sound{
  constructor(){
    this.laugh=new LaughTrack()
    this.ctx=null;this.mode='menu';this.act='';this.music=this.sfx=true;this.hot=false;this.section='';this.verse=1
    this.bank=Object.create(null);this.last=Object.create(null);this.voices=new Set();this.notes=0
    this._visibility=()=>{
      const c=this.ctx;if(!c||c.state==='closed')return
      if(document.hidden)c.suspend().catch(()=>{});else{c.resume().catch(()=>{});this.step=null}
    }
  }
  unlock(){
    if(this.ctx?.state==='closed')this.destroy()
    // iOS leaves the context "interrupted" after a call, so ask again on any gesture.
    if(this.ctx){if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{});return}
    const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC)return
    try{
      const c=this.ctx=new AC({latencyHint:'interactive'});c.resume().catch(()=>{})
      const master=this.master=c.createDynamicsCompressor()
      for(const [k,v] of Object.entries({threshold:-13,ratio:5,knee:10,attack:.004,release:.16}))master[k].value=v
      master.connect(c.destination)
      const gain=(to,v=0)=>{const g=c.createGain();g.gain.value=v;g.connect(to);return g}
      this.duck=gain(master,1);this.song=gain(this.duck);this.fx=gain(master,Number(this.sfx))
      this.layers=Object.fromEntries(['pluck','bass','beat','heavy','lead','pad'].map(k=>[k,gain(this.song)]))
      const first=c.createBufferSource();first.buffer=c.createBuffer(1,1,c.sampleRate);first.connect(master);first.start()
      globalThis.document?.addEventListener?.('visibilitychange',this._visibility)
      this._mix();this.clock=setInterval(()=>this._run(),70);this._warm([...WARM])
    }catch{this.destroy()}
  }
  _warm(list){
    const ctx=this.ctx
    if(globalThis.Worker)try{
      // The downloadable game carries its own copy of the worker.
      if(typeof SOUND_BANK_WORKER==='string')this.workerUrl=URL.createObjectURL(new Blob([SOUND_BANK_WORKER],{type:'text/javascript'}))
      const worker=this.worker=new Worker(this.workerUrl||'./js/kit/sound-worker.js',{type:'module'})
      worker.onmessage=({data})=>{
        if(this.worker!==worker)return
        if(!data){this._stopWarm();return}
        this._sample(data.name,data.pcm)
      }
      worker.onerror=()=>{
        if(this.worker!==worker)return
        this._stopWarm();this._warmIdle(list,ctx)
      }
      worker.postMessage(list)
      return
    }catch{this._stopWarm()}
    this._warmIdle(list,ctx)
  }
  _stopWarm(){
    this.worker?.terminate();this.worker=null
    if(this.workerUrl){URL.revokeObjectURL(this.workerUrl);this.workerUrl=null}
  }
  _warmIdle(list,ctx){
    const idle=globalThis.requestIdleCallback||(f=>setTimeout(f,60))
    const next=()=>{if(this.ctx!==ctx||!list.length)return;this._sample(list.shift());idle(next)}
    idle(next)
  }
  _sample(name,pcm){
    if(this.bank[name])return this.bank[name]
    if(!this.ctx)return null
    const d=pcm||sampleData(name);if(!d)return null
    const b=this.ctx.createBuffer(1,d.length,RATE)
    b.getChannelData(0).set(d)
    return this.bank[name]=b
  }
  get tune(){return THEMES[this.mode==='play'?this.act||'market':this.mode]||THEMES.menu}
  _mix(){
    const c=this.ctx;if(!c)return
    const {mix}=this.tune,on=this.music?SCENE[this.mode]??.5:0,t=c.currentTime
    this.songTarget=on;this.layerTarget=this.layerTarget||Object.create(null)
    this.song.gain.setTargetAtTime(on,t,on?.25:.04)
    for(const [k,g] of Object.entries(this.layers)){
      const v=(mix[k]||0)*(this.hot&&(k==='heavy'||k==='beat')?1.25:1)*(PARTS[this.section]?.[k]??1)
      this.layerTarget[k]=v;g.gain.setTargetAtTime(v,t,this.section==='lit'?.03:.15)
    }
  }
  setMusic(on){this.music=!!on;this._mix()}
  setSfx(on){this.sfx=!!on;if(!this.sfx)this.laugh.stop();if(this.ctx)this.fx.gain.setTargetAtTime(Number(this.sfx),this.ctx.currentTime,.01)}
  scene(name){if(this.mode===name)return;this.laugh.stop();this.mode=name;this.hot=false;if(name!=='play'){this.section='';this.verse=1}this.origin=null;this.step=null;this._mix()}
  // One voice for the local actor. Other guests and spectators stay silent.
  idleVoice(hero){
    if(!this.sfx||this.mode==='silent'||hero?.cast?.id!=='naiwa'||hero.idleMix<.9)return this.laugh.stop()
    hero.idleClock=this.laugh.play(this.ctx,this.fx,hero.idleTime,.54)
  }
  // Each act has its own arrangement. Unknown names keep the current one.
  theme(id){if(!THEMES[id]||this.act===id)return;this.act=id;this.origin=null;this.section='';this.verse=1;if(this.mode==='play')this.step=null;this._mix()}
  // The last fifteen seconds: up a tone, faster, with a rolling drum.
  urgent(on){if(this.hot===!!on)return;this.hot=!!on;this._mix()}
  // Sections of a danced act. The second verse is played a tone higher.
  part(name,verse=1){if(this.section===name&&this.verse===verse)return;this.section=name;this.verse=verse;this._mix()}
  // Lock the beat to the act clock. Late packets only ever make the estimate too
  // large, so trust a smaller one at once and drift upwards slowly.
  sync(t,bpm=0){
    const c=this.ctx;if(!c||!Number.isFinite(t))return
    if(this.bpm!==bpm){this.bpm=bpm;this.origin=null}
    const seen=c.currentTime-t-(c.outputLatency||0)
    if(this.origin==null||abs(seen-this.origin)>.35){this.origin=seen;this.step=null}
    else this.origin+=(seen-this.origin)*(seen<this.origin?.5:.01)
  }
  _run(){
    const c=this.ctx;if(!c||c.state!=='running'||!this.music||this.mode==='silent'||globalThis.document?.hidden||(this.songTarget!=null&&this.songTarget<=.001))return
    const s=this.tune,locked=this.origin!=null&&this.mode==='play',len=60/(locked&&this.bpm||s.bpm*(this.hot&&!locked?1.14:1))/4,now=c.currentTime
    if(this.step==null){this.step=locked?max(0,Math.ceil((now+.03-this.origin)/len)):0;this.when=now+.06}
    for(let guard=0;guard<32;guard++){
      const at=locked?this.origin+this.step*len:this.when
      if(at>now+.24)break
      if(at>now-.02)this._note(s,this.step,at+(s.swing&&this.step%2?len*s.swing:0),len)
      this.step++;this.when=at+len
    }
  }
  _note(s,i,at,len){
    const bar=floor(i/16),sub=i%16,lift=this.hot||this.verse>1?2:0,lt=this.layerTarget
    const b1=KIT[s.beat[bar%s.beat.length][sub]];if(b1)this._hit(b1[0],at,b1[1]*(sub%4?.8:1),1,b1[2])
    const b2=KIT[s.heavy[bar%s.heavy.length][sub]];if(b2)this._hit(b2[0],at,b2[1]*(sub%4?.8:1),1,b2[2])
    if(this.hot&&sub%2===0)this._hit('tap',at,.16+.02*sub,1.15,'heavy')
    if(sub%2)return
    const e=i/2,acc=sub%8?.86:1
    const playLine=(line,name,layer,base,level,oct)=>{
      if(lt&&lt[layer]<=.001)return
      const k=e%line.length,n=NOTE[line[k]];if(!n)return
      let hold=1;while(line[(k+hold)%line.length]==='-'&&hold<8)hold++
      this._hit(name,at,level*acc,semi(s.key+lift+s.scale[n[0]]+12*(n[1]+oct)-base),layer,name==='pluck'||name==='bass'?0:hold*len*2*.94)
    }
    playLine(s.tune,'pluck','pluck',7,.62,0)
    if(s.lead&&this.layers.lead.gain.value>.01)playLine(s.lead,'suona','lead',7,.5,0)
    playLine(s.bass,'bass','bass',7,.6,1)
    if(s.mix.pad&&i%32===0)this._hit('sheng',at,.3,semi(s.key-7+(bar%4===2?5:0)),'pad')
  }
  _hit(name,at,level,rate,layer,length=0){
    if(this.notes>30||level<=.001||(this.layerTarget&&this.layerTarget[layer]<=.001))return
    const b=this._sample(name);if(!b)return
    const c=this.ctx,src=c.createBufferSource(),g=c.createGain();src.buffer=b;src.playbackRate.value=rate
    g.gain.setValueAtTime(level,at)
    if(length&&length<b.duration/rate){g.gain.setValueAtTime(level,max(at,at+length-.05));g.gain.linearRampToValueAtTime(0,at+length)}
    src.connect(g);g.connect(this.layers[layer]);this.notes++
    src.onended=()=>{this.notes--;src.disconnect();g.disconnect()};src.start(at);if(length&&length<b.duration/rate)src.stop(at+length+.02)
  }
  // options: pan -1..1, far 0..1, step (pick only, climbs the scale), pitch, gain
  play(name,{pan=0,far=0,step=0,pitch=1,gain=1}={}){
    const c=this.ctx;name=ALIAS[name]||name
    if(!this.sfx||!c||c.state==='closed'||this.voices.size>=14||far>=1)return
    const sample=name==='pick'?'pluck':name
    if(!RECIPE[sample])return
    const now=c.currentTime,quiet=now-(this.last[name]??-9)
    if(quiet<(COOL[name]??.05))return
    this.last[name]=now
    const b=this._sample(sample);if(!b)return
    const src=c.createBufferSource(),g=c.createGain();src.buffer=b
    src.playbackRate.value=name==='pick'?semi(MAJOR[step%5]+12*floor(step/5)-2):pitch*(['win','lose','click','count'].includes(name)?1:.94+random()*.12)
    g.gain.value=(LEVEL[name]??.4)*gain*(1-far)*(1-far*.4);src.connect(g)
    let out=g
    if(pan&&c.createStereoPanner){out=c.createStereoPanner();out.pan.value=max(-.85,min(.85,pan));g.connect(out)}
    out.connect(this.fx);this.voices.add(src)
    src.onended=()=>{this.voices.delete(src);src.disconnect();g.disconnect();out.disconnect()}
    src.start(now)
    const dip=DUCK[name]
    if(dip&&far<.5){const d=this.duck.gain;d.cancelScheduledValues(now);d.setTargetAtTime(dip,now,.015);d.setTargetAtTime(1,now+min(1.3,b.duration*.55),.22)}
  }
  destroy(){
    this.laugh.stop()
    this._stopWarm()
    globalThis.document?.removeEventListener?.('visibilitychange',this._visibility)
    clearInterval(this.clock)
    if(this.ctx&&this.ctx.state!=='closed')this.ctx.close().catch(()=>{})
    this.ctx=this.fx=this.song=this.duck=this.layers=null;this.voices.clear();this.notes=0
    this.bank=Object.create(null);this.last=Object.create(null)
  }
}
export const SOUNDS=new Set([...Object.keys(RECIPE),...Object.keys(ALIAS),'pick'])
export const DANCE_BPM=THEMES.dance.bpm
export const SCORE={THEMES,NOTE,KIT,RECIPE}
