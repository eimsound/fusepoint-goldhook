// Additional panels and mechanisms sit in the original artist's grip
// coordinates. The moving geometry is batched with the piece it rides on.
import {Forge,P,sides} from './forge.js'
import {decode} from '../kit/library.js'
import {GUNS} from '../fuse-arms.js'
import {blade,stun,canister,equipment} from './loadout.js'

const {sin,cos,PI,round,min}=Math
const finish={
  glock:P.ice,usp:P.steel,p2000:P.teal,p250:P.sand,dual:P.wood,five:P.blue,
  tec:P.ochre,cz:P.sage,deagle:P.brass,r8:P.bronze,mac:P.plum,mp9:P.sand,
  mp7:P.olive,mp5:P.steel,ump:P.ice,bizon:P.rust,p90:P.ochre,galil:P.sage,
  famas:P.blue,ak:P.wood,m4:P.ice,m4s:P.steel,sg:P.sand,aug:P.sage,
  scout:P.olive,awp:P.sage,g3:P.wood,scar:P.sand,nova:P.wood,xm:P.blue,
  mag7:P.plum,sawed:P.woodLight,m249:P.olive,negev:P.sand
}
function magazineGrip(m,id){
  // The original pistol mesh exposes only its baseplate at rest. A full
  // magazine, follower and witness marks are visible on extraction.
  const extended=['mp7','mac','mp9'].includes(id)
  const bottom=extended?-194:-115
  m.plate([-54,bottom+4,-17,bottom,14,7,-22,10],0,29,P.steel)
  m.box(-5,5,0,33,9,28,P.ink,2)
  m.barrel(-19,9,11,5,P.brass,0,10)
  m.barrel(9,16,11,5,P.copper,0,10,0,2)
  for(const s of sides){
    m.line(-15,-7,-39,-107,14.7*s,6,1,P.grey)
    for(let i=0;i<6;i++)m.dial(15*s,.8,-2-i*4,-12-i*16,2,P.black,0,8)
    m.box(-36,bottom+2,17*s,31,5,2.3,P.dark)
  }
}
function stockGrip(g,id,c){
  const pistol=GUNS[id].slot===2,wood=['r8','dual','sawed'].includes(id)
  const z=id==='five'||id==='dual'?23:22
  for(const s of sides){
    // Chequered panels follow the rake of the grip rather than forming
    // a rectangular overlay. No detail crosses the trigger guard.
    g.plate([-48,-96,-17,-100,6,-8,-23,-4],z*s,1.3,wood?P.woodDark:P.rubber)
    for(let i=0;i<7;i++){
      const x=-22-i*3.2,y=-13-i*12
      g.line(x,y,x+22,y-7,(z+1)*s,4,1,wood?P.wood:P.grip)
      g.line(x+1,y+2,x+22,y-5,(z+1.35)*s,.85,.6,wood?P.woodLight:P.steel)
    }
    g.screw(-15,-17,(z+1.6)*s,3.6,pistol?c:P.grey)
    g.screw(-32,-85,(z+1.6)*s,3.2,P.chrome)
    g.dial(22*s,3,1,3,5.2,P.dark,0,10)
    g.line(7,-22,32,-24,9*s,3.2,2,P.ink)
    g.line(26,13,32,-6,6*s,3.8,2,P.chrome)
  }
}
function cylinder(g,m,b){
  for(let i=0;i<8;i++){
    const a=PI*.25*(i+.5),y=39+34*cos(a),z=34*sin(a)
    m.barrel(-24,-21,y,10,P.black,0,10,z)
    m.barrel(-25,-23,y,8.6,P.brass,0,10,z)
    m.barrel(-25.5,-24.8,y,4,P.chrome,0,8,z)
    m.barrel(57,60,y,9,P.ink,6,10,z)
  }
  m.barrel(-28,62,39,14,P.chrome,0,12)
  m.barrel(-26,-23.6,39,47,P.grey,44,16)
  m.barrel(55,58,39,47,P.bronze,44,16)
  g.box(137,62,0,131,40,41,P.chrome,8)
  for(const s of sides){
    g.box(139,61,21*s,116,21,2,P.ink,6)
    for(let i=0;i<4;i++)g.box(104+i*23,61,22.3*s,12,11,1.1,P.bronze,3)
    b.screw(-53,42,20.5*s,6)
    g.line(-40,27,-14,22,24*s,7,5,P.silver)
  }
}
function pistol(id,g,m,b,model){
  const length=round(model.tip[0]*1000)-(id==='usp'?147:0),sight=round(model.sight*1000)
  const c=finish[id],heavy=id==='deagle',r8=id==='r8',z=heavy?27:21
  model.handle=[-.04,.053,-(z+1)*.001]
  if(r8)cylinder(g,m,b)
  else if(id!=='tec')magazineGrip(m,id)
  const upper=r8?g:b
  const roof=heavy?84:64
  if(!r8){
    // Open slide rails and a fixed barrel hood. The rectangular aperture
    // exposes a different surface when the slide travels backwards.
    g.barrel(-36,Math.min(length-12,122),51,10,P.grey,0,12)
    g.box(-28,31,0,62,6,32,P.dark,2)
    g.box(29,roof+1,0,36,5.8,22,P.chrome,1.6)
    g.box(27,roof+4.1,0,34,1,20,P.steel)
    b.box(-21,roof+.5,0,55,3,34,P.dark,1)
    b.box(68,roof+.5,0,42,3,34,c,1)
    const front=Math.max(80,length-32)
    for(const s of sides){
      b.box(27,roof+.8,14*s,43,4,7,P.ink,1)
      b.line(-43,roof-4,front,roof-4,(z-1.1)*s,2,2.8,P.chrome)
      const count={glock:6,usp:7,p2000:5,p250:4,five:4,dual:7,cz:5,tec:5,deagle:6}[id]
      const pitch=31/count
      for(let i=0;i<count;i++){
        const x=-53+i*pitch
        b.line(x,38,x+5,56,z*s,2,2,P.black)
        b.line(x+1.5,38,x+6.5,56,(z+.2)*s,.75,2,P.grey)
      }
      b.box(19,47,z*s,51,16,2,P.ink,3)
      b.box(29,48,(z+1)*s,24,9,1,P.chrome,2)
      b.box(22,48,(z+2)*s,4,9,1,P.brass)
      for(let i=0;i<3;i++)b.box(2+i*4,47,(z+1.4)*s,2,4+i*1.5,.85,c)
      g.box(2,26,21.7*s,40,6,3,P.rubber,2)
      g.box(-10,26,23.5*s,13,6,2,c,1)
      g.screw(30,21,21.5*s,3.5)
      if(id==='five'||id==='cz'||id==='p250'||id==='p2000'){
        for(let i=0;i<4;i++)b.line(length-61+i*7,39,length-56+i*7,55,z*s,3,2.6,i===0?c:P.dark)
      }else if(heavy){
        b.plate([70,69,87,62,154,62,165,70],27.6*s,1.6,P.black)
        b.line(87,65,147,65,28.5*s,2,.8,P.brass)
      }else if(id==='dual'){
        b.line(72,50,140,50,21*s,7,1.6,P.ink)
        b.line(79,51,134,51,22*s,1.8,.9,P.bronze)
      }else if(id==='glock')b.box(103,47,20.6*s,70,3,1.9,P.ice)
      else if(id==='usp')b.line(61,47,139,47,20.7*s,2,2,c)
    }
    // Back face of the slide stays visible in the first person view.
    b.box(-62,46,0,4,23,24,P.ink,1)
    b.barrel(-65,-63,47,6.4,P.chrome,3.9,10)
    b.barrel(-66,-64,47,3.7,P.rubber,0,8)
    for(let i=0;i<3;i++)b.box(-64.3,37+i*2,0,1,1,19,P.grey)
  }
  if(id==='tec'){
    for(let i=0;i<6;i++){
      const x=126+16*i
      for(const s of sides)g.dial(25.6*s,1.8,x,51,5.4,P.black,0,10)
      g.post(75,77,x,5,P.black,0,8)
    }
    for(const s of sides){
      for(let i=0;i<7;i++)m.dial(16.4*s,1.3,84+i*.5,-32-14*i,2.8,P.grey,0,8)
      m.line(103,-17,109,-131,16.7*s,9,1.8,P.steel)
      g.screw(90,8,23*s)
    }
  }
  if(id==='usp'){
    for(let i=0;i<6;i++)g.barrel(199+4*i,201+4*i,51,20,P.dark,18,14)
    g.barrel(293,304,51,19.6,P.steel,18,16)
    g.barrel(304,316,51,19.6,P.ink,7.3,16,0,17.7)
    g.barrel(315,317,51,12,P.chrome,8,16)
  }else{
    g.barrel(length-10,length+2,51,heavy||r8?17:13,P.dark,7.5,16)
    g.barrel(length+2,length+4.4,51,heavy||r8?13.5:11,P.silver,7.2,16)
    g.barrel(length-12,length+3,51,7.1,P.black,5.4,16)
  }
  if(!r8)g.barrel(length-16,length-8,32,6.8,P.chrome,0,12)
  for(const s of sides){
    upper.box(-43,sight-9,10*s,15,14,10,P.ink,2)
    upper.barrel(-51.5,-50,sight-6,2.5,id==='usp'?P.mint:P.bright,0,8,10*s)
  }
  upper.box(length-29,sight-8,0,13,12,7,P.rubber,2)
  upper.barrel(length-36,length-35,sight-4.5,2.4,P.amber,0,8)
}

