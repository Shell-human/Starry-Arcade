# 中国象棋（xiangqi）

[建房接口](../../../server.py) 使用 `{"game":"board","subgame":"xiangqi"}`，房间的 `game_id` 为 `board`。固定 2 人，可补 1 名 AI。每局随机分色，红先黑后。将死、困毙均判无合法走法的一方负。相同盘面且同一方行棋第三次出现，单方持续将军则长将者负，否则判和。连续 120 手未吃子也判和。

## 从哪里改

[服务端 BoardHallGame](../../../games/boards.py) 负责规则与计分。[渲染和交互](../../../static/js/g_boards.js) 由 `GameRenderers.board` 分派，配合 [棋盘样式](../../../static/css/boards.css)。修改规则先看 `xq_legal_moves()`、`xq_in_check()` 与 `xq_repetition()`。前端 `drawXiangqi()` 用 Canvas 绘制棋盘和汉字棋子，`xqScorebook()` 管理棋谱。[消息入口](../../../static/js/hub.js) 共用房间协议。

## 操作与回包

以下示例使用 `g = Hub.getState().game`。内部棋盘 10 行 9 列，黑在上，红在下，大写代表红方，空格为 `.`。红方首步 `Hub.sendAction("move",{r1:7,c1:7,r2:7,c2:4,match_id:g.match_id,ply:g.move_count,branch:g.branch})` 对应炮二平五。合法走法来自 `legal_moves`，每项含四个坐标。`last_detail` 保存 `notation`、`capture` 等信息，`in_check` 表示下一方是否被将军。

发送落子或悔棋动作时带上当前局面字段 `match_id:g.match_id`、`ply:g.move_count` 与 `branch:g.branch`。即使两条线路的手数相同，每次悔棋都会递增 `branch`，使旧着法失效。断线时未提交的选择不会补发。恢复连接后以服务器快照为准，不重播离线期间错过的音效。

## 双端操作与复盘

英文棋盘用 `K A E H R C P` 表示将、士、象、马、车、炮、卒。棋子和棋谱在[桌游词典](../../../static/js/i18n/tables.js)中翻译，服务端继续传中文记谱。切换语言时由 `starry-language` 触发 `refreshNotation()` 重绘当前画面。复测时可以停在复盘中间切换两次，检查手数、棋盘朝向和选中位置是否保持一致。

点击起点再点终点，或拖动一枚本方棋子。绿点可以走，红圈可以吃。键盘方向键移动，回车选子和落子，Esc 取消。开启确认后回车再次提交。拖动预览和确认按钮显示当前着法的中文棋谱，例如「马二进三」。预览标签 `legal_labels[i]` 与 `legal_moves[i]` 一一对应，和记录棋谱共用服务端 `xq_notation`，以免黑方视角、重线兵或前后车的叫法不一致。

入门、标准、挑战三档 AI 共用合法着生成器。真人局可选悔棋需同意。对局结束后，展开棋谱即可点任一着复盘。点击「看关键手」跳到吃子、将军或终局。记谱与战报在当前浏览器中生成，战报默认隐藏昵称。

## 易错点与隐私

黑方屏幕旋转 180 度，发送前要还原为服务端坐标。记谱须在棋子移动前生成，尤其前后车、多个同列兵。盘面与记谱公开，但非当前方的合法着列表为空。AI 在工作线程搜索棋盘副本，返回时复查轮次和盘面。悔棋应同步撤销历史与记谱，否则重复判定会偏一手。人机局已收到应手时，两步一起退回，不能只撤销电脑的落子。

## 从项目根目录复测

```sh
python3 -m unittest discover -s tests -p 'test_board_extras.py'
python3 -m unittest discover -s tests -p 'test_xq_update.py'
python3 -m unittest discover -s tests -p 'test_table_rounds.py'
```

[test_xq_update.py](../../../tests/test_xq_update.py)、[test_table_rounds.py](../../../tests/test_table_rounds.py) 应全部通过。重点核对 `test_perpetual_check_loses`、`test_no_capture_limit`，以及复盘记录被吃棋子的用例。

1. 双人按坐标依次走 (9,7)→(7,6)、(0,1)→(2,2)，再按同样次序各退回原位。第一轮结束仍可走，重复一次应和棋。
2. 查看终局棋谱，首步为马二进三，末步为马3退2。复盘来回点击，确认双方视角及吃子前的局面可还原。

浏览器实测需要 Chrome 和 `playwright-core`。另开一个终端运行 `python3 run.py 15929`，再在项目根目录执行以下命令。[回座测试](../../../qa/board_recovery.cjs) 默认用 Chromium，安装相应浏览器后也可将环境变量 `BROWSER` 设为 `webkit` 或 `firefox`。测试只连接本机，截图默认写入 `qa-results`。

```sh
node qa/xiangqi_play.cjs
node qa/board_play.cjs xiangqi
node qa/board_recovery.cjs xiangqi
```

[返回游戏索引](../../README.md)
