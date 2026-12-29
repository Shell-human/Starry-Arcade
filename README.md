<div align="center">

<img src="static/art/star.svg" width="72" height="72" alt="Starry Arcade logo">

# Starry Arcade

**Self-hosted multiplayer browser game hall — 43 games in one URL, zero database, Docker ready.**

<p>
  <strong>English</strong> · <a href="README.zh-CN.md">简体中文</a>
</p>

<p>
  <a href="https://github.com/Shell-human/Starry-Arcade/releases/tag/v4.4.0"><img src="https://img.shields.io/badge/release-v4.4.0-6366f1?style=flat-square" alt="Release v4.4.0"></a>
  <a href="#all-43-games"><img src="https://img.shields.io/badge/games-43%20total-10b981?style=flat-square" alt="43 Games"></a>
  <a href="docs/en/LANGUAGES.md"><img src="https://img.shields.io/badge/i18n-EN%20%2F%20%E4%B8%AD%E6%96%87-0ea5e9?style=flat-square" alt="English and Chinese"></a>
  <a href="#quick-start"><img src="https://img.shields.io/badge/docker-compose%20ready-2496ed?style=flat-square&logo=docker&logoColor=white" alt="Docker Compose Ready"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-3b82f6?style=flat-square" alt="MIT License"></a>
  <a href="https://github.com/Shell-human/Starry-Arcade/stargazers"><img src="https://img.shields.io/github/stars/Shell-human/Starry-Arcade?style=flat-square&color=eab308" alt="GitHub Stars"></a>
</p>

<p>
  <a href="#gameplay-screenshots">Screenshots</a> ·
  <a href="#key-features">Features</a> ·
  <a href="#all-43-games">All 43 Games</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#faq">FAQ</a> ·
  <a href="https://github.com/Shell-human/Starry-Arcade/releases">Releases</a>
</p>

<p>
  <img src="docs/preview/desktop-en.jpg" width="75%" alt="Starry Arcade self-hosted multiplayer browser game hall desktop lobby showing categories, search, AI badges, and instant room join">
  <img src="docs/preview/phone-en.jpg" width="24%" alt="Starry Arcade mobile lobby with two-column game cards and quick room join">
</p>

</div>

**Starry Arcade** (*星夜游戏厅*) bundles **42 online multiplayer browser games** and a local party toolkit into a single lightweight Python + Node.js server. Friends join from phones or computers over one URL—no accounts, no database, and no external API keys. Host tabletop classics, drawing and word party games, social deduction, real-time arcade battles, sports, and 3D chase-camera racing with instant room codes, QR invites, AI bots, built-in solo practice, and **mixed-language English / Chinese rooms**.

<details>
<summary>Preview Chinese Lobby (中文大厅预览)</summary>
<br>
<p align="center">
  <img src="docs/preview/desktop.jpg" width="75%" alt="Starry Arcade Chinese desktop lobby showing categories, search, and invite controls">
  <img src="docs/preview/phone.jpg" width="24%" alt="Starry Arcade Chinese mobile lobby with two-column cards">
</p>
</details>

---

## Gameplay Screenshots

