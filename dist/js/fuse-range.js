// Local practice uses the same control, collision, recoil, damage and event
// paths as a match. Only this factory installs the private range callbacks.
// Room settings and player messages can never opt a running match into them.
import {createGame} from './sim.js'
import {CAST} from './cast.js'
import {GUNS,GRENADES,MATCH,fullGun,equip} from './fuse-arms.js'
import {calm} from './fuse-guns.js'
import {UNIT} from './fuse-motion.js'

const HOME={x:65,y:65,angle:70*Math.PI/180}
const dummies=[
  ['近靶',6,-15,14,2.9],
  ['中靶',15,0,33,2],
  ['远靶',30,15,51,1.5]
].map(([name,metres,turn,span,rate])=>{
  const a=HOME.angle+turn*Math.PI/180,x=Math.cos(a),y=Math.sin(a)
  return {name,x:HOME.x+metres*UNIT*x,y:HOME.y+metres*UNIT*y,dx:-y*span,dy:x*span,rate}
})
const results=()=>({shots:0,hits:0,headshots:0,kills:0,damage:0,marks:[],last:null})
const info=(s,text)=>{s.range.message=text;s.range.until=s.t+1.45}
const rest=(p,u)=>{
  Object.assign(p,{vx:0,vy:0,air:0,lift:0,crouch:0,pitch:0,dead:0,flash:0,singe:0,
    hp:p.maxHp,burn:0,slow:0,walk:false,dashing:0})
  if(!u)return
  u.vel=null;u.pull=false;u.oil.length=0;u.assist.clear()
  u.leap=u.tired=u.landing=0
}
function raise(q,spot,armor,u){
  rest(q,u)
  Object.assign(q,{x:spot.x,y:spot.y,angle:Math.atan2(HOME.y-spot.y,HOME.x-spot.x),
    helmet:armor,armor:armor?100:0,inv:0})
}
function refill(p,full){
  p.money=16000
  for(const id of Object.keys(GRENADES))p.bag[id]=1
  for(const gun of Object.values(p.guns)){
    const w=GUNS[gun.id]
    gun.reserve=w.reserve
    if(full){gun.ammo=w.mag;delete gun.at}
  }
  if(p.slot===4)return
  p.reserve=GUNS[p.gun].reserve
  if(full){p.ammo=p.mag;p.reload=p.charge=p.burstLeft=0}
}
// A single discharge may emit many pellet impacts. Count each trigger once
// for accuracy. Blades and grenades affect damage and kills, never accuracy.
function measure(s,me,seq,eliminated){
  const r=s.range
  let shot=null,hit=false,damage=0,head=false
  for(const e of s.events){
    if(e.id<=seq)continue
    if(e.pid===me.id&&e.type==='fire'&&e.kind==='normal'&&GUNS[e.gun])shot=e
    if(e.type!=='hit'||e.owner!==me.id||e.pid===me.id)continue
    damage+=e.amount
    if(shot&&e.source===shot.gun)hit=true
    if(e.head)head=true
    if(!e.fatal)continue
    r.kills++;if(e.head)r.headshots++
    const entry=s.raid.feed.find(q=>q.v===e.pid&&q.at===s.t)
    eliminated.add(e.pid)
    if(entry){
      entry.serial=++r.serial
      entry.ace=eliminated.size===dummies.length
      if(entry.ace)eliminated.clear()
    }
  }
  if(damage){
    r.damage+=damage;r.last={at:s.t,damage,head}
  }
  if(!shot)return
  r.shots++;if(hit)r.hits++
  // Plot the actual trace relative to the sight before this group began.
  // Pulling down against recoil brings the marks back to the centre.
  const recent=r.marks.at(-1)
  if(!recent||s.t-recent.t>1.4||r.weapon!==shot.gun){
    r.marks=[];r.weapon=shot.gun;r.yaw=me.angle;r.pitch=me.pitch||0
  }
  const x=shot.tx-shot.x,y=shot.ty-shot.y,a=Math.atan2(y,x)-r.yaw
  const b=Math.atan2(shot.tz-32-shot.fromZ,Math.hypot(x,y))-r.pitch
  r.marks.push({t:s.t,x:Math.atan2(Math.sin(a),Math.cos(a)),y:b,hit})
  if(r.marks.length>48)r.marks.shift()
}

