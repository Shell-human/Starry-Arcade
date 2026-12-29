# Minesweeper (minesweeper)

**English** · [简体中文](../../../games/minesweeper/README.md) · [Game Index](../../README.md)

Room key `minesweeper`, 1–12 players, no AI, mid-game joins allowed. Before starting, the host uses `set_options` to pick `mode`: co-op (`coop`), race (`race`), or timed (`challenge`). Difficulty `diff` values `easy`/`medium`/`hard` correspond to 12×12 with 20 mines, 16×16 with 40 mines, and 24×16 with 70 mines (default: medium co-op). Timed mode grants 90, 180, or 300 seconds by difficulty.

## Where to Modify

The [game registry](../../../../games/__init__.py) points to [MinesweeperGame](../../../../games/minesweeper.py). On the [frontend](../../../../static/js/g_mines.js), `GameRenderers.minesweeper` manages the button grid and countdown timer, while the [stylesheet](../../../../static/css/boards.css) pairs with the script's number color palette to render the minefield. The [room layer](../../../../core/hub.py) syncs every action to teammates.

## Actions & Payloads

Read the current board via `g = Hub.getState().game`, and reveal a cell with `Hub.sendAction("reveal",{r:3,c:3,match_id:g.match_id,cell:g.grid[3][3]})`. Flagging (`flag`) and chording (`chord`) similarly include row, column, match ID, and the cell's prior value. `chord` also attaches `around`, a row-major expansion of the 3×3 neighborhood centered on that cell, keeping the center cell and skipping out-of-bounds positions. Mines are placed and the timer starts only on the first valid reveal, keeping that cell and its 8 neighbors mine-free. In `grid`, `-1` is unrevealed, `-2` is flagged, `-3` is a detonated mine, and `0`–`8` are revealed neighbor counts. `-4` (unrevealed mines) and `-5` (wrong flags) appear only at game end.

## Cross-Device Controls & Disconnect Recovery

Tap/click to reveal; right-click, long-press for 420 ms, or press `F` to toggle a flag. Touch drags exceeding 8 CSS pixels cancel the action; when zoomed in, scroll the board or tap the minimap to navigate. On keyboard, move with arrow keys and execute with `Enter`. After a flood-fill reveal, focus shifts to a nearby actionable cell.

Hovering, keyboard-focusing, or holding down a numbered cell previews adjacent unrevealed cells and how many flags are still missing. Releasing triggers a chord only when the mark count matches the number—matching the count can still be wrong if a flag is misplaced and does not guarantee safety. If a teammate modifies an adjacent cell while you are holding, the pending action is invalidated. After reconnecting, selections must be re-evaluated against the new snapshot. "Find Clue" is available only in co-op mode; it reasons from public numbers and treats player-placed flags as unknown.

## Pitfalls & Privacy

Clues can be requested repeatedly in co-op mode. The browser sends `adopted: true` only when the player follows an actively displayed hint. Manually revealing the same cell, dismissing the clue before acting, viewing a clue while picking another cell, and regular chords do not count as clue-assisted. One chord or auto-expansion counts as a single action, and a final forced cell with no other choice is excluded from the ratio. Repeatedly placing and removing flags does not accumulate credit; only flags that remain on true mines at game end are counted.

If adopted clues exceed half of a player's valid personal decisions, `winner.assisted` flags that seat. The team still clears the board and personal digging points are retained, but that player receives no personal win credit or room score bonus. Other eligible winners are determined by `winner.ids`. Timed and race modes have no clues.

The server keeps `mines` private; neither logs nor reconnect messages may leak mine locations early. Both flags and already detonated mines count toward chording conditions. Each safe cell revealed awards 1 point; hitting a mine deducts 10 points and stuns the player for 3 seconds. Race mode selects the highest `players[].points` solely among players who actually revealed safe cells (ties allowed). When co-op or timed mode is cleared, any player who revealed safe cells or held correct flags at game end wins. Each winner earns +10 room points. Correct flags are checked only at game end so mine locations are never exposed prematurely. Personal digging points and cumulative room scores are tracked separately. When a timed match expires, timeout is judged before processing further actions so a final click cannot trigger duplicate payouts. When a teammate's action refreshes the board, existing cell buttons must be reused so long-presses are not interrupted.

Use `?lang=en` to check Minesweeper's modes, coordinate screen-reader labels, clues, and settlement. Switching languages must preserve an in-progress minefield. Related files include [English strings](../../../../static/js/i18n/tables.js) and [English layout styles](../../../../static/css/en_tables.css).

## Verification from Project Root

```sh
python3 -m unittest discover -s tests -p 'test_board_extras.py'
python3 -m unittest discover -s tests -p 'test_cards_boards.py'
python3 -m unittest discover -s tests -p 'test_table_rounds.py'
```

[test_cards_boards.py](../../../../tests/test_cards_boards.py) and [test_table_rounds.py](../../../../tests/test_table_rounds.py) should all pass. Check `test_two_modes` for mode-specific scoring, as well as test cases ensuring the clock does not start before the first reveal and expired clicks do not settle twice.

1. Start an easy timed match, flag `(1,1)`, and click that cell: `started_at` should still be `0`. Reveal `(3,3)`: it should display `0` and start the countdown.
2. Have a second player join mid-game and compare the grid and remaining time. Wait until expiration and confirm `winner.timeout` is true and nobody receives room points. Start a standard co-op match next and confirm `time_limit` returns to `0`.

Browser verification requires Chrome and `playwright-core`. Start `python3 run.py 15929` in a separate terminal, then run the commands below from the project root. The [seat-recovery test](../../../../qa/board_recovery.cjs) defaults to Chromium; after installing the matching browser, you can also set the `BROWSER` environment variable to `webkit` or `firefox`. Tests connect only to localhost, and screenshots are written to `qa-results` by default.

```sh
node qa/mine_logic.cjs
node qa/mines_play.cjs
node qa/mines_modes.cjs
node qa/board_recovery.cjs minesweeper
```

[Back to Game Index](../../README.md)
