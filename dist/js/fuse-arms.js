// Fusepoint balance table. Values use game time, virtual credits and game metres.
const guns={}
function add(group,id,name,side,cost,damage,rpm,mag,reserve,reload,penetration,move,extra={}){
  const slot=group==='pistol'?2:group==='melee'?3:group==='gear'?5:1
  const reward=({smg:600,shotgun:900,melee:1500,gear:0})[group]??300
  guns[id]={id,name,group,slot,side,cost,damage,rpm,mag,reserve,reload,penetration,
    move:move/250,reward,head:4,pellets:1,
    falloff:group==='shotgun'?.7:.98,
    mode:group==='pistol'?'semi':'auto',...extra}
}
// Side 0 is attack, 1 defence and -1 either. All meshes are originals. Prices,
// damage, ammunition and reload times follow the CS2 weapon script of 2026-09.
add('pistol','glock','Glock-18',0,200,30,400,20,60,2.27,.47,240,{burst:true,falloff:.85})
add('pistol','usp','USP-S',1,200,35,353,12,24,2.2,.505,240,{quiet:true,falloff:.91})
add('pistol','p2000','P2000',1,200,35,353,13,52,2.27,.505,240,{falloff:.91})
add('pistol','p250','P250',-1,300,38,400,13,39,2.27,.64,240,{falloff:.9})
add('pistol','dual','Dual Berettas',-1,300,38,500,30,60,3.77,.575,240,{falloff:.79})
add('pistol','five','Five-SeveN',1,500,32,400,20,40,2.27,.911,240,{falloff:.81})
add('pistol','tec','Tec-9',0,500,33,500,18,54,2.57,.906,240,{falloff:.79})
add('pistol','cz','CZ75-Auto',-1,500,31,600,12,24,2.73,.776,240,{mode:'auto',falloff:.85})
add('pistol','deagle','Desert Eagle',-1,700,53,267,7,21,2.2,.932,230,{falloff:.85,head:3.9})
add('pistol','r8','R8 Revolver',-1,600,86,120,8,16,2.27,.932,180,{charge:.18,falloff:.94})
add('smg','mac','MAC-10',0,1050,29,800,30,90,2.57,.575,240,{falloff:.8})
add('smg','mp9','MP9',1,1250,26,857,30,60,2.13,.6,240,{falloff:.87})
add('smg','mp7','MP7',-1,1400,30,750,30,90,3.17,.625,220,{falloff:.87})
add('smg','mp5','MP5-SD',-1,1400,28,750,30,90,2.97,.625,235,{quiet:true,falloff:.87})
add('smg','ump','UMP-45',-1,1200,35,667,25,75,3.47,.65,230,{falloff:.75})
add('smg','bizon','PP-Bizon',-1,1300,27,750,64,128,2.43,.63,240,{falloff:.8})
add('smg','p90','P90',-1,2350,26,857,50,100,3.37,.69,230,{reward:300,falloff:.86})
add('rifle','galil','Galil AR',0,1800,30,667,35,140,3.03,.775,215)
add('rifle','famas','FAMAS',1,1950,30,667,25,100,3.3,.70,220,{burst:true,falloff:.96})
add('rifle','ak','AK-47',0,2700,36,600,30,90,2.47,.775,215)
add('rifle','m4','M4A4',1,2900,33,667,30,120,3.07,.70,225,{falloff:.97})
add('rifle','m4s','M4A1-S',1,2900,38,600,20,60,3.07,.70,225,{quiet:true,head:3.475,falloff:.94})
add('rifle','sg','SG 553',0,3000,30,545,30,90,2.77,1,210,{zoom:1.95})
add('rifle','aug','AUG',1,3300,28,600,30,90,3.77,.90,220,{zoom:1.95})
add('sniper','scout','SSG 08',-1,1700,88,48,10,20,3.7,.85,230,{zoom:3.4,mode:'bolt'})
add('sniper','awp','AWP',-1,4750,115,41,5,10,3.67,.975,200,{zoom:4,mode:'bolt',reward:100,falloff:.99})
add('sniper','g3','G3SG1',0,5000,80,240,20,40,4.67,.825,215,{zoom:3})
add('sniper','scar','SCAR-20',1,5000,80,240,20,40,3.07,.825,215,{zoom:3})
add('shotgun','nova','Nova',-1,1050,26,68,8,32,.47,.50,220,{pellets:9,tube:true,mode:'pump'})
add('shotgun','xm','XM1014',-1,2000,20,171,7,32,.6,.80,215,{pellets:6,tube:true,reward:600})
add('shotgun','mag7','MAG-7',1,1300,30,71,5,15,2.5,.75,225,{pellets:8,mode:'pump',falloff:.45})
add('shotgun','sawed','Sawed-Off',0,1100,32,71,7,32,.47,.75,210,{pellets:8,tube:true,mode:'pump',falloff:.45})
add('heavy','m249','M249',-1,5200,32,750,100,200,5.7,.80,195,{falloff:.97})
add('heavy','negev','Negev',-1,1700,35,800,150,300,5.7,.71,150,{falloff:.97})
add('melee','knife','流星短刃',-1,0,40,150,1,0,0,.9,250,{range:51,head:1,falloff:1})
add('gear','zeus','Zeus x27',-1,200,125,2,1,0,0,1,220,{range:136,reward:100,head:1,falloff:1,mode:'semi'})
export const GUNS=Object.freeze(guns)
export const GRENADES={
  he:{name:'高爆手雷',cost:300},flash:{name:'闪光弹',cost:200},
  smoke:{name:'烟雾弹',cost:300},fire:{name:'燃烧弹',cost:400,ct:500},decoy:{name:'诱饵弹',cost:50}
}
export const EQUIPMENT={
  vest:{name:'防弹衣',cost:650},helmet:{name:'护甲及头盔',cost:1000},
  kit:{name:'拆除工具',cost:400,side:1},...GRENADES
}
export const CATALOG={...GUNS,...EQUIPMENT}
export const ruleRounds=n=>[12,24].includes(n)?n:4
// s.hex is the wire flag for a match with weapons, including Classic.
// Series length controls side changes and overtime, never weapon handling.
export const tactical=s=>!!s.hex
export const MATCH=Object.freeze({shop:15,buy:20,limit:115,blast:40,plant:3.2,defuse:10,kit:5,start:800,overtime:10000})
// The canonical reason belongs to the winning side and drives settlement.
// Describe the same play from the local team's perspective in the HUD.
const losses={'守住阵地':'未及时安装','引爆成功':'晶核被引爆','拆除成功':'对方已拆除','全歼攻方':'攻方全员出局','清场获胜':'防守方全员出局'}
export const roundReason=(reason,won)=>(won?reason:losses[reason]||reason)||'回合结束'
export const role=(s,p)=>p.team===s.raid.attacker?0:1
export const balance=(p,amount)=>p.money=Math.max(0,Math.min(16000,p.money+amount))
export const roundsPerHalf=s=>s.rounds/2
export const damageAt=(w,d)=>w.damage*w.falloff**(d/254)
export function roundSide(s,stage){
  if(!tactical(s))return (stage-1)%2
  return stage<=s.rounds?+(stage>roundsPerHalf(s)):+(stage>s.rounds+3)
}
export function matchOver(s){
  if(!tactical(s)||s.rounds===4)return s.stage>=4
  const high=Math.max(...s.raid.teams)
  return s.stage<=s.rounds?high>s.rounds/2:high>s.rounds/2+3||s.stage>=s.rounds+6
}
export const halfStart=s=>tactical(s)&&[s.rounds/2+1,s.rounds+1,s.rounds+4].includes(s.stage)
// Seconds of play in which the shop stays open, close to where the round began.
export const buyTime=()=>MATCH.buy
export const canShop=(s,p)=>!!s.hex&&p&&!p.dead&&s.raid?.winner===-1&&(s.phase==='intro'||
  s.phase==='play'&&s.range?.id===p.id||
  (s.phase==='play'&&s.t<buyTime(s)&&s.raid.planted<0&&p.spawn&&
    Math.hypot(p.x-p.spawn.x,p.y-p.spawn.y,(p.elev||0)-p.spawn.z)<(s.raid.sites[0].district?220:78)))
