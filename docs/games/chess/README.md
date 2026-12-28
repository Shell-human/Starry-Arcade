# 国际象棋（chess）

独立房间标识 `chess`，固定 2 人，支持 AI。准备区 `side` 指第一席的执子颜色，可选 `w`、`b`、`random`，默认白方。电脑棋力 `level` 可选 1、2、3，默认 2。白方先走。将死获胜，逼和、三次重复、五十回合、子力不足或达到 600 个半回合可判和。

## 从哪里改

[房间注册](../../../games/__init__.py) → [ChessGame](../../../games/desk.py) → [DeskPark 规则和 AI](../../../vendors/desk/engine.cjs)。由 [房间消息处理](../../../core/hub.py) 分发操作，Python 持有整局状态，首次开局按需启动共享 Node 进程。保留 [MIT 许可](../../../static/packs/desk/LICENSE.txt)。

[前端](../../../static/js/g_chess.js)、[样式](../../../static/css/chess.css)。六种棋子的 SVG 轮廓在 `crowns`，`drawing()` 与公共底座一起绘制。复盘由 `startBoard()` 和 `replay()` 在浏览器中重建。

## 操作与回包

下文 `g = Hub.getState().game`，`v = g.desk` 是本座位视图。通过 [浏览器通信模块](../../../static/js/hub.js) 提交回合动作时须携带本座位当前的 `g.key`。引擎用 0–63 格号，从 a1 开始，e2 到 e4 的白兵首步是 `Hub.sendAction("move",{from:12,to:28,key:g.key})`。升变还需 `promo`，值为 `q/r/b/n` 之一。用 `v.colors[v.seat]` 决定视角，`v.side` 表示轮到哪方。双方都可见 `v.legal`，只有 `v.active` 的座位可以提交。

## 双端操作与断线恢复

可点选起点、终点或拖动棋子，键盘用方向键移动并用 Enter 选格。开启二次确认后，预览同时标出易位时的车、吃过路兵时要移除的兵，确认后才提交。升变选择框支持 Tab、左右键和 Q/R/B/N 快捷键，Esc 取消。断线后放弃未确认的操作，重连按服务端棋谱重绘，不自动补走。

右键拖动或打开「标注」可画箭头，点一下画圈。键盘可用两次 Enter 指定两端。重复画同一标注会删除它，也可一键清空。本机只保留当前局面最近 16 条，翻转棋盘时跟着格号切换，换局面即清空，其他玩家看不到。终局可用左右键逐步复盘、复制 FEN，或导出 PGN 与棋盘图。分享前留意是否主动勾选了昵称。

## 易错点与隐私

黑方翻转仅改变显示坐标，不能再逆转网络格号。`v.check` 是被将军的王所在格，0 也可能有效。复盘要同时处理易位的车和吃过路兵的被吃格。棋局与棋谱公开，避免把房间登录令牌、服务端随机状态或其他人的动作键写入回放。与 AI 对弈时按 `canUndo` 开放悔棋，两名真人对局不开放。

## 个人结算与语言切换

[牌桌裁判](../../../games/desk.py)按每盘统计每位真人被接受的有效决策。电脑代下超过一半时，标记该座位为辅助席。辅助席保留桌面成绩，扣分照常，不授个人胜利和房间加分。房间看 `winner.ids` 和 `winner.assisted`。棋盘不提供一键选步。显示合法落点、预览、标注、悔棋和回放都不算辅助。断线期间有其他真人在线时，裁判按桌游共用的 30 秒宽限处理。棋谱、局面与将死等结局按桌面规则保留。

用 `?lang=en` 查看 Chess，局中可切回中文。修改[英文词条](../../../static/js/i18n/tables.js)和[英文布局](../../../static/css/en_tables.css)时保持协议字段不变，并复测[个人结算](../../../tests/test_desk_credit.py)。

## 从项目根目录复测

```sh
python3 -m unittest discover -s tests -p 'test_extended.py'
```

[test_extended.py](../../../tests/test_extended.py) 应全部通过。其中 `test_full_switch` 核对房间切换、人数与 AI 注册、开局和各席位状态序列化。下列规则还需要另测。

1. 首席选黑并添加 AI，电脑应先走。自己走一步，等它应手后点悔棋，棋谱应只留下电脑开局的一步。
2. 两个真人依次走 f3、e5、g4、Qh4。白方被将死，黑方房间分增加 10。复盘拖回开局再回终局，棋子位置、记谱与胜者应保持一致。

浏览器实测需要 Chrome 和 `playwright-core`，另需 `chess.js@1.4.0` 独立校验棋谱。另开一个终端运行 `python3 run.py 15929`，再在项目根目录执行以下命令。[回座测试](../../../qa/board_recovery.cjs) 默认用 Chromium，安装相应浏览器后也可将环境变量 `BROWSER` 设为 `webkit` 或 `firefox`。测试只连接本机，截图默认写入 `qa-results`。

```sh
node qa/chess_play.cjs
node qa/board_recovery.cjs chess
```

[返回游戏索引](../../README.md)
