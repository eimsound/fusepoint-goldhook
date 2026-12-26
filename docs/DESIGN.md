# 群友过年联机合集 · 设计与分工约定

目标：过年时 8 到 10 个群友，打开网址就能一起玩。手机和电脑同房，三十秒内看懂，一局下来一直在笑。

四个入口，一套服务器、房间和美术工具：

| 页面 | 内容 | 代码 |
| --- | --- | --- |
| `feast.html` | 新游戏《开席！》 | `dist/js/feast/` |
| `party.html` | 年味派对，44 项任选，按顺序、投票或随机接力 | 排程与计分 `relay.js`，场景切换 `pages/party.js`，经典关卡 `classic/`，团建关 `gather/` |
| `fuse.html` | 海克斯爆破，四轮换边，一人一命 | 规则 `fuse.js`，地图 `fuse-map.js`，画面 `dist/js/fuse3d/` |
| `mine.html` | 金钩夺宝，六轮抢矿 | 规则 `mine.js`，画面 `dist/js/mine3d/` |

## 美术流程

1. 之后的游戏统一复用 [12 位角色](../art/README.md#共用角色)。保留 `dist/js/cast.js` 的 ID 和顺序，用 `Hero` 加载同一套网格、贴图和骨骼。关卡可以单独设计动作和道具。
2. 在 Blender 中制作角色、场景建筑和道具，使用 [导出流程](../art/README.md#重新导出) 将资源打包进游戏。Three.js 负责加载、摆放、动画和渲染。用低模轮廓和最近邻采样的贴图保留像素感。共享渲染器按屏幕尺寸、设备像素比和画质预算决定分辨率，界面文字独立绘制。
3. Web Audio 播放预制音轨，按玩法切换，随局势调整音量。节拍关卡跟随对局时钟，爆破实战关闭配乐。音效使用录音片段和即时反馈，详见[音频来源](audio-sources.md)。
4. 每个场景都要走「运行 → 截图 → 挑毛病 → 修改」，至少三轮。截图必须来自真实对局，手机竖屏、手机横屏、电脑各看一遍。
5. 单文件版仍可离线打开。

画面标准：

- 有主光、补光、轮廓光和环境反射，有阴影和接触阴影，有雾和层次。
- 角色剪影在手机上一眼可辨，12 位角色靠发型、体型、服装和配饰区分。
- 动作有预备、挤压拉伸和跟随。被撞飞必须好笑。
- 不出现裸露的方块、纯色塑料感和漂浮物体。
- 共享场景支持 `high`、`medium`、`low` 三档固定画质。自动模式在持续掉帧时先减少天气和阴影开销，再逐步下调分辨率，帧率稳定后逐档恢复。中端手机以 30 帧为目标，同屏绘制调用不超过 180 次。

## 年味派对的 30 款团建关

[玩法与入口](team-games.md)分六组。房主可以选一组五关、推荐混搭或任意子集。每局保留原房间成员和总分，电脑按需临时补位。共同目标、双人达标和两队胜负分别结算。搭档优先配真人，两队按真人数均分。

- `gather/cards.js` 定义入口、动作、时长、补位与推荐顺序。`gather/index.js` 和 `gather/views/index.js` 分别注册规则与画面。练习、本机房主和服务器使用同一套规则。
- `gather/round.js` 按 30 Hz 采样按下、保持和松开，处理岗位轮换、休息接替、阶段结束和局内计分。`relay.js` 只在最后一局翻倍，结算前剔除临时席位。
- 各关的 `games/<id>.js` 提供 `start`、`tick` 和 `bot`。有私有线索时，答案只存放在 `s._.secret`，用 `view` 向指定席位提供可见部分。电脑读取相同的席位视图。不要把答案通过坐标、动作、事件或电脑目标发给其他席位。
- `direction.js` 为每款设置灯光、地面、人物比例和镜头。`views/camera.js` 用实际角色位置保护近景边缘，地面点选复用相机和站位变换。场景只改显示坐标，不能把船、坐席或塔楼的偏移写回下一帧的运动坐标。
- `controls.js` 按当前身份产生两枚动作键和一条个人提示。`hud.js` 更新常驻信息，目标范围、热度和时机放在相应物件旁。只有本机游戏画布能进入赛后相册，不传到房间服务器。
- 运行 `node --test test/gather/*.test.mjs` 验证玩法和画面约束，再检查真实网页的桌面、手机横竖屏、联机和离线版。

## 《开席！》

**一句话**：全村就一张主桌，十个亲戚各显神通，抢完年货抢座位。

**操作只有四个**：移动、开火（窜天猴）、冲撞（屁股撞人）、跳。捡东西是自动的。电脑为 WASD、鼠标、空格跳、Shift 或右键冲撞，V 切换第一人称。手机为左摇杆、右侧三个键、拖动转视角，不拖动时自动瞄准。

**搞笑核心**：年货在头顶摞成一座塔，越高越晃，急转弯会自己倒。被屁股撞中的人会翻滚、撞墙反弹，年货撒一地，谁都能捡。没有人会被淘汰到干看着。

一局约八分钟：每幕先三选一抽「祖传秘方」，再玩一幕，马上结算。落后的人抽到的牌更好。

| 幕 | 玩法 | 融合的类型 |
| --- | --- | --- |
| 一 抢年货 `market` | 雪夜集市里搜货，顶在头上运回自家桌子，一次运得越多倍率越高。离火盆太久会冻僵。板凳可以放下来当路障。姥姥随机点菜，先送到的有大奖。最后 15 秒末班三轮车进村，带货上车翻倍，没上车的货全丢 | Extraction、Survival、Sandbox、TPS、FPS、MMORPG |
| 二 饺子大战 `dumpling` | 红蓝两队。每人带一队自动作战的饺子兵，占灶台得面粉，用面粉招肉馅、虾仁、辣椒三种兵，三个同类自动合成大将。推掉对面的火锅获胜 | RTS、MOBA、Auto-Battler、SLG |
| 三 末班春运 `rush` | 骑着行李箱冲过传送带、旋转筷子和塌陷月台。路上有大汤圆，撞进球门有加分，也能拿来砸人 | RAC、平台跳跃、SPG |
| 四 谁偷吃了 `dance` | 同步跟拍给红包加成。每轮两次熄灯，全员换位领红包，老实人选一席查证，偷吃鬼决定夹一盘还是冒险再夹。亮灯归位后按席公布一组近席脚印，油印可嫁祸。对照两晚记录点名或冲撞投票，平票时限入围者复投一次。两晚无人偷吃直接奖励守席方 | MUG、Social Deduction、Party |
| 五 年兽来了 `nian` | 总分最低的人变成巨型年兽，一打九。鞭炮圈不断缩小，村民合力放烟花，连中三下可以挑飞再空中下砸。倒下的人变成灯笼鬼，继续捣乱，也能被救起 | Asymmetric PvP、BR、Co-op、FTG |

贯穿全局：抽牌与牌组羁绊对应 CCG 和自走棋，五幕对应 Party 和 Minigame。「PTG」没有通行定义，这里按平台跳跃实现。

**收场**：按总分入席。第一名坐主位，最后一名坐小孩那桌，每人获得一个根据真实数据颁发的搞笑奖项。

### 好玩的硬指标

- 开局 10 秒内每个人都做过一件有反馈的事。
- 任何时刻，手里没事做的时间不超过 3 秒。被打倒后 1.5 秒内恢复操作。
- 每一幕都有一个「全场大喊」的时刻：末班车、大将登场、最后一跃、关灯、年兽变身。
- 规则用一行字讲完，超过一行就砍规则。
- 2 人、5 人、10 人都成立，空位由电脑补，电脑不能比新手强。

## 规则代码约定 `dist/js/feast/`

坐标单位为米。`x` 向右，`z` 向前后，`y` 向上，角度 `a` 满足方向为 `(cos a, sin a)` 对应 `(x, z)`。模拟固定 30 Hz，随机只能用 `api.rng()`，同一种子必须得到同一结果。规则代码不得引用 DOM 或 three。

- `core.js`：移动、跳跃、碰撞、冲撞、翻滚、头顶堆叠、投射物、掉落物。所有幕共用。
- `cards.js`：祖传秘方。
- `index.js`：流程导演，阶段为 `draft → intro → play → tally`，五幕后 `result`。
- `acts/<id>.js`：每幕一个文件，默认导出：

```js
export default {
  id, name, line, seconds,         // line 是一行规则
  level(rng, count),               // → {w, d, solids:[{x,y,z,w,h,d,kind,vx?,vz?}], floor:0|null, spawns:[{x,y,z,a}], ...公开布景数据}
  start(s, api), tick(s, api, dt, inputs), end(s, api),
  bot(s, api, p),                  // → 输入，每帧调用，记忆放 p._.brain
  hint(s, p),                      // → 当前目标，十五字以内
  onHit?(s, api, attacker, victim, kind), onPick?(s, api, p, item), onFire?(s, api, p, dir), // 返回 false 或 true 见 core.js
  onFall?(s, api, p),
  view?(state, viewerId, s),       // 改写发给某人的快照，隐藏身份
}
```

公开状态放 `s.act`，会随快照发送，务必小。私有状态放 `s._.act`。有隐藏信息时设 `s.private = true`。十人局单份快照压缩前不超过 12 KB。

## 画面代码约定

- `dist/js/kit/`：共用美术工具。`engine.js` 场景与后期，`materials.js` 材质，`character.js` 角色，`props.js` 道具，`fx.js` 粒子，`sound.js` 声音。
- `dist/js/play/base.js`：共用输入、触屏和主循环。
- `dist/js/feast/view.js`：共用角色、掉落物、投射物和镜头。
- `dist/js/feast/views/<id>.js`：每幕布景，默认导出类，`constructor({stage, level, quality, fx, view})`、`update(state, me, dt)`、`dispose()`。可选 `event(e, me)` 响应事件，可选 `camera(p, {yaw, pitch})` 返回 `{eye, look, fov?}` 接管镜头。`view.heroes` 是共用角色表。
- three.js 只从 `dist/vendor/three.js` 引入，由 `npm run vendor` 生成。
- 静态布景合并几何或用实例化。退出一幕必须释放几何、材质和贴图。

## 文件归属

每个文件只有一个负责人。需要改别人的文件时，只做最小的、向后兼容的改动，并在交接里写明。

| 分工 | 文件 |
| --- | --- |
| A 美术工具与角色 | `kit/*`（`sound.js` 除外）、`cast.js`、`scripts/vendor.cjs` |
| B 海克斯爆破画面 | `fuse-*.js`、`port*.js`、`fuse3d/`、`duel.js` 中 fuse 的绘制部分 |
| C 金钩夺宝画面 | `mine-*.js`、`mine3d/`、`duel.js` 中 mine 的绘制部分 |
| D 年味派对画面 | `classic/`、`gather/`、`pages/party.js`、`relay.css`、`gather.css` |
| E 至 I 五幕 | `feast/acts/<id>.js`、`feast/views/<id>.js`、`feast/views/<id>/`、`test/feast-<id>.test.mjs` |
| J 外壳 | `launch.js`、`catalog.js`、`index.html`、`steel.css`、`festive.css`、`duo.cjs`、`play/base.js`、`feast/battle.js`、`kit/sound.js`、`industrial-audio.js` |
| 主代理 | `feast/{core,cards,index,view}.js`、`sim.js`、`room.js`、`server.mjs`、`localnet.js`、整合 |

`standalone/` 由主代理在最后统一生成，分支里不要提交它。

调试：`feast.html?act=market&q=high` 只玩一幕并固定画质。
