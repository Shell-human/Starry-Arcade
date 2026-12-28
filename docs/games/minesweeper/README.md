# 多人联机扫雷（minesweeper）

建房标识 `minesweeper`，1–12 人，不支持 AI，允许中途加入。房主开局前用 `set_options` 选择 `mode` 为合作 `coop`、竞速 `race` 或限时 `challenge`。难度 `diff` 的 `easy/medium/hard` 分别是 12×12 有 20 雷、16×16 有 40 雷、24×16 有 70 雷。默认中级合作。限时模式按难度给 90、180、300 秒。

## 从哪里改

[游戏注册](../../../games/__init__.py) 指向 [MinesweeperGame](../../../games/minesweeper.py)。[前端](../../../static/js/g_mines.js) 的 `GameRenderers.minesweeper` 管理按钮网格和倒计时，[样式](../../../static/css/boards.css) 配合脚本内数字色表绘制雷区。[房间层](../../../core/hub.py) 将每次动作同步给队友。

## 操作与回包

用 `g = Hub.getState().game` 读当前局面，发送 `Hub.sendAction("reveal",{r:3,c:3,match_id:g.match_id,cell:g.grid[3][3]})` 挖掘。插旗 `flag`、连开 `chord` 同样带行列、局号和原格值。连开还要附上 `around`，按行优先展开以该格为中心的 3×3 区域，保留中心格并跳过越界格。首个有效挖掘才布雷并启动计时，该格及周围八格排除地雷。`grid` 的 −1 表示未开，−2 为旗，−3 为踩雷，0–8 为已揭数字。只有终局才出现 −4 未揭雷、−5 错旗。

## 双端操作与断线恢复

点按挖掘，右键、长按 420 毫秒或 F 键切换旗子。触摸滑动超出 8 个 CSS 像素即取消操作，放大后可滚动雷区或点缩略图定位。键盘用方向键移动，Enter 执行。连片揭开后，焦点会移到附近可操作的格子。

悬停、键盘聚焦或按住数字可查看相邻未开格与还差几面旗。只有标记数符合时，松手才会连开。旗数相符仍可能标错，不能保证安全。按住期间若队友改了周围格，旧动作作废。断线重入也要按新快照重新选择。「找线索」仅用于合作模式，基于公开数字推理，将玩家插的旗也视为未知。

## 易错点与隐私

合作模式可以反复找线索。只有玩家在提示显示时照做，浏览器才会发送 `adopted: true`。手动挖到同一格、关掉线索后自行操作、查看线索但另选格子，以及普通连开，都不会按线索计。一次连开或自动展开按一个动作计，最后别无选择的一格不计比例。反复插拔旗不会累加，只有终局正确、仍然保留的旗才计入。

实际采用线索超过个人有效决策一半时，`winner.assisted` 标记这个座位。团队仍然通关，个人挖掘分保留，个人不记胜利、没有房间奖励。其他符合条件的玩家以 `winner.ids` 为准。计时和竞速模式没有线索。

服务端保留 `mines`，日志和重连消息都不能提前暴露。旗和已爆雷均计入连开条件。每揭一格安全格得 1 分，踩雷扣 10 分并眩晕 3 秒。竞速只从实际翻出安全格的玩家中按 `players[].points` 选最高分，允许并列。合作和限时通关时，翻出安全格或终局有正确标雷的玩家均可获胜。每名赢家房间分加 10。正确标雷只在结束时核对，不提前暴露雷位。个人挖掘得分与房间累计分分开记账。限时到期后先判超时再处理动作，不能在最后一击重复发奖。队友操作引起刷新时应复用按钮，避免打断长按。

用 `?lang=en` 检查 Minesweeper 的模式、坐标读屏、线索和结算。切换语言应保留正在进行的雷区。相关入口有[英文词条](../../../static/js/i18n/tables.js)和[英文布局](../../../static/css/en_tables.css)。

## 从项目根目录复测

```sh
python3 -m unittest discover -s tests -p 'test_board_extras.py'
python3 -m unittest discover -s tests -p 'test_cards_boards.py'
python3 -m unittest discover -s tests -p 'test_table_rounds.py'
```

[test_cards_boards.py](../../../tests/test_cards_boards.py)、[test_table_rounds.py](../../../tests/test_table_rounds.py) 应全部通过。检查 `test_two_modes` 的差异计分，以及首挖前不计时、到期点击不重复结算的用例。

1. 开初级限时局，给 (1,1) 插旗再点该格，`started_at` 应仍为 0。挖 (3,3) 应显示 0 并开始倒数。
2. 第二人中途加入，对比网格与剩余时间。等到期后确认 `winner.timeout` 为真且无人得房间奖励。再开普通合作局，`time_limit` 应回到 0。

浏览器实测需要 Chrome 和 `playwright-core`。另开一个终端运行 `python3 run.py 15929`，再在项目根目录执行以下命令。[回座测试](../../../qa/board_recovery.cjs) 默认用 Chromium，安装相应浏览器后也可将环境变量 `BROWSER` 设为 `webkit` 或 `firefox`。测试只连接本机，截图默认写入 `qa-results`。

```sh
node qa/mine_logic.cjs
node qa/mines_play.cjs
node qa/mines_modes.cjs
node qa/board_recovery.cjs minesweeper
```

[返回游戏索引](../../README.md)