export function createRange(me,roster=[],settings={}){
  const who=roster.find(p=>p.id===me),skin=who?.skin??0
  const player={id:me,skin,name:who?.name||'练习生',bot:false}
  const targets=dummies.map(({name},i)=>({id:me+'-target-'+i,name,skin:(skin+i+1)%CAST.length,bot:false}))
  const s=createGame([player,...targets],{modes:['fuse'],map:'deck',rules:'classic',rounds:12,seed:settings.seed})
  const [p,...others]=s.players,a=s.raid,side=Number(settings.teams?.[me]===1)
  const r=s.range={id:me,side,moving:false,armor:false,home:1,serial:0,...results()}
  const eliminated=new Set()
  s.phase='play';s.t=0;s.left=MATCH.limit
  a.attacker=side;a.carrier=a.bomb=a.charge=null
  Object.assign(p,HOME,{team:0,ct:!!side,inv:2,shield:true,ready:true})
  p.guns={1:fullGun(side?'m4':'ak'),2:fullGun(side?'usp':'glock'),3:fullGun('knife')}
  equip(p,1,0);refill(p,true)
  for(const [i,q] of others.entries()){
    q.team=1;q.ct=!side;q.ready=true
    q.guns={3:fullGun('knife')};equip(q,3,0)
    raise(q,dummies[i],r.armor)
  }
  let seq=0
  // Drills have neither round awards nor a result screen. The ordinary
  // elimination feed remains intact so a hit sounds and looks familiar.
  s._.api.score=()=>{}
  s._.range={
    before(inputs,m){
      const key=inputs[me]||{},u=m.users.get(p)
      seq=s._.seq
      m.sizes[0]=1;m.sizes[1]=others.length
      p.inv=2
      let home=false,revive=false
      if(key.deal===s.deal)for(const op of key.ops||[]){
        switch(op){
          case 'range:move':
            r.moving=!r.moving
            info(s,r.moving?'横移靶 · 跟住脚步':'固定靶 · 等靶归位')
            break
          case 'range:side':
            r.side^=1;a.attacker=r.side;p.ct=!!r.side
            for(const q of others)q.ct=!p.ct
            info(s,(p.ct?'防守方':'进攻方')+' · 已切换武器库')
            break
          case 'range:armor':
            r.armor=!r.armor;revive=true
            info(s,r.armor?'全靶满甲 · 含头盔':'全靶无甲')
            break
          case 'range:home':
            home=revive=true
            rest(p,u);Object.assign(p,HOME)
            p.recoil=p.recoilX=p.recoilY=0;u.punch=calm()
            p.pin=p.throwing=0;u.release=false;u.disarm=!!(key.fire||key.ads)
            r.home++;r.marks=[];r.last=null
            info(s,'返回射击线 · 记录保留')
            break
          case 'range:reset':
            Object.assign(r,results());revive=true
            p.kills=p.roundKills=p.headshots=0
            u.chain=0;u.fragTime=-Infinity
            eliminated.clear();a.feed=[];s.events=[]
            info(s,'本次练习记录已清零')
            break
          case 'range:supply':
            refill(p,true)
            info(s,'弹匣已补满')
            break
        }
      }
      if(revive){a.grenades=[];a.clouds=[];a.loot=[]}
      const controls={[me]:home?{ax:Math.cos(HOME.angle),ay:Math.sin(HOME.angle)}:key}
      for(const [i,q] of others.entries()){
        const spot=dummies[i]
        if(revive||q.dead&&q.backAt<=s.t)raise(q,spot,r.armor,m.users.get(q))
        if(q.dead)continue
        const t=r.moving?Math.sin(s.t*spot.rate):0
        const x=spot.x+t*spot.dx-q.x,y=spot.y+t*spot.dy-q.y
        const d=Math.hypot(p.x-q.x,p.y-q.y)||1
        controls[q.id]={x:x/18,y:y/18,ax:(p.x-q.x)/d,ay:(p.y-q.y)/d}
      }
      return controls
    },
    after(){
      s.left=MATCH.limit
      measure(s,p,seq,eliminated)
      for(const q of others){
        if(!q.dead)q.backAt=0
        else if(!q.backAt)q.backAt=s.t+1.25
      }
      refill(p,false)
    }
  }
  return s
}

