// Short, mono game effects. Layering happens once per timbre when it is
// first heard; a live shot only needs a buffer, gain and optional panner.
const {PI,sin,exp,min,max,abs,floor}=Math
const tau=2*PI

function clip(ctx,seconds,draw){
  const rate=min(ctx.sampleRate,32000),n=Math.ceil(seconds*rate)
  const b=ctx.createBuffer(1,n,rate),a=b.getChannelData(0)
  // A local repeatable noise source, independent of the simulation RNG.
  let seed=14251+n
  function grit(start,life,strength,lo,hi,rise=.0007){
    const p=floor(rate*start),end=min(n,p+Math.ceil(life*rate)),attack=1/(rate*rise)
    const down=exp(-5/max(1,(life-rise)*rate))
    const lp=1-exp(-tau*min(rate*.39,hi)/rate),hp=1-exp(-tau*lo/rate)
    let x=0,y=0,level=strength
    for(let i=p;i<end;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const r=seed/2147483648-1
      x+=(r-x)*lp;y+=(x-y)*hp
      const u=(i-p)*attack
      a[i]+=(x-y)*level*min(u,1)
      if(u>1)level*=down
    }
  }
  function tap(start,hz,life,strength,fall=0){
    const p=floor(rate*start),end=min(n,p+Math.ceil(life*rate))
    const step=tau*min(hz,rate*.37)/rate,decay=exp(-5.3/(life*rate)),drop=exp(-87/rate)
    let level=strength,angle=0
    for(let i=p;i<end;i++){
      angle+=step*(1+fall)
      a[i]+=sin(angle)*level*min(1,(i-p)/(rate*.0008))
      level*=decay;fall*=drop
    }
  }
  function steel(t,tone,power){
    grit(t,.03,power*1.2,870,6800,.00032)
    tap(t,tone,.065,power*.48,.23)
    tap(t+.001,tone*2.67,.071,power*.2,.022)
    tap(t+.002,tone*4.11,.045,power*.12)
  }
  function clack(t,tone,power){
    grit(t,.056,power*1.24,140,2400)
    tap(t,tone,.06,power*.72,.68)
    steel(t+.006,tone*3.47,power*.52)
  }
  draw({grit,tap,steel,clack})
  // A soft ceiling and short ramps keep level and DC steps under control.
  let dc=0
  const pass=1-exp(-tau*29/rate)
  for(let i=0;i<n;i++){
    dc+=pass*(a[i]-dc)
    const x=a[i]-dc
    a[i]=x/(1+.91*abs(x))*min(1,i/(rate*.0004),(n-1-i)/(rate*.006))
  }
  return b
}

// Body, short pressure transient, mechanical return and harbour reflection.
// The short, wide blast, a suppressed pop and an electrical crackle each
// have different envelopes, independent of the per-model playback pitch.
const reports={
  pistol:[.232,162,.099,.98,.039,.47,.078],
  large:[.362,99,.184,1.04,.071,.5,.099],
  smg:[.168,175,.081,.72,.034,.5,.056],
  rifle:[.282,125,.138,.93,.054,.44,.075],
  stamped:[.345,91,.177,1.03,.077,.55,.108],
  sniper:[.647,77,.278,1.12,.101,.36,.129],
  shotgun:[.463,71,.278,.73,.085,.4,.11],
  heavy:[.277,98,.129,.92,.042,.59,.073]
}
const pitch={
  glock:1.04,p2000:.97,p250:1.12,dual:.91,five:1.16,tec:.87,cz:1.09,deagle:.94,r8:1.11,usp:1.23,
  mac:.9,mp9:1.17,mp7:1.07,mp5:1.09,ump:.84,bizon:.97,p90:1.13,
  galil:1.12,famas:1.14,ak:.947,m4:1.025,m4s:.95,sg:.936,aug:1.076,
  scout:1.22,awp:.925,g3:1.09,scar:1.16,nova:.94,xm:1.15,mag7:1.08,sawed:.884,m249:.93,negev:1.09
}
export function timbre(w,e,local){
  if(e.kind==='blade'||w?.id==='knife')return (e.heavy?'chop':'swipe')+(local&&e.body?'-hit':'')
  if(w?.id==='zeus')return 'arc'
  if(w?.quiet)return 'quiet'
  if(w?.id==='r8'||w?.id==='deagle')return 'large'
  if(w?.id==='ak'||w?.id==='galil')return 'stamped'
  return w?.group||'rifle'
}
export const pitchOf=w=>pitch[w?.id]||1
export function report(ctx,name){
  if(name==='arc')return clip(ctx,.235,({grit,tap})=>{
    grit(0,.08,.92,1800,7100)
    tap(.002,156,.164,.67,2.4)
    for(let i=0;i<6;i++){
      grit(.017*i,.022,.8-i*.088,530,4500)
      tap(.017*i,957-55*i,.031,.26-i*.031,.89)
    }
  })
  if(name.startsWith('swipe')||name.startsWith('chop')){
    const heavy=name.startsWith('chop'),span=heavy?.238:.154
    return clip(ctx,span,({grit,tap})=>{
      grit(0,span,1.62,80,heavy?880:1580,span*.29)
      grit(.022,.087,.49,720,3400,.019)
      if(name.endsWith('-hit')){
        const t=heavy?.069:.045
        grit(t,.087,.98,130,1650)
        tap(t,heavy?114:175,.083,.72,.68)
      }
    })
  }
  if(name==='quiet')return clip(ctx,.187,({grit,tap,steel})=>{
    grit(0,.102,1.8,85,1470)
    grit(.002,.046,.68,630,2930)
    tap(0,141,.104,.72,1.7)
    steel(.032,611,.55)
    steel(.067,748,.31)
    grit(.064,.099,.42,165,1620)
  })
  const [life,hz,pulse,crack,returnAt,click,echo]=reports[name]
  return clip(ctx,life,({grit,tap,steel,clack})=>{
    const wide=name==='shotgun',long=name==='sniper'
    const short=name==='smg'||name==='pistol'
    grit(0,wide?.075:short?.03:.039,crack*1.4,1320,long?7100:5700,.00035)
    grit(.001,pulse,short?1.63:1.98,130,wide?1590:3180,.001)
    grit(.002,life,short?1:1.36,60,875,.004)
    tap(.001,hz,pulse,.92,1.57)
    tap(.002,hz*.63,pulse*1.27,.53,1.1)
    if(wide){
      grit(.011,.149,1.24,418,3810)
      grit(.024,.295,1.34,145,970)
      tap(.029,69,.21,.61,.79)
      grit(.162,.211,.79,95,1200,.009)
    }else if(long){
      grit(.019,.193,1.14,510,4550)
      grit(.151,.249,1.23,152,2600,.004)
      grit(.242,.365,.98,80,1750,.018)
      grit(.389,.205,.54,150,1620,.016)
    }else if(name==='heavy'){
      steel(.014,478,.61);steel(.073,665,.44);steel(.121,920,.21)
    }else if(name==='stamped'){
      clack(.031,161,.5);steel(.096,890,.42)
      tap(.019,138,.12,.39,.37)
    }else if(name==='large'){
      tap(.024,238,.145,.41,.31)
      steel(.101,721,.35);grit(.141,.19,.72,150,2350)
    }else if(name==='smg'){
      grit(.017,.037,.92,570,3700)
      steel(.053,794,.36)
    }else if(name==='pistol'){
      steel(.054,913,.47)
      tap(.059,1563,.089,.12,.007)
    }else{
      grit(.043,.06,.92,1650,3920)
      steel(.077,692,.34)
    }
    clack(returnAt,hz*2.15,click)
    grit(echo,life-echo,short?.58:.81,130,2140,.006)
    grit(echo*1.62,life-echo*1.62,short?.38:.57,110,1180,.014)
  })
}

