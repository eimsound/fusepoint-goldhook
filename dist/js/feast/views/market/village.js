// Everything that never moves: houses, stalls, gates, walls, trees and hills.
// Playable pieces are built from the same solids the rules collide with.
import * as THREE from '../../../../vendor/three.js'
import {Builder,CUT,SPAN,bake,hash,makeSurfaces,noise} from './surface.js'
const {smoothstep}=THREE.MathUtils
const {CylinderGeometry:Tube,SphereGeometry:Ball,TorusGeometry:Ring,PlaneGeometry:Plane}=THREE
const HALF=Math.PI/2

// ---- painted words ---------------------------------------------------------------
const SHOPS={fish:'大鲤鱼',bun:'热馒头',orange:'砂糖橘',duck:'挂炉烤鸭',sausage:'自家腊肠',wine:'老白干',cabbage:'大白菜',gift:'点心匣子'}
const COUPLETS=['年货顶在头顶上','笑声传到村口外','抢来鱼肉满桌香','撞飞亲戚不记仇','红包塞满大棉袄','白菜堆成小山包']
const FONT='"STKaiti","KaiTi","Kaiti SC","Noto Serif SC","Songti SC","Microsoft YaHei",serif'
function atlas(){
  const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d'),at={}
  g.textAlign='center';g.textBaseline='middle'
  const plate=(name,x,y,w,h,fill,edge)=>{
    g.fillStyle=fill;g.fillRect(x,y,w,h);g.strokeStyle=edge;g.lineWidth=Math.min(w,h)*.045;g.strokeRect(x+g.lineWidth,y+g.lineWidth,w-g.lineWidth*2,h-g.lineWidth*2)
    for(let i=0;i<60;i++){g.fillStyle=i%2?'#0000000d':'#ffffff0d';g.fillRect(x+hash(i,x)*w,y,1+hash(i,3)*3,h)}
    at[name]=[x/1024,1-(y+h)/1024,w/1024,h/1024]
  }
  COUPLETS.forEach((t,i)=>{
    const x=i*88;plate('c'+i,x,0,80,560,'#b5191b','#e9b949');g.fillStyle='#ffdf8a';g.font='900 66px '+FONT
    ;[...t].forEach((k,j)=>g.fillText(k,x+40,48+j*77))
  })
  Object.entries(SHOPS).forEach(([k,t],i)=>{
    const x=540+(i%2)*242,y=Math.floor(i/2)*112;plate(k,x,y,234,104,i%3?'#5b2412':'#7c1517','#e2ab45');g.fillStyle='#ffe3a0';g.font=`900 ${t.length>3?50:62}px `+FONT;g.fillText(t,x+117,y+55)
  })
  plate('gate',0,580,520,130,'#611014','#f0c150');g.fillStyle='#ffd873';g.font='900 100px '+FONT;g.fillText('年 货 大 集',260,648)
  plate('last',0,730,520,110,'#b5191b','#fff0c0');g.fillStyle='#fff3cf';g.font='900 78px '+FONT;g.fillText('末 班 车',260,788)
  plate('top',540,460,300,84,'#b5191b','#e9b949');g.fillStyle='#ffdf8a';g.font='900 58px '+FONT;g.fillText('抢就完了',690,504)
  plate('fu',540,560,220,220,'#c21d1c','#f0c150');g.fillStyle='#ffd873';g.font='900 170px '+FONT;g.fillText('福',650,678)
  plate('granny',540,800,440,110,'#611014','#f0c150');g.fillStyle='#ffd873';g.font='900 74px '+FONT;g.fillText('姥 姥 家',760,858)
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4
  return {at,map}
}
function sign(b,at,name,w,h,x,y,z,o){
  const g=new Plane(w,h),[u,v,du,dv]=at[name],uv=g.attributes.uv
  for(let i=0;i<4;i++)uv.setXY(i,u+uv.getX(i)*du,v+uv.getY(i)*dv)
  b.add('sign',g,'#fff',x,y,z,o)
}