function stock(id,g,c,short){
  const bull=['aug','p90','famas','mag7'].includes(id),wood=['ak','nova','g3'].includes(id)
  const rear=bull?-252:short?-191:-285
  if(id==='sawed'){
    g.plate([-80,12,-44,16,-54,70,-85,64],0,54,P.wood)
    for(const s of sides)g.dial(s*23,5,-72,12,14,P.bronze,8)
    return
  }
  if(['mac','mp7','mp9'].includes(id)){
    const back=id==='mac'?-108:-140
    for(const y of [27,59]){
      g.barrel(back,-40,y,8,P.chrome,0,8)
      g.barrel(-88,-70,y,9,P.ink,0,8)
    }
    g.box(back-4,30,0,18,86,41,P.grip,7)
    for(const s of sides)g.screw(back-2,41,21*s,4.5,c)
    return
  }
  // Layered butt pad, inset leather tabs and sling eye.
  g.box(rear-9,4,0,12,118,59,P.rubber,5)
  for(let i=0;i<9;i++)g.box(rear-15,-44+i*12,0,3.4,6,51,P.grip,1)
  for(const s of sides){
    g.screw(rear+3,42,29.8*s,4.8,P.chrome)
    g.screw(rear+3,-34,29.8*s,4.8,P.chrome)
    g.dial(30*s,5,rear+15,-28,8,P.grey,4.4)
  }
  if(wood){
    for(const s of sides){
      g.plate([rear+22,-44,rear+61,-32,-57,24,-46,56,rear+22,61],27.4*s,2,P.wood)
      g.plate([rear+29,-33,rear+70,-22,-69,27,-60,47,rear+29,52],28.7*s,1.1,P.woodLight)
      for(let i=0;i<4;i++)g.line(rear+40,-18+i*18,-84+i*4,23+i*7,29.5*s,1.9,.75,i%2?P.woodDark:P.wood)
      g.screw(rear+36,5,30*s,5.3,P.bronze)
    }
    g.box(-61,41,0,18,45,61,P.ink,4)
  }else if(bull){
    const z=id==='p90'?34.6:29.6
    for(const s of sides){
      g.box(-156,52,z*s,155,47,2.6,P.grip,12)
      g.line(-220,37,-114,37,(z+1.6)*s,3,1,c)
      for(let i=0;i<5;i++)g.line(-209+i*15,45,-198+i*15,66,(z+2)*s,5,1.7,P.dark)
      g.screw(-85,52,(z+2.2)*s,5.2)
      g.screw(-216,54,(z+2.2)*s,5.2)
    }
  }else if(['bizon','mp5','ump','scout'].includes(id)){
    g.box(rear+33,51,0,66,23,44,P.grip,9)
    g.box(-60,33,0,27,60,48,c,5)
    for(const s of sides){
      g.screw(-60,48,25*s)
      g.line(rear+22,11,-76,11,21.8*s,5,2,P.ink)
    }
  }else{
    const raised=['scar','awp'].includes(id)
    g.box(-198,raised?77:65,0,149,25,64,P.rubber,8)
    for(const s of sides){
      g.box(-211,raised?75:57,32*s,94,14,2.1,c,4)
      g.screw(-247,raised?75:57,33.5*s)
      g.screw(-169,raised?75:57,33.5*s)
      g.line(-221,-11,-93,36,28*s,8,3,P.dark)
      g.line(-222,-16,-96,30,28.1*s,2,3,P.grey)
      if(!raised){
        g.screw(-234,3,29*s,7.2)
        for(let i=0;i<5;i++)g.line(-206+i*13,10+i*4,-200+i*13,24+i*4,27.8*s,4,2,P.ink)
      }
    }
    g.box(-81,45,0,17,51,57,P.rubber,4)
  }
}

