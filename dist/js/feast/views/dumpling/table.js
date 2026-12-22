// The dinner table. Every bowl is modelled around the solid with the same kind in
// acts/dumpling.js, so what looks like porcelain is what people bump into.
import * as THREE from '../../../../vendor/three.js'
import {material} from '../../../kit/materials.js'
import {LAKE,LAKES,PLATES,STOVES,TABLE,TURN,level} from '../../acts/dumpling.js'
import {CELL,ROW,cloth,glaze,turntable} from './paint.js'
import {Parts,ball,flatUv,picture,rod,slab,spin,tint,place,tube} from './geo.js'
import {clothMaterial,seeThrough,soupMaterial} from './surfaces.js'

const TAU=Math.PI*2
export function random(seed){let n=seed>>>0;return ()=>(n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296}
export function kitchenware(env,quality,hero){
  const atlas=glaze(quality==='high'?2048:1024)
  const china=new THREE.MeshStandardMaterial({map:atlas,color:'#e6e4e0',vertexColors:true,roughness:.2,envMap:env,envMapIntensity:.34})
  const see=(name,o)=>seeThrough(material(name,o),hero)
  return {atlas,china:seeThrough(china,hero,true),
    lacquer:see('lacquer',{color:'#ffffff',wear:'#2a0808',amount:.22,vertexColors:true}),
    gold:see('gold',{amount:.2}),steel:see('steel',{amount:.3,rough:.3}),
    bamboo:see('wood',{color:'#ffffff',wear:'#8a5a24',amount:.45,bump:.35,vertexColors:true}),
    food:see('dough',{color:'#ffffff',wear:'#7a3a1c',amount:.16,rough:.42,scale:3,bump:.2,vertexColors:true})}
}
const RED='#b3151b',DARK='#57120f'
const BUILD={
  rim(add,o,k){
    add(k.lacquer,slab(o.w,o.h,o.d,.14,3),'#8c1a15',{at:[0,o.h/2,0]})
    const long=o.w>o.d;add(k.gold,slab(long?o.w-1:.12,.05,long?.12:o.d-1,.02,1),null,{at:[0,o.h+.005,0]})
    add(k.gold,slab(long?o.w-1:.04,.05,long?.04:o.d-1,.015,1),null,{at:[long?0:-Math.sign(o.x)*(o.w/2+.005),.38,long?-Math.sign(o.z)*(o.d/2+.005):0]})
  },
  rice(add,o,k,rnd){
    add(k.china,spin([[1.5,0],[1.62,.1],[1.66,.2],[2.02,.42],[2.22,.95],[2.3,1.45]],56,ROW.longevity))
    add(k.china,spin([[2.3,1.45],[2.33,1.5],[2.26,1.52],[2.1,1.2]],56),'#f7c53a')
    const heap=new THREE.SphereGeometry(2.16,48,16,0,TAU,0,1.1),p=heap.attributes.position
    for(let i=0;i<p.count;i++){const n=1+Math.sin(p.getX(i)*5+p.getZ(i)*3)*.018+Math.cos(p.getZ(i)*7)*.014;p.setXYZ(i,p.getX(i)*n*1.08,p.getY(i)*.34*n+1.1,p.getZ(i)*n*1.08)}
    heap.computeVertexNormals();add(k.food,heap,'#fffaf0')
    for(let i=0;i<150;i++){const a=rnd()*TAU,r=Math.sqrt(rnd())*1.95;add(k.food,new THREE.CapsuleGeometry(.055,.15,1,4),i%9?'#fffdf6':'#f2e3bf',{at:[Math.cos(a)*r,1.1+.735*Math.sqrt(Math.max(0,1-(r/2.34)**2)),Math.sin(a)*r],turn:[1.57+rnd()*.5,rnd()*TAU,0]})}
    for(const [x,z,t] of [[-.75,.5,.3],[-.2,.95,.8]])add(k.food,new THREE.CapsuleGeometry(.24,1,4,14),(x,y,z)=>new THREE.Color(Math.sin(x*21+z*17)>.4?'#e8a08a':'#a8231c'),{at:[x,1.92,z],turn:[1.5,t,0]})
    add(k.food,ball(.52,24,14),(x,y)=>new THREE.Color(y>1.98?'#fff8ea':'#fffdf8'),{at:[.8,1.72,-.4],size:[1,.62,1]});add(k.food,ball(.25,18,10),'#f59a1e',{at:[.8,1.95,-.4],size:[1,.6,1]})
  },
  teapot(add,o,k){
    add(k.china,spin([[1.3,0],[1.42,.05],[1.45,.16],[1.72,.42],[1.9,.95],[1.76,1.42],[1.3,1.78]],56,ROW.scroll))
    add(k.china,spin([[1.3,1.78],[1.08,1.86],[1.06,1.94],[1.16,1.95],[.9,2.12],[.34,2.24],[.0,2.26]],44));add(k.china,flatUv(ball(.24,18,12)),'#2f61b4',{at:[0,2.42,0]})
    add(k.china,flatUv(tube([[1.6,.6,0],[2.2,.85,0],[2.45,1.5,0],[2.85,1.86,0]],.24,20,12)));add(k.china,flatUv(new THREE.TorusGeometry(.25,.06,8,18)),'#2f61b4',{at:[2.86,1.88,0],turn:[0,1.57,.75]})
    add(k.china,flatUv(tube([[-1.45,1.55,0],[-2.2,1.85,0],[-2.75,1.3,0],[-2.3,.6,0],[-1.72,.55,0]],.17,26,10)),'#2f61b4')
  },
  orange(add,o,k,rnd){
    add(k.china,spin([[1.1,0],[1.2,.05],[1.75,.2],[1.9,.3]],48,ROW.key));add(k.china,spin([[1.9,.3],[1.86,.34],[1.6,.24],[0,.16]],48))
    const fruit=(x,y,z,i)=>{
      const g=ball(.66,20,14),p=g.attributes.position;for(let j=0;j<p.count;j++){const a=Math.atan2(p.getZ(j),p.getX(j)),n=1+Math.cos(a*9)*.012;p.setXYZ(j,p.getX(j)*n,p.getY(j)*.84*(1-.12*Math.exp(-((p.getX(j)**2+p.getZ(j)**2)*22))),p.getZ(j)*n)}
      g.computeVertexNormals();add(k.food,g,i%2?'#f2831c':'#f59a22',{at:[x,y,z],turn:[rnd()*.7-.3,rnd()*6,rnd()*.5-.2]})
      const leaf=ball(.3,12,8);add(k.food,leaf,'#2f7d3a',{at:[x+.26,y+.58,z+.05],turn:[.2,i,.35],size:[1.25,.09,.55]});add(k.food,rod(.03,.04,.2,6),'#4d5a26',{at:[x,y+.6,z]})
    }
    for(let i=0;i<4;i++)fruit(Math.cos(i*1.571+.4)*.9,.76,Math.sin(i*1.571+.4)*.9,i);fruit(0,1.66,0,4)
  },
  sauce(add,o,k){
    add(k.lacquer,spin([[.62,0],[.78,.06],[.8,.3],[.8,1.75],[.7,2.05],[.34,2.45],[.29,2.6],[.29,2.95]],36),'#2a0f08')
    add(k.lacquer,spin([[.34,2.9],[.36,2.94],[.36,3.2],[.3,3.24],[0,3.25]],28),'#d6242a')
    add(k.china,picture(new THREE.CylinderGeometry(.812,.812,1.15,28,1,true,-1.05,2.1),CELL.soy),null,{at:[0,1.05,0]})
  },
  cup(add,o,k){
    add(k.china,spin([[.62,0],[.7,.03],[.72,.12],[.86,.32],[.93,.62],[.95,.83]],36,ROW.wave));add(k.china,spin([[.95,.83],[.93,.86],[.87,.83],[.8,.5]],36))
    add(k.china,flatUv(new THREE.CircleGeometry(.87,30)),'#b0611c',{at:[0,.76,0],turn:[-1.571,0,0]})
    for(let i=0;i<3;i++)add(k.food,ball(.14,8,5),'#5d7a2a',{at:[Math.cos(i*2)*.4,.77,Math.sin(i*2.3)*.42],turn:[0,i*2,0],size:[1.5,.08,.5]})
  },
  mahjong(add,o,k,rnd){
    const faces=[CELL.zhong,CELL.fa,CELL.wan]
    for(let y=0;y<2;y++)for(let i=0;i<3;i++){
      const at=[(i-1)*.9,y*.445,0],turn=[0,(rnd()-.5)*.05,0]
      add(k.china,flatUv(slab(.87,.16,1.42,.05,1)),'#1c9460',{at:[at[0],at[1]+.085,at[2]],turn});add(k.china,flatUv(slab(.87,.3,1.42,.06,1)),'#fffbea',{at:[at[0],at[1]+.29,at[2]],turn})
      if(y)add(k.china,picture(new THREE.PlaneGeometry(.72,1.12),faces[i]),null,{at:[at[0],.888,0],turn:[-1.571,turn[1],0]})
    }
  },
  steamer(add,o,k,rnd,t){
    const cane='#d8a75c',dark='#b57a35'
    for(let j=0;j<2;j++){
      const y=j*.92,wide=j?2.38:2.5
      add(k.bamboo,spin([[wide-.04,y],[wide,y+.03],[wide,y+.86],[wide-.05,y+.9],[wide-.2,y+.9],[wide-.2,y+.3]],64),cane)
      for(const h of [.13,.74])add(k.bamboo,new THREE.TorusGeometry(wide+.01,.055,5,48),dark,{at:[0,y+h,0],turn:[1.571,0,0]})
      for(let i=0;i<22;i++)add(k.bamboo,new THREE.BoxGeometry(.05,.52,.09),i%2?dark:'#e8c07a',{at:[Math.cos(i*TAU/22)*wide,y+.44,Math.sin(i*TAU/22)*wide],turn:[0,-i*TAU/22,0]})
    }
    add(k.lacquer,new THREE.TorusGeometry(2.46,.1,8,64),t?'#1676ad':'#c51d22',{at:[0,.92,0],turn:[1.571,0,0]})
    for(let i=0;i<13;i++)add(k.bamboo,new THREE.BoxGeometry(4.3*Math.sqrt(Math.max(.04,1-((i-6)/6.6)**2)),.06,.2),i%2?'#e3b872':'#cc9a52',{at:[0,1.36,(i-6)*.33]})
    for(let i=0;i<7;i++){
      const a=i*TAU/6,r=i<6?1.42:0,g=new THREE.SphereGeometry(.66,42,10,0,TAU,0,1.9),p=g.attributes.position
      for(let j=0;j<p.count;j++){const q=Math.atan2(p.getZ(j),p.getX(j)),h=p.getY(j)/.66,n=1+Math.cos(q*14+h*2.4)*.055*Math.max(0,h)*(1.25-h);p.setXYZ(j,p.getX(j)*n,(h>.86?.86-(h-.86)*1.6:h)*.5,p.getZ(j)*n)}
      g.computeVertexNormals();add(k.food,g,(x,y)=>new THREE.Color('#fff6e6').lerp(new THREE.Color('#e9cfa2'),Math.max(0,1.6-y)*1.6),{at:[Math.cos(a)*r,1.6,Math.sin(a)*r]})
    }
  },
  stove(add,o,k){
    add(k.lacquer,slab(2.6,.42,2.2,.1,2),'#22282c',{at:[0,.23,0]});add(k.steel,slab(2.42,.1,2,.05,1),null,{at:[0,.46,0]})
    add(k.steel,spin([[.98,.5],[1,.53],[.86,.53],[.74,.47],[.2,.46]],36));add(k.lacquer,rod(.46,.56,.14,28),'#181310',{at:[0,.54,0]});add(k.gold,new THREE.TorusGeometry(.43,.05,8,32),null,{at:[0,.61,0],turn:[1.571,0,0]})
    for(let i=0;i<4;i++){const a=i*1.571+.785;add(k.lacquer,slab(.62,.12,.1,.03,1),'#151313',{at:[Math.cos(a)*.82,.58,Math.sin(a)*.82],turn:[0,-a,0]})}
    for(const s of [-1,1]){add(k.lacquer,rod(.17,.19,.12,20),'#e8e2d4',{at:[s*.8,.26,1.14],turn:[1.571,0,0]});add(k.gold,slab(.05,.2,.05,.02,1),null,{at:[s*.8,.28,1.2]})}
    add(k.gold,slab(1,.16,.04,.02,1),null,{at:[0,.25,1.11]})
  },
  plate(add,o,k){
    const kind=PLATES.reduce((a,b)=>Math.hypot(b.x-o.x,b.z-o.z)<Math.hypot(a.x-o.x,a.z-o.z)?b:a).k,c=['#d2434a','#f28a4a','#d61f1f'][kind]
    add(k.china,spin([[1.1,0],[1.25,.03],[1.62,.1]],44),c);add(k.china,spin([[1.62,.1],[1.65,.125],[1.6,.125],[1.34,.085]],44),c)
    add(k.china,spin([[1.34,.085],[1.2,.075],[0,.07]],44));add(k.china,picture(new THREE.PlaneGeometry(2.1,2.1),CELL.medal),null,{at:[0,.085,0],turn:[-1.571,.4,0]})
    for(let i=0;i<9;i++){
      const a=i*TAU/9,at=[Math.cos(a)*1.42,.17,Math.sin(a)*1.42],turn=[0,-a+1.571,0]
      if(kind===0)add(k.food,new THREE.TorusGeometry(.19,.1,6,11,3.6),(x,y,z)=>new THREE.Color(Math.sin((x+z)*19)>.25?'#fbe3d6':'#d5555c'),{at,turn:[1.35,-a,0],size:[1,1,.8]})
      if(kind===1)add(k.food,new THREE.TorusGeometry(.17,.085,6,11,4.4),(x,y,z)=>new THREE.Color(Math.sin((x-z)*23)>.1?'#ffb184':'#f0713c'),{at,turn:[1.45,-a,0]})
      if(kind===2){add(k.food,new THREE.ConeGeometry(.095,.5,9),'#d3151a',{at,turn:[0,-a+1.571,1.5]});add(k.food,rod(.02,.035,.14,6),'#2f7d3a',{at:[at[0]*1.0-Math.sin(a)*-.3,.17,at[2]-Math.cos(a)*.3],turn:[0,-a+1.571,1.5]})}
    }
  },
  lake(add,o,k){
    add(k.china,spin([[2.4,0],[2.5,.03],[3.3,.2],[3.7,.29]],72,ROW.key));add(k.china,spin([[3.7,.29],[3.72,.33],[3.6,.335]],72),'#d9a441')
    add(k.china,spin([[3.6,.335],[3.05,.27]],72,ROW.scroll));add(k.china,spin([[3.05,.27],[2.8,.1],[0,.06]],72))
  },
  rest(add,o,k){add(k.china,flatUv(slab(1,.3,2,.13,2)),'#a8d8c6',{at:[0,.15,0]});for(const s of [-1,1])add(k.china,flatUv(ball(.2,16,10)),'#e9f4ec',{at:[0,.27,s*.82],size:[1.6,.8,.8]})},
  chopsticks(add,o,k){
    for(const s of [-1,1]){
      const z=s*.31,y=.17
      add(k.lacquer,slab(7.4,.34,.56,.09,2),RED,{at:[s*1.6,y,z]});add(k.lacquer,slab(3.3,.33,.5,.12,2),'#1d0c0a',{at:[-s*3.7,y,z]})
      for(const x of [2.1,4.9])add(k.gold,slab(.12,.36,.58,.05,1),null,{at:[s*x,y,z]})
      add(k.gold,slab(.5,.35,.57,.08,1),null,{at:[s*5.4,y,z]});add(k.gold,slab(.09,.35,.52,.05,1),null,{at:[-s*2.12,y,z]})
      for(let i=0;i<5;i++)add(k.gold,new THREE.BoxGeometry(.2,.02,.2),null,{at:[s*(2.5+i*.5),.345,z],turn:[0,.785,0]})
    }
  }
}
export class Table{
  constructor({stage,quality,time,hero}){
    const k=this.k=kitchenware(stage.envMap?.texture||null,quality,hero),root=this.root=new THREE.Group(),rnd=random(88)
    const maps=cloth(quality==='low'?32:quality==='medium'?48:64),parts=new Parts()
    const top=new THREE.Mesh(new THREE.PlaneGeometry(TABLE.w,TABLE.d),clothMaterial(maps,quality));top.rotation.x=-Math.PI/2;top.receiveShadow=true;root.add(top);this.top=top
    const base=(m,g,c,w)=>parts.add(m,g,c||'#fff',w)
    base(k.lacquer,new THREE.BoxGeometry(TABLE.w,1.5,TABLE.d),'#6d1712',{at:[0,-.76,0]})
    for(const s of [-1,1]){
      base(k.gold,slab(TABLE.w+.1,.16,.12,.05,2),null,{at:[0,-1.42,s*20]});base(k.gold,slab(.12,.16,TABLE.d+.1,.05,2),null,{at:[s*32,-1.42,0]})
      base(k.lacquer,slab(TABLE.w-3,2.6,.8,.2,2),DARK,{at:[0,-2.8,s*18.4]});base(k.lacquer,slab(.8,2.6,TABLE.d-3,.2,2),DARK,{at:[s*30.4,-2.8,0]})
      for(const t of [-1,1])base(k.lacquer,rod(1.7,1.1,40,20),'#5d120f',{at:[s*29.3,-21.4,t*17.3]})
    }
    const solids=level().solids
    this.spots=solids.filter(o=>!['table','rim','turn','dish'].includes(o.kind))
    for(const o of solids){
      if(o.kind==='dish'||o.kind==='turn'||o.kind==='table')continue
      const turn=o.kind==='rim'||o.kind==='lake'||o.kind==='chopsticks'||o.kind==='rest'?0:o.kind==='stove'?(o.x?o.x>0?Math.PI:0:.0):o.kind==='teapot'?(o.x<0?2.4:-.75):o.kind==='sauce'?(o.x<0?2.6:-.5):o.x>0?Math.PI:0
      const add=(m,g,c,w)=>parts.add(m,g,c||'#fff',w,{at:[o.x,o.y,o.z],turn:[0,turn,0]})
      if(o.kind!=='pot'&&!(o.kind==='stove'&&!o.x))BUILD[o.kind]?.(add,o,k,rnd,o.x>0?1:0)
    }
    // Red packets lie flat on the cloth, close to where children would drop them.
    for(const [x,z,a] of [[-22.8,-17.4,.4],[22.8,17.4,3.5],[-8.6,12.9,-.5],[8.6,-12.9,2.6]]){base(k.lacquer,slab(1.7,.07,2.3,.03,2),'#c51b20',{at:[x,.035,z],turn:[0,a,0]});base(k.china,picture(new THREE.PlaneGeometry(1.62,2.2),CELL.fu),null,{at:[x,.078,z],turn:[-1.571,a,0]})}
    parts.build(root)
    this.disc(parts,quality,rnd);this.soups(time);this.litter(rnd,quality)
    stage.scene.add(root)
  }
  disc(parts,quality,rnd){
    const k=this.k,g=this.turn=new THREE.Group(),maps=turntable(quality==='high'?2048:1024)
    const face=new THREE.MeshStandardMaterial({map:maps.color,metalnessMap:maps.data,metalness:.85,roughness:.2,envMap:this.k.china.envMap,envMapIntensity:.5})
    // Lacquer is dielectric and only the leaf is metal, so read metalness from blue.
    this.discMaps=maps
    const top=new THREE.Mesh(new THREE.CircleGeometry(TURN.r-.08,96),face);top.rotation.x=-Math.PI/2;top.position.y=TURN.h+.003;top.receiveShadow=true;g.add(top)
    const add=(m,q,c,w)=>parts.add(m,q,c||'#fff',w)
    add(k.lacquer,spin([[8,0],[TURN.r-.05,.02],[TURN.r,.1],[TURN.r,.2],[TURN.r-.05,TURN.h],[TURN.r-.4,TURN.h]],96),'#3a0d0c');add(k.gold,new THREE.TorusGeometry(TURN.r-.02,.055,8,96),null,{at:[0,.15,0],turn:[1.571,0,0]})
    BUILD.stove((m,q,c,w)=>parts.add(m,q,c||'#fff',w,{at:[0,TURN.h,0]}),null,k)
    for(const s of [1,-1]){
      const on=(m,q,c,w)=>parts.add(m,q,c||'#fff',w,{at:[s*TURN.orbit,TURN.h,0],turn:[0,s>0?0:Math.PI,0]})
      on(k.china,spin([[1.05,0],[1.15,.04],[1.55,.24],[1.75,.36]],56,ROW.joy));on(k.china,spin([[1.75,.36],[1.76,.4],[1.7,.4],[1.45,.26],[0,.16]],56))
      if(s>0)fish(on,k,rnd);else balls(on,k,rnd)
    }
    parts.build(g);this.root.add(g)
  }
  soups(time){
    this.soup=[]
    LAKES.forEach((o,i)=>{
      const m=soupMaterial(time,i?{base:'#e08a2c',oil:'#f7b545',deep:'#a8451a',boil:.35,scale:1}:{base:'#c8411e',oil:'#f0702a',deep:'#7a1a0c',boil:.45,scale:1})
      const s=new THREE.Mesh(new THREE.CircleGeometry(LAKE.soup+.06,56),m);s.rotation.x=-Math.PI/2;s.position.set(o.x,.265,o.z);s.receiveShadow=true;this.root.add(s);this.soup.push(s)
    })
  }
  litter(rnd,quality){
    const free=(x,z,r)=>Math.hypot(x,z)>TURN.r+.4&&this.spots.every(o=>Math.hypot(x-o.x,z-o.z)>(o.r||Math.hypot(o.w,o.d)/2)+r)
    const scatter=(geometry,mat,count,size,colors,flat)=>{
      const mesh=new THREE.InstancedMesh(geometry,mat,count),m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),c=new THREE.Color()
      let cx=0,cz=0
      for(let i=0;i<count;i++){
        let x=0,z=0,guard=0
        // Snacks fall in small heaps, never in an even sprinkle.
        if(i%11===0)do{cx=(rnd()-.5)*58;cz=(rnd()-.5)*35}while(!free(cx,cz,1)&&guard++<60)
        guard=0;do{x=cx+(rnd()-.5)*3.4;z=cz+(rnd()-.5)*3.4}while((!free(x,z,.3)||Math.abs(x)>30.8||Math.abs(z)>18.8)&&guard++<40)
        if(guard>=40){x=0;z=0}
        const s=size*(.8+rnd()*.45);e.set(flat?0:rnd()*.5,rnd()*TAU,flat?rnd()*.24:rnd()*.4);m.compose(new THREE.Vector3(x,x||z?flat?.02:size*.32:-3,z),q.setFromEuler(e),new THREE.Vector3(s,s,s));mesh.setMatrixAt(i,m);mesh.setColorAt(i,c.set(colors[Math.floor(rnd()*colors.length)]))
      }
      mesh.receiveShadow=true;mesh.castShadow=!flat;this.root.add(mesh);return mesh
    }
    const low=quality==='low',dough=material('dough',{rough:.6,amount:.5,wear:'#8f6030'}),shiny=material('lacquer',{color:'#ffffff',amount:.1,wear:'#ffffff'})
    const nut=ball(.5,12,8),p=nut.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i)*1.7,w=.62+.22*Math.cos(x*4.4);p.setXYZ(i,x,p.getY(i)*w,p.getZ(i)*w)}nut.computeVertexNormals()
    scatter(nut,dough,low?30:66,.3,['#e0b26c','#d39c56','#c98f4a'])
    scatter(place(ball(.5,8,6),{size:[1,.24,.5]}),dough,low?40:110,.26,['#2b211c','#3a2c24','#e6dcc6'],true)
    const sweet=[ball(.42,14,10),place(new THREE.ConeGeometry(.34,.5,8,1,true),{at:[.66,0,0],turn:[0,0,1.571]}),place(new THREE.ConeGeometry(.34,.5,8,1,true),{at:[-.66,0,0],turn:[0,0,-1.571]})].map(g=>tint(g))
    const candy=new Parts();for(const g of sweet)candy.add('x',g);const holder=new THREE.Group();candy.build(holder);const cg=holder.children[0].geometry;cg.deleteAttribute('color')
    scatter(cg,material('lacquer',{color:'#fffffe',amount:.1,wear:'#ffffff',double:true}),low?10:26,.42,['#e8364a','#f7b52c','#2f9c86','#f6f2ea','#e2578c','#3a78c8'])
    scatter(new THREE.CircleGeometry(.5,5).rotateX(-Math.PI/2),shiny,low?60:220,.17,['#d3222a','#b0161c','#e03a35','#e8b04a'],true)
  }
  update(spin){this.turn.rotation.y=-spin}
  dispose(){this.discMaps.color.dispose();this.discMaps.data.dispose();this.k.atlas.dispose();this.k.china.dispose();for(const t of this.top.material.userData.maps)t.dispose()}
}
function fish(on,k,rnd){
  const body=ball(.62,34,20),p=body.attributes.position
  for(let i=0;i<p.count;i++){const x=p.getX(i)*2.05,t=(x/1.27+1)/2;const w=Math.pow(Math.sin(Math.PI*Math.min(1,.1+t*.86)),.7);p.setXYZ(i,x,p.getY(i)*(.45+.55*w)*.85,p.getZ(i)*(.4+.6*w)*.8)}
  body.computeVertexNormals()
  on(k.food,body,(x,y,z)=>new THREE.Color(y>.72&&Math.abs(((x+4)%.42)-.21)<.055?'#fff1df':Math.sin(x*17)*Math.sin(z*17)>.3?'#e08a4a':'#c96432'),{at:[0,.62,0]})
  on(k.food,new THREE.ConeGeometry(.42,.7,14),'#c05a2a',{at:[-1.35,.6,0],turn:[0,0,-1.45],size:[1,1,.28]});on(k.food,ball(.4,14,8),'#b8502a',{at:[-.05,1.05,0],size:[1.7,.55,.12]})
  for(const s of [-1,1]){on(k.food,ball(.13,14,10),'#fdfbf2',{at:[.98,.78,s*.3]});on(k.food,ball(.07,10,8),'#160d0a',{at:[1.05,.8,s*.38]});on(k.food,ball(.25,10,6),'#d9783c',{at:[.2,.45,s*.55],turn:[.4*s,.5*s,0],size:[1.4,.2,.8]})}
  for(let i=0;i<26;i++){const a=rnd()*TAU,r=.2+rnd()*1.1;on(k.food,rod(.025,.025,.5,5),i%3?'#3f9a44':i%2?'#f3f0d8':'#e23a2a',{at:[Math.cos(a)*r,i%2?1.05-r*.32:.36,Math.sin(a)*r*.6+(i%2?0:Math.sign(Math.sin(a))*.6)],turn:[1.4,rnd()*TAU,0]})}
  for(let i=0;i<6;i++)on(k.food,rod(.3,.3,.07,18),'#f7d84a',{at:[Math.cos(i*1.05+.5)*1.22,.36,Math.sin(i*1.05+.5)*1.22],turn:[.3,i,0]})
}
function balls(on,k,rnd){
  for(let i=0;i<4;i++){
    const a=i*1.571+.785,g=ball(.6,28,20),p=g.attributes.position
    for(let j=0;j<p.count;j++){const n=1+Math.sin(p.getX(j)*11+i)*Math.cos(p.getZ(j)*9)*.035+Math.sin(p.getY(j)*13)*.02;p.setXYZ(j,p.getX(j)*n,p.getY(j)*n*.9,p.getZ(j)*n)}
    g.computeVertexNormals();on(k.food,g,(x,y,z)=>new THREE.Color('#5e2410').lerp(new THREE.Color('#a84a1c'),.5+.5*Math.sin(x*9+z*7)),{at:[Math.cos(a)*.68,.74,Math.sin(a)*.68]})
  }
  for(let i=0;i<12;i++){const a=i*TAU/12;on(k.food,ball(.3,12,8),i%2?'#3f8f3a':'#6cb04a',{at:[Math.cos(a)*1.32,.4,Math.sin(a)*1.32],turn:[0,-a,.5],size:[1.3,.22,.7]})}
  for(let i=0;i<30;i++){const a=rnd()*TAU,b=rnd()*1.1,q=Math.floor(rnd()*4)*1.571+.785;on(k.food,ball(.035,5,4),'#f6e7c0',{at:[Math.cos(q)*.68+Math.cos(a)*Math.sin(b)*.6,.74+Math.cos(b)*.55,Math.sin(q)*.68+Math.sin(a)*Math.sin(b)*.6]})}
}
export {STOVES}
