// Harbour equipment. The same pieces dress the shop, the field and a
// player's rig. Colours are paired with different silhouettes and markings.
import {Forge,P,sides} from './forge.js'

const {PI,cos,sin}=Math
let pullRing
export function ringMesh(){
  if(pullRing)return pullRing
  const g=new Forge()
  // Pivot at the centre of the ring, independent of the clamping lever.
  g.barrel(-2.6,2.6,0,20,P.silver,15.7,24)
  g.barrel(-1.4,1.4,0,20.45,P.bright,19,24)
  g.barrel(0,18,13,2.5,P.chrome,0,8,9)
  g.box(2.8,13,8,7.2,6.5,7.4,P.brass,1.5)
  return pullRing=g.mesh()
}
// A faceted curved tile on the surface of a lathed body. Separate faces
// sit above a darker core, leaving actual channels between the tiles.
function panel(g,angle,arc,y,h,lo,hi,depth,c){
  const a=g.xyz.length/3
  for(const j of [0,1])for(const d of [-depth,0])for(const s of sides){
    const r=(j?hi:lo)+d,t=angle+s*arc
    g.vertex(r*cos(t),y+j*h,r*sin(t),c)
  }
  for(const [i,j] of [[0,1],[1,3],[3,2],[2,0]])g.quad(a+i,a+j,a+j+4,a+i+4)
  g.quad(a,a+2,a+3,a+1);g.quad(a+4,a+5,a+7,a+6)
}
function castShell(g){
  const rows=[[-71,19],[-56,35],[-36,47],[-13,51],[10,47],[28,38],[38,25]]
  for(let k=1;k<rows.length;k++){
    const [y,r]=rows[k-1],[top,R]=rows[k]
    g.post(y,top,0,r-4,P.black,0,16,0,R-4)
    const n=k===1||k===6?8:12
    for(let i=0;i<n;i++){
      const a=2*PI*(i+.5)/n
      panel(g,a,PI/n-.024,y+1,top-y-2,r,R,8,k===6?P.olive:(i+k)%4?P.sage:P.olive)
    }
  }
  g.post(-73,-68,0,20,P.dark,0,12)
  g.post(24,29,0,41,P.brass,0,16,0,37)
  g.post(30,35,0,36,P.ink,0,16,0,30)
}
function flashCage(g){
  // Short bright diffuser inside a pair of overhanging eight-sided bumpers.
  g.post(-74,34,0,31,P.rubber,0,16)
  for(const y of [-76,26]){
    g.post(y-6,y+6,0,47,P.steel,0,8)
    g.post(y-2,y+3,0,48,P.silver,0,8)
  }
  for(const y of [-61,-41,-21,-1,19]){
    g.post(y-6,y+6,0,32.6,P.glass,0,16)
    g.post(y-3,y+3,0,33.2,P.mint,0,16)
  }
  for(let i=0;i<8;i++){
    const a=(i+.5)*PI/4
    const x=41*cos(a),z=41*sin(a)
    g.post(-74,30,x,5.7,P.silver,0,8,z)
    g.post(-83,-78,x,4.5,P.ink,0,6,z)
    g.post(28,34,x,4,P.ink,0,6,z)
    for(const y of [-69,-31,10])panel(g,a,PI/8,y,15,43,43,3,P.ice)
  }
  for(const y of [-68,-27,12])g.post(y,y+5,0,45,P.chrome,41,16)
  g.post(32,40,0,32,P.grey,0,12,0,24)
}
function smokeTin(g){
  g.post(-100,32,0,37,P.teal,0,20)
  g.post(-103,-96,0,40,P.dark,0,20)
  g.post(-95,-82,0,37.8,P.rubber,0,20)
  for(const y of [-99,-84,-77,8,15,28])g.post(y,y+3,0,39.5,P.chrome,0,20)
  g.post(18,28,0,38,P.silver,0,20)
  g.post(31,41,0,36,P.steel,0,16,0,22)
  for(let i=0;i<12;i++){
    const a=2*PI*i/12
    panel(g,a,.165,-74,31,38,38,2,i%2?P.ink:P.grip)
  }
  for(const s of sides){
    g.box(0,-16,36*s,27,40,2.5,P.ink,4)
    for(let i=0;i<3;i++){
      const x=6*i-6
      g.line(x,-29,x+3,-18,38*s,3,1,P.bright)
      g.line(x+3,-18,x-2,-10,38*s,3,1,P.bright)
      g.line(x-2,-10,x+1,-3,38*s,3,1,P.bright)
    }
    for(let i=0;i<4;i++)g.box(s*37,-21+i*7,0,1.7,3,14,P.ice)
  }
}
function bottle(g){
  g.post(-83,-73,0,36,P.bottle,0,16,0,46)
  g.post(-73,-4,0,46,P.resin,0,16)
  g.post(-4,13,0,46,P.honey,0,16,0,24)
  g.post(13,40,0,22,P.bottle,0,14)
  for(const y of [-81,-70,-6])g.post(y,y+5,0,48,P.ink,0,16)
  g.post(-69,-65,0,47,P.bronze,0,16)
  for(const y of [18,25,34])g.post(y,y+4,0,24,P.bronze,0,14)
  for(let i=0;i<6;i++){
    const a=PI*i/3
    panel(g,a,.08,-72,69,48,48,5,P.grip)
    panel(g,a,.08,-3,16,48,24,4,P.chrome)
    panel(g,a+.13,.026,-60,43,47,47,1.5,P.honey)
  }
  for(const s of sides){
    g.plate([-20,-51,0,-17,20,-51],45.9*s,2.2,P.ochre)
    g.plate([-14,-48,0,-24,14,-48],47.5*s,1.3,P.black)
    g.plate([-7,-42,-5,-36,0,-31,6,-39,4,-45,-3,-45],48.5*s,1,P.amber)
    for(let i=0;i<3;i++)g.box(-10+i*10,-57,46*s,6,3,2,P.brass)
  }
}
function speaker(g){
  // A compact squared shell and two broad resonators; the decoy stays
  // readable on the ground even after its handle disappears behind it.
  g.box(0,-7,0,94,78,71,P.rubber,16)
  g.box(0,-9,0,103,54,70,P.ochre,12)
  g.box(0,-7,0,80,79,74,P.ink,8)
  g.box(0,30,0,76,16,64,P.ochre,6)
  for(const s of sides){
    g.box(44*s,-13,0,18,48,77,P.grip,6)
    g.dial(37*s,10,0,-7,36,P.ink,0,16)
    g.dial(42*s,3,0,-7,33,P.ochre,30,16)
    g.dial(42*s,3,0,-7,27,P.grey,24,16)
    g.dial(43*s,3,0,-7,22,P.rubber,0,16)
    for(let i=-3;i<=3;i++)g.box(5*i,-7,45*s,2.7,26-Math.abs(i)*5,2,i?P.grey:P.amber,1)
    for(const x of [-40,40])for(const y of [-29,1])g.screw(x,y,39*s,3.8)
    g.box(29*s,-49,0,22,10,71,P.grip,3)
  }
}
const bodies={he:castShell,flash:flashCage,smoke:smokeTin,fire:bottle,decoy:speaker}
export function canister(id,g){
  const paint={he:P.sage,flash:P.ice,smoke:P.teal,fire:P.rust,decoy:P.ochre}[id]
  bodies[id](g)
  // The hinge and tether socket stay on the shell. Only the independent
  // ring moves with the pulling hand.
  g.post(34,43,0,24,P.rubber,0,16,0,23)
  g.post(43,47,0,26,P.steel,0,16)
  g.post(47,54,0,25,paint,0,16,0,23)
  g.post(54,62,0,23,P.ink,0,16)
  g.box(7,66,0,64,14,25,P.grey,3.2)
  g.box(23,72,0,70,5,17,P.silver,1.8)
  g.dial(0,30,29,65,8.3,P.dark,0,12)
  g.barrel(-29,-17,59,6,P.bronze,2.6,10,9)
  g.box(51,66,0,21,11,24,P.grey,3)
  g.box(60,20,0,10,89,20,P.dark,4)
  for(const s of sides){
    g.screw(29,65,15.2*s,5,P.silver)
    g.line(50,66,62,44,11.5*s,6,3,P.chrome)
    g.line(62,45,62,-19,11.6*s,4,3,P.grey)
    g.box(62,-21,12*s,7,7,2.6,paint,2)
    g.box(-4,66,12.8*s,21,5,1.2,P.black)
    for(let i=0;i<3;i++)g.line(i*6-10,64,i*6-7,68,13.6*s,2,.6,paint)
  }
}
export function stun(g){
  g.box(29,32,0,141,49,65.6,P.grip,8)
  g.box(19,77,0,124,6,44,P.dark,2)
  for(const s of sides){
    const z=34*s
    g.barrel(90,106,37,15,P.steel,0,12,19*s)
    g.barrel(106,119,37,12,P.brass,0,12,19*s)
    g.barrel(119,129,37,11.5,P.dark,7.5,12,19*s)
    g.barrel(126,129,37,5,P.mint,0,10,19*s)
    g.box(-4,43,z,74,37,2,P.dark,5)
    g.box(-4,43,35.4*s,49,21,1.3,P.black,3)
    for(let i=0;i<4;i++)g.box(-19+10*i,43,36.4*s,6,13,.8,P.mint)
    for(const x of [-35,28])g.screw(x,43,35.2*s,3.6)
    for(let i=0;i<4;i++)g.line(54+i*10,21,61+i*10,50,z,4.4,3,i===0?P.amber:P.ochre)
    for(let i=0;i<6;i++)g.line(-15-i*4,1-i*16,0-i*4,-6-i*16,21*s,6,3,P.grip)
  }
}
export function blade(g){
  for(const s of sides){
    g.plate([54,22,217,11,293,65,208,25],6.2*s,1.3,P.bright)
    g.plate([56,42,208,24,278,59,218,42,54,67],6.8*s,1.2,P.steel)
    g.line(69,57,196,38,7.6*s,3.4,1,P.black)
    g.line(68,54,196,35,7.6*s,1.5,1,P.silver)
    for(let i=0;i<9;i++)g.line(70+6*i,63-i*.42,73+6*i,69-i*.46,6*s,2.7,3,P.rubber)
    g.box(-20,46,16.5*s,126,36,3,P.woodDark,6)
    for(let i=0;i<8;i++)g.line(-77+i*14,36,-66+i*14,59,18.5*s,7,2,P.wood)
    for(const x of [-67,23]){
      g.dial(20*s,2,x,46,7.5,P.brass,0,12)
      g.screw(x,46,21.5*s,4.6,P.ink)
    }
    g.dial(20*s,2,50,46,13,P.bronze,0,12)
    g.dial(21.5*s,1.4,50,46,8.5,P.dark,0,8)
    g.plate([44,46,50,41,56,46,50,51],22.6*s,.9,P.brass)
  }
  g.dial(0,14,-107,53,13,P.chrome,8,16)
  g.box(47,46,0,11,90,39,P.bronze,4)
}

