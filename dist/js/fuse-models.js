// +X looks down the barrel, +Y points up and +Z points to the operator's right.
const {min,max,sin,cos,PI,hypot,abs,sqrt,atan2}=Math, tau=PI*2
const clamp=(x,l=0,h=1)=>min(h,max(l,x))
const graphite='#313437', oxide='#1c2124', black='#101417', steel='#63686a', bright='#a6acad'
const bronze='#534c42', fde='#696054', bronzeDark='#413c36'
const fabric='#373938', canvas='#444541', thread='#878677', rubber='#1c1e1d', grip='#292c2c'
const cache=new Map()
function rgb(s){
  if(!cache.has(s))cache.set(s,[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255))
  return cache.get(s)
}
function circle(n){
  if(!cache.has(n))cache.set(n,Array.from({length:n},(_,i)=>[cos(tau*i/n),sin(tau*i/n)]))
  return cache.get(n)
}
function panel(m,x,y,z,w,h,d,c,t=1,pitch=0,roll=0,yaw=0){
  m.push(x,y,z,yaw,pitch,roll);m.box(0,0,0,w,h,d,c,t);m.pop()
}
function tube(m,x,y,z,r,len,color,t=1,n=12){
  m.beam([x-len*.5,y,z],[x+len*.5,y,z],r,color,t,n)
}
function pin(m,x,y,z,r,len,color,t=1,n=10){
  m.beam([x,y,z-len*.5],[x,y,z+len*.5],r,color,t,n)
}
function q(m,a,b,c,d,n,r,color,t){
  m.vertex(a,n,color,t);m.vertex(b,r,color,t);m.vertex(d,n,color,t)
  m.vertex(d,n,color,t);m.vertex(b,r,color,t);m.vertex(c,r,color,t)
}
// Elliptical sections along X. Profile entries are [station, vertical radius,
// transverse radius, rise, offset]. Reversed paths form open optic interiors.
// Each bridge has radial vertex normals and a separate axial slope.
function loft(m,profile,color,mat=0,segments=8){
  const angles=circle(segments),col=rgb(color)
  let prev,ring
  const scale=m.point(1,0,0,0),inv=1/(scale[0]**2+scale[1]**2+scale[2]**2)
  for(const [x,ry,rz=ry,y=0,z=0] of profile){
    const next=angles.map(([a,b])=>m.point(x,y+ry*a,z+rz*b))
    if(prev){
      const dx=x-prev[0],dy=ry-prev[1],dz=rz-prev[2],ry2=ry+prev[1],rz2=rz+prev[2]
      const rise=y-prev[3],shift=z-prev[4]
      const normals=angles.map(([a,b])=>{
        const u=a*rz2,v=b*ry2,l=-((dy*a+rise)*u+(dz*b+shift)*v)
        const s=sqrt(inv/(l*l+dx*dx*(u*u+v*v)||1))
        return m.point(l*s,dx*u*s,dx*v*s,0)
      })
      for(let i=0,j=1;i<segments;i++,j=(i+1)%segments){
        if(!ry&&!rz){
          m.vertex(ring[i],normals[i],col,mat);m.vertex(ring[j],normals[j],col,mat);m.vertex(next[i],normals[i],col,mat)
        }else if(!prev[1]&&!prev[2]){
          m.vertex(next[i],normals[i],col,mat);m.vertex(ring[j],normals[j],col,mat);m.vertex(next[j],normals[j],col,mat)
        }else q(m,ring[i],ring[j],next[j],next[i],normals[i],normals[j],col,mat)
      }
    }
    prev=[x,ry,rz,y,z];ring=next
  }
}
function vertical(m,x,y,z,profile,color,mat=0,n=8){
  m.push(x,y,z,0,PI/2)
  loft(m,profile,color,mat,n);m.pop()
}
function along(m,a,b){
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
  m.push(...a,atan2(z,x),atan2(y,hypot(z,x)))
  return hypot(x,y,z)
}
function sleeve(m,a,b,profile,color,t=0,n=8){
  const d=along(m,a,b)
  loft(m,profile.map(([u,r,w=r,h=0,v=0])=>[u*d,r,w,h,v]),color,t,n)
  m.pop()
}
function cushion(m,x,y,z,w,h,d,c,t=3,n=8){
  vertical(m,x,y,z,[[-h,0],[-.68*h,w*.84,d*.86],[.16*h,w,d],[h*.76,w*.68,d*.72],[h,0]],c,t,n)
}
function bolt(m,x,y,z,r){
  pin(m,x,y,z,r,.085,oxide,1,10)
  pin(m,x,y,z-.047,r*.71,.038,steel,1,9)
  pin(m,x,y,z-.072,r*.42,.023,black,3,6)
}
function optic(m){
  // Open, internally stepped optical tube. The collimated central dot is
  // composited by the HUD. No opaque lens masks the target during ADS.
  m.push(17.6,4.94,0)
  m.box(0,-2.54,0,5.76,.65,3.64,oxide,1)
  m.box(0,-2.25,0,5.32,.28,3.74,steel,1)
  m.box(.14,-1.98,0,5.36,.59,3.46,graphite,1)
  for(const i of [-1,1]){
    m.box(1.68*i,-1.7,0,.53,.69,3.62,black,3)
    bolt(m,1.67*i,-2.41,-1.85,.255)
  }
  // Ocular bell, retaining rings, dark bore and faint coated-glass edging.
  loft(m,[[-2.88,1.98],[-2.75,2.11],[-2.34,2.11],[-2.22,2.02],[1.73,2.02],[1.94,2.15],[2.52,2.15],[2.67,2.02],[2.67,1.71]],graphite,1,32)
  loft(m,[[-2.88,1.81],[-2.9,1.98],[-2.78,2.06]],steel,1,32)
  loft(m,[[2.67,1.72],[2.58,1.62],[-2.59,1.62],[-2.85,1.76],[-2.88,1.83]],black,3,32)
  loft(m,[[-2.27,1.63],[-2.23,1.568],[-2.16,1.568],[-2.15,1.63]],'#354a49',4,32)
  loft(m,[[1.63,1.65],[1.7,1.56],[1.84,1.56],[1.86,1.65]],'#5f4335',1,32)
  loft(m,[[-.86,1.621],[-.82,1.595],[-.77,1.595],[-.72,1.621]],'#292e30',1,32)
  loft(m,[[.66,1.621],[.71,1.586],[.83,1.586],[.88,1.621]],'#313435',1,32)
  loft(m,[[-2.63,2.12],[-2.47,2.12]],black,3,32)
  loft(m,[[-2.44,2.122],[-2.39,2.122]],bronze,1,32)
  loft(m,[[-1.85,2.033],[-1.72,2.033]],black,3,32)
  // Machined windage drum and elevation cap, with raised purchase ridges.
  for(const [x,r,yaw] of [[-.1,1.14,-PI/2],[.07,.71,0],[.94,.57,PI/2]]){
    m.push(x,0,0,0,0,yaw)
    m.cyl(0,1.96,0,r*.92,.74,black,3)
    m.cyl(0,2.23,0,r,.17,steel,1,18)
    m.cyl(0,2.53,0,r*.94,.55,oxide,1,20)
    m.cyl(0,2.83,0,r*.88,.13,graphite,1,20)
    m.cyl(0,2.92,0,r*.68,.09,black,3,16)
    panel(m,0,2.98,0,r*.94,.03,.087,steel,1,0,0,-.34)
    for(let i=0;i<14;i++){
      const a=i*tau/14
      panel(m,cos(a)*r*.942,2.54,sin(a)*r*.942,.066,.4,.093,i===7?'#c7bda5':graphite,1,0,0,a)
    }
    m.pop()
  }
  for(let i=-4;i<=4;i++){
    const a=i*.165-1.24
    panel(m,-2.911,cos(a)*1.884,sin(a)*1.884,.057,i%2?.082:.133,.029,bright,1,0,a)
  }
  for(let i=0;i<5;i++)m.box(-2.923,1.894,.129*(i-2),.043,i===2?.12:.061,.033,bright,1)
  m.pop()
}
function receiver(m,kick,load){
  // A relieved extruded upper with chamfered shoulders and locking lugs.
  m.box(13.9,-.24,0,20,3.57,3.08,bronzeDark,1)
  m.box(14.1,.02,0,19.51,2.79,3.42,bronze,1)
  m.box(13.95,1.54,0,19.54,.49,2.67,bronze,1)
  for(const side of [-1,1]){
    panel(m,14.1,1.435,side*1.47,19.55,.51,.68,fde,1,0,-side*.72)
    panel(m,14.1,-1.27,side*1.54,19.45,.35,.61,bronzeDark,1,0,side*.57)
    m.box(14,.91,side*1.717,18.14,.067,.061,fde,1)
    m.box(14,-.78,side*1.702,18.04,.12,.12,bronzeDark,1)
  }
  m.box(21.18,-1.83,0,5.67,1.48,3.43,graphite,1)
  m.box(21.24,-2.57,0,5.96,.25,3.52,oxide,1)
  m.box(21.21,-2.77,0,5.73,.15,3.46,steel,1)
  m.box(16.4,-1.83,0,4.21,.25,2.36,oxide,1)
  panel(m,13.8,-4.6,0,2.6,6.57,2.13,rubber,3,-.39)
  m.box(16.47,-3.52,0,3.96,.31,.72,graphite,1)
  panel(m,16.24,-2.63,0,.32,1.66,.31,black,3,-.2)
  // Bolt carrier, release paddle, fasteners and inspection marks.
  m.box(17.22,.17,-1.758,8.04,.96,.144,oxide,1)
  m.box(17.28,.19,-1.843,7.55,.69,.055,black,3)
  const pull=kick*2.73+max(0,sin((load-.7)*PI/.30))*(load>.7?1.76:0)
  m.box(16.96-pull,.28,-1.881,6.14,.34,.067,steel,1)
  m.box(16.39-pull,.36,-1.937,4.41,.087,.057,bright,1)
  m.box(15.26-pull,.17,-2.18,.67,.57,.8,oxide,1)
  panel(m,15.18-pull,.17,-2.68,1.53,.87,.51,graphite,1,.06)
  for(let i=0;i<5;i++)panel(m,14.69-pull+i*.24,.16,-2.966,.095,.67,.12,oxide,1,-.07)
  m.box(21.7,-1.81,-1.759,2.24,.92,.18,oxide,1)
  m.box(21.68,-1.81,-1.875,1.86,.61,.11,graphite,1)
  for(const [x,y] of [[11.9,.37],[13.5,-1.26],[18.17,-1.49],[22.76,.31]])bolt(m,x,y,-1.78,.24)
  for(let i=0;i<11;i++)m.box(19.48+i*.24,-.58,-1.747,i%3?.136:.06,i%2?.178:.11,.044,'#c8bca0',0)
  // Steel rail teeth with a narrower raised stem.
  m.box(19.72,1.88,0,30.6,.32,1.87,oxide,1)
  for(let j=0;j<32;j++){
    if(j>10&&j<16)continue
    const x=5.08+j*.93
    m.box(x,2.137,0,.54,.24,2.07,graphite,1)
    m.box(x-.24,2.249,0,.077,.064,1.95,steel,1)
  }
  // Magazine travel and shallow longitudinal pressings.
  const drop=sin(PI*load)**2
  m.push(21.41,-2.72-drop*6.3,-.38*drop,0,.13+.14*drop)
  m.box(0,-3.82,0,4.7,8.08,2.36,oxide,1)
  for(let n=-1;n<=1;n++)m.box(n*1.26,-3.77,-1.21,.81,6.29,.21,graphite,3)
  for(let n=0;n<3;n++)m.box(0,-1.65-2.36*n,-1.3,4.13,.17,.21,graphite,3)
  panel(m,.15,-8.18,0,4.85,.96,2.52,rubber,3,.057)
  m.box(.18,-7.77,0,4.75,.21,2.59,steel,1)
  m.pop()
}
function handguard(m){
  tube(m,29.89,.05,0,1.29,13.08,black,3)
  tube(m,29.65,.05,0,1.91,12.68,bronze,1,8)
  m.box(29.7,1.61,0,12.53,.4,1.97,bronze,1)
  for(const side of [-1,1]){
    m.box(29.89,.16,1.83*side,12.28,1.56,.27,bronze,1)
    panel(m,29.89,1.223,1.34*side,12.29,.32,1.41,fde,1,0,-side*.73)
    panel(m,29.89,-1.213,1.32*side,12.29,.25,1.51,bronzeDark,1,0,side*.73)
    for(let j=0;j<6;j++){
      const x=24.56+1.95*j
      m.box(x,.16,1.99*side,1.5,.63,.11,bronzeDark,1)
      m.box(x+.02,.21,2.052*side,1.38,.48,.044,black,3)
      panel(m,x,1.355,1.457*side,1.36,.12,.555,oxide,3,0,-side*.73)
    }
  }
  for(const x of [23.84,35.94])tube(m,x,0,0,2.04,.53,graphite,1,12)
  bolt(m,23.93,.03,-2.023,.229)
  tube(m,39.36,.03,0,.78,7.29,graphite)
  tube(m,37.02,.03,0,1.09,1.05,oxide)
  tube(m,38.62,.03,0,.91,.49,steel)
  tube(m,41.81,.03,0,1.18,4.66,oxide,1,16)
  for(let i=0;i<3;i++)tube(m,40.19+i*1.28,.03,0,1.24,.47,graphite,1,16)
  m.box(35.25,2.05,0,1.21,.51,1.86,black,1)
  for(const z of [-.632,.632])panel(m,35.28,2.66,z,.68,.94,.181,graphite,1,0,z*.53)
  m.box(35.35,2.71,0,.16,.93,.13,steel,1)
  m.box(35.35,3.14,0,.159,.131,.14,'#d5c6a1',1)
}
function gloves(m,load){
  const reach=sin(PI*load)**2
  // Firing hand behind the pistol grip. Index finger curves independently.
  m.beam([1,-10,6.8],[12,-5.1,2.3],2.29,fabric,0,10)
  cushion(m,13.53,-4.08,1.35,2.56,2.3,1.58,grip)
  for(let i=0;i<3;i++)m.beam([15.3-.36*i,-4.1-.95*i,1.4],[15.32-.36*i,-4.36-.95*i,-1.31],.52,rubber,3)
  m.beam([14,-3.31,-.55],[16.54,-2.92,-1.34],.59,grip,3)
  // Support hand travels with a magazine change. Forearm stays anchored.
  const elbow=[3.7,-10.3,-17.7],wrist=[22.64-reach*6.26,-3.38-reach*5.94,-6.09-reach*.36]
  const length=along(m,elbow,wrist)
  loft(m,[[0,3.78],[.33*length,3.7],[.49*length,3.33],[.53*length,3.63],[.61*length,3.23],[.66*length,3.47],[.75*length,3.07],[.78*length,3.19],[.84*length,2.62],[.95*length,2.43]],canvas,0,12)
  for(const t of [.53,.66,.77]){
    const r=3.73-t*.72
    loft(m,[[t*length-.45,r-.43],[t*length,r],[(t+.019)*length,r+.14],[(t+.04)*length,r-.11],[(t+.05)*length,r-.66]],fabric,0,12)
  }
  // Cuff, watch body, smoked crystal and raised bezel.
  loft(m,[[length*.81,2.47],[length*.835,2.93],[length*.942,2.76],[length*.96,2.39],[length*.97,1.38]],rubber,3,12)
  loft(m,[[length*.919,2.8],[length*.939,2.81]],fabric,3,12)
  const watch=length*.872
  m.push(watch,2.69,.17,0,0,-.16)
  m.cyl(0,0,0,1.82,.8,graphite,1,16)
  m.cyl(0,.46,0,1.77,.21,steel,1,20)
  m.cyl(0,.64,0,1.73,.24,oxide,1,20)
  m.cyl(0,.78,0,1.42,.07,black,4,20)
  for(let i=0;i<12;i++){
    const a=i*PI/6
    panel(m,1.28*cos(a),.84,1.28*sin(a),.14,.05,.048,thread,0,0,0,a)
  }
  panel(m,.28,.85,.38,1.21,.046,.075,bright,1,0,0,.94)
  panel(m,-.38,.85,.14,.97,.046,.089,bright,1,0,0,-.42)
  m.pop();m.pop()
  m.push(-.83-6.23*reach,-5.94*reach,-.37-.45*reach)
  sleeve(m,[21.84,-4.03,-6.49],[28.95,-1.08,-2.36],
    [[0,2.36,2.29],[.18,2.21,2.17],[.37,2.01,2.09],[.59,2.35,1.88],[.85,2.13,1.44],[1,1.61,.97],[1.063,0]],grip,3,12)
  // Double-stitched reinforcement and four separate raised knuckles.
  sleeve(m,[22.95,-1.64,-6.13],[27.68,.77,-3.92],[[0,0],[.12,.58,1.09],[.74,.64,1.48],[1,0]],fabric,3,10)
  m.beam([23.78,-.91,-6.24],[26.46,.47,-5.1],.048,thread,0,5)
  m.beam([23.52,-1.39,-5.34],[26.54,-.11,-3.72],.071,rubber,3,5)
  for(let i=0;i<3;i++){
    const y=-.89+.41*i,z=-5.86+.32*i,x=23.71+i*.79
    sleeve(m,[x+.51,y,z-.79],[x-.37,y+.26,z+.86],[[0,0],[.14,.28,.32],[.83,.34,.35],[1,0]],rubber,3,7)
  }
  for(let i=0;i<4;i++){
    const x=26.06+1.3*i,lower=-1.3+.19*i
    const a=[x-.67,lower,-3.49],b=[x,-2.43,-1.63],d=[x-.09,-2.27,1.12],tip=[x-.25,-.72,2.25]
    m.beam(a,b,.75,rubber,3,9);m.beam(b,d,.68,grip,3,8)
    sleeve(m,d,tip,[[0,.71],[.72,.64],[1,.42],[1.1,0]],rubber,3,8)
    cushion(m,x-.53,lower-.11,-3.73,.69,.91,.74,i%2?grip:fabric,3,8)
    pin(m,x-.52,lower-.02,-4.34,.29,.17,rubber,3)
  }
  // Thumb rolls over the support rail, with a raised fabric patch at the joint.
  const a=[24.21,-1.22,-4.27],b=[26.22,1.26,-3.03],d=[28.12,2.47,-1.22]
  sleeve(m,a,b,[[0,1.17,1.24],[.54,1.02,1.22],[1,1,.97]],fabric,3,10)
  sleeve(m,b,d,[[-.17,.87],[.12,.99],[.68,.84],[1,.73]],grip,3,10)
  sleeve(m,d,[29.82,2.57,.19],[[-.15,.75],[.41,.82],[.86,.68],[1.09,.49],[1.18,0]],rubber,3,10)
  m.beam([25.03,.28,-4.51],[26.33,1.82,-3.65],.061,canvas,0,6)
  m.beam([26.57,2.26,-3.29],[28.17,3.21,-1.5],.079,canvas,0,6)
  m.pop()
}
export function gun(m,p,time,ads=0,kick=0){
  if(!p||p.dead)return
  const moving=clamp(hypot(p.vx||0,p.vy||0)/190)
  const load=p.reload>0?clamp(1-p.reload/(p.reloadMax||1.15)):0
  const tilt=sin(load*PI),sprint=clamp((p.dashing||0)*8)
  const aim=ads*(1-tilt),free=1-aim,phase=time*10.2
  const y=-10.4+aim*5.46+(.13*sin(time*1.72)+moving*.34*sin(phase*2))*(1-aim*.96)-tilt*2.4
  const z=9.08*free+(moving*.44*sin(phase)+.12*sin(time*1.56))*(1-aim*.97)+tilt*.84
  m.push(-kick*1.38-aim*2.21,y,z,-.114*free+.092*tilt,.096*free+.039*kick+.14*tilt-.168*sprint,.035*free+.71*tilt+.51*sprint)
  receiver(m,kick,load)
  handguard(m)
  optic(m)
  gloves(m,load)
  if(kick>.11){
    const a=kick**1.35
    tube(m,44.53+2*a,0,0,1.2*a,4.12*a,'#ffe295',2,8)
    for(let i=0;i<7;i++){
      const angle=i*2.4+time*3,r=(i%3+1.5)*a
      sleeve(m,[44.1,0,0],[44.3+(4+i%4)*a,r*cos(angle),r*sin(angle)],[[0,.61*a],[.35,.62*a],[1,0]],i%2?'#ff912f':'#fff5c7',2,5)
    }
  }
  m.pop()
}

