# 分屏卡丁车 · pitparty

每间房 1–4 辆车，可加入电脑。每人用自己的设备开一辆车，分屏能看到对手的视角。房主在准备区选赛道、模式和圈数。车库可选 6 种车型和 9 位车手，车手不能重复。

## 手动驾驶

| 操作 | 键盘 | 触屏 |
| --- | --- | --- |
| 加速 | 按住 ↑ 或 W | 按住油门 |
| 转向 | ← → 或 A D | 点按、长按左右键，或按住赛道左右划动调节转向幅度 |
| 刹车与倒车 | ↓ 或 S | 刹车键，停下后继续按住可倒车 |
| 漂移 | 加速后转弯时按住 Shift，蓄满一格再松开 | 左手转向，右手从油门滑到漂移可继续给油，滑回油门释放漂移 |
| 道具与复位 | 空格用道具，R 回到上一检查点 | 点道具或回到赛道 |

每次起跑默认手动。可在当局打开自动油门，转弯、刹车和漂移仍要自己操作。失焦、切到后台、打开弹窗、横竖屏切换和回座都会释放操作并关闭自动油门。只给油门会冲出赛道或撞上护栏。熔岩工厂等赛道的护栏会减速，车头仍由玩家控制。倒车以车尾的移动方向为准，车头会向相反方向摆动。

## 对战与计时

| 房间选项 | 玩法 |
| --- | --- |
| `map` | 落日峡谷 `kiln`、月光海湾 `islet`、秋林山谷 `glen`、熔岩工厂 `sprue`、霓虹高架 `neon`、余烬矿场 `ember`、星尘环道 `prism`。 |
| `trial=false` | 道具竞速。用 `laps` 选 1–3 圈，`pace` 选休闲 `club` 或竞技 `pro`。第一辆冲线的车获得 1 房间分。 |
| `trial=true` | 仅限单人，固定地形跑一圈，无道具箱。裁判记录三段分时。完整跑完可在下次挑战本机最快影子车。 |

每圈限时 105 秒。所有真人冲线或首车冲线满 15 秒也会收车。只有 `time>0` 才算冲线。其余车辆按赛道进度排列，结果页和分享战报均显示“未冲线”，没有名次和分数，不会刷新纪录。

新纪录按赛道保存在当前浏览器 `star.kart.clock.2.<map>`。若只有旧版 `clock.1` 纪录，车库会显示旧计时供参考，分段比较和影子回放只使用新版。途中丢失输入或回座时轨迹可能不完整，该局不写入个人最佳。旧自动油门和转向辅助偏好会在加载时清除。

## 从输入到裁判

- [房间](../../../games/partyplus.py) 中的 `PitPartyGame` 校验选项、名册、房间分和输入。启动前需要可执行的 Node 和 [裁判包](../../../vendors/partyplus/race.cjs)。每场一个进程，仅通过标准输入输出通信。每个大厅进程最多并行六场。所有真人离线超过 25 秒时结束比赛并回收子进程。
- [比赛界面](../../../static/js/g_kart.js) 和 [横竖屏样式](../../../static/css/kart.css) 负责控制与视图。准备区用 `Hub.sendAction("garage",{cartId:"drifter",charId:"fern"})`。赛中用 `Hub.sendRaw({type:"drive",seed:g.seed,s:-1,g:true,b:false,d:true,item:false,reset:false})` 加油左漂，`g` 即 `Hub.getState().game`。左为 −1，右为 +1。[裁判](../../../vendors/partyplus/worker.ts) 在入口处换算成世界坐标的正负偏航。旧客户端的 `assist` 字段会被忽略。
- 浏览器每 150 毫秒重发状态。房间以 20 Hz 采样，同一帧内的短按最多保留一次。显式 `release`、离线或输入超过 750 毫秒未更新时，车手保持真人身份，车辆松油归中并减速至停。只有开局已分配为电脑的车辆才使用 [电脑驾驶逻辑](../../../vendors/partyplus/virgilvox/pit-party/sim/ai.ts)。
- [车辆物理](../../../vendors/partyplus/virgilvox/pit-party/sim/physics.ts) 以 60 Hz 运行。客户端按 `seed` 和 `seq` 丢弃旧帧。`cars` 使用 `roster` 原始顺序，分屏只调整显示顺序，青色边框内为自己的车。修改字段需同步 [字段表](../../../vendors/partyplus/wire.ts)。
- [WebGL2 渲染器](../../../vendors/partyplus/virgilvox/pit-party/engine/scene.ts) 和 [Canvas 轻量渲染器](../../../vendors/partyplus/road.ts) 共用 [追车镜头](../../../vendors/partyplus/virgilvox/pit-party/engine/chase.ts)，每格独立跟随对应车头。图形上下文丢失会切到轻量透视画面，房间和赛车位置保留。
- 按 [构建说明](../../../vendors/partyplus/README.md)，在 `vendors/partyplus` 下执行 `npm ci --ignore-scripts` 和 `node build.cjs`。裁判包与 [客户端包](../../../static/packs/partyplus/race.js) 要成对更新，修改 `g_kart.js` 导入版本号并保留 [许可](../../../static/packs/partyplus/LICENSE.txt)。

## 复测

在项目根目录执行。浏览器测试需 Playwright Core、本机 Chrome，另开终端运行 `python3 run.py 15929`。可用 `HOST` 指定其他回环端口，`OUT` 指定证据目录。

```sh
python3 -m unittest discover -s tests -p 'test_kart_trial.py'
N=4 PACE=pro MODES=left,right,backLeft,backRight,reverse,reset,lost,release,counter,cpu,idle,straight,pedal,trial,rejoin,race,drift,lap node qa/test_kart_engine.cjs
WEBGL=1 node qa/kart_controls.cjs
FLAT=1 DEVICE=phone node qa/kart_controls.cjs
KEYS=1 DEVICE=side node qa/kart_view.cjs sprue neon ember islet glen kiln prism
RECONNECT=1 node qa/kart_play.cjs trial
LOSS=1 node qa/kart_play.cjs race
FLAT=1 node qa/kart_play.cjs grip
FLAT=1 node qa/kart_timeout.cjs trial players cpu
```

[裁判测试](../../../qa/test_kart_engine.cjs) 跑 7 图 × 4 组车手 × 18 种场景。只给油门、空闲和中断驾驶等场景预期未冲线。用于完赛的 [测试驾驶策略](../../../qa/kart_driver.cjs) 只在 QA 目录中使用。

[方向与镜头](../../../qa/kart_controls.cjs) 检查正反左右、护栏和多视角投影，可加 `BROWSER=webkit` 或 `BROWSER=firefox`。[横屏路测](../../../qa/kart_view.cjs) 的 `KEYS=1` 使用实际按键通过首弯。[浏览器实战](../../../qa/kart_play.cjs) 检查计时、影子、分屏、道具、双指漂移、横竖屏和回座。`LOSS=1` 需要 WebGL2，比赛中会模拟渲染上下文丢失。[超时路测](../../../qa/kart_timeout.cjs) 跑完单人计时、四个独立真人席位和对电脑三场，只给油门，检查未冲线标记、分数、纪录和下载的 PNG 战报。

[返回游戏索引](../../README.md)
