# 游戏配乐与音效来源

## 试听与播放规则

在年味派对主菜单打开「游戏设置」，从「试听配乐」选择任意一首。关闭设置后恢复大厅配乐。其余三个入口只列出本游戏使用的曲目。首次点击、触摸或按键后才会启动音频。音乐与音效可以分别调节，拖到零即静音，重新打开开关会恢复此前的非零音量。

[玩法映射](../dist/js/recordings.js)覆盖派对的 44 项玩法。爆破在海克斯、经典和接力中只在备战与最终结算播放配乐。实战和试枪场让出音乐通道，保留脚步、枪声、环境音和击杀播报。射击声继续按射手、距离、遮挡和方位计算。录音不会让慢走或蹲行的玩家额外发出脚步声。

在线版从同源的 [音频目录](../dist/audio/recordings/) 按需加载。离线版由 [构建脚本](../duo.cjs) 内置对应曲目和音效。运行游戏无需访问素材站、Gemini 或个人账号。

## 配乐

2026 年 12 月 26 日通过 [Gemini 应用的音乐生成工具](https://support.google.com/gemini/answer/16901237?hl=zh-Hans) 分别生成以下十首纯器乐作品。曲名为游戏内使用的名称。每首取自对应的单条生成结果，经过截取、首尾短淡化和响度匹配。输出为 44.1 kHz 立体声、128 kbps MP3，目标响度约为 −19 LUFS。没有使用 MIDI 编曲或程序生成的伴奏。

配乐属于 AI 生成内容，未标注为 CC0 或公有领域。下方第三方音效的许可仅对应各自的音效文件。

| 游戏曲名与试听 | Gemini 源文件标题 | 截取区间（秒） | 使用场景 |
| --- | --- | ---: | --- |
| [灯笼开席](../dist/audio/recordings/festival.mp3) | 锣鼓笑春风 | 0.09–59.963 | 开席与年味派对大厅、一条船上、彩墨争春、集市换年礼 |
| [零点集结](../dist/audio/recordings/briefing.mp3) | 港口暗潮 | 0.042–52.4056 | 爆破大厅、选牌与回合前购买、炮塔争夺 |
| [金钩夜市](../dist/audio/recordings/lanterns.mp3) | 小巷的调皮脚步 | 0.042–52.4056 | 抢年货、年货夺金、金钩夺宝、红线找搭子、灯影戏班、冰面推壶 |
| [末班快跑](../dist/audio/recordings/gallop.mp3) | 午后的追逐戏 | 0.317–50.72 | 末班春运、元宵足球、花灯竞速、醒狮上桩、雪球别散架、年货调度站、屋脊排球 |
| [谁动了筷子](../dist/audio/recordings/mischief.mp3) | 餐桌上的小动作 | 0.145–59.5264 | 金钩夺宝大厅与商店、烫手鞭炮、大家想到一块儿、谁在演我、雾里赶集、福袋称重、鹊桥拆招、压岁钱拍卖会、见好就收 |
| [鼓楼开跳](../dist/audio/recordings/beat.mp3) | 鼓楼之下 | 0.037–64.037 | 谁偷吃了、节拍擂台 |
| [年兽出巷](../dist/audio/recordings/chase.mp3) | 巷口的急转弯 | 0.066–54.9231 | 年兽来了、年兽疑云、漏雨的祠堂、龙尾大作战 |
| [桥边春风](../dist/audio/recordings/daybreak.mp3) | 柳岸拂风 | 10.365–52.1041 | 全家福别眨眼、风筝借东风、对联修补铺、年画捉错、一夜鱼龙舞、万家灯火 |
| [热锅开张](../dist/audio/recordings/kitchen.mp3) | 灶台欢歌 | 0.159–53.4923 | 饺子大战、让个座呗、八仙桌过巷、流水席、锅盖救援队、三十六计赶大集 |
| [满堂彩](../dist/audio/recordings/finale.mp3) | 夺魁时刻 | 0.086–19.398 | 获胜和开席颁奖播放全曲，其他结算播放成品 6.974–12.224 秒的拨弦段 |

《鼓楼开跳》从首拍前约 10 毫秒开始，循环长 64 秒，共 32 个四拍小节。节拍擂台按 120 BPM 播放，谁偷吃了的两轮分别按 118 和 132 BPM 播放。播放器根据对局时间校准位置，在熄灯、亮灯、投票等阶段调整音量。关卡预告期间预解码，暂停或切换曲目会取消已失效的请求。

## 音效

[音效文件](../dist/audio/recordings/cues.mp3)共 52 段，采用 32 kHz 单声道、96 kbps MP3。下表是原始文件里的截取区间，实际播放位置见[音效时间表](../dist/js/recording-cues.js)。各段经过低频清理、峰值控制和短淡化，片段间留有 125 毫秒静音，播放时跳过间隔。

- Kenney 的 [Interface Sounds](https://kenney.nl/assets/interface-sounds) 和 [RPG Audio](https://kenney.nl/assets/rpg-audio) 均采用 CC0。使用的素材包版本见 [Interface Sounds 归档与许可](https://github.com/Calinou/kenney-interface-sounds/tree/4596a49eaf5a533948d49a47467f606bcdea70ff/addons/kenney_interface_sounds) 与 [RPG Audio 归档与许可](https://github.com/Boyquotes/kenney-rpg-audio-for-godot/tree/22eb79bb843bbcadcaa6ed119353a33265ffad11)。
- BigSoundBank 的选用页面均标明 CC0 或公有领域等效授权，允许剪辑和用于游戏。详见[站点许可](https://bigsoundbank.com/licenses.html)和下表中的单项链接。
- Charlie Huang 在 Wikimedia Commons 将两份古琴示范录音放入公有领域。各取开头的短音，用作交互反馈。
- 原有的英语击杀播报、角色笑声、环境声与部分即时反馈保留原有来源。消音武器、近战、特效和录音加载前的部分提示仍使用游戏的短音效。这些内容不包含在下表的许可范围内。

| 音效 ID | 原始文件 | 作者 | 原始区间（秒） |
| --- | --- | --- | ---: |
| `click` | Interface Sounds · `click_001.wav` | Kenney | 0–0.11 |
| `back` | Interface Sounds · `back_002.wav` | Kenney | 0–0.09 |
| `toggle` | Interface Sounds · `toggle_001.wav` | Kenney | 0–0.14 |
| `glass` | Interface Sounds · `glass_003.wav` | Kenney | 0.017–0.126 |
| `drop` | Interface Sounds · `drop_002.wav` | Kenney | 0–0.2 |
| `paper` | RPG Audio · `book_flip_1.ogg` | Kenney | 0.063–0.705 |
| `stamp` | RPG Audio · `book_close.ogg` | Kenney | 0.054–0.226 |
| `change` | RPG Audio · `handle_coins.ogg` | Kenney | 0.04–0.772 |
| `pot` | RPG Audio · `metal_pot_1.ogg` | Kenney | 0.074–0.72 |
| `latch` | RPG Audio · `metal_latch.ogg` | Kenney | 0.03–0.196 |
| `clack` | RPG Audio · `metal_click.ogg` | Kenney | 0–0.411 |
| `ring` | RPG Audio · `belt_handle_1.ogg` | Kenney | 0.008–0.226 |
| `cloth` | RPG Audio · `cloth_2.ogg` | Kenney | 0.05–0.369 |
| `block` | [Block "Meinl" in wood](https://bigsoundbank.com/block-meinl-in-wood-s0466.html) | Joseph SARDIN | 0.07–0.33 |
| `stick` | [Drumsticks #1](https://bigsoundbank.com/drumsticks-1-s1488.html) | Joseph SARDIN | 0.487–0.729 |
| `tom` | [High pitched tom, #4](https://bigsoundbank.com/high-pitched-tom-4-s2332.html) | Joseph SARDIN | 0.068–0.65 |
| `drum` | [Medium tom, #1](https://bigsoundbank.com/medium-tom-1-s2333.html) | Joseph SARDIN | 0.071–0.68 |
| `bronze` | [Gong, sweet](https://bigsoundbank.com/gong-sweet-s1482.html) | Joseph SARDIN | 0.09–1.33 |
| `gong` | [Gong, strong #2](https://bigsoundbank.com/gong-strong-2-s1484.html) | Joseph SARDIN | 0.088–1.66 |
| `roll` | [Drum roll 1 S](https://bigsoundbank.com/drum-roll-1-s-s2400.html) | Joseph SARDIN | 0.018–1.14 |
| `coin` | [Coins #1](https://bigsoundbank.com/coins-1-s0193.html) | Joseph SARDIN | 0.126–0.59 |
| `cheer` | [Applause: 150 People](https://bigsoundbank.com/applause-150-people-s0019.html) | Joseph SARDIN | 0.303–2.55 |
| `camera` | [Triggering camera](https://bigsoundbank.com/triggering-camera-s0307.html) | DenisChardonnet | 0.005–0.416 |
| `splash` | [Splash, small #2](https://bigsoundbank.com/splash-small-2-s1530.html) | Joseph SARDIN | 0.095–0.65 |
| `water` | [Splash, small #2](https://bigsoundbank.com/splash-small-2-s1530.html) | Joseph SARDIN | 0.704–1.47 |
| `crack` | [Firecrackers](https://bigsoundbank.com/firecrackers-s0919.html) | Joseph SARDIN | 0.469–0.77 |
| `train` | [Hiss of steam train #4](https://bigsoundbank.com/hiss-of-steam-train-4-s3013.html) | Joseph SARDIN | 0.447–2.03 |
| `chain` | [Medium chain #2](https://bigsoundbank.com/medium-chain-2-s0361.html) | DenisChardonnet | 0.044–0.519 |
| `bell` | [Counter bell #1](https://bigsoundbank.com/counter-bell-s0479.html) | Joseph SARDIN | 0.032–0.956 |
| `qin` | [Fanyin](https://commons.wikimedia.org/wiki/File:Fanyin.ogg) | Charlie Huang | 0.05–1.48 |
| `zither` | [Zheng diao](https://commons.wikimedia.org/wiki/File:Zheng_diao.ogg) | Charlie Huang | 0.09–1.5 |
| `parade` | [Chinese New Year on a street in London](https://bigsoundbank.com/chinese-new-year-on-a-street-in-london-s0640.html) | Joseph SARDIN | 98.44–104.64 |
| `leftSole` | [Fast Steps on Concrete](https://bigsoundbank.com/fast-steps-on-concrete-s1318.html) | Joseph SARDIN | 13.949–14.14 |
| `rightSole` | [Fast Steps on Concrete](https://bigsoundbank.com/fast-steps-on-concrete-s1318.html) | Joseph SARDIN | 14.521–14.714 |
| `landing` | [Fast Steps on Concrete](https://bigsoundbank.com/fast-steps-on-concrete-s1318.html) | Joseph SARDIN | 43.98–44.218 |
| `bolt` | [Pistol, cocking #2](https://bigsoundbank.com/pistol-cocking-2-s1985.html) | Joseph SARDIN | 0.078–0.46 |
| `magOut` | [Gun, loading #4](https://bigsoundbank.com/gun-loading-4-s1991.html) | Joseph SARDIN | 0.248–0.433 |
| `magIn` | [Gun, loading #3](https://bigsoundbank.com/gun-loading-3-s1990.html) | Joseph SARDIN | 0.37–0.67 |
| `hammer` | [Pistol, cocking hammer #1](https://bigsoundbank.com/pistol-cocking-hammer-1-s1992.html) | Joseph SARDIN | 0.078–0.224 |
| `casing` | [Cartridge case 5.56mm on concrete #2](https://bigsoundbank.com/bullet-case-5-56mm-on-concrete-2-s1362.html) | Joseph SARDIN | 0.048–0.456 |
| `pane` | [Glass Burst](https://bigsoundbank.com/glass-burst-s0148.html) | Joseph SARDIN | 0.014–0.896 |
| `burstFar` | [Explosion far Away #1](https://bigsoundbank.com/explosion-far-away-s1023.html) | Joseph SARDIN | 0.021–1.007 |
| `nine` | [Shot in .357 Magnum 9mm](https://bigsoundbank.com/shot-in-357-magnum-9-mm-s0438.html) | Joseph SARDIN | 0.009–0.236 |
| `bigShot` | [Shot in .357 Magnum 9mm](https://bigsoundbank.com/shot-in-357-magnum-9-mm-s0438.html) | Joseph SARDIN | 0.009–0.387 |
| `shortAuto` | [Shot Beretta M12 9mm](https://bigsoundbank.com/shot-beretta-m12-9-mm-s0437.html) | Joseph SARDIN | 0.004–0.166 |
| `rifleShot` | [Rifle: Shot #2](https://bigsoundbank.com/rifle-shot-2-s2854.html) | Joseph SARDIN | 0.068–0.347 |
| `woodShot` | [Shot of Winchester Magnum XTR](https://bigsoundbank.com/shot-of-winchester-magnum-xtr-s0397.html) | Joseph SARDIN | 1.021–1.366 |
| `scopeShot` | [Shot of Winchester Magnum XTR](https://bigsoundbank.com/shot-of-winchester-magnum-xtr-s0397.html) | Joseph SARDIN | 1.021–1.69 |
| `buckshot` | [Rifle: Shot #1](https://bigsoundbank.com/rifle-shot-1-s2853.html) | Joseph SARDIN | 0.058–0.521 |
| `heavyShot` | [Shotgun: Shots](https://bigsoundbank.com/shotgun-shots-s0532.html) | Joseph SARDIN | 2.478–2.755 |
| `coreTick` | [Speaking clock, beep #2](https://bigsoundbank.com/speaking-clock-beep-2-s2647.html) | Joseph SARDIN | 0.22–0.375 |
| `coreAlert` | [Hourly Bips #3](https://bigsoundbank.com/hourly-bips-3-s1629.html) | Joseph SARDIN | 0.995–1.12 |

### 爆破音效的混音

晶核装好后每秒单响，最后三秒改为双响。双响由同一段报时音间隔 45 毫秒放两次组成。此时回合倒数不再另外出声，攻防结束后停止报时。

八类普通枪声使用实录素材。为保留近距离冲击感，以下片段已在导出时混入第二份录音。每次开火只播放一个空间声源，避免额外叠加居中的枪声。

| 成品 | 叠加录音 | 叠加录音相对速度 |
| --- | --- | ---: |
| burstFar | bigShot | 0.92 |
| rifleShot | shortAuto | 1.09 |
| woodShot | nine | 0.88 |
| scopeShot | bigShot | 0.76 |
| buckshot | shortAuto | 0.79 |
| heavyShot | nine | 0.79 |

装填和射击由[爆破音效控制器](../dist/js/port-sound.js)触发。退匣、插匣、空仓拉栓、单发装填和拔销分别对应实际动作。脚步按移动距离交替播放两个片段，落地使用独立片段。