const cloth='#3a3c3a',clothLight='#52534a',vest='#2a2e2e',webbing='#44463e',matte='#202528'
function helmet(m,badge){
  // Balaclava, brow and recessed eye sockets beneath the helmet lip.
  vertical(m,0,-.3,0,[[-3.43,0],[-2.91,1.94,1.78,-.38],[-1.57,2.64,2.19,-.15],[.7,2.75,2.42],[2.29,2.21,2.18],[2.69,0]],rubber,3,10)
  vertical(m,.7,0,0,[[-1.09,1.9,1.62],[-.14,2.23,2.19],[1.31,2.13,2.12],[1.48,0]],'#8f654b',0,10)
  vertical(m,.63,0,0,[[-3.41,0],[-3.04,1.78,1.63],[-2.12,2.27,2.04],[-.73,2.55,2.19],[-.31,2.41,2.05],[-.32,0]],matte,3,12)
  for(const side of [-1,1]){
    m.push(2.687,.14,side*.95,side*.34,0,-side*.112)
    m.box(-.016,.09,0,.19,.59,1.54,'#614432')
    m.box(.094,.24,0,.09,.18,1.42,'#2b231e')
    m.box(.115,-.019,0,.11,.158,1.07,'#ad8469')
    m.box(.177,-.023,0,.063,.193,.28,black)
    m.pop()
    m.beam([2.07,-.61,side*1.73],[3.22,-.052,side*.12],.18,vest,3,6)
    m.beam([.08,1.22,side*2.27],[1.58,-2.39,side*1.84],.24,black,3,6)
    // Circumaural ear protection and suspension rail.
    pin(m,-.31,-.17,side*2.42,1.4,1.01,oxide,3)
    pin(m,-.28,-.19,side*2.96,1.08,.33,webbing,1)
    panel(m,-.4,1.23,side*2.97,3.32,.43,.39,black,1,.13)
    pin(m,.95,1.26,side*3.08,.22,.38,steel,1,6)
    pin(m,-1.82,.99,side*3.04,.22,.38,steel,1,6)
  }
  m.beam([.38,-.73,-2.7],[2.7,-1.84,-2.19],.126,black,3,6)
  m.beam([2.7,-1.84,-2.19],[3.33,-1.9,-.72],.15,black,3,6)
  m.beam([3.34,-1.9,-1.27],[3.42,-1.9,-.43],.36,oxide,0,7)
  // High-cut ballistic shell and night-vision mounting shoe.
  m.push(-.16,0,0,0,.072)
  vertical(m,0,0,0,[[.76,2.97,2.69],[1.12,3.56,3.04],[1.83,3.37,2.96],[2.62,3.04,2.75],[3.38,2.32,2.06],[3.89,1.24,1.14],[4.02,0]],cloth,0,12)
  vertical(m,0,0,0,[[.68,3.5,3.1],[.82,3.66,3.13],[1.19,3.57,3.09]],black,3,12)
  panel(m,3.386,1.91,0,.42,1.99,1.91,oxide,1,.245)
  panel(m,3.63,1.94,0,.29,1.51,1.49,graphite,1,.245)
  panel(m,3.78,1.87,0,.29,.93,.96,black,3,.245)
  m.box(-3.34,1.74,0,.31,.54,2.49,badge,0)
  m.pop()
}
function legs(m,side,knee,ankle,hip){
  sleeve(m,hip,knee,[[0,2.3,2.01],[.28,2.41,2.08],[.62,2.19,1.8],[.76,1.92,1.76],[.88,2.08,1.75],[1.11,1.6,1.45]],cloth,0)
  sleeve(m,knee,ankle,[[-.1,1.56],[.22,1.86,1.64],[.55,1.68,1.45],[.74,1.32],[.81,1.61],[1,1.25]],cloth,0)
  const px=(hip[0]+knee[0])*.5
  panel(m,px,hip[1]*.56+knee[1]*.44,hip[2]+side*1.875,3.37,4,1.41,webbing,0,.14)
  m.box(px,hip[1]*.56+knee[1]*.44+.8,hip[2]+side*2.62,3.33,1.2,.23,vest)
  // Knee cup and strap, ankle folds, laced leather upper and sole.
  m.push(...knee)
  cushion(m,1.31,0,0,1.11,2.33,1.66,matte,3,7)
  panel(m,2.29,.11,0,.36,1.87,1.97,webbing,3,-.07)
  m.pop()
  const up=clamp((ankle[1]-2.34)/3)
  m.push(...ankle,side*.14,-.21*up)
  vertical(m,0,0,0,[[-1.32,1.72,1.39],[.17,1.61,1.34],[1.56,1.43,1.33]],rubber,3)
  vertical(m,1.05,-1.69,0,[[-.63,2.54,1.31],[-.29,2.9,1.45],[.33,2.81,1.41],[1.11,2.21,1.26,.35],[1.6,1.15,1.17,.65]],grip,3)
  vertical(m,1.13,-1.69,0,[[-.65,0],[-.65,2.78,1.43],[-.12,2.95,1.52]],black,3)
  m.pop()
}
function arms(m,side,accent){
  const support=side<0
  const shoulder=[0,.29,side*4.94]
  const elbow=[support?4.26:1.62,support?-5.46:-6.62,side*(support?5.56:6.97)]
  const hand=support?[12.46,-1.54,1.22]:[7.06,-2.13,2.18]
  const d=along(m,shoulder,elbow)
  loft(m,[[-2.05,0],[-1.33,1.84,1.62],[.12,2.03,1.88],[d*.38,1.92,1.69],[d*.66,1.48,1.62],[d*.75,1.72],[d,1.52],[d+1.47,0]],cloth,0,8)
  loft(m,[[1.71,2.05,1.9],[2.9,1.96,1.89]],matte,0,8)
  loft(m,[[1.95,2.071,1.921],[2.67,2.036,1.92]],accent,0,8)
  m.pop()
  sleeve(m,elbow,hand,[[-.05,1.42],[.25,1.66],[.59,1.4],[.7,1.6],[.77,1.29],[.94,1.14]],clothLight)
  sleeve(m,elbow,hand,[[.72,1.59],[.91,1.4]],rubber,3)
  cushion(m,...hand,1.84,1.44,1.25,grip,3)
}
function patrolRifle(m,kick){
  m.push(-kick*.54,0,1.95)
  panel(m,2.63,-.48,0,5.49,2.36,1.38,matte,3,.136)
  m.box(7.97,.065,0,7.53,2.21,1.71,graphite,1)
  m.box(8.23,1.21,0,7.61,.28,1.36,black,1)
  m.box(7.84,1.69,0,2.81,.83,1.47,black,1)
  tube(m,7.83,2.15,0,.96,2.46,oxide,1,8)
  panel(m,9.7,-2.52,0,2.62,4.22,1.39,black,3,.17)
  tube(m,13.82,.02,0,1.03,5.91,bronzeDark,1,8)
  m.box(13.93,1.02,0,5.68,.26,1.08,oxide,1)
  tube(m,17.53,0,0,.43,3.33,black,1,7)
  tube(m,19.26,0,0,.68,1.98,graphite,1,8)
  if(kick>.27)tube(m,20.43+1.14*kick,0,0,1.04*kick,3.67*kick,'#ffbb59',2,7)
  m.pop()
}
export function fighter(m,p,time,enemy){
  if(!p||p.dead)return
  const accent=enemy?'#cb7832':'#bdc8c4'
  const pace=hypot(p.vx||0,p.vy||0),run=clamp(pace/185)
  const fwd=pace?((p.vx||0)*cos(p.angle||0)+(p.vy||0)*sin(p.angle||0))/pace:0
  const sideMove=pace?((p.vy||0)*cos(p.angle||0)-(p.vx||0)*sin(p.angle||0))/pace:0
  const phase=time*11.3+(p.skin||0)*.72
  const stride=sin(phase)*run,crouch=clamp((p.dashing||0)*10)
  const kick=p.fireCd>0?clamp(1-((p.fireMax||.2)-p.fireCd)/.09):0
  const down=crouch*2.89+abs(cos(phase))*.85*run+.105*sin(time*2.31)
  for(const side of [-1,1]){
    const lift=max(0,side*cos(phase))*run*3.18
    const footX=-side*1.64+stride*fwd*side*6.05
    const footZ=side*2.77+stride*sideMove*side*2.14
    const knee=[2.35+footX*.46+lift*.52+crouch*1.44,10.36+lift*.59-down*.31,side*1.85+footZ*.49]
    legs(m,side,knee,[footX,2.34+lift,footZ],[-.34,19.22-down,side*2])
  }
  m.push(0,19.31-down,0,0,-.083-run*.072-crouch*.14)
  vertical(m,0,0,0,[[-2.4,1.58,3.11],[-.64,3.06,4.35],[2.5,2.91,3.79],[7.82,3.12,4.91],[11.2,2.94,5.69],[13.04,2.36,4.36],[13.95,1.76,2.21]],cloth,0,10)
  vertical(m,0,1.83,0,[[-.87,3.46,4.26],[.91,3.37,4.25]],matte,3)
  m.box(3.37,1.8,0,.61,1.36,1.62,webbing,1)
  // Plate carrier, harness, magazine pouches and a compact hydration pack.
  vertical(m,0,0,0,[[2.52,3.24,4.08],[3.45,3.73,4.64],[9.24,3.84,5.28],[11.24,3.52,4.47],[12.1,2.96,3.49]],vest,0,10)
  m.box(3.43,8.61,0,1.16,4.6,6.72,matte)
  m.box(4.075,9.81,-.54,.12,.72,3.28,accent)
  for(let i=-1;i<=1;i++){
    m.box(4.05,5.39,i*2.28,1.87,4.12,2.02,webbing)
    m.box(4.77,6.18,i*2.28,.64,1.1,2.08,vest)
    m.box(4.21,7.59,i*2.28,1.07,.73,1.91,oxide,1)
  }
  m.box(-3.41,7.67,0,2.64,8.27,6.31,vest)
  m.box(-4.68,7.41,0,1.14,6.87,5.93,cloth)
  for(let j=0;j<4;j++)m.box(-5.33,5.31+1.29*j,0,.22,.44,5.21,webbing)
  m.box(-5.32,10.05,0,.21,.72,3.93,accent,0)
  for(const sign of [-1,1]){
    panel(m,2.91,10.72,sign*3.51,1.08,5.29,1.24,clothLight,0,.23,sign*.093)
    panel(m,-.11,12.84,sign*3.34,5.76,1.09,1.84,webbing,0,-.048)
    m.box(-.63,2.62,sign*4.36,3.17,3.48,1.45,vest)
  }
  m.cyl(-2.65,14.18,-3.48,.117,5.74,black,3,6)
  vertical(m,.42,13.16,0,[[-.81,2.71,3.14],[1.32,2.47,2.76],[3.32,1.92,1.87]],matte,3)
  const pitch=clamp(p.pitch||0,-.74,.74)
  m.push(1.59,18.51,-.38,0,.076+pitch*.73)
  helmet(m,accent);m.pop()
  m.push(.31,11.32,0,0,.12+pitch-.42*max(crouch,Number(p.reload>0))+.076*kick)
  arms(m,-1,accent);arms(m,1,accent)
  patrolRifle(m,kick)
  m.pop();m.pop()
}
