// Use a separate namespace in the cabinet. For example, the round stool
// used in the seating puzzle has a different pivot from the market stool.
const sets={
  破冰:{
    camera:'折叠相机',fan:'戏扇',mirror:'团圆镜',stool:'圆凳',feastTable:'宴席转桌',
    bowl:'汤碗',soup:'汤面',ladle:'长柄勺',carryTable:'八仙桌',teaStand:'补汤茶摊'
  },
  游艺:{
    lionHead:'醒狮头',lionJaw:'狮口',lionTail:'狮身',plumPost:'梅花桩',greens:'采青',
    swallow:'燕子风筝',reedScreen:'芦苇挡风屏',windmill:'风车',ferry:'龙舟',paddle:'船桨',
    markerBuoy:'水门浮标',snow:'雪球',shovel:'雪铲'
  },
  谜坊:{
    laneWall:'巷墙',wayflag:'路旗',letter:'字牌',brush:'毛笔',paperLamp:'纸灯',
    proscenium:'灯影戏台',balance:'天平',beam:'秤杆',pan:'秤盘',sachet:'福袋',seal:'印章'
  },
  救场:{
    ladder:'补瓦梯',basin:'水盆',water:'水面',stove:'柴灶',tray:'漆托盘',lid:'锅盖',
    switch:'道岔底座',lever:'扳杆',parcel:'年货箱',sconce:'灯柱',silkFish:'鱼龙灯'
  },
  过招:{
    stoneTile:'花砖',petal:'墨瓣',silkBall:'绣球',netPole:'球网立柱',curlingStone:'冰壶',broom:'冰刷',
    plank:'鹊桥木板',magpie:'喜鹊',wing:'鹊翼',guardSigil:'加固符',dragonMask:'龙首',
    dragonScale:'龙身',pennant:'尾旗'
  },
  赶集:{
    coin:'铜钱',luckyCat:'招财猫',ruyi:'如意锁',pendant:'平安扣',gavel:'拍卖槌',pedestal:'展台',
    fortuneCard:'加菜牌',safe:'保险柜',present:'年礼盒',stall:'年货摊',lampTower:'灯楼',
    towerLight:'楼灯',shutter:'福字窗',ember:'火种'
  }
}
export const EXHIBITS=Object.fromEntries(Object.entries(sets).map(([name,items])=>[name,
  Object.fromEntries(Object.entries(items).map(([id,label])=>['gather-'+id,label]))]))
