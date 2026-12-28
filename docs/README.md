# 星夜游戏厅 · 逐款维护索引

[项目启动、协议和测试](../README.md) · [双语题库与辅助局](LANGUAGES.md) · [注册表](../games/__init__.py) · [大厅入口](../static/js/lobby.js) · [共用房间](../core/hub.py)

点游戏名打开对应 README。按标识搜索时，可直接在项目根查找 `docs/games/<标识>/README.md`。各篇的测试命令均从项目根执行。

大厅共 43 个入口，含 42 个联机项目和 1 个本机工具。服务端目录有 39 项，其中 `board` 展开为五款棋。创建棋局时使用 `game=board` 和对应的 `subgame`，换游戏时传 `game_id=board` 和 `options.subgame`。其余联机项目用表中的标识作游戏 ID。

## 棋牌益智（17）

| 维护说明 | 标识 | 人数 | AI 补位 |
| --- | --- | --- | --- |
| [UNO](games/uno/README.md) | `uno` | 2–10 | 支持 |
| [斗地主](games/doudizhu/README.md) | `doudizhu` | 3 | 支持 |
| [德州扑克](games/poker/README.md) | `poker` | 2–9 | 支持 |
| [21 点](games/blackjack/README.md) | `blackjack` | 1–7 | 无 |
| [扫雷](games/minesweeper/README.md) | `minesweeper` | 1–12 | 无 |
| [五子棋](games/gomoku/README.md) | `gomoku` | 2 | 支持 |
| [中国象棋](games/xiangqi/README.md) | `xiangqi` | 2 | 支持 |
| [四子棋](games/connect4/README.md) | `connect4` | 2 | 支持 |
| [黑白棋](games/othello/README.md) | `othello` | 2 | 支持 |
| [海战棋](games/battleship/README.md) | `battleship` | 2 | 支持 |
| [四川麻将](games/mahjong/README.md) | `mahjong` | 4 | 支持 |
| [掼蛋](games/guandan/README.md) | `guandan` | 4 | 支持 |
| [六贯棋](games/hex/README.md) | `hex` | 2 | 支持 |
| [国际象棋](games/chess/README.md) | `chess` | 2 | 支持 |
| [魔法出包](games/magic/README.md) | `magic` | 2–5 | 支持 |
| [卡旦岛](games/island/README.md) | `island` | 2–4 | 支持 |
| [宝石商会](games/gems/README.md) | `gems` | 2–4 | 支持 |

## 脑洞派对（7）

| 维护说明 | 标识 | 人数 | AI 补位 |
| --- | --- | --- | --- |
| [你画我猜](games/draw_guess/README.md) | `draw_guess` | 2–12 | 无 |
| [画画传声筒](games/gartic/README.md) | `gartic` | 2–12 | 无 |
| [行动代号](games/codenames/README.md) | `codenames` | 2–12 | 无 |
| [词语拆弹](games/bombparty/README.md) | `bombparty` | 2–10 | 支持 |
| [波长](games/wavelength/README.md) | `wavelength` | 2–12 | 无 |
| [暗号截听](games/encrypto/README.md) | `encrypto` | 4–8 | 无 |
| [真假答案](games/fibfinder/README.md) | `fibfinder` | 3–12 | 无 |

## 实时动作（12）

| 维护说明 | 标识 | 人数 | AI 补位 |
| --- | --- | --- | --- |
| [俄罗斯方块](games/tetris/README.md) | `tetris` | 1–8 | 支持 |
| [泡泡堂](games/bomberman/README.md) | `bomberman` | 2–6 | 支持 |
| [贪吃蛇](games/snake/README.md) | `snake` | 2–8 | 支持 |
| [坦克大战](games/tank/README.md) | `tank` | 2–6 | 支持 |
| [弹弹堂](games/artillery/README.md) | `artillery` | 2–6 | 支持 |
| [桌面飞车](games/webracing/README.md) | `webracing` | 1–4 | 无 |
| [无人机前线](games/drones/README.md) | `drones` | 1–4 | 支持 |
| [3D 台球](games/billiards/README.md) | `billiards` | 1–2 | 支持 |
| [街机网球](games/webtennis/README.md) | `webtennis` | 1–2 | 无 |
| [像素足球](games/websoccer/README.md) | `websoccer` | 1–2 | 无 |
| [冰泡对决](games/icepop/README.md) | `icepop` | 1–20 | 支持 |
| [分屏卡丁车](games/pitparty/README.md) | `pitparty` | 1–4 | 支持 |

## 聚会推理与工具（7）

| 维护说明 | 标识 | 人数 | AI 补位 |
| --- | --- | --- | --- |
| [阿瓦隆](games/avalon/README.md) | `avalon` | 5–10 | 无 |
| [狼人杀](games/werewolf/README.md) | `werewolf` | 6–15 | 无 |
| [谁是卧底](games/undercover/README.md) | `undercover` | 4–15 | 无 |
| [害你在心口难开](games/heart/README.md) | `heart` | 3–15 | 无 |
| [真心话大冒险](games/truth/README.md) | `truth` | 2–20 | 无 |
| [记分板](games/score/README.md) | `score` | 2–20 | 无 |
| [聚会小工具](games/tools/README.md) | `tools` | 本机 | 无 |

