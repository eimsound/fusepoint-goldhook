// Short enough to fit a phone tile and the single-game title plate.
import {GATHER,CARDS} from './gather/cards.js'
export const VERBS={
  ...Object.fromEntries(GATHER.map(id=>[id,CARDS[id].verb])),
  market:'靠近捡货，运回金圈得分',
  dumpling:'飞饺砸脸，颠勺退菜',
  rush:'扒箱超车，起跳甩客',
  dance:'两次熄灯，谁动了筷子？',
  nian:'炮料塞嘴，打嗝反喷',
  loot:'聚宝掏包，凑五存钱',
  bomb:'压秒甩锅，反拍自救',
  ball:'抢断反击，蓄力射门',
  boss:'引雷打兽，闻药找鬼',
  zone:'偷换炮口，驻守抓贼',
  race:'甩带绊人，腾跳借风',
  rhythm:'双敲金鼓，合拍震人',
  fuse:'两轮换边，停稳装拆',
  mine:'截胡抢矿，绿区快收'
}
