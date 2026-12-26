import {BaseBattle} from '../play/base.js'
import {createGame,snapshot,step} from '../sim.js'
import {GatheringView} from './scene.js'
import {photograph} from './photos.js'
import {HUD} from './hud.js'
import {cellOf} from './games/fog.js'
import {aimTile} from './games/print.js'
import {selected} from './games/bridge.js'
import {actionTopic,boardTurn} from './decision-input.js'

const $=id=>document.getElementById(id)
const soundFor={call:'join',join:'pick',hold:'tap',mismatch:'bonk',step:'tap',swap:'card',turn:'gong',gate:'score',
  pass:'score',spill:'spill',leap:'jump',bump:'bonk',splash:'pop',grow:'pick',cut:'poke',flag:'tap',warn:'tap',
  write:'card',weigh:'gong',vote:'tap',ink:'pop',serve:'bank',throw:'dash',soak:'spill',repair:'score',
  switch:'tap',return:'back',bounce:'pop',smash:'slam',point:'score',clink:'tap',shield:'join',light:'pick',
  stamp:'gong',flip:'card',safe:'pick',build:'land',paint:'tap',splat:'bonk',
  slide:'dash',measure:'bell',smoke:'spill',miss:'back',wave:'pop',wind:'dash',dash:'dash'}

