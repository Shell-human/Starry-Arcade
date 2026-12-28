<div align="center">

<img src="static/art/star.svg" width="68" height="68" alt="Starry Arcade logo">

# Starry Arcade · 星夜游戏厅

**Self-hosted bilingual (EN / 中文) multiplayer browser game hall — 43 games in one URL.**<br>
<sub>开源自托管中英双语联机网页游戏厅 · 43 款开房即玩的桌面棋牌、派对推理与 3D 竞速游戏</sub>

<p>
  <a href="https://github.com/Shell-human/Starry-Arcade/releases/tag/v4.4.0"><img src="https://img.shields.io/badge/release-v4.4.0-6366f1?style=flat-square" alt="Release v4.4.0"></a>
  <a href="#all-43-games--43-款游戏全览"><img src="https://img.shields.io/badge/games-43%20total-10b981?style=flat-square" alt="43 Games"></a>
  <a href="docs/LANGUAGES.md"><img src="https://img.shields.io/badge/i18n-EN%20%2F%20%E4%B8%AD%E6%96%87-0ea5e9?style=flat-square" alt="English and Chinese"></a>
  <a href="#quick-start--快速开始"><img src="https://img.shields.io/badge/docker-compose%20ready-2496ed?style=flat-square&logo=docker&logoColor=white" alt="Docker Compose Ready"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-3b82f6?style=flat-square" alt="MIT License"></a>
  <a href="https://github.com/Shell-human/Starry-Arcade/stargazers"><img src="https://img.shields.io/github/stars/Shell-human/Starry-Arcade?style=flat-square&color=eab308" alt="GitHub Stars"></a>
</p>

<p>
  <a href="#gameplay-screenshots--实机游玩截图">Screenshots</a> ·
  <a href="#all-43-games--43-款游戏全览">All 43 Games</a> ·
  <a href="#quick-start--快速开始">Quick Start</a> ·
  <a href="docs/LANGUAGES.md">Bilingual Guide</a> ·
  <a href="docs/DEPLOY.md">Deploy</a> ·
  <a href="README.en.md">English-Only</a> ·
  <a href="https://github.com/Shell-human/Starry-Arcade/releases">Releases</a>
</p>

<p>
  <img src="docs/preview/desktop-en.jpg" width="75%" alt="Starry Arcade self-hosted multiplayer browser game hall desktop English lobby showing categories, search, AI badges, and instant room join">
  <img src="docs/preview/phone-en.jpg" width="24%" alt="Starry Arcade mobile English lobby with two-column game library and quick join">
</p>

</div>

**Starry Arcade** packs **42 online multiplayer browser games** plus a local party toolkit into a single lightweight Python + Node.js server. Friends join from phones or computers via the same URL—no sign-ups, no database, and no external API keys. Play tabletop classics, drawing and word party games, social deduction, real-time arcade battles, sports, and 3D chase-camera racing with instant room codes, QR invites, AI bots, built-in practice lessons, and **same-room English / Chinese bilingual play**.

**星夜游戏厅**将 **42 款在线联机网页游戏**与 1 套本机聚会工具箱整合进单个轻量级自托管服务。手机与电脑通过同一网址免登录开房即玩，零数据库、零云端依赖，支持房间码/二维码邀请、AI 补位、卡片单人试玩练习，以及 **v4.4.0 全新中英同房各自切换语言**与 Docker Compose 一键部署。

<details>
<summary><strong>Preview Chinese Lobby · 查看中文大厅界面</strong></summary>
<br>
<p align="center">
  <img src="docs/preview/desktop.jpg" width="75%" alt="星夜游戏厅 Starry Arcade 电脑端中文大厅：游戏分类筛选、搜索、开房码与好友邀请界面">
  <img src="docs/preview/phone.jpg" width="24%" alt="星夜游戏厅 Starry Arcade 手机端中文大厅：双列游戏卡片与快捷加入房间">
</p>
</details>

---

## Gameplay Screenshots · 实机游玩截图

