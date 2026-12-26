import {at,clamp,distance,mix,near,rowOf} from '../rules.js'
import {giveSpace} from './performers.js'
import {box,dot,motif,stroke} from './sheets.js'
import {AMBER,MINT,LIGHT,PANEL,ROSE,atY,high} from './overlay.js'
import {KITCHEN,station,atCounter,pantry,OUTLETS,WARMER,STOVE,plateReady,carrying,relayTarget,ovenTime,orderFor,waitingForCook} from '../games/kitchen.js'
import {WINDOWS,rainSpot,RAIN,ladderAt,under,canDry} from '../games/leaks.js'
import {CROSS,RAIL,TOWNS,FORKS,STATIONS,START,packageAt,returnLine,trackFor,approaching,departure,forkAt,routeJob} from '../games/tracks.js'
import {LID,BOWL,POT,airborne,bank,reach,sendTo,reachesBowl,manualCatch,nextCatch} from '../games/lids.js'
import {upstream,connected,blocked,ownPost,canPull} from '../games/lamps.js'
const PI=Math.PI
function dish(v,q,d,scale){
  v.prop('tray',q.x,q.y,q.z,scale)
  const hot=plateReady(d)
  v.prop(hot?['l/koiDinner','l/baoTray','l/shrimp'][d.food]:['t/fish','t/bun','t/prawn'][d.food],
    q.x,q.y+.14*scale,q.z,scale*(hot?1.47:d.food===2?.55:1.82),-.43)
  if(d.seal)v.prop('coin',q.x+.62*scale,q.y+.239,q.z+.2*scale,.42)
}
export function kitchen(v){
  const {s,f,p}=v,raw=pantry(s),exit=OUTLETS[f.door]
  const mine=carrying(f,p.i),order=orderFor(s,p)
  const on=({pot:'下锅',watch:'下锅',door:'上桌',pass:'传盘',rack:'取料',warm:'保温'})[order]
  giveSpace(v,1.25,.9)
  // People stand at the rim, never inside the pot, counter or table.
  for(const actor of s.players){
    const a=v.at(actor)
    for(const [q,r] of [[STOVE,1.39],[exit,1.22],[raw,1.19],[WARMER,.779]]){
      const d=distance(a,q)
      if(d<r){
        const angle=actor.i*2.4
        a.x=q.x+(d<.06?Math.cos(angle):(a.x-q.x)/d)*r
        a.z=q.z+(d<.06?Math.sin(angle):(a.z-q.z)/d)*r
      }
    }
  }
  const here=station(s,p),nextDish=atCounter(f,'pot'),nextRaw=atCounter(f,'rack')
  for(const [label,q,id] of [['取料',raw,'rack'],['下锅',STOVE,'pot'],['上桌',exit,'door'],['保温',WARMER,'warm']]){
    const hot=on===label
    if(hot||here===id)v.cues.disc(q,KITCHEN.reach,{style:here===id?'charge':'range',color:here===id?MINT:AMBER})
    if(!hot&&here!==id)continue
    if(label==='下锅'&&f.dishes.some(d=>d.where==='pot'))continue
    const name=id==='warm'&&hot&&waitingForCook(s)?'接压轴菜':label
    v.tag(high(q,label==='下锅'?3.12:2.13),name,{bg:hot?AMBER:PANEL,fg:hot?PANEL:LIGHT,priority:hot?6:2,edge:hot})
  }
  const move=KITCHEN.move*(f.door+1)-s.time
  if(f.door<2&&move<3.5&&move>0){
    const dest=OUTLETS[f.door+1]
    v.cues.disc(dest,KITCHEN.reach,{color:AMBER,style:'target'})
    v.cues.arrow(exit,dest,{style:'route',color:AMBER,width:.27,alpha:.7})
  }
  if(v.cache.door!=null&&v.cache.door!==f.door)v.cues.impact(exit,KITCHEN.reach,{color:MINT})
  v.cache.door=f.door
  v.prop('carryTable',raw.x,.02,raw.z,.89)
  v.prop('feastTable',exit.x,0,exit.z,[.55,.81,.54])
  v.prop('stool',WARMER.x,0,WARMER.z,1.15,0,AMBER)
  v.glow(WARMER.x,.92,WARMER.z,1.85,AMBER,.29)
  v.prop('stove',STOVE.x,0,STOVE.z,1.54)
  v.prop('l/redPot',STOVE.x,1.23,STOVE.z,.436)
  f.dishes.forEach((d,i)=>{
    let q,scale=.67
    switch(d.where){
      case 'rack':
        q=atY(at(raw.x+(i-1)*.807,raw.z),.991);scale=.44
        if(!mine&&here==='rack'&&d===nextRaw)v.cues.disc(q,.45,{style:'target',y:q.y+.04,color:MINT})
        break
      case 'warm':q=atY(WARMER,1.015);break
      case 'done':
        q=atY(at(exit.x+(i-1)*.84,exit.z),1.16);scale=.54;break
      case 'pot':{
        const pos=at((i-1)*(v.tall?2.27:1.98),-3.25)
        const ready=plateReady(d),r=ready?(d.heat-ovenTime[d.food])/KITCHEN.burn:d.heat/ovenTime[d.food]
        q=atY(pos,2.35+Math.sin(v.t*4+i)*.042)
        const nearBurn=ready&&r>.68,food=['鱼','包','虾'][d.food]
        const word=nearBurn?'起锅':ready?'熟':food
        v.tag(high(q,.73),word,{bar:ready?1-r:r,color:nearBurn?ROSE:MINT,priority:nearBurn?7:5,
          bg:ready?nearBurn?ROSE:MINT:PANEL,fg:ready?PANEL:LIGHT})
        if(ready||d===nextDish){
          v.cues.disc(q,.86,{style:nearBurn?'warn':d===nextDish?'charge':'target',color:nearBurn?ROSE:MINT,
            progress:nearBurn?r:1-r,y:q.y+.1,alpha:d===nextDish?1:.57})
        }
        if(v.cache.heat?.[d.food]>=ovenTime[d.food]&&!ready)v.cues.impact(q,.85,{y:q.y+.12,color:ROSE})
        break
      }
      case 'hand':{
        const a=v.at(d.who)
        a.pose='hold'
        q=atY(at(a.x+Math.cos(a.a)*1.11,a.z+Math.sin(a.a)*1.11),1.1)
        if(d===mine&&d.hot!=null){
          const left=clamp(d.hot/KITCHEN.hot)
          v.cues.disc(q,.81,{style:d.hot<=2?'warn':'charge',color:d.hot<=2?ROSE:MINT,y:q.y+.08,progress:left})
        }
        if(d.cold||d.hot!=null&&d.hot<2){
          if(d!==mine)v.tag(high(q,.97),d.cold?'已凉':'将凉',{bg:ROSE,fg:PANEL,size:11,priority:3})
        }
        break
      }
      case 'slide':{
        const t=clamp(1-(d.until-v.now)/KITCHEN.slide)
        const to=d.to>=0?v.at(d.to):WARMER
        q={x:mix(d.from.x,to.x,t),z:mix(d.from.z,to.z,t),y:1.05+Math.sin(t*PI)*.29}
        if(d.to===p.i||d.who===p.i){
          v.cues.arrow(d.from,to,{y:.31,width:.28,color:MINT,alpha:.89})
          v.cues.disc(to,.86,{progress:t,style:'charge',color:MINT})
        }
        break
      }
    }
    if(q)dish(v,q,d,scale)
  })
  v.cache.heat=Object.fromEntries(f.dishes.filter(d=>d.where==='pot').map(d=>[d.food,d.heat]))
  if(mine){
    const target=relayTarget(s,p)
    if(target){
      const end=target.i<0?WARMER:v.at(target.i),color=target.i<0?AMBER:MINT
      v.cues.arrow(v.at(p),end,{style:'route',width:.26,color,alpha:order==='pass'?.94:.52})
      v.cues.disc(end,.87,{style:'target',color})
    }
  }
}
function soakedPicture(c,w,h,j,wet){
  box(c,0,0,w,h,8,wet?'#688397':'#a54231')
  box(c,7,7,w-14,h-14,5,wet?'#98c1cb':'#f6dcac')
  if(wet){
    // Ink runs in the grain of the paper. Keep the eyes just above
    // the streaks, so the original painting can still be recognised.
    for(let i=0;i<13;i++){
      const x=w*(.15+.058*i),y=h*(.42+.03*Math.sin(3*i+j))
      const ink=i%3===1?'#903b416f':'#1b385984'
      stroke(c,[[x,y],[x+4,y+h*.19],[x-4,y+h*(.28+.15*Math.sin(i*4))]],ink,w*.048)
    }
    c.save();c.translate(w*.47,h*.41);c.scale(1.04,.77);c.rotate(-.17)
    motif(c,0,0,h*.46,j*2);c.restore()
    for(let i of [-1,1]){
      dot(c,w*(.5+.115*i),h*.43,h*.084,'#fff8ce')
      dot(c,w*(.492+.11*i),h*.441,h*.046,'#222737')
    }
  }else motif(c,w*.5,h*.507,h*.383,j*2)
}
export function leaks(v){
  const {s,f,p,t}=v
  giveSpace(v,1.19,.65)
  v.land.offset.value=s.flood/(s.players.length*4)
  const basin=f.basins[p.i],fix=ladderAt(s,p),snap=basin.held&&under(s,p)
  for(const [j,q] of WINDOWS.entries()){
    v.prop('shutter',q.x,.02,q.z,.94,j?-.5*PI:PI*.5,'#8ec4d5')
    if(j===f.drain&&(!f.clear||canDry(s))){
      const wait=RAIN.backflow-s.time,alarm=!f.clear&&wait<2,ink=f.clear?MINT:alarm?ROSE:AMBER
      const progress=f.pump/(f.clear?RAIN.dry:RAIN.unclog)
      const text=f.clear?'晾画':wait<=0?'倒灌':'通沟 '+Math.ceil(wait)+'秒'
      v.cues.disc(q,RAIN.empty,{style:f.pump?'charge':alarm?'warn':'target',progress:f.pump?progress:1,color:ink})
      v.tag(high(q,3.18),text,{size:12,bg:ink,fg:PANEL,edge:true,priority:7})
      if(f.holes.every(h=>h.fixed)&&distance(p,q)>RAIN.empty)v.cues.arrow(p,q,{style:'route',color:ink,width:.21,alpha:.82})
    }else if(basin.held&&basin.fill>0){
      v.cues.disc(q,RAIN.empty,{color:'#81d6e7',alpha:basin.fill>=4.65?.96:.56})
      if(basin.fill>=4.65)v.tag(high(q,3.28),'倒水',{size:12})
    }
  }
  for(let j=0;j<3;j++){
    const x=(j-1)*4.54,wet=j<s.wet
    v.prop('shutter',x,.09,-5.52,.98,0,wet?'#758a9a':'#ffd07e')
    v.sheet('painting'+j,{x,y:1.82,z:-4.99},2.11,2.06,wet,(c,w,h)=>soakedPicture(c,w,h,j,wet),
      {angle:-.28,roll:wet?.094*Math.sin(t*1.7+j):0})
    if(wet){
      for(let i=0;i<3;i++){
        const r=(t*.85+i*.3+j*.147)%1
        v.prop('point',x+(i-1)*.428,.9-r*.79,-4.61,[.047,.14,.056],0,i===0?'#cb7458':'#374d78')
      }
    }
  }
  if(f.preview){
    const occupied=q=>s.players.some(a=>a!==p&&distance(a,q)<RAIN.catch)
    const pick=near(f.preview,p,RAIN.catch)||near(f.preview,p,Infinity,q=>!occupied(q))
    for(const q of f.preview){
      const self=q===pick
      v.cues.disc(q,RAIN.catch,{color:self?AMBER:occupied(q)?MINT:'#a9d6eb',alpha:self?.95:.53})
      if(self)v.tag(high(q,.58),'下一场',{bg:AMBER,fg:PANEL,size:12,priority:5})
    }
  }
  for(const [i,h] of f.holes.entries()){
    const q=rainSpot(s,h),r=at(h.x,h.z-.5)
    if(h.fixed){
      if(!f.preview)v.pad(r,.65,MINT,{rect:true,alpha:.66,fill:.29})
      continue
    }
    v.prop('ladder',r.x,.02,r.z,.814)
    const canPlace=snap&&distance(snap,q)<.01
    v.cues.disc(q,RAIN.catch,{style:h.covered||canPlace?'charge':'range',color:canPlace?AMBER:h.covered?MINT:'#98d6ff',alpha:h.covered?.6:.88})
    if(f.wind&&!h.covered&&distance(p,q)<4.6)v.cues.arrow(h,q,{style:'route',color:'#c0e9ff',width:.2})
    const head=atY(r,2.68)
    v.prop('laneWall',r.x,2.61,r.z,[.62,.18,.43])
    const drops=v.stage.quality==='low'?2:h.covered?3:4
    for(let j=0;j<drops;j++){
      const a=(t*1.43+i*.27+j/drops)%1
      const point=u=>({x:mix(head.x,q.x,u)+.088*Math.sin(j*3.8+i),y:2.73-2.42*u*u,z:mix(head.z,q.z,u)})
      v.rod(point(a),point(Math.min(1,a+.14)),j%2?.023:.044,j%2?'#8cdafe':'#c9efff',true)
    }
    if(h.fix>0)v.cues.disc(r,.54,{style:'charge',y:2.98,color:MINT,progress:h.fix/RAIN.repair})
    if(fix===h&&!basin.held){
      v.cues.disc(h,RAIN.fix,{style:'target',color:AMBER})
    }
    if(f.wind&&!basin.held&&h.covered&&distance(basin,q)<RAIN.catch&&distance(p,h)>=RAIN.fix)
      v.cues.arrow(q,h,{style:'route',color:AMBER,width:.2})
  }
  for(const a of s.players){
    const q=v.at(a),b=f.basins[a.i]
    const x=b.held?q.x+.89*Math.cos(q.a):b.x,z=b.held?q.z+.89*Math.sin(q.a):b.z,y=b.held?.79:.053
    if(b.held)q.pose='hold'
    v.prop('basin',x,y,z,1)
    if(b.fill>.04)v.prop('water',x,y+.12+b.fill*.052,z,.84+b.fill*.024)
    if(b.fill>4.65){
      v.cues.disc(at(x,z),.746,{style:'charge',progress:b.fill/RAIN.capacity,y:y+.53,color:ROSE})
      if(p===a)v.tag(atY(at(x,z),y+.91),b.fill>=6?'满盆':'快满',{bg:ROSE,fg:PANEL,size:12})
    }
    if(!b.held&&p===a&&!fix)v.cues.disc(b,RAIN.reach,{color:MINT,alpha:.78})
    if(q.pose==='hammer')v.prop('gavel',q.x+.45,1.53,q.z,.77,0,undefined,.72*Math.sin(v.t*16))
  }
}
const TINT=['#ffae53','#88cfb3','#7db5ed','#d898bd']
function rail(v,a,b,on,back=false){
  const n=Math.ceil(distance(a,b)/(back?.82:.57)),t=Math.atan2((b.x-a.x)*v.layout.x,b.z-a.z)
  const c=Math.cos(t),d=Math.sin(t)
  for(let j=0;j<n;j++)v.prop('plate',mix(a.x,b.x,j/n),.041,mix(a.z,b.z,j/n),[back?.912:1.25,.086,back?.13:.18],t,back?'#735548':'#673e35')
  for(const side of [-1,1]){
    const gauge=back?.261:.39
    const edge=q=>({x:q.x+gauge*side*c,z:q.z-gauge*side*d*v.layout.x,y:.145})
    v.rod(edge(a),edge(b),back?.034:.059,back?'#524749':'#6c8492')
  }
  if(on)v.cues.arrow(a,b,{color:AMBER,width:.22,y:.18,alpha:.58})
}
export function tracks(v){
  const {s,p}=v,lane=trackFor(s,p),sel=forkAt(p),job=routeJob(lane,p,s.dispatcher===p.i&&lane.boxes.length===2)
  // The inner villages share the return track with the village beyond.
  // Draw every sleeper along the actual path taken by a missed box.
  for(const j of [1,2]){
    const path=returnLine(j)
    for(let i=1;i<path.length;i++)rail(v,path[i-1],path[i],false,true)
    const missed=lane.boxes.some(b=>!b.done&&b.age>=CROSS[2]&&Math.floor(departure(lane,b)/2)===j-1)
    if(missed){
      for(let i=1;i<path.length;i++)v.cues.arrow(path[i-1],path[i],{style:'route',width:.24,color:AMBER,y:.22})
      v.tag(high(at(path[1].x,1),.58),'返件',{bg:AMBER,fg:PANEL,priority:5})
    }
  }
  rail(v,START,FORKS[0],true)
  for(let i=0;i<2;i++){
    rail(v,FORKS[0],FORKS[1+i],lane.switches[0]===i)
    for(let j=0;j<2;j++){
      const k=i*2+j,q=STATIONS[k]
      rail(v,FORKS[i+1],q,lane.switches[0]===i&&lane.switches[i+1]===j)
      v.prop('t/home',q.x,-.06,q.z-1.1,.468)
      v.pad(q,1.25,TINT[k],{rect:true,alpha:.84,fill:.32})
      v.tag(high(q,2.78),TOWNS[k],{bg:TINT[k],fg:PANEL,priority:6,edge:true})
    }
  }
  FORKS.forEach((q,j)=>{
    const box=approaching(lane,j),d=lane.switches[j]?1:-1
    const stopped=lane.brakes[j]>s.time&&box&&box.age>=0&&box.lag<RAIL.brake-1e-6
    const left=box?CROSS[Number(j!==0)]-box.age+(box.wait||0):Infinity
    const wrong=box&&(!j||Math.floor(box.town/2)===j-1)&&lane.switches[j]!==(!j?Math.floor(box.town/2):box.town%2)
    const urgent=wrong&&left<1.32
    if(sel===j)v.cues.disc(q,RAIL.reach,{y:.186,color:MINT})
    if(job?.fork===j&&wrong&&!s.field.wait){
      if(sel!==j)v.cues.arrow(p,q,{y:.24,width:.26,color:urgent?ROSE:AMBER})
      v.tag(high(q,2.42),d<0?'↗':'↖',{bg:urgent?ROSE:AMBER,fg:PANEL,priority:7,edge:true,size:16})
    }
    if(stopped||urgent||left<1.32){
      const progress=stopped?(lane.brakes[j]-s.time)/RAIL.brake:1-left/1.32
      v.cues.disc(q,1.02,{style:urgent&&!stopped?'warn':'charge',progress,color:stopped?AMBER:urgent?ROSE:MINT,y:.23})
    }
    if(v.cache.switches&&v.cache.switches[j]!==lane.switches[j])v.cues.impact(q,.92,{color:MINT,y:.26})
    v.prop('switch',q.x,.169,q.z,.77)
    v.prop('lever',q.x,.49,q.z,.839,0,stopped?ROSE:AMBER,0,-d*.78)
    if(stopped)v.tag(high(at(q.x,q.z+.68),.72),'刹车',{size:12,bg:ROSE,fg:PANEL,priority:4})
  })
  v.cache.switches=lane.switches.slice()
  if(lane.next){
    const next=lane.next[0],k=departure(lane,{route:[]}),q=at(0,START.z-.42)
    v.prop('parcel',q.x,.22,q.z,.86,0,TINT[next])
    if(lane.next.length===1)v.tag(high(q,1.77),'下批 '+TOWNS[next],{bg:TINT[next],fg:PANEL,edge:true,priority:5})
    v.pad(STATIONS[k],1.37,k===next?MINT:ROSE,{rect:true,alpha:.97,fill:.28})
  }
  const lead=job?.b||lane.boxes.find(b=>!b.done)
  for(const b of lane.boxes){
    if(b.done)continue
    const q=packageAt(lane,b),dest=departure(lane,b),d=b.age<0?-.94*b.age:0
    v.prop('parcel',q.x,.23,q.z+d,.92,0,TINT[b.town])
    v.tag(atY(at(q.x,q.z+d),1.81),(b.lap?'返 · ':'')+TOWNS[b.town],{bg:TINT[b.town],fg:PANEL,priority:6,edge:true})
    if(b.age>=0&&b.age<CROSS[2]&&lead===b){
      const route=[q]
      if(!b.route.length)route.push(FORKS[0])
      if(b.route.length<2)route.push(FORKS[1+Math.floor(dest/2)])
      route.push(STATIONS[dest])
      for(let i=1;i<route.length;i++)v.cues.arrow(route[i-1],route[i],{style:dest===b.town?'arrow':'route',color:dest===b.town?MINT:ROSE,width:.26,y:.285})
    }
  }
  for(const q of s.players)if(!q.hidden){
    const a=v.at(q)
    a.y=.18
    for(const z of FORKS)if(distance(a,z)<1.29){
      const dir=Math.sign(a.x-z.x)|| (q.i%2?1:-1)
      a.x=z.x+dir*1.31
    }
  }
  giveSpace(v,1.21,.64)
}
export function lids(v){
  const {s,p,f}=v
  const heldByMe=f.balls.find(b=>b.holder===p.i)
  const landing=!heldByMe&&nextCatch(s,p)
  v.prop('l/redPot',POT.x,0,POT.z,.438)
  v.prop('bowl',BOWL.x,0,BOWL.z,3.52)
  v.prop('soup',BOWL.x,1,BOWL.z,3.41)
  v.cues.disc(BOWL,LID.bowl,{style:'target',color:MINT,y:1.12})
  // The wall turns its local X along the river. Undo the portrait width
  // compression on that axis so the coping does not break into white dashes.
  const coping=[.39/v.layout.x,.33,.62]
  for(const d of [-1,1])for(let j=-6;j<=6;j+=1.58)v.prop('t/garden',d*1.02,-.22,j,coping,PI/2,'#b3c7cc')
  for(const q of s.players){
    const a=v.at(q),up=f.up[q.i],range=reach(s,q),mine=q===p
    const x=a.x+.91*Math.cos(a.a),z=a.z+.91*Math.sin(a.a)
    const width=range>2?.951:.681
    v.prop('lid',x,up?1.53:.851,z,up?width:.527,-a.a,undefined,0,up===2?0:up?.24:.67)
    if(up&&!f.balls.some(b=>b.holder===q.i)){
      // When a catch is lined up, keep one time arc at the landing
      // instead of covering it with a second, nearly coincident circle.
      const lined=mine&&landing&&distance(q,landing.to)<.55
      if(mine&&!lined)v.cues.disc(q,range,{style:'charge',color:range>2?MINT:AMBER,alpha:.81})
      if(!mine&&landing&&bank(q)===bank(p)&&distance(q,landing.to)<range)v.cues.disc(q,.59,{style:'target',color:MINT,alpha:.65})
    }
    if(f.smudge[q.i]>s.time){
      const size=clamp((f.smudge[q.i]-s.time)*2.38)
      for(let j=-1;j<=1;j++){
        const u=.47*Math.cos(a.a)-j*.16*Math.sin(a.a),w=.47*Math.sin(a.a)+j*.16*Math.cos(a.a)
        v.prop('point',a.x+u,1.58*a.size+.074*j,a.z+w,.18*size,0,'#ffffe9')
      }
    }
    if(mine){
      const b=heldByMe||landing||{relay:bank(q)===1}
      const to=sendTo(s,q,b)
      const scoring=reachesBowl(q,b,to)
      const aimed=scoring||s.players.some(t=>bank(t)!==bank(q)&&distance(t,to)<reach(s,t)&&!f.balls.some(z=>z.holder===t.i))
      const color=aimed?MINT:ROSE
      if(heldByMe||landing){
        v.link(high(a,.94),high(to,.16),color,{dash:true,arch:1.39,width:.036,steps:17})
        v.cues.disc(to,.69,{style:'target',color,y:scoring?1.14:.095,alpha:.87})
      }
    }
  }
  const score=f.balls.filter(b=>b.done===1).length
  if(score>v.cache.score)v.cues.impact(BOWL,1.07,{color:MINT,y:1.13})
  v.cache.score=score
  for(const b of f.balls){
    if(b.done)continue
    const held=b.holder>=0
    const hand=held?v.at(b.holder):null
    const a=held?at(hand.x+Math.cos(hand.a)*.91,hand.z+Math.sin(hand.a)*.91):airborne(b,v.now)
    const y=held?2.19:a.h
    const mine=manualCatch(s,b)&&b.side===bank(p)
    v.prop('p/tangyuan',a.x,y,a.z,.52,.78*v.t,mine?ROSE:undefined)
    v.shade(a.x,0,a.z,.82,.79,.64)
    const focus=b===landing
    if(focus){
      v.layer?.reserve(atY(a,y),.437)
      for(let j=1;j<=5&&v.now-.061*j>b.start;j++){
        const q=airborne(b,v.now-.061*j)
        v.prop('point',q.x,q.h,q.z,.127-j*.019,0,j<3?AMBER:LIGHT)
      }
    }
    if(!held){
      if(b.scoring)continue
      const left=b.start+b.flight-s.time
      const safe=focus&&distance(b.to,p)<reach(s,p)&&f.up[p.i]
      const hot=focus&&!safe&&left<.64
      v.cues.disc(b.to,focus?reach(s,p):.45,{style:hot?'warn':focus?'charge':'target',
        progress:1-left/b.flight,alpha:focus?.96:b.side===bank(p)?.73:.33,color:hot?ROSE:safe?MINT:focus?AMBER:LIGHT})
      if(focus&&mine)v.tag(high(b.to,.56),'你来接',{bg:ROSE,fg:PANEL,priority:6,edge:true,size:11})
    }else if(b.holder===p.i){
      v.cues.disc(p,1.12,{style:'charge',color:AMBER,progress:(b.until-s.time)/LID.hold})
    }
  }
}
// The market's roof and shutters share the exact collision footprint.
// Show the far-side lane for the last fork, including both blind corners.
function shop(v,f){
  const w=f.wall,edge=w.x*w.dir,W=edge-w.left,D=w.z-w.top
  const cols=Math.ceil(W/6.5),rows=Math.ceil(D/4.6),cw=W/cols,depth=D/rows
  v.prop('plate',w.dir*(w.left+W*.5),.32,w.top+D*.5,[W,.64,D],0,'#2b3346')
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const x=w.dir*(edge-cw*(i+.5)),z=w.z-depth*(j+.5)
    v.prop('t/warehouse',x,-.12,z,[cw*.097,.307,depth*.15],0)
    v.prop('t/gables',x,1.31,z,[cw*.16,.417,depth*.241],0,'#6c799f')
    if(j===0){
      // The bell and lantern mark the outside corner. Keep decorative
      // light on the eave, away from the bright wire held by the players.
      v.prop('t/lantern',x,1.523,w.z-.02,.66)
      v.glow(x,1.574,w.z+.09,1.13,'#ff8e42',.188)
      for(const k of [-1,1]){
        const dx=x+cw*.247*k
        v.prop('shutter',dx,.05,w.z-.23,[cw*.152,.44,.61],0,'#b77e4a')
      }
    }
    if(i===0){
      v.prop('t/lantern',w.x-w.dir*.068,1.475,z,.69)
      v.prop('shutter',w.x-w.dir*.21,.04,z,[depth*.31,.418,.62],Math.PI/2*w.dir,'#705845')
    }
  }
  for(let i=0;i<cols;i++){
    const x=w.dir*(edge-cw*(i+.35))
    for(let j=0;j<rows;j++){
      const z=w.z-depth*(j+.59)
      if((i+2*j)%3===0){
        v.prop('laneWall',x,1.71,z,[.91,.69,.643])
        v.prop('paperLamp',x,.79,z-1.26,.91)
      }
    }
  }
  v.prop('paperLamp',w.x,.64,w.z,.673)
  v.glow(w.x,1.54,w.z,1.09,AMBER,.26)
  if(f.detour){
    const pts=[f.source,...f.detour,f.target]
    for(let i=1;i<pts.length;i++)v.link(pts[i-1],pts[i],'#9aaec7',{width:.024,dash:true})
    for(const q of f.detour)v.pad(q,.49,'#c3cae1',{alpha:.56,fill:.15,dash:6})
  }
}
function riverDragon(v){
  const t=v.t,phase=clamp((3.6-v.s.left)/.68)
  const q=k=>({x:(k*.993-1.55*(1-phase)),y:3.66+.51*Math.cos(t*2.12+k*.58),z:-1.665+1.43*Math.sin(k*.594+t*1.46)})
  for(let i=-6;i<5;i++){
    const a=q(i),b=q(i+1)
    const turn=PI/2-Math.atan2(b.z-a.z,b.x-a.x)
    v.prop('dragonScale',a.x,a.y,a.z,(1.12+.049*i)*phase,turn,i%2?'#ff9e35':'#ffdc72')
    v.rod(a,b,.119,'#ffe790',true)
    v.glow(a.x,a.y,a.z,1.81,AMBER,.39)
    if(i===4){
      v.prop('silkFish',b.x,b.y,b.z,1.32*phase,turn,'#ffed85')
      v.prop('dragonMask',b.x+.51,b.y+.31,b.z+.23,.99*phase,turn-.59,'#ffb72c',-.12)
      for(const d of [-1,1])v.prop('wing',b.x-.18,b.y+.086,b.z+.54*d,.856*phase,turn+d*1.26,'#ffc459',.14,d*.24)
      v.glow(b.x,b.y,b.z,2.6,'#f59749',.51)
    }
    if(i===-6)v.prop('silkFish',a.x,a.y,a.z,1.09*phase,turn)
  }
}
export function lamps(v){
  const {p,f,s}=v
  if(s.progress>=6){
    v.land.offset.value=clamp((3.6-s.left)*2)
    riverDragon(v)
    // A final bow at the water's edge with the human player in the front.
    for(const q of s.players){
      const a=v.at(q)
      a.x=rowOf(q.i,s.players.length,Math.min(1.5,13/s.players.length))
      a.z=3.65-.021*a.x*a.x;a.a=PI/2
      v.prop('paperLamp',a.x+.41,1.25,a.z-.45,.69)
    }
    return
  }
  if(f.wall)shop(v,f)
  for(const [i,q] of [f.source,f.target].entries()){
    v.prop('sconce',q.x,0,q.z,.94,0,i&&!f.closed?'#474575':'#ffcb57')
    if(!i||f.closed)v.glow(q.x,2.5,q.z,2.15,AMBER,.23)
    if(i||f.up[p.i]===-1&&f.tail===-2)v.tag(high(q,3.5),i?'灯柱':'电源',{priority:5,edge:true,bg:i?AMBER:MINT,fg:PANEL})
  }
  const next=ownPost(s,p)
  for(const spot of f.posts){
    const lit=spot===next
    v.pad(spot,Math.min(.77,f.limit*.422),lit?AMBER:'#b3c5f9',
      {alpha:lit?.94:.47,dash:lit?0:9,fill:lit?.25:.076})
  }
  const active=upstream(s,p.i)
  if(f.armed[p.i]>s.time)v.cues.disc(p,1.02,{style:'charge',progress:(f.armed[p.i]-s.time)/.7,color:AMBER})
  if(active){
    v.cues.arrow(active,p,{style:'route',width:.22,color:AMBER})
    if(!f.wall)v.cues.disc(active,f.limit+.001,{color:MINT,alpha:.78})
    else{
      // Clip the usable span against the same shop rectangle as the wire.
      const edge=a=>at(active.x+f.limit*Math.cos(a),active.z+f.limit*Math.sin(a))
      for(let i=0;i<22;i++){
        const a=edge(i*PI/11),b=edge((i+.64)*PI/11)
        if(!blocked(f,active,a)&&!blocked(f,active,b))v.link(a,b,MINT,{width:.026,y:.074})
      }
    }
  }else if(f.up[p.i]===-1){
    const source=f.tail===-2?f.source:s.players[f.tail]
    if(!f.up.includes(f.tail)&&!blocked(f,p,source))v.cues.arrow(p,source,{style:'route',width:.24,color:MINT})
  }
  if(next&&distance(p,next)>.45){
    const linked=f.up[p.i]!==-1
    if(linked&&!blocked(f,p,next))v.cues.arrow(p,next,{style:'route',color:canPull(s,p,next)?MINT:AMBER,width:.19})
  }
  for(const q of s.players){
    const a=v.at(q),up=f.up[q.i],light=f.on[q.i]
    a.pose='hold'
    v.prop('paperLamp',a.x+.63,1.09,a.z,.56,0)
    if(light)v.glow(a.x+.63,1.71,a.z,1.21,AMBER,.125)
    if(up===-1)continue
    const other=up===-2?high(f.source,2.32):high(v.at(up),1.6)
    const source=up===-2?f.source:s.players[up],d=distance(q,source),tight=d>f.limit-.15*f.unit
    const broken=!connected(f,q,source)
    v.link(high(a,1.6),other,light?tight?AMBER:'#ffe397':broken?ROSE:'#706987',
      {dash:!light,arch:-clamp(f.limit-d,.13,.48),width:broken?.067:.045})
    if(broken&&(q===p||up===p.i)){
      v.cues.disc(q,.93,{style:'target',color:ROSE})
      if(!blocked(f,q,source))v.cues.arrow(q,source,{style:'route',color:ROSE,width:.23})
    }
    if(light&&v.cache.on&&!v.cache.on[q.i])v.cues.impact(q,.76,{color:AMBER,life:.22})
  }
  v.cache.on=f.on.slice()
  if(f.held>0)v.cues.disc(f.target,1.05,{style:'charge',color:f.closed?AMBER:ROSE,progress:f.held/2})
  if(f.closed&&f.tail>=0)v.link(high(v.at(f.tail),1.6),high(f.target,2.25),AMBER,{arch:-.17,width:.065})
}
