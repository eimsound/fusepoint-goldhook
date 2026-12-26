import {soloPlayer} from './games/solo.js'
import {POLL,insuredSeats} from './games/harvest.js'
// Only the viewer's own snapshot belongs here. The short line is for the
// visible score strip. The longer description is for assistive technology.
import {CARDS} from './cards.js'
import {ahead,clamp,count,distance,near,seconds} from './rules.js'
import {correctFrames} from './games/album.js'
import {VENTS,fanPlace,HOOP} from './games/kite.js'
import {BOOTH,QUESTIONS,choiceOf} from './games/minds.js'
import {SKITS,answerAt} from './games/mime.js'
import {nominate} from './games/thread.js'
import {carryTarget,nextWaypoint} from './games/carry.js'
import {lionHead,strength,reachLedge,tolerance} from './games/lion.js'
import {waveTime,crest,landingX,RIVER} from './games/boat.js'
import {ARCHES,canPack,canPush} from './games/snowball.js'
import {cellOf,flagPit,flagReach} from './games/fog.js'
import {closestLetter,canSwap,hintedLetter} from './games/couplet.js'
import {balanced,bagAt,onPan,panAt} from './games/weigh.js'
import {PAPER_MIN} from './games/shadow.js'
import {PUPPETS} from './stencil.js'
import {aimTile,sideAt,PRINT} from './games/print.js'
import {carrying,station,plateReady,MEALS,relayTarget,atCounter,orderFor,KITCHEN,waitingForCook,warmFree} from './games/kitchen.js'
import {ladderAt,RAIN,canDry,drainAt} from './games/leaks.js'
import {trackFor,forkAt,TOWNS,departure,approaching,routeJob,RAIL} from './games/tracks.js'
import {bank,reach,LID,nextCatch,manualCatch} from './games/lids.js'
import {upstream,ownPost,blocked,canPull} from './games/lamps.js'
import {INK,mayPaint,mayWash,guardable,petalAt} from './games/ink.js'
import {eligible} from './games/volley.js'
import {eligibleBrush,aimLeft,needsMarker} from './games/curling.js'
import {PLANK,selected,buildable,saboteur,loadBearing} from './games/bridge.js'
import {canBite} from './games/dragon.js'
import {caller,middle,LOTS,SEAL_AT} from './games/auction.js'
import {GIFTS,giftTarget,SWAP} from './games/gifts.js'
import {stallAt,STALL,STALLS,STALL_NAMES,forecast,nearbyStall} from './games/stalls.js'
import {towerAt,STREET,STREETS} from './games/windows.js'

export const TEAM_NAMES=['朱雀','青鸟']
const label=(s,i)=>s.players[i]?.name||'队友'
const ratio=(v,n)=>v+'/'+n
export function previous(s){
  if(!s.reveal)return ''
  const r=s.reveal
  if(s.mode==='minds'){
    const labels=QUESTIONS[r.q]
    return r.counts.map((v,i)=>labels[i+1]+' '+v).join(' · ')
  }
  if(s.mode==='mime')return '「'+r.name+'」 · '+r.n+' 人猜对'
  if(s.mode==='weigh')return '重袋 '+(r.heavy+1)+' 号 · '+(r.tie?'平票':r.answer===r.heavy?'猜中':r.answer<0?'无人投票':'选了 '+(r.answer+1)+' 号')
  if(s.mode==='bridge')return r.passed.every(Boolean)?'两队过河':r.passed.some(Boolean)?TEAM_NAMES[r.passed.indexOf(true)]+'过河':'两队未过河'
  return ''
}
const goalOf=(word,n,limit)=>n>=limit?word+' '+n+' ✓':word+' '+ratio(n,limit)