function sights(id,g,w,c,y,cap){
  if(w.zoom){
    const x=w.group==='sniper'?90:72,end=x-164,glass=id==='awp'||id==='aug'?P.glass:P.indigo
    // Distinct ocular coating, recessed lens, focus ribs and turret ticks.
    // Scope mode takes over the whole screen before the lens reaches it.
    g.barrel(end-11,end+16,y,37.5,P.rubber,28,24)
    g.barrel(end-14,end-10,y,36,P.chrome,30,24)
    g.barrel(end-8,end-7,y,29.8,glass,0,24)
    g.barrel(end-8.7,end-8,y,28,glass,26.6,24)
    g.barrel(end-9,end-8.7,y+11,8,P.glint,0,16,-12)
    g.barrel(end-9.3,end-9,y+16,3,P.silver,0,10,0)
    g.barrel(end-8.5,end-8,y-13,4.5,P.blue,0,12,13)
    for(const p of [x-122,x+111]){
      g.barrel(p-14,p+14,y,37.6,P.grip,0,20)
      for(let i=0;i<18;i++){
        const a=i*PI/9
        g.barrel(p-10,p+10,y+37.2*cos(a),2.4,i===0?c:P.dark,0,6,37.2*sin(a))
      }
      g.barrel(p+13,p+16,y,38,P.chrome,0,16)
    }
    g.barrel(x+166,x+178,y,37.1,P.dark,28,24)
    g.barrel(x+177,x+180,y,37.6,c,30,24)
    g.barrel(x+177,x+178,y,29,glass,0,24)
    g.post(y+29,y+34,x,21,P.ink,0,16)
    g.post(y+40,y+43,x,21,P.chrome,0,16)
    for(let i=0;i<12;i++){
      const t=i*PI/6
      g.post(y+43,y+43.7,x+16*cos(t),i%3?1.25:2.2,i?P.ink:P.amber,0,6,16*sin(t))
    }
    for(const s of sides){
      g.dial(32*s,13,x,y,18,P.grip,0,16)
      g.dial(39*s,3,x,y,15,c,0,16)
      g.screw(x,y,41*s,10)
      for(const j of [-54,54]){
        g.box(x+j,107,22*s,30,13,6,P.dark,3)
        g.screw(x+j,108,25.2*s,4.3)
      }
    }
  }else if(y===108){
    // Twin rear leaves leave the sight line open down to the front bead.
    for(const s of sides){
      g.box(35,97,9*s,20,16,7,P.dark,3)
      g.barrel(24,25,102,2.1,P.bright,0,8,9*s)
    }
    const x=id==='ak'?596:cap-18
    g.barrel(x-6,x+8,98,13,P.dark,10.4,14)
    g.barrel(x-7,x-6,102,2.4,P.amber,0,8)
  }else{
    g.barrel(37,46,y,26,P.grip,20,20)
    g.barrel(36,39,y,25,P.chrome,22,20)
    g.barrel(69,77,y,25.5,P.ink,20,20)
    g.barrel(75,77,y,24.5,c,22,20)
    for(const s of sides){
      g.dial(25*s,11,56,y-4,8,P.rubber,0,12)
      g.screw(56,y-4,31*s,5.7,c)
      g.box(56,y-27,19.8*s,27,16,5,P.dark,3)
      g.screw(56,y-27,22.5*s,4)
    }
    g.post(y+22,y+28,57,8,P.grip,0,12)
    g.post(y+28,y+29,57,7.5,P.chrome,0,12)
  }
}