// The hand sounds are brief inharmonic transients. No scheduled chains:
// if the action is interrupted there is no later sound waiting to fire.
const gestures={
  dry:[.094,({steel,clack})=>{steel(0,843,.68);clack(.012,237,.44)}],
  release:[.141,({steel,grit,tap})=>{steel(0,713,.69);grit(.016,.116,1.3,240,3160,.021);tap(.056,189,.069,.25,.54)}],
  seat:[.142,({clack,steel})=>{clack(0,177,1.27);steel(.032,796,.54)}],
  rack:[.168,({steel,grit,clack})=>{grit(0,.089,1.22,226,2970,.012);steel(.046,558,.62);clack(.085,226,1.11)}],
  shell:[.109,({steel,grit})=>{grit(0,.072,1.21,304,2240,.011);steel(.029,913,.79);steel(.057,532,.51)}],
  drum:[.211,({steel})=>{for(const t of [0,.026,.048,.079,.127])steel(t,604+t*1150,.57)}],
  pin:[.156,({steel,tap,grit})=>{grit(0,.051,.93,450,2870,.009);steel(.024,1112,.73);tap(.029,1763,.12,.22);steel(.067,1530,.3)}],
  throw:[.172,({grit,tap})=>{grit(0,.169,1.59,65,1640,.029);grit(.015,.081,.71,376,2540,.014);tap(.057,163,.076,.21,.41)}],
  ready:[.182,({grit,clack})=>{grit(0,.148,1.34,261,1900,.027);clack(.079,253,.87)}],
  switch:[.085,({steel})=>{steel(0,708,.71);steel(.019,549,.55)}],
  up:[.147,({grit,tap})=>{grit(0,.142,1.51,96,1230,.016);tap(.01,147,.084,.54,.65)}],
  land:[.228,({grit,tap})=>{grit(0,.17,1.97,70,1140);tap(.003,81,.161,.79,.82);grit(.038,.15,1.53,196,2148,.007);tap(.044,116,.101,.55,.53)}]
}
export function gesture(ctx,name){
  const [length,draw]=gestures[name]
  return clip(ctx,length,draw)
}

// A flash is a short, bright air slap without sustained ringing. The
// heavier blast rolls into a diffuse, low-passed reflection.
export function blast(ctx,kind){
  if(kind==='flash')return clip(ctx,.267,({grit,tap})=>{
    grit(0,.058,1.47,1100,5900)
    grit(.004,.165,1.77,280,2840)
    tap(.003,175,.143,.74,1.41)
    grit(.059,.196,.72,620,2660,.012)
  })
  return clip(ctx,.519,({grit,tap})=>{
    grit(0,.116,1.69,820,4630)
    grit(.001,.386,2.31,84,2010)
    tap(0,63,.337,1.19,1.72)
    tap(.026,96,.238,.51,.44)
    grit(.036,.47,1.83,48,706,.008)
    grit(.126,.318,1.15,94,1480,.015)
    grit(.243,.226,.67,130,1170,.021)
  })
}