Captured live from **Starry Arcade v4.4.0** running in a standard web browser—zero plugins or native installs required.<br>
<sub>以下均为 Starry Arcade v4.4.0 浏览器实机运行画面，免安装客户端或插件，手机与电脑均可直接体验。</sub>

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/webracing/README.md"><img src="docs/preview/game-webracing.jpg" width="100%" alt="Tabletop Racer 桌面飞车 multiplayer browser chase-camera miniature racing game"></a><br>
      <strong><a href="docs/games/webracing/README.md">Tabletop Racer · 桌面飞车</a></strong><br>
      <sub>Chase-camera drift racing on 6 tracks</sub><br>
      <sub>车后视角迷你赛道漂移竞速</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/pitparty/README.md"><img src="docs/preview/game-pitparty.jpg" width="100%" alt="Split Kart 分屏卡丁车 3D multiplayer browser kart racing with drift boost and pedals"></a><br>
      <strong><a href="docs/games/pitparty/README.md">Split Kart · 分屏卡丁车</a></strong><br>
      <sub>3D kart racing with drift boost &amp; items</sub><br>
      <sub>3D 卡丁车漂移蓄能道具赛</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/billiards/README.md"><img src="docs/preview/game-billiards.jpg" width="100%" alt="3D Pool 3D 台球 multiplayer Three.js browser billiards game with spin dial and cue view"></a><br>
      <strong><a href="docs/games/billiards/README.md">3D Pool · 3D 台球</a></strong><br>
      <sub>Three.js 3D billiards with spin dial &amp; cue view</sub><br>
      <sub>3D 台球瞄准走位与杆法控制</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/artillery/README.md"><img src="docs/preview/game-artillery.jpg" width="100%" alt="Wind Artillery 弹弹堂 multiplayer browser turn-based wind artillery battle"></a><br>
      <strong><a href="docs/games/artillery/README.md">Wind Artillery · 弹弹堂</a></strong><br>
      <sub>Wind-adjusted artillery duels on destructible hills</sub><br>
      <sub>借风抛射与地形破坏炮战</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/bomberman/README.md"><img src="docs/preview/game-bomberman.jpg" width="100%" alt="Bubble Arena 泡泡堂 multiplayer Bomberman-style browser arena on Neon Hub"></a><br>
      <strong><a href="docs/games/bomberman/README.md">Bubble Arena · 泡泡堂</a></strong><br>
      <sub>Up to 6 players across 9 upgradeable maps</sub><br>
      <sub>九张地图多人实时技能炸弹对战</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/codenames/README.md"><img src="docs/preview/game-codenames.jpg" width="100%" alt="Codenames 行动代号 bilingual multiplayer browser word association party game"></a><br>
      <strong><a href="docs/games/codenames/README.md">Codenames · 行动代号</a></strong><br>
      <sub>Bilingual 5×5 Spymaster word grid</sub><br>
      <sub>中英双语词库团队猜词对决</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/island/README.md"><img src="docs/preview/game-island.jpg" width="100%" alt="Island Settlers 卡旦岛 multiplayer hex resource trading and settlement strategy board game"></a><br>
      <strong><a href="docs/games/island/README.md">Island Settlers · 卡旦岛</a></strong><br>
      <sub>Hex-grid resource trading, roads &amp; settlements</sub><br>
      <sub>六边形资源拓荒与交易桌游</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/gems/README.md"><img src="docs/preview/game-gems.jpg" width="100%" alt="Gem Market 宝石商会 multiplayer engine-building gem and noble tabletop strategy game"></a><br>
      <strong><a href="docs/games/gems/README.md">Gem Market · 宝石商会</a></strong><br>
      <sub>Gem engine-building, reservations &amp; nobles</sub><br>
      <sub>宝石筹码构筑与贵族卡竞争</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/poker/README.md"><img src="docs/preview/game-poker.jpg" width="100%" alt="Texas Hold'em 德州扑克 multiplayer browser poker table with blinds and AI bots"></a><br>
      <strong><a href="docs/games/poker/README.md">Texas Hold'em · 德州扑克</a></strong><br>
      <sub>2–9 player poker table with rising blinds</sub><br>
      <sub>多人围桌博弈与自动涨盲</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/mahjong/README.md"><img src="docs/preview/game-mahjong.jpg" width="100%" alt="Sichuan Mahjong 四川麻将 4-player online browser mahjong table with Swap 3"></a><br>
      <strong><a href="docs/games/mahjong/README.md">Sichuan Mahjong · 四川麻将</a></strong><br>
      <sub>4-player Bloody-Battle Mahjong with Swap 3</sub><br>
      <sub>换三张定缺血战到底</sub>
    </td>
  </tr>
