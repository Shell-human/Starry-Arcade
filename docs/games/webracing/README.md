# 桌面飞车 · webracing

1–4 名玩家同场竞赛，共四辆车。起跑时的空位交给电脑，玩家断线后原车会滑行至停下，电脑不会接手。房主在准备区选择六条赛道、正向或逆向，以及轻松、标准、挑战三档电脑难度。开赛后规则锁定。

| 玩法 | 赛制 | 驾驶提示 |
| --- | --- | --- |
| `classic` 竞速 | 1、3、5 圈。首车冲线后，后车分别还有 4、8、12 秒。都冲线就提前结束。 | 贴近前车利用尾流，驶过箭头加速。入弯松油，车头对准出口再给油。 |
| `survival` 末位淘汰 | 发车 22 秒后淘汰末位，再每 18 秒淘汰一辆。 | 剩 5 秒时末位提示变红。淘汰后可以观战。 |
| `collect` 集星赛 | 发车后 60 秒内比星星数，同分按赛道进度排名。 | 距离星星最近的车获得它。星星 8 秒后重新出现。 |

## 操作与观战

追车镜头始终看向车头前方。前进时左转按左、右转按右，倒车时车尾朝打方向的一侧移动。油门只加速，弯道必须自己转向。

- **电脑**用 A / D 或左右键转向，轻按微调，长按打满。W、上键或空格加速，S 或下键刹车，刹停后继续按可倒车。两侧方向同时按下会回中，油门和刹车同时按住会停车。单人局可按 P 暂停。
- **手机**左手推横向方向盘，轻推半舵、推到底满舵，右手按油门或刹车。单指也能按住赛道画面驾驶，中间直行，向两侧滑动转向。转屏、失焦或打开弹窗时按键自动释放。
- **C / 提示**开关前方弯道标记。标记按当前跟随的车显示，不会向裁判发送转向指令。偏好在本机保存为 `webracing.turnHints`，首次进入清除旧的 `tinycars.assist`。
- **R / 回正**在当前路段中心停车，按原方向重新对准赛道。回正不会增加赛道进度，等待 0.75 秒后可再起步，冷却 3 秒。本圈仍计时，但不计最快圈。回正或掉落时若一直踩着踏板，须先松开，再踩下才能出发。
- **观战**从淘汰后开始，默认跟随领跑者。按上一辆、下一辆或左右键锁定车辆，点领跑或按 R 恢复自动跟随。被锁定的车淘汰后自动切回。镜头、速度、引擎声和弯道提示都跟随正在看的车，个人座号和名次不变。

## 判定与对局记录

- 真人须在沿车头方向的前进速度超过每秒 20 个赛道单位时，实际打方向累计 6 个模拟步（0.1 秒），才算参赛。原地打方向、撞墙滑移或只踩油门都不能取得参赛资格。`car.turnTicks` 记录有效步数，`car.entered` 表示已参赛，电脑默认参赛。发车 8 秒后，先比较参赛资格，再按玩法比较星数或进度。
- 静止满 2 秒后 `car.ghost` 为真，其他车可通过，避免停在路中的车一直挡路。重新起步会恢复碰撞。若电脑被桌面物件卡住，低速持续 2 秒会尝试同样的回正，遵守相同的等待和冷却。
- `game.result.scores` 是按开局座号排列的名次，`best` 为各车最快干净圈步数。计时从第一次通过起点开始，回正、掉落、逆行折返不能刷圈或重置计时。竞速中用 `car.crossing` 判断是否冲线，收车时 `finished` 也会覆盖未冲线的车。
- `game.result.winner` 是获胜座号，从 0 开始。全员未参赛时 `noContest=true` 且 `winner=-1`，不授予冠军或房间积分。竞速从倒计时开始满 6 分钟仍无人冲线，`timeout=true` 且 `winner=-1`。已有车冲线时会保留完整的后车完赛时间。切勿仅根据初始排名或 `scores` 授奖。

## 维护入口

[房间逻辑](../../../games/sports.py) 的 `WebRacingGame` 校验 `track`、`direction`、`laps`、`mode` 和 `difficulty`，按局生成 `game.round` 与 `game.params.seed`。[本地 Node 裁判](../../../vendors/sports/referee.mjs) 和浏览器共用 [模拟入口](../../../static/packs/sports/sim.js)。参赛与名次见 [state.js](../../../static/packs/sports/webracing/src/game/state.js)，驾驶、碰撞、圈数与淘汰见 [sim.js](../../../static/packs/sports/webracing/src/game/sim.js)，赛道见 [tracks.js](../../../static/packs/sports/webracing/src/game/tracks.js)。[assist.js](../../../static/packs/sports/webracing/src/assist.js) 只计算弯道和逆行提示，不参与驾驶。

