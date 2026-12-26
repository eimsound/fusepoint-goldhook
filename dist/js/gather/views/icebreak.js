import {at,clamp,distance,near,rowOf} from '../rules.js'
import {CAST} from '../../cast.js'
import {clueArt} from './gestures.js'
import {AMBER,MINT,LIGHT,ROSE,PANEL,high,atY} from './overlay.js'
import {motif,glyph,stroke,box,dot} from './sheets.js'
import {PHOTO_REACH,PHOTOGRAPHER} from '../games/album.js'
import {QUESTIONS,choices,choiceOf,BOOTH} from '../games/minds.js'
import {SKITS,answers,marks,answerAt,ANSWER,STAGE_REACH} from '../games/mime.js'
import {nominate,tooth,OFFER} from '../games/thread.js'
import {seating,CHANGE} from '../games/seats.js'
const pi=Math.PI

function silhouette(c,w,h,low){
  c.scale(w/128,h/128)
  const color='#fff4d9',y=low?64:50
  for(const i of [-1,1])for(const j of [-1,1]){
    c.save();c.translate(64,64);c.scale(i,j)
    stroke(c,[[34,55],[55,55],[55,34]],color,5)
    c.restore()
  }
  dot(c,64,y-17,14,color)
  stroke(c,[[64,y+5],[64,low?86:80]],color,13)
  for(const i of [-1,1]){
    const x=64+i*21
    stroke(c,[[64,y+11],[x,low?75:46],[x+6*i,low?68:32]],color,8)
    stroke(c,[[64,low?86:80],[x,low?81:94],[x,107]],color,10)
  }
}
export function album(v){
  const {s,p,f}=v
  const q=v.at(p)
  const own=f.owners.indexOf(p.i),shutter=s.time>=11.84
  const nearest=near(f.frames,q,Infinity,a=>f.owners[f.frames.indexOf(a)]<0)
  for(const [i,spot] of f.frames.entries()){
    if(shutter)continue
    const owner=f.owners[i],ok=owner>=0&&f.crouch[owner]===spot.low
    const hot=f.waves.some(w=>w.index===i)||own<0&&nearest===spot,red=owner>=0&&!ok
    const color=ok?MINT:red?ROSE:hot?AMBER:'#f9edda'
    const focus=owner===p.i||hot
    v.cues.disc(spot,PHOTO_REACH,{style:focus||!ok?'charge':'range',color,alpha:focus?.99:ok?.41:.64,
      progress:f.lead===p.i&&ok&&owner===p.i?f.ready:owner===p.i&&ok&&s.time>=10.1?(s.time-10.1)/(s.span-10.1):1})
    if((f.lead===p.i||f.waiting)&&hot&&own<0)v.cues.arrow(q,spot,{color:AMBER,width:.23,style:'route'})
    if(focus&&owner===p.i&&ok&&v.cache.ready!==own)v.cues.impact(spot,PHOTO_REACH,{color:MINT})
    if(owner<0){
      v.sheet('pose'+i,atY(spot,.062),1.64,1.75,spot.low,(c,w,h)=>silhouette(c,w,h,spot.low),{res:128})
    }else{
      if(!ok){
        const a=high(v.at(owner),2.82)
        v.sheet('example'+i,high(a,.18),1.19,1.21,spot.low,(c,w,h)=>{
          box(c,0,0,w,h,45,'#983c27');silhouette(c,w,h,spot.low)
        },{res:128,angle:-.48})
      }
    }
    if(spot.slide&&s.time>=7.8&&s.time<10.1){
      const to=at(spot.home+spot.slide,spot.z)
      v.cues.arrow(spot,to,{color:AMBER,width:.28})
      v.cues.disc(to,PHOTO_REACH,{style:'target',color:AMBER,alpha:.76*clamp((10.1-s.time)*2)})
    }
  }
  v.cache.ready=own>=0&&f.crouch[p.i]===f.frames[own].low?own:-1
  for(const a of s.players){
    const pos=v.at(a)
    if(f.crouch[a.i]&&!a.pose)pos.pose='low'
    if(f.owners.includes(a.i))pos.a=pi/2
  }
  if(!shutter){
    v.prop('camera',-3.4,0,6.74,.84,pi+.32)
    v.shade(-3.4,0,6.74,1.22)
  }
  if(f.photographer){
    const skin=v.cache.photographer??=CAST.findIndex((_,i)=>!s.players.some(q=>q.skin===i))
    const h=v.extra('photographer',skin)
    h.pose=s.time>10?'wave':null
    h.update({...f.photographer,a:s.time>10?pi/2:-pi/2,ground:true,vx:0,vz:s.time>8&&s.time<10?-5:0},v.dt,v.t)
    if(!shutter&&s.time>7.5){
      v.cues.disc(f.photographer,PHOTOGRAPHER,{style:'range',color:ROSE})
      v.cues.arrow(f.photographer,at(0,f.photographer.target),{color:ROSE,style:'route',width:.25})
    }
  }
  if(s.time>9.7)v.glow(-4.1,2.4,6.69,1.26,'#ffe4aa',.32+clamp(s.time-11.55)*1.5)
}
const answersArt=[
  [['l/jiaozi',1.7],['p/tangyuan',.79],['l/redPot',.41]],
  [['bowl',2.02],['l/sunshade',.36],['t/crate',1.24]],
  [['stove',.91],['l/scarfman',.48],['broom',.91]],
  [['t/lantern',1.55],['swallow',.5],['p/cake',.86]],
  [['p/playhouse',.17],['t/gate',.22],['teaStand',.61]],
  [['t/fish',2.65],['t/pepper',.91],['t/duck',1.88]],
  [['luckyCat',.79],['t/pig',.84],['t/duck',1.76]],
  [['fan',1.22],['p/drum',.79],['p/cracker',1.12]],
  [['shovel',1.09],['curlingStone',1.08],['l/cup',.56]]
]
const chalk=['#eba269','#78c7bb','#da95b3']
export function minds(v){
  const {p,f}=v
  v.at(p).a=pi/2
  for(const [i,q] of choices.entries()){
    const [name,size]=answersArt[f.q][i]
    const hot=choiceOf(p)===i,chosen=f.mine===i,col=chosen?MINT:hot?AMBER:chalk[i]
    const lift=({'p/tangyuan':.72,'l/sunshade':1.15,'t/lantern':.84,'swallow':.86,'p/cake':.37,'p/drum':.51,'fan':.41,'shovel':.24})[name]||0
    v.prop('pedestal',q.x,0,-3.17,[.73,.49,.73])
    v.prop(name,q.x,.636+lift,-3.18,size,Math.sin(v.t*.96+i)*.26)
    const centre=at(q.x,q.z+BOOTH.offset)
    const available=f.counts?!f.changed&&!chosen:f.mine<0
    v.cues.box(centre,BOOTH.x,BOOTH.z,{color:col,style:chosen?'charge':available?'target':'range',alpha:chosen||hot&&available?.98:available?.84:.36})
    if(chosen&&v.cache.vote!==f.mine)v.cues.impact(centre,BOOTH.x,{color:MINT,depth:BOOTH.z})
    if(hot&&available){
      const progress=f.counts?(v.s.time-BOOTH.reveal)/(v.s.span-BOOTH.reveal):v.s.time/BOOTH.reveal
      v.cues.box(centre,BOOTH.x-.14,BOOTH.z-.14,{style:'charge',color:AMBER,progress:clamp(progress),alpha:.74})
    }
    const word=QUESTIONS[f.q][i+1]
    v.tag(atY(at(q.x,-2.25),1.57),word+(f.counts?'  '+f.counts[i]+' 人':''),{priority:6,edge:true,size:hot?16:14,bg:chosen?MINT:PANEL,fg:chosen?PANEL:LIGHT})
    if(chosen)v.prop('wayflag',q.x+1.36,0,.91,.69,-.4,MINT)
    if(f.counts)for(let j=0;j<f.counts[i];j++)
      v.prop('coin',q.x+rowOf(j%5,5,.595),.16,.91+.71*Math.floor(j/5),.5,.08*v.t)
  }
  v.cache.vote=f.mine
}
export function mime(v){
  const {s,p,f}=v,actor=v.at(f.actor)
  v.prop('stool',-5.88,0,-3.54,1,0,'#ffe4a8')
  v.prop('carryTable',5.74,0,-3.93,.85,0)
  v.prop('l/cup',6.31,1.02,-4,.31)
  v.prop('l/porcelain',5.34,.93,-3.9,.86)
  if(p.i===f.actor){
    const [,mark,move]=SKITS[f.q][f.options[f.task]]
    const q=marks[mark]
    v.cues.disc(q,STAGE_REACH,{style:f.performed?'charge':'target',color:f.performed?MINT:AMBER})
    if(f.rearm)v.tag(high(actor,3.86),'松开再按',{bg:AMBER,fg:PANEL,priority:7})
    if(!f.performed&&distance(p,q)>STAGE_REACH)v.cues.arrow(actor,q,{style:'route',color:AMBER,width:.2})
    else if(!f.performed&&move==='sweep')for(const sign of [-1,1])v.cues.arrow(q,at(q.x+sign*1.65,q.z),{color:AMBER,width:.2})
  }
  actor.size=1.48
  actor.noPin=p.i===f.actor
  v.cues.disc(actor,1.16,{style:'target',color:AMBER})
  if(v.cache.pose!==actor.pose&&(actor.pose==='bend'||actor.pose==='raise')){
    v.cues.impact(actor,1.16,{color:AMBER,life:.18})
  }
  v.cache.pose=actor.pose
  if(p.i===f.actor)v.layer?.pin(high(actor,3.22))
  else v.tag(high(actor,3.22),s.players[f.actor].name,{edge:true,priority:6,bg:AMBER,fg:PANEL})
  const clue=f.actor===p.i?SKITS[f.q][f.options[f.task]][3]:f.clue
  if(clue){
    // A freestanding prop card never reveals the answer in words.
    const x=actor.x>0?-2.28:2.28
    v.sheet('task',{x:actor.x+x,y:1.76,z:actor.z},1.93,1.93,clue+'_'+(f.actor===p.i),(c,w,h)=>{
      box(c,0,0,w,h,41,'#5f392e')
      box(c,5,5,w-10,h-10,36,'#ffe0a0')
      c.save();c.translate(.085*w,.085*h)
      clueArt(c,w*.83,h*.83,clue,f.actor!==p.i);c.restore()
    },{angle:-.55})
  }
  if(p.i===f.actor)return
  for(const [i,q] of answers.entries()){
    const pick=f.vote===i,here=answerAt(p)===i
    v.cues.box(q,ANSWER.x,ANSWER.z,{style:pick?'charge':'target',color:pick?MINT:here?AMBER:LIGHT,alpha:pick||here?.98:.74})
    if(pick&&v.cache.choice!==i)v.cues.impact(q,ANSWER.x,{color:MINT,depth:ANSWER.z})
    v.tag(high(at(q.x,1.02),.5),SKITS[f.q][f.options[i]][0],{priority:6,size:14,bg:pick?MINT:here?AMBER:PANEL,fg:pick||here?PANEL:LIGHT,edge:true})
  }
  v.cache.choice=f.vote
}
function half(c,w,h,id,wrong=0){
  c.save();c.scale(w/120,h/120)
  box(c,2,2,116,116,17,'#532c34')
  box(c,5,5,110,110,15,'#ffce74')
  box(c,9,9,102,102,11,'#f5e5c3')
  if(id<0){
    glyph(c,60,57,'？',75,'#673546')
    for(let j=0;j<5;j++)if(wrong&(1<<j))stroke(c,[[97,14+j*20],[97,24+j*20]],'#c33426',6)
  }else{
    const right=id%2===1,style=id>>1
    const edge=[[60,10]]
    for(let i=0;i<5;i++){
      const x=60+tooth(id,i)
      edge.push([x,19+i*20],[60,29+i*20])
    }
    c.save()
    box(c,9,9,102,102,10,'#423640')
    c.beginPath();c.moveTo(right?110:10,10)
    for(const [x,y] of edge)c.lineTo(x,y)
    c.lineTo(right?110:10,110);c.closePath();c.clip()
    c.fillStyle='#ffecca';c.fillRect(10,10,100,100)
    motif(c,60,60,54,style*2);c.restore()
    stroke(c,edge,'#eea853',2.7)
    for(let j=0;j<5;j++)if(wrong&(1<<j)){
      const section=edge.slice(j*2,j*2+3)
      stroke(c,section,'#fffde2',9)
      stroke(c,section,'#ce2f21',5)
    }
    glyph(c,right?26:94,88,right?'右':'左',19,'#fff4d1')
  }
  c.restore()
}
export function thread(v){
  const {s,p,f}=v,who=nominate(s,p)
  const own=f.back[p.i],shown=v.cache.wrong??=[]
  if(s.left<=10&&own>=0&&f.links[p.i]<0){
    v.sheet('reflection',{x:0,y:1.87,z:-6.13},1.61,1.62,own,(c,w,h)=>half(c,w,h,own),{res:206,angle:0})
    v.glow(0,1.87,-6.22,1.94,'#ffe7a4',.27)
  }
  for(const q of s.players){
    const pos=v.at(q),i=q.i,done=f.links[i]>=0,partner=done?f.links[i]:f.offers[i]
    const active=f.offers[p.i]<0&&(who===q||f.chosen[p.i]===i)
    const wrong=f.misses.find(m=>m.a===i||m.b===i)
    if(active&&!wrong){
      const first=f.chosen[p.i]===i
      v.cues.disc(pos,1.09,{style:first?'charge':'target',color:first?MINT:AMBER})
      if(!first)v.cues.arrow(v.at(p),pos,{style:'route',color:AMBER,width:.19,alpha:.66})
    }
    if(f.offers[p.i]===i){
      const left=f.expire[i]-s.t
      v.cues.disc(pos,1.1,{style:'charge',color:f.yes[i]?MINT:AMBER,progress:clamp(left/OFFER)})
    }
    if(wrong&&shown[i]!==wrong.until)v.cues.impact(pos,1.13,{color:ROSE})
    shown[i]=wrong?.until
    const id=f.back[i]
    if(q===p)pos.noPin=true
    const reflected=q===p&&own>=0&&s.left<=10&&distance(pos,at(0,-6.34))<3.17
    if(q===p)v.layer?.pin(high(pos,reflected?.89:v.tall?2.68:2.25),(pos.x>0?-1:1)*(v.tall?32:43),5)
    if(!done&&!reflected){
      const a=high(pos,q===p?(v.tall?3.98:3.26):2.69)
      const mask=wrong?.edges||0
      v.sheet('half'+i,a,1.58,1.58,id+'_'+mask,(c,w,h)=>half(c,w,h,id,mask),{res:184,angle:-.71})
      if(active)v.tag(high(a,1.68),f.chosen[p.i]===i?'✓':q.name,{size:12,bg:f.chosen[p.i]===i?MINT:AMBER,fg:PANEL,priority:5})
      if(f.yes[i]&&partner===p.i)v.tag(high(a,1),'✓',{size:11,bg:MINT,fg:PANEL})
    }
    if(partner>i){
      const b=v.at(partner)
      v.link(high(pos,.94),high(b,.94),done?'#fb6453':'#ffe18c',{arch:done?-.38:.56,dash:!done,width:.058})
      if(done){
        const center={x:(pos.x+b.x)/2,y:2.68,z:(pos.z+b.z)/2}
        v.sheet('seal'+i,center,1.66,1.66,id,(c,w,h)=>{
          dot(c,w/2,h/2,w*.47,'#ffd179');dot(c,w/2,h/2,w*.428,'#fff1d5')
          motif(c,w/2,h/2,w*.42,id-id%2)
        },{res:176,angle:-.67})
      }
    }
  }
}
export function seats(v){
  const {s,p,f}=v,n=s.players.length
  v.prop('feastTable',0,0,0,[n<6?.95:1.31,.87,n<6?.78:.91])
  v.prop('l/roast',0,1.29,0,2.56,v.t*.24)
  for(let j=0;j<n;j++){
    const q=s.players[f.order[j]],o=v.at(q),i=q.i
    const fixed=seating(j,n),want=f.request[i]
    const done=f.number[i]===j+1,chef=f.chef?.includes(i)
    o.y=.28;o.pose='seat';o.noPin=true
    v.prop('stool',fixed.x,0,fixed.z,.94,-o.a,q===p?MINT:done?'#528c76':'#d16339')
    if(chef)v.cues.disc(fixed,1.18,{style:'warn',color:ROSE,progress:1-(f.turnAt-s.time)/(CHANGE.switch-CHANGE.notice)})
    else if(q===p||want?.to===p.i)v.cues.disc(fixed,1.13,{style:'target',color:done?MINT:AMBER})
    if(q===p&&v.cache.seat!=null&&v.cache.seat!==j)v.cues.impact(fixed,1.22,{color:done?MINT:AMBER})
    if(q===p)v.cache.seat=j
    const a=at(fixed.x*.591,fixed.z*.62)
    v.prop('l/porcelain',a.x,1.26,a.z,.88,j)
    v.prop(j%2?'l/shrimp':'l/jiaozi',a.x,1.26,a.z,.72,j)
    if(chef)v.prop('ladle',o.x+.59,3.19+Math.sin(v.t*8)*.127,o.z,1.02,.84,undefined,1.27)
    v.tag(high(o,2.67),f.number[i],{size:q===p?16:14,bg:q===p?MINT:chef?AMBER:PANEL,fg:q===p||chef?PANEL:LIGHT,priority:q===p?8:6,edge:true})
    if(want&&(q===p||want.to===p.i)){
      const to=v.at(want.to),color=q===p?AMBER:MINT
      v.cues.arrow(o,to,{width:.3,y:1.38,color})
      v.cues.disc(fixed,1.15,{style:'charge',color,progress:(want.until-s.time)/CHANGE.request})
    }
    if(j===0){
      v.tag({x:0,y:.75,z:fixed.z+.87},'首席 ↻',{bg:AMBER,fg:PANEL,priority:5})
      const end=seating(.51,n),start=seating(.14,n)
      v.link(high(start,.26),high(end,.26),AMBER,{width:.061})
      for(const d of [-1,1])v.link(high(end,.26),{x:end.x-.34,y:.26,z:end.z+d*.23},AMBER,{width:.058})
    }
    if(f.hint?.includes(i)&&!want&&!chef){
      v.cues.disc(fixed,1.23,{color:AMBER})
      const other=f.hint.find(j=>j!==i)
      if(q===p&&f.request[other]?.to!==i&&!f.chef?.includes(other))
        v.cues.arrow(o,v.at(other),{width:.24,y:1.38,color:AMBER,style:'route'})
    }
  }
}
