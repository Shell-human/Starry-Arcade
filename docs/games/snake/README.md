# 贪吃蛇竞技场 · snake

2–8 人，可加入电脑。房主在 `duration` 选 30、60、90、180 秒，`pace` 选 80% 或 100%，`cpu` 选 0 或 1。每人可在准备区挑选四种外观之一。时间到时积分最高者获胜，独赢加 10 房间分，同分并列。

## 玩法

每吃 1 单位食物得 10 分，蛇身最多 90 节。用身体拦住对手得 80 分。撞头时双方一起出局，不给互相击杀分。出局约 2.2 秒后重生，恢复 16 节并获得 2.4 秒护盾。护盾期间可从边墙反弹。

| `mode` | 目标 |
| --- | --- |
| `classic` | 吃光点、截住对手。出局保留七成分数，向下取整。 |
| `comet` | 新增会移动的星核。最近的接触者得 100 分和 3 秒免费冲刺，4 秒后刷新。出局仍扣三成分数。 |
| `bank` | 吃光点时同时装载珍珠，最多 10 颗。进入任一移动贝壳站，每颗再得 10 分。满载交付额外得 50 分和 3 秒免费冲刺。出局丢货，已有得分保留。 |

## 操作与视角

电脑用鼠标、方向键或 WASD 转向，按住左键、空格或 Shift 冲刺，V 切换跟随和全景。手机可用摇杆配合冲刺键，也可以直接轻点或拖动画面转向。普通冲刺消耗长度，剩 12 节时需先吃光点。免费冲刺期间也要按住冲刺键，这时不扣长度。[速递练习](../../../static/js/learn/arcade.js) 从 9 颗珍珠开始，先取第 10 颗再到站交付。

竖屏默认跟随，启用减少动态效果时默认全景。跟随视角下，画面边缘会指示屏外星核或载货时最近的贝壳站。雷达中的矩形框是当前视野。转向采用实际镜头坐标，点按按下时立即发包，避免短触在两帧之间丢失。摇杆操作时以摇杆方向为准。

## 源码与同步

- [裁判](../../../games/snake.py) 在 1100×700 世界内以 30 Hz 推进。初次开局和重连读取 `game.snap`，随后 [房间](../../../core/hub.py) 逐帧推送 `sn_tick.state`。每帧能独立解码。食物坐标、面值和颜色压成整数，蛇身用头部坐标和相邻各节的差值表示。`unpack` 在 [画布和控制器](../../../static/js/g_snake.js) 中还原。出局时 `segs` 为空，渲染前先检查 `alive`。
- 例如 `Hub.sendRaw({type:"sn_input",round:Hub.getState().game.round,angle:1.57,boost:true})` 朝下冲刺，方向用弧度。松开时只传 `boost:false` 可保留方向。服务器会忽略旧局命令，冲刺信号在 19 个时钟步后过期，断线立即释放。
- [画面布局](../../../static/css/snake.css) 管理横竖屏和触控键。[公共组件](../../../static/js/g_arcade.js) 负责摇杆、粒子、赛后回放。

## 每次重生后先转向

出生后会自动前进。第一次主动转向后，吃食物、争夺星核、存货和击杀才会得分。只按加速、护盾反弹和服务器修正方向都不算。尚未转向的蛇身仍有碰撞。重生后需再次转向，当局已经获得的成绩仍按原有死亡规则处理。[房间结算](../../../games/participation.py) 记录当局是否操控过蛇，与每条命的 `steered` 分开。

## 复测

在项目根目录执行。浏览器测试使用 Playwright Core 和本机 Chrome，另开终端运行 `python3 run.py 15929`。

```sh
python3 -m unittest discover -s tests -p "test_active_arcade.py"
python3 -m unittest discover -s tests -p 'test_snake_run.py'
python3 qa/snake_trials.py classic,comet,bank 1 30
node qa/learn.cjs snake
node qa/snake_play.cjs beacon,tap,compact
node qa/snake_play.cjs full
```

[电脑对局](../../../qa/snake_trials.py) 验证三个模式。[浏览器实战](../../../qa/snake_play.cjs) 中 `beacon` 将星核留在镜头外，`tap` 检查四个方向各两次短触和冲刺中刷新，`compact` 检查四种窄屏下的八席比分。`full` 覆盖双指、键鼠、横竖屏、撞墙重生、八人抢星、双人交付、回放及成绩图。

[返回游戏索引](../../README.md)
