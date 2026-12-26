import {mistAt} from './haze.js'
import {giveSpace} from './performers.js'
import {at,clamp,rowOf} from '../rules.js'
import {AMBER,MINT,ROSE,LIGHT,PANEL,atY,high} from './overlay.js'
import {motif,glyph,box,dot,stroke,poly,PALETTE} from './sheets.js'
import {cellOf,cellPos,flagPit,flagReach,path,sight,MAZE} from '../games/fog.js'
import {letterSpot,tileSpot,closestLetter,hintedLetter} from '../games/couplet.js'
import {projectPaper} from '../stencil.js'
import {PAPER_MIN} from '../games/shadow.js'
import {shadowCloth} from './cloth.js'
import {PANS,sackSpot,onPan,bagAt,panAt,SCALE,balanced} from '../games/weigh.js'
import {tile,aimTile,PRINT} from '../games/print.js'

export function fog(v){
  const {s,p,f}=v,guide=p.i===f.guide,center=cellOf(p)
  mistAt(v,guide)
  for(const [i,d] of f.tiles.entries()){
    const q=cellPos(i)
    if(d===1)v.prop('laneWall',q.x,0,q.z,[v.layout.x,guide?.48:.755,1])
    if(d<0)continue
    if(d===2){
      v.pad(q,.95,'#142233',{fill:1,alpha:1,rect:true})
      v.cues.box(q,MAZE.step/2,MAZE.step/2,{style:'live',color:ROSE,alpha:.95})
      if(f.danger.includes(i)){
        v.prop('wayflag',q.x,.01,q.z,.66,0,ROSE)
      }
    }
    if(d===3){
      v.cues.box(q,MAZE.step/2,MAZE.step/2,{style:'charge',color:MINT})
      v.prop('t/gate',q.x,.02,q.z-.67,.33)
      v.tag(high(q,2.08),'出口',{bg:MINT,fg:PANEL,priority:4})
    }
    if(d===0&&guide)v.pad(q,1,LIGHT,{rect:true,fill:0,alpha:.27,thick:.018})
  }
  for(const [j,k] of f.flags.entries()){
    const q=cellPos(k),last=j===f.flags.length-1
    v.prop('wayflag',q.x,.11,q.z,last?.829:.57,-.12,last?AMBER:'#b5acad')
    if(last)v.tag(high(q,2.28),f.checkpoints.includes(k)?'✓':'⚑',{edge:true,priority:7,bg:AMBER,fg:PANEL})
  }
  // A stack of identical calls should never cover a corridor.
  const call=f.calls.findLast(q=>q.i!==p.i)
  if(call){
    v.cues.box(cellPos(call.n),MAZE.step/2,MAZE.step/2,{style:'charge',color:MINT,progress:(call.until-s.time)/2.3})
    v.tag(high(cellPos(call.n),1.41),'集合',{bg:MINT,fg:PANEL,edge:true})
  }
  const flag=s.events.findLast(e=>e.type==='flag'&&e.t>=s.t-s.time-1e-6)
  if(flag&&flag.id!==v.cache.flag&&flag.n===f.flags.at(-1)){
    v.cues.impact(cellPos(flag.n),MAZE.step/2,{depth:MAZE.step/2,color:AMBER,age:s.t-flag.t})
    v.cache.flag=flag.id
  }
  if(guide){
    const q=cellPos(center),hero=v.at(p)
    hero.x=v.tall?0:-10.4;hero.z=v.tall?-8.3:.42;hero.y=2.24;hero.a=v.tall?1.52:1.04;hero.noMark=true;hero.pose='point'
    hero.size=v.tall?(v.stage.camera.aspect>.61?1.64:2.01):v.stage.camera.aspect<1.42?1.68:1.26
    v.prop('p/fort',hero.x,0,hero.z,.65)
    v.cues.box(q,MAZE.step/2,MAZE.step/2,{y:1.06,style:'target',color:MINT})
    if(f.guided){
      const group=new Set(s.players.filter(a=>a.i!==f.guide&&!f.arrived[a.i]).map(cellOf))
      const r=MAZE.step*(sight(s)+.5)
      for(const j of group)v.cues.box(cellPos(j),r,r,{style:'range',color:MINT,y:.83})
    }
    const close=flagReach(s,center),ok=close&&(f.tiles[center]===0||f.tiles[center]===3)
    if(ok)v.prop('wayflag',q.x,.14,q.z,.475,.26,MINT)
    else v.pad(q,.73,ROSE,{stripe:true,y:1.09,fill:.68,rect:true})
    if(!ok)v.tag(high(q,1.93),!close?'太远':f.tiles[center]===2?'坑':'墙',{priority:8,bg:ROSE,fg:PANEL,size:12})
  }else{
    const pit=flagPit(s,p)
    if(pit&&!f.danger.includes(pit.n))v.tag(high(pit,.45),'坑',{priority:4,bg:ROSE,fg:PANEL})
    if(p.pose==='dizzy')v.cues.disc(p,.93,{style:'charge',color:ROSE,progress:p.anim/.55})
    else if(!f.arrived[p.i]){
      // Draw only the next visible step. A distant flag is not permission
      // to draw a shortcut through a wall or give away the hidden street.
      const goal=call?.n??f.flags.at(-1)
      if(goal!=null&&f.tiles[goal]>=0){
        const next=path(f.tiles,center,goal)[1]
        if(next!=null)v.cues.arrow(p,cellPos(next),{style:'route',color:call?MINT:AMBER,width:.23})
      }
    }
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
  const top=reader?closestLetter(s,p,true):hintedLetter(f,p),low=closestLetter(s,p,false)
  // The upper rail leans toward the camera. Leave the characters on
  // the aisle between the two racks, never printed on top of a glyph.
  for(const a of s.players)v.at(a).z=clamp(v.at(a).z*.72,-1.45,1.99)
  giveSpace(v,1.24,.68)
  // The top rack projects behind the courier's crown on phones. Leave an
  // aisle for the actual costume and its letter even after crowd separation.
  for(const a of s.players){
    const q=v.at(a)
    q.z=clamp(q.z,a===p&&v.tall?-.56:f.hands[a.i]>=0?-.92:-1.42,2.14)
  }
  v.layer?.reserve({x:0,y:.94,z:-4.65},(Math.abs(letterSpot(0,n).x)+.98)*v.layout.x,1.04)
  v.prop('plate',0,.28,-4.84,[14.7,.59,1.66],0,'#542f28')
  for(let i=0;i<n;i++){
    const q=letterSpot(i,n),right=f.filled[i],hint=f.hints[i],letter=right||hint||f.draft?.[i]||''
    const hot=top?.i===i&&!right
    q.z=-4.78
    v.prop('letter',q.x,.71,q.z,1.23,0,right?'#b33125':hint?'#e35a38':'#ecd7ab',.5)
    const color=right?'#fff5c7':hint?'#ffdc8f':'#5c392f'
    const m=at(q.x,q.z+.13)
    v.sheet('goal'+i,atY(m,.94),1.63,1.78,letter+color,(c,w,h)=>paper(c,w,h,letter,color),{angle:-Math.PI/2+.5})
    if(hot||hint)v.pad(m,1.21,hot?MINT:AMBER,{y:.96,tilt:-Math.PI/2+.5,depth:1.29,rect:true,fill:.08,dash:hot?0:14})
    if(hot)v.cues.arrow(v.at(p),at(q.x,-3.74),{style:'route',color:MINT,width:.26})
    if(right&&v.cache.filled&&!v.cache.filled[i])v.cues.impact(q,.91,{depth:.33,color:AMBER,y:1.03})
  }
  v.cache.filled=f.filled.slice()
  for(const [i,t] of f.tiles.entries()){
    const q=tileSpot(i,k);q.z=4.03
    if(!t||f.hands.includes(i)){
      if(!reader&&f.hands[p.i]>=0&&low?.i===i)v.cues.box(q,.89,.99,{style:'target',color:AMBER})
      continue
    }
    if(low?.i===i&&!reader){
      v.cues.box(q,.99,1.04,{style:'target',color:MINT})
      if(!top)v.cues.arrow(v.at(p),at(q.x,q.z-.75),{style:'route',color:MINT,width:.23})
    }
    v.prop('letter',q.x,.01,q.z,1,0,'#ffedc9')
    v.sheet('char'+i,atY(q,.224),1.3,1.47,t,(c,w,h)=>paper(c,w,h,t,'#332239'),{res:148})
  }
  for(const a of s.players){
    const q=v.at(a),hand=f.hands[a.i]
    if(hand>=0){
      const word=f.tiles[hand],raised=f.ask[a.i]>s.time
      q.pose=raised?'raise':'hold'
      if(raised&&(reader||a===p))v.cues.disc(q,.97,{style:'charge',color:AMBER,progress:(f.ask[a.i]-s.time)/2.4})
      const mine=a===p
      // Hold my tile beside the shoulder. The stretched portrait costume
      // used to hide the tile while the name tag covered its destination.
      let x=q.x
      if(mine){
        const outward=Math.abs(x)<.65?(v.cache.handSide||1):Math.sign(x)
        const offset=.66*q.size+.74,limit=v.tall?5.14:7.41
        const side=Math.abs(x*v.layout.x+offset*outward)>limit?-outward:outward
        v.cache.handSide=side;x+=side*offset/v.layout.x
      }
      const z=q.z+(mine?.47:0),y=mine?(raised?2.58:1.62):(raised?2.91:2.43)
      const tile={x,y:y+.13,z:z+.125}
      v.prop('letter',x,y,z,.77,0,'#fff0c7',.67)
      v.sheet('hand'+a.i,tile,.88,1.02,word,(c,w,h)=>paper(c,w,h,word,'#352137'),{angle:-.9,res:164})
      if(mine){
        v.layer?.reserve(tile,.63,.74)
        q.noPin=true
        const below=q.z<.24
        if(!below)v.layer?.pin(high(q,q.size*2.25))
      }
    }
    if(f.readers[a.i])v.prop('brush',q.x+.61,1.04,q.z+.12,.66,-q.a,undefined,.28,.38)
  }
  if(f.error){
    const a=letterSpot(f.error.at,n)
    a.z=-4.84
    v.cues.box(a,1.05,.69,{style:'target',color:ROSE,y:1.17})
    if(f.error.have&&f.error.need)v.sheet('error',high(a,2.85),3.38,1.65,f.error.have+f.error.need,(c,w,h)=>errorPair(c,w,h,f.error.have,f.error.need),{angle:-.73,res:352})
  }
}
export function shadow(v){
  const {s,p,f}=v
  shadowCloth(v)
  for(const a of s.players){
    const q=v.at(a)
    q.z=(v.tall?3.35:1.88)+q.z*.439;q.x*=.875;q.size*=a===p?1.117:.83;q.pose='hold'
    if(a===p){
      const dot=projectPaper(a.x,a.z)
      const pin={x:dot.x,y:6.17-dot.z,z:-5.42},fits=f.fit[a.i]>=PAPER_MIN
      v.link(high(q,1.64),pin,fits?MINT:'#ffe9a9',{dash:true,width:.021,steps:19})
      if(fits&&v.cache.fits===false)v.cues.impact(pin,.59,{y:pin.y,upright:true,color:MINT})
      v.cache.fits=fits
    }
  }
  if(f.held>0)v.cues.box(at(0,-5.49),8.62,5.61,{style:'charge',color:MINT,upright:true,y:6.17,progress:f.held})
  giveSpace(v,1.38,1.12)
  v.prop('paperLamp',0,.04,6.9,1.18);v.glow(0,1.2,6.9,3.47,'#ffad49',.64)
}
export function weigh(v){
  const {s,p,f,t}=v,log=f.logs.at(-1),show=log&&s.time<f.until&&!f.voting
  if(f.logs.length)v.paint((c,o)=>{
    const k=clamp(o.unit,.86,1.23),x=o.w/2,phone=o.w<610
    const y=phone&&v.tall?Math.max(o.ceiling+17*k,o.h*.183):o.ceiling+17*k,spacing=144*k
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
  // A level scale conveys no result until a second person has confirmed.
  const tilt=show?-log.side*.108:0
  v.prop('balance',0,0,-2.2,1)
  v.prop('beam',0,3.08,-2.2,1,0,undefined,0,tilt)
  PANS.forEach((q,i)=>{
    const y=.46+q.x*Math.sin(tilt)
    v.prop('pan',q.x,y,q.z)
    for(const k of [-1,1])v.rod({x:q.x+1.19*k,y:y+.28,z:q.z},{x:q.x,y:y+2.52,z:q.z},.021,AMBER)
    const bags=show?i?log.right:log.left:onPan(f,i)
    if(!f.voting&&!show&&bags.length)v.tag(high(q,3.65),bags.map(j=>j+1).join('·'),{bg:i?'#234977':'#923f31',priority:4,edge:true})
    for(const [k,j] of bags.entries()){
      const x=q.x+rowOf(k,bags.length,.77)
      v.prop('sachet',x,y+.24,q.z,.716,0,PALETTE[j])
    }
    if(show){
      const heavy=log.side===(i?1:-1)
      v.cues.disc(q,1.46,{style:'charge',progress:(f.until-s.time)/SCALE.settle,color:heavy?AMBER:MINT,alpha:heavy?1:.65})
    }else if(!f.voting&&panAt(p)===i){
      v.cues.disc(q,SCALE.pan,{color:MINT})
      v.cues.disc(q,1.27,{style:'target',color:MINT,y:y+.09})
    }else if(!f.voting&&balanced(f)&&f.proposal>=0)v.cues.disc(q,1.28,{style:'target',color:AMBER})
  })
  for(const [j,k] of f.bags.entries()){
    const q=sackSpot(j),hot=bagAt(p)===j&&(k===-1||k===p.i+2)&&!show
    if(k===-1&&!(show&&(log.left.includes(j)||log.right.includes(j)))){
      v.prop('sachet',q.x,0,q.z,1.04,.057*Math.sin(t*2+j),PALETTE[j]);v.shade(q.x,0,q.z,.82)
    }else if(k>=2){
      const a=v.at(k-2);a.pose='hold'
      v.prop('sachet',a.x,1.1,a.z+.65,.74,0,PALETTE[j])
    }
    const voted=f.voting&&f.vote[p.i]===j
    if(f.leaders?.includes(j))v.cues.disc(q,1.31,{style:'target',color:AMBER})
    if(hot){
      v.cues.disc(q,SCALE.bag,{color:AMBER,alpha:.72})
      v.cues.disc(q,.93,{style:'target',color:AMBER})
    }else if(voted)v.cues.disc(q,.94,{style:'charge',color:MINT})
    else v.pad(q,.98,MINT,{alpha:.25,fill:.11})
    v.tag(high(q,1.97),String(j+1)+(voted?' ✓':''),{priority:5,size:14,bg:voted?MINT:hot?AMBER:PANEL,fg:hot||voted?PANEL:LIGHT})
  }
  if(f.proposal>=0&&f.proposal!==p.i)v.tag(high(v.at(f.proposal),2.97),'称重？',{bg:AMBER,fg:PANEL,priority:5})
}
export function print(v){
  const {s,p,f}=v,selected=aimTile(p)
  const arrived=v.cache.stamps??=[]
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
    const x=PRINT.w/2,z=PRINT.d/2
    if(wet||stamp&&!done){
      const progress=wet?(f.stain[i]-s.time)/PRINT.block:(stamp.end-s.time)/PRINT.stamp
      v.cues.box(q,x,z,{style:'charge',y:.102,progress,color:wet?ROSE:MINT})
    }
    if(hot&&!done)v.cues.box(q,x-.095,z-.1,{style:'target',color:wet?ROSE:AMBER,y:.123})
    if(f.sent[i]&&!done&&!stamp)v.cues.box(q,x-.21,z-.2,{style:'charge',progress:(f.sent[i]-s.time)/PRINT.stamp,color:MINT,y:.13})
    if(stamp&&hot&&arrived[i]!==stamp.end)v.cues.impact(q,x,{depth:z,color:MINT,y:.14,age:s.time+PRINT.stamp-stamp.end})
    arrived[i]=stamp?.end
    if(done&&v.cache.found&&!v.cache.found[i])v.cues.impact(q,x,{depth:z,color:MINT,y:.126})
  }
  v.cache.found=f.found.slice()
  for(const a of s.players){
    if(a.hidden)continue
    const q=v.at(a)
    const target=tile(aimTile(a))
    // Put the stamp and its owner on the margin of the selected print.
    // A player should never have to leave a tile to inspect its centre.
    const side=target.x>0?1:-1
    q.size=a===p?(v.tall?1.19:.962):.659
    q.z=target.z+1.48+clamp(q.z-target.z,-1.5,1.5)*.09
    q.x=target.x+side*(PRINT.w/2-.07)+clamp(q.x-target.x,-2,2)*.056
    q.a=side*.22
    if(a===p)v.prop('seal',q.x-.61*side,.39,q.z,.59)
  }
  giveSpace(v,1.12,.63)
  if(f.stamps[selected]||v.detail?.until>performance.now()&&v.detail.part===s.part&&v.detail.cell===selected){
    const j=selected,stamp=f.stamps[j]
    v.paint((c,o)=>{
      const r=Math.min(72,o.w*.173,o.h*.11),pt=o.project(tile(j)),span=stamp?2*r:r
      const x=v.tall?o.w*.5:pt.x<o.w/2?o.w-span-20:span+20,y=o.ceiling+r+13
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
