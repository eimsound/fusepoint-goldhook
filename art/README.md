# 年味图鉴和 Blender 源文件

在桌面浏览器中打开 [离线图鉴](../standalone/Models-3D.html)。图鉴直接读取游戏网格，可拖动、滚轮缩放、看正侧背面、切换线框或自转。将五个 HTML 文件放在同一个目录，图鉴顶部的四个入口就能进入对应游戏。用项目服务器访问时，图鉴路径为 `/models.html`。

## 模型清单

| 场景文件 | 内容 | 运行时 |
| --- | --- | --- |
| [cast.blend](studio/cast.blend) | 12 个角色，每人 1,140 至 5,172 个三角面，使用 52 个骨骼节点 | `kit/character.js`、`kit/relatives.js` |
| [town.blend](studio/town.blend) | 66 个建筑、摊位、年货、交通工具、矿车组件、港区设施和饺子兵等网格 | `kit/town.js`、`feast/views/dumpling/soldiers.js` |
| [party.blend](studio/party.blend) | 七关共用的 39 个模型与效果网格，包括戏楼、赛门、锦鲤灯、竹马和炮塔 | `classic/sculpt.js`、`classic/pieces.js` |
| [beast.blend](studio/beast.blend) | 年兽，12,984 个三角面，46 个骨骼节点 | `feast/views/nian/beast.js` |

角色、年兽沿游戏的 +X 朝前，建筑沿 +Z 临街。Blender 使用 Z 向上，游戏使用 Y 向上。场景打开时默认隐藏叠加层，按 Shift + Alt + Z 可切换骨架和编辑辅助显示。贴图已打包。要同时看顶点色和贴图，可用材质预览模式。每个场景有同名的 GLB 互换文件。

角色和年兽以静止绑定姿势导出。比赛状态驱动跑步、跌倒、投掷、年兽四足落点、鬃毛弹性和受击效果。饺子兵按网格顶点携带部位、队色、表面类型三个标记，游戏按兵种进行实例化。三轮车、姥姥、矿车等模型的可动件保留各自枢轴，图鉴中可以单独检查。

## 共用角色

后续游戏沿用同一套 12 位角色。以 `dist/js/cast.js` 的顺序和 ID 保存玩家选择，角色网格、骨骼、贴图由 `art/cast.py`、`art/rig.json` 和 `art/paint/` 统一维护。大肥鱼和奶娃各自保留独立条目。

玩家使用 `kit/character.js` 的 `Hero`。观众按角色分批绘制，复用 `kit/relatives.js` 中的 `relative` 和 `costume`。同一角色的玩家各自控制骨骼和表情。选角、投票和排名头像均来自 `art/proof.py` 对同一模型的渲染。切换关卡仅释放实例及私有材质，保留共享几何与贴图。

## 美术来源

两位 OC 暂用「蓝缎双尾」和「银发环辫」作显示名。造型依据本次提供的角色原稿及确认的 Q 版三视图。大肥鱼、Gemini、Claude、Grok、千问、Kimi、GLM 和豆奶参考用户上传的 [BKSLXM 三视图](https://x.com/BKSLXM/status/2128125327897759786) 与相关同人形象。另有 [GPT 的龙角设定](https://aigengtu.com/zh/meme/4028) 和独立的 [奶娃](https://naiwahub.com/zh/memes/dot-naiwa-0005)。豆奶的饭碗、奶娃的蛙形以及两位 OC 的发饰分别保留。

`paint/` 下的 12 张角色像素图集经过 UV 边缘扩色。脸、发束和衣褶由三视图分区取色。建筑、年货、饺子兵使用 `town.py` 生成的 128 × 128 图集与逐面色。主画面关闭抗锯齿，按画质选择约 320、400、512 像素的长边，按设备比例调整后用最近邻放大。文字与触控控件保持屏幕分辨率。

## 重新导出

在项目根目录使用 Blender 4.3.2 和 Node.js 22 或更高版本。首次构建运行 `npm ci`。以下命令将覆盖生成的 .blend、.glb、游戏网格数据、图鉴头像和模型审阅图。手工调整 .blend 后请另存，并将要保留的改动同步到建模脚本或单独维护副本。

```sh
set -e
for name in cast town beast party proof
do
  GLB=1 blender -b -t 6 --python-exit-code 1 -P "art/$name.py"
done
npm run build
npm test
```

`cast.py` 定义角色轮廓、发束、服装和附件。七关的道具和建筑在 `party.py`，可查看 [模型渲染图](../docs/shots/party-pieces.png) 和 [炮塔线框](../docs/shots/party-fort.png)。`pavilion.py` 定义两套场景共用的屋顶、立柱和纹样。街道建筑在 `town.py`，物品在 `wares.py`，饺子兵及年街小景在 `supper.py`。年兽由 `beast.py` 和 `beast.json` 定义。需要先导出街景图集，再生成年兽。共用的 `studio.py` 建立 Blender 网格、顶点色、UV、骨架和权重，将每个网格的顶点及索引写入 `dist/js/art/`。离线 HTML 直接内嵌这些数据，无须下载模型。图鉴和游戏共用同一解码器。

`proof.py` 用 Blender Cycles 正交相机从 .blend 重新渲染 [两位 OC](../docs/shots/oc-mesh.png)、[大肥鱼与 Gemini](../docs/shots/cast-mesh.png)、[年兽](../docs/shots/lion.png)、[雪街](../docs/shots/snow-town.png)、[年货](../docs/shots/wares.png)和[饺子兵](../docs/shots/army.png)。[对局截图](../docs/shots/game.png)来自浏览器。部分地形、餐桌器具、车辆、矿石、第一人称手部和动态特效仍沿用游戏原有绘制逻辑。

要看全部角色转身，可用 `TURNTABLE=/tmp/year-cast blender -b -t 6 --python-exit-code 1 -P art/proof.py` 渲染 96 帧。脚本会在指定目录内写入 000.png 到 095.png，同时刷新模型审阅图和选角头像。每帧都围绕角色自身的竖轴旋转真实网格。按每秒 16 帧播放，一次转身为 6 秒。
