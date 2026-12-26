import {SETS} from '../direction.js'
import {seeded} from '../../classic/sculpt.js'

// Backdrops are built out of the original pavilion, village and parade sets.
// Only the back and sides have tall pieces. The near boundary stays low.
export function scenery(id,props){
  const cfg=SETS[id],put=props.put.bind(props),rand=seeded(id.charCodeAt(0)*700+id.length)
  const T=Math.PI,night=['moon','opera','rain'].includes(cfg.sky)
  const porch=(x,z,r=0,s=.9)=>put('t/inn',x,-.15,z,s,r)
  const root=(x,z,r=0,s=.86)=>put('t/home',x,-.17,z,s,r)
  const gate=(x,z,s=1)=>put('t/gate',x,-.04,z,s)
  const lights=(x,z,h=4,s=1)=>{
    put('p/festoon',x,h,z,s)
    if(night)for(const side of [-1,1])props.glow(x+side*1.59*s,h-1.01*s,z+.27,1.74*s,'#ff9f50',.32)
  }
  const lamps=(x,z,sz=.8)=>{
    put('l/lampPost',x,0,z,sz)
    if(night)props.glow(x,3.4*sz,z,2.15*sz,'#ff993a',.34)
  }
  const tree=(x,z,h=1)=>put(cfg.sky==='river'?'l/cypress':'t/pine',x,-.16,z,h)
  const roof=(x,z,k=1)=>put('t/gables',x,-.3,z,k)
  const fence=(z,w=10,raised=0)=>{
    for(let i=-w;i<w;i+=2)put('p/rail',i+1,raised,z)
  }
  const sideRail=(w,lo,hi,h=.93)=>{
    for(const d of [-1,1])for(let i=lo;i<hi;i+=2)put('p/rail',w*d,0,i+1,[1,h,1],T/2)
  }
  const far=(span,z=-13,base=-1.05)=>{
    for(let i=-3;i<=3;i++){
      const x=i*6.38-1
      if(Math.abs(x)<=span)continue
      put(i%2?'t/balcony':'t/courtyard',x,base,z-rand()*2,.82+.31*rand(),.24*(rand()-.5))
    }
  }
  const booths=(w=11.35,d=6.3)=>{
    for(const side of [-1,1])for(let j=-2;j<=2;j++){
      const z=j*d*.73
      put(j%2?'t/vermilion':'t/indigo',w*side,0,z,1.05,-side*T/2)
      if(j!==2)put('t/crate',(w-1.35)*side,0,z+1.5,.73,.3)
    }
  }
  const stage=(z=-8)=>{
    put('p/playhouse',0,-.65,z-2,.9)
    porch(9.2,z-1);porch(-9.2,z-1)
    for(const side of [-1,1]){
      put('l/speaker',side*8.96,.09,z+2,.5,-side*.25)
      put('p/drum',side*9.05,.667,z+4,1.15)
      put('l/guardian',side*9.42,0,z+1,.82)
    }
  }
  const hall=(z=-7.7)=>{
    for(let i=-3;i<=3;i++){
      put('shutter',3*i,0,z,1.04,0,night?'#ffbe64':'#e7b779')
      put('p/pole',i*3+1.51,0,z-.33,.8)
    }
    for(const d of [-1,1]){
      for(let i=0;i<5;i++)put('shutter',10.64*d,0,z+1.44+3*i,1.04,-d*T/2,night?'#d48e4e':'#f8c577')
      root(d*12,z+8,-d*T/2)
      lights(d*6,z+.3,4.5,1)
    }
    put('t/theatre',0,-1.2,z-5.45,1.1)
    fence(7.35,10,-.36)
  }
  const courtyard=(w=10.48,z=-7.91)=>{
    far(0)
    for(const d of [-1,1]){
      put('t/garden',w*d*.73,0,z,1.28)
      tree(d*(w-.91),z-.89,.94)
      tree(d*(w+.35),z+2,1.26)
      lamps(d*(w-.8),z+1)
      put('t/bench',d*(w-.62),.02,4.4,1.24,-d*.5*T)
      root(d*(w+2.1),.75,-d*T/2,1.14)
    }
    sideRail(w,z+2.1,6.6)
    fence(7.35,10,-.24)
  }
  switch(id){
    case 'album':
      gate(0,-7.62,1.04);courtyard()
      put('t/snowman',-6.67,0,-6.66,.81,.21)
      put('p/drum',6.95,.514,-6.62,.87)
      lights(0,-7.2,4.32)
      break
    case 'minds':
      hall();put('l/teapot',-7.45,0,-5.1,.52,T*.15)
      put('l/steamer',7.26,.42,-5.3,.73);lights(0,-6.52,4.4)
      break
    case 'mime':
      far(7);stage(-7.2);sideRail(9.64,-3.5,6.6);fence(6.8)
      for(const d of [-1,1])lights(d*6,-7,4.52)
      break
    case 'thread':
      gate(0,-8,.83);booths(11.1);far(0,-11)
      put('mirror',0,0,-6.34,1.34)
      for(const d of [-1,1]){lights(d*5.8,-6.72);put('p/rail',d*4.58,.055,-6.64,[2.8,.87,1])}
      fence(6.94)
      break
    case 'seats':case 'auction':case 'harvest':
      hall(-7.4)
      for(const k of [-1,1]){
        put(id==='auction'?'p/treasure':'l/fruit',7.6*k,0,-5.31,id==='auction'?1:.73)
        put(id==='harvest'?'safe':'l/porcelain',8.81*k,.1,1,.85)
      }
      break
    case 'carry':
      for(let j=0;j<4;j++)root(-7.3,7.5-j*6,Math.PI/2,1.07)
      for(let j=0;j<4;j++)porch(18.31,8.1-j*6.16,-T/2)
      for(let j=0;j<2;j++)put('t/vermilion',12.38,0,6.5-j*5.5,.98,-T/2)
      for(let j=0;j<4;j++)root(-3+j*6.4,-13.3,.05)
      gate(12.86,-10.45,.69);tree(15,-10.54)
      put('t/garden',1.95,.04,10.5,[3,.15,1])
      break
    case 'lion':
      far(0,-18.5);gate(0,-16.3,1.11)
      for(const d of [-1,1]){
        for(let j=-2;j<=2;j++){
          put('p/deck',7.6*d,-.36,4*j,[1,1,1])
          lamps(6.75*d,4*j,.61)
          put('p/rail',5.7*d,-.35,4*j-1,[2,1,1],T/2)
        }
        for(let i=0;i<5;i++)root(10.7*d,-15+6.24*i,-d*T/2)
        put('p/barge',4.28*d,-1.58,-9.5,.49,d*.38)
      }
      break
    case 'kite':
      far(7,-16)
      for(const d of [-1,1]){
        tree(10.4*d,-3.34,1.33);tree(11*d,2.51,1.22);lamps(9.38*d,4.82)
        put('t/bench',d*8.78,0,.36,1.04,-d*1.49)
        for(let i=0;i<9;i++)tree((5.8+rand()*17)*d,-11.1-rand()*7,.81+rand())
      }
      fence(-7.4,12);fence(7.18,10,-.35)
      break
    case 'boat':
      // Both banks and their foam travel past the ferry in the river view.
      put('t/arcade',0,-1.4,-22,1.5)
      break
    case 'snowball':
      for(let i=-4;i<=3;i++)for(const k of BOTH)tree((8.3+rand()*1.5)*k,i*3.86,.7+rand()*.76)
      far(0,-19.8);gate(0,-16.19)
      sideRail(7.75,-15,15,.685)
      break
    case 'fog':
      far(0,-10.63);sideRail(9.12,-7.1,7.1)
      lamps(-9.35,-5.3,.85);lamps(9.35,-5.3,.85)
      fence(7.5,10,-.33)
      break
    case 'couplet':case 'print':case 'leaks':case 'weigh':
      hall(id==='leaks'?-6.1:-7.45)
      if(id==='print'||id==='couplet'){
        for(const d of BOTH){
          put('brush',d*8.9,.22,1.08,2.28,0,undefined,Math.PI/2,.18)
          put('seal',d*9.2,0,-2,1.57)
        }
      }
      break
    case 'shadow':
      stage(-11);put('proscenium',0,0,-5.46,1.37);sideRail(10.3,-3,6)
      for(const d of BOTH)put('paperLamp',9.95*d,.08,-3.9,1.49)
      break
    case 'kitchen':
      hall(-7.55)
      put('l/teapot',-7.77,.01,-4.95,.462)
      put('l/steamer',7.42,.21,-4.45,.62)
      break
    case 'tracks':
      far(0,-11.83);sideRail(9.29,-6.66,6.32)
      for(const side of BOTH){
        put('t/warehouse',side*13.2,-.21,-3.5,.895,-side*1.57)
        for(let i=0;i<3;i++)put('l/crates',side*10.6,0,i*2,.88)
      }
      fence(7.55,10)
      break
    case 'lids':
      far(0,-12,.06)
      put('p/deck',0,.069,-12.82,[1.04,.62,1.98])
      for(const d of BOTH){
        for(let j=0;j<3;j++)put('l/gardenWall',d*10.7,-.35,-5+j*5.2,.864,-d*1.57)
        put('t/inn',5.46*d,-.23,-8.56,.98)
        tree(1.86*d,-7.35,.79);lamps(7.86*d,-5.58,.75)
      }
      break
    case 'lamps':
      far(0,-15.2)
      for(const side of BOTH)for(let j=-2;j<=2;j++){
        root(13.5*side,5.78*j,-side*T/2)
        put('p/rail',10.94*side,.09,j*5.78,[2.7,.78,1],T/2)
      }
      break
    case 'ink':case 'dragon':
      courtyard(11.65,-8.99);gate(0,-8.65)
      for(const d of BOTH){lights(d*6.7,-8.19);put('p/drum',d*10.9,.76,-4.26,1.23)}
      break
    case 'volley':
      for(const d of BOTH){
        for(let i=-2;i<=2;i++)roof(13.28*d,-3+i*6.1,1.24)
        for(let j=0;j<4;j++)put('t/home',(-1.55-j*5.65)*d,-2.4,-9.95,.9)
        put('l/lampPost',9.05*d,0,-6.57,.884)
      }
      far(0,-18.4)
      break
    case 'curling':
      for(const d of BOTH)for(let j=-2;j<=1;j++){
        tree(d*9.56,6.3*j,1.21);root(d*12.2,6.3*j+2.85,-d*T/2,1.22)
        lamps(d*8.77,6.3*j+2.52,.79)
      }
      gate(0,-12.66,1.2);far(0,-17.2)
      fence(-10.48,10);fence(9.93,10,-.31)
      break
    case 'bridge':
      // The rear houses sit on the far quay, outside both boards.
      far(0,-13,.08)
      put('p/deck',0,.089,-15.63,[11.2,1.08,3.25])
      for(const d of BOTH){
        put('p/deck',d*8.58,0,0,[1.06,1.3,3.04])
        put('t/gate',d*9.1,0,0,.76,T/2)
        put('l/holdLow',d*11.53,-.36,-5.83,1.21)
        tree(d*9.37,-3.61);lamps(d*7.12,-4.88)
      }
      break
    case 'gifts':
      booths(11.59);gate(0,-8);far(0,-13);lights(0,-7)
      for(const d of BOTH)put('stall',6.34*d,0,-7.1,1,0,d<0?'#c33e38':'#318699')
      fence(6.62);break
    case 'stalls':
      far(0,-10.45);tree(-9,-3.8);tree(9,-3.8);sideRail(9,-3,5.9)
      fence(6.41,10,-.38)
      break
    case 'windows':
      for(let i=-3;i<=3;i++){
        root(i*5.05,-9.87,.044,.716)
        roof(i*5.4+1,-13.57)
      }
      for(const d of BOTH){
        porch(d*11.6,-3.6,-d*T/2,1.14)
        for(const z of [1.6,4.48])tree(9.98*d,z,1.14)
      }
      fence(6.23)
      break
  }
}
const BOTH=[-1,1]
