// The same footprint drives the renderer, navigation, minimap and ray tests.
import {W,H,mapFor} from '../fuse-map.js'
import {prop} from '../kit/lantern.js'
import {Build,norm} from './build.js'
import {U} from './surface.js'
import {sign} from './signs.js'

const {PI}=Math
export const SIZE=[W*U,H*U]
export const spotsFor=id=>mapFor(id).sites.map(s=>({name:s.name,x:s.x*U,z:s.y*U,r:s.r*U,...(s.elev==null?{}:{height:s.elev*U})}))
export const SPOTS=spotsFor()

export function lamps(id){
  const list=[]
  for(const x of [6,18,30,42,54])for(const z of [1,35]){
    list.push({x,y:5.25,z,color:z<18?'#ffe7bb':'#ffd5bb',power:2.6,range:15,kind:'mast'})
  }
  for(const s of spotsFor(id))list.push({x:s.x,y:5.4,z:s.z,color:'#ffb65c',power:3.2,range:14,kind:'site'})
  for(const x of [12,24,36,48])for(const z of [6,18,30]){
    list.push({x,y:5,z,color:'#ff7143',power:1.45,range:10,kind:'string'})
  }
  return list
}

// Repack Blender attributes to the harbour material, including its linear tint
// and emissive porcelain. The static mesh is partitioned by the renderer.
export function place(b,name,x,y,z,sx=1,sy=sx,sz=sx,yaw=0){
  if(b.layout)return b.layout({name,x,y,z,sx,sy,sz,yaw})
  const g=prop(name),{position:p,normal:n,color:c}=g.attributes,first=b.pos.length/3
  const pa=p.array,na=n.array,ca=c.array,isx=1/sx,isy=1/sy,isz=1/sz
  const vp=[0,0,0],vn=[0,1,0],col=[0,0,0]
  b.at(x,y,z,0,yaw)
  let last
  for(let i=0,j=0,cnt=p.count;i<cnt;i++,j+=3){
    const r=ca[j],gr=ca[j+1],bl=ca[j+2]
    const kind=r>.92&&gr>.54&&bl>.12?'window':gr>.73&&bl>.63?'glow':'paint'
    if(kind!==last)b.use('#ffffff',last=kind,{wear:.075,rough:.57})
    col[0]=Math.round(Math.sqrt(r)*255);col[1]=Math.round(Math.sqrt(gr)*255);col[2]=Math.round(Math.sqrt(bl)*255)
    b.color=col
    let nx=na[j]*isx,ny=na[j+1]*isy,nz=na[j+2]*isz
    const len=Math.hypot(nx,ny,nz)
    if(len){vn[0]=nx/len;vn[1]=ny/len;vn[2]=nz/len}else{vn[0]=0;vn[1]=1;vn[2]=0}
    vp[0]=pa[j]*sx;vp[1]=pa[j+1]*sy;vp[2]=pa[j+2]*sz
    b.vert(vp,vn)
  }
  const ia=g.index.array
  for(let i=0,len=ia.length;i<len;i++)b.idx.push(first+ia[i])
  b.end()
}

const streets={deck:['hold','bulwark'],oasis:['souk','sandstone'],bells:['villa','gardenWall']}
export function yard(lean=false,id='deck',layout){
  const b=new Build(),d=new Build(),low=new Build(),[house,wall]=streets[id]||streets.deck
  b.layout=layout
  const {walls}=mapFor(id)
  for(const w of walls){
    const x=(w.x+w.w/2)*U,z=(w.y+w.h/2)*U,sx=w.w*U,sz=w.h*U,h=w.height*U
    place(b,house+(w.kind==='crate'?'Low':''),x,0,z,sx/4,h/4,sz/4)
    // Invisible depth proxy for directional shadows.
    place(low,'shadeHull',x,0,z,sx,h,sz)
    for(const side of [-1,1]){
      d.use('#ffffff','paint',{wear:.06}).at(x,0,z,0,side*PI/2)
      const mark=z<17?'A':z>19?'B':'fu'
      d.card(0,h*.19,sx*.5+.105,.62,.62,sign(mark))
      d.card(sz*.32,h*.16,sx*.5+.105,.55,.16,sign('arrow'))
      d.end()
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<10;i++)place(b,wall,3+6*i,0,18+side*18.23,1,1,1,side===1?PI:0)
    for(let i=0;i<6;i++)place(b,wall,30+side*30.23,0,3+6*i,1,1,1,-side*PI/2)
  }
  const poles=new Set([0,12,24,36,48,60])
  for(const {x,z} of spotsFor(id)){
    poles.add(x)
    place(b,'beacon',x,5.95,z)
    place(b,'guyline',x,5.95,z,1,1,(z+.35)/18,PI)
    place(b,'guyline',x,5.95,z,1,1,(36.35-z)/18)
  }
  for(const x of poles)for(const z of [-.35,36.35])place(b,'mooring',x,0,z,1,1.32,1)
  if(id==='bells')place(b,'loggia',19.5,3.41,13.2,1,1,.678)
  if(id==='oasis')place(b,'sunshade',27.65,5.95,14,.74,1,.86,PI/2)
  for(const x of [0,12,24,36,48,60]){
    if(x>0&&x<60)for(const z of [6,18,30])place(b,'silkLights',x,7.2,z,1,1,1,PI/2)
  }
  return {shell:b,decals:d,low,lamps:lamps(id)}
}