function ammo(id,w,m,x,c){
  if(w.tube){
    const tip={nova:714,xm:640,sawed:394}[id]
    m.barrel(tip-29,tip,10,15.6,P.grip,0,14)
    m.barrel(tip-5,tip+2,10,14,P.chrome,0,14)
    for(let i=0;i<3;i++)m.barrel(tip-27+i*6,tip-24+i*6,10,16.4,P.ink,0,12)
    return
  }
  if(id==='r8')return
  if(['mac','mp7','mp9'].includes(id)){magazineGrip(m,id);return}
  if(id==='p90'){
    for(const s of sides){
      m.box(64,87,20*s,276,20,2,P.dark,5)
      for(let i=0;i<15;i++)m.line(-49+16*i,80,-43+16*i,94,21.5*s,7,2,i%3?P.bronze:P.brass)
      m.box(211,87,20*s,26,23,6,P.ink,5)
    }
    m.box(48,102,0,234,3,33,P.steel,1)
    return
  }
  if(id==='bizon'){
    for(let i=0;i<6;i++)m.barrel(68+53*i,83+53*i,0,35.3,P.grip,0,12)
    m.barrel(391,406,0,35,c,0,14)
    m.barrel(406,409,0,26,P.steel,0,12)
    m.barrel(409,412,0,14,P.rubber,0,12)
    return
  }
  if(w.group==='heavy'){
    for(const s of sides){
      m.box(105,-78,69*s,117,83,3,P.canvas,9)
      m.line(55,-52,154,-52,71*s,7,2,c)
      for(const x of [65,144]){
        m.box(x,-79,72*s,18,98,4,P.strap,3)
        m.screw(x,-89,75*s,6.5,P.chrome)
      }
      m.box(103,-116,71*s,129,9,5,P.grip)
      for(let i=0;i<7;i++){
        m.box(67+13*i,-4,69*s,8,39,5,P.bronze,3)
        m.box(67+13*i,18,69*s,7,9,4,P.brass,2)
      }
    }
    return
  }
  const bent=['ak','galil','mp5','sg','ump'].includes(id),compact=w.group==='smg'
  const d=compact?50:79,h=w.group==='sniper'?76:compact?172:137
  const foot=bent?43:10
  for(const s of sides){
    const z=20.6*s
    for(let i=-1;i<=1;i++){
      const p=x+i*d*.24
      m.line(p+4,-h*.14,p+6,-h*.5,z,6,1.8,P.dark)
      m.line(p+6,-h*.5,p+foot*.89,-h*.86,z,6,1.8,P.dark)
      m.line(p+8,-h*.51,p+2+foot*.89,-h*.86,21.55*s,1.3,.65,P.grey)
    }
    for(let i=0;i<3;i++)m.dial(21.5*s,1.2,x-d*.36+3,-h*(.19+i*.11),2.6,i===2?c:P.black,0,8)
    m.box(x+foot,-h*.958,23*s,d-7,6,1.8,P.rubber)
  }
  m.box(x,21,0,d-6,14,34,P.steel,2)
  m.barrel(x-21,x+16,31,5.4,P.brass,0,10,-6)
  m.barrel(x+16,x+26,31,5.4,P.copper,0,10,-6,1.4)
}

