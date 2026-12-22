// The playable harbour. Every solid block fills exactly the collision box from
// fuse-map.js; anything that sticks out is above head height or a few centimetres deep.
import {W,H,WALLS,SITES} from '../fuse-map.js'
import {Build,dice} from './build.js'
import {U} from './surface.js'
import {sign} from './signs.js'

const {PI,cos,sin,abs}=Math
export const SIZE=[W*U,H*U],SPOTS=SITES.map(s=>({name:s.name,x:s.x*U,z:s.y*U,r:s.r*U}))
const LIVERY=[
  ['#a8261f','nianhuo'],['#1c5e6e','haiyun'],['#b4691c','gongxi'],['#24487a','haiyun'],['#8c1d1a','hongbao'],['#3f6146','nianhuo'],['#9a9587','jiaozi'],['#a3401d','gongxi']
]
const warm='#ffd49a',cool='#cfe4ff',ember='#ff5f2e'
// Lamps feed three things: the baked light map, the visible fitting and its halo.
export function lamps(){
  const l=[]
  for(const [x,z] of [[9,.7],[27,.7],[56,.7],[9,35.3],[27,35.3],[56,35.3]])l.push({x,y:7.4,z,color:z<1?warm:cool,power:3.6,range:20,kind:'mast'})
  for(const z of [9,27])l.push({x:.8,y:6.4,z,color:warm,power:2.2,range:15,kind:'wall'})
  for(const s of SPOTS)l.push({x:s.x,y:5.4,z:s.z,color:'#ff9a4a',power:3.1,range:15,kind:'site'})
  l.push({x:40.3,y:3.7,z:18,color:warm,power:1.5,range:10,kind:'door'},{x:45.25,y:3.7,z:18,color:warm,power:1.5,range:10,kind:'door'},
    {x:19.2,y:3.6,z:17,color:cool,power:1.7,range:11,kind:'door'},{x:25.45,y:3.6,z:19,color:warm,power:1.7,range:11,kind:'door'},
    {x:31.7,y:3.5,z:12.7,color:cool,power:1.3,range:9,kind:'door'},{x:37.9,y:3.5,z:23.3,color:warm,power:1.3,range:9,kind:'door'},
    {x:29,y:4.3,z:18,color:ember,power:1.5,range:9,kind:'string'},{x:35,y:4.1,z:18,color:ember,power:1.5,range:9,kind:'string'})
  return l
}
// b: opaque shell, d: worn decals. Local X runs along the box, doors at +X.
export function container(b,d,{x,y=0,z,L,W:w,H:h,yaw=0,color,logo,id=0,wear=.42,reefer=false,plain=false,pitch=.27}){
  b.at(x,y,z,0,yaw);d.at(x,y,z,0,yaw)
  const paint=()=>b.use(color,'paint',{wear}),r=plain?0:.014
  paint()
  for(const s of [-1,1]){
    b.box(0,.07,s*(w/2-.045),L,.14,.09,r);b.box(0,h-.05,s*(w/2-.035),L,.1,.07,r)
    for(const e of [-1,1])b.box(e*(L/2-.06),h/2,s*(w/2-.06),.12,h-.02,.12,r)
    const depth=reefer?.012:.034,face=[0,h/2+.02,s*(w/2-.014),0,s>0?0:PI,0],size=[L-.24,h-.24,reefer?.12:pitch,depth]
    b.at(...face);b.sheet(...size);b.end()
    if(logo){
      d.use('#ffffff','paint',{wear:.4}).at(face[0],face[1],s*(w/2-.009),0,face[4],0)
      const lw=Math.min(L-1.1,3.1);d.sheet(...size,{x:-.15,y:h*.13,w:lw,h:lw*.25,uv:sign(logo)})
      d.sheet(...size,{x:L/2-.85,y:h*.33,w:1,h:.24,uv:sign('id'+id%4)});d.sheet(...size,{x:-L/2+.8,y:-h*.3,w:.9,h:.23,uv:sign('spec')})
      d.end()
    }
  }
  for(const e of [-1,1]){b.box(e*(L/2-.045),.08,0,.09,.16,w-.2,r);b.box(e*(L/2-.045),h-.06,0,.09,.12,w-.2,r)}
  b.at(0,h-.03,0,-PI/2);b.sheet(L-.1,w-.1,pitch*1.6,.02);b.end()
  b.at(-L/2+.014,h/2,0,0,-PI/2);b.sheet(w-.22,h-.24,pitch,.034);b.end()
  // Door leaves, gaskets, locking bars.
  b.at(L/2,0,0)
  for(const s of [-1,1]){
    paint();const c=s*(w/4-.03),pw=w/2-.17
    b.box(-.05,h/2+.01,c,.05,h-.26,pw,plain?0:.02)
    if(plain)continue
    for(let i=0;i<3;i++)b.box(-.028,.42+i*(h-.62)/3+(h-.62)/6,c,.022,(h-.62)/3-.1,pw-.1,.018)
    b.use('#17191a','rubber').box(-.04,h/2,s*.012,.05,h-.26,.02,.004)
    b.use('#8e9490','steel',{wear:.45})
    for(const k of [.3,.74]){
      const at=s*pw*k+s*.06
      b.tube([.012,.12,at],[.012,h-.1,at],.017,.017,8)
      for(const t of [.2,h*.38,h*.72,h-.2])b.box(-.002,t,at,.036,.07,.08,.008)
      b.box(.028,h*.42,at-s*.1,.016,.03,.26,.005)
    }
    for(const t of [.35,h*.5,h-.35])b.box(-.02,t,s*(w/2-.1),.03,.12,.09,.008)
  }
  b.end()
  if(!plain){
    d.use('#ffffff','paint',{wear:.34}).at(L/2+.004,0,0,0,PI/2)
    if(logo&&id%3===0)d.card(0,h*.52,0,.84,.84,sign('fu'))
    else if(id%3===1)d.card(w*.24,h*.36,0,.42,.42,sign('hazard'))
    d.card(-w*.24,h*.82,.001,.7,.18,sign('id'+id%4));d.end()
    b.use('#7c8280','steel',{wear:.6})
    for(const e of [-1,1])for(const s of [-1,1])for(const t of [.06,h-.06])b.box(e*(L/2-.085),t,s*(w/2-.08),.175,.122,.166,.018)
  }
  b.end();d.end()
}
function crates(b,d,x,z,w,h,ht,r){
  const n=2,s=w/n,t=h/n,k=ht/n,tone=['#8a6238','#7b542e','#94703f','#6f4c2b']
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)for(let l=0;l<n;l++){
    const cx=x-w/2+s*(i+.5),cz=z-h/2+t*(j+.5),cy=k*(l+.5),c=tone[Math.floor(r()*4)]
    b.use('#2a1c10','wood').box(cx,cy,cz,s-.09,k-.07,t-.09,0)
    const faces=[[i?1:-1,0,s,t],[0,j?1:-1,t,s]]
    for(const [ax,az,out,run] of faces){
      const yaw=ax?ax*PI/2:az>0?0:PI
      b.at(cx+ax*(out/2),cy,cz+az*(out/2),0,yaw)
      for(let q=0;q<6;q++){b.use(r()<.5?c:tone[Math.floor(r()*4)],'wood',{wear:.3+r()*.4});b.box(-run/2+(q+.5)*run/6,0,-.034,run/6-.012,k-.02,.024,.005)}
      b.use(c,'wood',{wear:.6})
      for(const e of [-1,1]){b.box(0,e*(k/2-.075),-.012,run-.01,.13,.024,.007);b.box(e*(run/2-.07),0,-.011,.12,k-.28,.023,.007)}
      b.at(0,0,-.013,0,0,Math.atan2(k-.3,run-.3)*(l?1:-1));b.box(0,0,0,Math.hypot(k-.34,run-.34),.11,.02,.006);b.end()
      b.use('#4a4e50','steel',{wear:.75});for(const e of [-1,1])for(const f of [-1,1]){b.box(e*(run/2-.06),f*(k/2-.06),.001,.11,.11,.008,.003)}
      b.end()
      if(r()<.8)d.use('#ffffff','paint',{wear:.5}).at(cx+ax*(out/2+.004),cy+.05,cz+az*(out/2+.004),0,yaw).card(-.1+r()*.2,.24*(r()<.5?-1:1),0,.72,.18,sign('fragile')).end()
      if(r()<.35)d.at(cx+ax*(out/2+.005),cy,cz+az*(out/2+.005),0,yaw).card(.3,0,0,.5,.5,sign('hazard')).end()
    }
    if(l){b.use(c,'wood',{wear:.5});for(let q=0;q<5;q++)b.box(cx-s/2+(q+.5)*s/5,cy+k/2-.013,cz,s/5-.014,.024,t-.01,.005)}
  }
}
export function lantern(b,x,y,z,s=1,color='#ff3a1a'){
  b.at(x,y,z,0,0,0,s)
  b.use(color,'glow',{rough:.2});b.loft([[-.15,.08],[-.13,.13],[-.07,.2],[0,.225],[.07,.2],[.13,.13],[.15,.08]],12)
  b.use('#d9a441','gold');b.loft([[.145,.085],[.185,.08]],10);b.loft([[-.185,.08],[-.145,.085]],10)
  b.tube([0,.18,0],[0,.32,0],.008,.008,5)
  b.use('#b4201a','cloth').loft([[-.42,.035],[-.24,.03],[-.19,.012]],7)
  b.end()
}
function fitting(b,l,face=0){
  b.at(l.x,l.y,l.z,0,face);b.use('#2b3134','steel',{wear:.5}).box(0,.06,0,.62,.1,.34,.02)
  b.use(l.color,'glow',{rough:.62}).box(0,.004,0,.54,.03,.27,.01)
  b.use('#2b3134','steel',{wear:.5});for(const s of [-1,1])b.box(s*.3,.02,0,.02,.1,.34,.005)
  b.end()
}
function machineHouse(b,d,box,i){
  // Foot of the travelling gantry: a heavy steel plinth with bogies and vents.
  const x=(box.x+box.w/2)*U,z=(box.y+box.h/2)*U,w=box.w*U,h=box.h*U,t=box.height*U,yellow='#c98a16'
  b.use('#3d4245','steel',{wear:.6}).box(x,.55,z,w,1.1,h,.05)
  b.use(yellow,'paint',{wear:.5}).box(x,1.1+(t-1.1)/2,z,w,t-1.1,h,.07)
  for(const s of [-1,1]){
    b.at(x,0,z+s*h/2,0,s>0?0:PI);d.at(x,0,z+s*(h/2+.012),0,s>0?0:PI)
    for(let k=-1;k<=1;k++){
      b.use('#22272a','steel',{wear:.5}).box(k*1.55,.52,-.01,1.32,.84,.06,.03)
      b.use('#5d6467','steel',{wear:.7});b.tube([k*1.55-.32,.46,-.02],[k*1.55-.32,.46,.06],.29,.27,18);b.tube([k*1.55+.32,.46,-.02],[k*1.55+.32,.46,.06],.29,.27,18)
      b.use('#c98a16','paint',{wear:.6});for(const e of [-.32,.32])b.tube([k*1.55+e,.46,.02],[k*1.55+e,.46,.085],.1,.08,10)
    }
    b.use(yellow,'paint',{wear:.55});for(const e of [-1,0,1])b.box(e*(w/2-.1),2.6,.0,.16,2.9,.05,.012)
    b.use('#20262a','steel',{wear:.35}).box(-1.25,2.75,.0,1.7,1.5,.05,.02)
    b.use('#4b5356','steel',{wear:.4});for(let k=0;k<9;k++){b.at(-1.25,2.16+k*.148,.02,.6);b.box(0,0,0,1.56,.012,.11,.003);b.end()}
    b.use('#8d9493','steel',{wear:.5}).box(1.2,2.55,.01,1.25,1.7,.05,.02);b.box(1.62,2.5,.05,.05,.26,.05,.01)
    d.use('#ffffff','paint',{wear:.45});for(let k=0;k<3;k++)d.card(-w/2+.83+k*1.66,1.3,0,1.64,.26,sign('caution'))
    d.card(1.2,2.85,.03,.66,.66,sign(s>0===!!i?'noFire':'hazard'));d.card(1.18,3.75,.03,1.2,.3,sign('fuse'))
    b.end();d.end()
  }
  for(const s of [-1,1]){
    b.at(x+s*w/2,0,z,0,s*PI/2);d.at(x+s*(w/2+.012),0,z,0,s*PI/2)
    b.use('#22272a','steel',{wear:.5}).box(0,.55,-.01,h-.5,.8,.05,.03)
    b.use(yellow,'paint',{wear:.55});for(const e of [-1,1])b.box(e*(h/2-.1),2.6,0,.16,2.9,.05,.012)
    if(s>0===!!i){
      // Cable drum
      b.use('#7a2a1e','paint',{wear:.6});b.tube([0,2.55,-.04],[0,2.55,.03],1.05,1.05,28);b.use('#1b1d1e','rubber');for(let k=0;k<4;k++)b.torus(0,2.55,.03,.42+k*.13,.055,30,6)
      b.use('#c98a16','paint',{wear:.5});b.tube([0,2.55,0],[0,2.55,.11],.24,.2,14);for(let k=0;k<6;k++){b.at(0,2.55,.06,0,0,k*PI/3);b.box(.6,0,0,.86,.07,.05,.01);b.end()}
    }else{
      b.use('#9aa09e','steel',{wear:.5});for(const e of [-.24,.24])b.tube([e,.5,.1],[e,4.1,.1],.022,.022,7);for(let k=0;k<11;k++)b.tube([-.24,.7+k*.32,.1],[.24,.7+k*.32,.1],.015,.015,6)
      d.use('#ffffff','paint',{wear:.4}).card(1.05,2.7,0,.7,.7,sign('noFire'))
    }
    d.use('#ffffff','paint',{wear:.45});for(const k of [-1,1])d.card(k*.86,1.3,0,1.7,.26,sign('caution'))
    b.end();d.end()
  }
  b.use('#373d40','steel',{wear:.5}).box(x,t+.05,z,w-.3,.1,h-.3,.02)
}
function gantry(b,d,boxes){
  const [p,q]=boxes.map(o=>[(o.x+o.w/2)*U,(o.y+o.h/2)*U]),y=4.2,top=13.4,yellow='#c98a16',x=p[0]
  const steel=()=>b.use(yellow,'paint',{wear:.46})
  for(const [cx,cz] of [p,q])for(const s of [-1,1]){
    steel();b.beam([cx+s*1.7,y,cz],[cx+s*.95,top,cz],.62,.5,.04)
    b.use('#9aa09e','steel',{wear:.4});b.beam([cx+s*1.55,y+1.6,cz],[cx-s*1.18,y+5.4,cz],.12)
    steel();b.box(cx,y+5.6,cz,3,.32,.34,.03);b.box(cx+s*1.7,y+.12,cz,.95,.24,.9,.03)
  }
  for(const s of [-1,1]){
    steel();b.box(x+s*1.1,top+.45,18,.5,.95,21,.05)
    b.use('#8d9493','steel',{wear:.4});for(const h of [1.15,1.6])b.box(x+s*1.34,top+h,18,.04,.04,21,0);for(let k=0;k<15;k++)b.box(x+s*1.34,top+1.25,7.8+k*1.457,.04,.75,.04,0)
    d.use('#ffffff','paint',{wear:.4}).at(x+s*1.36,top+.45,18,0,s*PI/2);d.card(-5.2,0,0,3.4,.85,sign('haiyun'));for(const e of [-1,1])d.card(e*9.4,0,0,1.6,.4,sign('caution'));d.end()
  }
  steel();for(const e of [-10.2,10.2])b.box(x,top+.45,18+e,2.2,.7,.4,.03)
  // Trolley, ropes, spreader and the hanging container.
  b.use('#40474a','steel',{wear:.5}).box(x,top+1.25,19.4,2.9,.8,2.4,.06);b.use('#c98a16','paint',{wear:.4}).box(x,top-.7,16.6,1.5,1.3,1.6,.08)
  b.use('#9fd0e0','glass').box(x,top-.75,16.6,1.54,.7,1.3,.02);b.use('#ffd9a0','glow',{rough:.12}).box(x,top-.95,16.6,1.3,.3,1.1,0)
  b.use('#1c1f20','rubber');for(const i of [-1,1])for(const j of [-1,1])b.tube([x+i*.9,top+1,19.4+j*.9],[x+i*.75,10.75,19.4+j*2],.018,.018,5)
  b.use('#c98a16','paint',{wear:.55}).box(x,10.6,19.4,1.9,.3,5.6,.04)
  container(b,d,{x,y:7.95,z:19.4,L:5.8,W:2.4,H:2.45,yaw:PI/2,color:'#a8261f',logo:'nianhuo',id:0,wear:.4})
  // Festival banner under the main girder, facing both teams.
  for(const s of [-1,1]){d.use('#ffffff','cloth').at(x+s*1.42,0,12.6,0,s*PI/2);d.card(0,top-1.65,0,3.1,3.1,sign('banner'));d.end()}
  b.use('#6d1210','cloth').box(x,top-1.65,12.6,2.78,3.1,.05,0);b.use('#d9a441','gold').box(x,top-3.24,12.6,2.86,.08,.1,.02)
}
function pumpHall(b,d,box,r){
  const x=(box.x+box.w/2)*U,z=(box.y+box.h/2)*U,w=box.w*U,h=box.h*U,t=box.height*U,clad='#2f5258'
  b.use('#6f716c','concrete',{wear:.4}).box(x,.3,z,w,.6,h,.03)
  for(const s of [-1,1]){
    b.at(x+s*(w/2),0,z,0,s*PI/2);d.at(x+s*(w/2+.02),0,z,0,s*PI/2)
    b.use(clad,'paint',{wear:.5});b.at(0,.6+(t-.6)/2,-.012);b.sheet(h-.1,t-.62,.21,.028);b.end()
    // Roller shutter with guide rails and hazard threshold.
    const sx=s*1.6
    b.use('#8b918d','steel',{wear:.55});b.at(sx,1.62,.012,0,0,PI/2);b.sheet(2.74,2.5,.1,.018);b.end()
    b.use('#c98a16','paint',{wear:.55});for(const e of [-1,1])b.box(sx+e*1.33,1.62,.02,.13,3.1,.09,.015);b.box(sx,3.1,.03,2.8,.3,.12,.02)
    d.use('#ffffff','paint',{wear:.4});d.card(sx,3.1,.082,2.5,.24,sign('caution'));d.card(sx,1.9,.012,1.15,1.15,sign('fu'))
    // Louvre bank and pipes.
    const lx=-s*1.75
    b.use('#1f2628','steel',{wear:.3}).box(lx,2.35,.0,2.5,1.7,.06,.02);b.use('#66706e','steel',{wear:.45})
    for(let k=0;k<11;k++){b.at(lx,1.62+k*.146,.03,.62);b.box(0,0,0,2.38,.012,.12,.003);b.end()}
    b.use('#8f3a22','paint',{wear:.55});for(let k=0;k<3;k++){const px=lx-.9+k*.32;b.tube([px,.1,.09],[px,1.3,.09],.06,.06,10);b.torus(px,1.3,.09,.001,.075,8,6)}
    b.tube([lx-1.05,.62,.1],[lx+1.1,.62,.1],.075,.075,10)
    d.card(lx+1.02,1.1,.03,.46,.46,sign('hazard'))
    d.card(-s*.12,2.15,.012,.8,.8,sign('noFire'))
    b.end();d.end()
  }
  for(const s of [-1,1]){
    b.at(x,0,z+s*h/2,0,s>0?0:PI);d.at(x,0,z+s*(h/2+.02),0,s>0?0:PI)
    b.use(clad,'paint',{wear:.5});b.at(0,.6+(t-.6)/2,-.012);b.sheet(w-.1,t-.62,.21,.028);b.end()
    for(const e of [-1,1]){
      b.use('#2a3134','steel',{wear:.45}).box(e*1.15,2.5,.0,1.6,1.6,.07,.03)
      b.use('#0d1011','rubber');b.tube([e*1.15,2.5,.0],[e*1.15,2.5,.045],.68,.68,24);b.use('#767e7c','steel',{wear:.5});b.torus(e*1.15,2.5,.05,.7,.045,28,7)
      for(let k=0;k<6;k++){b.at(e*1.15,2.5,.055,0,0,k*PI/3+.3);b.at(.36,0,0,.5);b.box(0,0,0,.6,.2,.012,.004);b.end();b.end()}
      b.tube([e*1.15,2.5,.03],[e*1.15,2.5,.1],.11,.09,12);for(let k=0;k<3;k++)b.torus(e*1.15,2.5,.095,.2+k*.18,.008,24,4)
    }
    d.use('#ffffff','paint',{wear:.4}).card(0,1.12,0,2.5,.625,sign(s>0?'haiyun':'nianhuo'));b.end();d.end()
  }
  b.use('#4c5a5b','paint',{wear:.5});for(const [cx,cz] of [[-1,-1],[-1,1],[1,-1],[1,1]])b.box(x+cx*(w/2-.07),.6+(t-.6)/2,z+cz*(h/2-.07),.16,t-.6,.16,.02)
  b.use('#5b6362','steel',{wear:.55}).box(x,t-.06,z,w+.12,.14,h+.12,.02)
  b.use('#4a5153','steel',{wear:.4});for(const k of [-2.3,0,2.3]){b.box(x+(r()-.5),t+.42,z+k,1.5,.7,1.3,.05);b.tube([x+(r()-.5),t+.7,z+k],[x,t+1.25,z+k],.3,.38,16,{bore:.3})}
}
function office(b,d,box){
  const x=(box.x+box.w/2)*U,z=(box.y+box.h/2)*U,w=box.w*U,h=box.h*U,t=box.height*U,low=2.72
  b.use('#7d7b73','concrete',{wear:.5}).box(x,low/2,z,w,low,h,.04)
  b.use('#8b2a20','paint',{wear:.42}).box(x,low+(t-low)/2,z,w-.06,t-low,h-.06,.04)
  b.use('#3a4144','steel',{wear:.5});b.box(x,low,z,w+.1,.14,h+.1,.03);b.box(x,t-.06,z,w+.14,.16,h+.14,.03)
  const side=(run,face)=>{
    // Ribbon windows, lit from inside behind blinds.
    b.use('#262c2f','steel',{wear:.3}).box(0,4.1,.0,run-.7,1.36,.06,.02)
    const n=Math.round((run-.9)/1.05),p=(run-.9)/n
    for(let k=0;k<n;k++){
      const c=-(run-.9)/2+p*(k+.5),on=(k*7+face*3)%5
      b.use(on===0?'#23333b':on===1?'#8fd0ff':'#ffbf70',on===0?'glass':'glow',{rough:on===1?.05:.1}).box(c,4.1,.012,p-.1,1.16,.05,0)
      b.use('#30383b','steel',{wear:.3});if(on>1)for(let j=0;j<(on===2?5:9);j++)b.box(c,4.6-j*.105,.041,p-.12,.03,.008,0)
      if(on===3){b.use('#1b1512','cloth');b.ball(c+.12,4.02,.036,.1,.12,.012,10,6);b.box(c+.12,3.75,.036,.34,.34,.012,.005)}
      b.use('#3a4144','steel',{wear:.4}).box(c-p/2,4.1,.035,.06,1.3,.07,.01)
    }
    b.box(0,3.42,.05,run-.6,.06,.16,.012)
  }
  for(const s of [-1,1]){
    b.at(x+s*(w/2),0,z,0,s*PI/2);d.at(x+s*(w/2+.012),0,z,0,s*PI/2);side(h,s+1)
    // Door with couplets, side window, vents, conduit.
    b.use('#33393c','steel',{wear:.4}).box(0,1.16,.0,1.24,2.32,.07,.02);b.use('#7a1f18','paint',{wear:.5}).box(0,1.14,.03,1.04,2.18,.05,.03)
    b.use('#c9c4b4','steel',{wear:.3}).box(.38,1.06,.075,.05,.18,.05,.012);b.use('#ffcf8a','glow',{rough:.07}).box(0,1.66,.052,.5,.44,.02,0)
    d.use('#ffffff','paint',{wear:.15});d.card(-.86,1.32,.004,.34,1.5,sign('right'));d.card(.86,1.32,.004,.34,1.5,sign('left'));d.card(0,1.18,.052,.56,.56,sign('fu'))
    d.card(-2.4,1.5,.004,.95,.95,sign('wanted'));d.card(2.35,1.5,.004,1,1,sign('noFire'))
    b.use('#50585a','steel',{wear:.5});b.tube([-3.2,0,.06],[-3.2,low,.06],.045,.045,8);b.tube([3.2,0,.06],[3.2,low,.06],.045,.045,8);b.box(-3.2,1.25,.09,.32,.5,.14,.02)
    d.use('#ffffff','glow',{rough:.12}).card(0,3.06,.075,2.5,.62,sign('office'));b.use('#1d2225','steel',{wear:.3}).box(0,3.06,.03,2.62,.74,.1,.02)
    b.end();d.end()
    b.at(x,0,z+s*h/2,0,s>0?0:PI);d.at(x,0,z+s*(h/2+.012),0,s>0?0:PI);side(w,s*2)
    d.use('#ffffff','paint',{wear:.5});for(let k=0;k<2;k++)d.card(-.92+k*1.84,.3,0,1.82,.28,sign('caution'));d.card(0,1.5,0,1.5,1.5,sign('fu'))
    b.end();d.end()
  }
  // Roof: air units, mast, dish and a string of lanterns.
  b.use('#a9aca6','paint',{wear:.45}).box(x-.6,t+.45,z-1.9,1.3,.8,1.2,.05);b.box(x+.5,t+.38,z+1.6,1.1,.66,1.5,.05)
  b.use('#22282a','steel');b.tube([x-.6,t+.8,z-1.9],[x-.6,t+.9,z-1.9],.42,.42,18)
  b.use('#7e8685','steel',{wear:.4});b.tube([x+1.1,t,z-2.6],[x+1.1,t+6.6,z-2.6],.055,.03,8);for(const k of [3.2,4.6,5.6])b.box(x+1.1,t+k,z-2.6,.04,.04,1.2,0)
  b.at(x-.9,t+1.1,z+2.9,0,-.6,.7);b.use('#c9ccc6','paint',{wear:.3});b.loft([[0,.1],[.05,.42],[.16,.7],[.17,.7],[.07,.42],[.03,.1]],18,2,false);b.tube([0,0,0],[0,.55,0],.015,.015,5);b.end()
  b.use('#ff2a14','glow',{rough:.7});b.ball(x+1.1,t+6.65,z-2.6,.07,.07,.07,8,6)
  for(let k=-3;k<=3;k++)for(const s of [-1,1])lantern(b,x+s*(w/2+.16),t-.45,z+k*1.02,.62)
}
function perimeter(b,d,r){
  const [w,h]=SIZE,tone=['#75746d','#6c6d69','#7f7c72']
  // Inland sides: precast wall with buttresses. Seaward sides: kerb and palisade.
  const wall=(L,off,k)=>{
    const n=Math.round(L/3),p=L/n
    for(let i=0;i<n;i++){
      const c=-L/2+p*(i+.5)
      b.use(tone[Math.floor(r()*3)],'concrete',{wear:.5}).box(c,1.44,-.11,p-.03,2.88,.22,.025);b.box(c,2.2,-.0,p-.5,.9,.03,.012)
      b.use('#5f605c','concrete',{wear:.6}).box(-L/2+p*i,1.5,.0,.24,3,.2,.03);b.box(c,.16,.0,p,.32,.14,.03)
      const at=c+off,busy=(k?[[20.3,0]]:[[18.25,22.4]]).some(([a,z])=>at>a-2.5&&at<z+2.5)
      const pick=i%5
      if(!busy&&pick<4)d.use('#ffffff','paint',{wear:.5}).card(c,pick===1?1.35:1.25,.022,...[[1.7,.425,sign('haiyun')],[1,1,sign('noFire')],[1.1,1.1,sign('wanted')],[1.3,1.3,sign('fu')]][pick])
      if(i%4===2)d.use('#e2a32a','paint',{wear:.6}).card(c,2.2,.02,1.9,.3,sign('caution'))
    }
    b.use('#54585a','steel',{wear:.6}).box(0,2.94,-.09,L,.07,.34,.012)
  }
  b.at(w/2,0,0);d.at(w/2,0,0);wall(w,w/2,0);b.end();d.end()
  b.at(0,0,h/2,0,PI/2);d.at(0,0,h/2,0,PI/2);wall(h,h/2,1);b.end();d.end()
  const fence=L=>{
    const n=Math.round(L/3),p=L/n
    b.use('#787871','concrete',{wear:.6}).box(0,.26,-.2,L,.52,.4,.04);b.use('#c98a16','paint',{wear:.65}).box(0,.45,.006,L,.13,.02,.004)
    b.use('#37424a','paint',{wear:.55});for(let i=0;i<=n;i++)b.box(-L/2+p*i,1.72,-.13,.1,2.5,.1,.012)
    b.box(0,2.92,-.13,L,.07,.07,.01);b.box(0,.86,-.13,L,.05,.05,.008);b.box(0,2.5,-.13,L,.04,.04,.006)
    const m=Math.round(L/.17);for(let i=0;i<m;i++)b.box(-L/2+(i+.5)*L/m,1.82,-.11,.022,2.2,.014,0)
  }
  b.at(w/2,0,h,0,PI);fence(w);b.end()
  b.at(w,0,h/2,0,-PI/2);fence(h);b.end()
}
// Overhead lines sag between two points and carry lanterns.
function garland(b,a,c,sag,count){
  const at=t=>[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t-4*t*(1-t)*sag,a[2]+(c[2]-a[2])*t],n=14
  b.use('#15181a','rubber');for(let i=0;i<n;i++)b.tube(at(i/n),at((i+1)/n),.014,.014,4,{cap:false})
  for(let i=1;i<=count;i++){const p=at(i/(count+1));lantern(b,p[0],p[1]-.32,p[2],.9)}
}
export function yard(lean=false){
  const b=new Build(lean),d=new Build(),r=dice(4217),list=lamps(),low=new Build()
  for(const w of WALLS)low.use('#000','concrete').box((w.x+w.w/2)*U,w.height*U/2,(w.y+w.h/2)*U,w.w*U,w.height*U,w.h*U,0)
  let k=0
  for(const [i,w] of WALLS.entries()){
    const x=(w.x+w.w/2)*U,z=(w.y+w.h/2)*U,sx=w.w*U,sz=w.h*U,t=w.height*U
    if(w.kind==='crate'&&w.w===w.h)crates(b,d,x,z,sx,sz,t,r)
    else if(w.kind==='crate')for(const s of [-1,1]){
      const [color,logo]=LIVERY[(k*3+i)%8],reefer=logo==='jiaozi';k++
      container(b,d,{x:x+s*sx/4,z,L:sz,W:sx/2-.012,H:t,yaw:s>0?PI/2:-PI/2,color:reefer?'#c9c6ba':color,logo,id:k,wear:.36+r()*.2,reefer})
    }
    else if(w.kind==='wall'&&w.w===83)for(const lv of [0,1])for(const s of [-1,1]){
      const [color,logo]=LIVERY[(k*5+3)%8];k++
      container(b,d,{x:x+s*sx/4,y:lv*t/2,z,L:sz,W:sx/2-.012,H:t/2-.012,yaw:(z<18)===(lv+s>0)?PI/2:-PI/2,color,logo,id:k,wear:.34+r()*.22})
    }
    else if(w.kind==='wall')office(b,d,w)
    else if(w.h>100)pumpHall(b,d,w,r)
    else machineHouse(b,d,w,w.y<360?0:1)
  }
  gantry(b,d,WALLS.filter(w=>w.kind==='gate'&&w.h<100))
  perimeter(b,d,r)
  for(const l of list){
    if(l.kind==='mast'){
      const s=l.z<18?-1:1,z=l.z+s*1.1
      b.use('#3b4447','steel',{wear:.5});b.tube([l.x,0,z],[l.x,8.2,z],.12,.075,10);b.box(l.x,.2,z,.5,.4,.5,.03);b.beam([l.x,7.9,z],[l.x,7.62,l.z],.08,.08,.01)
      for(const o of [-.42,.42])fitting(b,{...l,x:l.x+o})
      b.use('#3b4447','steel').box(l.x,7.56,l.z,1.5,.06,.08,.01)
    }else if(l.kind==='wall'||l.kind==='door'){
      const along=l.kind==='wall'||abs(l.z-18)<2||l.x<32||l.x>37
      if(l.kind==='wall'){b.use('#3b4447','steel',{wear:.5}).box(.3,l.y+.12,l.z,1.2,.07,.07,.01);b.tube([-.2,0,l.z],[-.2,l.y+.4,l.z],.09,.07,9)}
      fitting(b,l,along?PI/2:0)
    }
  }
  // Site beacons: giant lantern cubes hung on wires above each pad.
  for(const s of SPOTS){
    b.use('#15181a','rubber');for(const e of [-1,1])b.tube([s.x+e*.6,6.6,s.z],[s.x+e*4,7.7,s.z<18?-.4:36.4],.014,.014,4)
    b.use('#8c1712','paint',{wear:.3});for(const e of [-1,1])b.box(s.x,5.95+e*.78,s.z,1.62,.12,1.62,.03);for(const i of [-1,1])for(const j of [-1,1])b.box(s.x+i*.76,5.95,s.z+j*.76,.1,1.5,.1,.02)
    b.use('#d9a441','gold').box(s.x,6.86,s.z,.5,.12,.5,.03);b.use('#b4201a','cloth').loft([[5,.05],[5.12,.03],[5.14,.01]],8)
    for(let i=0;i<4;i++){b.at(s.x+cos(i*PI/2+PI/4)*1.06,5,s.z+sin(i*PI/2+PI/4)*1.06);b.use('#d9a441','gold');b.ball(0,.08,0,.05,.05,.05,8,6);b.use('#b4201a','cloth').loft([[-.42,.045],[-.05,.03],[.04,.012]],7);b.end()}
  }
  const o=WALLS[11],hall=WALLS[10],roof=o.height*U
  garland(b,[(o.x+2)*U,roof+.4,16.2],[(hall.x+hall.w-2)*U,hall.height*U+.6,16.4],1.1,7)
  garland(b,[(o.x+2)*U,roof+.4,19.8],[(hall.x+hall.w-2)*U,hall.height*U+.6,19.6],1.1,7)
  garland(b,[(o.x+o.w-2)*U,roof+.4,15],[59.9,5.2,9],.8,6);garland(b,[(o.x+o.w-2)*U,roof+.4,21],[59.9,5.2,27],.8,6)
  garland(b,[.1,5.6,14],[(hall.x+2)*U,hall.height*U+.5,15.5],1,8);garland(b,[.1,5.6,22],[(hall.x+2)*U,hall.height*U+.5,20.5],1,8)
  b.use('#3b4447','steel',{wear:.5});for(const [x,z] of [[60.15,9],[60.15,27],[-.15,14],[-.15,22]])b.tube([x,0,z],[x,5.7,z],.07,.05,8)
  return {shell:b,decals:d,low,lamps:list}
}
