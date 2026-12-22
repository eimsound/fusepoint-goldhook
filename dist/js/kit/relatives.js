// Bodies of the ten relatives. Each is one skinned geometry: body, clothes, hat,
// eyes, brows and every mouth shape. Bones do all the acting, so a relative is a
// single draw call. They face +x, their right hand is on +z, feet at y = 0.
import * as THREE from '../../vendor/three.js'
import {KIT} from './materials.js'
import {Build,coarse,ball,box,capsule,cone,cyl,dome,fluff,lathe,lumpy,plane,ring,sheet,flip,slab,tube,warp} from './build.js'

const TAU=Math.PI*2,H=Math.PI/2
const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t)}
const times=(n,f)=>{for(let i=0;i<n;i++)f(i,i/n)}
const SKIN='#f3bf97',DARK='#1a1215',GOLD='#ecb850'

// name, parent, bind position
const HEAD=1.27,SH=.9
const RIG=[['body',null,0,0,0],['pivot','body',0,.7,0],['hips','pivot',0,.46,0],['butt','hips',-.17,.45,0],['torso','hips',0,.5,0],['belly','torso',.12,.62,0],
  ['back','torso',-.24,.8,0],['tail','back',-.42,.72,0],['scarf','torso',.16,.95,.1],['scarf2','scarf',.24,.74,.14],
  ['head','torso',0,1.0,0],['hat','head',0,1.45,0],['tip','hat',0,1.62,0],['earL','hat',0,1.4,-.32],['earR','hat',0,1.4,.32],
  ['beard','head',.24,1.1,0],['beard2','beard',.27,.94,0],['specs','head',.3,1.3,0],['snot','head',.33,1.19,.03],
  ['eyeL','head',.242,1.3,-.125],['eyeR','head',.242,1.3,.125],['lidL','head',.242,1.3,-.125],['lidR','head',.242,1.3,.125],['spinL','head',.242,1.3,-.125],['spinR','head',.242,1.3,.125],['joyL','head',.242,1.3,-.125],['joyR','head',.242,1.3,.125],
  ['browL','head',.29,1.415,-.125],['browR','head',.29,1.415,.125],
  ['smile','head',.27,1.13,0],['laugh','head',.27,1.13,0],['gasp','head',.27,1.13,0],['grit','head',.27,1.13,0],['wavy','head',.27,1.13,0],['smirk','head',.27,1.13,0],
  ['armL','torso',0,SH,-.29],['foreL','armL',0,.7,-.29],['handL','foreL',0,.52,-.29],['armR','torso',0,SH,.29],['foreR','armR',0,.7,.29],['handR','foreR',0,.52,.29],
  ['legL','hips',0,.42,-.13],['shinL','legL',0,.24,-.13],['footL','shinL',0,.08,-.13],['legR','hips',0,.42,.13],['shinR','legR',0,.24,.13],['footR','shinR',0,.08,.13],
  ['halo','head',0,1.78,0],['star0','halo',.4,1.78,0],['star1','halo',-.2,1.78,.346],['star2','halo',-.2,1.78,-.346],
  // Not a joint: its matrix carries frost, flash, ghost and heat to the shader.
  ['mood',null,0,0,0]]
export const MOOD_BONE=RIG.length-1
const INDEX=Object.fromEntries(RIG.map((r,i)=>[r[0],i]))
export const MOUTHS=['smile','laugh','gasp','grit','wavy','smirk']

const fx=(y,z,g=.004)=>.31*Math.sqrt(Math.max(.03,1-((y-HEAD)/.32)**2-(z/.34)**2))+g
// Skin weights: clothes follow the body without a cloth solver.
const W={
  torso:v=>{const t=smooth(.4,.62,v.y),f=smooth(.14,.34,v.x)*smooth(.36,.5,v.y)*smooth(.88,.68,v.y)*.75;return [['hips',(1-t)*(1-f)],['torso',t*(1-f)],['belly',f]]},
  skirt:v=>{const t=smooth(.42,.6,v.y),k=smooth(.44,.08,v.y)*.8*(1-t),s=smooth(-.1,.1,v.z);return [['hips',(1-t)*(1-k)],['torso',t],['legR',k*s],['legL',k*(1-s)]]},
  arm:s=>v=>{const t=smooth(.77,.64,v.y),h=smooth(.93,1.0,v.y);return [['arm'+s,(1-t)*(1-h)],['fore'+s,t],['torso',h]]},
  leg:s=>v=>{const t=smooth(.3,.18,v.y);return [['leg'+s,1-t],['shin'+s,t]]},
  scarf:v=>{const t=smooth(.86,.66,v.y);return [['scarf',1-t],['scarf2',t]]},
  beard:v=>{const t=smooth(1.02,.86,v.y);return [['beard',1-t],['beard2',t]]},
  hat:v=>{const t=smooth(1.6,1.72,v.y);return [['hat',1-t],['tip',t]]}
}
const both=f=>{for(const [s,k] of [['L',-1],['R',1]])f(s,k)}