// The panel lives in the local HUD, so stopping practice removes both its
// controls and its styles. Never put player names or loadouts into the markup.
const buttons=[
  ['move','横移靶','T'],['armor','靶护甲','Y'],['side','换阵营','N'],
  ['supply','补满','U'],['home','回位','H'],['reset','清零','C']
]
export function rangePanel(touch=false){
  const tools=buttons.map(([op,name,key])=>`<button type="button" data-range="${op}">${!touch&&key?'<kbd>'+key+'</kbd>':''}${name}</button>`).join('')
  return `<style>
#hud:has(#rangePanel) .matchBar{justify-content:flex-end}
#hud:has(#rangePanel) .matchSide,#hud:has(#rangePanel) .matchTools [data-act=scores]{display:none}
#rangePanel{--pane:#0c141eee;--ice:#9ee8ed;font:600 13px/1.2 system-ui,"PingFang SC",sans-serif;color:#eff5fc;pointer-events:none;font-variant-numeric:tabular-nums}
#rangePanel .rgStats,#rangePanel .rgTools{position:absolute;display:flex;align-items:center;gap:3px;background:var(--pane);border:1px solid #8ec1cc66;border-radius:4px}
#rangePanel .rgStats{top:max(11px,env(safe-area-inset-top));left:var(--side,16px);padding:7px 11px;gap:14px}
#rangePanel .rgStats span{display:grid;gap:2px;color:#b5c3ce;font-size:11px}
#rangePanel .rgStats b{font-size:17px;color:#f6f9fb}
#rangePanel .rgStats span:first-child b{color:var(--ice)}
#rangePanel .rgTools{left:50%;bottom:max(21px,env(safe-area-inset-bottom));transform:translateX(-50%);padding:4px;white-space:nowrap;max-width:96vw}
#rangePanel .rgTools button{padding:7px 10px;border:0;border-radius:2px;background:#203143;font:inherit;min-height:33px;cursor:pointer;color:#ecf6ff}
#rangePanel .rgTools button:hover,#rangePanel .rgTools button:focus-visible{background:#394e60}
#rangePanel .rgTools button[aria-pressed=true]{background:var(--ice);color:#0b1722}
#rangePanel .rgTools kbd{display:inline-block;margin-right:5px;line-height:17px;width:17px;font-size:11px;border:1px solid currentColor;border-radius:2px;opacity:.84}
#rangePanel.touch .rgTools{bottom:auto;top:calc(max(11px,env(safe-area-inset-top)) + 64px)}
@media(max-width:970px),(max-height:540px){
 #rangePanel .rgStats{gap:9px;padding:5px 7px;top:max(8px,env(safe-area-inset-top))}
 #rangePanel .rgStats b{font-size:14px}
 #rangePanel .rgTools kbd{display:none}
 #rangePanel .rgTools button{font-size:12px;padding-inline:7px}
 #hud:has(#rangePanel) .matchBar .matchCenter{padding:4px 8px;max-width:39vw;flex-direction:column;gap:2px}
 #hud:has(#rangePanel) .matchBar .matchCenter strong{font-size:14px}
 #hud:has(#rangePanel) .matchBar .matchCenter b{font-size:11px;line-height:1.2}
 #rangePanel.touch .rgTools{top:calc(max(7px,env(safe-area-inset-top)) + 49px)}
}
@media(max-width:690px){
 #hud:has(#rangePanel) .matchBar .matchCenter{top:51px;max-width:94vw;flex-direction:row;gap:8px;width:max-content}
 #hud:has(#rangePanel) .matchBar .matchCenter b{max-width:64vw}
 #rangePanel .rgTools,#rangePanel.touch .rgTools{bottom:auto;top:calc(max(9px,env(safe-area-inset-top)) + 95px);padding:3px;gap:2px}
 #rangePanel .rgTools button{padding:6px clamp(4px,1.75vw,8px);min-height:32px}
 #rangePanel .rgStats{font-size:10px;gap:7px}
 #rangePanel .rgStats b{font-size:13px}
}
</style><section id="rangePanel" class="${touch?'touch':''}" aria-label="试枪场">
<div class="rgStats"><span>命中率<b id="rgPercent">—</b></span><span>击倒<b id="rgKills">0</b></span><span>爆头<b id="rgHeads">0</b></span><span>伤害<b id="rgDamage">0</b></span></div>
<div class="rgTools">${tools}</div></section>`
}
export function updateRange(b,s,p){
  const r=s.range,root=document.getElementById('rangePanel')
  if(!root||!r)return
  const set=(id,text)=>{
    const el=document.getElementById(id)
    if(el&&el.textContent!==String(text))el.textContent=text
  }
  set('rgPercent',r.shots?Math.round(100*r.hits/r.shots)+'%':'—')
  set('rgKills',r.kills);set('rgHeads',r.headshots);set('rgDamage',r.damage)
  set('timer','试枪场 · '+(r.side?'防守方':'进攻方'))
  for(const k of ['move','armor']){
    const button=root.querySelector('[data-range='+k+']'),on=String(k==='move'?r.moving:r.armor)
    if(button&&button.getAttribute('aria-pressed')!==on)button.setAttribute('aria-pressed',on)
  }
  if(p.slot===4)return // The standard pin, power and release prompts still apply.
  const ammo=r.hits+' / '+r.shots+' 发命中'
  const line=s.t<r.until?r.message:p.reload?'正在换弹 · 备弹无限':
    p.slot===3?'短刃 · '+(b.touchMode?'点重击或开火':'左键轻击　右键重击'):
    r.last&&s.t-r.last.at<1?(r.last.head?'头部 · ':'命中 · ')+r.last.damage+' 伤害':
    r.shots?ammo+(p.ammo<5?' · '+(b.touchMode?'点换弹':'按 R 换弹'):''):
    '6 / 15 / 30 米 · '+(b.touchMode?'点 B 换枪':'按 B 换枪')
  set('hint',line)
}
