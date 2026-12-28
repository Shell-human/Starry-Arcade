# 海战棋（battleship）

[建房接口](../../../server.py) 使用 `{"game":"board","subgame":"battleship"}`，房间的 `game_id` 为 `board`。固定 2 人，可补 1 名 AI。每方在 10×10 海域布置长度依次为 5、4、3、3、2 的五艘舰船。每艘需横向或纵向连续，不可重叠、越界。开局随机生成舰队，AI 自动确认。双方准备完毕后由随机排定的首位开火。

## 从哪里改

[服务端 BoardHallGame](../../../games/boards.py) 负责规则与计分。[渲染和交互](../../../static/js/g_boards.js) 由 `GameRenderers.board` 分派，配合 [棋盘样式](../../../static/css/boards.css)。舰船、雷达格和命中状态都使用按钮与 CSS。改触屏布舰时检查选船、旋转和悬停预览。[房间状态分发](../../../core/hub.py) 必须对每个玩家单独调用 `view(pid)`。

## 操作与回包

以下示例使用 `g = Hub.getState().game`。在 `phase==="setup"` 时用 `randomize` 重排，或用 `place_ships` 提交包含五个对象的 `ships` 数组，每个对象的 `cells` 为行列坐标对。发 `ready` 后锁定。行动方发 `Hub.sendAction("fire",{r:4,c:0,match_id:g.match_id,ply:g.move_count,branch:g.branch})`，查 `my_shots["4,0"]` 的 `hit`、`miss` 或 `sunk`。命中或击沉可继续开火，落空才换人。

发送开火动作时带上当前局面字段 `match_id:g.match_id`、`ply:g.move_count` 与 `branch:g.branch`。断线时未提交的选择不会补发。恢复连接后以服务器快照为准，不重播离线期间错过的音效。

## 布舰手感与回看

准备时点选舰名或地图中的舰身，再点起点移动该舰。可拖动预览，用旋转按钮或键盘 R 切换方向。越界或重叠会显示警告。键盘用方向键在海域内移动，Home 和 End 可以跳到首尾可用格。手机竖屏把确认按钮放在敌方雷达下方，点击「放大舰队」可展开自己的海图。

`setup` 期间发送 `randomize`、`place_ships`、`ready` 都要带自己当前的 `match_id` 和 `layout`。每次成功改变布舰，只增加本方 `layout`。过期布局不能覆盖或锁定刚刚调整的舰队。实战中可开启开火确认，按回车复核、Esc 取消。挑战陪练通过 [sonar](../../../games/board_bots.py) 综合舰长与自己的命中记录选择落点。

终局 [BoardKit](../../../static/js/board_kit.js) 按实际命中顺序复原舰队损失，点击「看关键手」跳至击沉事件。图片导出会展示两边当时的战况，默认隐藏昵称。

## 易错点与隐私

落点按射手分别保存。击沉后整艘船所有命中格都应标为 `sunk`，剩余数 `opp_remaining` 减一。`last_move` 顺序为射手边号、行、列。进行中只能返回本人 `my_ships`、已知射击结果和剩余数量，邻格追击 AI 也只看自身射击记录。敌舰坐标 `opp_ships` 和完整复盘仅终局公开。

## 从项目根目录复测

```sh
python3 -m unittest discover -s tests -p 'test_board_extras.py'
python3 -m unittest discover -s tests -p 'test_cards_boards.py'
python3 -m unittest discover -s tests -p 'test_table_rounds.py'
```

[test_cards_boards.py](../../../tests/test_cards_boards.py)、[test_table_rounds.py](../../../tests/test_table_rounds.py) 应全部通过。布舰用例验证断开、锁定和连续命中。隐私用例逐格命中 17 个目标，终局前不得提前揭示舰队。

1. 用两台浏览器开局，一方确认布舰后再发重排，应收到拒绝。检查另一端消息体中没有 `opp_ships`。
2. 在测试房让一方的两格舰位于 (4,0)、(4,1)，另一方连中两格。应保留开火权，剩余敌舰为四艘。重复射击任一格应被拒绝，不能再次扣舰数。

浏览器实测需要 Chrome 和 `playwright-core`。另开一个终端运行 `python3 run.py 15929`，再在项目根目录执行以下命令。[回座测试](../../../qa/board_recovery.cjs) 默认用 Chromium，安装相应浏览器后也可将环境变量 `BROWSER` 设为 `webkit` 或 `firefox`。测试只连接本机，截图默认写入 `qa-results`。

```sh
node qa/fleet.cjs
node qa/board_play.cjs battleship
node qa/board_recovery.cjs battleship
```

[返回游戏索引](../../README.md)