class Tailor{
  constructor(b,o){this.b=b;Object.assign(this,{gx:1,gz:1.06,shoulder:.3,skin:SKIN,...o})}
  // Radius of the coat at height y, for buttons and trim.
  reach(y){const p=this.profile;for(let i=1;i<p.length;i++)if(y<=p[i][1]){const t=(y-p[i-1][1])/(p[i][1]-p[i-1][1]||1);return (p[i-1][0]+(p[i][0]-p[i-1][0])*t)*this.gx}return p.at(-1)[0]*this.gx}
  coat(profile,look,o={}){
    this.profile=profile;const long=profile[0][1]<.3
    this.b.add(lathe([[0,profile[0][1]+.03],...profile],34,22),look,{scale:[this.gx,1,this.gz],skin:long?W.skirt:W.torso,...o});return this
  }
  // A strap down the front, with buttons.
  placket(y0,y1,look,o={},{n=4,button='gold',size=.026,w=.026}={}){
    const p=[];times(7,i=>{const y=y0+(y1-y0)*i/6;p.push([this.reach(y)+.006,y,0])})
    if(w)this.b.add(tube(p,w,10,6,.35),look,{skin:W.torso,...o})
    times(n,i=>{const y=y0+(y1-y0)*(i+.5)/n;this.b.add(ball([size*.6,size,size],8),button,{skin:W.torso,at:[this.reach(y)+.022,y,0],...o.button})});return this
  }
  hem(y,r,look,o={},t=1){this.b.add(ring(this.reach(y),r,26,7),look,{at:[0,y,0],scale:[1,t,this.gz/this.gx],skin:y<.4?W.skirt:W.torso,...o});return this}
  sleeves(look,o={},{r=[.135,.128,.12],cuff,cuffO={},cuffR=.03,mitt,flare=0,hand=.088}={}){
    both((s,k)=>{
      const z=k*this.shoulder,skin=W.arm(s)
      this.b.add(tube([[0,.97,z*.72],[0,.89,z],[0,.72,z*1.02],[0,.55,z*1.02]],[r[0]*.92,r[0],r[1],r[2]+flare],11,12),look,{skin,...o})
      if(cuff)this.b.add(cuff==='fur'?fluff(r[2]*.86+flare,cuffR*1.5,14,{tufts:1.4}):ring(r[2]+flare-.006,cuffR,16,7),cuff,{at:[0,.55,z*1.02],bone:'fore'+s,...cuffO})
      const m=mitt?{look:mitt.look||'knit',o:mitt}:{look:'skin',o:{color:this.skin}}
      this.b.add(ball([hand,hand*1.08,hand*.92],12),m.look,{at:[.005,.475,z*1.02],bone:'hand'+s,uv:mitt?[8,5]:0,rep:1,...m.o});this.b.add(ball([hand*.42,hand*.6,hand*.4],8),m.look,{at:[hand*.8,.505,z*1.02-k*hand*.35],rot:[0,0,-.5],bone:'hand'+s,uv:mitt?[4,3]:0,rep:1,...m.o})
    });return this
  }
  legs(look,o={},{r=[.15,.12,.1],shoe='rubber',shoeO={},sole='#efe6d6',big=1,boot=0}={}){
    this.b.add(ball([.24*this.gx,.15,.27*this.gz],18),look,{at:[-.01,.43,0],bone:'hips',...o})
    both((s,k)=>{
      const z=k*.13;this.b.add(tube([[0,.45,z],[0,.24,z],[0,.09,z]],r,8,11),look,{skin:W.leg(s),...o})
      if(boot)this.b.add(tube([[0,boot,z],[0,.1,z]],[r[2]+.026,r[2]+.012],4,11),shoe,{bone:'shin'+s,...shoeO})
      this.b.add(warp(ball([.155*big,.092*big,.102*big],16),v=>{if(v.y<-.03)v.y=-.03-(v.y+.03)*-.3;v.y+=Math.max(0,-v.x)*.12}),shoe,{at:[.05,.075,z],bone:'foot'+s,...shoeO});this.b.add(cyl(.15*big,.156*big,.034,18),'rubber',{color:sole,scale:[1,1,.68],at:[.05,.021,z],bone:'foot'+s})
    });return this
  }
  bum(look,o={}){for(const k of [-1,1])this.b.add(ball([.13,.145,.135],16),look,{at:[-.17*this.gx,.45,k*.105],bone:'butt',...o});return this}
  head({nose=.05,noseO={},blush='#ef7f6e',ears=true,lash,lips,brow='#2a1a16',browW=.017,lid,stubble,jaw=0,pupil=1}={}){
    const b=this.b,skin=this.skin,p=new THREE.Color(blush),c0=new THREE.Color(stubble||skin)
    b.bone='head'
    b.add(warp(ball([.31,.32,.34],37),v=>{const d=smooth(.02,-.28,v.y);v.z*=1+jaw*d;v.x*=1+jaw*.5*d;v.z+=Math.sign(v.z)*.012*smooth(.0,.2,v.x)*smooth(.12,-.1,v.y)}),'skin',{color:skin,at:[0,HEAD,0],tint:(v,c)=>{
      const q=Math.exp(-((v.y-1.185)**2+(Math.abs(v.z)-.2)**2)*150)*smooth(.05,.16,v.x);c.lerp(p,q*.62);if(stubble)c.lerp(c0,smooth(1.21,1.12,v.y)*smooth(-.1,.12,v.x)*.45);c.multiplyScalar(1-.3*smooth(1.08,.97,v.y))}})
    if(ears)for(const k of [-1,1])b.add(ball([.05,.078,.034],10),'skin',{color:skin,at:[-.01,1.25,k*.335]})
    b.add(ball([nose,nose*.92,nose*1.08],12),'skin',{color:'#f0a686',at:[fx(1.225,0)+nose*.35,1.225,0],...noseO})
    both((s,k)=>{
      const e=[.242,1.3,k*.125]
      b.add(ball(.083,20),'porcelain',{at:e,color:'#fffdf8',rough:.12});b.add(ball([.022,.047*pupil,.047*pupil],18),'glossy',{at:[e[0]+.07,e[1],e[2]],bone:'eye'+s});b.add(ball([.008,.016,.016],8),'porcelain',{at:[e[0]+.091,e[1]+.018,e[2]+.015],glow:.8,bone:'eye'+s});b.add(ball([.006,.008,.008],6),'porcelain',{at:[e[0]+.091,e[1]-.016,e[2]-.014],glow:.4,bone:'eye'+s})
      b.add(new THREE.SphereGeometry(.09,14,4,0,TAU,0,H*1.02),'skin',{color:lid||'#e9ab84',at:e,bone:'lid'+s})
      if(lash)b.add(tube([[e[0],e[1]+.004,e[2]-.1],[e[0]+.078,e[1]+.002,e[2]-.05],[e[0]+.1,e[1],e[2]],[e[0]+.078,e[1]+.002,e[2]+.05],[e[0],e[1]+.03,e[2]+k*.115]],[.008,.012,.013,.012,.006],10,5),'glossy',{bone:'lid'+s})
      const sp=[];times(24,i=>{const t=i/25,a=t*TAU*2.2,r=.008+t*.062;sp.push([e[0]+.088-t*t*.026,e[1]+Math.sin(a)*r,e[2]+Math.cos(a)*r])});b.add(tube(sp,.0085,30,3),'glossy',{bone:'spin'+s})
      b.add(tube([[e[0]+.07,e[1]-.022,e[2]-.066],[e[0]+.094,e[1]+.03,e[2]-.03],[e[0]+.097,e[1]+.042,e[2]],[e[0]+.094,e[1]+.03,e[2]+.03],[e[0]+.07,e[1]-.022,e[2]+.066]],[.008,.014,.015,.014,.008],12,6),'glossy',{bone:'joy'+s})
      const bz=[-.068,0,.068].map(z=>e[2]+z);b.add(tube(bz.map((z,i)=>[fx(1.4,z)+.016,1.405+(i===1?.018:0),z]),k<0?[.55*browW,browW,browW*.9]:[browW*.9,browW,.55*browW],8,7),browW>.024?'fur':'knit',{color:brow,wear:brow,bump:.3,bone:'brow'+s})
    })
    const M=[],lip=lips||'#6a2018';for(let i=0;i<7;i++)M.push((i/6-.5)*2)
    b.add(tube(M.map(t=>{const z=t*.1,y=1.155-.05*(1-t*t);return [fx(y,z),y,z]}),lips?[.008,.02,.024,.02,.008]:[.007,.0125,.0135,.0125,.007],14,6),'skin',{color:lip,wear:lip,rough:.3,bone:'smile'})
    b.add(tube(M.map(t=>{const z=t*.09+.02,y=1.125+Math.max(0,t)*t*.05;return [fx(y,z),y,z]}),lips?[.007,.02,.022,.016,.006]:[.006,.012,.0135,.012,.007],14,6),'skin',{color:lip,wear:lip,rough:.3,bone:'smirk'})
    b.add(tube(Array.from({length:13},(_,i)=>{const t=i/6-1,z=t*.1,y=1.12+Math.sin(t*9)*.017;return [fx(y,z),y,z]}),lips?.016:.0125,24,6),'skin',{color:lip,wear:lip,rough:.3,bone:'wavy'})
    const X=fx(1.12,0)-.012
    b.add(warp(ball([.034,.095,.115],20),v=>{if(v.y>0)v.y*=.22;v.x-=v.z*v.z*1.5}),'lacquer',{color:'#4a0d10',wear:'#2a0508',rough:.4,at:[X,1.145,0],bone:'laugh'});b.add(warp(ball([.03,.04,.07],12),v=>{v.x-=v.z*v.z*1.4}),'skin',{color:'#ff7d86',rough:.25,at:[X+.012,1.085,0],bone:'laugh'})
    b.add(warp(box(.026,.03,.165,.01,3),v=>{v.x-=v.z*v.z*1.6}),'teeth',{at:[X+.031,1.137,0],uv:0,rep:0,bone:'laugh'});if(lips)b.add(tube([[X-.004,1.155,-.118],[X+.03,1.16,-.05],[X+.034,1.163,0],[X+.03,1.16,.05],[X-.004,1.155,.118]],.015,10,6),'skin',{color:lip,wear:lip,rough:.3,bone:'laugh'})
    b.add(ball([.03,.08,.062],16),'lacquer',{color:'#4a0d10',wear:'#2a0508',rough:.4,at:[X-.003,1.105,0],bone:'gasp'});b.add(ring(1,.2,18,6),'skin',{color:lips||'#d98a72',wear:lip,rough:.3,rot:[0,0,H],scale:[.078,.02,.06],at:[X+.017,1.105,0],bone:'gasp'})
    b.add(warp(box(.03,.076,.2,.022,3),v=>{v.x-=v.z*v.z*1.7}),'lacquer',{color:'#5a1512',at:[X+.0,1.12,0],bone:'grit'});b.add(warp(box(.03,.054,.176,.014,3),v=>{v.x-=v.z*v.z*1.7}),'teeth',{at:[X+.009,1.12,0],uv:0,rep:34,bone:'grit'})
    return this
  }
  dizzy(){times(3,i=>{const a=[[.4,0],[-.2,.346],[-.2,-.346]][i],p=[];times(10,j=>{const r=j%2?.034:.08,q=j/10*TAU;p.push([Math.sin(q)*r,Math.cos(q)*r])});this.b.add(slab(p,.035,.008),'gold',{glow:1.1,rough:.4,at:[a[0],1.78,a[1]],rot:[0,H-Math.atan2(a[1],a[0]),0],bone:'star'+i})});return this}
}

