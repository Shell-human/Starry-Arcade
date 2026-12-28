# 五子棋（gomoku）

[建房接口](../../../server.py) 使用 `{"game":"board","subgame":"gomoku"}`，房间的 `game_id` 为 `board`。固定 2 人，可补 1 名 AI。开局随机排先后，黑先白后。棋盘为 15×15，横、竖、两条斜线均可成线，连续至少五子即胜。长连有效，没有禁手选项。满盘未成线判平。任一方主动发 `resign` 会直接判对手胜。

## 从哪里改

[服务端 BoardHallGame](../../../games/boards.py) 负责规则与计分。[渲染和交互](../../../static/js/g_boards.js) 由 `GameRenderers.board` 分派，配合 [棋盘样式](../../../static/css/boards.css)。木纹、坐标、星位、棋子与胜线均由 `drawGomoku()` 在 Canvas 绘制。调整尺寸时同步检查 `sharpBoard()` 的像素缩放和指针到交叉点的转换。[公共操作入口](../../../static/js/hub.js) 负责发消息。

## 操作与回包

以下示例使用 `g = Hub.getState().game`。仅当 `cur_pid` 等于本人 ID 时提交，例如 `Hub.sendAction("move",{r:7,c:7,match_id:g.match_id,ply:g.move_count,branch:g.branch})`。中心落子后 `last_move` 应为 `[7,7]`，`board[7][7]` 等于先手编号 0。空点为 −1，白棋为 1。画面左上角是 A15，坐标数组左上角为第 0 行第 0 列。房主可发 `switch_subgame` 并带 `subgame` 切换棋种，对局中切换会重开。

## 落子音效

[公共音效](../../SOUND.md) 在步数恰好增加一手时由 `moveSound` 触发。读取 `last_detail.side`，黑子使用 `stoneDark`，白子使用 `stoneLight`。自己、对手和 AI 都走同一条路径。不要在点击或键盘提交处重复播放。

发送落子或悔棋动作时带上当前局面字段 `match_id:g.match_id`、`ply:g.move_count` 与 `branch:g.branch`。即使两条线路的手数相同，每次悔棋都会递增 `branch`，使旧着法失效。断线时未提交的选择不会补发。恢复连接后以服务器快照为准，不重播离线期间错过的音效。

## 操作手感与复盘

落子前按住棋盘可以拖动瞄准。手机会显示放大镜与坐标，拖到有效范围外松开即可取消。键盘从中心或上次瞄准处开始，用方向键调整、回车选中、Esc 取消。棋盘设置里有榧木、青瓷、夜海，可独立开关手数和放大镜。显示手数时，由不同颜色的数字标明上一手。

机器人有入门、标准、挑战三档。[挑战逻辑](../../../games/board_bots.py) 评估断四、活三和多重威胁。真人局可在准备区勾选悔棋需同意，未勾选时可直接退一步。等待对方回复期间继续落子会撤销申请。

[BoardKit](../../../static/js/board_kit.js) 只在终局分析每手后的直接胜点和封堵。点击「看关键手」依次跳转。结论只描述当时的棋形，不推断整盘必胜。保存战报默认隐藏昵称，图片在本机生成。

## 易错点与隐私

每手先存独立盘面快照，再记录 `moves`。人机局中 `undo` 会连同电脑刚走的应手一起撤销，电脑单独先手时不允许悔棋。撤销时清理延迟任务，避免旧机器人落到新盘。盘面公开，服务端历史快照不下发。仅有走子记录的终局会附带 `replay`，其中包含初始盘面和走子列表。

## 从项目根目录复测

```sh
python3 -m unittest discover -s tests -p 'test_board_extras.py'
python3 -m unittest discover -s tests -p 'test_cards_boards.py'
python3 -m unittest discover -s tests -p 'test_table_rounds.py'
```

[test_cards_boards.py](../../../tests/test_cards_boards.py)、[test_table_rounds.py](../../../tests/test_table_rounds.py) 应全部通过。检查 `test_rewind_bot_reply` 的双步撤销和 `test_undo_editing_and_restart` 的重开断言。

1. 两名真人轮流落子。黑棋在第 7 行依次选列 0 到 4，白棋在第 8 行选列 0 到 3。第九手应出现五格 `win_line`，黑方加 1 分。
2. 拖动复盘到第八手，胜线应消失。下一局确认记录清空。再对战 AI，等它应手后悔棋，核对轮次、红点与步数同时回退。

浏览器实测需要 Chrome 和 `playwright-core`。另开一个终端运行 `python3 run.py 15929`，再在项目根目录执行以下命令。[回座测试](../../../qa/board_recovery.cjs) 默认用 Chromium，安装相应浏览器后也可将环境变量 `BROWSER` 设为 `webkit` 或 `firefox`。测试只连接本机，截图默认写入 `qa-results`。

```sh
node qa/board_play.cjs gomoku
node qa/sfx_boards.cjs
node qa/board_recovery.cjs gomoku
```

[返回游戏索引](../../README.md)
