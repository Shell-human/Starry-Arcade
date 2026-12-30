# 3D 台球（billiards）

1–2 人。对战模式独自开局会补电脑，每局随机决定先手开球；练球仅限单人。练球准备区有人加入时切回三球抢二。电脑 `level` 分为 `easy`、`club`、`pro`。瞄准线 `guide` 有 `full`、`short` 和 `off`。对战限时 `clock` 可选 0、30、60 秒，连续两次未出杆判负，最多 120 杆，届时按比分结算。

## 玩法

- 默认 `short` 是三球抢二，犯规时进球计给对方。
- `eight` 由第一颗合法进球定全色或花色。清完本方球后单独击进黑八，提前入袋或进黑八时犯规判负。
- `nine` 必须先碰最小号，合法打进九号即胜。犯规时入袋的九号复位。
- `snooker` 采用六红球红彩交替，红球每颗 1 分。最后一红一彩结束后按黄、绿、棕、蓝、粉、黑依次清台，犯规对方至少得 4 分。最后黑球进袋、犯规或出杆超时都按比分结算，平分则重摆黑球加赛。
- `practice` 可反复练习，`drill` 选择 `rack` 全桌、`straight` 三球入门、`line` 一字阵或 `rail` 贴库。每杆后可重打一次。点「看球路」后再点「换球路」，可比较最多三种建议。只有练习能收到这些路线，查看建议会临时展示完整瞄准线，手动调整角度后恢复原设置。实线圈出几何预测会进入的袋口。浅角度线路若会先碰库，则用虚线圈出建议袋口。力度、摩擦和旋转仍会影响实际结果。

除斯诺克和练习外，未进球时需在合法首碰后至少碰一次库。`fouls=auto` 在白球落袋时自动复位，`place` 额外允许犯规后对手重新摆一次白球。

## 双端操作

俯视点按球桌或拖动瞄准，球杆视角横拖转向。拖动标尺或点两侧按钮微调，点白球圆盘设置击点。拖动时放大显示高低杆与左右塞，点中心复位。通过滑杆调力度，按「击球」出杆。摆球时先点空位，避开已有球和袋口，再点「放好」。

电脑用左右键微调，上下键调力度，V 切视角，空格出杆，T 换练习球路。W 与 S 调高低杆，A 与 D 调左右塞，X 回中杆。摆球时方向键按屏幕方向移动，空格确认，Esc 取消。按住 Shift 可精调。鼠标调完力度或切完视角，可直接用左右键瞄准、空格出杆。用 Tab 选中力度条时，左右键仍调力度。竖屏俯视旋转球桌，改 UI 时同时检查触摸换算和键盘移动方向。手势被取消或旋屏时不应保留未完成的击点或球位。

## 源码与数据流

[规则与回合](../../../games/pool_room.py) 中 `PoolGame` 继承 [Match](../../../games/arena_base.py)。[球位、推荐路线与电脑](../../../games/pool_plan.py) 计算打点几何。每杆都由 [本机物理引擎](../../../vendors/pool.cjs) 处理，同进程最多并发 4 杆。更新引擎时同步核对 [源码包](../../../static/packs/arena/sources.zip) 和 [许可](../../../static/packs/arena/pool-LICENSE.txt)。[界面与输入](../../../static/js/g_pool.js)、[球桌投影和动画](../../../static/js/pool_table.js)、[样式](../../../static/css/pool.css) 各自独立。

读取 `g = Hub.getState().game`，`turn` 是 `seats` 下标，`allowed` 给出可首碰球号，`balls` 为 `[编号,x,y]` 列表，白球编号 0。示例为 `Hub.sendAction("strike",{rid:g.rid,serial:g.serial,angle:0,power:0.75,sx:0,sy:0})`。角度用弧度，力度范围 0.01–1，击点向量长度不能超过 0.45。`pool_place` 另带 `x,y`，`pool_undo` 撤回一次练习杆。所有操作带局号与当前序号，摆球、换杆或撤回后需重新读取。

服务端先锁定 `moving`，再将起始时间和稀疏动画帧放入 `motion`。`PoolTable.expand()` 还原轨迹，`sample()` 插值，`resolve()` 最终裁定分数和归属。重连时按 `motion.at` 与 `Hub.now()` 对齐当前进度，无需重发。最近五杆完整回放只在当前页面保留，刷新前的已结束轨迹不会补回，服务端仍提供最近十条 `log`。

## 开杆与计时

[初始瞄准](../../../games/pool_plan.py) 从白球朝向球桌中央，斯诺克开球固定偏转 0.07 弧度避开彩球。对战时不会自动选目标球或袋口，练球时可主动选择推荐球路。超时算在回合数里，实际出杆另记在 `stats[座号].shots`。连续两次超时且对手也没出过杆时本局不计分。若对手已出杆，照常判其获胜。

## 从项目根目录复测

```sh
python3 -m unittest discover -s tests -p "test_active_arcade.py"
python3 -m unittest discover -s tests -p 'test_pool_arena.py'
node qa/pool_guide.cjs
```

浏览器实测需要 Chrome、`playwright-core` 和可运行本项目的 Python。另开终端运行 `python3 run.py 15929`。从项目根目录执行以下命令，默认截图目录为 `qa-results`，可用 `OUT` 分开保存。使用虚拟环境时可把 `PYTHON` 设为对应解释器。

```sh
node qa/arcade_focus.cjs billiards
node qa/precision_play.cjs billiards
node qa/pool_play.cjs short eight nine snooker
node qa/pool_play.cjs entry line rail guest clock
```

[操作回归](../../../qa/precision_play.cjs) 比对手机和电脑的练习球路与目标袋口，检查转向、摆球、击点、断线、刷新和重打。[整局脚本](../../../qa/pool_play.cjs) 通过鼠标、按键和触摸出杆。检查走球中按钮锁定、接续动画、犯规后摆白球、终局两端比分和回放。

[返回游戏索引](../../README.md)