// A shell over the skull: `y0` is where the brim sits.
const cap=(rx,ry,rz,y0,cy,n=22)=>{const s=Math.acos(Math.max(-1,Math.min(1,(y0-cy)/ry)));return new THREE.SphereGeometry(1,Math.round(n*(KIT.quality==='low'?.7:.9)),7,0,TAU,0,s).scale(rx,ry,rz).translate(0,cy,0)}
const hair=(b,list,color='#211614',o={})=>{for(const [x,y,z,r,s=[1,1,1]] of list)b.add(ball([r*s[0],r*s[1],r*s[2]],12),'fur',{color,wear:'#0c0706',bump:.7,rep:9,sss:.15,rough:.5,at:[x,y,z],bone:'head',...o})}
// Hair on the back of the skull, tucked in where the face begins.
const mop=(b,color,o={},low=1.02)=>b.add(warp(ball([.335,.335,.365],24),v=>{const k=smooth(-.02,.12,v.x);v.x*=1-k*.4;v.y*=1-k*.16;v.z*=1-k*.16;v.y=Math.max(v.y,low-1.29)}),'fur',{color,wear:'#0c0706',uv:[56,2],rep:1,rough:.5,sss:.15,bump:.7,at:[-.02,1.29,0],bone:'head',...o})
// Hats seen from behind need a neck flap, or the dark hair below reads as a mouth.
const flap=(b,look,o,low=1.06)=>b.add(warp(ball([.352,.36,.385],18),v=>{const k=smooth(-.1,.06,v.x);v.x*=1-k*.5;v.y*=1-k*.2;v.z*=1-k*.2;const q=low-1.29;if(v.y<q){v.x*=1.05;v.z*=1.03;v.y=q}}),look,{at:[-.025,1.29,0],bone:'hat',...o})
const tangent=(b,x,y,z,s,ch,o)=>{const a=Math.atan2(z,x);b.add(plane(s,s),'ink',{glyph:ch,at:[x,y,z],rot:[0,H-a,0],...o})}
const spectacles=(b,{r=.098,w=.014,color='#17171c',look='glossy',shade,square=false}={})=>{
  both((s,k)=>{const z=k*.125,x=.352;const g=square?warp(ring(r,w,24,6),v=>{const m=Math.max(Math.abs(v.x),Math.abs(v.z)),l=Math.hypot(v.x,v.z);const f=1+(l/m-1)*.62;v.x*=f*.86;v.z*=f*1.08}):ring(r,w,24,6);b.add(g,look,{color,rot:[0,0,H],at:[x,1.3,z],bone:'specs'});if(shade)b.add(cyl(r,r,.012,22),'glossy',{color:shade,rough:.05,rot:[0,0,H],scale:square?[.86,1,1.08]:1,at:[x,1.3,z],bone:'specs'});b.add(tube([[x-.01,1.32,k*(.125+r*.95)],[.2,1.32,k*.335],[-.02,1.3,k*.35]],.011,8,5),look,{color,bone:'specs'})})
  b.add(tube([[.352,1.312,-.032],[.368,1.325,0],[.352,1.312,.032]],w*.9,6,6),look,{color,bone:'specs'})
}

