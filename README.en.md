<div align="center">

<img src="static/art/star.svg" width="68" height="68" alt="Starry Arcade logo">

# Starry Arcade

**Self-hosted bilingual (EN / ZH) multiplayer browser game hall — 43 games in one URL.**

<p>
  <a href="https://github.com/Shell-human/Starry-Arcade/releases/tag/v4.4.0"><img src="https://img.shields.io/badge/release-v4.4.0-6366f1?style=flat-square" alt="Release v4.4.0"></a>
  <a href="#all-43-games"><img src="https://img.shields.io/badge/games-43%20total-10b981?style=flat-square" alt="43 Games"></a>
  <a href="docs/LANGUAGES.md"><img src="https://img.shields.io/badge/i18n-EN%20%2F%20%E4%B8%AD%E6%96%87-0ea5e9?style=flat-square" alt="English and Chinese"></a>
  <a href="#quick-start"><img src="https://img.shields.io/badge/docker-compose%20ready-2496ed?style=flat-square&logo=docker&logoColor=white" alt="Docker Compose Ready"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-3b82f6?style=flat-square" alt="MIT License"></a>
  <a href="https://github.com/Shell-human/Starry-Arcade/stargazers"><img src="https://img.shields.io/github/stars/Shell-human/Starry-Arcade?style=flat-square&color=eab308" alt="GitHub Stars"></a>
</p>

<p>
  <a href="README.md">Bilingual README (EN / 中文)</a> ·
  <a href="#gameplay-screenshots">Screenshots</a> ·
  <a href="#all-43-games">All 43 Games</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="docs/LANGUAGES.md">Language Guide</a> ·
  <a href="THIRD_PARTY.md">Licenses</a> ·
  <a href="https://github.com/Shell-human/Starry-Arcade/releases">Releases</a>
</p>

<p>
  <img src="docs/preview/desktop-en.jpg" width="75%" alt="Starry Arcade desktop English lobby showing game categories, search, and instant room join">
  <img src="docs/preview/phone-en.jpg" width="24%" alt="Starry Arcade mobile English lobby showing a two-column game library and quick join">
</p>

</div>

**Starry Arcade** packs **42 online multiplayer browser games** plus a local party toolkit (dice, coin, wheel, teams, timer) into a single zero-database Python + Node.js web server. Play with friends across desktop and mobile from one URL with instant room codes, QR invites, AI bots, built-in practice lessons, and **English / Chinese mixed-language rooms**.

---