export function actionState(s,p){
  const id=s.mode,meta=CARDS[id],f=s.field,i=p.i,n=s.players.length,team=p.team
  const left=Math.max(0,s.span-s.time)
  const d={role:team!=null?TEAM_NAMES[team]+'队':meta.kind+'协作',j:meta.j,k:meta.k,ready:0,tip:'',bar:null,
    line:'',goal:meta.type==='all'?ratio(s.progress,s.goal):'',clock:s.parts>1?left:s.left,move:true}
  switch(id){
    case 'album':{
      const a=f.owners.indexOf(i),low=f.crouch[i],ok=a>=0&&f.frames[a].low===low
      d.goal=goalOf('留片',s.progress,3)
      d.line=goalOf('就位',correctFrames(f),f.need)
      d.j=low?'站起':'蹲下';d.ready=a>=0&&!ok?1:0;d.muteK=!f.owners.includes(-1)
      const pose=a>=0?(f.frames[a].low?'蹲下':'站起'):''
      d.tip=ok?left<=3?'稳住姿势':'姿势正确':a<0?'找一个空框':'换姿势 · '+pose
      if(f.lead===i){
        d.role='领拍人';d.k='集合';d.muteK=!ok;d.bar=f.ready
        d.tip=a<0?'你先入框摆姿势，大家再跟上':ok?'稳住或按集合，叫大家入场':'按'+pose+'，给大家做示范'
      }else if(ok&&f.frames[a].slide&&s.time>7.8&&s.time<10.1)d.tip='跟着箭头往外挪'
      break
    }
    case 'minds':{
      const cell=choiceOf(p),name=QUESTIONS[f.q][f.mine+1],here=QUESTIONS[f.q][cell+1]
      d.goal=goalOf('默契',s.progress,4);d.line=QUESTIONS[f.q][0]
      if(!f.counts){
        d.clock=Math.max(0,BOOTH.reveal-s.time)
        d.tip=f.mine>=0?'已锁定「'+name+'」 · 等亮票':cell>=0?'在「'+here+'」 · 按锁定':'进格选一项 · 需要 '+f.need+' 人一致'
      }else if(f.changed)d.tip='已选「'+name+'」 · 等揭晓'
      else if(f.mine<0){
        d.k='补票';d.tip=cell<0?'还没选 · 入格按补票':'按补票选「'+here+'」'
      }else if(cell>=0&&cell!==f.mine)d.tip='从「'+name+'」改选「'+here+'」'
      else d.tip='已选「'+name+'」 · '+(f.lead===i?'跟多数，平票从左选':'还可改一次')
      d.muteJ=!!f.counts||f.mine>=0||cell<0;d.muteK=!f.counts||f.changed||cell<0||cell===f.mine
      if(!f.counts&&f.mine>=0)d.j='已锁定'
      if(f.counts&&f.changed)d.k='已改选'
      d.ready=!d.muteJ?1:!d.muteK?2:0
      d.move=f.counts?!f.changed:f.mine<0
      break
    }
    case 'mime':{
      const acting=i===f.actor
      d.role=acting?'演员':'观众';d.goal=goalOf('星星',s.progress,3)
      d.line=acting?'「'+SKITS[f.q][f.options[f.task]][0]+'」'+(f.answered?' · 作答 '+ratio(f.answered,f.jury):''):'猜对 ≥ '+f.need+' 票'
      if(!acting){
        d.j='确认';d.k='撤回';d.muteJ=answerAt(p)<0||answerAt(p)===f.vote;d.muteK=f.vote<0
        d.ready=!d.muteJ&&f.vote!==answerAt(p)?1:0
      }
      if(!acting&&f.jury===1)d.role='主猜'
      if(acting){
        const [,mark,move]=SKITS[f.q][f.options[f.task]]
        d.ready=move==='bow'||move==='both'&&p.pose==='raise'?2:1
        const cue=['左边凳旁','中间空地','右边桌旁'][mark]+' · '+({up:'举手',bow:'弯腰',both:'轮流举手、弯腰',sweep:'举手来回走'})[move]
        d.tip=f.answered?'已有 '+f.answered+' 人作答 · '+cue:cue
      }else{
        const slot=answerAt(p)
        d.tip=f.vote>=0?'已投「'+SKITS[f.q][f.options[f.vote]][0]+'」':slot>=0?'按确认猜「'+SKITS[f.q][f.options[slot]][0]+'」':
          f.jury===1?'这一票你来猜 · 走到答案区确认':'独立作答，猜中需 '+f.need+' 票'
      }
      break
    }
    case 'thread':{
      const chosen=f.chosen[i],partner=f.offers[i],target=nominate(s,p)
      d.goal='结对 '+ratio(s.progress,s.goal)
      if(partner>=0)d.line=f.yes[i]?'已同意':'与'+label(s,partner)+'配对？'
      d.tip=partner>=0?f.yes[i]?'等待对方确认':'按接受，两人都同意才展开':chosen>=0?'已选 '+label(s,chosen)+' · 再选一人':target?'正对 '+target.name:'面向要牵线的人'
      if(f.host===i)d.role='红娘'
      if(partner<0){
        d.k='换人'
        d.tip=chosen>=0?'按配对牵线，长按换人撤回':
          target?'对准 '+target.name+' · 选两人牵线':'转向半幅图或按换人'
      }
      d.muteJ=partner>=0||!target;d.muteK=partner>=0&&f.yes[i]
      d.ready=partner>=0&&!f.yes[i]?2:!d.muteJ?1:0;d.j=chosen>=0?'配对':'选人'
      if(f.wrong&&[f.wrong.a,f.wrong.b].includes(i)){d.line='拼缝不合';d.warn=true;d.tip='拼缝不合，重新牵线'}
      break
    }
    case 'seats':{
      const seat=f.order.indexOf(i),req=f.request[i]
      d.move=false;d.role='第 '+(seat+1)+' 席';d.goal='排好 '+ratio(s.progress,3)
      if(f.sorted&&!f.switched)d.line='待调菜'
      if(f.chef?.includes(i)){d.line='换菜序';d.warn=true}
      const ask=f.request.findIndex(q=>q?.to===i)
      if(ask>=0)d.ready=f.order[(seat+n-1)%n]===ask?1:2
      d.tip=f.chef?.includes(i)?'大厨要换你的菜序了':req?'等待 '+label(s,req.to)+' 回应':ask>=0?label(s,ask)+' 想换座':f.hint?.includes(i)?'和亮圈的邻座互换':'邻座相向请求才会交换'
      if(i===f.host&&!req&&!f.chef?.includes(i)){
        const target=f.number[i]
        d.tip='你在第 '+(seat+1)+' 席 · 菜序 '+target
      }
      if(f.hint?.includes(i)&&!req&&ask<0){
        d.ready=f.hint[0]===i?2:1
        d.tip='亮圈这两位互换 · 按'+(d.ready===1?'前一席':'后一席')
      }
      if(f.sorted&&!f.switched&&!req)d.tip='菜序已排好，留意大厨调菜'
      if(req)d.bar=(req.until-s.time)/2
      break
    }
    case 'carry':{
      const q=f.tables[p.pair],next=nextWaypoint(q)
      d.role=(n>2?p.pair+1+' 组 · ':'')+(p.side?'后端':'前端');d.goal='过门 '+ratio(q.gates,3)
      d.line=q.served?'已上席':'汤碗 '+q.soups+' · 需 2'
      d.tip=q.served?'等其他搭档送到':q.press>0?'顶到墙了，退半步':q.tea>0?'停稳两秒补一碗':
        q.gates===3?q.soups<2?'到席位停两秒，补好再上席':'把桌子抬到席位':next===4?'按住支点，让搭档把桌转横':
        next===5?carryTarget(q)[0]===q.x?'先上下对准门，再向右抬':'向右抬过最后一道门':
        next===2?'横挪对准第二门':next===3?'先往上走到转角':q.follow?'你来领路，搭档会跟着走':'同向平移，反向转桌'
      d.bar=q.press||q.tea/2||null;d.warn=q.press>0
      d.j='慢挪';d.k='支点';d.ready=!q.served&&next===4&&!q.press?2:0
      break
    }
    case 'lion':{
      const q=f.lions[p.pair],head=lionHead(q,p)
      d.role=(n>2?p.pair+1+' 组 · ':'')+(head?'狮头':'狮尾');d.goal='木桩 '+ratio(q.pole+1,8)
      d.j=head?'报点':'蓄力';d.k=head?'收回':'卸力'
      d.move=head&&q.state==='ready'&&!q.marked
      d.ready=q.state==='ready'&&(head?!q.marked:q.marked&&!q.cancel)?1:0
      if(q.state==='turn')d.line='换位'
      if(q.state==='fall'){d.line='失足';d.warn=true}
      d.muteJ=head?q.marked:!q.marked||q.cancel
      d.muteK=head?!q.marked:!q.charge
      d.tip=head?q.marked?'落点已报，等狮尾起跳':'左右选桩，点头告诉狮尾':q.marked?'按住蓄力，进入绿区松手':'等待狮头报点'
      if(!head&&q.state==='ready'&&q.marked){
        if(q.cancel){d.j='松开';d.tip='已卸力，松开再蓄力'}
        else if(Math.abs(q.charge-strength(q))<=tolerance(q)){d.j='松手跳';d.tip='现在松手起跳'}
        else if(q.charge>strength(q))d.tip='过了绿区，继续按住等回摆'
      }
      if(q.state==='edge'){
        d.muteJ=true;d.muteK=!head;d.tip=head?'一秒内咬住桩沿':'等狮头咬住桩沿'
        if(head)d.k='咬住'
        d.ready=head?2:0;d.warn=true
      }
      if(q.state==='caught'){
        d.muteJ=head;d.muteK=true
        if(!head)d.j='翻上'
        d.ready=head?0:1;d.tip=head?'抓紧，等搭档翻上':'接住搭档，翻上来'
      }
      if(['air','turn','fall'].includes(q.state))d.muteK=d.muteJ=true
      if(q.state==='air')d.tip='飞向第 '+(q.to+1)+' 根桩'
      if(reachLedge(q)&&head){d.tip='快到桩沿了，提前咬住';d.muteK=false;d.k='咬住';d.ready=2;d.warn=true}
      if(q.state==='air'&&q.grip){
        d.tip=q.lift?'已抓稳':head?'抓紧，等搭档翻上':'接住搭档，翻上来'
        if(!head){d.j=q.lift?'已抓稳':'翻上';d.muteJ=!!q.lift;d.ready=q.lift?0:1}
      }
      if(q.state==='fall')d.tip='回到上一个落点再跳'
      if(q.state==='turn')d.tip='半程换位'
      if(q.state==='finish')d.tip='摘到生菜了'
      break
    }
    case 'kite':{
      const pilot=p.i===f.pilot
      d.goal=goalOf('穿环',s.progress,6)
      d.role=pilot?'牵线人':'送风手'
      if(pilot){
        d.muteJ=f.line<=1.3;d.muteK=f.line>=4.1
        const target=f.rings.find(q=>!q.hit)
        if(target&&!f.caught){
          const gap=f.line+f.wind*3.8-target.h
          d.ready=gap>HOOP.pass&&!d.muteJ?1:gap< -HOOP.pass&&!d.muteK?2:0
        }
      }
      if(!pilot){
        const vent=near(VENTS,p,HOOP.wind)
        d.j='扇风';d.k='挡风'
        d.muteJ=ahead(p,fanPlace(f))<=(f.caught?.25:0)||!f.caught&&(!vent||f.rings[0].hit)
        d.muteK=!vent
        d.ready=f.rings[1].hit?0:f.caught?!d.muteJ?1:0:f.rings[0].hit?vent&&!f.screen?2:0:!d.muteJ?1:0
      }
      d.tip=f.rings[1].hit?'两圈已过，准备交棒':f.caught?pilot?'挂住了，等队友扇风':'面向风筝按住扇风':pilot?'左右移动 · 收线降，放线升':'到风口面向风筝，再按住扇风'
      if(pilot&&!f.caught&&!f.rings[0].hit&&f.wind>.4){
        const h=f.line+f.wind*3.8-f.rings[0].h
        d.tip=h>HOOP.pass?'风够了，收线降一点':h< -HOOP.pass?'放线升到高圈':'高度正好，左右对准'
      }
      if(!pilot&&f.rings[0].hit&&!f.rings[1].hit&&!f.caught)d.tip=f.screen?'挡风屏已立好':'到风口竖起挡风屏'
      d.bar=pilot?(f.line-1.3)/2.8:f.rings[0].hit?f.screen/4:f.wind
      break
    }
    case 'boat':{
      const j=f.next,a=waveTime(j)-s.time,hit=j%2&&a<=3.5&&a>0
      d.goal=goalOf('过门',s.progress,6)
      if(s.time<f.bankUntil){d.line='撞岸';d.warn=true}
      if(j>=8){d.tip='收桨，准备靠岸';d.muteJ=d.muteK=true;break}
      const drift=f.course[j]-landingX(f),inLine=Math.abs(drift)<RIVER.gate*.62,side=drift<0?'右':'左'
      const ready=Math.sign(drift)*p.x< -RIVER.oar,braking=f.crouch[i]>0
      d.muteJ=Math.abs(p.x)<=RIVER.oar||braking
      if(hit){
        const here=crest(j)*p.x>RIVER.cover
        d.tip=f.protect?'已压住 · 保持到浪过':here?'按住压船，等浪过':'去'+(crest(j)<0?'左':'右')+'舷压船'
        d.ready=!f.protect&&here?2:0;d.warn=!f.protect
      }else{
        d.tip=s.time<f.bankUntil?'撞岸了，去另一舷划桨':inLine?'方向正好，收桨稳船':!ready?'到'+side+'舷划桨':
          braking?'松开压船，再划'+side+'桨':'划'+side+'桨，船往'+(drift<0?'左':'右')+'走'
        d.ready=s.time>=f.bankUntil&&!inLine&&ready&&!d.muteJ?1:0
      }
      break
    }
    case 'snowball':{
      const b=f.ball,g=ARCHES[f.gate]
      d.goal='过门 '+ratio(f.gate,ARCHES.length)
      const cut=b.size>(g?.max||5)
      d.j=canPack(f,p)?'贴雪':'推球'
      d.muteJ=!canPush(p,b)
      d.muteK=!canPush(p,b)||f.lock>0||b.size<=1
      d.ready=canPush(p,b)?cut?d.muteK?0:2:1:0;d.bar=f.lock?1-f.lock:null
      d.tip=cut?'靠近球，削掉多余的雪':f.caught>=0?'调整方向，对准门中间':!g&&b.size<5?'重复滚过雪带补雪':'从球后推，站到球前能刹车'
      if(distance(p,b)>4.6)d.tip='跟着箭头找雪球，靠近再推'
      else if(canPack(f,p)&&!d.muteJ&&!f.lock)d.tip='按一下贴雪，按住继续推'
      else if(f.carrying[i]&&!cut&&g)d.tip='已到门限，带着雪块先过门'
      break
    }
    case 'fog':{
      const guide=f.guide===i
      d.role=guide?'领路人':'探路人';d.goal='通过 '+ratio(s.progress,2)
      d.line=goalOf('抵达',count(f.arrived,Boolean),f.need)
      if(!guide){d.j='标坑';d.k='集合';d.ready=flagPit(s,p)?1:0;d.muteJ=!d.ready}
      else{const n=cellOf(p);d.muteJ=f.tiles[n]===1||f.danger.includes(n);d.muteK=!f.flags.length}
      d.tip=guide?d.muteJ?'挪到能走的路上再插旗':f.flags.length?'在拐角接着插旗，引导绕坑':'先在拐角插一面路旗':
        f.arrived[i]?'已抵达，按集合给队友带路':p.pose==='dizzy'?'踩坑了，退到已探路旗':'跟旗走，看到坑先标出来'
      if(guide&&!flagReach(s,cellOf(p))){d.muteJ=true;d.tip='太远了，插在队友能看见的区域'}
      if(f.lastCall!=null){d.tip='人数已够，准备换图';d.clock=Math.max(0,Math.min(left,f.lastCall-s.time))}
      break
    }
    case 'couplet':{
      const read=f.readers[i],hand=f.hands[i]
      d.role=read?'读稿人':'送字人';d.goal='贴好 '+ratio(s.progress,2)
      d.line='落字 '+ratio(count(f.filled,Boolean),f.filled.length)
      const slot=closestLetter(s,p,true),rack=closestLetter(s,p,false)
      const complete=f.hints.every((e,j)=>e||f.filled[j])
      if(read){
        d.j='提示';d.k='擦除'
        d.ready=slot&&!f.hints[slot.i]?1:0
        d.muteJ=!slot;d.muteK=!slot||!f.hints[slot.i]
        d.tip=complete?'空格都提示好了，等队友贴字':slot?'第 '+(slot.i+1)+' 格「'+f.draft[slot.i]+'」'+(f.hints[slot.i]?'已提示':' · 亮字给队友'):'走到空格，亮出所需的字'
      }else if(hand<0){
        d.j='捡字';d.muteJ=!rack;d.muteK=true
        d.ready=rack&&f.hints.includes(f.tiles[rack.i])?1:0
        d.tip=f.hints.some(Boolean)?'拿和上方亮字相同的字牌':'等读稿人提示，拿相同的字'
      }else{
        const match=hintedLetter(f,p),aligned=slot&&match?.i===slot.i
        const glyph='「'+f.tiles[hand]+'」'
        d.j=rack?canSwap(f,i,rack)?'换字':'放回':slot&&!aligned?'试贴':'贴字'
        d.muteJ=!slot&&!rack;d.muteK=false
        if(match){
          const where='第 '+(match.i+1)+' 格'
          d.tip=aligned?'对准了 · 贴上'+glyph:glyph+'在'+where+' · 跟箭头走'
          d.ready=aligned?1:0
        }else if(complete){
          d.tip='没有'+glyph+' · 去字架换一个'
        }else if(f.ask[i]>s.time){
          d.tip='已举字，等读稿人回应'
        }else{
          d.tip=glyph+'还没亮 · 举字问读稿人'
          d.ready=2
        }
        d.warn=f.error?.i===i&&!aligned
      }
      break
    }
    case 'shadow':{
      const myFit=f.fit[i],waiting=count(f.fit,v=>v<PAPER_MIN)
      d.role=PUPPETS[s.part-1];d.goal=goalOf('拼好',s.progress,2)
      d.fit=[[myFit,PAPER_MIN],[f.ratio,.8]]
      d.tip=f.held?'保持一秒':myFit>=PAPER_MIN&&waiting>0&&f.ratio>=.8?'还有 '+waiting+' 片没对齐，保持位置':
        s.time>=19?'绿点对十字，再旋转或翻面':myFit<PAPER_MIN?'个人轮廓先过半，旋转或翻面对准':'全幕重合到八成后保持一秒'
      d.bar=f.held||Math.min(myFit/PAPER_MIN,f.ratio/.8)
      break
    }
    case 'weigh':{
      const hand=f.bags.indexOf(i+2),pan=panAt(p),bag=bagAt(p)
      d.role=f.shop===i?'掌柜':'伙计';d.goal=goalOf('找对',s.progress,2)
      const l=onPan(f,0).length,r=onPan(f,1).length
      d.line=f.voting?'重袋暗投':'称重 '+ratio(f.logs.length,2)
      if(f.voting){
        d.j='投票';d.k='改票'
        const tops=f.leaders||[]
        if(tops.length>1&&f.shop===i)d.line='平票 '+tops.map(j=>j+1).join(' · ')
        d.tip=tops.length>1&&f.shop===i?'掌柜定夺 · '+tops.map(j=>j+1).join(' 或 '):f.vote[i]>=0?'已选 '+(f.vote[i]+1)+' 号 · 走到另一袋可改票':'看天平记录，走到重袋旁投票'
        d.muteJ=f.vote[i]>=0||bag<0;d.muteK=f.vote[i]<0||bag<0||bag===f.vote[i]
        d.ready=!d.muteJ?1:!d.muteK?2:0
        if(f.closeAt!=null)d.clock=Math.min(left,f.closeAt-s.time)
      }else{
        const ready=balanced(f),settling=s.time<f.until
        d.j=hand>=0?pan<0?'放回':pan?'放右盘':'放左盘':pan>=0&&onPan(f,pan).length?'取回':'拿袋'
        d.k=settling?'看结果':!ready?'先配平':f.proposal===i?'已提议':f.proposal>=0?'确认':'称重'
        d.tip=settling?'看记录，哪边更重？':f.proposal===i?'等待另一人确认':hand>=0?'拿着 '+(hand+1)+' 号 · 走到秤盘边放下':
          !f.logs.length&&l===r&&l<2?'首称可每盘放两袋，再确认':f.proposal>=0?'两盘同数，确认称重':
          l!==r?(l<r?'左':'右')+'盘少 '+Math.abs(l-r)+' 袋，先配平':ready?'已配平，可以提议称重':'两盘放同样多的袋子'
        if(s.time>15&&!settling)d.tip=seconds(19-s.time)+' 后开始投票 · '+d.tip
        d.muteK=!ready||f.proposal===i||settling
        d.muteJ=settling||hand<0&&f.bags[bag]!==-1&&!(pan>=0&&onPan(f,pan).length)
        d.ready=!d.muteK?2:!d.muteJ&&(pan>=0||hand<0)?1:0
      }
      break
    }
    case 'print':{
      const cell=aimTile(p),stamp=f.stamps[cell],sent=f.sent[cell]
      d.role=sideAt(s,p)===0?'左画坊':'右画坊';d.goal=goalOf('找到',s.progress,7)
      d.line='本幅 '+ratio(count(f.found,Boolean),3)
      const wait=Math.max(0,(f.retry||0)-s.time)
      d.muteJ=f.found[cell]||f.stain[cell]>s.time;d.muteK=d.muteJ||!stamp||wait>0
      d.ready=d.muteK?0:2
      d.j=sent?'续印':'拓印'
      d.k=wait>0?seconds(wait):stamp?'报错':'等回印'
      d.tip=f.found[cell]?'第 '+(cell+1)+' 格找对了':f.stain[cell]>s.time?'这格相同，墨干前先比别处':
        stamp?'左边是原画，右边是拓印 · 不同才报错':sent?'第 '+(cell+1)+' 格已送到对面，等回印':'移动选格，送拓印让对面回印'
      if(wait>0)d.tip='刚才两格相同 · '+seconds(wait)+'后再报，可拓印别格'
      if(wait>0){d.line='误报';d.warn=true}
      d.bar=wait>0?1-wait/PRINT.review:stamp?(stamp.end-s.time)/PRINT.stamp:sent?(sent-s.time)/PRINT.stamp:null
      break
    }
    case 'kitchen':{
      const dish=carrying(f,i),spot=station(s,p),target=relayTarget(s,p)
      d.goal='上桌 '+ratio(s.progress,s.goal)
      d.line=dish?MEALS[dish.food]+(dish.cold?' · 已凉':''):''
      const order=orderFor(s,p),warm=spot==='warm'&&warmFree(f),needed=waitingForCook(s)
      d.tip=({watch:'等火候满格，熟了就能起锅',pot:dish?'走到锅边下锅':'去锅边取熟菜',door:'送到亮起的出口',
        wait:'靠近出菜口，准备接盘',catch:'接盘后看盘边的章',warm:'保温台有一盘菜',rack:'取料下锅，或接队友的熟菜',
        pass:target?'滑给'+(target.i<0?'保温台':label(s,target.i)):'找队友接盘'})[order]
      d.j=dish?warm?'保温':plateReady(dish)?'上桌':'下锅':spot==='pot'||order==='pot'||order==='watch'?'起锅':spot==='warm'||order==='warm'?'取盘':'取料'
      if(!dish&&atCounter(f,spot))d.j=spot==='pot'?'起锅':spot==='rack'?'取料':'取盘'
      if(order==='watch'&&spot!=='pot')d.tip='先去锅边，火候满格再起锅'
      d.muteK=!dish||!target
      const useful=dish?warm||spot===order:atCounter(f,spot)&&order!=='catch'
      d.ready=order==='pass'&&target?.i>=0?2:useful?1:order==='pass'&&target?2:0
      d.muteJ=!useful
      if(dish?.cold){
        if(!warm)d.j='回锅'
        d.tip='菜凉了，回锅加热更快';d.warn=true
      }else if(dish?.hot!=null){
        d.bar=dish.hot/KITCHEN.hot;d.warn=dish.hot<=2
        d.line=MEALS[dish.food]+' · '+(dish.seal?'已盖章':'待交接')+' '+seconds(dish.hot)
        if(d.warn)d.tip=warm?'放保温台，暂停降温':dish.seal?'趁热上桌，或先放保温台':'传给队友，首次接热菜续两秒'
      }else if(!dish&&needed){
        d.line='第 '+f.table+' 桌 · 待接手'
        if(order==='warm')d.tip='到保温台取压轴菜'
        else if(order==='rack')d.tip='取一盘菜，和队友一起上桌'
        else if(order==='wait')d.tip='队友在送菜，去保温台接手'
      }
      break
    }
    case 'leaks':{
      const b=f.basins[i],q=ladderAt(s,p)
      d.goal='年画 '+s.progress+' · 需 '+s.goal
      if(s.flood>0)d.line='积水 '+ratio(Math.ceil(s.flood),n*4)
      d.bar=s.flood/(4*n);d.warn=d.bar>.75
      d.j=b.held?'放盆':'端盆';d.muteK=b.held||!q;d.muteJ=!b.held&&distance(p,b)>=RAIN.reach
      d.ready=!d.muteK?2:b.held&&!f.preview?1:0
      d.tip=f.preview?'下一场雨会落在虚线圈里，先去站位':f.holes.every(h=>h.fixed)?'屋顶补好了，守到雨停':b.held?b.fill>=5?'端到窗边倒水':f.wind?'风吹偏了，对准水柱放盆':'对准水柱放盆':'到梯子旁按住补瓦两秒'
      const window=drainAt(s,p),dry=canDry(s),toward=f.drain?'右窗':'左窗'
      if(!f.clear||dry){
        const action=dry?'晾画':'通沟',timer=RAIN.backflow-s.time,near=timer<2
        if(window){
          d.k=action;d.ready=2;d.muteK=false
          d.bar=f.pump/(dry?RAIN.dry:RAIN.unclog)
          d.tip=dry?'按住晾画，救回一幅':'按住通沟，排掉积水'
        }else if(dry||near||f.holes.every(h=>h.fixed)){
          d.tip=dry?'到'+toward+'按住晾画':timer<=0?'倒灌了！到'+toward+'通沟':'去'+toward+'通沟 · '+seconds(timer)+'后倒灌'
        }
        if(!dry&&near)d.warn=true
      }
      break
    }
    case 'tracks':{
      const a=trackFor(s,p),here=forkAt(p),main=s.dispatcher===i&&a.boxes.length===2,job=routeJob(a,p,main)
      const q=job?.b||a.boxes.find(b=>!b.done)
      d.role=main?'首岔调度':'第 '+(1+Math.floor(i/2))+' 线';d.goal=goalOf(s.dispatcher==null?'送达':'本线送达',s.progress,s.goal)
      d.muteJ=here<0||a.locks[here]>s.time||(!q&&!a.next)
      const box=here>=0&&approaching(a,here)
      d.k=f.canSend?'发下批':f.cool[i]>0?seconds(f.cool[i]):'刹车'
      d.muteK=here<0||!f.canSend&&(!box||f.cool[i]>0||box.lag>=RAIL.brake-1e-6||a.brakes[here]>s.time)
      if(f.wait){
        d.line='待发车'
        d.tip=main?'移动发车 · 你管首岔，队友管后岔':'移动发车，路线不对再扳岔'
        if(job?.change&&here===job.fork&&!d.muteJ)d.ready=1
      }else if(job){
        const where=['首岔','左岔','右岔'][job.fork],open=here===job.fork
        d.warn=job.change&&job.left<1.4
        if(job.change)d.line=where+' '+seconds(job.left)
        d.tip=job.change?(open?'扳动':'快去')+where+' · '+seconds(job.left):where+'方向对，等箱过岔'
        if(job.change&&open&&!d.muteJ)d.ready=1
      }else if(q){
        const passed=main&&q.route.length===1&&q.route[0]===Math.floor(q.town/2)
        d.tip=passed?'首岔正确 · 队友接手后岔':departure(a,q)===q.town?'路线已定，等送达':q.lap?'错过岔口，准备下一箱':'错过岔口，等返件'
      }else if(a.next){
        if(a.next.length>1)d.line='下批 '+a.next.map(v=>TOWNS[v]).join('、')
        const dest=departure(a,{route:[]})
        const set=main?a.switches[0]===Math.floor(a.next[0]/2):dest===a.next[0]
        d.tip=(set?main?'首箱首岔已就绪':'首箱路线已就绪':main?'预先扳动首岔':'预先扳岔 · 现在通往'+TOWNS[dest])+(f.canSend?'，可提前发车':'')
        if(f.canSend&&here>=0&&set)d.ready=2
      }else d.tip='这条线全部送完了'
      break
    }
    case 'lids':{
      const b=f.balls.find(b=>b.holder===i),first=bank(p)===0
      d.role=first?'锅边':'碗边';d.goal=goalOf('接回',s.progress,s.goal)
      if(reach(s,p)>2)d.line='合盖'
      d.tip=b?'朝接应方向，松开弹出':first?'踩住落点，朝对岸举盖':'对准碗，把汤圆弹进去'
      d.bar=b?(b.until-s.time)/LID.hold:null
      const coming=nextCatch(s,p)
      if(b){d.j='接弹';d.k='松手弹';d.muteJ=true}
      else if(coming){
        const close=distance(coming.to,p)<reach(s,p),left=coming.start+coming.flight-s.time
        if(close)d.ready=1
        const tag=manualCatch(s,coming)?'红汤圆':'汤圆'
        d.line=tag+' '+seconds(left)
        d.tip=!close?'赶到标记内，按住接弹':f.up[i]===2?'保持摊平，接住再瞄准':f.up[i]===1?first?'继续举盖，朝对岸弹':'继续举盖，对准碗':'在落点按住接弹或摊平'
        d.warn=!f.up[i]&&left<.75
        d.bar=1-left/coming.flight
      }else d.tip=first?'等碗边接力':'等对岸弹过来'
      if(!b&&f.balls.every(v=>v.done))d.tip='接回 '+count(f.balls,x=>x.done===1)+' 颗 · 准备下一波'
      break
    }
    case 'lamps':{
      const post=ownPost(s,p),linked=f.up[i]!==-1,armed=f.armed[i]>s.time
      const range=post?distance(p,post):Infinity,pull=linked&&canPull(s,p,post)
      d.goal='灯柱 '+ratio(s.progress,6);d.line=f.closed?'已接通':'接力 '+ratio(count(f.on,Boolean),n)
      d.j=linked?'拢线':armed?'待挂':'挂线'
      d.muteJ=linked&&(!pull||range<.06)
      d.muteK=!linked&&!armed
      d.ready=!linked&&upstream(s,i)||linked&&!d.muteJ?1:0;d.bar=f.held?f.held/2:null
      d.tip=f.closed?'保持站位，灯柱正在点亮':!linked?d.ready?f.tail===-2?'从电源挂出第一根线':'现在挂线，再到自己的脚印':armed?'等上游靠近，松手也能挂上':f.tail===-2?'到电源旁挂第一根线':'走到亮灯旁挂线':
        !post?'上游已解线，等队友或先解开':!pull?blocked(f,p,post)?'隔着墙，绕过墙角再接':'移到自己的亮圈附近':
        range>.06?'松开方向，按住拢线对准位置':!f.on[i]?'你已就位，等上游续线':'已对准，等下一棒'
      d.warn=!!f.held&&!f.closed
      break
    }
  }
  if(meta.type==='pair'&&n>2){
    const tables=id==='carry'?f.tables:f.lions
    const pass=q=>q.served||q.state==='finish'
    if(pass(tables[p.pair])){
      const q=tables[s.watching]
      d.j='观战';d.k='返回';d.muteJ=false;d.move=false;d.ready=0;d.bar=null
      d.role=q?'观战 '+(s.watching+1)+' 组':'已达标'
      d.line='完成 '+ratio(count(tables,pass),tables.length)+' 组'
      if(q)d.goal=id==='carry'?'过门 '+ratio(q.gates,3):'木桩 '+ratio(q.pole+1,8)
      d.tip=q?'再按观战切换组别，返回看自己':'可切到其他组看看进度'
      d.muteK=!q
    }
  }
  if(meta.group===4||meta.group===5)competition(s,p,d)
  // Only the completed round can supply a public reveal. Keep the new
  // prompt intact while privately selected answers are being announced.
  d.reveal=s.part>1&&s.time<1.82&&!d.warn?previous(s):''
  if(p.auto&&!p.bot)d.tip='动一下接回。'+d.tip
  if(d.bar!=null)d.bar=clamp(d.bar)
  return d
}
function competition(s,p,d){
  const i=p.i,f=s.field,t=p.team
  switch(s.mode){
    case 'ink':{
      const {n,j,near}=petalAt(p)
      const q=f.bricks[n],paint=near&&mayPaint(s,p,n,j),cd=f.cool[i]-s.time
      const guard=near&&guardable(s,p,n,j),wash=near&&mayWash(s,p,n,j)
      const mine=count(q.petals,k=>k===i),ours=count(q.petals,k=>s.players[k]?.team===t)
      if(near&&q.owner<0)d.line='本队 '+ours+'/4 · 我 '+mine+'/2'
      d.j=guard?'护瓣':'描瓣';d.k=cd>0?seconds(cd):'水刷'
      d.ready=guard||paint?1:wash?2:0;d.warn=!!guard
      d.muteJ=!paint&&!guard;d.muteK=!wash
      d.tip=guard?'水刷落下前，点护瓣保住颜色':wash?'能刷掉这一瓣，先看清颜色':q.owner>=0?'已盖章，去下一块':
        mine>=2?'这块已描两瓣，留给队友':paint?'按住描瓣，走到下一瓣连画':'走到花瓣旁，描满同色四瓣'
      if(guard)d.bar=(guard.at-s.time)/INK.wash
      break
    }
    case 'volley':{
      const b=f.ball,mine=b?.side===t,repeat=f.last===i
      if(b)d.line=(mine?'我方':'对方')+' '+ratio(f.touches,3)+' · 护檐 '+f.saves[t]
      if(!b&&f.point){
        const reason={repeat:'同人连碰',limit:'触球超次',out:'出界',drop:'落地'}
        d.tip=(f.point.team===t?'对方':'我方')+reason[f.point.reason]+' · '+(f.point.team===t?'我方':'对方')+'得分'
        d.line=TEAM_NAMES[1-f.point.team]+reason[f.point.reason]
        d.muteJ=d.muteK=true
        break
      }
      d.j=mine&&f.touches===2?'送过网':'垫球'
      d.tip=repeat?'不能连碰，让队友接':mine?(f.touches?'垫球后扣杀更快':'按住垫球，跑向落点'):'看落点，准备接球'
      if(eligible(s,p)&&!repeat&&f.touches<3)d.ready=f.touches>0?2:1
      if(mine&&!repeat&&f.touches===2)d.tip='最后一次，垫过网或扣杀'
      d.warn=repeat
      if(repeat){d.line='防连碰';d.muteJ=d.muteK=true}
      if(s.time>=75&&b){d.clock=80-s.time;d.line='加时'}
      break
    }
    case 'curling':{
      const mine=i===f.thrower,wait=t!==f.team
      d.role=TEAM_NAMES[t]+(mine?'推手':wait?'候场':'擦冰手')
      d.line='冰壶 '+ratio(f.shot+1,4)
      if(f.mode==='measure'){
        d.tip=f.tally.some(Boolean)?TEAM_NAMES[f.tally[0]?0:1]+' 得 '+Math.max(...f.tally)+' 分':'这一盘没有得分'
        d.line=f.tally.some(Boolean)?TEAM_NAMES[f.tally[0]?0:1]+' +'+Math.max(...f.tally):'平局'
        d.move=false;d.muteJ=d.muteK=true
      }else if(mine){
        d.move=f.mode==='aim'
        d.muteJ=d.muteK=f.mode!=='aim'
        d.j=f.mode==='aim'?f.charging?'松手推':'蓄力':'已推';d.k='取消'
        d.tip=f.mode==='aim'?f.cancel?'松开主键，重新蓄力':f.charging?'松手出壶，超时按当前力度推出':
          f.markers.some(Boolean)?'参考队友标点，蓄力后松手':'左右瞄准，蓄力后松手 · 未蓄力轻推':'看队友擦冰调整路线'
        if(f.mode==='aim'){d.line+=' · '+aimLeft(s).toFixed(1)+' 秒';d.warn=aimLeft(s)<1}
        d.bar=f.mode==='aim'?f.power:null
      }else if(wait){
        d.j='标点';d.k='撤回';d.muteK=!f.markers[i];d.tip=f.markers[i]?'标点留给下一壶，队友可见':'移动准星，给本队下一壶标点'
      }else if(f.mode==='aim'){
        d.j='标点';d.k='撤回';d.muteK=!f.markers[i]
        d.tip=needsMarker(s,p)?'走到目标处标点，搭档等你指路':f.markers[i]?'已标点，出壶后擦冰':'走到目标处，给推手标点'
        d.line+=' · '+aimLeft(s).toFixed(1)+' 秒'
      }else{
        d.j='擦冰';d.k='侧扫';d.ready=eligibleBrush(f,p)?1:0
        d.tip=f.sweeper===i?'正在擦冰 · 侧扫能拉弯':'到冰壶前面擦冰，侧扫能拉弯'
      }
      break
    }
    case 'bridge':{
      const j=selected(p),attack=f.night&&saboteur(s,p)
      if(!f.begun[t]){
        d.line='起点 '+seconds(PLANK.opening-s.time);d.j='开工';d.ready=1;d.muteK=true;d.tip='上下挑一行，确认先铺两块'
      }else if(!f.night){
        d.line='入夜 '+seconds(PLANK.night-s.time)
        const valid=buildable(f.board[t],j,f.placed[i])
        d.muteJ=!valid||f.placed[i]>=0;d.muteK=!valid||f.placed[i]<0
        d.ready=valid?f.placed[i]>=0?2:1:0
        d.tip=f.placed[i]<0?'从左岸开始，上下左右相连':valid?'可移到这里，不会断开原路':'这轮已铺板，沿亮格移板'
      }else{
        const board=f.board[attack?1-t:t],critical=loadBearing(board,j)
        d.line=attack?'敌桥':'我方桥'
        d.j=attack?'拆桥':'加固';d.k='改选';d.muteJ=f.vote[i]>=0||!board[j];d.muteK=f.vote[i]<0||!board[j]||f.vote[i]===j
        d.ready=!d.muteJ?1:!d.muteK?2:0
        const vote=f.vote[i]
        d.tip=vote<0?critical?(attack?'这块一拆，桥就断了':'守住这块，避免断桥'):'移动选格，倒计时结束揭晓':
          '已选'+['上','中','下'][Math.floor(vote/5)]+'排第 '+(vote%5+1)+' 列，可改选'
      }
      break
    }
    case 'dragon':{
      const lead=f.chains[t][0]===i,tail=f.chains[t].at(-1)===i,safe=s.time<f.safe
      const role=lead?'龙头':tail?'龙尾':'龙身'
      d.role=TEAM_NAMES[t]+role
      const result=f.last==null?'':f.last==='clock'?'换位 · ':f.last==='both'?'双方得分 · ':TEAM_NAMES[f.last]+'得分 · '
      d.line=safe?result+'护旗 '+seconds(f.safe-s.time):'换向 '+seconds(f.rotate-s.time)+(s.left<=15?' · 双旗':'')
      if(lead){
        d.muteJ=safe||f.miss[i]>s.time;d.muteK=s.time<f.turn[i]||f.miss[i]>s.time
        d.ready=canBite(s,p)?1:0;d.k=s.time<f.turn[i]?seconds(f.turn[i]-s.time):'急转'
        d.tip=f.miss[i]>s.time?'扑空了':d.ready?'可以咬旗了':'面朝尾旗，绕开挡路的龙身'
      }else{
        d.j=tail?'缩旗':'收紧';d.k='放长'
        d.tip=tail?'按住缩旗自保，放长可以绕开对手':'收紧彩带挡住敌方龙头'
      }
      if(safe)d.tip='你是'+role+' · '+(lead?'护旗结束后咬对面尾旗':tail?'缩旗躲开对面龙头':'替龙尾挡住对手')
      break
    }
    case 'auction':{
      d.move=false
      const sealed=f.sealed,bet=middle(s,t),price=f.bids[i],lead=caller(s,t)
      d.clock=sealed?s.span-s.time:Math.max(0,SEAL_AT-s.time)
      d.line=sealed?'朱 '+sealed[0]+' 文 · 青 '+sealed[1]+' 文':'队价 '+bet.value+' 文'
      if(sealed&&f.winner<0)d.line+=s.part===s.parts?' · 平分':' · 顺延'
      const offer=bet.seats.map(j=>f.bids[j])
      d.tip=sealed?f.winner<0?(s.part===5?'同价 · 平分这件':'同价 · 下件加 '+f.value+' 分'):TEAM_NAMES[f.winner]+'拿到 '+LOTS[s.lots[s.part-1]]+' +'+f.value:
        lead?'队友跟价 · 点数字或长按调价':(offer.length===2?'中间 '+offer.join(' 和 ')+' 取平均':'取中间一票')+' · 倒计时封价'
      d.muteJ=!!sealed||price>=s.bank[t];d.muteK=!!sealed||price<=0
      break
    }
    case 'harvest':{
      const solo=soloPlayer(s),mine=f.vote[i],safe=f.requests[i],waiting=safe&&!insuredSeats(s).includes(i)
      const people=s.players.filter(q=>!q.bot)
      const voters=people.length?people:s.players
      d.move=false;d.goal=goalOf('入柜',s.progress,s.goal)
      d.line=f.closed?(f.bust?'保住 ':'入柜 +')+f.saved+' 盘':
        '清桌 1/'+f.cards+(solo?'':' · 翻 '+count(voters,q=>f.vote[q.i]===1)+' 收 '+count(voters,q=>f.vote[q.i]===-1))
      d.clock=f.closed?Math.max(0,f.leave-s.time):Math.max(0,(f.poll+1)*POLL.seconds-s.time)
      d.ready=mine===1?1:mine===-1?2:0
      if(!s.used[i]&&f.hold[i]>0&&!f.closed)d.bar=f.hold[i]
      d.muteJ=d.muteK=f.closed
      d.tip=f.closed?'已保盘共 '+s.insured+' 盘':waiting?'本轮盘数不足，保盘机会留到下轮':safe?mine===1?'保一盘，余下继续翻':'已申请保盘，仍可选继续':
        s.used[i]?'已保过盘 · 还差 '+Math.max(0,s.goal-s.progress)+' 盘':'长按收菜保一盘，再选是否继续'
      if(waiting&&!f.closed){d.k='只收菜';d.warn=true}
      if(s.progress>=s.goal&&!f.closed&&!safe)d.tip='目标达成，能再攒几盘？'
      break
    }
    case 'gifts':{
      const j=f.offer[i],a=giftTarget(s,p),wish=f.ask[i]>s.time
      d.goal='圆愿 '+ratio(s.progress,2);d.line='手持 '+GIFTS[f.box[i]]+' → '+GIFTS[f.wish[i]]
      if(f.packed[i]){
        d.j='建议';d.k='已收到';d.muteK=true
        d.line='已打包 '+ratio(count(f.packed,Boolean),s.players.length)
        d.tip=f.hint?'亮线两人可以互换':'走到需要帮忙的两人之间'
      }else if(j>=0){
        d.j=f.from[i]?'等待':'接受';d.k=f.from[i]?'撤回':'拒绝'
        d.muteJ=f.from[i]
        d.line=(f.from[i]?'待回应 · ':'换入 ')+GIFTS[f.box[j]]+' · '+seconds(f.until[i]-s.time)
        d.tip=(f.from[i]?'等 ':'')+label(s,j)+(f.from[i]?' 回应':' 拿'+GIFTS[f.box[j]]+'来换')+' · '+seconds(f.until[i]-s.time)
        d.ready=f.from[i]?0:1;d.bar=(f.until[i]-s.time)/SWAP.offer
      }else{
        const feedback=f.reply[i]
        if(feedback?.until>s.time){d.line=feedback.text;d.warn=true}
        d.tip=feedback?.until>s.time?feedback.text:a?'和 '+a.name+' 交换':wish?'顺着绿线找 '+GIFTS[f.wish[i]]:'举起心愿，跟线找礼物'
        d.ready=a?1:wish?0:2;d.muteJ=!a
      }
      break
    }
    case 'stalls':{
      const flex=f.flex[t]===i,j=stallAt(p),signed=f.seat[i]>=0
      d.role=TEAM_NAMES[t]+(flex?'机动':'队员')
      const change=f.counts&&flex&&!f.changed[t]&&signed&&!f.totals
      const canSwap=change&&j>=0&&j!==f.seat[i]
      d.clock=f.totals?s.span-s.time:Math.max(0,(f.counts?STALL.close:STALL.show)-s.time)
      d.line=f.totals?'朱 +'+f.paid[0]+' · 青 +'+f.paid[1]:f.counts?change?'可改派':f.changed[t]?'已改派':'结算中':signed?'已报到':''
      if(f.totals)d.tip=signed?'守在'+STALL_NAMES[f.seat[i]]+' · 本轮已结算':'未报到，下轮按住报到再走'
      else if(canSwap){
        const result=forecast(f,p,j)
        d.line='预计 朱 '+result[0]+' · 青 '+result[1]
        d.tip='改到'+STALL_NAMES[j]+'预计 '+result[t]+' 比 '+result[1-t]
      }else if(f.counts)d.tip=change?'到另一摊，可暗改一次':!signed?'本轮未报到，下轮记得确认':f.changed[t]?'已暗改，等待揭晓':'人数多的队拿走摊分'
      else d.tip=signed?'已选'+STALL_NAMES[f.seat[i]]+'，可撤回':j>=0?'报到 '+STALL_NAMES[j]+' · '+f.value[j]+' 分':'按住报到，走进摊位'
      if(!f.counts&&f.rearm)d.tip='已撤回，松开报到再选'
      else if(j<0&&(!f.counts&&!signed||change)){
        const dest=nearbyStall(p,change?f.seat[i]:-1),q=STALLS[dest]
        const dx=q.x-p.x,dz=q.z-p.z
        const dir=(Math.abs(dx)<.85?'':dx<0?'左':'右')+(Math.abs(dz)<.85?'':dz<0?'上':'下')
        d.tip='往'+dir+'到'+STALL_NAMES[dest]+(change?'，进圈改派':'，按住报到')
      }
      d.k=f.counts?'改派':'撤回'
      d.move=!!change||!f.counts&&!signed
      d.ready=canSwap?2:!f.counts&&!f.rearm&&!signed&&j>=0?1:0
      d.muteJ=!!f.counts||signed||!!f.rearm;d.muteK=f.counts?!canSwap:!signed
      break
    }
    case 'windows':{
      const sent=f.sent[i],j=towerAt(p),left=2-sent.length
      const need=f.quota.findIndex((v,k)=>v!=null&&v>f.light[k])
      const extra=f.quota.findIndex((v,k)=>v!=null&&v<f.light[k])
      d.goal=goalOf('亮街',s.progress,3)
      d.line=f.refund[i]>s.time&&left?'火种退回':!f.lock?'锁定 '+seconds(STREET.lock-s.time):left?'补位':''
      d.k=f.lock?'已锁':'收回'
      if(f.litAt!=null)d.tip='灯火齐了！'
      else if(f.refund[i]>s.time&&left)d.tip='多出的火种已退回，快补位'
      else if(f.light.every((n,j)=>n===f.quota[j]))d.tip='刚好够数，等亮灯'
      else if(extra>=0&&!f.lock)d.tip=STREETS[extra]+'多了，锁定时退回多余火种'
      else if(!left)d.tip=f.lock?'已投完，等队友补位':'上次投给'+STREETS[sent.at(-1)]+'，可收回'
      else if(f.quota[2]==null)d.tip='每人两枚，算算西街还缺多少'
      else d.tip=need>=0?STREETS[need]+'还缺 '+(f.quota[need]-f.light[need])+' 枚 · 靠近再投':'走近缺火的灯楼再投'
      const full=j>=0&&f.quota[j]!=null&&f.light[j]>=f.quota[j]
      d.muteJ=!left||j<0||f.lock&&full;d.muteK=f.lock||!sent.length
      d.ready=j>=0&&left&&!full?1:0
      if(full&&left&&!f.lock&&extra<0){d.tip=STREETS[j]+'已够 · 看看别处';d.warn=true}
      break
    }
  }
}

export function outcome(s,p){
  const m=CARDS[s.mode]
  if(m.type==='team')return TEAM_NAMES[0]+' '+s.scores[0]+'　'+s.scores[1]+' '+TEAM_NAMES[1]
  if(m.type==='pair')return s.mode==='carry'?'过门 '+p.score+' / 3　汤碗 '+s.field.tables[p.pair].soups+' 碗':'到达第 '+p.score+' 根桩'
  const noun=({album:'张合影',minds:'次默契',mime:'颗星',thread:'对搭档',seats:'桌排好',kite:'圈',boat:'道水门',snowball:'格雪球',
    fog:'张地图',couplet:'幅春联',shadow:'幅剪影',weigh:'次猜对',print:'处差异',kitchen:'道菜',leaks:'幅年画',tracks:'件年货',lids:'颗汤圆',lamps:'根灯柱',harvest:'盘菜',gifts:'轮圆愿',windows:'条街'}[s.mode]||'')
  if(s.mode==='snowball')return s.field.done?'雪人堆好啦':'雪球 '+s.field.ball.size+' 格 · 过门 '+s.field.gate+' / 2'
  return s.progress+' '+noun+'　目标 '+s.goal
}