// ---- roofs and snow --------------------------------------------------------------
function sheet(nx,nz,at,slope){
  const p=[],index=[],s=[]
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){p.push(...at(i/nx,j/nz));if(slope)s.push(slope(j/nz))}
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,c=a+nx+1;index.push(a,c,a+1,a+1,c,c+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3))
  if(slope)g.setAttribute('slope',new THREE.Float32BufferAttribute(s,1))
  g.setIndex(index);g.computeVertexNormals();return g
}
// Ridge runs along x. `deep` is the half depth, y0 the eaves, y1 the ridge.
export function roof(b,w,deep,y0,y1,{rows=.34,snow=.86,seed=0}={}){
  const rise=y1-y0,line=t=>y0+rise*(t*.94+.06*t*t)+(t<.12?(.12-t)*.9:0),length=Math.hypot(rise,deep)
  for(const s of [1,-1]){
    b.add('tile',sheet(2,7,(u,t)=>[(.5-u)*w*s,line(t),s*deep*(1-t)],t=>t*length),'#5b6a74')
    if(rows)for(let i=0;i<=Math.round(w/rows);i++){
      const x=-w/2+i*w/Math.round(w/rows)
      b.add('tile',sheet(3,3,(u,t)=>{const a=Math.PI*u;return [x+Math.cos(a)*.075*s,line(t)+Math.sin(a)*.075+.01,s*deep*(1-t)]},t=>t*length),'#4a5962')
      b.add('tile',new THREE.CircleGeometry(.09,8),'#7d8b93',x,line(0)+.01,s*(deep+.01),{ry:s>0?0:Math.PI})
    }
    // The blanket dips below the tiles where it has slid off, leaving a ragged edge.
    b.add('snow',sheet(Math.ceil(w*(rows===.34?3:1.8)),rows===.34?9:7,(u,t)=>{
      const x=(u-.5)*w,bare=(1-snow)+.2*noise(x*.9+seed,s*3+seed)+.05*noise(x*4,seed),k=smoothstep(t,bare-.02,bare+.09)*smoothstep(Math.min(u,1-u)*w,.02,.28)
      return [-x*s,line(t)-.09+k*(.24+.07*noise(x*1.7+seed,t*5)),s*(deep*(1-t)+k*.04)]
    }),'#fff')
  }
  for(const s of [1,-1])b.add('brick',sheet(8,1,(u,t)=>{const z=(u-.5)*deep*1.7*s;return [s*(w/2-.4),t?line(1-Math.abs(z)/deep)-.05:y0-.15,-z]}),'#8b827b')
  b.add('tile',new THREE.RoundedBoxGeometry(w+.1,.2,.2,1,.05),'#3c4850',0,y1+.08)
  for(const s of [1,-1])b.add('tile',new THREE.ConeGeometry(.13,.5,6),'#3c4850',s*(w/2+.02),y1+.28,0,{rz:-s*.5})
  cap(b,w-.2,.24,0,y1+.17,0,.12,seed)
}
export function cap(b,w,d,x,y,z,h=.16,seed=0){
  const nx=Math.max(4,Math.ceil(w*3)),nz=Math.max(4,Math.ceil(d*3))
  b.add('snow',sheet(nx,nz,(u,v)=>{
    const e=Math.min(Math.min(u,1-u)*w,Math.min(v,1-v)*d),k=Math.sqrt(Math.min(1,e/.16))
    const over=k<.01?.03:0,px=(u-.5)*(w+over*2),pz=(v-.5)*(d+over*2)
    return [px,k*h*(.75+.5*noise(px*1.9+x+seed,pz*1.9+z))-.03*(1-k),pz]
  }),'#fff',x,y,z)
}
const LIT=['#ffb54d','#ffc873','#ff9d3a']
function pane(b,w,h,x,y,z,kind,bright=1,o){
  b.add('window',new Plane(w,h),new THREE.Color(bright,kind,hash(x+w,y)),x,y,z,o)
}
// Front faces +z. Used for the ring of homes and, scaled down, the playable pair.
function dwelling(b,at,w,h,d,{pair=0,seed=0,simple=false,door=true,bright=1}={}){
  b.box('brick',w,h,d,['#8b827b','#7d7672','#968a80'][seed%3],0,h/2,0)
  if(simple){for(const x of [-w*.25,w*.25])if(hash(seed,x)>.25)pane(b,1,.9,x,h*.55,d/2+.02,0,.8*bright);return}
  b.box('stone',w+.12,.34,d+.12,'#6b6c70',0,.17)
  for(const x of [-w/2+.1,w/2-.1])for(const z of [d/2+.03])b.pole('lacquer',.1,h,'#8c1f1c',x,h/2,z,{},10)
  b.box('lacquer',w+.2,.2,.18,'#8c1f1c',0,h-.12,d/2+.05).box('lacquer',w+.2,.08,.2,'#d9a441',0,h-.27,d/2+.05)
  const side=door?w*.31:w*.24
  for(const x of door?[-side,side]:[-side,side]){
    pane(b,1.15,1.1,x,1.42,d/2+.05,0,bright)
    b.box('wood',1.35,.1,.12,'#5b2a18',x,.82,d/2+.05).box('wood',1.35,.1,.12,'#5b2a18',x,2.02,d/2+.05);for(const s of [-1,1])b.box('wood',.1,1.2,.12,'#5b2a18',x+s*.63,1.42,d/2+.05)
  }
  if(!door)return
  pane(b,1.2,1.9,0,1.1,d/2+.05,1,bright*.8);b.box('lacquer',1.5,.14,.18,'#7c1a18',0,2.12,d/2+.06)
  for(const s of [-1,1]){b.box('lacquer',.14,2.05,.18,'#7c1a18',s*.68,1.05,d/2+.06);sign(b,at,'c'+(pair*2+(s>0?0:1)),.27,1.75,s*.93,1.28,d/2+.09)}
  sign(b,at,'top',1.1,.3,0,2.32,d/2+.17);sign(b,at,'fu',.46,.46,0,1.35,d/2+.1,{rz:HALF/2})
  b.box('stone',1.8,.16,.6,'#7b7c80',0,.08,d/2+.36)
}
function tree(b,x,z,seed){
  const grow=(from,dir,len,r,level)=>{
    const to=from.clone().addScaledVector(dir,len),mid=from.clone().add(to).multiplyScalar(.5),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir),e=new THREE.Euler().setFromQuaternion(q)
    b.add('wood',new Tube(r*.68,r,len,level>1?6:4,1,true),'#4a3527',mid.x,mid.y,mid.z,{rx:e.x,ry:e.y,rz:e.z})
    if(level<3)b.add('snow',new Tube(r*.5,r*.7,len*.9,4,1,true),'#fff',mid.x,mid.y+r*.75,mid.z,{rx:e.x,ry:e.y,rz:e.z})
    if(!level){if(hash(seed,len*99)>.45)b.add('paint',new Ball(.09,7,5),'#ff7a1c',to.x,to.y-.12,to.z);return}
    for(let i=0;i<3;i++){const a=i*2.1+seed+level*1.3,k=.55+hash(seed+i,level)*.4;grow(to,dir.clone().multiplyScalar(.75).add(new THREE.Vector3(Math.cos(a)*k,.18,Math.sin(a)*k)).normalize(),len*.7,r*.6,level-1)}
  }
  grow(new THREE.Vector3(x,-.1,z),new THREE.Vector3(.08,1,.05).normalize(),1.9,.2,3)
}
function snowman(b,x,z,ry,scarf){
  b.at(x,0,z,ry,()=>{
    b.add('snow',new Ball(.55,18,12),'#fff',0,.42).add('snow',new Ball(.4,16,11),'#fff',0,1.12).add('snow',new Ball(.29,14,10),'#fff',0,1.66)
    b.add('paint',new THREE.ConeGeometry(.05,.34,8),'#f07a1c',0,1.66,.4,{rx:HALF}).add('paint',new Ring(.3,.07,8,16),scarf,0,1.42,0,{rx:HALF}).box('paint',.14,.5,.06,scarf,.16,1.2,.34)
    for(const s of [-1,1])b.add('paint',new Ball(.035,6,5),'#15110f',s*.1,1.74,.26).pole('wood',.022,.8,'#4a3527',s*.62,1.25,0,{rz:-s*1.05},5)
    b.add('paint',new Tube(.2,.24,.3,14),'#b7352b',0,2.0).add('paint',new Ring(.24,.04,6,14),'#7c1a18',0,1.87,0,{rx:HALF})
  })
}
function firepit(b,x,z){
  for(let i=0;i<11;i++){const a=i*.571;b.add('stone',new THREE.DodecahedronGeometry(.2,0),['#6c6a6b','#565456','#7f7b78'][i%3],x+Math.cos(a)*.78,.08,z+Math.sin(a)*.78,{ry:a*3,rx:a,s:[1.1,.8,1]})}
  for(let i=0;i<5;i++){const a=i*1.257;b.pole('wood',.09,1.05,'#3a2115',x+Math.cos(a)*.24,.34,z+Math.sin(a)*.24,{rz:Math.cos(a)*.75,rx:-Math.sin(a)*.75},7)}
  b.add('ember',new Ball(.5,14,6,0,6.2832,0,HALF),'#ff5a14',x,-.12,z,{s:[1,.5,1]})
}

