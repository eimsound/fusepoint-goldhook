# 年味图鉴和 Blender 源文件

在桌面浏览器中打开 [离线图鉴](../standalone/Models-3D.html)。可逐个选择角色，切换正面、左侧、右侧、背面、顶部和底部视图，也能拖动旋转、滚轮缩放、切换线框或自转。将 `index.html` 和其余五个 HTML 文件放在同一个目录，即可在大厅、图鉴和游戏之间切换。用项目服务器访问时，图鉴路径为 `/models.html`。

## 模型清单

| 场景文件 | 内容 | 运行时 |
| --- | --- | --- |
| [cast.blend](studio/cast.blend) | 12 个角色，每人 2,116 至 5,932 个三角面，使用 56 个骨骼节点 | `kit/character.js`、`kit/relatives.js` |
| [cast-idle.blend](studio/cast-idle.blend) · [GLB](studio/cast-idle.glb) | 12 套独立的骨骼待机动作，每套 8 秒 | `kit/idle.js` |
| [town.blend](studio/town.blend) | 66 个建筑、摊位、年货、交通工具、矿车组件、港区设施和饺子兵等网格 | `kit/town.js`、`feast/views/dumpling/soldiers.js` |
| [party.blend](studio/party.blend) | 七关共用的 39 个模型与效果网格，包括戏楼、赛门、锦鲤灯、竹马和炮塔 | `classic/sculpt.js`、`classic/pieces.js` |
| [lantern.blend](studio/lantern.blend) · [GLB](studio/lantern.glb) | 102 个网格，涵盖爆破、街区、饭桌、春运、庆典和矿洞 | `kit/lantern.js` |
| [gather.blend](studio/gather.blend) · [GLB](studio/gather.glb) | 团建 30 关的 72 个独立网格，包括醒狮、天平、锅盖、道岔、冰壶与灯楼 | `gather/views/workshop.js`、`gather/views/showcase.js` |
| [districts.blend](studio/districts.blend) | 三张爆破地图的可编辑场景 | `fuse-map.js`、`fuse3d/` |
| [armory.blend](studio/armory.blend) | 黑铁武器库，34 款枪械、短刃、电击器和 5 种投掷物 | `art/armory.js`、`fuse3d/armory.js` |
| [beast.blend](studio/beast.blend) | 年兽，12,984 个三角面，46 个骨骼节点 | `feast/views/nian/beast.js` |

角色、年兽沿游戏的 +X 朝前，建筑沿 +Z 临街。Blender 使用 Z 向上，游戏使用 Y 向上。场景打开时默认隐藏叠加层，按 Shift + Alt + Z 可切换骨架和编辑辅助显示。贴图已打包。要同时看顶点色和贴图，可用材质预览模式。模型库都有同名的 GLB 互换文件。三张地图共用一个多场景 Blender 工程。

角色和年兽以静止绑定姿势导出。比赛状态驱动跑步、跌倒、投掷、年兽四足落点、鬃毛弹性和受击效果。饺子兵按网格顶点携带部位、队色、表面类型三个标记，游戏按兵种进行实例化。三轮车、姥姥、矿车等模型的可动件保留各自枢轴，图鉴中可以单独检查。

## 团建关道具