function foreEnd(id,w,g,b,c,tip,cap,hand){
  if(w.group==='shotgun'){
    const wood=id==='sawed'||id==='nova'
    for(const s of sides){
      b.box(hand+24,14,28*s,142,40,3,wood?P.woodDark:P.rubber,9)
      for(let i=0;i<9;i++){
        const x=hand-29+i*13
        b.line(x,1,x+3,28,30*s,7,3,wood?c:P.grip)
        b.line(x+4,1,x+7,28,31*s,1.5,1.5,wood?P.woodLight:P.grey)
      }
      g.box(tip-74,25,13*s,17,53,4,P.steel,4)
      g.screw(tip-74,24,15.8*s,4)
    }
    if(id==='mag7')g.barrel(337,368,10,15,P.steel,0,12)
    if(id==='xm')g.barrel(397,559,44,16,P.ink,0,14)
    return
  }
  const short=w.group==='smg'
  const start=short?160:229,span=cap-start
  const wood=id==='ak'||id==='g3',z=id==='awp'?33:id==='ak'?28.3:26.5
  const count={mp7:5,mp9:4,mp5:6,ump:7,bizon:7,p90:7,galil:6,ak:5,m4:9,
    m4s:7,sg:5,aug:4,scar:9,g3:5,awp:6,negev:5,m249:8}[id]||4
  const dx=(span-10)/count
  for(const s of sides){
    g.box((start+cap)*.5,47,z*s,span+4,52,3,wood?P.woodDark:P.grip,8)
    for(let i=0;i<count;i++){
      const x=start+5+dx*(i+.5),len=dx*.69
      if(wood){
        g.box(x,43,(z+2.2)*s,dx-3,42,5,c,4)
        g.line(x-len*.46,50,x+len*.42,51,(z+5)*s,1.6,.8,P.woodLight)
        g.line(x-len*.46,35,x+len*.46,31,(z+5)*s,1.6,.8,P.woodDark)
      }else if(id==='m4'||id==='m4s'||id==='ump'||id==='sg'){
        g.box(x,54,(z+1.7)*s,len,19,2,P.steel,4)
        g.box(x,55,(z+3)*s,len-4,14,1.1,P.black,3)
        g.box(x,30,(z+3)*s,dx-5,11,4,i===0?c:P.grey,2)
      }else{
        const lean=id==='mp7'||id==='mp9'||id==='aug'?-5:3
        g.line(x-lean,38,x+lean,58,(z+2)*s,len*.8,3.8,i%4===0?c:P.dark)
        g.line(x-lean,40,x+lean,56,(z+4)*s,len*.5,1.1,P.black)
      }
    }
    for(const x of [start+4,cap-3])g.screw(x,67,(z+2)*s,3.5)
  }
  if(!wood&&id!=='p90'&&id!=='negev'&&id!=='scar'){
    g.box(start+span/2,80,0,span,6,27,P.steel,2)
    for(let i=0;i<Math.floor(span/17);i++)g.box(start+i*17+8,85,0,11,5,34,P.ink,1.4)
  }
  if(id==='mp7'||id==='aug'){
    const x=id==='mp7'?132:241
    for(let i=0;i<4;i++)g.box(x+i*4,-18-i*15,0,35,8,39,P.grip,3)
  }
  if(w.group==='heavy'){
    for(const s of sides){
      g.dial(35*s,16,421,22,16,P.ink,0,14)
      g.screw(421,22,44*s,9)
      g.line(421,22,566,13,37*s,8,11,P.steel)
      g.box(566,16,37*s,16,26,19,P.grip,4)
    }
  }
}