const CLOTHS=[['#c2261f','#f3e3c3'],['#1f6f8b','#f3e3c3'],['#d98a1c','#fff0cf'],['#2f7a4a','#f3e3c3']]
function stall(b,at,[x,z,s,kind],i){
  const [tone,pale]=CLOTHS[i%4]
  b.at(x,0,z,s>0?0:Math.PI,()=>{
    b.soft('wood',3,.1,1.3,'#8a5630',0,.86,0,{},.03).box('wood',2.86,.8,1.12,'#6f4224',0,.41)
    for(const u of [-1.4,0,1.4])b.box('wood',.1,.84,.06,'#4f2d18',u,.42,.6)
    b.add('cloth',sheet(18,3,(u,v)=>[(u-.5)*3.06,.9-v*.36*(1+.12*Math.cos(u*37.7)),.665+.03*Math.sin(u*37.7)*v]),tone)
    for(const u of [-1.6,1.6])for(const v of [-1,1])b.pole('wood',.055,2.4,'#5b341c',u,1.2,v,{},7)
    // Cloth roof: seven sewn strips with a slack middle and a scalloped hem.
    for(let k=0;k<7;k++){
      const x0=-1.75+k*.5,c=k%2?pale:tone
      b.add('cloth',sheet(2,6,(u,v)=>{const px=x0+u*.5,pz=(v-.5)*2.3;return [px,2.45-.1*Math.cos(px*.89)*Math.cos(pz*1.3)+.05,pz]}),c)
      for(const f of [1,-1])b.add('cloth',sheet(4,2,(u,v)=>[x0+(f>0?u:1-u)*.5,2.45-v*(.2+.14*Math.sin(u*Math.PI)),f*(1.15+.02*v)]),c)
    }
    for(const f of [1,-1])for(let k=0;k<5;k++)b.add('cloth',sheet(4,2,(u,v)=>[f*(1.75+.02*v),2.45-v*(.2+.14*Math.sin(u*Math.PI)),(k-2.5+(f>0?1-u:u))*.46]),k%2?pale:tone)
    b.box('wood',3.4,.08,.08,'#5b341c',0,2.3,1).box('wood',3.4,.08,.08,'#5b341c',0,2.3,-1)
    sign(b,at,kind,1.9,.62,0,1.86,1.19);b.box('wood',1.98,.7,.05,'#3f2110',0,1.86,1.155)
    // Trays behind the pick-up row, tilted towards the buyer.
    for(const u of [-1,0,1])b.box('wood',.9,.1,.55,'#5b341c',u,1.02,-.3,{rx:.35})
  })
}
function gate(b,at,x,face){
  b.at(x,0,0,0,()=>{
    for(const z of [-3.3,3.3]){
      b.pole('lacquer',.27,3.9,'#a3201c',0,2.1,z,{},14).add('stone',new Tube(.36,.42,.4,14),'#8a8a8c',0,.2,z).add('gold',new Ring(.28,.05,8,18),'#fff',0,3.5,z,{rx:HALF})
      b.box('lacquer',.18,.6,1.1,'#1f5f58',0,3.5,z*.86,{})
    }
    b.soft('lacquer',.5,.5,7.9,'#a3201c',0,3.62,0,{},.05).box('lacquer',.54,.1,7.9,'#2c7a70',0,3.32)
    for(let i=0;i<9;i++)b.box('lacquer',.9,.16,.16,i%2?'#2c7a70':'#d9a441',0,3.93,-3.6+i*.9)
    // The walkable top is a flat beam at exactly 4.5.
    b.soft('tile',1.3,.42,8.4,'#4d5b63',0,4.26,0,{},.06)
    for(let i=0;i<26;i++)for(const s of [-1,1])b.add('tile',new Tube(.1,.1,.06,8),'#6d7b83',s*.67,4.12,-4+i*.32,{rz:HALF})
    cap(b,1.28,8.3,0,4.42,0,.1,x)
    for(const s of [-1,1])b.add('tile',new THREE.ConeGeometry(.16,.7,6),'#3c4850',0,4.62,s*4.25,{rx:s*.7})
    for(const s of [-1,1]){sign(b,at,'gate',3.3,.82,s*.3,3.62,0,{ry:s*HALF});b.box('gold',.02,.92,3.42,'#fff',s*.27,3.62,0)}
  })
}
function crate(b,o,i){
  const top=o.y+o.h,tone=['#8a5a32','#7a4d2b','#94633a'][i%3],tiers=o.h>2?2:1,h=o.h/tiers
  for(let k=0;k<tiers;k++){
    const y=o.y+h*k,w=o.w-.02
    b.box('plank',w-.08,h-.04,w-.08,tone,o.x,y+h/2,o.z)
    for(const s of [-1,1])for(const q of [-1,1])b.box('wood',.12,h,.12,'#5b371f',o.x+s*(w/2-.06),y+h/2,o.z+q*(w/2-.06)).box('wood',q>0?w:.1,.1,q>0?.1:w,'#5b371f',o.x+(q>0?0:s*(w/2-.05)),y+(q>0&&s>0?h-.05:.05),o.z+(q>0?s*(w/2-.05):0))
    for(const s of [-1,1])b.box('wood',.1,h*1.22,.05,'#6b4226',o.x,y+h/2,o.z+s*(w/2-.02),{rz:s*.72})
  }
  cap(b,o.w-.04,o.d-.04,o.x,top-.05,o.z,.1,i)
}

