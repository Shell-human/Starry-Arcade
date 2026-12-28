# 像素足球 · websoccer

1–2 名真人，一人带一队，单人自动配电脑。房主可选青柠午后、蓝调夜场、海滨落霞。场上比赛可分别设置两队阵型，支持 4-3-3、4-4-2、3-5-2、5-3-2 和菱形中场，也可开关越位判罚。

| 模式 | 结束条件 |
| --- | --- |
| `classic` 常规赛 | 上下半场各 30、60 或 120 秒。平分可接受平局，也可转点球。 |
| `golden` 金球赛 | 先得分的队伍获胜。45、60 或 90 秒内无人进球则转点球。 |
| `penalties` 点球决胜 | 每队先踢三次，提前锁定胜负就收场。平分后每轮各踢一次，最多八轮，仍相同则平局。 |

## 移动、传射与点球

- 电脑用 WASD 或方向键移动，空格轻传、长按蓄力，无球时滑铲，K 直塞或换人，V 切换视角。手机可推摇杆或按住场地移动，右手点对应动作键。我方在左就向右攻，在下就向上攻。以场上箭头为准，中场换边时镜头自动调整。
- 观察接球队员的号码和传球方向，靠近球门时留意射门提示。右上角小地图会在球、受控球员、接球号码或目标点靠近时淡出。门将持球会显示距离自动开球的剩余时间。单人可按 P 暂停。
- 点球时双方都可轻点球门横向定位，也能拖动、推摇杆或按 A/D 修正。主罚方空格低射、K 高射，力量进入绿色区松手。过重会增大偏差，高射还可能越过横梁。门将空格低扑、K 高扑，可在球飞行时反应，起身前不能再次扑救。手机按钮随攻防身份切换。
- 每次主罚有 6 秒，未起脚会计超时。主罚准星和力量条仅绘制在主罚方画面。观察对方助跑和球路来判断扑救时机。

## 维护入口

[房间校验](../../../games/sports.py) 中的 `WebSoccerGame` 控制 `mode`、`halfSeconds`、`offside`、`difficulty`、`blue`、`red`、`stadium`、`limit` 与 `tie`。[本地裁判](../../../vendors/sports/referee.mjs) 与浏览器共用 [模拟入口](../../../static/packs/sports/sim.js)。比赛主循环见 [sim.js](../../../static/packs/sports/websoccer/src/game/sim.js)，传射看 [kick.js](../../../static/packs/sports/websoccer/src/game/kick.js) 和 [plan.js](../../../static/packs/sports/websoccer/src/game/plan.js)，判罚看 [offside.js](../../../static/packs/sports/websoccer/src/game/offside.js)。

[操作层](../../../static/js/g_sports.js) 发送 `sport_input`，方向占低四位，主动作 16，副动作 32。`sport_frame` 每帧推进两个 60 Hz 模拟步。轻点按 [球门布局](../../../static/packs/sports/websoccer/src/render/spot.js) 换算坐标，用 [点球逻辑](../../../static/packs/sports/websoccer/src/game/penalty.js) 的 `AIM_STEP` 和 `HAND_STEP` 估算松键时机，收到确认后微调。转屏、换人主罚和方向输入都会中断自动定位。`strikeWindow` 共用力度、飞行时间和散布范围，最佳力度区间为 18–32 模拟步，预览不使用随机误差方向。

`game.result.pk` 是点球比分。单独玩点球时 `scores` 也是点球比分，场上比赛转点球则 `scores` 仍保留原比分。胜负按 `winner` 读取，−1 且 `noContest` 为假时表示平局。

[场上提示与镜头](../../../static/packs/sports/websoccer/src/render/renderer.js)、[球场](../../../static/packs/sports/websoccer/src/render/pitch.js)、[球员](../../../static/packs/sports/websoccer/src/render/sprites.js)、[布局](../../../static/css/sports.css)、[回放](../../../static/js/sports_review.js) 和 [原作许可](../../../static/packs/sports/websoccer/LICENSE)。

## 控球与参赛判定

受控球员不会在松开摇杆后自动追球。队友仍会跑位，门将仍会解围。换边、重开球和下一轮点球前要重新按键，断线时清空滞留的按键，电脑不会接替真人。

方向操作、传射、滑铲和点球扑救都会被裁判记录到 `game.result.entered`。仅靠门将解围或对方乌龙取得领先的挂机队伍不能获胜。场上比分保留，`noContest` 为真时跳过战绩。可用 [模拟回归](../../../qa/active_sports.mjs) 复测。

[英文词表](../../../static/js/i18n/sports.js) 和 [回放](../../../static/js/sports_review.js) 共享比赛术语。可在对局或回放中切换中英文，复测时同时检查球员昵称、回放进度和导出的图片。

## 复测

从项目根运行，浏览器脚本使用 Playwright Core 和本机 Chrome。在另一终端启动 `python3 run.py 15929`。

```sh
node qa/active_sports.mjs
UI_LANG=en node qa/foot_play.cjs tap field
python3 -m unittest discover -s tests -p 'test_sports.py'
node qa/arcade_focus.cjs websoccer
node qa/soccer_rules.mjs
node qa/shootout.mjs 20
node qa/foot_play.cjs field solo extra tap spot
SPORT_INPUT_DELAY=110 node qa/foot_play.cjs tap
node qa/sports_controls.cjs websoccer
node qa/sport_math.cjs websoccer
```

[实战脚本](../../../qa/foot_play.cjs) 中 `field` 测双端传射、滑铲和换边，`solo` 测暂停与回座，`extra` 测金球转点球，`tap` 测手机和桌面轻点定位，`spot` 在主罚时刷新。`SPORT_INPUT_DELAY` 仅对 `tap` 的发包模拟毫秒延迟。[点球测试](../../../qa/shootout.mjs) 比较高低球全 44 档力度、两侧误差边界及提前获胜条件。

[返回游戏索引](../../README.md)