function crown(g,id,w,tip,cap,c){
  const quiet=id==='m4s'||id==='mp5',pump=w.group==='shotgun'
  if(quiet){
    g.barrel(tip-173,tip-21,44,24,P.grip,10,18)
    for(let i=0;i<4;i++)g.barrel(tip-168+i*8,tip-164+i*8,44,25.6,P.steel,22,16)
    g.barrel(tip-41,tip-33,44,24.6,c,22,16)
    for(const s of sides){
      g.box(tip-95,44,s*24,58,8,1,P.ink,2)
      for(let i=0;i<4;i++)g.box(tip-114+i*6,44,24.9*s,3,4,.8,P.silver)
    }
  }else if(tip-cap>90&&!pump){
    const start=cap+3
    g.barrel(start-12,start+12,44,22,P.dark,0,14,0,18)
    g.barrel(start+11,start+18,44,17,P.grey,0,14)
    g.barrel(tip-75,tip-57,44,15.5,P.steel,0,14,0,19)
    g.barrel(tip-57,tip-45,44,19,P.ink,0,14)
  }
  for(let i=0;i<3;i++)g.barrel(tip-41+i*5,tip-39+i*5,44,21.4,P.ink,18,14)
  // Distinct bevel and dark recessed bore at the end of the original mesh.
  g.barrel(tip-18,tip-3,44,21,P.chrome,17,18,0,20.6)
  g.barrel(tip-3,tip+1,44,20.6,P.steel,10,18,0,18.5)
  g.barrel(tip+.4,tip+1.4,44,14,P.grey,10.2,18)
  for(const s of sides)for(let i=0;i<(quiet?1:2);i++)
    g.box(tip-7-i*7,44,20.8*s,4,14,1.3,pump?P.steel:P.black,1.5)
}

