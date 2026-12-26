// Derive the two verbs and a single personal cue from a player's own view.
// This is also the source for the pause guide. No event queue or host state.
import {CARDS} from './cards.js'
import {ahead,clamp,count,distance,near,seconds} from './rules.js'
import {correctFrames} from './games/album.js'
import {VENTS,fanPlace} from './games/kite.js'
import {QUESTIONS,choiceOf} from './games/minds.js'
import {SKITS,answerAt} from './games/mime.js'
import {nominate} from './games/thread.js'
import {lionHead,strength} from './games/lion.js'
import {waveTime,gateTime,crest} from './games/boat.js'
import {ARCHES,canPush} from './games/snowball.js'
import {cellOf,flagPit} from './games/fog.js'
import {closestLetter} from './games/couplet.js'
import {balanced,bagAt,onPan,panAt,tied} from './games/weigh.js'
import {PUPPETS} from './stencil.js'
import {aimTile,sideAt} from './games/print.js'
import {carrying,station,plateReady,MEALS,relayTarget,atCounter,orderFor} from './games/kitchen.js'
import {ladderAt} from './games/leaks.js'
import {trackFor,forkAt,TOWNS,departure,approaching} from './games/tracks.js'
import {bank,reach} from './games/lids.js'
import {upstream} from './games/lamps.js'
import {mayPaint,petalAt} from './games/ink.js'
import {eligible} from './games/volley.js'
import {eligibleBrush} from './games/curling.js'
import {selected,buildable,saboteur} from './games/bridge.js'
import {canBite} from './games/dragon.js'
import {middle,LOTS} from './games/auction.js'
import {GIFTS,giftTarget} from './games/gifts.js'
import {stallAt} from './games/stalls.js'
import {towerAt} from './games/windows.js'

export const TEAM_NAMES=['朱雀','青鸟']
const label=(s,i)=>s.players[i]?.name||'队友'
const ratio=(v,n)=>v+' / '+n
export function previous(s){
  if(!s.reveal)return ''
  const r=s.reveal
  if(s.mode==='minds'){
    const labels=QUESTIONS[r.q]
    return '刚才  '+r.counts.map((v,i)=>labels[i+1]+' '+v).join('  ·  ')
  }
  if(s.mode==='mime')return '刚才演的是「'+r.name+'」 · '+r.n+' 人猜对'
  if(s.mode==='weigh')return '重袋是 '+(r.heavy+1)+' 号 · '+(r.answer===r.heavy?'猜中了':r.answer<0?'无人投票':'选了 '+(r.answer+1)+' 号')
  if(s.mode==='bridge')return '喜鹊过河 · '+(r.passed.every(Boolean)?'两队都过了':r.passed.some(Boolean)?TEAM_NAMES[r.passed.indexOf(true)]+'过了':'两队都没过')
  return ''
}
const goalOf=(word,n,limit)=>n>=limit?word+' '+n+' ✓':word+' '+ratio(n,limit)