Captured directly from a live **Starry Arcade v4.4.0** server in a standard browser—no native installs or plugins required.

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="docs/en/games/webracing/README.md"><img src="docs/preview/game-webracing.jpg" width="100%" alt="Tabletop Racer multiplayer browser chase-camera miniature racing game"></a><br>
      <strong><a href="docs/en/games/webracing/README.md">Tabletop Racer</a></strong><br>
      <sub>Chase-camera drift racing across 6 miniature tracks</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="docs/en/games/pitparty/README.md"><img src="docs/preview/game-pitparty.jpg" width="100%" alt="Split Kart 3D multiplayer browser kart racing with drift boost and pedals"></a><br>
      <strong><a href="docs/en/games/pitparty/README.md">Split Kart</a></strong><br>
      <sub>3D kart racing with drift boosts, items &amp; touch pedals</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="docs/en/games/billiards/README.md"><img src="docs/preview/game-billiards.jpg" width="100%" alt="3D Pool multiplayer Three.js browser billiards game with spin dial and cue view"></a><br>
      <strong><a href="docs/en/games/billiards/README.md">3D Pool</a></strong><br>
      <sub>Three.js 3D billiards with spin dial &amp; cue view</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="docs/en/games/artillery/README.md"><img src="docs/preview/game-artillery.jpg" width="100%" alt="Wind Artillery multiplayer browser turn-based wind artillery battle"></a><br>
      <strong><a href="docs/en/games/artillery/README.md">Wind Artillery</a></strong><br>
      <sub>Turn-based wind artillery on destructible hills</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="docs/en/games/bomberman/README.md"><img src="docs/preview/game-bomberman.jpg" width="100%" alt="Bubble Arena multiplayer Bomberman-style browser arena on Neon Hub"></a><br>
      <strong><a href="docs/en/games/bomberman/README.md">Bubble Arena</a></strong><br>
      <sub>Real-time 6-player bomb arena across 9 maps</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="docs/en/games/codenames/README.md"><img src="docs/preview/game-codenames.jpg" width="100%" alt="Codenames bilingual multiplayer browser word association party game"></a><br>
      <strong><a href="docs/en/games/codenames/README.md">Codenames</a></strong><br>
      <sub>Bilingual 5×5 Spymaster word grid with shared deck</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="docs/en/games/island/README.md"><img src="docs/preview/game-island.jpg" width="100%" alt="Island Settlers multiplayer hex resource trading and settlement strategy board game"></a><br>
      <strong><a href="docs/en/games/island/README.md">Island Settlers</a></strong><br>
      <sub>Hex-grid resource trading, roads &amp; settlements</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="docs/en/games/gems/README.md"><img src="docs/preview/game-gems.jpg" width="100%" alt="Gem Market multiplayer engine-building gem and noble tabletop strategy game"></a><br>
      <strong><a href="docs/en/games/gems/README.md">Gem Market</a></strong><br>
      <sub>Gem engine-building, card reservations &amp; nobles</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="docs/en/games/poker/README.md"><img src="docs/preview/game-poker.jpg" width="100%" alt="Texas Hold'em multiplayer browser poker table with blinds and AI bots"></a><br>
      <strong><a href="docs/en/games/poker/README.md">Texas Hold'em</a></strong><br>
      <sub>2–9 player poker table with rising blinds &amp; bots</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="docs/en/games/mahjong/README.md"><img src="docs/preview/game-mahjong.jpg" width="100%" alt="Sichuan Mahjong 4-player online browser mahjong table with Swap 3"></a><br>
      <strong><a href="docs/en/games/mahjong/README.md">Sichuan Mahjong</a></strong><br>
      <sub>4-player Bloody-Battle Mahjong with Swap 3</sub>
    </td>
  </tr>
</table>

---

## Key Features

- **43 Games in One Self-Hosted Hall** — 17 tabletop & board games, 7 drawing & word party games, 12 real-time arcade/sports/3D racing games, 6 social deduction & score tools, plus a local party toolkit (dice, coin, wheel, teams, timer).
- **Same-Room Bilingual Play (v4.4.0)** — Toggle English or Chinese anytime via the globe button, room top bar (**More** on phones), or `?lang=en` / `?lang=zh`. Each seat keeps its own UI language while sharing one consistent clue/word deck locked at room creation.
- **Zero-Friction Desktop & Mobile** — Same URL on phones and computers with room codes, share links, and QR invites. Rejoin recent seats automatically within 24 hours (up to 6 rooms), or tap the **book icon** on any game card for an interactive solo practice before hosting.
- **Chase-Camera Racing & Multitouch** — [Tabletop Racer](docs/en/games/webracing/README.md) and [Split Kart](docs/en/games/pitparty/README.md) feature chase-camera steering with Arrow keys / WASD on desktop and simultaneous steering + pedal multitouch on mobile.
- **AI Bots & Fair Assisted Scoring** — 25 games support AI bots and solo starts. Seven tabletop games and co-op Minesweeper track autoplay/accepted hint ratios and label seats above 50% as **Assisted**, preserving fair team outcomes without inflating personal wins.
- **Zero Database & 69 Synthesized Sound Effects** — Rooms and scores live purely in memory with no database, accounts, or cloud API keys. All **69 SFX** are procedurally synthesized via Web Audio API ([Sound Architecture](docs/en/SOUND.md)). Docker ships hardened (`read_only`, `cap_drop: ALL`).

---

## All 43 Games

Click any game title for its full English guide (rules, WebSocket protocol, source files, and test checklist), or browse the [developer game index](docs/en/README.md).

### Tabletop & Board Games (17)