function receiver(id,w,g,b,c){
  const short=w.group==='smg'
  g.box(26,74,0,171,17,59,P.dark,4)
  g.box(43,81,0,192,5,54,P.steel,2)
  g.box(-56,53,0,12,51,45,P.ink,4)
  g.barrel(-70,-64,59,12,P.dark,0,12)
  g.barrel(-71,-68,59,8,P.grey,4,10)
  for(const s of sides){
    // Recessed slide track. The plate below belongs to the bolt and
    // reveals the fixed dark channel and glint as it moves.
    g.box(58,58,29.9*s,107,25,1.4,P.black,5)
    g.box(98,58,30.8*s,22,12,.8,P.bronze,2)
    g.box(93,58,31.4*s,3,14,.75,P.brass)
    g.box(57,73,30*s,127,5,3,P.grey,2)
    b.box(58,58,31.8*s,91,20,2,P.chrome,4)
    b.box(48,58,33.1*s,54,13,1.2,P.steel,2)
    b.line(29,61,68,61,34*s,1,.8,P.grey)
    b.box(98,58,33.4*s,5,13,1,P.grip)
    b.box(10,55,45*s,24,15,11,P.rubber,3)
    for(let i=0;i<3;i++)b.box(4+i*6,55,51*s,2,12,2,P.grey)
    b.screw(10,55,52*s,3.8)
    g.dial(30*s,3,-28,30,10,P.grip,0,12)
    g.dial(32*s,2,-28,30,7,P.chrome,0,10)
    g.line(-28,30,-7,24,34*s,6,4,c)
    g.screw(-28,30,36.4*s,4)
    g.dial(31*s,2,-10,35,2.3,P.red,0,8)
    g.dial(31*s,2,-13,19,2.1,P.bright,0,8)
    for(const x of [-46,16,113])g.screw(x,21,30*s,4.2)
    g.box(53,40,30*s,63,7,1.1,P.rubber,2)
    for(let i=0;i<7;i++)g.box(29+i*6,40,31*s,i%3?2:4,3+i%3,.9,i===6?c:P.silver)
    const mark=short?129:156
    g.plate([mark-16,56,mark,45,mark+16,56,mark,67],32*s,1.5,c)
    g.plate([mark-9,56,mark,50,mark+9,56,mark,62],33*s,1.1,P.ink)
    g.plate([mark-4,56,mark,53,mark+4,56,mark,59],34*s,.8,P.mint)
  }
  if(w.mode==='bolt'){
    // Long throw lever and faceted knob on the shooter's near side.
    b.line(6,56,-16,21,-49,10,10,P.chrome)
    b.dial(-50,23,-18,19,14,P.dark,0,14)
    b.dial(-62,5,-18,19,10,c,0,12)
    b.screw(-18,19,-65,5.7)
  }
  if(id==='m4'||id==='famas'||id==='p90'){
    for(const s of sides){
      g.box(66,108,17*s,155,9,3,c,2)
      for(const x of [7,130])g.screw(x,100,18*s)
    }
  }else if(id==='m4s'||id==='m249'){
    g.box(-38,70,0,56,9,62,P.chrome,2)
    g.box(-49,71,0,17,12,74,P.ink,3)
  }
}