[团建道具库](studio/gather.blend)保留道具的运动枢轴。狮头、下颌和狮身能独立运动，天平的秤杆和两只秤盘随称重结果倾斜。舞龙、花砖和福袋通过逐面标记切换颜色，金边和五官保持原色。可以在[图鉴中查看醒狮头](../standalone/Models-3D.html#gather-lionHead)，或从破冰、游艺、谜坊、救场、过招、赶集六个分类挑选模型。

在项目根目录运行以下命令可单独更新。建模脚本复用 `lantern.py` 的网格工具，第二步从刚导出的工程渲染 6 列 5 行透明图集，供大厅和选关界面使用。

```sh
GLB=1 blender -b --factory-startup -t 6 --python-exit-code 1 -P art/gather.py
blender -b --factory-startup -t 6 --python-exit-code 1 -P art/gather_icons.py
node --test test/gather/presentation.test.mjs
npm run build
```

## 新道具与爆破地图

[黑铁武器库](studio/armory.blend)按物品分为 41 个集合。编辑 [armory.py](armory.py) 后在项目根目录运行 `blender -b --factory-startup -t 4 --python-exit-code 1 -P art/armory.py`，同时生成 Blender 工程和游戏网格。商店、第一人称、角色持枪及地面掉落复用同一份网格。模型以握把为原点，枪身、弹匣和枪机分开运动。角色使用各自的肩、肘、手腕关节定位，队色只在袖口高亮。

[道具库](studio/lantern.blend)按网格排在同一场景中。图鉴可查看其中 101 件，另有一件仅用于阴影。可直接看[锦鲤步枪](../docs/shots/lantern-rifle.png)和[祥云号机车](../docs/shots/lantern-train.png)。`lantern.py` 建立轮廓、花纹、顶点色和运动标记，`dist/js/kit/lantern.js` 负责解码。道具库中的摆放和缩放方便审阅，游戏按网格局部原点挂接各部件。

[地图工程](studio/districts.blend)在右上角切换[花火号甲板](../docs/shots/atlas-deck.png)、[流金沙城](../docs/shots/atlas-oasis.png)和[花钟小镇](../docs/shots/atlas-bells.png)。每张图分为场地、建筑、索具、远景、目标和灯光相机六个集合。地面和标字用于审阅，实战的地面材质、指引和照明由游戏绘制。

先修改 `dist/js/fuse-map.js` 的碰撞范围和目标点，必要时调整 `fuse3d/yard.js` 和 `skyline.js` 中的摆放。`layout.mjs` 读取游戏使用的同一组变换。`districts.py` 从道具库和街景库取出网格，按每米 20 个游戏单位重建三张图。手动移动地图工程中的物体不会回写游戏。

## 共用角色

在 [Blender 待机工程](studio/cast-idle.blend) 中按空格播放全员动作。第 1 到 240 帧按每秒 30 帧循环，第 241 帧是给插值使用的首帧副本。要检查单个角色，可以在[离线图鉴](../standalone/Models-3D.html#naiwa)暂停或拖动进度条，再旋转视角或打开线框。点击「原始站姿」回到绑定姿势。系统开启减少动态效果时，图鉴默认暂停。

动作曲线放在 [idle.js](../dist/js/kit/idle.js)。游戏、图鉴和 Blender 使用相同的局部关节旋转。比赛中跑跳、搬运和指定姿势优先，矿车和持枪角色保留专用手部控制。奶娃的下巴、眼睑和前臂由 `laugh`、`lidL/R` 和 `hugL/R` 驱动，口腔与眼睑网格见 [frog.py](frog.py)。

奶娃的[待机笑声](../dist/audio/naiwa-laugh.mp3)剪自 [naiwa.meme 的《奶蛙大笑原版》](https://naiwa.meme/video/v066/)，保留原来的音调和两轮笑声之间的吸气。音轨含前后停顿，全长 8 秒。图鉴中可点击「开启笑声」从头试听。游戏只为本机角色播放，跟随音效开关。Blender 工程已内嵌音轨，GLB 仅含模型和动作。外部素材的商业发行授权尚未核实。

调整动作后运行 `GLB=1 blender -b --python-exit-code 1 -P art/idle.py` 从静态工程重新生成待机工程与 GLB，再用 `node duo.cjs` 更新离线版。`node --test test/cast-idle.test.mjs` 检查落脚、循环、游戏与图鉴的一致性以及动作切换。

[静态多角度检查图](../docs/shots/cast-angles.png) 的各列依次为正面、左右两侧、背面、顶部、底部、仰视和两个斜视角。角色排序与游戏一致。

角色图集保留 `paint/` 下的原始像素图。`costume.py` 在导出时为头顶、下颌、鞋底、衣摆内衬和衣袖等表面生成独立的 UV 区域。最终的 912 × 240 贴图内嵌在 Blender、GLB 和游戏数据里。手肘和手腕的绑定位置由各角色的袖口和手部位置确定，衣摆前后缘分别绑定。

在项目根目录运行 `blender -b --python-exit-code 1 -P art/check_cast.py` 检查静止网格的开口、面朝向、单个部件的自交、部件连接、贴图和权重。相邻部件在连接处允许相互嵌入。再运行 `node --test test/cast-surfaces.test.mjs` 检查打包后的三角面、UV 和绑定位置。

后续游戏沿用同一套 12 位角色。以 `dist/js/cast.js` 的顺序和 ID 保存玩家选择，角色网格、骨骼、贴图由 `art/cast.py`、`art/rig.json` 和 `art/paint/` 统一维护。大肥鱼和奶娃各自保留独立条目。

玩家使用 `kit/character.js` 的 `Hero`。观众按角色分批绘制，复用 `kit/relatives.js` 中的 `relative` 和 `costume`。同一角色的玩家各自控制骨骼和表情。选角、投票和排名头像均来自 `art/proof.py` 对同一模型的渲染。切换关卡仅释放实例及私有材质，保留共享几何与贴图。

## 美术来源

蓝发双马尾的 OC 叫 Miro，银白发环辫的 OC 叫 MIE。造型依据本次提供的角色原稿及确认的 Q 版三视图。大肥鱼、Gemini、Claude、Grok、千问、Kimi、GLM 和豆奶参考用户上传的 [BKSLXM 三视图](https://x.com/BKSLXM/status/2128125327897759786) 与相关同人形象。另有 [GPT 的龙角设定](https://aigengtu.com/zh/meme/4028) 和独立的 [奶娃](https://naiwahub.com/zh/memes/dot-naiwa-0005)。豆奶的饭碗、奶娃的蛙形以及两位 OC 的发饰分别保留。

`paint/` 下的 12 张角色像素图集经过 UV 边缘扩色。脸、发束和衣褶由三视图分区取色。建筑、年货、饺子兵使用 `town.py` 生成的 128 × 128 图集与逐面色。主画面关闭抗锯齿，按画质选择约 320、400、512 像素的长边，按设备比例调整后用最近邻放大。文字与触控控件保持屏幕分辨率。

## 重新导出

原始工程使用 Blender 4.3.2。新版角色已在 Blender 5.3.1 导出验证，建议用该版本打开。构建使用 Node.js 22 或更高版本，首次运行 `npm ci`。以下命令将覆盖生成的 .blend、.glb、游戏网格数据、图鉴头像和模型审阅图。手工调整 .blend 后请另存，并将要保留的改动同步到建模脚本或单独维护副本。

```sh
set -e
for name in cast idle town beast party lantern gather gather_icons proof
do
  GLB=1 blender -b -t 6 --python-exit-code 1 -P "art/$name.py"
done
PREVIEWS=1 blender -b --factory-startup -t 6 --python-exit-code 1 -P art/districts.py
npm run build
npm test
```

`cast.py` 定义角色轮廓、发束、服装和附件。七关的道具和建筑在 `party.py`，可查看 [模型渲染图](../docs/shots/party-pieces.png) 和 [炮塔线框](../docs/shots/party-fort.png)。`pavilion.py` 定义两套场景共用的屋顶、立柱和纹样。街道建筑在 `town.py`，物品在 `wares.py`，饺子兵及年街小景在 `supper.py`。年兽由 `beast.py` 和 `beast.json` 定义。需要先导出街景图集，再生成年兽。共用的 `studio.py` 建立 Blender 网格、顶点色、UV、骨架和权重，将每个网格的顶点及索引写入 `dist/js/art/`。离线 HTML 直接内嵌这些数据，无须下载模型。图鉴和游戏共用同一解码器。

`proof.py` 用 Blender Cycles 正交相机从 .blend 重新渲染 [两位 OC](../docs/shots/oc-mesh.png)、[大肥鱼与 Gemini](../docs/shots/cast-mesh.png)、[年兽](../docs/shots/lion.png)、[雪街](../docs/shots/snow-town.png)、[年货](../docs/shots/wares.png)和[饺子兵](../docs/shots/army.png)。[对局截图](../docs/shots/game.png)来自浏览器。部分地形、站台、餐桌小件、液面和粒子效果仍由游戏运行时绘制。

要看全部角色转身，可用 `TURNTABLE=/tmp/year-cast blender -b -t 6 --python-exit-code 1 -P art/proof.py` 渲染 96 帧。脚本会在指定目录内写入 000.png 到 095.png，同时刷新模型审阅图和选角头像。每帧都围绕角色自身的竖轴旋转真实网格。按每秒 16 帧播放，一次转身为 6 秒。
