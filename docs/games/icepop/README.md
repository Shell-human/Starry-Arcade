# 冰泡对决（icepop）

1–20 人，可加电脑。单人清场可暂停，隐藏页面或掉线也会暂停，回座后点「继续游戏」。多人局保留各自的棋盘，首盘由同一随机种子生成。模式 `attack` 在有对手时可相互施压，`race` 比谁先清场，`rescue` 比谁先救出三颗星。多人剩一名存活者时结算。超时依次比较存活、救援数、积分和剩余冰泡数，完全相同为平局。单人超时为挑战结束。

## 设置与入口

[房间](../../../games/ice_room.py) 中 `IceGame` 继承 [Match](../../../games/arena_base.py)，由 [竞技游戏注册模块](../../../games/arena.py) 导入。`choices` 每项的首个值为默认值。排数 `rows` 可选 5、3、7，颜色数 `colors` 可选 4、3、5，时限 `duration` 是 150、90 或 240 秒。`formation` 支持方阵 `full`、拱桥 `arch`、双峰 `peaks` 和随机。电脑 `level` 分为 `easy`、`club`、`pro`。

[交互与画布](../../../static/js/g_ice.js) 负责手势、动画、战报和短回放。[弹道与预览](../../../static/js/ice_path.js) 同时可在浏览器和 Node 使用。[专用样式](../../../static/css/ice.css) 管理竖屏、横屏与电脑布局。服务端同色分组与顶行连通算法保留了上游署名，更新时核对 [GPL 许可](../../../static/packs/arena/ice-COPYING.txt) 和 [配套源码](../../../static/packs/arena/sources.zip)。

## 双端操作与提示

拖动瞄准，速射模式松开发射，稳瞄模式需要另按「发射」。点备用球或按 C 换球，E 切换晶球，空格或 Enter 发射，方向键左右微调，按住 Shift 把步长降到五分之一，单人可按 P 暂停。鼠标切换稳瞄后可直接用方向键微调、按空格发射。用 Tab 选中按钮时，空格或 Enter 仍激活该按钮。第二根手指碰到棋盘、触摸中断、旋屏或移出棋盘松手均取消当前瞄准，不会把旧动作补到下一发。

白圈表示预计同色消除，金色虚线和下箭头表示失去支撑后掉落的冰泡。`project()` 从顶行搜索保留的连接，只用本席已知数据估算救星、加分和下压风险。对手可能在出手前增加压力，实际结果以 `me.fx` 为准。普通连成三颗消除，消除和掉落每颗蓄 1 点能量，满 12 可装填一发自动变色的晶球，两颗即可消除且本发不回充。

## 数据与判定

- 读取 `g = Hub.getState().game` 和 `a = g.me`。换球发 `Hub.sendAction("swap",{rid:g.rid,shots:a.shots,swaps:a.swaps})`。出手发 `Hub.sendAction("bubble",{rid:g.rid,shots:a.shots,swaps:a.swaps,angle:0.5,crystal:false})`。角度以竖直向上为零，向右为正，范围 ±1.17 弧度。两种计数均用于拦截迟到和重复操作。
- `grid` 为 `[行,列,颜色]` 列表，`offset` 决定错排，`stars` 标出带星格。`me.fx` 带 `serial`、轨迹 `line`、落格 `target`、命中球色、消除掉落列表 `pops`、飞行毫秒数 `ms` 等。`ready` 是下次可出手的服务器时间戳，本发飞行后再等 180 毫秒。用 `Hub.now()` 比较。其他席位只公开 `peers` 摘要。
- 每颗直接消除得 10 分，掉落得 25 分，每多连击一次本发多 15 分，每颗星 80 分。互攻时每发先抵消己方压力，再把余量发给存活且球数少的对手。结算时仍有至少 6 压力或连续 5 发未消除，下压一排并翻转 `offset`，同发最多一排。触及从零起算的第 13 行即出局。

## 参赛判定

至少发射过一颗冰泡才有资格获得胜场。单独换泡、等待对手爆仓或等倒计时结束都不能拿到胜场。到时先按存活、救援数、积分和余泡排名，再核对领先者的 `shots`。双方都没发射时不写入战绩，并列时不会因另一人未操作而改判独赢。

## 从项目根目录复测

```sh
python3 -m unittest discover -s tests -p "test_active_arcade.py"
python3 -m unittest discover -s tests -p 'test_ice_arena.py'
python3 -B qa/ice_paths.py
```

[弹道校验](../../../qa/ice_paths.py) 使用 8192 个角度和局面组合核对反弹、晶球变色、可消除的集合、掉落、救星、得分和下压预览。浏览器复测需要 Chrome 与 `playwright-core`。另开终端运行 `python3 run.py 15929`，再从项目根目录执行以下命令。截图默认写到 `qa-results`，可通过 `OUT` 分开保存每组证据。

```sh
node qa/arcade_focus.cjs icepop
node qa/precision_play.cjs icepop
node qa/ice_play.cjs single rescue duel
node qa/ice_play.cjs team twenty calm
```

[操作测试](../../../qa/precision_play.cjs) 对照旋屏、双指、断线和刷新。[实战测试](../../../qa/ice_play.cjs) 用实际出手角度核对每一发的落格、分数、掉落与救星数，检查终局各端结果一致。`twenty` 为两名浏览器玩家与十八个电脑席位。

[返回游戏索引](../../README.md)
