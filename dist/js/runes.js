// Shared mechanics. Game-specific actions live in the two simulation modules.
export const RUNES={
  power:{name:'大力',tier:1,icon:'fire'},
  transGold:{name:'质变：黄金阶',tier:1,icon:'random'},
  swift:{name:'灵巧',tier:1,icon:'dash'},
  home:{name:'家园卫士',tier:1,icon:'zone'},
  shadow:{name:'暗影疾奔',tier:1,icon:'dash'},
  leg:{name:'练腿日',tier:1,icon:'race'},
  scope:{name:'万用瞄准镜',tier:1,icon:'eye'},
  hex:{name:'海克斯科技龙魂',tier:1,icon:'dash'},
  typhoon:{name:'台风',tier:1,icon:'random'},
  inferno:{name:'炼狱龙魂',tier:1,icon:'fire'},
  far:{name:'远射天资',tier:1,icon:'eye'},
  light:{name:'点亮他们！',tier:1,icon:'star'},
  transPrism:{name:'质变：棱彩阶',tier:2,icon:'random'},
  haste:{name:'循环往复',tier:2,icon:'rhythm'},
  beat:{name:'鼓声暴起 低音轰鸣',tier:2,icon:'rhythm'},
  bracelet:{name:'珠光手镯',tier:2,icon:'star'},
  scope2:{name:'更万用的瞄准镜',tier:2,icon:'eye'},
  bread:{name:'面包和黄油',tier:2,icon:'loot'},
  sniper:{name:'老练狙神',tier:2,icon:'race'},
  magic:{name:'魔法飞弹',tier:2,icon:'star'},
  tempo:{name:'暴击律动',tier:2,icon:'dash'},
  excite:{name:'罪恶快感',tier:2,icon:'fire'},
  crit:{name:'关键暴击',tier:2,icon:'star'},
  oil:{name:'火上浇油',tier:2,icon:'bomb'},
  glove:{name:'珠光护手',tier:3,icon:'star'},
  giant:{name:'歌利亚巨人',tier:3,icon:'shield'},
  infinite:{name:'无限循环往复',tier:3,icon:'rhythm'},
  punch:{name:'秘术冲拳',tier:3,icon:'fire'},
  chaos:{name:'质变：混沌',tier:3,icon:'random'},
  twin:{name:'双刀流',tier:3,icon:'random'},
  agile:{name:'全凭身法',tier:3,icon:'dash'},
  double:{name:'双发快射',tier:3,icon:'fire'},
  dance:{name:'踢踏舞',tier:3,icon:'rhythm'},
  multi:{name:'多重射击',tier:3,icon:'race'},
  triple:{name:'三重射击',tier:3,icon:'random'},
  earth:{name:'大地苏醒',tier:3,icon:'bomb'}
}
export const CHANGE={transGold:'随机获得一个黄金阶强化。',transPrism:'随机获得一个棱彩阶强化。',chaos:'随机获得两个不同的强化，立即同时生效。'}
export const TIERS=['','白银','黄金','棱彩']
export const LEVELS=[3,7,11,15]
export const pool=Object.keys(RUNES)
