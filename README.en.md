<div align="center">

# Starry Arcade

**Self-Hosted Bilingual (EN / ZH) Multiplayer Browser Game Hall**

[![Version](https://img.shields.io/badge/version-v4.4.0-6366f1?style=flat-square)](https://github.com/Shell-human/Starry-Arcade/releases/tag/v4.4.0)
[![Games](https://img.shields.io/badge/games-43%20(42%20Online%20%2B%20Toolkit)-10b981?style=flat-square)](#all-43-games)
[![Bilingual](https://img.shields.io/badge/language-English%20%2F%20%E4%B8%AD%E6%96%87-0ea5e9?style=flat-square)](docs/LANGUAGES.md)
[![Docker](https://img.shields.io/badge/Docker-Compose%20Ready-2496ed?style=flat-square&logo=docker&logoColor=white)](#start-with-docker-compose)
[![Runtime](https://img.shields.io/badge/Python%203.11%2B%20%7C%20Node.js%2022%2B-f59e0b?style=flat-square)](#start-with-python-and-nodejs)
[![License: MIT](https://img.shields.io/badge/license-MIT%20(Original%20Code)-3b82f6?style=flat-square)](LICENSE)
[![GitHub Stars](https://img.shields.io/github/stars/Shell-human/Starry-Arcade?style=flat-square&color=eab308)](https://github.com/Shell-human/Starry-Arcade/stargazers)

Play with friends from phones and computers using a single self-hosted URL. **Starry Arcade** packs **42 online multiplayer browser games** plus a local party toolkit (dice, coin, wheel, teams, timer) into a zero-database Python + Node.js web server—with instant room codes, QR invites, AI bots, built-in practice lessons, and full **English / Chinese mixed-language rooms**.

[Bilingual Main README (EN / 中文)](README.md) · [Gameplay Screenshots](#gameplay-screenshots) · [All 43 Games](#all-43-games) · [Quick Start](#start-with-docker-compose) · [Language & Scoring Guide](docs/LANGUAGES.md) · [Game Docs Index](docs/README.md) · [Third-Party Licenses](THIRD_PARTY.md) · [Releases](https://github.com/Shell-human/Starry-Arcade/releases)

</div>

---

## Lobby Preview

<p align="center">
  <img src="docs/preview/desktop-en.jpg" width="78%" alt="Starry Arcade desktop English lobby showing game categories, search, and instant room join">
  <img src="docs/preview/phone-en.jpg" width="20%" alt="Starry Arcade mobile English lobby showing a two-column game library and quick join">
</p>

<a id="gameplay-screenshots"></a>
## Gameplay Screenshots

| [Tabletop Racer](docs/games/webracing/README.md) | [Split Kart](docs/games/pitparty/README.md) |
| :---: | :---: |
| <img src="docs/preview/game-webracing.jpg" width="100%" alt="Tabletop Racer browser multiplayer chase-camera miniature racing game screenshot"> | <img src="docs/preview/game-pitparty.jpg" width="100%" alt="Split Kart 3D multiplayer browser kart racing with drift and boost controls"> |
| [3D Pool](docs/games/billiards/README.md) | [Wind Artillery](docs/games/artillery/README.md) |
| <img src="docs/preview/game-billiards.jpg" width="100%" alt="3D Pool multiplayer Three.js browser billiards game with cue aiming and spin dial"> | <img src="docs/preview/game-artillery.jpg" width="100%" alt="Wind Artillery multiplayer browser turn-based artillery battle screenshot"> |
| [Bubble Arena](docs/games/bomberman/README.md) | [Codenames](docs/games/codenames/README.md) |
| <img src="docs/preview/game-bomberman.jpg" width="100%" alt="Bubble Arena multiplayer Bomberman-style browser arena battle"> | <img src="docs/preview/game-codenames.jpg" width="100%" alt="Codenames bilingual multiplayer browser word association party game"> |
| [Island Settlers](docs/games/island/README.md) | [Gem Market](docs/games/gems/README.md) |
| <img src="docs/preview/game-island.jpg" width="100%" alt="Island Settlers multiplayer hex resource trading and settlement strategy board game"> | <img src="docs/preview/game-gems.jpg" width="100%" alt="Gem Market multiplayer engine-building gem and noble tabletop strategy game"> |
| [Texas Hold'em](docs/games/poker/README.md) | [Sichuan Mahjong](docs/games/mahjong/README.md) |
| <img src="docs/preview/game-poker.jpg" width="100%" alt="Texas Hold'em multiplayer browser poker table with blinds, pot, and AI bots"> | <img src="docs/preview/game-mahjong.jpg" width="100%" alt="Sichuan Mahjong 4-player online browser mahjong table with Swap 3 phase"> |

---

## Why Starry Arcade?

- **43 Games, One URL**: Tabletop & card classics (UNO, Texas Hold'em, Chess, Xiangqi, Sichuan Mahjong, Dou Dizhu, Guandan, Island Settlers, Gem Market), party & word hits (Draw & Guess, Sketch Relay, Codenames, Word Bomb, Wavelength, Code Intercept, Bluff Quiz), real-time arcade & 3D racing (Bubble Arena, Falling Blocks, Tank Battle, Wind Artillery, 3D Pool, Tabletop Racer, Split Kart, Bubble Duel, Arcade Tennis, Pixel Soccer), social deduction (Avalon, Werewolf, Undercover), and a local party toolkit.
- **Same-Room Bilingual Play (`v4.4.0`)**: Use the globe button, **More** in a room, or `?lang=en` / `?lang=zh`. Each browser keeps its own UI language, while the room locks the shared clue/word deck chosen by the host at creation—preserved across game switches, host transfers, and reconnects.
- **Practice Before Hosting**: Tap the **book icon** on any game card to run an interactive solo exercise before creating a room.
- **Chase-Camera Racing**: [Tabletop Racer](docs/games/webracing/README.md) and [Split Kart](docs/games/pitparty/README.md) feature chase-camera steering (Arrow keys / WASD on desktop; simultaneous multitouch steering + pedals on mobile).
- **AI Bots & Fair "Assisted" Scoring**: 25 games support AI bots and solo starts. In seven tabletop games and cooperative Minesweeper, seats where over half of eligible choices come from autoplay or accepted hints are labeled **Assisted** so teammates keep fair results without inflating personal wins.
- **Zero Database, Zero Accounts, 69 Synthesized SFX**: Everything runs in memory with no cloud dependencies, accounts, or API keys. Sound effects are procedurally generated via Web Audio API ([docs/SOUND.md](docs/SOUND.md)).

---

<a id="all-43-games"></a>
## All 43 Games

Per-game documentation under [docs/README.md](docs/README.md) includes rules, WebSocket messages, source files, and tests (in Chinese).

### Tabletop & Board Games (17)

| Game | Chinese Title | ID | Players | AI Bots | Highlights |
| --- | --- | --- | :---: | :---: | --- |
| [UNO](docs/games/uno/README.md) | UNO | `uno` | 2–10 | ✅ | Call UNO, challenge draws, multi-round points |
| [Dou Dizhu](docs/games/doudizhu/README.md) | 斗地主 | `doudizhu` | 3 | ✅ | Fight the Landlord with card counter & drag selection |
| [Texas Hold'em](docs/games/poker/README.md) | 德州扑克 | `poker` | 2–9 | ✅ | Bluff, bet, optional rising blinds |
| [Blackjack](docs/games/blackjack/README.md) | 21 点 | `blackjack` | 1–7 | — | Hit or stand against the dealer |
| [Minesweeper](docs/games/minesweeper/README.md) | 扫雷 | `minesweeper` | 1–12 | — | Cooperative clearing or timed race |
| [Gomoku](docs/games/gomoku/README.md) | 五子棋 | `gomoku` | 2 | ✅ | Classic five-in-a-row |
| [Xiangqi](docs/games/xiangqi/README.md) | 中国象棋 | `xiangqi` | 2 | ✅ | Chinese Chess with move-by-move review |
| [Connect Four](docs/games/connect4/README.md) | 四子棋 | `connect4` | 2 | ✅ | Drop discs to connect four |
| [Reversi (Othello)](docs/games/othello/README.md) | 黑白棋 | `othello` | 2 | ✅ | Outflank and flip rival discs |
| [Battleship](docs/games/battleship/README.md) | 海战棋 | `battleship` | 2 | ✅ | Hide your fleet and call shots |
| [Sichuan Mahjong](docs/games/mahjong/README.md) | 四川麻将 | `mahjong` | 4 | ✅ | Swap 3, drop a suit, bloody-battle scoring |
| [Guandan](docs/games/guandan/README.md) | 掼蛋 | `guandan` | 4 | ✅ | 2v2 partnership climbing card game |
| [Hex](docs/games/hex/README.md) | 六贯棋 | `hex` | 2 | ✅ | Connect opposite sides of the hex board |
| [Chess](docs/games/chess/README.md) | 国际象棋 | `chess` | 2 | ✅ | Full rules, castling, AI opponents |
| [Spell Clash](docs/games/magic/README.md) | 魔法出包 | `magic` | 2–5 | ✅ | Watch opponents to deduce your own hidden spells |
| [Island Settlers](docs/games/island/README.md) | 卡旦岛 | `island` | 2–4 | ✅ | Trade resources, build roads & settlements |
| [Gem Market](docs/games/gems/README.md) | 宝石商会 | `gems` | 2–4 | ✅ | Collect gems, reserve cards & attract nobles |

### Party & Word Games (7)

| Game | Chinese Title | ID | Players | AI Bots | Highlights |
| --- | --- | --- | :---: | :---: | --- |
| [Draw & Guess](docs/games/draw_guess/README.md) | 你画我猜 | `draw_guess` | 2–12 | — | Sketch a clue while friends race to guess |
| [Sketch Relay](docs/games/gartic/README.md) | 画画传声筒 | `gartic` | 2–12 | — | Telephone drawing & caption chain |
| [Codenames](docs/games/codenames/README.md) | 行动代号 | `codenames` | 2–12 | — | Give clues to find agents, avoid the assassin |
| [Word Bomb](docs/games/bombparty/README.md) | 词语拆弹 | `bombparty` | 2–10 | ✅ | Pass the ticking bomb (Latin & Chinese dictionaries) |
| [Wavelength](docs/games/wavelength/README.md) | 波长 | `wavelength` | 2–12 | — | Turn the dial to match your team's thinking |
| [Code Intercept](docs/games/encrypto/README.md) | 暗号截听 | `encrypto` | 4–8 | — | Transmit codes and crack the rival channel |
| [Bluff Quiz](docs/games/fibfinder/README.md) | 真假答案 | `fibfinder` | 3–12 | — | Invent fake answers to fool the room |

### Real-Time Arcade, Sports & Racing (12)

| Game | Chinese Title | ID | Players | AI Bots | Highlights |
| --- | --- | --- | :---: | :---: | --- |
| [Falling Blocks](docs/games/tetris/README.md) | 俄罗斯方块 | `tetris` | 1–8 | ✅ | Competitive line-clearing & rock-digging battle |
| [Bubble Arena](docs/games/bomberman/README.md) | 泡泡堂 | `bomberman` | 2–6 | ✅ | Trap rivals across nine upgradeable maps |
| [Snake](docs/games/snake/README.md) | 贪吃蛇 | `snake` | 2–8 | ✅ | Dash, cut off rivals, and ferry pearls |
| [Tank Battle](docs/games/tank/README.md) | 坦克大战 | `tank` | 2–6 | ✅ | Choose vehicles to capture points or escort the core |
| [Wind Artillery](docs/games/artillery/README.md) | 弹弹堂 | `artillery` | 2–6 | ✅ | Read the wind and survive the rising tide |
| [Tabletop Racer](docs/games/webracing/README.md) | 桌面飞车 | `webracing` | 1–4 | — | Chase-camera drift racing & star collection |
| [Drone Front](docs/games/drones/README.md) | 无人机前线 | `drones` | 1–4 | ✅ | Scout the fog of war with air-ground tactics |
| [3D Pool](docs/games/billiards/README.md) | 3D 台球 | `billiards` | 1–2 | ✅ | Three.js 3D billiards with dedicated physics worker |
| [Arcade Tennis](docs/games/webtennis/README.md) | 街机网球 | `webtennis` | 1–2 | — | Anticipate bounces and charge curved shots |
| [Pixel Soccer](docs/games/websoccer/README.md) | 像素足球 | `websoccer` | 1–2 | — | Through balls, shots, and penalty shootouts |
| [Bubble Duel](docs/games/icepop/README.md) | 冰泡对决 | `icepop` | 1–20 | ✅ | Bank shots and rescue stars with up to 20 players |
| [Split Kart](docs/games/pitparty/README.md) | 分屏卡丁车 | `pitparty` | 1–4 | ✅ | 3D kart drifting, boosts, and items |

### Social Deduction & Party Tools (7)

| Game | Chinese Title | ID | Players | AI Bots | Highlights |
| --- | --- | --- | :---: | :---: | --- |
| [Avalon](docs/games/avalon/README.md) | 阿瓦隆 | `avalon` | 5–10 | — | Assemble quest teams and protect Merlin |
| [Werewolf](docs/games/werewolf/README.md) | 狼人杀 | `werewolf` | 6–15 | — | Night roles and daytime village votes |
| [Undercover](docs/games/undercover/README.md) | 谁是卧底 | `undercover` | 4–15 | — | Describe your secret word and spot the spy |
| [Forbidden Actions](docs/games/heart/README.md) | 害你在心口难开 | `heart` | 3–15 | — | Catch friends breaking their hidden taboo |
| [Truth or Dare](docs/games/truth/README.md) | 真心话大冒险 | `truth` | 2–20 | — | Prompts, challenges, and anonymous compatibility polls |
| [Scoreboard](docs/games/score/README.md) | 记分板 | `score` | 2–20 | — | Round-by-round high-score or low-score tracker |
| [Party Tools](docs/games/tools/README.md) | 聚会小工具 | `tools` | Local | — | Dice, coin flip, spin wheel, team splitter & timer |

---

<a id="start-with-docker-compose"></a>
## Start with Docker Compose

Run these commands inside the directory containing [compose.yaml](compose.yaml). The first build downloads the Python/Node base images and Python packages.

```sh
docker compose up --build -d
docker compose ps
```

Once the service is `healthy`, open the [English lobby](http://127.0.0.1:8084/?lang=en) (or [Chinese lobby](http://127.0.0.1:8084/?lang=zh)). Enter a nickname and choose a game. To test two seats, open a private browser window and paste the room code.

```sh
# Self-test all 42 online games in both English and Chinese inside a temporary container
docker compose run --rm --no-deps arcade python qa/public.py --self-test

# Stop the service and clear in-memory rooms
docker compose down
```

For update procedures, Nginx reverse-proxy snippets, and troubleshooting, see [docs/DEPLOY.md](docs/DEPLOY.md) (in Chinese).

---

<a id="start-with-python-and-nodejs"></a>
## Start with Python and Node.js

Use **Python 3.11+** and **Node.js 22+**. Browser assets and game workers are pre-compiled—you only need to install Python dependencies. No external account, database, or API key is required.

**macOS and Linux**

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

Open [Starry Arcade in English](http://127.0.0.1:15929/?lang=en) or [the Chinese lobby](http://127.0.0.1:15929/?lang=zh). In a room, use the globe button or **More** to switch languages at any time. A room keeps the clue and question language chosen when it was created; player names, chat, drawings, and custom answers stay as entered.

---

## Connect a Phone or Another Computer

Both [run.py](run.py) and the default Compose binding listen on localhost only.

- **Direct Python LAN play**: run `python server.py` inside the virtual environment (listens on all interfaces on port `8084` by default; override with `PORT`).
- **Docker Compose LAN play**: create a `.env` file beside `compose.yaml` (set `BIND_ADDRESS` to your host's LAN IP or `0.0.0.0`) and run `docker compose up -d`:

```dotenv
BIND_ADDRESS=0.0.0.0
HOST_PORT=8084
```

Visit your computer's LAN IP and port from your phone, and open that same LAN address before generating invitations (a `127.0.0.1` link points each guest back to their own device).

Behind an existing reverse proxy (Nginx, Caddy, Traefik), serve the app at the root path, forward WebSocket upgrades under `/ws/`, and route all assets, API calls, and connections to a single process instance.

---

## Verify or Modify the Project

From the project root with the Python virtual environment active:

```sh
python qa/public.py --self-test
python -m unittest discover -s tests
python tests/test_all_games.py
python notices.py --check
```

For optional developer checks, install Chrome and run `npm ci --ignore-scripts`. Run `npm test` for rule/physics suites and `npm run test:racing` for steering and camera invariants. For browser suites, keep `python run.py 15929` running in another terminal:

```sh
npm test
npm run test:racing
npm run test:language
npm run test:browser
npm run test:walk
```

- `npm run test:language` covers mixed-language seats, shared decks, reconnects, private chat drafts, accessible room labels, and image exports.
- For a cold start and live language switch across all 43 entries on macOS/Linux: `UI_LANG=en STRICT_LANG=1 SWITCH_LANG=1 node qa/walk.cjs`.
- To rebuild and byte-compare all bundled workers and scripts: `python qa/rebuild.py`. After editing included arena adapters, run `python notices.py` to refresh [static/packs/arena/sources.zip](static/packs/arena/sources.zip).

---

## Credits & Licensing

Original code in this repository is licensed under the **[MIT License](LICENSE)**.

Bundled third-party components and adaptations in `static/packs` and `vendors`—including **MIT**, **Apache-2.0** (`battledrones`), **GPL-2.0** (`frozen-bubble-sdl3`), **GPL-3.0** (`billiards`), and **AGPL-3.0** (`playhex`)—are **not** relicensed under MIT and remain governed by their original copyright notices and licenses. See [THIRD_PARTY.md](THIRD_PARTY.md) and [static/sources.html](static/sources.html) for upstream repositories, authors, modifications, and full license texts.