## Gameplay Screenshots

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/webracing/README.md"><img src="docs/preview/game-webracing.jpg" width="100%" alt="Tabletop Racer multiplayer browser chase-camera miniature racing game"></a><br>
      <strong><a href="docs/games/webracing/README.md">Tabletop Racer</a></strong><br>
      <sub>Chase-camera drift racing across 6 tracks</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/pitparty/README.md"><img src="docs/preview/game-pitparty.jpg" width="100%" alt="Split Kart 3D multiplayer browser kart racing with drift boost"></a><br>
      <strong><a href="docs/games/pitparty/README.md">Split Kart</a></strong><br>
      <sub>3D kart racing with drift boost, items &amp; touch pedals</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/billiards/README.md"><img src="docs/preview/game-billiards.jpg" width="100%" alt="3D Pool multiplayer Three.js browser billiards game with spin dial"></a><br>
      <strong><a href="docs/games/billiards/README.md">3D Pool</a></strong><br>
      <sub>Three.js 3D billiards with spin dial &amp; cue view</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/artillery/README.md"><img src="docs/preview/game-artillery.jpg" width="100%" alt="Wind Artillery multiplayer browser turn-based artillery battle"></a><br>
      <strong><a href="docs/games/artillery/README.md">Wind Artillery</a></strong><br>
      <sub>Wind-adjusted artillery duels on destructible hills</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/bomberman/README.md"><img src="docs/preview/game-bomberman.jpg" width="100%" alt="Bubble Arena multiplayer Bomberman-style browser arena battle"></a><br>
      <strong><a href="docs/games/bomberman/README.md">Bubble Arena</a></strong><br>
      <sub>Up to 6 players across 9 upgradeable maps</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/codenames/README.md"><img src="docs/preview/game-codenames.jpg" width="100%" alt="Codenames bilingual multiplayer browser word association party game"></a><br>
      <strong><a href="docs/games/codenames/README.md">Codenames</a></strong><br>
      <sub>Bilingual 5×5 Spymaster word grid with shared room deck</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/island/README.md"><img src="docs/preview/game-island.jpg" width="100%" alt="Island Settlers multiplayer hex resource trading strategy board game"></a><br>
      <strong><a href="docs/games/island/README.md">Island Settlers</a></strong><br>
      <sub>Hex-grid resource trading, roads &amp; settlements</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/gems/README.md"><img src="docs/preview/game-gems.jpg" width="100%" alt="Gem Market multiplayer gem engine-building tabletop strategy game"></a><br>
      <strong><a href="docs/games/gems/README.md">Gem Market</a></strong><br>
      <sub>Gem engine-building, card reservations &amp; nobles</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/poker/README.md"><img src="docs/preview/game-poker.jpg" width="100%" alt="Texas Hold'em multiplayer browser poker table with blinds and AI bots"></a><br>
      <strong><a href="docs/games/poker/README.md">Texas Hold'em</a></strong><br>
      <sub>2–9 player poker table with rising blinds &amp; hand history</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/mahjong/README.md"><img src="docs/preview/game-mahjong.jpg" width="100%" alt="Sichuan Mahjong 4-player online browser mahjong table"></a><br>
      <strong><a href="docs/games/mahjong/README.md">Sichuan Mahjong</a></strong><br>
      <sub>4-player Bloody-Battle Mahjong with Swap 3 &amp; AI fill</sub>
    </td>
  </tr>
</table>

---

## Key Features

- **43 Games, One URL** — 17 tabletop & board games, 7 drawing & word party games, 12 real-time arcade/sports/3D racing games, 6 social deduction & score tools, plus a local party toolkit.
- **Same-Room Bilingual Play (v4.4.0)** — Switch languages anytime via the globe icon, **More** in a room, or `?lang=en` / `?lang=zh`. Each browser remembers its own UI language while sharing one deck locked at room creation.
- **Practice Before Hosting** — Tap the **book icon** on any game card to run a solo interactive exercise before creating a room.
- **Chase-Camera Racing** — [Tabletop Racer](docs/games/webracing/README.md) and [Split Kart](docs/games/pitparty/README.md) support Arrow keys / WASD on desktop and simultaneous multitouch steering + pedals on mobile.
- **AI Bots & Fair Assisted Scoring** — 25 games support AI bots and solo starts. Seven tabletop games and co-op Minesweeper track autoplay/hint ratios and label seats above 50% as **Assisted** while preserving fair team results.
- **Zero Database & 69 Synthesized SFX** — Purely in-memory rooms with no accounts or cloud API keys. All 69 SFX are procedurally generated via Web Audio API ([docs/SOUND.md](docs/SOUND.md)).

---

## All 43 Games

Per-game documentation under [docs/README.md](docs/README.md) covers rules, WebSocket actions, source files, and tests (in Chinese).

### Tabletop & Board Games (17)

