// Fusepoint balance table. Values use game time, virtual credits and game metres.
const guns={}
function add(group,id,name,side,cost,damage,rpm,mag,reserve,reload,penetration,move,kick,spread,extra={}){
  const slot=group==='pistol'?2:group==='melee'?3:group==='gear'?5:1
  const reward=({smg:600,shotgun:900,melee:1500,gear:0})[group]??300
  guns[id]={id,name,group,slot,side,cost,damage,rpm,mag,reserve,reload,penetration,
    move:move/250,kick:kick*.001,spread:spread*.001,reward,head:4,pellets:1,
    falloff:({pistol:.88,smg:.84,shotgun:.72,sniper:.99})[group]??.975,
    mode:group==='pistol'?'semi':'auto',...extra}
}
// Side 0 is attack, 1 defence and -1 either. All meshes are originals.
add('pistol','glock','Glock-18',0,200,30,400,20,120,2.2,.47,240,12,3,{burst:true})
add('pistol','usp','USP-S',1,200,35,353,12,24,2.15,.51,240,10,1.8,{quiet:true})
add('pistol','p2000','P2000',1,200,35,353,13,52,2.2,.51,240,11,2.4)
add('pistol','p250','P250',-1,300,38,400,13,26,2.2,.64,240,14,3.7)
add('pistol','dual','Dual Berettas',-1,300,38,500,30,120,3.75,.58,240,13,5)
add('pistol','five','Five-SeveN',1,500,32,400,20,100,2.2,.91,240,14,4)
add('pistol','tec','Tec-9',0,500,33,500,18,90,2.5,.91,240,17,3.6)
add('pistol','cz','CZ75-Auto',-1,500,31,600,12,12,2.8,.77,240,20,5,{mode:'auto',reward:100})
add('pistol','deagle','Desert Eagle',-1,700,53,267,7,35,2.2,.93,230,31,1.6,{falloff:.91})
add('pistol','r8','R8 Revolver',-1,600,86,110,8,8,2.35,.93,220,36,1.4,{charge:.18})
add('smg','mac','MAC-10',0,1050,29,800,30,100,2.6,.58,240,11,6)
add('smg','mp9','MP9',1,1250,26,857,30,120,2.1,.6,240,9,4.3)
add('smg','mp7','MP7',-1,1500,29,750,30,120,3.1,.625,220,10,4.4)
add('smg','mp5','MP5-SD',-1,1500,27,750,30,120,2.9,.625,235,9,4.5,{quiet:true})
add('smg','ump','UMP-45',-1,1200,35,667,25,100,3.5,.65,230,11,4)
add('smg','bizon','PP-Bizon',-1,1400,27,750,64,120,2.4,.63,240,10,5)
add('smg','p90','P90',-1,2350,26,857,50,100,3.3,.69,230,9,4.7,{reward:300})
add('rifle','galil','Galil AR',0,1800,30,667,35,90,3,.77,215,14,3.4)
add('rifle','famas','FAMAS',1,2050,30,667,25,90,3.3,.70,220,13,3,{burst:true})
add('rifle','ak','AK-47',0,2700,36,600,30,90,2.43,.775,215,18,2.4)
add('rifle','m4','M4A4',1,2900,33,667,30,90,3.1,.70,225,13,2.3)
add('rifle','m4s','M4A1-S',1,2900,38,600,20,80,3.1,.70,225,10,1.9,{quiet:true,head:3.47,falloff:.94})
add('rifle','sg','SG 553',0,3000,30,545,30,90,2.77,1,210,16,2.2,{zoom:1.95})
add('rifle','aug','AUG',1,3300,28,600,30,90,3.8,.90,220,12,1.9,{zoom:1.95})
add('sniper','scout','SSG 08',-1,1700,88,48,10,90,3.7,.85,230,27,.55,{zoom:3.4,mode:'bolt'})
add('sniper','awp','AWP',-1,4750,115,41,5,30,3.67,.975,200,40,.24,{zoom:4,mode:'bolt',reward:100})
add('sniper','g3','G3SG1',0,5000,80,240,20,90,4.7,.82,215,26,1,{zoom:3})
add('sniper','scar','SCAR-20',1,5000,80,240,20,90,3.1,.82,215,24,.9,{zoom:3})
add('shotgun','nova','Nova',-1,1050,26,68,8,32,.53,.50,220,31,44,{pellets:9,tube:true,mode:'pump'})
add('shotgun','xm','XM1014',-1,2000,20,171,7,32,.48,.80,215,26,50,{pellets:6,tube:true})
add('shotgun','mag7','MAG-7',1,1300,30,71,5,32,2.4,.75,225,32,39,{pellets:8,mode:'pump'})
add('shotgun','sawed','Sawed-Off',0,1100,32,71,7,32,.55,.75,210,37,65,{pellets:8,tube:true,mode:'pump'})
add('heavy','m249','M249',-1,5200,32,750,100,200,5.7,.80,195,18,4)
add('heavy','negev','Negev',-1,1700,35,800,150,300,5.7,.71,150,19,8)
add('melee','knife','流星短刃',-1,0,40,150,1,0,0,.9,250,0,0,{range:51,head:1,falloff:1})
add('gear','zeus','Zeus x27',-1,200,125,2,1,0,0,1,220,0,0,{range:136,head:1,falloff:1,mode:'semi'})
export const GUNS=Object.freeze(guns)
export const GRENADES={
  he:{name:'高爆手雷',cost:300},flash:{name:'闪光弹',cost:200},
  smoke:{name:'烟雾弹',cost:300},fire:{name:'燃烧弹',cost:400},decoy:{name:'诱饵弹',cost:50}
}
export const EQUIPMENT={
  vest:{name:'防弹衣',cost:650},helmet:{name:'护甲及头盔',cost:1000},
  kit:{name:'拆除工具',cost:400,side:1},...GRENADES
}
export const CATALOG={...GUNS,...EQUIPMENT}
export const ruleRounds=n=>[12,24].includes(n)?n:4
export const tactical=s=>s.hex&&s.rounds>4
export const role=(s,p)=>p.team===s.raid.attacker?0:1
export const balance=(p,amount)=>p.money=Math.max(0,Math.min(16000,p.money+amount))
export const roundsPerHalf=s=>s.rounds/2
export const damageAt=(w,d)=>w.damage*w.falloff**(d/254)
export function roundSide(s,stage){
  if(!tactical(s))return (stage-1)%2
  return stage<=s.rounds?+(stage>roundsPerHalf(s)):+(stage>s.rounds+3)
}
export function matchOver(s){
  if(!tactical(s))return s.stage>=4
  const high=Math.max(...s.raid.teams)
  return s.stage<=s.rounds?high>s.rounds/2:high>s.rounds/2+3||s.stage>=s.rounds+6
}
export const halfStart=s=>tactical(s)&&[s.rounds/2+1,s.rounds+1,s.rounds+4].includes(s.stage)
export const canShop=(s,p)=>!!s.hex&&p&&!p.dead&&s.raid?.winner===-1&&(s.phase==='intro'||
  (s.phase==='play'&&s.t<(tactical(s)?5:10)&&s.raid.planted<0&&p.spawn&&
    Math.hypot(p.x-p.spawn.x,p.y-p.spawn.y,(p.elev||0)-p.spawn.z)<78))
