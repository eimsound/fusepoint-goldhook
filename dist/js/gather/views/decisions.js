import {at,circle,clamp,distance,mix,rowOf} from '../rules.js'
import {AMBER,MINT,ROSE,PANEL,LIGHT,TEAM,SIDES,high,atY} from './overlay.js'
import {giveSpace} from './performers.js'
import {motif,glyph,box,dot,oval,poly,stroke,PALETTE} from './sheets.js'
import {POLL,insuredSeats} from '../games/harvest.js'
import {LOTS,VALUES,caller,middle,SEAL_AT} from '../games/auction.js'
import {GIFTS,giftTarget,SWAP} from '../games/gifts.js'
import {STALL,STALLS,STALL_NAMES,stallAt,nearbyStall,tallyStalls} from '../games/stalls.js'
import {STREET,TOWERS,STREETS,towerAt} from '../games/windows.js'

const PI=Math.PI
const models=['luckyCat','silkFish','ruyi','p/treasure','pendant']
function prize(v,lot,x,y,z,scale=1){
  const q=scale*[1.11,.91,1.4,.975,1.51][lot]
  const a=scale*[0,.86,1.13,0,1.51][lot]
  v.prop(models[lot],x,y+a,z,q,lot===1?1.03+.28*Math.sin(v.t*1.56):Math.sin(v.t*1.42)*.44)
}
export function auction(v){
  const {p,s,f,t}=v,lot=s.lots[s.part-1],sealed=f.sealed
  const median=sealed||caller(s,p.team)?null:middle(s,p.team)
  const transfer=sealed&&f.winner>=0?clamp((s.time-SEAL_AT-.17)/1.23):0
  const arc=transfer*transfer*(3-2*transfer),safeX=(f.winner?1:-1)*6.18
  v.prop('pedestal',0,0,0,1.17)
  const lift=clamp((s.time-SEAL_AT+.76)/.55),down=clamp((s.time-SEAL_AT+.21)/.21)
  const swing=lift-down*down
  v.prop('gavel',-2,.45+.77*swing,.67,.83,1.22,undefined,0,1.19-.97*swing)
  if(!sealed){
    v.cues.disc(at(0,0),2.08,{style:'charge',progress:s.time/SEAL_AT,color:AMBER})
  }else{
    if(!v.cache.sealed)v.cues.impact(at(-2,.67),.76,{color:AMBER})
    if(f.winner>=0){
      if(transfer<1)v.cues.arrow(at(0,0),at(safeX,0),{color:TEAM[f.winner],width:.35,style:'route'})
      v.cues.disc(at(safeX,0),1.72,{style:'target',color:TEAM[f.winner]})
    }
  }
  v.cache.sealed=!!sealed
  prize(v,lot,safeX*arc,mix(1.51+.069*Math.sin(t*3),1.69,arc)+1.93*Math.sin(PI*arc),.04*arc,mix(1.02,.64,arc))
  if(sealed&&f.winner>=0)v.tag(atY(at(0,0),3.98),SIDES[f.winner]+' +'+f.value,{bg:TEAM[f.winner],fg:PANEL,priority:7,size:15})
  // The complete sequence stays in view so saving coins for the fourth
  // lot is possible without remembering numbers from a previous screen.
  v.paint((c,o)=>{
    if(!sealed&&!o.measured)o.block(o.w*.5,o.h<510?82:112,Math.min(526,o.w*.94),o.h<510?36:49)
    const side=o.touch&&o.w>=550&&!sealed
    const w=Math.min(side?o.w-218:o.w*.94,414*o.unit),h=o.h<480?24:32
    const cx=side?Math.min(o.w/2,o.w-200-w/2):o.w/2
    const y=o.h-(sealed||side?45:o.touch?153:87)
    const line=w/5
    for(const [i,lot] of s.lots.entries()){
      const x=cx-w*.5+(i+.5)*line,active=i===s.part-1
      box(c,x-line*.5+2,y-h/2,line-4,h,9,active?AMBER:PANEL)
      const sale=s.sales?.[i],past=i<s.part-1&&sale
      const text=past?sale.winner<0?'流拍 +'+sale.value:SIDES[sale.winner]+' '+sale.price[sale.winner]+'文':LOTS[lot]+' '+(active?f.value:VALUES[lot])+'分'
      glyph(c,x,y,text,Math.min(14*o.unit,line/5.8),active?PANEL:i<s.part-1?'#a2abb4':LIGHT)
    }
    o.block(cx,y,w,h)
  })
  for(const a of s.players){
    const q=v.at(a),price=f.bids[a.i],own=a===p,isMedian=a.team===p.team&&median?.seats.includes(a.i)
    v.prop('stool',a.x,0,a.z,.86,0,TEAM[a.team])
    q.pose=a.pose||'seat';q.y=.27
    if(price!=null){
      for(let j=0;j<price;j++)v.prop('coin',q.x+.81,.12+j*.11,q.z+.18,.69,j*.41)
      if(median&&!own&&a.team===p.team)v.tag(high(q,2.75),price+' 文',{bg:isMedian?AMBER:PANEL,fg:isMedian?PANEL:LIGHT,
        priority:isMedian?7:6,size:v.tall?13:14,edge:true})
      if(isMedian){
        if(!sealed)v.cues.disc(q,1.13,{style:'target',color:AMBER})
        v.prop('coin',q.x+.74,.97,q.z+.68,.733,v.t*.537,undefined,PI/2)
      }
    }
  }
  if(v.cache.bid!=null&&v.cache.bid!==f.bids[p.i])v.cues.impact(v.at(p),1.02,{color:MINT,life:.16})
  v.cache.bid=f.bids[p.i]
  for(const d of [-1,1]){
    const team=+(d>0)
    v.prop('safe',d*6.18,0,.04,1.34,-d*.53)
    const wallet=s.bank[team],offer=!sealed&&team===p.team?(median?.value??f.bids[p.i]):0
    for(let i=0;i<wallet;i++){
      const pending=i>=wallet-offer,k=pending?i-(wallet-offer):i
      v.prop('coin',d*5.93+rowOf(k%3,3,.46)-(pending?d*1.66:0),.09+Math.floor(k/3)*.084,1.54,.46,t*.4)
    }
    const balance=offer?wallet+' → '+(wallet-offer):wallet
    v.tag(atY(at(d*6.18,0),2.41+(team===f.winner?arc*1.67:0)),SIDES[team]+'  '+balance+' 文',{size:12,priority:5,edge:true,bg:TEAM[team],fg:PANEL})
  }
}
export function harvest(v){
  const {s,p,f}=v
  v.prop('feastTable',0,0,0,[1.47,.9,1])
  v.prop('safe',0,1.24,-1.22,.71)
  const insured=insuredSeats(s),people=s.players.some(q=>!q.bot)
  if(!f.closed){
    const remaining=(f.poll+1)*POLL.seconds-s.time
    v.cues.box(at(0,.53),.82,.89,{style:'charge',color:AMBER,progress:1-remaining/POLL.seconds,y:1.31})
  }
  if(v.cache.poll!=null&&v.cache.poll!==f.poll){
    v.cues.impact(at(0,.53),.96,{depth:.97,color:f.bust?ROSE:f.closed?MINT:AMBER,y:1.33})
  }
  v.cache.poll=f.poll
  if(f.flipped!=null){
    const bust=f.bust,turn=clamp((s.time-f.flipped)*3.85)
    const pos={x:-1.22,y:1.63+.69*Math.sin(turn*PI),z:.458}
    const tilt=PI*(1-turn)
    v.prop('fortuneCard',pos.x,pos.y,pos.z,.848,0,undefined,0,tilt)
    if(turn>.52)v.sheet('reveal',{...pos,y:pos.y+.066},1.11,1.46,bust,(c,w,h)=>{
      box(c,0,0,w,h,17,'#efca84');box(c,7,7,w-14,h-14,14,bust?'#942f34':'#194d50')
      glyph(c,w*.5,h*.49,bust?'空':'+2',w*.64,'#fff2c2')
    },{roll:.03})
  }
  for(let j=0;j<f.plates&&!f.bust;j++){
    const q=circle(j,Math.max(3,f.plates),2.64,1.81,Math.PI*.5-.66)
    v.prop('l/porcelain',q.x,1.27,q.z,1.38)
    v.prop(['l/koiDinner','l/roast','l/baoTray','l/shrimp','l/jiaozi'][j%5],q.x,1.29,q.z,1.18,j)
  }
  for(let i=0;i<f.cards;i++)v.prop('fortuneCard',.06*i,1.34+i*.143,.53,.86,.1*i)
  for(let i=0;i<f.protected;i++)v.prop('l/porcelain',.89,1.32+i*.086,-1.12,.72)
  if(!f.closed||f.bust)v.tag(high(at(0,.36),2.38),f.bust?'清桌':'桌上 '+f.plates+' 盘',
    {priority:7,bg:f.bust?ROSE:AMBER,fg:PANEL,size:15})
  for(const a of s.players){
    const pos=v.at(a),vote=f.vote[a.i]
    v.prop('stool',pos.x,0,pos.z,.88,0,a===p?MINT:'#c04b39')
    pos.pose=a.pose||'seat';pos.y=.22
    if(a===p&&f.hold[a.i]>0&&!s.used[a.i]&&!f.closed)v.cues.disc(pos,1.14,{style:'charge',color:AMBER,progress:f.hold[a.i]})
    if(s.used[a.i]&&v.cache.used&&!v.cache.used[a.i])v.cues.impact(pos,1.11,{color:MINT})
    if(vote&&(!people||!a.bot)){
      const x=pos.x*.786,z=pos.z*.772
      if(vote===1)v.prop('fortuneCard',x,1.55,z,.51,.2,'#71b9f6',1.07)
      else v.prop('l/porcelain',x,1.52,z,.86)
      if(insured.includes(a.i))v.prop('guardSigil',pos.x+.77,1.1,pos.z,.56,0,undefined,-.6)
      else if(a===p&&f.requests[a.i])v.cues.disc(pos,1.15,{style:'warn',color:ROSE})
    }
  }
  v.cache.used=s.used.slice()
}
// A wish can be recognised at a glance even with two similar wrappers.
function wish(c,w,h,id){
  box(c,0,0,w,h,28,'#21463e');box(c,9,9,w-18,h-18,23,'#ffedc9')
  const old=[0,null,null,4,8,null,null,null,12,6][id]
  if(old!=null){motif(c,w*.5,h*.5,h*.429,old);return}
  c.save();c.scale(w/100,h/100)
  if(id===1){
    oval(c,50,55,33,28,'#ed773a');oval(c,64,23,17,7,'#327654',-.38)
    dot(c,37,44,6,'#ffc86c')
  }else if(id===2){
    oval(c,50,59,38,18,'#ad5c26');oval(c,50,55,37,18,'#ffd581')
    for(let i=0;i<6;i++)oval(c,25+i*10,40+Math.abs(2.5-i)*3,7,11,'#e59952',i*.22-.55)
    oval(c,50,54,28,12,'#ffedaf')
  }else if(id===5){
    box(c,29,36,42,46,3,'#ae4538');box(c,35,42,30,20,2,'#ffc051')
    poly(c,[[13,37],[50,13],[87,37]],'#334c58');stroke(c,[[20,69],[80,69]],'#56393b',5)
  }else if(id===6){
    dot(c,50,50,34,'#cf4636')
    for(let i=0;i<6;i++){
      const a=i*PI/3
      oval(c,50+19*Math.cos(a),50+19*Math.sin(a),14,8,'#ffce52',a)
    }
    dot(c,50,50,9,'#398681')
  }else{
    dot(c,50,66,23,'#7eaecc');dot(c,50,66,19,'#fff')
    dot(c,50,34,20,'#7eaecc');dot(c,50,34,17,'#fff')
    for(const k of [-1,1])dot(c,50+6*k,33,3,'#303845')
    box(c,29,47,43,8,4,'#dc4942')
  }
  c.restore()
}
export function gifts(v){
  const {s,p,f}=v,partner=giftTarget(s,p),mine=f.offer[p.i]
  giveSpace(v,1.32,.72)
  if(mine<0&&!f.packed[p.i])v.cues.disc(p,SWAP.reach,{color:AMBER,alpha:.85})
  if(v.cache.packed===false&&f.packed[p.i])v.cues.impact(v.at(p),1.15,{color:MINT})
  v.cache.packed=f.packed[p.i]
  for(const a of s.players){
    const i=a.i,q=v.at(a),done=f.packed[i],gift=f.box[i],own=a===p,asked=f.ask[i]>s.time
    const active=!done&&!f.packed[p.i]&&(i===mine||partner===a&&mine<0)
    const x=q.x+.86*Math.cos(q.a),z=q.z+.86*Math.sin(q.a)
    const swap=s.events.findLast(e=>e.type==='swap'&&e.t>=s.t-s.time-1e-6&&s.t-e.t<.43&&(e.who===i||e.n===i))
    if(swap){
      const peer=v.at(swap.who===i?swap.n:swap.who),r=clamp((s.t-swap.t)/.43)
      const rise=Math.sin(r*PI)*(swap.who===i?1.65:.71)
      v.prop('present',mix(peer.x,done?q.x:x,r),mix(.72,done?.035:.63,r)+rise,mix(peer.z,done?q.z-.83:z,r),
        done?.82-.24*r:.82,r*PI,done?'#4cbb9c':'#c65147')
    }else if(done){
      v.prop('present',q.x,.035,q.z-.83,.58,0,'#4cbb9c')
    }
    if(!done){
      q.pose=asked?'raise':'hold'
      if(!swap)v.prop('present',x,.63,z,.82,-q.a+.61,s.part===1&&gift>=0?PALETTE[gift]:i%2?'#c65147':'#c94241')
      if(asked&&f.wish[i]>=0){
        const y=1.025+1.63*q.size
        v.sheet('wish'+i,{x:q.x,y,z:q.z},1.23,1.23,f.wish[i],
          (c,w,h)=>wish(c,w,h,f.wish[i]),{angle:-.82,res:168})
        if(own)q.noPin=true
        if(own)v.layer?.pin(high(q,y+1.01))
      }
      if(gift>=0&&!own&&(active||!asked&&distance(q,v.at(p))<4.59)){
        v.tag(high(q,asked?3.53:2.47),GIFTS[gift],{bg:active?AMBER:PANEL,fg:active?PANEL:LIGHT,priority:active?6:2,size:12})
      }
      if(active){
        v.cues.disc(q,1.12,{style:mine<0?'target':'charge',progress:mine<0?1:(f.until[i]-s.time)/SWAP.offer,color:AMBER})
      }
      if(asked&&f.link[i]>=0){
        const want=v.at(f.link[i])
        if(own||want===v.at(p))v.cues.arrow(q,want,{style:'route',color:MINT,width:own?.26:.2})
        if(own){
          v.cues.disc(want,1.14,{style:'charge',progress:(f.ask[i]-s.time)/SWAP.wish,color:MINT})
        }
      }
    }
    if(f.from[i]&&f.offer[i]>=0&&(own||f.offer[i]===p.i)){
      const peer=v.at(f.offer[i])
      v.cues.arrow(q,peer,{width:.27,y:.36,color:AMBER})
    }
  }
  if(f.hint){
    const [a,b]=f.hint
    v.link(high(v.at(a),.42),high(v.at(b),.42),AMBER,{dash:true,width:.05})
  }
}
export function stalls(v){
  const {s,p,f}=v
  let counts=f.totals||f.counts
  if(!f.totals&&f.counts&&f.changed[p.team]){
    counts=f.counts.slice()
    counts[p.team]=tallyStalls(s)[p.team]
  }
  const flex=f.flex[p.team]===p.i&&!f.changed[p.team]&&f.seat[p.i]>=0
  const mobile=!f.totals&&(f.counts?flex:f.seat[p.i]<0)
  if(mobile&&stallAt(p)<0&&!f.rearm){
    const q=STALLS[nearbyStall(p,counts?f.seat[p.i]:-1)]
    v.cues.arrow(p,q,{style:'route',width:.26,color:MINT})
  }
  for(const [i,q] of STALLS.entries()){
    const here=stallAt(p)===i,own=f.seat[p.i]===i
    const color=PALETTE[i]
    v.prop('stall',q.x,0,q.z-3.26,.93,0,color)
    v.prop(['t/fish','l/baoTray','l/roast'][i],q.x,1.19,q.z-2.87,1.31)
    const focus=here&&mobile,committed=f.seat[p.i]===i
    v.cues.disc(q,STALL.reach,{style:committed?'charge':focus?'target':'range',color:own?MINT:focus?AMBER:color,alpha:own||focus?.98:mobile?.84:.53})
    if(committed&&v.cache.stall!==i)v.cues.impact(q,STALL.reach,{color:MINT})
    if(f.counts&&mobile&&own)v.cues.disc(q,STALL.reach-.18,{style:'charge',color:AMBER,progress:(STALL.close-s.time)/(STALL.close-STALL.show)})
    if(f.totals&&counts[0][i]!==counts[1][i]){
      const team=Number(counts[1][i]>counts[0][i])
      v.prop('wayflag',q.x-1.21,.1,q.z+.91,.76,0,TEAM[team])
    }
    v.tag(high(at(q.x,q.z-3.07),3.91),STALL_NAMES[i]+'  '+f.value[i]+' 分',{edge:true,bg:color,fg:PANEL,priority:6,size:13})
    if(counts)v.tag(high(at(q.x,q.z-1.38),1.62),'朱 '+counts[0][i]+'   青 '+counts[1][i],
      {priority:6,bg:f.totals&&counts[0][i]!==counts[1][i]?TEAM[+(counts[1][i]>counts[0][i])]:PANEL,fg:f.totals&&counts[0][i]!==counts[1][i]?PANEL:LIGHT})
    else if(s.lastStalls&&mobile)v.tag(high(at(q.x,q.z-1.38),1.62),'上轮敌方 '+s.lastStalls[1-p.team][i],{size:11})
    if(own)v.prop('pennant',q.x+.98,.086,q.z+.78,.763,.1,TEAM[p.team])
  }
  v.cache.stall=f.seat[p.i]
  // On reveal, separate the two teams on each mat. Before that only
  // our own row exists, and the moving reserve remains fully controllable.
  for(const a of s.players){
    if(a.hidden)continue
    const q=v.at(a),n=f.seat[a.i],reserve=f.flex[a.team]===a.i
    // Keep the local player at the registered spot until the reveal.
    // Undo and redeployment then start exactly where the player stood.
    if(n>=0&&(f.totals||a!==p&&(!reserve||!f.counts||f.changed[a.team]))){
      const group=s.players.filter(t=>!t.hidden&&t.team===a.team&&f.seat[t.i]===n)
      const target=STALLS[n],j=group.indexOf(a)
      q.size*=a!==p&&group.length>3?.805:1
      q.x=target.x+rowOf(j,group.length,Math.min(1.61,4.08/Math.max(1,group.length-1)))
      q.z=target.z+(f.totals?(a.team?-.59:1.05):group.length>3?(j%2?-.62:1.22):.47)
      q.a=PI/2
      if(f.totals&&f.totals[a.team][n]>f.totals[1-a.team][n])q.pose='cheer'
    }
    if(reserve&&!f.totals&&a!==p)v.tag(high(q,2.66),'机动',{bg:AMBER,fg:PANEL,size:12,priority:4})
  }
  giveSpace(v,1.15,.52)
}
function homecoming(v){
  const {s,t}=v,n=s.players.length,time=3.6-s.left
  const cols=Math.min(v.tall?n===10?4:3:5,n),rows=Math.ceil(n/cols),pass=s.progress>=3
  for(const q of s.players){
    const i=q.i,a=v.at(q),row=Math.floor(i/cols),id=s.lastLights[i]
    const across=Math.min(cols,n-cols*row),x=rowOf(i%cols,across,v.tall?cols>3?3.66:4.37:3.74)
    const z=rowOf(row,rows,v.tall?4.83:5.56)-(v.tall?.52:.58)
    const lit=(pass||id>=0)&&time>.116*i
    const tint=lit?['#ffa769','#ffda73','#f9b569'][Math.max(0,id)]:'#464f6a'
    v.prop('shutter',x-.64,.09,z-.55,v.tall?.679:.803,0,tint)
    if(lit){
      v.glow(x-.57,1.59,z-.47,2.36,AMBER,.34)
      v.prop('ember',x-.64,1.66+.15*Math.sin(3*t+i),z-.38,.72,t)
    }
    a.x=x+(v.tall?.76:.921);a.z=z+(v.tall?.32:.52);a.a=PI/2
    a.size*=v.tall?.946:.963
  }
  if(pass){
    for(const d of [-1,1])for(let j=0;j<6;j++){
      const y=(t*.68+.46*j+d+2)%3.1
      const x=d*(v.tall?6.35:10.43)+.43*Math.sin(j+t)
      v.prop('point',x,1.95+y,-5+j*1.8,.063+.044*Math.sin(t+j),0,'#ffe0a1')
    }
  }
}
export function windows(v){
  const {s,p,f,t}=v
  if(s.phase==='recap')return homecoming(v)
  giveSpace(v,1.27,.82)
  for(const [i,q] of TOWERS.entries()){
    const n=f.light[i],goal=f.quota[i],right=goal!=null&&n===goal,over=goal!=null&&n>goal
    const color=right?MINT:over?ROSE:AMBER,spot=at(q.x,q.z-2.28)
    const lamp=n>0?(right?'#ffcd69':'#d78328'):'#000000'
    v.prop('lampTower',spot.x,0,spot.z,.995,0,lamp)
    v.prop('towerLight',spot.x,0,spot.z,.995,0,lamp)
    const here=towerAt(p)===i,previous=v.cache.light?.[i]
    v.cues.disc(q,STREET.reach,{style:over?'warn':right?'charge':here?'target':'range',color,alpha:here||over?.93:.66})
    if(previous!=null&&previous!==n){
      const gaining=n>previous
      v.cues.impact(q,STREET.reach,{color:gaining?color:LIGHT,alpha:here||right?1:.53})
    }
    if(!f.lock&&i===f.sent[p.i].at(-1)){
      v.cues.disc(q,1.14,{style:'charge',color:LIGHT,progress:clamp((STREET.lock-s.time)/2)})
    }
    if(goal!=null)for(let k=0;k<goal;k++){
      const a=(k-(goal-1)*.5)*Math.min(.46,2.46/goal)
      v.pad(at(q.x+2.24*Math.sin(a),q.z+2.24*Math.cos(a)),.133,k<n?color:'#d6dae7',{fill:k<n?1:.15,thick:.13,alpha:.96,rect:k>=n})
    }
    v.tag(high(spot,5.98),STREETS[i]+'  '+n+' / '+(goal??'？'),{edge:true,priority:6,bg:color,fg:PANEL,size:14})
    for(let j=0;j<n;j++){
      const dx=rowOf(j%5,Math.min(n,5),.47)
      v.prop('ember',q.x+dx,1.38+Math.floor(j/5)*.64+.07*Math.cos(3*t+j),q.z-1.45,.63,.81*j)
    }
  }
  v.cache.light=f.light.slice()
  const sent=f.sent[p.i],previous=v.cache.sent
  if(previous&&(previous.length!==sent.length||sent.some((j,i)=>previous[i]!==j))){
    // A lock may refund the first of two deposits. A quick undo and
    // rethrow may also switch towers without changing the hand count.
    v.cache.transfer=[]
    for(const [j,tower] of TOWERS.entries()){
      const delta=sent.filter(k=>k===j).length-previous.filter(k=>k===j).length
      if(delta)v.cache.transfer.push({gain:delta>0,tower,until:s.time+.31})
    }
  }
  v.cache.sent=sent.slice()
  for(const {gain,tower,until} of v.cache.transfer||[]){
    if(until>s.time)v.cues.arrow(gain?p:tower,gain?tower:p,{color:gain?AMBER:LIGHT,y:.58,width:.29,alpha:(until-s.time)/.31})
  }
  for(const a of s.players){
    const q=v.at(a),n=2-f.sent[a.i].length
    for(let j=0;j<n;j++){
      const x=q.x+(j?-.73:.73)
      v.prop('ember',x,1.56+.09*Math.sin(t*4+j),q.z,.67,t)
      if(a===p)v.glow(x,1.64,q.z,1.05,AMBER,.35)
    }
    if(n)q.pose='hold'
  }
  // Leave a row of lit windows for each completed street. On the final
  // close-up every giver stands next to their own pane of light.
  for(const [i,pass] of s.history.entries()){
    const x=(i-2)*3.92
    v.prop('shutter',x,.041,5.83,.68,0,pass?'#ffcf73':'#48465b')
    if(pass)v.glow(x,.98,5.58,1.86,AMBER,.27)
  }
}
