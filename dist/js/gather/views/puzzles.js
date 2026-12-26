import {mistAt} from './haze.js'
import {giveSpace} from './performers.js'
import {at,clamp,count,mix,rowOf} from '../rules.js'
import {AMBER,MINT,ROSE,LIGHT,PANEL,atY,high} from './overlay.js'
import {motif,glyph,box,dot,stroke,poly,PALETTE} from './sheets.js'
import {cellOf,cellPos,flagPit} from '../games/fog.js'
import {letterSpot,tileSpot,closestLetter} from '../games/couplet.js'
import {stencil,WIDTH,HEIGHT,comparePapers,projectPaper,U} from '../stencil.js'
import {PANS,sackSpot,onPan,bagAt,panAt,candidates} from '../games/weigh.js'
import {tile,aimTile} from '../games/print.js'

export function fog(v){
  const {s,p,f}=v,guide=p.i===f.guide,center=cellOf(p)
  mistAt(v,guide)
  for(const [i,d] of f.tiles.entries()){
    const q=cellPos(i)
    if(d===1)v.prop('laneWall',q.x,0,q.z,[v.layout.x,guide?.48:.755,1])
    if(d<0)continue
    if(d===2){
      v.pad(q,1.03,'#142233',{fill:1,alpha:1})
      v.pad(q,.89,ROSE,{dash:10,fill:.15})
      if(f.danger.includes(i)){
        v.prop('wayflag',q.x,.01,q.z,.66,0,ROSE)
        v.tag(high(q,1.77),'坑',{size:11,bg:ROSE,fg:PANEL})
      }
    }
    if(d===3){
      v.pad(q,1.25,MINT,{rect:true,fill:.4})
      v.prop('t/gate',q.x,.02,q.z-.67,.33)
      v.tag(high(q,2.08),'出口',{bg:MINT,fg:PANEL,priority:4})
    }
    if(d===0&&guide)v.pad(q,1,LIGHT,{rect:true,fill:0,alpha:.27,thick:.018})
  }
  for(const [j,k] of f.flags.entries()){
    const q=cellPos(k),last=j===f.flags.length-1
    v.prop('wayflag',q.x,.11,q.z,last?.829:.57,-.12,last?AMBER:'#b5acad')
    if(last)v.tag(high(q,2.28),'路旗',{edge:true,priority:7,bg:AMBER,fg:PANEL})
  }
  for(const q of f.calls)if(q.i!==p.i)v.tag(high(cellPos(q.n),1.41),'集合',{bg:MINT,fg:PANEL,edge:true})
  if(guide){
    const q=cellPos(center),hero=v.at(p)
    hero.x=v.tall?0:-10.4;hero.z=v.tall?-8.3:.42;hero.y=2.24;hero.a=v.tall?1.52:1.04;hero.noMark=true;hero.pose='point'
    hero.size=v.tall?(v.stage.camera.aspect>.61?1.64:2.01):v.stage.camera.aspect<1.42?1.68:1.26
    v.prop('p/fort',hero.x,0,hero.z,.65)
    v.pad(q,1.16,MINT,{y:1.06,rect:true,fill:.32,thick:.073})
    const ok=f.tiles[center]===0||f.tiles[center]===3
    if(ok)v.prop('wayflag',q.x,.14,q.z,.475,.26,MINT)
    else v.pad(q,.73,ROSE,{stripe:true,y:1.09,fill:.68,rect:true})
    v.tag(high(q,1.93),ok?'插旗':'换一格',{priority:8,bg:ok?MINT:ROSE,fg:PANEL,size:12})
  }else{
    const pit=flagPit(s,p)
    if(pit)v.tag(high(pit,.45),'坑',{priority:4,bg:ROSE,fg:PANEL})
  }
  const cells=new Map()
  for(const q of s.players){
    if(q.hidden||q.i===f.guide)continue
    const n=cellOf(q)
    if(f.arrived[q.i]&&q!==p){v.at(q).hide=true;continue}
    if(!cells.has(n))cells.set(n,[])
    cells.get(n).push(q)
  }
  for(const group of cells.values()){
    const first=group.includes(p)?p:group[0],a=v.at(first)
    if(guide)a.size=v.tall?.92:.83
    if(group.length<2)continue
    // When nine walkers all follow one flag, show a single leading pawn
    // and its group size. Adjacent streets stay visible.
    for(const q of group)if(q!==first)v.at(q).hide=true
    if(first!==p)v.tag(high(a,1.62),'×'+group.length,{priority:4,size:12,dy:-5})
    else if(group.length>2)v.tag(high(a,1.3),'+'+(group.length-1),{size:11,dx:25,priority:2})
  }
}
const paper=(c,w,h,word,col)=>{
  c.save()
  c.strokeStyle=col+'40';c.setLineDash([w*.044,w*.028]);c.lineWidth=2
  c.strokeRect(w*.06,w*.06,w*.88,h-w*.12)
  for(const [x,y,a,b] of [[.5,.06,.5,.94],[.06,.5,.94,.5],[.06,.06,.94,.94],[.94,.06,.06,.94]])stroke(c,[[x*w,y*h],[w*a,h*b]],col+'38',2)
  c.restore()
  if(word)glyph(c,w/2,h*.48,word,h*.77,col,850)
}
// Print both actual glyphs and isolate the strokes not common to them. The
// distinction stays visible even if the font shapes vary from device to device.
function errorPair(c,w,h,have,need){
  box(c,0,0,w,h,18,'#18202df5')
  for(const [j,word] of [have,need].entries()){
    const x=w*(j?.75:.25),y=h*.53
    glyph(c,x,y,word,h*.85,'#fff6dd')
    const d=document.createElement('canvas');d.width=w*.5;d.height=h
    const ink=d.getContext('2d')
    ink.textBaseline='middle';ink.textAlign='center'
    glyph(ink,w*.25,y,word,h*.85,j?MINT:ROSE)
    ink.globalCompositeOperation='destination-out'
    glyph(ink,w*.25,y,j?have:need,h*.85,'black')
    c.drawImage(d,j*w*.5,0)
  }
}
export function couplet(v){
  const {p,s,f}=v,reader=f.readers[p.i],n=f.filled.length,k=f.tiles.length
  const top=closestLetter(s,p,true),low=closestLetter(s,p,false)
  // The upper rail leans toward the camera. Leave the characters on
  // the aisle between the two racks, never printed on top of a glyph.
  for(const a of s.players)v.at(a).z=clamp(v.at(a).z*.72,-1.85,1.99)
  giveSpace(v,1.24,.68)
  v.prop('plate',0,.28,-4.84,[14.7,.59,1.66],0,'#542f28')
  for(let i=0;i<n;i++){
    const q=letterSpot(i,n),right=f.filled[i],hint=f.hints[i],letter=right||hint||f.draft?.[i]||''
    const hot=top?.i===i
    q.z=-4.78
    v.prop('letter',q.x,.71,q.z,1.23,0,right?'#b33125':hint?'#e35a38':'#ecd7ab',.5)
    const color=right?'#fff5c7':hint?'#ffdc8f':'#5c392f'
    const m=at(q.x,q.z+.13)
    v.sheet('goal'+i,atY(m,.94),1.63,1.78,letter+color,(c,w,h)=>paper(c,w,h,letter,color),{angle:-Math.PI/2+.5})
    if(hot||hint)v.pad(m,1.21,hot?MINT:AMBER,{y:.96,tilt:-Math.PI/2+.5,depth:1.29,rect:true,fill:.08,dash:hot?0:14})
    if(hot)v.link(high(v.at(p),.24),{x:q.x,y:.3,z:-3.7},MINT,{dash:true,width:.044})
    if(reader)v.tag(high(at(q.x,q.z-1.08),1.85),String(i+1),{size:11,bg:hint?AMBER:PANEL,fg:hint?PANEL:LIGHT})
  }
  for(const [i,t] of f.tiles.entries()){
    if(!t||f.hands.includes(i))continue
    const q=tileSpot(i,k);q.z=4.03
    if(low?.i===i&&!reader){
      v.pad(q,1.08,MINT,{depth:1.22,rect:true})
      v.link(high(v.at(p),.24),at(q.x,q.z-.75),MINT,{dash:true,width:.044})
    }
    v.prop('letter',q.x,.01,q.z,1,0,'#ffedc9')
    v.sheet('char'+i,atY(q,.224),1.3,1.47,t,(c,w,h)=>paper(c,w,h,t,'#332239'),{res:148})
  }
  for(const a of s.players){
    const q=v.at(a),hand=f.hands[a.i]
    if(hand>=0){
      const word=f.tiles[hand],high=f.ask[a.i]>s.time
      q.pose=high?'raise':'hold'
      const y=high?3.02:2.49
      v.prop('letter',q.x,y,q.z,.77,0,'#fff0c7',.67)
      v.sheet('hand'+a.i,{x:q.x,y:y+.13,z:q.z+.125},.88,1.02,word,(c,w,h)=>paper(c,w,h,word,'#352137'),{angle:-.9,res:164})
      if(a===p){q.noPin=true;v.tag({x:q.x,y:y+1.03,z:q.z},'我',{bg:MINT,fg:PANEL,priority:8})}
    }
    if(f.readers[a.i])v.prop('brush',q.x+.61,1.04,q.z+.12,.66,-q.a,undefined,.28,.38)
  }
  if(f.error){
    const a=letterSpot(f.error.at,n)
    a.z=-.9
    v.sheet('error',high(a,3.35),4.18,2.04,f.error.have+f.error.need,(c,w,h)=>errorPair(c,w,h,f.error.have,f.error.need),{angle:-.73,res:352})
  }
}
function shadowCloth(v,c,w,h,mask,art){
  const scale=w/WIDTH,me=v.p.i
  c.fillStyle='#ffde9b';c.fillRect(0,0,w,h)
  // Paper has a hot centre, a dark fringe and unprinted alignment dots.
  const lamp=c.createRadialGradient(w*.44,h*.54,0,w*.48,h*.5,w*.62)
  lamp.addColorStop(0,'#fff0b5');lamp.addColorStop(.62,'#f6c276');lamp.addColorStop(1,'#b46e47')
  c.fillStyle=lamp;c.fillRect(0,0,w,h)
  for(let i=0;i<mask.length;i++){
    const x=i%WIDTH,y=Math.floor(i/WIDTH),cover=mask[i],required=art.target[i]
    const mine=(cover&(1<<me))!==0
    if(!cover&&!required&&!art.back[i])continue
    c.fillStyle=cover?required?mine?'#12635c':'#322941':(x+y)%4<2?'#ae4935':'#ef9160':
      required?required===me+1?'#fffad9':'#ffdf95':'#433143'
    c.fillRect(x*scale,y*scale,scale+.35,scale+.35)
    if(required&&required!==art.target[i+1]){
      c.fillStyle='#63353680';c.fillRect((x+1)*scale-1,y*scale,1.6,scale+.5)
    }
    if(required&&required!==art.target[i+WIDTH]){
      c.fillStyle='#63353680';c.fillRect(x*scale,(y+1)*scale-1,scale+.5,1.6)
    }
  }
  const q=projectPaper(v.p.x,v.p.z),dotAt=q=>[(WIDTH/2+q.x*U)*scale,(HEIGHT/2+q.z*U)*scale]
  if(Math.abs(q.x)>7.15||Math.abs(q.z)>4.55){
    const [x,y]=dotAt(q)
    c.save();c.translate(x,y);c.rotate(Math.atan2(-q.z,-q.x))
    poly(c,[[24,-8],[42,0],[24,8]],'#186257')
    c.restore()
  }
  dot(c,...dotAt(q),scale*1.45,'#fff5bb');dot(c,...dotAt(q),scale*.92,'#118d80')
  if(v.s.time>=19){
    for(const [i,cut] of art.parts.entries()){
      if(i===me)continue
      const [x,y]=dotAt(projectPaper(cut.home.x,cut.home.z))
      dot(c,x,y,scale*.85,'#f8e5af')
      dot(c,x,y,scale*.53,'#7e483e')
    }
    const q=projectPaper(art.parts[me].home.x,art.parts[me].home.z)
    const [x,y]=dotAt(q)
    c.beginPath();c.arc(x,y,scale*2.3,0,Math.PI*2);c.strokeStyle='#f15d2a';c.lineWidth=3;c.stroke()
    stroke(c,[[x-scale*3,y],[x+scale*3,y]],'#c93728',2)
    stroke(c,[[x,y-scale*3],[x,y+scale*3]],'#c93728',2)
  }
}
export function shadow(v){
  const {s,p,f}=v,art=stencil(s.part,s.players.length),mask=v.cache.mask??=new Uint16Array(WIDTH*HEIGHT)
  const key=s.part+'_'+s.players.map(a=>[Math.round(a.x*48),Math.round(a.z*48),f.rotation[a.i],+f.flip[a.i]].join(',')).join(';')+'_'+(s.time>=19)
  v.sheet('cloth',{x:0,y:6.17,z:-5.62},17.32,11.33,key,(c,w,h)=>{
    comparePapers(s,mask);shadowCloth(v,c,w,h,mask,art)
  },{angle:0,res:728,drop:false})
  for(const a of s.players){
    const q=v.at(a)
    q.z=(v.tall?3.35:1.88)+q.z*.439;q.x*=.875;q.size*=a===p?1.117:.83;q.pose='hold'
    if(a===p){
      const dot=projectPaper(a.x,a.z)
      v.link(high(q,1.64),{x:dot.x,y:6.17-dot.z,z:-5.42},'#ffe9a9',{dash:true,width:.021,steps:19})
    }
  }
  giveSpace(v,1.38,1.12)
  v.prop('paperLamp',0,.04,6.9,1.18);v.glow(0,1.2,6.9,3.47,'#ffad49',.64)
}
export function weigh(v){
  const {s,p,f,t}=v,log=f.logs.at(-1),show=log&&s.time<f.until&&!f.voting
  if(f.logs.length)v.paint((c,o)=>{
    const k=clamp(o.unit,.86,1.23),x=o.w/2,phone=o.w<610
    const y=phone?Math.max(112,o.h*.235):o.ceiling+17*k,spacing=144*k
    for(const [i,r] of f.logs.entries()){
      const cx=x+rowOf(i,f.logs.length,spacing)
      box(c,cx-68*k,y-14*k,136*k,27*k,7*k,'#261c2cef')
      const side=r.side
      for(const [j,pan] of [r.left,r.right].entries()){
        const heavy=j?side===1:side===-1
        glyph(c,cx+(j?38:-38)*k,y,pan.map(t=>t+1).join('·'),14*k,heavy?AMBER:LIGHT,750)
      }
      glyph(c,cx,y,side===0?'=':side===1?'<':'>',17*k,side?AMBER:MINT)
      o.block(cx,y,136*k,27*k)
    }
  })
  giveSpace(v,1.3,.83)
  const tilt=show?-log.side*.108:!f.logs.length&&s.part===1&&s.time<1.23?.128*Math.sin(s.time*5.12):0
  v.prop('balance',0,0,-2.2,1)
  v.prop('beam',0,3.08,-2.2,1,0,undefined,0,tilt)
  PANS.forEach((q,i)=>{
    const y=.46+q.x*Math.sin(tilt)
    v.prop('pan',q.x,y,q.z)
    for(const k of [-1,1])v.rod({x:q.x+1.19*k,y:y+.28,z:q.z},{x:q.x,y:y+2.52,z:q.z},.021,AMBER)
    const bags=show?i?log.right:log.left:onPan(f,i)
    if(!f.voting)v.tag(high(q,3.65),(i?'右  ':'左  ')+(bags.map(j=>j+1).join('·')||'空'),{bg:i?'#234977':'#923f31',priority:4,edge:true})
    for(const [k,j] of bags.entries()){
      const x=q.x+rowOf(k,bags.length,.77)
      v.prop('sachet',x,y+.24,q.z,.716,0,PALETTE[j])
    }
    if(panAt(p)===i&&!f.voting)v.pad(q,1.61,MINT)
  })
  const seen=candidates(f.logs)
  for(const [j,k] of f.bags.entries()){
    const q=sackSpot(j),hot=bagAt(p)===j,votes=count(f.vote,v=>v===j)
    if(k===-1&&!(show&&(log.left.includes(j)||log.right.includes(j)))){
      v.prop('sachet',q.x,0,q.z,1.04,.057*Math.sin(t*2+j),PALETTE[j]);v.shade(q.x,0,q.z,.82)
    }else if(k>=2){
      const a=v.at(k-2);a.pose='hold'
      v.prop('sachet',a.x,1.1,a.z+.65,.74,0,PALETTE[j])
    }
    v.pad(q,.98,hot?AMBER:MINT,{alpha:hot?.93:seen.includes(j)?.57:.21,fill:.18})
    v.tag(high(q,1.97),String(j+1)+(votes?' · '+votes+' 票':''),{priority:5,size:14,bg:hot?AMBER:f.vote[p.i]===j?MINT:PANEL,fg:hot||f.vote[p.i]===j?PANEL:LIGHT})
  }
  if(f.proposal>=0)v.tag(high(v.at(f.proposal),2.97),'请确认',{bg:AMBER,fg:PANEL,priority:5})
}
export function print(v){
  const {s,p,f}=v,selected=aimTile(p)
  for(let i=0;i<9;i++){
    const q=tile(i),id=f.sheet[i],stamp=f.stamps[i],done=f.found[i],wet=f.stain[i]>s.time,hot=selected===i
    const key=[id,done,wet,hot,stamp?.value,Number(!f.visited[i]&&s.time>=20)].join('_')
    v.sheet('print'+i,atY(q,.07),4.17,3.08,key,(c,w,h)=>{
      box(c,0,0,w,h,19,done?'#317c73':hot?'#ffcd69':'#c59768')
      box(c,6,6,w-12,h-12,15,done?'#b3d8ba':'#fff0cd')
      motif(c,w*.486,h*.493,h*.426,id)
      glyph(c,w*.089,h*.151,i+1,24,'#86614e')
      if(stamp&&!done){
        box(c,w*.59,h*.437,w*.398,h*.54,15,'#29344b')
        box(c,w*.609,h*.46,w*.36,h*.498,12,'#f8d697')
        motif(c,w*.79,h*.71,h*.235,stamp.value)
      }
      if(!f.visited[i]&&s.time>=20)poly(c,[[w-41,0],[w-41,41],[w,41]],'#b74a35')
      if(wet){
        dot(c,w*.5,h*.5,h*.434,'#29223ae8')
        for(let j=0;j<8;j++)dot(c,w*.5+Math.cos(j)*93,h*.5+Math.sin(j)*59,12,'#3f2432')
      }
      if(done)glyph(c,w*.861,h*.812,'印',36,'#1b614b')
    },{res:304})
    if(stamp&&!done)v.pad(q,2.28,MINT,{rect:true,depth:1.69,alpha:.91,fill:.03,progress:(stamp.end-s.time)/4})
  }
  for(const a of s.players){
    if(a.hidden)continue
    const q=v.at(a)
    const target=tile(aimTile(a))
    q.size=a===p?(v.tall?1.419:1.115):.71;q.z=mix(q.z,target.z,.72)+1.05
    q.x=clamp(mix(q.x,target.x,.75)-1.62,-6.34,5.4)
    q.a=-.22
    if(a===p)v.prop('seal',q.x+.57,.51,q.z,.69)
  }
  giveSpace(v,1.12,.63)
  if(v.detail?.until>performance.now()&&v.detail.part===s.part){
    const j=v.detail.cell,stamp=f.stamps[j]
    v.paint((c,o)=>{
      const r=Math.min(81,o.w*.19,o.h*.133),x=o.w/2,y=o.h*.318
      const a=x-(stamp?r:0)
      box(c,a-r-9,y-r-9,r*(stamp?4:2)+18,r*2+18,21,PANEL)
      for(const [k,id] of [f.sheet[j],stamp?.value].entries())if(id!=null){
        const left=a-r+2*r*k
        box(c,left+2,y-r,r*2-4,r*2,15,k?'#f1db98':'#fff3d7')
        motif(c,left+r,y,r*.88,id)
      }
      o.block(x,y,r*(stamp?4:2)+20,r*2+20)
    })
  }
}
