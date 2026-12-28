<div align="center">

# Starry Arcade · 星夜游戏厅

**Self-Hosted Bilingual (EN / 中文) Multiplayer Browser Game Hall · 开源自托管中英双语联机网页游戏厅**

[![Version](https://img.shields.io/badge/version-v4.4.0-6366f1?style=flat-square)](https://github.com/Shell-human/Starry-Arcade/releases/tag/v4.4.0)
[![Games](https://img.shields.io/badge/games-43%20(42%20Online%20%2B%20Toolkit)-10b981?style=flat-square)](#games)
[![Bilingual](https://img.shields.io/badge/language-English%20%2F%20%E4%B8%AD%E6%96%87-0ea5e9?style=flat-square)](docs/LANGUAGES.md)
[![Docker](https://img.shields.io/badge/Docker-Compose%20Ready-2496ed?style=flat-square&logo=docker&logoColor=white)](#quick-start)
[![Runtime](https://img.shields.io/badge/Python%203.11%2B%20%7C%20Node.js%2022%2B-f59e0b?style=flat-square)](#python-node)
[![License: MIT](https://img.shields.io/badge/license-MIT%20(Original%20Code)-3b82f6?style=flat-square)](LICENSE)
[![GitHub Stars](https://img.shields.io/github/stars/Shell-human/Starry-Arcade?style=flat-square&color=eab308)](https://github.com/Shell-human/Starry-Arcade/stargazers)

**Play 43 browser games with friends from phones and computers using a single self-hosted URL.**  
Starry Arcade bundles **42 online multiplayer games** + **1 local party toolkit** across tabletop & card classics, drawing & word party games, social deduction, real-time arcade battles, sports, and 3D chase-camera racing. Instant room codes, QR invites, AI bots, interactive practice lessons, **mixed-language EN/ZH rooms**, zero database, and one-command Docker Compose deployment.

**一个朋友之间开房即玩的中英双语自托管网页游戏厅** —— 内置 **43 款**桌面棋牌、脑洞派对、聚会推理、实时动作与 3D 竞速游戏（42 款支持在线联机 + 1 套本机聚会小工具）。手机和电脑同一网址免注册开玩，支持同房中英各自切换界面、AI 补位与单人试玩，零数据库，Docker 一键启动。

[Gameplay Screenshots](#gameplay) · [All 43 Games](#games) · [Quick Start](#quick-start) · [Bilingual & Scoring](docs/LANGUAGES.md) · [Deploy Guide](docs/DEPLOY.md) · [FAQ](#faq) · [English-Only README](README.en.md) · [Releases](https://github.com/Shell-human/Starry-Arcade/releases)

</div>

---

<a id="lobby-preview"></a>
## Lobby Preview · 大厅预览

### English Lobby (`?lang=en`)

<p align="center">
  <img src="docs/preview/desktop-en.jpg" width="78%" alt="Starry Arcade self-hosted multiplayer browser game hall desktop English lobby showing categories, search, AI badges, and instant room join">
  <img src="docs/preview/phone-en.jpg" width="20%" alt="Starry Arcade mobile English lobby with two-column game library and quick join">
</p>

### Chinese Lobby · 中文大厅 (`?lang=zh`)

<p align="center">
  <img src="docs/preview/desktop.jpg" width="78%" alt="星夜游戏厅 Starry Arcade 电脑端中文大厅：游戏分类筛选、搜索、开房码与好友邀请界面">
  <img src="docs/preview/phone.jpg" width="20%" alt="星夜游戏厅 Starry Arcade 手机端中文大厅：双列游戏卡片与快捷加入房间">
</p>

---

<a id="gameplay"></a>
## Gameplay Screenshots · 实机游玩截图

All screenshots below are captured directly from a running **Starry Arcade v4.4.0** instance in the browser (no external plugins or app installs required).  
以下均为 **Starry Arcade v4.4.0** 浏览器实机运行截图，无需安装客户端或插件。

| [Tabletop Racer · 桌面飞车](docs/games/webracing/README.md) | [Split Kart · 分屏卡丁车](docs/games/pitparty/README.md) |
| :---: | :---: |
| <img src="docs/preview/game-webracing.jpg" width="100%" alt="Tabletop Racer 桌面飞车 browser multiplayer chase-camera miniature racing game screenshot"> | <img src="docs/preview/game-pitparty.jpg" width="100%" alt="Split Kart 分屏卡丁车 3D multiplayer browser kart racing with drift and boost controls"> |
| *Chase-camera drift racing on 6 tracks · 车后视角迷你赛道漂移竞速* | *3D kart racing with items, drift boost & mobile pedals · 3D 卡丁车漂移蓄能道具赛* |

| [3D Pool · 3D 台球](docs/games/billiards/README.md) | [Wind Artillery · 弹弹堂](docs/games/artillery/README.md) |
| :---: | :---: |
| <img src="docs/preview/game-billiards.jpg" width="100%" alt="3D Pool 3D 台球 multiplayer Three.js browser billiards game with cue aiming and spin dial"> | <img src="docs/preview/game-artillery.jpg" width="100%" alt="Wind Artillery 弹弹堂 multiplayer browser turn-based artillery battle screenshot"> |
| *Three.js 3D billiards with spin dial & cue view · 3D 台球瞄准走位与杆法控制* | *Wind-adjusted artillery duels on destructible hills · 借风抛射与地形破坏炮战* |

| [Bubble Arena · 泡泡堂](docs/games/bomberman/README.md) | [Codenames · 行动代号](docs/games/codenames/README.md) |
| :---: | :---: |
| <img src="docs/preview/game-bomberman.jpg" width="100%" alt="Bubble Arena 泡泡堂 multiplayer Bomberman-style browser arena battle on Neon Hub map"> | <img src="docs/preview/game-codenames.jpg" width="100%" alt="Codenames 行动代号 bilingual multiplayer browser word association party game board"> |
| *Up to 6 players across 9 maps with skill upgrades · 九张地图多人实时技能炸弹对战* | *Bilingual 5×5 Spymaster word grid with shared room deck · 双语词库团队猜词对决* |

| [Island Settlers · 卡旦岛](docs/games/island/README.md) | [Gem Market · 宝石商会](docs/games/gems/README.md) |
| :---: | :---: |
| <img src="docs/preview/game-island.jpg" width="100%" alt="Island Settlers 卡旦岛 multiplayer hex resource trading and settlement strategy board game"> | <img src="docs/preview/game-gems.jpg" width="100%" alt="Gem Market 宝石商会 multiplayer engine-building gem and noble tabletop strategy game"> |
| *Hex-grid resource trading, roads & settlements · 六边形资源拓荒与交易桌游* | *Gem engine-building, card reservations & nobles · 宝石筹码构筑与贵族卡竞争* |

| [Texas Hold'em · 德州扑克](docs/games/poker/README.md) | [Sichuan Mahjong · 四川麻将](docs/games/mahjong/README.md) |
| :---: | :---: |
| <img src="docs/preview/game-poker.jpg" width="100%" alt="Texas Hold'em 德州扑克 multiplayer browser poker table with blinds, pot, and AI bots"> | <img src="docs/preview/game-mahjong.jpg" width="100%" alt="Sichuan Mahjong 四川麻将 4-player online browser mahjong table with Swap 3 phase"> |
| *2–9 player poker table with rising blinds & hand history · 多人围桌博弈与涨盲赛* | *4-player Bloody-Battle Mahjong with Swap 3 & AI fill · 换三张定缺血战到底* |

---

<a id="highlights"></a>
## Highlights · 核心特性

| Feature / 特性 | English Overview | 中文说明 |
| --- | --- | --- |
| **43-in-1 Browser Game Hall**<br>43 款游戏一站式大厅 | 17 tabletop & board games, 7 party & word games, 12 real-time arcade/sports/3D racing games, 6 social deduction & score tools, plus a local party toolkit. | 涵盖 17 款棋牌桌游、7 款脑洞派对、12 款实时动作/体育/3D 竞速、6 款聚会推理与记分工具 + 1 套本机聚会工具箱。 |
| **True Bilingual Same-Room Play**<br>真正的中英同房双语 (`v4.4.0`) | Switch languages anytime via the globe button or `?lang=en` / `?lang=zh`. **Players in the same room can use different UI languages** while sharing one deck locked at room creation. | 点击地球图标、房内顶栏/「更多」或访问 `?lang=en` / `?lang=zh` 随时切换；**同房玩家可用不同界面语言**，题库按建房语言统一锁定不串题。 |
| **Zero-Friction Desktop & Mobile**<br>免注册跨端开房与练习 | Same URL on phones and computers. Invite via room code, URL, or QR code; auto-rejoin seats within 24 hours (up to 6 rooms); tap the **book icon** on any card for a solo interactive practice before hosting. | 手机电脑同址即玩，免登录；支持房间码、链接和二维码邀请与 24 小时断线回座（最多 6 房）；点卡片书本图标可先单人练习再开房。 |
| **Chase-Camera Racing & Multitouch**<br>车后视角竞速与双端操控 | [Tabletop Racer](docs/games/webracing/README.md) and [Split Kart](docs/games/pitparty/README.md) use chase-camera steering—Arrow keys / WASD on desktop, simultaneous steering & pedal multitouch on mobile. | [桌面飞车](docs/games/webracing/README.md) 与 [分屏卡丁车](docs/games/pitparty/README.md) 采用车后跟随视角，电脑方向键/WASD，手机支持方向与踏板同时多点触控。 |
| **AI Bots & Fair Assisted Scoring**<br>AI 补位与「辅助局」计分 | 25 games support AI bots and solo play. Seven tabletop games and co-op Minesweeper track autoplay/hint usage and label heavily assisted seats **Assisted** while keeping team results intact. | 25 款游戏支持 AI 补位与单人开局；7 款棋牌和合作扫雷统计托管/采纳提示比例，超半数记为「辅助局」，保留牌桌与队友结算。 |
| **Zero-DB Self-Hosted Architecture**<br>零数据库轻量自托管 | In-memory rooms with no database, accounts, or cloud API keys. Includes **69 procedurally synthesized Web Audio sound effects** and a security-hardened Docker setup (`read_only`, `cap_drop: ALL`). | 纯内存房间，无需数据库、账号或外部 API 密钥；内置 **69 种 Web Audio 程序合成音效**；Docker 默认 `read_only` + `cap_drop: ALL` 安全加固。 |

---

<a id="games"></a>
## All 43 Games · 43 款游戏全览

Click any game title to open its maintenance & rules guide (rules, WebSocket actions, source files, and test checklist). See the full index in [docs/README.md](docs/README.md).  
点击任意游戏名称可查看对应维护文档（含规则、协议、源码入口与测试清单），完整索引见 [docs/README.md](docs/README.md)。

### Tabletop & Board Games · 棋牌益智 (17)

| Game / 游戏 | ID | Players | AI | Description / 简介 |
| --- | --- | :---: | :---: | --- |
| [UNO](docs/games/uno/README.md) | `uno` | 2–10 | ✅ | Call UNO, challenge draws, multi-round points · 喊牌、质疑，挑战积分赛 |
| [Dou Dizhu · 斗地主](docs/games/doudizhu/README.md) | `doudizhu` | 3 | ✅ | Fight the Landlord with card counter & drag selection · 记牌、滑选，打多局积分 |
| [Texas Hold'em · 德州扑克](docs/games/poker/README.md) | `poker` | 2–9 | ✅ | Bluff, bet, optional automatic blind levels · 围桌博弈，可选自动涨盲 |
| [Blackjack · 21 点](docs/games/blackjack/README.md) | `blackjack` | 1–7 | — | Beat the dealer without going bust · 要牌或停牌，别超过 21 |
| [Minesweeper · 扫雷](docs/games/minesweeper/README.md) | `minesweeper` | 1–12 | — | Cooperative clearing or timed multiplayer race · 合作排雷，挑战限时通关 |
| [Gomoku · 五子棋](docs/games/gomoku/README.md) | `gomoku` | 2 | ✅ | Classic five-in-a-row strategy board game · 横、竖、斜线先连五子 |
| [Xiangqi · 中国象棋](docs/games/xiangqi/README.md) | `xiangqi` | 2 | ✅ | Chinese Chess with step-by-step replay · 楚河对弈，逐步复盘 |
| [Connect Four · 四子棋](docs/games/connect4/README.md) | `connect4` | 2 | ✅ | Drop discs to line up four · 选列落子，抢先连四 |
| [Reversi (Othello) · 黑白棋](docs/games/othello/README.md) | `othello` | 2 | ✅ | Trap and flip rival discs · 夹住对手，翻转棋子 |
| [Battleship · 海战棋](docs/games/battleship/README.md) | `battleship` | 2 | ✅ | Hide your fleet and call coordinates · 布下舰队，盲猜对方坐标 |
| [Sichuan Mahjong · 四川麻将](docs/games/mahjong/README.md) | `mahjong` | 4 | ✅ | Swap 3, drop a suit, bloody-battle scoring · 换三张，定缺，血战到底 |
| [Guandan · 掼蛋](docs/games/guandan/README.md) | `guandan` | 4 | ✅ | 2v2 partnership climbing card game · 两两组队，争当头游 |
| [Hex · 六贯棋](docs/games/hex/README.md) | `hex` | 2 | ✅ | Link opposite sides of the hex grid · 突破封锁，连通同色两边 |
| [Chess · 国际象棋](docs/games/chess/README.md) | `chess` | 2 | ✅ | Full chess rules, castling & AI opponents · 王车易位，设局将杀 |
| [Spell Clash · 魔法出包](docs/games/magic/README.md) | `magic` | 2–5 | ✅ | Deduce your own hidden spells from rivals · 看对手，猜自己的咒语 |
| [Island Settlers · 卡旦岛](docs/games/island/README.md) | `island` | 2–4 | ✅ | Trade resources, build roads & settle · 修路建村，交换资源拓荒 |
| [Gem Market · 宝石商会](docs/games/gems/README.md) | `gems` | 2–4 | ✅ | Collect gems, reserve cards & attract nobles · 积累宝石，经营你的商会 |

### Party & Word Games · 脑洞派对 (7)

| Game / 游戏 | ID | Players | AI | Description / 简介 |
| --- | --- | :---: | :---: | --- |
| [Draw & Guess · 你画我猜](docs/games/draw_guess/README.md) | `draw_guess` | 2–12 | — | Sketch a clue while friends race to guess · 画出关键词，让好友抢答 |
| [Sketch Relay · 画画传声筒](docs/games/gartic/README.md) | `gartic` | 2–12 | — | Telephone drawing & caption chain · 传一句画一张，越传越歪 |
| [Codenames · 行动代号](docs/games/codenames/README.md) | `codenames` | 2–12 | — | Give clues to find agents, avoid the assassin · 听线索找队友，避开杀手 |
| [Word Bomb · 词语拆弹](docs/games/bombparty/README.md) | `bombparty` | 2–10 | ✅ | Fast word chain (English & Chinese decks) · 接上词，把炸弹传下去 |
| [Wavelength · 波长](docs/games/wavelength/README.md) | `wavelength` | 2–12 | — | Turn the dial to match your team's thinking · 转动指针，猜队友的想法 |
| [Code Intercept · 暗号截听](docs/games/encrypto/README.md) | `encrypto` | 4–8 | — | Transmit codes & crack the rival channel · 编暗号，截听对方频道 |
| [Bluff Quiz · 真假答案](docs/games/fibfinder/README.md) | `fibfinder` | 3–12 | — | Make up a convincing fake answer to fool the room · 编个假答案，骗过所有人 |

### Real-Time Arcade, Sports & Racing · 实时动作与竞速 (12)

| Game / 游戏 | ID | Players | AI | Description / 简介 |
| --- | --- | :---: | :---: | --- |
| [Falling Blocks · 俄罗斯方块](docs/games/tetris/README.md) | `tetris` | 1–8 | ✅ | Competitive line-clearing & rock-digging battle · 连消对战，竞速挖穿石层 |
| [Bubble Arena · 泡泡堂](docs/games/bomberman/README.md) | `bomberman` | 2–6 | ✅ | Bomberman-style arena across nine maps · 九张地图，升级技能封路 |
| [Snake · 贪吃蛇](docs/games/snake/README.md) | `snake` | 2–8 | ✅ | Dash, cut off rivals & ferry pearls · 冲刺截击，运送珍珠 |
| [Tank Battle · 坦克大战](docs/games/tank/README.md) | `tank` | 2–6 | ✅ | Pick vehicles to capture points or escort the core · 选战车，抢点或护送 |
| [Wind Artillery · 弹弹堂](docs/games/artillery/README.md) | `artillery` | 2–6 | ✅ | Read the wind and survive the rising tide · 借风开炮，躲避涨潮 |
| [Tabletop Racer · 桌面飞车](docs/games/webracing/README.md) | `webracing` | 1–4 | — | Chase-camera miniature track drift racing · 弯道漂移，竞速或集星 |
| [Drone Front · 无人机前线](docs/games/drones/README.md) | `drones` | 1–4 | ✅ | Scout fog of war with air-ground tactics · 穿越迷雾，空地协同 |
| [3D Pool · 3D 台球](docs/games/billiards/README.md) | `billiards` | 1–2 | ✅ | Three.js 3D billiards with dedicated physics worker · 瞄准走位，练习杆法 |
| [Arcade Tennis · 街机网球](docs/games/webtennis/README.md) | `webtennis` | 1–2 | — | Anticipate bounces and charge curved shots · 预判落点，蓄力打弧线球 |
| [Pixel Soccer · 像素足球](docs/games/websoccer/README.md) | `websoccer` | 1–2 | — | Through balls, shots & penalty shootouts · 直塞、射门和点球决胜 |
| [Bubble Duel · 冰泡对决](docs/games/icepop/README.md) | `icepop` | 1–20 | ✅ | Bank shots and rescue stars up to 20 players · 反弹连消，救出星星 |
| [Split Kart · 分屏卡丁车](docs/games/pitparty/README.md) | `pitparty` | 1–4 | ✅ | 3D kart drifting, boosts & track items · 漂移蓄能，冲向终点 |

### Social Deduction & Party Tools · 聚会推理与工具 (7)

| Game / 游戏 | ID | Players | AI | Description / 简介 |
| --- | --- | :---: | :---: | --- |
| [Avalon · 阿瓦隆](docs/games/avalon/README.md) | `avalon` | 5–10 | — | Assemble quest teams and protect Merlin · 组队做任务，掩护梅林 |
| [Werewolf · 狼人杀](docs/games/werewolf/README.md) | `werewolf` | 6–15 | — | Night roles and daytime village votes · 夜里行动，白天找狼 |
| [Undercover · 谁是卧底](docs/games/undercover/README.md) | `undercover` | 4–15 | — | Describe your secret word and spot the spy · 描述手中的词，揪出卧底 |
| [Forbidden Actions · 害你在心口难开](docs/games/heart/README.md) | `heart` | 3–15 | — | Catch friends breaking their hidden taboo · 当心说出自己的禁忌 |
| [Truth or Dare · 真心话大冒险](docs/games/truth/README.md) | `truth` | 2–20 | — | Prompts, dares & anonymous compatibility polls · 抽题挑战，匿名测默契 |
| [Scoreboard · 记分板](docs/games/score/README.md) | `score` | 2–20 | — | Round-by-round high-score or low-score tracker · 分局记分，支持低分获胜 |
| [Party Tools · 聚会小工具](docs/games/tools/README.md) | `tools` | Local | — | Dice, coin flip, spin wheel, teams & timer · 骰子、硬币、转盘和分组 |

---

<a id="quick-start"></a>
## Quick Start · 快速部署与启动

### Option 1: Docker Compose (Recommended · 推荐)

Install Docker with Compose v2, clone this repository (or unpack the [latest release archive](https://github.com/Shell-human/Starry-Arcade/releases)), and run inside the directory containing [compose.yaml](compose.yaml):  
安装带 Compose v2 的 Docker，克隆仓库或解压发布包后进入含 [compose.yaml](compose.yaml) 的目录执行：

```sh
docker compose up --build -d
docker compose ps
```

Once `docker compose ps` reports `healthy`, open:
- **English Lobby**: [http://127.0.0.1:8084/?lang=en](http://127.0.0.1:8084/?lang=en)
- **中文大厅**: [http://127.0.0.1:8084/?lang=zh](http://127.0.0.1:8084/?lang=zh)

Tap the **book icon** on any game card to practice solo, or open a private browser window to test two seats in the same room.

> **LAN & Mobile Access · 局域网与手机访问**: By default Compose binds to `127.0.0.1` only. To let phones or friends on your LAN connect, create a `.env` file beside `compose.yaml` and run `docker compose up -d` (set `BIND_ADDRESS` to a specific LAN IP if preferred; change `HOST_PORT` if `8084` is busy):
>
> ```dotenv
> BIND_ADDRESS=0.0.0.0
> HOST_PORT=8084
> ```
>
> Open the lobby via your host's **LAN IP** before sharing invitation links or QR codes (links generated from `127.0.0.1` point guests back to their own device).

Useful Docker commands / 常用容器命令:

```sh
# View recent logs / 查看最近日志
docker compose logs --tail 40 arcade

# Self-test all 42 online games in both EN and ZH inside a temporary container / 双语全量自检
docker compose run --rm --no-deps arcade python qa/public.py --self-test

# Stop the service (clears in-memory rooms & scores) / 关闭大厅
docker compose down
```

---

<a id="python-node"></a>
### Option 2: Run with Python & Node.js · 直接运行源码

Requires **Python 3.11+** and **Node.js 22+**. Frontend assets and Node.js game workers are already built—no `npm install`, database, or external API key is needed at runtime.  
需要 **Python 3.11+** 与 **Node.js 22+**；前端和工作进程已预编译，运行时**无需 `npm install`**，无需数据库或云 API 密钥。

**macOS & Linux**

```sh
node --version
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python run.py 15929
```

**Windows PowerShell**

```powershell
node --version
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe run.py 15929
```

Open [http://127.0.0.1:15929/?lang=en](http://127.0.0.1:15929/?lang=en) or [http://127.0.0.1:15929/](http://127.0.0.1:15929/) (direct game anchors like [Bubble Arena](http://127.0.0.1:15929/#game-bomberman) or [Gomoku](http://127.0.0.1:15929/#game-gomoku) also work).

---

<a id="lan"></a>
### LAN Play & Reverse Proxy · 局域网联机与反向代理

- [run.py](run.py) listens on localhost only. For direct LAN play without Docker, run `python server.py` inside the virtual environment (binds all interfaces on port `8084` by default; override with `PORT`).
- A single process serves pages, REST API, and WebSockets. Behind Nginx, Caddy, or Traefik, serve from root `/`, proxy `/static/`, `/ui/`, `/api/`, `/health`, and `/ws/`, and preserve WebSocket `Upgrade` headers on `/ws/` (the browser picks `ws://` or `wss://` automatically).
- Rooms, seats, matches, and scores live in memory—run **one process per deployment** (restarting ends active matches).
- Check `GET /health` for version & active room count, and start a 3D Pool match to confirm Node.js worker spawning. Full Nginx snippets, upgrade steps, and troubleshooting are in [docs/DEPLOY.md](docs/DEPLOY.md).

---

<a id="bilingual"></a>
## Bilingual Rooms & Assisted Rounds · 中英双语与辅助局

- **Mixed-language rooms (`v4.4.0`)**: Use the globe button on the home screen, the top-bar language toggle (or **More / 更多** on portrait phones), or `?lang=en` / `?lang=zh`. Each browser saves its own preference (`starry.lang`), while the host's language at **room creation** determines the shared word/question deck across game switches, host transfers, and reconnects. To change deck language, switch language first and create a new room.
- **Upgrading from older versions**: Refresh already-open browser tabs after upgrading to `4.4.0`.
- **Assisted-round badge (`Assisted / 辅助局`)**: In Dou Dizhu, Guandan, Sichuan Mahjong, Chess, Spell Clash, Island Settlers, Gem Market, and co-op Minesweeper, if over half of a seat's eligible decisions come from autoplay or explicitly accepted hints, table outcomes and teammate rewards remain intact, while that seat is marked **Assisted** without personal win credit or positive room points. Full details in [docs/LANGUAGES.md](docs/LANGUAGES.md).

---

<a id="architecture"></a>
## Architecture & Protocol · 架构与联机协议

### Codebase Layer Map · 代码分层入口

| Layer / 模块 | Entry Points / 核心入口 | Focus Areas / 重点检查 |
| --- | --- | --- |
| Game Registry | [games/\_\_init\_\_.py](games/__init__.py), [games/base.py](games/base.py) | Seat limits, AI fill, `board` subgames, per-game READMEs |
| Lobby & Lazy Assets | [lobby.js](static/js/lobby.js), [hub.js](static/js/hub.js), [assets.py](core/assets.py), [index.html](static/index.html) | Art atlas coordinates, bundle order, clean teardown on switch |
| Bilingual i18n | [lang.js](static/js/i18n/lang.js), [english_words.py](games/english_words.py), [LANGUAGES.md](docs/LANGUAGES.md) | On-demand `en-*.js/css`, stable protocol keys, raw player text |
| Practice & Guides | [learn/core.js](static/js/learn/core.js), [guide.js](static/js/guide.js) | Local solo practice, rule parity, touch/keyboard & reduced motion |
| Invites & Rejoin | [ticket.js](static/js/ticket.js), [seat_cache.js](static/js/seat_cache.js), [room_link.js](static/js/room_link.js) | Invite verification after game switch, reconnects (up to 6 rooms / 24h) |
| Rooms, Ballot & Rounds | [server.py](server.py), [hub.py](core/hub.py), [ballot.py](core/ballot.py), [rounds.py](core/rounds.py), [participation.py](games/participation.py) | Host auth, next-game vote, up to 24 rounds/seat & Assisted tracking |

### API v2 & WebSocket Session Flow · 一次联机请求流程

1. Fetch `GET /api/v2/catalog` for games and `ui` bundles. Create a room with `POST /api/v2/create`, e.g. `{"game":"board","subgame":"xiangqi","name":"Nova","lang":"en","options":{}}` (`"en"` selects English decks; anything else defaults to `"zh"`). Guests join via `POST /api/v2/join` with `code`, `name`, and optional `expected_game` (refresh room info on `409`).
2. Connect WebSocket to `/ws/{code}` and send `{"type":"hello","pid":"...","token":"...","tag":"24-hex-chars","resume":false}` within 7 seconds (`pid` and `token` come from the create/join response; reconnects keep `tag` with `resume:true`). Never expose seat tokens in invites, logs, or screenshots.
3. Host sends `{"type":"action","action":"start_game","data":{}}` (lobby also supports `set_options` and `add_ai`).
4. Read per-seat visible snapshots from `type=state` frames (`Hub.getState().game` in browser); use `back_to_lobby` or `switch_game` (`game_id`, `options`) to change games.

---

<a id="testing"></a>
## Verification & Testing · 验证与回归测试

### Python Core & Protocol Checks

Run from the project root inside the virtual environment (first command runs a temporary loopback server; third command briefly uses port `18084`):

```sh
python qa/public.py --self-test
python -m unittest discover -s tests
python tests/test_all_games.py
python notices.py --check
```

Against a running `python run.py 15929` server (tests all 42 online entries in both EN and ZH rooms via real WebSockets):

```sh
HOST=http://127.0.0.1:15929 python qa/public.py
# Static assets & version check only (creates no rooms)
HOST=http://127.0.0.1:15929 python qa/public.py --static-only
```

### Node.js Rules, Bilingual, Racing & Browser Suites

Install Chrome and optional dev dependencies in the project root (browser scripts target `http://127.0.0.1:15929` by default; override with `HOST`):

```sh
npm ci --ignore-scripts
npm test                # SFX, seat cache, game rules, tennis & soccer physics
npm run test:racing     # Throttle, steering, chase camera & kart engine invariants
npm run test:language   # Mixed-language rooms, deck lock, reconnects & exports
npm run test:browser    # Room shell & table settlement browser checks
npm run test:walk       # Desktop & mobile viewport sweep
```

- **Full bilingual cold-start & live-switch sweep (macOS / Linux)**: `UI_LANG=en SWITCH_LANG=1 STRICT_LANG=1 node qa/walk.cjs`
- **Racing track & camera checks**: with `python run.py 15929` running, execute `node qa/chase_view.cjs` and `node qa/kart_controls.cjs`.
- **Byte-for-byte worker rebuild verification**: `python qa/rebuild.py` (see [docs/DEPLOY.md](docs/DEPLOY.md)).
- When adding a game, update [docs/README.md](docs/README.md), the game's README, and verify [tests/test_game_docs.py](tests/test_game_docs.py).

---

<a id="faq"></a>
## FAQ · 常见问题

**Q: Does Starry Arcade need a database, Redis, or user accounts? / 需要数据库或注册账号吗？**  
No. All rooms, seats, and match history run in process memory; browsers only cache local preferences (volume, language, favorites, and 24-hour rejoin tokens).  
不需要。房间与战绩全在内存中运行，浏览器仅本地保存偏好与最近 24 小时的回座凭据，无外部账号或追踪脚本。

**Q: Can English-speaking and Chinese-speaking friends play in the same room? / 中英文玩家可以同房联机吗？**  
Yes! Since `v4.4.0`, every seat can switch its UI language independently at any time, while sharing the word/question deck chosen by the host when creating the room.  
可以。`v4.4.0` 支持每人随时切换各自界面语言，题库按建房语言统一锁定，昵称、聊天和画作保留原文。

**Q: Why won't the invite QR code load on my phone? / 手机扫码打不开怎么办？**  
If you opened the lobby on `127.0.0.1` or `localhost`, the generated link points each guest back to their own phone. Open the lobby using your machine's LAN IP or domain first (with `BIND_ADDRESS=0.0.0.0` in Docker `.env` or `python server.py`).  
在电脑上用 `127.0.0.1` 打开大厅会导致邀请链接指向手机本机；请先用局域网 IP 或域名打开大厅再分享邀请。

**Q: How are the 69 sound effects delivered? / 音效文件在哪里？**  
All **69 sound effects** are synthesized in real time via the browser's Web Audio API ([docs/SOUND.md](docs/SOUND.md))—zero audio downloads needed. Tap/click once in the game if your browser requires a gesture to unlock audio.  
全部 69 种音效由浏览器 Web Audio API 程序实时合成，无需外部音频文件；部分设备需首次点按页面后解锁声音。

---

<a id="credits"></a>
## Credits & Licensing · 项目来源与许可

- **Original Code / 原创代码**：Original code in this repository is licensed under the **[MIT License](LICENSE)** (`Copyright (c) 2026 Shell-human`). 本仓库的原创代码采用 [MIT 协议](LICENSE) 开源。
- **Third-Party Components / 第三方组件**：Bundled third-party components and adaptations in `static/packs` and `vendors`—including **MIT**, **Apache-2.0** (`battledrones`), **GPL-2.0** (`frozen-bubble-sdl3`), **GPL-3.0** (`billiards`), and **AGPL-3.0** (`playhex`)—are **not** relicensed under MIT and remain governed by their original copyright notices and upstream licenses. 随附的第三方开源组件与改编代码不适用 MIT 重新授权，继续保留各自原作者的版权声明与原协议。
- [THIRD_PARTY.md](THIRD_PARTY.md): Complete table of upstream repositories, original authors, licenses, and local adapter entry points.
- [static/sources.html](static/sources.html): Also linked from the in-app lobby footer, including the downloadable [arena component source archive](static/packs/arena/sources.zip).
- [docs/SOUND.md](docs/SOUND.md): Documentation for all 69 synthesized Web Audio sound effects.
