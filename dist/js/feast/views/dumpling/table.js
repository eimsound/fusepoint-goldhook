import {prop} from '../../../kit/lantern.js'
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
  ...Object.fromEntries(['rice','teapot','orange','sauce','cup','mahjong','steamer','stove'].map(id=>[
    id,(add,o,k)=>add(id==='orange'||id==='rice'||id==='steamer'?k.food:k.lacquer,prop(id))
  ])),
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
  constructor({stage,quality,time,hero,clip}){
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
    parts.build(root,{clip})
    this.disc(parts,quality,rnd);this.soups(time);this.litter(rnd,quality)
    stage.scene.add(root)
  }
  disc(parts,quality,rnd){
    const k=this.k,g=this.turn=new THREE.Group(),maps=turntable(quality==='high'?2048:1024)
    const face=new THREE.MeshStandardMaterial({map:maps.color,metalnessMap:maps.data,metalness:.58,roughness:.36,envMap:this.k.china.envMap,envMapIntensity:.44})
    // Lacquer is dielectric and only the leaf is metal, so read metalness from blue.
    this.discMaps=maps
    const top=new THREE.Mesh(new THREE.CircleGeometry(TURN.r-.08,64),face);top.rotation.x=-Math.PI/2;top.position.y=TURN.h+.003;top.receiveShadow=true;g.add(top)
    const add=(m,q,c,w)=>parts.add(m,q,c||'#fff',w)
    add(k.lacquer,spin([[8,0],[TURN.r-.05,.02],[TURN.r,.1],[TURN.r,.2],[TURN.r-.05,TURN.h],[TURN.r-.4,TURN.h]],64),'#3a0d0c');add(k.gold,new THREE.TorusGeometry(TURN.r-.02,.055,8,64),null,{at:[0,.15,0],turn:[1.571,0,0]})
    BUILD.stove((m,q,c,w)=>parts.add(m,q,c||'#fff',w,{at:[0,TURN.h,0]}),null,k)
    for(const s of [1,-1]){
      const on=(m,q,c,w)=>parts.add(m,q,c||'#fff',w,{at:[s*TURN.orbit,TURN.h,0],turn:[0,s>0?0:Math.PI,0]})
      on(k.lacquer,prop('porcelain'),null,{size:3.42})
      on(k.food,prop(s>0?'koiDinner':'meatballs'),null,{size:3.42})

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
      mesh.receiveShadow=true;mesh.castShadow=false;this.root.add(mesh);return mesh
    }
    const low=quality==='low',dough=material('dough',{rough:.6,amount:.5,wear:'#8f6030'}),shiny=material('lacquer',{color:'#ffffff',amount:.1,wear:'#ffffff'})
    const nut=ball(.5,8,6),p=nut.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i)*1.7,w=.62+.22*Math.cos(x*4.4);p.setXYZ(i,x,p.getY(i)*w,p.getZ(i)*w)}nut.computeVertexNormals()
    scatter(nut,dough,low?30:66,.3,['#e0b26c','#d39c56','#c98f4a'])
    scatter(place(ball(.5,6,5),{size:[1,.24,.5]}),dough,low?32:74,.25,['#2b211c','#3a2c24','#e6dcc6'],true)
    const sweet=[ball(.42,8,6),place(new THREE.ConeGeometry(.34,.5,6,1,true),{at:[.66,0,0],turn:[0,0,1.571]}),place(new THREE.ConeGeometry(.34,.5,6,1,true),{at:[-.66,0,0],turn:[0,0,-1.571]})].map(g=>tint(g))
    const candy=new Parts();for(const g of sweet)candy.add('x',g);const holder=new THREE.Group();candy.build(holder);const cg=holder.children[0].geometry;cg.deleteAttribute('color')
    scatter(cg,material('lacquer',{color:'#fffffe',amount:.1,wear:'#ffffff',double:true}),low?10:26,.42,['#e8364a','#f7b52c','#2f9c86','#f6f2ea','#e2578c','#3a78c8'])
    scatter(new THREE.CircleGeometry(.5,5).rotateX(-Math.PI/2),shiny,low?36:96,.135,['#d3222a','#b0161c','#e03a35','#e8b04a'],true)
  }
  update(spin){this.turn.rotation.y=-spin}
  dispose(){this.discMaps.color.dispose();this.discMaps.data.dispose();this.k.atlas.dispose();this.k.china.dispose();for(const t of this.top.material.userData.maps)t.dispose()}
}