[大厅适配](../../../static/js/g_sports.js) 发送 `sport_input`。本版 `game.params.manual=2`，`mask` 中左 4、右 8、油门 16、刹车 32，半舵 64 仅与一个方向同时使用。独立值 3 表示回正，旧辅助位 1、2 会被忽略。车手各用 6 位，24–27 位标记席位，28–31 位携带各自半舵标记。第 4 席会用到最高位，回放与同步必须保留无符号 32 位值。

每条 `sport_frame` 推进两个 60 Hz 模拟步。操作改变立即发送，并约每 200 毫秒重发，650 毫秒没有更新就释放输入。断线重连通过 `sport_sync` 补发检查点及后续指令，赛道网格由相同参数在本地重建。判断淘汰要读已确认的 `outAt`，预测画面可能领先服务器。发布模拟或协议变更后刷新旧标签页，让已加载的模块一起更新。

| 显示层 | 文件 |
| --- | --- |
| 追车视角与投影 | [renderer.js](../../../static/packs/sports/webracing/src/render/renderer.js)、[camera.js](../../../static/packs/sports/webracing/src/render/camera.js) |
| 车体、底层图形、仪表和缩略图 | [cars.js](../../../static/packs/sports/webracing/src/render/cars.js)、[paint.js](../../../static/packs/sports/webracing/src/render/paint.js)、[craft.js](../../../static/packs/sports/webracing/src/render/craft.js) |
| 桌面贴图、地面投影、道路标线和远景 | [table.js](../../../static/packs/sports/webracing/src/render/table.js)、[ground.js](../../../static/packs/sports/webracing/src/render/ground.js)、[markings.js](../../../static/packs/sports/webracing/src/render/markings.js)、[scenery.js](../../../static/packs/sports/webracing/src/render/scenery.js) |
| 双端布局与战报 | [sports.css](../../../static/css/sports.css)、[sports_review.js](../../../static/js/sports_review.js) |

原作 Mark Clausing，保留 [MIT 许可](../../../static/packs/sports/webracing/LICENSE)。

## 双语回放

[英文词表](../../../static/js/i18n/sports.js) 和 [回放](../../../static/js/sports_review.js) 共享比赛术语。可在对局或回放中切换中英文，复测时同时检查车手昵称、回放进度和导出的图片。

## 复测

从项目根运行。先完成项目的 Python 环境配置，使用可运行 ES 模块的 Node.js。以下测试不需要启动服务器。

```sh
python3 -m unittest discover -s tests -p 'test_sports*.py'
node qa/racing_invariants.mjs
node qa/racing_trials.mjs 4
node qa/chase_camera.mjs
```

浏览器测试用 Playwright Core 和本机 Chrome。在另一终端启动 `python3 run.py 15929`，然后执行以下命令。可指定 `OUT` 保存截图，`BROWSER=webkit` 或 `BROWSER=firefox` 可用于已安装对应浏览器的 `sport_math.cjs`。

```sh
export HOST=http://127.0.0.1:15929
UI_LANG=en node qa/tiny_play.cjs reverse star drop
node qa/racing_manual.cjs steer throttle laps reverse
node qa/racing_manual.cjs idle coast
node qa/tiny_play.cjs solo reverse desk star drop pool
node qa/sports_controls.cjs webracing webtennis websoccer
node qa/sport_math.cjs
HOST=http://127.0.0.1:15929 node qa/chase_view.cjs
```

- [驾驶测试](../../../qa/racing_manual.cjs) 检查左右转向、半舵、松键、倒车、回正、只踩油门、断线回座、正逆各三圈，以及四个真人席位全员挂机或只按油门的结算。三圈测试由独立页面实际按键或双指操作。[测试驾驶脚本](../../../qa/racing_driver.mjs) 仅用于 QA，不进入网页或裁判。
- [实战测试](../../../qa/tiny_play.cjs) 的 `solo` 覆盖暂停、转屏、双指操作和刷新回座，`drop` 用四个席位检查淘汰提示和切换观战。[操作测试](../../../qa/sports_controls.cjs) 核对输入释放、重连和六种视口。[一致性测试](../../../qa/sport_math.cjs) 逐秒比较裁判与浏览器状态及快照恢复。

[返回游戏索引](../../README.md)
