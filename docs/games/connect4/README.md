# 四子棋（connect4）

[建房接口](../../../server.py) 使用 `{"game":"board","subgame":"connect4"}`，房间的 `game_id` 为 `board`。固定 2 人，可补 1 名 AI。红黄两色随机分配，红方先手。棋盘 7 列、6 行，每手选一列，棋子落到该列最低空位。横、竖或任一斜线连成至少四子即胜。无胜线且整个顶行已满时判和。

## 从哪里改

[服务端 BoardHallGame](../../../games/boards.py) 负责规则与计分。[渲染和交互](../../../static/js/g_boards.js) 由 `GameRenderers.board` 分派，配合 [棋盘样式](../../../static/css/boards.css)。`renderConnect4()` 生成七个可点击列，每列六个孔位。`.c4-slot` 裁切每个圆孔，内部 `.c4-disc` 共用 `--from`、`--to` 和 `--time` 描述同一枚棋子从顶部下落到目标行的路径。[公共消息层](../../../static/js/hub.js) 传递列号，实际落在哪一行由服务端计算。

## 操作与回包

以下示例使用 `g = Hub.getState().game`。轮到自己时发送 `Hub.sendAction("move",{c:3,match_id:g.match_id,ply:g.move_count,branch:g.branch})`，表示从左数第四列。开局第一子应返回 `last_move:[5,3]`，第二子仍投该列则在第 4 行。`board` 按行存储，−1 为空、0 为红、1 为黄。`cur_pid` 指定当前玩家，`my_side` 给出本人颜色。房主发 `switch_subgame` 切换至其他棋种会重新开局。

发送落子或悔棋动作时带上当前局面字段 `match_id:g.match_id`、`ply:g.move_count` 与 `branch:g.branch`。即使两条线路的手数相同，每次悔棋都会递增 `branch`，使旧着法失效。断线时未提交的选择不会补发。恢复连接后以服务器快照为准，不重播离线期间错过的音效。

## 操作手感与复盘

整列都是触摸目标。按住后左右滑动会预览真实落点。列顶已满时禁用，方向键也会跳过该列。键盘左右选列、回车落子，开启确认后再按一次回车提交，Esc 取消。盘面旋转或对手刷新时，不得把预览写入棋盘。

准备区可选择陪练难度。入门随机选可用列，标准会优先取胜和堵住对手，挑战档使用 [有节点上限的搜索](../../../games/board_bots.py)。两人对局可启用同意后悔棋。终局的「看关键手」由 [BoardKit](../../../static/js/board_kit.js) 计算，它只把各列当前能落到的格子算作胜点。复盘及匿名战报均在本机生成。

## 易错点与隐私

界面按列画，服务端按 `board[r][c]` 取值，两者转置容易造成落点预览与实落不符。落子按钮由列顶是否为空控制，尚未收到服务器回包时不要自行预扣一格。AI 先试能否直接赢，再封堵对方下一手，试放后要把格子复原。所有落子公开，进行中传当前棋盘、最近六手摘要和最后一手详情，复盘由终局的 `replay.opening` 和 `moves` 生成，不要将模拟试放写入记录。

## 从项目根目录复测

```sh
python3 -m unittest discover -s tests -p 'test_board_extras.py'
python3 -m unittest discover -s tests -p 'test_cards_boards.py'
python3 -m unittest discover -s tests -p 'test_table_rounds.py'
```

[test_cards_boards.py](../../../tests/test_cards_boards.py)、[test_table_rounds.py](../../../tests/test_table_rounds.py) 应全部通过。检查 `test_undo_editing_and_restart` 的七手胜局和重开，以及 `test_rewind_bot_reply` 的 AI 应手撤销。

1. 双人轮流投列 0、0、1、1、2、2、3。第七手红方应在底行连成四子，`winner.id` 是先手，胜者加 1 分。
2. 重开后六次投同一列，列按钮应禁用。第七次强发同列应报错且步数不变。再试 `undo`，顶格应恢复为空，落点提示重新出现。

浏览器实测需要 Chrome 和 `playwright-core`。另开一个终端运行 `python3 run.py 15929`，再在项目根目录执行以下命令。[回座测试](../../../qa/board_recovery.cjs) 默认用 Chromium，安装相应浏览器后也可将环境变量 `BROWSER` 设为 `webkit` 或 `firefox`。测试只连接本机，截图默认写入 `qa-results`。

```sh
node qa/board_play.cjs connect4
node qa/board_recovery.cjs connect4
```

[返回游戏索引](../../README.md)
