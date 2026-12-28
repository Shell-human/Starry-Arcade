# 黑白棋（othello）

[建房接口](../../../server.py) 使用 `{"game":"board","subgame":"othello"}`，房间的 `game_id` 为 `board`。固定 2 人，可补 1 名 AI。随机分色，黑方先行。8×8 盘面中央预置四枚棋子，每步必须在至少一个方向夹住对手并翻转。对方无棋可下时本方继续，双方均无合法步即按数量定胜负，可平局。没有悔棋选项。

## 从哪里改

[服务端 BoardHallGame](../../../games/boards.py) 负责规则与计分。[渲染和交互](../../../static/js/g_boards.js) 由 `GameRenderers.board` 分派，配合 [棋盘样式](../../../static/css/boards.css)。`ot_flips()` 枚举八个方向，`ot_valid_moves()` 复用它判断合法性。前端 `renderOthello()` 生成按钮和双色棋子，按距离延迟翻面，顶部比例条使用服务端计数。[共用消息入口](../../../static/js/hub.js) 提交落子。

## 操作与回包

以下示例使用 `g = Hub.getState().game`。开局黑方的 `valid_moves` 有四项，`flip_counts["2,3"]` 为 1。发送 `Hub.sendAction("move",{r:2,c:3,match_id:g.match_id,ply:g.move_count,branch:g.branch})` 后，`last_detail.flips` 应含 [3,3]，`counts` 从 [2,2] 变成 [4,1]。空位编码 −1，黑白分别为 0 和 1。`cur_pid` 决定谁操作。非当前方看得到公开盘面，但落点提示列表为空。

发送落子动作时带上当前局面字段 `match_id:g.match_id`、`ply:g.move_count` 与 `branch:g.branch`。断线时未提交的选择不会补发。恢复连接后以服务器快照为准，不重播离线期间错过的音效。

## 操作手感与复盘

轮到自己时，数字表示在该点落子可翻转的枚数。手机按住或电脑悬停，会高亮将翻转的所有棋子。方向键在可走格间移动，回车选择，开启确认后再按回车提交，Esc 取消。实际翻面使用服务器返回的 `flips`，按离落点的距离逐枚延迟，转轴垂直于吃子方向。系统减少动态效果时直接切换到最终棋色。

入门 AI 随机选择合法着，标准看角、边和翻子数，挑战档会用 [局面副本](../../../games/board_bots.py) 评估对手的应手。终局 [BoardKit](../../../static/js/board_kit.js) 可跳转占角、对方跳过、一次翻至少五枚和末手。保存战报使用当前帧的黑白子数，默认隐藏昵称。

## 易错点与隐私

落子前先完整计算翻面集合，再一次性写盘。沿射线遇到空位或越界且没有本方收尾时，该方向一枚也不能翻。发生跳过时步数仍增加，界面不能只凭轮次决定是否更新。对局中只需最近一步翻面信息。终局复盘要逐步应用 `coords` 和全部 `flips`，不能只重放落点。

## 从项目根目录复测

```sh
python3 -m unittest discover -s tests -p 'test_board_extras.py'
python3 -m unittest discover -s tests -p 'test_cards_boards.py'
python3 -m unittest discover -s tests -p 'test_table_rounds.py'
```

[test_cards_boards.py](../../../tests/test_cards_boards.py)、[test_table_rounds.py](../../../tests/test_table_rounds.py) 应全部通过。分别核对 `test_othello_counts_and_highlights` 的提示数量和 `test_othello_log_rebuilds_the_exact_final_board` 的逐格回放。

1. 两人开局，由黑方尝试空角 (0,0)，应被拒绝且计数不变。再走 (2,3)，确认中央一枚由白转黑，操作提示转到白方。
2. 每步选择合法列表第一项直到结束。确认双方都无合法步，回放到末步应逐格等同最终棋盘，胜负与两色计数吻合。

浏览器实测需要 Chrome 和 `playwright-core`。另开一个终端运行 `python3 run.py 15929`，再在项目根目录执行以下命令。[回座测试](../../../qa/board_recovery.cjs) 默认用 Chromium，安装相应浏览器后也可将环境变量 `BROWSER` 设为 `webkit` 或 `firefox`。测试只连接本机，截图默认写入 `qa-results`。

```sh
node qa/board_play.cjs othello
node qa/board_recovery.cjs othello
```

[返回游戏索引](../../README.md)