</table>

---

## Key Features · 核心特性

- **43 Games in One Self-Hosted Hall** — 17 tabletop & board games, 7 drawing & word party games, 12 real-time arcade/sports/3D racing games, 6 social deduction & score tools, plus a local party toolkit (dice, coin, wheel, team splitter, timer).<br>
  <sub>43 款游戏一站式大厅：涵盖棋牌桌游、脑洞派对、实时动作/体育/3D 竞速、聚会推理及本机聚会工具箱。</sub>
- **True Same-Room Bilingual Play (v4.4.0)** — Switch UI languages anytime via the globe button, room top bar (**More** on phones), or `?lang=en` / `?lang=zh`. Players in the same room can use different languages while sharing one consistent clue/word deck locked at room creation.<br>
  <sub>真正的中英同房双语：每人可独立切换中英文界面，词库与题库按建房语言统一锁定，换游戏、换房主、断线回座不串题。</sub>
- **Zero-Friction Desktop & Mobile** — Same URL across devices with room codes, share links, and QR invites. Auto-rejoin recent seats within 24 hours (up to 6 rooms), and try a solo interactive practice lesson from any game card's **book icon** before hosting.<br>
  <sub>免注册跨端即玩：手机与电脑同网址访问，支持扫码邀请、24 小时断线回座，以及点卡片书本图标先单人练习再开房。</sub>
- **Chase-Camera 3D Racing & Multitouch** — [Tabletop Racer](docs/games/webracing/README.md) and [Split Kart](docs/games/pitparty/README.md) feature chase-camera steering with Arrow keys / WASD on desktop and simultaneous steering + pedal multitouch on phones.<br>
  <sub>车后跟随视角竞速：电脑支持方向键/WASD，手机支持方向与踏板同时多点触控。</sub>
- **AI Bots & Fair Assisted-Round Scoring** — 25 games support AI fill and solo starts. Seven tabletop games and co-op Minesweeper track autoplay/accepted hint ratios and label seats above 50% as **Assisted** so teammates keep fair results without inflating personal wins.<br>
  <sub>AI 补位与「辅助局」计分：25 款支持人机补位；7 款棋牌与合作扫雷自动识别托管/提示占比，超过一半标为「辅助局」以保证公平计分。</sub>
- **Zero Database & 69 Synthesized Sound Effects** — Rooms and scores live purely in memory with no database, accounts, or cloud API keys. All **69 SFX** are generated via Web Audio API ([docs/SOUND.md](docs/SOUND.md)). Docker ships hardened (`read_only`, `cap_drop: ALL`).<br>
  <sub>零数据库轻量自托管：纯内存运行，内置 69 种 Web Audio 程序合成音效，Docker 容器默认只读与最小权限加固。</sub>

---

## All 43 Games · 43 款游戏全览

Click any title for its per-game guide (rules, protocol, source entry points, and test checklist). See the developer ID table in [docs/README.md](docs/README.md).<br>
<sub>点击任意游戏名可查看详细维护说明与规则清单，完整标识索引见 [docs/README.md](docs/README.md)。</sub>

### Tabletop & Board Games · 棋牌益智 (17)

