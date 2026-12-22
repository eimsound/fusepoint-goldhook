# 海克斯爆破九图适配

从「练习设置」或房主的「房间规则」点选地图。开局后只加载所选地图的场景包。同一队伍换边后从另一侧出生，地图保持不变。地址参数如 `fuse.html?map=de_dust2` 可以预选地图。

## 来源和范围

工程使用本地提供的 [ETO-ze/dust2-web](https://github.com/ETO-ze/dust2-web/tree/f3eed8d) 版本 `f3eed8d`。原作者的 MIT 声明及第三方说明随地图包提供，见 [NOTICES.txt](../dist/fuse-maps/NOTICES.txt)。原地图几何与相关内容的权利属于 Valve 和各原作者。项目与 Valve 无隶属关系。

- `client/map-repairs` 提供 MRF1 网格、顶点色、道具纹理图集和可见区域。运行时按原坐标和 UV 解码独立片段，按毫米坐标还原 `paint` 中的替换网格。缺少基础贴图的部分复用该图已有的饰面。依赖基础模型索引的删面和重新着色无法单独应用。
- `client/map-finishes`、`client/flat-skies`、`shared/performance-skies.json` 与 `scripts/maps/mode-previews` 提供各地图的表面纹理、天空和选图预览。原文件保持不变。
- `shared/bomb-zones-data.js`、`shared/map-data.js` 和 `server/data/team-rounds` 提供包点范围、沙二导航节点、双阵营出生位置和实战轨迹。转换时保留米制比例，每米对应 20 个游戏单位。九图基础射程为 90 米。
- 当前源目录没有各图的 `map.gltf`、`map.bin`、`physics.f32` 和 `nav.json`。适配器按一米水平网格推算可走表面和分层连接，用修补网格的垂直面裁剪通行区域，为缺失墙体和地面补建表面。角色、机器人、射线、小地图共用这份地形。射线另行检测墙面三角形、低掩体与上下层楼板，按射手和目标的跳跃高度、下蹲程度计算命中。门窗、掩体、天桥、陡坡、楼梯及场景外轮廓可能有偏差。部分装饰可能悬空或与碰撞边界不同。

## 构建与检查

已生成的游戏可直接运行。仅在替换本地素材后需要重新编译。将源目录保留在项目根目录的 `dust2-web`，在有 NumPy 和 SciPy 的 Python 3.10 或更新环境下运行以下命令。

```sh
python scripts/fuse-districts.py
node --test test/hex.test.mjs test/fuse.test.mjs test/armory.test.mjs
node duo.cjs
```

地形写入 `dist/js/art/districts.js`，场景与材质写入 `dist/fuse-maps`。构建时会复制到 `standalone/fuse-maps`，离线版需保留该目录与 HTML 的相对位置。多人房间请让服务器和浏览器加载同一版地形。
