# 九张 CS 地图

从「练习设置」或房主的「房间规则」点选地图，也可以用 `fuse.html?map=de_dust2` 预选。开局时只读取所选的那一张。

## 来源和权利

地图取自 [ETO-ze/dust2-web](https://github.com/ETO-ze/dust2-web/releases/tag/online-v1.4.0-perf.7.1) 发行页的 `maps-v1-doors.tgz`，包含完整场景、碰撞、导航、出生点和雷达图。天空、包点范围、梯子位置、墙地纹理和选图预览取自同一仓库的源码。

原地图的几何、碰撞、导航、雷达和天空归 Valve 及各创作者所有。本项目与 Valve 无关，仓库里的 MIT 许可不覆盖这些内容。原始说明见 [NOTICES.txt](../dist/fuse-maps/NOTICES.txt)。权利人要求时，删除 `dist/fuse-maps`、`standalone/fuse-maps` 和 `dist/js/art/districts.js` 即可移除。

## 早先的版本为什么不对

第一版只用了源码仓库里的修补片段。那些片段对应一个没有公开的底模，单独使用时只剩零散的墙角和道具，其余墙面靠行走记录推算。现在换成完整场景，移动、子弹、投掷物、跳跃和电脑寻路都使用原图的碰撞面。

## 文件

| 文件 | 内容 |
| --- | --- |
| `dist/fuse-maps/<地图>.js` | 场景、天空、雷达图和两张纹理，只有画面需要 |
| `dist/fuse-maps/<地图>-solid.js` | 碰撞面和导航网格，服务器和本机对局都需要 |
| `dist/js/art/districts.js` | 名称、预览、出生点和包点 |
| `dist/js/solid.js` | 射线和方盒扫掠，与地图无关 |
| `dist/js/fuse-motion.js` | 加速、摩擦、跳跃、蹲跳、台阶和梯子 |
| `dist/js/fuse-terrain.js` | 读取地图、寻路、守点和视线 |

网页里先读完碰撞文件才开局，随机地图也在开局前抽好。房间服务器在第一次用到某张图时读取。离线版请连同 `standalone/fuse-maps` 一起复制，双击 HTML 也能玩。

## 处理方式

- 距离保持原尺寸，每米对应 20 个游戏单位。
- 碰撞面经过简化，可走区域附近误差在 3 厘米内，屋顶等远处在 8 厘米内。站在地面上永远碰不到的面被剔除。
- 导航网格的每条连线都用游戏里的移动代码实际走过一遍，走不通的删掉。
- 门保持敞开，通风口、百叶窗和可破坏的玻璃按已打碎处理。没有穿墙射击。
- 雷达图只有上层，核子危机、列车停放站和殒命大厦的下层用箭头标出队友高低。

## 重新编译

解压 `maps-v1-doors.tgz`，再克隆一份 dust2-web 源码，然后运行：

```sh
npm install
node --max-old-space-size=8000 scripts/fuse-maps.mjs <地图目录> <源码目录>
node --test test/cs-maps.test.mjs
npm run build
```

后面可以加地图名只编译一张。首次编译每张图需要几分钟，中间结果会存在地图目录里，之后只要几秒。