// A shallow curved plate carrier, divided webbing, shoulder buckles and
// separate pouches. The open neck preserves the cast's hair and collars.
function vest(g){
  for(const s of sides){
    g.box(125*s,129,0,68,159,139,P.strap,12)
    g.box(125*s,159,48,63,31,59,P.grey,6)
    g.box(125*s,159,64,41,13,30,P.black,3)
    g.box(152*s,-24,0,94,204,187,P.strap,14)
    for(let i=0;i<4;i++)g.box(158*s,47-43*i,0,95,24,194,P.canvas,4)
  }
  g.box(0,-1,-83,304,334,62,P.canvas,28)
  g.box(0,-21,73,336,335,76,P.canvas,35)
  g.plate([-139,-150,139,-150,139,73,91,127,-91,127,-139,73],114,22,P.strap)
  g.box(0,66,127,194,50,7,P.grip,8)
  g.box(0,66,133,148,31,6,P.black,5)
  for(const s of sides)for(let j=0;j<3;j++)g.line(17*s+j*17*s,74,24*s+j*17*s,57,137,8,5,P.silver)
  for(let i=-1;i<=1;i++){
    const x=i*99
    g.box(x,-66,130,92,148,55,P.strap,10)
    g.box(x,-63,151,78,132,35,P.canvas,7)
    g.box(x,-35,168,82,55,12,P.grip,9)
    g.box(x,-49,177,22,92,8,P.strap,2)
    g.screw(x,-66,182,8,P.chrome)
    for(let j=0;j<4;j++)g.box(x,-115+j*59,-112,86,33,18,P.strap,4)
  }
  for(let i=-4;i<=4;i++)g.box(i*43,-156,110,34,18,24,P.steel,2)
}
function helmet(g){
  // Elliptic shell with a real hollow underside and a reinforced edge.
  const ring=(t,shrink,c)=>{
    const a=g.xyz.length/3
    for(let j=0;j<32;j++){
      const p=2*PI*j/32,r=sin(t)*shrink
      g.vertex(187*r*cos(p),168*shrink*cos(t)-34+Math.pow(sin(t),8)*sin(p)*30,214*r*sin(p),c)
    }
    return a
  }
  const join=(a,b)=>{
    for(let i=0;i<32;i++){const j=(i+1)%32;g.quad(a+i,b+i,b+j,a+j)}
  }
  let outer=ring(.026,1,P.sage),inner=ring(.026,.91,P.strap)
  for(let j=1;j<=10;j++){
    const a=ring(j*PI*.052,1,P.sage),b=ring(j*PI*.052,.91,P.strap)
    join(outer,a);join(b,inner);outer=a;inner=b
  }
  join(outer,inner)
  g.post(128,136,0,18,P.olive)
  g.post(133,139,0,10,P.chrome)
  g.box(0,9,200,80,69,28,P.steel,12)
  g.box(0,9,219,50,49,12,P.dark,6)
  g.box(0,12,228,30,13,8,P.black)
  for(const s of sides){
    g.box(135*s,-69,0,65,135,153,P.strap,24)
    g.box(164*s,-67,0,41,111,119,P.olive,17)
    g.box(177*s,-48,0,31,25,142,P.steel,8)
    g.box(168*s,1,0,39,24,161,P.ink,5)
    for(const z of [-49,0,49])g.box(188*s,-47,z,15,18,22,P.silver,5)
    g.line(130*s,-86,59*s,-179,45,19,11,P.strap)
    g.box(43*s,-180,45,57,20,17,P.rubber,4)
    g.screw(132*s,13,150,11,P.steel)
    g.screw(23*s,-9,218,7)
  }
  g.box(0,-181,45,45,25,21,P.chrome,4)
}
function toolkit(g){
  g.box(0,-2,0,372,245,95,P.strap,24)
  g.box(0,-2,31,361,233,58,P.sage,20)
  g.box(0,-2,60,325,196,11,P.olive,20)
  g.box(0,154,0,139,28,39,P.grip,11)
  for(const s of sides){
    g.box(s*65,127,0,24,57,29,P.steel,8)
    g.box(s*121,106,38,52,53,45,P.black,7)
    g.box(s*121,105,63,39,40,14,P.chrome,5)
    g.box(s*121,98,71,25,14,6,P.grip)
    g.box(s*146,-22,75,18,145,20,P.strap,4)
    for(let i=-1;i<=1;i++)g.screw(s*146,i*52-22,86,5)
    g.line(s*80,-74,s*19,21,84,22,22,P.grey)
    g.line(s*81,-81,s*45,-26,86,31,29,s<0?P.ochre:P.grip)
    g.line(0,11,s*30,64,83,14,17,P.silver)
  }
  g.dial(85,27,0,16,19,P.ink,0,12)
  g.screw(0,16,99,11,P.bright)
  for(let i=0;i<3;i++)g.box(90,16+i*15,68,39,8,5,i?P.black:P.amber)
}
const patterns={vest,helmet,kit:toolkit}
export function equipment(id){
  if(!Object.hasOwn(patterns,id))return
  const g=new Forge()
  patterns[id](g)
  return {id,body:g.record(),sight:0,magX:0,fore:0,tip:[0,0,0],accent:'718292'}
}