| Game | Players | AI | Highlights |
| --- | :---: | :---: | --- |
| [**UNO**](docs/en/games/uno/README.md) | 2–10 | ✓ | Call UNO, challenge draws, multi-round points |
| [**Dou Dizhu**](docs/en/games/doudizhu/README.md) | 3 | ✓ | Fight the Landlord with card counter & drag select |
| [**Texas Hold'em**](docs/en/games/poker/README.md) | 2–9 | ✓ | Bluff, bet, optional automatic blind levels |
| [**Blackjack**](docs/en/games/blackjack/README.md) | 1–7 | — | Beat the dealer without going bust |
| [**Minesweeper**](docs/en/games/minesweeper/README.md) | 1–12 | — | Cooperative clearing or timed multiplayer race |
| [**Gomoku**](docs/en/games/gomoku/README.md) | 2 | ✓ | Classic five-in-a-row strategy board game |
| [**Xiangqi**](docs/en/games/xiangqi/README.md) | 2 | ✓ | Chinese Chess with step-by-step replay |
| [**Connect Four**](docs/en/games/connect4/README.md) | 2 | ✓ | Drop discs to line up four |
| [**Reversi**](docs/en/games/othello/README.md) | 2 | ✓ | Othello — trap and flip rival discs |
| [**Battleship**](docs/en/games/battleship/README.md) | 2 | ✓ | Hide your fleet and call coordinates |
| [**Sichuan Mahjong**](docs/en/games/mahjong/README.md) | 4 | ✓ | Swap 3, drop a suit, bloody-battle scoring |
| [**Guandan**](docs/en/games/guandan/README.md) | 4 | ✓ | 2v2 partnership climbing card game |
| [**Hex**](docs/en/games/hex/README.md) | 2 | ✓ | Link opposite sides of the hex board |
| [**Chess**](docs/en/games/chess/README.md) | 2 | ✓ | Full chess rules, castling & AI opponents |
| [**Spell Clash**](docs/en/games/magic/README.md) | 2–5 | ✓ | Deduce your own hidden spells from rivals |
| [**Island Settlers**](docs/en/games/island/README.md) | 2–4 | ✓ | Trade resources, build roads & settle |
| [**Gem Market**](docs/en/games/gems/README.md) | 2–4 | ✓ | Collect gems, reserve cards & attract nobles |

### Party & Word Games (7)

| Game | Players | AI | Highlights |
| --- | :---: | :---: | --- |
| [**Draw & Guess**](docs/en/games/draw_guess/README.md) | 2–12 | — | Sketch a clue while friends race to guess |
| [**Sketch Relay**](docs/en/games/gartic/README.md) | 2–12 | — | Telephone drawing & caption chain |
| [**Codenames**](docs/en/games/codenames/README.md) | 2–12 | — | Give clues to find agents, avoid the assassin |
| [**Word Bomb**](docs/en/games/bombparty/README.md) | 2–10 | ✓ | Fast word chain (English & Chinese decks) |
| [**Wavelength**](docs/en/games/wavelength/README.md) | 2–12 | — | Turn the dial to match your team's thinking |
| [**Code Intercept**](docs/en/games/encrypto/README.md) | 4–8 | — | Transmit codes & crack the rival channel |
| [**Bluff Quiz**](docs/en/games/fibfinder/README.md) | 3–12 | — | Make up a convincing fake answer to fool everyone |

### Real-Time Arcade, Sports & Racing (12)

| Game | Players | AI | Highlights |
| --- | :---: | :---: | --- |
| [**Falling Blocks**](docs/en/games/tetris/README.md) | 1–8 | ✓ | Competitive line-clearing & rock-digging battle |
| [**Bubble Arena**](docs/en/games/bomberman/README.md) | 2–6 | ✓ | Bomberman-style arena across nine maps |
| [**Snake**](docs/en/games/snake/README.md) | 2–8 | ✓ | Dash, cut off rivals & ferry pearls |
| [**Tank Battle**](docs/en/games/tank/README.md) | 2–6 | ✓ | Pick vehicles to capture points or escort the core |
| [**Wind Artillery**](docs/en/games/artillery/README.md) | 2–6 | ✓ | Read the wind and survive the rising tide |
| [**Tabletop Racer**](docs/en/games/webracing/README.md) | 1–4 | — | Chase-camera miniature track drift racing |
| [**Drone Front**](docs/en/games/drones/README.md) | 1–4 | ✓ | Scout fog of war with air-ground tactics |
| [**3D Pool**](docs/en/games/billiards/README.md) | 1–2 | ✓ | Three.js 3D billiards with dedicated physics worker |
| [**Arcade Tennis**](docs/en/games/webtennis/README.md) | 1–2 | — | Anticipate bounces and charge curved shots |
| [**Pixel Soccer**](docs/en/games/websoccer/README.md) | 1–2 | — | Through balls, shots & penalty shootouts |
| [**Bubble Duel**](docs/en/games/icepop/README.md) | 1–20 | ✓ | Bank shots and rescue stars up to 20 players |
| [**Split Kart**](docs/en/games/pitparty/README.md) | 1–4 | ✓ | 3D kart drifting, boosts & track items |

### Social Deduction & Party Tools (7)

| Game | Players | AI | Highlights |
| --- | :---: | :---: | --- |
| [**Avalon**](docs/en/games/avalon/README.md) | 5–10 | — | Assemble quest teams and protect Merlin |
| [**Werewolf**](docs/en/games/werewolf/README.md) | 6–15 | — | Night roles and daytime village votes |
| [**Undercover**](docs/en/games/undercover/README.md) | 4–15 | — | Describe your secret word and spot the spy |
| [**Forbidden Actions**](docs/en/games/heart/README.md) | 3–15 | — | Catch friends breaking their hidden taboo |
| [**Truth or Dare**](docs/en/games/truth/README.md) | 2–20 | — | Prompts, dares & anonymous compatibility polls |
| [**Scoreboard**](docs/en/games/score/README.md) | 2–20 | — | Round-by-round high-score or low-score tracker |
| [**Party Tools**](docs/en/games/tools/README.md) | Local | — | Dice, coin flip, spin wheel, teams & timer |

---

## Quick Start

### Docker Compose

Run inside the directory containing [compose.yaml](compose.yaml) (requires Docker Compose v2):

```sh
docker compose up --build -d
docker compose ps
```

Once `healthy`, open [http://127.0.0.1:8084/?lang=en](http://127.0.0.1:8084/?lang=en) (or [Chinese lobby](http://127.0.0.1:8084/?lang=zh)). Tap any card's **book icon** to try solo practice, or open a private browser window to test two seats in the same room.

> [!TIP]
> **LAN & Mobile Access**
>
> Compose binds to `127.0.0.1` by default. To let phones on your LAN connect, create a `.env` file beside `compose.yaml` and run `docker compose up -d`:
> ```dotenv
> BIND_ADDRESS=0.0.0.0
> HOST_PORT=8084
> ```
> Open the lobby via your host's **LAN IP** before sharing QR codes or invite links (links created from `127.0.0.1` point guests back to their own device).

```sh
# View recent logs
docker compose logs --tail 40 arcade

# Self-test all 42 online games in both EN and ZH inside a temporary container
docker compose run --rm --no-deps arcade python qa/public.py --self-test

# Stop the service (clears in-memory rooms and scores)
docker compose down
```

### Python & Node.js

Requires **Python 3.11+** and **Node.js 22+**. Browser bundles and Node.js game workers are pre-compiled—no `npm install`, database, or API key is needed at runtime.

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

Open [http://127.0.0.1:15929/?lang=en](http://127.0.0.1:15929/?lang=en) (direct anchors like [Bubble Arena](http://127.0.0.1:15929/#game-bomberman) or [Gomoku](http://127.0.0.1:15929/#game-gomoku) also work).

### LAN & Reverse Proxy

- [run.py](run.py) listens on localhost only. For direct LAN play without Docker, run `python server.py` (binds all interfaces on port `8084` by default; override with `PORT`).
- Run **one process per deployment**—rooms, seats, and scores live in memory. Behind Nginx, Caddy, or Traefik, serve from `/` and preserve WebSocket `Upgrade` headers on `/ws/`.
- Check health at `GET /health` and start a 3D Pool match to verify Node.js worker spawning. See [Deployment Guide](docs/en/DEPLOY.md) for Nginx snippets, upgrades, and troubleshooting.

---

## Bilingual Rooms & Assisted Rounds

- **Mixed-language rooms**: Use the globe button on the home screen, the room top bar (**More** on portrait phones), or `?lang=en` / `?lang=zh`. Each browser remembers its own preference (`starry.lang`), while the host's language at **room creation** locks the shared word/question deck across game switches, host transfers, and reconnects. Refresh open browser tabs after upgrading from older versions.
- **Assisted-round badge**: In Dou Dizhu, Guandan, Sichuan Mahjong, Chess, Spell Clash, Island Settlers, Gem Market, and co-op Minesweeper, seats where over 50% of eligible decisions come from autoplay or accepted hints are labeled **Assisted** without earning personal win credit or positive room points, while keeping table and teammate outcomes intact. Full details in [Languages & Scoring Guide](docs/en/LANGUAGES.md).

---

## Architecture & Testing

Run the core verification suite from the project root inside your virtual environment:

```sh
python qa/public.py --self-test
python -m unittest discover -s tests
python tests/test_all_games.py
python notices.py --check
```

<details>
<summary><strong>Codebase Layer Map &amp; API v2 WebSocket Protocol</strong></summary>
<br>

| Layer | Entry Points | Focus Areas |
| --- | --- | --- |
| Game Registry | [games/\_\_init\_\_.py](games/__init__.py), [games/base.py](games/base.py) | Seat limits, AI fill, `board` subgames, per-game READMEs |
| Lobby & Lazy Assets | [lobby.js](static/js/lobby.js), [hub.js](static/js/hub.js), [assets.py](core/assets.py), [index.html](static/index.html) | Art atlas coordinates, bundle order, clean teardown on switch |
| Bilingual i18n | [lang.js](static/js/i18n/lang.js), [english_words.py](games/english_words.py), [LANGUAGES.md](docs/en/LANGUAGES.md) | On-demand `en-*.js/css`, stable protocol keys, raw player text |
| Practice & Guides | [learn/core.js](static/js/learn/core.js), [guide.js](static/js/guide.js) | Local solo practice, rule parity, touch/keyboard & reduced motion |
| Invites & Rejoin | [ticket.js](static/js/ticket.js), [seat_cache.js](static/js/seat_cache.js), [room_link.js](static/js/room_link.js) | Invite verification after game switch, reconnects (6 rooms / 24h) |
| Rooms, Ballot & Rounds | [server.py](server.py), [hub.py](core/hub.py), [ballot.py](core/ballot.py), [rounds.py](core/rounds.py), [participation.py](games/participation.py) | Host auth, next-game vote, up to 24 rounds/seat & Assisted tracking |

1. Fetch `GET /api/v2/catalog`, then create a room with `POST /api/v2/create`, e.g. `{"game":"board","subgame":"xiangqi","name":"Nova","lang":"en","options":{}}` (`"en"` selects English decks; anything else defaults to `"zh"`). Guests join via `POST /api/v2/join` with `code`, `name`, and optional `expected_game` (refresh on `409`).
2. Connect WebSocket to `/ws/{code}` and send `{"type":"hello","pid":"...","token":"...","tag":"24-hex-chars","resume":false}` within 7 seconds (reconnects reuse `tag` with `resume:true`). Never expose seat tokens in invites, logs, or screenshots.
3. Host sends `{"type":"action","action":"start_game","data":{}}` (`set_options` and `add_ai` work in lobby). Read per-seat visible state from `type=state` frames (`Hub.getState().game`); use `back_to_lobby` or `switch_game` to change games.

</details>

<details>
<summary><strong>Browser, Bilingual &amp; Racing Regression Suites</strong></summary>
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
- Byte-for-byte worker rebuild verification: `python qa/rebuild.py` (see [Deployment Guide](docs/en/DEPLOY.md))
- When adding a game, update [Game Index](docs/en/README.md), its game README, and verify [tests/test_game_docs.py](tests/test_game_docs.py).

</details>

---

## FAQ

**Does Starry Arcade need a database, Redis, or user accounts?**<br>
No. All rooms, seats, and match records run purely in process memory; browsers only store local preferences and 24-hour rejoin tokens.

**Can English-speaking and Chinese-speaking friends play in the same room?**<br>
Yes. Each player can switch UI languages independently at any time, while sharing the word/question deck chosen by the host when creating the room.

**Why won't the invite QR code open on my phone?**<br>
Opening the lobby on `127.0.0.1` generates loopback links pointing each guest back to their own phone. Open the lobby via your LAN IP or domain first (with `BIND_ADDRESS=0.0.0.0` in Docker `.env` or `python server.py`).

**Where are the sound effects hosted?**<br>
All **69 sound effects** are synthesized live in the browser via Web Audio API ([Sound Architecture](docs/en/SOUND.md))—zero audio downloads required. Tap once on the page if your browser blocks autoplay audio.

---

## Credits & Licensing

- **Original Code** — Licensed under the **[MIT License](LICENSE)** (`Copyright (c) 2026 Shell-human`).
- **Third-Party Components** — Bundled third-party components and adaptations in `static/packs` and `vendors`—including **MIT**, **Apache-2.0** (`battledrones`), **GPL-2.0** (`frozen-bubble-sdl3`), **GPL-3.0** (`billiards`), and **AGPL-3.0** (`playhex`)—are **not** relicensed under MIT and remain governed by their original copyright notices and upstream licenses.
- **References** — See [Third-Party Components](docs/en/THIRD_PARTY.md), [static/sources.html](static/sources.html) (with the downloadable [arena source archive](static/packs/arena/sources.zip)), and [Sound Architecture](docs/en/SOUND.md).
