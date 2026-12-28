# 无人机前线（drones）

大厅的实体房间支持 1–4 人，单人对战电脑。三人以上自动用 `compass-rose` 四方雪原，缺席补电脑。两席地图包括河谷、沙海、灰烬荒原、寒霜和试验场。`random` 从这五张里选，`wild` 生成新的 108 格对称地图。

## 开局和胜负

- `mode=relay` 为默认占点局。每个独占的中继站每秒加一分，争夺时暂停。步兵占点快，矿车不占点。先到 75 分或击毁敌方全部总部获胜。`classic` 直接攻防，不生成站点和补给。
- `sight=open / fog` 切换全图和战争迷雾。前者依然保留林地狙击手的隐蔽。`tempo=rapid / standard` 控制生产速度，双倍生产不影响游戏时钟。
- `opener` 有 `blitz / airwing / industry` 三种，电脑 `level` 有 `easy / normal / hard`。`limit` 是 120、300 或 600 秒。超时依次比较存活、站点得分、实际总部耐久和击毁数，仍相同判平。胜者大厅加 1 分。

## 源码与协议

[房间](../../../games/drones_room.py) 继承 [Match](../../../games/arena_base.py)。每局一个独立 [Node 进程](../../../vendors/drones.cjs)，单服务限 12 局。[TypeScript 入口](../../../vendors/drones-worker.ts) 对接 Apache-2.0 规则库，[完整源码与构建命令](../../../static/packs/arena/sources.zip) 随游戏发布。每个战场每秒运行 10 步，首次只发地图，不推进时钟。`game.info.limit` 和 `tick` 的单位都是 0.1 秒。

[交互层](../../../static/js/g_drones.js) 根据 `game.field` 生成菜单并监听同 `rid` 的 `battle` 包。[场景](../../../static/js/drone_map.js) 缓存地形与单位图，回放和战报复用同一画法。[样式](../../../static/css/drones.css) 按屏宽和高度排列。战局开始会重置本地回放，重连只接续本方最新视野。

- 命令附 `rid`。`order / cancel` 的 `key` 取自 `field.units / bases`。建筑附 `x,y` 表示手动选址。`cmd / stop` 用 `group=all / land / air / pick`，自选编队还要 `ids`。`cmd` 需坐标，选中敌人可附 `target`。`rally` 设集结点，`support` 的 `key` 可选 `emp / barrage / droppod / hammer` 并附坐标。所有资源、冷却和视野由服务端验证。
- 每席有独立 `views[i]`，通过 `Room.push_frame(only=pid)` 推送。连回房间也只能读这一席。`side[i]` 依次是总部百分比、站点分、击毁数、矿石、占领次数、补给数、生产数、损失、累计采矿、总部耐久。迷雾局结束前只公开敌方总部和计分。`vis` 每格两位、低位在前，值 0 未探索、1 已探索、2 可见。
- `ents` 的每行是实体 ID、席位、类型、世界 x/y、耐久百分比、建筑边长、角度、空中标志、眩晕标志及可选军衔。迷雾局的单位、建筑、特效、采空矿点先过滤，再传给浏览器。公开信息包括总部、中继站、落点预警和补给箱。禁止用全房广播替代逐席发送。
- 单人可暂停，断线自动暂停，重连后手动恢复。全员离线超过 90 秒后结束。离开房间、切换游戏和再开一局均须回收原裁判。

## 参赛判定

[战场裁判](../../../vendors/drones-worker.ts) 核对指令后记录实际参战的阵营。进攻、移动进攻、生产、开工或呼叫支援均可。拖动视野、设置集结点、被拒绝的命令以及基地自行反击都不算参战。若原本领先的一方从未下达有效命令，裁判返回 `reason: "idle"`，[房间](../../../games/drones_room.py) 只保留战场统计，不发胜场。

## 手感与复测

点地图移动或集火，拖动平移，双指或滚轮缩放。点站点字母、玩家名或小地图定位。框选分兵，点队列退款。键盘 1 / 2 / 3 切全军、陆军、空军，Shift 拖框加选，H 回基地，F 看全图，R 设旗，X 待命，V 回防。单人可按空格暂停或继续，鼠标切换兵种后也能直接按空格。用 Tab 选中按钮时，空格执行该按钮的操作。横屏用地图下沿的指令按钮打开快捷命令，或点地图名旁的问号。

在小地图直接点按可切换视野。主地图上按住约 315 毫秒出现放大镜，移动准星查看是集火、派兵、选中还是设定位置，松手下令，移出地图再松手取消。直接拖动仍为平移。放大镜只截取本席位已经渲染的画面，不读取额外视野。界面根据 `intent()` 做命中预览，生效与否由服务器决定。

「编队」里能把当前选择存入三个小队。点队名选队，再点一次定位整队。电脑按 Shift 加 4、5 或 6 存入对应小队，单按数字选择。`sessionStorage` 的 `dr-squads-v1` 只记录局号、座号与单位 ID，同一标签页重连后仍需重新选队。每次收到战况都要剔除已阵亡或不属于本人的单位。换局不得沿用旧编队，也不应补发中断的指令。

在项目根目录执行。实战脚本需另开本机 `python3 run.py 15929`，并提供 Chrome 和 playwright-core。

```sh
python3 -m unittest discover -s tests -p 'test_frontline.py'
node qa/arcade_focus.cjs drones
node qa/precision_play.cjs drones
node qa/drone_trials.cjs
node qa/drone_play.cjs clock reach rush solo ffa night assault
```

[操作回归脚本](../../../qa/precision_play.cjs) 验证小屏触摸和键盘指挥同样的单位，覆盖四种视口、取消手势、离线回座、刷新与再开局。[实战脚本](../../../qa/drone_play.cjs) 可按需传入部分场景，例如 `clock reach solo rush`。输出默认在 `qa-results`，可用 `OUT` 指定空目录。

复查全图模式四角的点选、补给倒计时、暂停后时钟、收起小地图、手机旋屏和两端计分。真人超时局约 120 秒，验证计时不要缩短生产服时钟。

[返回游戏索引](../../README.md)