const PEOPLE=[
  // 0 虎头娃: tiger hat bigger than the child, striped tail, running nose
  b=>{const t=new Tailor(b,{gx:1.06,gz:1.12,shoulder:.32,skin:'#f7c8a4'});b.bone='torso'
    t.coat([[.3,.33],[.36,.4],[.39,.55],[.36,.74],[.27,.9],[.16,.99],[.1,1.02]],'quilt',{color:'#df3324',wear:'#8c1512',uv:[14,6],rep:1}).hem(.35,.04,'quilt',{color:GOLD,wear:'#b57a20',pat:'plain'}).placket(.4,.93,'cloth',{color:GOLD},{n:4,button:'lacquer',size:.036})
    t.sleeves('quilt',{color:'#df3324',wear:'#8c1512',uv:[6,5],rep:1},{r:[.14,.14,.13],cuff:'fur',cuffO:{color:'#fff3e0',wear:'#d9bf9a'},mitt:{color:'#ffc64a',wear:'#c98b1e'}}).legs('quilt',{color:'#2d6d8c',wear:'#17404f',rep:9},{r:[.15,.13,.115],shoe:'tigerskin',shoeO:{rep:9},big:1.08}).bum('quilt',{color:'#df3324',wear:'#8c1512',rep:7})
    both((s,k)=>{b.add(ball([.02,.032,.032],8),'porcelain',{at:[.17,.13,k*.13-.04],bone:'foot'+s});b.add(ball([.02,.032,.032],8),'porcelain',{at:[.17,.13,k*.13+.04],bone:'foot'+s});b.add(ball(.014,6),'glossy',{at:[.192,.135,k*.13-.04],bone:'foot'+s});b.add(ball(.014,6),'glossy',{at:[.192,.135,k*.13+.04],bone:'foot'+s})})
    b.add(fluff(.19,.05,18,{tufts:1.4}),'fur',{color:'#fff3e0',wear:'#d9bf9a',at:[0,.985,0],scale:[1,1,1.1],bone:'torso'});b.add(plane(.2,.2),'ink',{glyph:'福',color:GOLD,wear:'#b3180f',at:[-.4,.66,0],rot:[0,-H,0],bone:'torso'})
    t.head({nose:.042,blush:'#ff6f5e',brow:'#3a2018',browW:.015,pupil:1.12})
    const K={rep:7,bone:'hat'};b.add(cap(.375,.35,.405,1.4,1.3,26),'tigerskin',{...K,wear:'#2a1510',color:'#f6a52c'});b.add(fluff(.352,.05,26,{tufts:1.7}),'fur',{color:'#fff3e0',wear:'#dcc09a',at:[.0,1.425,0],scale:[1,1,1.08],bone:'hat'})
    both((s,k)=>{b.add(ball([.055,.115,.115],14),'tigerskin',{...K,color:'#f6a52c',at:[-.02,1.62,k*.255],rot:[k*.5,0,0]});b.add(ball([.03,.072,.072],10),'fur',{color:'#ffb3b3',wear:'#e07a7a',at:[.032,1.625,k*.258],rot:[k*.5,0,0],bone:'hat'})
      b.add(ball([.04,.07,.07],12),'porcelain',{at:[.292,1.535,k*.12],bone:'hat'});b.add(ball([.022,.04,.04],10),'lacquer',{color:'#1f8a4a',at:[.325,1.53,k*.115],bone:'hat'});b.add(ball([.014,.022,.022],8),'glossy',{at:[.343,1.528,k*.112],bone:'hat'});b.add(tube([[.26,1.59,k*.05],[.27,1.63,k*.13],[.23,1.62,k*.2]],[.014,.02,.008],6,5),'fur',{color:'#fff3e0',wear:'#fff3e0',bone:'hat'})
      b.add(box(.13,.23,.05,.024),'quilt',{color:'#df3324',wear:'#8c1512',rep:9,at:[-.01,1.31,k*.375],bone:'ear'+s});b.add(ball([.032,.05,.032],8),'knit',{color:GOLD,at:[-.01,1.16,k*.378],bone:'ear'+s})
      for(const y of [-.02,.02])b.add(tube([[.355,1.475+y*.5,k*.05],[.35,1.475+y,k*.17]],[.006,.003],4,4),'glossy',{color:'#fff',bone:'hat'})})
    b.add(ball([.032,.026,.042],10),'lacquer',{color:'#c22318',at:[.372,1.482,0],bone:'hat'});tangent(b,.345,1.6,0,.13,'王',{color:'#f6a52c',wear:'#2a1510',bone:'hat',rot:[-.35,H,0]})
    b.add(tube([[-.33,.5,0],[-.5,.46,.02],[-.62,.58,.05],[-.64,.78,.05]],[.055,.055,.05,.045],14,9),'tigerskin',{color:'#f6a52c',uv:[1,2.4],rep:1,skin:v=>{const k=smooth(-.36,-.5,v.x);return [['back',1-k],['tail',k]]}});b.add(ball(.06,9),'fur',{color:'#2a1510',wear:'#120806',at:[-.64,.8,.05],bone:'tail'})
    b.add(ball(.042,12),'ice',{color:'#d9f2e2',wear:'#fff',rough:.03,at:[.372,1.182,.03],bone:'snot'});b.bone='head';mop(b,'#2a1712',{},1.1);flap(b,'tigerskin',{...K,color:'#f6a52c',wear:'#2a1510'})
    t.dizzy()},
  // 1 花袄姨: giant floral padded jacket, sky-high bun, checked sleeve covers
  b=>{const t=new Tailor(b,{gx:1.08,gz:1.24,shoulder:.36});b.bone='torso'
    const F={color:'#c8203c',wear:'#ff8fb6'};t.coat([[.37,.3],[.41,.36],[.42,.5],[.36,.7],[.29,.88],[.17,.98],[.1,1.02]],'floral',{...F,uv:[16,6],rep:1}).hem(.32,.026,'cloth',{color:'#1f6b3a'}).placket(.36,.94,'cloth',{color:'#1f6b3a'},{n:4,button:'lacquer',size:.03})
    t.sleeves('floral',{...F,uv:[7,5],rep:1},{r:[.15,.142,.128],cuff:'cloth',cuffO:{color:'#2a4f9a'}}).legs('floral',{color:'#1f6b3a',wear:'#ffd76a',rep:5},{r:[.17,.15,.135],shoe:'cloth',shoeO:{color:'#a01f2c'},sole:'#f6f1e6'}).bum('floral',{...F,rep:5})
    both((s,k)=>{b.add(tube([[0,.71,k*.367],[0,.56,k*.367]],[.138,.145],4,14),'plaid',{color:'#2f62b5',wear:'#f1f4fa',uv:[7,2.4],rep:1,skin:W.arm(s)});b.add(ring(.03,.007,14,5),'gold',{rot:[H,0,0],at:[.01,1.155,k*.352],bone:'head'})})
    b.add(ring(.155,.045,20,8),'cloth',{color:'#1f6b3a',at:[0,.985,0]})
    t.head({nose:.048,blush:'#ff4f63',lash:true,lips:'#d3122c',lid:'#5a8fd0',brow:'#241512',browW:.012,jaw:.09})
    const c='#1e1413';b.add(cap(.345,.345,.375,1.4,1.285,24),'fur',{color:c,wear:'#070404',uv:[60,2],rep:1,rough:.42,bump:.6,bone:'head'});mop(b,c,{wear:'#070404',rough:.42},1.08);hair(b,[[.17,1.5,-.13,.115,[1.1,.8,1.3]],[.19,1.5,.1,.13,[1.1,.8,1.3]]],c)
    b.add(warp(ball([.2,.19,.2],18),v=>{}),'fur',{color:c,wear:'#070404',uv:[50,3],rep:1,rough:.42,bump:.6,at:[-.06,1.72,0],skin:W.hat});b.add(ring(.13,.03,20,7),'silk',{pat:'plain',color:'#d3122c',at:[-.05,1.585,0],bone:'hat'})
    times(6,i=>{const a=i/6*TAU;b.add(ball([.028,.058,.05],9),'silk',{pat:'plain',color:'#ff4f7a',wear:'#ffd0da',amount:.6,at:[.1,1.64+Math.cos(a)*.055,.17+Math.sin(a)*.055],rot:[a,0,0],bone:'hat'})});b.add(ball([.036,.03,.03],8),'gold',{at:[.118,1.64,.17],bone:'hat'})
    b.add(tube([[-.2,1.83,-.12],[-.02,1.72,.02],[.14,1.62,.13]].map(p=>[p[0],p[1],-p[2]]),.011,6,6),'gold',{bone:'hat'});b.add(ball(.03,8),'celadon',{color:'#3fae74',at:[-.21,1.84,.13],bone:'hat'})
    t.dizzy()},
  // 2 军大衣舅: knee-length army coat, fur trapper hat with flapping ears, red nose
  b=>{const t=new Tailor(b,{gx:1.1,gz:1.24,shoulder:.38,skin:'#eeb48c'});b.bone='torso'
    const C={color:'#6b8248',wear:'#44562f',rep:34},F={color:'#8a5c34',wear:'#3c2414'};t.coat([[.38,.13],[.375,.2],[.35,.36],[.37,.52],[.37,.72],[.31,.9],[.18,.99],[.1,1.02]],'cloth',C).hem(.15,.02,'cloth',C)
    b.add(tube([[.4,.5,0],[.412,.62,0],[.39,.76,0],[.33,.9,0]],.02,8,5,.3),'cloth',{...C,color:'#57703a',skin:W.torso});for(const z of [-.1,.1])times(4,i=>{const y=.48+i*.115;b.add(ball([.018,.03,.03],9),'gold',{at:[t.reach(y)*Math.cos(z*2.1)+.012,y,z*1.12],skin:W.torso})})
    b.add(ring(.385,.03,26,6),'leather',{color:'#6b4020',at:[0,.44,0],scale:[1,1.5,1.13],skin:W.torso});b.add(box(.03,.09,.11,.012),'gold',{at:[.425,.44,0],bone:'belly'})
    t.sleeves('cloth',C,{r:[.158,.15,.142],cuff:'fur',cuffO:F,cuffR:.034,mitt:{look:'leather',color:'#6b4020'}}).legs('cloth',{color:'#3e4a31'},{r:[.15,.13,.12],shoe:'cloth',shoeO:{color:'#2b2a2c',wear:'#131215'},sole:'#e8e0cf',big:1.12}).bum('cloth',C)
    b.add(fluff(.225,.088,22,{tufts:2.3}),'fur',{...F,at:[-.02,.965,0],scale:[1.05,.95,1.28],bone:'torso'});for(const k of [-1,1])b.add(box(.06,.03,.14,.01),'lacquer',{color:'#c22318',at:[.0,.985,k*.36],rot:[k*-.5,0,0],bone:'torso'})
    t.head({nose:.068,noseO:{color:'#e2523e',wear:'#c23424',amount:.6},stubble:'#8a7a70',brow:'#2a1c14',browW:.03,jaw:.12,blush:'#e8604c'})
    b.add(tube([[fx(1.17,-.12)+.0,1.15,-.13],[fx(1.18,-.05)+.024,1.175,-.055],[fx(1.18,0)+.02,1.182,0],[fx(1.18,.05)+.024,1.175,.055],[fx(1.17,.12),1.15,.13]],[.012,.034,.03,.034,.012],14,8),'fur',{color:'#33231a',wear:'#150c08',uv:[4,14],rep:1,bone:'head'});mop(b,'#2a1c14',{},1.1);flap(b,'fur',{...F,uv:[34,2],rep:1},1.09)
    b.add(cap(.36,.34,.4,1.42,1.33,24),'cloth',{...C,bone:'hat'});b.add(ring(.35,.02,24,5),'cloth',{...C,color:'#46582f',at:[0,1.45,0],scale:[1,1,1.1],bone:'hat'})
    b.add(warp(ball([.075,.125,.27],26),v=>{const j=Math.sin(v.z*95)*Math.sin(v.y*40+1);v.y+=smooth(.02,.12,v.y)*j*.03;v.x-=v.z*v.z*1.5}),'fur',{...F,uv:[14,2],rep:1,at:[.345,1.535,0],rot:[0,0,.16],bone:'hat'});
    {const p=[];times(10,j=>{const r=j%2?.026:.062,q=j/10*TAU;p.push([Math.sin(q)*r,Math.cos(q)*r])});b.add(slab(p,.022,.005),'lacquer',{color:'#e0251a',rough:.2,at:[.405,1.54,0],rot:[0,H,0],bone:'hat'})}
    both((s,k)=>{b.add(warp(box(.23,.33,.075,.036,4),v=>{v.x*=1-.25*smooth(-.02,-.17,v.y)}),'cloth',{...C,at:[-.02,1.27,k*.4],bone:'ear'+s});b.add(warp(ball([.135,.195,.05],20),v=>{const a=Math.atan2(v.y,v.x),j=1+.09*Math.sin(a*11);v.x*=j;v.y*=j}),'fur',{...F,uv:[9,4],rep:1,at:[-.01,1.265,k*.362],bone:'ear'+s});b.add(tube([[-.02,1.11,k*.4],[.0,1.03,k*.41]],.008,3,4),'rope',{bone:'ear'+s})})
    t.dizzy()},
  // 3 貂皮姑: a walking fur ball on thin legs, sunglasses at night, gold bag
  b=>{const t=new Tailor(b,{gx:1.14,gz:1.26,shoulder:.38,skin:'#f8d0b0'});b.bone='torso'
    const F={color:'#c09874',wear:'#7a543e'};{const tiers=[[.4,.335],[.44,.36],[.36,.5],[.45,.47],[.37,.64],[.43,.61],[.33,.78],[.375,.75],[.25,.9],[.3,.875],[.16,.99],[.1,1.02]];t.profile=[[.36,.36],[.41,.45],[.41,.6],[.37,.75],[.3,.9],[.1,1.02]]
      b.add(warp(lathe(tiers,46),v=>{const a=Math.atan2(v.z,v.x),R=Math.hypot(v.x,v.z),j=Math.sin(a*23+v.y*31)*.5+Math.sin(a*37-v.y*17)*.5;v.y+=j*.018;v.x*=1+j*.03;v.z*=1+j*.03}),'fur',{...F,uv:[46,7],rep:1,scale:[1.12,1,1.24],skin:W.torso,tint:(v,c)=>c.multiplyScalar(.62+.5*smooth(.5,1,(Math.hypot(v.x/1.12,v.z/1.24)-.3)/.13+.35))})}
    b.add(fluff(.23,.085,30,{tufts:1.6,len:.4}),'fur',{...F,rep:14,at:[-.01,.955,0],scale:[1.05,.9,1.25],bone:'torso'})
    both((s,k)=>{const z=k*.4;b.add(tube([[0,.95,z*.75],[0,.88,z],[0,.72,z*1.03],[0,.58,z*1.03]],[.15,.165,.16,.15],8,12),'fur',{...F,uv:[16,4],rep:1,skin:W.arm(s)});b.add(fluff(.12,.06,14,{tufts:1.4}),'fur',{...F,at:[0,.575,z*1.03],bone:'fore'+s});b.add(ball([.075,.09,.07],12),'leather',{color:'#7d1430',rough:.25,at:[0,.475,z*1.03],bone:'hand'+s});b.add(ring(.05,.014,14,6),'gold',{at:[0,.535,z*1.03],bone:'hand'+s})})
    t.legs('tigerskin',{color:'#e0b070',wear:'#2a1510',rep:13,pat:'tiger'},{r:[.115,.085,.07],shoe:'leather',shoeO:{color:'#7d1430',wear:'#3a0818',rough:.18},sole:'#1a0c12',boot:.27,big:.94});both((s,k)=>b.add(cyl(.028,.018,.075,8),'gold',{at:[-.07,.03,k*.13],bone:'foot'+s}));t.bum('fur',{...F,rep:12})
    times(11,i=>{const a=(i/10-.5)*2.5;b.add(ball(.031,8),'porcelain',{color:'#fff6ec',sss:.8,at:[Math.cos(a)*.235,.965-Math.cos(a)*.055,Math.sin(a)*.25],bone:'torso'})})
    b.group({at:[0,.36,-.45]},b=>{b.add(box(.2,.15,.075,.03),'quilt',{color:'#e9b23c',wear:'#8a5a14',metal:.6,rough:.3,rep:16,bone:'handL'});b.add(tube([[-.06,.07,0],[-.05,.15,0],[.05,.15,0],[.06,.07,0]],.01,10,5),'gold',{bone:'handL'});b.add(ball([.02,.025,.012],7),'gold',{at:[0,.02,.042],bone:'handL'})})
    t.head({nose:.036,blush:'#ff8f8f',lash:true,lips:'#a80f2e',lid:'#9a5ab8',brow:'#3a1c18',browW:.011})
    const c='#6b2f1e';b.add(cap(.35,.345,.375,1.36,1.285,24),'fur',{color:c,wear:'#2a0e08',uv:[60,2],rep:1,rough:.35,bump:.6,bone:'head'});for(const k of [-1,1])b.add(tube([[.13,1.45,k*.31],[.04,1.27,k*.39],[.08,1.1,k*.38],[.17,1.08,k*.33]],[.1,.12,.11,.03],10,9),'fur',{color:c,wear:'#2a0e08',uv:[12,3],rep:1,rough:.35,bone:'head'});b.add(ball([.2,.28,.33],16),'fur',{color:c,wear:'#2a0e08',uv:[50,3],rep:1,rough:.35,at:[-.17,1.22,0],bone:'head'})
    b.add(lathe([[0,1.42],[.3,1.43],[.335,1.5],[.34,1.6],[.29,1.69],[.15,1.73],[0,1.735]],24,14),'fur',{color:'#5a3a6b',wear:'#1f1028',uv:[46,5],rep:1,scale:[1,1,1.06],skin:W.hat});b.add(fluff(.305,.07,26,{tufts:1.6}),'fur',{color:'#e8d6c4',wear:'#9a806a',at:[0,1.47,0],scale:[1,1,1.07],bone:'hat'});b.add(ball(.045,10),'ice',{color:'#ff5a8a',rough:.02,at:[.36,1.57,0],bone:'hat'});b.add(ring(.045,.012,12,5),'gold',{rot:[0,0,H],at:[.352,1.57,0],bone:'hat'})
    spectacles(b,{r:.108,w:.016,color:'#d9a441',look:'gold',shade:'#1a0f1c'});both((s,k)=>{b.add(ball(.02,7),'gold',{at:[.02,1.15,k*.345],bone:'head'});b.add(slab([[-.05,-.01],[.05,-.03],[.055,.05]],.016,.004),'gold',{at:[.35,1.385,k*.2],rot:[0,H,0],scale:[k,1,1],bone:'specs'})})
    t.dizzy()},
  // 4 程序员哥: thin, hood up, thick glasses, dark circles, enormous backpack
  b=>{const t=new Tailor(b,{gx:.86,gz:.94,shoulder:.265,skin:'#f0cba8'});b.bone='torso'
    const C={color:'#3a70b8',wear:'#234a80',rep:30};t.coat([[.3,.36],[.335,.4],[.33,.55],[.31,.75],[.26,.9],[.16,.99],[.1,1.02]],'cloth',C).hem(.385,.032,'knit',{color:'#2e5d9c',wear:'#1b3a66',uv:[40,2],rep:1})
    b.add(slab([[-.15,-.09],[.15,-.09],[.15,.0],[.09,.09],[-.09,.09],[-.15,.0]],.03,.01),'cloth',{...C,color:'#3466aa',at:[.268,.53,0],rot:[0,H,0],bone:'belly'});for(const k of [-1,1])b.add(tube([[.24,.94,k*.06],[.275,.86,k*.065],[.285,.78,k*.06]],.009,5,5),'rope',{color:'#f4f4f4',wear:'#b9c0c9',bone:'torso'})
    b.add(tube([[.12,1.0,-.12],[.25,.86,-.07],[.293,.72,0],[.25,.86,.07],[.12,1.0,.12]],.012,14,5,.4),'cloth',{color:'#e8552c',rep:40,bone:'torso'});b.add(box(.014,.15,.105,.006),'porcelain',{at:[.302,.65,0],bone:'belly'});b.add(plane(.07,.07),'ink',{glyph:'猿',color:'#f4f6f3',wear:'#e8552c',at:[.311,.665,0],rot:[0,H,0],bone:'belly'})
    t.sleeves('cloth',C,{r:[.115,.108,.1],cuff:'knit',cuffO:{color:'#2e5d9c',wear:'#1b3a66',uv:[18,2],rep:1},cuffR:.024,hand:.08}).legs('cloth',{color:'#39445c',wear:'#6c7a99',amount:.6,rep:40},{r:[.125,.1,.092],shoe:'porcelain',shoeO:{color:'#eef1f4',rough:.5},sole:'#e8552c',big:1.05}).bum('cloth',{color:'#39445c',rep:40})
    both((s,k)=>b.add(slab([[-.06,0],[.05,.02],[.08,-.02],[-.05,-.025]],.012,.003),'lacquer',{color:'#e8552c',at:[.07,.1,k*(.13+.098)],bone:'foot'+s}))
    b.add(box(.27,.56,.46,.09,4),'cloth',{color:'#2a2d35',wear:'#0f1013',rep:36,at:[-.4,.76,0],bone:'back'});b.add(box(.1,.27,.36,.05,3),'cloth',{color:'#353943',wear:'#0f1013',rep:36,at:[-.55,.66,0],bone:'back'});b.add(box(.29,.03,.47,.012),'lacquer',{color:'#e8552c',at:[-.4,.88,0],bone:'back'});for(const k of [-1,1]){b.add(tube([[-.28,1.0,k*.15],[-.05,1.04,k*.2],[.19,.92,k*.2],[.25,.74,k*.2],[.1,.55,k*.27],[-.25,.52,k*.2]],.028,16,6,.45),'cloth',{color:'#2a2d35',bone:'torso'});b.add(cyl(.045,.045,.2,12),'steel',{color:k>0?'#d2d6da':'#58c48a',at:[-.42,.66,k*.255],bone:'back'})}b.add(ball([.025,.04,.04],8),'porcelain',{color:'#8effc0',glow:1.6,at:[-.605,.72,0],bone:'tail'})
    t.head({nose:.044,blush:'#e8957c',brow:'#241814',browW:.02,lid:'#b58fa0',pupil:.85})
    both((s,k)=>b.add(ball([.02,.028,.075],8),'skin',{color:'#a884a0',at:[.281,1.213,k*.13],rot:[0,k*-.35,0],bone:'head'}))
    hair(b,[[-.05,1.36,-.29,.09,[1.4,1.2,.5]],[-.05,1.36,.29,.09,[1.4,1.2,.5]],[-.22,1.3,0,.16,[.8,1.3,1.5]]]);times(3,i=>b.add(tube([[.12,1.58,(i-1)*.03],[.19,1.67+i*.012,(i-1)*.05],[.27,1.65,(i-1)*.08]],[.013,.01,.003],6,4),'glossy',{color:'#241814',bone:'head'}))
    const hood=warp(ball([.4,.4,.425],28),v=>{if(v.x>.1){const q=Math.hypot(v.y/.4,v.z/.425),k=smooth(.1,.26,v.x);const d=Math.max(q,.81)/Math.max(q,.02);v.y*=1+(d-1)*k;v.z*=1+(d-1)*k;v.x=Math.min(v.x,.16+q*.1)}});b.add(hood,'cloth',{...C,at:[-.03,1.295,0],bone:'hat'});b.add(ring(.335,.04,28,7),'cloth',{color:'#2e5d9c',rep:30,rot:[0,0,H-.05],scale:[1,1,1.045],at:[.17,1.3,0],bone:'hat'})
    both((s,k)=>{b.add(cyl(.1,.105,.075,16),'rubber',{color:'#e8552c',rot:[H,0,0],at:[-.04,1.3,k*.44],bone:'hat'});b.add(cyl(.062,.062,.08,14),'steel',{rot:[H,0,0],at:[-.04,1.3,k*.447],bone:'hat'})});b.add(tube([[-.04,1.37,-.45],[-.04,1.66,-.29],[-.04,1.745,0],[-.04,1.66,.29],[-.04,1.37,.45]],.026,18,7),'rubber',{color:'#25282e',bone:'hat'})
    spectacles(b,{r:.106,w:.021,square:true});t.dizzy()},
  // 5 唐装爷: brocade jacket, skullcap, beard to the belt, eyebrows with their own life
  b=>{const t=new Tailor(b,{gx:.94,gz:1.04,shoulder:.29,skin:'#eab993'});b.bone='torso'
    const C={color:'#8f1f2c',wear:'#f0bf58'};t.coat([[.35,.31],[.37,.36],[.355,.52],[.33,.72],[.275,.89],[.17,.98],[.12,1.04]],'brocade',{...C,uv:[7,4],rep:1}).hem(.325,.02,'gold',{}).placket(.38,.95,'cloth',{color:'#5a1018'},{n:0,w:.014})
    times(5,i=>{const y=.42+i*.125,x=t.reach(y)+.02;for(const k of [-1,1])b.add(tube([[x-.004,y,k*.01],[x-.004,y+.012,k*.05],[x-.024,y,k*.085],[x-.004,y-.012,k*.05],[x-.004,y,k*.012]],.0085,10,5),'gold',{skin:W.torso});b.add(ball(.018,7),'gold',{at:[x+.006,y,0],skin:W.torso})})
    b.add(ring(.145,.034,18,7),'brocade',{...C,uv:[12,1],rep:1,at:[0,1.02,0],scale:[1,1.6,1.05]})
    t.sleeves('brocade',{...C,uv:[3,3],rep:1},{r:[.13,.132,.13],flare:.02,cuff:'cloth',cuffO:{color:'#f4ead6',scale:[1,1.5,1]},hand:.078}).legs('silk',{pat:'plain',color:'#241c26',wear:'#0e0a10'},{r:[.15,.14,.1],shoe:'cloth',shoeO:{color:'#17141a'},sole:'#fbf6ea',big:.98}).bum('brocade',{...C,rep:4});both((s,k)=>b.add(ring(.098,.014,14,5),'cloth',{color:'#f4ead6',at:[0,.14,k*.13],bone:'shin'+s}))
    b.add(tube([[.29,.76,-.1],[.35,.66,-.13],[.36,.57,-.09],[.35,.6,-.04]],.006,10,4),'gold',{skin:W.torso});b.add(cyl(.045,.045,.018,14),'gold',{rot:[0,0,H],at:[.372,.55,-.1],bone:'belly'})
    t.head({nose:.056,noseO:{color:'#e8987a'},brow:'#f7f3ec',browW:.001,blush:'#e88a78'})
    const white={color:'#fffcf4',wear:'#c8bfb4',bump:.8};both((s,k)=>b.add(tube([[.325,1.41,k*.06],[.335,1.44,k*.13],[.3,1.4,k*.23],[.27,1.24,k*.3],[.27,1.12,k*.31]],[.02,.032,.03,.02,.004],14,7),'fur',{...white,uv:[3,14],rep:1,bone:'brow'+s}))
    b.add(tube([[.27,1.13,0],[.335,1.02,0],[.345,.88,0],[.36,.7,.01],[.4,.55,.02]],[.12,.125,.1,.062,.006],18,12,.62),'fur',{...white,uv:[18,2.4],rep:1,skin:W.beard});for(const k of [-1,1])b.add(tube([[.305,1.175,k*.02],[.33,1.165,k*.07],[.27,1.08,k*.17],[.27,.93,k*.2]],[.03,.034,.026,.005],12,7),'fur',{...white,uv:[4,8],rep:1,skin:W.beard});mop(b,'#fffcf4',{wear:'#c8bfb4'},1.08)
    b.add(warp(cap(.352,.34,.385,1.435,1.31,24),v=>{}),'silk',{pat:'plain',color:'#1c1822',wear:'#0b090e',rough:.45,bone:'hat'});times(6,i=>{const a=i/6*TAU;b.add(tube(Array.from({length:5},(_,j)=>{const q=j/4*1.16;return [Math.sin(q)*Math.cos(a)*.356,1.31+Math.cos(q)*.345,Math.sin(q)*Math.sin(a)*.39]}),.006,6,4),'gold',{bone:'hat'})})
    b.add(ring(.335,.034,24,6),'fret',{color:'#8f1f2c',uv:[22,1],rep:1,at:[0,1.45,0],scale:[1,1.35,1.09],bone:'hat'});b.add(ball([.055,.05,.055],12),'lacquer',{color:'#e0251a',at:[0,1.685,0],bone:'tip'});b.add(ball([.018,.042,.034],10),'celadon',{color:'#48b583',at:[.352,1.46,0],bone:'hat'})
    spectacles(b,{r:.088,w:.0075,color:GOLD,look:'gold'});t.dizzy()},
  // 6 羽绒服弟: nearly spherical down jacket, arms that cannot hang down, pom-pom
  b=>{const t=new Tailor(b,{gx:1.2,gz:1.28,shoulder:.4,skin:'#f7c6a0'});b.bone='torso'
    const C={color:'#ff9a1f',wear:'#a84a0c'},puff=(n,lo,hi,shape)=>{const p=[];times(n*4+1,i=>{const u=i/(n*4);p.push([shape(u)*(1+.075*Math.abs(Math.sin(u*n*Math.PI))),lo+(hi-lo)*u])});return p}
    t.profile=puff(6,.28,1.02,u=>.2+.21*Math.pow(Math.sin(Math.min(1,u*.86+.13)*Math.PI),.62));b.add(lathe([[0,.31],...t.profile],28),'puffer',{...C,uv:[8,1],rep:1,pat:'plain',amount:.05,bump:.8,scale:[1.2,1,1.28],skin:W.torso,tint:(v,c)=>{const u=(v.y-.28)/.74*6,f=Math.abs(Math.sin(u*Math.PI));c.multiplyScalar(.55+.5*Math.min(1,f*1.6))}})
    b.add(tube([.3,.45,.6,.75,.9].map(y=>[t.reach(y)*1.0+.012,y,0]),.017,10,5,.5),'steel',{skin:W.torso});b.add(box(.02,.06,.03,.008),'gold',{at:[t.reach(.86)+.03,.84,0],bone:'torso'});b.add(plane(.13,.13),'ink',{glyph:'暖',color:'#ff9a1f',wear:'#2b2f38',at:[t.reach(.72)*.93+.03,.75,.2],rot:[0,H-.42,0],bone:'torso'})
    both((s,k)=>{const z=k*.42,R=[];times(17,i=>{const u=i/16;R.push((.165-.03*u)*(1+.1*Math.abs(Math.sin(u*4*Math.PI))))});b.add(tube([[0,.96,z*.7],[0,.88,z],[0,.72,z*1.03],[0,.56,z*1.03]],R,20,14),'puffer',{...C,pat:'plain',amount:.05,uv:[4,1],rep:1,skin:W.arm(s),tint:(v,c)=>{const u=(.98-v.y)/.44;c.multiplyScalar(.62+.42*Math.min(1,Math.abs(Math.sin(u*4*Math.PI))*1.6))}});b.add(ball([.1,.105,.095],12),'knit',{color:'#30343c',wear:'#14161a',uv:[14,8],rep:1,at:[0,.475,z*1.03],bone:'hand'+s});b.add(ball([.04,.06,.038],8),'knit',{color:'#30343c',wear:'#14161a',rep:30,at:[.085,.51,z*1.03-k*.03],bone:'hand'+s})})
    t.gx=.95;t.legs('cloth',{color:'#30343c',wear:'#15171b'},{r:[.12,.1,.095],shoe:'puffer',shoeO:{color:'#c9d2dc',wear:'#6a7684',uv:[1,3],rep:1},sole:'#30343c',big:1.2}).bum('puffer',{...C,pat:'plain'})
    b.add(ring(.235,.095,24,9),'puffer',{...C,pat:'plain',at:[0,1.0,0],scale:[1.06,.95,1.14],bone:'torso'})
    b.add(ring(.2,.075,24,9),'knit',{color:'#2f8f9a',wear:'#114a52',uv:[44,5],rep:1,at:[.02,1.075,0],scale:[1.12,.8,1.2],bone:'torso'});b.add(tube([[.22,1.03,.14],[.4,.86,.2],[.5,.68,.22],[.5,.5,.2]],[.06,.07,.075,.08],14,8,.42),'knit',{color:'#2f8f9a',wear:'#114a52',uv:[8,20],rep:1,skin:W.scarf});times(5,i=>b.add(tube([[.5,.5,.14+i*.03],[.505,.42,.135+i*.032]],.011,3,4),'rope',{color:'#2f8f9a',wear:'#114a52',bone:'scarf2'}))
    t.head({nose:.05,noseO:{color:'#f0896a'},blush:'#ff6a5a',brow:'#3a2218',browW:.018})
    mop(b,'#3a2218',{},1.12);const K={color:'#30343c',wear:'#121418'};b.add(warp(cap(.365,.4,.4,1.43,1.31,26),v=>{}),'knit',{...K,uv:[56,18],rep:1,skin:W.hat,tint:(v,c)=>{const y=v.y-1.43;if(y>.09&&y<.13||y>.17&&y<.2)c.set('#ff9a1f');if(y>.13&&y<.17)c.set('#fff2dc')}});b.add(ring(.352,.052,26,8),'knit',{color:'#ff9a1f',wear:'#a84a0c',uv:[60,4],rep:1,at:[0,1.45,0],scale:[1,1.15,1.1],bone:'hat'})
    b.add(warp(ball(.135,26),v=>{const k=1+.08*Math.sin(v.x*55+v.y*30)*Math.sin(v.y*50)*Math.sin(v.z*52+1);v.multiplyScalar(k)}),'fur',{color:'#fff2dc',wear:'#cdb594',rep:12,at:[-.01,1.8,0],bone:'tip'});
    t.dizzy()},
  // 7 跳舞奶: sequins, white perm, and the square-dance loudspeaker on her back
  b=>{const t=new Tailor(b,{gx:.98,gz:1.12,shoulder:.32,skin:'#f1c4a0'});b.bone='torso'
    const C={color:'#7d3fd0',wear:'#ffb8f0'};t.coat([[.34,.35],[.38,.39],[.385,.52],[.34,.72],[.27,.89],[.17,.98],[.1,1.02]],'sequin',{...C,uv:[56,18],rep:1}).hem(.375,.03,'silk',{pat:'plain',color:'#ff5f9a'}).placket(.4,.93,'silk',{pat:'plain',color:'#ff5f9a'},{n:4,button:'gold',size:.024,w:.02})
    t.sleeves('sequin',{...C,uv:[22,14],rep:1},{r:[.132,.125,.116],cuff:'fur',cuffO:{color:'#ff9ac0',wear:'#c83f78'},hand:.08}).legs('silk',{pat:'plain',color:'#3a2060',wear:'#1c0e34'},{r:[.145,.13,.13],shoe:'porcelain',shoeO:{color:'#ffffff',rough:.45},sole:'#ff5f9a'}).bum('silk',{pat:'plain',color:'#3a2060'});both((s,k)=>b.add(tube([[.0,.42,k*.275],[0,.24,k*.262],[0,.1,k*.258]],.016,6,5,.5),'silk',{pat:'plain',color:'#ffffff',skin:W.leg(s)}))
    b.add(ring(.165,.052,22,8),'silk',{pat:'plain',color:'#ff5f9a',wear:'#ffd0e4',amount:.6,at:[.01,1.0,0],scale:[1.05,1,1.1],bone:'torso'});for(const [z,y] of [[.05,.56],[.13,.62]])b.add(tube([[.17,.97,.08],[.31,.84,.1+z*.3],[.36,.7,.12+z*.5],[.37,y,.1+z]],[.03,.05,.06,.075],9,7,.3),'silk',{pat:'plain',color:'#ff5f9a',wear:'#ffd0e4',amount:.6,skin:W.scarf})
    const S={bone:'back'};b.add(box(.25,.5,.4,.035,3),'lacquer',{color:'#e23a2a',at:[-.42,.78,0],...S});b.add(box(.02,.43,.33,.015),'steel',{color:'#23262c',metal:.4,at:[-.55,.78,0],...S});for(const [y,r] of [[.68,.115],[.88,.072]]){b.add(ring(r,.02,20,5),'steel',{rot:[0,0,H],at:[-.565,y,0],...S});b.add(lathe([[0,.0],[r*.3,.01],[r*.35,.03],[r,-.012]],18),'rubber',{color:'#121316',rot:[0,0,H],at:[-.56,y,0],bone:'tail'})}times(5,i=>b.add(ball([.012,.018,.018],6),'porcelain',{color:['#ff4a3c','#ffd24a','#58ff9a','#5ac8ff','#ff6ad0'][i],glow:2,at:[-.565,.975,(i-2)*.055],...S}));b.add(cyl(.007,.007,.4,5),'steel',{at:[-.36,1.2,-.16],rot:[-.25,0,.12],...S});b.add(ball(.018,6),'gold',{at:[-.385,1.4,-.21],...S});for(const k of [-1,1])b.add(tube([[-.3,1.0,k*.14],[-.03,1.03,k*.2],[.22,.88,k*.19],[.2,.6,k*.26],[-.25,.56,k*.18]],.022,12,5,.45),'rubber',{color:'#23262c',bone:'torso'})
    t.head({nose:.05,blush:'#ff7a8a',lash:true,lips:'#e2347a',lid:'#c98fe0',brow:'#8a7a80',browW:.013})
    const w={color:'#f6f0f2',wear:'#b9a9b4',bump:.9,rep:16,sss:.4,rough:.8,bone:'hat'};b.add(cap(.35,.35,.38,1.36,1.29,22),'fur',{...w,bone:'head'});for(const [x,y,z,r] of [[.2,1.5,0,.12],[.15,1.52,-.17,.12],[.15,1.52,.17,.12],[.02,1.62,-.1,.14],[.02,1.62,.12,.14],[-.02,1.52,-.29,.12],[-.02,1.52,.29,.12],[-.16,1.58,0,.15],[-.2,1.46,-.2,.14],[-.2,1.46,.2,.14],[-.28,1.32,0,.14],[-.2,1.26,-.25,.12],[-.2,1.26,.25,.12]])b.add(ball(r,13),'fur',{...w,uv:[16,2.5],rep:1,rot:[z*3,0,-x*3],at:[x,y,z],bone:y<1.4?'head':'hat'})
    b.group({at:[.16,1.6,-.2],rot:[.5,.2,0]},b=>{times(8,i=>{const a=i/8*TAU;b.add(ball([.026,.07,.045],9),'silk',{pat:'plain',color:i%2?'#ff3f8a':'#ff7ab0',wear:'#ffd6e6',amount:.6,at:[0,Math.cos(a)*.068,Math.sin(a)*.068],rot:[a,0,0],bone:'hat'})});b.add(ball(.04,9),'gold',{at:[.025,0,0],bone:'hat'})})
    spectacles(b,{r:.092,w:.01,color:'#d8447a',look:'glossy'});both((s,k)=>{b.add(tube([[-.02,1.3,k*.36],[.02,1.12,k*.37],[-.08,1.02,k*.27]],.006,8,4),'gold',{bone:'head'});b.add(ball(.02,7),'gold',{at:[.0,1.16,k*.35],bone:'head'})});t.dizzy()},
  // 8 厨子叔: belly first, tall wobbling toque, red apron, curled moustache
  b=>{const t=new Tailor(b,{gx:1.2,gz:1.2,shoulder:.37,skin:'#f2b68e'});b.bone='torso'
    const C={color:'#f7f5ef',wear:'#c9c4b8',rep:36};t.coat([[.3,.32],[.37,.37],[.41,.5],[.39,.64],[.33,.8],[.27,.92],[.17,.99],[.1,1.02]],'cloth',C)
    for(const z of [-.085,.085])times(3,i=>{const y=.72+i*.09;b.add(ball([.016,.024,.024],8),'lacquer',{color:'#c21c1c',at:[t.reach(y)*Math.cos(z*2.5)+.008,y,z*1.15],skin:W.torso})})
    const A={color:'#c8221c',wear:'#7e0f10',rep:30},ap=(u,v)=>{const y=.66-v*.47,a=(u-.5)*2.1*(1-.12*v),r=t.reach(Math.max(.36,y))+.034+Math.sin(Math.max(0,1-Math.abs(y-.48)/.2)*H)*.012+smooth(.45,.2,y)*.02;return [Math.cos(a)*r,y,Math.sin(a)*r*1.02+Math.sin(u*17)*.008*v]};for(const g of [sheet(ap,20,9),flip(sheet(ap,14,5))])b.add(g,'cloth',{...A,skin:W.skirt});b.add(tube(Array.from({length:9},(_,i)=>{const a=(i/8-.5)*2.6,r=t.reach(.66)+.024;return [Math.cos(a)*r,.665,Math.sin(a)*r]}),.02,16,6,.6),'cloth',{color:'#f0c04a',skin:W.torso});b.add(ring(.395,.018,26,5),'cloth',{color:'#f0c04a',at:[-.03,.6,0],scale:[1.12,1,1.2],skin:W.torso})
    b.add(warp(plane(.25,.25),v=>{v.z-=v.x*v.x*1.3+Math.max(0,-v.y)*.05}),'ink',{glyph:'厨',color:A.color,wear:'#ffd257',metal:1,at:[t.reach(.52)+.058,.5,0],rot:[0,H,0],skin:W.torso})
    t.sleeves('cloth',C,{r:[.152,.145,.135],cuff:'cloth',cuffO:{color:'#ffffff',scale:[1,1.6,1]},hand:.094}).legs('plaid',{color:'#e8ecef',wear:'#23262c',rep:11},{r:[.15,.13,.118],shoe:'rubber',shoeO:{color:'#1d1f24',rough:.35},sole:'#0f1013',big:1.05}).bum('plaid',{color:'#e8ecef',wear:'#23262c',rep:9})
    b.add(ring(.17,.05,20,8),'silk',{pat:'plain',color:'#d3271d',at:[0,.985,0],scale:[1,.9,1.12],bone:'torso'});for(const k of [-1,1])b.add(tube([[.2,.97,k*.02],[.27,.9,k*.05],[.3,.81,k*.08]],[.03,.042,.012],7,6,.4),'silk',{pat:'plain',color:'#d3271d',skin:W.scarf})
    b.add(cyl(.013,.013,.62,7),'steel',{at:[-.45,.76,.05],rot:[.5,0,.05],bone:'back'});b.add(warp(ball([.055,.09,.1],14),v=>{v.x=Math.max(v.x,-.02)}),'steel',{at:[-.47,1.09,.24],rot:[.5,0,0],bone:'back'})
    t.head({nose:.062,noseO:{color:'#e8806a'},brow:'#2a1a14',browW:.026,jaw:.17,blush:'#ff7a62'})
    for(const k of [-1,1])b.add(tube([[.325,1.178,k*.008],[.345,1.172,k*.07],[.305,1.15,k*.15],[.265,1.18,k*.2],[.265,1.225,k*.19],[.285,1.222,k*.165]],[.026,.034,.022,.013,.009,.004],18,7),'fur',{color:'#2a1a14',wear:'#0c0605',uv:[3,10],rep:1,rough:.4,bone:'head'});mop(b,'#2a1a14',{},1.13);b.add(ball([.07,.075,.1],10),'skin',{color:t.skin,at:[.2,1.0,0],bone:'head'})
    b.add(warp(cyl(.29,.3,.2,40,true),v=>{const a=Math.atan2(v.z,v.x);const k=1+Math.sin(a*20)*.012;v.x*=k;v.z*=k*1.06}),'cloth',{color:'#ffffff',wear:'#d5d2ca',rep:36,at:[0,1.52,0],bone:'hat'});b.add(ring(.3,.018,28,6),'cloth',{color:'#ffffff',at:[0,1.43,0],scale:[1,1.2,1.06],bone:'hat'})
    b.add(warp(ball([.37,.22,.4],34),v=>{const a=Math.atan2(v.z,v.x),t=smooth(.2,-.15,v.y),k=1+Math.sin(a*10)*.05*(1-t*.3);v.x*=k*(1-t*.2);v.z*=k*(1-t*.2);v.y+=Math.sin(a*3+1)*.022}),'cloth',{color:'#ffffff',wear:'#d5d2ca',rep:36,at:[-.03,1.73,.03],bone:'tip'})
    t.dizzy()},
  // 9 财神侄: rented god-of-wealth costume, bouncing hat wings, stuck-on moustache
  b=>{const t=new Tailor(b,{gx:1,gz:1.1,shoulder:.32,skin:'#f6c8a2'});b.bone='torso'
    const C={color:'#c81e22',wear:'#ffcf52'};t.coat([[.42,.09],[.41,.14],[.37,.3],[.33,.46],[.35,.6],[.33,.76],[.27,.9],[.17,.98],[.1,1.02]],'brocade',{...C,uv:[8,6],rep:1});b.add(lathe([[.424,.088],[.417,.15],[.402,.2]],28),'wave',{color:'#1d5f8a',wear:'#ffd86a',uv:[14,1],rep:1,scale:[1.012,1,1.112],skin:W.skirt}).add(ring(.402,.012,28,5),'gold',{at:[0,.2,0],scale:[1.01,1,1.11],skin:W.skirt})
    b.add(ring(.335,.042,28,7),'leather',{color:'#1b1a22',at:[0,.47,0],scale:[1.03,1.2,1.13],skin:W.torso});times(7,i=>{const a=(i-3)*.42;b.add(box(.03,.085,.085,.012),i%2?'celadon':'gold',{color:i%2?'#4fbd8a':undefined,at:[Math.cos(a)*.385,.47,Math.sin(a)*.42],rot:[0,-a,0],skin:W.torso})})
    b.add(warp(plane(.26,.26),v=>{v.z-=v.x*v.x*1.3}),'ink',{glyph:'財',color:C.color,wear:'#ffdc6a',metal:1,at:[.372,.7,0],rot:[.0,H,0],bone:'belly'});b.add(new THREE.RingGeometry(.128,.146,26),'gold',{at:[.366,.7,0],rot:[0,H,0],bone:'belly'})
    t.sleeves('brocade',{...C,uv:[3,3],rep:1},{r:[.14,.16,.16],flare:.045,cuff:'wave',cuffO:{color:'#1d5f8a',wear:'#ffd86a',uv:[12,1],rep:1,scale:[1,1.5,1]},cuffR:.032}).legs('silk',{pat:'plain',color:'#f4ead6'},{r:[.14,.12,.1],shoe:'silk',shoeO:{pat:'plain',color:'#1b1a22',rough:.4},sole:'#fbf6ea',big:1.08}).bum('brocade',{...C,rep:4})
    b.add(ring(.15,.04,20,7),'cloth',{color:'#fff8ea',at:[0,1.0,0],scale:[1,1.2,1.08],bone:'torso'});b.group({at:[.09,.44,.335],scale:.52},b=>{b.add(warp(ball([.22,.1,.12],20),v=>{const q=Math.abs(v.x)/.22;v.y+=q*q*q*.16;if(v.y>.02)v.y*=.72}),'gold',{bone:'handR',rough:.16});b.add(ball([.1,.075,.085],12),'gold',{at:[0,.05,0],bone:'handR',rough:.12})})
    t.head({nose:.048,brow:'#120c0c',browW:.02,blush:'#ff6a50',pupil:1.05})
    const m={color:'#17100f',wear:'#050303',rough:.35,bump:.5,rep:1};for(const k of [-1,1])b.add(tube([[.325,1.175,k*.01],[.335,1.165,k*.07],[.3,1.09,k*.15],[.3,.94,k*.17],[.32,.84,k*.16]],[.02,.024,.018,.013,.003],14,6),'fur',{...m,uv:[3,10],skin:W.beard});b.add(tube([[.27,1.035,0],[.33,.96,0],[.34,.82,.01],[.37,.7,.02]],[.04,.036,.026,.003],12,7),'fur',{...m,uv:[4,8],skin:W.beard});b.add(ball([.02,.014,.02],6),'porcelain',{color:'#fff',at:[.352,1.185,.035],rot:[0,0,.3],bone:'head'})
    b.add(lathe([[.33,1.41],[.345,1.43],[.345,1.53],[.33,1.55],[.3,1.55]],26),'fret',{color:'#1b1a22',wear:'#ffcf52',uv:[20,1],rep:1,scale:[1,1,1.09],bone:'hat'});b.add(warp(ball([.29,.21,.33],22),v=>{if(v.x<0)v.y*=1.35}),'brocade',{...C,uv:[8,3],rep:1,at:[-.03,1.56,0],skin:W.hat});b.add(ball([.055,.06,.055],10),'gold',{at:[-.07,1.86,0],bone:'tip'})
    b.add(slab([[-.12,0],[.12,0],[.15,.1],[.07,.16],[0,.26],[-.07,.16],[-.15,.1]],.035,.012,true),'gold',{at:[.345,1.5,0],rot:[0,H,0],bone:'hat'});b.add(ball([.03,.042,.042],10),'ice',{color:'#ff3a30',rough:.03,at:[.375,1.6,0],bone:'hat'});for(const k of [-1,1])b.add(ball([.025,.025,.025],7),'ice',{color:'#4fbd8a',at:[.372,1.55,k*.085],bone:'hat'})
    both((s,k)=>{b.add(tube([[-.08,1.47,k*.32],[-.1,1.49,k*.45],[-.1,1.5,k*.5]],.016,6,6),'gold',{bone:'ear'+s});b.add(slab([[-.05,0],[-.1,.12],[-.09,.3],[0,.4],[.09,.3],[.1,.12],[.05,0]],.03,.01,true),'brocade',{color:'#1b1a22',wear:'#ffcf52',rep:9,at:[-.1,1.5,k*.47],rot:[k*H*.94,0,0],bone:'ear'+s});b.add(tube([[-.1,1.505,k*.48],[-.2,1.52,k*.62],[-.18,1.53,k*.8],[-.1,1.535,k*.87],[-.02,1.53,k*.8],[.0,1.52,k*.62],[-.1,1.505,k*.48]],.012,18,5),'gold',{bone:'ear'+s});b.add(ball(.032,8),'knit',{color:'#ff4a3c',at:[-.1,1.54,k*.9],bone:'ear'+s})})
    mop(b,'#17100f',{},1.05);t.dizzy()}
]
export const RELATIVES=PEOPLE.length

const shapes=new Map(),inverses=RIG.map(r=>new THREE.Matrix4().makeTranslation(-r[2],-r[3],-r[4]))
export function relative(skin){
  const i=PEOPLE[skin]?skin:0,key=KIT.quality+i
  if(!shapes.has(key)){
    const b=new Build(INDEX);coarse({high:.52,medium:.47,low:.4},()=>PEOPLE[i](b));const tris=b.tris,g=b.geometry({ao:.16})
    g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.95,0),2.1);g.userData.tris=tris;shapes.set(key,g)
  }
  return shapes.get(key)
}
// A fresh skeleton at bind pose. Returns bones by name plus the skeleton.
export function rig(){
  const bone={},list=RIG.map(([name,parent,x,y,z])=>{
    const o=new THREE.Bone(),p=parent&&RIG[INDEX[parent]];o.name=name;o.position.set(x-(p?p[2]:0),y-(p?p[3]:0),z-(p?p[4]:0));if(parent)bone[parent].add(o)
    o.userData.rest=o.position.clone();bone[name]=o;return o
  })
  return {bone,skeleton:new THREE.Skeleton(list,inverses.map(m=>m.clone()))}
}