| Game · 游戏 | Players | AI | Highlights · 简介 |
| --- | :---: | :---: | --- |
| [**UNO**](docs/games/uno/README.md)<br><sub>UNO</sub> | 2–10 | ✓ | Call UNO, challenge draws, multi-round points<br><sub>喊牌、质疑，挑战积分赛</sub> |
| [**Dou Dizhu**](docs/games/doudizhu/README.md)<br><sub>斗地主</sub> | 3 | ✓ | Fight the Landlord with card counter & drag select<br><sub>记牌、滑选，打多局积分</sub> |
| [**Texas Hold'em**](docs/games/poker/README.md)<br><sub>德州扑克</sub> | 2–9 | ✓ | Bluff, bet, optional automatic blind levels<br><sub>围桌博弈，可选自动涨盲</sub> |
| [**Blackjack**](docs/games/blackjack/README.md)<br><sub>21 点</sub> | 1–7 | — | Beat the dealer without going bust<br><sub>要牌或停牌，别超过 21</sub> |
| [**Minesweeper**](docs/games/minesweeper/README.md)<br><sub>扫雷</sub> | 1–12 | — | Cooperative clearing or timed multiplayer race<br><sub>合作排雷，挑战限时通关</sub> |
| [**Gomoku**](docs/games/gomoku/README.md)<br><sub>五子棋</sub> | 2 | ✓ | Classic five-in-a-row strategy board game<br><sub>横、竖、斜线先连五子</sub> |
| [**Xiangqi**](docs/games/xiangqi/README.md)<br><sub>中国象棋</sub> | 2 | ✓ | Chinese Chess with step-by-step replay<br><sub>楚河对弈，逐步复盘</sub> |
| [**Connect Four**](docs/games/connect4/README.md)<br><sub>四子棋</sub> | 2 | ✓ | Drop discs to line up four<br><sub>选列落子，抢先连四</sub> |
| [**Reversi**](docs/games/othello/README.md)<br><sub>黑白棋</sub> | 2 | ✓ | Othello — trap and flip rival discs<br><sub>夹住对手，翻转棋子</sub> |
| [**Battleship**](docs/games/battleship/README.md)<br><sub>海战棋</sub> | 2 | ✓ | Hide your fleet and call coordinates<br><sub>布下舰队，盲猜对方坐标</sub> |
| [**Sichuan Mahjong**](docs/games/mahjong/README.md)<br><sub>四川麻将</sub> | 4 | ✓ | Swap 3, drop a suit, bloody-battle scoring<br><sub>换三张，定缺，血战到底</sub> |
| [**Guandan**](docs/games/guandan/README.md)<br><sub>掼蛋</sub> | 4 | ✓ | 2v2 partnership climbing card game<br><sub>两两组队，争当头游</sub> |
| [**Hex**](docs/games/hex/README.md)<br><sub>六贯棋</sub> | 2 | ✓ | Link opposite sides of the hex board<br><sub>突破封锁，连通同色两边</sub> |
| [**Chess**](docs/games/chess/README.md)<br><sub>国际象棋</sub> | 2 | ✓ | Full chess rules, castling & AI opponents<br><sub>王车易位，设局将杀</sub> |
| [**Spell Clash**](docs/games/magic/README.md)<br><sub>魔法出包</sub> | 2–5 | ✓ | Deduce your own hidden spells from rivals<br><sub>看对手，猜自己的咒语</sub> |
| [**Island Settlers**](docs/games/island/README.md)<br><sub>卡旦岛</sub> | 2–4 | ✓ | Trade resources, build roads & settle<br><sub>修路建村，交换资源拓荒</sub> |
| [**Gem Market**](docs/games/gems/README.md)<br><sub>宝石商会</sub> | 2–4 | ✓ | Collect gems, reserve cards & attract nobles<br><sub>积累宝石，经营你的商会</sub> |

### Party & Word Games · 脑洞派对 (7)

| Game · 游戏 | Players | AI | Highlights · 简介 |
| --- | :---: | :---: | --- |
| [**Draw & Guess**](docs/games/draw_guess/README.md)<br><sub>你画我猜</sub> | 2–12 | — | Sketch a clue while friends race to guess<br><sub>画出关键词，让好友抢答</sub> |
| [**Sketch Relay**](docs/games/gartic/README.md)<br><sub>画画传声筒</sub> | 2–12 | — | Telephone drawing & caption chain<br><sub>传一句画一张，越传越歪</sub> |
| [**Codenames**](docs/games/codenames/README.md)<br><sub>行动代号</sub> | 2–12 | — | Give clues to find agents, avoid the assassin<br><sub>听线索找队友，避开杀手</sub> |
| [**Word Bomb**](docs/games/bombparty/README.md)<br><sub>词语拆弹</sub> | 2–10 | ✓ | Fast word chain (English & Chinese decks)<br><sub>接上词，把炸弹传下去</sub> |
| [**Wavelength**](docs/games/wavelength/README.md)<br><sub>波长</sub> | 2–12 | — | Turn the dial to match your team's thinking<br><sub>转动指针，猜队友的想法</sub> |
| [**Code Intercept**](docs/games/encrypto/README.md)<br><sub>暗号截听</sub> | 4–8 | — | Transmit codes & crack the rival channel<br><sub>编暗号，截听对方频道</sub> |
| [**Bluff Quiz**](docs/games/fibfinder/README.md)<br><sub>真假答案</sub> | 3–12 | — | Make up a convincing fake answer to fool everyone<br><sub>编个假答案，骗过所有人</sub> |

### Real-Time Arcade, Sports & Racing · 实时动作与竞速 (12)

| Game · 游戏 | Players | AI | Highlights · 简介 |
| --- | :---: | :---: | --- |
| [**Falling Blocks**](docs/games/tetris/README.md)<br><sub>俄罗斯方块</sub> | 1–8 | ✓ | Competitive line-clearing & rock-digging battle<br><sub>连消对战，竞速挖穿石层</sub> |
| [**Bubble Arena**](docs/games/bomberman/README.md)<br><sub>泡泡堂</sub> | 2–6 | ✓ | Bomberman-style arena across nine maps<br><sub>九张地图，升级技能封路</sub> |
| [**Snake**](docs/games/snake/README.md)<br><sub>贪吃蛇</sub> | 2–8 | ✓ | Dash, cut off rivals & ferry pearls<br><sub>冲刺截击，运送珍珠</sub> |
| [**Tank Battle**](docs/games/tank/README.md)<br><sub>坦克大战</sub> | 2–6 | ✓ | Pick vehicles to capture points or escort the core<br><sub>选战车，抢点或护送</sub> |
| [**Wind Artillery**](docs/games/artillery/README.md)<br><sub>弹弹堂</sub> | 2–6 | ✓ | Read the wind and survive the rising tide<br><sub>借风开炮，躲避涨潮</sub> |
| [**Tabletop Racer**](docs/games/webracing/README.md)<br><sub>桌面飞车</sub> | 1–4 | — | Chase-camera miniature track drift racing<br><sub>弯道漂移，竞速或集星</sub> |
| [**Drone Front**](docs/games/drones/README.md)<br><sub>无人机前线</sub> | 1–4 | ✓ | Scout fog of war with air-ground tactics<br><sub>穿越迷雾，空地协同</sub> |
| [**3D Pool**](docs/games/billiards/README.md)<br><sub>3D 台球</sub> | 1–2 | ✓ | Three.js 3D billiards with dedicated physics worker<br><sub>瞄准走位，练习杆法</sub> |
| [**Arcade Tennis**](docs/games/webtennis/README.md)<br><sub>街机网球</sub> | 1–2 | — | Anticipate bounces and charge curved shots<br><sub>预判落点，蓄力打弧线球</sub> |
| [**Pixel Soccer**](docs/games/websoccer/README.md)<br><sub>像素足球</sub> | 1–2 | — | Through balls, shots & penalty shootouts<br><sub>直塞、射门和点球决胜</sub> |
| [**Bubble Duel**](docs/games/icepop/README.md)<br><sub>冰泡对决</sub> | 1–20 | ✓ | Bank shots and rescue stars up to 20 players<br><sub>反弹连消，救出星星</sub> |
| [**Split Kart**](docs/games/pitparty/README.md)<br><sub>分屏卡丁车</sub> | 1–4 | ✓ | 3D kart drifting, boosts & track items<br><sub>漂移蓄能，冲向终点</sub> |

### Social Deduction & Party Tools · 聚会推理与工具 (7)

| Game · 游戏 | Players | AI | Highlights · 简介 |
| --- | :---: | :---: | --- |
| [**Avalon**](docs/games/avalon/README.md)<br><sub>阿瓦隆</sub> | 5–10 | — | Assemble quest teams and protect Merlin<br><sub>组队做任务，掩护梅林</sub> |
| [**Werewolf**](docs/games/werewolf/README.md)<br><sub>狼人杀</sub> | 6–15 | — | Night roles and daytime village votes<br><sub>夜里行动，白天找狼</sub> |
| [**Undercover**](docs/games/undercover/README.md)<br><sub>谁是卧底</sub> | 4–15 | — | Describe your secret word and spot the spy<br><sub>描述手中的词，揪出卧底</sub> |
| [**Forbidden Actions**](docs/games/heart/README.md)<br><sub>害你在心口难开</sub> | 3–15 | — | Catch friends breaking their hidden taboo<br><sub>当心说出自己的禁忌</sub> |
| [**Truth or Dare**](docs/games/truth/README.md)<br><sub>真心话大冒险</sub> | 2–20 | — | Prompts, dares & anonymous compatibility polls<br><sub>抽题挑战，匿名测默契</sub> |
| [**Scoreboard**](docs/games/score/README.md)<br><sub>记分板</sub> | 2–20 | — | Round-by-round high-score or low-score tracker<br><sub>分局记分，支持低分获胜</sub> |
| [**Party Tools**](docs/games/tools/README.md)<br><sub>聚会小工具</sub> | Local | — | Dice, coin flip, spin wheel, teams & timer<br><sub>骰子、硬币、转盘和分组</sub> |

---

## Quick Start · 快速开始

### Docker Compose · 容器一键启动

Run inside the directory containing [compose.yaml](compose.yaml) (requires Docker Compose v2).<br>
<sub>安装带 Compose v2 的 Docker 后，在包含 `compose.yaml` 的目录中执行：</sub>

```sh
docker compose up --build -d
docker compose ps
```

Once `healthy`, open [http://127.0.0.1:8084/?lang=en](http://127.0.0.1:8084/?lang=en) (English) or [http://127.0.0.1:8084/?lang=zh](http://127.0.0.1:8084/?lang=zh) (中文). Tap any card's **book icon** to try solo practice, or open a private browser window to test multiplayer.

> [!TIP]
> **LAN & Mobile Access · 局域网与手机访问**
>
> Compose binds to `127.0.0.1` by default. To let phones on your LAN join, create a `.env` file beside `compose.yaml` and run `docker compose up -d`:
> ```dotenv
> BIND_ADDRESS=0.0.0.0
> HOST_PORT=8084
> ```
> Open the lobby via your host's **LAN IP** before sharing QR codes or invite links (links generated from `127.0.0.1` point guests back to their own device).

```sh
# View recent logs / 查看日志
docker compose logs --tail 40 arcade

# Self-test all 42 online games in both EN & ZH / 双语全量自检
docker compose run --rm --no-deps arcade python qa/public.py --self-test

# Stop service / 关闭大厅（内存中的房间与战绩随之结束）
docker compose down
```

### Python & Node.js · 源码直接运行

Requires **Python 3.11+** and **Node.js 22+**. Frontend bundles and Node.js workers are pre-compiled—no `npm install`, database, or API key is needed to run.<br>
<sub>前端与游戏工作进程已预编译，运行时无需 `npm install`、数据库或云端密钥。</sub>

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

Open [http://127.0.0.1:15929/?lang=en](http://127.0.0.1:15929/?lang=en) or [http://127.0.0.1:15929/](http://127.0.0.1:15929/) (direct game links like [Bubble Arena](http://127.0.0.1:15929/#game-bomberman) or [Gomoku](http://127.0.0.1:15929/#game-gomoku) also work).

### LAN & Reverse Proxy · 局域网与反向代理

- [run.py](run.py) listens on localhost only. For direct LAN play without Docker, run `python server.py` (listens on all interfaces, default port `8084`, override via `PORT`).
- Run **one process per deployment**—rooms, seats, and scores live in memory. Behind Nginx, Caddy, or Traefik, proxy `/` and preserve WebSocket `Upgrade` headers on `/ws/`.
- Verify health at `GET /health` and start a 3D Pool match to confirm Node.js worker spawning. See [docs/DEPLOY.md](docs/DEPLOY.md) for full Nginx config, upgrades, and troubleshooting.

---

## Bilingual Rooms & Assisted Rounds · 中英双语与辅助局

- **Mixed-language rooms**: Use the globe icon on the home screen, the top-bar switcher (or **More / 更多** on portrait phones), or `?lang=en` / `?lang=zh`. Each device remembers its own UI preference (`starry.lang`), while the room locks the clue/word deck chosen by the host at creation—preserved across game switches, host transfers, and reconnects.<br>
  <sub>支持同房各自切换中英文界面；题库与词库按建房语言统一锁定，如需更换题库语言请先切语言再开新房。旧版升级至 4.4.0 后请刷新页面。</sub>
- **Assisted-round badge**: In Dou Dizhu, Guandan, Sichuan Mahjong, Chess, Spell Clash, Island Settlers, Gem Market, and co-op Minesweeper, seats where over 50% of eligible decisions come from autoplay or accepted hints are labeled **Assisted** without earning personal win credit or positive room points, while keeping table and teammate outcomes fair. Full rules in [docs/LANGUAGES.md](docs/LANGUAGES.md).<br>
  <sub>上述 7 款棋牌与合作扫雷中，托管或采纳提示决策超过一半时个人战绩标记为「辅助局」，不计个人胜场，队友结算不受影响。</sub>

---

## Architecture & Testing · 架构与测试

Run core verification from the project root inside your Python virtual environment:<br>
<sub>在启用虚拟环境的项目根目录执行核心自检与单元测试：</sub>

```sh
python qa/public.py --self-test
python -m unittest discover -s tests
python tests/test_all_games.py
python notices.py --check
```

<details>
<summary><strong>Codebase Layer Map &amp; API v2 WebSocket Protocol · 代码分层与联机协议</strong></summary>
<br>

| Layer · 模块 | Entry Points · 核心入口 | Focus Areas · 重点检查 |
| --- | --- | --- |
| Game Registry | [games/\_\_init\_\_.py](games/__init__.py), [games/base.py](games/base.py) | Seat limits, AI fill, `board` subgames, per-game READMEs |
| Lobby & Lazy Assets | [lobby.js](static/js/lobby.js), [hub.js](static/js/hub.js), [assets.py](core/assets.py), [index.html](static/index.html) | Art atlas coordinates, bundle order, clean teardown on switch |
| Bilingual i18n | [lang.js](static/js/i18n/lang.js), [english_words.py](games/english_words.py), [LANGUAGES.md](docs/LANGUAGES.md) | On-demand `en-*.js/css`, stable protocol keys, raw player text |
| Practice & Guides | [learn/core.js](static/js/learn/core.js), [guide.js](static/js/guide.js) | Local solo practice, rule parity, touch/keyboard & reduced motion |
| Invites & Rejoin | [ticket.js](static/js/ticket.js), [seat_cache.js](static/js/seat_cache.js), [room_link.js](static/js/room_link.js) | Invite verification after game switch, reconnects (6 rooms / 24h) |
| Rooms, Ballot & Rounds | [server.py](server.py), [hub.py](core/hub.py), [ballot.py](core/ballot.py), [rounds.py](core/rounds.py), [participation.py](games/participation.py) | Host auth, next-game vote, up to 24 rounds/seat & Assisted tracking |

1. Fetch `GET /api/v2/catalog`, then create a room with `POST /api/v2/create`, e.g. `{"game":"board","subgame":"xiangqi","name":"Nova","lang":"en","options":{}}` (`"en"` picks English decks; anything else defaults to `"zh"`). Guests join via `POST /api/v2/join` with `code`, `name`, and optional `expected_game` (refresh on `409`).
2. Open `/ws/{code}` and send `{"type":"hello","pid":"...","token":"...","tag":"24-hex-chars","resume":false}` within 7 seconds (reconnects reuse `tag` with `resume:true`). Never expose seat tokens in invites, logs, or screenshots.
3. Host sends `{"type":"action","action":"start_game","data":{}}` (`set_options` and `add_ai` work in lobby). Read per-seat visible state from `type=state` frames (`Hub.getState().game`); use `back_to_lobby` or `switch_game` to change games.

</details>

<details>
<summary><strong>Browser, Bilingual &amp; Racing Regression Suites · 浏览器、双语与赛车回归测试</strong></summary>
<br>

Against a running `python run.py 15929` server:

```sh
HOST=http://127.0.0.1:15929 python qa/public.py
HOST=http://127.0.0.1:15929 python qa/public.py --static-only
```

With Chrome and optional Node dev dependencies installed (`npm ci --ignore-scripts`):

```sh
npm test                # SFX, seat cache, game rules, tennis & soccer physics
npm run test:racing     # Throttle, steering, chase camera & kart invariants
npm run test:language   # Mixed-language rooms, deck lock, reconnects & exports
npm run test:browser    # Room shell & table settlement checks
npm run test:walk       # Desktop & mobile viewport sweep
```

- Full bilingual cold-start & live-switch sweep (POSIX): `UI_LANG=en SWITCH_LANG=1 STRICT_LANG=1 node qa/walk.cjs`
- Track & kart view checks (with `python run.py 15929`): `node qa/chase_view.cjs` and `node qa/kart_controls.cjs`
- Byte-for-byte worker rebuild verification: `python qa/rebuild.py` (see [docs/DEPLOY.md](docs/DEPLOY.md))
- When adding a game, update [docs/README.md](docs/README.md), its game README, and verify [tests/test_game_docs.py](tests/test_game_docs.py).

</details>

---

## FAQ · 常见问题

**Does Starry Arcade need a database, Redis, or user accounts?**<br>
No. All rooms, seats, and match records run purely in process memory; browsers only cache local preferences and 24-hour rejoin tokens.<br>
<sub>不需要数据库或注册账号。房间和战绩全在内存中运行，浏览器仅本地保存偏好与最近 24 小时回座凭据。</sub>

**Can English-speaking and Chinese-speaking friends play in the same room?**<br>
Yes. Each player can switch UI languages independently at any time, while sharing the word/question deck chosen by the host when creating the room.<br>
<sub>可以。同房每人可随时切换界面语言，题库按建房语言统一锁定，昵称、聊天和画作保留原文。</sub>

**Why won't the invite QR code open on my phone?**<br>
Opening the lobby on `127.0.0.1` generates loopback links pointing each guest back to their own phone. Open the lobby via your LAN IP or domain first (with `BIND_ADDRESS=0.0.0.0` in Docker `.env` or `python server.py`).<br>
<sub>电脑端用 `127.0.0.1` 打开大厅会导致邀请链接指向手机本机，请先用局域网 IP 或域名打开大厅再生成邀请。</sub>

**Where are the sound effects hosted?**<br>
All **69 sound effects** are synthesized live in the browser via Web Audio API ([docs/SOUND.md](docs/SOUND.md))—zero audio downloads required. Tap once on the page if your browser blocks autoplay audio.<br>
<sub>全部 69 种音效由浏览器 Web Audio API 实时合成，无需外部音频文件；部分设备需首次点按页面解锁音频。</sub>

---

## Credits & Licensing · 项目来源与许可

- **Original Code · 原创代码** — Licensed under the **[MIT License](LICENSE)** (`Copyright (c) 2026 Shell-human`). 本仓库的原创代码采用 [MIT 协议](LICENSE) 开源。
- **Third-Party Components · 第三方组件** — Bundled third-party components and adaptations in `static/packs` and `vendors`—including **MIT**, **Apache-2.0** (`battledrones`), **GPL-2.0** (`frozen-bubble-sdl3`), **GPL-3.0** (`billiards`), and **AGPL-3.0** (`playhex`)—are **not** relicensed under MIT and remain governed by their original copyright notices and upstream licenses. 随附的第三方组件与改编代码不适用 MIT 重新授权，保留各自原作者版权与原协议。
- **References · 详细清单** — See [THIRD_PARTY.md](THIRD_PARTY.md), [static/sources.html](static/sources.html) (with the downloadable [arena source archive](static/packs/arena/sources.zip)), and [docs/SOUND.md](docs/SOUND.md).