| Game | Players | AI | Highlights |
| --- | :---: | :---: | --- |
| [UNO](docs/games/uno/README.md) | 2–10 | ✓ | Call UNO, challenge draws, multi-round points |
| [Dou Dizhu](docs/games/doudizhu/README.md) | 3 | ✓ | Fight the Landlord with card counter & drag selection |
| [Texas Hold'em](docs/games/poker/README.md) | 2–9 | ✓ | Bluff, bet, optional automatic rising blinds |
| [Blackjack](docs/games/blackjack/README.md) | 1–7 | — | Hit or stand against the dealer |
| [Minesweeper](docs/games/minesweeper/README.md) | 1–12 | — | Cooperative clearing or timed multiplayer race |
| [Gomoku](docs/games/gomoku/README.md) | 2 | ✓ | Classic five-in-a-row |
| [Xiangqi](docs/games/xiangqi/README.md) | 2 | ✓ | Chinese Chess with move-by-move replay |
| [Connect Four](docs/games/connect4/README.md) | 2 | ✓ | Drop discs to connect four |
| [Reversi](docs/games/othello/README.md) | 2 | ✓ | Othello — trap and flip rival discs |
| [Battleship](docs/games/battleship/README.md) | 2 | ✓ | Hide your fleet and call coordinates |
| [Sichuan Mahjong](docs/games/mahjong/README.md) | 4 | ✓ | Swap 3, drop a suit, bloody-battle scoring |
| [Guandan](docs/games/guandan/README.md) | 4 | ✓ | 2v2 partnership climbing card game |
| [Hex](docs/games/hex/README.md) | 2 | ✓ | Link opposite sides of the hex board |
| [Chess](docs/games/chess/README.md) | 2 | ✓ | Full rules, castling & AI opponents |
| [Spell Clash](docs/games/magic/README.md) | 2–5 | ✓ | Deduce your own hidden spells from rivals |
| [Island Settlers](docs/games/island/README.md) | 2–4 | ✓ | Trade resources, build roads & settlements |
| [Gem Market](docs/games/gems/README.md) | 2–4 | ✓ | Collect gems, reserve cards & attract nobles |

### Party & Word Games (7)

| Game | Players | AI | Highlights |
| --- | :---: | :---: | --- |
| [Draw & Guess](docs/games/draw_guess/README.md) | 2–12 | — | Sketch a clue while friends race to guess |
| [Sketch Relay](docs/games/gartic/README.md) | 2–12 | — | Telephone drawing & caption chain |
| [Codenames](docs/games/codenames/README.md) | 2–12 | — | Give clues to find agents, avoid the assassin |
| [Word Bomb](docs/games/bombparty/README.md) | 2–10 | ✓ | Fast word chain (English & Chinese dictionaries) |
| [Wavelength](docs/games/wavelength/README.md) | 2–12 | — | Turn the dial to match your team's thinking |
| [Code Intercept](docs/games/encrypto/README.md) | 4–8 | — | Transmit codes & crack the rival channel |
| [Bluff Quiz](docs/games/fibfinder/README.md) | 3–12 | — | Make up a convincing fake answer to fool the room |

### Real-Time Arcade, Sports & Racing (12)

| Game | Players | AI | Highlights |
| --- | :---: | :---: | --- |
| [Falling Blocks](docs/games/tetris/README.md) | 1–8 | ✓ | Competitive line-clearing & rock-digging battle |
| [Bubble Arena](docs/games/bomberman/README.md) | 2–6 | ✓ | Bomberman-style arena across nine maps |
| [Snake](docs/games/snake/README.md) | 2–8 | ✓ | Dash, cut off rivals & ferry pearls |
| [Tank Battle](docs/games/tank/README.md) | 2–6 | ✓ | Pick vehicles to capture points or escort the core |
| [Wind Artillery](docs/games/artillery/README.md) | 2–6 | ✓ | Read the wind and survive the rising tide |
| [Tabletop Racer](docs/games/webracing/README.md) | 1–4 | — | Chase-camera drift racing & star collection |
| [Drone Front](docs/games/drones/README.md) | 1–4 | ✓ | Scout fog of war with air-ground tactics |
| [3D Pool](docs/games/billiards/README.md) | 1–2 | ✓ | Three.js 3D billiards with dedicated physics worker |
| [Arcade Tennis](docs/games/webtennis/README.md) | 1–2 | — | Anticipate bounces and charge curved shots |
| [Pixel Soccer](docs/games/websoccer/README.md) | 1–2 | — | Through balls, shots & penalty shootouts |
| [Bubble Duel](docs/games/icepop/README.md) | 1–20 | ✓ | Bank shots and rescue stars up to 20 players |
| [Split Kart](docs/games/pitparty/README.md) | 1–4 | ✓ | 3D kart drifting, boosts & track items |

### Social Deduction & Party Tools (7)

| Game | Players | AI | Highlights |
| --- | :---: | :---: | --- |
| [Avalon](docs/games/avalon/README.md) | 5–10 | — | Assemble quest teams and protect Merlin |
| [Werewolf](docs/games/werewolf/README.md) | 6–15 | — | Night roles and daytime village votes |
| [Undercover](docs/games/undercover/README.md) | 4–15 | — | Describe your secret word and spot the spy |
| [Forbidden Actions](docs/games/heart/README.md) | 3–15 | — | Catch friends breaking their hidden taboo |
| [Truth or Dare](docs/games/truth/README.md) | 2–20 | — | Prompts, challenges & anonymous polls |
| [Scoreboard](docs/games/score/README.md) | 2–20 | — | Round-by-round high-score or low-score tracker |
| [Party Tools](docs/games/tools/README.md) | Local | — | Dice, coin flip, spin wheel, teams & timer |

---

## Quick Start

### Docker Compose

Run inside the directory containing [compose.yaml](compose.yaml):

```sh
docker compose up --build -d
docker compose ps
```

Once `healthy`, open [http://127.0.0.1:8084/?lang=en](http://127.0.0.1:8084/?lang=en) or [http://127.0.0.1:8084/?lang=zh](http://127.0.0.1:8084/?lang=zh).

> [!TIP]
> **LAN & Mobile Access**
>
> Create a `.env` file beside `compose.yaml` and run `docker compose up -d`:
> ```dotenv
> BIND_ADDRESS=0.0.0.0
> HOST_PORT=8084
> ```
> Open the lobby via your host's **LAN IP** before sharing invitations.

```sh
# Self-test all 42 online games in both EN and ZH
docker compose run --rm --no-deps arcade python qa/public.py --self-test

# Stop the service and clear in-memory rooms
docker compose down
```

### Python & Node.js

Requires **Python 3.11+** and **Node.js 22+**. Frontend bundles and game workers are pre-compiled—no `npm install`, database, or API key is required.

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

Open [http://127.0.0.1:15929/?lang=en](http://127.0.0.1:15929/?lang=en). For direct LAN play without Docker, run `python server.py` (port `8084` by default; override with `PORT`). Behind a reverse proxy, route all paths to a single process and preserve WebSocket `Upgrade` headers on `/ws/`. See [docs/DEPLOY.md](docs/DEPLOY.md) for Nginx examples.

---

## Verify or Modify

```sh
python qa/public.py --self-test
python -m unittest discover -s tests
python tests/test_all_games.py
python notices.py --check
```

Optional Chrome + Node suites (`npm ci --ignore-scripts`, keeping `python run.py 15929` running for browser tests):

```sh
npm test
npm run test:racing
npm run test:language
npm run test:browser
npm run test:walk
```

- Cold start & live language switch sweep (POSIX): `UI_LANG=en STRICT_LANG=1 SWITCH_LANG=1 node qa/walk.cjs`
- Rebuild & byte-compare all workers: `python qa/rebuild.py`

---

## Credits & Licensing

Original code in this repository is licensed under the **[MIT License](LICENSE)** (`Copyright (c) 2026 Shell-human`).

Bundled third-party components and adaptations in `static/packs` and `vendors`—including **MIT**, **Apache-2.0** (`battledrones`), **GPL-2.0** (`frozen-bubble-sdl3`), **GPL-3.0** (`billiards`), and **AGPL-3.0** (`playhex`)—are **not** relicensed under MIT and remain governed by their original copyright notices and upstream licenses. See [THIRD_PARTY.md](THIRD_PARTY.md) and [static/sources.html](static/sources.html) for full details.