function longGun(id,g,m,b,model,w){
  const tip=round(model.tip[0]*1000),hand=round(model.fore*1000),x=round(model.magX*1000)
  const c=finish[id],cap=min(tip-39,w.group==='sniper'?489:414)
  model.handle=w.mode==='bolt'?[-.018,.019,-.063]:[.01,.055,-.051]
  stock(id,g,c,w.group==='smg')
  // The complete silhouette comes first in the index buffer. In a wide
  // view the operator can stop here and skip the sub-pixel machining.
  model.outlineCount=g.indices.length
  receiver(id,w,g,b,c)
  sights(id,g,w,c,round(model.sight*1000),cap)
  ammo(id,w,m,x,c)
  if(w.group==='heavy'){
    // Both original box magazines crossed the trigger guard. Move the
    // complete piece and its hand target together before caching bounds.
    for(let i=0;i<m.xyz.length;i+=3)m.xyz[i]+=.049
    model.magX=.154
  }
  foreEnd(id,w,g,b,c,tip,cap,hand)
  crown(g,id,w,tip,cap,c)
}

function frame(g,body,w,model){
  // The original painted rear bead sat in the middle of the notch.
  // Keep all three dots on their actual moving slide, with a clear
  // view of the front post between the two leaves.
  if(w.slot===2){
    const front=round(model.tip[0]*1000)-(w.id==='usp'?147:0)-30
    g.import(body,(x,y,z,c)=>{
      const post=Math.abs(x+44)<6.1||Math.abs(x-front)<6.1
      return post&&y>61&&Math.abs(z)<5.1&&(c[3]===1||c[3]===5)?null:g
    })
  }else if(model.sight===.108){
    g.import(body,(x,y,z,c)=>
      Math.abs(x-36)<6.1&&y>65&&Math.abs(z)<5.1&&(c[3]===1||c[3]===5)?null:g)
  }else g.import(body)
}

export function detail(id,source){
  if(!source)return equipment(id)
  const model={...source,id},w=GUNS[id]
  const g=new Forge(),m=new Forge(),b=new Forge(),body=decode(source.body)
  const mag=source.mag&&decode(source.mag),bolt=source.bolt&&decode(source.bolt)
  if(!w){
    model.pin=[-.0365,.046,0]
    // Each device has its own body and a single removable ring. Keep
    // the artist's reference point for the fingers and throwing socket.
    canister(id,g)
  }else{
    // A spare on the shoulder or belt is one rigid, distance-sized copy.
    // Take it before adding the fine mechanism and moving parts below.
    const carry=new Forge().import(body)
    if(mag)carry.import(mag)
    if(bolt)carry.import(bolt)
    model.carry=carry.mesh()
    frame(g,body,w,model)
    if(mag)m.import(mag,x=>(id==='mag7'&&x>0||id==='tec'&&x<0)?g:m)
    if(bolt)b.import(bolt)
    if(id==='knife')blade(g)
    else if(id==='zeus')stun(g)
    else{
      stockGrip(g,id,finish[id])
      if(w.slot===2)pistol(id,g,m,b,model)
      else longGun(id,g,m,b,model,w)
    }
  }
  g.mesh(body)
  if(mag)m.mesh(mag)
  if(bolt)b.mesh(bolt)
  return model
}
