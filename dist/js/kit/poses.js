// Named poses and dance moves. A pose is a function that writes joint targets into
// T; Hero blends towards them, so any two poses connect smoothly. `b` counts beats
// (hero.beat if an act sets it, otherwise two per second), `t` is seconds.
//
// Joint names: y height, lean/roll/twist whole body, tz/tx/ty torso (tz < 0 bends
// forward), nz/nx/ny neck, and for each side L and R: a_z swing forward, a_x lift
// sideways, a_y, e elbow, l_z leg forward, l_x leg sideways, k knee, f foot.
// Face: lid 0 open to 1 shut, brow height, tilt > 0 angry, mouth, eyes.
const PI=Math.PI,sin=Math.sin,cos=Math.cos,abs=Math.abs
const both=(T,k,l,r=l)=>{T[k+'L']=l;T[k+'R']=r}
// 0 to 1 and back once per beat, sharp on the beat like a clap.
const hit=b=>Math.pow(abs(cos(b*PI)),3)
const side=b=>sin(b*PI)
const step=b=>{const f=Math.floor(b),t=b-f,e=t<.35?t/.35:1;return (f%2?1-e:e)*2-1}

export const DANCES=['sway','clap','point','kick','squat','yangge','chicken','spin','wave','hips']
export const DANCE_NAMES={sway:'左右摇摆',clap:'拍手跺脚',point:'指点江山',kick:'小踢腿',squat:'深蹲蛙跳',yangge:'扭秧歌',chicken:'小鸡扑腾',spin:'原地转圈',wave:'招财挥手',hips:'疯狂扭胯'}
export const POSES={
  sway(T,b){const s=step(b);T.roll=s*.2;T.tx=s*-.34;T.nx=s*.3;both(T,'az',2.5);T.axL=-.35+s*.45;T.axR=.35+s*.45;both(T,'e',.35);T.lxL=.12;T.lxR=-.12;T.y=hit(b)*-.06;T.px=0;T.mouth='laugh';T.eyes='joy'},
  clap(T,b){const h=hit(b);both(T,'az',1.75+h*.1);T.axL=.75-h*1.02;T.axR=-.75+h*1.02;both(T,'e',.55);const f=Math.floor(b)%2;T[f?'lzL':'lzR']=.75*(1-h);T[f?'kL':'kR']=-1.1*(1-h);T.y=-.05*h;T.nz=-.1*h;T.mouth='smile';T.ty=(f?1:-1)*.12},
  point(T,b){const s=step(b/2),up=s>0;T.azR=up?2.55:.35;T.axR=up?.42:.25;T.eR=up?.05:.4;T.azL=.5;T.axL=.95;T.eL=1.75;T.tx=up?-.2:.16;T.ty=up?.3:-.3;T.nz=up?.32:-.15;T.nx=up?-.2:.1;T.lxL=.3;T.lxR=-.2;T.kR=up?0:-.4;T.lzR=up?0:.3;T.y=-.05*hit(b);T.mouth='smirk';T.brow=.6;T.lid=.35},
  kick(T,b){const f=Math.floor(b)%2,k=1-hit(b),s=f?'L':'R',o=f?'R':'L';T['lz'+s]=1.55*k;T['k'+s]=-.15;T['k'+o]=-.3*k;T['lz'+o]=.15*k;T.tz=.22*k;both(T,'az',.4,.4);T.axL=1.35;T.axR=-1.35;both(T,'e',.3);T.y=.09*k;T.nz=-.18*k;T.mouth='laugh'},
  squat(T,b){const d=.5+.5*cos(b*PI),j=Math.max(0,sin(b*PI-.9));T.y=-.2*d+.34*j;both(T,'lz',1.15*d);both(T,'k',-1.9*d);T.lxL=.5*d;T.lxR=-.5*d;T.tz=-.45*d;both(T,'az',1.45*d+2.7*j);both(T,'e',.3);T.nz=.35*d;T.mouth=j>.3?'laugh':'grit';T.bum=1+.5*d},
  yangge(T,b){const s=side(b),c=cos(b*PI);T.roll=s*.14;T.ty=s*.42;T.tx=-s*.2;T.nx=s*.24;T.ny=-s*.3;T.azL=1.5+s*1.05;T.azR=1.5-s*1.05;T.axL=.55+c*.3;T.axR=-.55+c*.3;both(T,'e',.75);T.lzL=s*.5;T.lzR=-s*.5;T.kL=-Math.max(0,s)*.8;T.kR=-Math.max(0,-s)*.8;T.y=abs(c)*.08;T.mouth='laugh';T.eyes='joy'},
  chicken(T,b){const f=abs(sin(b*PI*2)),h=hit(b*2);both(T,'az',.35);T.axL=.55+f*.75;T.axR=-.55-f*.75;both(T,'e',2.2);T.tz=-.42;T.nz=.42-h*.34;T.lxL=.2;T.lxR=-.2;both(T,'lz',.4);both(T,'k',-.75);T.y=-.08+f*.05;T.bum=1.3+.3*sin(b*PI*2);T.ty=sin(b*PI)*.2;T.mouth='gasp';T.lid=0;T.pupil=.8},
  spin(T,b){const f=b%2,e=f<1?0:(f-1)*(f-1)*(3-2*(f-1));T.turn=e*PI*2;both(T,'az',f<1?.6:1.5);const o=f<1?.3:1.35;T.axL=o;T.axR=-o;both(T,'e',f<1?1.3:.1);T.y=f<1?-.12*sin(f*PI):.12*sin((f-1)*PI);both(T,'k',f<1?-.6*sin(f*PI):0);both(T,'lz',f<1?.35*sin(f*PI):0);T.lxR=f>1?-.45:0;T.mouth='laugh';T.eyes='joy'},
  wave(T,b){const s=side(b*2);T.azR=2.3;T.axR=.35+s*.32;T.eR=1.5+s*.4;T.azL=.35;T.axL=.8;T.eL=1.6;T.nx=.16*side(b);T.roll=side(b)*.09;T.y=-.04*hit(b);T.mouth='smile';T.eyes='joy'},
  hips(T,b){const s=side(b*2),c=cos(b*PI*2);T.hx=s*.34;T.hy=c*.28;T.tx=-s*.36;T.nx=s*.1;both(T,'az',2.75);T.axL=-.5;T.axR=.5;both(T,'e',1.35);T.lxL=.22-s*.16;T.lxR=-.22-s*.16;T.y=-.06;both(T,'k',-.3);both(T,'lz',.18);T.bum=1.28;T.mouth='smirk';T.lid=.4;T.brow=.5},
  // ---- acting
  ride(T,b,t){both(T,'lz',1.42);both(T,'k',-.5+sin(t*9)*.12,-.5-sin(t*9)*.12);T.lxL=.42;T.lxR=-.42;T.y=-.02+abs(sin(t*11))*.02;T.tz=-.22;T.nz=.16;both(T,'az',1.05);T.axL=.18;T.axR=-.18;both(T,'e',.3);T.mouth='laugh';T.brow=.4;T.flat=1},
  push(T,b,t){const s=sin(t*8);T.lean=-.42;both(T,'az',1.95);T.axL=.12;T.axR=-.12;both(T,'e',.12);T.lzL=-.2+s*.6;T.lzR=-.2-s*.6;T.kL=-.4-s*.3;T.kR=-.4+s*.3;T.nz=.3;T.y=-.05;T.mouth='grit';T.tilt=.8;T.lid=.25},
  cheer(T,b,t){const j=abs(sin(b*PI*1.15));both(T,'az',2.75);T.axL=-.45+sin(t*13)*.2;T.axR=.45+cos(t*13)*.2;both(T,'e',.15+(1-j)*.5);T.y=j*.42;both(T,'k',-j*1.25);both(T,'lz',j*.35);T.lxL=.15+j*.2;T.lxR=-.15-j*.2;T.nz=.22;T.squash=(1-j)*-.1;T.mouth='laugh';T.eyes='joy'},
  frozen(T,b,t){const s=sin(t*46)*.02;T.tx=s;T.tz=-.12;T.nz=-.08;T.nx=s*2;both(T,'az',.95);T.axL=-.28;T.axR=.28;both(T,'e',1.65);T.lxL=-.06;T.lxR=.06;both(T,'k',-.25);both(T,'lz',.14);T.mouth='grit';T.brow=.6;T.tilt=-.8;T.pupil=.7;T.frost=1;T.stiff=1},
  ghost(T,b,t){T.y=.32+sin(t*2.3)*.11;T.lean=-.2+sin(t*1.7)*.07;T.roll=sin(t*1.3)*.1;both(T,'az',1.45+sin(t*2.1)*.12,1.45+cos(t*2.3)*.12);both(T,'e',.35);both(T,'h',-.9);both(T,'lz',-.45);both(T,'k',-.6);T.legs=.45;T.nz=.1;T.nx=sin(t*1.1)*.25;T.mouth='gasp';T.brow=.7;T.tilt=-.7;T.lid=.18;T.ghost=1},
  seat(T,b,t){T.y=-.02;both(T,'lz',1.5);both(T,'k',-1.45);T.lxL=.16;T.lxR=-.16;T.tz=-.05+sin(t*1.7)*.02;T.azR=1.25+Math.max(0,sin(t*2.6))*.75;T.axR=.16;T.eR=1.1+Math.max(0,sin(t*2.6))*.75;T.azL=.95;T.axL=.05;T.eL=.75;T.nz=-.1+Math.max(0,sin(t*2.6))*.12;T.mouth=sin(t*2.6)>.4?'laugh':sin(t*9)>0?'smile':'smirk';T.eyes=sin(t*2.6)>.7?'joy':'';T.flat=1},
  accuse(T,b,t){T.azR=1.62;T.axR=.02;T.eR=0;T.azL=.45;T.axL=.95;T.eL=1.7;T.tz=-.16;T.ty=.25;T.lzR=.3;T.lzL=-.3;T.y=-.04+sin(t*14)*.01;T.mouth='gasp';T.tilt=1;T.lid=.12;T.nz=.05},
  sneak(T,b,t){const s=sin(t*6);T.tz=-.5;T.nz=.45;T.ny=sin(t*1.7)*.75;both(T,'az',1.3+s*.2,1.3-s*.2);both(T,'e',1.35);both(T,'h',-.7);T.lzL=s*.75+.25;T.lzR=-s*.75+.25;T.kL=-.7-s*.4;T.kR=-.7+s*.4;T.y=-.08+abs(s)*.05;T.mouth='smirk';T.lid=.3;T.px=sin(t*1.7)*1.1;T.brow=.35},
  sad(T,b,t){T.tz=-.34;T.nz=-.38;both(T,'az',.12);T.axL=.05;T.axR=-.05;T.y=-.03+sin(t*5)*.008;both(T,'k',-.18);both(T,'lz',.08);T.mouth='wavy';T.tilt=-1;T.lid=.42;T.py=-.6},
  panic(T,b,t){both(T,'az',2.7);T.axL=-.2+sin(t*21)*.35;T.axR=.2+sin(t*23)*.35;both(T,'e',.5);T.nx=sin(t*15)*.16;T.lzL=sin(t*18)*.8;T.lzR=-sin(t*18)*.8;T.kL=T.kR=-.5;T.y=abs(sin(t*18))*.06;T.mouth='gasp';T.brow=1;T.tilt=-.6;T.pupil=.55},
  eat(T,b,t){const s=sin(t*15);T.tz=-.3;T.azL=1.35+s*.15;T.azR=1.35-s*.15;T.axL=-.2;T.axR=.2;both(T,'e',2.15);T.nz=-.12+s*.06;T.mouth=s>0?'laugh':'grit';T.eyes='joy';T.py=-.5},
  sleep(T,b,t){const s=sin(t*1.6);T.tz=-.2+s*.03;T.nz=-.3+s*.05;T.nx=.22;both(T,'az',.1);T.lid=1;T.mouth=s>0?'gasp':'smile';T.mouthSize=.55+s*.25;T.snot=1.3+s},
  flat(T,b,t){T.lean=-PI/2;T.y=-.46;T.axL=1.5;T.axR=-1.5;both(T,'e',.3);T.lxL=.4;T.lxR=-.4;T.nz=.55;T.eyes='spin';T.mouth='wavy';T.bum=1.35+.05*sin(t*5)},
  fly(T,b,t){T.lean=-1.25+sin(t*3)*.06;T.roll=sin(t*2.3)*.18;both(T,'az',2.9);T.axL=-.25;T.axR=.25;T.lxL=.16;T.lxR=-.16;both(T,'lz',-.15+sin(t*17)*.15,-.15-sin(t*17)*.15);T.nz=1;T.mouth='laugh';T.brow=.8;T.y=.1},
  hold(T){both(T,'az',1.5);T.axL=-.12;T.axR=.12;both(T,'e',.35);T.mouth='smile'},
  slam(T,b,t){slam(T,t)},
  tumble(T,b,t){flail(T,t,1)}
}
for(let i=0;i<8;i++)POSES['dance'+(i+1)]=POSES[DANCES[i]]
Object.assign(POSES,{celebrate:POSES.cheer,suitcase:POSES.ride,sit:POSES.seat,banquet:POSES.seat,lantern:POSES.ghost,down:POSES.flat,carry:POSES.hold})