export function actionState(s,p){
  const id=s.mode,meta=CARDS[id],f=s.field,i=p.i,n=s.players.length,team=p.team
  const left=Math.max(0,s.span-s.time),piece=s.parts>1?ratio(s.part,s.parts):''
  const d={role:team!=null?TEAM_NAMES[team]+'队':meta.kind+'协作',j:meta.j,k:meta.k,ready:0,tip:'',bar:null,
    line:piece,goal:meta.type==='all'?ratio(s.progress,s.goal):'',clock:s.parts>1?left:s.left,move:true}
  switch(id){
    case 'album':{
      const a=f.owners.indexOf(i),low=f.crouch[i],ok=a>=0&&f.frames[a].low===low
      d.goal=goalOf('留片',s.progress,3)
      d.line='第 '+s.part+' 张　'+goalOf('就位',correctFrames(f),f.need)
      d.j=low?'站起':'蹲下';d.ready=a>=0&&!ok?1:0;d.muteK=!f.owners.includes(-1)
      d.tip=ok?left<=3?'稳住姿势':'姿势正确':a<0?'找一个空框':'跟着框里的示范做'
      break
    }
    case 'minds':
      d.goal=goalOf('默契',s.progress,4);d.line=QUESTIONS[f.q][0]
      d.tip=f.counts?f.changed?'已改选，等揭晓':'走到另一格，可改一次':f.mine>=0?'已锁定，等亮票':'选一格，'+f.need+' 人选中同一格就算默契'
      d.muteJ=f.mine>=0||choiceOf(p)<0;d.muteK=!f.counts||f.changed||choiceOf(p)<0||choiceOf(p)===f.mine
      d.ready=!d.muteJ?1:!d.muteK?2:0
      d.move=f.counts?!f.changed:f.mine<0
      break
    case 'mime':{
      const acting=i===f.actor
      d.role=acting?'演员':'观众';d.goal=goalOf('星星',s.progress,3)
      d.line=acting?'演出「'+SKITS[f.q][f.options[f.task]][0]+'」':label(s,f.actor)+' 在演什么？'
      if(!acting){
        d.j='确认';d.k='撤回';d.muteJ=answerAt(p)<0;d.muteK=f.vote<0
        d.ready=!d.muteJ&&f.vote!==answerAt(p)?1:0
      }
      d.tip=acting?'借助凳子、桌子和空地表演':f.vote>=0?'已投「'+SKITS[f.q][f.options[f.vote]][0]+'」':'走到答案区确认，猜中需 '+f.need+' 票'
      break
    }
    case 'thread':{
      const chosen=f.chosen[i],partner=f.offers[i],target=nominate(s,p)
      d.goal='结对 '+ratio(s.progress,s.goal)
      d.line=partner>=0?'与'+label(s,partner)+'配对？':f.links[i]>=0?'已配好 · 继续帮忙':s.left<=10?'镜子已亮':'找两片相合的拼缝'
      d.tip=partner>=0?f.yes[i]?'等待对方确认':'按接受，两人都同意才展开':chosen>=0?'已选 '+label(s,chosen)+' · 再选一人':target?'正对 '+target.name:'面向要牵线的人'
      d.muteK=partner<0||f.yes[i]
      d.ready=!d.muteK?2:target?1:0;d.j=chosen>=0?'配对':'选人'
      if(f.wrong&&[f.wrong.a,f.wrong.b].includes(i))d.tip='拼缝不合，重新牵线'
      break
    }
    case 'seats':{
      const seat=f.order.indexOf(i),req=f.request[i]
      d.move=false;d.role='菜序 '+f.number[i];d.goal='排好 '+ratio(s.progress,3)
      d.line='第 '+s.part+' 桌　从首席顺时针排'
      const ask=f.request.findIndex(q=>q?.to===i)
      if(ask>=0)d.ready=f.order[(seat+n-1)%n]===ask?1:2
      d.tip=f.chef?.includes(i)?'大厨要换你的菜序了':req?'等待 '+label(s,req.to)+' 回应':ask>=0?label(s,ask)+' 想换座':f.hint?.includes(i)?'和亮圈的邻座互换':'邻座相向请求才会交换'
      if(f.sorted&&!f.switched&&!req)d.tip='菜序已排好，留意大厨调菜'
      if(req)d.bar=(req.until-s.time)/2
      break
    }
    case 'carry':{
      const q=f.tables[p.pair]
      d.role='第 '+(p.pair+1)+' 组 · '+(p.side?'后端':'前端');d.goal='汤碗 '+q.soups+' / 3'
      d.line=q.served?'已经上席':'过门 '+ratio(q.gates,3)+'　至少留两碗'
      d.tip=q.served?'等其他搭档送到':q.press>0?'顶到墙了，退半步':q.tea>0?'停稳两秒补一碗':q.gates===2?'定住一端，搭档绕着转':'同向平移，反向转桌'
      d.bar=q.press||q.tea/2||null;d.warn=q.press>0
      d.j='慢挪';d.k='支点'
      break
    }
    case 'lion':{
      const q=f.lions[p.pair],head=lionHead(q,p)
      d.role='第 '+(p.pair+1)+' 组 · '+(head?'狮头':'狮尾');d.goal='木桩 '+ratio(q.pole+1,8)
      d.j=head?'报点':'蓄力';d.k=head?'收回':'卸力'
      d.move=head&&q.state==='ready'&&!q.marked
      d.ready=q.state==='ready'&&(head?!q.marked:q.marked)?1:0
      d.line=q.marked?(q.far?'远桩':'近桩')+'　目标 '+Math.round(strength(q)*100)+'%':'到终点摘生菜'
      d.muteJ=head?q.marked:!q.marked||q.cancel
      d.muteK=head?!q.marked:!q.charge
      d.tip=head?q.marked?'落点已报，等狮尾起跳':'左右选桩，点头告诉狮尾':q.marked?'按住蓄力，进入绿区松手':'等待狮头报点'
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
      if(q.state==='fall')d.tip='回到上一个落点再跳'
      if(q.state==='turn')d.tip='半程换位'
      if(q.state==='finish')d.tip='摘到生菜了'
      break
    }
    case 'kite':{
      const pilot=p.i===f.pilot
      d.goal=goalOf('穿环',s.progress,6)
      d.role=pilot?'牵线人':'送风手'
      d.line='第 '+s.part+' 组　'+(f.rings[1].hit?'两圈都过了':f.rings[0].hit?'挡住横风':'先送风到高圈')
      if(!pilot){
        const vent=near(VENTS,p,1.7)
        d.j='扇风';d.k='挡风'
        d.muteJ=ahead(p,fanPlace(f))<=(f.caught?.25:0)||!vent&&!f.caught
        d.muteK=!vent
        d.ready=f.rings[1].hit?0:f.caught?!d.muteJ?1:0:f.rings[0].hit?vent&&!f.screen?2:0:!d.muteJ?1:0
      }
      d.tip=f.rings[1].hit?'两圈已过 · 换岗前可以自由放飞':f.caught?pilot?'挂住了，等队友扇风':'面向风筝扇一下':pilot?'左右移动 · 收线降，放线升':'到风口面向风筝，再按住扇风'
      if(!pilot&&f.rings[0].hit&&!f.rings[1].hit&&!f.caught)d.tip=f.screen?'挡风屏已立好':'到风口竖起挡风屏'
      d.bar=pilot?(f.line-1.3)/2.8:f.rings[0].hit?f.screen/4:f.wind
      break
    }
    case 'boat':{
      const j=f.next,a=waveTime(j)-s.time,hit=j%2&&a<=3.5&&a>0
      d.goal=goalOf('过门',s.progress,6)
      d.line=j<8?'水门 '+(j+1)+'　'+seconds(gateTime(j)-s.time):'即将靠岸'
      d.tip=hit?(crest(j)<0?'左':'右')+'舷来浪 · 蹲下压船':Math.abs(p.x)<.26?'站到船边再划桨':p.x<0?'左桨转向右边':'右桨转向左边'
      d.ready=hit?2:0;d.warn=hit&&!f.protect
      break
    }
    case 'snowball':{
      const b=f.ball,g=ARCHES[f.gate]
      d.goal='直径 '+b.size+' 格'
      d.line=g?'第 '+(f.gate+1)+' 门 · 最多 '+g.max+' 格':'底座正好放五格'
      const cut=b.size>(g?.max||5)
      d.j=f.carrying[i]?'贴雪':'推球'
      d.muteK=!canPush(p,b)||f.lock>0||b.size<=1
      d.ready=canPush(p,b)?cut?d.muteK?0:2:1:0;d.bar=f.lock?1-f.lock:null
      d.tip=cut?'靠近球，削掉多余的雪':f.caught>=0?'调整方向，对准门中间':!g&&b.size<5?'重复滚过雪带补雪':'从球后推，站到球前能刹车'
      break
    }
    case 'fog':{
      const guide=f.guide===i
      d.role=guide?'领路人':'探路人';d.goal='通过 '+ratio(s.progress,2)
      d.line='第 '+s.part+' 图　抵达 '+ratio(count(f.arrived,Boolean),f.need)
      if(!guide){d.j='标坑';d.k='集合';d.ready=flagPit(s,p)?1:0;d.muteJ=!d.ready}
      else{const n=cellOf(p);d.muteJ=f.tiles[n]===1||f.danger.includes(n);d.muteK=!f.flags.length}
      d.tip=guide?'移动光标插旗，避开队友标的坑':f.arrived[i]?'已抵达，按集合给队友带路':'跟旗走，看到坑先标出来'
      break
    }
    case 'couplet':{
      const read=f.readers[i],hand=f.hands[i]
      d.role=read?'读稿人':'送字人';d.goal='贴好 '+ratio(s.progress,2)
      d.line='第 '+s.part+' 幅　落字 '+ratio(count(f.filled,Boolean),f.filled.length)
      if(read){d.j='提示';d.k='擦除'}
      else d.j=hand<0?'捡字':'放字'
      const slot=closestLetter(s,p,true)
      const rack=closestLetter(s,p,false)
      const canPlace=slot&&!f.filled[slot.i]
      d.ready=read?canPlace&&!f.hints[slot.i]?1:0:hand>=0?canPlace?1:0:rack&&f.tiles[rack.i]&&!f.hands.includes(rack.i)?1:0
      d.muteK=read?!slot||!f.hints[slot.i]:hand<0
      if(!read&&hand>=0&&rack)d.j='放回'
      d.tip=read?canPlace?'第 '+(slot.i+1)+' 格「'+f.draft[slot.i]+'」'+(f.hints[slot.i]?'已提示':' · 亮字给队友'):'走到空格，亮出所需的字':f.error?.i===i?'笔画不同 · 带回字架可换字':hand>=0?'手里是「'+f.tiles[hand]+'」· 找同字的格子':'等读稿人提示，拿相同的字'
      break
    }
    case 'shadow':
      d.role='持偶人';d.goal='拼好 '+ratio(s.progress,2)
      d.line=PUPPETS[s.part-1]+'　重合 '+Math.floor(f.ratio*100)+'% / 80%'
      d.tip=f.held?'保持一秒':s.time>=19?'把绿点移到十字处':'向下靠灯变大，斜线部分多出来了'
      d.bar=f.held||f.ratio/.8
      break
    case 'weigh':{
      const hand=f.bags.indexOf(i+2),pan=panAt(p)
      d.role=f.shop===i?'掌柜':'伙计';d.goal='找对 '+ratio(s.progress,2)
      d.line='称重 '+f.logs.length+' / 2　'+(f.voting?'投票中':seconds(19-s.time)+' 后投票')
      if(f.voting){
        d.j='投票';d.k='改票'
        const tops=tied(f)
        d.tip=tops.length>1&&f.shop===i?'掌柜定夺 · '+tops.map(j=>j+1).join(' 或 '):f.vote[i]>=0?'已选 '+(f.vote[i]+1)+' 号 · 走到另一袋可改票':'走到最重的一袋旁投票'
        d.ready=bagAt(p)>=0?f.vote[i]<0?1:2:0
        d.muteJ=f.vote[i]>=0||bagAt(p)<0;d.muteK=f.vote[i]<0||bagAt(p)<0
      }else{
        d.j=hand>=0?'放袋':'拿袋';d.k=f.proposal>=0?'确认':'称重'
        d.tip=f.proposal===i?'等待另一人确认':f.proposal>=0?'两盘同数，确认称重':hand>=0?'拿着 '+(hand+1)+' 号 · 走到秤盘边放下':'两盘放同样多的袋子'
        d.muteK=!balanced(f)||f.proposal===i||s.time<f.until
        d.muteJ=s.time<f.until||hand<0&&f.bags[bagAt(p)]!==-1&&!(pan>=0&&onPan(f,pan).length)
        d.ready=!d.muteK?2:!d.muteJ&&(pan>=0||hand<0)?1:0
      }
      break
    }
    case 'print':{
      const cell=aimTile(p)
      d.role=sideAt(s,p)===0?'左画坊':'右画坊';d.goal=goalOf('找到',s.progress,7)
      d.line='第 '+s.part+' 幅　'+count(f.found,Boolean)+' / 3 处'
      d.muteJ=f.found[cell]||f.stain[cell]>s.time;d.muteK=d.muteJ||!f.stamps[cell]
      d.ready=d.muteK?0:2
      d.tip=f.stain[cell]>s.time?'墨还没干，先比别的格子':d.ready?'对比拓印，确定不同再报错':'移动选格，点画面可放大'
      break
    }
    case 'kitchen':{
      const dish=carrying(f,i),spot=station(s,p),target=relayTarget(s,p)
      d.goal='上桌 '+ratio(s.progress,s.goal)
      d.line='第 '+f.table+' 桌　'+(dish?MEALS[dish.food]+' · '+(dish.seal?'已有章':'待交接'):'每盘经两人')
      const order=orderFor(s,p),warm=spot==='warm'&&!f.dishes.some(d=>d.where==='warm'||d.where==='slide'&&d.to<0)
      d.tip=({watch:'等火候满格，熟了就能起锅',pot:dish?'走到锅边下锅':'去锅边取熟菜',door:'送到亮起的出口',
        wait:'靠近出菜口，准备接盘',catch:'接盘后看盘边的章',warm:'保温台有一盘菜',rack:'取料下锅，或接队友的熟菜',
        pass:target?'滑给'+(target.i<0?'保温台':label(s,target.i)):'找队友接盘'})[order]
      d.j=dish?warm?'保温':plateReady(dish)?'上桌':'下锅':spot==='pot'||order==='pot'||order==='watch'?'起锅':spot==='warm'||order==='warm'?'取盘':'取料'
      if(!dish&&atCounter(f,spot))d.j=spot==='pot'?'起锅':spot==='rack'?'取料':'取盘'
      d.muteK=!dish||!target
      const useful=dish?warm||spot===order:atCounter(f,spot)&&order!=='catch'
      d.ready=useful?1:order==='pass'&&target?2:0
      break
    }
    case 'leaks':{
      const b=f.basins[i],q=ladderAt(s,p)
      d.goal='保住 '+s.progress+' 幅'
      d.line='积水 '+Math.floor(s.flood)+' / '+n*4+'　至少留两幅'
      d.bar=s.flood/(4*n);d.warn=d.bar>.75
      d.j=b.held?'放盆':'端盆';d.muteK=b.held||!q;d.muteJ=!b.held&&distance(p,b)>=1.9
      d.ready=!d.muteK?2:b.held&&!f.preview?1:0
      d.tip=f.preview?'下一场雨会落在虚线圈里，先去站位':f.holes.every(h=>h.fixed)?'屋顶补好了，守到雨停':b.held?b.fill>=5?'端到窗边倒水':f.wind?'风吹偏了，对准水柱放盆':'对准水柱放盆':'到梯子旁按住补瓦两秒'
      break
    }
    case 'tracks':{
      const a=trackFor(s,p),q=a.boxes.filter(b=>!b.done).sort((a,b)=>b.lap-a.lap||b.age-a.age)[0]
      d.role='第 '+(1+Math.floor(i/2))+' 线';d.goal=goalOf('送达',s.progress,s.goal)
      d.line='第 '+s.part+' 批　'+(q?(q.lap?'返件优先':'目的地')+' · '+TOWNS[q.town]:'这批已出站')
      d.tip=q?'沿线到岔口，当前通往'+TOWNS[departure(a,q)]:a.next?'提前扳岔 · 下一批去'+a.next.map(n=>TOWNS[n]).join('、'):'这条线全部送完了'
      d.k=f.cool[i]>0?seconds(f.cool[i]):'刹车';d.ready=(q||a.next)&&forkAt(p)>=0?1:0
      d.muteK=!q||f.cool[i]>0||forkAt(p)<0||!approaching(a,forkAt(p))
      break
    }
    case 'lids':{
      const b=f.balls.find(b=>b.holder===i),first=bank(p)===0
      d.role=first?'锅边':'碗边';d.goal=goalOf('接回',s.progress,s.goal)
      d.line='第 '+s.part+' 波　'+(reach(s,p)>2?'宽盖':'贴队友合盖')
      d.tip=b?'朝接应方向，松开弹出':first?'踩住落点，朝对岸举盖':'对准碗，把汤圆弹进去'
      d.bar=b?(b.until-s.time)/2:null
      const coming=near(f.balls.map(ball=>!ball.done&&!ball.scoring&&ball.side===bank(p)&&ball.holder<0?ball.to:null),p)
      if(!b&&coming&&distance(coming,p)<reach(s,p))d.ready=1
      if(!b&&f.balls.every(v=>v.done))d.tip='接回 '+count(f.balls,x=>x.done===1)+' 颗 · 准备下一波'
      break
    }
    case 'lamps':
      d.goal='灯柱 '+ratio(s.progress,6);d.line=f.held?'接通 · 保持两秒':'接力 '+ratio(count(f.on,Boolean),n)+' · 线长四步'
      d.tip=f.up[i]===-1?'走到亮灯旁挂线':!f.on[i]?'线断了，靠近上游就能重连':'站稳接力，别让灯线穿墙'
      if(f.detour&&!f.on[i]&&!f.held)d.tip='走近灯柱，选线够短的那条路'
      d.muteJ=f.up[i]!==-1;d.muteK=f.up[i]===-1
      d.ready=upstream(s,i)?1:0;d.bar=f.held?f.held/2:null
      break
  }
  if(meta.type==='pair'&&n>2){
    const tables=id==='carry'?f.tables:f.lions
    const pass=q=>q.served||q.state==='finish'
    if(pass(tables[p.pair])){
      const q=tables[s.watching]
      d.j='观战';d.k='返回';d.muteJ=false;d.move=false;d.ready=0;d.bar=null
      d.role=q?'观战 · 第 '+(s.watching+1)+' 组':'本组已达标'
      d.line='完成 '+ratio(count(tables,pass),tables.length)+' 组'
      if(q)d.goal=id==='carry'?'过门 '+ratio(q.gates,3):'木桩 '+ratio(q.pole+1,8)
      d.tip=q?'再按观战切换组别，返回看自己':'可切到其他组看看进度'
      d.muteK=!q
    }
  }
  if(meta.group===4||meta.group===5)competition(s,p,d)
  // Replace the ordinary hint, never stack another notification. Only
  // outcomes with a hidden choice need an explicit reveal.
  if(s.part>1&&s.time<1.82&&!d.warn)d.tip=previous(s)||d.tip
  if(p.auto&&!p.bot)d.role='动一下接回'
  if(d.bar!=null)d.bar=clamp(d.bar)
  return d
}
function competition(s,p,d){
  const i=p.i,f=s.field,t=p.team
  switch(s.mode){
    case 'ink':{
      const {n,j,near}=petalAt(p)
      d.line='四瓣合印　金砖双分'
      const q=f.bricks[n],paint=near&&mayPaint(s,p,n,j),cd=f.cool[i]-s.time
      d.ready=paint?1:near&&cd<=0&&q.owner<0&&q.petals[j]>=0&&s.players[q.petals[j]].team!==t?2:0
      d.k=cd>0?seconds(cd):'水刷';d.muteK=cd>0
      d.tip=d.ready===2?'能刷掉这一瓣，先看清颜色':q.owner>=0?'已盖章，去下一块':count(q.petals,k=>k===i)>=2?'这块已描两瓣，留给队友':'走到花瓣旁，描满同色四瓣'
      break
    }
    case 'volley':{
      const b=f.ball,mine=b?.side===t
      d.line=!b?'准备发球':(mine?'我方':'对方')+'触球 '+f.touches+' / 3　护檐 '+f.saves[t]
      d.tip=f.last===i?'不能连碰，让队友接':mine?(f.touches?'起跳扣杀更快':'垫给队友或直接拍回'):'看落点，准备接球'
      if(eligible(s,p)&&f.last!==i&&f.touches<3)d.ready=f.touches>0?2:1
      if(mine&&f.touches===2)d.tip='最后一次触球 · 扣过网'
      if(s.time>=75&&b){d.clock=80-s.time;d.line='加时 · 打完这一球'}
      break
    }
    case 'curling':{
      const mine=i===f.thrower,wait=t!==f.team
      d.role=TEAM_NAMES[t]+(mine?'推手':wait?'候场':'擦冰手')
      d.line=f.mode==='measure'?'量距中':'第 '+s.part+' 盘　'+(f.shot+1)+' / 4 壶'
      if(f.mode==='measure'){
        d.tip=f.tally.some(Boolean)?TEAM_NAMES[f.tally[0]?0:1]+' 得 '+Math.max(...f.tally)+' 分':'这一盘没有得分'
        d.move=false;d.muteJ=d.muteK=true
      }else if(mine){
        d.move=f.mode==='aim'
        d.muteJ=d.muteK=f.mode!=='aim'
        d.j=f.mode==='aim'?'蓄力':'已推';d.k='取消'
        d.tip=f.mode==='aim'?seconds(2-s.time+6*f.shot)+' 内松开蓄力 · 超时中力推出':'看队友擦冰调整路线'
        d.bar=f.mode==='aim'?f.power:null
      }else if(wait){
        d.j='标点';d.k='撤回';d.muteK=!f.markers[i];d.tip=f.markers[i]?'标点留给下一壶，队友可见':'移动准星，给本队下一壶标点'
      }else{
        d.j='擦冰';d.k='侧扫';d.ready=eligibleBrush(f,p)?1:0
        d.tip='到冰壶前面擦冰，侧扫能拉弯'
      }
      break
    }
    case 'bridge':{
      const j=selected(p),attack=f.night&&saboteur(s,p)
      if(!f.begun[t]){
        d.line='选一行，开工先铺两块';d.j='开工';d.muteK=true;d.tip='上下挑一行再确认'
      }else if(!f.night){
        d.line='白天搭桥　'+seconds(9-s.time)+' 后入夜'
        d.muteJ=f.placed[i]>=0;d.muteK=!d.muteJ
        d.ready=buildable(f.board[t],j,f.placed[i])?f.placed[i]>=0?2:1:0
        d.tip=f.placed[i]<0?'从左岸开始，上下左右相连':'这轮已铺板，选亮格可移板'
      }else{
        d.line=attack?'夜间 · 选对方一格拆掉':'夜间 · 投票加固一格'
        d.j=attack?'拆桥':'加固';d.k='改选';d.muteJ=f.vote[i]>=0;d.muteK=!d.muteJ
        d.ready=f.board[attack?1-t:t][j]?f.vote[i]>=0?2:1:0
        d.tip=f.vote[i]<0?'移动选格，倒计时结束揭晓':'已选第 '+(f.vote[i]%5+1)+' 列，可改选'
      }
      break
    }
    case 'dragon':{
      const lead=f.chains[t][0]===i,tail=f.chains[t].at(-1)===i
      d.role=TEAM_NAMES[t]+(lead?'龙头':tail?'龙尾':'龙身')
      d.line=s.time<f.safe?'护旗 '+seconds(f.safe-s.time):'距换向 '+seconds(f.rotate-s.time)+(s.left<=15?'　双旗':'')
      if(lead){
        d.muteJ=s.time<f.safe||f.miss[i]>s.time;d.muteK=s.time<f.turn[i]||f.miss[i]>s.time
        d.ready=canBite(s,p)?1:0;d.k=s.time<f.turn[i]?seconds(f.turn[i]-s.time):'急转'
        d.tip=f.miss[i]>s.time?'扑空了':d.ready?'可以咬旗了':'面朝尾旗，绕开挡路的龙身'
      }else{
        d.j='收紧';d.k='放长';d.tip=tail?'绕开对方龙头，护好尾旗':'收放前段彩带，替龙尾挡路'
      }
      break
    }
    case 'auction':{
      d.move=false
      const sealed=f.sealed,bet=middle(s,t),price=f.bids[i]
      d.line=sealed?'朱雀 '+sealed[0]+' 文　青鸟 '+sealed[1]+' 文':'我出 '+price+' 文　全队出 '+bet.value+' 文'
      const offer=bet.seats.map(j=>f.bids[j])
      d.tip=sealed?f.winner<0?(s.part===5?'同价 · 平分这件':'同价 · 货值滚入下件'):TEAM_NAMES[f.winner]+'拿到 '+LOTS[s.lots[s.part-1]]:
        (offer.length===2?'中间 '+offer.join(' 和 ')+' 取平均':'取中间一票')+' · '+seconds(10-s.time)+'封价'
      d.muteJ=!!sealed||price>=s.bank[t];d.muteK=!!sealed||price<=0
      d.bar=sealed?null:price/Math.max(1,s.bank[t])
      break
    }
    case 'harvest':
      d.move=false;d.goal=goalOf('入柜',s.progress,16)
      d.line=f.closed?f.bust?'清桌 · 保险柜保留':'本轮收下 '+f.saved+' 盘':'清桌风险 1 / '+f.cards+'　继续 '+count(f.vote,t=>t===1)+' 票'
      d.clock=f.closed?Math.max(0,f.leave-s.time):Math.max(0,(f.poll+1)*3-s.time)
      d.ready=f.vote[i]===1?1:f.vote[i]===-1?2:0
      if(!s.used[i]&&f.hold[i]>0&&!f.closed)d.bar=f.hold[i]
      d.muteJ=d.muteK=f.closed||f.requests[i]
      d.tip=f.closed?'保险柜 '+s.insured+' 盘':f.requests[i]?'本轮已申请保盘':s.used[i]?'已保过盘 · 过半才继续':'长按收菜，可先保一盘'
      break
    case 'gifts':{
      const j=f.offer[i],a=giftTarget(s,p)
      d.goal='圆愿 '+ratio(s.progress,2);d.line='想要 '+GIFTS[f.wish[i]]+'　手里 '+GIFTS[f.box[i]]
      if(f.packed[i]){
        d.j='建议';d.k='已收到';d.muteK=true
        d.line='已打包 '+ratio(count(f.packed,Boolean),s.players.length)
        d.tip='帮还在交换的两个人指条路'
      }
      else if(j>=0){
        d.j=f.from[i]?'等待':'接受';d.k=f.from[i]?'撤回':'拒绝'
        d.muteJ=f.from[i]
        d.tip=label(s,j)+' 拿着 '+GIFTS[f.box[j]];d.ready=f.from[i]?0:1;d.bar=(f.until[i]-s.time)/4
      }else{
        d.tip=a?'和 '+a.name+' 交换':'举起心愿，跟线找礼物';d.ready=a?1:2
      }
      break
    }
    case 'stalls':{
      const flex=f.flex[t]===i,ready=stallAt(p)>=0
      d.role=TEAM_NAMES[t]+(flex?'机动':'队员')
      const change=!!f.counts&&flex&&!f.changed[t]&&f.seat[i]>=0&&!f.totals
      d.line=f.totals?'本轮　朱 +'+f.paid[0]+'　青 +'+f.paid[1]:f.counts?'各摊已亮人数　'+seconds(13-s.time)+'后揭晓':'先选摊位　'+seconds(9-s.time)+' 后亮票'
      d.tip=f.counts?change?'到另一摊，可暗改一次':f.seat[i]<0?'本轮未报到，下轮记得确认':'人数多的一队拿走该摊分数':
        f.seat[i]>=0?'已报到，等机动队员调位':'走进摊位再报到'
      d.move=change||!f.counts&&f.seat[i]<0
      d.ready=ready&&d.move?change?stallAt(p)!==f.seat[i]?2:0:1:0
      d.muteJ=!!f.counts||f.seat[i]>=0;d.muteK=!change
      break
    }
    case 'windows':{
      const sent=f.sent[i],j=towerAt(p)
      d.goal=goalOf('亮街',s.progress,3)
      d.line='剩 '+(2-sent.length)+' 枚　'+(f.lock?'已锁定，可补位':seconds(10-s.time)+'后锁定')
      d.k=f.lock?'已锁':'收回'
      d.tip=f.quota[2]==null?'每人两枚，算算西街还缺多少':f.light.some((v,j)=>v>f.quota[j])?'有楼多了，别忘了收回':sent.length===2?'两枚已投，留意哪座还有缺口':'走近缺火的灯楼再投'
      d.muteJ=sent.length===2;d.muteK=f.lock||!sent.length
      if(f.lock&&f.light.some((n,j)=>n>f.quota[j]))d.tip='已锁定，多出的火种不能转移'
      else if(f.light.every((n,j)=>n===f.quota[j]))d.tip='三座灯楼都够了，等这一街亮灯'
      d.ready=j>=0&&sent.length<2&&(!f.quota[j]||f.light[j]<f.quota[j])?1:0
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
