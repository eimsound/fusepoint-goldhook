// Shared New Year goods and village dressing. Every prop is one merged mesh and
// one draw call; Stage also batches repeated props, so placing fifty benches
// still costs one. Units are metres, origin at the centre of the base, the long
// side runs along x and the front faces +z.
//
//   prop('bench')                       one mesh
//   prop('house',{w:7,snow:.9})         parameters and snow or wet cover
//   instances('crate',[{x,y,z,a,s}])    many copies, one draw call
//   compose([{kind:'house',x,z,a},…])   a whole street in one mesh
import * as THREE from '../../vendor/three.js'
import {surface,glow,KIT} from './materials.js'
import {Build,coarse,ball,box,capsule,cone,cyl,dome,flip,lathe,lumpy,plane,ring,sheet,slab,tube,warp} from './build.js'
import {model as prefabricated,facade} from './town.js'
import {halo,pool,shade} from './decals.js'
export {halo,pool,shade}

const TAU=Math.PI*2,H=Math.PI/2
const RED='#c4211c',GOLD='#e8b04a',CREAM='#fff0d0'
const times=(n,f)=>{for(let i=0;i<n;i++)f(i,i/n)}
const rand=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}

// ---- parts used by several props
function bow(b,y,s=1,look='silk',color=GOLD){
  for(const k of [-1,1]){
    b.add(tube([[0,y,0],[k*.07*s,y+.075*s,.01],[k*.135*s,y+.05*s,0],[k*.1*s,y-.005*s,-.01],[0,y,0]],[.012*s,.03*s,.034*s,.026*s,.012*s],10,6,.45),'brocade',{color,wear:'#fff0b0',rep:9})
    b.add(tube([[0,y,0],[k*.05*s,y-.01*s,.06*s],[k*.09*s,y-.05*s,.1*s]],[.014*s,.024*s,.016*s],5,5,.3),'brocade',{color,wear:'#fff0b0',rep:9})
  }
  b.add(ball([.028*s,.022*s,.028*s],8),'gold',{at:[0,y,0]})
}
function leaf(b,at,rot,s=1){b.add(warp(ball([.075,.012,.036],10),v=>{v.y+=v.x*v.x*-3;v.z*=1-v.x*5*(v.x>0?1:.2)}),'leaf',{at,rot,scale:s,rep:9})}
function bone(b,at,rot,s=1){b.add(capsule(.022*s,.09*s,8),'porcelain',{at,rot,color:'#fbeed6'})}
function windowPane(b,w,h,at,rot=[0,0,0]){
  b.group({at,rot},b=>{
    b.add(plane(w,h),'paper',{color:'#ffcf86',wear:'#ff9a3c',glow:1.5,at:[0,0,.012]})
    b.add(box(w+.14,.09,.09,.015),'wood',{color:'#5a2f1c',axis:'x',at:[0,h/2,.03]});b.add(box(w+.22,.08,.16,.015),'wood',{color:'#5a2f1c',axis:'x',at:[0,-h/2,.05]})
    for(const k of [-1,1])b.add(box(.08,h,.08,.015),'wood',{color:'#5a2f1c',at:[k*w/2,0,.03]})
    const n=Math.max(2,Math.round(w/.26)),m=Math.max(2,Math.round(h/.26))
    for(let i=1;i<n;i++)b.add(box(.022,h,.03,0),'wood',{color:'#6b3a22',at:[(i/n-.5)*w,0,.025]})
    for(let i=1;i<m;i++)b.add(box(w,.022,.03,0),'wood',{color:'#6b3a22',axis:'x',at:[0,(i/m-.5)*h,.026]})
  })
}
function strip(b,text,at,{w=.26,rot=[0,0,0],across=false,color=RED,ink='#1c100c',metal=0}={}){
  const n=text.length,L=n*w*1.05+w*.35
  b.group({at,rot},b=>{
    b.add(across?box(L,w*1.22,.012,0):box(w*1.18,L,.012,0),'paper',{color,wear:'#8e1512',rep:6})
    ;[...text].forEach((ch,i)=>{const o=(i-(n-1)/2)*w*1.05;b.add(plane(w,w),'ink',{glyph:ch,color,wear:ink,metal,at:across?[o,0,.009]:[0,-o,.009]})})
    for(const k of [-1,1])b.add(across?box(.018,w*1.22,.014,0):box(w*1.18,.018,.014,0),'gold',{at:across?[k*(L/2-.012),0,.001]:[0,k*(L/2-.012),.001]})
  })
}
function fu(b,at,s=.4,rot=[0,0,0],ch='福',turn=Math.PI){
  b.group({at,rot},b=>{b.add(plane(s,s),'paper',{color:RED,rot:[0,0,H/2],wear:'#8e1512',rep:6});b.add(plane(s*.8,s*.8),'ink',{glyph:ch,color:RED,wear:'#f0bd52',metal:1,rot:[0,0,turn],at:[0,0,.004]})
    times(4,i=>b.add(box(s*.94,.012,.006,0),'gold',{rot:[0,0,H/2+i*H],at:[Math.cos(H/2+i*H+H)*s*.46,Math.sin(H/2+i*H+H)*s*.46,.003]}))})
}
function icicles(b,x0,x1,y,z,seed=3,step=.16){const r=rand(seed);for(let x=x0;x<x1;x+=step*(.6+r()*1.4)){const h=.08+r()*r()*.38;b.add(cone(.012+h*.05,h,5),'ice',{at:[x,y-h/2,z],rot:[Math.PI,0,0]})}}
function flame(b,at,s=1){
  b.group({at,scale:s},b=>{const r=rand(9)
    times(7,i=>{const a=i/7*TAU,h=.16+r()*.16,R=i?.1:0;b.add(warp(cone(.065,h,7),v=>{v.x+=Math.sin(v.y*14+i)*.018}),'paper',{color:i%2?'#ffb02e':'#ff6a1c',wear:'#fff0a0',glow:3.2,at:[Math.cos(a)*R,h/2,Math.sin(a)*R]})})
    b.add(ball([.11,.05,.11],8),'paper',{color:'#ffe9a0',glow:4,at:[0,.03,0]})})
}
function cracker(b,at,rot,s=1){
  b.group({at,rot,scale:s},b=>{b.add(cyl(.024,.024,.11,8),'rope',{color:'#d8281c',wear:'#7a0d0c',uv:[1,3],rough:.6});for(const k of [-1,1])b.add(cyl(.0255,.0255,.012,8),'gold',{at:[0,k*.05,0]})})
}
function plank(b,w,h,d,at,o={}){b.add(box(w,h,d,Math.min(.018,h*.3),1),'wood',{at,axis:w>Math.max(h,d)?'x':d>h?'z':'y',...o})}
function dish(b,r,at,color){b.add(lathe([[0,.012],[r*.55,.012],[r*.95,.05],[r,.055],[r*.96,.036],[r*.6,-.002],[0,-.002]],20),'china',{uv:[7,1],rep:1,at,...color?{color}:{}})}

