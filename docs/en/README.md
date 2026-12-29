# Starry Arcade · Per-Game Maintenance Index

**English** · [简体中文](../README.md)

[Quick Start, Protocol & Tests](../../README.md) · [Bilingual Decks & Assisted Rounds](LANGUAGES.md) · [Game Registry](../../games/__init__.py) · [Lobby Entry](../../static/js/lobby.js) · [Shared Room Hub](../../core/hub.py)

Click any game title to open its guide. To look up a guide by game key from the repository root, open `docs/en/games/<key>/README.md`. All test commands in each guide are run from the repository root.

The lobby lists 43 entries: 42 online multiplayer games and 1 local party toolkit. The server catalog exposes 39 entries, where `board` expands into five board games. Create a board room with `game=board` and the matching `subgame`, and switch into one with `game_id=board` and `options.subgame`. Every other online game uses the key in the table below as its game ID.

## Tabletop & Board Games (17)

| Guide | Key | Players | AI Bots |
| --- | --- | --- | --- |
| [UNO](games/uno/README.md) | `uno` | 2–10 | Yes |
| [Dou Dizhu](games/doudizhu/README.md) | `doudizhu` | 3 | Yes |
| [Texas Hold'em](games/poker/README.md) | `poker` | 2–9 | Yes |
| [Blackjack](games/blackjack/README.md) | `blackjack` | 1–7 | No |
| [Minesweeper](games/minesweeper/README.md) | `minesweeper` | 1–12 | No |
| [Gomoku](games/gomoku/README.md) | `gomoku` | 2 | Yes |
| [Xiangqi](games/xiangqi/README.md) | `xiangqi` | 2 | Yes |
| [Connect Four](games/connect4/README.md) | `connect4` | 2 | Yes |
| [Reversi](games/othello/README.md) | `othello` | 2 | Yes |
| [Battleship](games/battleship/README.md) | `battleship` | 2 | Yes |
| [Sichuan Mahjong](games/mahjong/README.md) | `mahjong` | 4 | Yes |
| [Guandan](games/guandan/README.md) | `guandan` | 4 | Yes |
| [Hex](games/hex/README.md) | `hex` | 2 | Yes |
| [Chess](games/chess/README.md) | `chess` | 2 | Yes |
| [Spell Clash](games/magic/README.md) | `magic` | 2–5 | Yes |
| [Island Settlers](games/island/README.md) | `island` | 2–4 | Yes |
| [Gem Market](games/gems/README.md) | `gems` | 2–4 | Yes |

## Party & Word Games (7)

| Guide | Key | Players | AI Bots |
| --- | --- | --- | --- |
| [Draw & Guess](games/draw_guess/README.md) | `draw_guess` | 2–12 | No |
| [Sketch Relay](games/gartic/README.md) | `gartic` | 2–12 | No |
| [Codenames](games/codenames/README.md) | `codenames` | 2–12 | No |
| [Word Bomb](games/bombparty/README.md) | `bombparty` | 2–10 | Yes |
| [Wavelength](games/wavelength/README.md) | `wavelength` | 2–12 | No |
| [Code Intercept](games/encrypto/README.md) | `encrypto` | 4–8 | No |
| [Bluff Quiz](games/fibfinder/README.md) | `fibfinder` | 3–12 | No |

## Real-Time Arcade, Sports & Racing (12)

| Guide | Key | Players | AI Bots |
| --- | --- | --- | --- |
| [Falling Blocks](games/tetris/README.md) | `tetris` | 1–8 | Yes |
| [Bubble Arena](games/bomberman/README.md) | `bomberman` | 2–6 | Yes |
| [Snake](games/snake/README.md) | `snake` | 2–8 | Yes |
| [Tank Battle](games/tank/README.md) | `tank` | 2–6 | Yes |
| [Wind Artillery](games/artillery/README.md) | `artillery` | 2–6 | Yes |
| [Tabletop Racer](games/webracing/README.md) | `webracing` | 1–4 | No |
| [Drone Front](games/drones/README.md) | `drones` | 1–4 | Yes |
| [3D Pool](games/billiards/README.md) | `billiards` | 1–2 | Yes |
| [Arcade Tennis](games/webtennis/README.md) | `webtennis` | 1–2 | No |
| [Pixel Soccer](games/websoccer/README.md) | `websoccer` | 1–2 | No |
| [Bubble Duel](games/icepop/README.md) | `icepop` | 1–20 | Yes |
| [Split Kart](games/pitparty/README.md) | `pitparty` | 1–4 | Yes |

## Social Deduction & Party Tools (7)

| Guide | Key | Players | AI Bots |
| --- | --- | --- | --- |
| [Avalon](games/avalon/README.md) | `avalon` | 5–10 | No |
| [Werewolf](games/werewolf/README.md) | `werewolf` | 6–15 | No |
| [Undercover](games/undercover/README.md) | `undercover` | 4–15 | No |
| [Forbidden Actions](games/heart/README.md) | `heart` | 3–15 | No |
| [Truth or Dare](games/truth/README.md) | `truth` | 2–20 | No |
| [Scoreboard](games/score/README.md) | `score` | 2–20 | No |
| [Party Tools](games/tools/README.md) | `tools` | Local | No |
