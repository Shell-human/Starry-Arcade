# Reversi (othello)

**English** · [简体中文](../../../games/othello/README.md) · [Game Index](../../README.md)

The [room creation API](../../../../server.py) uses `{"game":"board","subgame":"othello"}`, and the room's `game_id` is `board`. Fixed at 2 players, with up to 1 AI fill. Sides are assigned randomly, with Black moving first. Four discs are pre-placed in the center of the 8×8 board, and every move must outflank and flip at least one opponent disc along at least one direction. If the opponent has no legal moves, the current player continues; when neither side has a legal move, the higher disc count wins (draws are possible). There is no undo option.

## Where to Modify

[Server-side BoardHallGame](../../../../games/boards.py) handles rules and scoring. [Rendering and interaction](../../../../static/js/g_boards.js) are dispatched by `GameRenderers.board`, paired with [board styles](../../../../static/css/boards.css). `ot_flips()` scans all eight directions, and `ot_valid_moves()` reuses it to judge legality. On the frontend, `renderOthello()` builds buttons and two-sided discs, delays flip animations by distance, and renders the top ratio bar from server counts. The [shared message entry point](../../../../static/js/hub.js) submits moves.

## Actions & Payloads

The examples below use `g = Hub.getState().game`. On the opening turn, Black's `valid_moves` has four entries and `flip_counts["2,3"]` is `1`. After sending `Hub.sendAction("move",{r:2,c:3,match_id:g.match_id,ply:g.move_count,branch:g.branch})`, `last_detail.flips` should include `[3,3]` and `counts` changes from `[2,2]` to `[4,1]`. Empty squares are encoded as `-1`, Black as `0`, and White as `1`. `cur_pid` determines who acts. The non-active player sees the public board, while the move-hint list is empty.

Include current board state fields (`match_id:g.match_id`, `ply:g.move_count`, `branch:g.branch`) with every move action. Unsubmitted selections made while offline are never re-sent. Upon reconnecting, the client syncs to the server snapshot without replaying sound effects missed while offline.

## Controls & Post-Game Review

On your turn, numbers on legal squares show how many discs placing there will flip. Touch-and-hold on mobile or hovering on desktop highlights every disc that will flip. Arrow keys move between legal squares, `Enter` selects (or press `Enter` again when confirmation is enabled), and `Esc` cancels. Actual flip animations use the `flips` returned by the server, delaying each disc by its distance from the placed stone with the flip axis perpendicular to the capture direction. When reduced motion is enabled in the OS, discs switch directly to their final color.

Easy AI picks randomly among legal moves, Standard evaluates corners, edges, and flip counts, and Challenge uses a [board copy](../../../../games/board_bots.py) to evaluate opponent replies. Post-game [BoardKit](../../../../static/js/board_kit.js) can jump to corner captures, opponent passes, flips of at least five discs, and the final move. Saved match cards display the Black/White disc counts at the viewed frame and hide nicknames by default.

## Pitfalls & Privacy

Compute the complete flip set before writing to the board in one step. If scanning along a ray hits an empty square or the board edge without being bracketed by your own disc, zero discs flip in that direction. When a pass occurs, the move count still increases, so the UI cannot rely solely on turn changes to decide whether to refresh. Mid-game updates need only the latest move's flip data; post-game replay must apply `coords` and all `flips` step by step rather than replaying placed coordinates alone.

## Verification from Project Root

```sh
python3 -m unittest discover -s tests -p 'test_board_extras.py'
python3 -m unittest discover -s tests -p 'test_cards_boards.py'
python3 -m unittest discover -s tests -p 'test_table_rounds.py'
```

[test_cards_boards.py](../../../../tests/test_cards_boards.py) and [test_table_rounds.py](../../../../tests/test_table_rounds.py) should all pass. Check `test_othello_counts_and_highlights` for hint counts and `test_othello_log_rebuilds_the_exact_final_board` for cell-by-cell replay reconstruction.

1. Start a two-player game and have Black try the empty corner `(0,0)`: it should be rejected with counts unchanged. Then play `(2,3)` and confirm one center disc flips from White to Black while the turn prompt shifts to White.
2. Select the first item in the legal moves list on every turn until game end. Confirm neither side has legal moves remaining, stepping the replay to the last move matches the final board cell-for-cell, and the outcome aligns with both color counts.

Browser verification requires Chrome and `playwright-core`. Start `python3 run.py 15929` in a separate terminal, then run the commands below from the project root. The [seat-recovery test](../../../../qa/board_recovery.cjs) defaults to Chromium; after installing the matching browser, you can also set the `BROWSER` environment variable to `webkit` or `firefox`. Tests connect only to localhost, and screenshots are written to `qa-results` by default.

```sh
node qa/board_play.cjs othello
node qa/board_recovery.cjs othello
```

[Back to Game Index](../../README.md)