export function price(p,id){
  if(id==='helmet')return p.helmet?650:p.armor===100?350:1000
  return p.ct&&CATALOG[id]?.ct||CATALOG[id]?.cost
}
export const fullGun=id=>({id,ammo:GUNS[id].mag,reserve:GUNS[id].reserve})
export function gearState(p){
  return structuredClone({guns:p.guns,armor:p.armor,helmet:p.helmet,kit:p.kit,bag:p.bag,money:p.money,slot:p.slot,nade:p.nade})
}
export function storeGun(p){
  const g=p.guns[p.slot]
  if(g&&g.id===p.gun){g.ammo=p.ammo;g.reserve=p.reserve}
}
export function equip(p,slot,draw=.31){
  if(slot===4&&!p.bag[p.nade])p.nade=Object.keys(p.bag).find(k=>p.bag[k])
  const g=p.guns[slot],w=GUNS[g?.id]
  if(!w&&!(slot===4&&p.nade))return false
  storeGun(p)
  p.pin=p.throwing=0;p.throwPower='long'
  p.slot=slot;p.gun=w?.id||p.nade;p.weapon=w?.name||GRENADES[p.nade].name
  p.mag=w?.mag||1;p.ammo=g?.ammo??1;p.reserve=g?.reserve??(p.bag[p.nade]-1)
  p.reloadMax=w?.reload||0;p.reload=p.recoil=p.recoilX=p.recoilY=p.charge=p.burstLeft=0
  p.burst=!!g?.burst;p.draw=p.drawMax=draw;p.fireCd=Math.max(p.fireCd||0,draw)
  p.range=(w?.range??((p.elev!=null?1800:720)+p.rangeBonus))
  return true
}
export function nextGun(p){
  return equip(p,p.guns[1]?1:p.guns[2]?2:3)
}
export function newRound(s,p){
  const restart=s.stage===1||halfStart(s)||!p.guns
  if(restart){
    p.money=s.stage>s.rounds?MATCH.overtime:MATCH.start
    // One counted loss to start with, so losing the pistol round pays 1900.
    p.streak=1;p.earned=0
  }
  p.ct=role(s,p)===1
  if(restart||!p.survived){
    p.helmet=false;p.kit=false;p.armor=0;p.bag={}
    p.guns={2:fullGun(role(s,p)?'usp':'glock'),3:fullGun('knife')}
  }
  for(const [slot,g] of Object.entries(p.guns))p.guns[slot]=fullGun(g.id)
  if(!p.guns[2])p.guns[2]=fullGun(role(s,p)?'usp':'glock')
  if(role(s,p)===0)p.kit=false
  p.spawn={x:p.x,y:p.y,z:p.elev||0}
  p.gun='';p.slot=0;p.nade=null;p.ready=!!p.bot
  p.flash=p.singe=p.blind=p.air=p.crouch=p.switchCd=p.jumpCd=0
  p.work=p.done=p.workLeft=p.cone=0
  p.refunds=0;p.use=false;p.walk=false;p.survived=false
  equip(p,p.guns[1]?1:2,0)
}
export function reasonToSkip(s,p,id){
  if(!Object.hasOwn(CATALOG,id))return '无法购买'
  const product=CATALOG[id],w=GUNS[id]
  if(product.side>=0&&product.side!==role(s,p))return '另一阵营'
  if(id==='knife')return '随身'
  if(s.range?.id===p.id&&GRENADES[id])return p.slot===4&&p.nade===id?'已装备':''
  if(w&&p.guns[w.slot]?.id===id||id==='kit'&&p.kit||id==='vest'&&p.armor===100||
    id==='helmet'&&p.armor===100&&p.helmet)return '已装备'
  if(GRENADES[id]&&(p.bag[id]>=(id==='flash'?2:1)||Object.values(p.bag).reduce((v,n)=>v+n,0)>=4))return '已满'
  if(p.money<price(p,id))return '资金不足'
  return ''
}
export function purchase(s,p,id){
  if(!canShop(s,p)||reasonToSkip(s,p,id))return false
  const w=GUNS[id],cost=price(p,id)
  if(s._?.range&&GRENADES[id]){p.nade=id;return equip(p,4)}
  if(w){
    storeGun(p)
    p.guns[w.slot]=fullGun(id)
    equip(p,w.slot,s.phase==='intro'?0:.28)
  }else if(id==='vest'||id==='helmet'){p.armor=100;if(id==='helmet')p.helmet=true}
  else if(id==='kit')p.kit=true
  else p.bag[id]=(p.bag[id]||0)+1
  balance(p,-cost)
  return true
}
// Computer players save when a rifle and armour are out of reach, and keep just
// enough for next round. Nobody saves before a side swap or on match point.
function budget(s,p){
  if(!tactical(s)||p.guns[1]||s.stage===1||halfStart(s)||halfStart({...s,stage:s.stage+1})||Math.max(...s.raid.teams)>=s.rounds/2||p.money>=(p.ct?4100:3900))return Infinity
  return Math.max(0,p.money+lossPay(p.streak)-4300)
}
export function autoBuy(s,p,i=0,buy=purchase){
  const ct=role(s,p)===1
  let purse=p.bot?budget(s,p):Infinity
  const take=id=>{const cost=price(p,id);if(cost>purse||!buy(s,p,id))return false;purse-=cost;return true}
  const wishlist=ct?['m4s','m4','aug','famas','mp9']:['ak','ak','sg','galil','mac']
  if(!p.guns[1]){
    const preferred=['awp',ct?'mp7':'ump',ct?'mag7':'nova','scout',ct?'m4':'ak'][i%5]
    if(i!==4&&p.money>=GUNS[preferred].cost+1000&&(!tactical(s)||i%5===0||p.money<3700))take(preferred)
    else for(const id of wishlist)if(p.money>=GUNS[id].cost+650&&take(id))break
  }
  if(!take('helmet'))take('vest')
  if(ct&&p.money>=600)take('kit')
  if(!p.guns[1]&&p.money>=400)take(p.money>=800?'deagle':'p250')
  for(const id of ['smoke','flash','he','fire'])take(id)
  // Buying utilities cannot interrupt a reload or erase a running spray.
  // A new firearm is already drawn by purchase(). During the freeze the
  // recommendation can also select the best weapon carried into the round.
  if(s.phase==='intro')equip(p,p.guns[1]?1:2,0)
}
// Money at the end of a round, by the rules of gamemode_competitive.cfg.
export const lossPay=n=>1400+500*Math.max(0,Math.min(4,n))
export function payRound(s,winner,reason){
  const a=s.raid,planted=a.planted>=0
  const fallen=s.players.filter(p=>p.team===a.attacker&&p.dead).length,size=team=>s.players.filter(p=>p.team===team).length
  for(const p of s.players){
    const won=p.team===winner,attack=p.team===a.attacker
    p.survived=!p.dead
    let pay=won?(reason==='引爆成功'||reason==='拆除成功'?3500:3250):attack&&p.survived&&reason==='守住阵地'?0:lossPay(p.streak)
    // A planted core still pays when it is defused, and guards share a bounty.
    if(!won&&attack&&planted&&reason==='拆除成功')pay+=600
    if(!attack)pay+=50*fallen
    if(s.stage>2&&size(p.team)<size(1-p.team))pay+=1000
    p.streak=won?Math.max(0,p.streak-1):Math.min(4,p.streak+1)
    p.earned=pay;balance(p,pay)
  }
  a.history.push({team:winner,attack:a.attacker,reason,site:a.planted})
}