export function village(level,quality){
  const b=new Builder(),{at,map}=atlas(),hw=level.w/2,hd=level.d/2,lights=[],lanterns=[],halos=[],smokes=[],steam=[],decor=[],strings=[]
  const lamp=(x,y,z,s=.62)=>{lanterns.push([x,y,z,s]);lights.push([x,z,3.1,.34*Math.max(.35,1-(y-2)*.13)])}
  const string=(p,q,n,sag=.7)=>{
    const pts=[];for(let i=0;i<=n*2;i++){const t=i/(n*2);pts.push(new THREE.Vector3(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t-sag*4*t*(1-t),p[2]+(q[2]-p[2])*t))}
    strings.push(pts);for(let i=1;i<n*2;i+=2)lamp(pts[i].x,pts[i].y-.36,pts[i].z)
  }
  // Playable pieces.
  for(const [i,[x,z]] of level.houses.entries()){
    b.at(x,0,z,x<0?0:Math.PI,()=>{
      dwelling(b,at,5.2,2.5,4.2,{pair:i,seed:i,bright:1.1})
      for(const s of [-1,1])pane(b,1.1,1,s*2.62,1.45,-.4,0,1,{ry:s*HALF})
      pane(b,1.3,1,0,1.45,-2.12,0,1,{ry:Math.PI});b.box('wood',5.9,.1,4.9,'#5b341c',0,2.56)
      roof(b,6,2.5,2.62,3.86,{seed:i*7+1})
      for(const s of [-1,1])b.box('brick',.12,.9,2.6,'#7d7672',s*2.55,2.95,0)
    })
    const f=x<0?1:-1;for(const s of [-1,1])lamp(x+s*2.2,2.2,z+f*2.45,.7)
    lights.push([x,z+f*3,4,.55],[x-2.6,z,3,.4],[x+2.6,z,3,.4]);smokes.push([x+1.4,4.6,z-.6*f,.8]);b.box('brick',.6,1.1,.6,'#7d7672',x+1.4,4,z-.6*f)
  }
  for(const [i,o] of level.stalls.entries()){
    stall(b,at,o,i);const [x,z,s,kind]=o
    lights.push([x,z+s*.6,2.9,.75]);lamp(x-1.45*s,1.95,z+s*1.12,.42);lamp(x+1.45*s,1.95,z+s*1.12,.42)
    if(kind==='bun'||kind==='duck')steam.push([x,1.3,z,.8])
    for(let k=0;k<3;k++)for(let r=0;r<(quality==='low'?1:2);r++)decor.push([kind,x+(k-1)+(r-.5)*.42*(quality==='low'?0:1),1.06,z-s*.3,k*1.7+r+(s>0?0:3.14),.86])
  }
  for(const x of level.gates){gate(b,at,x);for(const z of [-2,2]){lamp(x+.5,3,z,.8);lamp(x-.5,3,z,.8)}}
  for(const [i,o] of level.solids.entries())if(o.kind==='crate')crate(b,o,i)
  for(const [x,z] of level.fires){firepit(b,x,z);lights.push([x,z,4.6,1.7]);smokes.push([x,1.4,z,1])}

  // The ring of homes around the square.
  const homes=level.homes,wide=homes.length>4,spots=[]
  for(const s of [-1,1])for(const x of wide?[-18.4,-10,0,10,18.4]:[-14,-7,0,7,14])spots.push([x,s*(hd+2.7),s<0?0:Math.PI])
  for(const s of [-1,1])for(const z of [-6.5,6.5])spots.push([s*(hw+2.7),z,-s*HALF])
  for(const s of [-1,1])for(const z of [-13.2,13.2])if(wide)spots.push([s*(hw+4.6),z,-s*HALF])
  for(const [i,[x,z,ry]] of spots.entries()){
    const mama=x===0&&z<0,w=wide?6.6:6,h=mama?6:2.8+hash(i,2)*.5
    b.at(x,0,z,ry,()=>{
      if(mama){
        b.box('brick',7,6,3.4,'#8d7d72',0,3,-.2);b.box('stone',7.1,.4,3.5,'#6b6c70',0,.2,-.2)
        for(const u of [-2.6,2.6])pane(b,1.2,1.2,u,1.6,1.53,0,1.1)
        for(const u of [-2.4,2.4])pane(b,1.3,1.3,u,4.5,1.53,0,1.2)
        pane(b,1.4,2,0,4.35,1.53,1,1.5);sign(b,at,'granny',2.4,.6,0,5.72,1.56);sign(b,at,'c4',.3,1.95,1,4.4,1.57);sign(b,at,'c5',.3,1.95,-1,4.4,1.57)
        // Balcony with a carved rail.
        b.soft('wood',4.6,.18,1.7,'#6b3b1d',0,3.2,2.2,{},.04).box('lacquer',4.6,.1,.1,'#a3201c',0,4.05,3)
        for(let k=0;k<12;k++)b.pole('lacquer',.035,.82,'#a3201c',-2.2+k*.4,3.65,3,{},6)
        for(const u of [-1,1]){b.box('lacquer',.1,.1,1.6,'#a3201c',u*2.25,4.05,2.2).pole('lacquer',.09,3.1,'#8c1f1c',u*2.2,1.6,2.9,{},10);for(let k=0;k<4;k++)b.pole('lacquer',.035,.82,'#a3201c',u*2.25,3.65,1.6+k*.4,{},6)}
        for(const u of [-1.3,1.3])for(const v of [-1,1])b.pole('lacquer',.12,6,'#8c1f1c',u*2.6,3,1.55,{},10)
        b.at(0,0,-.2,0,()=>roof(b,8,2.7,6.05,7.9,{seed:4}))
      }else{
        dwelling(b,at,w,h,3.4,{pair:i%3,seed:i})
        roof(b,w+.9,2.4,h+.02,h+1.55+hash(i,5)*.4,{seed:i*3,rows:quality==='low'?0:.46})
        b.box('brick',.6,1.3,.6,'#6d6662',w*.3,h+1.4,-.7)
      }
    })
    const c=Math.sin(ry),n=Math.cos(ry),out=(u,v)=>[x+n*u+c*v,z-c*u+n*v]
    if(mama){for(const u of [-2,2])lamp(...[u,5.35,z+2.6],.95);lights.push([0,z+3.4,5,.8]);steam.push([1.7,3.6,z+2.3,.8])}
    else{for(const u of [-1.6,1.6]){const [lx,lz]=out(u,2.2);lamp(lx,2.3,lz,.66)}const [lx,lz]=out(0,3);lights.push([lx,lz,3.8,.6]);const [sx,sz]=out(w*.3,-.7);smokes.push([sx,h+2.4,sz,.7])}
  }
  // Quieter second row, only seen over the first.
  for(let i=0;i<18;i++){
    const a=i/18*6.283+.17,rx=hw+15+hash(i,8)*4,rz=hd+14+hash(i,9)*4,x=Math.cos(a)*rx,z=Math.sin(a)*rz;if(Math.abs(z)<6)continue
    b.at(x,0,z,Math.atan2(-x,-z)+(hash(i)-.5)*.5,()=>{const w=6+hash(i,4)*3;dwelling(b,at,w,3.2,4,{simple:true,seed:i});roof(b,w+1,2.9,3.2,5.1,{rows:0,snow:.97,seed:i})})
    if(i%3===0)smokes.push([x,5.6,z,1.1])
  }
  // Courtyard wall with doorways, open where the street comes in.
  const wall=(x,z,w,d)=>{b.box('brick',w,.95,d,'#857b74',x,.47,z);cap(b,w+.12,d+.12,x,.92,z,.2,x+z)}
  for(const s of [-1,1]){
    const doors=spots.filter(o=>Math.sign(o[1])===s&&Math.abs(o[2]%Math.PI)<.01).map(o=>o[0]).sort((p,q)=>p-q)
    let from=-hw-.4;for(const x of [...doors.filter(x=>Math.abs(x)<hw-1),hw+.4+1.3]){const to=x-1.3;if(to-from>.5)wall((from+to)/2,s*(hd+.45),to-from,.4);from=x+1.3}
    for(const q of [-1,1]){wall(s*(hw+.45),q*3.65,.4,.9);wall(s*(hw+.45),q*(hd+7.9)/2,.4,hd-7.9+.3);b.pole('lacquer',.12,3.4,'#8c1f1c',s*(hw+.45),1.7,q*3.1,{},8);lamp(s*(hw+.45),3.1,q*2.75,.9)}
  }
  // Lantern lines. High enough that the camera travels below them.
  for(const z of [-3.6,3.6]){string([-7.2,5.5,z],[7.2,5.5,z],7,.55);for(const s of [-1,1])string([s*7.2,5.5,z],[s*(hw+.5),5.3,z*1.05],Math.round((hw-6)/2.2),.5)}
  for(const s of [-1,1])for(const x of [-7.2,7.2]){b.pole('wood',.06,1.4,'#5b341c',x,5,s*3.6,{},6);string([x,5.6,s*3.6],[0,6,s*(hd+.6)],6,.8)}
  for(const pts of strings)b.add('paint',new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),pts.length,.016,3),'#2a1a14')
  for(const [x,z,i] of [[-hw-1.6,-hd-.8,1],[hw+1.4,hd+1,2],[hw+2,-hd-1,3],[-hw-1.8,hd+1.2,4]])tree(b,x,z,i)
  snowman(b,wide?-14:-11.4,-hd+.9,.5,'#2f7a4a');snowman(b,wide?14.4:11,hd-.9,3.6,'#d8a21c')
  // Hills with pines, then the ground itself with banks outside the wall.
  for(const [r,h,seed] of [[58,9,1],[84,19,5]])b.add('hill',sheet(96,5,(u,t)=>{const a=-u*6.2832,k=Math.sin(t*Math.PI*.5);return [Math.cos(a)*(r+t*16),-1+k*h*(.35+noise(Math.cos(a)*2.4+seed,Math.sin(a)*2.4+seed)*.9+noise(Math.cos(a)*9,Math.sin(a)*9+seed)*.22),Math.sin(a)*(r+t*16)]}),'#7f93bd')
  for(let i=0;i<70;i++){const a=hash(i,1)*6.283,r=50+hash(i,2)*9,s=1.4+hash(i,3)*1.8;for(let k=0;k<3;k++)b.add('hill',new THREE.ConeGeometry((1.05-k*.27)*s,1.25*s,6),k?'#8fa3c9':'#5f7299',Math.cos(a)*r,(.6+k*.72)*s,Math.sin(a)*r)}
  b.add('ground',sheet(72,72,(u,v)=>{
    const x=(u-.5)*124,z=(v-.5)*124,e=Math.max(Math.abs(x)-hw-1.2,Math.abs(z)-hd-1.2,0),road=smoothstep(Math.abs(z),3.4,6.5)
    return [x,e>0?Math.min(1,e*.4)*(.12+noise(x*.35,z*.35)*.55)*(Math.abs(x)>hw?road:1):0,z]
  }),'#fff')

  const paths=[[-60,0,60,0,3.1],[-9.6,-4.6,-9.6,4.6,2],[9.6,-4.6,9.6,4.6,2],[0,-7.6,0,7.6,2.4]]
  for(const [x,z] of level.fires)paths.push([x,z,x,z,3.3])
  for(const o of homes)paths.push([o.tx,o.tz,o.x,o.z,1.9,.62],[o.x,o.z,Math.abs(o.z)>10?o.x*.6:o.x*.72,Math.abs(o.z)>10?o.z*.62:0,1.2,.6])
  for(const [x,z,s] of level.stalls)paths.push([x-1.3,z+s*1.5,x+1.3,z+s*1.5,1.5,.7])
  for(const o of homes){
    lights.push([o.tx,o.tz,2.6,.6])
    // A table laid for dinner, waiting for something to put on it.
    b.at(o.tx,0,o.tz,Math.atan2(o.x-o.tx,o.z-o.tz),()=>{
      sign(b,at,'fu',.44,.44,0,.5,.72,{rz:HALF/2})
      for(const s of [-1,1]){
        b.add('paint',new Tube(.13,.08,.1,14,1,true),'#e9edf0',s*1.12,.9,.36).add('paint',new Ring(.13,.014,5,16),'#2d62a8',s*1.12,.95,.36,{rx:HALF}).add('paint',new Tube(.1,.1,.02,12),'#fff',s*1.12,.93,.36)
        b.pole('paint',.03,.26,'#c4201d',s*1.2,.98,-.4,{},8).add('ember',new THREE.ConeGeometry(.028,.1,6),'#fff',s*1.2,1.17,-.4)
        b.soft('wood',.42,.42,.42,'#6b3b1d',s*1.75,.21,.2,{ry:.3*s},.04)
      }
    })
  }
  const lit=bake(lights,paths,level.solids.filter(o=>o.y<.1&&o.kind!=='tri'&&o.kind!=='bench')),surf=makeSurfaces(lit),{make}=surf,vc={vertexColors:true,color:'#fff'}
  const windows=new THREE.ShaderMaterial({vertexColors:true,fog:true,uniforms:{...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),uTime:surf.shared.uTime,uMe:surf.shared.uMe},
    vertexShader:'varying vec2 vUv;varying vec3 vC,vW;\n#include <fog_pars_vertex>\nvoid main(){vUv=uv;vW=(modelMatrix*vec4(position,1.)).xyz;vC=color;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
    // Lattice, warm paper and a snowflake paper cutting, folded eight times like a real one.
    fragmentShader:`varying vec2 vUv;varying vec3 vC,vW;uniform float uTime;${CUT}
      #include <fog_pars_fragment>
      void main(){dissolve(vW);vec2 p=vUv-.5;float lamp=1.15-dot(p,p)*1.7;vec3 c=mix(vec3(1.,.42,.11),vec3(1.,.78,.40),lamp)*lamp;
      float d=vC.g>.5?1.:0.;
      if(d<.5){float a=atan(p.y,p.x),r=length(p)*2.3;a=abs(mod(a+.3927,.7854)-.3927);vec2 q=vec2(cos(a),sin(a))*r;
        float cut=step(r,.8)*step(.0,sin(q.x*21.+vC.b*9.)*sin(q.y*30.+1.2)+.22)+step(abs(r-.8),.035);
        c=mix(c,vec3(.52,.02,.015)*(.6+lamp*.6),min(1.,cut)*.93);}
      vec2 g=abs(fract(vUv*(d>.5?vec2(4.,7.):vec2(4.,4.)))-.5);float bar=smoothstep(.44,.47,max(g.x,g.y));
      if(d>.5)bar=max(bar,step(vUv.y,.36));if(d>.5)bar=max(bar,smoothstep(.485,.49,abs(fract(vUv.x*2.)-.5)));
      c=mix(c*c*1.25+c*.12,vec3(.055,.018,.012),bar*(d>.5?1.:.8));
      gl_FragColor=vec4(c*vC.r*(.95+.05*sin(uTime*2.+vC.b*40.)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
      }`})
  const signs=new THREE.MeshStandardMaterial({map,roughness:.6,emissiveMap:map,emissive:'#ffb074',emissiveIntensity:.42,side:THREE.DoubleSide})
  signs.onBeforeCompile=sh=>{
    sh.uniforms.uMe=surf.shared.uMe;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>','#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;')
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW;'+CUT).replace('#include <clipping_planes_fragment>','dissolve(vW);')
  }
  const look={
    wood:make('wood',{...vc,snow:.12}),plank:make('wood',vc,'plank'),brick:make('brick',{...vc,snow:.5},'brick'),stone:make('stone',{...vc,snow:.55}),
    tile:make('tile',{...vc},'tile'),snow:make('snow',{color:'#f2f7ff'},'snow'),hill:make('snow',{...vc},'none'),ground:make('snow',{color:'#fff'},'ground'),
    lacquer:make('lacquer',{...vc,wear:'#2b0a0a',amount:.3,snow:.25}),cloth:make('cloth',{...vc,wear:'#3d1714',double:true,scale:5,amount:.14,bump:.05},'cloth'),gold:make('gold'),paint:make('plaster',{...vc,rough:.55,amount:.12}),
    ember:new THREE.MeshBasicMaterial({color:new THREE.Color('#ff5a14').multiplyScalar(3)}),window:windows,sign:signs
  }
  const root=new THREE.Group(),cast=new Set(['wood','plank','brick','tile','lacquer','cloth'])
  for(const key of b.map.keys()){
    const m=new THREE.Mesh(b.merge(key),look[key]);m.name=key;m.castShadow=cast.has(key);m.receiveShadow=!['hill','window','ember'].includes(key);root.add(m)
  }
  return {root,surf,lit,map,signAt:at,lanterns,smokes,steam,decor,owned:[look.ember,windows,signs,map]}
}
export {SPAN}
