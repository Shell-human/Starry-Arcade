# 俄罗斯方块大逃杀 · tetris

1–8 人，可加入电脑。房主可用 `queue=shuffle` 随机出块，或用 `today` 按北京时间的当天日期固定出块。电脑难度 `level` 有 `easy`、`club`、`pro` 三档。每位玩家使用相同的七袋序列。多人对局限时 5 分钟，单人可暂停。单人成绩按模式、目标和出块设置分别保存在当前浏览器。

## 三种目标

| `mode` | 胜负与攻击 |
| --- | --- |
| `classic` | 单人挑战最高分。多人以最后存活者为胜，可点小棋盘锁定目标，再点一次恢复随机。双消、三消、四消基础攻击分别为 1、2、4 行，T 旋、连消和全消另有奖励。 |
| `sprint` | `lines` 可选 10、20、40 行，先消够者胜。 |
| `dig` | `layers` 可选 6、10、14 层，先清完底部指定石块者胜。 |

只有多人经典模式会互相攻击。攻击先抵消待处理的垃圾行，余量发给尚存的指定或随机对手。每人最多积压 12 行，未消行的方块锁定后最多升起 8 行。多人到时依次比较是否存活、剩余石层越少越好、消行越多越好、分数越高越好。多人单独获胜加 10 房间分。

## 操作

- 电脑用左右或 A/D 横移，下或 S 软降，上、W 或 X 顺时针转，Z 逆时针转，空格落底，C 或 Shift 暂存。单人按 P 暂停或继续。
- 手机可轻点棋盘旋转，拖动横移和软降，单独按键落底。横屏两侧分置移动与旋转、落底键。按住相反方向时以后按的方向为准，松开后恢复仍按住的方向。一次拖动只控制当前块。
- 单人断线时由服务器暂停，回来后继续。多人淘汰后可点小棋盘观战。连消提示只在当前块与落影之间有空位时出现。

## 源码与同步

1. [房间](../../../games/tetris.py) 的 `TetrisGame` 负责 30 Hz 时钟、断线、攻击去向和排名。[规则](../../../games/block_rules.py) 的 `Stack` 裁决真人与电脑的移动、碰撞、锁定和计分，`plan` 给电脑生成按键。
2. [浏览器预测](../../../static/js/block_input.js) 在服务器回包前预演操作。[操作与画面](../../../static/js/g_tetris.js) 发送 `Hub.sendRaw({type:"block_keys",round:g.round,seq:next,ops:["CW","L","P"]})`。`g` 为 `Hub.getState().game`。操作依次编号，`next` 必须紧接上次编号，同一包可有 1–48 步。`L R D CW CC H P` 分别对应左、右、下、顺转、逆转、暂存和落底。单人暂停另发 `block_pause`，经典对战选择对手另发 `block_target`，两者均带 `round`。
3. `tetris_frame.state.players` 含各人的 `stats.seq`、活动块、预览队列及 `grid`。完整快照中 `grid` 是 200 个数的数组，实时帧中是 200 位数字串。按服务器确认号丢弃已处理操作后，重演剩余输入。重连清理旧帧和按键，以首个快照为准。[布局](../../../static/css/blocks.css) 同时覆盖操作、观战和回放。

## 参赛判定

自动下落和连续软降只改变落地时间。横移、旋转、暂存或硬降成功后才算参与摆放。只有自动下落或软降的玩家不能靠另一块场地先堆满拿到胜场。无人参赛时，[房间结算](../../../games/participation.py) 标记 `cancelled`，前端也跳过本地最佳成绩。

## 复测

从项目根执行。浏览器测试使用 Playwright Core 和本机 Chrome，另开终端运行 `python3 run.py 15929`。

```sh
python3 -m unittest discover -s tests -p "test_active_arcade.py"
python3 -m unittest discover -s tests -p 'test_block_rounds.py'
python3 qa/block_logic.py
python3 qa/block_trials.py 1
node qa/block_play.cjs hands gestures small phone side desktop
node qa/block_play.cjs delayed duel spectate eight
```

[规则对照](../../../qa/block_logic.py) 验证预测和裁判的一致性。[电脑对局](../../../qa/block_trials.py) 按三模式三难度加速运行。[浏览器实战](../../../qa/block_play.cjs) 覆盖横屏双手操作、混用键盘与触控、暂停回座、竞速、挖掘、240 毫秒延迟、多席攻击和淘汰观战。

[返回游戏索引](../../README.md)