// Bottom first, folded in half, limbs streaming behind, face full of purpose.
export function slam(T,t){
  T.tz=-.98;T.hz=.3;T.y=.12;T.nz=.86;both(T,'az',1.75+sin(t*40)*.12,1.75+cos(t*40)*.12);T.axL=.42;T.axR=-.42;both(T,'e',.12);both(T,'h',.3)
  T.lzL=1.35;T.lzR=1.12;T.lxL=.24;T.lxR=-.24;both(T,'k',-.12);both(T,'f',.35);T.bum=2.05;T.mouth='grit';T.tilt=1.2;T.lid=.3;T.brow=-.3;T.squash=.02;T.fast=34
}
export function flail(T,t,k=1){
  const n=(a,b)=>sin(t*a+b)*.65+sin(t*a*1.7+b*2.1)*.35
  T.azL=1.2+n(17,0)*1.9*k;T.azR=1.2+n(19,2)*1.9*k;T.axL=.95+n(13,1)*.7*k;T.axR=-.95+n(15,4)*.7*k;T.eL=.7+n(23,1)*.7;T.eR=.7+n(21,3)*.7
  T.lzL=.2+n(16,5)*1.25*k;T.lzR=.2+n(18,1)*1.25*k;T.lxL=.45+n(11,2)*.3;T.lxR=-.45+n(12,6)*.3;T.kL=-.8+n(20,2)*.6;T.kR=-.8+n(22,4)*.6;both(T,'h',n(25,1)*.8)
  T.tz=n(9,3)*.35*k;T.tx=n(8,1)*.3*k;T.nz=n(14,2)*.45*k;T.nx=n(12,5)*.45*k;T.mouth='gasp';T.mouthSize=1.15+n(20,0)*.2;T.pupil=.5;T.lid=0;T.brow=1.2;T.tilt=-.8;T.fast=30
}
// How each relative runs. s is the stride (-1 to 1), r how fast, 0 to 1.
export const RUNS=[
  (T,s,r,c)=>{both(T,'az',.1-.75*r);T.axL=.35+1.0*r;T.axR=-.35-1.0*r;both(T,'e',.05);T.roll=c*.16*r;T.mouth='laugh'},
  (T,s,r)=>{T.azL=.5+s*.75*r;T.azR=.5-s*.75*r;T.axL=.35+.3*r;T.axR=-.35-.3*r;both(T,'e',.3+1.45*r);T.hx=s*.26*r;T.tx=-s*.2*r},
  (T,s,r)=>{T.azL=s*1.05*r;T.azR=-s*1.05*r;T.axL=.3;T.axR=-.3;both(T,'e',.35+.4*r);T.roll=s*.1*r;T.nz=-.08*r;T.mouth='grit'},
  (T,s,r)=>{T.azL=.75*r+.1;T.axL=.32;T.eL=1.7*r;T.hL=-.6*r;T.azR=.2+.35*r-s*.25*r;T.axR=-.35-.75*r;T.eR=.8*r;T.hR=.9*r;T.hx=s*.3*r;T.nz=.16*r;T.mouth='smirk'},
  (T,s,r)=>{both(T,'az',-1.15*r-.05);T.axL=.18+.12*r;T.axR=-.18-.12*r;both(T,'e',.05);T.tz-=.32*r;T.nz=.34*r;T.mouth=r>.5?'grit':T.mouth},
  (T,s,r)=>{both(T,'az',-.62*r);T.axL=.15-.42*r;T.axR=-.15+.42*r;both(T,'e',-.25*r+.1);T.tz-=.16*r;T.nz=.24*r;T.stride=.72},
  (T,s,r)=>{T.azL=s*.35*r;T.azR=-s*.35*r;T.axL=.82+c0(s)*.1;T.axR=-.82-c0(s)*.1;both(T,'e',.12);T.roll=s*.24*r;T.stride=.66;T.mouth='laugh'},
  (T,s,r)=>{T.azL=1.1*r+s*1.15*r;T.azR=1.1*r-s*1.15*r;T.axL=.25;T.axR=-.25;both(T,'e',.25+1.1*r);T.ty=s*.24*r;T.nx=s*.14*r;T.mouth='laugh'},
  (T,s,r)=>{T.azL=.25+s*.7*r;T.azR=.25-s*.7*r;T.axL=.55;T.axR=-.55;both(T,'e',.9*r+.2);T.tz+=.3*r;T.nz=-.16*r;T.roll=s*.1*r;T.belly=1.05+.05*r},
  (T,s,r,c)=>{both(T,'az',.35);T.axL=.55+.55*r+c*.35*r;T.axR=-.55-.55*r-c*.35*r;both(T,'e',.35);T.roll=s*.12*r;T.nx=-s*.12*r;T.mouth='laugh'}
]
const c0=s=>Math.sqrt(Math.max(0,1-s*s))
// Small things people do when nobody is looking. k runs 0 → 1 → 0.
export const FIDGETS=[
  (T,k,t)=>{T.ny=sin(t*1.5)*.7*k;T.px=sin(t*1.5)*k},
  (T,k,t)=>{T.azR=T.azR*(1-k)-.95*k;T.axR=.1*k;T.eR=-.25*k+sin(t*17)*.2*k;T.ny=-.35*k;T.mouth='smirk';T.bum=1+.12*k+sin(t*17)*.05*k;T.eyes=k>.6?'joy':''},
  (T,k,t)=>{both(T,'az',1.05*k);T.axL=-.3*k+sin(t*19)*.08*k;T.axR=.3*k+sin(t*19)*.08*k;both(T,'e',1.55*k);T.tz=-.12*k;T.mouth=k>.5?'gasp':'smile';T.mouthSize=.6},
  (T,k)=>{both(T,'az',2.9*k);T.axL=-.35*k;T.axR=.35*k;both(T,'e',.5*k);T.tz=.18*k;T.nz=.28*k;T.lid=.95*k;T.mouth=k>.35?'gasp':'smile';T.squash=.07*k},
  (T,k,t)=>{T.azR=2.55*k;T.axR=.3*k;T.eR=(1.35+sin(t*11)*.35)*k;T.mouth='laugh';T.nx=-.14*k},
  (T,k,t)=>{T.hx=sin(t*6)*.26*k;T.tx=-sin(t*6)*.22*k;T.azL=.3*k;T.axL=.8*k;T.eL=1.7*k;T.azR=.3*k;T.axR=-.8*k;T.eR=1.7*k;T.bum=1+.2*k;T.mouth='smirk'}
]