const props={
  album:{slide:'cloth',step:'stamp'},thread:{join:'qin'},seats:{swap:'cloth',turn:'stick'},
  carry:{spill:'splash',gate:'block'},lion:{hold:'stick',step:'drum'},kite:{join:'paper',gate:'qin'},
  boat:{splash:'splash',wave:'water'},snowball:{pick:'cloth',grow:'block'},
  fog:{flag:'stamp'},couplet:{pick:'paper',write:'stamp'},shadow:{turn:'paper'},
  weigh:{pick:'cloth',weigh:'bronze'},print:{ink:'stamp',join:'paper'},
  kitchen:{pick:'block',serve:'bell',splash:'water',throw:'cloth'},leaks:{soak:'water',splash:'splash',pick:'pot'},
  tracks:{switch:'latch',hold:'clack'},lids:{bounce:'pot',serve:'bell',splat:'splash'},
  lamps:{join:'glass',gate:'qin'},ink:{paint:'paper',splash:'splash',stamp:'stamp'},
  volley:{bounce:'tom',smash:'drum',save:'block'},
  curling:{clink:'clack'},bridge:{build:'block'},dragon:{point:'gong'},
  auction:{stamp:'change'},harvest:{flip:'paper',serve:'bell'},gifts:{swap:'cloth'},
  stalls:{stamp:'stamp',turn:'paper'},windows:{light:'glass'}
}
export class GatheringBattle extends BaseBattle{
  constructor(svc){
    super(svc,{create:createGame,step,snapshot});this.freeLook=false
    this.hud=new HUD(this)
  }
  reset(){
    super.reset()
    this.click=null;this.detail=null;this.pendingCell=null;this.pendingActions=[]
  }
  incoming(s){
    // Day and night share a scene. A finger on the old board has never
    // seen the next one, even if it is still down when it arrives.
    if(this.phase==='play'&&s.phase==='play'&&boardTurn(s)!==boardTurn(this.state))this.reset()
  }
  onActionTap(key){
    const topic=actionTopic(this.state)
    if(this.phase!=='play'||!topic||this.pendingActions.length>=8)return
    this.pendingActions.push(topic+key);this.inputChanged=true
  }
  bind(){
    super.bind()
    const el=$('battle')
    el.addEventListener('click',e=>{
      const choice=e.target.closest('[data-act^="offerPrice:"]')
      if(!choice||choice.disabled||!this.active||this.paused||this.phase!=='play'||this.state.mode!=='auction'||!$('overlay').hidden)return
      this.onActionTap(choice.dataset.act.split(':')[1])
    })
    // A quick touch selects a square. A drag still belongs to the joystick.
    // Clicking with a mouse also commits the ordinary left/right action.
    el.addEventListener('pointerdown',e=>{
      if(!this.active||this.phase!=='play'||this.paused||!$('overlay').hidden||e.target.closest('[data-act],[data-pad]'))return
      if(!boardTurn(this.state))return
      const q={id:e.pointerId,x:e.clientX,y:e.clientY}
      if(e.pointerType==='mouse'){
        if(e.button===0||e.button===2)this.pick(q)
      }else if(!this.click&&this.holds.has(e.pointerId))this.click=q
    })
    el.addEventListener('pointermove',e=>{
      const q=this.click
      if(q&&q.id===e.pointerId&&Math.hypot(e.clientX-q.x,e.clientY-q.y)>=9)this.click=null
    })
    el.addEventListener('pointerup',e=>{
      const q=this.click
      if(!q||q.id!==e.pointerId)return
      this.click=null
      if(Math.hypot(e.clientX-q.x,e.clientY-q.y)<9)this.pick(q)
    })
    for(const type of ['pointercancel','lostpointercapture'])el.addEventListener(type,e=>{
      if(this.click?.id===e.pointerId)this.click=null
    })
  }
  pick({x,y}){
    const point=this.view?.ground(x,y)
    if(!point||!this.person)return
    const mode=this.state.mode
    if(mode==='fog'&&this.person.i!==this.state.field.guide)return
    if(mode==='print'&&Math.abs(point.x)<6.57&&Math.abs(point.z)<4.92){
      this.detail={cell:aimTile(point),part:this.state.part,until:performance.now()+1950}
    }else if(mode==='fog'&&Math.abs(point.x)<8.55&&Math.abs(point.z)<6.65)this.detail={cell:cellOf(point)}
    else if(mode==='bridge'&&Math.abs(point.x)<6.4&&Math.abs(point.z)<3.93)this.detail={cell:selected(point)}
    else return
    this.pendingCell=this.detail.cell;this.inputChanged=true
  }
  input(){
    const k=super.input()
    if(this.phase==='play'){
      const board=boardTurn(this.state)
      if(board)k.deal=board
      if(this.pendingCell!=null)k.ops=['cell:'+this.pendingCell]
      if(actionTopic(this.state)){
        k.deal=this.state.part
        if(this.pendingActions.length)k.ops=this.pendingActions
      }
      this.hud.pressed(k.fire,k.dash)
    }
    return k
  }
  spent(){super.spent();this.pendingCell=null;this.pendingActions=[]}
  build(s,p){
    const q=[new URLSearchParams(location.search).get('q'),this.prefs?.quality].find(v=>['high','medium','low'].includes(v))
    if(!this.view)this.view=new GatheringView(this.glCanvas,this.canvas,q,s.mode)
    else if(q!==this.quality)this.view.stage.configure(q)
    this.quality=q
    if(s.phase==='intro')this.photos=[]
    this.booth=null
    if(s.phase==='play'||s.phase==='intro')this.captured=false
    this.hud.phase(s,p)
    if(s.phase==='play')this.sound.play(['lion','dragon'].includes(s.mode)?'parade':'start')
    if(s.phase==='recap'){
      this.sound.play(p.verdict>0?'cheer':p.verdict===0?'gong':'aww')
      if(s.mode==='album')this.album(s)
    }
  }
  pads(){this.hud.touch()}
  board(open){this.hud.board(open)}
  update(s,p){
    this.hud.update(s,p)
    if(s.phase!=='play'||(s.mode!=='minds'&&s.mode!=='mime'))return
    // These games deliberately send no public vote events. Compare only
    // this player's private choice and the public reveal, never totals,
    // actor identities, correct answers or the position of another booth.
    const f=s.field,vote=s.mode==='minds'?f.mine:f.vote,reveal=!!(f.counts||f.clue)
    const prev=this.booth
    this.booth={part:s.part,vote,reveal}
    if(!prev||prev.part!==s.part)return
    if(reveal&&!prev.reveal)this.sound.play('qin')
    else if(Number.isInteger(vote)&&prev.vote!==vote)this.sound.play(vote<0?'back':'stamp')
  }
  event(e,s,p){
    if(s.phase!=='play'||e.t<s.t-.42||s.players[e.who]?.hidden)return
    const own=e.who===p.i
    this.view.event(e,s,p)
    const cue=props[s.mode]?.[e.type]||soundFor[e.type]
    const team=e.who<0,close=Math.hypot(p.x-e.x,p.z-e.z)<5
    if(cue&&(own||team||close&&s.t>=(this.nextAmbient||0))){
      if(!own&&!team)this.nextAmbient=s.t+.28
      this.sound.play(cue,{gain:own?.87:team?.68:.31,pan:Math.max(-1,Math.min(1,(e.x-p.x)*.074))})
    }
    if(own&&this.touchMode&&['join','bump','smash','stamp','clink','spill','bounce','switch'].includes(e.type))this.buzz?.(21)
  }
  // Save the actual 3D frame at each shutter. This never touches a camera
  // or the network. The server also records the positions for reconnects.
  shutter(s){
    if(s.time<11.87||s.phase!=='play'||!this.view.stage.painted||this.view.stage.hold>performance.now())return
    this.photos??=[]
    if(this.photos[s.part-1])return
    const cv=photograph(this.glCanvas)
    if(!cv)return
    this.photos[s.part-1]=cv
    this.keepsakes?.remember('album',s.part,cv)
    this.sound.play('camera')
  }
  album(s){
    const root=$('gAlbum')
    if(!root)return
    const worst=s.album.reduce((i,q,k)=>q.n<s.album[i].n?k:i,0)
    s.album.forEach((q,i)=>{
      const frame=document.createElement('figure');frame.className='csw-card'
      let cv=this.photos?.[i]
      if(!cv){
        cv=document.createElement('canvas');cv.width=360;cv.height=216
        const c=cv.getContext('2d')
        c.fillStyle='#49726d';c.fillRect(0,0,360,216)
        for(const [x,z,low] of q.seated){
          c.fillStyle='#ffe4a1';c.beginPath();c.arc(180+x*17,108+z*14,low?9:13,0,Math.PI*2);c.fill()
        }
      }
      cv.className='csw-photo';frame.append(cv)
      const tag=document.createElement('figcaption')
      tag.textContent=(i+1)+'　'+(i===worst?'最歪的一张':q.ok?'留片':'花絮')+' · '+q.n+' 人'
      frame.append(tag);root.append(frame);frame.style.setProperty('--turn',(i-2)*2.13+'deg')
    })
  }
  draw(s,dt){
    if(!this.view||!this.person)return
    this.view.render(s,this.person,dt,{touch:this.touchMode,bounds:this.hud.bounds,steady:this.prefs?.steady!==false,
      age:this.driven||this.game?this.elapsed:undefined,detail:this.detail})
    if(s.mode==='album')this.shutter(s)
    else if(s.phase==='recap'&&s.left<2.07&&!this.captured&&this.view.stage.painted&&this.view.stage.hold<=performance.now()&&
      (s.mode==='windows'||s.mode==='lamps'&&s.progress===6||s.mode==='snowball'&&s.field.done)){
      this.keepsakes?.remember(s.mode,1,photograph(this.glCanvas))
      this.captured=true
    }
    this.sound.idleVoice?.(s.phase==='play'?this.view.actors.get(this.me):null)
  }
  teardown(){
    this.view?.clear();this.hud?.clear();this.photos=null;this.captured=false;this.nextAmbient=0
    this.sound.urgent?.(false)
  }
}