const MAKE={
  // ---- goods, about 0.35 m tall
  fish(b){
    const body=warp(ball([.26,.14,.105],22),v=>{const t=(v.x+.26)/.52;v.y*=.35+.85*Math.pow(Math.sin(Math.min(1,t*.93+.1)*Math.PI),.7);v.z*=.4+.7*Math.sin(Math.min(1,t+.12)*Math.PI*.86);v.y+=Math.sin(t*3)*.012})
    b.add(body,'scales',{at:[.03,.16,0],rep:20,tint:(v,c)=>{if(v.y<.11)c.lerp(new THREE.Color('#ffe2b0'),Math.min(1,(.11-v.y)*14));if(v.x>.17)c.lerp(new THREE.Color('#ffb04a'),.5)}})
    const fin={rep:16,rough:.35,color:'#ff8a3a',wear:'#ffd890',sss:.7}
    b.add(slab([[0,.02],[-.09,.13],[-.2,.17],[-.16,.05],[-.17,0],[-.16,-.05],[-.2,-.16],[-.09,-.11],[0,-.02]],.03,.008,true),'leaf',{at:[-.19,.17,0],...fin})
    b.add(slab([[-.11,0],[-.13,.09],[-.02,.105],[.09,.03],[.12,0]],.022,.006,true),'leaf',{at:[.02,.28,0],...fin})
    for(const k of [-1,1]){
      b.add(slab([[0,0],[-.1,-.03],[-.12,-.09],[-.03,-.07]],.014,.004,true),'leaf',{at:[.09,.13,k*.1],rot:[k*-.7,0,0],...fin})
      b.add(ball(.036,12),'porcelain',{at:[.205,.2,k*.058]});b.add(ball(.021,10),'glossy',{at:[.22,.204,k*.083]})
    }
    b.add(tube([[.27,.15,-.035],[.3,.145,0],[.27,.15,.035]],[.012,.022,.012],8,6),'skin',{color:'#e8543a'})
    b.add(ring(.092,.012,18,5),'rope',{color:RED,wear:'#700c0c',uv:[16,1],rot:[0,0,H],at:[-.06,.16,0],scale:[1.35,1,1.02]});b.group({at:[-.06,.29,0]},b=>bow(b,0,.62,'silk',RED))
  },
  bun(b){
    b.add(cyl(.2,.2,.05,20,true),'basket',{uv:[26,1.4],rep:1,at:[0,.03,0]});b.add(cyl(.19,.19,.01,18),'basket',{at:[0,.03,0]})
    const g=warp(ball([.2,.17,.2],30),v=>{const a=Math.atan2(v.z,v.x),t=Math.max(0,v.y/.17),r=1+Math.cos(a*12+t*3.4)*.075*t*t;v.x*=r;v.z*=r;if(v.y<0)v.y*=.55;v.y-=Math.exp(-(v.x*v.x+v.z*v.z)*260)*.035})
    b.add(g,'dough',{at:[0,.14,0],tint:(v,c)=>c.multiplyScalar(.92+.12*Math.min(1,v.y*3.4))});b.add(ball([.03,.012,.03],10),'lacquer',{at:[0,.293,0],color:'#d81f2a'})
  },
  orange(b){
    const o=(x,y,z,r)=>{b.add(warp(ball([r,r*.86,r],18),v=>{const l=Math.hypot(v.x,v.z)/r;v.y-=Math.sign(v.y)*Math.exp(-l*l*26)*r*.16}),'skin',{color:'#ff8a14',wear:'#d95c06',bump:.5,freq:16,rough:.36,at:[x,y,z]});b.add(cyl(.008,.012,.03,5),'wood',{color:'#5a6a2a',at:[x,y+r*.8,z]})}
    o(-.1,.105,.06,.115);o(.105,.105,.055,.112);o(0,.105,-.115,.115);o(0,.265,0,.118)
    leaf(b,[.06,.375,.01],[0,.3,.35],1.1);leaf(b,[-.05,.37,-.02],[0,2.7,.3],.95);leaf(b,[-.17,.215,.08],[0,2.2,-.1],.8)
    fu(b,[0,.265,.119],.09,[0,0,0],'吉',0)
  },
  envelope(b){
    ;[-.34,-.02,.3].forEach((r,i)=>b.group({at:[(i-1)*-.075,.19,(i-1)*.035],rot:[-.06,0,r]},b=>{
      b.add(box(.2,.31,.026,.008),'lacquer',{color:i===1?'#d3211d':'#b51a1c'});b.add(slab([[-.1,.155],[.1,.155],[0,.055]],.008,.002),'lacquer',{color:'#e2392c',at:[0,0,.016]})
      b.add(cyl(.03,.03,.008,14),'gold',{rot:[H,0,0],at:[0,.06,.022]});b.add(plane(.13,.13),'ink',{glyph:i===1?'福':i?'發':'財',color:i===1?'#d3211d':'#b51a1c',wear:'#ffcf5c',metal:1,at:[0,-.055,.0145]})
      b.add(plane(.13,.13),'ink',{glyph:'福',color:i===1?'#d3211d':'#b51a1c',wear:'#ffcf5c',metal:1,rot:[0,Math.PI,0],at:[0,-.03,-.0145]})}))
    b.add(tube([[-.13,.05,.075],[0,.035,.085],[.13,.05,.075]],.012,8,6),'gold')
  },
  gift(b){
    b.add(box(.36,.24,.36,.02),'brocade',{color:'#b81a1e',rep:8,at:[0,.125,0]});b.add(box(.39,.075,.39,.018),'brocade',{color:'#d32a22',rep:8,at:[0,.265,0]})
    for(const r of [0,H])b.add(box(.4,.32,.05,.008),'gold',{rot:[0,r,0],at:[0,.152,0],rough:.34});bow(b,.32,1.25)
  },
  liquor(b){
    b.add(lathe([[0,0],[.095,0],[.108,.02],[.108,.19],[.098,.22],[.045,.25],[.036,.29],[.036,.32],[0,.32]],22),'porcelain',{color:'#fbf8ef'})
    b.add(cyl(.044,.044,.055,14),'lacquer',{color:'#c21c1c',at:[0,.335,0]});b.add(ring(.044,.006,14,5),'gold',{at:[0,.31,0]})
    b.add(cyl(.1095,.1095,.125,20,true),'lacquer',{color:'#c21c1c',at:[0,.11,0]});for(const y of [.05,.17])b.add(ring(.109,.004,20,4),'gold',{at:[0,y,0]})
    for(const r of [0,Math.PI])b.add(warp(plane(.12,.11),v=>{const a=v.x/.111;v.x=Math.sin(a)*.111;v.z=Math.cos(a)*.111}),'ink',{glyph:'酒',color:'#c21c1c',wear:'#ffe2a0',at:[0,.11,0],rot:[0,r,0]})
    for(const k of [-1,1])b.add(tube([[k*.02,.3,.036],[k*.05,.24,.075],[k*.065,.17,.112]],[.01,.013,.009],6,5,.4),'silk',{pat:'plain',color:RED})
  },
  sausage(b){
    times(5,i=>{const x=(i-2)*.075,y=.09+(i%2)*.075;b.add(tube([[x-.02,y+.02,-.18],[x,y-.022,-.09],[x+.006,y-.03,0],[x,y-.022,.09],[x-.02,y+.02,.18]],t=>.04*Math.pow(Math.sin(Math.min(.98,Math.max(.02,t))*Math.PI),.32),14,9),'skin',{color:i%2?'#8e2418':'#a5301c',wear:'#e8a890',amount:.55,freq:13,rough:.2,bump:.5})
      for(const k of [-1,1])b.add(ball([.013,.013,.02],6),'rope',{at:[x-.02,y+.02,k*.187]})})
    b.add(ring(.1,.012,18,5),'rope',{color:RED,wear:'#700c0c',uv:[16,1],rot:[H,0,0],at:[0,.115,0],scale:[1.8,1,.7]});b.group({at:[0,.205,0]},b=>bow(b,0,.7,'silk',RED))
  },
  ham(b){
    b.add(warp(ball([.2,.13,.13],20),v=>{const t=(v.x+.2)/.4;const k=1.15-t*.7;v.y*=k;v.z*=k;v.x*=1.1}),'skin',{color:'#a83e26',wear:'#5b1a10',amount:.6,freq:9,rough:.24,at:[-.05,.15,0]})
    b.add(ball([.03,.105,.1],14),'skin',{color:'#f2b8a0',wear:'#c23a3a',amount:.7,freq:11,at:[-.245,.15,0]});b.add(ball([.012,.028,.028],8),'porcelain',{at:[-.274,.15,.01]})
    b.add(capsule(.026,.1,8),'porcelain',{color:'#f7e8d0',rot:[0,0,H],at:[.215,.155,0]});for(const k of [-1,1])b.add(ball(.03,8),'porcelain',{color:'#f7e8d0',at:[.29,.155+k*.018,k*.012]})
    b.add(ring(.052,.012,14,5),'rope',{rot:[0,0,H],at:[.13,.15,0]})
  },
  chicken(b){
    dish(b,.2,[0,.01,0]);const M={color:'#c8691f',wear:'#6b2408',amount:.6,freq:8,rough:.16,bump:.35}
    b.add(warp(ball([.16,.115,.125],20),v=>{v.y*=1+.25*Math.max(0,v.x*5)}),'skin',{...M,at:[0,.16,0]})
    for(const k of [-1,1]){
      b.add(tube([[-.04,.16,k*.1],[-.12,.19,k*.14],[-.19,.25,k*.1]],[.058,.052,.022],8,8),'skin',M);bone(b,[-.215,.285,k*.09],[0,0,.6],.7);b.add(ball(.022,6),'porcelain',{color:'#fbeed6',at:[-.238,.318,k*.09]})
      b.add(tube([[.07,.17,k*.11],[.04,.13,k*.155],[-.04,.12,k*.14]],[.034,.034,.02],7,7),'skin',M)
    }
    times(5,i=>{const a=i/5*TAU+.4;leaf(b,[Math.cos(a)*.15,.055,Math.sin(a)*.15],[0,-a,.2],.9)})
  },
  cabbage(b){
    b.add(warp(ball([.095,.17,.095],14),v=>{v.x*=1-v.y;v.z*=1-v.y}),'leaf',{color:'#f3f7dc',wear:'#dfeeb0',at:[0,.17,0]})
    times(9,i=>{const a=i/9*TAU*1.6,r=.065+i*.003,g=sheet((u,v)=>{const w=(u-.5)*2,R=.075*(.6+Math.sin(v*2.5)*.6),A=w*.75;return [Math.cos(A)*(r+R*.4+v*v*.03)-w*w*.02,v*(.3+(i%3)*.03),Math.sin(A)*(r+R*.55)*1.1+Math.sin(v*17+i)*.008*Math.abs(w)]},8,8)
      for(const f of [g,flip(g)])b.add(f,'leaf',{uv:[2,3],rep:1,rot:[0,a,0],at:[0,.012,0],color:'#f4f8e2',wear:'#fffbe8',tint:(v,c)=>c.lerp(new THREE.Color(i%2?'#6db13c':'#4f9a34'),Math.min(1,Math.max(0,(v.y-.1)*5.5)))})})
    b.add(ring(.108,.011,18,5),'rope',{color:RED,wear:'#700c0c',uv:[18,1],at:[0,.12,0]})
  },
  candy(b){
    b.add(tube([[-.13,.15,0],[0,.15,0],[.13,.15,0]],t=>.09*Math.pow(Math.sin(Math.max(.03,Math.min(.97,t))*Math.PI),.4),12,14),'silk',{pat:'rope',color:'#fff6e6',wear:'#e03a4a',uv:[4,1.4],rough:.3})
    for(const k of [-1,1]){const g=sheet((u,v)=>{const a=u*TAU,r=.02+v*.1+Math.sin(a*7)*.018*v;return [k*(.125+v*.1),.15+Math.cos(a)*r,Math.sin(a)*r]},28,3);b.add(g,'paper',{color:'#ff6f7d',wear:'#ffd0d6',rough:.3});b.add(flip(g),'paper',{color:'#ff6f7d',wear:'#ffd0d6',rough:.3})}
    fu(b,[0,.15,.093],.075,[0,0,0],'喜',0)
  },
  firecracker(b){
    times(4,j=>times(6,i=>{const a=i/6*TAU+j*.5;cracker(b,[Math.cos(a)*.055,.055+j*.075,Math.sin(a)*.055],[Math.sin(a)*.35,0,-Math.cos(a)*.35],1.05)}))
    b.add(cyl(.045,.045,.3,10),'lacquer',{color:'#8e1512',at:[0,.16,0]});b.add(ball([.07,.035,.07],10),'gold',{at:[0,.325,0]});b.add(tube([[0,.34,0],[.02,.39,.01],[-.01,.42,0]],.007,6,5),'rope');b.add(ball(.014,6),'gold',{glow:3,at:[-.01,.425,0]})
  },
  ingot(b){
    b.add(warp(ball([.22,.1,.12],26),v=>{const t=Math.abs(v.x)/.22;v.y+=t*t*t*.16;if(v.y>.02)v.y*=.72;v.z*=1-t*.25}),'gold',{at:[0,.11,0],rough:.18});b.add(ball([.1,.075,.085],16),'gold',{at:[0,.16,0],rough:.14})
  },
  dumpling(b){
    b.add(warp(ball([.2,.12,.12],26),v=>{if(v.y>0){const t=v.y/.12;v.z*=1-t*.78;v.y*=1.15}v.y+=v.x*v.x*1.1;v.x*=1-.12*Math.abs(v.z)*4;if(v.y<0)v.y*=.7}),'dough',{at:[0,.1,0]})
    b.add(sheet((u,v)=>{const a=(u-.5)*2.5,r=.205+v*.028;return [Math.sin(a)*r*.98,.085+Math.cos(a)*r*.66+Math.abs(Math.sin(a))*.055,Math.sin(u*44)*.017*(1-v*.3)]},44,2),'dough')
    b.add(flip(sheet((u,v)=>{const a=(u-.5)*2.5,r=.205+v*.028;return [Math.sin(a)*r*.98,.085+Math.cos(a)*r*.66+Math.abs(Math.sin(a))*.055,Math.sin(u*44)*.017*(1-v*.3)-.006]},44,2)),'dough')
  },
  tangyuan(b){b.add(lumpy(ball([.17,.155,.17],20),.006,6),'dough',{color:'#fffaf0',rough:.24,at:[0,.155,0],sss:1})},
  rice(b){
    b.add(warp(box(.3,.3,.2,.07,4),v=>{const t=v.y/.15;v.x*=1+.1*(1-t*t)-(t>.6?(t-.6)*.7:0);v.z*=1+.3*(1-t*t)-(t>.6?(t-.6)*.8:0)}),'cloth',{color:'#efe4cc',wear:'#c0a77c',rep:46,at:[0,.155,0]})
    fu(b,[0,.15,.128],.17,[0,0,0],'米',0);b.add(ring(.07,.012,12,5),'rope',{color:RED,wear:'#700c0c',at:[0,.302,0],scale:[1.5,1,.8]});b.add(warp(cyl(.13,.06,.055,14),v=>{v.y+=Math.sin(Math.atan2(v.z,v.x)*6)*.008}),'cloth',{color:'#efe4cc',at:[0,.325,0],scale:[1,1,.6]})
  },
  // ---- table and kitchen
  bowl(b){b.add(lathe([[0,.02],[.05,.02],[.085,.05],[.1,.1],[.106,.1],[.092,.045],[.055,.0],[0,0]],20),'china',{uv:[6,1],rep:1});b.add(warp(ball([.09,.05,.09],14),v=>{v.y=Math.max(v.y,-.01)}),'dough',{color:'#fffdf6',bump:1.2,freq:26,at:[0,.085,0]})},
  plate(b,{food='fish'}){dish(b,.2,[0,.005,0]);if(food)b.group({at:[0,.035,0],scale:.62},b=>MAKE[food]?.(b,{}))},
  teapot(b){
    b.add(lathe([[0,0],[.07,0],[.115,.05],[.12,.1],[.075,.155],[.05,.16],[0,.16]],20),'china',{uv:[6,1],rep:1});b.add(dome(.05,14),'china',{at:[0,.158,0],scale:[1,.6,1]});b.add(ball(.017,8),'gold',{at:[0,.2,0]})
    b.add(tube([[.1,.06,0],[.17,.09,0],[.2,.165,0]],[.03,.02,.013],8,8),'porcelain');b.add(tube([[-.1,.13,0],[-.18,.14,0],[-.18,.05,0],[-.105,.045,0]],.012,10,6),'porcelain')
  },
  hotpot(b){
    b.add(cyl(.11,.16,.12,18),'gold',{color:'#c07a3a',at:[0,.06,0]});b.add(lathe([[.12,.1],[.26,.16],[.285,.24],[.3,.245],[.3,.255],[.27,.25],[.24,.18],[.1,.17]],26),'gold',{color:'#c9803c'})
    b.add(cyl(.27,.27,.01,24),'lacquer',{color:'#b0240f',wear:'#ff8a2a',amount:.8,freq:14,rough:.05,at:[0,.222,0]})
    b.add(lathe([[.1,.17],[.075,.26],[.05,.44],[.065,.45],[.055,.45],[.045,.4]],16),'gold',{color:'#c07a3a'});b.add(ball([.04,.02,.04],8),'paper',{color:'#ff7a24',glow:4,at:[0,.42,0]})
    for(const k of [-1,1])b.add(tube([[k*.28,.21,-.06],[k*.35,.22,-.03],[k*.35,.22,.03],[k*.28,.21,.06]],.012,10,6),'gold',{color:'#8a5418'})
    const r=rand(5);times(9,i=>{const a=i/9*TAU,q=.15+r()*.07;if(i%3===0)b.add(ball(.032,9),'skin',{color:'#d9825a',at:[Math.cos(a)*q,.232,Math.sin(a)*q]});else if(i%3===1)leaf(b,[Math.cos(a)*q,.234,Math.sin(a)*q],[0,a,0],.9);else b.add(box(.06,.03,.045,.008),'dough',{color:'#f6e6c0',rot:[.2,a,.1],at:[Math.cos(a)*q,.234,Math.sin(a)*q]})})
  },
  steamer(b,{layers=3}){
    times(layers,i=>{const y=.09+i*.16;b.add(cyl(.33,.33,.15,28,true),'basket',{uv:[64,5],rep:1,at:[0,y,0]});b.add(cyl(.31,.31,.15,24,true).scale(-1,1,1),'basket',{uv:[44,3],rep:1,at:[0,y,0]});for(const k of [-1,1])b.add(ring(.332,.014,28,5),'straw',{at:[0,y+k*.068,0],color:'#a8743a'})})
    const y=.09+layers*.16-.08;b.add(lathe([[.34,0],[.34,.035],[.3,.07],[.16,.13],[0,.145]],28),'basket',{uv:[60,10],rep:1,at:[0,y,0]});b.add(ring(.34,.015,28,5),'straw',{at:[0,y+.012,0],color:'#a8743a'})
    b.add(tube([[-.06,y+.135,0],[-.035,y+.2,0],[.035,y+.2,0],[.06,y+.135,0]],.013,8,6),'wood',{color:'#7a4a2a'})
  },
  stove(b,{w=1.9,d=1.05}){
    b.add(box(w,.72,d,.04),'bricks',{at:[0,.36,0],color:'#8a4a3a',wear:'#b5a698'});b.add(box(w+.1,.08,d+.1,.02),'plaster',{color:'#d9cdb8',at:[0,.75,0]})
    b.add(box(w-.1,.12,d*.98,.02),'fret',{at:[0,.62,.02],uv:null,rep:9});const x=-w*.2
    b.add(slab([[-.21,0],[.21,0],[.21,.2],[.12,.33],[0,.37],[-.12,.33],[-.21,.2]],.03,.005),'glossy',{color:'#1a0c08',at:[x,.08,d/2+.004]});b.add(plane(.3,.24),'paper',{color:'#ff7a20',wear:'#ffe08a',amount:1,freq:9,glow:3,at:[x,.22,d/2+.024]})
    for(const k of [-1,0,1])b.add(capsule(.035,.3,8),'wood',{color:'#4a2a18',rot:[H,0,k*.4],at:[x+k*.1,.1+Math.abs(k)*.03,d/2+.1]})
    b.add(lathe([[0,.62],[.2,.66],[.36,.8],[.41,.83],[.42,.82],[.38,.77],[.22,.62],[0,.58]],28),'steel',{color:'#3b3f44',rough:.3,at:[x,0,0]});b.add(cyl(.33,.33,.01,24),'lacquer',{color:'#f2e2b8',wear:'#d8b878',rough:.05,at:[x,.765,0]})
    for(const k of [-1,1])b.add(ring(.06,.014,12,6),'steel',{color:'#2a2d31',rot:[0,0,H*.6*k],at:[x+k*.43,.83,0]})
    b.group({at:[w*.27,.79,0],scale:.86},b=>MAKE.steamer(b,{layers:3}))
    b.add(cyl(.13,.15,1.5,12),'bricks',{color:'#8a4a3a',at:[w*.42,1.4,-d*.32]});fu(b,[w*.27,.42,d/2+.012],.3)
  },
  stool(b){b.add(cyl(.2,.19,.05,20),'wood',{color:'#9a3a24',at:[0,.44,0]});times(4,i=>{const a=i*H+H/2;b.add(cyl(.02,.028,.46,7),'wood',{color:'#7a2c1c',at:[Math.cos(a)*.15,.21,Math.sin(a)*.15],rot:[Math.sin(a)*.16,0,-Math.cos(a)*.16]})});b.add(ring(.14,.013,16,5),'wood',{color:'#7a2c1c',at:[0,.17,0]})},
  bench(b,{w=1.5}){
    plank(b,w,.06,.27,[0,.45,0],{color:'#94532c',rep:2.4});plank(b,w*.72,.07,.035,[0,.38,0],{color:'#6b3a20'})
    for(const x of [-1,1])for(const z of [-1,1])b.add(box(.055,.46,.055,.01),'wood',{color:'#7d4526',at:[x*(w/2-.17),.22,z*.115],rot:[z*-.17,0,x*.13]});for(const x of [-1,1])plank(b,.035,.045,.24,[x*(w/2-.145),.19,0],{color:'#6b3a20'})
  },
  table(b,{w=1.2,d=.8,h=.76}){
    plank(b,w,.05,d,[0,h-.025,0],{color:'#8a4a28'});plank(b,w-.1,.09,d-.1,[0,h-.09,0],{color:'#6b3a20'})
    for(const x of [-1,1])for(const z of [-1,1])plank(b,.065,h-.05,.065,[x*(w/2-.09),(h-.05)/2,z*(d/2-.09)],{color:'#74401f'})
  },
  roundtable(b,{r=1.15,h=.78,food=true,seats=0}){
    const n=48,g=sheet((u,v)=>{const a=u*TAU,k=Math.max(0,v-.12)/.88,R=v<.12?r*v/.12:r+.012+Math.sin(a*n/4)*.035*k+k*.03;return [Math.cos(-a)*R,h+.012-k*k*.02-k*h*.6,Math.sin(-a)*R]},n*2,10)
    b.add(g,'brocade',{uv:[20,5],rep:1,color:'#b81a1e',tint:(v,c)=>{if(v.y<h*.47)c.lerp(new THREE.Color('#e8a63a'),.6)}})
    b.add(cyl(.09,.12,h,14),'wood',{at:[0,h/2,0]});b.add(cyl(r*.42,r*.46,.05,18),'wood',{at:[0,.03,0]})
    b.add(cyl(r*.62,r*.62,.018,36),'ice',{color:'#cfe8dc',rough:.03,at:[0,h+.05,0]});b.add(cyl(.12,.12,.04,14),'steel',{at:[0,h+.028,0]})
    if(food)coarse(SMALL,()=>{
      b.group({at:[0,h+.06,0],scale:.8},b=>MAKE.hotpot(b,{}));const f=['fish','chicken','dumpling','ham','orange','bun','sausage']
      times(7,i=>{const a=i/7*TAU;b.group({at:[Math.cos(a)*r*.47,h+.06,Math.sin(a)*r*.47],rot:[0,-a+H,0],scale:.62},b=>{dish(b,.23,[0,0,0]);b.group({at:[0,.03,0],scale:f[i]==='chicken'?.8:.72},b=>MAKE[f[i]](b,{}))})})
      times(10,i=>{const a=(i+.5)/10*TAU,x=Math.cos(a)*r*.83,z=Math.sin(a)*r*.83;b.group({at:[x,h+.012,z],rot:[0,-a,0],scale:.72},b=>{MAKE.bowl(b,{});for(const k of [0,1])b.add(cyl(.005,.0035,.26,5),'wood',{color:'#5a1c14',rot:[0,0,H],at:[0,.006,.14+k*.018]})})})
    })
    times(seats,i=>{const a=(i+.5)/seats*TAU;b.group({at:[Math.cos(a)*(r+.42),0,Math.sin(a)*(r+.42)]},b=>MAKE.stool(b))})
  },
  // ---- yard and market
  crate(b,{w=.8,h=.6,d=.6}){
    const c='#9a6638';b.add(box(w-.06,h-.05,d-.06,0),'wood',{color:'#4a2c18',at:[0,h/2,0]});const n=Math.max(2,Math.round(h/.17))
    times(n,i=>{const y=(i+.5)*h/n;for(const k of [-1,1]){plank(b,w,h/n-.022,.03,[0,y,k*(d/2-.015)],{color:c,rep:2+i*.3});plank(b,.03,h/n-.022,d-.06,[k*(w/2-.015),y,0],{color:c,rep:2+i*.2})}})
    for(const x of [-1,1])for(const z of [-1,1])plank(b,.06,h+.02,.06,[x*(w/2-.02),h/2,z*(d/2-.02)],{color:'#7d4f2a'});const m=Math.max(2,Math.round(w/.2));times(m,i=>plank(b,w/m-.018,.03,d,[(i+.5)*w/m-w/2,h,0],{color:c,axis:'z',rep:2+i*.25}))
    fu(b,[0,h/2,d/2+.004],Math.min(.3,h*.55))
  },
  barrel(b){b.add(lathe([[0,0],[.24,0],[.31,.25],[.33,.42],[.31,.6],[.25,.84],[.23,.84],[.23,.8],[0,.8]],22,18),'wood',{color:'#8a5530',uv:[9,1.6],rep:1});for(const [y,r] of [[.12,.278],[.3,.322],[.56,.322],[.74,.282]])b.add(ring(r,.016,24,5),'steel',{color:'#4b4642',at:[0,y,0],scale:[1,1.6,1]});fu(b,[0,.43,.335],.3,[0,0,0],'酒',0)},
  jar(b){b.add(lathe([[0,0],[.2,0],[.34,.2],[.37,.42],[.3,.62],[.21,.7],[.23,.74],[.2,.75],[.18,.7],[0,.68]],26,20),'celadon',{color:'#6b3a22',wear:'#2c140c',rep:4,rough:.14});b.add(lumpy(ball([.24,.09,.24],14),.012),'cloth',{color:RED,at:[0,.76,0]});b.add(ring(.215,.014,20,5),'rope',{at:[0,.72,0]});fu(b,[0,.38,.372],.3,[-.04,0,0],'醬',0)},
  sack(b){b.add(warp(ball([.27,.36,.24],18),v=>{if(v.y>.2){const t=(v.y-.2)/.16;v.x*=1-t*.35;v.z*=1-t*.35}if(v.y<-.2)v.y=-.2-(v.y+.2)*-.35;v.x+=Math.sin(v.y*9)*.012}),'cloth',{color:'#c9ae7c',wear:'#8a6a3e',rep:24,at:[0,.26,0]});b.add(warp(cyl(.13,.05,.1,14),v=>{v.y+=Math.sin(Math.atan2(v.z,v.x)*5)*.015}),'cloth',{color:'#c9ae7c',rep:24,at:[0,.62,0]});b.add(ring(.075,.018,14,5),'rope',{color:RED,wear:'#700c0c',at:[0,.57,0]});fu(b,[0,.27,.246],.24,[0,0,0],'糧',0)},
  basket(b,{fill='orange'}){
    b.add(lathe([[0,.02],[.22,.02],[.3,.3],[.315,.3],[.235,0],[0,0]],24),'basket',{uv:[34,7],rep:1});b.add(ring(.31,.02,26,6),'rope',{color:'#b88a4a',uv:[40,1],at:[0,.3,0]});b.add(tube([[-.3,.3,0],[-.24,.56,0],[0,.68,0],[.24,.56,0],[.3,.3,0]],.018,16,6),'rope',{color:'#b88a4a',uv:[1,24]})
    if(fill==='orange'){const r=rand(8);times(9,i=>{const a=i*2.4,q=i?.17:0;b.add(ball(.092,12),'skin',{color:'#ff8a14',wear:'#d95c06',rough:.36,at:[Math.cos(a)*q,.29+(i?r()*.05:.1),Math.sin(a)*q]})});times(3,i=>leaf(b,[Math.cos(i*2)*.12,.42,Math.sin(i*2)*.12],[0,i*2,.3],1))}
    else if(MAKE[fill])times(4,i=>b.group({at:[Math.cos(i*H)*.12,.2+(i%2)*.06,Math.sin(i*H)*.12],rot:[0,i*1.3,.2],scale:.72},b=>MAKE[fill](b,{})))
  },
  brazier(b){
    b.add(lathe([[0,.2],[.2,.2],[.34,.32],[.38,.44],[.41,.45],[.4,.47],[.34,.46],[.28,.34],[0,.3]],24),'steel',{color:'#5a4a40',wear:'#8a3a1c',rough:.6});times(3,i=>{const a=i/3*TAU;b.add(tube([[Math.cos(a)*.2,.24,Math.sin(a)*.2],[Math.cos(a)*.3,.12,Math.sin(a)*.3],[Math.cos(a)*.27,0,Math.sin(a)*.27]],[.03,.025,.035],7,6),'steel',{color:'#4a3e36'})})
    const r=rand(4);times(9,i=>{const a=i*2.4,q=.24*Math.sqrt(r());b.add(lumpy(ball(.07,7),.012,8),'stone',{color:'#2a1a16',wear:'#ff5a1c',amount:1,glow:.9,freq:12,at:[Math.cos(a)*q,.36+r()*.04,Math.sin(a)*q]})})
    for(const k of [-.5,.4,1.5])b.add(capsule(.035,.34,8),'wood',{color:'#3a2014',rot:[.25,k,H-.3],at:[0,.43,0]});flame(b,[0,.42,0],1.25)
  },
  stall(b,{w=2.4,d=1.3,color='#c4211c',other='#f4e4c4',text='年貨'}){
    MAKE.table(b,{w,d:d*.62,h:.82});b.add(sheet((u,v)=>[(u-.5)*w*1.01,.84-v*.6,d*.315+.008+Math.sin(u*40)*.012*v],40,3),'brocade',{color,uv:[12,4],rep:1})
    for(const x of [-1,1])for(const z of [-1,1])b.add(cyl(.028,.032,z>0?2.05:2.35,8),'wood',{color:'#6b4426',at:[x*(w/2-.02),z>0?1.02:1.17,z*d*.46]})
    const n=Math.round(w/.26),A=(u,v)=>[(u-.5)*(w+.3),2.42-v*.5-Math.sin(v*Math.PI)*.07+Math.sin(u*n*Math.PI)**2*.0,(v-.5)*(d+.55)]
    times(n,i=>{const c=i%2?color:other,s=sheet((u,v)=>A((i+u)/n,v),2,6),e=sheet((u,v)=>{const p=A((i+u)/n,1),q=1-Math.pow(Math.abs(u-.5)*2,2.4);return [p[0],p[1]-v*(.05+q*.13),p[2]+.01]},8,1);for(const g of [s,flip(s),e,flip(e)])b.add(g,'cloth',{color:c,rep:14})})
    plank(b,w*.52,.34,.035,[0,2.0,d*.46+.19],{color:'#5a2416'});strip(b,text,[0,2.0,d*.46+.215],{w:.26,across:true,color:'#5a2416',ink:'#f4c460',metal:1})
  },
  snowpile(b,{w=1.4,h=.42,d=1.1}){const r=rand(w*91+d*7|0);b.add(warp(lumpy(dome(1,20),.13,1.7),v=>{v.x*=w/2;v.z*=d/2;v.y=Math.max(-.03,v.y*h*(.8+.25*Math.sin(v.x*3+r()*.02)))}),'snow',{});times(4,i=>{const a=r()*TAU;b.add(lumpy(ball(.07+r()*.08,7),.02,5),'snow',{at:[Math.cos(a)*w*.47,.03,Math.sin(a)*d*.47]})})},
  snowman(b){
    b.add(lumpy(ball([.42,.38,.42],18),.02),'snow',{at:[0,.34,0]});b.add(lumpy(ball(.29,16),.014),'snow',{at:[0,.9,0]});b.add(lathe([[0,1.36],[.12,1.36],[.17,1.14],[.21,1.1],[.19,1.08],[0,1.1]],14),'steel',{color:'#b03a2c',metal:.2,rough:.4})
    for(const k of [-1,1]){b.add(ball(.035,8),'glossy',{at:[k*.1,.97,.255]});b.add(tube([[k*.36,.5,0],[k*.6,.66,.05],[k*.74,.62,.1]],[.02,.016,.01],7,5),'wood',{color:'#4a2c18'});b.add(tube([[k*.62,.655,.05],[k*.7,.76,.02]],[.012,.006],4,5),'wood',{color:'#4a2c18'})}
    b.add(cone(.04,.24,9),'skin',{color:'#ff7a1e',wear:'#c8500c',rot:[H,0,0],at:[0,.9,.37]});times(5,i=>b.add(ball(.018,6),'glossy',{at:[(i-2)*.05,.8+Math.abs(i-2)*.018,.262]}))
    b.add(ring(.27,.055,20,7),'knit',{color:RED,wear:'#7e0f10',uv:[30,4],rep:1,at:[0,.68,0]});b.add(tube([[.12,.68,.24],[.16,.5,.38],[.14,.34,.44]],.05,7,7,.5),'knit',{color:RED,wear:'#7e0f10',uv:[8,8],rep:1})
  },
  tree(b,{h=3.6,plum=false,seed=3}){
    const r=rand(seed*97+1),tips=[],grow=(p,dir,len,rad,k)=>{
      const q=[p[0]+dir[0]*len,p[1]+dir[1]*len,p[2]+dir[2]*len],m=[(p[0]+q[0])/2+(r()-.5)*len*.24,(p[1]+q[1])/2,(p[2]+q[2])/2+(r()-.5)*len*.24]
      b.add(tube([p,m,q],[rad,rad*.8,rad*.6],k?4:7,k>1?4:7),'wood',{color:plum?'#4a2f28':'#54453c',wear:'#2a1f1a',uv:[2,len*2],rep:1,bump:1})
      if(k>=3){tips.push(q,m);return}
      const n=k?2:3;times(n,i=>{const a=r()*TAU+i/n*TAU,t=.45+r()*.35;const d=[dir[0]*.75+Math.cos(a)*t,dir[1]*.75+.25,dir[2]*.75+Math.sin(a)*t],l=Math.hypot(...d);grow(q,d.map(v=>v/l),len*(.62+r()*.14),rad*.6,k+1)});if(k>1)tips.push(q)
    }
    grow([0,-.05,0],[.06,1,.02],h*.34,h*.035,0)
    if(plum)for(const p of tips)times(3,i=>{const c=r()<.7?'#ff5f86':'#ffd3df';b.add(ball([.05,.035,.05],6),'paper',{color:c,wear:'#c81f4c',sss:.9,at:[p[0]+(r()-.5)*.2,p[1]+(r()-.5)*.2,p[2]+(r()-.5)*.2],rot:[r()*3,0,r()*3]})})
    b.add(warp(lumpy(dome(1,12),.12,1.7),v=>{v.x*=h*.13;v.z*=h*.13;v.y*=h*.04}),'snow')
  },
  pine(b,{h=3.4}){b.add(cyl(h*.03,h*.05,h*.3,8),'wood',{color:'#4a3428',at:[0,h*.14,0]});times(4,i=>{const t=i/4,R=h*.26*(1-t*.72),y=h*(.24+t*.62),g=warp(cone(1,1,22),v=>{const a=Math.atan2(v.z,v.x),k=.5-v.y;const w=1+Math.sin(a*9+i)*.12*k;v.x*=R*w;v.z*=R*w;v.y=v.y*h*.3-k*k*h*.05+Math.sin(a*9+i)*k*h*.018});b.add(g,'straw',{color:'#2f5a3c',wear:'#16331f',uv:[34,3],rep:1,at:[0,y+h*.06,0]})})},
  lamppost(b,{h=2.8}){b.add(cyl(.05,.07,h,10),'wood',{color:'#5a2a1c',at:[0,h/2,0]});b.add(cyl(.13,.17,.16,12),'stone',{at:[0,.08,0]});b.add(tube([[0,h-.12,0],[.2,h+.02,0],[.5,h-.02,0]],[.035,.03,.022],8,7),'wood',{color:'#5a2a1c'});b.add(cyl(.006,.006,.2,4),'rope',{at:[.48,h-.12,0]});b.group({at:[.48,h-.56,0],scale:.8},b=>MAKE.lantern(b))},
  sign(b,{text='开席',w=.42}){const L=text.length*w*1.05+.36;for(const k of [-1,1])plank(b,.09,1.9,.09,[k*(L/2-.06),.95,0],{color:'#5a2416'});plank(b,L+.24,w*1.5,.07,[0,1.72,0],{color:'#7e1a16'});b.add(box(L+.32,.07,.13,.02),'gold',{at:[0,1.72+w*.77,0]});b.add(box(L+.32,.05,.11,.02),'gold',{at:[0,1.72-w*.77,0]});for(const r of [0,Math.PI])strip(b,text,[0,1.72,Math.cos(r)*.042],{w,across:true,color:'#7e1a16',ink:'#ffcf5c',metal:1,rot:[0,r,0]})},
  drum(b){b.add(lathe([[.3,0],[.42,.18],[.45,.36],[.42,.54],[.3,.72]],28,14),'lacquer',{color:'#c21c1c'});for(const k of [0,1]){b.add(cyl(.31,.31,.02,26),'paper',{color:'#f3e2bd',wear:'#cfa66a',at:[0,.725*k,0]});b.add(ring(.31,.025,28,6),'gold',{at:[0,.02+k*.685,0]});times(18,i=>{const a=i/18*TAU;b.add(ball(.017,5),'gold',{at:[Math.cos(a)*.345,.075+k*.57,Math.sin(a)*.345]})})}b.add(ring(.453,.02,30,5),'fret',{uv:[24,1],rep:1,at:[0,.36,0],scale:[1,4,1]});b.add(plane(.36,.36),'ink',{glyph:'福',color:'#f3e2bd',wear:RED,rot:[-H,0,0],at:[0,.737,0]})},
  suitcase(b,{color='#2f7fa0'}){
    b.add(box(.74,.5,.32,.07,3),'puffer',{pat:'leaf',color,wear:'#ffffff',amount:.05,rough:.3,rep:0,at:[0,.36,0]});times(6,i=>b.add(box(.02,.43,.335,.008),'rubber',{color:'#1d2f3a',at:[(i-2.5)*.115,.36,0]}))
    for(const x of [-1,1])for(const z of [-1,1]){b.add(ball(.065,8),'rubber',{color:'#20262b',at:[x*.32,.15,z*.115]});b.add(cyl(.055,.055,.045,14),'rubber',{color:'#0f1113',rot:[H,0,0],at:[x*.32,.055,z*.115]});b.add(cyl(.028,.028,.05,8),'steel',{rot:[H,0,0],at:[x*.32,.055,z*.115]})}
    for(const z of [-1,1])b.add(cyl(.012,.012,.42,7),'steel',{at:[-.33,.78,z*.09]});b.add(capsule(.024,.17,8),'rubber',{rot:[H,0,0],at:[-.33,.99,0]});b.add(tube([[-.09,.61,0],[-.07,.67,0],[.07,.67,0],[.09,.61,0]],.016,8,6),'rubber')
    b.group({at:[.13,.4,.17],rot:[0,0,.15]},b=>fu(b,[0,0,0],.17));b.add(ring(.05,.006,12,4),'rope',{color:RED,at:[-.33,.93,.02],rot:[.6,0,0]});b.add(box(.09,.13,.01,.003),'paper',{color:'#fff0d0',at:[-.33,.83,.06],rot:[.1,0,.2]})
  },
  // ---- decorations
  lantern(b){
    b.add(warp(new THREE.SphereGeometry(1,KIT.quality==='high'?32:16,KIT.quality==='low'?6:9).scale(.4,.33,.4),v=>{const a=Math.atan2(v.z,v.x),k=1-Math.abs(Math.cos(a*8))*(KIT.quality==='high'?.055:0)*(1-Math.abs(v.y)*1.8);v.x*=k;v.z*=k}),'silk',{uv:[16,1],rep:1,glow:.95,color:'#df1a10',wear:'#5e0a0a'})
    for(const k of [-1,1]){b.add(cyl(.15,.17,.05,18),'gold',{at:[0,k*.325,0]});b.add(ring(.17,.014,18,5),'gold',{at:[0,k*.3,0]})}
    b.add(ring(.035,.009,10,5),'gold',{rot:[H,0,0],at:[0,.385,0]});b.add(ball(.032,8),'gold',{at:[0,-.375,0]});b.add(cyl(.028,.05,.26,10),'straw',{color:'#ffb52e',wear:'#c4601a',uv:[7,1],rep:1,at:[0,-.53,0]});b.add(ring(.034,.012,10,5),'silk',{pat:'plain',color:RED,at:[0,-.42,0]})
  },
  lanterns(b,{w=6,n=6,sag=.7,scale=.5}){
    const at=t=>[(t-.5)*w,-4*sag*t*(1-t),0];b.add(tube(Array.from({length:9},(_,i)=>at(i/8)),.012,24,5),'rope',{color:'#3a2018',uv:[1,60],rep:1})
    times(n,i=>{const p=at((i+.5)/n);b.group({at:[p[0],p[1]-.42*scale,0],scale},b=>MAKE.lantern(b))});const m=Math.round(w*2.2);times(m,i=>{const t=(i+.5)/m,p=at(t);b.add(slab([[-.07,0],[.07,0],[0,-.17]],.006,.001),'paper',{color:['#e2301f','#ffc53a','#ff7fa6','#58c48a'][i%4],at:[p[0],p[1]-.005,.004],rot:[0,0,(t-.5)*.4]})})
  },
  fu(b,{size=.5,text='福',turn=Math.PI}){fu(b,[0,size*.71,.006],size,[0,0,0],text,turn)},
  papercut(b,{size=.7,text='春'}){
    const s=size/2,P={color:'#d9241d',wear:'#8e1512',rep:8};b.group({at:[0,s,0]},b=>{
      for(const k of [.97,.6])b.add(new THREE.RingGeometry(s*(k-.05),s*k,36),'paper',P);times(12,i=>{const a=i/12*TAU;b.add(slab([[0,-s*.16],[s*.075,-s*.03],[s*.05,s*.08],[0,s*.16],[-s*.05,s*.08],[-s*.075,-s*.03]],.004,0,true),'paper',{...P,at:[Math.cos(a)*s*.77,Math.sin(a)*s*.77,0],rot:[0,0,a-H]});b.add(new THREE.CircleGeometry(s*.045,8),'paper',{...P,at:[Math.cos(a+TAU/24)*s*.71,Math.sin(a+TAU/24)*s*.71,.001]});b.add(new THREE.CircleGeometry(s*.075,10),'paper',{...P,at:[Math.cos(a+TAU/24)*s*.98,Math.sin(a+TAU/24)*s*.98,.001]})})
      b.add(new THREE.CircleGeometry(s*.57,28),'ink',{glyph:text,color:'#d9241d',wear:'#fff0d0',at:[0,0,.001]})})
  },
  couplet(b,{text='年年有余',w=.26,color=RED,ink='#1c100c',across=false}){const L=text.length*w*1.05+w*.35;strip(b,text,[0,across?w*.61:L/2,.008],{w,color,ink,across})},
  couplets(b,{left='抢完年货抢座位',right='撞飞亲戚撞红包',top='开席大吉',gap=1.5,h=2.3,w=.25}){const L=left.length*w*1.05+w*.35;strip(b,right,[gap/2+w*.7,h-L/2-.1,.008],{w});strip(b,left,[-gap/2-w*.7,h-L/2-.1,.008],{w});strip(b,top,[0,h+.17,.008],{w:w*1.1,across:true})},
  crackers(b,{h=1.6}){const n=Math.round(h/.075);times(n,j=>{const y=h-.14-j*.075,x=Math.sin(j*.5)*.012;times(4,i=>{const a=i*H+j*.7;cracker(b,[x+Math.cos(a)*.05,y,Math.sin(a)*.05],[Math.sin(a)*.95,0,-Math.cos(a)*.95],1)})});b.add(cyl(.008,.008,h,5),'rope',{at:[0,h/2,0]});b.add(cyl(.075,.075,.13,12),'lacquer',{color:'#c21c1c',at:[0,h-.03,0]});for(const k of [-1,1])b.add(cyl(.078,.078,.02,12),'gold',{at:[0,h-.03+k*.055,0]});b.add(cyl(.09,.06,.1,12),'lacquer',{color:'#c21c1c',at:[0,.06,0]})},
  fireworkbox(b,{w=.6,h=.42,text='沖天炮'}){b.add(box(w,h,w,.015),'brocade',{color:'#b81a1e',rep:6,at:[0,h/2,0]});for(const y of [.03,h-.03])b.add(box(w+.02,.05,w+.02,.008),'fret',{rep:12,at:[0,y,0]});const n=4;times(n*n,i=>{const x=(i%n-(n-1)/2)*w/n*.93,z=(Math.floor(i/n)-(n-1)/2)*w/n*.93;b.add(cyl(w/n*.4,w/n*.4,.05,10),'lacquer',{color:['#ffc53a','#e2301f','#3fa6d8','#58c48a'][(i+Math.floor(i/n))%4],at:[x,h+.02,z]});b.add(cyl(w/n*.27,w/n*.27,.052,8),'glossy',{at:[x,h+.021,z]})});for(const r of [0,H,Math.PI,-H])b.group({rot:[0,r,0]},b=>strip(b,text,[0,h/2,w/2+.008],{w:w*.24,across:true,color:'#b81a1e',ink:'#ffcf5c',metal:1}));b.add(tube([[w*.5,h-.02,w*.4],[w*.62,h+.03,w*.45],[w*.7,h-.08,w*.52]],.009,8,5),'rope')},
  rocket(b){
    b.add(cyl(.068,.068,.34,14),'silk',{pat:'rope',color:'#e02a1e',wear:'#ffd24a',uv:[3,3],rep:1,rough:.35,rot:[0,0,-H]});for(const x of [-.155,.155])b.add(ring(.069,.01,14,5),'gold',{rot:[0,0,H],at:[x,0,0]})
    b.add(lathe([[.092,0],[.07,.06],[.03,.13],[0,.16]],14),'gold',{rot:[0,0,-H],at:[.165,0,0]});times(3,i=>{const a=i/3*TAU;b.group({rot:[a,0,0]},b=>b.add(slab([[-.17,.06],[-.05,.06],[-.13,.15],[-.21,.15]],.014,.003),'paper',{color:'#ffc53a',wear:'#e2801f'}))})
    b.add(cyl(.009,.007,.5,5),'wood',{color:'#c8a46a',rot:[0,0,H],at:[-.27,-.07,0]});b.add(ball(.026,8),'glossy',{color:'#fff',at:[.17,.05,.045]});b.add(ball(.026,8),'glossy',{color:'#fff',at:[.17,.05,-.045]});for(const k of [-1,1])b.add(ball(.014,6),'glossy',{at:[.192,.054,k*.05]})
    b.add(warp(cone(.055,.2,10),v=>{v.x+=0}),'paper',{color:'#ffb347',wear:'#fff2b0',glow:4,rot:[0,0,H],at:[-.27,0,0]})
  },
  iceblock(b){b.add(warp(lumpy(box(.96,1.66,.92,.09,4),.035,2.1),v=>{v.x*=1.04-v.y*.09;v.z*=1.04-v.y*.09}),'ice',{at:[0,.84,0],amount:.22,pat:'crackle',rep:5,glow:.16,color:'#8fd0f4'})},
  // ---- village
  house(b,{w=6,d=4,h=2.7,door=true,roof='#43505a',wall='#8a817a',text='福',seed=1}){
    const over=.55,rise=d*.42,Y=h
    b.add(box(w+.2,.22,d+.2,.03),'stone',{at:[0,.1,0]});b.add(box(w,h,d,0),'bricks',{color:wall,at:[0,h/2+.02,0],rep:3.2});b.add(box(w+.03,h*.34,d+.03,0),'bricks',{color:'#57504c',at:[0,h*.17+.05,0],rep:3.2})
    for(const s of [-1,1]){b.add(slab([[-d/2,0],[d/2,0],[0,rise*.98]],.24,0),'bricks',{color:wall,rep:3.2,rot:[0,H,0],at:[s*(w/2-.12),Y,0]});b.add(slab([[-.16,-.16],[.16,-.16],[.16,.16],[-.16,.16]],.03,.004),'gold',{color:'#b07a3a',rot:[0,H,H/2],at:[s*(w/2+.02),Y+rise*.42,0]})}
    const R=(u,v,lift=0)=>[(u-.5)*(w+over*1.3),Y+rise*Math.pow(1-v,1.18)+.1+lift-v*.16+Math.pow(Math.abs(u*2-1),6)*.2*(1-v*.3),(d/2+over)*v]
    for(const s of [-1,1])b.group({rot:[0,s>0?0:Math.PI,0]},b=>{
      b.add(sheet((u,v)=>R(u,v),16,10),'roof',{color:roof,uv:[Math.round((w+over)*3.4),9],rep:1});b.add(flip(sheet((u,v)=>R(u,v,-.09),8,5)),'wood',{color:'#5a3422',uv:[14,2],rep:1})
      b.add(sheet((u,v)=>{const p=R(u,1);return [p[0],p[1]-v*.09,p[2]]},16,1),'fret',{color:'#5a1c18',uv:[Math.round(w*4),1],rep:1})
      const k=rand(seed*13+s);const a=k()*9;b.add(sheet((u,v)=>{const e=Math.min(1,Math.min(v,1-v,u*3.4,(1-u)*3.4)*9),n=.5+.5*Math.sin(u*9+a)*Math.sin(v*5+a+u*4),p=R(u,Math.min(1,v*.98+.035),(.06+.15*n)*Math.sqrt(e)-.012);p[2]+=Math.sqrt(e)*0+(v>.9?.05*Math.sin(u*23+a):0);return p},34,14),'snow')
      icicles(b,-w/2-over*.4,w/2+over*.4,Y-.0,d/2+over-.02,seed+3+s,.24)
    })
    b.add(tube([[-(w/2+over*.75),Y+rise+.42,0],[-w*.42,Y+rise+.2,0],[0,Y+rise+.16,0],[w*.42,Y+rise+.2,0],[w/2+over*.75,Y+rise+.42,0]],.11,18,8),'tile',{color:'#38444c'});b.add(tube([[-(w/2+over*.7),Y+rise+.5,0],[-w*.42,Y+rise+.29,0],[0,Y+rise+.25,0],[w*.42,Y+rise+.29,0],[w/2+over*.7,Y+rise+.5,0]],.085,18,7,1.3),'snow')
    const f=d/2+.012,x=door?w*.31:w*.22
    if(door){
      b.add(box(1.5,2.16,.1,.02),'wood',{color:'#5a1f16',at:[0,1.13,f]});for(const k of [-1,1]){b.add(box(.64,1.96,.06,.015),'lacquer',{color:'#a3201b',at:[k*.335,1.08,f+.05]});times(9,i=>b.add(ball(.032,7),'gold',{at:[k*(.16+(i%3)*.17),.75+Math.floor(i/3)*.36,f+.085]}));b.add(ring(.055,.011,12,5),'gold',{rot:[H,0,0],at:[k*.09,1.06,f+.1]});fu(b,[k*.335,1.72,f+.088],.3)}
      b.add(box(1.7,.14,.5,.03),'stone',{at:[0,.07,f+.24]});strip(b,'抢座要趁早',[-.98,1.4,f+.02],{w:.25});strip(b,'屁股要够大',[.98,1.4,f+.02],{w:.25});strip(b,'开席大吉',[0,2.38,f+.02],{w:.25,across:true})
    }
    for(const k of [-1,1]){windowPane(b,Math.min(1.25,w*.2),1,[k*x*1.08,1.45,f]);b.group({at:[k*x*1.08,1.1,f+.05]},b=>MAKE.papercut(b,{size:.42,text:k>0?'春':text}))}
    for(const k of [-1,1])b.group({rot:[0,k*H,0]},b=>windowPane(b,.9,.8,[0,1.5,w/2+.012]));b.group({rot:[0,Math.PI,0]},b=>{for(const k of [-1,1])windowPane(b,1.1,.9,[k*w*.24,1.5,f])})
    for(const k of [-1,1])b.group({at:[k*w*.17,h-.52,d/2+over*.62],scale:.72},b=>{b.add(cyl(.008,.008,.6,4),'rope',{at:[0,.65,0]});MAKE.lantern(b)})
  },
  wall(b,{w=4,h=1.7,d=.36}){b.add(box(w,h,d,0),'plaster',{color:'#d9cfbf',wear:'#8d7f70',at:[0,h/2,0]});b.add(box(w+.01,.42,d+.05,.01),'bricks',{color:'#57504c',rep:3.2,at:[0,.2,0]});const n=Math.round(w*4);for(const s of [-1,1])b.group({rot:[0,s>0?0:Math.PI,0]},b=>b.add(sheet((u,v)=>[(u-.5)*w,h+.24-v*.26,v*(d/2+.2)],2,2),'roof',{uv:[n,2],rep:1}));b.add(tube([[-w/2,h+.26,0],[0,h+.26,0],[w/2,h+.26,0]],.07,4,7),'tile');b.add(sheet((u,v)=>{const a=(v-.5)*2.6;return [(u-.5)*w,h+.26+Math.cos(a)*(.12+.035*Math.sin(u*w*3)),Math.sin(a)*.2]},Math.round(w*4),6),'snow',{})},
  gate(b,{w=5,h=4.2,text='开席村'}){
    for(const k of [-1,1]){b.add(cyl(.2,.22,h,16),'lacquer',{color:'#a3201b',at:[k*w/2,h/2,0]});b.add(cyl(.32,.38,.34,16),'stone',{at:[k*w/2,.17,0]});b.add(ring(.215,.03,18,6),'gold',{at:[k*w/2,.42,0]});b.add(ring(.205,.03,18,6),'gold',{at:[k*w/2,h-.9,0]});b.group({at:[k*(w/2-.72),h-1.35,.0],scale:.95},b=>{b.add(cyl(.01,.01,.4,4),'rope',{at:[0,.55,0]});MAKE.lantern(b)})}
    b.add(box(w+1.1,.3,.34,.03),'fret',{color:'#174a4a',rep:5,at:[0,h-.62,0]});b.add(box(w+.6,.2,.3,.03),'wave',{rep:5,at:[0,h-.08,0]});b.add(box(w*.62,.74,.16,.03),'lacquer',{color:'#7e1a16',at:[0,h-.35,.12]});for(const r of [0,Math.PI])strip(b,text,[0,h-.35,r?-.0:.205],{w:.56,across:true,color:'#7e1a16',ink:'#ffcf5c',metal:1,rot:[0,r,0]})
    const L=w+2,D=.85;for(const s of [-1,1])b.group({rot:[0,s>0?0:Math.PI,0]},b=>{const R=(u,v,l=0)=>[(u-.5)*L,h+.62*Math.pow(1-v,1.3)+.1+l+Math.pow(Math.abs(u*2-1),4)*.5,v*D];b.add(sheet((u,v)=>R(u,v),22,6),'roof',{uv:[Math.round(L*3.5),5],rep:1});b.add(flip(sheet((u,v)=>R(u,v,-.09),14,3)),'wood',{color:'#1f5a55',uv:[24,2],rep:1});b.add(sheet((u,v)=>{const p=R(u,1);return [p[0],p[1]-v*.09,p[2]]},22,1),'fret',{uv:[Math.round(L*5),1],rep:1});b.add(sheet((u,v)=>{const e=Math.min(1,Math.min(v,1-v,u*4,(1-u)*4)*9);return R(u,v*.94+.03,(.1+.06*Math.sin(u*17)*Math.sin(v*4+1))*Math.sqrt(e)-.01)},34,8),'snow')})
    b.add(tube([[-L/2,h+1.32,0],[-L*.3,h+.86,0],[0,h+.8,0],[L*.3,h+.86,0],[L/2,h+1.32,0]],.11,22,8),'tile',{color:'#38444c'});b.add(ball(.17,14),'gold',{at:[0,h+1.02,0]})
  },
  fence(b,{w=2.4}){const n=Math.round(w/.22);times(n,i=>{const x=(i+.5)/n*w-w/2,t=.78+Math.sin(i*2.7)*.07;b.add(cyl(.032,.038,t,7),'straw',{color:'#b89a5e',wear:'#6b5428',uv:[3,1.5],rep:1,at:[x,t/2,0],rot:[0,0,Math.sin(i*4.1)*.05]});b.add(ball([.045,.022,.045],6),'snow',{at:[x,t,0]})});for(const y of [.26,.6])b.add(cyl(.024,.024,w,6),'straw',{color:'#a8874a',rot:[0,0,H],at:[0,y,.04]})},
  rug(b,{w=3,d=2,color='#a81d1f'}){b.add(box(w,.03,d,.012,1),'brocade',{color,rep:2.6,at:[0,.016,0]});b.add(box(w+.16,.022,d+.16,.008,1),'fret',{rep:5,at:[0,.012,0]})}
}
export const PROPS=Object.keys(MAKE)
export const GOODS=['fish','bun','orange','envelope','gift','liquor','sausage','ham','chicken','cabbage','candy','firecracker','ingot','dumpling','rice']
// Eight of these ride on every head, so they get a tighter triangle budget.
const SMALL={high:.68,medium:.54,low:.42}
const ALIAS={box:'gift',fruit:'orange',wine:'liquor',cracker:'firecracker',gold:'ingot',flour:'rice',jiaozi:'dumpling',redpacket:'envelope'}
const cache=new Map()
const split=({snow,wet,double,...rest}={})=>[rest,Object.fromEntries(Object.entries({snow,wet,double}).filter(e=>e[1]))]
export function geometry(name,params={}){
  const key=KIT.quality+name+JSON.stringify(params)
  if(!cache.has(key)){const b=new Build();coarse(GOODS.includes(name)?SMALL:null,()=>(MAKE[name]||MAKE.gift)(b,params));cache.set(key,b.geometry())}
  return cache.get(key)
}
const mesh=(g,m,batch)=>{const o=new THREE.Mesh(g,m);o.castShadow=o.receiveShadow=true;if(batch)o.userData.batch=true;return o}
// Do not edit the returned geometry or material: they are shared. `tint` recolours.
export function prop(name,params={}){
  const {tint,...rest}=params,[shape,cover]=split(rest),o=mesh(geometry(name,shape),surface(cover),true)
  if(tint)o.userData.tint=new THREE.Color(tint)
  return o
}
const place=(p,m=new THREE.Matrix4())=>{const s=p.s??1;return m.compose(new THREE.Vector3(p.x||0,p.y||0,p.z||0),new THREE.Quaternion().setFromEuler(new THREE.Euler(p.rx||0,p.a||0,p.rz||0,'YXZ')),new THREE.Vector3(p.sx??s,p.sy??s,p.sz??s))}
// List entries: {x,y,z,a,s} plus optional sx, sy, sz, rx, rz and color. `source` is
// a prop name or any geometry; pass `material` with your own geometry.
export function instances(source,list,{params={},material,cast=true,receive=true}={}){
  const [shape,cover]=split(params),g=typeof source==='string'?geometry(source,shape):source,o=new THREE.InstancedMesh(g,material||surface(cover),Math.max(1,list.length)),c=new THREE.Color()
  list.forEach((p,i)=>{o.setMatrixAt(i,place(p));if(p.color)o.setColorAt(i,c.set(p.color));else if(list.some(q=>q.color))o.setColorAt(i,c.set('#fff'))})
  o.count=list.length;o.castShadow=cast;o.receiveShadow=receive;o.computeBoundingSphere();return o
}
// Bakes many different props into one mesh. Entries: {kind,x,y,z,a,s,…params}.
// Best for scenery seen together; split long streets so the camera can cull them.
export function compose(list,cover={}){
  const b=new Build()
  for(const {kind,x,y,z,a,s,...params} of list)b.group({at:[x||0,y||0,z||0],rot:[0,a||0,0],scale:s||1},b=>(MAKE[kind]||MAKE.gift)(b,params))
  const g=b.geometry({ao:.12});g.userData.shared=false;const o=mesh(g,surface(cover));return o
}
// For one-off merged scenery: build(b=>b.add(box(1,1,1),'wood',{at:[0,1,0]})).
export function build(fn,cover={},options){const b=new Build();fn(b);const g=b.geometry(options);g.userData.shared=false;return mesh(g,surface(cover))}

const inventory=new Set(['fish','gold','orange','bun','cabbage','sausage','duck','gift','wine','pig','envelope'])
let lacquer
function authored(key){return mesh(prefabricated(key),lacquer??=facade(),true)}
export function goods(kind){const o=inventory.has(kind)?authored(kind):prop(MAKE[kind]?kind:ALIAS[kind]||'gift');o.userData.goods=kind;return o}
export function lantern(scale=1){const o=authored('lantern');o.add(halo('#ff5a1e',1.4,.5));o.scale.setScalar(scale);return o}
export function rocket(){
  const o=authored('skyrocket'),h=halo('#ffb050',.7,1.1)
  // The glowing projectile is narrower than a few shadow texels. Skipping its
  // shadow also avoids compiling an extra depth program on the first shot.
  o.castShadow=false;h.position.x=-.3;o.add(h);return o
}
