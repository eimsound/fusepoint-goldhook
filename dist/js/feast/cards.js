// Family recipes. Cards only change shared body numbers, so every act understands
// them. Three of one family unlock its bonus, like a small auto-battler trait.
export const FAMILIES={
  spicy:{name:'辣',desc:'集齐三张：主动作冷却再减两成',mods:{fireCd:.8}},
  sweet:{name:'甜',desc:'集齐三张：跑得再快一成',mods:{speed:1.1}},
  meat:{name:'肉',desc:'集齐三张：撞人再远三成',mods:{knock:1.3}},
  dough:{name:'面',desc:'集齐三张：多顶三件年货',mods:{stack:3}}
}
export const CARDS={
  chili:{name:'祖传辣酱',fam:'spicy',tier:1,icon:'fire',desc:'主动作冷却减少三成。',mods:{fireCd:.7}},
  triple:{name:'千层酥',fam:'spicy',tier:2,icon:'random',desc:'拾取距离加四成，跑得快一成。',mods:{reach:1.4,speed:1.1}},
  bounce:{name:'弹弹丸子',fam:'spicy',tier:1,icon:'ball',desc:'起跳更高，副动作冷却少一成。',mods:{jump:1.15,dashCd:.9}},
  sauna:{name:'火锅底料',fam:'spicy',tier:2,icon:'dash',desc:'副动作冷却减少四成。',mods:{dashCd:.6}},
  candy:{name:'大白兔',fam:'sweet',tier:1,icon:'dash',desc:'跑得快一成半。',mods:{speed:1.15}},
  spring:{name:'弹簧年糕',fam:'sweet',tier:1,icon:'forward',desc:'跳得高三成。',mods:{jump:1.3}},
  syrup:{name:'麦芽糖',fam:'sweet',tier:2,icon:'loot',desc:'远处的年货也能粘过来。',mods:{reach:1.5}},
  soda:{name:'摇过的可乐',fam:'sweet',tier:2,icon:'dash',desc:'冲得更远，跑得也快一点。',mods:{dash:1.3,speed:1.06}},
  ribs:{name:'酱大骨',fam:'meat',tier:1,icon:'boss',desc:'撞人远三成半。',mods:{knock:1.35}},
  belly:{name:'将军肚',fam:'meat',tier:2,icon:'shield',desc:'体型变大，难撞飞，撞人更狠。',mods:{size:1.3,weight:1.45,knock:1.25}},
  lard:{name:'猪油护体',fam:'meat',tier:1,icon:'shield',desc:'被撞飞的距离减少三成。',mods:{weight:1.45}},
  chop:{name:'红烧肘子',fam:'meat',tier:3,icon:'star',desc:'撞人远六成，副动作更勤。',mods:{knock:1.6,dashCd:.8}},
  steady:{name:'端盘子十年',fam:'dough',tier:1,icon:'check',desc:'头顶的塔稳得多。',mods:{wobble:.45}},
  basket:{name:'加大蒸笼',fam:'dough',tier:2,icon:'plus',desc:'多顶四件，负重不减速。',mods:{stack:4,load:.4}},
  glue:{name:'糯米手',fam:'dough',tier:1,icon:'zone',desc:'握紧货堆，晃动减半，拾取更远。',mods:{grip:1,wobble:.5,reach:1.18}},
  tiny:{name:'小笼包身材',fam:'dough',tier:2,icon:'eye',desc:'体型变小，跑得更快，容易飞。',mods:{size:.72,speed:1.16,weight:.85}},
  reunion:{name:'全家福',fam:'dough',tier:3,icon:'star',desc:'速度、主动作、力量、负重全都涨一点。',mods:{speed:1.1,fireCd:.85,knock:1.2,stack:2}}
}
export const NEUTRAL={speed:1,jump:1,dash:1,dashCd:1,fireCd:1,knock:1,weight:1,size:1,reach:1,wobble:1,load:1,volley:1,bounce:0,stack:0,grip:0}
const ADD=new Set(['bounce','stack','grip'])
export function families(cards){
  const n={}
  for(const id of cards)n[CARDS[id].fam]=(n[CARDS[id].fam]||0)+1
  return n
}
export function combine(cards){
  const out={...NEUTRAL}
  const apply=mods=>{for(const [k,v] of Object.entries(mods))out[k]=ADD.has(k)?out[k]+v:k==='volley'?Math.max(out[k],v):out[k]*v}
  for(const id of cards)apply(CARDS[id].mods)
  for(const [fam,n] of Object.entries(families(cards)))if(n>=3)apply(FAMILIES[fam].mods)
  out.size=Math.min(1.6,Math.max(.6,out.size))
  return out
}
// Trailing players see better tiers. `behind` runs from 0 (leader) to 1 (last).
const perAct={
  syrup:['market'],steady:['market'],glue:['market'],basket:['market','nian'],chili:['market','dumpling','rush','nian'],
  sauna:['dumpling','rush','nian'],soda:['rush','nian','dance']
}
export function offer(cards,rng,behind,act,count=3){
  const left=Object.keys(CARDS).filter(id=>!cards.includes(id)&&(!act||!perAct[id]||perAct[id].includes(act))),out=[]
  while(out.length<count&&left.length){
    const weight=id=>{const t=CARDS[id].tier;return t===1?1:t===2?.6+behind*.9:.14+behind*.6}
    let roll=rng()*left.reduce((n,id)=>n+weight(id),0),i=0
    while(i<left.length-1&&(roll-=weight(left[i]))>0)i++
    out.push(left.splice(i,1)[0])
  }
  return out
}
