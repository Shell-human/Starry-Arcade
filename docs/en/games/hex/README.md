# Hex (hex)

**English** · [简体中文](../../../games/hex/README.md) · [Game Index](../../README.md)

Room key: `hex`. Fixed at 2 players, with room to add 1 AI bot. The host chooses `size` via `set_options` (`5`, `7`, `9`, `11`, or `13`; default `7`). The first-move swap rule `pie` takes numeric `1` or `0` (enabled by default). Bot difficulty `level` can be `easy`, `normal`, or `hard` (default `normal`). Each match randomly assigns first and second player; Red moves first. The first player to connect their two edges wins and earns +1 room point.

## Where to Edit

The [game factory](../../../../games/__init__.py) registers [HexGame](../../../../games/arena.py). The [Match base class](../../../../games/arena_base.py) manages room seats, options, and scoring. The [frontend](../../../../static/js/g_arena.js) draws the board with SVG polygons and its [stylesheet](../../../../static/css/arena.css). The [browser connection module](../../../../static/packs/arena/hex.js) is loaded on demand via the [asset manifest](../../../../core/assets.py), retaining its [license notice](../../../../static/packs/arena/hex-LICENSE.txt) and [companion source archive](../../../../static/packs/arena/sources.zip).

## Actions & Responses

Read the board state via `g = Hub.getState().game`. Cell indices are calculated as `row * g.n + col` (zero-based). On a 7×7 board, playing the center is `Hub.sendAction("place",{cell:24,rid:g.rid,ply:g.moves.length,swapped:g.swapped})`. Swapping and resigning must also carry the current round ID, ply count, and swap state. The 1D `grid` uses `0`, `1`, and `2` for empty, Red, and Blue, and `moves` records each cell index and color. After the opening move, Blue may send `swap`, which exchanges only `seats`, `labels`, and bot flags; the stone remains in place and it stays Blue's turn.

## Dual-Device Controls & Reconnect Recovery

The goal is to connect both edges of your color with edge-adjacent stones. In cell-index terms, Red connects the first row to the last row, and Blue connects the first column to the last column. In [guided practice](../../../../static/js/learn/boards.js), Red's edges are on the top and bottom. During live matches, narrow portrait phones automatically rotate the board so Red connects horizontally and Blue connects vertically. Check the arrows beside player names and the goal hint beneath the board to confirm orientation, or tap `↻` next to the move count to rotate manually. Each player's screen orientation is independent; cell indices, swap rules, and connection checks remain unchanged.

Long-pressing and dragging brings up a magnifier for precise cell selection. Arrow keys follow the current screen orientation, `Enter` selects (confirm again when move confirmation is enabled), and `Esc` cancels. Move numbers can be toggled on or off. Disconnecting never auto-submits a preselected cell; after reconnecting, read the updated seat index and swap state first. End-game supports move replay and saving an anonymous board image.

## Pitfalls & Privacy

Seat indices differ from cell colors by 1. After a swap, recompute your own seat with `g.seats.indexOf(S.you)` instead of relying on the room player order—for example, Red's `turn=0` writes stone value `1`. Adjacent neighbors include up, down, left, right, top-right, and bottom-left; never include the opposite diagonal. On the server, `route()` searches paths with cost `1` for empty cells and `0` for friendly stones, and the AI evaluates paths for both sides. `pathForReview` on the frontend only draws the winning line. Board state and move order are public; the replay slider updates local state only and must never submit real moves. Reset the replay position whenever `rid` changes on a new round so stale move counts from the previous game are not displayed.

## Verification from Project Root

```sh
python3 -m unittest discover -s tests -p 'test_hex_practice.py'
python3 -m unittest discover -s tests -p 'test_extended.py'
```

[test_extended.py](../../../../tests/test_extended.py) should all pass; `test_hex_validation` covers out-of-bounds indices, non-numeric inputs, and consecutive moves by the same player.

1. Start a 2-player 5×5 game, play the center on move 1, and have the second player choose Swap. The original Red player should now move as Blue, move count stays at 1, and the swap button disappears.
2. Start another 5×5 game with swap off and play cells `0, 4, 5, 9, 10, 14, 15, 19, 20` in order. Red should connect across with a 5-cell `path`. Scrubbing replay back to move 8 hides the winning line; dragging back to the final move restores it.
3. Put Red on a 390 × 844 portrait viewport and Blue on a desktop browser. Red should see Red edges on the left and right, while Blue sees Blue edges on the left and right. After Red taps `↻`, Red's prompt should switch to connecting top and bottom, while Blue's prompt and both sides' move counts remain unchanged.

Browser testing requires Chrome and `playwright-core`. Start `python3 run.py 15929` in a separate terminal, then run the commands below from the project root. The [recovery test](../../../../qa/board_recovery.cjs) defaults to Chromium, and once installed you can also set `BROWSER` to `webkit` or `firefox`. Tests connect only to localhost, and screenshots are saved under `qa-results` by default.

```sh
node qa/learn.cjs hex
node qa/hex_play.cjs
node qa/board_recovery.cjs hex
```

[Back to Game Index](../../README.md)
