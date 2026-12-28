# 街机网球 · webtennis

1–2 名真人，单人自动补电脑。准备区可选海湾硬地、落日红土、林荫草地。红土反弹较高、球速较慢，草地反弹较低、球速较快。场地会改变手感。

| 模式 | 规则 |
| --- | --- |
| `match` 对抗赛 | 一局至少得 4 分并领先 2 分。可选一局定胜、先赢 2 局、先赢 3 局。多局制还须领先两局，先达到目标局数加二则直接胜出。单人可调电脑难度。 |
| `rally` 连拍挑战 | 60 秒内共同挑战连续 8、16 或 24 拍。断拍后重新计数，最长一段决定是否达标，结束时达标双方都得奖励。 |

## 如何打好第一拍

- 电脑用 WASD 或方向键移动和瞄准，空格击球、K 挑高、C 切换跑位辅助。手机用摇杆或按住场地移动，右手按击球和挑高。看我方球员的位置。站在左边就向右打，站在下方就向上打。小屏手机竖握时球场也可能横向铺开。
- 按住发球即可自动出手。想加力，可轻点抛球，等白点进入金色区域再点第二次。开启减少动效时，按弧线的亮起时机出手。发球倒计时 12 秒，一发失误可二发，双误送对方一分。
- 发球必须落地一次才能接。黄圈标出预计落点，来球进入可击区域时人物附近和击球键会亮起。每次击球前先松开，再按住蓄力，拖动方向控制落点。
- 单人可按 P 暂停。若刷新时正处于单人对局，重新入座后点继续。多人对局仍会推进，重连后核对原座位和辅助设置。

## 维护入口

[房间校验](../../../games/sports.py) 中的 `WebTennisGame` 控制 `gamesToWin`、`difficulty`、`mode`、`court` 和 `goal`。[Node 裁判](../../../vendors/sports/referee.mjs) 和浏览器共用 [模拟入口](../../../static/packs/sports/sim.js)。[球路和击球](../../../static/packs/sports/webtennis/src/game/sim.js)、[飞行与落点](../../../static/packs/sports/webtennis/src/game/flight.js)、[计分状态](../../../static/packs/sports/webtennis/src/game/state.js) 与 [常量](../../../static/packs/sports/webtennis/src/constants.js) 共同决定判定。抛球顶点为 `TOSS_APEX`，第二次按下需保留此前的松手命令。[发球练习](../../../static/js/learn/sports.js) 同步使用 33 帧的顶点时机，按每秒 60 帧计算约为 0.55 秒。

[控制层](../../../static/js/g_sports.js) 的 `sport_input.mask` 以 16 表示击球、32 表示挑高、64 表示辅助跑位。挑高同时置 16 和 32，开辅助时中性输入为 64。`sport_frame` 每次推进两个 60 Hz 模拟步，丢帧可从 `sport_sync` 检查点恢复。对抗赛中 `points` 是当前局分，`game.result.scores` 是各自赢得的局数。连拍模式下 `scores` 是各自的有效回球数，`bestRun` 是最长连续拍数，`cleared` 决定达标奖励。

[时机提示和镜头](../../../static/packs/sports/webtennis/src/render/renderer.js)、[球场](../../../static/packs/sports/webtennis/src/render/court.js)、[角色](../../../static/packs/sports/webtennis/src/render/sprites.js)、[双端布局](../../../static/css/sports.css)、[回放](../../../static/js/sports_review.js) 和 [原作许可](../../../static/packs/sports/webtennis/LICENSE)。

## 复测

从项目根运行，浏览器脚本使用 Playwright Core 和本机 Chrome。在另一终端启动 `python3 run.py 15929`。

```sh
python3 -m unittest discover -s tests -p 'test_sports.py'
node qa/arcade_focus.cjs webtennis
node qa/tennis_physics.mjs
node qa/net_play.cjs first timeout pair teach duo
node qa/sports_controls.cjs webtennis
node qa/sport_math.cjs webtennis
```

[实战脚本](../../../qa/net_play.cjs) 用 `first` 核对手动发球的力度超过自动出手，`timeout` 覆盖双误，`pair` 测横竖屏对抗，`teach` 和 `duo` 测单人及双人连拍。[物理测试](../../../qa/tennis_physics.mjs) 覆盖换边、发球、平分、落点和三种场地差异。

[返回游戏索引](../../README.md)