export function price(p,id){
  if(id==='helmet')return p.helmet?650:p.armor===100?350:1000
  return CATALOG[id]?.cost
}
export const fullGun=id=>({id,ammo:GUNS[id].mag,reserve:GUNS[id].reserve})
const clamp=(n,l,h)=>Math.max(l,Math.min(h,n))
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
  p.slot=slot;p.gun=w?.id||p.nade;p.weapon=w?.name||GRENADES[p.nade].name
  p.mag=w?.mag||1;p.ammo=g?.ammo??1;p.reserve=g?.reserve??(p.bag[p.nade]-1)
  p.reloadMax=w?.reload||0;p.reload=p.recoil=p.recoilX=p.recoilY=p.charge=p.burstLeft=0
  p.burst=!!g?.burst;p.draw=draw;p.fireCd=Math.max(p.fireCd||0,draw)
  p.range=(w?.range??((p.elev!=null?1800:720)+p.rangeBonus))
  return true
}
export function nextGun(p){
  return equip(p,p.guns[1]?1:p.guns[2]?2:3)
}
export function newRound(s,p){
  const restart=s.stage===1||halfStart(s)||!p.guns
  if(restart){
    p.money=s.stage>s.rounds?10000:tactical(s)?800:4200
    p.streak=0;p.earned=0
  }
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
  p.refunds=0;p.use=false;p.walk=false;p.survived=false
  equip(p,p.guns[1]?1:2,0)
}
export function reasonToSkip(s,p,id){
  if(!Object.hasOwn(CATALOG,id))return '无法购买'
  const product=CATALOG[id],w=GUNS[id]
  if(product.side>=0&&product.side!==role(s,p))return '另一阵营'
  if(id==='knife')return '随身'
  if(w&&p.guns[w.slot]?.id===id||id==='kit'&&p.kit||id==='vest'&&p.armor===100||
    id==='helmet'&&p.armor===100&&p.helmet)return '已装备'
  if(GRENADES[id]&&(p.bag[id]>=(id==='flash'?2:1)||Object.values(p.bag).reduce((v,n)=>v+n,0)>=4))return '已满'
  if(p.money<price(p,id))return '资金不足'
  return ''
}
export function purchase(s,p,id){
  if(!canShop(s,p)||reasonToSkip(s,p,id))return false
  const w=GUNS[id],cost=price(p,id)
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
export function autoBuy(s,p,i=0,buy=purchase){
  const ct=role(s,p)===1
  const wishlist=ct?['m4s','m4','aug','famas','mp9']:['ak','ak','sg','galil','mac']
  if(!p.guns[1]){
    const preferred=['awp',ct?'mp7':'ump',ct?'mag7':'nova','scout',ct?'m4':'ak'][i%5]
    if(i!==4&&p.money>=GUNS[preferred].cost+1000)buy(s,p,preferred)
    else for(const id of wishlist)if(p.money>=GUNS[id].cost+650&&buy(s,p,id))break
  }
  if(!buy(s,p,'helmet'))buy(s,p,'vest')
  if(ct&&p.money>=600)buy(s,p,'kit')
  if(!p.guns[1]&&p.money>=400)buy(s,p,p.money>=800?'deagle':'p250')
  for(const id of ['he','smoke','flash','fire'])buy(s,p,id)
  equip(p,p.guns[1]?1:2,s.phase==='intro'?0:.28)
}
export function payRound(s,winner,reason){
  const a=s.raid,planted=a.planted>=0
  for(const p of s.players){
    const won=p.team===winner,attack=p.team===a.attacker
    p.survived=!p.dead
    p.streak=won?0:Math.min(5,p.streak+1)
    const pay=won?(planted?3500:3250):attack&&p.survived&&reason==='守住阵地'?0:
      1400+(p.streak-1)*500+(attack&&planted?800:0)
    p.earned=pay;balance(p,pay)
  }
  a.history.push({team:winner,attack:a.attacker,reason,site:a.planted})
}
// A deterministic rise then lateral drift, with weapon-specific handedness.
export function kick(p,w){
  const i=Math.floor(p.recoil),sign=['ak','galil','mac','mp7','g3','m249'].includes(w.id)?1:-1
  const gain=w.id==='negev'&&i>9?.24:1
  p.recoil=Math.min(32,p.recoil+1)
  p.recoilY=clamp(p.recoilY+w.kick*(i<6?1:i<11?.52:.085)*gain,0,.17)
  p.recoilX=clamp(p.recoilX+sign*w.kick*gain*(i<4?.09*Math.sin(i):Math.sin(i*.54)*.86),-.094,.094)
}
